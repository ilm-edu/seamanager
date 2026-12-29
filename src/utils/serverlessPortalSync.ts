import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import type { CentralUsthad, UsthadAuthMode } from "../types";
import { logError } from "./logError";

const USTHAD_AUTH_MODE_STORAGE_PREFIX = "madrasa_usthad_auth_mode_";

export function normalizeStaffEmailKey(email: string): string {
  return String(email || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9_.-]/g, "_");
}

export function getLocalUsthadAuthMode(instId?: string): UsthadAuthMode {
  try {
    const key = `${USTHAD_AUTH_MODE_STORAGE_PREFIX}${instId || "default"}`;
    const val = localStorage.getItem(key) || localStorage.getItem(`${USTHAD_AUTH_MODE_STORAGE_PREFIX}default`);
    return val === "google" ? "google" : "pin";
  } catch (e) {
    logError("getLocalUsthadAuthMode", e);
    return "pin";
  }
}

export function saveLocalUsthadAuthMode(mode: UsthadAuthMode, instId?: string): void {
  try {
    const safeMode: UsthadAuthMode = mode === "google" ? "google" : "pin";
    if (instId) {
      localStorage.setItem(`${USTHAD_AUTH_MODE_STORAGE_PREFIX}${instId}`, safeMode);
    }
    localStorage.setItem(`${USTHAD_AUTH_MODE_STORAGE_PREFIX}default`, safeMode);
  } catch (e) {
    logError("saveLocalUsthadAuthMode", e);
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const input = String(value || "").trim();
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Minimal deterministic fallback (only for environments without SubtleCrypto)
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, "0")}_${input.length}`;
}

export interface StaffMemberDoc {
  email: string;
  usthadId: string;
  name?: string;
  ownerUid: string;
  assignedClasses: string[];
  role: "sadar" | "class_usthad" | "staff";
  active: boolean;
  updatedAt: string;
}

/**
 * Syncs authorized Google Login Usthads into institution_staff/{ownerUid}/members/{emailKey}
 * so Firestore security rules enforce per-institution Google access with zero Node server.
 */
export async function syncStaffAllowlistToFirestore(
  ownerUid: string,
  usthads: CentralUsthad[]
): Promise<{ ok: boolean; syncedCount: number; error?: string }> {
  if (!ownerUid || ownerUid.startsWith("demo_")) {
    return { ok: false, syncedCount: 0, error: "Invalid owner UID" };
  }
  try {
    const membersCol = collection(db, "institution_staff", ownerUid, "members");
    const existingSnap = await getDocs(membersCol);
    const desiredKeys = new Set<string>();
    const now = new Date().toISOString();
    let syncedCount = 0;

    for (const u of usthads) {
      const cleanEmail = String(u.googleEmail || "").trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) continue;
      const emailKey = normalizeStaffEmailKey(cleanEmail);
      desiredKeys.add(emailKey);

      const assignedClasses = Array.isArray(u.assignedClasses) && u.assignedClasses.length > 0
        ? u.assignedClasses.slice(0, 50)
        : u.classLevel
          ? [u.classLevel]
          : [];

      const docData: StaffMemberDoc = {
        email: cleanEmail.slice(0, 160),
        usthadId: String(u.id).slice(0, 120),
        name: String(u.name || "").slice(0, 160),
        ownerUid,
        assignedClasses,
        role: u.role === "sadar" || u.role === "staff" ? u.role : "class_usthad",
        active: u.isActive !== false,
        updatedAt: now,
      };
      await setDoc(doc(db, "institution_staff", ownerUid, "members", emailKey), docData, { merge: false });
      syncedCount += 1;
    }

    // Remove staff allowlist docs that are no longer assigned
    for (const existingDoc of existingSnap.docs) {
      if (!desiredKeys.has(existingDoc.id)) {
        await deleteDoc(existingDoc.ref);
      }
    }

    return { ok: true, syncedCount };
  } catch (e: any) {
    logError("syncStaffAllowlistToFirestore", e);
    return { ok: false, syncedCount: 0, error: e?.message || "Failed to sync staff allowlist" };
  }
}

export async function verifyGoogleUsthadMembership(
  ownerUid: string,
  googleEmail: string
): Promise<{ allowed: boolean; member?: StaffMemberDoc; error?: string }> {
  const cleanEmail = String(googleEmail || "").trim().toLowerCase();
  if (!ownerUid || !cleanEmail) {
    return { allowed: false, error: "Invalid email or institution ID" };
  }
  try {
    const emailKey = normalizeStaffEmailKey(cleanEmail);
    const snap = await getDoc(doc(db, "institution_staff", ownerUid, "members", emailKey));
    if (!snap.exists()) {
      return {
        allowed: false,
        error: "ഈ Google ഇമെയിൽ സദർ അനുവദിച്ച ഉസ്താദ് പട്ടികയിലില്ല.",
      };
    }
    const data = snap.data() as StaffMemberDoc;
    if (!data.active) {
      return {
        allowed: false,
        error: "ഈ ഉസ്താദ് അക്കൗണ്ട് താൽക്കാലികമായി നിർത്തിവെച്ചിരിക്കുകയാണ്.",
      };
    }
    return { allowed: true, member: data };
  } catch (e: any) {
    logError("verifyGoogleUsthadMembership", e);
    return { allowed: false, error: e?.message || "Permission denied" };
  }
}

export async function readPortalSnapshotAuthMode(instId: string): Promise<{
  mode: UsthadAuthMode;
  ownerUid?: string;
}> {
  if (!instId) return { mode: "pin" };
  try {
    const snap = await getDoc(doc(db, "portal_snapshots", instId));
    if (!snap.exists()) return { mode: "pin" };
    const data = snap.data() as {
      isAlias?: boolean;
      targetInstId?: string;
      ownerUid?: string;
      usthadAuthMode?: string;
    };
    if (data.isAlias && data.targetInstId && data.targetInstId !== instId) {
      const targetSnap = await getDoc(doc(db, "portal_snapshots", data.targetInstId));
      if (targetSnap.exists()) {
        const td = targetSnap.data() as { ownerUid?: string; usthadAuthMode?: string };
        return {
          mode: td.usthadAuthMode === "google" ? "google" : "pin",
          ownerUid: td.ownerUid || data.ownerUid,
        };
      }
    }
    return {
      mode: data.usthadAuthMode === "google" ? "google" : "pin",
      ownerUid: data.ownerUid,
    };
  } catch (e) {
    logError("readPortalSnapshotAuthMode", e);
    return { mode: "pin" };
  }
}

export async function updateSnapshotUsthadAuthMode(
  instIds: string[],
  mode: UsthadAuthMode
): Promise<boolean> {
  const safeMode: UsthadAuthMode = mode === "google" ? "google" : "pin";
  const now = new Date().toISOString();
  let anySaved = false;
  for (const rawId of instIds) {
    const cleanId = String(rawId || "").trim();
    if (!cleanId || cleanId.startsWith("demo_")) continue;
    try {
      const ref = doc(db, "portal_snapshots", cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await setDoc(ref, { usthadAuthMode: safeMode, updatedAt: now }, { merge: true });
        anySaved = true;
      }
    } catch (e) {
      logError("updateSnapshotUsthadAuthMode", e);
    }
  }
  return anySaved;
}

export type UsthadInboxPatchType = "marks" | "attendance" | "tarbiyah" | "fees" | "pin_reset_approve";

export interface UsthadInboxPatchDoc {
  id: string;
  ownerUid: string;
  instId: string;
  usthadId: string;
  usthadName?: string;
  pinDigest: string;
  patchType: UsthadInboxPatchType;
  classKey?: string;
  payload: Record<string, any>;
  createdAt: string;
}

/**
 * Create-only submission into portal_inbox_usthad (PIN mode serverless queue).
 * Never exposes raw PIN or allows reading/editing other docs.
 */
export async function submitUsthadInboxPatchToFirestore(params: {
  ownerUid: string;
  instId: string;
  usthadId: string;
  usthadName?: string;
  pinOrDigest: string;
  isAlreadyHashed?: boolean;
  patchType: UsthadInboxPatchType;
  classKey?: string;
  payload: Record<string, any>;
}): Promise<{ ok: boolean; patchId?: string; error?: string }> {
  try {
    const patchId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const pinDigest = params.isAlreadyHashed
      ? params.pinOrDigest.slice(0, 128)
      : await sha256Hex(params.pinOrDigest);
    const cleanPayload = JSON.parse(JSON.stringify(params.payload || {}));

    const docData: UsthadInboxPatchDoc = {
      id: patchId,
      ownerUid: String(params.ownerUid).slice(0, 160),
      instId: String(params.instId).slice(0, 200),
      usthadId: String(params.usthadId).slice(0, 120),
      ...(params.usthadName ? { usthadName: String(params.usthadName).slice(0, 160) } : {}),
      pinDigest: pinDigest.padEnd(16, "0").slice(0, 128),
      patchType: params.patchType,
      ...(params.classKey ? { classKey: String(params.classKey).slice(0, 80) } : {}),
      payload: cleanPayload,
      createdAt: new Date().toISOString(),
    };

    await setDoc(doc(db, "portal_inbox_usthad", patchId), docData);
    return { ok: true, patchId };
  } catch (e: any) {
    logError("submitUsthadInboxPatchToFirestore", e);
    return { ok: false, error: e?.message || "Failed to submit patch to inbox" };
  }
}

export async function fetchPendingUsthadInboxPatches(
  ownerUid: string
): Promise<UsthadInboxPatchDoc[]> {
  if (!ownerUid) return [];
  try {
    const q = query(
      collection(db, "portal_inbox_usthad"),
      where("ownerUid", "==", ownerUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UsthadInboxPatchDoc);
  } catch (e) {
    logError("fetchPendingUsthadInboxPatches", e);
    return [];
  }
}

export async function deleteUsthadInboxPatch(patchId: string): Promise<void> {
  if (!patchId) return;
  try {
    await deleteDoc(doc(db, "portal_inbox_usthad", patchId));
  } catch (e) {
    logError("deleteUsthadInboxPatch", e);
  }
}

export type ParentInboxEntryType = "tarbiyah_tick" | "pin_reset_request";

export interface ParentInboxEntryDoc {
  id: string;
  ownerUid: string;
  instId: string;
  studentId: string;
  pinDigest?: string;
  entryType: ParentInboxEntryType;
  payload: Record<string, any>;
  createdAt: string;
}

/**
 * Create-only parent drop-box entry into portal_inbox_parent.
 */
export async function submitParentInboxEntryToFirestore(params: {
  ownerUid: string;
  instId: string;
  studentId: string;
  pinOrDigest?: string;
  entryType: ParentInboxEntryType;
  payload: Record<string, any>;
}): Promise<{ ok: boolean; entryId?: string; error?: string }> {
  try {
    const entryId = `pi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const pinDigest = params.pinOrDigest ? await sha256Hex(params.pinOrDigest) : undefined;
    const cleanPayload = JSON.parse(JSON.stringify(params.payload || {}));

    const docData: ParentInboxEntryDoc = {
      id: entryId,
      ownerUid: String(params.ownerUid).slice(0, 160),
      instId: String(params.instId).slice(0, 200),
      studentId: String(params.studentId).slice(0, 120),
      ...(pinDigest ? { pinDigest } : {}),
      entryType: params.entryType,
      payload: cleanPayload,
      createdAt: new Date().toISOString(),
    };

    await setDoc(doc(db, "portal_inbox_parent", entryId), docData);
    return { ok: true, entryId };
  } catch (e: any) {
    logError("submitParentInboxEntryToFirestore", e);
    return { ok: false, error: e?.message || "Failed to submit parent entry" };
  }
}

export async function fetchPendingParentInboxEntries(
  ownerUid: string
): Promise<ParentInboxEntryDoc[]> {
  if (!ownerUid) return [];
  try {
    const q = query(
      collection(db, "portal_inbox_parent"),
      where("ownerUid", "==", ownerUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ParentInboxEntryDoc);
  } catch (e) {
    logError("fetchPendingParentInboxEntries", e);
    return [];
  }
}

export async function deleteParentInboxEntry(entryId: string): Promise<void> {
  if (!entryId) return;
  try {
    await deleteDoc(doc(db, "portal_inbox_parent", entryId));
  } catch (e) {
    logError("deleteParentInboxEntry", e);
  }
}
