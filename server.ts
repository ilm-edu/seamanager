import http from "http";
import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Submissions Database
const SUBMISSIONS_FILE = path.join(process.cwd(), "submissions.json");
const TIMETABLES_FILE = path.join(process.cwd(), "timetables.json");
const SYSTEM_CONFIG_FILE = path.join(process.cwd(), "system_config.json");
const SUBJECT_DIRECTORY_FILE = path.join(process.cwd(), "subject_directory.json");
const HIFZ_SYLLABUS_FILE = path.join(process.cwd(), "hifz_syllabus.json");

function isAuthorizedAdminOrAccounts(email: string | undefined): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  if (clean === "edavachalniyas@gmail.com" || clean === "accounts@madrasaseating.com") return true;

  try {
    if (fs.existsSync(SYSTEM_CONFIG_FILE)) {
      const cfg = JSON.parse(fs.readFileSync(SYSTEM_CONFIG_FILE, "utf-8"));
      if (Array.isArray(cfg.superAdmins)) {
        if (cfg.superAdmins.some((a: any) => a.email && a.email.toLowerCase() === clean)) return true;
      }
      if (Array.isArray(cfg.accountsUsers)) {
        if (cfg.accountsUsers.some((u: any) => u.email && u.email.toLowerCase() === clean)) return true;
      }
    }
  } catch (e) {}

  return false;
}

const FIREBASE_APPLET_CONFIG_FILE = path.join(process.cwd(), "firebase-applet-config.json");
let cachedFirebaseConfig: { projectId: string; apiKey: string; firestoreDatabaseId: string } | null = null;
function getFirebaseAppletConfig(): { projectId: string; apiKey: string; firestoreDatabaseId: string } {
  if (cachedFirebaseConfig !== null) return cachedFirebaseConfig;
  try {
    if (fs.existsSync(FIREBASE_APPLET_CONFIG_FILE)) {
      const cfg = JSON.parse(fs.readFileSync(FIREBASE_APPLET_CONFIG_FILE, "utf-8"));
      cachedFirebaseConfig = {
        projectId: typeof cfg.projectId === "string" ? cfg.projectId : "",
        apiKey: typeof cfg.apiKey === "string" ? cfg.apiKey : "",
        firestoreDatabaseId: typeof cfg.firestoreDatabaseId === "string" ? cfg.firestoreDatabaseId : "(default)",
      };
      return cachedFirebaseConfig;
    }
  } catch (e) {}
  cachedFirebaseConfig = { projectId: "", apiKey: "", firestoreDatabaseId: "(default)" };
  return cachedFirebaseConfig;
}
function getFirebaseWebApiKey(): string {
  return getFirebaseAppletConfig().apiKey;
}

function serverSha256Hex(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function sanitizeServerAliasKey(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, "_")
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 140);
}

function fromFirestoreRestValue(val: any): any {
  if (!val || typeof val !== "object") return undefined;
  if ("nullValue" in val) return null;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("timestampValue" in val) return val.timestampValue;
  if ("arrayValue" in val) {
    const arr = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return arr.map(fromFirestoreRestValue);
  }
  if ("mapValue" in val) {
    return fromFirestoreRestFields(val.mapValue?.fields || {});
  }
  return undefined;
}

function fromFirestoreRestFields(fields: Record<string, any> | undefined): Record<string, any> {
  const out: Record<string, any> = {};
  if (!fields || typeof fields !== "object") return out;
  Object.entries(fields).forEach(([k, v]) => {
    const parsed = fromFirestoreRestValue(v);
    if (parsed !== undefined) out[k] = parsed;
  });
  return out;
}

async function fetchPortalSnapshotDocFromFirestore(docId: string): Promise<Record<string, any> | null> {
  if (!docId || docId.length > 200 || docId.includes("/") || docId.includes("\\")) return null;
  const { projectId, apiKey, firestoreDatabaseId } = getFirebaseAppletConfig();
  if (!projectId || !apiKey) return null;
  const dbId = firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/portal_snapshots/${encodeURIComponent(docId)}?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return null;
    const json: any = await resp.json();
    if (!json || !json.fields) return null;
    return fromFirestoreRestFields(json.fields);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchExamMasterDocFromFirestore(docId: string): Promise<Record<string, any> | null> {
  if (!docId || docId.length > 200 || docId.includes("/") || docId.includes("\\")) return null;
  const { projectId, apiKey, firestoreDatabaseId } = getFirebaseAppletConfig();
  if (!projectId || !apiKey) return null;
  const dbId = firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/institutions/${encodeURIComponent(docId)}/data/examMaster?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return null;
    const json: any = await resp.json();
    if (!json || !json.fields) return null;
    return fromFirestoreRestFields(json.fields);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

const coldRecoveryInflight = new Map<string, Promise<{ storeKey: string | null; rec: any | null }>>();
const coldRecoveryMissUntil = new Map<string, number>();

async function hydrateUsthadStoreFromFirestoreSnapshot(
  instKey: string,
  options?: { forceIfEmpty?: boolean }
): Promise<{ storeKey: string | null; rec: any | null }> {
  const target = decodeURIComponent(String(instKey || "")).trim();
  if (!target || target === "demo_madrasa" || target.startsWith("demo_")) {
    return { storeKey: null, rec: null };
  }

  const store = loadUsthadPortalStore();
  if (store[target] && (!options?.forceIfEmpty || (Array.isArray(store[target].students) && store[target].students.length > 0))) {
    return { storeKey: target, rec: store[target] };
  }
  const lowTarget = target.toLowerCase();
  for (const [k, r] of Object.entries(store)) {
    if (!r || typeof r !== "object") continue;
    const prof = (r as any).madrasaProfile || {};
    const reg = String(prof.madrasaRegNo || "").trim().toLowerCase();
    const mName = String(prof.madrasaName || "").trim().toLowerCase();
    const mSlug = mName.replace(/\s+/g, "_");
    if ((reg && reg === lowTarget) || (mName && (mName === lowTarget || mSlug === lowTarget))) {
      if (!options?.forceIfEmpty || (Array.isArray((r as any).students) && (r as any).students.length > 0)) {
        return { storeKey: k, rec: r };
      }
    }
  }

  const missExp = coldRecoveryMissUntil.get(target);
  if (missExp && missExp > Date.now() && !options?.forceIfEmpty) {
    return { storeKey: null, rec: null };
  }

  const inflight = coldRecoveryInflight.get(target);
  if (inflight) return inflight;

  const workPromise = (async (): Promise<{ storeKey: string | null; rec: any | null }> => {
    try {
      let snap = await fetchPortalSnapshotDocFromFirestore(target);
      if (!snap) {
        const aliasSlug = sanitizeServerAliasKey(target);
        if (aliasSlug) {
          const aliasDoc = await fetchPortalSnapshotDocFromFirestore(`alias__${aliasSlug}`);
          if (aliasDoc?.targetInstId && typeof aliasDoc.targetInstId === "string") {
            snap = await fetchPortalSnapshotDocFromFirestore(aliasDoc.targetInstId);
          }
        }
      } else if (snap.isAlias && typeof snap.targetInstId === "string") {
        snap = await fetchPortalSnapshotDocFromFirestore(snap.targetInstId);
      }

      let resolvedCanonicalId = snap?.targetInstId ? String(snap.targetInstId || snap.id || target).trim() : target;
      let examMasterDoc: Record<string, any> | null = null;
      if (!snap || !Array.isArray(snap.students) || snap.students.length === 0) {
        examMasterDoc = await fetchExamMasterDocFromFirestore(resolvedCanonicalId);
      }

      if (!snap && !examMasterDoc) {
        coldRecoveryMissUntil.set(target, Date.now() + 20_000);
        return { storeKey: null, rec: null };
      }

      const mergedSource: Record<string, any> = {
        ...(examMasterDoc || {}),
        ...(snap || {}),
        madrasaProfile: (snap?.madrasaProfile && Object.keys(snap.madrasaProfile).length > 0)
          ? snap.madrasaProfile
          : examMasterDoc
          ? {
              madrasaName: examMasterDoc.madrasaName || "Madrasa",
              madrasaPlace: examMasterDoc.madrasaPlace || "",
              madrasaRegNo: examMasterDoc.madrasaRegNo || "",
              madrasaWhatsapp: examMasterDoc.madrasaPhone || "",
              academicYear: examMasterDoc.academicYear || "2025-2026",
              activeExamTerm: examMasterDoc.activeExamTerm || "quarterly",
              timetablePublished: Boolean(examMasterDoc.timetablePublished),
              seatingPublished: Boolean(examMasterDoc.seatingPublished),
              seatingMode: examMasterDoc.seatingMode || "fixed",
            }
          : {},
        students:
          Array.isArray(snap?.students) && snap.students.length > 0
            ? snap.students
            : Array.isArray(examMasterDoc?.students)
            ? examMasterDoc.students
            : [],
        usthads:
          Array.isArray(snap?.usthads) && snap.usthads.length > 0
            ? snap.usthads
            : Array.isArray(examMasterDoc?.usthads)
            ? examMasterDoc.usthads
            : [],
        classTimetables: snap?.classTimetables || examMasterDoc?.examTimetable || examMasterDoc?.classTimetables || {},
      };

      const canonicalInstId = String(mergedSource.targetInstId || mergedSource.id || resolvedCanonicalId).trim();
      const liveStore = loadUsthadPortalStore();
      const existing = liveStore[canonicalInstId] || { pendingPatches: [], pinSecurityByUsthad: {} };
      const existingStudents: any[] = Array.isArray(existing.students) ? existing.students : [];
      const sourceStudents: any[] = Array.isArray(mergedSource.students) ? mergedSource.students : [];
      const mergedStudentMap = new Map<string, any>();
      sourceStudents.forEach((s: any) => {
        if (s?.id) mergedStudentMap.set(s.id, s);
      });
      existingStudents.forEach((s: any) => {
        if (s?.id) mergedStudentMap.set(s.id, { ...(mergedStudentMap.get(s.id) || {}), ...s });
      });

      const nextRec = {
        ...existing,
        instId: canonicalInstId,
        hydratedFromColdSnapshot: true,
        madrasaProfile: mergedSource.madrasaProfile || existing.madrasaProfile || {},
        usthads: Array.isArray(mergedSource.usthads) && mergedSource.usthads.length > 0 ? mergedSource.usthads : (existing.usthads || []),
        students: Array.from(mergedStudentMap.values()),
        classDivisionsMap: mergedSource.classDivisionsMap || existing.classDivisionsMap || {},
        classTimetables: mergedSource.classTimetables || existing.classTimetables || {},
        examTitle: mergedSource.examTitle || existing.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം 2026",
        examTerm: mergedSource.examTerm || existing.examTerm || "quarterly",
        examSettings: mergedSource.examSettings || existing.examSettings || null,
        resultsClasses: mergedSource.resultsClasses || existing.resultsClasses || {},
        classSubmissions: mergedSource.classSubmissions || existing.classSubmissions || {},
        resultsByTerm: mergedSource.resultsByTerm || existing.resultsByTerm || {},
        tarbiyahCycle: mergedSource.tarbiyahCycle || existing.tarbiyahCycle || null,
        tarbiyahCyclesList: Array.isArray(mergedSource.tarbiyahCyclesList) && mergedSource.tarbiyahCyclesList.length > 0
          ? mergedSource.tarbiyahCyclesList
          : (existing.tarbiyahCyclesList || []),
        seatingSummary: mergedSource.seatingSummary || existing.seatingSummary || {},
        dailySeatingSummary: mergedSource.dailySeatingSummary || existing.dailySeatingSummary || {},
        meeladData: mergedSource.meeladData || existing.meeladData || null,
        feeRules: Array.isArray(mergedSource.feeRules) ? mergedSource.feeRules : (existing.feeRules || []),
        updatedAt: mergedSource.updatedAt || existing.updatedAt || new Date().toISOString(),
      };
      liveStore[canonicalInstId] = nextRec;
      saveUsthadPortalStore(liveStore);
      coldRecoveryMissUntil.delete(target);
      return { storeKey: canonicalInstId, rec: nextRec };
    } catch {
      return { storeKey: null, rec: null };
    } finally {
      coldRecoveryInflight.delete(target);
    }
  })();

  coldRecoveryInflight.set(target, workPromise);
  return workPromise;
}

const verifiedTokenCache = new Map<string, { uid: string; email: string; expiresAt: number }>();
const verifiedSessionCache = new Map<string, { uid: string; email: string; emailVerified: boolean; expiresAt: number }>();

async function verifyFirebaseSessionToken(
  idToken: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!idToken || idToken.length < 20) return null;
  const now = Date.now();
  const cached = verifiedSessionCache.get(idToken);
  if (cached && cached.expiresAt > now) {
    return { uid: cached.uid, email: cached.email, emailVerified: cached.emailVerified };
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data: any = await resp.json();
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user?.localId) return null;
    const info = {
      uid: String(user.localId),
      email: user.email ? String(user.email).toLowerCase() : "",
      emailVerified: Boolean(user.emailVerified),
    };
    verifiedSessionCache.set(idToken, { ...info, expiresAt: now + 2 * 60 * 1000 });
    if (verifiedSessionCache.size > 300) {
      const firstKey = verifiedSessionCache.keys().next().value;
      if (firstKey) verifiedSessionCache.delete(firstKey);
    }
    return info;
  } catch (e) {
    return null;
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email: string } | null> {
  if (!idToken || idToken.length < 20) return null;
  const now = Date.now();
  const cached = verifiedTokenCache.get(idToken);
  if (cached && cached.expiresAt > now) {
    return { uid: cached.uid, email: cached.email };
  }

  const session = await verifyFirebaseSessionToken(idToken);
  if (!session || !session.email || !session.emailVerified) return null;
  const info = { uid: session.uid, email: session.email };
  verifiedTokenCache.set(idToken, { ...info, expiresAt: now + 2 * 60 * 1000 });
  if (verifiedTokenCache.size > 200) {
    const firstKey = verifiedTokenCache.keys().next().value;
    if (firstKey) verifiedTokenCache.delete(firstKey);
  }
  return info;
}

function isSafeParamKey(val: unknown): val is string {
  return (
    typeof val === "string" &&
    val.trim().length >= 1 &&
    val.trim().length <= 200 &&
    !val.includes("..") &&
    !val.includes("/") &&
    !val.includes("\\")
  );
}

function doesUsthadStoreMatchOwner(uid: string, rawKey: string, normKey: string): boolean {
  try {
    const store = loadUsthadPortalStore();
    const rec = store[uid];
    if (!rec) return false;
    if (rawKey === uid || normKey === uid.toLowerCase()) return true;
    const regNorm = String(rec.madrasaProfile?.madrasaRegNo || "").trim().replace(/\s+/g, "_").toLowerCase();
    const nameNorm = String(rec.madrasaProfile?.madrasaName || "").trim().replace(/\s+/g, "_").toLowerCase();
    if (regNorm && (normKey === regNorm || normKey.startsWith(`${regNorm}_tarbiyah_`))) return true;
    if (nameNorm && (normKey === nameNorm || normKey.startsWith(`${nameNorm}_tarbiyah_`))) return true;
    if (rec.tarbiyahCycle?.id && (rec.tarbiyahCycle.id === rawKey || String(rec.tarbiyahCycle.id).toLowerCase() === normKey)) {
      return true;
    }
    if (
      Array.isArray(rec.tarbiyahCyclesList) &&
      rec.tarbiyahCyclesList.some((c: any) => c?.id && (c.id === rawKey || String(c.id).toLowerCase() === normKey))
    ) {
      return true;
    }
  } catch {}
  return false;
}

async function getBearerSessionFromRequest(
  req: express.Request
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const authHeader = (req.headers["authorization"] as string) || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;
  return verifyFirebaseSessionToken(token);
}

async function requireSuperAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = (req.headers["authorization"] as string) || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Missing Firebase Bearer token." });
    return;
  }
  const verified = await verifyFirebaseIdToken(token);
  if (!verified || !isAuthorizedAdminOrAccounts(verified.email)) {
    res.status(403).json({ error: "Forbidden: Verified SuperAdmin authorization required." });
    return;
  }
  (req as any).verifiedAdminEmail = verified.email;
  next();
}

// Clean Slate: No hardcoded default board timetables
const defaultOfficialTimetables: any[] = [];

function loadOfficialTimetables(): any[] {
  try {
    if (fs.existsSync(TIMETABLES_FILE)) {
      const data = fs.readFileSync(TIMETABLES_FILE, "utf8");
      return JSON.parse(data);
    } else {
      fs.writeFileSync(TIMETABLES_FILE, JSON.stringify([], null, 2), "utf8");
      return [];
    }
  } catch (err) {
    console.error("Error loading timetables:", err);
    return [];
  }
}

function saveOfficialTimetables(timetables: any[]) {
  try {
    fs.writeFileSync(TIMETABLES_FILE, JSON.stringify(timetables, null, 2), "utf8");
  } catch (err) {
    console.error("Error saving timetables:", err);
  }
}

// API Route: Get all official board timetables
app.get("/api/official-timetables", (req, res) => {
  const timetables = loadOfficialTimetables();
  // Sort: default board first, followed by most recently updated
  timetables.sort((a, b) => {
    if (a.isDefault && !b.isDefault) return -1;
    if (!a.isDefault && b.isDefault) return 1;
    const timeA = new Date(a.lastUpdated || a.publishedAt || 0).getTime();
    const timeB = new Date(b.lastUpdated || b.publishedAt || 0).getTime();
    return timeB - timeA;
  });
  res.json({ success: true, timetables });
});

// API Route: Save/Update or Publish Official Timetable by SuperAdmin
app.put("/api/official-timetables/:id", requireSuperAdmin, (req, res) => {
  const { id } = req.params;
  const updatedTimetable = req.body;
  
  if (!updatedTimetable || typeof updatedTimetable !== "object") {
    res.status(400).json({ error: "Invalid timetable payload." });
    return;
  }

  let list = loadOfficialTimetables();
  const idx = list.findIndex(t => t.id === id);
  const nowIso = new Date().toISOString();

  // If this board is marked as default, unset isDefault for others
  if (updatedTimetable.isDefault) {
    list.forEach(t => {
      if (t.id !== id) t.isDefault = false;
    });
  }

  // Normalize classes dictionary so both 'Class X' and 'X' exist for every class
  if (updatedTimetable.classes && typeof updatedTimetable.classes === "object") {
    const normClasses = { ...updatedTimetable.classes };
    Object.entries(updatedTimetable.classes).forEach(([k, v]) => {
      const numMatch = k.match(/\d+/);
      if (numMatch) {
        const plainNum = numMatch[0];
        normClasses[`Class ${plainNum}`] = v;
        normClasses[plainNum] = v;
      }
    });
    updatedTimetable.classes = normClasses;
  }

  if (idx !== -1) {
    list[idx] = {
      ...list[idx],
      ...updatedTimetable,
      id,
      publishedAt: list[idx].publishedAt || nowIso,
      lastUpdated: nowIso,
      updatedBy: updatedTimetable.updatedBy || "Super Admin"
    };
  } else {
    list.push({
      ...updatedTimetable,
      id,
      publishedAt: nowIso,
      lastUpdated: nowIso,
      updatedBy: updatedTimetable.updatedBy || "Super Admin"
    });
  }

  saveOfficialTimetables(list);
  res.json({ success: true, timetable: list.find(t => t.id === id) });
});

// API Route: Set Board Timetable as Default
app.post("/api/official-timetables/:id/set-default", requireSuperAdmin, (req, res) => {
  const { id } = req.params;
  let list = loadOfficialTimetables();
  const found = list.find(t => t.id === id);
  if (!found) {
    res.status(404).json({ error: "Timetable not found." });
    return;
  }
  list.forEach(t => {
    t.isDefault = t.id === id;
    if (t.id === id) {
      t.lastUpdated = new Date().toISOString();
    }
  });
  saveOfficialTimetables(list);
  res.json({ success: true, timetable: found });
});

// API Route: Create a new Board Timetable by SuperAdmin
app.post("/api/official-timetables", requireSuperAdmin, (req, res) => {
  const newTT = req.body;
  if (!newTT || !newTT.boardName) {
    res.status(400).json({ error: "Board Name is required." });
    return;
  }

  const list = loadOfficialTimetables();
  const id = newTT.id || "board_" + Date.now();
  const timetableObj = {
    ...newTT,
    id,
    publishedAt: new Date().toISOString()
  };

  list.push(timetableObj);
  saveOfficialTimetables(list);
  res.json({ success: true, timetable: timetableObj });
});

// API Route: Delete a Board Timetable
app.delete("/api/official-timetables/:id", requireSuperAdmin, (req, res) => {
  const { id } = req.params;
  let list = loadOfficialTimetables();
  list = list.filter(t => t.id !== id);
  saveOfficialTimetables(list);
  res.json({ success: true });
});

// API Route: Delete ALL Board Timetables (Clean Slate)
app.delete("/api/official-timetables", requireSuperAdmin, (req, res) => {
  saveOfficialTimetables([]);
  res.json({ success: true, timetables: [] });
});

const TIMETABLES_BACKUP_FILE = path.join(process.cwd(), "timetables_backup.json");

// API Route: Create server snapshot backup of all official timetables
app.post("/api/official-timetables/backup", requireSuperAdmin, (req, res) => {
  try {
    const timetables = loadOfficialTimetables();
    const backupPayload = {
      appName: "Madrasa Seating Engine",
      backupType: "official_timetables_backup",
      version: "1.0",
      createdAt: new Date().toISOString(),
      createdBy: "Super Admin",
      totalBoards: timetables.length,
      timetables
    };
    fs.writeFileSync(TIMETABLES_BACKUP_FILE, JSON.stringify(backupPayload, null, 2), "utf8");
    res.json({ success: true, backup: backupPayload });
  } catch (err: any) {
    console.error("Error backing up timetables:", err);
    res.status(500).json({ error: err.message || "Failed to create backup" });
  }
});

