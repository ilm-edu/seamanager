import {
  StudentTarbiyahRecord,
  TarbiyahCycle,
  TarbiyahPeriodLogEntry,
  TarbiyahQuestion,
  normalizeTarbiyahMadrasaId,
  recalculateStudentTarbiyahRecord,
} from "../types";
import { db, auth, handleFirestoreError, OperationType } from "../firebase";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { getFirebaseAuthHeaders, dispatchDeviceRevokedSignal, withAsyncTimeout, fetchWithTimeout } from "./adminAuthHeaders";
import {
  computeFastDigest,
  isFirestoreQuotaError,
  isFirestoreWritesPaused,
  tripFirestoreQuotaCircuitBreaker,
} from "./firestoreQuotaGuard";

export const TARBIYAH_V2_CLEAN_SLATE_KEY = "tarbiyah_v2_clean_slate_done";

export interface TarbiyahV2Store {
  schemaVersion: 2;
  activeCycleId: string | null;
  cycles: TarbiyahCycle[];
  deletedIds: string[];
  updatedAt: string;
}

export function getTarbiyahV2StorageKey(madrasaId?: string | null): string {
  const canonicalId = normalizeTarbiyahMadrasaId(madrasaId, null, "default");
  return `madrasa_tarbiyah_v2_${canonicalId}`;
}

function stripUndefinedDeep<T>(val: T): T {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof val === "object") {
    const out: Record<string, unknown> = {};
    Object.entries(val as Record<string, unknown>).forEach(([k, v]) => {
      if (v === undefined) return;
      out[k] = stripUndefinedDeep(v);
    });
    return out as T;
  }
  return val;
}

export function dispatchTarbiyahSyncEvents(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent("tarbiyah-hub-updated"));
    window.dispatchEvent(new CustomEvent("central-hub-updated"));
  } catch {}
}

export function loadTarbiyahV2Store(madrasaId?: string | null): TarbiyahV2Store {
  const empty: TarbiyahV2Store = {
    schemaVersion: 2,
    activeCycleId: null,
    cycles: [],
    deletedIds: [],
    updatedAt: new Date(0).toISOString(),
  };
  if (typeof window === "undefined") return empty;
  try {
    const key = getTarbiyahV2StorageKey(madrasaId);
    const raw = localStorage.getItem(key);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.schemaVersion !== 2) {
      return empty;
    }
    const deletedSet = new Set<string>(
      Array.isArray(parsed.deletedIds)
        ? parsed.deletedIds.map((id: unknown) => String(id || "").trim()).filter(Boolean)
        : []
    );
    const seen = new Set<string>();
    const cycles: TarbiyahCycle[] = (Array.isArray(parsed.cycles) ? parsed.cycles : [])
      .filter((c: TarbiyahCycle) => {
        if (!c || !c.id || deletedSet.has(c.id) || seen.has(c.id)) return false;
        seen.add(c.id);
        return true;
      })
      .sort((a: TarbiyahCycle, b: TarbiyahCycle) => {
        const orderA = a.sortOrder ?? a.cycleNumber ?? 999;
        const orderB = b.sortOrder ?? b.cycleNumber ?? 999;
        if (orderA !== orderB) return orderA - orderB;
        return (a.createdAt || a.updatedAt || "").localeCompare(b.createdAt || b.updatedAt || "");
      });

    const activeCycleId =
      parsed.activeCycleId && cycles.some((c) => c.id === parsed.activeCycleId)
        ? parsed.activeCycleId
        : cycles[0]?.id || null;

    return {
      schemaVersion: 2,
      activeCycleId,
      cycles,
      deletedIds: Array.from(deletedSet),
      updatedAt: String(parsed.updatedAt || new Date().toISOString()),
    };
  } catch {
    return empty;
  }
}

export function saveTarbiyahV2StoreLocally(
  madrasaId: string | null | undefined,
  store: TarbiyahV2Store
): TarbiyahV2Store {
  const deletedSet = new Set<string>((store.deletedIds || []).map((id) => String(id).trim()).filter(Boolean));
  const cleanCycles = (store.cycles || [])
    .filter((c) => c && c.id && !deletedSet.has(c.id))
    .map((c, idx) => ({
      ...c,
      schemaVersion: 2,
      sortOrder: c.sortOrder ?? idx + 1,
      cycleNumber: c.cycleNumber ?? c.sortOrder ?? idx + 1,
    }));

  const activeCycleId =
    store.activeCycleId && cleanCycles.some((c) => c.id === store.activeCycleId)
      ? store.activeCycleId
      : cleanCycles[0]?.id || null;

  const normalized: TarbiyahV2Store = {
    schemaVersion: 2,
    activeCycleId,
    cycles: cleanCycles,
    deletedIds: Array.from(deletedSet),
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      const key = getTarbiyahV2StorageKey(madrasaId);
      localStorage.setItem(key, JSON.stringify(normalized));
      localStorage.setItem(TARBIYAH_V2_CLEAN_SLATE_KEY, "1");
    } catch {}
    dispatchTarbiyahSyncEvents();
  }
  return normalized;
}

