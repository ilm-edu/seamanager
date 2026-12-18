import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { CheckCircle2, AlertTriangle, Trash2, Info } from "lucide-react";
import { auth, db } from "../firebase";
import { Student as HubStudent } from "../types";
import {
  fetchModularPortalSnapshotFromFirestore,
  measureUtf8ByteLength,
} from "../utils/centralHubSync";
import {
  computeFastDigest,
  isFirestoreQuotaError,
  isFirestoreWritesPaused,
  tripFirestoreQuotaCircuitBreaker,
} from "../utils/firestoreQuotaGuard";
import {
  GenderViewFilter,
  FestTeam,
  FestCategory,
  FestStudent,
  FestProgram,
  FestJudge,
  FestStage,
  PointSettings,
  ParticipationLimits,
  ClassAward,
  FinanceRecord,
  EventInfo,
  Grade,
  ExportHistoryLog,
  MeeladFestCloudData,
} from "../types/meeladFest";
import {
  INITIAL_EVENT_INFO,
  INITIAL_TEAMS,
  INITIAL_CATEGORIES,
  INITIAL_JUDGES,
  INITIAL_STAGES,
  INITIAL_POINT_SETTINGS,
  INITIAL_LIMITS,
  INITIAL_STUDENTS,
  INITIAL_PROGRAMS,
  INITIAL_CLASS_AWARDS,
  INITIAL_FINANCE_RECORDS,
} from "../data/meeladInitialData";
import { buildMeeladSyncFromCentralHub } from "../utils/meeladHubBridge";

export interface TeamScore {
  team: FestTeam;
  rankPoints: number;
  gradePoints: number;
  stagePoints: number;
  offStagePoints: number;
  totalPoints: number;
  firstCount: number;
  secondCount: number;
  thirdCount: number;
  aPlusCount: number;
  aCount: number;
  publishedCount: number;
}

export interface StudentScore {
  student: FestStudent;
  stagePoints: number;
  offStagePoints: number;
  totalPoints: number;
  firstCount: number;
  secondCount: number;
  thirdCount: number;
  aPlusCount: number;
  programDetails: {
    program: FestProgram;
    rank?: 1 | 2 | 3 | null;
    grade?: Grade;
    points: number;
  }[];
}

export interface CategoryChampion {
  category: FestCategory;
  champion: StudentScore | null;
}

export interface PublishRecommendation {
  program: FestProgram;
  projectedWinnerTeam: FestTeam | undefined;
  projectedPointsAwarded: Record<string, number>;
  balanceScore: number;
  reason: string;
}

export interface FestConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "emerald" | "amber" | "rose";
  onConfirm: () => void;
}

interface HubProfileInput {
  madrasaName?: string;
  madrasaPlace?: string;
  madrasaWhatsapp?: string;
  academicYear?: string;
}

interface FestContextType {
  genderFilter: GenderViewFilter;
  setGenderFilter: (filter: GenderViewFilter) => void;
  institutionUid?: string;
  isSadarAuthenticated?: boolean;
  isDark?: boolean;

  eventInfo: EventInfo;
  setEventInfo: React.Dispatch<React.SetStateAction<EventInfo>>;
  festSettings: EventInfo & {
    festName?: string;
    madrassaName?: string;
    academicYear?: string;
    rankPoints?: Record<number, number>;
    groupRankPoints?: Record<number, number>;
    generalRankPoints?: Record<number, number>;
    gradePoints?: Record<string, number>;
  };
  updateFestSettings: (settings: Record<string, any>) => void;
  teams: FestTeam[];
  setTeams: React.Dispatch<React.SetStateAction<FestTeam[]>>;
  categories: FestCategory[];
  setCategories: React.Dispatch<React.SetStateAction<FestCategory[]>>;
  students: FestStudent[];
  setStudents: React.Dispatch<React.SetStateAction<FestStudent[]>>;
  programs: FestProgram[];
  setPrograms: React.Dispatch<React.SetStateAction<FestProgram[]>>;
  judges: FestJudge[];
  setJudges: React.Dispatch<React.SetStateAction<FestJudge[]>>;
  stages: FestStage[];
  setStages: React.Dispatch<React.SetStateAction<FestStage[]>>;
  pointSettings: PointSettings;
  setPointSettings: React.Dispatch<React.SetStateAction<PointSettings>>;
  limits: ParticipationLimits;
  setLimits: React.Dispatch<React.SetStateAction<ParticipationLimits>>;
  classAwards: ClassAward[];
  setClassAwards: React.Dispatch<React.SetStateAction<ClassAward[]>>;
  financeRecords: FinanceRecord[];
  setFinanceRecords: React.Dispatch<React.SetStateAction<FinanceRecord[]>>;
  financeEntries: (FinanceRecord & { title: string })[];
  addFinanceEntry: (entry: any) => void;
  deleteFinanceEntry: (id: string) => void;
  exportLogs: ExportHistoryLog[];
  addExportLog: (type: string, scope: string) => void;

  // Student & Program Actions
  addStudent: (
    student: Omit<FestStudent, "id" | "chestNo"> & { customChestNo?: number }
  ) => void;
  updateStudent: (student: FestStudent) => void;
  deleteStudent: (studentId: string) => void;
  assignProgramsToStudent: (
    studentId: string,
    programIds: string[]
  ) => { success: boolean; message?: string };

  addProgram: (program: Omit<FestProgram, "id" | "code">) => void;
  updateProgram: (program: FestProgram) => void;
  deleteProgram: (programId: string) => void;
  updateProgramParticipants: (
    programId: string,
    participants: FestProgram["participants"]
  ) => void;

  addJudge: (judge: Omit<FestJudge, "id">) => void;
  updateJudge: (judge: FestJudge) => void;
  deleteJudge: (judgeId: string) => void;

  addStage: (stage: Omit<FestStage, "id">) => void;
  updateStage: (stage: FestStage) => void;
  deleteStage: (stageId: string) => void;

  addCategory: (category: Omit<FestCategory, "id">) => void;
  updateCategory: (category: FestCategory) => void;
  deleteCategory: (categoryId: string) => void;

  addClassAward: (award: Omit<ClassAward, "id">) => void;
  updateClassAward: (award: ClassAward) => void;
  deleteClassAward: (awardId: string) => void;

  addFinanceRecord: (record: Omit<FinanceRecord, "id">) => void;
  deleteFinanceRecord: (recordId: string) => void;

  publishProgramResult: (programId: string) => void;
  unpublishProgramResult: (programId: string) => void;
  publishAllEvaluated: () => void;
  togglePrelimQualification: (
    programId: string,
    studentId: string,
    isQualified: boolean,
    score?: number
  ) => void;