// API Route: Get latest server snapshot backup status
app.get("/api/official-timetables/backup", requireSuperAdmin, (req, res) => {
  try {
    if (fs.existsSync(TIMETABLES_BACKUP_FILE)) {
      const data = fs.readFileSync(TIMETABLES_BACKUP_FILE, "utf8");
      const backup = JSON.parse(data);
      res.json({ success: true, hasBackup: true, backup });
    } else {
      res.json({ success: true, hasBackup: false });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// API Route: Restore official timetables from payload or server snapshot
app.post("/api/official-timetables/restore", requireSuperAdmin, (req, res) => {
  try {
    const { timetables, useServerSnapshot, backupPayload } = req.body;
    let listToRestore: any[] = [];

    if (useServerSnapshot) {
      if (!fs.existsSync(TIMETABLES_BACKUP_FILE)) {
        res.status(404).json({ error: "സെർവറിൽ മുൻപത്തെ ബാക്കപ്പ് ഫയലുകൾ ലഭ്യമല്ല." });
        return;
      }
      const data = fs.readFileSync(TIMETABLES_BACKUP_FILE, "utf8");
      const snapshot = JSON.parse(data);
      listToRestore = snapshot.timetables || [];
    } else if (Array.isArray(timetables)) {
      listToRestore = timetables;
    } else if (backupPayload && Array.isArray(backupPayload.timetables)) {
      listToRestore = backupPayload.timetables;
    } else if (req.body && req.body.boardName && req.body.classes) {
      // Single board payload passed directly
      const currentList = loadOfficialTimetables();
      const existingIdx = currentList.findIndex(t => t.id === req.body.id);
      if (existingIdx !== -1) {
        currentList[existingIdx] = req.body;
      } else {
        currentList.push(req.body);
      }
      listToRestore = currentList;
    } else {
      res.status(400).json({ error: "സാധുവായ ടൈംടേബിൾ ബാക്കപ്പ് വിവരങ്ങൾ ലഭ്യമല്ല." });
      return;
    }

    if (!Array.isArray(listToRestore) || listToRestore.length === 0) {
      res.status(400).json({ error: "ബാക്കപ്പ് ഫയലിൽ സാധുവായ ടൈംടേബിളുകൾ കണ്ടെത്താനായില്ല." });
      return;
    }

    // Save previous state as undo point
    const currentList = loadOfficialTimetables();
    try {
      fs.writeFileSync(path.join(process.cwd(), "timetables_prev_restore.json"), JSON.stringify(currentList, null, 2), "utf8");
    } catch (e) {}

    saveOfficialTimetables(listToRestore);
    res.json({ success: true, timetables: listToRestore, totalRestored: listToRestore.length });
  } catch (err: any) {
    console.error("Error restoring timetables:", err);
    res.status(500).json({ error: err.message || "Failed to restore timetables" });
  }
});

// Seed mock submitted Madrasas if not existing
const seedSubmissions = [
  {
    id: "sub-1",
    name: "Darul Huda Madrasa",
    regNo: "SK-2015",
    place: "Valanchery",
    phone: "9845112233",
    submittedAt: new Date().toISOString(),
    hasExcel: true,
    students: [
      {
        id: "sub-s-1",
        admissionNumber: "1501",
        name: "Muhammed Ameen",
        arabicName: "محمد أمين",
        gender: "Male",
        dob: "2015-04-10",
        fatherName: "Mujeeb Rahman",
        phone: "9845112233",
        address: "Valanchery, Malappuram",
        classLevel: "Class 5",
        division: "A",
        shift: "Shift 1"
      },
      {
        id: "sub-s-2",
        admissionNumber: "1502",
        name: "Fathima Rifa",
        arabicName: "فاطمة ريفا",
        gender: "Female",
        dob: "2015-08-14",
        fatherName: "Mujeeb Rahman",
        phone: "9845112233",
        address: "Valanchery, Malappuram",
        classLevel: "Class 5",
        division: "A",
        shift: "Shift 1"
      },
      {
        id: "sub-s-3",
        admissionNumber: "1503",
        name: "Ahmad Kabir",
        arabicName: "أحمد كبير",
        gender: "Male",
        dob: "2014-02-19",
        fatherName: "Kabeer",
        phone: "9845112233",
        address: "Valanchery, Malappuram",
        classLevel: "Class 6",
        division: "B",
        shift: "Shift 2"
      },
      {
        id: "sub-s-3b",
        admissionNumber: "1504",
        name: "Safa Fathima",
        arabicName: "صفا فاطمة",
        gender: "Female",
        dob: "2014-05-12",
        fatherName: "Siddique",
        phone: "9845112233",
        address: "Valanchery, Malappuram",
        classLevel: "Class 6",
        division: "A",
        shift: "Shift 2"
      }
    ]
  },
  {
    id: "sub-2",
    name: "Noorul Islam Madrasa",
    regNo: "SK-4409",
    place: "Perinthalmanna",
    phone: "9447334455",
    submittedAt: new Date().toISOString(),
    hasExcel: false,
    students: [
      {
        id: "sub-s-4",
        admissionNumber: "4401",
        name: "Aisha Minha",
        arabicName: "عائشة منها",
        gender: "Female",
        dob: "2015-05-12",
        fatherName: "Rasheed",
        phone: "9447334455",
        address: "Perinthalmanna, Malappuram",
        classLevel: "Class 5",
        division: "B",
        shift: "Shift 1"
      },
      {
        id: "sub-s-5",
        admissionNumber: "4402",
        name: "Ibrahim Kutty",
        arabicName: "إبراهيم كتي",
        gender: "Male",
        dob: "2014-11-22",
        fatherName: "Saidu",
        phone: "9447334455",
        address: "Perinthalmanna, Malappuram",
        classLevel: "Class 6",
        division: "A",
        shift: "Shift 2"
      }
    ]
  }
];

function loadSubmissions(): any[] {
  try {
    if (fs.existsSync(SUBMISSIONS_FILE)) {
      const data = fs.readFileSync(SUBMISSIONS_FILE, "utf8");
      return JSON.parse(data);
    } else {
      fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(seedSubmissions, null, 2), "utf8");
      return seedSubmissions;
    }
  } catch (err) {
    console.error("Error loading submissions:", err);
    return seedSubmissions;
  }
}

function saveSubmissions(subs: any[]) {
  try {
    fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(subs, null, 2), "utf8");
  } catch (err) {
    console.error("Error saving submissions:", err);
  }
}

// Get all submissions
app.get("/api/submissions", (req, res) => {
  const subs = loadSubmissions();
  res.json({ submissions: subs });
});

// Add a new submission / lead from public portal or registration
app.post("/api/submissions", (req, res) => {
  const { id, name, regNo, place, phone, email, students, hasExcel } = req.body;
  if (!name || !phone) {
    res.status(400).json({ error: "Name and Phone are required." });
    return;
  }

  const subs = loadSubmissions();
  // Check if exists by id, or matching name + phone
  const existingIdx = subs.findIndex(s => (id && s.id === id) || (s.phone === phone && s.name.toLowerCase() === name.toLowerCase()));
  if (existingIdx !== -1) {
    subs[existingIdx] = {
      ...subs[existingIdx],
      name,
      regNo: regNo || subs[existingIdx].regNo,
      place: place || subs[existingIdx].place,
      phone: phone || subs[existingIdx].phone,
      email: email || subs[existingIdx].email,
      students: Array.isArray(students) && students.length > 0 ? students : subs[existingIdx].students,
      updatedAt: new Date().toISOString()
    };
    saveSubmissions(subs);
    res.json({ success: true, submission: subs[existingIdx] });
    return;
  }

  const newSub = {
    id: id || "sub-" + Date.now(),
    name,
    regNo: regNo || "REG-2026",
    place: place || "Kerala",
    phone,
    email: email || "",
    submittedAt: new Date().toISOString(),
    hasExcel: !!hasExcel,
    students: Array.isArray(students) ? students : []
  };

  subs.unshift(newSub);
  saveSubmissions(subs);
  res.json({ success: true, submission: newSub });
});

// Update submission details by SuperAdmin
app.put("/api/submissions/:id", requireSuperAdmin, (req, res) => {
  const { id } = req.params;
  const { name, regNo, place, phone, students } = req.body;
  
  let subs = loadSubmissions();
  const subIndex = subs.findIndex(s => s.id === id);
  if (subIndex !== -1) {
    if (name) subs[subIndex].name = name;
    if (regNo !== undefined) subs[subIndex].regNo = regNo;
    if (place !== undefined) subs[subIndex].place = place;
    if (phone !== undefined) subs[subIndex].phone = phone;
    if (Array.isArray(students)) subs[subIndex].students = students;

    saveSubmissions(subs);
    res.json({ success: true, submission: subs[subIndex] });
    return;
  }

  // Also check and update tracked users if not in submissions
  let tracked = loadTrackedUsers();
  const trackIdx = tracked.findIndex(u => u.id === id);
  if (trackIdx !== -1) {
    if (name) tracked[trackIdx].name = name;
    if (regNo !== undefined) tracked[trackIdx].regNo = regNo;
    if (place !== undefined) tracked[trackIdx].place = place;
    if (phone !== undefined) tracked[trackIdx].phone = phone;
    saveTrackedUsers(tracked);
    res.json({ success: true, submission: tracked[trackIdx] });
    return;
  }

  res.status(404).json({ error: "Madrasa record not found." });
});

// Delete a submission
app.delete("/api/submissions/:id", requireSuperAdmin, (req, res) => {
  const { id } = req.params;
  let subs = loadSubmissions();
  const exists = subs.some(s => s.id === id);
  if (!exists) {
    res.status(404).json({ error: "Submission not found." });
    return;
  }

  subs = subs.filter(s => s.id !== id);
  saveSubmissions(subs);
  res.json({ success: true });
});

// Permanent delete user & data by SuperAdmin
app.delete("/api/admin/delete-user/:id", requireSuperAdmin, (req, res) => {
  try {

    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Missing user ID" });
      return;
    }

    // 1. Delete from tracked users
    let tracked = loadTrackedUsers();
    tracked = tracked.filter(u => u.id !== id);
    saveTrackedUsers(tracked);

    // 2. Delete from submissions
    let subs = loadSubmissions();
    subs = subs.filter(s => s.id !== id);
    saveSubmissions(subs);

    // 3. Clean from licenses map if present
    const map = loadLicensesMap();
    if (map[id]) {
      delete map[id];
      saveLicensesMap(map);
    }

    res.json({ success: true, message: "User deleted successfully." });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- USER ACTIVITY TRACKING & MARKETING CRM INFRASTRUCTURE ---
const USERS_ACTIVITY_FILE = path.join(process.cwd(), "users_activity.json");

interface TrackedUser {
  id: string;
  name: string;
  phone: string;
  regNo: string;
  place: string;
  email?: string;
  studentCount: number;
  hallCount: number;
  lastActiveAt: string;
  firstSeenAt: string;
  lastAction: string;
  totalActionsCount: number;
  hasOrder: boolean;
  notes?: string;
}

function loadTrackedUsers(): TrackedUser[] {
  try {
    if (fs.existsSync(USERS_ACTIVITY_FILE)) {
      const data = fs.readFileSync(USERS_ACTIVITY_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Error reading users_activity.json:", e);
  }
  return [];
}

function saveTrackedUsers(users: TrackedUser[]) {
  try {
    fs.writeFileSync(USERS_ACTIVITY_FILE, JSON.stringify(users, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing users_activity.json:", e);
  }
}

// Track / update user activity timestamp and details
app.post("/api/track-activity", (req, res) => {
  try {
    const {
      id,
      name,
      madrasaName,
      phone,
      regNo,
      place,
      email,
      studentCount,
      hallCount,
      action
    } = req.body;

    const actualName = (name || madrasaName || "").trim();
    const actualPhone = (phone || "").trim();

    // If neither name nor phone is present, ignore
    if (!actualName && !actualPhone) {
      res.json({ success: true, ignored: true });
      return;
    }

    const cleanPhone = actualPhone.replace(/[^0-9]/g, "");
    let users = loadTrackedUsers();
    const nowIso = new Date().toISOString();

    // Find existing user by ID, phone, or name+place
    let userIndex = -1;
    if (id) {
      userIndex = users.findIndex(u => u.id === id);
    }
    if (userIndex === -1 && cleanPhone.length >= 7) {
      userIndex = users.findIndex(u => u.phone && u.phone.replace(/[^0-9]/g, "").includes(cleanPhone.slice(-10)));
    }
    if (userIndex === -1 && actualName) {
      userIndex = users.findIndex(u => u.name.toLowerCase() === actualName.toLowerCase() && (!place || u.place.toLowerCase() === (place || "").toLowerCase()));
    }

    if (userIndex !== -1) {
      const existing = users[userIndex];
      users[userIndex] = {
        ...existing,
        name: actualName || existing.name,
        phone: actualPhone || existing.phone,
        regNo: regNo || existing.regNo,
        place: place || existing.place,
        email: email || existing.email,
        studentCount: typeof studentCount === "number" ? studentCount : existing.studentCount,
        hallCount: typeof hallCount === "number" ? hallCount : existing.hallCount,
        lastActiveAt: nowIso,
        lastAction: action || existing.lastAction || "App Activity",
        totalActionsCount: (existing.totalActionsCount || 0) + 1
      };
    } else {
      const newUser: TrackedUser = {
        id: id || "user-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
        name: actualName || "Madrasa User",
        phone: actualPhone,
        regNo: regNo || "",
        place: place || "",
        email: email || "",
        studentCount: typeof studentCount === "number" ? studentCount : 0,
        hallCount: typeof hallCount === "number" ? hallCount : 0,
        lastActiveAt: nowIso,
        firstSeenAt: nowIso,
        lastAction: action || "Initial Access",
        totalActionsCount: 1,
        hasOrder: false
      };
      users.unshift(newUser);
    }

    saveTrackedUsers(users);

    // Also sync to submissions if name and phone exist
    if (actualName && actualPhone) {
      const subs = loadSubmissions();
      const existingSubIdx = subs.findIndex(s => s.phone && s.phone.replace(/[^0-9]/g, "").includes(cleanPhone.slice(-10)));
      if (existingSubIdx === -1) {
        subs.unshift({
          id: "sub-auto-" + Date.now(),
          name: actualName,
          regNo: regNo || "REG-2026",
          place: place || "Kerala",
          phone: actualPhone,
          email: email || "",
          submittedAt: nowIso,
          hasExcel: false,
          students: []
        });
        saveSubmissions(subs);
      }
    }

    res.json({ success: true, message: "Activity logged successfully." });
  } catch (err: any) {
    console.error("Error in /api/track-activity:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

// Comprehensive CRM Users Directory for SuperAdmin
app.get("/api/crm-users", requireSuperAdmin, (req, res) => {
  try {
    const trackedUsers = loadTrackedUsers();
    const subs = loadSubmissions();

    // Build unified map keyed by normalized phone or name
    const unifiedMap = new Map<string, any>();

    // 1. Ingest tracked users
    trackedUsers.forEach(u => {
      const key = (u.phone ? u.phone.replace(/[^0-9]/g, "").slice(-10) : "") || u.name.toLowerCase();
      unifiedMap.set(key, {
        id: u.id,
        name: u.name,
        phone: u.phone,
        regNo: u.regNo,
        place: u.place,
        email: u.email,
        studentCount: u.studentCount || 0,
        hallCount: u.hallCount || 0,
        lastActiveAt: u.lastActiveAt,
        firstSeenAt: u.firstSeenAt,
        lastAction: u.lastAction,
        totalActionsCount: u.totalActionsCount || 1,
        source: "App User Activity",
        notes: u.notes || ""
      });
    });

    // 2. Ingest submissions
    subs.forEach(s => {
      const key = (s.phone ? s.phone.replace(/[^0-9]/g, "").slice(-10) : "") || s.name.toLowerCase();
      const existing = unifiedMap.get(key);
      if (existing) {
        existing.studentCount = Math.max(existing.studentCount, s.students?.length || 0);
        existing.regNo = existing.regNo || s.regNo;
        existing.place = existing.place || s.place;
        existing.source = "Registered Submission";
        if (Array.isArray(s.students) && s.students.length > 0) {
          existing.students = s.students;
        }
      } else {
        unifiedMap.set(key, {
          id: s.id,
          name: s.name,
          phone: s.phone,
          regNo: s.regNo,
          place: s.place,
          email: s.email,
          studentCount: s.students?.length || 0,
          hallCount: 0,
          students: s.students || [],
          lastActiveAt: (s as any).updatedAt || s.submittedAt || new Date().toISOString(),
          firstSeenAt: s.submittedAt || new Date().toISOString(),
          lastAction: "Submitted Excel / Students",
          totalActionsCount: 1,
          source: "Portal Submission",
          notes: ""
        });
      }
    });

    // Ingest cloud backups to enrich students data if available
    try {
      if (fs.existsSync(CLOUD_BACKUPS_FILE)) {
        const backups: any[] = JSON.parse(fs.readFileSync(CLOUD_BACKUPS_FILE, "utf-8"));
        backups.forEach(b => {
          if (!b.phone) return;
          const key = b.phone.replace(/[^0-9]/g, "").slice(-10);
          const existing = unifiedMap.get(key);
          if (existing) {
            if (b.payload?.students?.length) {
              existing.students = b.payload.students;
              existing.studentCount = Math.max(existing.studentCount, b.payload.students.length);
            }
            if (b.payload?.halls?.length) {
              existing.hallCount = Math.max(existing.hallCount, b.payload.halls.length);
            }
          }
        });
      }
    } catch (e) {}

    const userList = Array.from(unifiedMap.values());
    // Sort by lastActiveAt descending
    userList.sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());

    res.json({ users: userList });
  } catch (err: any) {
    console.error("Error in /api/crm-users:", err);
    res.status(500).json({ error: err.message || "Failed to load CRM users" });
  }
});

// Update notes or details for a CRM user
app.patch("/api/crm-users/:id", requireSuperAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const { notes, phone, name, place } = req.body;
    let users = loadTrackedUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx !== -1) {
      if (notes !== undefined) users[idx].notes = notes;
      if (phone !== undefined) users[idx].phone = phone;
      if (name !== undefined) users[idx].name = name;
      if (place !== undefined) users[idx].place = place;
      saveTrackedUsers(users);
      res.json({ success: true, user: users[idx] });
    } else {
      res.status(404).json({ error: "User not found" });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// CLOUD BACKUP & RESTORE BY PHONE (Prevent user data loss)
const CLOUD_BACKUPS_FILE = path.join(process.cwd(), "cloud_backups.json");

app.post("/api/cloud-backup", (req, res) => {
  try {
    const { phone, madrasaName, regNo, place, payload } = req.body;
    if (!phone || !payload) {
      res.status(400).json({ error: "Phone and backup payload are required." });
      return;
    }

    const cleanPhone = phone.replace(/[^0-9]/g, "");
    let backups: any[] = [];
    if (fs.existsSync(CLOUD_BACKUPS_FILE)) {
      try {
        backups = JSON.parse(fs.readFileSync(CLOUD_BACKUPS_FILE, "utf-8"));
      } catch (e) {}
    }

    const nowIso = new Date().toISOString();
    const existingIdx = backups.findIndex(b => b.phone && b.phone.replace(/[^0-9]/g, "").slice(-10) === cleanPhone.slice(-10));
    
    const record = {
      phone,
      madrasaName: madrasaName || "Madrasa",
      regNo: regNo || "",
      place: place || "",
      payload,
      updatedAt: nowIso
    };

    if (existingIdx !== -1) {
      backups[existingIdx] = record;
    } else {
      backups.unshift(record);
    }

    fs.writeFileSync(CLOUD_BACKUPS_FILE, JSON.stringify(backups, null, 2), "utf-8");
    res.json({ success: true, message: "Backup saved to Cloud successfully.", updatedAt: nowIso });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/cloud-backup/:phone", (req, res) => {
  try {
    const cleanPhone = req.params.phone.replace(/[^0-9]/g, "");
    if (!cleanPhone) {
      res.status(400).json({ error: "Invalid phone number." });
      return;
    }

    let backups: any[] = [];
    if (fs.existsSync(CLOUD_BACKUPS_FILE)) {
      try {
        backups = JSON.parse(fs.readFileSync(CLOUD_BACKUPS_FILE, "utf-8"));
      } catch (e) {}
    }

    const found = backups.find(b => b.phone && b.phone.replace(/[^0-9]/g, "").slice(-10) === cleanPhone.slice(-10));
    if (found) {
      res.json({ success: true, backup: found });
    } else {
      res.status(404).json({ error: "No cloud backup found for this WhatsApp phone number." });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// System Configuration API (Dual-sync with Firestore & Server Persistence)
app.get("/api/system-config", (req, res) => {
  try {
    if (fs.existsSync(SYSTEM_CONFIG_FILE)) {
      const data = JSON.parse(fs.readFileSync(SYSTEM_CONFIG_FILE, "utf-8"));
      res.json({ success: true, config: data });
    } else {
      res.json({ success: true, config: null });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/system-config", requireSuperAdmin, (req, res) => {
  try {
    const config = req.body;
    if (!config || typeof config !== "object") {
      res.status(400).json({ error: "Invalid configuration payload" });
      return;
    }
    const updated = {
      ...config,
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(SYSTEM_CONFIG_FILE, JSON.stringify(updated, null, 2), "utf-8");
    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Class Subject Directory API (Dual-sync with Server File & Cloud Firestore)
app.get("/api/subject-directory", (req, res) => {
  try {
    if (fs.existsSync(SUBJECT_DIRECTORY_FILE)) {
      const data = fs.readFileSync(SUBJECT_DIRECTORY_FILE, "utf-8");
      const parsed = JSON.parse(data);
      if (parsed && typeof parsed === "object" && parsed.directory && typeof parsed.directory === "object") {
        return res.json({
          success: true,
          directory: parsed.directory,
          categories: Array.isArray(parsed.categories) ? parsed.categories : null,
        });
      }
      return res.json({ success: true, directory: parsed, categories: null });
    }
    return res.json({ success: true, directory: null, categories: null });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/subject-directory", requireSuperAdmin, (req, res) => {
  try {
    const { directory, categories } = req.body;
    if (!directory || typeof directory !== "object") {
      return res.status(400).json({ error: "Invalid directory data" });
    }
    let existingCategories: any[] | null = null;
    if (!Array.isArray(categories) && fs.existsSync(SUBJECT_DIRECTORY_FILE)) {
      try {
        const existing = JSON.parse(fs.readFileSync(SUBJECT_DIRECTORY_FILE, "utf-8"));
        if (existing && Array.isArray(existing.categories)) {
          existingCategories = existing.categories;
        }
      } catch (e) {}
    }
    const payload = {
      directory,
      ...(Array.isArray(categories) ? { categories } : existingCategories ? { categories: existingCategories } : {}),
    };
    fs.writeFileSync(SUBJECT_DIRECTORY_FILE, JSON.stringify(payload, null, 2), "utf-8");
    return res.json({ success: true, directory, categories: payload.categories || null });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Class-wise Hifz Syllabus API (Editable by SuperAdmin, Readable by Sadar/Usthad Portals)
app.get("/api/hifz-syllabus", (req, res) => {
  try {
    if (fs.existsSync(HIFZ_SYLLABUS_FILE)) {
      const data = fs.readFileSync(HIFZ_SYLLABUS_FILE, "utf-8");
      const parsed = JSON.parse(data);
      if (parsed && typeof parsed === "object" && parsed.classes && typeof parsed.classes === "object") {
        return res.json({ success: true, syllabus: parsed });
      }
    }
    return res.json({
      success: true,
      syllabus: {
        syllabusTitle: "Memorize quran",
        academicCode: "",
        classes: {},
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/hifz-syllabus", requireSuperAdmin, (req, res) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== "object" || !payload.classes || typeof payload.classes !== "object") {
      return res.status(400).json({ error: "Invalid Hifz syllabus payload" });
    }
    const updated = {
      syllabusTitle: typeof payload.syllabusTitle === "string" && payload.syllabusTitle.trim() ? payload.syllabusTitle.trim() : "Memorize quran",
      academicCode: typeof payload.academicCode === "string" ? payload.academicCode.trim() : "",
      classes: payload.classes,
      updatedAt: new Date().toISOString(),
      updatedBy: typeof payload.updatedBy === "string" ? payload.updatedBy : "SuperAdmin",
    };
    fs.writeFileSync(HIFZ_SYLLABUS_FILE, JSON.stringify(updated, null, 2), "utf-8");
    return res.json({ success: true, syllabus: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Madrasa Print Licenses API (Dual-sync with Server & Cloud Firestore)
const MADRASA_LICENSES_FILE = path.join(process.cwd(), "madrasa_licenses.json");
let licensesMemoryCache: Record<string, any> | null = null;

function loadLicensesMap(): Record<string, any> {
  if (licensesMemoryCache) return licensesMemoryCache;
  try {
    if (fs.existsSync(MADRASA_LICENSES_FILE)) {
      licensesMemoryCache = JSON.parse(fs.readFileSync(MADRASA_LICENSES_FILE, "utf-8"));
      return licensesMemoryCache || {};
    }
  } catch (e) {}
  licensesMemoryCache = {};
  return licensesMemoryCache;
}

function saveLicensesMap(map: Record<string, any>) {
  licensesMemoryCache = map;
  try {
    fs.writeFileSync(MADRASA_LICENSES_FILE, JSON.stringify(map, null, 2), "utf-8");
  } catch (e) {}
}

app.get("/api/licenses", (req, res) => {
  try {
    const map = loadLicensesMap();
    res.json({ success: true, licenses: map });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Single Madrasa License Verification Endpoint (Authoritative Server Check with Multi-Key Lookup)
app.get("/api/licenses/verify/:key", (req, res) => {
  try {
    const rawKey = req.params.key;
    const cleanKey = decodeURIComponent(rawKey || "").trim();
    if (!cleanKey) {
      res.json({ success: true, isPaid: false });
      return;
    }
    const map = loadLicensesMap();
    let lic = map[cleanKey];

    if (!lic) {
      const cleanPhone = cleanKey.replace(/\D/g, "");
      const p10 = cleanPhone.slice(-10);
      if (p10.length === 10) {
        lic = map[p10] || map[`91${p10}`];
      }
    }

    if (!lic) {
      lic = Object.values(map).find((item: any) => {
        if (!item) return false;
        if (item.email && item.email.trim().toLowerCase() === cleanKey.toLowerCase()) return true;
        if (item.regNo && item.regNo.trim().toLowerCase() === cleanKey.toLowerCase()) return true;
        if (item.madrasaName && item.madrasaName.trim().toLowerCase() === cleanKey.toLowerCase()) return true;
        if (item.phone) {
          const itemP = String(item.phone).replace(/\D/g, "").slice(-10);
          const reqP = cleanKey.replace(/\D/g, "").slice(-10);
          if (itemP && reqP && itemP.length === 10 && itemP === reqP) return true;
        }
        return false;
      });
    }

    if (!lic) {
      res.json({ success: true, isPaid: false });
      return;
    }
    const isPaid = lic.status === "paid" && (!lic.expiresAt || new Date(lic.expiresAt).getTime() > Date.now());
    res.json({ success: true, isPaid, license: lic });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/licenses", requireSuperAdmin, (req, res) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== "object") {
      res.status(400).json({ error: "Invalid license payload" });
      return;
    }

    const current = loadLicensesMap();
    let updated = { ...current };
    
    if (payload.madrasaId || payload.regNo || payload.madrasaName || payload.phone || payload.email) {
      const key = payload.madrasaId || payload.regNo || payload.madrasaName || payload.phone || payload.email;
      const licObj = {
        ...payload,
        updatedAt: new Date().toISOString()
      };
      updated[key] = licObj;
      if (payload.regNo) updated[payload.regNo] = licObj;
      if (payload.madrasaName) updated[payload.madrasaName] = licObj;
      if (payload.email) updated[String(payload.email).trim().toLowerCase()] = licObj;
      if (payload.phone) {
        const cleanPhone = String(payload.phone).replace(/\D/g, "");
        const p10 = cleanPhone.slice(-10);
        if (p10.length === 10) {
          updated[p10] = licObj;
          updated[`91${p10}`] = licObj;
        }
      }
    } else {
      updated = { ...current, ...payload };
    }
    
    saveLicensesMap(updated);
    res.json({ success: true, licenses: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/licenses/activate", requireSuperAdmin, (req, res) => {
  try {
    const { key, madrasaName, regNo, phone, email, plan, durationMonths, amountPaid, activatedBy, notes } = req.body || {};
    if (!key && !regNo && !madrasaName && !phone && !email) {
      res.status(400).json({ error: "Missing madrasa key or identity" });
      return;
    }

    const adminEmail = (req as any).verifiedAdminEmail || activatedBy || "superadmin";

    const primaryKey = key || regNo || madrasaName || phone || email;
    const current = loadLicensesMap();
    const months = Number(durationMonths) || 12;
    const expiresAt = new Date(Date.now() + months * 30 * 24 * 3600 * 1000).toISOString();
    const detectedEmail = email || (String(primaryKey).includes("@") ? String(primaryKey).trim().toLowerCase() : undefined);
    
    const licenseObj = {
      madrasaId: primaryKey,
      madrasaName: madrasaName || primaryKey,
      regNo: regNo || "",
      phone: phone || "",
      email: detectedEmail,
      status: "paid",
      plan: plan || "bundle",
      durationMonths: months,
      amountPaid: amountPaid ?? 399,
      activatedAt: new Date().toISOString(),
      expiresAt,
      activatedBy: adminEmail,
      notes: notes || "Activated via WhatsApp payment verification"
    };

    current[primaryKey] = licenseObj;
    if (regNo) current[regNo] = licenseObj;
    if (madrasaName) current[madrasaName] = licenseObj;
    if (detectedEmail) current[detectedEmail] = licenseObj;
    if (phone) {
      const cleanPhone = String(phone).replace(/\D/g, "");
      const p10 = cleanPhone.slice(-10);
      if (p10.length === 10) {
        current[p10] = licenseObj;
        current[`91${p10}`] = licenseObj;
      }
    }

    saveLicensesMap(current);
    res.json({ success: true, license: licenseObj });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Published Exam Results & Tarbiyah Cycles Server Cache (Zero-Cost Free-Tier Optimizer)
const PUBLISHED_RESULTS_FILE = path.join(process.cwd(), "published_results.json");
const TARBIYAH_CYCLES_FILE = path.join(process.cwd(), "tarbiyah_cycles.json");

let resultsMemoryCache: Record<string, any> | null = null;
let tarbiyahMemoryCache: Record<string, any> | null = null;

function loadPublishedResultsMap(): Record<string, any> {
  if (resultsMemoryCache) return resultsMemoryCache;
  try {
    if (fs.existsSync(PUBLISHED_RESULTS_FILE)) {
      resultsMemoryCache = JSON.parse(fs.readFileSync(PUBLISHED_RESULTS_FILE, "utf-8"));
      return resultsMemoryCache || {};
    }
  } catch (e) {}
  resultsMemoryCache = {};
  return resultsMemoryCache;
}

function savePublishedResultsMap(map: Record<string, any>) {
  resultsMemoryCache = map;
  try {
    fs.writeFileSync(PUBLISHED_RESULTS_FILE, JSON.stringify(map, null, 2), "utf-8");
  } catch (e) {}
}

function loadTarbiyahCyclesMap(): Record<string, any> {
  if (tarbiyahMemoryCache) return tarbiyahMemoryCache;
  try {
    if (fs.existsSync(TARBIYAH_CYCLES_FILE)) {
      tarbiyahMemoryCache = JSON.parse(fs.readFileSync(TARBIYAH_CYCLES_FILE, "utf-8"));
      return tarbiyahMemoryCache || {};
    }
  } catch (e) {}
  tarbiyahMemoryCache = {};
  return tarbiyahMemoryCache;
}

function saveTarbiyahCyclesMap(map: Record<string, any>) {
  tarbiyahMemoryCache = map;
  try {
    fs.writeFileSync(TARBIYAH_CYCLES_FILE, JSON.stringify(map, null, 2), "utf-8");
  } catch (e) {}
}

function mergeTarbiyahCyclesSafely(
  existingCycle: any,
  incomingCycle: any,
  deletedStudentIds?: Set<string>
): any {
  if (!existingCycle || typeof existingCycle !== "object") return incomingCycle;
  if (!incomingCycle || typeof incomingCycle !== "object") return existingCycle;
  if (
    existingCycle.id &&
    incomingCycle.id &&
    existingCycle.id !== incomingCycle.id
  ) {
    return incomingCycle;
  }

  const exRecords = existingCycle.records && typeof existingCycle.records === "object" ? existingCycle.records : {};
  const inRecords = incomingCycle.records && typeof incomingCycle.records === "object" ? incomingCycle.records : {};
  const allClasses = new Set([...Object.keys(exRecords), ...Object.keys(inRecords)]);
  const mergedRecords: Record<string, Record<string, any>> = {};

  allClasses.forEach((cls) => {
    const exCls = exRecords[cls] && typeof exRecords[cls] === "object" ? exRecords[cls] : {};
    const inCls = inRecords[cls] && typeof inRecords[cls] === "object" ? inRecords[cls] : {};
    const allStudents = new Set([...Object.keys(exCls), ...Object.keys(inCls)]);
    const nextCls: Record<string, any> = {};

    allStudents.forEach((sid) => {
      if (deletedStudentIds && deletedStudentIds.has(sid)) return;
      const exRec = exCls[sid];
      const inRec = inCls[sid];
      if (!inRec) {
        if (exRec && (exRec.parentVerified || exRec.teacherEvaluatedAt || Object.keys(exRec.teacherScores || {}).length > 0)) {
          nextCls[sid] = exRec;
        }
        return;
      }
      if (!exRec) {
        nextCls[sid] = inRec;
        return;
      }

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
      const takeExTeacher = Boolean(exHasTeacher && exTTime > inTTime);

      if (!takeExParent && !takeExTeacher) {
        nextCls[sid] = inRec;
        return;
      }

      const pSrc = takeExParent ? exRec : inRec;
      const tSrc = takeExTeacher ? exRec : inRec;
      const totalParentPoints = Number(pSrc.totalParentPoints) || 0;
      const maxParentPoints = Number(pSrc.maxParentPoints) || 0;
      const totalTeacherPoints = Number(tSrc.totalTeacherPoints) || 0;
      const maxTeacherPoints = Number(tSrc.maxTeacherPoints) || 0;
      const bonusPointsTotal = (Number(pSrc.bonusPointsTotal) || 0) + (Number(tSrc.bonusPointsTotal) || 0)
        ? Math.max(Number(pSrc.bonusPointsTotal) || 0, Number(tSrc.bonusPointsTotal) || 0)
        : 0;
      const totalScore = totalParentPoints + totalTeacherPoints;
      const maxTotalScore = maxParentPoints + maxTeacherPoints;
      const mergedPeriodLogs = {
        ...((inRec.periodLogs || exRec.periodLogs) ? {
          parent: (pSrc.periodLogs?.parent || inRec.periodLogs?.parent || exRec.periodLogs?.parent),
          teacher: (tSrc.periodLogs?.teacher || inRec.periodLogs?.teacher || exRec.periodLogs?.teacher),
        } : {}),
      };

      nextCls[sid] = {
        ...inRec,
        parentScores: pSrc.parentScores || {},
        parentBonusScores: pSrc.parentBonusScores || inRec.parentBonusScores || exRec.parentBonusScores,
        parentVerified: Boolean(pSrc.parentVerified),
        parentEvaluatedAt: pSrc.parentEvaluatedAt,
        parentEvaluatorName: pSrc.parentEvaluatorName,
        totalParentPoints,
        maxParentPoints,
        teacherScores: tSrc.teacherScores || {},
        teacherBonusScores: tSrc.teacherBonusScores || inRec.teacherBonusScores || exRec.teacherBonusScores,
        teacherEvaluatedAt: tSrc.teacherEvaluatedAt,
        teacherEvaluatorName: tSrc.teacherEvaluatorName,
        totalTeacherPoints,
        maxTeacherPoints,
        ...(Object.keys(mergedPeriodLogs).length > 0 ? { periodLogs: mergedPeriodLogs } : {}),
        ...(bonusPointsTotal > 0 ? { bonusPointsTotal } : {}),
        totalScore,
        maxTotalScore,
        percentage: maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 100) : 0,
      };
    });

    if (Object.keys(nextCls).length > 0) {
      mergedRecords[cls] = nextCls;
    }
  });

  const mergedHistory =
    Array.isArray(incomingCycle.publishHistory) && incomingCycle.publishHistory.length >= (Array.isArray(existingCycle.publishHistory) ? existingCycle.publishHistory.length : 0)
      ? incomingCycle.publishHistory
      : (existingCycle.publishHistory || incomingCycle.publishHistory);

  return {
    ...incomingCycle,
    ...(Array.isArray(mergedHistory) ? { publishHistory: mergedHistory } : {}),
    records: mergedRecords,
  };
}

app.get("/api/results/:madrasaId/:timetableId?", (req, res) => {
  try {
    const { madrasaId, timetableId } = req.params;
    const map = loadPublishedResultsMap();
    const key = timetableId ? `${madrasaId}_${timetableId}` : madrasaId;
    const cached = map[key] || map[madrasaId];
    if (cached) {
      res.json({ success: true, data: cached });
    } else {
      res.status(404).json({ success: false, error: "Not cached on server" });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/results/:madrasaId/:timetableId?", (req, res) => {
  try {
    const { madrasaId, timetableId } = req.params;
    const payload = req.body;
    if (!payload || typeof payload !== "object") {
      res.status(400).json({ error: "Invalid result payload" });
      return;
    }
    const map = loadPublishedResultsMap();
    const key = timetableId ? `${madrasaId}_${timetableId}` : madrasaId;
    map[key] = payload;
    map[madrasaId] = payload;
    savePublishedResultsMap(map);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/tarbiyah/:madrasaId", async (req, res) => {
  try {
    const { madrasaId } = req.params;
    if (!isSafeParamKey(madrasaId)) {
      res.status(400).json({ success: false, error: "Invalid madrasa ID" });
      return;
    }
    const verified = await getBearerSessionFromRequest(req);
    if (!verified) {
      res.status(401).json({ success: false, error: "Unauthorized: Sign in required." });
      return;
    }
    const isSuper = verified.emailVerified && isAuthorizedAdminOrAccounts(verified.email);
    const normId = madrasaId.trim().replace(/\s+/g, "_").toLowerCase();
    const map = loadTarbiyahCyclesMap();
    const cached = map[madrasaId] || map[normId];
    if (!cached) {
      res.status(404).json({ success: false, error: "Not cached on server" });
      return;
    }
    const hasAccess =
      isSuper ||
      (cached.ownerUid
        ? cached.ownerUid === verified.uid
        : doesUsthadStoreMatchOwner(verified.uid, madrasaId, normId));
    if (!hasAccess) {
      res.status(403).json({ success: false, error: "Forbidden: Access denied for this institution." });
      return;
    }
    res.json({ success: true, data: cached });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/tarbiyah/:madrasaId", async (req, res) => {
  try {
    const { madrasaId } = req.params;
    if (!isSafeParamKey(madrasaId)) {
      res.status(400).json({ error: "Invalid madrasa ID" });
      return;
    }
    const verified = await getBearerSessionFromRequest(req);
    if (!verified) {
      res.status(401).json({ error: "Unauthorized: Sign in required." });
      return;
    }
    const isSuper = verified.emailVerified && isAuthorizedAdminOrAccounts(verified.email);
    const normId = madrasaId.trim().replace(/\s+/g, "_").toLowerCase();
    const payload = req.body;
    if (!payload || typeof payload !== "object") {
      res.status(400).json({ error: "Invalid tarbiyah payload" });
      return;
    }
    const map = loadTarbiyahCyclesMap();
    const existingEntry = map[normId] || map[madrasaId];
    if (existingEntry?.ownerUid && existingEntry.ownerUid !== verified.uid && !isSuper) {
      res.status(403).json({ error: "Forbidden: Institution data belongs to another owner." });
      return;
    }

    const ownerUid = existingEntry?.ownerUid || verified.uid;
    if (payload.schemaVersion === 2 || Array.isArray(payload.cycles)) {
      const deletedSet = new Set<string>(
        [
          ...(Array.isArray(existingEntry?.deletedIds) ? existingEntry.deletedIds : []),
          ...(Array.isArray(payload.deletedIds) ? payload.deletedIds : []),
        ]
          .map((id: any) => String(id || "").trim())
          .filter(Boolean)
      );
      const exById = new Map<string, any>();
      (Array.isArray(existingEntry?.cycles) ? existingEntry.cycles : existingEntry?.id ? [existingEntry] : []).forEach(
        (c: any) => {
          if (c?.id && !deletedSet.has(c.id)) exById.set(c.id, c);
        }
      );
      const mergedCycles = (Array.isArray(payload.cycles) ? payload.cycles : [])
        .filter((c: any) => c?.id && !deletedSet.has(c.id))
        .map((c: any) => ({
          ...mergeTarbiyahCyclesSafely(exById.get(c.id) || null, c),
          schemaVersion: 2,
          ownerUid,
        }));
      const activeCycle =
        mergedCycles.find((c: any) => c.id === payload.activeCycleId) || mergedCycles[0] || null;
      const storedObj = {
        schemaVersion: 2,
        ownerUid,
        activeCycleId: activeCycle?.id || null,
        cycle: activeCycle,
        cycles: mergedCycles,
        deletedIds: Array.from(deletedSet).slice(-200),
        updatedAt: new Date().toISOString(),
      };
      map[normId] = storedObj;
      if (madrasaId !== normId) map[madrasaId] = storedObj;
      saveTarbiyahCyclesMap(map);

      // Mirror updated v2 cycles immediately into owned usthadPortalStore records so Parent & Usthad Portals stay synced
      try {
        const uStore = loadUsthadPortalStore();
        let uModified = false;
        const cycleById = new Map<string, any>();
        mergedCycles.forEach((mc: any) => {
          if (mc?.id) cycleById.set(mc.id, mc);
        });
        Object.entries(uStore).forEach(([storeKey, instRec]: [string, any]) => {
          if (!instRec || typeof instRec !== "object") return;
          const normReg = String(instRec.madrasaProfile?.madrasaRegNo || "").trim().replace(/\s+/g, "_").toLowerCase();
          const normName = String(instRec.madrasaProfile?.madrasaName || "").trim().replace(/\s+/g, "_").toLowerCase();
          const matchesInst =
            storeKey === madrasaId ||
            storeKey === normId ||
            storeKey === verified.uid ||
            (normReg && normReg === normId) ||
            (normName && normName === normId) ||
            instRec.ownerUid === verified.uid;
          if (!matchesInst) return;
          const canEdit = isSuper || !instRec.ownerUid || instRec.ownerUid === verified.uid || storeKey === verified.uid;
          if (!canEdit) return;

          const exInstList = Array.isArray(instRec.tarbiyahCyclesList)
            ? instRec.tarbiyahCyclesList
            : instRec.tarbiyahCycle
            ? [instRec.tarbiyahCycle]
            : [];
          const exInstById = new Map<string, any>();
          exInstList.forEach((c: any) => {
            if (c?.id && !deletedSet.has(c.id)) exInstById.set(c.id, c);
          });

          const syncedList = mergedCycles.map((mc: any) => {
            const existingInStore = exInstById.get(mc.id) || null;
            return {
              ...mergeTarbiyahCyclesSafely(existingInStore, mc),
              schemaVersion: 2,
              ownerUid,
            };
          });
          const syncedPrimary =
            syncedList.find((c: any) => c.id === activeCycle?.id) || syncedList[0] || null;
          const prevDel: string[] = Array.isArray(instRec.deletedCycleIds) ? instRec.deletedCycleIds : [];
          const nextDel = Array.from(new Set([...prevDel, ...deletedSet])).slice(-200);

          uStore[storeKey] = {
            ...instRec,
            deletedCycleIds: nextDel,
            tarbiyahCyclesList: syncedList,
            tarbiyahCycle: syncedPrimary,
            updatedAt: new Date().toISOString(),
          };
          uModified = true;
        });
        if (uModified) {
          saveUsthadPortalStore(uStore);
        }
      } catch {}

      res.json({ success: true, data: storedObj });
      return;
    }

    const mergedPayload = {
      ...mergeTarbiyahCyclesSafely(existingEntry, payload),
      ownerUid,
    };
    map[normId] = mergedPayload;
    if (madrasaId !== normId) {
      map[madrasaId] = mergedPayload;
    }
    saveTarbiyahCyclesMap(map);
    res.json({ success: true, data: mergedPayload });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/tarbiyah/:madrasaId/:cycleId?", async (req, res) => {
  try {
    const { madrasaId, cycleId } = req.params;
    const targetCycleId = String(cycleId || madrasaId || "").trim();
    if (!isSafeParamKey(madrasaId) || (cycleId && !isSafeParamKey(cycleId))) {
      res.status(400).json({ success: false, error: "Invalid identifier" });
      return;
    }
    const verified = await getBearerSessionFromRequest(req);
    if (!verified) {
      res.status(401).json({ success: false, error: "Unauthorized: Sign in required." });
      return;
    }
    const isSuper = verified.emailVerified && isAuthorizedAdminOrAccounts(verified.email);
    const normMadrasa = madrasaId.trim().replace(/\s+/g, "_").toLowerCase();

    const map = loadTarbiyahCyclesMap();
    const candidateKeys = Array.from(new Set([targetCycleId, madrasaId, normMadrasa].filter(Boolean)));
    const existingCycleEntry = candidateKeys.map((k) => map[k]).find(Boolean);
    if (existingCycleEntry?.ownerUid && existingCycleEntry.ownerUid !== verified.uid && !isSuper) {
      res.status(403).json({ success: false, error: "Forbidden: Access denied for this institution." });
      return;
    }

    candidateKeys.forEach((k) => {
      const entry = map[k];
      if (!entry) return;
      if (entry.ownerUid && entry.ownerUid !== verified.uid && !isSuper) return;

      // For v2 container entries, remove ONLY targetCycleId when cycleId is provided
      if (cycleId && (entry.schemaVersion === 2 || Array.isArray(entry.cycles))) {
        const nextDeleted = Array.from(
          new Set([...(Array.isArray(entry.deletedIds) ? entry.deletedIds : []), targetCycleId])
        ).slice(-200);
        const remainingCycles = (Array.isArray(entry.cycles) ? entry.cycles : []).filter(
          (c: any) => c && c.id !== targetCycleId
        );
        const nextActive =
          entry.activeCycleId === targetCycleId
            ? remainingCycles[0] || null
            : remainingCycles.find((c: any) => c.id === entry.activeCycleId) || remainingCycles[0] || null;
        map[k] = {
          ...entry,
          schemaVersion: 2,
          activeCycleId: nextActive?.id || null,
          cycle: nextActive,
          cycles: remainingCycles,
          deletedIds: nextDeleted,
          updatedAt: new Date().toISOString(),
        };
        return;
      }

      if (cycleId && entry.id && entry.id !== cycleId && (k === madrasaId || k === normMadrasa)) return;
      delete map[k];
    });
    saveTarbiyahCyclesMap(map);

    // Also remove from any owned usthadPortalStore institution & stamp tombstone
    const store = loadUsthadPortalStore();
    let storeModified = false;
    Object.entries(store).forEach(([storeKey, instRec]: [string, any]) => {
      if (!instRec || typeof instRec !== "object") return;
      const matchesInst =
        storeKey === madrasaId ||
        storeKey === normMadrasa ||
        storeKey === verified.uid ||
        String(instRec.madrasaProfile?.madrasaRegNo || "").trim().replace(/\s+/g, "_").toLowerCase() === normMadrasa ||
        (Array.isArray(instRec.tarbiyahCyclesList) && instRec.tarbiyahCyclesList.some((c: any) => c?.id === targetCycleId)) ||
        instRec.tarbiyahCycle?.id === targetCycleId;
      if (!matchesInst) return;
      const canEdit = isSuper || !instRec.ownerUid || instRec.ownerUid === verified.uid || storeKey === verified.uid;
      if (!canEdit) return;

      const prevDel: string[] = Array.isArray(instRec.deletedCycleIds) ? instRec.deletedCycleIds : [];
      const nextDel = Array.from(new Set([...prevDel, targetCycleId])).slice(-200);
      const filteredList = Array.isArray(instRec.tarbiyahCyclesList)
        ? instRec.tarbiyahCyclesList.filter((c: any) => c && c.id !== targetCycleId)
        : [];
      const nextPrimary =
        instRec.tarbiyahCycle?.id === targetCycleId
          ? (filteredList[filteredList.length - 1] || null)
          : instRec.tarbiyahCycle;

      store[storeKey] = {
        ...instRec,
        deletedCycleIds: nextDel,
        tarbiyahCyclesList: filteredList,
        tarbiyahCycle: nextPrimary,
        updatedAt: new Date().toISOString(),
      };
      storeModified = true;
    });
    if (storeModified) {
      saveUsthadPortalStore(store);
    }

    res.json({ success: true, deletedCycleId: targetCycleId });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// QR CODE INSTANT CROSS-DEVICE LOGIN (WHATSAPP WEB MODEL)
// ==========================================
interface QRLoginSession {
  code: string;
  shortCode: string;
  status: "pending" | "authorized" | "expired";
  createdAt: number;
  sessionData?: any;
}
const qrLoginSessions: Record<string, QRLoginSession> = {};
const shortCodeMap: Record<string, string> = {}; // maps shortCode -> long code

// 1. Generate new QR session code (for laptop/browser)
app.post("/api/auth/qr-session", (req, res) => {
  try {
    const code = "qr_" + Date.now() + "_" + Math.random().toString(36).substring(2, 8);
    const shortCode = Math.floor(10000 + Math.random() * 90000).toString(); // 5 digit
    
    qrLoginSessions[code] = {
      code,
      shortCode,
      status: "pending",
      createdAt: Date.now()
    };
    shortCodeMap[shortCode] = code;
    
    // Cleanup old sessions > 10 mins
    const cutoff = Date.now() - 10 * 60 * 1000;
    Object.keys(qrLoginSessions).forEach(k => {
      if (qrLoginSessions[k].createdAt < cutoff) {
        delete shortCodeMap[qrLoginSessions[k].shortCode];
        delete qrLoginSessions[k];
      }
    });
    res.json({ success: true, code, shortCode });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Poll QR session status from desktop
app.get("/api/auth/qr-status/:code", (req, res) => {
  try {
    const { code } = req.params;
    const session = qrLoginSessions[code];
    if (!session) {
      res.json({ success: false, status: "expired" });
      return;
    }
    if (Date.now() - session.createdAt > 5 * 60 * 1000) {
      session.status = "expired";
      delete shortCodeMap[session.shortCode];
      res.json({ success: true, status: "expired" });
      return;
    }
    if (session.status === "authorized") {
      const data = session.sessionData;
      // Single-use: delete after returning
      delete shortCodeMap[session.shortCode];
      delete qrLoginSessions[code];
      res.json({ success: true, status: "authorized", sessionData: data });
      return;
    }
    res.json({ success: true, status: "pending" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Authorize QR code from mobile device
app.post("/api/auth/qr-authorize", (req, res) => {
  try {
    const { code, session, profile } = req.body || {};
    
    // Handle both long code or short code
    const actualCode = shortCodeMap[code] || code;

    if (!actualCode || !session) {
      res.status(400).json({ error: "Missing QR code or session" });
      return;
    }
    const qrSession = qrLoginSessions[actualCode];
    if (!qrSession || qrSession.status === "expired" || Date.now() - qrSession.createdAt > 5 * 60 * 1000) {
      res.status(400).json({ error: "QR Code has expired. Please refresh the QR code on your computer." });
      return;
    }
    qrSession.status = "authorized";
    qrSession.sessionData = { session, profile };
    res.json({ success: true, message: "Authorized successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// DEDICATED USTHAD PIN PORTAL & TWO-WAY CLOUD SYNC BRIDGE
// ==========================================
const USTHAD_PORTAL_SYNC_FILE = path.join(process.cwd(), "usthad_portal_sync.json");
let usthadPortalCache: Record<string, any> | null = null;

function loadUsthadPortalStore(): Record<string, any> {
  if (usthadPortalCache) return usthadPortalCache;
  try {
    if (fs.existsSync(USTHAD_PORTAL_SYNC_FILE)) {
      usthadPortalCache = JSON.parse(fs.readFileSync(USTHAD_PORTAL_SYNC_FILE, "utf-8")) || {};
      return usthadPortalCache!;
    }
  } catch (e) {
    console.error("Failed to read usthad_portal_sync.json:", e);
  }
  usthadPortalCache = {};
  return usthadPortalCache;
}

function saveUsthadPortalStore(store: Record<string, any>) {
  usthadPortalCache = store;
  try {
    fs.writeFileSync(USTHAD_PORTAL_SYNC_FILE, JSON.stringify(store, null, 2), "utf-8");
  } catch (e) {
    console.error("Failed to write usthad_portal_sync.json:", e);
  }
}

function normalizeServerClass(raw?: string | number | null): string {
  if (raw === undefined || raw === null) return "Class 1";
  const str = String(raw).trim();
  if (!str) return "Class 1";
  const digits = str.match(/\d+/);
  if (digits) return `Class ${parseInt(digits[0], 10)}`;
  return str.startsWith("Class ") ? str : `Class ${str}`;
}

function normalizeServerDivision(raw?: string | null): string {
  const clean = String(raw || "").trim().toUpperCase();
  return clean || "A";
}

function filterStudentsForUsthadScope(students: any[], usthad: any): any[] {
  const assignedList = Array.isArray(usthad?.assignedClasses) && usthad.assignedClasses.length > 0
    ? usthad.assignedClasses.map(normalizeServerClass)
    : [normalizeServerClass(usthad?.classLevel)];
  const targetDiv = usthad?.division && usthad.division !== "All" ? normalizeServerDivision(usthad.division) : "All";
  return (Array.isArray(students) ? students : []).filter((s) => {
    if (!s || s.isActive === false) return false;
    if (!assignedList.includes(normalizeServerClass(s.classLevel))) return false;
    if (targetDiv !== "All" && normalizeServerDivision(s.division) !== targetDiv) return false;
    return true;
  });
}

function resolveServerActiveTerm(rec: any): string {
  const t = rec?.madrasaProfile?.activeExamTerm || rec?.examTerm || "quarterly";
  return t === "quarterly" || t === "half_yearly" || t === "annual" || t === "model" ? t : "quarterly";
}

function ensureServerTermBucket(rec: any, term: string, nowIso: string) {
  rec.resultsByTerm = rec.resultsByTerm && typeof rec.resultsByTerm === "object" ? rec.resultsByTerm : {};
  if (!rec.resultsByTerm[term]) {
    const isActive = resolveServerActiveTerm(rec) === term;
    rec.resultsByTerm[term] = {
      examTitle: rec.examTitle || "പരീക്ഷാ ഫലം",
      classes: isActive ? (rec.resultsClasses || {}) : {},
      classSubmissions: isActive ? (rec.classSubmissions || {}) : {},
      updatedAt: nowIso,
    };
  }
  return rec.resultsByTerm[term];
}

function buildScopedStateForUsthad(instRecord: any, usthad: any) {
  const assignedList = Array.isArray(usthad?.assignedClasses) && usthad.assignedClasses.length > 0
    ? usthad.assignedClasses.map(normalizeServerClass)
    : [normalizeServerClass(usthad?.classLevel)];
  const targetCls = normalizeServerClass(usthad?.classLevel);
  const targetDiv = usthad?.division && usthad.division !== "All" ? normalizeServerDivision(usthad.division) : "All";
  const activeTerm = resolveServerActiveTerm(instRecord);

  const scopedStudents = filterStudentsForUsthadScope(instRecord.students || [], usthad);

  const scopeEntries = (arr: any[]) =>
    targetDiv === "All"
      ? arr
      : arr.filter((r: any) => normalizeServerDivision(r?.division) === targetDiv);

  const rawByTerm = instRecord.resultsByTerm && typeof instRecord.resultsByTerm === "object" ? instRecord.resultsByTerm : {};
  const scopedResultsByTerm: Record<string, any> = {};
  Object.entries(rawByTerm).forEach(([tKey, tSnap]: [string, any]) => {
    if (!tSnap || typeof tSnap !== "object") return;
    const termClasses: Record<string, any> = {};
    const termSubmissions: Record<string, any> = {};
    assignedList.forEach((cKey) => {
      const tClsArr = Array.isArray(tSnap.classes?.[cKey]) ? tSnap.classes[cKey] : [];
      termClasses[cKey] = scopeEntries(tClsArr);
      if (tSnap.classSubmissions?.[cKey]) {
        termSubmissions[cKey] = tSnap.classSubmissions[cKey];
      }
    });
    scopedResultsByTerm[tKey] = {
      examTitle: tSnap.examTitle,
      classes: termClasses,
      classSubmissions: termSubmissions,
      isPublishedToParents: tSnap.isPublishedToParents,
      publishedAt: tSnap.publishedAt,
      updatedAt: tSnap.updatedAt,
    };
  });

  const rawResults = scopedResultsByTerm[activeTerm]?.classes || instRecord.resultsClasses || {};
  const scopedResults: Record<string, any> = {};
  const scopedSubmissions: Record<string, any> = {};
  assignedList.forEach((cKey) => {
    const classResultArr = Array.isArray(rawResults[cKey]) ? rawResults[cKey] : [];
    scopedResults[cKey] = scopeEntries(classResultArr);
    if (instRecord.classSubmissions?.[cKey]) {
      scopedSubmissions[cKey] = instRecord.classSubmissions[cKey];
    }
  });

  if (!scopedResultsByTerm[activeTerm]) {
    scopedResultsByTerm[activeTerm] = {
      examTitle: instRecord.examTitle || "പരീക്ഷാ ഫലം",
      classes: scopedResults,
      classSubmissions: scopedSubmissions,
      updatedAt: instRecord.updatedAt,
    };
  }

  const scopeTarbiyahObj = (tcObj: any) => {
    if (!tcObj || tcObj.isArchived || tcObj.status === "draft") return null;
    const clone = { ...tcObj };
    const rawRecs = clone.records || {};
    const scopedClsRecs: Record<string, any> = {};
    assignedList.forEach((cKey) => {
      const clsRecs = rawRecs[cKey] || {};
      const scopedSub: Record<string, any> = {};
      Object.entries(clsRecs).forEach(([sid, rec]: [string, any]) => {
        if (targetDiv === "All" || normalizeServerDivision(rec?.division) === targetDiv) {
          scopedSub[sid] = rec;
        }
      });
      scopedClsRecs[cKey] = scopedSub;
    });
    clone.records = scopedClsRecs;
    return clone;
  };

  const tarbiyahCycle = scopeTarbiyahObj(instRecord.tarbiyahCycle);
  const rawTarList = Array.isArray(instRecord.tarbiyahCyclesList) && instRecord.tarbiyahCyclesList.length > 0
    ? instRecord.tarbiyahCyclesList
    : instRecord.tarbiyahCycle
    ? [instRecord.tarbiyahCycle]
    : [];
  const tarbiyahCyclesList = rawTarList.map(scopeTarbiyahObj).filter(Boolean);

  const rawFeeRules = Array.isArray(instRecord.feeRules) ? instRecord.feeRules : [];
  const scopedFeeRules = rawFeeRules.filter((r: any) => {
    if (!r) return false;
    if (r.createdByUsthadId && usthad?.id && r.createdByUsthadId !== usthad.id) return false;
    if (Array.isArray(r.applicableClasses) && r.applicableClasses.length > 0 && !r.applicableClasses.includes("All")) {
      return r.applicableClasses.some((c: string) => normalizeServerClass(c) === targetCls);
    }
    return true;
  });

  const scopedStudentIds = new Set(scopedStudents.map((s: any) => s.id));
  const rawFeePayments = Array.isArray(instRecord.feePayments) ? instRecord.feePayments : [];
  const scopedFeePayments = rawFeePayments.filter((p: any) => {
    if (!p) return false;
    if (p.studentId && scopedStudentIds.has(p.studentId)) return true;
    if (normalizeServerClass(p.classLevel) !== targetCls) return false;
    if (targetDiv !== "All" && normalizeServerDivision(p.division) !== targetDiv) return false;
    return true;
  });

  const rawFeeRefunds = Array.isArray(instRecord.feeRefunds) ? instRecord.feeRefunds : [];
  const scopedFeeRefunds = rawFeeRefunds.filter((rf: any) => {
    if (!rf) return false;
    if (rf.studentId && scopedStudentIds.has(rf.studentId)) return true;
    if (normalizeServerClass(rf.classLevel) !== targetCls) return false;
    if (targetDiv !== "All" && normalizeServerDivision(rf.division) !== targetDiv) return false;
    return true;
  });

  const activeSubs =
    scopedResultsByTerm[activeTerm]?.classSubmissions?.[targetCls] ||
    instRecord.classSubmissions?.[targetCls];

  // Scope seating maps cleanly to this class's students
  const scopedSeatingSummary: Record<string, any> = {};
  const scopedDailySeatingSummary: Record<string, any> = {};
  scopedStudentIds.forEach((sid) => {
    if (instRecord.seatingSummary?.[sid]) scopedSeatingSummary[sid] = instRecord.seatingSummary[sid];
    if (instRecord.dailySeatingSummary?.[sid]) scopedDailySeatingSummary[sid] = instRecord.dailySeatingSummary[sid];
  });

  return {
    updatedAt: instRecord.updatedAt || new Date().toISOString(),
    madrasaProfile: {
      ...(instRecord.madrasaProfile || {}),
      activeExamTerm: activeTerm,
    },
    classDivisionsMap: instRecord.classDivisionsMap || {},
    classTimetables: instRecord.classTimetables || {},
    examTitle: scopedResultsByTerm[activeTerm]?.examTitle || instRecord.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം 2026",
    examTerm: activeTerm,
    examSettings: instRecord.examSettings || null,
    students: scopedStudents,
    resultsClasses: scopedResults,
    classSubmissions: activeSubs ? { [targetCls]: activeSubs } : {},
    resultsByTerm: scopedResultsByTerm,
    tarbiyahCycle,
    tarbiyahCyclesList,
    seatingSummary: scopedSeatingSummary,
    dailySeatingSummary: scopedDailySeatingSummary,
    feeRules: scopedFeeRules,
    feePayments: scopedFeePayments,
    feeRefunds: scopedFeeRefunds,
  };
}

function isUsthadLockedOnServer(instRecord: any, u: any): boolean {
  if (!u) return false;
  const sec = instRecord?.pinSecurityByUsthad?.[u.id];
  return Boolean(u.isPinLocked || sec?.isLocked);
}

function doesUsthadPinMatch(instId: string, item: any, cleanPin: string): boolean {
  if (!item || !cleanPin) return false;
  if (item.pin && String(item.pin).trim() === cleanPin) return true;
  if (item.pinHash && instId) {
    const h = serverSha256Hex(`usthad:${instId}:${item.id}:${cleanPin}`);
    if (h === item.pinHash) return true;
  }
  return false;
}

function scrubUsthadSecretsForClient(u: any) {
  if (!u || typeof u !== "object") return u;
  const { pin: _p, pinHash: _ph, pinGlobalHash: _pgh, ...safe } = u;
  return safe;
}

function verifyUsthadCredentials(instRecord: any, usthadId?: string, pin?: string) {
  const cleanPin = String(pin || "").trim();
  if (!instRecord || !cleanPin) return null;
  const instId = String(instRecord.instId || "").trim();
  const list = Array.isArray(instRecord.usthads) ? instRecord.usthads : [];
  if (usthadId) {
    const u = list.find((item: any) => item?.isActive !== false && item.id === usthadId && doesUsthadPinMatch(instId, item, cleanPin));
    if (!u || isUsthadLockedOnServer(instRecord, u)) return null;
    return u;
  }
  const globalHash = instId ? serverSha256Hex(`usthad:${instId}::${cleanPin}`) : "";
  const u = list.find(
    (item: any) =>
      item?.isActive !== false &&
      (doesUsthadPinMatch(instId, item, cleanPin) || (globalHash && item.pinGlobalHash === globalHash))
  );
  if (!u || isUsthadLockedOnServer(instRecord, u)) return null;
  return u;
}

// 1. Sadar device publishes/refreshes institution snapshot & usthad registry
app.post("/api/usthad-portal/:instId/publish-snapshot", async (req, res) => {
  try {
    const { instId } = req.params;
    if (!isSafeParamKey(instId)) {
      res.status(400).json({ error: "Missing or invalid institution ID" });
      return;
    }
    const body = req.body || {};
    const store = loadUsthadPortalStore();
    const existingRecord = store[instId];

    const verified = await getBearerSessionFromRequest(req);
    const isAuthorizedSadarOrSuper = Boolean(
      verified && (verified.uid === instId || (verified.emailVerified && isAuthorizedAdminOrAccounts(verified.email)))
    );

    if (!isAuthorizedSadarOrSuper) {
      // Allow cold-start recovery ONLY when server cache has no record yet AND Usthad PIN verifies cleanly
      const usthadAuth = body.usthadAuth;
      const coldWarmVerified =
        !existingRecord &&
        usthadAuth &&
        Array.isArray(body.usthads) &&
        Boolean(verifyUsthadCredentials({ usthads: body.usthads, pinSecurityByUsthad: {} }, usthadAuth.usthadId, usthadAuth.pin));
      if (!coldWarmVerified) {
        res.status(verified ? 403 : 401).json({ error: "Unauthorized: Sadar sign-in required to update institution snapshot." });
        return;
      }
    }

    const existing = existingRecord || { pendingPatches: [], pinSecurityByUsthad: {} };
    const existingSecMap: Record<string, any> = existing.pinSecurityByUsthad || {};
    const prevUsthadMap = new Map<string, any>(
      (Array.isArray(existing.usthads) ? existing.usthads : []).map((u: any) => [u.id, u])
    );

    const existingSubs = existing.classSubmissions || {};
    const incomingSubs = body.classSubmissions && typeof body.classSubmissions === "object" ? body.classSubmissions : {};
    const mergedSubs: Record<string, any> = { ...existingSubs };
    Object.entries(incomingSubs).forEach(([clsK, incLock]: [string, any]) => {
      if (!incLock) return;
      const prevLock = existingSubs[clsK];
      if (!prevLock) {
        mergedSubs[clsK] = incLock;
        return;
      }
      const incTs = new Date(incLock.unlockedAt || incLock.submittedAt || 0).getTime();
      const prevTs = new Date(prevLock.unlockedAt || prevLock.submittedAt || 0).getTime();
      if (incTs >= prevTs) {
        mergedSubs[clsK] = incLock;
      }
    });

    const nextSecMap: Record<string, any> = { ...existingSecMap };
    const mergedUsthads = Array.isArray(body.usthads)
      ? body.usthads.map((u: any) => {
          if (!u) return u;
          const prevU = prevUsthadMap.get(u.id);
          const prevSec = existingSecMap[u.id] || {};
          const incomingPin = String(u.pin || "").trim();
          const pinChanged = prevU
            ? prevU.pin
              ? String(prevU.pin).trim() !== incomingPin
              : prevU.pinHash
              ? prevU.pinHash !== serverSha256Hex(`usthad:${instId}:${u.id}:${incomingPin}`)
              : false
            : false;
          const resetTs = u.lastPinResetAt ? new Date(u.lastPinResetAt).getTime() : 0;
          const lockedTs = prevSec.lockedAt ? new Date(prevSec.lockedAt).getTime() : 0;
          const explicitlyUnlocked = u.isPinLocked === false && resetTs > 0 && resetTs >= lockedTs;

          if (pinChanged || explicitlyUnlocked) {
            nextSecMap[u.id] = { attempts: 0, cooldownUntilMs: 0, isLocked: false, lockedAt: null };
            return {
              ...u,
              role: u.role === "sadar" || u.role === "staff" ? u.role : "class_usthad",
              isPinLocked: false,
              failedPinAttempts: 0,
              pinLockUntil: null,
              pinLockedAt: null,
            };
          }

          if (prevSec.isLocked) {
            return {
              ...u,
              role: u.role === "sadar" || u.role === "staff" ? u.role : "class_usthad",
              isPinLocked: true,
              pinLockedAt: prevSec.lockedAt || u.pinLockedAt || null,
            };
          }

          return {
            ...u,
            role: u.role === "sadar" || u.role === "staff" ? u.role : "class_usthad",
          };
        })
      : (existing.usthads || []);

    const nextActiveTerm =
      body.madrasaProfile?.activeExamTerm ||
      body.examTerm ||
      existing.madrasaProfile?.activeExamTerm ||
      existing.examTerm ||
      "quarterly";
    const mergedMadrasaProfile = {
      ...(existing.madrasaProfile || {}),
      ...(body.madrasaProfile || {}),
      activeExamTerm: nextActiveTerm,
    };
    const mergedByTerm: Record<string, any> = {
      ...(existing.resultsByTerm && typeof existing.resultsByTerm === "object" ? existing.resultsByTerm : {}),
      ...(body.resultsByTerm && typeof body.resultsByTerm === "object" ? body.resultsByTerm : {}),
    };
    const activeTermBucket = mergedByTerm[nextActiveTerm] || {};
    const incomingActiveTermSnap = body.resultsByTerm?.[nextActiveTerm] || {};
    mergedByTerm[nextActiveTerm] = {
      examTitle: body.examTitle || activeTermBucket.examTitle || existing.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം 2026",
      classes: body.resultsClasses || activeTermBucket.classes || existing.resultsClasses || {},
      classSubmissions: mergedSubs,
      isPublishedToParents:
        incomingActiveTermSnap.isPublishedToParents ??
        body.examSettings?.publishedTerms?.[nextActiveTerm] ??
        activeTermBucket.isPublishedToParents ??
        false,
      publishedAt: incomingActiveTermSnap.publishedAt ?? activeTermBucket.publishedAt,
      updatedAt: new Date().toISOString(),
    };

    const deletedIdSet = new Set<string>(
      (Array.isArray(body.deletedStudentIds) ? body.deletedStudentIds : (existing.deletedStudentIds || []))
        .map((d: any) => (typeof d === "string" ? d : d?.studentId))
        .filter(Boolean)
    );
    const deletedCycleSet = new Set<string>([
      ...(Array.isArray(existing.deletedCycleIds) ? existing.deletedCycleIds : []),
      ...(Array.isArray(body.deletedCycleIds) ? body.deletedCycleIds : []),
    ].map((id: any) => String(id || "").trim()).filter(Boolean));

    const existingCyclesById = new Map<string, any>();
    if (existing.tarbiyahCycle?.id && !deletedCycleSet.has(existing.tarbiyahCycle.id)) {
      existingCyclesById.set(existing.tarbiyahCycle.id, existing.tarbiyahCycle);
    }
    if (Array.isArray(existing.tarbiyahCyclesList)) {
      existing.tarbiyahCyclesList.forEach((c: any) => {
        if (c?.id && !deletedCycleSet.has(c.id)) existingCyclesById.set(c.id, c);
      });
    }
    const mergedTarbiyahCycle =
      body.tarbiyahCycle && !deletedCycleSet.has(body.tarbiyahCycle.id)
        ? mergeTarbiyahCyclesSafely(
            existingCyclesById.get(body.tarbiyahCycle.id) || existing.tarbiyahCycle,
            body.tarbiyahCycle,
            deletedIdSet
          )
        : existing.tarbiyahCycle && !deletedCycleSet.has(existing.tarbiyahCycle.id)
        ? existing.tarbiyahCycle
        : null;
    const mergedTarbiyahCyclesList =
      Array.isArray(body.tarbiyahCyclesList)
        ? body.tarbiyahCyclesList
            .filter((incC: any) => incC?.id && !deletedCycleSet.has(incC.id))
            .map((incC: any) =>
              mergeTarbiyahCyclesSafely(
                (incC?.id && existingCyclesById.get(incC.id)) || null,
                incC,
                deletedIdSet
              )
            )
        : (existing.tarbiyahCyclesList || (mergedTarbiyahCycle ? [mergedTarbiyahCycle] : [])).filter(
            (c: any) => c?.id && !deletedCycleSet.has(c.id)
          );

    const unappliedPatchesList: any[] = Array.isArray(existing.pendingPatches)
      ? existing.pendingPatches.filter((p: any) => !p.appliedBySadar)
      : [];
    const existingStudentById = new Map<string, any>();
    (Array.isArray(existing.students) ? existing.students : []).forEach((es: any) => {
      if (es?.id) existingStudentById.set(es.id, es);
    });
    const baseStudents: any[] = Array.isArray(body.students)
      ? [...body.students]
      : Array.isArray(existing.students)
      ? [...existing.students]
      : [];
    const mergedStudentsMap = new Map<string, any>();
    baseStudents.forEach((s: any) => {
      if (!s?.id || deletedIdSet.has(s.id)) return;
      const exStu = existingStudentById.get(s.id);
      if (exStu?.pinResetRequest) {
        const exReqTs = Math.max(
          exStu.pinResetRequest.reviewedAt ? Date.parse(exStu.pinResetRequest.reviewedAt) || 0 : 0,
          exStu.pinResetRequest.requestedAt ? Date.parse(exStu.pinResetRequest.requestedAt) || 0 : 0
        );
        const inReqTs = s.pinResetRequest
          ? Math.max(
              s.pinResetRequest.reviewedAt ? Date.parse(s.pinResetRequest.reviewedAt) || 0 : 0,
              s.pinResetRequest.requestedAt ? Date.parse(s.pinResetRequest.requestedAt) || 0 : 0
            )
          : 0;
        if (exReqTs > inReqTs) {
          mergedStudentsMap.set(s.id, {
            ...s,
            pinResetRequest: exStu.pinResetRequest,
            ...(exStu.pinResetRequest.status === "approved" && exStu.customPin
              ? { customPin: exStu.customPin, accessPin: exStu.accessPin || exStu.customPin }
              : {}),
          });
          return;
        }
      }
      mergedStudentsMap.set(s.id, s);
    });
    unappliedPatchesList.forEach((p: any) => {
      if (p.kind === "students_upsert" && Array.isArray(p.payload?.students)) {
        p.payload.students.forEach((ps: any) => {
          if (!ps?.id || deletedIdSet.has(ps.id)) return;
          const prev = mergedStudentsMap.get(ps.id);
          if (!prev) {
            mergedStudentsMap.set(ps.id, ps);
          } else {
            const pTs = ps.updatedAt ? Date.parse(ps.updatedAt) : 0;
            const prevTs = prev.updatedAt ? Date.parse(prev.updatedAt) : 0;
            mergedStudentsMap.set(ps.id, pTs >= prevTs ? { ...prev, ...ps } : { ...ps, ...prev });
          }
        });
      }
    });
    const safeMergedStudents = Array.from(mergedStudentsMap.values());

    const nextRecord = {
      ...existing,
      instId,
      madrasaProfile: mergedMadrasaProfile,
      usthads: mergedUsthads,
      pinSecurityByUsthad: nextSecMap,
      students: safeMergedStudents,
      deletedStudentIds: Array.isArray(body.deletedStudentIds) ? body.deletedStudentIds : (existing.deletedStudentIds || []),
      classDivisionsMap: body.classDivisionsMap || existing.classDivisionsMap || {},
      classTimetables: body.classTimetables || existing.classTimetables || {},
      examTitle: body.examTitle || existing.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം 2026",
      examTerm: nextActiveTerm,
      examSettings: body.examSettings || existing.examSettings || null,
      resultsClasses: body.resultsClasses || mergedByTerm[nextActiveTerm]?.classes || existing.resultsClasses || {},
      classSubmissions: mergedSubs,
      resultsByTerm: mergedByTerm,
      tarbiyahCycle: mergedTarbiyahCycle,
      tarbiyahCyclesList: mergedTarbiyahCyclesList,
      deletedCycleIds: Array.from(deletedCycleSet).slice(-200),
      seatingSummary: body.seatingSummary || existing.seatingSummary || {},
      dailySeatingSummary: body.dailySeatingSummary || existing.dailySeatingSummary || {},
      meeladData: body.meeladData || existing.meeladData || null,
      feeRules: Array.isArray(body.feeRules) ? body.feeRules : (existing.feeRules || []),
      feePayments: Array.isArray(body.feePayments) ? body.feePayments : (existing.feePayments || []),
      feeRefunds: Array.isArray(body.feeRefunds) ? body.feeRefunds : (existing.feeRefunds || []),
      pendingPatches: Array.isArray(existing.pendingPatches) ? existing.pendingPatches : [],
      updatedAt: new Date().toISOString(),
    };

    store[instId] = nextRecord;
    saveUsthadPortalStore(store);

    const unapplied = isAuthorizedSadarOrSuper
      ? nextRecord.pendingPatches.filter((p: any) => !p.appliedBySadar)
      : [];
    res.json({
      success: true,
      updatedAt: nextRecord.updatedAt,
      pendingPatches: unapplied,
      usthads: isAuthorizedSadarOrSuper ? mergedUsthads : undefined,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Public Pre-Login Metadata (ONLY safe madrasa title + usthad names/classes + lock status, NEVER PINs or students!)
app.get("/api/usthad-portal/:instId/public-meta", async (req, res) => {
  try {
    const { instId } = req.params;
    let store = loadUsthadPortalStore();
    let rec = store[instId];
    if (!rec) {
      const hydrated = await hydrateUsthadStoreFromFirestoreSnapshot(instId);
      if (hydrated.rec) {
        rec = hydrated.rec;
        store = loadUsthadPortalStore();
      }
    }
    if (!rec) {
      res.json({ success: true, exists: false, usthadList: [] });
      return;
    }
    const usthadList = (Array.isArray(rec.usthads) ? rec.usthads : [])
      .filter((u: any) => u?.isActive !== false)
      .map((u: any) => ({
        id: u.id,
        name: u.name,
        classLevel: normalizeServerClass(u.classLevel),
        assignedClasses: Array.isArray(u.assignedClasses) && u.assignedClasses.length > 0
          ? u.assignedClasses.map(normalizeServerClass)
          : [normalizeServerClass(u.classLevel)],
        division: u.division || "All",
        role: u.role === "sadar" || u.role === "staff" ? u.role : "class_usthad",
        isPinLocked: isUsthadLockedOnServer(rec, u),
        pinLockedAt: u.pinLockedAt || rec.pinSecurityByUsthad?.[u.id]?.lockedAt || null,
      }));

    res.json({
      success: true,
      exists: true,
      madrasaName: rec.madrasaProfile?.madrasaName || "Madrasa",
      madrasaPlace: rec.madrasaProfile?.madrasaPlace || "",
      madrasaRegNo: rec.madrasaProfile?.madrasaRegNo || "",
      academicYear: rec.madrasaProfile?.academicYear || "2025-2026",
      sadarWhatsapp: rec.madrasaProfile?.madrasaWhatsapp || "",
      usthadList,
      updatedAt: rec.updatedAt,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Usthad PIN Login Verification (with Server-Side Progressive Lockout + Cold Recovery)
app.post("/api/usthad-portal/:instId/login", async (req, res) => {
  try {
    const { instId } = req.params;
    const { usthadId, pin } = req.body || {};
    let store = loadUsthadPortalStore();
    let rec = store[instId];
    if (!rec) {
      const hydrated = await hydrateUsthadStoreFromFirestoreSnapshot(instId);
      if (hydrated.rec) {
        rec = hydrated.rec;
        store = loadUsthadPortalStore();
      }
    }
    if (!rec) {
      res.status(404).json({ success: false, error: "ഈ മദ്റസയുടെ ഡാറ്റ ക്ലൗഡിൽ ലഭ്യമല്ല. സദർ ഉസ്താദിനോട് ഹബ് സിങ്ക് ചെയ്യാൻ പറയുക." });
      return;
    }

    const now = Date.now();
    const list: any[] = Array.isArray(rec.usthads) ? rec.usthads : [];
    const targetUsthad = usthadId ? list.find((u: any) => u?.isActive !== false && u.id === usthadId) : null;
    const secKey = targetUsthad?.id || "_general_";
    rec.pinSecurityByUsthad = rec.pinSecurityByUsthad || {};
    const sec = rec.pinSecurityByUsthad[secKey] || { attempts: 0, cooldownUntilMs: 0, isLocked: false, lockedAt: null };
    const sadarWhatsapp = rec.madrasaProfile?.madrasaWhatsapp || "";

    if (targetUsthad && (targetUsthad.isPinLocked || sec.isLocked)) {
      res.status(423).json({
        success: false,
        accountLocked: true,
        usthadId: targetUsthad.id,
        usthadName: targetUsthad.name,
        classLevel: normalizeServerClass(targetUsthad.classLevel),
        division: targetUsthad.division || "All",
        lockedAt: targetUsthad.pinLockedAt || sec.lockedAt || null,
        sadarWhatsapp,
        error: "തുടർച്ചയായി തെറ്റായ PIN നൽകിയതിനാൽ ഈ ഉസ്താദ് അക്കൗണ്ട് ലോക്ക് ചെയ്തിരിക്കുന്നു. സദർ ഉസ്താദിനോട് അൺലോക്ക് ചെയ്ത് പുതിയ PIN വാങ്ങുക.",
      });
      return;
    }

    if (sec.cooldownUntilMs && sec.cooldownUntilMs > now) {
      const waitSec = Math.max(1, Math.ceil((sec.cooldownUntilMs - now) / 1000));
      res.status(429).json({
        success: false,
        cooldownActive: true,
        retryAfterSeconds: waitSec,
        attempts: sec.attempts || 0,
        error: `ദയവായി ${waitSec} സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.`,
      });
      return;
    }

    const cleanPin = String(pin || "").trim();
    const resolvedInstId = String(rec.instId || instId).trim();
    const globalHash = resolvedInstId && cleanPin ? serverSha256Hex(`usthad:${resolvedInstId}::${cleanPin}`) : "";
    // Check if PIN belongs to any locked usthad even when dropdown was "All"
    const lockedMatch = !usthadId
      ? list.find(
          (u: any) =>
            u?.isActive !== false &&
            (doesUsthadPinMatch(resolvedInstId, u, cleanPin) || (globalHash && u.pinGlobalHash === globalHash)) &&
            isUsthadLockedOnServer(rec, u)
        )
      : null;
    if (lockedMatch) {
      res.status(423).json({
        success: false,
        accountLocked: true,
        usthadId: lockedMatch.id,
        usthadName: lockedMatch.name,
        classLevel: normalizeServerClass(lockedMatch.classLevel),
        division: lockedMatch.division || "All",
        lockedAt: lockedMatch.pinLockedAt || rec.pinSecurityByUsthad?.[lockedMatch.id]?.lockedAt || null,
        sadarWhatsapp,
        error: "ഈ ഉസ്താദ് അക്കൗണ്ട് ലോക്ക് ചെയ്തിരിക്കുന്നു. സദർ ഉസ്താദിനോട് അൺലോക്ക് ചെയ്യാൻ ആവശ്യപ്പെടുക.",
      });
      return;
    }

    const matched = verifyUsthadCredentials(rec, usthadId, pin);
    if (matched) {
      rec.pinSecurityByUsthad[matched.id] = { attempts: 0, cooldownUntilMs: 0, isLocked: false, lockedAt: null };
      if (usthadId && rec.pinSecurityByUsthad._general_) {
        rec.pinSecurityByUsthad._general_ = { attempts: 0, cooldownUntilMs: 0, isLocked: false, lockedAt: null };
      }
      saveUsthadPortalStore(store);
      res.json({
        success: true,
        usthad: scrubUsthadSecretsForClient(matched),
        state: buildScopedStateForUsthad(rec, matched),
      });
      return;
    }

    // Wrong PIN -> increment progressive per-Usthad lockout
    sec.attempts = (sec.attempts || 0) + 1;

    if (sec.attempts >= 5) {
      const lockedAtIso = new Date(now).toISOString();
      sec.isLocked = true;
      sec.lockedAt = lockedAtIso;
      sec.cooldownUntilMs = 0;
      rec.pinSecurityByUsthad[secKey] = sec;

      if (targetUsthad) {
        targetUsthad.isPinLocked = true;
        targetUsthad.pinLockedAt = lockedAtIso;
        targetUsthad.failedPinAttempts = sec.attempts;
        rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
        rec.pendingPatches.push({
          id: `patch_lock_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          usthadId: targetUsthad.id,
          usthadName: targetUsthad.name,
          classLevel: normalizeServerClass(targetUsthad.classLevel),
          division: targetUsthad.division || "All",
          kind: "pin_lock_alert",
          payload: {
            usthadId: targetUsthad.id,
            usthadName: targetUsthad.name,
            classLevel: normalizeServerClass(targetUsthad.classLevel),
            division: targetUsthad.division || "All",
            lockedAt: lockedAtIso,
            attempts: sec.attempts,
          },
          createdAt: lockedAtIso,
          appliedBySadar: false,
        });
      }

      saveUsthadPortalStore(store);
      res.status(423).json({
        success: false,
        accountLocked: true,
        attempts: sec.attempts,
        usthadId: targetUsthad?.id || "",
        usthadName: targetUsthad?.name || "",
        classLevel: targetUsthad ? normalizeServerClass(targetUsthad.classLevel) : "",
        division: targetUsthad?.division || "All",
        lockedAt: lockedAtIso,
        sadarWhatsapp,
        error: "5 തവണ തെറ്റായ PIN നൽകിയതിനാൽ അക്കൗണ്ട് ലോക്ക് ചെയ്തിരിക്കുന്നു. സദർ ഉസ്താദിനോട് അൺലോക്ക് ചെയ്ത് പുതിയ PIN ആവശ്യപ്പെടുക.",
      });
      return;
    }

    if (sec.attempts === 2) {
      sec.cooldownUntilMs = now + 30_000;
      rec.pinSecurityByUsthad[secKey] = sec;
      saveUsthadPortalStore(store);
      res.status(429).json({
        success: false,
        cooldownActive: true,
        cooldownSeconds: 30,
        retryAfterSeconds: 30,
        attempts: 2,
        error: "2 തവണ PIN തെറ്റിച്ചു! സുരക്ഷയ്ക്കായി 30 സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.",
      });
      return;
    }

    if (sec.attempts === 4) {
      sec.cooldownUntilMs = now + 60_000;
      rec.pinSecurityByUsthad[secKey] = sec;
      saveUsthadPortalStore(store);
      res.status(429).json({
        success: false,
        cooldownActive: true,
        cooldownSeconds: 60,
        retryAfterSeconds: 60,
        attempts: 4,
        error: "4 തവണ PIN തെറ്റിച്ചു! 60 സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക (അടുത്ത തെറ്റിൽ അക്കൗണ്ട് ലോക്ക് ആകും).",
      });
      return;
    }

    rec.pinSecurityByUsthad[secKey] = sec;
    saveUsthadPortalStore(store);
    const warningMsg =
      sec.attempts === 1
        ? "നൽകിയ PIN ശരിയല്ല. 1 അവസരം കൂടി തെറ്റിച്ചാൽ 30 സെക്കൻഡ് ലോക്ക് ആകും."
        : "നൽകിയ PIN ശരിയല്ല. 1 അവസരം കൂടി തെറ്റിച്ചാൽ 60 സെക്കൻഡ് ലോക്ക് ആകും.";
    res.status(401).json({
      success: false,
      attempts: sec.attempts,
      error: warningMsg,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Scoped Live State Polling for Logged-In Usthad
app.get("/api/usthad-portal/:instId/state", async (req, res) => {
  try {
    const { instId } = req.params;
    const usthadId = (req.headers["x-usthad-id"] as string) || (req.query.usthadId as string);
    const pin = (req.headers["x-usthad-pin"] as string) || (req.query.pin as string);
    let store = loadUsthadPortalStore();
    let rec = store[instId];
    if (!rec) {
      const hydrated = await hydrateUsthadStoreFromFirestoreSnapshot(instId);
      if (hydrated.rec) {
        rec = hydrated.rec;
        store = loadUsthadPortalStore();
      }
    }
    if (!rec) {
      res.status(404).json({ success: false, error: "Institution not synced" });
      return;
    }
    const matched = verifyUsthadCredentials(rec, usthadId, pin);
    if (!matched) {
      res.status(401).json({ success: false, error: "Invalid or expired Usthad session" });
      return;
    }
    res.json({
      success: true,
      usthad: scrubUsthadSecretsForClient(matched),
      state: buildScopedStateForUsthad(rec, matched),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5. PIN-Verified Scoped Write / Patch from Usthad Phone -> Syncs to Server + Queues for Sadar Cloud
app.post("/api/usthad-portal/:instId/sync-patch", async (req, res) => {
  try {
    const { instId } = req.params;
    const { usthadId, pin, kind, classKey, payload } = req.body || {};
    let store = loadUsthadPortalStore();
    let rec = store[instId];
    if (!rec) {
      const hydrated = await hydrateUsthadStoreFromFirestoreSnapshot(instId);
      if (hydrated.rec) {
        rec = hydrated.rec;
        store = loadUsthadPortalStore();
      }
    }
    if (!rec) {
      res.status(404).json({ success: false, error: "ഈ മദ്റസയുടെ ഡാറ്റ ക്ലൗഡിൽ ലഭ്യമല്ല. സദർ ഉസ്താദിനോട് ഹബ് സിങ്ക് ചെയ്യാൻ പറയുക." });
      return;
    }
    const matched = verifyUsthadCredentials(rec, usthadId, pin);
    if (!matched) {
      res.status(401).json({ success: false, error: "PIN പരിശോധന പരാജയപ്പെട്ടു. വീണ്ടും ലോഗിൻ ചെയ്യുക." });
      return;
    }

    const perms = matched.permissions || {};
    const assignedCls = normalizeServerClass(matched.classLevel);
    const assignedDiv = matched.division && matched.division !== "All" ? normalizeServerDivision(matched.division) : "All";
    const nowIso = new Date().toISOString();
    const patchId = `patch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    if (kind === "students_upsert") {
      if (perms.canEditStudents === false && perms.canResetParentPin === false) {
        res.status(403).json({ success: false, error: "വിദ്യാർത്ഥികളുടെ വിവരങ്ങൾ മാറ്റാൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const incomingList = (Array.isArray(payload?.students) ? payload.students : []).filter((s: any) => {
        if (!s || !s.id) return false;
        if (normalizeServerClass(s.classLevel) !== assignedCls) return false;
        if (assignedDiv !== "All" && normalizeServerDivision(s.division) !== assignedDiv) return false;
        return true;
      });
      const existingStudents: any[] = Array.isArray(rec.students) ? [...rec.students] : [];
      incomingList.forEach((inc: any) => {
        const idx = existingStudents.findIndex((x) => x.id === inc.id);
        if (idx !== -1) {
          existingStudents[idx] = { ...existingStudents[idx], ...inc, updatedAt: nowIso };
        } else {
          existingStudents.push({ ...inc, updatedAt: nowIso });
        }
      });
      rec.students = existingStudents;

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: assignedCls,
        division: assignedDiv,
        kind: "students_upsert",
        payload: { students: incomingList },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "result_class_save") {
      if (perms.canEnterMarks === false && perms.canResetParentPin === false) {
        res.status(403).json({ success: false, error: "മാർക്കുകൾ സേവ് ചെയ്യാൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (targetCls !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ മാർക്കുകൾ മാത്രമേ മാറ്റാൻ കഴിയൂ." });
        return;
      }
      const activeTerm = resolveServerActiveTerm(rec);
      const targetTerm = String(payload?.term || activeTerm);
      const termBucket = ensureServerTermBucket(rec, targetTerm, nowIso);
      const termLockStatus = termBucket.classSubmissions?.[targetCls]?.status || (targetTerm === activeTerm ? rec.classSubmissions?.[targetCls]?.status : undefined);
      if (termLockStatus === "submitted_locked") {
        res.status(403).json({ success: false, error: "ഈ ക്ലാസ് സദർ ഉസ്താദിന് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു. തിരുത്തലുകൾക്ക് സദർ അൺലോക്ക് ചെയ്യണം." });
        return;
      }
      const incomingEntries = (Array.isArray(payload?.entries) ? payload.entries : []).filter((entry: any) => {
        if (!entry || !entry.studentId) return false;
        if (assignedDiv !== "All" && normalizeServerDivision(entry.division) !== assignedDiv) return false;
        return true;
      });

      termBucket.classes = termBucket.classes || {};
      const existingClsEntries: any[] = Array.isArray(termBucket.classes[targetCls]) ? [...termBucket.classes[targetCls]] : [];
      incomingEntries.forEach((inc: any) => {
        const idx = existingClsEntries.findIndex((x) => x.studentId === inc.studentId);
        if (idx !== -1) {
          existingClsEntries[idx] = { ...existingClsEntries[idx], ...inc, updatedAt: nowIso };
        } else {
          existingClsEntries.push({ ...inc, updatedAt: nowIso });
        }
      });
      termBucket.classes[targetCls] = existingClsEntries;
      termBucket.updatedAt = nowIso;

      if (targetTerm === activeTerm) {
        rec.resultsClasses = rec.resultsClasses || {};
        rec.resultsClasses[targetCls] = existingClsEntries;

        // Also keep published_results server cache hot if present
        const madrasaKey = rec.madrasaProfile?.madrasaRegNo?.trim() || rec.madrasaProfile?.madrasaName?.toLowerCase().replace(/\s+/g, "_") || instId;
        try {
          const pubMap = loadPublishedResultsMap();
          const currentPub = pubMap[madrasaKey] || {
            id: `${madrasaKey}_default_2026`,
            madrasaId: madrasaKey,
            madrasaName: rec.madrasaProfile?.madrasaName || "Madrasa",
            examTitle: rec.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം 2026",
            academicYear: rec.madrasaProfile?.academicYear || "2025-2026",
            term: activeTerm,
            settings: rec.examSettings || {},
            classes: {},
            isPubliclyPublished: true,
          };
          currentPub.classes = currentPub.classes || {};
          currentPub.classes[targetCls] = existingClsEntries;
          currentPub.updatedAt = nowIso;
          pubMap[madrasaKey] = currentPub;
          savePublishedResultsMap(pubMap);
        } catch {}
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "result_class_save",
        classKey: targetCls,
        payload: { term: targetTerm, entries: incomingEntries },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "tarbiyah_class_save") {
      if (perms.canManageTarbiyah === false) {
        res.status(403).json({ success: false, error: "തർബിയ്യത്ത് വിവരങ്ങൾ മാറ്റാൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const assignedClassesList =
        Array.isArray(matched.assignedClasses) && matched.assignedClasses.length > 0
          ? matched.assignedClasses.map(normalizeServerClass)
          : [assignedCls];
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (!assignedClassesList.includes(targetCls)) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ തർബിയ്യത്ത് മാത്രമേ മാറ്റാൻ കഴിയൂ." });
        return;
      }
      if (rec.classSubmissions?.[targetCls]?.status === "submitted_locked") {
        res.status(403).json({ success: false, error: "ഈ ക്ലാസ് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നതിനാൽ മാറ്റങ്ങൾ അനുവദനീയമല്ല. സദർ അൺലോക്ക് ചെയ്യണം." });
        return;
      }

      if (!rec.tarbiyahCycle) {
        rec.tarbiyahCycle = { id: `${rec.madrasaProfile?.madrasaRegNo || "demo"}_tarbiyah_${rec.madrasaProfile?.academicYear || "2025-2026"}`, records: {} };
      }
      const targetCycleId = payload?.cycleId;
      const targetCycleInList = Array.isArray(rec.tarbiyahCyclesList)
        ? rec.tarbiyahCyclesList.find((c: any) => c && (targetCycleId ? c.id === targetCycleId : c.id === rec.tarbiyahCycle?.id))
        : null;
      const currentCycleObj = targetCycleInList || rec.tarbiyahCycle;
      const existingClsMap = currentCycleObj?.records?.[targetCls] || {};

      const incomingRecs = payload?.records && typeof payload.records === "object" ? payload.records : {};
      const filteredRecs: Record<string, any> = {};
      Object.entries(incomingRecs).forEach(([sid, r]: [string, any]) => {
        if (!r) return;
        if (assignedDiv !== "All" && normalizeServerDivision(r.division) !== assignedDiv) return;
        const exStuRec = existingClsMap[sid];
        // Protect newer or existing parent scores from accidental overwrite by Usthad device
        if (exStuRec?.parentVerified && (!r.parentVerified || (exStuRec.parentEvaluatedAt || "") > (r.parentEvaluatedAt || ""))) {
          const tPts = Number(r.totalTeacherPoints) || 0;
          const tMax = Number(r.maxTeacherPoints) || 0;
          const pPts = Number(exStuRec.totalParentPoints) || 0;
          const pMax = Number(exStuRec.maxParentPoints) || 0;
          const tot = pPts + tPts;
          const maxTot = pMax + tMax;
          filteredRecs[sid] = {
            ...r,
            parentScores: exStuRec.parentScores || {},
            parentBonusScores: exStuRec.parentBonusScores,
            parentVerified: exStuRec.parentVerified,
            parentEvaluatedAt: exStuRec.parentEvaluatedAt,
            parentEvaluatorName: exStuRec.parentEvaluatorName,
            totalParentPoints: pPts,
            maxParentPoints: pMax,
            periodLogs: {
              ...(exStuRec.periodLogs?.parent ? { parent: exStuRec.periodLogs.parent } : {}),
              ...(r.periodLogs?.teacher ? { teacher: r.periodLogs.teacher } : {}),
            },
            totalScore: tot,
            maxTotalScore: maxTot,
            percentage: maxTot > 0 ? Math.round((tot / maxTot) * 100) : 0,
          };
        } else {
          filteredRecs[sid] = r;
        }
      });

      if (targetCycleId && !targetCycleInList && !rec.tarbiyahCycle.title) {
        rec.tarbiyahCycle.id = targetCycleId;
      }

      if (!targetCycleId || targetCycleId === rec.tarbiyahCycle.id) {
        rec.tarbiyahCycle.records = rec.tarbiyahCycle.records || {};
        rec.tarbiyahCycle.records[targetCls] = {
          ...(rec.tarbiyahCycle.records[targetCls] || {}),
          ...filteredRecs,
        };
        rec.tarbiyahCycle.updatedAt = nowIso;
      }
      if (targetCycleInList) {
        targetCycleInList.records = targetCycleInList.records || {};
        targetCycleInList.records[targetCls] = {
          ...(targetCycleInList.records[targetCls] || {}),
          ...filteredRecs,
        };
        targetCycleInList.updatedAt = nowIso;
      }

      try {
        const tarMap = loadTarbiyahCyclesMap();
        const savedC = targetCycleInList || rec.tarbiyahCycle;
        if (savedC?.id) tarMap[savedC.id] = savedC;
        if (savedC?.madrasaId && (!targetCycleId || savedC.id === rec.tarbiyahCycle?.id)) {
          tarMap[savedC.madrasaId] = savedC;
          const normId = String(savedC.madrasaId).trim().replace(/\s+/g, "_").toLowerCase();
          tarMap[normId] = savedC;
        }
        saveTarbiyahCyclesMap(tarMap);
      } catch {}

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "tarbiyah_class_save",
        classKey: targetCls,
        payload: { cycleId: targetCycleId || rec.tarbiyahCycle?.id, records: filteredRecs },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "result_withhold_update") {
      if (!perms.canManageWithheld) {
        res.status(403).json({ success: false, error: "വിത്ത്ഹെൽഡ് നിയന്ത്രിക്കാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്." });
        return;
      }
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (targetCls !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ ഫലം മാത്രമേ മാറ്റാൻ കഴിയൂ." });
        return;
      }
      const activeTerm = resolveServerActiveTerm(rec);
      const targetTerm = String(payload?.term || activeTerm);
      const termBucket = ensureServerTermBucket(rec, targetTerm, nowIso);
      const termLockStatus = termBucket.classSubmissions?.[targetCls]?.status || (targetTerm === activeTerm ? rec.classSubmissions?.[targetCls]?.status : undefined);
      if (termLockStatus === "submitted_locked") {
        res.status(403).json({ success: false, error: "ഈ ക്ലാസ് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു. സദർ അൺലോക്ക് ചെയ്ത ശേഷം മാറ്റുക." });
        return;
      }
      const updates: any[] = Array.isArray(payload?.updates) ? payload.updates : [];
      const scopedIds = new Set(filterStudentsForUsthadScope(rec.students || [], matched).map((s: any) => s.id));
      const validUpdates = updates.filter((u: any) => u && u.studentId && scopedIds.has(u.studentId));

      termBucket.classes = termBucket.classes || {};
      const existingClsEntries: any[] = Array.isArray(termBucket.classes[targetCls]) ? [...termBucket.classes[targetCls]] : [];
      validUpdates.forEach((u: any) => {
        const nextStatus = u.status === "withheld" ? "withheld" : "published";
        const nextReason = nextStatus === "withheld" ? (String(u.withheldReason || "").trim() || "ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)") : undefined;
        const idx = existingClsEntries.findIndex((x) => x.studentId === u.studentId);
        if (idx !== -1) {
          existingClsEntries[idx] = {
            ...existingClsEntries[idx],
            status: nextStatus,
            withheldReason: nextReason,
            updatedAt: nowIso,
          };
        } else {
          const stObj = (rec.students || []).find((s: any) => s.id === u.studentId);
          if (stObj) {
            existingClsEntries.push({
              studentId: stObj.id,
              admissionNumber: stObj.admissionNumber || "",
              rollNo: stObj.rollNo ?? stObj.rollNumber ?? "",
              name: stObj.name,
              classLevel: targetCls,
              division: normalizeServerDivision(stObj.division),
              gender: stObj.gender,
              dob: stObj.dob || "",
              subjectMarks: {},
              absentSubjects: [],
              status: nextStatus,
              withheldReason: nextReason,
              updatedAt: nowIso,
            });
          }
        }
      });
      termBucket.classes[targetCls] = existingClsEntries;
      termBucket.updatedAt = nowIso;

      if (targetTerm === activeTerm) {
        rec.resultsClasses = rec.resultsClasses || {};
        rec.resultsClasses[targetCls] = existingClsEntries;

        const madrasaKey = rec.madrasaProfile?.madrasaRegNo?.trim() || rec.madrasaProfile?.madrasaName?.toLowerCase().replace(/\s+/g, "_") || instId;
        try {
          const pubMap = loadPublishedResultsMap();
          if (pubMap[madrasaKey]) {
            pubMap[madrasaKey].classes = pubMap[madrasaKey].classes || {};
            pubMap[madrasaKey].classes[targetCls] = existingClsEntries;
            pubMap[madrasaKey].updatedAt = nowIso;
            savePublishedResultsMap(pubMap);
          }
        } catch {}
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "result_withhold_update",
        classKey: targetCls,
        payload: { term: targetTerm, updates: validUpdates },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "fee_payment_record") {
      if (!perms.canCollectFees) {
        res.status(403).json({ success: false, error: "ഫീസ് കളക്ഷൻ നടത്താൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const incList: any[] = Array.isArray(payload?.payments)
        ? payload.payments
        : payload?.payment
        ? [payload.payment]
        : [];
      const validList = incList.filter((item) => item && item.studentId && Number(item.paidAmount) > 0);
      if (validList.length === 0) {
        res.status(400).json({ success: false, error: "സാധുവായ ഫീസ് രേഖ നൽകിയിട്ടില്ല." });
        return;
      }
      const firstItem = validList[0];
      const targetCls = normalizeServerClass(firstItem.classLevel || classKey || assignedCls);
      if (targetCls !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ ഫീസ് മാത്രമേ സ്വീകരിക്കാൻ കഴിയൂ." });
        return;
      }
      if (assignedDiv !== "All" && validList.some((it) => normalizeServerDivision(it.division) !== assignedDiv)) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ഡിവിഷനിലെ ഫീസ് മാത്രമേ സ്വീകരിക്കാൻ കഴിയൂ." });
        return;
      }

      const verifiedPayments = validList.map((incPay) => ({
        ...incPay,
        classLevel: normalizeServerClass(incPay.classLevel || targetCls),
        division: normalizeServerDivision(incPay.division),
        collectedById: matched.id,
        collectedByName: matched.name,
        collectedRole: "class_usthad",
        date: incPay.date || nowIso,
      }));
      rec.feePayments = Array.isArray(rec.feePayments) ? [...rec.feePayments] : [];
      verifiedPayments.forEach((vp) => {
        if (!rec.feePayments.some((p: any) => p.id === vp.id)) {
          rec.feePayments.unshift(vp);
        }
      });

      const incRefund = payload?.refundRecord;
      let verifiedRefund: any = undefined;
      if (incRefund && incRefund.id && incRefund.studentId && Number(incRefund.changeOwed) > 0) {
        verifiedRefund = {
          ...incRefund,
          classLevel: normalizeServerClass(incRefund.classLevel || targetCls),
          division: normalizeServerDivision(incRefund.division),
          createdById: matched.id,
          createdByName: matched.name,
          createdAt: incRefund.createdAt || nowIso,
        };
        rec.feeRefunds = Array.isArray(rec.feeRefunds) ? [...rec.feeRefunds] : [];
        if (!rec.feeRefunds.some((rf: any) => rf.id === verifiedRefund.id)) {
          rec.feeRefunds.unshift(verifiedRefund);
        }
      }

      const autoRelease = Boolean(payload?.autoReleaseWithheld);
      if (autoRelease) {
        rec.resultsClasses = rec.resultsClasses || {};
        const clsEntries: any[] = Array.isArray(rec.resultsClasses[targetCls]) ? [...rec.resultsClasses[targetCls]] : [];
        let changedRes = false;
        const releaseStudentId = verifiedPayments[0].studentId;
        const nextEntries = clsEntries.map((entry: any) => {
          if (entry.studentId === releaseStudentId && entry.status === "withheld") {
            changedRes = true;
            return { ...entry, status: "published", withheldReason: undefined, updatedAt: nowIso };
          }
          return entry;
        });
        if (changedRes) {
          rec.resultsClasses[targetCls] = nextEntries;
          const madrasaKey = rec.madrasaProfile?.madrasaRegNo?.trim() || rec.madrasaProfile?.madrasaName?.toLowerCase().replace(/\s+/g, "_") || instId;
          try {
            const pubMap = loadPublishedResultsMap();
            if (pubMap[madrasaKey]) {
              pubMap[madrasaKey].classes = pubMap[madrasaKey].classes || {};
              pubMap[madrasaKey].classes[targetCls] = nextEntries;
              pubMap[madrasaKey].updatedAt = nowIso;
              savePublishedResultsMap(pubMap);
            }
          } catch {}
        }
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "fee_payment_record",
        classKey: targetCls,
        payload: {
          payment: verifiedPayments[0],
          payments: verifiedPayments,
          refundRecord: verifiedRefund,
          autoReleaseWithheld: autoRelease,
        },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "fee_payment_update") {
      if (!perms.canCollectFees) {
        res.status(403).json({ success: false, error: "ഫീസ് തിരുത്താൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const incPay = payload?.payment;
      if (!incPay || !incPay.id || !(Number(incPay.paidAmount) > 0)) {
        res.status(400).json({ success: false, error: "സാധുവായ രസീത് വിവരം നൽകിയിട്ടില്ല." });
        return;
      }
      rec.feePayments = Array.isArray(rec.feePayments) ? [...rec.feePayments] : [];
      const existingIdx = rec.feePayments.findIndex((p: any) => p.id === incPay.id);
      if (existingIdx === -1) {
        res.status(404).json({ success: false, error: "രസീത് കണ്ടെത്തിയില്ല." });
        return;
      }
      const prevPay = rec.feePayments[existingIdx];
      if (normalizeServerClass(prevPay.classLevel) !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ രസീത് മാത്രമേ തിരുത്താൻ കഴിയൂ." });
        return;
      }
      const updatedPay = {
        ...prevPay,
        paidAmount: Number(incPay.paidAmount),
        balanceAmount: Math.max(0, Number(incPay.balanceAmount ?? prevPay.balanceAmount)),
        status: incPay.status || prevPay.status,
        paymentMode: incPay.paymentMode || prevPay.paymentMode,
        notes: incPay.notes !== undefined ? incPay.notes : prevPay.notes,
        updatedAt: nowIso,
      };
      rec.feePayments[existingIdx] = updatedPay;

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: assignedCls,
        division: assignedDiv,
        kind: "fee_payment_update",
        classKey: assignedCls,
        payload: { payment: updatedPay },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "fee_payment_delete") {
      if (!perms.canCollectFees) {
        res.status(403).json({ success: false, error: "ഫീസ് രസീത് നീക്കം ചെയ്യാൻ അനുമതിയില്ല." });
        return;
      }
      const paymentId = String(payload?.paymentId || "").trim();
      if (!paymentId) {
        res.status(400).json({ success: false, error: "രസീത് ID നൽകിയിട്ടില്ല." });
        return;
      }
      rec.feePayments = Array.isArray(rec.feePayments) ? [...rec.feePayments] : [];
      const existing = rec.feePayments.find((p: any) => p.id === paymentId);
      if (existing && normalizeServerClass(existing.classLevel) !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ രസീത് മാത്രമേ നീക്കം ചെയ്യാൻ കഴിയൂ." });
        return;
      }
      rec.feePayments = rec.feePayments.filter((p: any) => p.id !== paymentId);

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: assignedCls,
        division: assignedDiv,
        kind: "fee_payment_delete",
        classKey: assignedCls,
        payload: { paymentId },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "fee_refund_return") {
      if (!perms.canCollectFees) {
        res.status(403).json({ success: false, error: "ബാക്കി തുക തിരിച്ചു നൽകൽ രേഖപ്പെടുത്താൻ അനുമതിയില്ല." });
        return;
      }
      const refundId = String(payload?.refundId || "").trim();
      const incEvent = payload?.event;
      if (!refundId || !incEvent || !(Number(incEvent.amount) > 0)) {
        res.status(400).json({ success: false, error: "സാധുവായ റീഫണ്ട് വിവരങ്ങൾ നൽകിയിട്ടില്ല." });
        return;
      }
      rec.feeRefunds = Array.isArray(rec.feeRefunds) ? [...rec.feeRefunds] : [];
      const rfIdx = rec.feeRefunds.findIndex((rf: any) => rf.id === refundId);
      if (rfIdx === -1) {
        res.status(404).json({ success: false, error: "റീഫണ്ട് രേഖ കണ്ടെത്തിയില്ല." });
        return;
      }
      const targetRf = rec.feeRefunds[rfIdx];
      if (normalizeServerClass(targetRf.classLevel) !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ റീഫണ്ട് മാത്രമേ രേഖപ്പെടുത്താൻ കഴിയൂ." });
        return;
      }
      const verifiedEvent = {
        ...incEvent,
        id: incEvent.id || `rfev_${Date.now().toString(36)}`,
        amount: Number(incEvent.amount),
        mode: incEvent.mode || "cash",
        date: incEvent.date || nowIso,
        handledById: matched.id,
        handledByName: matched.name,
      };
      const nextEvents = [...(Array.isArray(targetRf.events) ? targetRf.events : []), verifiedEvent];
      const totalReturned = Math.min(
        Number(targetRf.changeOwed) || 0,
        nextEvents.reduce((s: number, ev: any) => s + (Number(ev.amount) || 0), 0)
      );
      const nextStatus =
        totalReturned >= (Number(targetRf.changeOwed) || 0)
          ? "returned"
          : totalReturned > 0
          ? "partial"
          : "pending";
      const updatedRf = {
        ...targetRf,
        events: nextEvents,
        changeReturned: totalReturned,
        status: nextStatus,
      };
      rec.feeRefunds[rfIdx] = updatedRf;

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: assignedCls,
        division: assignedDiv,
        kind: "fee_refund_return",
        classKey: assignedCls,
        payload: { refundId, event: verifiedEvent },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "fee_rule_upsert") {
      if (!perms.canCreateFees) {
        res.status(403).json({ success: false, error: "പുതിയ ഫീസ് ഇനം ചേർക്കാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്." });
        return;
      }
      const incRule = payload?.rule;
      if (!incRule || !incRule.id || !String(incRule.title || "").trim()) {
        res.status(400).json({ success: false, error: "സാധുവായ ഫീസ് ഇനം നൽകിയിട്ടില്ല." });
        return;
      }
      rec.feeRules = Array.isArray(rec.feeRules) ? [...rec.feeRules] : [];
      const idx = rec.feeRules.findIndex((r: any) => r.id === incRule.id);
      if (idx !== -1 && rec.feeRules[idx].createdByUsthadId !== matched.id) {
        res.status(403).json({ success: false, error: "നിങ്ങൾ നിർമ്മിച്ച ഫീസ് ഇനങ്ങൾ മാത്രമേ തിരുത്താൻ കഴിയൂ." });
        return;
      }
      const scopedRule = {
        ...incRule,
        createdByUsthadId: matched.id,
        createdByName: matched.name,
        applicableClasses:
          Array.isArray(incRule.applicableClasses) && incRule.applicableClasses.length > 0
            ? incRule.applicableClasses
            : [assignedCls],
      };
      if (idx !== -1) rec.feeRules[idx] = scopedRule;
      else rec.feeRules.push(scopedRule);

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: assignedCls,
        division: assignedDiv,
        kind: "fee_rule_upsert",
        classKey: assignedCls,
        payload: { rule: scopedRule },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "fee_rule_delete") {
      if (!perms.canCreateFees) {
        res.status(403).json({ success: false, error: "ഫീസ് ഇനം നീക്കം ചെയ്യാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്." });
        return;
      }
      const ruleId = String(payload?.ruleId || "").trim();
      if (!ruleId) {
        res.status(400).json({ success: false, error: "ഫീസ് ഇനം ID നൽകിയിട്ടില്ല." });
        return;
      }
      rec.feeRules = Array.isArray(rec.feeRules) ? [...rec.feeRules] : [];
      const existingRule = rec.feeRules.find((r: any) => r.id === ruleId);
      if (existingRule && existingRule.createdByUsthadId !== matched.id) {
        res.status(403).json({ success: false, error: "നിങ്ങൾ നിർമ്മിച്ച ഫീസ് ഇനങ്ങൾ മാത്രമേ നീക്കം ചെയ്യാൻ കഴിയൂ." });
        return;
      }
      rec.feeRules = rec.feeRules.filter((r: any) => r.id !== ruleId);
      const cascadePayments = payload?.cascadePayments !== false;
      if (cascadePayments) {
        rec.feePayments = (Array.isArray(rec.feePayments) ? rec.feePayments : []).filter(
          (p: any) => !(p.feeRuleId === ruleId && normalizeServerClass(p.classLevel) === assignedCls)
        );
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: assignedCls,
        division: assignedDiv,
        kind: "fee_rule_delete",
        classKey: assignedCls,
        payload: { ruleId, cascadePayments, classLevel: assignedCls },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "working_days_update") {
      if (perms.canEditWorkingDays === false) {
        res.status(403).json({ success: false, error: "ക്ലാസ് വർക്കിംഗ് ഡേയ്സ് തിരുത്താൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (targetCls !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ വർക്കിംഗ് ഡേയ്സ് മാത്രമേ തിരുത്താൻ കഴിയൂ." });
        return;
      }
      const activeTerm = resolveServerActiveTerm(rec);
      const targetTerm = String(payload?.term || activeTerm);
      const termBucket = ensureServerTermBucket(rec, targetTerm, nowIso);
      const termLockStatus = termBucket.classSubmissions?.[targetCls]?.status || (targetTerm === activeTerm ? rec.classSubmissions?.[targetCls]?.status : undefined);
      if (termLockStatus === "submitted_locked") {
        res.status(403).json({ success: false, error: "ക്ലാസ് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നതിനാൽ വർക്കിംഗ് ഡേയ്സ് മാറ്റാനാകില്ല." });
        return;
      }
      const totalWorkingDays = Math.round(Number(payload?.totalWorkingDays || 0));
      if (!totalWorkingDays || totalWorkingDays < 1 || totalWorkingDays > 366) {
        res.status(400).json({ success: false, error: "സാധുവായ പ്രവർത്തി ദിനങ്ങളുടെ എണ്ണം നൽകുക (1 - 366)." });
        return;
      }
      rec.examSettings = rec.examSettings || {};
      rec.examSettings.classWorkingDays = {
        ...(rec.examSettings.classWorkingDays || {}),
        [targetCls]: totalWorkingDays,
      };
      termBucket.classes = termBucket.classes || {};
      const clsEntries: any[] = Array.isArray(termBucket.classes[targetCls]) ? [...termBucket.classes[targetCls]] : [];
      const updatedClsEntries = clsEntries.map((entry: any) => {
        const dp = typeof entry.daysPresent === "number" ? entry.daysPresent : undefined;
        const attStr = dp !== undefined ? `${dp} / ${totalWorkingDays}` : entry.attendance;
        return {
          ...entry,
          totalWorkingDays,
          attendance: attStr,
          updatedAt: nowIso,
        };
      });
      termBucket.classes[targetCls] = updatedClsEntries;
      termBucket.updatedAt = nowIso;

      if (targetTerm === activeTerm) {
        rec.resultsClasses = rec.resultsClasses || {};
        rec.resultsClasses[targetCls] = updatedClsEntries;

        const madrasaKey = rec.madrasaProfile?.madrasaRegNo?.trim() || rec.madrasaProfile?.madrasaName?.toLowerCase().replace(/\s+/g, "_") || instId;
        try {
          const pubMap = loadPublishedResultsMap();
          if (pubMap[madrasaKey]) {
            pubMap[madrasaKey].settings = {
              ...(pubMap[madrasaKey].settings || {}),
              classWorkingDays: rec.examSettings.classWorkingDays,
            };
            pubMap[madrasaKey].classes = pubMap[madrasaKey].classes || {};
            pubMap[madrasaKey].classes[targetCls] = updatedClsEntries;
            pubMap[madrasaKey].updatedAt = nowIso;
            savePublishedResultsMap(pubMap);
          }
        } catch {}
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "working_days_update",
        classKey: targetCls,
        payload: { term: targetTerm, totalWorkingDays },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "class_submit_lock") {
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (targetCls !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസ് മാത്രമേ സബ്മിറ്റ് & ലോക്ക് ചെയ്യാൻ കഴിയൂ." });
        return;
      }
      const activeTerm = resolveServerActiveTerm(rec);
      const targetTerm = String(payload?.term || activeTerm);
      const termBucket = ensureServerTermBucket(rec, targetTerm, nowIso);
      termBucket.classSubmissions = termBucket.classSubmissions || {};
      const lockObj = {
        classLevel: targetCls,
        status: "submitted_locked",
        submittedAt: nowIso,
        submittedByUsthadId: matched.id,
        submittedByName: matched.name,
        note: payload?.note ? String(payload.note).trim() : undefined,
      };
      termBucket.classSubmissions[targetCls] = lockObj;
      termBucket.updatedAt = nowIso;

      if (targetTerm === activeTerm) {
        rec.classSubmissions = rec.classSubmissions || {};
        rec.classSubmissions[targetCls] = lockObj;

        const madrasaKey = rec.madrasaProfile?.madrasaRegNo?.trim() || rec.madrasaProfile?.madrasaName?.toLowerCase().replace(/\s+/g, "_") || instId;
        try {
          const pubMap = loadPublishedResultsMap();
          if (pubMap[madrasaKey]) {
            pubMap[madrasaKey].classSubmissions = {
              ...(pubMap[madrasaKey].classSubmissions || {}),
              [targetCls]: lockObj,
            };
            pubMap[madrasaKey].updatedAt = nowIso;
            savePublishedResultsMap(pubMap);
          }
        } catch {}
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "class_submit_lock",
        classKey: targetCls,
        payload: { term: targetTerm, lock: lockObj },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "result_term_transfer") {
      if (perms.canEnterMarks === false) {
        res.status(403).json({ success: false, error: "മാർക്കുകൾ മാറ്റാൻ നിങ്ങൾക്ക് അനുമതിയില്ല." });
        return;
      }
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (targetCls !== assignedCls) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ മാർക്കുകൾ മാത്രമേ മാറ്റാൻ കഴിയൂ." });
        return;
      }
      const sourceTerm = String(payload?.sourceTerm || "").trim();
      const targetTerm = String(payload?.targetTerm || "").trim();
      const mode = payload?.mode === "copy" ? "copy" : "move";
      if (!sourceTerm || !targetTerm || sourceTerm === targetTerm) {
        res.status(400).json({ success: false, error: "വ്യത്യസ്തമായ സോഴ്‌സും ടാർഗെറ്റ് ടേമും തിരഞ്ഞെടുക്കുക." });
        return;
      }
      const activeTerm = resolveServerActiveTerm(rec);
      const srcBucket = ensureServerTermBucket(rec, sourceTerm, nowIso);
      const tgtBucket = ensureServerTermBucket(rec, targetTerm, nowIso);

      if (tgtBucket.classSubmissions?.[targetCls]?.status === "submitted_locked") {
        res.status(403).json({ success: false, error: "ലക്ഷ്യ ടേമിലെ ക്ലാസ് ലോക്ക് ചെയ്തിരിക്കുന്നതിനാൽ മാറ്റാനാകില്ല. സദർ അൺലോക്ക് ചെയ്യണം." });
        return;
      }
      if (mode === "move" && srcBucket.classSubmissions?.[targetCls]?.status === "submitted_locked") {
        res.status(403).json({ success: false, error: "സോഴ്‌സ് ടേമിലെ ക്ലാസ് ലോക്ക് ചെയ്തിരിക്കുന്നതിനാൽ നീക്കം ചെയ്യാനാകില്ല (കോപ്പി ചെയ്യാം)." });
        return;
      }

      const rawSrcEntries: any[] = Array.isArray(srcBucket.classes?.[targetCls]) ? [...srcBucket.classes[targetCls]] : [];
      const scopedSrc = rawSrcEntries.filter(
        (e: any) => e && e.studentId && (assignedDiv === "All" || normalizeServerDivision(e.division) === assignedDiv)
      );
      if (scopedSrc.length === 0) {
        res.status(400).json({ success: false, error: "തിരഞ്ഞെടുത്ത ടേമിൽ മാറ്റാൻ മാർക്കുകളൊന്നും കണ്ടെത്തിയില്ല." });
        return;
      }

      const existingTgtEntries: any[] = Array.isArray(tgtBucket.classes?.[targetCls]) ? [...tgtBucket.classes[targetCls]] : [];
      const tgtMap = new Map<string, any>(existingTgtEntries.map((e: any) => [e.studentId, e]));
      const migratedEntries: any[] = [];
      scopedSrc.forEach((srcE: any) => {
        const cloned = { ...srcE, updatedAt: nowIso };
        tgtMap.set(srcE.studentId, cloned);
        migratedEntries.push(cloned);
      });
      tgtBucket.classes = tgtBucket.classes || {};
      tgtBucket.classes[targetCls] = Array.from(tgtMap.values());
      tgtBucket.updatedAt = nowIso;

      const migratedIds = scopedSrc.map((e: any) => e.studentId);
      const movedIdSet = new Set(migratedIds);
      if (mode === "move") {
        srcBucket.classes = srcBucket.classes || {};
        srcBucket.classes[targetCls] = rawSrcEntries
          .filter((e: any) => !movedIdSet.has(e.studentId) || e.status === "withheld")
          .map((e: any) =>
            movedIdSet.has(e.studentId)
              ? {
                  ...e,
                  subjectMarks: {},
                  subjectSubMarks: undefined,
                  subjectComponentMarks: undefined,
                  absentSubjects: [],
                  totalMarks: 0,
                  percentage: 0,
                  overallResult: undefined,
                  failedSubjects: [],
                  updatedAt: nowIso,
                }
              : e
          );
        srcBucket.updatedAt = nowIso;
      }

      if (targetTerm === activeTerm) {
        rec.resultsClasses = rec.resultsClasses || {};
        rec.resultsClasses[targetCls] = tgtBucket.classes[targetCls];
      } else if (sourceTerm === activeTerm && mode === "move") {
        rec.resultsClasses = rec.resultsClasses || {};
        rec.resultsClasses[targetCls] = srcBucket.classes[targetCls];
      }

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "result_term_transfer",
        classKey: targetCls,
        payload: {
          sourceTerm,
          targetTerm,
          mode,
          entries: migratedEntries,
          studentIds: migratedIds,
        },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else if (kind === "parent_window_override") {
      const assignedClassesList =
        Array.isArray(matched.assignedClasses) && matched.assignedClasses.length > 0
          ? matched.assignedClasses.map(normalizeServerClass)
          : [assignedCls];
      const targetCls = normalizeServerClass(classKey || assignedCls);
      if (!assignedClassesList.includes(targetCls)) {
        res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ രക്ഷിതാക്കൾക്ക് മാത്രമേ അൺലോക്ക് ചെയ്യാൻ കഴിയൂ." });
        return;
      }
      const targetCycleId = payload?.cycleId;
      const targetCycleObj =
        (Array.isArray(rec.tarbiyahCyclesList) && targetCycleId
          ? rec.tarbiyahCyclesList.find((c: any) => c && c.id === targetCycleId)
          : null) || rec.tarbiyahCycle;

      if (!targetCycleObj) {
        res.status(404).json({ success: false, error: "സജീവ തർബിയ്യത്ത് ടേം കണ്ടെത്തിയില്ല." });
        return;
      }
      const cycleAllowed = targetCycleObj?.allowUsthadParentUnlock === true;
      if (!perms.canUnlockParentEntry || !cycleAllowed) {
        res.status(403).json({ success: false, error: "ലോക്കായ പാരന്റ് എൻട്രി അൺലോക്ക് ചെയ്യാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്." });
        return;
      }

      const scope = payload?.scope === "student" ? "student" : "class";
      const isRevoke = payload?.action === "revoke" || payload?.isOpen === false;
      if (scope === "student") {
        const sid = String(payload?.studentId || "").trim();
        const scopedIds = new Set(filterStudentsForUsthadScope(rec.students || [], matched).map((s: any) => s.id));
        if (!sid || !scopedIds.has(sid)) {
          res.status(403).json({ success: false, error: "നിങ്ങളുടെ ക്ലാസിലെ വിദ്യാർത്ഥിയെ മാത്രമേ അൺലോക്ക് ചെയ്യാൻ കഴിയൂ." });
          return;
        }
        targetCycleObj.unlockedParentStudentIds = targetCycleObj.unlockedParentStudentIds || {};
        if (isRevoke) {
          delete targetCycleObj.unlockedParentStudentIds[sid];
        } else {
          targetCycleObj.unlockedParentStudentIds[sid] = {
            unlockedAt: nowIso,
            unlockedUntil: payload?.extendedUntil ? String(payload.extendedUntil).trim() : undefined,
            unlockedById: matched.id,
            unlockedByName: matched.name,
            reason: payload?.reason ? String(payload.reason).trim() : undefined,
          };
        }
      } else {
        targetCycleObj.classParentOverrides = targetCycleObj.classParentOverrides || {};
        if (isRevoke) {
          delete targetCycleObj.classParentOverrides[targetCls];
          if (classKey && classKey !== targetCls) {
            delete targetCycleObj.classParentOverrides[String(classKey)];
          }
        } else {
          targetCycleObj.classParentOverrides[targetCls] = {
            isOpen: true,
            extendedUntil: payload?.extendedUntil ? String(payload.extendedUntil).trim() : undefined,
            unlockedAt: nowIso,
            unlockedById: matched.id,
            unlockedByName: matched.name,
          };
        }
      }
      targetCycleObj.updatedAt = nowIso;
      if (rec.tarbiyahCycle && targetCycleObj.id === rec.tarbiyahCycle.id && targetCycleObj !== rec.tarbiyahCycle) {
        rec.tarbiyahCycle = targetCycleObj;
      }

      try {
        const tarMap = loadTarbiyahCyclesMap();
        if (targetCycleObj.id) {
          tarMap[targetCycleObj.id] = targetCycleObj;
          tarMap[String(targetCycleObj.id).trim().replace(/\s+/g, "_").toLowerCase()] = targetCycleObj;
        }
        if (targetCycleObj.madrasaId && targetCycleObj.id === rec.tarbiyahCycle?.id) {
          tarMap[targetCycleObj.madrasaId] = targetCycleObj;
          tarMap[String(targetCycleObj.madrasaId).trim().replace(/\s+/g, "_").toLowerCase()] = targetCycleObj;
        }
        saveTarbiyahCyclesMap(tarMap);
      } catch {}

      rec.pendingPatches = Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [];
      rec.pendingPatches.push({
        id: patchId,
        usthadId: matched.id,
        usthadName: matched.name,
        classLevel: targetCls,
        division: assignedDiv,
        kind: "parent_window_override",
        classKey: targetCls,
        payload: {
          cycleId: targetCycleObj.id,
          scope,
          action: isRevoke ? "revoke" : "unlock",
          studentId: payload?.studentId,
          isOpen: !isRevoke,
          extendedUntil: payload?.extendedUntil,
          unlockedAt: nowIso,
          unlockedById: matched.id,
          unlockedByName: matched.name,
          reason: payload?.reason,
        },
        createdAt: nowIso,
        appliedBySadar: false,
      });
    } else {
      res.status(400).json({ success: false, error: "Unsupported patch kind" });
      return;
    }

    rec.updatedAt = nowIso;
    store[instId] = rec;
    saveUsthadPortalStore(store);

    res.json({ success: true, patchId, updatedAt: nowIso });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Sadar pulls unapplied Usthad patches (Authenticated Sadar or SuperAdmin only)
app.get("/api/usthad-portal/:instId/sadar-patches", async (req, res) => {
  try {
    const { instId } = req.params;
    if (!isSafeParamKey(instId)) {
      res.status(400).json({ error: "Invalid institution ID" });
      return;
    }
    const verified = await getBearerSessionFromRequest(req);
    if (!verified) {
      res.status(401).json({ error: "Unauthorized: Sign in required." });
      return;
    }
    const isSuper = verified.emailVerified && isAuthorizedAdminOrAccounts(verified.email);
    if (verified.uid !== instId && !isSuper) {
      res.status(403).json({ error: "Forbidden: Cannot read patches for another institution." });
      return;
    }
    const store = loadUsthadPortalStore();
    const rec = store[instId];
    if (!rec) {
      res.json({ success: true, patches: [] });
      return;
    }
    const unapplied = (Array.isArray(rec.pendingPatches) ? rec.pendingPatches : []).filter(
      (p: any) => !p.appliedBySadar
    );
    res.json({ success: true, patches: unapplied, updatedAt: rec.updatedAt });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Sadar acknowledges patches after merging into Firestore (Authenticated Sadar or SuperAdmin only)
app.post("/api/usthad-portal/:instId/ack-patches", async (req, res) => {
  try {
    const { instId } = req.params;
    if (!isSafeParamKey(instId)) {
      res.status(400).json({ error: "Invalid institution ID" });
      return;
    }
    const verified = await getBearerSessionFromRequest(req);
    if (!verified) {
      res.status(401).json({ error: "Unauthorized: Sign in required." });
      return;
    }
    const isSuper = verified.emailVerified && isAuthorizedAdminOrAccounts(verified.email);
    if (verified.uid !== instId && !isSuper) {
      res.status(403).json({ error: "Forbidden: Cannot acknowledge patches for another institution." });
      return;
    }
    const { patchIds } = req.body || {};
    const idSet = new Set(Array.isArray(patchIds) ? patchIds : []);
    const store = loadUsthadPortalStore();
    const rec = store[instId];
    if (!rec) {
      res.json({ success: true });
      return;
    }
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    rec.pendingPatches = (Array.isArray(rec.pendingPatches) ? rec.pendingPatches : [])
      .map((p: any) => (idSet.has(p.id) ? { ...p, appliedBySadar: true } : p))
      .filter((p: any) => !p.appliedBySadar || new Date(p.createdAt || 0).getTime() > cutoff);
    saveUsthadPortalStore(store);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -----------------------------------------------------------------
// UNIFIED PARENT & STUDENT PORTAL (HARDENED ZERO-PII + STRICT PIN + SIBLING LOCK)
// -----------------------------------------------------------------
const parentAuthAttempts = new Map<string, { count: number; lockedUntil: number }>();
const parentPortalSessions = new Map<
  string,
  { instKey: string; verifiedStudentIds: string[]; expiresAt: number }
>();

function getClientAttemptKey(req: express.Request, instKey: string, studentId?: string): string {
  const ip =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  return `${ip}::${instKey}::${studentId || "global"}`;
}

function checkParentRateLimit(key: string): { blocked: boolean; remainingSeconds: number } {
  const entry = parentAuthAttempts.get(key);
  if (!entry) return { blocked: false, remainingSeconds: 0 };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return { blocked: true, remainingSeconds: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    parentAuthAttempts.delete(key);
  }
  return { blocked: false, remainingSeconds: 0 };
}

function recordParentAuthFailure(key: string): { locked: boolean; attemptsLeft: number } {
  const prev = parentAuthAttempts.get(key) || { count: 0, lockedUntil: 0 };
  const nextCount = prev.count + 1;
  if (nextCount >= 5) {
    parentAuthAttempts.set(key, { count: nextCount, lockedUntil: Date.now() + 2 * 60 * 1000 });
    return { locked: true, attemptsLeft: 0 };
  }
  parentAuthAttempts.set(key, { count: nextCount, lockedUntil: 0 });
  return { locked: false, attemptsLeft: 5 - nextCount };
}

function clearParentAuthFailure(key: string) {
  parentAuthAttempts.delete(key);
}

function normalizeServerPhone10(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 7) return "";
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function serverParseDobParts(dob?: string): { day: string; month: string; year: string } | null {
  if (!dob) return null;
  const s = String(dob).trim();
  if (!s) return null;
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return { year: iso[1], month: iso[2].padStart(2, "0"), day: iso[3].padStart(2, "0") };
  }
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmy) {
    const yr = dmy[3].length === 2 ? (parseInt(dmy[3], 10) > 50 ? `19${dmy[3]}` : `20${dmy[3]}`) : dmy[3];
    return { day: dmy[1].padStart(2, "0"), month: dmy[2].padStart(2, "0"), year: yr };
  }
  const digits = s.replace(/\D/g, "");
  if (digits.length === 8) {
    if (parseInt(digits.slice(0, 4), 10) >= 1950 && parseInt(digits.slice(0, 4), 10) <= 2035) {
      return { year: digits.slice(0, 4), month: digits.slice(4, 6), day: digits.slice(6, 8) };
    }
    return { day: digits.slice(0, 2), month: digits.slice(2, 4), year: digits.slice(4, 8) };
  }
  return null;
}

function serverDoesDobMatch(storedDob?: string, entered?: string): boolean {
  const sParts = serverParseDobParts(storedDob);
  const eParts = serverParseDobParts(entered);
  if (sParts && eParts) {
    return (
      sParts.year === eParts.year &&
      ((sParts.month === eParts.month && sParts.day === eParts.day) ||
        (sParts.month === eParts.day && sParts.day === eParts.month))
    );
  }
  const cleanS = String(storedDob || "").replace(/\D/g, "");
  const cleanE = String(entered || "").replace(/\D/g, "");
  return Boolean(cleanS.length >= 6 && cleanE.length >= 6 && cleanS === cleanE);
}

function serverVerifyStrictPin(student: any, enteredValue: string, pinSource: string = "dob", instId?: string): boolean {
  if (pinSource === "open_access") return true;
  const raw = String(enteredValue || "").trim();
  if (!raw) return false;
  const cleanDigits = raw.replace(/\D/g, "");
  const sid = String(student?.id || student?.studentId || "").trim();
  const hashes = student?.pinHashes && typeof student.pinHashes === "object" ? student.pinHashes : null;
  const effectiveInstId = String(instId || "").trim();

  if (pinSource === "custom_pin") {
    const customPin = String(student?.customPin || "").trim();
    if (customPin) {
      return (
        raw.toLowerCase() === customPin.toLowerCase() ||
        Boolean(cleanDigits && cleanDigits === customPin.replace(/\D/g, ""))
      );
    }
    const accessPin = String(student?.accessPin || "").trim();
    if (accessPin && accessPin !== "1234") {
      return (
        raw.toLowerCase() === accessPin.toLowerCase() ||
        Boolean(cleanDigits && cleanDigits === accessPin.replace(/\D/g, ""))
      );
    }
    if (hashes && effectiveInstId && sid) {
      if (hashes.custom && serverSha256Hex(`pin:${effectiveInstId}:${sid}:custom:${raw.toLowerCase()}`) === hashes.custom) {
        return true;
      }
      if (cleanDigits && hashes.customDigits && serverSha256Hex(`pin:${effectiveInstId}:${sid}:customd:${cleanDigits}`) === hashes.customDigits) {
        return true;
      }
    }
    return false;
  }

  if (pinSource === "dob") {
    if (student?.dob && serverDoesDobMatch(student.dob, raw)) return true;
    if (hashes && effectiveInstId && sid) {
      const eParts = serverParseDobParts(raw);
      if (eParts && hashes.dobCanonical) {
        const canonical = `${eParts.day}/${eParts.month}/${eParts.year}`;
        if (serverSha256Hex(`pin:${effectiveInstId}:${sid}:dob:${canonical}`) === hashes.dobCanonical) {
          return true;
        }
        const swapped = `${eParts.month}/${eParts.day}/${eParts.year}`;
        if (serverSha256Hex(`pin:${effectiveInstId}:${sid}:dob:${swapped}`) === hashes.dobCanonical) {
          return true;
        }
      }
      if (cleanDigits.length >= 6 && hashes.dobDigits) {
        if (serverSha256Hex(`pin:${effectiveInstId}:${sid}:dobd:${cleanDigits}`) === hashes.dobDigits) {
          return true;
        }
      }
    }
    return false;
  }

  if (pinSource === "aadhaar_last4") {
    const cleanAadhaar = String(student?.aadhaar || "").replace(/\D/g, "");
    if (cleanAadhaar.length >= 4 && cleanDigits && cleanDigits === cleanAadhaar.slice(-4)) return true;
    if (hashes && effectiveInstId && sid && cleanDigits.length === 4 && hashes.aadhaar4) {
      return serverSha256Hex(`pin:${effectiveInstId}:${sid}:a4:${cleanDigits}`) === hashes.aadhaar4;
    }
    return false;
  }

  if (pinSource === "aadhaar_last6") {
    const cleanAadhaar = String(student?.aadhaar || "").replace(/\D/g, "");
    if (cleanAadhaar.length >= 6 && cleanDigits && cleanDigits === cleanAadhaar.slice(-6)) return true;
    if (hashes && effectiveInstId && sid && cleanDigits.length === 6 && hashes.aadhaar6) {
      return serverSha256Hex(`pin:${effectiveInstId}:${sid}:a6:${cleanDigits}`) === hashes.aadhaar6;
    }
    return false;
  }

  if (pinSource === "adm_no") {
    const admRaw = String(student?.admissionNumber || student?.rollNo || student?.rollNumber || "").trim();
    const admDigits = admRaw.replace(/\D/g, "");
    if (admRaw) {
      return raw.toLowerCase() === admRaw.toLowerCase() || Boolean(admDigits && cleanDigits === admDigits);
    }
    if (hashes && effectiveInstId && sid) {
      if (hashes.adm && serverSha256Hex(`pin:${effectiveInstId}:${sid}:adm:${raw.toLowerCase()}`) === hashes.adm) {
        return true;
      }
      if (cleanDigits && hashes.admDigits && serverSha256Hex(`pin:${effectiveInstId}:${sid}:admd:${cleanDigits}`) === hashes.admDigits) {
        return true;
      }
    }
    return false;
  }

  return false;
}

function resolveParentInstRecord(instKey: string): { storeKey: string | null; rec: any | null } {
  const store = loadUsthadPortalStore();
  const target = decodeURIComponent(String(instKey || "")).trim();
  if (!target) return { storeKey: null, rec: null };

  if (store[target]) {
    return { storeKey: target, rec: store[target] };
  }

  // Fallback match by madrasaRegNo or normalized madrasaName inside usthad_portal_store
  const lowTarget = target.toLowerCase();
  for (const [k, r] of Object.entries(store)) {
    if (!r || typeof r !== "object") continue;
    const prof = (r as any).madrasaProfile || {};
    const reg = String(prof.madrasaRegNo || "").trim().toLowerCase();
    const mName = String(prof.madrasaName || "").trim().toLowerCase();
    const mSlug = mName.replace(/\s+/g, "_");
    if ((reg && reg === lowTarget) || (mName && (mName === lowTarget || mSlug === lowTarget))) {
      return { storeKey: k, rec: r };
    }
  }

  // Fallback synthesize from published_results.json + tarbiyah_cycles.json
  const resMap = loadPublishedResultsMap();
  const matchedRes =
    resMap[target] ||
    Object.values(resMap).find(
      (r: any) =>
        String(r?.madrasaId || "").toLowerCase() === lowTarget ||
        String(r?.regNo || "").toLowerCase() === lowTarget ||
        String(r?.madrasaName || "").toLowerCase() === lowTarget
    );
  const tarMap = loadTarbiyahCyclesMap();
  const matchedTar =
    tarMap[target] ||
    Object.values(tarMap).find(
      (t: any) =>
        String(t?.madrasaId || "").toLowerCase() === lowTarget ||
        String(t?.madrasaName || "").toLowerCase() === lowTarget
    );

  if (matchedRes || matchedTar) {
    const derivedStudents: any[] = [];
    const seenIds = new Set<string>();
    Object.entries(matchedRes?.classes || {}).forEach(([cls, arr]: [string, any]) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((st: any) => {
        const sid = st.studentId || st.id;
        if (sid && !seenIds.has(sid)) {
          seenIds.add(sid);
          derivedStudents.push({
            id: sid,
            name: st.name,
            classLevel: cls,
            division: st.division || "A",
            rollNo: st.rollNo,
            admissionNumber: st.admissionNumber || "",
            dob: st.dob || "",
            aadhaar: st.aadhaar || "",
            customPin: st.customPin || "",
            accessPin: st.accessPin || "",
            phone: st.phone || "",
            fatherName: st.fatherName || "",
            isActive: st.status !== "excluded",
          });
        }
      });
    });
    if (matchedTar?.records) {
      Object.entries(matchedTar.records).forEach(([cls, map]: [string, any]) => {
        if (!map || typeof map !== "object") return;
        Object.values(map).forEach((rec: any) => {
          const sid = rec?.studentId;
          if (sid && !seenIds.has(sid)) {
            seenIds.add(sid);
            derivedStudents.push({
              id: sid,
              name: rec.studentName,
              classLevel: cls,
              division: rec.division || "A",
              rollNo: rec.rollNo,
              admissionNumber: rec.admissionNumber || "",
              dob: rec.dob || "",
              aadhaar: rec.aadhaar || "",
              customPin: rec.customPin || "",
              accessPin: rec.accessPin || "",
              phone: rec.parentPhone || "",
              isActive: true,
            });
          }
        });
      });
    }

    return {
      storeKey: null,
      rec: {
        instId: target,
        madrasaProfile: {
          madrasaName: matchedRes?.madrasaName || matchedTar?.madrasaName || "Madrasa",
          madrasaPlace: matchedRes?.place || "",
          madrasaRegNo: matchedRes?.regNo || "",
          madrasaWhatsapp: matchedRes?.phone || "",
          academicYear: matchedRes?.academicYear || matchedTar?.academicYear || "2025-2026",
          siblingSecurityMode: matchedRes?.settings?.siblingSecurityMode || "strict_family_phone",
        },
        students: derivedStudents,
        classDivisionsMap: {},
        classTimetables: {},
        examTitle: matchedRes?.examTitle || "പരീക്ഷാ ഫലം",
        examTerm: matchedRes?.term || "quarterly",
        examSettings: matchedRes?.settings || null,
        resultsClasses: matchedRes?.classes || {},
        tarbiyahCycle: matchedTar || null,
        seatingSummary: {},
        meeladData: null,
        updatedAt: matchedRes?.updatedAt || matchedTar?.updatedAt || new Date().toISOString(),
      },
    };
  }

  return { storeKey: null, rec: null };
}

async function resolveParentInstRecordAsync(instKey: string): Promise<{ storeKey: string | null; rec: any | null }> {
  const localMatch = resolveParentInstRecord(instKey);
  if (
    localMatch.rec &&
    localMatch.storeKey &&
    Array.isArray(localMatch.rec.students) &&
    localMatch.rec.students.length > 0
  ) {
    return localMatch;
  }
  const hydrated = await hydrateUsthadStoreFromFirestoreSnapshot(instKey, { forceIfEmpty: true });
  if (hydrated.rec && Array.isArray(hydrated.rec.students) && hydrated.rec.students.length > 0) {
    return hydrated;
  }
  if (localMatch.rec) return localMatch;
  if (hydrated.rec) return hydrated;
  return localMatch;
}

function findStudentInInstRec(rec: any, studentId: string): any | null {
  const target = String(studentId || "").trim();
  if (!rec || !target) return null;
  const arr = Array.isArray(rec.students) ? rec.students : [];
  const direct =
    arr.find((s: any) => s && (s.id === target || s.admissionNumber === target)) || null;
  if (direct) return direct;

  // Fallback search inside resultsClasses or tarbiyahCycle records
  for (const [cls, list] of Object.entries(rec.resultsClasses || {})) {
    if (!Array.isArray(list)) continue;
    const found = (list as any[]).find((r) => r && (r.studentId === target || r.admissionNumber === target));
    if (found) return { ...found, id: found.studentId, classLevel: cls };
  }
  return null;
}

function getServerLocalTodayYmd(): string {
  // Use Asia/Kolkata calendar date as default for Kerala madrasas when running in UTC containers
  const nowIst = new Date(Date.now() + 330 * 60 * 1000);
  const y = nowIst.getUTCFullYear();
  const m = String(nowIst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowIst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseServerDeadlineMs(val?: string | null): number | null {
  const s = String(val || "").trim();
  if (!s) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dateOnly) {
    return Date.parse(`${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}T23:59:59.999+05:30`);
  }
  const naiveDt = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (naiveDt) {
    const [, y, m, d, hh, mm, ss] = naiveDt;
    return Date.parse(`${y}-${m}-${d}T${hh}:${mm}:${ss || "59"}.999+05:30`);
  }
  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? null : parsed;
}

function isServerDeadlineExpired(val?: string | null, nowMs: number = Date.now()): boolean {
  const ts = parseServerDeadlineMs(val);
  if (ts === null) return false;
  return nowMs > ts;
}

function isServerClassApplicable(cycle: any, classLevel?: string): boolean {
  if (!cycle || !classLevel) return true;
  const app = cycle.applicableClasses;
  if (!app || app === "ALL") return true;
  if (!Array.isArray(app) || app.length === 0) return true;
  if (app.some((c: any) => String(c).trim().toUpperCase() === "ALL")) return true;
  const target = normalizeServerClass(classLevel);
  return app.some((c: any) => normalizeServerClass(String(c)) === target);
}

function evaluateServerPortalVisibility(cycle: any, nowMs: number = Date.now()): {
  status: "visible" | "upcoming" | "ended" | "hidden";
  visibleFrom?: string;
  visibleUntil?: string;
  showUpcomingCountdown: boolean;
} {
  if (!cycle || cycle.isArchived) return { status: "hidden", showUpcomingCountdown: false };
  const vis = cycle.portalVisibility;
  if (!vis || vis.mode === "immediate") return { status: "visible", showUpcomingCountdown: true };
  if (vis.mode === "hidden") return { status: "hidden", showUpcomingCountdown: false };
  const showUpcoming = vis.showUpcomingCountdown !== false;
  const parseTs = (val?: string) => {
    if (!val) return null;
    const ms = Date.parse(val);
    if (!Number.isNaN(ms)) return ms;
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(String(val).trim());
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), 0, 0).getTime();
  };
  const fromTs = parseTs(vis.visibleFrom);
  const untilTs = parseTs(vis.visibleUntil);
  if (fromTs !== null && nowMs < fromTs) {
    return { status: showUpcoming ? "upcoming" : "hidden", visibleFrom: vis.visibleFrom, visibleUntil: vis.visibleUntil, showUpcomingCountdown: showUpcoming };
  }
  if (untilTs !== null && nowMs > untilTs) {
    return { status: "ended", visibleFrom: vis.visibleFrom, visibleUntil: vis.visibleUntil, showUpcomingCountdown: showUpcoming };
  }
  return { status: "visible", visibleFrom: vis.visibleFrom, visibleUntil: vis.visibleUntil, showUpcomingCountdown: showUpcoming };
}

function evaluateServerResultPublished(cycle: any, nowMs: number = Date.now()): {
  isPublished: boolean;
  showTeacherMarks: boolean;
  showRank: boolean;
  showRemarks: boolean;
  showQuestionBreakdown: boolean;
  scheduledAt?: string;
} {
  const cfg = cycle?.resultPublishConfig;
  const privacy = {
    showTeacherMarks: cfg?.showTeacherMarks !== false,
    showRank: cfg?.showRank !== false,
    showRemarks: cfg?.showRemarks !== false,
    showQuestionBreakdown: cfg?.showQuestionBreakdown !== false,
    scheduledAt: cfg?.scheduledAt,
  };
  if (!cycle) return { isPublished: false, ...privacy };
  if (cycle.isPublishedBySadar === true) return { isPublished: true, ...privacy };
  if (cfg?.mode === "scheduled" && cfg.scheduledAt && isServerDeadlineExpired(cfg.scheduledAt, nowMs)) {
    return { isPublished: true, ...privacy };
  }
  if (cfg?.mode === "auto_after_deadline") {
    const target = cycle.endDate || cycle.parentDeadline || cycle.teacherDeadline;
    if (target && isServerDeadlineExpired(target, nowMs)) {
      return { isPublished: true, ...privacy };
    }
  }
  return { isPublished: false, ...privacy };
}

function evaluateServerParentLockStatus(cycle: any, classLevel?: string, studentId?: string): {
  isLocked: boolean;
  lockReason: "manual_closed" | "deadline_expired" | null;
  unlockSource: "student_override" | "class_override" | "global_window" | null;
  effectiveDeadline?: string;
} {
  if (!cycle) return { isLocked: false, lockReason: null, unlockSource: "global_window" };
  const nowMs = Date.now();

  if (studentId && cycle.unlockedParentStudentIds?.[studentId]) {
    const ov = cycle.unlockedParentStudentIds[studentId];
    if (!ov.unlockedUntil || !isServerDeadlineExpired(ov.unlockedUntil, nowMs)) {
      return {
        isLocked: false,
        lockReason: null,
        unlockSource: "student_override",
        effectiveDeadline: ov.unlockedUntil || cycle.parentDeadline,
      };
    }
  }

  if (classLevel && cycle.classParentOverrides) {
    const normCls = normalizeServerClass(classLevel);
    const clsOv = cycle.classParentOverrides[normCls] || cycle.classParentOverrides[classLevel];
    if (clsOv) {
      if (clsOv.isOpen && (!clsOv.extendedUntil || !isServerDeadlineExpired(clsOv.extendedUntil, nowMs))) {
        return {
          isLocked: false,
          lockReason: null,
          unlockSource: "class_override",
          effectiveDeadline: clsOv.extendedUntil || cycle.parentDeadline,
        };
      }
      if (!clsOv.isOpen) {
        return {
          isLocked: true,
          lockReason: "manual_closed",
          unlockSource: null,
          effectiveDeadline: clsOv.extendedUntil || cycle.parentDeadline,
        };
      }
    }
  }

  if (cycle.isParentWindowOpen === false) {
    return { isLocked: true, lockReason: "manual_closed", unlockSource: null, effectiveDeadline: cycle.parentDeadline };
  }
  if (cycle.parentDeadline && isServerDeadlineExpired(cycle.parentDeadline, nowMs)) {
    return { isLocked: true, lockReason: "deadline_expired", unlockSource: null, effectiveDeadline: cycle.parentDeadline };
  }

  return { isLocked: false, lockReason: null, unlockSource: "global_window", effectiveDeadline: cycle.parentDeadline };
}

function serverHasEnteredMarks(entry: any): boolean {
  if (!entry || typeof entry !== "object") return false;
  if (entry.status === "withheld") return true;
  if (Array.isArray(entry.absentSubjects) && entry.absentSubjects.length > 0) return true;
  const marks = entry.subjectMarks || {};
  return Object.values(marks).some((v) => v !== null && v !== undefined && String(v) !== "");
}

function scrubStudentEntrySecrets(entry: any) {
  if (!entry) return null;
  return {
    ...entry,
    aadhaar: undefined,
    dob: undefined,
    customPin: undefined,
    accessPin: undefined,
  };
}

function buildScopedStudentPayload(rec: any, student: any) {
  const sid = student.id || student.studentId;
  const cls = normalizeServerClass(student.classLevel);
  const activeTerm = resolveServerActiveTerm(rec);
  const today = getServerLocalTodayYmd();

  // 1. Strictly gather ONLY published exam terms where this class & student have actual marks or withheld status
  const publishedResultsByTerm: Record<string, any> = {};
  const rawByTerm: Record<string, any> = {
    ...(rec.resultsByTerm && typeof rec.resultsByTerm === "object" ? rec.resultsByTerm : {}),
  };
  if (!rawByTerm[activeTerm] && rec.resultsClasses) {
    rawByTerm[activeTerm] = {
      examTitle: rec.examTitle || "പരീക്ഷാ ഫലം",
      classes: rec.resultsClasses,
      isPublishedToParents: rec.examSettings?.publishedTerms?.[activeTerm],
    };
  }

  Object.entries(rawByTerm).forEach(([tKey, tSnap]: [string, any]) => {
    if (!tSnap || typeof tSnap !== "object") return;
    const explicitTermFlag = rec.examSettings?.publishedTerms?.[tKey];
    const isTermPublished =
      tSnap.isPublishedToParents === true ||
      explicitTermFlag === true;
    if (!isTermPublished) return;
    if (rec.examSettings?.publishedClasses?.[cls] === false) return;

    const termClsArr = Array.isArray(tSnap.classes?.[cls])
      ? tSnap.classes[cls]
      : Array.isArray(tSnap.classes?.[student.classLevel])
      ? tSnap.classes[student.classLevel]
      : [];
    const found =
      termClsArr.find((r: any) => r.studentId === sid || (student.admissionNumber && r.admissionNumber === student.admissionNumber)) || null;
    if (!found || found.status === "excluded" || !serverHasEnteredMarks(found)) return;

    publishedResultsByTerm[tKey] = {
      examTitle: tSnap.examTitle || rec.examTitle || "പരീക്ഷാ ഫലം",
      examTerm: tKey,
      publishedAt: tSnap.publishedAt,
      entry: scrubStudentEntrySecrets(found),
    };
  });

  const preferredTerm = publishedResultsByTerm[activeTerm]
    ? activeTerm
    : Object.keys(publishedResultsByTerm)[0] || activeTerm;
  const activePub = publishedResultsByTerm[preferredTerm] || null;

  // Raw active entry only used to read attendance fields (never exposed as unpublished marks)
  const rawActiveClsResults = Array.isArray(rec.resultsClasses?.[cls])
    ? rec.resultsClasses[cls]
    : Array.isArray(rec.resultsClasses?.[student.classLevel])
    ? rec.resultsClasses[student.classLevel]
    : [];
  const rawActiveEntry =
    rawActiveClsResults.find((r: any) => r.studentId === sid || (student.admissionNumber && r.admissionNumber === student.admissionNumber)) || null;

  // 2. Tarbiyah Cycles (strictly filter to published / open / parent-submitted, & scrub teacher scores when unpublished)
  const rawTarList = Array.isArray(rec.tarbiyahCyclesList) && rec.tarbiyahCyclesList.length > 0
    ? rec.tarbiyahCyclesList
    : rec.tarbiyahCycle
    ? [rec.tarbiyahCycle]
    : [];

  const visibleTarbiyahCycles = rawTarList
    .map((tc: any, idx: number) => {
      if (!tc || tc.isArchived || tc.status === "draft") return null;
      if (!isServerClassApplicable(tc, cls)) return null;

      const visEval = evaluateServerPortalVisibility(tc);
      if (visEval.status === "hidden") return null;

      const clsRecords = tc.records?.[cls] || tc.records?.[student.classLevel] || {};
      const rawTarRec = clsRecords[sid] || null;
      const lockEval = evaluateServerParentLockStatus(tc, cls, sid);
      const resEval = evaluateServerResultPublished(tc);
      const isPublished = resEval.isPublished;
      const isInvited = visEval.status === "visible" && !lockEval.isLocked;
      const hasSubmitted = Boolean(rawTarRec?.parentVerified);
      if (!isPublished && !isInvited && !hasSubmitted && visEval.status !== "upcoming") return null;

      const studentOv = tc.unlockedParentStudentIds?.[sid];
      const hasPostSubmitUnlock = Boolean(
        studentOv?.unlockedAt &&
          (!studentOv.unlockedUntil || !isServerDeadlineExpired(studentOv.unlockedUntil)) &&
          (!rawTarRec?.parentEvaluatedAt || new Date(studentOv.unlockedAt).getTime() > new Date(rawTarRec.parentEvaluatedAt).getTime())
      );

      let safeTarRec = rawTarRec
        ? {
            ...rawTarRec,
            aadhaar: undefined,
            dob: undefined,
            customPin: undefined,
            accessPin: undefined,
          }
        : null;

      if (safeTarRec && (!isPublished || !resEval.showTeacherMarks)) {
        const pTotal = safeTarRec.totalParentPoints || 0;
        const pMax = safeTarRec.maxParentPoints || 0;
        safeTarRec = {
          ...safeTarRec,
          teacherScores: {},
          teacherBonusScores: {},
          teacherEvaluatedAt: undefined,
          teacherEvaluatorName: undefined,
          totalTeacherPoints: 0,
          maxTeacherPoints: 0,
          periodLogs: safeTarRec.periodLogs?.parent ? { parent: safeTarRec.periodLogs.parent } : undefined,
          totalScore: pTotal,
          maxTotalScore: pMax,
          percentage: pMax > 0 ? Math.round((pTotal / pMax) * 100) : 0,
          rank: undefined,
          questionRanks: undefined,
          remarks: undefined,
        };
      } else if (safeTarRec && isPublished) {
        if (!resEval.showRank) {
          safeTarRec = { ...safeTarRec, rank: undefined, questionRanks: undefined };
        }
        if (!resEval.showRemarks) {
          safeTarRec = { ...safeTarRec, remarks: undefined };
        }
        if (!resEval.showQuestionBreakdown) {
          safeTarRec = { ...safeTarRec, teacherScores: {}, teacherBonusScores: {} };
        }
      }

      const cycleQs = Array.isArray(tc.questions) ? tc.questions : [];
      const hasPeriodicParentQs = cycleQs.some((q: any) => {
        if (!q || q.enabled === false) return false;
        if (q.target !== "parent" && q.target !== "both") return false;
        const cad = q.cadence || (q.id === "p_namaz" || q.answerType === "namaz_options" ? "daily" : "term");
        return cad === "daily" || cad === "weekly";
      });
      const scopedHistory = isPublished && Array.isArray(tc.publishHistory)
        ? tc.publishHistory
            .filter((cp: any) => cp && (cp.classLevel === "ALL" || cp.classLevel === cls))
            .map((cp: any) => ({
              id: cp.id,
              classLevel: cp.classLevel,
              label: cp.label,
              publishedAt: cp.publishedAt,
              ...(cp.fromDate ? { fromDate: cp.fromDate } : {}),
              ...(cp.toDate ? { toDate: cp.toDate } : {}),
              studentTotals: cp.studentTotals?.[sid] ? { [sid]: cp.studentTotals[sid] } : {},
              ...(cp.periodTotals?.[sid] ? { periodTotals: { [sid]: cp.periodTotals[sid] } } : {}),
            }))
        : [];

      const allowPreDeadlineEdit = Boolean(tc.allowParentEditBeforeDeadline) && !lockEval.isLocked;

      return {
        id: tc.id,
        cycleNumber: tc.cycleNumber || idx + 1,
        title: tc.title,
        academicYear: tc.academicYear,
        frequency: tc.frequency,
        startDate: tc.startDate,
        endDate: tc.endDate,
        parentStartDate: tc.parentStartDate,
        applicableClasses: tc.applicableClasses,
        dailyTimeWindow: tc.dailyTimeWindow,
        portalVisibility: tc.portalVisibility,
        portalVisibilityStatus: visEval.status,
        cadenceSchedules: tc.cadenceSchedules,
        resultPublishConfig: tc.resultPublishConfig,
        allowParentEditBeforeDeadline: Boolean(tc.allowParentEditBeforeDeadline),
        isParentWindowOpen: visEval.status === "visible" && !lockEval.isLocked,
        isTeacherWindowOpen: tc.isTeacherWindowOpen !== false,
        isPublishedBySadar: isPublished,
        publishHistory: scopedHistory,
        hasPeriodicQuestions: hasPeriodicParentQs,
        hasPostSubmitUnlock,
        isPostSubmitLocked: Boolean(rawTarRec?.parentVerified && !hasPostSubmitUnlock && !hasPeriodicParentQs && !allowPreDeadlineEdit),
        parentDeadline: lockEval.effectiveDeadline || tc.parentDeadline,
        rawParentDeadline: tc.parentDeadline,
        parentLockReason: lockEval.lockReason,
        parentUnlockSource: lockEval.unlockSource,
        questions: visEval.status === "upcoming" ? [] : cycleQs,
        record: safeTarRec,
      };
    })
    .filter(Boolean) as any[];

  const tarbiyahPayload =
    visibleTarbiyahCycles.find((c) => c.isParentWindowOpen && !c.record?.parentVerified) ||
    visibleTarbiyahCycles[visibleTarbiyahCycles.length - 1] ||
    null;

  // 3. Meelad Fest scoped data (strictly hide unpublished results & unpublished leaderboard)
  let meeladPayload: any = null;
  if (rec.meeladData) {
    const md = rec.meeladData;
    const festStudents = Array.isArray(md.students) ? md.students : [];
    const matchedFest =
      festStudents.find((fs: any) => fs.hubStudentId === sid || fs.id === sid) ||
      festStudents.find(
        (fs: any) =>
          String(fs.name || "").trim().toLowerCase() === String(student.name || "").trim().toLowerCase() &&
          Number(fs.classNumber) === parseInt(cls.replace(/\D/g, ""), 10)
      ) ||
      null;

    const myPrograms: any[] = [];
    if (matchedFest && Array.isArray(md.programs)) {
      md.programs.forEach((p: any) => {
        const isPub = p.isPublished === true || p.status === "Published";
        const part = Array.isArray(p.participants)
          ? p.participants.find((pt: any) => pt.studentId === matchedFest.id || pt.chestNo === matchedFest.chestNo)
          : null;
        if (part || (matchedFest.assignedProgramIds || []).includes(p.id)) {
          myPrograms.push({
            id: p.id,
            name: p.name,
            code: p.code,
            stageId: p.stageId,
            categoryId: p.categoryId,
            isGroupItem: p.isGroupItem,
            status: isPub ? "Published" : "Pending",
            isPublished: isPub,
            participant: isPub
              ? (part || null)
              : part
              ? { studentId: part.studentId, chestNo: part.chestNo, teamId: part.teamId }
              : null,
          });
        }
      });
    }

    const publishedSummary = Array.isArray(md.programs)
      ? md.programs
          .filter((p: any) => p.isPublished === true || p.status === "Published")
          .map((p: any) => ({
            id: p.id,
            name: p.name,
            isPublished: true,
            isGroupItem: p.isGroupItem,
            participants: Array.isArray(p.participants)
              ? p.participants.map((pt: any) => ({
                  studentId: pt.studentId,
                  chestNo: pt.chestNo,
                  teamId: pt.teamId,
                  rank: pt.rank,
                  grade: pt.grade,
                  points: pt.points,
                }))
              : [],
          }))
      : [];

    meeladPayload = {
      eventInfo: md.eventInfo || null,
      teams: Array.isArray(md.teams) ? md.teams : [],
      categories: Array.isArray(md.categories) ? md.categories : [],
      stages: Array.isArray(md.stages) ? md.stages : [],
      festStudent: matchedFest,
      myPrograms,
      allProgramsSummary: publishedSummary,
    };
  }

  // 4. Attendance, Class Timetable & Exam Hall Seat (strictly gated by seatingPublished & timetablePublished)
  const seatingPublished = rec.madrasaProfile?.seatingPublished === true;
  const timetablePublished = rec.madrasaProfile?.timetablePublished === true;
  const seatingMode = rec.madrasaProfile?.seatingMode === "daily_shuffle" ? "daily_shuffle" : "fixed";
  const rawClassTimetable =
    rec.classTimetables?.[cls] ||
    rec.classTimetables?.[student.classLevel] ||
    [];
  const seatingSeat = seatingPublished ? (rec.seatingSummary?.[sid] || null) : null;
  const dailySeating = seatingPublished ? (rec.dailySeatingSummary?.[sid] || {}) : {};
  const classWorkingDays =
    rec.examSettings?.classWorkingDays?.[cls] ||
    rec.examSettings?.defaultWorkingDays ||
    180;

  // 5. Masked phone for safe confirmation display (e.g. ******3210)
  const cleanPhone = String(student.phone || "").replace(/\D/g, "");
  const phoneMasked = student.phoneMasked || (cleanPhone.length >= 4 ? `******${cleanPhone.slice(-4)}` : "");

  // 6. Pre-linked admin siblings (ONLY safe identifiers when admin_linked_only / familyId exists)
  const adminLinkedSiblings = (Array.isArray(rec.students) ? rec.students : [])
    .filter((other: any) => {
      if (!other || other.isActive === false || other.id === sid) return false;
      return Boolean(student.familyId && other.familyId && student.familyId === other.familyId);
    })
    .map((other: any) => ({
      id: other.id,
      name: other.name,
      classLevel: normalizeServerClass(other.classLevel),
      division: normalizeServerDivision(other.division),
      rollNo: other.rollNo ?? other.rollNumber ?? "",
    }));

  return {
    student: {
      id: sid,
      name: student.name,
      classLevel: cls,
      division: normalizeServerDivision(student.division),
      rollNo: student.rollNo ?? student.rollNumber ?? "",
      admissionNumber: student.admissionNumber || "",
      fatherName: student.fatherName || "",
      gender: student.gender || "Male",
      festivalCategory: student.festivalCategory || "",
      houseTeam: student.houseTeam || "",
      hasCustomPin: Boolean(student.customPin),
      phoneMasked,
      pinResetRequest: student.pinResetRequest
        ? {
            newPin: student.pinResetRequest.newPin,
            requestedAt: student.pinResetRequest.requestedAt,
            status: student.pinResetRequest.status,
          }
        : undefined,
    },
    examResult: {
      examTitle: activePub?.examTitle || rec.examTitle || "പരീക്ഷാ ഫലം",
      examTerm: activePub?.examTerm || activeTerm,
      academicYear: rec.madrasaProfile?.academicYear || "2025-2026",
      settings: rec.examSettings || null,
      entry: activePub?.entry || null,
    },
    publishedResultsByTerm,
    tarbiyah: tarbiyahPayload,
    tarbiyahCycles: visibleTarbiyahCycles,
    meelad: meeladPayload,
    attendanceAndSchedule: {
      daysPresent: rawActiveEntry?.daysPresent,
      totalWorkingDays: rawActiveEntry?.totalWorkingDays || classWorkingDays,
      attendanceText: rawActiveEntry?.attendance || "",
      seatingPublished,
      timetablePublished,
      seatingMode,
      classTimetable: timetablePublished && Array.isArray(rawClassTimetable) ? rawClassTimetable : [],
      seatingSeat,
      dailySeating,
    },
    adminLinkedSiblings,
  };
}

// 1. Pre-login Zero-PII Directory (with Firestore Cold-Start Auto-Recovery)
app.get("/api/parent-portal/:instKey/directory", async (req, res) => {
  try {
    const { instKey } = req.params;
    const { rec } = await resolveParentInstRecordAsync(instKey);
    if (!rec) {
      res.json({ success: true, exists: false, classes: {} });
      return;
    }

    const pinSource =
      rec.examSettings?.studentPinSource ||
      rec.tarbiyahCycle?.parentPinSource ||
      "dob";
    const siblingSecurityMode =
      rec.madrasaProfile?.siblingSecurityMode ||
      rec.examSettings?.siblingSecurityMode ||
      "strict_family_phone";

    const classesMap: Record<string, any[]> = {};
    const divSetByClass: Record<string, Set<string>> = {};

    (Array.isArray(rec.students) ? rec.students : []).forEach((s: any) => {
      if (!s || s.isActive === false || !s.name) return;
      const cls = normalizeServerClass(s.classLevel);
      const div = normalizeServerDivision(s.division);
      if (!classesMap[cls]) classesMap[cls] = [];
      if (!divSetByClass[cls]) divSetByClass[cls] = new Set<string>();
      divSetByClass[cls].add(div);

      classesMap[cls].push({
        id: s.id,
        name: s.name,
        division: div,
        rollNo: s.rollNo ?? s.rollNumber ?? "",
        hasCustomPin: Boolean(s.customPin),
      });
    });

    // Also include explicit divisions configured in classDivisionsMap
    Object.entries(rec.classDivisionsMap || {}).forEach(([cls, divs]: [string, any]) => {
      const nCls = normalizeServerClass(cls);
      if (!divSetByClass[nCls]) divSetByClass[nCls] = new Set<string>();
      if (Array.isArray(divs)) {
        divs.forEach((d: any) => {
          if (d?.division) divSetByClass[nCls].add(normalizeServerDivision(d.division));
        });
      }
    });

    const divisionsByClass: Record<string, string[]> = {};
    Object.entries(divSetByClass).forEach(([cls, set]) => {
      divisionsByClass[cls] = Array.from(set).sort();
    });

    res.json({
      success: true,
      exists: true,
      madrasaName: rec.madrasaProfile?.madrasaName || "മദ്റസ",
      madrasaPlace: rec.madrasaProfile?.madrasaPlace || "",
      madrasaRegNo: rec.madrasaProfile?.madrasaRegNo || "",
      madrasaWhatsapp: rec.madrasaProfile?.madrasaWhatsapp || "",
      academicYear: rec.madrasaProfile?.academicYear || "2025-2026",
      studentPinSource: pinSource,
      siblingSecurityMode,
      publicAccessMode: rec.examSettings?.publicAccessMode || "student_pin",
      requireCaptcha: Boolean(rec.examSettings?.requireCaptcha),
      classes: classesMap,
      divisionsByClass,
      usthads: Array.isArray(rec.usthads) ? rec.usthads.map((u: any) => ({
        id: u.id,
        name: u.name,
        classLevel: u.classLevel,
        division: u.division,
        phone: u.phone || u.whatsapp || "",
      })) : [],
      updatedAt: rec.updatedAt,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 2. Hardened Server-Side Parent Login (with Firestore Cold-Start Auto-Recovery)
app.post("/api/parent-portal/:instKey/login", async (req, res) => {
  try {
    const { instKey } = req.params;
    const { studentId, enteredPin } = req.body || {};
    const attemptKey = getClientAttemptKey(req, instKey, studentId);
    const rate = checkParentRateLimit(attemptKey);
    if (rate.blocked) {
      res.status(429).json({
        success: false,
        error: `തുടർച്ചയായി തെറ്റായ PIN നൽകിയതിനാൽ സുരക്ഷയ്ക്കായി ${rate.remainingSeconds} സെക്കൻഡ് കാത്തിരിക്കുക.`,
      });
      return;
    }

    const { rec } = await resolveParentInstRecordAsync(instKey);
    if (!rec) {
      res.status(404).json({ success: false, error: "ഈ മദ്റസയുടെ വിവരങ്ങൾ ക്ലൗഡിൽ ലഭ്യമല്ല." });
      return;
    }

    const student = findStudentInInstRec(rec, studentId);
    if (!student) {
      res.status(404).json({ success: false, error: "തിരഞ്ഞെടുത്ത വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല." });
      return;
    }

    const pinSource =
      rec.examSettings?.studentPinSource ||
      rec.tarbiyahCycle?.parentPinSource ||
      "dob";
    const isOk = serverVerifyStrictPin(student, enteredPin, pinSource, rec.instId);

    if (!isOk) {
      const failRes = recordParentAuthFailure(attemptKey);
      res.status(401).json({
        success: false,
        error: failRes.locked
          ? "തുടർച്ചയായി 5 തവണ തെറ്റായ PIN നൽകി! 2 മിനിറ്റിന് ശേഷം വീണ്ടും ശ്രമിക്കുക."
          : `നൽകിയ PIN / വിവരങ്ങൾ ശരിയല്ല (ബാക്കി ശ്രമങ്ങൾ: ${failRes.attemptsLeft}).`,
      });
      return;
    }

    clearParentAuthFailure(attemptKey);
    const token = `ps_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    const sid = student.id || student.studentId;
    parentPortalSessions.set(token, {
      instKey,
      verifiedStudentIds: [sid],
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });

    const siblingSecurityMode =
      rec.madrasaProfile?.siblingSecurityMode ||
      rec.examSettings?.siblingSecurityMode ||
      "strict_family_phone";

    res.json({
      success: true,
      sessionToken: token,
      siblingSecurityMode,
      madrasa: {
        madrasaName: rec.madrasaProfile?.madrasaName || "മദ്റസ",
        madrasaPlace: rec.madrasaProfile?.madrasaPlace || "",
        madrasaRegNo: rec.madrasaProfile?.madrasaRegNo || "",
        madrasaWhatsapp: rec.madrasaProfile?.madrasaWhatsapp || "",
        academicYear: rec.madrasaProfile?.academicYear || "2025-2026",
      },
      usthads: Array.isArray(rec.usthads) ? rec.usthads.map((u: any) => ({
        id: u.id,
        name: u.name,
        classLevel: u.classLevel,
        division: u.division,
        phone: u.phone || u.whatsapp || "",
      })) : [],
      data: buildScopedStudentPayload(rec, student),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 3. Hardened Sibling Link Verification (Family Boundary + Strict PIN + Rate Limit)
app.post("/api/parent-portal/:instKey/link-sibling", async (req, res) => {
  try {
    const { instKey } = req.params;
    const {
      sessionToken,
      primaryStudentId,
      targetStudentId,
      enteredPin,
      extraDob,
      extraPhoneLast4,
    } = req.body || {};

    const session = parentPortalSessions.get(String(sessionToken || ""));
    if (!session || session.expiresAt < Date.now() || !session.verifiedStudentIds.includes(primaryStudentId)) {
      res.status(401).json({ success: false, error: "സെഷൻ കാലഹരണപ്പെട്ടു. ദയവായി വീണ്ടും ലോഗിൻ ചെയ്യുക." });
      return;
    }

    const attemptKey = getClientAttemptKey(req, instKey, `sib_${targetStudentId}`);
    const rate = checkParentRateLimit(attemptKey);
    if (rate.blocked) {
      res.status(429).json({
        success: false,
        error: `സുരക്ഷാ ലോക്ക് സജീവമാണ്. ${rate.remainingSeconds} സെക്കൻഡിന് ശേഷം ശ്രമിക്കുക.`,
      });
      return;
    }

    const { rec } = await resolveParentInstRecordAsync(instKey);
    if (!rec) {
      res.status(404).json({ success: false, error: "Institution not found." });
      return;
    }

    const primary = findStudentInInstRec(rec, primaryStudentId);
    const target = findStudentInInstRec(rec, targetStudentId);
    if (!primary || !target) {
      res.status(404).json({ success: false, error: "കുട്ടിയുടെ വിവരങ്ങൾ കണ്ടെത്തിയില്ല." });
      return;
    }

    const siblingSecurityMode =
      rec.madrasaProfile?.siblingSecurityMode ||
      rec.examSettings?.siblingSecurityMode ||
      "strict_family_phone";
    const pinSource =
      rec.examSettings?.studentPinSource ||
      rec.tarbiyahCycle?.parentPinSource ||
      "dob";

    const sameFamilyId = Boolean(
      primary.familyId && target.familyId && String(primary.familyId).trim() === String(target.familyId).trim()
    );
    const pPhone = normalizeServerPhone10(primary.phone);
    const tPhone = normalizeServerPhone10(target.phone);
    const samePhone = Boolean(
      (pPhone && tPhone && pPhone === tPhone) ||
      (primary.familyPhoneHash && target.familyPhoneHash && primary.familyPhoneHash === target.familyPhoneHash)
    );

    // Policy check BEFORE verifying PIN
    if (siblingSecurityMode === "admin_linked_only") {
      if (!sameFamilyId) {
        recordParentAuthFailure(attemptKey);
        res.status(403).json({
          success: false,
          error: "അഡ്മിൻ ലിങ്ക് ചെയ്ത സഹോദരങ്ങളെ മാത്രമേ ചേർക്കാൻ അനുവദിച്ചിട്ടുള്ളൂ. മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക.",
        });
        return;
      }
    } else if (siblingSecurityMode === "strict_family_phone") {
      if (!sameFamilyId && !samePhone) {
        recordParentAuthFailure(attemptKey);
        res.status(403).json({
          success: false,
          error: "ഈ കുട്ടി താങ്കളുടെ രജിസ്റ്റർ ചെയ്ത കുടുംബ പ്രൊഫൈലിലോ ഫോൺ നമ്പറിലോ ഉൾപ്പെടുന്നില്ല. മറ്റുള്ള കുട്ടികളെ ചേർക്കാനാവില്ല.",
        });
        return;
      }
    } else if (siblingSecurityMode === "dual_factor") {
      // If not same family/phone, require second factor proof alongside PIN
      if (!sameFamilyId && !samePhone) {
        const cleanExtraPhone = String(extraPhoneLast4 || "").replace(/\D/g, "");
        const resolvedId = String(rec.instId || "").trim();
        const tid = String(target.id || target.studentId || "").trim();
        const phoneMatch = Boolean(
          (tPhone && cleanExtraPhone.length === 4 && tPhone.endsWith(cleanExtraPhone)) ||
          (cleanExtraPhone.length === 4 && resolvedId && tid && target.pinHashes?.phoneLast4 === serverSha256Hex(`phone4:${resolvedId}:${tid}:${cleanExtraPhone}`))
        );
        const dobMatch = Boolean(
          (target.dob && extraDob && serverDoesDobMatch(target.dob, extraDob)) ||
          (extraDob && serverVerifyStrictPin(target, extraDob, "dob", resolvedId))
        );
        if (!phoneMatch && !dobMatch) {
          const failRes = recordParentAuthFailure(attemptKey);
          res.status(403).json({
            success: false,
            error: `ഇരട്ട സുരക്ഷാ പരിശോധന പരാജയപ്പെട്ടു! കുട്ടിയുടെ രജിസ്റ്റർ ചെയ്ത ഫോണിന്റെ അവസാന 4 അക്കമോ ജനനത്തീയതിയോ ശരിയായി നൽകുക (ബാക്കി ശ്രമങ്ങൾ: ${failRes.attemptsLeft}).`,
          });
          return;
        }
      }
    }

    // Strict PIN verification of target sibling
    if (!serverVerifyStrictPin(target, enteredPin, pinSource, rec.instId)) {
      const failRes = recordParentAuthFailure(attemptKey);
      res.status(401).json({
        success: false,
        error: failRes.locked
          ? "തുടർച്ചയായി 5 തവണ തെറ്റായ PIN നൽകി! 2 മിനിറ്റിന് ശേഷം വീണ്ടും ശ്രമിക്കുക."
          : `സഹോദരന്റെ PIN ശരിയല്ല (ബാക്കി ശ്രമങ്ങൾ: ${failRes.attemptsLeft}).`,
      });
      return;
    }

    clearParentAuthFailure(attemptKey);
    const tId = target.id || target.studentId;
    if (!session.verifiedStudentIds.includes(tId)) {
      session.verifiedStudentIds.push(tId);
    }

    res.json({
      success: true,
      data: buildScopedStudentPayload(rec, target),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 4. Parent PIN Reset Request (Requires Usthad Approval)
app.post("/api/parent-portal/:instKey/reset-pin", async (req, res) => {
  try {
    const { instKey } = req.params;
    const { studentId, verifyDob, verifySecondary, newPin, sessionToken } = req.body || {};

    const cleanNewPin = String(newPin || "").trim();
    if (!/^[a-zA-Z0-9]{4,8}$/.test(cleanNewPin) || cleanNewPin === "1234" || cleanNewPin === "0000") {
      res.status(400).json({
        success: false,
        error: "സുരക്ഷിതമായ 4 മുതൽ 8 വരെ അക്കങ്ങളോ അക്ഷരങ്ങളോ ഉള്ള പുതിയ PIN നൽകുക (1234 / 0000 ഒഴിവാക്കുക).",
      });
      return;
    }

    const attemptKey = getClientAttemptKey(req, instKey, `reset_${studentId}`);
    const rate = checkParentRateLimit(attemptKey);
    if (rate.blocked) {
      res.status(429).json({
        success: false,
        error: `സുരക്ഷാ ലോക്ക്: ${rate.remainingSeconds} സെക്കൻഡിന് ശേഷം ശ്രമിക്കുക.`,
      });
      return;
    }

    const { storeKey, rec } = await resolveParentInstRecordAsync(instKey);
    if (!rec) {
      res.status(404).json({ success: false, error: "Institution not synced yet." });
      return;
    }

    const student = findStudentInInstRec(rec, studentId);
    if (!student) {
      res.status(404).json({ success: false, error: "വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല." });
      return;
    }

    if (rec.examSettings?.allowParentPinReset === false) {
      res.status(403).json({
        success: false,
        error: "മദ്റസ സുരക്ഷാ ക്രമീകരണപ്രകാരം PIN മാറ്റൽ അപേക്ഷ താൽക്കാലികമായി നിർത്തിവെച്ചിരിക്കുന്നു.",
      });
      return;
    }

    clearParentAuthFailure(attemptKey);
    const nowIso = new Date().toISOString();
    const sid = student.id || student.studentId;

    const pinResetRequest = {
      newPin: cleanNewPin,
      requestedAt: nowIso,
      status: "pending",
    };

    // Update student record in store with pending pinResetRequest (and resolve actual store key cleanly)
    const store = loadUsthadPortalStore();
    const effectiveKey = storeKey && store[storeKey] ? storeKey : rec.instId || instKey;
    if (effectiveKey) {
      const targetRec = store[effectiveKey] || rec;
      const updatedStuList = (Array.isArray(targetRec.students) ? targetRec.students : []).map((st: any) =>
        st.id === sid ? { ...st, pinResetRequest, updatedAt: nowIso } : st
      );
      targetRec.students = updatedStuList;
      targetRec.updatedAt = nowIso;
      store[effectiveKey] = targetRec;
      saveUsthadPortalStore(store);
    }

    res.json({ success: true, message: "PIN മാറ്റാനുള്ള അപേക്ഷ ക്ലാസ് ഉസ്താദിന്റെ / സദർ ഉസ്താദിന്റെ അംഗീകാരത്തിനായി സമർപ്പിച്ചു." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 4.1 Usthad Portal Approve / Reject Parent PIN Reset Request
app.post("/api/usthad-portal/:instKey/approve-pin-reset", async (req, res) => {
  try {
    const { instKey } = req.params;
    const { studentId, approve, usthadId } = req.body || {};

    const { storeKey, rec } = await resolveParentInstRecordAsync(instKey);
    if (!rec) {
      res.status(404).json({ success: false, error: "Institution not found." });
      return;
    }

    const student = findStudentInInstRec(rec, studentId);
    if (!student) {
      res.status(404).json({ success: false, error: "വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല." });
      return;
    }

    const nowIso = new Date().toISOString();
    const sid = student.id || student.studentId;
    const reqObj = student.pinResetRequest;
    if (!reqObj || reqObj.status !== "pending") {
      res.status(400).json({ success: false, error: "ഈ വിദ്യാർത്ഥിക്ക് പെൻഡിംഗ് PIN അപേക്ഷകളൊന്നുമില്ല." });
      return;
    }

    const nextStatus = approve ? "approved" : "rejected";
    const newCustomPin = approve && reqObj.newPin ? reqObj.newPin : student.customPin;

    const store = loadUsthadPortalStore();
    const effectiveKey = storeKey && store[storeKey] ? storeKey : rec.instId || instKey;
    if (effectiveKey) {
      const targetRec = store[effectiveKey] || rec;
      const reviewedReq = { ...reqObj, status: nextStatus, reviewedAt: nowIso, reviewedBy: usthadId || "usthad" };
      let updatedStudentObj: any = null;
      targetRec.students = (Array.isArray(targetRec.students) ? targetRec.students : []).map((st: any) => {
        if (st.id !== sid) return st;
        updatedStudentObj = {
          ...st,
          customPin: approve ? reqObj.newPin : st.customPin,
          accessPin: approve ? reqObj.newPin : st.accessPin,
          pinResetRequest: reviewedReq,
          updatedAt: nowIso,
        };
        return updatedStudentObj;
      });

      if (approve && reqObj.newPin) {
        Object.keys(targetRec.resultsClasses || {}).forEach((cls) => {
          if (Array.isArray(targetRec.resultsClasses[cls])) {
            targetRec.resultsClasses[cls] = targetRec.resultsClasses[cls].map((entry: any) =>
              entry.studentId === sid ? { ...entry, customPin: reqObj.newPin, accessPin: reqObj.newPin, updatedAt: nowIso } : entry
            );
          }
        });
        if (targetRec.tarbiyahCycle?.records) {
          Object.keys(targetRec.tarbiyahCycle.records).forEach((cls) => {
            const clsRec = targetRec.tarbiyahCycle.records[cls];
            if (clsRec && clsRec[sid]) {
              clsRec[sid] = { ...clsRec[sid], customPin: reqObj.newPin, accessPin: reqObj.newPin };
            }
          });
        }
      }

      if (updatedStudentObj) {
        targetRec.pendingPatches = Array.isArray(targetRec.pendingPatches) ? targetRec.pendingPatches : [];
        targetRec.pendingPatches.push({
          patchId: `pin_reset_${Date.now()}_${sid}`,
          kind: "students_upsert",
          usthadId: usthadId || "usthad",
          createdAt: nowIso,
          appliedBySadar: false,
          payload: {
            students: [updatedStudentObj],
            classLevel: updatedStudentObj.classLevel,
          },
        });
      }

      targetRec.updatedAt = nowIso;
      store[effectiveKey] = targetRec;
      saveUsthadPortalStore(store);
    }

    res.json({ success: true, message: approve ? "PIN അപേക്ഷ അംഗീകരിച്ചു! പുതിയ PIN സജീവമാക്കി." : "PIN അപേക്ഷ നിരസിച്ചു." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 5. Authenticated Parent Tarbiyah Evaluation Submit
app.post("/api/parent-portal/:instKey/tarbiyah", async (req, res) => {
  try {
    const { instKey } = req.params;
    const { sessionToken, studentId, parentName, parentScores, bonusCheckedMap, declarationAccepted, cycleId } = req.body || {};

    if (!declarationAccepted) {
      res.status(400).json({ success: false, error: "ദയവായി രക്ഷിതാവിന്റെ സാക്ഷ്യപ്പെടുത്തൽ ചെക്ക് ചെയ്യുക." });
      return;
    }

    const session = parentPortalSessions.get(String(sessionToken || ""));
    if (!session || session.expiresAt < Date.now() || !session.verifiedStudentIds.includes(studentId)) {
      res.status(401).json({ success: false, error: "സെഷൻ കാലഹരണപ്പെട്ടു. ദയവായി വീണ്ടും ലോഗിൻ ചെയ്യുക." });
      return;
    }

    const { storeKey, rec } = await resolveParentInstRecordAsync(instKey);
    if (!rec) {
      res.status(404).json({ success: false, error: "Institution not found." });
      return;
    }

    const student = findStudentInInstRec(rec, studentId);
    if (!student) {
      res.status(404).json({ success: false, error: "Student not found." });
      return;
    }

    const cls = normalizeServerClass(student.classLevel);
    const matchedCycleFromList =
      Array.isArray(rec.tarbiyahCyclesList) && cycleId
        ? rec.tarbiyahCyclesList.find((c: any) => c && c.id === cycleId)
        : null;
    const tc = matchedCycleFromList || rec.tarbiyahCycle || {
      id: `${rec.madrasaProfile?.madrasaRegNo || instKey}_tarbiyah_${rec.madrasaProfile?.academicYear || "2025-2026"}`,
      madrasaId: rec.madrasaProfile?.madrasaRegNo || instKey,
      madrasaName: rec.madrasaProfile?.madrasaName || "Madrasa",
      academicYear: rec.madrasaProfile?.academicYear || "2025-2026",
      questions: [],
      records: {},
    };

    if (tc.isArchived || !isServerClassApplicable(tc, cls)) {
      res.status(403).json({
        success: false,
        error: "ഈ തർബിയ്യത്ത് ടേം നിങ്ങളുടെ ക്ലാസ്സിന് ബാധകമല്ല അല്ലെങ്കിൽ ആർക്കൈവ് ചെയ്തിരിക്കുന്നു.",
      });
      return;
    }

    const visEval = evaluateServerPortalVisibility(tc);
    if (visEval.status !== "visible") {
      res.status(403).json({
        success: false,
        error: "ഈ തർബിയ്യത്ത് ടേം നിലവിൽ രക്ഷിതാക്കളുടെ പോർട്ടലിൽ തുറന്നിട്ടില്ല.",
      });
      return;
    }

    const lockEval = evaluateServerParentLockStatus(tc, cls, studentId);
    if (lockEval.isLocked) {
      res.status(403).json({
        success: false,
        error:
          lockEval.lockReason === "deadline_expired"
            ? "രക്ഷിതാക്കൾക്ക് തർബിയ്യത്ത് എൻട്രി സമയം അവസാനിച്ചിരിക്കുന്നു. ഇനി പുതിയ രേഖകൾ സമർപ്പിക്കാൻ കഴിയില്ല."
            : "തർബിയ്യത്ത് എൻട്രി താൽക്കാലികമായി ക്ലോസ് ചെയ്തിരിക്കുകയാണ്.",
      });
      return;
    }

    const existingClassMap = tc.records?.[cls] || {};
    const existingRec = existingClassMap[studentId] || {
      studentId,
      studentName: student.name,
      classLevel: cls,
      division: normalizeServerDivision(student.division),
      rollNo: String(student.rollNo || student.admissionNumber || ""),
      admissionNumber: student.admissionNumber || "",
      teacherScores: {},
      totalTeacherPoints: 0,
      maxTeacherPoints: 0,
    };

    const resolveQServedCadence = (q: any): "daily" | "weekly" | "term" => {
      if (q?.cadence === "daily" || q?.cadence === "weekly" || q?.cadence === "term") return q.cadence;
      if (q?.id === "p_namaz" || q?.answerType === "namaz_options") return "daily";
      return "term";
    };
    const parentQs = (Array.isArray(tc.questions) ? tc.questions : []).filter(
      (q: any) => (q.target === "parent" || q.target === "both") && q.enabled !== false
    );
    const hasPeriodicQuestions = parentQs.some((q: any) => resolveQServedCadence(q) !== "term");

    // Enforce post-submit lock for one-time Term records (unless student override OR allowParentEditBeforeDeadline)
    const studentOv = tc.unlockedParentStudentIds?.[studentId];
    const hasPostSubmitUnlock = Boolean(
      studentOv?.unlockedAt &&
        (!studentOv.unlockedUntil || !isServerDeadlineExpired(studentOv.unlockedUntil)) &&
        (!existingRec.parentEvaluatedAt || new Date(studentOv.unlockedAt).getTime() > new Date(existingRec.parentEvaluatedAt).getTime())
    );
    const allowPreDeadlineEdit = Boolean(tc.allowParentEditBeforeDeadline) && !lockEval.isLocked;
    if (existingRec.parentVerified && !hasPostSubmitUnlock && !hasPeriodicQuestions && !allowPreDeadlineEdit) {
      res.status(403).json({
        success: false,
        error: "സമർപ്പിച്ച തർബിയ്യത്ത് രേഖ ഇതിനകം പൂർത്തിയാക്കി ഉറപ്പാക്കിയിരിക്കുന്നു. തിരുത്തലുകൾ അനുവദനീയമല്ല.",
      });
      return;
    }

    const computeServerTarbiyahQuestionMaxPoints = (q: any): number => {
      if (
        (q?.answerType === "namaz_options" ||
          q?.answerType === "mcq_points" ||
          q?.answerType === "grade_pills" ||
          q?.answerType === "yes_no") &&
        Array.isArray(q?.options) &&
        q.options.length > 0
      ) {
        const maxOpt = Math.max(...q.options.map((o: any) => Number(o?.points) || 0));
        if (maxOpt > 0) return maxOpt;
      }
      if (q?.answerType === "stars") {
        if (Number(q?.maxPoints) > 0) {
          return Number(q.maxPoints);
        }
        if (q?.starCount != null || q?.pointsPerStar != null) {
          const sc = Math.min(10, Math.max(1, Number(q.starCount) || 5));
          const pps = Math.max(1, Number(q.pointsPerStar) || 1);
          return sc * pps;
        }
        return 5;
      }
      return Number(q?.maxPoints) || 5;
    };

    const nowMsServer = Date.now();
    const istDate = new Date(nowMsServer + 330 * 60 * 1000);
    const todayServerYmd = istDate.toISOString().slice(0, 10);
    const istDayOfWeek = istDate.getUTCDay();
    const istNowMin = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
    const isoDay = istDayOfWeek || 7;
    const weekStartHelper = new Date(Date.UTC(istDate.getUTCFullYear(), istDate.getUTCMonth(), istDate.getUTCDate() + 4 - isoDay));
    const yrStart = new Date(Date.UTC(weekStartHelper.getUTCFullYear(), 0, 1));
    const wkNo = Math.ceil(((weekStartHelper.getTime() - yrStart.getTime()) / 86400000 + 1) / 7);
    const thisServerWeekKey = `${weekStartHelper.getUTCFullYear()}-W${String(wkNo).padStart(2, "0")}`;

    const parseHHmmMinServer = (hhmm?: string): number | null => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
      if (!m) return null;
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
      return hh * 60 + mm;
    };

    const parseServerStartBoundaryMs = (val?: string | null): number | null => {
      const s = String(val || "").trim();
      if (!s) return null;
      if (/^(\d{4})-(\d{2})-(\d{2})$/.test(s)) {
        return Date.parse(`${s}T00:00:00.000+05:30`);
      }
      const naiveDt = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
      if (naiveDt) {
        const [, y, m, d, hh, mm, ss] = naiveDt;
        return Date.parse(`${y}-${m}-${d}T${hh}:${mm}:${ss || "00"}.000+05:30`);
      }
      const parsed = Date.parse(s);
      return Number.isNaN(parsed) ? null : parsed;
    };

    const evaluateServerCadenceForParentQ = (q: any): { isOpen: boolean; periodKey: string } => {
      const cadence = resolveQServedCadence(q);
      const sched = tc.cadenceSchedules?.[cadence];
      if (sched && sched.enabled === false) {
        return { isOpen: false, periodKey: cadence === "daily" ? todayServerYmd : cadence === "weekly" ? thisServerWeekKey : "term" };
      }

      const startStr = sched?.startDate || tc.parentStartDate || tc.startDate;
      const endStr = sched?.endDate || tc.parentDeadline || tc.endDate;
      const startMs = parseServerStartBoundaryMs(startStr);
      if (startMs !== null && nowMsServer < startMs) {
        return { isOpen: false, periodKey: cadence === "daily" ? todayServerYmd : cadence === "weekly" ? thisServerWeekKey : "term" };
      }
      const endMs = parseServerDeadlineMs(endStr);
      if (endMs !== null && nowMsServer > endMs) {
        return { isOpen: false, periodKey: cadence === "daily" ? todayServerYmd : cadence === "weekly" ? thisServerWeekKey : "term" };
      }

      if (cadence === "daily") {
        if (Array.isArray(sched?.skippedDates) && sched.skippedDates.includes(todayServerYmd)) {
          return { isOpen: false, periodKey: todayServerYmd };
        }
        const qWin = q?.dailyTimeBySide?.parent;
        const dStart =
          qWin?.startTime ||
          sched?.parentDailyStartTime ||
          sched?.dailyStartTime ||
          (tc.dailyTimeWindow?.enabled ? tc.dailyTimeWindow.startTime : undefined);
        const dEnd =
          qWin?.endTime ||
          sched?.parentDailyEndTime ||
          sched?.dailyEndTime ||
          (tc.dailyTimeWindow?.enabled ? tc.dailyTimeWindow.endTime : undefined);
        if (dStart && dEnd) {
          const sMin = parseHHmmMinServer(dStart);
          const eMin = parseHHmmMinServer(dEnd);
          if (sMin !== null && eMin !== null) {
            const inWin = sMin <= eMin ? istNowMin >= sMin && istNowMin <= eMin : istNowMin >= sMin || istNowMin <= eMin;
            if (!inWin) return { isOpen: false, periodKey: todayServerYmd };
          }
        }
        return { isOpen: true, periodKey: todayServerYmd };
      }

      if (cadence === "weekly") {
        const skippedWeeks = new Set<string>(Array.isArray(sched?.skippedWeeks) ? sched.skippedWeeks : []);
        let matchedWkKey = thisServerWeekKey;
        let shiftedOv: any = null;
        if (sched?.weekOverrides) {
          for (const [wkKey, roleMap] of Object.entries(sched.weekOverrides as Record<string, any>)) {
            if (skippedWeeks.has(wkKey)) continue;
            const ov = roleMap?.parent;
            if (ov?.startYmd && ov?.endYmd) {
              const sYmd = ov.startYmd <= ov.endYmd ? ov.startYmd : ov.endYmd;
              const eYmd = ov.startYmd <= ov.endYmd ? ov.endYmd : ov.startYmd;
              if (todayServerYmd >= sYmd && todayServerYmd <= eYmd) {
                matchedWkKey = wkKey;
                shiftedOv = ov;
                break;
              }
            }
          }
        }
        if (!shiftedOv && skippedWeeks.has(thisServerWeekKey)) {
          return { isOpen: false, periodKey: thisServerWeekKey };
        }
        const hasConfiguredWeekly = Boolean(
          shiftedOv ||
            sched?.parentWeeklyWindow ||
            sched?.weeklyStartDay !== undefined ||
            sched?.weeklyEndDay !== undefined ||
            sched?.weekOverrides?.[thisServerWeekKey]?.parent
        );
        if (hasConfiguredWeekly) {
          const def = sched?.parentWeeklyWindow || {};
          const rawOv = shiftedOv || sched?.weekOverrides?.[thisServerWeekKey]?.parent || {};
          const effStartYmd = rawOv.startYmd;
          const effEndYmd = rawOv.endYmd;
          const effStartDay = ((Number(rawOv.startDay ?? def.startDay ?? sched?.weeklyStartDay ?? 4) % 7) + 7) % 7;
          const effEndDay = ((Number(rawOv.endDay ?? def.endDay ?? sched?.weeklyEndDay ?? 5) % 7) + 7) % 7;
          const effStartTime = rawOv.startTime !== undefined ? rawOv.startTime : def.startTime;
          const effEndTime = rawOv.endTime !== undefined ? rawOv.endTime : def.endTime;
          const sMin = parseHHmmMinServer(effStartTime);
          const eMin = parseHHmmMinServer(effEndTime);

          if (effStartYmd && effEndYmd) {
            const sY = effStartYmd <= effEndYmd ? effStartYmd : effEndYmd;
            const eY = effStartYmd <= effEndYmd ? effEndYmd : effStartYmd;
            if (todayServerYmd < sY || todayServerYmd > eY) return { isOpen: false, periodKey: matchedWkKey };
            if (sY === eY) {
              if (sMin !== null && eMin !== null) {
                const okT = sMin <= eMin ? istNowMin >= sMin && istNowMin <= eMin : istNowMin >= sMin || istNowMin <= eMin;
                if (!okT) return { isOpen: false, periodKey: matchedWkKey };
              } else if (sMin !== null && istNowMin < sMin) return { isOpen: false, periodKey: matchedWkKey };
              else if (eMin !== null && istNowMin > eMin) return { isOpen: false, periodKey: matchedWkKey };
            } else {
              if (todayServerYmd === sY && sMin !== null && istNowMin < sMin) return { isOpen: false, periodKey: matchedWkKey };
              if (todayServerYmd === eY && eMin !== null && istNowMin > eMin) return { isOpen: false, periodKey: matchedWkKey };
            }
          } else {
            const inDays = effStartDay <= effEndDay
              ? istDayOfWeek >= effStartDay && istDayOfWeek <= effEndDay
              : istDayOfWeek >= effStartDay || istDayOfWeek <= effEndDay;
            if (!inDays) return { isOpen: false, periodKey: matchedWkKey };
            if (effStartDay === effEndDay) {
              if (sMin !== null && eMin !== null) {
                const okT = sMin <= eMin ? istNowMin >= sMin && istNowMin <= eMin : istNowMin >= sMin || istNowMin <= eMin;
                if (!okT) return { isOpen: false, periodKey: matchedWkKey };
              } else if (sMin !== null && istNowMin < sMin) return { isOpen: false, periodKey: matchedWkKey };
              else if (eMin !== null && istNowMin > eMin) return { isOpen: false, periodKey: matchedWkKey };
            } else {
              if (istDayOfWeek === effStartDay && sMin !== null && istNowMin < sMin) return { isOpen: false, periodKey: matchedWkKey };
              if (istDayOfWeek === effEndDay && eMin !== null && istNowMin > eMin) return { isOpen: false, periodKey: matchedWkKey };
            }
          }
        }
        return { isOpen: true, periodKey: matchedWkKey };
      }

      return { isOpen: true, periodKey: "term" };
    };

    const anyParentQOpen = parentQs.length === 0 || parentQs.some((q: any) => evaluateServerCadenceForParentQ(q).isOpen);
    if (!anyParentQOpen) {
      res.status(403).json({
        success: false,
        error: "നിലവിൽ ഈ സമയത്തോ ദിവസത്തിലോ തുറന്ന തർബിയ്യത്ത് ചോദ്യങ്ങളില്ല (അവധി അല്ലെങ്കിൽ സമയപരിധിക്ക് പുറത്താണ്).",
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const prevParentLogs: Record<string, Record<string, any>> = { ...(existingRec.periodLogs?.parent || {}) };
    const cleanScores: Record<string, number> = { ...(existingRec.parentScores || {}) };
    const cleanBonusScores: Record<string, number> = { ...(existingRec.parentBonusScores || {}) };
    const skippedDatesSet = new Set<string>(Array.isArray(tc.cadenceSchedules?.daily?.skippedDates) ? tc.cadenceSchedules.daily.skippedDates : []);
    const skippedWeeksSet = new Set<string>(Array.isArray(tc.cadenceSchedules?.weekly?.skippedWeeks) ? tc.cadenceSchedules.weekly.skippedWeeks : []);
    let totalParentPoints = 0;
    let maxParentPoints = 0;
    let totalBonusPts = 0;

    parentQs.forEach((q: any) => {
      const cadence = resolveQServedCadence(q);
      const qMax = computeServerTarbiyahQuestionMaxPoints(q);
      const qBonusMax = q?.bonusConfig?.enabled && Number(q.bonusConfig.points) > 0 ? Number(q.bonusConfig.points) : 0;
      const cadEval = evaluateServerCadenceForParentQ(q);
      const val = Number(parentScores?.[q.id] ?? 0);
      const bounded = isNaN(val) ? 0 : Math.min(qMax, Math.max(0, val));
      const bonusEarned = qBonusMax > 0 && bonusCheckedMap?.[q.id] ? qBonusMax : 0;

      if (cadence === "daily" || cadence === "weekly") {
        const pk = cadEval.periodKey;
        if (cadEval.isOpen && (parentScores?.[q.id] !== undefined || bonusCheckedMap?.[q.id] !== undefined)) {
          prevParentLogs[pk] = {
            ...(prevParentLogs[pk] || {}),
            [q.id]: { score: bounded, bonusScore: bonusEarned, updatedAt: nowIso },
          };
        }
        let sumBase = 0;
        let sumBonus = 0;
        let countP = 0;
        Object.entries(prevParentLogs).forEach(([logK, qMap]) => {
          if ((cadence === "daily" && skippedDatesSet.has(logK)) || (cadence === "weekly" && skippedWeeksSet.has(logK))) {
            return;
          }
          const ok =
            (cadence === "daily" && /^\d{4}-\d{2}-\d{2}$/.test(logK)) ||
            (cadence === "weekly" && /^\d{4}-W\d{2}$/.test(logK));
          if (ok && qMap?.[q.id]) {
            countP++;
            sumBase += Number(qMap[q.id].score) || 0;
            sumBonus += Number(qMap[q.id].bonusScore) || 0;
          }
        });
        if (countP > 0) {
          cleanScores[q.id] = sumBase;
          if (qBonusMax > 0) cleanBonusScores[q.id] = sumBonus;
        }
        const effPeriods = Math.max(1, countP);
        totalParentPoints += (Number(cleanScores[q.id]) || 0) + (Number(cleanBonusScores[q.id]) || 0);
        totalBonusPts += Number(cleanBonusScores[q.id]) || 0;
        maxParentPoints += qMax * effPeriods + qBonusMax * effPeriods;
      } else {
        if (cadEval.isOpen && (!existingRec.parentVerified || hasPostSubmitUnlock || allowPreDeadlineEdit)) {
          cleanScores[q.id] = bounded;
          if (qBonusMax > 0) cleanBonusScores[q.id] = bonusEarned;
        }
        totalParentPoints += Number(cleanScores[q.id]) || 0;
        totalParentPoints += Number(cleanBonusScores[q.id]) || 0;
        totalBonusPts += Number(cleanBonusScores[q.id]) || 0;
        maxParentPoints += qMax + qBonusMax;
      }
    });

    if (parentQs.length === 0 && parentScores && typeof parentScores === "object") {
      Object.entries(parentScores).forEach(([k, v]) => {
        const num = Number(v || 0);
        if (!isNaN(num)) {
          cleanScores[k] = num;
          totalParentPoints += num;
        }
      });
    }

    const totalTeacherPoints = existingRec.totalTeacherPoints || 0;
    const maxTeacherPoints = existingRec.maxTeacherPoints || 0;
    const teacherBonusPts = Object.values(existingRec.teacherBonusScores || {}).reduce((s: number, v: any) => s + (Number(v) || 0), 0);
    const totalScore = totalParentPoints + totalTeacherPoints;
    const maxTotalScore = maxParentPoints + maxTeacherPoints;
    const percentage = maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 100) : 0;

    const updatedStudentTarbiyah = {
      ...existingRec,
      parentScores: cleanScores,
      parentBonusScores: cleanBonusScores,
      periodLogs: {
        ...(existingRec.periodLogs || {}),
        parent: prevParentLogs,
      },
      parentVerified: true,
      parentEvaluatedAt: nowIso,
      parentEvaluatorName: String(parentName || student.fatherName || "രക്ഷിതാവ്").trim(),
      totalParentPoints,
      maxParentPoints,
      bonusPointsTotal: Number(totalBonusPts || 0) + Number(teacherBonusPts || 0),
      totalScore,
      maxTotalScore,
      percentage,
    };

    if (storeKey) {
      const store = loadUsthadPortalStore();
      const targetRec = store[storeKey];
      if (targetRec) {
        if (!cycleId || targetRec.tarbiyahCycle?.id === tc.id) {
          targetRec.tarbiyahCycle = targetRec.tarbiyahCycle || tc;
          targetRec.tarbiyahCycle.records = targetRec.tarbiyahCycle.records || {};
          targetRec.tarbiyahCycle.records[cls] = {
            ...(targetRec.tarbiyahCycle.records[cls] || {}),
            [studentId]: updatedStudentTarbiyah,
          };
          targetRec.tarbiyahCycle.updatedAt = nowIso;
        }
        if (Array.isArray(targetRec.tarbiyahCyclesList)) {
          const idxInList = targetRec.tarbiyahCyclesList.findIndex((c: any) => c && c.id === tc.id);
          if (idxInList !== -1) {
            targetRec.tarbiyahCyclesList[idxInList].records = targetRec.tarbiyahCyclesList[idxInList].records || {};
            targetRec.tarbiyahCyclesList[idxInList].records[cls] = {
              ...(targetRec.tarbiyahCyclesList[idxInList].records[cls] || {}),
              [studentId]: updatedStudentTarbiyah,
            };
            targetRec.tarbiyahCyclesList[idxInList].updatedAt = nowIso;
          }
        }

        // Also warm tarbiyah_cycles cache with ownerUid stamped
        try {
          const tarMap = loadTarbiyahCyclesMap();
          const savedC = matchedCycleFromList || targetRec.tarbiyahCycle;
          const stampedC = savedC ? { ...savedC, ownerUid: savedC.ownerUid || targetRec.instId || storeKey } : null;
          if (stampedC?.id) tarMap[stampedC.id] = stampedC;
          if (stampedC?.madrasaId && (!cycleId || stampedC.id === targetRec.tarbiyahCycle?.id)) {
            tarMap[stampedC.madrasaId] = stampedC;
            const normId = String(stampedC.madrasaId).trim().replace(/\s+/g, "_").toLowerCase();
            tarMap[normId] = stampedC;
          }
          saveTarbiyahCyclesMap(tarMap);
        } catch {}

        targetRec.pendingPatches = Array.isArray(targetRec.pendingPatches) ? targetRec.pendingPatches : [];
        targetRec.pendingPatches.push({
          id: `patch_ptar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          usthadId: "parent_portal",
          usthadName: updatedStudentTarbiyah.parentEvaluatorName,
          classLevel: cls,
          division: normalizeServerDivision(student.division),
          kind: "tarbiyah_class_save",
          classKey: cls,
          payload: { cycleId: tc.id, records: { [studentId]: updatedStudentTarbiyah } },
          createdAt: nowIso,
          appliedBySadar: false,
        });

        targetRec.updatedAt = nowIso;
        store[storeKey] = targetRec;
        saveUsthadPortalStore(store);
      }
    }

    res.json({
      success: true,
      record: updatedStudentTarbiyah,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -----------------------------------------------------------------
// ADS & SPONSORS SERVER ENGINE
// -----------------------------------------------------------------
const SPONSOR_ADS_FILE = path.join(process.cwd(), "sponsor_ads.json");
const ADS_CONFIG_FILE = path.join(process.cwd(), "ads_config.json");

let sponsorAdsCache: any[] | null = null;
let adsConfigCache: any | null = null;

function loadSponsorAds(): any[] {
  if (sponsorAdsCache) return sponsorAdsCache;
  try {
    if (fs.existsSync(SPONSOR_ADS_FILE)) {
      sponsorAdsCache = JSON.parse(fs.readFileSync(SPONSOR_ADS_FILE, "utf-8"));
      return sponsorAdsCache || [];
    }
  } catch (e) {}
  const defSponsors = [
    {
      id: "sp-1",
      title: "Al-Huda Islamic Bookstore & Uniforms",
      subtitle: "All Samastha Textbooks, Notebooks, Islamic Books & Madrasa Uniforms available with special institutional discount.",
      ctaLabel: "WhatsApp-ൽ ഓർഡർ ചെയ്യൂ",
      targetUrl: "",
      placement: "all",
      isActive: true,
      priority: 10,
      impressions: 1420,
      clicks: 310
    }
  ];
  saveSponsorAds(defSponsors);
  return defSponsors;
}

function saveSponsorAds(list: any[]) {
  sponsorAdsCache = list;
  try {
    fs.writeFileSync(SPONSOR_ADS_FILE, JSON.stringify(list, null, 2), "utf-8");
  } catch (e) {}
}

function loadAdsConfig(): any {
  if (adsConfigCache) return adsConfigCache;
  try {
    if (fs.existsSync(ADS_CONFIG_FILE)) {
      adsConfigCache = JSON.parse(fs.readFileSync(ADS_CONFIG_FILE, "utf-8"));
      return adsConfigCache;
    }
  } catch (e) {}
  const defCfg = {
    adsEnabled: true,
    adMode: "hybrid",
    adsensePublisherId: "ca-pub-8297291582513022",
    adsenseSlots: { bannerTop: "", bannerBottom: "", printInterstitial: "" },
    printInterstitialSeconds: 3,
    pricingPlans: {
      seating_3m: 99,
      seating_1y: 199,
      result_3m: 99,
      result_1y: 199,
      tarbiyah_3m: 99,
      tarbiyah_1y: 199,
      vip_1y: 399
    }
  };
  saveAdsConfig(defCfg);
  return defCfg;
}

function saveAdsConfig(cfg: any) {
  adsConfigCache = cfg;
  try {
    fs.writeFileSync(ADS_CONFIG_FILE, JSON.stringify(cfg, null, 2), "utf-8");
  } catch (e) {}
}

// Official Google AdSense verification file endpoint
app.get("/ads.txt", (req, res) => {
  res.type("text/plain").send("google.com, pub-8297291582513022, DIRECT, f08c47fec0942fa0\n");
});

app.get("/api/ads/public", (req, res) => {
  try {
    const config = loadAdsConfig();
    const sponsors = loadSponsorAds();
    res.json({ success: true, config, sponsors });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/ads/track", (req, res) => {
  try {
    const { sponsorId, action } = req.body || {};
    if (!sponsorId) {
      res.json({ success: false });
      return;
    }
    const sponsors = loadSponsorAds();
    const updated = sponsors.map((s: any) => {
      if (s.id === sponsorId) {
        if (action === "click") return { ...s, clicks: (s.clicks || 0) + 1 };
        return { ...s, impressions: (s.impressions || 0) + 1 };
      }
      return s;
    });
    saveSponsorAds(updated);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/ads/admin", requireSuperAdmin, (req, res) => {
  try {
    res.json({ success: true, config: loadAdsConfig(), sponsors: loadSponsorAds() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/ads/admin", requireSuperAdmin, (req, res) => {
  try {
    const { config, sponsors } = req.body || {};
    if (config) saveAdsConfig(config);
    if (Array.isArray(sponsors)) saveSponsorAds(sponsors);
    res.json({ success: true, config: loadAdsConfig(), sponsors: loadSponsorAds() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Vite integration
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.on("error", (err: any) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use. Retrying in 1s...`);
      setTimeout(() => {
        try {
          httpServer.close();
        } catch (_) {}
        httpServer.listen(PORT, "0.0.0.0");
      }, 1000);
    } else {
      console.error("HTTP server error:", err);
    }
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });

  const cleanup = () => {
    try {
      httpServer.close(() => {
        process.exit(0);
      });
    } catch (_) {
      process.exit(0);
    }
  };
  process.on("SIGTERM", cleanup);
  process.on("SIGINT", cleanup);
}

startServer();
