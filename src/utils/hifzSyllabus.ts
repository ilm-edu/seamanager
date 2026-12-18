import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { HifzSurahItem, HifzSyllabusData } from "../types";
import { getSuperAdminAuthHeaders, fetchWithWakeupRetry } from "./adminAuthHeaders";
import {
  isFirestoreQuotaError,
  isFirestoreWritesPaused,
  tripFirestoreQuotaCircuitBreaker,
} from "./firestoreQuotaGuard";

const HIFZ_LOCAL_STORAGE_KEY = "madrasa_hifz_syllabus_v1";

enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

function logAndBuildFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  return new Error(JSON.stringify(errInfo));
}

export const EMPTY_HIFZ_SYLLABUS: HifzSyllabusData = {
  syllabusTitle: "Memorize quran",
  academicCode: "",
  classes: {},
};

export function normalizeHifzClassKey(raw?: string | number | null): string {
  const str = String(raw || "").trim();
  if (!str) return "Class 1";
  const low = str.toLowerCase();
  if (low.includes("+2") || low.includes("plus two") || low.includes("plus 2")) return "Class 12";
  if (low.includes("+1") || low.includes("plus one") || low.includes("plus 1")) return "Class 11";
  const match = low.match(/\d+/);
  if (match) {
    const num = parseInt(match[0], 10);
    if (num >= 1 && num <= 12) return `Class ${num}`;
  }
  return str;
}

const ARABIC_CLASS_ORDINALS: Record<number, string> = {
  1: "الصف الأول",
  2: "الصف الثاني",
  3: "الصف الثالث",
  4: "الصف الرابع",
  5: "الصف الخامس",
  6: "الصف السادس",
  7: "الصف السابع",
  8: "الصف الثامن",
  9: "الصف التاسع",
  10: "الصف العاشر",
  11: "الصف الحادي عشر",
  12: "الصف الثاني عشر",
};

export function getArabicClassTitle(classKey: string): string {
  const norm = normalizeHifzClassKey(classKey);
  const match = norm.match(/\d+/);
  if (match) {
    const num = parseInt(match[0], 10);
    if (ARABIC_CLASS_ORDINALS[num]) return ARABIC_CLASS_ORDINALS[num];
  }
  return norm;
}

export function getLocalHifzSyllabus(): HifzSyllabusData {
  try {
    const raw = localStorage.getItem(HIFZ_LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.classes && typeof parsed.classes === "object") {
        return {
          syllabusTitle: parsed.syllabusTitle || "Memorize quran",
          academicCode: parsed.academicCode || "",
          classes: parsed.classes,
          updatedAt: parsed.updatedAt,
          updatedBy: parsed.updatedBy,
        };
      }
    }
  } catch {
    // ignore cache parse errors
  }
  return EMPTY_HIFZ_SYLLABUS;
}

export function saveLocalHifzSyllabus(data: HifzSyllabusData): void {
  try {
    localStorage.setItem(HIFZ_LOCAL_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent("hifz-syllabus-updated", { detail: data }));
  } catch {
    // ignore storage quota errors
  }
}

function hasAnyHifzEntries(data: HifzSyllabusData | null | undefined): boolean {
  if (!data || !data.classes || typeof data.classes !== "object") return false;
  return Object.values(data.classes).some((arr) => Array.isArray(arr) && arr.length > 0);
}

export async function fetchHifzSyllabus(forceRefresh: boolean = false): Promise<HifzSyllabusData> {
  if (!forceRefresh) {
    try {
      const cachedFlag = sessionStorage.getItem("madrasa_hifz_syllabus_loaded");
      const local = getLocalHifzSyllabus();
      if (cachedFlag === "1" && hasAnyHifzEntries(local)) {
        return local;
      }
    } catch {
      // ignore
    }
  }

  let serverData: HifzSyllabusData | null = null;
  let firestoreData: HifzSyllabusData | null = null;

  // 1. Fetch from Server API (Zero Firestore read cost)
  try {
    const res = await fetchWithWakeupRetry(`/api/hifz-syllabus?t=${Date.now()}`);
    if (res.ok) {
      const json = await res.json();
      if (json?.success && json?.syllabus && typeof json.syllabus.classes === "object") {
        serverData = {
          syllabusTitle: json.syllabus.syllabusTitle || "Memorize quran",
          academicCode: json.syllabus.academicCode || "",
          classes: json.syllabus.classes || {},
          updatedAt: json.syllabus.updatedAt,
          updatedBy: json.syllabus.updatedBy,
        };
      }
    }
  } catch (err) {
    console.warn("Could not fetch Hifz syllabus from server API:", err);
  }

  // 2. Fallback or sync check against Cloud Firestore if server had no data or forceRefresh requested
  if (!hasAnyHifzEntries(serverData) || forceRefresh) {
    const fsPath = "system_settings/hifz_syllabus";
    try {
      const docRef = doc(db, "system_settings", "hifz_syllabus");
      const snap = await Promise.race([
        getDoc(docRef),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Firestore timeout")), 3000)),
      ]);
      if (snap && snap.exists()) {
        const d = snap.data() as Partial<HifzSyllabusData>;
        if (d && typeof d.classes === "object") {
          firestoreData = {
            syllabusTitle: d.syllabusTitle || "Memorize quran",
            academicCode: d.academicCode || "",
            classes: d.classes || {},
            updatedAt: d.updatedAt,
            updatedBy: d.updatedBy,
          };
        }
      }
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes("permission")) {
        logAndBuildFirestoreError(err, OperationType.GET, fsPath);
      }
    }
  }

  // Pick newer source if both exist
  let chosen: HifzSyllabusData | null = null;
  if (firestoreData && serverData) {
    const fsTime = firestoreData.updatedAt ? Date.parse(firestoreData.updatedAt) : 0;
    const srvTime = serverData.updatedAt ? Date.parse(serverData.updatedAt) : 0;
    if (hasAnyHifzEntries(firestoreData) && fsTime > srvTime) {
      chosen = firestoreData;
    } else if (hasAnyHifzEntries(serverData)) {
      chosen = serverData;
    } else {
      chosen = firestoreData;
    }
  } else {
    chosen = serverData || firestoreData;
  }

  if (chosen) {
    saveLocalHifzSyllabus(chosen);
    try {
      sessionStorage.setItem("madrasa_hifz_syllabus_loaded", "1");
    } catch {}
    return chosen;
  }

  return getLocalHifzSyllabus();
}