export function collectStoredTarbiyahCycles(madrasaId?: string | null): TarbiyahCycle[] {
  return loadTarbiyahV2Store(madrasaId).cycles;
}

function mergePeriodLogsSideMap(
  exSide?: Record<string, Record<string, TarbiyahPeriodLogEntry>>,
  inSide?: Record<string, Record<string, TarbiyahPeriodLogEntry>>
): Record<string, Record<string, TarbiyahPeriodLogEntry>> | undefined {
  if (!exSide && !inSide) return undefined;
  const ex = exSide && typeof exSide === "object" ? exSide : {};
  const inc = inSide && typeof inSide === "object" ? inSide : {};
  const allPks = new Set([...Object.keys(ex), ...Object.keys(inc)]);
  if (allPks.size === 0) return undefined;
  const out: Record<string, Record<string, TarbiyahPeriodLogEntry>> = {};
  allPks.forEach((pk) => {
    const exPk = ex[pk] && typeof ex[pk] === "object" ? ex[pk] : {};
    const inPk = inc[pk] && typeof inc[pk] === "object" ? inc[pk] : {};
    const allQids = new Set([...Object.keys(exPk), ...Object.keys(inPk)]);
    const nextPk: Record<string, TarbiyahPeriodLogEntry> = {};
    allQids.forEach((qid) => {
      const exE = exPk[qid];
      const inE = inPk[qid];
      if (!inE) {
        if (exE) nextPk[qid] = exE;
        return;
      }
      if (!exE) {
        nextPk[qid] = inE;
        return;
      }
      const exTs = exE.updatedAt ? Date.parse(exE.updatedAt) || 0 : 0;
      const inTs = inE.updatedAt ? Date.parse(inE.updatedAt) || 0 : 0;
      nextPk[qid] = exTs > inTs ? exE : inE;
    });
    if (Object.keys(nextPk).length > 0) out[pk] = nextPk;
  });
  return Object.keys(out).length > 0 ? out : undefined;
}

