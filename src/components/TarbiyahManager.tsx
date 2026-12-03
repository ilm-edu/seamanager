import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  LayoutGrid,
  ListChecks,
  Plus,
  Save,
  Settings,
} from "lucide-react";
import {
  CentralUsthad,
  Student,
  StudentPinSourceType,
  TarbiyahCycle,
  TombstoneEntry,
  buildDefaultClasses1To12,
  normalizeTarbiyahMadrasaId,
} from "../types";
import { auth } from "../firebase";
import { getFirebaseAuthHeaders } from "../utils/adminAuthHeaders";
import {
  ClassDivisionEntry,
  dispatchHubSyncEvent,
  getDeletedTombstones,
  loadCentralUsthads,
  mergeMasterStudents,
  reconcileTarbiyahWithMasterStudents,
  sanitizeStudentRecord,
} from "../utils/centralHubSync";
import {
  DEFAULT_CYCLE_NAMES,
  DEFAULT_TARBIYAH_QUESTIONS,
  cloneTarbiyahQuestions,
} from "../utils/tarbiyahEngine";
import {
  TarbiyahV2Store,
  loadTarbiyahV2Store,
  persistTarbiyahV2Store,
  purgeLegacyTarbiyahStorageAndCloud,
  saveTarbiyahV2StoreLocally,
} from "../utils/tarbiyahStore";
import { renderQuestionInputWidget } from "./tarbiyah/TarbiyahWidgets";
import TermCardHub from "./tarbiyah/TermCardHub";
import TermWizardModal from "./tarbiyah/TermWizardModal";
import SadarEntryTab from "./tarbiyah/SadarEntryTab";
import SadarRemindersStaffTab from "./tarbiyah/SadarRemindersStaffTab";
import SadarRanksPublishTab from "./tarbiyah/SadarRanksPublishTab";
import SadarQuestionsTab from "./tarbiyah/SadarQuestionsTab";
import SadarSettingsTab from "./tarbiyah/SadarSettingsTab";
import ConfirmModal, { ConfirmDialogOptions } from "./ConfirmModal";
import SamasthaCsvImporterModal from "./SamasthaCsvImporterModal";
import QuickStudentAddSheet from "./QuickStudentAddSheet";

export { DEFAULT_CYCLE_NAMES, DEFAULT_TARBIYAH_QUESTIONS, renderQuestionInputWidget };

interface TarbiyahManagerProps {
  madrasaName: string;
  madrasaRegNo?: string;
  madrasaPlace?: string;
  madrasaPhone?: string;
  workspaceStudents: Student[];
  usthads?: CentralUsthad[];
  activeUsthadSession?: CentralUsthad | null;
  deletedStudentIds?: TombstoneEntry[];
  classDivisionsMap?: Record<string, ClassDivisionEntry[]>;
  autoCalculateMeeladCategory?: boolean;
  onBackToWorkspace: () => void;
  onBackToLanding: () => void;
  onOpenParentPortal?: () => void;
  onOpenPublicPortal?: () => void;
  onImportStudents?: (students: Student[]) => void;
  onUpdateWorkspaceStudents?: (students: Student[]) => void;
  onUpsertStudents?: (upserted: Student[]) => void;
  onSaveUsthads?: (usthads: CentralUsthad[]) => void;
  onUsthadSessionChange?: (session: CentralUsthad | null) => void;
  onUpdateClassDivisions?: (nextMap: Record<string, ClassDivisionEntry[]>) => void;
  onOpenCentralHub?: (target?: {
    tab?: "hub" | "madrasa";
    section?: "profile" | "divisions" | "security" | "teams" | "meelad";
  }) => void;
  studentPinSource?: StudentPinSourceType;
}

type WorkspaceTab = "entry" | "reminders" | "ranks" | "questions" | "settings";