  // Smart QR Automation Actions
  markParticipantCheckedIn: (
    programId: string,
    studentId: string,
    by?: string
  ) => void;
  checkInChestAcrossPrograms: (
    chestNo: number,
    stageId?: string,
    by?: string
  ) => {
    student: FestStudent | null;
    matchedPrograms: FestProgram[];
  };

  // Calculations
  getTeamScores: (filter?: GenderViewFilter) => TeamScore[];
  getStudentScores: (filter?: GenderViewFilter) => StudentScore[];
  getBoysScores: () => StudentScore[];
  getGirlsScores: () => StudentScore[];
  getCategoryChampions: (filter?: GenderViewFilter) => CategoryChampion[];
  getGrandChampions: () => {
    boysChampion: StudentScore | null;
    girlsChampion: StudentScore | null;
  };
  getTopVocalScorers: (filter?: GenderViewFilter) => StudentScore[];
  getTopPenScorers: (filter?: GenderViewFilter) => StudentScore[];
  getSmartPublishRecommendations: () => PublishRecommendation[];

  // Central Hub & Cloud Sync
  hubStudentsCount: number;
  syncFromCentralHub: (silent?: boolean) => {
    addedCount: number;
    updatedCount: number;
  };
  syncFestToCloud: (silent?: boolean) => Promise<boolean>;
  pullFestFromCloud: (targetInstUid?: string, silent?: boolean) => Promise<boolean>;
  isFestCloudSyncing: boolean;
  lastFestSyncAt: string;

  // Reset & Bulk
  resetToSampleData: () => void;
  factoryResetToDefault: () => void;
  factoryResetToFresh: () => void;
  clearAllResultsAndMarks: () => void;
  addStudentsBulk: (
    students: Array<Omit<FestStudent, "id" | "chestNo"> & { customChestNo?: number }>
  ) => void;

  // In-app Notifications & Confirmations (zero window.alert / window.confirm)
  showFestToast: (msg: string, tone?: "emerald" | "amber" | "rose") => void;
  requestConfirm: (opts: FestConfirmOptions) => void;
}

const FestContext = createContext<FestContextType | undefined>(undefined);

const STORAGE_KEYS = {
  EVENT_INFO: "melad_fest_event_info_v1",
  TEAMS: "melad_fest_teams_v1",
  CATEGORIES: "melad_fest_categories_v1",
  STUDENTS: "melad_fest_students_v1",
  PROGRAMS: "melad_fest_programs_v1",
  JUDGES: "melad_fest_judges_v1",
  STAGES: "melad_fest_stages_v1",
  POINT_SETTINGS: "melad_fest_points_v1",
  LIMITS: "melad_fest_limits_v1",
  CLASS_AWARDS: "melad_fest_awards_v1",
  FINANCE: "melad_fest_finance_v1",
  EXPORTS: "melad_fest_exports_v1",
  GENDER_FILTER: "melad_fest_gender_filter_v1",
};

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch (e) {
    console.warn(`Error loading localStorage for ${key}:`, e);
    return fallback;
  }
}

interface MeeladFestProviderProps {
  children: ReactNode;
  hubStudents?: HubStudent[];
  hubProfile?: HubProfileInput;
  institutionUid?: string;
  isSadarAuthenticated?: boolean;
  isDark?: boolean;
  publicInstUid?: string;
}