export function mergeTarbiyahStudentRecords(
  exRec: StudentTarbiyahRecord | undefined | null,
  inRec: StudentTarbiyahRecord | undefined | null,
  questions?: TarbiyahQuestion[],
  cycle?: Partial<TarbiyahCycle> | null
): StudentTarbiyahRecord {
  if (!inRec) return exRec as StudentTarbiyahRecord;
  if (!exRec) return inRec;

  const exPTime = exRec.parentEvaluatedAt ? Date.parse(exRec.parentEvaluatedAt) || 0 : 0;
  const inPTime = inRec.parentEvaluatedAt ? Date.parse(inRec.parentEvaluatedAt) || 0 : 0;
  const takeExParent = Boolean(
    exRec.parentVerified && (!inRec.parentVerified || exPTime > inPTime)
  );

  const exTTime = exRec.teacherEvaluatedAt ? Date.parse(exRec.teacherEvaluatedAt) || 0 : 0;
  const inTTime = inRec.teacherEvaluatedAt ? Date.parse(inRec.teacherEvaluatedAt) || 0 : 0;
  const exHasTeacher = Boolean(
    exRec.teacherEvaluatedAt || Object.keys(exRec.teacherScores || {}).length > 0
  );
  const inHasTeacher = Boolean(
    inRec.teacherEvaluatedAt || Object.keys(inRec.teacherScores || {}).length > 0
  );
  const takeExTeacher = Boolean(exHasTeacher && (!inHasTeacher || exTTime > inTTime));

  const pSrc = takeExParent ? exRec : inRec;
  const tSrc = takeExTeacher ? exRec : inRec;

  const mergedParentLogs = mergePeriodLogsSideMap(exRec.periodLogs?.parent, inRec.periodLogs?.parent);
  const mergedTeacherLogs = mergePeriodLogsSideMap(exRec.periodLogs?.teacher, inRec.periodLogs?.teacher);
  const mergedPeriodLogs =
    mergedParentLogs || mergedTeacherLogs
      ? {
          ...(mergedParentLogs ? { parent: mergedParentLogs } : {}),
          ...(mergedTeacherLogs ? { teacher: mergedTeacherLogs } : {}),
        }
      : undefined;

  const nextParentBonus = { ...(pSrc.parentBonusScores || {}) };
  const nextTeacherBonus = { ...(tSrc.teacherBonusScores || {}) };
  const sumVals = (m: Record<string, number>) =>
    Object.values(m).reduce((s, v) => s + (Number(v) || 0), 0);
  const fallbackBonusTotal = sumVals(nextParentBonus) + sumVals(nextTeacherBonus);

  const base: StudentTarbiyahRecord = {
    ...inRec,
    parentScores: { ...(pSrc.parentScores || {}) },
    ...(Object.keys(nextParentBonus).length > 0 ? { parentBonusScores: nextParentBonus } : {}),
    parentVerified: Boolean(pSrc.parentVerified),
    parentEvaluatedAt: pSrc.parentEvaluatedAt,
    termEvaluatedAt: pSrc.termEvaluatedAt,
    parentEvaluatorName: pSrc.parentEvaluatorName,
    totalParentPoints: Number(pSrc.totalParentPoints) || 0,
    maxParentPoints: Number(pSrc.maxParentPoints) || 0,
    teacherScores: { ...(tSrc.teacherScores || {}) },
    ...(Object.keys(nextTeacherBonus).length > 0 ? { teacherBonusScores: nextTeacherBonus } : {}),
    teacherEvaluatedAt: tSrc.teacherEvaluatedAt,
    teacherEvaluatorName: tSrc.teacherEvaluatorName,
    totalTeacherPoints: Number(tSrc.totalTeacherPoints) || 0,
    maxTeacherPoints: Number(tSrc.maxTeacherPoints) || 0,
    ...(mergedPeriodLogs ? { periodLogs: mergedPeriodLogs } : {}),
    bonusPointsTotal: fallbackBonusTotal,
    totalScore: (Number(pSrc.totalParentPoints) || 0) + (Number(tSrc.totalTeacherPoints) || 0),
    maxTotalScore: (Number(pSrc.maxParentPoints) || 0) + (Number(tSrc.maxTeacherPoints) || 0),
    remarks: pSrc.remarks ?? tSrc.remarks ?? inRec.remarks ?? exRec.remarks,
    customPin: exRec.customPin ?? inRec.customPin,
    accessPin: exRec.accessPin ?? inRec.accessPin,
  };

  if (Array.isArray(questions) && questions.length > 0) {
    return recalculateStudentTarbiyahRecord(base, questions, cycle);
  }
  return {
    ...base,
    percentage: base.maxTotalScore > 0 ? Math.round((base.totalScore / base.maxTotalScore) * 100) : 0,
  };
}

export function mergeTarbiyahCyclesClient(
  existingCycle: TarbiyahCycle,
  incomingCycle: TarbiyahCycle
): TarbiyahCycle {
  if (!existingCycle || existingCycle.id !== incomingCycle.id) return incomingCycle;
  const exNewerMeta = (existingCycle.updatedAt || "") > (incomingCycle.updatedAt || "");
  const metaSrc = exNewerMeta ? existingCycle : incomingCycle;
  const qs =
    Array.isArray(metaSrc.questions) && metaSrc.questions.length > 0
      ? metaSrc.questions
      : Array.isArray(existingCycle.questions)
      ? existingCycle.questions
      : incomingCycle.questions || [];

  const exRecs = existingCycle.records || {};
  const inRecs = incomingCycle.records || {};
  const allClasses = new Set([...Object.keys(exRecs), ...Object.keys(inRecs)]);
  const mergedRecords: Record<string, Record<string, StudentTarbiyahRecord>> = {};

  allClasses.forEach((cls) => {
    const exCls = exRecs[cls] || {};
    const inCls = inRecs[cls] || {};
    const allSids = new Set([...Object.keys(exCls), ...Object.keys(inCls)]);
    const nextCls: Record<string, StudentTarbiyahRecord> = {};
    allSids.forEach((sid) => {
      const exR = exCls[sid];
      const inR = inCls[sid];
      if (!inR) {
        if (exR) nextCls[sid] = exR;
        return;
      }
      if (!exR) {
        nextCls[sid] = inR;
        return;
      }
      nextCls[sid] = mergeTarbiyahStudentRecords(exR, inR, qs, metaSrc);
    });
    if (Object.keys(nextCls).length > 0) {
      mergedRecords[cls] = nextCls;
    }
  });

  const mergedHistory =
    (incomingCycle.publishHistory?.length || 0) >= (existingCycle.publishHistory?.length || 0)
      ? incomingCycle.publishHistory
      : existingCycle.publishHistory;

  return {
    ...metaSrc,
    ...(Array.isArray(mergedHistory) ? { publishHistory: mergedHistory } : {}),
    records: mergedRecords,
  };
}

