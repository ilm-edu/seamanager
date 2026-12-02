import {
  TarbiyahCycle,
  normalizeTarbiyahMadrasaId,
} from "../types";
import { db, auth, handleFirestoreError, OperationType } from "../firebase";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { getFirebaseAuthHeaders } from "./adminAuthHeaders";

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

export async function syncTarbiyahCycleToFirestore(
  cycle: TarbiyahCycle,
  ownerUid?: string | null
): Promise<boolean> {
  if (!db || !ownerUid || !cycle?.id) return false;
  const path = `tarbiyah_cycles/${cycle.id}`;
  try {
    const payload = stripUndefinedDeep({
      ...cycle,
      schemaVersion: 2,
      ownerUid,
      updatedAt: cycle.updatedAt || new Date().toISOString(),
    });
    await setDoc(doc(db, "tarbiyah_cycles", cycle.id), payload, { merge: false });
    return true;
  } catch (err: any) {
    const msg = String(err?.message || "");
    if (msg.includes("Missing or insufficient permissions") || err?.code === "permission-denied") {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return false;
  }
}

export async function deleteTarbiyahCycleFromFirestore(
  cycleId: string,
  ownerUid?: string | null
): Promise<boolean> {
  if (!db || !ownerUid || !cycleId) return false;
  const path = `tarbiyah_cycles/${cycleId}`;
  try {
    await deleteDoc(doc(db, "tarbiyah_cycles", cycleId));
    return true;
  } catch (err: any) {
    if (err?.code === "not-found") return true;
    const msg = String(err?.message || "");
    if (msg.includes("Missing or insufficient permissions") || err?.code === "permission-denied") {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    return false;
  }
}

export async function syncTarbiyahStoreToServer(
  madrasaId: string,
  store: TarbiyahV2Store
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const headers = await getFirebaseAuthHeaders();
    const activeCycle =
      store.cycles.find((c) => c.id === store.activeCycleId) || store.cycles[0] || null;
    await fetch(`/api/tarbiyah/${encodeURIComponent(madrasaId)}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        schemaVersion: 2,
        activeCycleId: store.activeCycleId,
        cycle: activeCycle,
        cycles: store.cycles,
        deletedIds: store.deletedIds,
      }),
    });
  } catch {}
}

export async function persistTarbiyahV2Store(params: {
  madrasaId: string;
  store: TarbiyahV2Store;
  cycleToCloud?: TarbiyahCycle | null;
  deletedCycleId?: string | null;
  ownerUid?: string | null;
}): Promise<TarbiyahV2Store> {
  const saved = saveTarbiyahV2StoreLocally(params.madrasaId, params.store);
  const uid = params.ownerUid || auth?.currentUser?.uid || null;

  await syncTarbiyahStoreToServer(params.madrasaId, saved);

  if (uid) {
    if (params.deletedCycleId) {
      try {
        await deleteTarbiyahCycleFromFirestore(params.deletedCycleId, uid);
      } catch {}
    }
    if (params.cycleToCloud) {
      try {
        await syncTarbiyahCycleToFirestore(params.cycleToCloud, uid);
      } catch {}
    }
    try {
      const snapRef = doc(db, "portal_snapshots", uid);
      const snap = await getDoc(snapRef);
      if (snap.exists()) {
        const activeCycle =
          saved.cycles.find((c) => c.id === saved.activeCycleId) || saved.cycles[0] || null;
        await setDoc(
          snapRef,
          stripUndefinedDeep({
            id: uid,
            ownerUid: uid,
            targetInstId: uid,
            tarbiyahCycle: activeCycle || null,
            tarbiyahCyclesList: saved.cycles,
            updatedAt: new Date().toISOString(),
          }),
          { merge: true }
        );
      }
    } catch {}
  }

  return saved;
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
  if (!uid || !db) return;

  const cloudFlagKey = `tarbiyah_cloud_v2_purged_${uid}`;
  try {
    if (localStorage.getItem(cloudFlagKey) === "1") return;
  } catch {}

  try {
    const snapRef = doc(db, "portal_snapshots", uid);
    const snap = await getDoc(snapRef);
    const idsToCheck = new Set<string>();
    const canonicalId = normalizeTarbiyahMadrasaId(options?.madrasaId, null, "default");
    const yr = String(options?.academicYear || "2025-2026");

    for (let i = 1; i <= 12; i++) {
      idsToCheck.add(`${canonicalId}_tarbiyah_${yr}_c${i}`);
    }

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
        const dSnap = await getDoc(doc(db, "tarbiyah_cycles", legacyDocId));
        if (dSnap.exists()) {
          const dData = dSnap.data() as Record<string, any>;
          if (dData?.schemaVersion !== 2 && (!dData?.ownerUid || dData.ownerUid === uid)) {
            await deleteDoc(doc(db, "tarbiyah_cycles", legacyDocId));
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
      await setDoc(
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
      );
    }

    try {
      localStorage.setItem(cloudFlagKey, "1");
    } catch {}
  } catch {}
}