export const MeeladFestProvider: React.FC<MeeladFestProviderProps> = ({
  children,
  hubStudents = [],
  hubProfile,
  institutionUid,
  isSadarAuthenticated = false,
  isDark = false,
  publicInstUid,
}) => {
  const [genderFilter, setGenderFilterState] = useState<GenderViewFilter>(() =>
    loadStorage<GenderViewFilter>(STORAGE_KEYS.GENDER_FILTER, "All")
  );
  const [eventInfo, setEventInfo] = useState<EventInfo>(() =>
    loadStorage<EventInfo>(STORAGE_KEYS.EVENT_INFO, INITIAL_EVENT_INFO)
  );
  const [teams, setTeams] = useState<FestTeam[]>(() =>
    loadStorage<FestTeam[]>(STORAGE_KEYS.TEAMS, INITIAL_TEAMS)
  );
  const [categories, setCategories] = useState<FestCategory[]>(() =>
    loadStorage<FestCategory[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES)
  );
  const [students, setStudents] = useState<FestStudent[]>(() =>
    loadStorage<FestStudent[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS)
  );
  const [programs, setPrograms] = useState<FestProgram[]>(() =>
    loadStorage<FestProgram[]>(STORAGE_KEYS.PROGRAMS, INITIAL_PROGRAMS)
  );
  const [judges, setJudges] = useState<FestJudge[]>(() =>
    loadStorage<FestJudge[]>(STORAGE_KEYS.JUDGES, INITIAL_JUDGES)
  );
  const [stages, setStages] = useState<FestStage[]>(() =>
    loadStorage<FestStage[]>(STORAGE_KEYS.STAGES, INITIAL_STAGES)
  );
  const [pointSettings, setPointSettings] = useState<PointSettings>(() =>
    loadStorage<PointSettings>(STORAGE_KEYS.POINT_SETTINGS, INITIAL_POINT_SETTINGS)
  );
  const [limits, setLimits] = useState<ParticipationLimits>(() =>
    loadStorage<ParticipationLimits>(STORAGE_KEYS.LIMITS, INITIAL_LIMITS)
  );
  const [classAwards, setClassAwards] = useState<ClassAward[]>(() =>
    loadStorage<ClassAward[]>(STORAGE_KEYS.CLASS_AWARDS, INITIAL_CLASS_AWARDS)
  );
  const [financeRecords, setFinanceRecords] = useState<FinanceRecord[]>(() =>
    loadStorage<FinanceRecord[]>(STORAGE_KEYS.FINANCE, INITIAL_FINANCE_RECORDS)
  );
  const [exportLogs, setExportLogs] = useState<ExportHistoryLog[]>(() =>
    loadStorage<ExportHistoryLog[]>(STORAGE_KEYS.EXPORTS, [
      {
        id: "log-1",
        exportType: "Green Room Sign-In Sheet",
        scope: "All Categories · Stage & Offstage",
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        generatedBy: "Admin",
        status: "Completed",
      },
    ])
  );

  const [isFestCloudSyncing, setIsFestCloudSyncing] = useState(false);
  const [lastFestSyncAt, setLastFestSyncAt] = useState("");
  const [toastState, setToastState] = useState<{
    message: string;
    tone: "emerald" | "amber" | "rose";
  } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<FestConfirmOptions | null>(
    null
  );

  const showFestToast = (
    message: string,
    tone: "emerald" | "amber" | "rose" = "emerald"
  ) => {
    setToastState({ message, tone });
    setTimeout(() => {
      setToastState((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const requestConfirm = (opts: FestConfirmOptions) => {
    setPendingConfirm(opts);
  };

  // Persist to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GENDER_FILTER, JSON.stringify(genderFilter));
  }, [genderFilter]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EVENT_INFO, JSON.stringify(eventInfo));
  }, [eventInfo]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(teams));
  }, [teams]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }, [categories]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
  }, [students]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROGRAMS, JSON.stringify(programs));
  }, [programs]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.JUDGES, JSON.stringify(judges));
  }, [judges]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STAGES, JSON.stringify(stages));
  }, [stages]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.POINT_SETTINGS, JSON.stringify(pointSettings));
  }, [pointSettings]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LIMITS, JSON.stringify(limits));
  }, [limits]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CLASS_AWARDS, JSON.stringify(classAwards));
  }, [classAwards]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FINANCE, JSON.stringify(financeRecords));
  }, [financeRecords]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EXPORTS, JSON.stringify(exportLogs));
  }, [exportLogs]);

  // Sync Madrasa Profile metadata automatically when Hub provides it
  useEffect(() => {
    if (!hubProfile?.madrasaName) return;
    setEventInfo((prev) => ({
      ...prev,
      madrasaName: hubProfile.madrasaName || prev.madrasaName,
      location: hubProfile.madrasaPlace || prev.location,
      contactNumber: hubProfile.madrasaWhatsapp || prev.contactNumber,
    }));
  }, [hubProfile?.madrasaName, hubProfile?.madrasaPlace, hubProfile?.madrasaWhatsapp]);

  // Auto-sync Central Hub active students, teams, and rules on mount if Hub has active students
  const hasAutoSyncedHubRef = useRef(false);
  useEffect(() => {
    if (hasAutoSyncedHubRef.current) return;
    const activeHub = hubStudents.filter((s) => s.isActive !== false);
    if (activeHub.length > 0) {
      hasAutoSyncedHubRef.current = true;
      const result = buildMeeladSyncFromCentralHub(activeHub, students, categories);
      setTeams(result.teams);
      setCategories(result.categories);
      setStudents(result.students);
    }
  }, [hubStudents]);

  const syncFromCentralHub = (silent = false) => {
    const activeHub = hubStudents.filter((s) => s.isActive !== false);
    if (activeHub.length === 0) {
      if (!silent) {
        showFestToast(
          "സെൻട്രൽ ഹബ്ബിൽ സജീവ വിദ്യാർത്ഥികളെ കണ്ടെത്തിയില്ല.",
          "amber"
        );
      }
      return { addedCount: 0, updatedCount: 0 };
    }
    const result = buildMeeladSyncFromCentralHub(activeHub, students, categories);
    setTeams(result.teams);
    setCategories(result.categories);
    setStudents(result.students);
    if (!silent) {
      showFestToast(
        `സെൻട്രൽ ഹബ്ബിൽ നിന്ന് ${result.students.length} കുട്ടികളെയും ടീമുകളെയും സിങ്ക് ചെയ്തു (${result.addedCount} പുതിയത്).`
      );
    }
    return { addedCount: result.addedCount, updatedCount: result.updatedCount };
  };

  // Firestore Cloud Sync (Modular: meeladFest_setup, meeladFest_students, meeladFest_scores)
  const syncFestToCloud = async (silent = false): Promise<boolean> => {
    const uid = institutionUid;
    if (!uid || uid.startsWith("demo_") || !isSadarAuthenticated) {
      if (!silent) {
        showFestToast(
          "ക്ലൗഡ് സേവിനായി സദർ Google അക്കൗണ്ടിൽ ലോഗിൻ ചെയ്യുക.",
          "amber"
        );
      }
      return false;
    }
    if (isFirestoreWritesPaused()) {
      if (!silent) {
        showFestToast(
          "ക്ലൗഡ് ഫ്രീ ദൈനംദിന പരിധി കഴിഞ്ഞതിനാൽ ക്ലൗഡ് സിങ്ക് താൽക്കാലികമായി നിർത്തിയിരിക്കുന്നു; വിവരങ്ങൾ ഫോണിൽ സുരക്ഷിതമാണ്.",
          "amber"
        );
      }
      return false;
    }

    const nowIso = new Date().toISOString();
    const modules = {
      setup: {
        eventInfo,
        teams,
        categories,
        stages,
        judges,
        pointSettings,
        limits,
      },
      students: {
        students,
      },
      scores: {
        programs,
        classAwards,
        financeRecords,
        exportLogs,
      },
    } as const;

    const pendingWrites: Array<{ modName: string; docId: string; fpKey: string; okKey: string; digest: string; payload: Record<string, any> }> = [];

    (Object.entries(modules) as Array<[keyof typeof modules, Record<string, any>]>).forEach(([modName, modData]) => {
      const digest = computeFastDigest(JSON.stringify(modData));
      const fpKey = `meelad_fest_fp_${uid}_${modName}`;
      const okKey = `meelad_fest_ok_${uid}_${modName}`;
      let prevFp = "";
      let prevOk = false;
      try {
        prevFp = localStorage.getItem(fpKey) || "";
        prevOk = localStorage.getItem(okKey) === "1";
      } catch {}
      if (silent && prevFp === digest && prevOk) {
        return;
      }
      const payload = { ...modData, updatedAt: nowIso };
      const kb = (measureUtf8ByteLength(payload) / 1024).toFixed(1);
      console.log(`[Firestore Payload] institutions/${uid}/data/meeladFest_${modName} size: ${kb} KB`);
      pendingWrites.push({
        modName,
        docId: `meeladFest_${modName}`,
        fpKey,
        okKey,
        digest,
        payload,
      });
    });

    if (pendingWrites.length === 0) {
      return true;
    }

    setIsFestCloudSyncing(true);
    try {
      await Promise.all(
        pendingWrites.map((w) =>
          setDoc(doc(db, "institutions", uid, "data", w.docId), w.payload, { merge: true })
        )
      );
      try {
        pendingWrites.forEach((w) => {
          localStorage.setItem(w.fpKey, w.digest);
          localStorage.setItem(w.okKey, "1");
        });
      } catch {}
      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      setLastFestSyncAt(timeStr);
      if (!silent) {
        showFestToast("മീലാദ് ഫെസ്റ്റ് വിവരങ്ങൾ ക്ലൗഡിലേക്ക് സേവ് ചെയ്തു!");
      }
      return true;
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        tripFirestoreQuotaCircuitBreaker(err);
      }
      console.warn("Meelad Fest cloud save error:", err);
      if (!silent) {
        showFestToast("ക്ലൗഡ് സേവിൽ പിഴവ് സംഭവിച്ചു.", "rose");
      }
      return false;
    } finally {
      setIsFestCloudSyncing(false);
    }
  };

  const applyCloudFestData = (data: Partial<MeeladFestCloudData>) => {
    if (data.eventInfo) setEventInfo(data.eventInfo);
    if (Array.isArray(data.teams) && data.teams.length > 0) setTeams(data.teams);
    if (Array.isArray(data.categories) && data.categories.length > 0)
      setCategories(data.categories);
    if (Array.isArray(data.students)) setStudents(data.students);
    if (Array.isArray(data.programs)) setPrograms(data.programs);
    if (Array.isArray(data.judges)) setJudges(data.judges);
    if (Array.isArray(data.stages)) setStages(data.stages);
    if (data.pointSettings) setPointSettings(data.pointSettings);
    if (data.limits) setLimits(data.limits);
    if (Array.isArray(data.classAwards)) setClassAwards(data.classAwards);
    if (Array.isArray(data.financeRecords)) setFinanceRecords(data.financeRecords);
    if (Array.isArray(data.exportLogs)) setExportLogs(data.exportLogs);
  };

  const pullFestFromCloud = async (
    targetInstUid?: string,
    silent = false
  ): Promise<boolean> => {
    const uid = targetInstUid || publicInstUid || institutionUid;
    if (!uid || uid.startsWith("demo_")) return false;
    setIsFestCloudSyncing(true);
    try {
      const canReadPrivateInst = Boolean(auth?.currentUser && auth.currentUser.uid === uid);
      if (canReadPrivateInst) {
        const [setupSnap, studentsSnap, scoresSnap] = await Promise.all([
          getDoc(doc(db, "institutions", uid, "data", "meeladFest_setup")),
          getDoc(doc(db, "institutions", uid, "data", "meeladFest_students")),
          getDoc(doc(db, "institutions", uid, "data", "meeladFest_scores")),
        ]);

        if (setupSnap.exists() || studentsSnap.exists() || scoresSnap.exists()) {
          const merged: Partial<MeeladFestCloudData> = {
            ...(setupSnap.exists() ? (setupSnap.data() as Partial<MeeladFestCloudData>) : {}),
            ...(studentsSnap.exists() ? (studentsSnap.data() as Partial<MeeladFestCloudData>) : {}),
            ...(scoresSnap.exists() ? (scoresSnap.data() as Partial<MeeladFestCloudData>) : {}),
          };
          applyCloudFestData(merged);
          setLastFestSyncAt(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
          if (!silent) {
            showFestToast("ക്ലൗഡിൽ നിന്ന് മീലാദ് ഫെസ്റ്റ് വിവരങ്ങൾ പുതുക്കി!");
          }
          return true;
        }

        const legacySnap = await getDoc(doc(db, "institutions", uid, "data", "meeladFest"));
        if (legacySnap.exists()) {
          applyCloudFestData(legacySnap.data() as Partial<MeeladFestCloudData>);
          setLastFestSyncAt(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
          if (!silent) {
            showFestToast("ക്ലൗഡിൽ നിന്ന് മീലാദ് ഫെസ്റ്റ് വിവരങ്ങൾ പുതുക്കി!");
          }
          return true;
        }
      }

      // Public portal / Judge / Alias fallback via modular portal_snapshots (__seating)
      const pubSnap = await fetchModularPortalSnapshotFromFirestore(db, uid, ["seating"]);
      const meeladData = pubSnap?.data?.meeladData;
      if (meeladData && typeof meeladData === "object") {
        applyCloudFestData(meeladData as Partial<MeeladFestCloudData>);
        setLastFestSyncAt(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
        if (!silent) {
          showFestToast("ക്ലൗഡിൽ നിന്ന് മീലാദ് ഫെസ്റ്റ് വിവരങ്ങൾ പുതുക്കി!");
        }
        return true;
      }

      return false;
    } catch (err) {
      console.warn("Meelad Fest cloud pull error:", err);
      if (!silent) {
        showFestToast("ക്ലൗഡ് ഡാറ്റ എടുക്കാനായില്ല.", "amber");
      }
      return false;
    } finally {
      setIsFestCloudSyncing(false);
    }
  };

  // Auto-pull public snapshot if launched via QR public link with ?inst=
  useEffect(() => {
    if (publicInstUid && !publicInstUid.startsWith("demo_")) {
      pullFestFromCloud(publicInstUid, true);
    }
  }, [publicInstUid]);

  // Debounced auto-sync when Admin edits Meelad Fest state
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstMountRef = useRef(true);
  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    if (!institutionUid || institutionUid.startsWith("demo_") || !isSadarAuthenticated) {
      return;
    }
    if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    autoSyncTimerRef.current = setTimeout(() => {
      syncFestToCloud(true);
    }, 3000);
    return () => {
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    };
  }, [
    programs,
    students,
    teams,
    categories,
    stages,
    judges,
    pointSettings,
    limits,
    classAwards,
    financeRecords,
    eventInfo,
  ]);

  const setGenderFilter = (filter: GenderViewFilter) => {
    setGenderFilterState(filter);
  };

  const addExportLog = (type: string, scope: string) => {
    const newLog: ExportHistoryLog = {
      id: `exp-${Date.now()}`,
      exportType: type,
      scope,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      generatedBy: "Admin / Coordinator",
      status: "Completed",
    };
    setExportLogs((prev) => [newLog, ...prev]);
  };

  const resetToSampleData = () => {
    setEventInfo(INITIAL_EVENT_INFO);
    setTeams(INITIAL_TEAMS);
    setCategories(INITIAL_CATEGORIES);
    setStudents(INITIAL_STUDENTS);
    setPrograms(INITIAL_PROGRAMS);
    setJudges(INITIAL_JUDGES);
    setStages(INITIAL_STAGES);
    setPointSettings(INITIAL_POINT_SETTINGS);
    setLimits(INITIAL_LIMITS);
    setClassAwards(INITIAL_CLASS_AWARDS);
    setFinanceRecords(INITIAL_FINANCE_RECORDS);
    setGenderFilterState("All");
    showFestToast("സാമ്പിൾ മീലാദ് ഫെസ്റ്റ് ഡാറ്റ ലോഡ് ചെയ്തു.");
  };

  const factoryResetToDefault = () => resetToSampleData();

  const factoryResetToFresh = () => {
    setStudents([]);
    setPrograms((prev) =>
      prev.map((p) => ({
        ...p,
        status: "Pending",
        participants: [],
        publishedAt: undefined,
        prelimCompleted: false,
      }))
    );
    setClassAwards([]);
    setFinanceRecords([]);
    setExportLogs([]);
    setGenderFilterState("All");
    showFestToast("പുതിയ ഫെസ്റ്റിനായി ഡാറ്റ ശൂന്യമാക്കി.");
  };

  const clearAllResultsAndMarks = () => {
    setPrograms((prev) =>
      prev.map((p) => ({
        ...p,
        status: "Pending",
        publishedAt: undefined,
        prelimCompleted: false,
        participants: p.participants.map((pt) => ({
          studentId: pt.studentId,
          chestNo: pt.chestNo,
          teamId: pt.teamId,
          codeLetter: pt.codeLetter,
          checkedInAt: pt.checkedInAt,
          checkedInBy: pt.checkedInBy,
        })),
      }))
    );
    setClassAwards([]);
    showFestToast("എല്ലാ മാർക്കുകളും റിസൾട്ടുകളും റീസെറ്റ് ചെയ്തു.", "amber");
  };

  // Student Actions
  const addStudentsBulk = (
    studentsData: Array<Omit<FestStudent, "id" | "chestNo"> & { customChestNo?: number }>
  ) => {
    if (!studentsData.length) return;
    const highestChestByCat: Record<string, number> = {};
    categories.forEach((c) => {
      const inCat = students.filter((s) => s.categoryId === c.id);
      highestChestByCat[c.id] =
        inCat.length > 0
          ? Math.max(...inCat.map((s) => s.chestNo))
          : c.chestRange.start - 1;
    });

    const createdList: FestStudent[] = [];
    studentsData.forEach((sData, idx) => {
      const category = categories.find((c) => c.id === sData.categoryId);
      let chestNo = sData.customChestNo;
      if (!chestNo) {
        chestNo =
          (highestChestByCat[sData.categoryId] ?? (category?.chestRange.start ?? 1000) - 1) +
          1;
        highestChestByCat[sData.categoryId] = chestNo;
      }
      createdList.push({
        id: `stu-${Date.now()}-${idx}`,
        chestNo,
        name: sData.name,
        gender: sData.gender,
        categoryId: sData.categoryId,
        classNumber: sData.classNumber,
        teamId: sData.teamId,
        phone: sData.phone,
        parentName: sData.parentName,
        assignedProgramIds: sData.assignedProgramIds || [],
      });
    });
    setStudents((prev) => [...prev, ...createdList]);
  };

  const addStudent = (
    sData: Omit<FestStudent, "id" | "chestNo"> & { customChestNo?: number }
  ) => {
    const category = categories.find((c) => c.id === sData.categoryId);
    let nextChest = sData.customChestNo;
    if (!nextChest) {
      const existingInCat = students.filter((s) => s.categoryId === sData.categoryId);
      nextChest =
        existingInCat.length > 0
          ? Math.max(...existingInCat.map((s) => s.chestNo)) + 1
          : category?.chestRange.start || 1000;
    }
    const newStudent: FestStudent = {
      id: `stu-${Date.now()}`,
      chestNo: nextChest,
      name: sData.name,
      gender: sData.gender,
      categoryId: sData.categoryId,
      classNumber: sData.classNumber,
      teamId: sData.teamId,
      phone: sData.phone,
      parentName: sData.parentName,
      assignedProgramIds: sData.assignedProgramIds || [],
    };
    setStudents((prev) => [...prev, newStudent]);
  };

  const updateStudent = (updated: FestStudent) => {
    setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const deleteStudent = (studentId: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    setPrograms((prev) =>
      prev.map((p) => ({
        ...p,
        participants: p.participants.filter((pt) => pt.studentId !== studentId),
      }))
    );
  };

  const assignProgramsToStudent = (
    studentId: string,
    targetProgramIds: string[]
  ): { success: boolean; message?: string } => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return { success: false, message: "വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല" };

    if (limits.enabled) {
      const assignedProgs = programs.filter((p) => targetProgramIds.includes(p.id));
      const stageCount = assignedProgs.filter(
        (p) => p.location === "Stage" && p.type === "Individual"
      ).length;
      const offStageCount = assignedProgs.filter(
        (p) => p.location === "Off Stage" && p.type === "Individual"
      ).length;
      const rule = limits.customRules.find((r) => r.categoryId === student.categoryId);
      const maxStage = rule?.individualStage ?? limits.defaultIndividualStage;
      const maxOffStage = rule?.individualOffStage ?? limits.defaultIndividualOffStage;
      if (stageCount > maxStage) {
        return {
          success: false,
          message: `പരിധി കവിഞ്ഞു! പരമാവധി അനുവദനീയമായ സ്റ്റേജ് ഇനങ്ങൾ: ${maxStage}`,
        };
      }
      if (offStageCount > maxOffStage) {
        return {
          success: false,
          message: `പരിധി കവിഞ്ഞു! പരമാവധി അനുവദനീയമായ ഓഫ്-സ്റ്റേജ് ഇനങ്ങൾ: ${maxOffStage}`,
        };
      }
    }

    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, assignedProgramIds: targetProgramIds } : s
      )
    );

    setPrograms((prev) =>
      prev.map((p) => {
        const shouldBeIn = targetProgramIds.includes(p.id);
        const isAlreadyIn = p.participants.some((pt) => pt.studentId === studentId);
        if (shouldBeIn && !isAlreadyIn) {
          return {
            ...p,
            participants: [
              ...p.participants,
              {
                studentId: student.id,
                chestNo: student.chestNo,
                teamId: student.teamId,
              },
            ],
          };
        }
        if (!shouldBeIn && isAlreadyIn) {
          return {
            ...p,
            participants: p.participants.filter((pt) => pt.studentId !== studentId),
          };
        }
        return p;
      })
    );

    return { success: true };
  };

  // Program Actions
  const addProgram = (progData: Omit<FestProgram, "id" | "code">) => {
    const code = `#${100 + programs.length + 1}`;
    const newProg: FestProgram = {
      ...progData,
      id: `p-${Date.now()}`,
      code,
      status: progData.status || "Pending",
      participants: progData.participants || [],
    };
    setPrograms((prev) => [...prev, newProg]);
  };

  const updateProgram = (updatedProg: FestProgram) => {
    setPrograms((prev) =>
      prev.map((p) => (p.id === updatedProg.id ? updatedProg : p))
    );
  };

  const deleteProgram = (programId: string) => {
    setPrograms((prev) => prev.filter((p) => p.id !== programId));
    setStudents((prev) =>
      prev.map((s) => ({
        ...s,
        assignedProgramIds: s.assignedProgramIds.filter((id) => id !== programId),
      }))
    );
  };

  const updateProgramParticipants = (
    programId: string,
    participants: FestProgram["participants"]
  ) => {
    setPrograms((prev) =>
      prev.map((p) => {
        if (p.id === programId) {
          const allScored =
            participants.length > 0 &&
            participants.every((pt) => pt.marks !== undefined);
          const newStatus =
            p.status === "Published"
              ? "Published"
              : allScored
              ? "Evaluated"
              : participants.some((pt) => pt.marks !== undefined)
              ? "In Progress"
              : "Pending";
          return { ...p, participants, status: newStatus };
        }
        return p;
      })
    );
  };

  // Smart QR Green Room Check-In Actions
  const markParticipantCheckedIn = (
    programId: string,
    studentId: string,
    by = "QR Green Room Desk"
  ) => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setPrograms((prev) =>
      prev.map((p) => {
        if (p.id !== programId) return p;
        return {
          ...p,
          participants: p.participants.map((pt) =>
            pt.studentId === studentId
              ? { ...pt, checkedInAt: nowTime, checkedInBy: by }
              : pt
          ),
        };
      })
    );
  };

  const checkInChestAcrossPrograms = (
    chestNo: number,
    stageId?: string,
    by = "QR Green Room Scanner"
  ) => {
    const student = students.find((s) => s.chestNo === chestNo) || null;
    if (!student) return { student: null, matchedPrograms: [] };

    const nowTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const matched: FestProgram[] = [];

    setPrograms((prev) =>
      prev.map((p) => {
        if (stageId && p.stageId && p.stageId !== stageId) return p;
        if (p.status === "Published") return p;
        const hasStudent = p.participants.some(
          (pt) => pt.studentId === student.id || pt.chestNo === chestNo
        );
        if (!hasStudent) return p;
        matched.push(p);
        return {
          ...p,
          participants: p.participants.map((pt) =>
            pt.studentId === student.id || pt.chestNo === chestNo
              ? { ...pt, checkedInAt: nowTime, checkedInBy: by }
              : pt
          ),
        };
      })
    );

    return { student, matchedPrograms: matched };
  };

  // Judges, Stages, Categories, Awards, Finance Actions
  const addJudge = (j: Omit<FestJudge, "id">) =>
    setJudges((prev) => [...prev, { ...j, id: `judge-${Date.now()}` }]);
  const updateJudge = (j: FestJudge) =>
    setJudges((prev) => prev.map((item) => (item.id === j.id ? j : item)));
  const deleteJudge = (id: string) =>
    setJudges((prev) => prev.filter((j) => j.id !== id));

  const addStage = (s: Omit<FestStage, "id">) =>
    setStages((prev) => [...prev, { ...s, id: `stage-${Date.now()}` }]);
  const updateStage = (s: FestStage) =>
    setStages((prev) => prev.map((item) => (item.id === s.id ? s : item)));
  const deleteStage = (id: string) =>
    setStages((prev) => prev.filter((s) => s.id !== id));

  const addCategory = (c: Omit<FestCategory, "id">) =>
    setCategories((prev) => [...prev, { ...c, id: `cat-${Date.now()}` }]);
  const updateCategory = (c: FestCategory) =>
    setCategories((prev) => prev.map((item) => (item.id === c.id ? c : item)));
  const deleteCategory = (id: string) =>
    setCategories((prev) => prev.filter((c) => c.id !== id));

  const addClassAward = (a: Omit<ClassAward, "id">) =>
    setClassAwards((prev) => [...prev, { ...a, id: `award-${Date.now()}` }]);
  const updateClassAward = (a: ClassAward) =>
    setClassAwards((prev) => prev.map((item) => (item.id === a.id ? a : item)));
  const deleteClassAward = (id: string) =>
    setClassAwards((prev) => prev.filter((a) => a.id !== id));

  const addFinanceRecord = (f: Omit<FinanceRecord, "id">) =>
    setFinanceRecords((prev) => [...prev, { ...f, id: `fin-${Date.now()}` }]);
  const deleteFinanceRecord = (id: string) =>
    setFinanceRecords((prev) => prev.filter((f) => f.id !== id));

  // Publishing & Prelims
  const publishProgramResult = (programId: string) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === programId
          ? { ...p, status: "Published", publishedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const unpublishProgramResult = (programId: string) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === programId ? { ...p, status: "Evaluated" } : p
      )
    );
  };

  const publishAllEvaluated = () => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.status === "Evaluated"
          ? { ...p, status: "Published", publishedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const togglePrelimQualification = (
    programId: string,
    studentId: string,
    isQualified: boolean,
    score?: number
  ) => {
    setPrograms((prev) =>
      prev.map((p) => {
        if (p.id !== programId) return p;
        return {
          ...p,
          participants: p.participants.map((pt) =>
            pt.studentId === studentId
              ? {
                  ...pt,
                  isPrelimQualified: isQualified,
                  prelimScore: score !== undefined ? score : pt.prelimScore,
                }
              : pt
          ),
        };
      })
    );
  };

  // Point calculation helpers
  const getRankPoints = (
    rank?: 1 | 2 | 3 | null,
    isGroup?: boolean,
    isGeneral?: boolean
  ) => {
    if (!rank) return 0;
    if (isGroup) {
      if (rank === 1) return pointSettings.groupFirstPlace;
      if (rank === 2) return pointSettings.groupSecondPlace;
      if (rank === 3) return pointSettings.groupThirdPlace;
    } else if (isGeneral) {
      if (rank === 1) return pointSettings.generalFirstPlace;
      if (rank === 2) return pointSettings.generalSecondPlace;
      if (rank === 3) return pointSettings.generalThirdPlace;
    } else {
      if (rank === 1) return pointSettings.firstPlace;
      if (rank === 2) return pointSettings.secondPlace;
      if (rank === 3) return pointSettings.thirdPlace;
    }
    return 0;
  };

  const getGradePoints = (grade?: Grade) => {
    if (!grade || grade === "None") return 0;
    switch (grade) {
      case "A+":
        return pointSettings.gradeAPlus;
      case "A":
        return pointSettings.gradeA;
      case "B+":
        return pointSettings.gradeBPlus;
      case "B":
        return pointSettings.gradeB;
      case "C":
        return pointSettings.gradeC;
      case "D":
        return pointSettings.gradeD;
      default:
        return 0;
    }
  };

  const getTeamScores = (customFilter?: GenderViewFilter): TeamScore[] => {
    const filter = customFilter || genderFilter;
    const publishedPrograms = programs.filter((p) => {
      if (p.status !== "Published") return false;
      if (filter === "All") return true;
      return p.gender === filter || p.gender === "Mix";
    });

    const scoreMap: Record<string, TeamScore> = {};
    teams.forEach((team) => {
      scoreMap[team.id] = {
        team,
        rankPoints: 0,
        gradePoints: 0,
        stagePoints: 0,
        offStagePoints: 0,
        totalPoints: 0,
        firstCount: 0,
        secondCount: 0,
        thirdCount: 0,
        aPlusCount: 0,
        aCount: 0,
        publishedCount: 0,
      };
    });

    publishedPrograms.forEach((prog) => {
      const isGroup = prog.type === "Group";
      const isGeneral = Boolean(prog.isGeneralOpen);
      const isStage = prog.location === "Stage";

      prog.participants.forEach((pt) => {
        const entry = scoreMap[pt.teamId];
        if (!entry) return;
        const rPoints = getRankPoints(pt.rank, isGroup, isGeneral);
        const gPoints = getGradePoints(pt.grade);
        const sum = rPoints + gPoints;
        entry.rankPoints += rPoints;
        entry.gradePoints += gPoints;
        if (isStage) entry.stagePoints += sum;
        else entry.offStagePoints += sum;
        entry.totalPoints += sum;
        if (pt.rank === 1) entry.firstCount += 1;
        if (pt.rank === 2) entry.secondCount += 1;
        if (pt.rank === 3) entry.thirdCount += 1;
        if (pt.grade === "A+") entry.aPlusCount += 1;
        if (pt.grade === "A") entry.aCount += 1;
      });
    });

    Object.values(scoreMap).forEach((row) => {
      row.publishedCount = publishedPrograms.length;
    });

    return Object.values(scoreMap).sort((a, b) => b.totalPoints - a.totalPoints);
  };

  const getStudentScores = (customFilter?: GenderViewFilter): StudentScore[] => {
    const filter = customFilter || genderFilter;
    const publishedPrograms = programs.filter((p) => p.status === "Published");

    const studentScoresMap: Record<string, StudentScore> = {};
    students
      .filter((s) => filter === "All" || s.gender === filter)
      .forEach((s) => {
        studentScoresMap[s.id] = {
          student: s,
          stagePoints: 0,
          offStagePoints: 0,
          totalPoints: 0,
          firstCount: 0,
          secondCount: 0,
          thirdCount: 0,
          aPlusCount: 0,
          programDetails: [],
        };
      });

    publishedPrograms.forEach((prog) => {
      const isGroup = prog.type === "Group";
      const isGeneral = Boolean(prog.isGeneralOpen);

      prog.participants.forEach((pt) => {
        const sc = studentScoresMap[pt.studentId];
        if (!sc) return;
        const rPoints = getRankPoints(pt.rank, isGroup, isGeneral);
        const gPoints = getGradePoints(pt.grade);
        const sum = rPoints + gPoints;
        if (prog.location === "Stage") sc.stagePoints += sum;
        else sc.offStagePoints += sum;
        sc.totalPoints += sum;
        if (pt.rank === 1) sc.firstCount += 1;
        if (pt.rank === 2) sc.secondCount += 1;
        if (pt.rank === 3) sc.thirdCount += 1;
        if (pt.grade === "A+") sc.aPlusCount += 1;
        sc.programDetails.push({
          program: prog,
          rank: pt.rank,
          grade: pt.grade,
          points: sum,
        });
      });
    });

    return Object.values(studentScoresMap).sort(
      (a, b) => b.totalPoints - a.totalPoints
    );
  };

  const getBoysScores = () => getStudentScores("Male");
  const getGirlsScores = () => getStudentScores("Female");

  const getGrandChampions = () => {
    const boys = getBoysScores();
    const girls = getGirlsScores();
    return {
      boysChampion: boys[0] && boys[0].totalPoints > 0 ? boys[0] : boys[0] || null,
      girlsChampion:
        girls[0] && girls[0].totalPoints > 0 ? girls[0] : girls[0] || null,
    };
  };

  const getCategoryChampions = (
    filter?: GenderViewFilter
  ): CategoryChampion[] => {
    const allScores = getStudentScores("All");
    const targetCats = categories.filter((c) => {
      if (!filter || filter === "All") return true;
      return c.gender === filter;
    });
    return targetCats.map((cat) => {
      const catScores = allScores.filter(
        (sc) => sc.student.categoryId === cat.id
      );
      return {
        category: cat,
        champion: catScores.length > 0 ? catScores[0] : null,
      };
    });
  };

  const getTopVocalScorers = (customFilter?: GenderViewFilter) =>
    getStudentScores(customFilter).sort(
      (a, b) => b.stagePoints - a.stagePoints
    );

  const getTopPenScorers = (customFilter?: GenderViewFilter) =>
    getStudentScores(customFilter).sort(
      (a, b) => b.offStagePoints - a.offStagePoints
    );

  const getSmartPublishRecommendations = (): PublishRecommendation[] => {
    const evaluatedPrograms = programs.filter((p) => p.status === "Evaluated");
    if (evaluatedPrograms.length === 0) return [];

    const currentScores = getTeamScores("All");
    const leaderTeam = currentScores[0];
    const secondTeam = currentScores[1];
    const thirdTeam = currentScores[2];

    return evaluatedPrograms
      .map((prog) => {
        const pointsAwarded: Record<string, number> = {};
        teams.forEach((t) => {
          pointsAwarded[t.id] = 0;
        });

        const isGroup = prog.type === "Group";
        const isGeneral = Boolean(prog.isGeneralOpen);
        let winnerTeamId: string | undefined;
        let highestRank = 99;

        prog.participants.forEach((pt) => {
          const rPoints = getRankPoints(pt.rank, isGroup, isGeneral);
          const gPoints = getGradePoints(pt.grade);
          const sum = rPoints + gPoints;
          if (pt.teamId) {
            pointsAwarded[pt.teamId] = (pointsAwarded[pt.teamId] || 0) + sum;
          }
          if (pt.rank && pt.rank < highestRank) {
            highestRank = pt.rank;
            winnerTeamId = pt.teamId;
          }
        });

        const projectedWinnerTeam = teams.find((t) => t.id === winnerTeamId);
        let balanceScore = 50;
        let reason = "എല്ലാ ടീമുകൾക്കും സന്തുലിതമായ പോയിന്റ് നൽകുന്നു.";

        if (leaderTeam && secondTeam && winnerTeamId) {
          const currentGap = leaderTeam.totalPoints - secondTeam.totalPoints;
          if (winnerTeamId === thirdTeam?.team.id) {
            balanceScore = 95;
            reason = `ആവേശം കൂട്ടാം: പിന്നിലുള്ള ടീമിന് (${thirdTeam.team.name}) മികച്ച മുന്നേറ്റം നൽകുന്നു.`;
          } else if (winnerTeamId === secondTeam.team.id) {
            balanceScore = 90;
            reason = `കടുത്ത പോരാട്ടം: 2-ാം സ്ഥാനത്തുള്ള ${secondTeam.team.name}-ന് ഒന്നാമതെത്താൻ ${currentGap} പോയിന്റ് അകലം കുറയ്ക്കാം.`;
          } else if (winnerTeamId === leaderTeam.team.id) {
            if (currentGap <= 5) {
              balanceScore = 70;
              reason = `ഇഞ്ചോടിഞ്ച് പോരാട്ടം (അകലം ${currentGap} പോയിന്റ് മാത്രം).`;
            } else {
              balanceScore = 40;
              reason = `ശ്രദ്ധിക്കുക: മുന്നിലുള്ള ${leaderTeam.team.name} ഇതിനകം ${currentGap} പോയിന്റ് മുന്നിലാണ്.`;
            }
          }
        }

        return {
          program: prog,
          projectedWinnerTeam,
          projectedPointsAwarded: pointsAwarded,
          balanceScore,
          reason,
        };
      })
      .sort((a, b) => b.balanceScore - a.balanceScore);
  };

  return (
    <FestContext.Provider
      value={{
        genderFilter,
        setGenderFilter,
        institutionUid,
        isSadarAuthenticated,
        isDark,
        eventInfo,
        setEventInfo,
        festSettings: {
          ...eventInfo,
          festName: eventInfo.eventName,
          madrassaName: eventInfo.madrasaName,
          academicYear: hubProfile?.academicYear || "2025-2026",
          rankPoints: {
            1: pointSettings.firstPlace,
            2: pointSettings.secondPlace,
            3: pointSettings.thirdPlace,
          },
          groupRankPoints: {
            1: pointSettings.groupFirstPlace,
            2: pointSettings.groupSecondPlace,
            3: pointSettings.groupThirdPlace,
          },
          generalRankPoints: {
            1: pointSettings.generalFirstPlace,
            2: pointSettings.generalSecondPlace,
            3: pointSettings.generalThirdPlace,
          },
          gradePoints: {
            "A+": pointSettings.gradeAPlus,
            A: pointSettings.gradeA,
            "B+": pointSettings.gradeBPlus,
            B: pointSettings.gradeB,
            C: pointSettings.gradeC,
            D: pointSettings.gradeD,
          },
        },
        updateFestSettings: (settings: Record<string, any>) => {
          if (settings.festName) {
            setEventInfo((prev) => ({
              ...prev,
              eventName: settings.festName,
              madrasaName: settings.madrassaName || prev.madrasaName,
              venue: settings.venue || prev.venue,
            }));
          }
          if (settings.rankPoints) {
            setPointSettings((prev) => ({
              ...prev,
              firstPlace: settings.rankPoints[1] ?? prev.firstPlace,
              secondPlace: settings.rankPoints[2] ?? prev.secondPlace,
              thirdPlace: settings.rankPoints[3] ?? prev.thirdPlace,
              groupFirstPlace:
                settings.groupRankPoints?.[1] ?? prev.groupFirstPlace,
              groupSecondPlace:
                settings.groupRankPoints?.[2] ?? prev.groupSecondPlace,
              groupThirdPlace:
                settings.groupRankPoints?.[3] ?? prev.groupThirdPlace,
              generalFirstPlace:
                settings.generalRankPoints?.[1] ?? prev.generalFirstPlace,
              generalSecondPlace:
                settings.generalRankPoints?.[2] ?? prev.generalSecondPlace,
              generalThirdPlace:
                settings.generalRankPoints?.[3] ?? prev.generalThirdPlace,
              gradeAPlus: settings.gradePoints?.["A+"] ?? prev.gradeAPlus,
              gradeA: settings.gradePoints?.A ?? prev.gradeA,
              gradeBPlus: settings.gradePoints?.["B+"] ?? prev.gradeBPlus,
              gradeB: settings.gradePoints?.B ?? prev.gradeB,
              gradeC: settings.gradePoints?.C ?? prev.gradeC,
              gradeD: settings.gradePoints?.D ?? prev.gradeD,
            }));
          }
        },
        teams,
        setTeams,
        categories,
        setCategories,
        students,
        setStudents,
        programs,
        setPrograms,
        judges,
        setJudges,
        stages,
        setStages,
        pointSettings,
        setPointSettings,
        limits,
        setLimits,
        classAwards,
        setClassAwards,
        financeRecords,
        setFinanceRecords,
        financeEntries: financeRecords.map((r) => ({
          ...r,
          title: r.description,
        })),
        addFinanceEntry: (entry: any) => {
          addFinanceRecord({
            type: entry.type,
            category: entry.category,
            amount: entry.amount,
            description: entry.title || entry.description,
            date: entry.date,
            recordedBy: entry.recordedBy || "Coordinator",
          });
        },
        deleteFinanceEntry: (id: string) => deleteFinanceRecord(id),
        exportLogs,
        addExportLog,
        addStudent,
        updateStudent,
        deleteStudent,
        assignProgramsToStudent,
        addProgram,
        updateProgram,
        deleteProgram,
        updateProgramParticipants,
        addJudge,
        updateJudge,
        deleteJudge,
        addStage,
        updateStage,
        deleteStage,
        addCategory,
        updateCategory,
        deleteCategory,
        addClassAward,
        updateClassAward,
        deleteClassAward,
        addFinanceRecord,
        deleteFinanceRecord,
        publishProgramResult,
        unpublishProgramResult,
        publishAllEvaluated,
        togglePrelimQualification,
        markParticipantCheckedIn,
        checkInChestAcrossPrograms,
        getTeamScores,
        getStudentScores,
        getBoysScores,
        getGirlsScores,
        getCategoryChampions,
        getGrandChampions,
        getTopVocalScorers,
        getTopPenScorers,
        getSmartPublishRecommendations,
        hubStudentsCount: hubStudents.filter((s) => s.isActive !== false).length,
        syncFromCentralHub,
        syncFestToCloud,
        pullFestFromCloud,
        isFestCloudSyncing,
        lastFestSyncAt,
        resetToSampleData,
        factoryResetToDefault,
        factoryResetToFresh,
        clearAllResultsAndMarks,
        addStudentsBulk,
        showFestToast,
        requestConfirm,
      }}
    >
      {children}

      {/* Global In-App Toast */}
      {toastState && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[150] px-4 py-3 rounded-2xl border shadow-xl flex items-center gap-2.5 max-w-md w-[92vw] sm:w-auto animate-in fade-in slide-in-from-bottom-2 duration-150 bg-slate-900 border-slate-700 text-white"
        >
          {toastState.tone === "rose" ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : toastState.tone === "amber" ? (
            <Info className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-bold leading-snug">
            {toastState.message}
          </span>
        </div>
      )}

      {/* Global In-App Confirmation Modal */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl border p-6 space-y-4 shadow-2xl ${
              isDark
                ? "bg-slate-900 border-slate-800 text-white"
                : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  pendingConfirm.tone === "rose"
                    ? "bg-rose-100 text-rose-700"
                    : pendingConfirm.tone === "amber"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {pendingConfirm.tone === "rose" ? (
                  <Trash2 className="w-5 h-5" />
                ) : pendingConfirm.tone === "amber" ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm leading-snug">
                  {pendingConfirm.title}
                </h3>
                <p
                  className={`text-xs mt-1 leading-relaxed ${
                    isDark ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {pendingConfirm.description}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                onClick={() => {
                  const act = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  act();
                }}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-bold text-white cursor-pointer ${
                  pendingConfirm.tone === "rose"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : pendingConfirm.tone === "amber"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {pendingConfirm.confirmLabel || "സ്ഥിരീകരിക്കുക"}
              </button>
            </div>
          </div>
        </div>
      )}
    </FestContext.Provider>
  );
};

export const useFest = () => {
  const context = useContext(FestContext);
  if (!context) {
    throw new Error("useFest must be used within a MeeladFestProvider");
  }
  return context;
};