export function formatTarbiyahPersistenceErrorMl(rawErr: unknown): string {
  const rawStr =
    rawErr instanceof Error
      ? rawErr.message
      : typeof rawErr === "string"
        ? rawErr
        : String(rawErr || "");

  const errCode = (rawErr as any)?.code || (rawStr.includes("document-too-large") ? "document-too-large" : "");
  const codeStr = errCode ? ` [Firebase: ${errCode}]` : "";

  let innerMsg = rawStr;
  if (rawStr.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(rawStr);
      if (parsed && typeof parsed === "object" && parsed.error) {
        innerMsg = String(parsed.error);
      }
    } catch {}
  }

  const lower = innerMsg.toLowerCase();

  if (lower.includes("quota exceeded") || lower.includes("resource-exhausted")) {
    return `ഫയർസ്റ്റോർ ക്വാട്ട താൽക്കാലികമായി കഴിഞ്ഞിരിക്കുന്നു${codeStr}. വിവരങ്ങൾ ഈ ഉപകരണത്തിൽ സുരക്ഷിതമായി സൂക്ഷിച്ചിട്ടുണ്ട്.`;
  }
  if (
    lower.includes("missing or insufficient permissions") ||
    lower.includes("permission-denied")
  ) {
    return `ക്ലൗഡ് ഡാറ്റാബേസ് അനുമതി ലഭിച്ചില്ല (മറ്റൊരു അഡ്മിൻ അക്കൗണ്ടിൽ നിന്നാണെങ്കിലോ ലോഗിൻ സെഷൻ പുതുക്കേണ്ടതുണ്ടെങ്കിലോ വരാം)${codeStr}. ദയവായി വീണ്ടും ലോഗിൻ ചെയ്ത ശേഷം സേവ് ചെയ്യുക.`;
  }
  if (
    lower.includes("unauthorized") ||
    lower.includes("sign in required") ||
    lower.includes("(401")
  ) {
    return `നിങ്ങളുടെ ലോഗിൻ സെഷൻ കാലഹരണപ്പെട്ടിരിക്കുന്നു (401)${codeStr}. ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്ത ശേഷം സേവ് ചെയ്യുക.`;
  }
  if (lower.includes("forbidden") || lower.includes("(403")) {
    return `ഈ മദ്രസയുടെ തർബിയ്യത്ത് വിവരങ്ങൾ തിരുത്താൻ നിലവിലെ അക്കൗണ്ടിന് അനുമതിയില്ല (403)${codeStr}. സ്ഥാപനത്തിന്റെ ഉടമസ്ഥതയുള്ള അക്കൗണ്ടിൽ ലോഗിൻ ചെയ്യുക.`;
  }
  if (
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("aborterror") ||
    lower.includes("aborted")
  ) {
    return `ഇന്റർനെറ്റ് / ക്ലൗഡ് സെർവർ പ്രതികരിക്കാൻ സമയമെടുത്തു (Timeout)${codeStr || " [Firebase: timeout]"}. വിവരങ്ങൾ ഫോണിൽ സുരക്ഷിതമാണ് — കണക്ഷൻ പരിശോധിച്ച് 'വീണ്ടും ശ്രമിക്കുക' അമർത്തുക.`;
  }
  if (
    lower.includes("offline") ||
    lower.includes("failed to fetch") ||
    lower.includes("network") ||
    lower.includes("unavailable")
  ) {
    return `ഇന്റർനെറ്റ് അല്ലെങ്കിൽ ക്ലൗഡ് കണക്ഷൻ തടസ്സപ്പെട്ടു${codeStr}. കണക്ഷൻ പരിശോധിച്ച് 'വീണ്ടും ശ്രമിക്കുക' അമർത്തുക.`;
  }
  if (lower.includes("invalid-argument") || lower.includes("document to update") || lower.includes("document-too-large")) {
    return `ഡാറ്റയുടെ ഫോർമാറ്റിലോ ഫയർസ്റ്റോർ 1 MiB പരിധിയിലോ പൊരുത്തക്കേടുണ്ട്${codeStr}. ദയവായി പഴയ റെക്കോർഡുകൾ ആർക്കൈവ് ചെയ്ത് വീണ്ടും സേവ് ചെയ്യുക.`;
  }

  return `${innerMsg || "ക്ലൗഡിലേക്ക് ഡാറ്റ സേവ് ചെയ്യുന്നതിൽ സാങ്കേതിക തടസ്സം നേരിട്ടു."}${codeStr}`.trim();
}