export async function saveHifzSyllabus(
  data: HifzSyllabusData
): Promise<{ success: boolean; firestoreSaved: boolean; serverSaved: boolean; syllabus: HifzSyllabusData }> {
  const cleanPayload: HifzSyllabusData = JSON.parse(
    JSON.stringify({
      syllabusTitle: data.syllabusTitle?.trim() || "Memorize quran",
      academicCode: data.academicCode?.trim() || "",
      classes: data.classes || {},
      updatedAt: new Date().toISOString(),
      updatedBy: data.updatedBy || auth?.currentUser?.email || "SuperAdmin",
    })
  );

  saveLocalHifzSyllabus(cleanPayload);

  let firestoreSaved = false;
  let serverSaved = false;

  const fsPath = "system_settings/hifz_syllabus";
  if (!isFirestoreWritesPaused()) {
    try {
      await setDoc(doc(db, "system_settings", "hifz_syllabus"), cleanPayload, { merge: true });
      firestoreSaved = true;
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        tripFirestoreQuotaCircuitBreaker(err);
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes("permission")) {
          throw logAndBuildFirestoreError(err, OperationType.WRITE, fsPath);
        }
        console.warn("Could not write Hifz syllabus to Firestore:", err);
      }
    }
  }

  try {
    const headers = await getSuperAdminAuthHeaders(true);
    const res = await fetch("/api/hifz-syllabus", {
      method: "POST",
      headers,
      body: JSON.stringify(cleanPayload),
    });
    if (res.ok) {
      serverSaved = true;
    }
  } catch (err) {
    console.warn("Could not save Hifz syllabus to server API:", err);
  }

  return {
    success: firestoreSaved || serverSaved,
    firestoreSaved,
    serverSaved,
    syllabus: cleanPayload,
  };
}

export function getHifzItemsForClass(
  syllabus: HifzSyllabusData | null | undefined,
  classLevel: string,
  includeRevision: boolean = true
): HifzSurahItem[] {
  if (!syllabus || !syllabus.classes) return [];
  const normKey = normalizeHifzClassKey(classLevel);
  const rawList = syllabus.classes[normKey] || syllabus.classes[classLevel] || [];
  if (!Array.isArray(rawList)) return [];
  return [...rawList]
    .filter((item) => (includeRevision ? true : !item.isRevision))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

export function hasHifzSyllabusForClass(
  syllabus: HifzSyllabusData | null | undefined,
  classLevel: string,
  includeRevision: boolean = true
): boolean {
  return getHifzItemsForClass(syllabus, classLevel, includeRevision).length > 0;
}

export function hasAnyHifzSyllabus(
  syllabus: HifzSyllabusData | null | undefined,
  includeRevision: boolean = true
): boolean {
  if (!syllabus || !syllabus.classes || typeof syllabus.classes !== "object") return false;
  return Object.keys(syllabus.classes).some((cls) =>
    getHifzItemsForClass(syllabus, cls, includeRevision).length > 0
  );
}

export function parseAyahRangeInput(rawInput: string): { startAyah: number; endAyah: number } | null {
  const nums = String(rawInput || "").match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  const first = Math.min(286, Math.max(1, parseInt(nums[0], 10) || 1));
  const lastRaw = nums.length >= 2 ? parseInt(nums[nums.length - 1], 10) || first : first;
  const last = Math.min(286, Math.max(first, lastRaw));
  return { startAyah: first, endAyah: last };
}

export function formatAyahRangeInputValue(startAyah: number, endAyah: number): string {
  const s = Math.max(1, Math.floor(Number(startAyah) || 1));
  const e = Math.max(s, Math.floor(Number(endAyah) || s));
  return s === e ? `${s}` : `${s}-${e}`;
}

export function buildAyahNumberSequenceFromBounds(startAyah: number, endAyah: number): number[] {
  const start = Math.max(1, Math.floor(Number(startAyah) || 1));
  const end = Math.max(start, Math.floor(Number(endAyah) || start));
  const count = Math.min(286, end - start + 1);
  return Array.from({ length: count }, (_, idx) => start + idx);
}

export function buildAyahNumberSequence(item: HifzSurahItem): number[] {
  if (item.itemType === "check_only") return [];
  return buildAyahNumberSequenceFromBounds(item.startAyah, item.endAyah);
}

export function formatExpandedAyahString(ayahs: number[]): string {
  return ayahs.join(" , ");
}
