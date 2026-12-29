import React, { useState, useEffect } from "react";
import { ShieldAlert, Trash2, X, RefreshCcw, Layers, Globe } from "lucide-react";
import { db, auth } from "../firebase";
import {
  doc,
  collection,
  getDocs,
  getCountFromServer,
  query,
  where,
  writeBatch,
  orderBy,
  limit,
  startAfter,
  documentId,
  DocumentReference,
  CollectionReference,
  Query,
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";
import { getSuperAdminAuthHeaders } from "../utils/adminAuthHeaders";
import { logError } from "../utils/logError";

interface AdminCleanupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type CleanupScope = "workspace" | "global";

export default function AdminCleanupModal({ isOpen, onClose }: AdminCleanupModalProps) {
  const [scope, setScope] = useState<CleanupScope>("workspace");
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [previewCounts, setPreviewCounts] = useState<{ results: number; tarbiyah: number; suggestions: number } | null>(null);
  const [isCounting, setIsCounting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "info" | "success" | "error" } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const loadCounts = async () => {
      const user = auth.currentUser;
      if (!user || user.isAnonymous || !db) return;
      setIsCounting(true);
      try {
        if (scope === "global") {
          const [resSnap, tarSnap, sugSnap] = await Promise.all([
            getCountFromServer(collection(db, "madrasa_results")),
            getCountFromServer(collection(db, "tarbiyah_cycles")),
            getCountFromServer(collection(db, "suggestions"))
          ]);
          if (active) {
            setPreviewCounts({
              results: resSnap.data().count,
              tarbiyah: tarSnap.data().count,
              suggestions: sugSnap.data().count
            });
          }
        } else {
          const [resSnap, tarSnap] = await Promise.all([
            getCountFromServer(query(collection(db, "madrasa_results"), where("ownerUid", "==", user.uid))),
            getCountFromServer(query(collection(db, "tarbiyah_cycles"), where("ownerUid", "==", user.uid)))
          ]);
          if (active) {
            setPreviewCounts({
              results: resSnap.data().count,
              tarbiyah: tarSnap.data().count,
              suggestions: 0
            });
          }
        }
      } catch {
        if (active) setPreviewCounts(null);
      } finally {
        if (active) setIsCounting(false);
      }
    };
    void loadCounts();
    return () => { active = false; };
  }, [isOpen, scope]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isProcessing) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, isProcessing, onClose]);

  if (!isOpen) return null;

  const handleCleanup = async () => {
    if (confirmation !== "DELETE") return;
    setIsProcessing(true);
    setFeedback({ text: "ക്ലീനപ്പ് ആരംഭിക്കുന്നു...", type: "info" });

    try {
      const user = auth.currentUser;
      if (!user || user.isAnonymous) {
        throw new Error("സൂപ്പർ അഡ്മിൻ ഗൂഗിൾ അക്കൗണ്ട് വഴി ലോഗിൻ ചെയ്യേണ്ടതുണ്ട്.");
      }

      const refsToDelete: DocumentReference[] = [];
      const seenPaths = new Set<string>();
      const pushUniqueRef = (ref: DocumentReference) => {
        if (!seenPaths.has(ref.path)) {
          seenPaths.add(ref.path);
          refsToDelete.push(ref);
        }
      };

      const PAGE_SIZE = 100;
      const collectPaginatedDocs = async (
        baseTarget: CollectionReference<DocumentData> | Query<DocumentData>
      ): Promise<QueryDocumentSnapshot<DocumentData>[]> => {
        const collected: QueryDocumentSnapshot<DocumentData>[] = [];
        let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
        while (true) {
          const q = cursor
            ? query(baseTarget, orderBy(documentId()), startAfter(cursor), limit(PAGE_SIZE))
            : query(baseTarget, orderBy(documentId()), limit(PAGE_SIZE));
          const snap = await getDocs(q);
          if (snap.empty) break;
          collected.push(...snap.docs);
          if (snap.size < PAGE_SIZE) break;
          cursor = snap.docs[snap.docs.length - 1];
        }
        return collected;
      };

      const warnings: string[] = [];
      if (scope === "global") {
        const collectionsToClean = ["madrasa_results", "tarbiyah_cycles", "suggestions"];
        for (const colName of collectionsToClean) {
          const docsList = await collectPaginatedDocs(collection(db, colName));
          for (let i = 0; i < docsList.length; i += 10) {
            const chunk = docsList.slice(i, i + 10);
            await Promise.all(
              chunk.map(async (docSnap) => {
                if (colName === "tarbiyah_cycles" || colName === "madrasa_results") {
                  try {
                    const subDocs = await collectPaginatedDocs(collection(db, colName, docSnap.id, "classes"));
                    subDocs.forEach((sd) => pushUniqueRef(sd.ref));
                  } catch (subErr: any) {
                    warnings.push(`${colName}/${docSnap.id}/classes: ${subErr?.message || "read error"}`);
                  }
                }
                pushUniqueRef(docSnap.ref);
              })
            );
          }
        }
      } else {
        const [ownResults, ownCyclesByOwner, ownCyclesByMadrasa] = await Promise.all([
          collectPaginatedDocs(query(collection(db, "madrasa_results"), where("ownerUid", "==", user.uid))),
          collectPaginatedDocs(query(collection(db, "tarbiyah_cycles"), where("ownerUid", "==", user.uid))),
          collectPaginatedDocs(query(collection(db, "tarbiyah_cycles"), where("madrasaId", "==", user.uid))).catch((err: any) => {
            warnings.push(`tarbiyah_cycles(madrasaId): ${err?.message || "query error"}`);
            return [] as QueryDocumentSnapshot<DocumentData>[];
          })
        ]);
        for (const d of ownResults) {
          try {
            const subSnap = await collectPaginatedDocs(query(collection(db, "madrasa_results", d.id, "classes"), where("ownerUid", "==", user.uid)));
            subSnap.forEach((sd) => pushUniqueRef(sd.ref));
          } catch (subErr: any) {
            warnings.push(`madrasa_results/${d.id}/classes: ${subErr?.message || "read error"}`);
          }
          pushUniqueRef(d.ref);
        }
        try {
          const directResSub = await collectPaginatedDocs(query(collection(db, "madrasa_results", user.uid, "classes"), where("ownerUid", "==", user.uid)));
          directResSub.forEach((sd) => pushUniqueRef(sd.ref));
        } catch (subErr: any) {
          warnings.push(`madrasa_results/${user.uid}/classes: ${subErr?.message || "read error"}`);
        }
        pushUniqueRef(doc(db, "madrasa_results", user.uid));

        const cycleDocsSeen = new Set<string>();
        for (const d of [...ownCyclesByOwner, ...ownCyclesByMadrasa]) {
          if (!cycleDocsSeen.has(d.id)) {
            cycleDocsSeen.add(d.id);
            try {
              const subSnap = await collectPaginatedDocs(query(collection(db, "tarbiyah_cycles", d.id, "classes"), where("ownerUid", "==", user.uid)));
              subSnap.forEach((sd) => pushUniqueRef(sd.ref));
            } catch (subErr: any) {
              warnings.push(`tarbiyah_cycles/${d.id}/classes: ${subErr?.message || "read error"}`);
            }
          }
          pushUniqueRef(d.ref);
        }

        // Workspace-only cleanup clears only the signed-in admin's own institution modular data
        ["roster", "timetables", "seating", "settings", "examMaster"].forEach((modDocId) => {
          pushUniqueRef(doc(db, "institutions", user.uid, "data", modDocId));
        });
        pushUniqueRef(doc(db, "portal_snapshots", `${user.uid}__tarbiyah`));
      }

      // Chunk writes cleanly below Firestore's 500-op batch limit
      const CHUNK_SIZE = 400;
      for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
        const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach((ref) => batch.delete(ref));
        await batch.commit();
      }

      // Purge stale Tarbiyah cache keys from browser storage
      try {
        const localKeysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (
            k &&
            (k.startsWith("madrasa_tarbiyah_") ||
              k.startsWith("tarbiyah_cycles_list_") ||
              k.startsWith("tarbiyah_active_num_"))
          ) {
            localKeysToRemove.push(k);
          }
        }
        localKeysToRemove.forEach((k) => localStorage.removeItem(k));

        const sessionKeysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith("tarbiyah_fp_")) {
            sessionKeysToRemove.push(k);
          }
        }
        sessionKeysToRemove.forEach((k) => sessionStorage.removeItem(k));
      } catch (e) {
        logError("AdminCleanupModal.storageCleanup", e);
      }

      setConfirmation("");
      setFeedback({
        text: warnings.length > 0
          ? `ക്ലീനപ്പ് ഭാഗികമായി പൂർത്തിയായി (${refsToDelete.length} രേഖകൾ നീക്കി, ${warnings.length} മുന്നറിയിപ്പുകൾ).`
          : `ക്ലീനപ്പ് പൂർത്തിയായി! (${refsToDelete.length} ഫയർസ്റ്റോർ രേഖകളും ലോക്കൽ കാഷും നീക്കം ചെയ്തു)`,
        type: warnings.length > 0 ? "info" : "success"
      });
      if (warnings.length === 0) {
        setTimeout(onClose, 1800);
      }
    } catch (e: any) {
      setFeedback({
        text: "പിശക്: " + (e?.message || "ക്ലീനപ്പ് പരാജയപ്പെട്ടു"),
        type: "error"
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in"
      onClick={() => { if (!isProcessing) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-cleanup-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 w-full max-w-md max-h-[92vh] overflow-y-auto space-y-4 shadow-2xl animate-in zoom-in-95"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="admin-cleanup-title" className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <span>അഡ്മിൻ ഡാറ്റ ക്ലീനപ്പ്</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 cursor-pointer"
            aria-label="അടയ്ക്കുക"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scope selector */}
        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-slate-700">ക്ലീനപ്പ് പരിധി തിരഞ്ഞെടുക്കുക (Scope):</label>
          <div className="grid grid-cols-1 gap-2">
            <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${scope === "workspace" ? "bg-amber-50 border-amber-300" : "bg-slate-50 border-slate-200"}`}>
              <input
                type="radio"
                name="cleanupScope"
                value="workspace"
                checked={scope === "workspace"}
                onChange={() => setScope("workspace")}
                disabled={isProcessing}
                className="mt-0.5 accent-amber-600"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-700" />
                  <span>ഈ അഡ്മിൻ വർക്ക്‌സ്പെയ്സ് മാത്രം (Workspace Only)</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  മറ്റു മദ്റസകളുടെ ഡാറ്റ തൊടാതെ നിങ്ങളുടെ ടെസ്റ്റ് വർക്ക്‌സ്പെയ്സും ലോക്കൽ കാഷും മാത്രം ക്ലിയർ ചെയ്യുന്നു.
                </p>
              </div>
            </label>

            <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${scope === "global" ? "bg-rose-50 border-rose-300" : "bg-slate-50 border-slate-200"}`}>
              <input
                type="radio"
                name="cleanupScope"
                value="global"
                checked={scope === "global"}
                onChange={() => setScope("global")}
                disabled={isProcessing}
                className="mt-0.5 accent-rose-600"
              />
              <div className="text-xs">
                <div className="font-bold text-rose-900 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-rose-700" />
                  <span>മുഴുവൻ റിസൾട്ട് & തർബിയ്യത്ത് ഡാറ്റയും (Global Reset)</span>
                </div>
                <p className="text-[11px] text-rose-700 mt-0.5">
                  ഔദ്യോഗിക ടൈംടേബിളുകൾ ഒഴികെ എല്ലാ മദ്റസകളുടെയും റിസൾട്ട്, തർബിയ്യത്ത്, നിർദ്ദേശങ്ങൾ, ലോക്കൽ കാഷ് എന്നിവ നീക്കം ചെയ്യും!
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Impact Preview Counts */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700 flex items-center justify-between gap-2 tabular-nums">
          <span className="font-bold text-slate-600">ബാധിക്കപ്പെടുന്ന രേഖകൾ:</span>
          {isCounting ? (
            <span className="text-slate-500">എണ്ണുന്നു...</span>
          ) : previewCounts ? (
            <span className="font-mono font-bold text-slate-900">
              റിസൾട്ട്: {previewCounts.results} · തർബിയ്യത്ത്: {previewCounts.tarbiyah}
              {scope === "global" ? ` · നിർദ്ദേശങ്ങൾ: ${previewCounts.suggestions}` : ""}
            </span>
          ) : (
            <span className="text-slate-500">-</span>
          )}
        </div>

        <label htmlFor="admin-cleanup-confirm-input" className="block text-xs text-slate-600 leading-relaxed">
          തുടരാൻ താഴെ{" "}
          <strong className="font-mono text-rose-700">DELETE</strong> എന്ന് ടൈപ്പ് ചെയ്യുക.
        </label>

        <input
          id="admin-cleanup-confirm-input"
          type="text"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          placeholder="Type DELETE"
          className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-xs text-slate-900 outline-none focus:ring-2 focus:ring-rose-500"
        />

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="flex-1 min-h-[42px] py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer disabled:opacity-50"
          >
            റദ്ദാക്കുക
          </button>
          <button
            type="button"
            onClick={handleCleanup}
            disabled={confirmation !== "DELETE" || isProcessing}
            className="flex-1 min-h-[42px] py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            <span>{isProcessing ? "നീക്കം ചെയ്യുന്നു..." : "സ്ഥിരീകരിക്കുക"}</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs font-bold border ${
              feedback.type === "error"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