export async function syncTarbiyahCycleToFirestore(
  cycle: TarbiyahCycle,
  ownerUid?: string | null
): Promise<{ ok: boolean; error?: string; errorCode?: string }> {
  if (!db || !ownerUid || !cycle?.id) {
    return {
      ok: false,
      error: !ownerUid
        ? "ക്ലൗഡിൽ സേവ് ചെയ്യാൻ ലോഗിൻ സെഷൻ ആവശ്യമാണ് [Firebase: auth-required]. ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക."
        : "ടേം ഐഡി കണ്ടെത്താനായില്ല [Firebase: missing-id].",
      errorCode: !ownerUid ? "auth-required" : "missing-id",
    };
  }
  if (isFirestoreWritesPaused()) {
    return {
      ok: false,
      error: "ഫയർസ്റ്റോർ ക്വാട്ട താൽക്കാലികമായി കഴിഞ്ഞിരിക്കുന്നു [Firebase: quota-exceeded]",
      errorCode: "quota-exceeded",
    };
  }
  const path = `tarbiyah_cycles/${cycle.id}`;
  try {
    const payload = stripUndefinedDeep({
      ...cycle,
      schemaVersion: 2,
      ownerUid,
      updatedAt: cycle.updatedAt || new Date().toISOString(),
    });
    const { updatedAt: _omit, ...fpBody } = payload;
    const digest = computeFastDigest(JSON.stringify(fpBody));
    const fpKey = `tarbiyah_cycle_fp_${cycle.id}`;
    const lastSuccessKey = `tarbiyah_cycle_success_${cycle.id}`;
    let prevFp = "";
    let lastSuccess = false;
    try {
      prevFp = localStorage.getItem(fpKey) || "";
      lastSuccess = localStorage.getItem(lastSuccessKey) === "1";
    } catch {}

    if (prevFp === digest && lastSuccess) return { ok: true };

    await withAsyncTimeout(
      setDoc(doc(db, "tarbiyah_cycles", cycle.id), payload, { merge: false }),
      12_000,
      "Firestore tarbiyah write timed out",
      "timeout"
    );
    try {
      localStorage.setItem(fpKey, digest);
      localStorage.setItem(lastSuccessKey, "1");
    } catch {}
    return { ok: true };
  } catch (err: any) {
    try {
      localStorage.removeItem(`tarbiyah_cycle_fp_${cycle.id}`);
      localStorage.removeItem(`tarbiyah_cycle_success_${cycle.id}`);
    } catch {}

    const errCode = err?.code || (err?.message?.includes("document-too-large") ? "document-too-large" : "write-failed");
    if (isFirestoreQuotaError(err)) {
      tripFirestoreQuotaCircuitBreaker(err);
      return { ok: false, error: `ഫയർസ്റ്റോർ ക്വാട്ട പരിധിയിലെത്തി [Firebase: ${errCode}]`, errorCode: errCode };
    }
    const msg = String(err?.message || "");
    if (msg.includes("Missing or insufficient permissions") || err?.code === "permission-denied") {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (wrappedErr) {
        return { ok: false, error: formatTarbiyahPersistenceErrorMl(wrappedErr), errorCode: errCode };
      }
    }
    return { ok: false, error: formatTarbiyahPersistenceErrorMl(err), errorCode: errCode };
  }
}

export async function deleteTarbiyahCycleFromFirestore(
  cycleId: string,
  ownerUid?: string | null
): Promise<{ ok: boolean; error?: string }> {
  if (!db || !ownerUid || !cycleId) return { ok: false };
  if (isFirestoreWritesPaused()) {
    return { ok: true };
  }
  const path = `tarbiyah_cycles/${cycleId}`;
  try {
    await withAsyncTimeout(
      deleteDoc(doc(db, "tarbiyah_cycles", cycleId)),
      12_000,
      "Firestore tarbiyah delete timed out",
      "timeout"
    );
    try { localStorage.removeItem(`tarbiyah_cycle_fp_${cycleId}`); } catch {}
    return { ok: true };
  } catch (err: any) {
    if (err?.code === "not-found") return { ok: true };
    if (isFirestoreQuotaError(err)) {
      tripFirestoreQuotaCircuitBreaker(err);
      return { ok: true };
    }
    const msg = String(err?.message || "");
    if (msg.includes("Missing or insufficient permissions") || err?.code === "permission-denied") {
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch (wrappedErr) {
        return { ok: false, error: formatTarbiyahPersistenceErrorMl(wrappedErr) };
      }
    }
    return { ok: false, error: formatTarbiyahPersistenceErrorMl(err) };
  }
}