export default function TarbiyahManager({
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  workspaceStudents,
  usthads = [],
  activeUsthadSession = null,
  deletedStudentIds = [],
  classDivisionsMap = {},
  autoCalculateMeeladCategory = true,
  onBackToWorkspace,
  onImportStudents,
  onUpsertStudents,
  onUpdateClassDivisions,
  studentPinSource = "dob",
}: TarbiyahManagerProps) {
  const canonicalId = useMemo(
    () => normalizeTarbiyahMadrasaId(madrasaRegNo, madrasaName, "default"),
    [madrasaRegNo, madrasaName]
  );

  const [store, setStore] = useState<TarbiyahV2Store>(() => loadTarbiyahV2Store(canonicalId));
  const [viewMode, setViewMode] = useState<"hub" | "workspace">("hub");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("entry");
  const [ranksInitialMode, setRanksInitialMode] = useState<"cycle_ranks" | "master_summary">("cycle_ranks");

  const [wizardOpen, setWizardOpen] = useState(false);
  const [cloneSource, setCloneSource] = useState<TarbiyahCycle | null>(null);
  const [editDraftSource, setEditDraftSource] = useState<TarbiyahCycle | null>(null);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [highlightedCycleId, setHighlightedCycleId] = useState<string | null>(null);
  const [hubFeedback, setHubFeedback] = useState<{ title: string; subtitle: string } | null>(null);
  const [confirmOptions, setConfirmOptions] = useState<ConfirmDialogOptions | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const hydratedRef = useRef(false);

  const [themeDark, setThemeDark] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains("dark");
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncTheme = () => {
      try {
        setThemeDark(document.documentElement.classList.contains("dark"));
      } catch {}
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    try {
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    } catch {}
    window.addEventListener("storage", syncTheme);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", syncTheme);
    };
  }, []);

  const effectiveUsthads = useMemo(
    () => (usthads && usthads.length > 0 ? usthads : loadCentralUsthads()),
    [usthads]
  );

  const availableClasses = useMemo(() => {
    const extra = [
      ...Object.keys(classDivisionsMap || {}),
      ...workspaceStudents.filter((s) => s && s.isActive !== false).map((s) => s.classLevel),
    ];
    return buildDefaultClasses1To12(extra);
  }, [classDivisionsMap, workspaceStudents]);

  const activeCycle = useMemo(() => {
    if (!store.cycles.length) return null;
    return store.cycles.find((c) => c.id === store.activeCycleId) || store.cycles[0];
  }, [store]);

  // Clean-slate legacy purge + remote server sync pull on mount
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const uid = auth?.currentUser?.uid || null;
      await purgeLegacyTarbiyahStorageAndCloud({
        ownerUid: uid,
        madrasaId: canonicalId,
      });
      if (!mounted) return;
      const localAfterPurge = loadTarbiyahV2Store(canonicalId);

      // Reconcile local records against master students + tombstones
      const tombstoneMap = new Map<string, TombstoneEntry>();
      [...getDeletedTombstones(), ...(deletedStudentIds || [])].forEach((d) => {
        if (d && d.studentId) tombstoneMap.set(d.studentId, d);
      });
      const mergedTombstones = Array.from(tombstoneMap.values());

      const reconciledCycles = localAfterPurge.cycles.map((c) => {
        const res = reconcileTarbiyahWithMasterStudents(
          c.records || {},
          workspaceStudents,
          mergedTombstones,
          c.parentPinSource || studentPinSource
        );
        return res.changed
          ? { ...c, records: res.nextRecords, updatedAt: new Date().toISOString() }
          : c;
      });

      const nextStore: TarbiyahV2Store = {
        ...localAfterPurge,
        cycles: reconciledCycles,
      };
      setStore(saveTarbiyahV2StoreLocally(canonicalId, nextStore));

      // Pull server v2 cache + pending patches if Sadar signed in
      if (uid && !hydratedRef.current) {
        hydratedRef.current = true;
        try {
          const headers = await getFirebaseAuthHeaders();
          const res = await fetch(`/api/tarbiyah/${encodeURIComponent(canonicalId)}`, { headers });
          if (res.ok && mounted) {
            const json = await res.json();
            if (json?.success && json?.data?.schemaVersion === 2 && Array.isArray(json.data.cycles)) {
              setStore((prev) => {
                const deletedIdsSet = new Set([...prev.deletedIds, ...(json.data.deletedIds || [])]);
                const byId = new Map<string, TarbiyahCycle>();
                prev.cycles.forEach((c) => {
                  if (!deletedIdsSet.has(c.id)) byId.set(c.id, c);
                });
                (json.data.cycles as TarbiyahCycle[]).forEach((srvC) => {
                  if (!srvC?.id || deletedIdsSet.has(srvC.id)) return;
                  const locC = byId.get(srvC.id);
                  if (!locC || (srvC.updatedAt || "") > (locC.updatedAt || "")) {
                    byId.set(srvC.id, srvC);
                  }
                });
                return saveTarbiyahV2StoreLocally(canonicalId, {
                  schemaVersion: 2,
                  activeCycleId: prev.activeCycleId || json.data.activeCycleId || null,
                  cycles: Array.from(byId.values()),
                  deletedIds: Array.from(deletedIdsSet),
                  updatedAt: new Date().toISOString(),
                });
              });
            }
          }
        } catch {}
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [canonicalId, workspaceStudents, deletedStudentIds]);

  const handleOpenWorkspace = (cycleId: string, initialTab: WorkspaceTab = "entry") => {
    setHubFeedback(null);
    setHighlightedCycleId(null);
    setStore((prev) => saveTarbiyahV2StoreLocally(canonicalId, { ...prev, activeCycleId: cycleId }));
    setRanksInitialMode("cycle_ranks");
    setWorkspaceTab(initialTab);
    setViewMode("workspace");
  };

  const handleEditCycleFromHub = (targetCycle: TarbiyahCycle) => {
    setHubFeedback(null);
    setCloneSource(null);
    setEditDraftSource(targetCycle);
    setWizardOpen(true);
  };

  const handleCreateCycle = async (
    newCycle: TarbiyahCycle,
    options?: { openWorkspace?: boolean; replaceId?: string }
  ) => {
    const existsReplace = Boolean(
      options?.replaceId && store.cycles.some((c) => c.id === options.replaceId)
    );
    const nextCycles = existsReplace
      ? store.cycles.map((c) => (c.id === options!.replaceId ? newCycle : c))
      : [...store.cycles, newCycle];
    const nextStore: TarbiyahV2Store = {
      ...store,
      activeCycleId: newCycle.id,
      cycles: nextCycles,
      updatedAt: new Date().toISOString(),
    };
    setSaving(true);
    const saved = await persistTarbiyahV2Store({
      madrasaId: canonicalId,
      store: nextStore,
      cycleToCloud: newCycle,
    });
    setStore(saved);
    setSaving(false);
    setHasUnsaved(false);
    setViewMode("hub");
    setHighlightedCycleId(newCycle.id);

    if (newCycle.status === "draft") {
      setHubFeedback({
        title: "തർബിയ്യത്ത് ഡ്രാഫ്റ്റായി സേവ് ചെയ്തു",
        subtitle: `"${newCycle.title}" ടേം ഹബ്ബിൽ സേവ് ചെയ്തിട്ടുണ്ട്. 'ഡ്രാഫ്റ്റ് തുടരുക' അല്ലെങ്കിൽ 'എഡിറ്റ്' വഴി പൂർത്തിയാക്കാം.`,
      });
    } else if (existsReplace) {
      setHubFeedback({
        title: "തർബിയ്യത്ത് മാറ്റങ്ങൾ വിജയകരമായി സേവ് ചെയ്തു",
        subtitle: `"${newCycle.title}" അപ്‌ഡേറ്റ് ചെയ്ത് ടേം ഹബ്ബിൽ ചേർത്തു. താഴെയുള്ള കാർഡിൽ തുറക്കാനോ വീണ്ടും എഡിറ്റ് ചെയ്യാനോ കഴിയും.`,
      });
    } else {
      setHubFeedback({
        title: "തർബിയ്യത്ത് പ്രോഗ്രാം വിജയകരമായി പ്രസിദ്ധീകരിച്ചു",
        subtitle: `"${newCycle.title}" ടേം ഹബ്ബിൽ സജീവമായി ചേർത്തു. താഴെയുള്ള കാർഡിൽ 'തുറക്കുക' അല്ലെങ്കിൽ 'എഡിറ്റ്' ഉപയോഗിക്കാം.`,
      });
    }
  };

  const handleUpdateActiveCycle = (updater: (prev: TarbiyahCycle) => TarbiyahCycle) => {
    if (!activeCycle) return;
    setStore((prev) => {
      const nextCycles = prev.cycles.map((c) => (c.id === activeCycle.id ? updater(c) : c));
      const updated = saveTarbiyahV2StoreLocally(canonicalId, {
        ...prev,
        cycles: nextCycles,
      });
      return updated;
    });
    setHasUnsaved(true);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    const saved = await persistTarbiyahV2Store({
      madrasaId: canonicalId,
      store,
      cycleToCloud: activeCycle,
    });
    setStore(saved);
    setSaving(false);
    setHasUnsaved(false);
    setSaveFeedback("സേവ് ചെയ്തു");
    setTimeout(() => setSaveFeedback(null), 2200);
  };

  const handleArchiveToggle = async (targetCycle: TarbiyahCycle) => {
    const nextArchived = !targetCycle.isArchived;
    const updatedCycle: TarbiyahCycle = {
      ...targetCycle,
      isArchived: nextArchived,
      status: nextArchived ? "archived" : "active",
      updatedAt: new Date().toISOString(),
    };
    const nextStore: TarbiyahV2Store = {
      ...store,
      cycles: store.cycles.map((c) => (c.id === targetCycle.id ? updatedCycle : c)),
    };
    setSaving(true);
    const saved = await persistTarbiyahV2Store({
      madrasaId: canonicalId,
      store: nextStore,
      cycleToCloud: updatedCycle,
    });
    setStore(saved);
    setSaving(false);
    setHasUnsaved(false);
  };

  const executeDeleteCycle = async (targetCycle: TarbiyahCycle) => {
    const remaining = store.cycles.filter((c) => c.id !== targetCycle.id);
    const nextStore: TarbiyahV2Store = {
      ...store,
      activeCycleId: remaining[0]?.id || null,
      cycles: remaining,
      deletedIds: Array.from(new Set([...store.deletedIds, targetCycle.id])).slice(-200),
      updatedAt: new Date().toISOString(),
    };
    setSaving(true);
    const saved = await persistTarbiyahV2Store({
      madrasaId: canonicalId,
      store: nextStore,
      deletedCycleId: targetCycle.id,
    });
    setStore(saved);
    setSaving(false);
    setHasUnsaved(false);
    setViewMode("hub");
  };

  const handleRequestDeleteFromHub = (targetCycle: TarbiyahCycle) => {
    setConfirmOptions({
      title: "തർബിയ്യത്ത് ടേം ഡിലീറ്റ് ചെയ്യണോ?",
      message: `"${targetCycle.title}" എന്ന ടേമും അതിലെ മുഴുവൻ മാർക്കുകളും ശാശ്വതമായി നീക്കം ചെയ്യപ്പെടും.`,
      confirmText: "അതെ, ഡിലീറ്റ് ചെയ്യുക",
      cancelText: "റദ്ദാക്കുക",
      type: "danger",
      icon: "trash",
      onConfirm: () => {
        setConfirmOptions(null);
        void executeDeleteCycle(targetCycle);
      },
    });
  };

  const handleUpsertStudentPin = (st: Student, customPin: string) => {
    const updatedStudent = sanitizeStudentRecord({
      ...st,
      customPin: customPin || undefined,
      accessPin: customPin || undefined,
      updatedAt: new Date().toISOString(),
    });
    if (onUpsertStudents) {
      onUpsertStudents([updatedStudent]);
    } else {
      const next = mergeMasterStudents(workspaceStudents, [updatedStudent], getDeletedTombstones());
      try { localStorage.setItem("madrasa_students", JSON.stringify(next)); } catch {}
      dispatchHubSyncEvent("tarbiyah", "students_updated");
    }
  };

  const handleDuplicate = (source: TarbiyahCycle) => {
    setCloneSource({
      ...source,
      questions: cloneTarbiyahQuestions(source.questions || DEFAULT_TARBIYAH_QUESTIONS),
    });
    setWizardOpen(true);
  };

  const handleOpenMasterSummary = () => {
    if (!store.cycles.length) return;
    setRanksInitialMode("master_summary");
    setWorkspaceTab("ranks");
    setViewMode("workspace");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24">
      {/* Compact Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 print:hidden">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-[60px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => (viewMode === "workspace" ? setViewMode("hub") : onBackToWorkspace())}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{viewMode === "workspace" ? "ടേമുകൾ" : "തിരികെ"}</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black truncate">{madrasaName} · തർബിയ്യത്ത്</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {viewMode === "workspace" && activeCycle ? activeCycle.title : "സദർ മാനേജ്‌മെന്റ് ഡാഷ്‌ബോർഡ്"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {viewMode === "workspace" && store.cycles.length > 1 && (
              <select
                value={activeCycle?.id || ""}
                onChange={(e) => handleOpenWorkspace(e.target.value, workspaceTab)}
                className="hidden md:block min-h-[40px] max-w-[220px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
              >
                {store.cycles.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setCloneSource(null);
                setEditDraftSource(null);
                setWizardOpen(true);
              }}
              className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">പുതിയ ടേം</span>
            </button>
          </div>
        </div>

        {/* Workspace Sub-Navigation Tabs */}
        {viewMode === "workspace" && activeCycle && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1 overflow-x-auto py-1.5">
            {(
              [
                { id: "entry", label: "എൻട്രി", icon: ClipboardCheck },
                { id: "reminders", label: "റീമൈൻഡറുകളും സ്റ്റാഫും", icon: BarChart3 },
                { id: "ranks", label: "റാങ്കുകളും പബ്ലിഷും", icon: Award },
                { id: "questions", label: "ചോദ്യങ്ങൾ", icon: ListChecks },
                { id: "settings", label: "ക്രമീകരണങ്ങൾ", icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = workspaceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWorkspaceTab(tab.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {viewMode === "hub" || !activeCycle ? (
          <TermCardHub
            cycles={store.cycles}
            activeCycleId={store.activeCycleId}
            students={workspaceStudents}
            onOpenWorkspace={handleOpenWorkspace}
            onCreateNew={() => {
              setHubFeedback(null);
              setCloneSource(null);
              setEditDraftSource(null);
              setWizardOpen(true);
            }}
            onEditCycle={handleEditCycleFromHub}
            onResumeDraft={handleEditCycleFromHub}
            onDuplicate={(src) => {
              setHubFeedback(null);
              setEditDraftSource(null);
              handleDuplicate(src);
            }}
            onArchiveToggle={handleArchiveToggle}
            onRequestDelete={handleRequestDeleteFromHub}
            onOpenMasterSummary={handleOpenMasterSummary}
            highlightedCycleId={highlightedCycleId}
            hubFeedback={hubFeedback}
            onDismissHubFeedback={() => {
              setHubFeedback(null);
              setHighlightedCycleId(null);
            }}
            themeDark={themeDark}
          />
        ) : (
          <>
            {workspaceTab === "entry" && (
              <SadarEntryTab
                cycle={activeCycle}
                students={workspaceStudents}
                availableClasses={availableClasses}
                defaultEvaluatorName={activeUsthadSession?.name || "സദർ ഉസ്താദ്"}
                onUpdateCycle={handleUpdateActiveCycle}
                onOpenQuickAdd={() => setQuickAddOpen(true)}
                onOpenCsvImporter={() => setCsvImportOpen(true)}
                onUpsertStudentPin={handleUpsertStudentPin}
                themeDark={themeDark}
              />
            )}
            {workspaceTab === "reminders" && (
              <SadarRemindersStaffTab
                cycle={activeCycle}
                students={workspaceStudents}
                usthads={effectiveUsthads}
                madrasaName={madrasaName}
                madrasaRegNo={madrasaRegNo}
                onUnlockStudent={(studentId) => {
                  handleUpdateActiveCycle((prev) => ({
                    ...prev,
                    unlockedParentStudentIds: {
                      ...(prev.unlockedParentStudentIds || {}),
                      [studentId]: {
                        unlockedAt: new Date().toISOString(),
                        unlockedById: "sadar",
                        unlockedByName: "സദർ ഉസ്താദ്",
                      },
                    },
                    updatedAt: new Date().toISOString(),
                  }));
                }}
                onJumpToEntry={() => setWorkspaceTab("entry")}
                themeDark={themeDark}
              />
            )}
            {workspaceTab === "ranks" && (
              <SadarRanksPublishTab
                cycle={activeCycle}
                allCycles={store.cycles}
                students={workspaceStudents}
                madrasaKey={canonicalId}
                madrasaName={madrasaName}
                madrasaRegNo={madrasaRegNo}
                madrasaPlace={madrasaPlace}
                initialViewMode={ranksInitialMode}
                onUpdateCycle={handleUpdateActiveCycle}
                themeDark={themeDark}
              />
            )}
            {workspaceTab === "questions" && (
              <SadarQuestionsTab
                cycle={activeCycle}
                onUpdateCycle={handleUpdateActiveCycle}
                themeDark={themeDark}
              />
            )}
            {workspaceTab === "settings" && (
              <SadarSettingsTab
                cycle={activeCycle}
                availableClasses={availableClasses}
                onUpdateCycle={handleUpdateActiveCycle}
                onArchiveToggle={handleArchiveToggle}
                onRequestDelete={executeDeleteCycle}
                themeDark={themeDark}
              />
            )}
          </>
        )}
      </main>

      {/* Compact Sticky Save Bar (<= 15% height) */}
      {(hasUnsaved || saving || saveFeedback) && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-t border-slate-200 dark:border-slate-800 px-4 py-2.5 print:hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
              {saveFeedback ? (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saveFeedback}</span>
                </span>
              ) : (
                <span className="text-amber-700 dark:text-amber-400">സേവ് ചെയ്യാത്ത മാറ്റങ്ങളുണ്ട്</span>
              )}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "സേവ് ചെയ്യുന്നു..." : "ക്ലൗഡിലേക്ക് സേവ് ചെയ്യുക"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {wizardOpen && (
        <TermWizardModal
          isOpen={wizardOpen}
          onClose={() => {
            setWizardOpen(false);
            setCloneSource(null);
            setEditDraftSource(null);
          }}
          madrasaId={canonicalId}
          madrasaName={madrasaName}
          academicYear={activeCycle?.academicYear || new Date().getFullYear().toString()}
          availableClasses={availableClasses}
          students={workspaceStudents}
          existingCycles={store.cycles}
          initialCloneSource={cloneSource}
          initialEditDraft={editDraftSource}
          defaultPinSource={studentPinSource}
          onCreateCycle={handleCreateCycle}
          themeDark={themeDark}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(confirmOptions)}
        options={confirmOptions}
        onClose={() => setConfirmOptions(null)}
        lang="ml"
      />

      {quickAddOpen && (
        <QuickStudentAddSheet
          isOpen={quickAddOpen}
          onClose={() => setQuickAddOpen(false)}
          students={workspaceStudents}
          classDivisionsMap={classDivisionsMap}
          madrasaName={madrasaName}
          madrasaPlace={madrasaPlace}
          autoCalculateMeeladCategory={autoCalculateMeeladCategory}
          studentPinSource={studentPinSource}
          onUpsertStudents={(upserted) => {
            if (onUpsertStudents) onUpsertStudents(upserted);
            else {
              const next = mergeMasterStudents(workspaceStudents, upserted, getDeletedTombstones());
              try { localStorage.setItem("madrasa_students", JSON.stringify(next)); } catch {}
              dispatchHubSyncEvent("tarbiyah", "students_updated");
            }
          }}
          onUpdateClassDivisions={onUpdateClassDivisions}
          onOpenSamasthaImporter={() => {
            setQuickAddOpen(false);
            setCsvImportOpen(true);
          }}
          isDark={themeDark}
        />
      )}

      {csvImportOpen && (
        <SamasthaCsvImporterModal
          isOpen={csvImportOpen}
          onClose={() => setCsvImportOpen(false)}
          onImportStudents={(imported) => {
            if (onImportStudents) onImportStudents(imported);
            else if (onUpsertStudents) onUpsertStudents(imported);
            else {
              const next = mergeMasterStudents(workspaceStudents, imported, getDeletedTombstones());
              try { localStorage.setItem("madrasa_students", JSON.stringify(next)); } catch {}
              dispatchHubSyncEvent("tarbiyah", "students_updated");
            }
          }}
          madrasaName={madrasaName}
          existingStudents={workspaceStudents}
          existingStudentsCount={workspaceStudents.length}
          isDark={themeDark}
        />
      )}
    </div>
  );
}