export interface PersistTarbiyahResult {
  saved: TarbiyahV2Store;
  success: boolean;
  error?: string | null;
}

export async function syncTarbiyahStoreToServer(
  madrasaId: string,
  store: TarbiyahV2Store
): Promise<{ success: boolean; error?: string }> {
  if (typeof window === "undefined") return { success: true };
  try {
    const headers = await getFirebaseAuthHeaders();
    const activeCycle =
      store.cycles.find((c) => c.id === store.activeCycleId) || store.cycles[0] || null;
    const res = await fetchWithTimeout(
      `/api/tarbiyah/${encodeURIComponent(madrasaId)}`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          schemaVersion: 2,
          activeCycleId: store.activeCycleId,
          cycle: activeCycle,
          cycles: store.cycles,
          deletedIds: store.deletedIds,
        }),
      },
      15_000
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      if (res.status === 401 && errJson?.code === "DEVICE_REVOKED") {
        dispatchDeviceRevokedSignal();
      }
      const rawMsg = errJson?.error || `സെർവർ പിശക് (${res.status} ${res.statusText})`;
      return { success: false, error: formatTarbiyahPersistenceErrorMl(rawMsg) };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: formatTarbiyahPersistenceErrorMl(err) };
  }
}

function sanitizeTarbiyahCycleForPortal(cycle: any): any {
  if (!cycle || typeof cycle !== "object") return cycle;
  const safeRecords: Record<string, Record<string, any>> = {};
  if (cycle.records && typeof cycle.records === "object") {
    Object.entries(cycle.records).forEach(([cls, clsMap]: [string, any]) => {
      if (!clsMap || typeof clsMap !== "object") return;
      const cleanClsMap: Record<string, any> = {};
      Object.entries(clsMap).forEach(([sid, rec]: [string, any]) => {
        if (!rec || typeof rec !== "object") return;
        const {
          dob: _d,
          aadhaar: _a,
          customPin: _cp,
          accessPin: _ap,
          parentPhone: _pp,
          ...safeRec
        } = rec;
        cleanClsMap[sid] = safeRec;
      });
      if (Object.keys(cleanClsMap).length > 0) {
        safeRecords[cls] = cleanClsMap;
      }
    });
  }
  return {
    id: cycle.id,
    schemaVersion: cycle.schemaVersion || 2,
    madrasaId: cycle.madrasaId,
    madrasaName: cycle.madrasaName,
    academicYear: cycle.academicYear,
    cycleNumber: cycle.cycleNumber,
    sortOrder: cycle.sortOrder,
    status: cycle.status,
    title: cycle.title,
    frequency: cycle.frequency,
    repeatRule: cycle.repeatRule,
    startDate: cycle.startDate,
    endDate: cycle.endDate,
    teacherStartDate: cycle.teacherStartDate,
    parentStartDate: cycle.parentStartDate,
    teacherDeadline: cycle.teacherDeadline,
    parentDeadline: cycle.parentDeadline,
    isParentWindowOpen: cycle.isParentWindowOpen,
    isTeacherWindowOpen: cycle.isTeacherWindowOpen,
    isPublishedBySadar: cycle.isPublishedBySadar,
    isArchived: Boolean(cycle.isArchived),
    allowParentEditBeforeDeadline: Boolean(cycle.allowParentEditBeforeDeadline),
    allowBackdatedEntries: cycle.allowBackdatedEntries !== false,
    showPointsInParentPortal: Boolean(cycle.showPointsInParentPortal),
    portalVisibility: cycle.portalVisibility,
    cadenceSchedules: cycle.cadenceSchedules,
    resultPublishConfig: cycle.resultPublishConfig,
    publishHistory: Array.isArray(cycle.publishHistory) ? cycle.publishHistory : undefined,
    applicableClasses: cycle.applicableClasses,
    dailyTimeWindow: cycle.dailyTimeWindow,
    allowUsthadParentUnlock: Boolean(cycle.allowUsthadParentUnlock),
    classParentOverrides: cycle.classParentOverrides,
    unlockedParentStudentIds: cycle.unlockedParentStudentIds,
    includeExamMarksInBestStudent: cycle.includeExamMarksInBestStudent,
    teamSpiritEnabled: cycle.teamSpiritEnabled,
    parentSecurityEnabled: cycle.parentSecurityEnabled,
    parentPinSource: cycle.parentPinSource,
    uiStyle: cycle.uiStyle === "gamified" ? "gamified" : "classic",
    questions: Array.isArray(cycle.questions) ? cycle.questions.slice(0, 100) : [],
    records: safeRecords,
    updatedAt: cycle.updatedAt,
  };
}

function prioritizeTarbiyahCyclesForPortal(cycles: TarbiyahCycle[], activeCycleId: string | null): any[] {
  const rankCycle = (c: TarbiyahCycle): number => {
    let score = 0;
    if (c.id === activeCycleId) score += 1000;
    if (!c.isArchived && c.status !== "archived") score += 100;
    if (c.status === "active") score += 40;
    else if (c.status === "scheduled") score += 20;
    else if (c.status === "draft") score += 5;
    if (c.portalVisibility?.mode !== "hidden") score += 10;
    return score;
  };
  return [...cycles]
    .sort((a, b) => {
      const diff = rankCycle(b) - rankCycle(a);
      if (diff !== 0) return diff;
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    })
    .slice(0, 15)
    .map(sanitizeTarbiyahCycleForPortal);
}

export async function persistTarbiyahV2Store(params: {
  madrasaId: string;
  store: TarbiyahV2Store;
  cycleToCloud?: TarbiyahCycle | null;
  deletedCycleId?: string | null;
  ownerUid?: string | null;
}): Promise<PersistTarbiyahResult> {
  const saved = saveTarbiyahV2StoreLocally(params.madrasaId, params.store);
  const hasFirebaseAuth = Boolean(auth?.currentUser?.uid);
  const uid = auth?.currentUser?.uid || params.ownerUid || null;

  const serverRes = await syncTarbiyahStoreToServer(params.madrasaId, saved);

  let cloudError: string | null = null;
  if (hasFirebaseAuth && uid) {
    if (params.deletedCycleId) {
      const delRes = await deleteTarbiyahCycleFromFirestore(params.deletedCycleId, uid);
      if (!delRes.ok && delRes.error) {
        cloudError = delRes.error;
      }
    }
    if (params.cycleToCloud) {
      const syncRes = await syncTarbiyahCycleToFirestore(params.cycleToCloud, uid);
      if (!syncRes.ok && syncRes.error) {
        cloudError = syncRes.error;
      }
    }
    if (!isFirestoreWritesPaused()) {
      try {
        const activeCycle =
          saved.cycles.find((c) => c.id === saved.activeCycleId) ||
          saved.cycles.find((c) => !c.isArchived && c.status !== "archived") ||
          saved.cycles[0] ||
          null;
        const safePrimary = activeCycle ? sanitizeTarbiyahCycleForPortal(activeCycle) : null;
        const safeList = prioritizeTarbiyahCyclesForPortal(saved.cycles, saved.activeCycleId);
        const tarSnapDigest = computeFastDigest(
          JSON.stringify({ tarbiyahCycle: safePrimary, tarbiyahCyclesList: safeList })
        );
        const tarSnapFpKey = `portal_tarbiyah_fp_${uid}`;
        const tarLastSuccessKey = `portal_tarbiyah_success_${uid}`;
        const tarLastActiveKey = `portal_tarbiyah_active_${uid}`;

        let prevTarFp = "";
        let tarLastSuccess = false;
        let tarLastActive = "";
        try {
          prevTarFp = localStorage.getItem(tarSnapFpKey) || "";
          tarLastSuccess = localStorage.getItem(tarLastSuccessKey) === "1";
          tarLastActive = localStorage.getItem(tarLastActiveKey) || "";
        } catch {}

        const activeId = safePrimary?.id || "";
        const canSkipTarSnap =
          !params.deletedCycleId &&
          prevTarFp === tarSnapDigest &&
          tarLastSuccess &&
          (!activeId || tarLastActive === activeId);

        if (!canSkipTarSnap) {
          const snapRef = doc(db, "portal_snapshots", uid);
          await withAsyncTimeout(
            setDoc(
              snapRef,
              stripUndefinedDeep({
                id: uid,
                ownerUid: uid,
                targetInstId: uid,
                tarbiyahCycle: safePrimary,
                tarbiyahCyclesList: safeList,
                updatedAt: new Date().toISOString(),
              }),
              { merge: true }
            ),
            12_000,
            "Firestore portal snapshot write timed out",
            "timeout"
          );
          try {
            localStorage.setItem(tarSnapFpKey, tarSnapDigest);
            localStorage.setItem(tarLastSuccessKey, "1");
            if (activeId) localStorage.setItem(tarLastActiveKey, activeId);
          } catch {}
        }
      } catch (snapErr: any) {
        try {
          localStorage.removeItem(`portal_tarbiyah_fp_${uid}`);
          localStorage.removeItem(`portal_tarbiyah_success_${uid}`);
        } catch {}
        if (isFirestoreQuotaError(snapErr)) {
          tripFirestoreQuotaCircuitBreaker(snapErr);
          cloudError = cloudError || "ഫയർസ്റ്റോർ ക്വാട്ട പരിധിയിലെത്തി [Firebase: quota-exceeded]";
        } else {
          cloudError = cloudError || formatTarbiyahPersistenceErrorMl(snapErr);
        }
      }
    }
  }

  const finalError = serverRes.error || cloudError || null;
  return {
    saved,
    success: !finalError,
    error: finalError,
  };
}

/**
 * Clean-slate purge of legacy Tarbiyah v1 localStorage keys and legacy Firestore v1 documents.
 * Leaves all non-Tarbiyah data (Exams, Students, Seating, Fees, Meelad) completely untouched.
 */
export async function purgeLegacyTarbiyahStorageAndCloud(options?: {
  ownerUid?: string | null;
  madrasaId?: string | null;
  academicYear?: string | null;
}): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    const alreadyDone = localStorage.getItem(TARBIYAH_V2_CLEAN_SLATE_KEY) === "1";
    if (!alreadyDone) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith("madrasa_tarbiyah_v2_")) continue;
        if (k === "madrasa_tarbiyah_tracker_hidden") continue;
        if (
          k.startsWith("madrasa_tarbiyah_") ||
          k.startsWith("tarbiyah_cycles_list_") ||
          k.startsWith("tarbiyah_active_num_") ||
          k.startsWith("tarbiyah_deleted_ids_") ||
          k.startsWith("tarbiyah_fp_") ||
          k.startsWith("tarbiyah_fs_hydrated_") ||
          k.startsWith("parent_tarbiyah_outbox_")
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {}
      });
      localStorage.setItem(TARBIYAH_V2_CLEAN_SLATE_KEY, "1");
      dispatchTarbiyahSyncEvents();
    }
  } catch {}

  const uid = options?.ownerUid || auth?.currentUser?.uid || null;
  if (!uid || !db || isFirestoreWritesPaused()) return;

  const cloudFlagKey = `tarbiyah_cloud_v2_purged_${uid}`;
  try {
    if (localStorage.getItem(cloudFlagKey) === "1") return;
  } catch {}

  try {
    const snapRef = doc(db, "portal_snapshots", uid);
    const snap = await withAsyncTimeout(getDoc(snapRef), 8_000, "Legacy cleanup read timed out", "timeout");
    const idsToCheck = new Set<string>();

    let snapshotHasLegacyTarbiyah = false;
    if (snap.exists()) {
      const data = snap.data() as Record<string, any>;
      const list = Array.isArray(data?.tarbiyahCyclesList) ? data.tarbiyahCyclesList : [];
      list.forEach((c: any) => {
        if (c && c.id && c.schemaVersion !== 2) {
          idsToCheck.add(String(c.id));
          snapshotHasLegacyTarbiyah = true;
        }
      });
      if (data?.tarbiyahCycle && data.tarbiyahCycle.schemaVersion !== 2) {
        if (data.tarbiyahCycle.id) idsToCheck.add(String(data.tarbiyahCycle.id));
        snapshotHasLegacyTarbiyah = true;
      }
    }

    for (const legacyDocId of idsToCheck) {
      const docPath = `tarbiyah_cycles/${legacyDocId}`;
      try {
        const dSnap = await withAsyncTimeout(getDoc(doc(db, "tarbiyah_cycles", legacyDocId)), 8_000, "Legacy doc read timed out", "timeout");
        if (dSnap.exists()) {
          const dData = dSnap.data() as Record<string, any>;
          if (dData?.schemaVersion !== 2 && (!dData?.ownerUid || dData.ownerUid === uid)) {
            await withAsyncTimeout(deleteDoc(doc(db, "tarbiyah_cycles", legacyDocId)), 8_000, "Legacy doc delete timed out", "timeout");
          }
        }
      } catch (err: any) {
        if (err?.code === "not-found" || err?.code === "permission-denied") {
          // Legacy ID from probe may belong to no doc or non-owned doc; skip safely
        } else {
          console.warn("Legacy Tarbiyah cleanup notice on", docPath, err?.message);
        }
      }
    }

    if (snapshotHasLegacyTarbiyah) {
      await withAsyncTimeout(
        setDoc(
          snapRef,
          {
            id: uid,
            ownerUid: uid,
            targetInstId: uid,
            tarbiyahCycle: null,
            tarbiyahCyclesList: [],
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ),
        8_000,
        "Legacy snapshot cleanup timed out",
        "timeout"
      );
    }

    try {
      localStorage.setItem(cloudFlagKey, "1");
    } catch {}
  } catch {}
}
