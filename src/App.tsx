import React, { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from "react";
import {
  Users,
  User,
  Building2,
  CalendarDays,
  Printer,
  Copy,
  Check,
  Plus,
  Trash2,
  Sparkles,
  AlertTriangle,
  UserCheck,
  MapPin,
  ClipboardList,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Lock,
  ChevronRight,
  ChevronDown,
  Calendar,
  Home,
  Download,
  FileText,
  Menu,
  X,
  Edit,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Share2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Eye,
  Layers,
  ArrowUp,
  ArrowDown,
  Globe,
  Languages,
  ArrowLeftRight,
  Shuffle,
  ArrowRight,
  ArrowLeft,
  Zap,
  AlertCircle,
  Info,
  Settings,
  ChevronUp,
  RotateCcw,
  Upload,
  Database,
  Heart,
  Briefcase,
  ExternalLink,
  MessageSquare,
  BarChart3,
  FileSpreadsheet,
  GraduationCap,
  Save,
  Cloud,
  LogOut
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Student, ExamHall, SeatingResult, HallAllocation, SeatingSeat, OfficialBoardTimetable, DEFAULT_FEE_RULES, TarbiyahCycle, normalizeTarbiyahMadrasaId } from "./types";
import { mergeTarbiyahStudentRecords } from "./utils/tarbiyahStore";
import { runSeatingAllocation, compareRollNumbers, evaluateBenchSameClass, BenchSameClassAnalysis, evaluateBenchGender, BenchGenderAnalysis, evaluateBenchDensity, BenchDensityAnalysis, isMaleGender, isFemaleGender } from "./seatingAlgorithm";
import { playSelectSound, playSwapSuccessSound, playSameClassWarningSound, playCancelSound } from "./soundEffects";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { MeeladFestProvider } from "./context/MeeladFestContext";
const MeeladFestSuite = lazy(() =>
  import("./components/meelad/MeeladFestSuite").then((m) => ({ default: m.MeeladFestSuite }))
);
import { SavingButtonContent } from "./components/SavingProgressLabel";


const BUILTIN_DEFAULT_CLASS_LABELS = new Set([
  "class usthad signature",
  "class teacher signature",
]);
const BUILTIN_DEFAULT_HEAD_LABELS = new Set([
  "sadar muallim (seal)",
  "principal / headmaster (seal)",
]);

function resolveHydratedSignatureState(
  source: any,
  institutionName: string
): {
  customized: boolean;
  classSignatureLabel: string;
  headSignatureLabel: string;
} {
  const auto = getDefaultSignatureLabels(institutionName);
  const rawClass = (source?.classSignatureLabel ?? source?.madrasaProfile?.classSignatureLabel ?? "").trim();
  const rawHead = (source?.headSignatureLabel ?? source?.madrasaProfile?.headSignatureLabel ?? "").trim();
  const rawCustomized = source?.signatureLabelsCustomized ?? source?.madrasaProfile?.signatureLabelsCustomized;

  if (rawCustomized === true) {
    return {
      customized: true,
      classSignatureLabel: rawClass || auto.classSignatureLabel,
      headSignatureLabel: rawHead || auto.headSignatureLabel,
    };
  }
  if (rawCustomized === false) {
    return {
      customized: false,
      classSignatureLabel: auto.classSignatureLabel,
      headSignatureLabel: auto.headSignatureLabel,
    };
  }
  const hasCustomClass = Boolean(rawClass) && !BUILTIN_DEFAULT_CLASS_LABELS.has(rawClass.toLowerCase());
  const hasCustomHead = Boolean(rawHead) && !BUILTIN_DEFAULT_HEAD_LABELS.has(rawHead.toLowerCase());
  if (hasCustomClass || hasCustomHead) {
    return {
      customized: true,
      classSignatureLabel: rawClass || auto.classSignatureLabel,
      headSignatureLabel: rawHead || auto.headSignatureLabel,
    };
  }
  return {
    customized: false,
    classSignatureLabel: auto.classSignatureLabel,
    headSignatureLabel: auto.headSignatureLabel,
  };
}

// Helper function providing vibrant, consistent color identities for each Madrasa class
export const getClassColor = (classLevel: string | null | undefined) => {
  if (!classLevel) {
    return {
      badge: "bg-slate-800 text-white border-slate-700",
      card: "bg-slate-50 border-slate-200 text-slate-900",
      dot: "bg-slate-500",
      ring: "ring-slate-400",
      pill: "bg-slate-800 text-white",
      name: classLevel || "Unknown",
    };
  }
  const clean = classLevel.trim();
  const digits = clean.match(/\d+/);
  const num = digits ? parseInt(digits[0], 10) : 0;

  switch (num) {
    case 1:
      return {
        badge: "bg-blue-600 text-white border-blue-700",
        card: "bg-blue-50/90 border-blue-200 text-blue-950",
        dot: "bg-blue-600",
        ring: "ring-blue-400",
        pill: "bg-blue-600 text-white",
        name: clean,
      };
    case 2:
      return {
        badge: "bg-emerald-600 text-white border-emerald-700",
        card: "bg-emerald-50/90 border-emerald-200 text-emerald-950",
        dot: "bg-emerald-600",
        ring: "ring-emerald-400",
        pill: "bg-emerald-600 text-white",
        name: clean,
      };
    case 3:
      return {
        badge: "bg-amber-600 text-white border-amber-700",
        card: "bg-amber-50/90 border-amber-200 text-amber-950",
        dot: "bg-amber-500",
        ring: "ring-amber-400",
        pill: "bg-amber-600 text-white",
        name: clean,
      };
    case 4:
      return {
        badge: "bg-purple-600 text-white border-purple-700",
        card: "bg-purple-50/90 border-purple-200 text-purple-950",
        dot: "bg-purple-600",
        ring: "ring-purple-400",
        pill: "bg-purple-600 text-white",
        name: clean,
      };
    case 5:
      return {
        badge: "bg-rose-600 text-white border-rose-700",
        card: "bg-rose-50/90 border-rose-200 text-rose-950",
        dot: "bg-rose-600",
        ring: "ring-rose-400",
        pill: "bg-rose-600 text-white",
        name: clean,
      };
    case 6:
      return {
        badge: "bg-sky-600 text-white border-sky-700",
        card: "bg-sky-50/90 border-sky-200 text-sky-950",
        dot: "bg-sky-600",
        ring: "ring-sky-400",
        pill: "bg-sky-600 text-white",
        name: clean,
      };
    case 7:
      return {
        badge: "bg-fuchsia-600 text-white border-fuchsia-700",
        card: "bg-fuchsia-50/90 border-fuchsia-200 text-fuchsia-950",
        dot: "bg-fuchsia-600",
        ring: "ring-fuchsia-400",
        pill: "bg-fuchsia-600 text-white",
        name: clean,
      };
    case 8:
      return {
        badge: "bg-teal-600 text-white border-teal-700",
        card: "bg-teal-50/90 border-teal-200 text-teal-950",
        dot: "bg-teal-600",
        ring: "ring-teal-400",
        pill: "bg-teal-600 text-white",
        name: clean,
      };
    case 9:
      return {
        badge: "bg-lime-700 text-white border-lime-800",
        card: "bg-lime-50/90 border-lime-200 text-lime-950",
        dot: "bg-lime-600",
        ring: "ring-lime-400",
        pill: "bg-lime-700 text-white",
        name: clean,
      };
    case 10:
      return {
        badge: "bg-indigo-700 text-white border-indigo-800",
        card: "bg-indigo-50/90 border-indigo-200 text-indigo-950",
        dot: "bg-indigo-600",
        ring: "ring-indigo-400",
        pill: "bg-indigo-700 text-white",
        name: clean,
      };
    case 11:
      return {
        badge: "bg-violet-700 text-white border-violet-800",
        card: "bg-violet-50/90 border-violet-200 text-violet-950",
        dot: "bg-violet-600",
        ring: "ring-violet-400",
        pill: "bg-violet-700 text-white",
        name: clean,
      };
    case 12:
      return {
        badge: "bg-orange-600 text-white border-orange-700",
        card: "bg-orange-50/90 border-orange-200 text-orange-950",
        dot: "bg-orange-600",
        ring: "ring-orange-400",
        pill: "bg-orange-600 text-white",
        name: clean,
      };
    default:
      return {
        badge: "bg-slate-800 text-white border-slate-700",
        card: "bg-slate-50 border-slate-200 text-slate-900",
        dot: "bg-slate-500",
        ring: "ring-slate-400",
        pill: "bg-slate-800 text-white",
        name: clean,
      };
  }
};

const SaasDeliverablesPanel = lazy(() => import("./components/SaasDeliverablesPanel"));
const PublicPortal = lazy(() => import("./components/PublicPortal"));
const SuperAdminPortal = lazy(() => import("./components/SuperAdminPortal"));
const LandingPage = lazy(() => import("./components/LandingPage"));
import type { PublicPageSlug } from "./components/PublicInfoPages";
const PublicInfoPages = lazy(() => import("./components/PublicInfoPages"));
const ResultManager = lazy(() => import("./components/ResultManager"));
const StudentResultPortal = lazy(() => import("./components/StudentResultPortal"));
const PrintableMarklistSheet = lazy(() => import("./components/PrintableMarklistSheet"));
const PrintableQpDistributionSheet = lazy(() => import("./components/PrintableQpDistributionSheet"));
const TarbiyahManager = lazy(() => import("./components/TarbiyahManager"));
import type { HubTab, MadrasaSectionKey } from "./components/MadrasaCentralHub";
const MadrasaCentralHub = lazy(() => import("./components/MadrasaCentralHub"));
const FeeHadiyaManager = lazy(() => import("./components/FeeHadiyaManager"));
const UsthadPortal = lazy(() => import("./components/UsthadPortal"));
const ParentPortal = lazy(() => import("./components/ParentPortal"));
import {
  DEMO_MADRASA_PROFILE,
  getDemoStudents,
  getDemoExamHalls,
  getDemoUsthads,
  getDemoClassDivisionsMap,
  getDemoClassTimetables,
  getDemoOptedOut,
  setDemoOptedOut,
  isDemoSandboxActive,
  setDemoSandboxActive,
  seedDemoRelatedStores,
  clearDemoRelatedStores,
  setDemoOnboardingDismissed,
} from "./utils/demoMadrasaSandbox";
const SamasthaCsvImporterModal = lazy(() => import("./components/SamasthaCsvImporterModal"));
const SettingsTab = lazy(() => import("./components/SettingsTab"));
const Step1ProfileTab = lazy(() => import("./components/Step1ProfileTab"));
const Step2StudentsTab = lazy(() => import("./components/Step2StudentsTab"));
const Step3HallsTab = lazy(() => import("./components/Step3HallsTab"));
const Step4SeatingTab = lazy(() => import("./components/Step4SeatingTab"));
const Step5PrintControls = lazy(() => import("./components/Step5PrintControls"));
import {
  MadrasaExamResult,
  ExamResultSettings,
  CentralUsthad,
  TombstoneEntry,
  sanitizeAadhaarLast6,
  PublicAccessSecurity,
  SiblingSecurityMode,
  ExamTermType,
  StudentPinSourceType,
  isSchoolInstitutionName,
  getDefaultSignatureLabels,
} from "./types";
import { DEFAULT_EXAM_SETTINGS, getLocalMadrasaResults, saveLocalMadrasaResults } from "./utils/resultUtils";
import {
  analyzeTimetableHealth,
  isSuperAdminSyllabus,
  groupSuperAdminBoards,
  findBoardGroupBySelection,
  findDefaultSkimvbGeneralBoardGroup,
} from "./utils/timetableHealth";
import {
  HUB_KEYS,
  ClassDivisionEntry,
  mergeMasterStudents,
  cleanDuplicateAndPlaceholderStudents,
  runZeroGhostStartupMigration,
  loadCentralUsthads,
  saveCentralUsthads,
  getDeletedTombstones,
  saveDeletedTombstones,
  appendTombstones,
  removeTombstoneForStudent,
  getAutoMeeladCategorySetting,
  setAutoMeeladCategorySetting,
  downloadMasterStudentExcel,
  sanitizeStudentRecord,
  dispatchHubSyncEvent,
  pushSadarSnapshotToServer,
  pullSadarPendingPatches,
  ackSadarPatches,
  normalizeHubClass,
  normalizeHubDivision,
  buildSeatingSummaryMap,
  buildDailySeatingSummaryMap,
  collectStoredMeeladSnapshot,
  measureUtf8ByteLength,
  fetchModularPortalSnapshotFromFirestore,
} from "./utils/centralHubSync";
import {
  TarbiyahV2Store,
  loadTarbiyahV2Store,
  saveTarbiyahV2StoreLocally,
  persistTarbiyahV2Store,
  purgeLegacyTarbiyahStorageAndCloud,
  syncTarbiyahCycleToFirestore,
  loadTarbiyahCycleFromFirestore,
} from "./utils/tarbiyahStore";
import {
  getStoredMeeladRuleConfig,
  saveStoredMeeladRuleConfig,
  getStoredMadrasaTeams,
  saveStoredMadrasaTeams,
  getStoredTeamSpiritConfig,
  saveStoredTeamSpiritConfig,
} from "./utils/meeladTeamEngine";
import { SystemConfig, defaultSystemConfig, getLocalSystemConfig, fetchRemoteSystemConfig } from "./systemConfig";
const WhatsAppShareModal = lazy(() => import("./components/WhatsAppShareModal"));
import type { SaaSInstitutionProfile } from "./components/AuthModal";
const AuthModal = lazy(() => import("./components/AuthModal"));
const HallPlannerModal = lazy(() => import("./components/HallPlannerModal"));
const SaveWorkPromptModal = lazy(() => import("./components/SaveWorkPromptModal"));
import type { CentralDataModalMode } from "./components/CentralDataManagementModal";
const CentralDataManagementModal = lazy(() => import("./components/CentralDataManagementModal"));
import ConfirmModal, { ConfirmDialogOptions } from "./components/ConfirmModal";
const CommunityMissionModal = lazy(() => import("./components/CommunityMissionModal"));
const InstallAppModal = lazy(() => import("./components/InstallAppModal"));
import { MASTER_SUBJECTS_DIRECTORY, getSubjectsForClass, getSeparatedSubjectsForClass, SubjectItem, normalizeClassKey, formatDateWithDay, toDateInputValue, compute7DayExamSlots, ExamDaySlot, saveMasterSubjectsDirectory, getMasterSubjectsDirectory, fetchRemoteSubjectDirectory } from "./data/subjectDirectory";
import { DEFAULT_OFFICIAL_TIMETABLES } from "./data/defaultTimetables";
import {
  AppUserSession,
  getSavedLocalSession,
  isSuperAdminEmail,
  processGoogleRedirectResult,
  logoutUser,
  registerCurrentDeviceSession,
  checkDeviceSessionHeartbeat,
  fetchSyncedWorkspaceSnapshot,
  pushSyncedWorkspaceSnapshot,
} from "./authService";
import {
  getSuperAdminAuthHeaders,
  getStoredDeviceSessionToken,
  clearStoredDeviceSessionCredentials,
  DEVICE_REVOKED_EVENT,
  withAsyncTimeout,
  fetchWithWakeupRetry,
  wakeUpServerInBackground,
} from "./utils/adminAuthHeaders";
import PortalLoadingSkeleton from "./components/PortalLoadingSkeleton";
import { auth, db } from "./firebase";
import {
  computeFastDigest,
  clearFirestoreQuotaPause,
  isFirestoreQuotaError,
  isFirestoreWritesPaused,
  tripFirestoreQuotaCircuitBreaker,
} from "./utils/firestoreQuotaGuard";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, collection, getDocs, writeBatch } from "firebase/firestore";
import { convertToArabicName, parseBatchStudentLine } from "./arabicConverter";
import {
  Language,
  Translations,
  translations,
  formatClassLabel,
  formatShiftLabel,
  formatGenderLabel,
  formatSubject
} from "./translations";

const AdminCleanupModal = lazy(() => import("./components/AdminCleanupModal"));

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, any> = {};
    Object.entries(value as Record<string, any>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    });
    return out as T;
  }
  return value;
}

function ensureDemoSandboxBootstrapped(): boolean {
  try {
    const isExplicitDemo = typeof window !== "undefined" && (window.location.search.includes("demo=true") || window.location.hash.includes("demo"));
    if (!isExplicitDemo) return false;
    if (getDemoOptedOut()) return false;
    const savedSession = getSavedLocalSession();
    if (savedSession.session && !savedSession.session.uid?.startsWith("demo_")) {
      return false;
    }

    const savedName = (localStorage.getItem("madrasa_name") || "").trim();
    const rawStudents = localStorage.getItem("madrasa_students");
    let parsedStudents: any[] = [];
    try {
      parsedStudents = rawStudents ? JSON.parse(rawStudents) : [];
    } catch {
      parsedStudents = [];
    }
    const hasRealStudents = Array.isArray(parsedStudents) && parsedStudents.length > 0;
    const isAlreadyDemo = isDemoSandboxActive();

    if (!hasRealStudents && !savedName) {
      const demoStudents = getDemoStudents();
      const demoHalls = getDemoExamHalls();
      const demoDivs = getDemoClassDivisionsMap();
      const demoTts = getDemoClassTimetables();
      const demoUsthads = getDemoUsthads();

      localStorage.setItem("madrasa_name", DEMO_MADRASA_PROFILE.madrasaName);
      localStorage.setItem("madrasa_reg_no", DEMO_MADRASA_PROFILE.madrasaRegNo);
      localStorage.setItem("madrasa_place", DEMO_MADRASA_PROFILE.madrasaPlace);
      localStorage.setItem("madrasa_whatsapp", DEMO_MADRASA_PROFILE.madrasaWhatsapp);
      localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, DEMO_MADRASA_PROFILE.academicYear);
      localStorage.setItem("madrasa_students", JSON.stringify(demoStudents));
      localStorage.setItem("madrasa_halls", JSON.stringify(demoHalls));
      localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(demoDivs));
      localStorage.setItem("madrasa_exam_timetable", JSON.stringify(demoTts));
      localStorage.setItem(
        "madrasa_named_timetables",
        JSON.stringify([{ id: "default", name: "വാർഷിക പരീക്ഷ ടൈംടേബിൾ (ഡെമോ)", timetable: demoTts }])
      );
      localStorage.removeItem("madrasas_list");
      saveCentralUsthads(demoUsthads, DEMO_MADRASA_PROFILE.madrasaRegNo);
      seedDemoRelatedStores();
      setDemoSandboxActive(true);
      return true;
    }

    if (isAlreadyDemo) {
      seedDemoRelatedStores();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export default function App() {
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => ensureDemoSandboxBootstrapped());
  const [isAdminCleanupModalOpen, setIsAdminCleanupModalOpen] = useState(false);
  // --- LANGUAGE STATE & TRANSLATIONS ENGINE (STRICT ISOLATION) ---
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem("madrasa_app_lang");
    return (saved as Language) || "ml";
  });

  useEffect(() => {
    localStorage.setItem("madrasa_app_lang", lang);
  }, [lang]);

  const t = (key: keyof Translations): string => {
    return translations[lang]?.[key] || (translations["en"][key] as string) || (key as string);
  };

  // --- STATE & MULTI-MADRASA SAAS ENGINE ---
  const [madrasas, setMadrasas] = useState<any[]>(() => {
    const saved = localStorage.getItem("madrasas_list");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error("Failed to parse madrasas_list", e);
      }
    }
    const defName = localStorage.getItem("madrasa_name") || "";
    const defReg = localStorage.getItem("madrasa_reg_no") || "";
    const defPlace = localStorage.getItem("madrasa_place") || "";
    const defWhatsapp = localStorage.getItem("madrasa_whatsapp") || "";
    
    let existingStudents: Student[] = [];
    try {
      const savedStudents = localStorage.getItem("madrasa_students");
      if (savedStudents) {
        const parsed = JSON.parse(savedStudents);
        existingStudents = (Array.isArray(parsed) ? parsed : []).filter(Boolean).map((s: any, idx: number) => ({
          id: s?.id || `student-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          ...s,
          shift: s?.shift === "Morning" ? "Shift 1" : (s?.shift === "Afternoon" ? "Shift 2" : (s?.shift || "Shift 1"))
        }));
      }
    } catch (e) {
      console.error(e);
    }

    let existingHalls: ExamHall[] = [];
    try {
      const savedHalls = localStorage.getItem("madrasa_halls");
      if (savedHalls) {
        const parsedHalls = JSON.parse(savedHalls);
        existingHalls = (Array.isArray(parsedHalls) ? parsedHalls : []).filter(Boolean).map((h: any, idx: number) => ({
          id: h?.id || `hall-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          name: h?.name || `Hall ${idx + 1}`,
          benchesCount: Number(h?.benchesCount) || 10,
          benchCapacity: Number(h?.benchCapacity) || 0,
          isAutomaticCapacity: Boolean(h?.isAutomaticCapacity || !h?.benchCapacity),
          ...h
        }));
      }
    } catch (e) {
      console.error(e);
    }

    let existingShiftMap: Record<string, "Shift 1" | "Shift 2" | "Shift 3"> = {
      "Class 1": "Shift 1",
      "Class 2": "Shift 1",
      "Class 3": "Shift 1",
      "Class 4": "Shift 1",
      "Class 5": "Shift 1",
      "Class 6": "Shift 2",
      "Class 7": "Shift 2",
      "Class 8": "Shift 2",
      "Class 9": "Shift 2",
      "Class 10": "Shift 2",
    };
    try {
      const savedMap = localStorage.getItem("madrasa_class_shifts");
      if (savedMap) {
        existingShiftMap = JSON.parse(savedMap);
      }
    } catch (e) {
      console.error(e);
    }

    const initialM = {
      id: "m-default",
      name: defName,
      regNo: defReg,
      place: defPlace,
      whatsapp: defWhatsapp,
      students: existingStudents,
      halls: existingHalls,
      classShiftMap: existingShiftMap
    };
    return [initialM];
  });

  const [activeMadrasaId, setActiveMadrasaId] = useState<string>(() => {
    return localStorage.getItem("active_madrasa_id") || "m-default";
  });

  const [resultsData, setResultsData] = useState<MadrasaExamResult>(() => getLocalMadrasaResults(localStorage.getItem("active_madrasa_id") || "m-default"));

  useEffect(() => {
    setResultsData(getLocalMadrasaResults(activeMadrasaId));
  }, [activeMadrasaId]);

  const fallbackMadrasa = {
    id: "m-default",
    name: localStorage.getItem("madrasa_name") || "",
    regNo: localStorage.getItem("madrasa_reg_no") || "",
    place: localStorage.getItem("madrasa_place") || "",
    whatsapp: localStorage.getItem("madrasa_whatsapp") || "",
    students: [],
    halls: [],
    classShiftMap: {}
  };

  const activeMadrasaObj = (Array.isArray(madrasas) ? madrasas.find(m => m && m.id === activeMadrasaId) : null) || madrasas?.[0] || fallbackMadrasa;

  const [students, setStudents] = useState<Student[]>(() => activeMadrasaObj?.students || []);
  const [deletedStudentIds, setDeletedStudentIds] = useState<TombstoneEntry[]>(() => getDeletedTombstones());
  const [usthads, setUsthads] = useState<CentralUsthad[]>(() =>
    loadCentralUsthads(localStorage.getItem("madrasa_reg_no") || localStorage.getItem("madrasa_name") || "demo_madrasa")
  );
  const latestUsthadsRef = useRef<CentralUsthad[]>(usthads);
  useEffect(() => {
    latestUsthadsRef.current = usthads;
  }, [usthads]);
  const [activeUsthadSession, setActiveUsthadSession] = useState<CentralUsthad | null>(() => {
    try {
      const raw = localStorage.getItem("madrasa_active_usthad_session_v2") || sessionStorage.getItem(HUB_KEYS.ACTIVE_USTHAD_SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [academicYear, setAcademicYear] = useState<string>(() => localStorage.getItem(HUB_KEYS.ACADEMIC_YEAR) || "2025-2026");
  const [activeExamTerm, setActiveExamTerm] = useState<ExamTermType>(() => {
    try {
      const saved = localStorage.getItem("madrasa_active_exam_term");
      if (saved === "quarterly" || saved === "half_yearly" || saved === "annual" || saved === "model") return saved;
    } catch {}
    return "quarterly";
  });
  const [selectedSyllabusId, setSelectedSyllabusId] = useState<string>(() => {
    try {
      return localStorage.getItem("madrasa_selected_syllabus_id") || "";
    } catch {
      return "";
    }
  });
  const [selectedSyllabusName, setSelectedSyllabusName] = useState<string>(() => {
    try {
      return localStorage.getItem("madrasa_selected_syllabus_name") || "";
    } catch {
      return "";
    }
  });
  const [autoCalculateMeeladCategory, setAutoCalculateMeeladCategoryState] = useState<boolean>(() => getAutoMeeladCategorySetting());
  const isApplyingRemoteSnapshotRef = useRef(false);
  const [halls, setHalls] = useState<ExamHall[]>(() => {
    const rawHalls = activeMadrasaObj?.halls || [];
    const seen = new Set<string>();
    return rawHalls.map((h: any, i: number) => {
      let hid = h?.id;
      if (!hid || seen.has(hid)) {
        hid = `hall-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`;
      }
      seen.add(hid);
      return { ...(h || {}), id: hid };
    });
  });

  const effectiveResultsData = useMemo(() => {
    const data = { ...resultsData };
    if (!data.classes || Object.keys(data.classes).length === 0 || Object.values(data.classes).every((arr: any) => !arr || arr.length === 0)) {
      const classesMap: Record<string, any[]> = {};
      students.forEach(st => {
        const cls = st.classLevel || "Class 1";
        if (!classesMap[cls]) classesMap[cls] = [];
        classesMap[cls].push({
          studentId: st.id,
          admissionNumber: st.admissionNumber || "",
          rollNo: st.rollNumber || st.rollNo || "",
          name: st.name,
          classLevel: cls,
          division: st.division || "A",
          gender: st.gender,
          attendance: st.attendance || "-",
          totalMarks: 0,
          maxTotalMarks: 500,
          overallResult: "passed"
        });
      });
      data.classes = classesMap;
    }
    return data;
  }, [resultsData, students]);
  
  const [madrasaName, setMadrasaName] = useState(() => activeMadrasaObj?.name || "");
  const [madrasaRegNo, setMadrasaRegNo] = useState(() => activeMadrasaObj?.regNo || "");
  const [madrasaPlace, setMadrasaPlace] = useState(() => activeMadrasaObj?.place || "");
  const [madrasaWhatsapp, setMadrasaWhatsapp] = useState(() => activeMadrasaObj?.whatsapp || localStorage.getItem("madrasa_whatsapp") || "");
  const [signatureLabelsCustomized, setSignatureLabelsCustomized] = useState<boolean>(() => {
    try {
      return localStorage.getItem("signature_labels_customized") === "true";
    } catch {
      return false;
    }
  });
  const [classSignatureLabel, setClassSignatureLabel] = useState(() => {
    try {
      const isCust = localStorage.getItem("signature_labels_customized") === "true";
      const stored = localStorage.getItem("class_signature_label");
      if (isCust && stored) return stored;
    } catch {}
    return getDefaultSignatureLabels(activeMadrasaObj?.name || localStorage.getItem("madrasa_name")).classSignatureLabel;
  });
  const [headSignatureLabel, setHeadSignatureLabel] = useState(() => {
    try {
      const isCust = localStorage.getItem("signature_labels_customized") === "true";
      const stored = localStorage.getItem("head_signature_label");
      if (isCust && stored) return stored;
    } catch {}
    return getDefaultSignatureLabels(activeMadrasaObj?.name || localStorage.getItem("madrasa_name")).headSignatureLabel;
  });

  useEffect(() => {
    if (signatureLabelsCustomized) return;
    const defaults = getDefaultSignatureLabels(madrasaName);
    setClassSignatureLabel(defaults.classSignatureLabel);
    setHeadSignatureLabel(defaults.headSignatureLabel);
    try {
      localStorage.setItem("class_signature_label", defaults.classSignatureLabel);
      localStorage.setItem("head_signature_label", defaults.headSignatureLabel);
    } catch {}
  }, [madrasaName, signatureLabelsCustomized]);

  const handleClassSignatureChange = useCallback((val: string) => {
    setSignatureLabelsCustomized(true);
    setClassSignatureLabel(val);
    try {
      localStorage.setItem("signature_labels_customized", "true");
      localStorage.setItem("class_signature_label", val);
    } catch {}
  }, []);

  const handleHeadSignatureChange = useCallback((val: string) => {
    setSignatureLabelsCustomized(true);
    setHeadSignatureLabel(val);
    try {
      localStorage.setItem("signature_labels_customized", "true");
      localStorage.setItem("head_signature_label", val);
    } catch {}
  }, []);

  const [classShiftMap, setClassShiftMap] = useState<Record<string, "Shift 1" | "Shift 2" | "Shift 3">>(() => {
    return activeMadrasaObj.classShiftMap || {
      "Class 1": "Shift 1",
      "Class 2": "Shift 1",
      "Class 3": "Shift 1",
      "Class 4": "Shift 1",
      "Class 5": "Shift 1",
      "Class 6": "Shift 2",
      "Class 7": "Shift 2",
      "Class 8": "Shift 2",
      "Class 9": "Shift 2",
      "Class 10": "Shift 2",
    };
  });

  const [activeShift, setActiveShift] = useState<string>("Shift 1");
  const [seatingResult, setSeatingResult] = useState<SeatingResult | null>(null);
  const [shiftAllocations, setShiftAllocations] = useState<Record<string, SeatingResult>>(() => {
    try {
      const saved = localStorage.getItem("madrasa_saved_shift_allocations");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });
  const [siblingSecurityMode, setSiblingSecurityMode] = useState<SiblingSecurityMode>(() => {
    try {
      const saved = localStorage.getItem("madrasa_sibling_security_mode");
      if (saved === "strict_family_phone" || saved === "admin_linked_only" || saved === "dual_factor") {
        return saved;
      }
    } catch {}
    return "strict_family_phone";
  });
  const [activeTab, setActiveTab] = useState<"students" | "halls" | "seating" | "printing" | "portal" | "deliverables">("portal");
  const [showHallPlannerModal, setShowHallPlannerModal] = useState(false);
  const [hallDayMapping, setHallDayMapping] = useState<Record<number, string[]>>(() => {
    try {
      const saved = localStorage.getItem("madrasa_hall_day_mapping");
      return saved ? JSON.parse(saved) : {};
    } catch (e) { return {}; }
  });
  
  useEffect(() => {
    localStorage.setItem("madrasa_hall_day_mapping", JSON.stringify(hallDayMapping));
  }, [hallDayMapping]);
  
  // SEATING MATRIX SWAP & RECALCULATION STATES
  const [selectedSwapSeat, setSelectedSwapSeat] = useState<{
    hallId: string;
    benchIdx: number;
    seatIdx: number;
    seat: SeatingSeat;
  } | null>(null);
  const [recentlySwappedPair, setRecentlySwappedPair] = useState<{
    s1Key: string;
    s2Key: string;
    timestamp: number;
  } | null>(null);
  const [swapNotification, setSwapNotification] = useState<{ msg: string; type: "neutral" | "success" | "info" | "warning" } | null>(null);
  const [lastSwapBackup, setLastSwapBackup] = useState<HallAllocation[] | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [variationSeed, setVariationSeed] = useState(0);
  
  // CLOUD AUTHENTICATION & SAAS MULTI-TENANT STATE
  const [currentUser, setCurrentUser] = useState<AppUserSession | null>(() => {
    const saved = getSavedLocalSession();
    return saved.session;
  });
  const [currentInstitution, setCurrentInstitution] = useState<SaaSInstitutionProfile | null>(() => {
    const saved = getSavedLocalSession();
    return saved.profile;
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [isAuthInitialized, setIsAuthInitialized] = useState(false);

  const isVerifiedSuperAdmin = useMemo(() => {
    // Secure authentication check: requires whitelist email + (emailVerified OR Google provider auth)
    const active = firebaseUser || auth.currentUser;
    const email = active?.email;
    if (!active || active.isAnonymous || !email) return false;
    const isWhitelisted = isSuperAdminEmail(email);
    const isGoogleOrVerified = active.emailVerified || active.providerData?.some((p: any) => p.providerId === "google.com");
    return isWhitelisted && isGoogleOrVerified;
  }, [firebaseUser]);

  // ROLE ARCHITECTURE & COURIER ORDER MODAL
  const [roleMode, setRoleMode] = useState<"user" | "admin">("user");
  const [superAdminTab, setSuperAdminTab] = useState<"madrasas" | "timetables" | "system_settings">("madrasas");
  const [marklistShowAdmNo, setMarklistShowAdmNo] = useState(true);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const logAuthModalChange = (val: boolean) => {
    console.log("AuthModalOpen state changing to:", val);
    setIsAuthModalOpen(val);
  };
  const [authSaveDataPrompt, setAuthSaveDataPrompt] = useState(false);
  const [isSaveWorkPromptOpen, setIsSaveWorkPromptOpen] = useState(false);
  const [pendingQrApprovalCode, setPendingQrApprovalCode] = useState<string | null>(() => {
    try {
      if (typeof window === "undefined") return null;
      const code = new URLSearchParams(window.location.search).get("qrLogin");
      return code && code.trim() ? code.trim() : null;
    } catch {
      return null;
    }
  });

  // Strict Security Enforcement: SuperAdmin view only activates silently for verified SuperAdmin Google sign-ins
  useEffect(() => {
    if (typeof window === "undefined" || !isAuthInitialized) return;
    if (!isVerifiedSuperAdmin) {
      if (roleMode === "admin") setRoleMode("user");
      return;
    }
    const search = window.location.search;
    const hash = window.location.hash;
    const isSuperAdminRequested =
      search.includes("view=admin") ||
      search.includes("view=superadmin") ||
      search.includes("admin=true") ||
      hash === "#admin" ||
      hash === "#superadmin";
    if (isSuperAdminRequested && roleMode !== "admin") {
      setRoleMode("admin");
    }
  }, [roleMode, isVerifiedSuperAdmin, isAuthInitialized]);

  const triggerSaveWorkPromptIfNeeded = () => {
    if (currentUser) return;
    try {
      if (localStorage.getItem("madrasa_never_ask_login") === "true") return;
      if (sessionStorage.getItem("madrasa_login_prompt_shown") === "true") return;
      setIsSaveWorkPromptOpen(true);
    } catch (e) {}
  };

  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const handleBeforePrint = () => {
      setPreviewExpandFull(true);
      setIsPrinting(true);
    };
    const handleAfterPrint = () => {
      setIsPrinting(false);
    };
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  useEffect(() => {
    void wakeUpServerInBackground();
    const onResumeWakeup = () => {
      if (document.visibilityState === "visible") {
        void wakeUpServerInBackground();
      }
    };
    const onOnlineWakeup = () => {
      void wakeUpServerInBackground(true);
    };
    document.addEventListener("visibilitychange", onResumeWakeup);
    window.addEventListener("online", onOnlineWakeup);
    fetchRemoteSubjectDirectory().catch(e => console.warn("Init subject directory fetch:", e));
    return () => {
      document.removeEventListener("visibilitychange", onResumeWakeup);
      window.removeEventListener("online", onOnlineWakeup);
    };
  }, []);

  // Robust Print Handler ensuring ZERO blank pages and 100% full A4 scaling in all devices
  const handlePrintDocument = async () => {
    if (activeUsthadSession && activeUsthadSession.permissions?.canPrintClassReports === false) {
      showToast(
        lang === "ml"
          ? "പ്രിന്റ് / PDF എടുക്കുന്നതിനുള്ള അനുമതി സദർ ഉസ്താദ് നിയന്ത്രിച്ചിരിക്കുന്നു."
          : "Print / PDF permission has been restricted by Sadar Admin.",
        "error"
      );
      return;
    }

    const isLandscape = printTarget === "hallTickets" && hallTicketLayout === "2_per_sheet";
    if (isLandscape) {
      document.body.classList.add("print-landscape");
    } else {
      document.body.classList.remove("print-landscape");
    }

    if (activeTab !== "printing") {
      setActiveTab("printing");
    }

    setPreviewExpandFull(true);
    setIsPrinting(true);

    const delayMs = activeTab !== "printing" ? 500 : 250;
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.warn("Print execution error:", err);
      } finally {
        setTimeout(() => {
          setIsPrinting(false);
          document.body.classList.remove("print-landscape");
        }, 1500);
      }
    }, delayMs);
  };

  // Dedicated Direct A4 Print Tab (Specially designed for Mobile Android Chrome & clean standalone printing)
  const handleOpenDirectPrintTab = () => {
    if (activeUsthadSession && activeUsthadSession.permissions?.canPrintClassReports === false) {
      showToast(
        lang === "ml"
          ? "പ്രിന്റ് / PDF എടുക്കുന്നതിനുള്ള അനുമതി സദർ ഉസ്താദ് നിയന്ത്രിച്ചിരിക്കുന്നു."
          : "Print / PDF permission has been restricted by Sadar Admin.",
        "error"
      );
      return;
    }
    const printElem = document.getElementById("real-print-content");
    if (!printElem) return;

    let fullCssRules = "";
    try {
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          if (sheet.cssRules) {
            Array.from(sheet.cssRules).forEach((rule) => {
              fullCssRules += rule.cssText + "\n";
            });
          }
        } catch (e) {
          if (sheet.href) {
            fullCssRules += `@import url("${sheet.href}");\n`;
          }
        }
      });
    } catch (e) {
      console.warn("Could not extract CSS rules:", e);
    }

    const fallbackTags = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
      .map(node => node.outerHTML)
      .join("\n");

    const isLandscapePrint = printTarget === "hallTickets" && hallTicketLayout === "2_per_sheet";
    const paperWidth = isLandscapePrint ? "297mm" : "210mm";
    const pageOrientation = isLandscapePrint ? "A4 landscape" : "A4 portrait";

    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=${paperWidth}, initial-scale=1.0" />
  <title>${madrasaName || "Madrasa Exam Print"} - A4 Direct Print</title>
  ${fallbackTags}
  ${fullCssRules ? `<style>\n${fullCssRules}\n</style>` : ""}
  <style>
    @page { size: ${pageOrientation}; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      background: #0f172a;
      color: black;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      font-family: system-ui, sans-serif;
    }
    .top-action-bar {
      width: 100%;
      background: #064e3b;
      color: white;
      padding: 12px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: sticky;
      top: 0;
      z-index: 1000;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
    }
    .print-btn-main {
      background: #10b981;
      color: #022c22;
      font-weight: 800;
      padding: 10px 22px;
      border-radius: 10px;
      border: none;
      cursor: pointer;
      font-size: 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    #real-print-content {
      width: ${paperWidth} !important;
      max-width: ${paperWidth} !important;
      background: white;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
      margin: 20px auto;
      border-radius: 2px;
    }
    @media print {
      .top-action-bar { display: none !important; }
      .no-print, .no-print-area { display: none !important; visibility: hidden !important; height: 0 !important; }
      html, body { background: white !important; margin: 0 !important; padding: 0 !important; width: 100% !important; }
      #real-print-content { box-shadow: none !important; margin: 0 auto !important; width: 100% !important; max-width: ${paperWidth} !important; }
      .page-break-after {
        page-break-after: always !important;
        break-after: page !important;
        width: 100% !important;
        max-width: ${paperWidth} !important;
        margin: 0 auto !important;
        box-sizing: border-box !important;
      }
      table tr {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .page-break-avoid, .label-print-card {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
    }
  </style>
</head>
<body>
  <div class="top-action-bar">
    <div style="font-weight: bold; font-size: 14px;">
      🖨️ ${madrasaName || "Madrasa Seating Plan"} — A4 Direct Print View
    </div>
    <button class="print-btn-main" onclick="window.print()">
      🖨️ ${lang === "ml" ? "ഇപ്പോൾ പ്രിന്റ് ചെയ്യുക / സേവ് ചെയ്യുക" : "Print / Save PDF Now"}
    </button>
  </div>
  <div id="real-print-content">
    ${printElem.innerHTML}
  </div>
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  const [isMissionModalOpen, setIsMissionModalOpen] = useState(false);
  const [showAddSubjectDropdown, setShowAddSubjectDropdown] = useState(false);
  const [selectedNewSubjectName, setSelectedNewSubjectName] = useState("");
  const [customNewSubjectName, setCustomNewSubjectName] = useState("");
  const [isWhatsAppShareModalOpen, setIsWhatsAppShareModalOpen] = useState(false);
  const [isLabelPresetsMinimized, setIsLabelPresetsMinimized] = useState(true);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setDeferredInstallPrompt(null);
    };

    if (typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches) {
      setIsAppInstalled(true);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Auto trigger Install Modal on app launch if not installed and not dismissed in session
  useEffect(() => {
    try {
      const dismissed = sessionStorage.getItem("madrasa_install_dismissed");
      if (!isAppInstalled && !dismissed) {
        const timer = setTimeout(() => {
          setIsInstallModalOpen(true);
        }, 1600);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, [isAppInstalled]);
  const [isFirstTimeMissionConsent, setIsFirstTimeMissionConsent] = useState(false);

  useEffect(() => {
    try {
      const agreed = localStorage.getItem("madrasa_mission_agreed");
      if (!agreed) {
        const timer = setTimeout(() => {
          setIsFirstTimeMissionConsent(true);
          setIsMissionModalOpen(true);
        }, 600);
        return () => clearTimeout(timer);
      }
    } catch (e) {}
  }, []);
  const [centralDataModalMode, setCentralDataModalMode] = useState<CentralDataModalMode | null>(null);
  const [isBackupSectionExpanded, setIsBackupSectionExpanded] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);

  const handleFactoryWipe = (mode?: "clean_slate" | "fresh_template") => {
    setStudents([]);
    setHalls([]);
    setSeatingResult(null);
    const blankMap: Record<string, Array<{ id: string; division: string; boys: number; girls: number }>> = {};
    for (let i = 1; i <= 12; i++) {
      blankMap[`Class ${i}`] = [{ id: `c${i}-A`, division: "A", boys: 0, girls: 0 }];
    }
    setClassDivisionsMap(blankMap);
    try {
      localStorage.removeItem("madrasa_students");
      localStorage.removeItem("madrasa_halls");
      localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(blankMap));
    } catch (e) {}
    if (currentUser && !isFirestoreWritesPaused()) {
      Promise.all([
        setDoc(doc(db, "institutions", currentUser.uid, "data", "roster"), {
          students: [],
          classDivisionsMap: blankMap,
          updatedAt: serverTimestamp(),
        }, { merge: true }),
        setDoc(doc(db, "institutions", currentUser.uid, "data", "seating"), {
          halls: [],
          shiftAllocations: "{}",
          updatedAt: serverTimestamp(),
        }, { merge: true }),
      ]).catch(err => {
        if (isFirestoreQuotaError(err)) {
          tripFirestoreQuotaCircuitBreaker(err);
        } else {
          console.warn("Firestore wipe error:", err);
        }
      });
    }
    showToast(
      lang === "ml" ? "✨ എല്ലാ ഡാറ്റയും വിജയകരമായി മായ്ച്ചു (Clean Slate)." : "✨ All workspace data wiped to Clean Slate.",
      "success",
      lang === "ml" ? "ഫാക്ടറി റീസെറ്റ് പൂർത്തിയായി" : "Factory Reset Complete"
    );
  };
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [isSyncPending, setIsSyncPending] = useState(false);
  const [isCloudLoading, setIsCloudLoading] = useState(false);
  const [isCloudInitialLoaded, setIsCloudInitialLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [offlineSyncQueued, setOfflineSyncQueued] = useState(false);
  const [sadarPortalSyncPending, setSadarPortalSyncPending] = useState(false);
  const [sadarSyncErrorMessage, setSadarSyncErrorMessage] = useState<string | null>(null);
  const [sadarSyncErrorCode, setSadarSyncErrorCode] = useState<string | null>(null);
  const sadarSyncRetryCountRef = useRef(0);
  const sadarSyncRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSyncPendingRef = useRef(false);
  const sadarPortalSyncPendingRef = useRef(false);


  const handleSadarLogout = useCallback(() => {
    setConfirmDialog({
      title: "സദർ അക്കൗണ്ടിൽ നിന്ന് ലോഗൗട്ട് ചെയ്യണോ?",
      titleEn: "Sign out of Sadar account?",
      message: "ലോഗൗട്ട് ചെയ്യുന്നതിന് മുമ്പ് നിങ്ങളുടെ മാറ്റങ്ങൾ ക്ലൗഡിലേക്ക് സേവ് ചെയ്തിട്ടുണ്ടെന്ന് ഉറപ്പുവരുത്തുക. വീണ്ടും ഗൂഗിൾ വഴി ലോഗിൻ ചെയ്യാം.",
      messageEn: "Please ensure changes are synced before signing out. You can sign back in with Google anytime.",
      type: "warning",
      confirmText: "ലോഗൗട്ട് ചെയ്യുക",
      confirmTextEn: "Sign Out",
      cancelText: "റദ്ദാക്കുക",
      cancelTextEn: "Cancel",
      onConfirm: async () => {
        try {
          await logoutUser();
        } catch {}
        try {
          sessionStorage.removeItem("madrasa_active_view");
          localStorage.removeItem("melad_saas_user_session");
          localStorage.removeItem("melad_saas_institution_profile");
        } catch {}
        setCurrentUser(null);
        setCurrentInstitution(null);
        window.location.href = window.location.pathname;
      },
    });
  }, []);
  const offlineSyncQueuedRef = useRef(false);
  const syncToCloudRef = useRef<(isManual?: boolean, options?: { silent?: boolean }) => Promise<void>>(async () => {});
  const sadarSnapDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { isSyncPendingRef.current = isSyncPending; }, [isSyncPending]);
  useEffect(() => { offlineSyncQueuedRef.current = offlineSyncQueued; }, [offlineSyncQueued]);
  useEffect(() => { sadarPortalSyncPendingRef.current = sadarPortalSyncPending; }, [sadarPortalSyncPending]);

  const WORKSPACE_MODULES = ["roster", "timetables", "seating", "settings"] as const;
  type WorkspaceModuleName = (typeof WORKSPACE_MODULES)[number];
  const activeAppViewRef = useRef<string>("landing");
  const loadedWorkspaceModulesRef = useRef<{
    uid: string | null;
    loaded: Record<WorkspaceModuleName, boolean>;
  }>({
    uid: null,
    loaded: { roster: false, timetables: false, seating: false, settings: false },
  });
  const existingModularDocsRef = useRef<{
    uid: string | null;
    docs: Record<WorkspaceModuleName, boolean>;
  }>({
    uid: null,
    docs: { roster: false, timetables: false, seating: false, settings: false },
  });
  const instSnapExistsForUidRef = useRef<string | null>(null);

  const splitWorkspaceIntoModules = (payload: Record<string, any>) => ({
    roster: stripUndefinedDeep({
      students: payload.students,
      usthads: payload.usthads,
      deletedStudentIds: payload.deletedStudentIds,
      classDivisionsMap: payload.classDivisionsMap,
    }),
    timetables: stripUndefinedDeep({
      examTimetable: payload.examTimetable,
      namedTimetables: payload.namedTimetables,
      activeTimetableId: payload.activeTimetableId,
      selectedSyllabusId: payload.selectedSyllabusId,
      selectedSyllabusName: payload.selectedSyllabusName,
      customSubjectsDirectory: payload.customSubjectsDirectory,
    }),
    seating: stripUndefinedDeep({
      halls: payload.halls,
      classShiftMap: payload.classShiftMap,
      shiftAllocations: payload.shiftAllocations,
      isSeatingLocked: payload.isSeatingLocked,
      hallTicketInstructions: payload.hallTicketInstructions,
      attendanceDays: payload.attendanceDays,
    }),
    settings: stripUndefinedDeep({
      madrasaName: payload.madrasaName,
      madrasaRegNo: payload.madrasaRegNo,
      madrasaPlace: payload.madrasaPlace,
      madrasaPhone: payload.madrasaPhone,
      classSignatureLabel: payload.classSignatureLabel,
      headSignatureLabel: payload.headSignatureLabel,
      signatureLabelsCustomized: payload.signatureLabelsCustomized,
      academicYear: payload.academicYear,
      activeExamTerm: payload.activeExamTerm,
      autoCalculateMeeladCategory: payload.autoCalculateMeeladCategory,
      meeladRuleConfig: payload.meeladRuleConfig,
      madrasaTeams: payload.madrasaTeams,
      teamSpiritConfig: payload.teamSpiritConfig,
      studentPinSource: payload.studentPinSource,
      siblingSecurityMode: payload.siblingSecurityMode,
      seatingPublished: payload.seatingPublished,
      timetablePublished: payload.timetablePublished,
      examSettings: payload.examSettings,
      lastDevice: payload.lastDevice,
    }),
  });

  const getDocUpdatedAtMs = (d: any): number => {
    if (!d?.updatedAt) return 0;
    if (typeof d.updatedAt?.toMillis === "function") return d.updatedAt.toMillis();
    const parsed = new Date(d.updatedAt).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const fetchModularWorkspaceFromFirestore = async (
    uid: string,
    modulesToFetch: readonly WorkspaceModuleName[] = WORKSPACE_MODULES
  ): Promise<{
    exists: boolean;
    hasModularDocs: boolean;
    data: Record<string, any> | null;
    updatedAtMs: number;
  }> => {
    if (loadedWorkspaceModulesRef.current.uid !== uid) {
      loadedWorkspaceModulesRef.current = {
        uid,
        loaded: { roster: false, timetables: false, seating: false, settings: false },
      };
    }
    if (existingModularDocsRef.current.uid !== uid) {
      existingModularDocsRef.current = {
        uid,
        docs: { roster: false, timetables: false, seating: false, settings: false },
      };
    }

    const modSnaps = await Promise.all(
      modulesToFetch.map((modName) => getDoc(doc(db, "institutions", uid, "data", modName)))
    );

    const hasModularDocs = modSnaps.some((s) => s.exists());
    modulesToFetch.forEach((modName, idx) => {
      if (modSnaps[idx]?.exists()) {
        existingModularDocsRef.current.docs[modName] = true;
      }
      if (modSnaps[idx]?.exists() || hasModularDocs) {
        loadedWorkspaceModulesRef.current.loaded[modName] = true;
      }
    });

    // Skip legacy monolithic examMaster read when modular docs already exist
    let legacySnap: Awaited<ReturnType<typeof getDoc>> | null = null;
    if (!hasModularDocs) {
      legacySnap = await getDoc(doc(db, "institutions", uid, "data", "examMaster"));
      if (legacySnap.exists()) {
        modulesToFetch.forEach((modName) => {
          loadedWorkspaceModulesRef.current.loaded[modName] = true;
        });
      }
    }

    const exists = hasModularDocs || Boolean(legacySnap?.exists());
    if (!exists) {
      return { exists: false, hasModularDocs: false, data: null, updatedAtMs: 0 };
    }

    const merged: Record<string, any> = {};
    let updatedAtMs = 0;
    if (legacySnap?.exists()) {
      const ld = legacySnap.data() as Record<string, any>;
      Object.assign(merged, ld);
      updatedAtMs = Math.max(updatedAtMs, getDocUpdatedAtMs(ld));
    }
    // Apply modular docs in stable precedence order (settings -> seating -> timetables -> roster)
    const precedence: WorkspaceModuleName[] = ["settings", "seating", "timetables", "roster"];
    precedence.forEach((modName) => {
      const idx = modulesToFetch.indexOf(modName);
      if (idx === -1) return;
      const s = modSnaps[idx];
      if (s?.exists()) {
        const d = s.data() as Record<string, any>;
        Object.assign(merged, d);
        updatedAtMs = Math.max(updatedAtMs, getDocUpdatedAtMs(d));
      }
    });
    return { exists: true, hasModularDocs, data: merged, updatedAtMs };
  };

  // Restore & listen to Auth state
  useEffect(() => {
    // 1. Handle Redirect Result
    processGoogleRedirectResult().then(result => {
      if (result) {
        setCurrentUser(result.session);
        setCurrentInstitution(result.profile);
        showToast(
          lang === "ml" ? "🎉 ഗൂഗിൾ അക്കൗണ്ട് വഴി വിജയകരമായി ലോഗിൻ ചെയ്തു!" : "🎉 Logged in with Google successfully!",
          "success"
        );
      }
    }).catch(err => {
      console.error("Redirect login error:", err);
      showToast(lang === "ml" ? "ലോഗിൻ ചെയ്യുന്നതിൽ തടസ്സം നേരിട്ടു." : "Login failed.", "error");
    });

    // 2. Load cached session
    const saved = getSavedLocalSession();
    if (saved.session && saved.profile) {
      setCurrentUser(saved.session);
      setCurrentInstitution(saved.profile);
      if (saved.profile.name) setMadrasaName(saved.profile.name);
      if (saved.profile.regNo) setMadrasaRegNo(saved.profile.regNo);
      if (saved.profile.place) setMadrasaPlace(saved.profile.place);
      if (saved.profile.phone) setMadrasaWhatsapp(saved.profile.phone);
      if (saved.profile.role === "superadmin") {
        setRoleMode("admin");
      }
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setIsAuthInitialized(true);
      if (user) {
        const wasDemoActiveBeforeAuth = isDemoSandboxActive();
        setIsDemoMode(false);
        setDemoSandboxActive(false);

        const uSession: AppUserSession = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName
        };
        setCurrentUser(uSession);
        // Refresh system config with verified Bearer token so dynamic SuperAdmin/Accounts roles load securely
        if (!user.isAnonymous && user.email) {
          fetchRemoteSystemConfig(true)
            .then((cfg) => { if (cfg) setAppSystemConfig(cfg); })
            .catch(() => {});
        }
        // Google Sign-In ALWAYS guarantees full Sadar Admin power (never trapped by old Usthad preview sessions)
        if (
          typeof window !== "undefined" &&
          !window.location.search.includes("view=usthad") &&
          !window.location.search.includes("portal=usthad")
        ) {
          setActiveUsthadSession(null);
          try { sessionStorage.removeItem(HUB_KEYS.ACTIVE_USTHAD_SESSION); } catch {}
        }
        setIsCloudLoading(true);
        isApplyingRemoteSnapshotRef.current = true;

        try {
          const instDocRef = doc(db, "institutions", user.uid);
          const rosterDocRef = doc(db, "institutions", user.uid, "data", "roster");
          const settingsDocRef = doc(db, "institutions", user.uid, "data", "settings");

          const startupView = activeAppViewRef.current;
          const startupModules: WorkspaceModuleName[] =
            startupView === "workspace"
              ? ["roster", "timetables", "seating", "settings"]
              : startupView === "result_manager"
              ? ["roster", "timetables", "settings"]
              : ["roster", "settings"];

          const [instSnap, workspaceFetch] = await Promise.all([
            getDoc(instDocRef),
            fetchModularWorkspaceFromFirestore(user.uid, startupModules),
          ]);

          const rawLocalName = localStorage.getItem("madrasa_name") || "";
          const localSavedName = wasDemoActiveBeforeAuth ? "" : rawLocalName;
          const isLocalCustomName = localSavedName.trim() !== "" && localSavedName !== "My Madrasa" && localSavedName !== "Default Madrasa";
          const localSavedReg = wasDemoActiveBeforeAuth ? "" : (localStorage.getItem("madrasa_reg_no") || "");
          const localSavedPlace = wasDemoActiveBeforeAuth ? "" : (localStorage.getItem("madrasa_place") || "");
          const localSavedPhone = wasDemoActiveBeforeAuth ? "" : (localStorage.getItem("madrasa_whatsapp") || "");

          let resolvedMadrasaName = "";
          let resolvedMadrasaReg = "";
          let resolvedMadrasaPlace = "";
          let resolvedMadrasaPhone = "";

          if (instSnap.exists()) {
            instSnapExistsForUidRef.current = user.uid;
            const data = instSnap.data() as SaaSInstitutionProfile;
            setCurrentInstitution(data);
            if (data.role === "superadmin") {
              setRoleMode("admin");
            }
            if (data.name && data.name !== "My Madrasa" && !data.name.endsWith("'s Institution") && !data.name.endsWith("'s Madrasa")) {
              resolvedMadrasaName = data.name;
            }
            if (data.regNo && data.regNo !== "REG-2026") resolvedMadrasaReg = data.regNo;
            if (data.place && data.place !== "Kerala") resolvedMadrasaPlace = data.place;
            if (data.phone) resolvedMadrasaPhone = data.phone;
          } else {
            // First time profile creation
            const initialInstName = isLocalCustomName ? localSavedName : (user.displayName ? `${user.displayName}'s Institution` : "My Madrasa");
            const newInstProfile: SaaSInstitutionProfile = {
              id: user.uid,
              name: initialInstName,
              regNo: localSavedReg || "REG-2026",
              place: localSavedPlace || "Kerala",
              phone: localSavedPhone || "",
              email: user.email || "",
              ownerUid: user.uid,
              role: isSuperAdminEmail(user.email) ? "superadmin" : "institution"
            };
            setCurrentInstitution(newInstProfile);
            if (!isFirestoreWritesPaused()) {
              await setDoc(instDocRef, {
                ...newInstProfile,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              }, { merge: true }).catch((err) => {
                if (isFirestoreQuotaError(err)) tripFirestoreQuotaCircuitBreaker(err);
              });
            }
          }

          if (workspaceFetch.exists && workspaceFetch.data) {
            const cloudData = workspaceFetch.data;

            // 1. Madrasa profile fields from cloud data
            if (cloudData.madrasaName && cloudData.madrasaName.trim() && cloudData.madrasaName !== "My Madrasa") {
              resolvedMadrasaName = cloudData.madrasaName;
            }
            if (cloudData.madrasaRegNo && cloudData.madrasaRegNo !== "REG-2026") {
              resolvedMadrasaReg = cloudData.madrasaRegNo;
            }
            if (cloudData.madrasaPlace && cloudData.madrasaPlace !== "Kerala") {
              resolvedMadrasaPlace = cloudData.madrasaPlace;
            }
            if (cloudData.madrasaPhone) {
              resolvedMadrasaPhone = cloudData.madrasaPhone;
            }
            {
              const effSigName = resolvedMadrasaName || (isLocalCustomName ? localSavedName : "");
              const hydratedSig = resolveHydratedSignatureState(cloudData, effSigName);
              setSignatureLabelsCustomized(hydratedSig.customized);
              setClassSignatureLabel(hydratedSig.classSignatureLabel);
              setHeadSignatureLabel(hydratedSig.headSignatureLabel);
              try {
                if (hydratedSig.customized) {
                  localStorage.setItem("signature_labels_customized", "true");
                } else {
                  localStorage.removeItem("signature_labels_customized");
                }
                localStorage.setItem("class_signature_label", hydratedSig.classSignatureLabel);
                localStorage.setItem("head_signature_label", hydratedSig.headSignatureLabel);
              } catch {}
            }

            // 2. Students & tombstones: merge cloud + local cleanly with zero ghosts
            const cloudTombstones: TombstoneEntry[] = Array.isArray(cloudData.deletedStudentIds)
              ? cloudData.deletedStudentIds
              : [];
            const mergedTombstones = Array.from(
              new Map(
                [...getDeletedTombstones(), ...cloudTombstones].map((t: TombstoneEntry) => [t.studentId, t])
              ).values()
            );
            if (mergedTombstones.length > 0) {
              setDeletedStudentIds(mergedTombstones);
              saveDeletedTombstones(mergedTombstones);
            }

            if (Array.isArray(cloudData.usthads) && cloudData.usthads.length > 0) {
              const savedU = saveCentralUsthads(cloudData.usthads, resolvedMadrasaReg || resolvedMadrasaName || "demo_madrasa");
              setUsthads(savedU);
            }
            if (cloudData.academicYear) {
              setAcademicYear(cloudData.academicYear);
              try { localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, cloudData.academicYear); } catch {}
            }
            if (cloudData.activeExamTerm === "quarterly" || cloudData.activeExamTerm === "half_yearly" || cloudData.activeExamTerm === "annual" || cloudData.activeExamTerm === "model") {
              setActiveExamTerm(cloudData.activeExamTerm);
              try { localStorage.setItem("madrasa_active_exam_term", cloudData.activeExamTerm); } catch {}
            }
            if (typeof cloudData.autoCalculateMeeladCategory === "boolean") {
              setAutoCalculateMeeladCategoryState(cloudData.autoCalculateMeeladCategory);
              setAutoMeeladCategorySetting(cloudData.autoCalculateMeeladCategory);
            }
            if (cloudData.meeladRuleConfig && typeof cloudData.meeladRuleConfig === "object") {
              saveStoredMeeladRuleConfig(cloudData.meeladRuleConfig);
            }
            if (Array.isArray(cloudData.madrasaTeams) && cloudData.madrasaTeams.length > 0) {
              saveStoredMadrasaTeams(cloudData.madrasaTeams);
            }
            if (cloudData.teamSpiritConfig && typeof cloudData.teamSpiritConfig === "object") {
              saveStoredTeamSpiritConfig(cloudData.teamSpiritConfig);
            }

            if (cloudData.students && Array.isArray(cloudData.students) && cloudData.students.length > 0) {
              const sanitizedCloud = mergeMasterStudents([], cloudData.students, mergedTombstones, {
                autoCalculateMeeladCategory: typeof cloudData.autoCalculateMeeladCategory === "boolean"
                  ? cloudData.autoCalculateMeeladCategory
                  : autoCalculateMeeladCategory,
              });
              setStudents(sanitizedCloud);
              try { localStorage.setItem("madrasa_students", JSON.stringify(sanitizedCloud)); } catch (e) {}
            } else if (!wasDemoActiveBeforeAuth) {
              // Cloud has no students yet; if user entered local non-demo students prior to login, backup to cloud
              const localStudentsStr = localStorage.getItem("madrasa_students");
              if (localStudentsStr) {
                try {
                  const parsed = JSON.parse(localStudentsStr);
                  if (Array.isArray(parsed) && parsed.length > 0 && !isFirestoreWritesPaused()) {
                    await setDoc(rosterDocRef, {
                      students: stripUndefinedDeep(parsed),
                      updatedAt: serverTimestamp()
                    }, { merge: true }).catch((err) => {
                      if (isFirestoreQuotaError(err)) tripFirestoreQuotaCircuitBreaker(err);
                    });
                  }
                } catch (e) {}
              }
            } else {
              setStudents([]);
              setHalls([]);
              setMadrasaName("");
              setMadrasaRegNo("");
              setMadrasaPlace("");
              setMadrasaWhatsapp("");
            }

            // 3. Halls: restore from cloud
            if (cloudData.halls && Array.isArray(cloudData.halls) && cloudData.halls.length > 0) {
              setHalls(cloudData.halls);
              try { localStorage.setItem("madrasa_halls", JSON.stringify(cloudData.halls)); } catch (e) {}
            }

            // 4. Class maps, timetables & instructions
            if (cloudData.classDivisionsMap) {
              setClassDivisionsMap(cloudData.classDivisionsMap);
              try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(cloudData.classDivisionsMap)); } catch (e) {}
            }

            if (cloudData.classShiftMap) {
              setClassShiftMap(cloudData.classShiftMap);
              try { localStorage.setItem("madrasa_class_shifts", JSON.stringify(cloudData.classShiftMap)); } catch (e) {}
            }

            if (cloudData.attendanceDays && Array.isArray(cloudData.attendanceDays)) {
              setAttendanceDays(cloudData.attendanceDays);
              try { localStorage.setItem("madrasa_attendance_days", JSON.stringify(cloudData.attendanceDays)); } catch (e) {}
            }

            if (cloudData.hallTicketInstructions && Array.isArray(cloudData.hallTicketInstructions)) {
              setHallTicketInstructions(cloudData.hallTicketInstructions);
              try { localStorage.setItem("madrasa_hall_ticket_instructions", JSON.stringify(cloudData.hallTicketInstructions)); } catch (e) {}
            }

            if (cloudData.examTimetable) {
              setClassTimetableMap(cloudData.examTimetable);
              try { localStorage.setItem("madrasa_exam_timetable", JSON.stringify(cloudData.examTimetable)); } catch (e) {}
            }

            if (cloudData.namedTimetables && Array.isArray(cloudData.namedTimetables)) {
              setNamedTimetables(cloudData.namedTimetables);
              try { localStorage.setItem("madrasa_named_timetables", JSON.stringify(cloudData.namedTimetables)); } catch (e) {}
            }

            if (cloudData.activeTimetableId) {
              setActiveTimetableId(cloudData.activeTimetableId);
              try { localStorage.setItem("madrasa_active_timetable_id", cloudData.activeTimetableId); } catch (e) {}
            }

            if (cloudData.customSubjectsDirectory && typeof cloudData.customSubjectsDirectory === "object") {
              saveMasterSubjectsDirectory(cloudData.customSubjectsDirectory, false);
            }

            if (cloudData.selectedSyllabusId) {
              setSelectedSyllabusId(cloudData.selectedSyllabusId);
              try { localStorage.setItem("madrasa_selected_syllabus_id", cloudData.selectedSyllabusId); } catch (e) {}
            }
            if (cloudData.selectedSyllabusName) {
              setSelectedSyllabusName(cloudData.selectedSyllabusName);
              try { localStorage.setItem("madrasa_selected_syllabus_name", cloudData.selectedSyllabusName); } catch (e) {}
            }

          } else {
            // Document does not exist in examMaster yet: First time cloud user
            const localStudentsStr = wasDemoActiveBeforeAuth ? null : localStorage.getItem("madrasa_students");
            const localHallsStr = wasDemoActiveBeforeAuth ? null : localStorage.getItem("madrasa_halls");
            let toSyncStudents = wasDemoActiveBeforeAuth ? [] : students;
            let toSyncHalls = wasDemoActiveBeforeAuth ? [] : halls;
            try {
              if (localStudentsStr) {
                const parsedS = JSON.parse(localStudentsStr);
                if (Array.isArray(parsedS) && parsedS.length > 0) toSyncStudents = parsedS;
              }
              if (localHallsStr) {
                const parsedH = JSON.parse(localHallsStr);
                if (Array.isArray(parsedH) && parsedH.length > 0) toSyncHalls = parsedH;
              }
            } catch (e) {}

            if (wasDemoActiveBeforeAuth) {
              setStudents([]);
              setHalls([]);
              setUsthads([]);
              setMadrasaName("");
              setMadrasaRegNo("");
              setMadrasaPlace("");
              setMadrasaWhatsapp("");
              clearDemoRelatedStores();
            }

            if (!isFirestoreWritesPaused()) {
              const initBatch = writeBatch(db);
              initBatch.set(rosterDocRef, {
                students: toSyncStudents,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              }, { merge: true });
              initBatch.set(doc(db, "institutions", user.uid, "data", "seating"), {
                halls: toSyncHalls,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              }, { merge: true });
              initBatch.set(settingsDocRef, {
                madrasaName: localSavedName || (wasDemoActiveBeforeAuth ? "" : madrasaName),
                madrasaRegNo: localSavedReg || (wasDemoActiveBeforeAuth ? "" : madrasaRegNo),
                madrasaPlace: localSavedPlace || (wasDemoActiveBeforeAuth ? "" : madrasaPlace),
                madrasaPhone: localSavedPhone || (wasDemoActiveBeforeAuth ? "" : madrasaWhatsapp),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              }, { merge: true });
              await initBatch.commit().catch((err) => {
                if (isFirestoreQuotaError(err)) tripFirestoreQuotaCircuitBreaker(err);
              });
            }
          }

          // Apply resolved madrasa profile fields
          if (resolvedMadrasaName) {
            setMadrasaName(resolvedMadrasaName);
            try { localStorage.setItem("madrasa_name", resolvedMadrasaName); } catch (e) {}
          } else if (isLocalCustomName) {
            setMadrasaName(localSavedName);
          }

          if (resolvedMadrasaReg) {
            setMadrasaRegNo(resolvedMadrasaReg);
            try { localStorage.setItem("madrasa_reg_no", resolvedMadrasaReg); } catch (e) {}
          } else if (localSavedReg) {
            setMadrasaRegNo(localSavedReg);
          }

          if (resolvedMadrasaPlace) {
            setMadrasaPlace(resolvedMadrasaPlace);
            try { localStorage.setItem("madrasa_place", resolvedMadrasaPlace); } catch (e) {}
          } else if (localSavedPlace) {
            setMadrasaPlace(localSavedPlace);
          }

          if (resolvedMadrasaPhone) {
            setMadrasaWhatsapp(resolvedMadrasaPhone);
            try { localStorage.setItem("madrasa_whatsapp", resolvedMadrasaPhone); } catch (e) {}
          } else if (localSavedPhone) {
            setMadrasaWhatsapp(localSavedPhone);
          }

          if (!user.uid.startsWith("demo_") && !user.uid.startsWith("superadmin_")) {
            void purgeLegacyTarbiyahStorageAndCloud({
              ownerUid: user.uid,
              madrasaId: resolvedMadrasaReg || resolvedMadrasaName || localSavedReg || localSavedName || "default",
              academicYear,
            });
          }

          // Register this primary Google browser in Linked Devices & keep Workspace Sync Bridge warm
          void registerCurrentDeviceSession(uSession, instSnap.exists() ? (instSnap.data() as SaaSInstitutionProfile) : undefined);

          try {
            const bridge = await fetchSyncedWorkspaceSnapshot();
            const fsUpdatedMs = workspaceFetch.updatedAtMs;
            const bridgeUpdatedMs = bridge.updatedAt ? new Date(bridge.updatedAt).getTime() : 0;

            if (bridge.success && bridge.workspace && bridgeUpdatedMs > fsUpdatedMs + 2000) {
              // Linked device made newer edits while primary device was closed -> hydrate & flush modularly to Firestore
              applyCloudWorkspacePayloadRef.current(bridge.workspace);
              if (!isFirestoreWritesPaused()) {
                const modMap = splitWorkspaceIntoModules(bridge.workspace);
                const bridgeBatch = writeBatch(db);
                Object.entries(modMap).forEach(([modName, modData]) => {
                  bridgeBatch.set(
                    doc(db, "institutions", user.uid, "data", modName),
                    stripUndefinedDeep({
                      ...modData,
                      updatedAt: serverTimestamp(),
                    }),
                    { merge: true }
                  );
                });
                await bridgeBatch.commit().catch((err) => {
                  if (isFirestoreQuotaError(err)) tripFirestoreQuotaCircuitBreaker(err);
                });
              }
            } else if (workspaceFetch.exists && workspaceFetch.data) {
              // Push authoritative Firestore snapshot into Workspace Sync Bridge for linked devices
              if (
                loadedWorkspaceModulesRef.current.loaded.timetables &&
                loadedWorkspaceModulesRef.current.loaded.seating
              ) {
                void pushSyncedWorkspaceSnapshot(workspaceFetch.data);
              } else {
                void pushSyncedWorkspaceSnapshot({
                  ...buildWorkspaceSnapshotPayload(),
                  ...workspaceFetch.data,
                });
              }
            }
          } catch {}

          setIsCloudInitialLoaded(true);
        } catch (err) {
          console.warn("Cloud fetch notice:", err);
          setIsCloudInitialLoaded(true);
        } finally {
          setTimeout(() => {
            isApplyingRemoteSnapshotRef.current = false;
          }, 1200);
          setIsCloudLoading(false);
        }
      } else {
        if (!getStoredDeviceSessionToken()) {
          setIsCloudInitialLoaded(false);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Auto-open AuthModal when launched via Phone Camera / Google Lens QR Deep-Link (?qrLogin=...)
  useEffect(() => {
    if (!pendingQrApprovalCode) return;
    setIsAuthModalOpen(true);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("qrLogin")) {
        url.searchParams.delete("qrLogin");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      }
    } catch {}
  }, [pendingQrApprovalCode]);

  // Listen for remote DEVICE_REVOKED signals and immediately sign out revoked linked sessions
  useEffect(() => {
    const handleOpenAuth = () => {
      setIsAuthModalOpen(true);
    };
    window.addEventListener("madrasa-open-auth-modal", handleOpenAuth);
    return () => window.removeEventListener("madrasa-open-auth-modal", handleOpenAuth);
  }, []);

  useEffect(() => {
    const handleRevoked = async () => {
      try {
        clearStoredDeviceSessionCredentials();
        localStorage.removeItem("melad_saas_user_session");
        localStorage.removeItem("melad_saas_institution_profile");
      } catch {}
      setCurrentUser(null);
      setCurrentInstitution(null);
      setIsCloudInitialLoaded(false);
      showToast(
        lang === "ml"
          ? "🔒 ഈ ഉപകരണത്തിന്റെ ആക്സസ് മറ്റൊരു ഉപകരണത്തിൽ നിന്ന് നീക്കം ചെയ്തു (Revoked). വീണ്ടും ലോഗിൻ ചെയ്യുക."
          : "🔒 This device session was revoked from another device. Please sign in again.",
        "warning"
      );
      setIsAuthModalOpen(true);
    };
    window.addEventListener(DEVICE_REVOKED_EVENT, handleRevoked);
    return () => window.removeEventListener(DEVICE_REVOKED_EVENT, handleRevoked);
  }, [lang]);

  // Linked Device Session Bootstrap, Heartbeat & Workspace Sync Bridge Hydrator
  useEffect(() => {
    if (!currentUser?.uid) return;
    const isLinkedDevice = currentUser.authType === "device" || (!auth.currentUser && Boolean(getStoredDeviceSessionToken()));
    if (!isLinkedDevice) return;

    let cancelled = false;
    const hydrateLinkedWorkspace = async () => {
      setIsDemoMode(false);
      setDemoSandboxActive(false);
      setIsCloudLoading(true);
      try {
        const hb = await checkDeviceSessionHeartbeat();
        if (!hb.valid || cancelled) return;
        await registerCurrentDeviceSession(currentUser, currentInstitution);
        const res = await fetchSyncedWorkspaceSnapshot();
        if (!cancelled && res.success && res.workspace) {
          applyCloudWorkspacePayloadRef.current(res.workspace);
        }
      } finally {
        if (!cancelled) {
          setIsCloudInitialLoaded(true);
          setIsCloudLoading(false);
        }
      }
    };

    void hydrateLinkedWorkspace();

    let lastLinkedFocusCheckAt = Date.now();
    const onWindowFocus = () => {
      const now = Date.now();
      if (now - lastLinkedFocusCheckAt < 120_000) return;
      lastLinkedFocusCheckAt = now;
      void checkDeviceSessionHeartbeat();
    };
    window.addEventListener("focus", onWindowFocus);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [currentUser?.uid, currentUser?.authType]);

  const applyRemoteModuleSnapshotRef = useRef<(cloudData: Record<string, any>) => void>(() => {});

  // Real-time Firestore listeners on core modular workspace docs (timetables & seating attach on demand in workspace view)
  useEffect(() => {
    if (!currentUser?.uid || !db) return;
    if (currentUser.uid.startsWith("demo_") || currentUser.uid.startsWith("superadmin_")) return;

    const applyRemoteModuleSnapshot = (cloudData: Record<string, any>) => {
      isApplyingRemoteSnapshotRef.current = true;
      try {
        const remoteTombstones: TombstoneEntry[] = Array.isArray(cloudData.deletedStudentIds)
          ? cloudData.deletedStudentIds
          : [];
        if (remoteTombstones.length > 0) {
          setDeletedStudentIds(remoteTombstones);
          saveDeletedTombstones(remoteTombstones);
        }
        if (Array.isArray(cloudData.students)) {
          const clean = mergeMasterStudents([], cloudData.students, remoteTombstones);
          setStudents(clean);
          try { localStorage.setItem("madrasa_students", JSON.stringify(clean)); } catch {}
        }
        if (Array.isArray(cloudData.usthads)) {
          const savedU = saveCentralUsthads(cloudData.usthads, cloudData.madrasaRegNo || madrasaRegNo || cloudData.madrasaName || madrasaName || "demo_madrasa");
          setUsthads(savedU);
        }
        if (Array.isArray(cloudData.halls)) {
          setHalls(cloudData.halls);
          try { localStorage.setItem("madrasa_halls", JSON.stringify(cloudData.halls)); } catch {}
        }
        if (cloudData.classShiftMap) {
          setClassShiftMap(cloudData.classShiftMap);
          try { localStorage.setItem("madrasa_class_shifts", JSON.stringify(cloudData.classShiftMap)); } catch {}
        }
        if (Array.isArray(cloudData.attendanceDays)) {
          setAttendanceDays(cloudData.attendanceDays);
          try { localStorage.setItem("madrasa_attendance_days", JSON.stringify(cloudData.attendanceDays)); } catch {}
        }
        if (Array.isArray(cloudData.hallTicketInstructions)) {
          setHallTicketInstructions(cloudData.hallTicketInstructions);
          try { localStorage.setItem("madrasa_hall_ticket_instructions", JSON.stringify(cloudData.hallTicketInstructions)); } catch {}
        }
        if (cloudData.shiftAllocations) {
          const parsedAllocations =
            typeof cloudData.shiftAllocations === "string"
              ? JSON.parse(cloudData.shiftAllocations)
              : cloudData.shiftAllocations;
          setShiftAllocations(parsedAllocations);
          if (parsedAllocations[activeShift]) setSeatingResult(parsedAllocations[activeShift]);
          try { localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(parsedAllocations)); } catch {}
        }
        if (typeof cloudData.isSeatingLocked === "boolean") {
          setIsSeatingLocked(cloudData.isSeatingLocked);
          try { localStorage.setItem("madrasa_seating_locked", String(cloudData.isSeatingLocked)); } catch {}
        }
        if (cloudData.examTimetable) {
          setClassTimetableMap(cloudData.examTimetable);
          try { localStorage.setItem("madrasa_exam_timetable", JSON.stringify(cloudData.examTimetable)); } catch {}
        }
        if (Array.isArray(cloudData.namedTimetables)) {
          setNamedTimetables(cloudData.namedTimetables);
          try { localStorage.setItem("madrasa_named_timetables", JSON.stringify(cloudData.namedTimetables)); } catch {}
        }
        if (cloudData.activeTimetableId) {
          setActiveTimetableId(cloudData.activeTimetableId);
          try { localStorage.setItem("madrasa_active_timetable_id", cloudData.activeTimetableId); } catch {}
        }
        if (cloudData.customSubjectsDirectory && typeof cloudData.customSubjectsDirectory === "object") {
          saveMasterSubjectsDirectory(cloudData.customSubjectsDirectory, false);
        }
        if (cloudData.madrasaName && cloudData.madrasaName.trim()) {
          setMadrasaName(cloudData.madrasaName);
          try { localStorage.setItem("madrasa_name", cloudData.madrasaName); } catch {}
        }
        if (cloudData.madrasaRegNo !== undefined) {
          setMadrasaRegNo(cloudData.madrasaRegNo);
          try { localStorage.setItem("madrasa_reg_no", cloudData.madrasaRegNo); } catch {}
        }
        if (cloudData.madrasaPlace !== undefined) {
          setMadrasaPlace(cloudData.madrasaPlace);
          try { localStorage.setItem("madrasa_place", cloudData.madrasaPlace); } catch {}
        }
        if (cloudData.madrasaPhone !== undefined) {
          setMadrasaWhatsapp(cloudData.madrasaPhone);
          try { localStorage.setItem("madrasa_whatsapp", cloudData.madrasaPhone); } catch {}
        }
        if ("classSignatureLabel" in cloudData || "headSignatureLabel" in cloudData || "signatureLabelsCustomized" in cloudData) {
          const effSigName = (cloudData.madrasaName && cloudData.madrasaName.trim()) || madrasaName;
          const hydratedSig = resolveHydratedSignatureState(cloudData, effSigName);
          setSignatureLabelsCustomized(hydratedSig.customized);
          setClassSignatureLabel(hydratedSig.classSignatureLabel);
          setHeadSignatureLabel(hydratedSig.headSignatureLabel);
          try {
            if (hydratedSig.customized) localStorage.setItem("signature_labels_customized", "true");
            else localStorage.removeItem("signature_labels_customized");
            localStorage.setItem("class_signature_label", hydratedSig.classSignatureLabel);
            localStorage.setItem("head_signature_label", hydratedSig.headSignatureLabel);
          } catch {}
        }
        if (cloudData.academicYear) {
          setAcademicYear(cloudData.academicYear);
          try { localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, cloudData.academicYear); } catch {}
        }
        if (cloudData.activeExamTerm === "quarterly" || cloudData.activeExamTerm === "half_yearly" || cloudData.activeExamTerm === "annual" || cloudData.activeExamTerm === "model") {
          setActiveExamTerm(cloudData.activeExamTerm);
          try { localStorage.setItem("madrasa_active_exam_term", cloudData.activeExamTerm); } catch {}
        }
        if (typeof cloudData.autoCalculateMeeladCategory === "boolean") {
          setAutoCalculateMeeladCategoryState(cloudData.autoCalculateMeeladCategory);
          setAutoMeeladCategorySetting(cloudData.autoCalculateMeeladCategory);
        }
        if (cloudData.meeladRuleConfig && typeof cloudData.meeladRuleConfig === "object") {
          saveStoredMeeladRuleConfig(cloudData.meeladRuleConfig);
        }
        if (Array.isArray(cloudData.madrasaTeams) && cloudData.madrasaTeams.length > 0) {
          saveStoredMadrasaTeams(cloudData.madrasaTeams);
        }
        if (cloudData.teamSpiritConfig && typeof cloudData.teamSpiritConfig === "object") {
          saveStoredTeamSpiritConfig(cloudData.teamSpiritConfig);
        }
        if (cloudData.classDivisionsMap) {
          setClassDivisionsMap(cloudData.classDivisionsMap);
          try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(cloudData.classDivisionsMap)); } catch {}
        }
        if (cloudData.siblingSecurityMode) {
          setSiblingSecurityMode(cloudData.siblingSecurityMode);
          try { localStorage.setItem("madrasa_sibling_security_mode", cloudData.siblingSecurityMode); } catch {}
        }
        if (typeof cloudData.seatingPublished === "boolean") {
          setSeatingPublished(cloudData.seatingPublished);
          try { localStorage.setItem("madrasa_seating_published", String(cloudData.seatingPublished)); } catch {}
        }
        if (typeof cloudData.timetablePublished === "boolean") {
          setTimetablePublished(cloudData.timetablePublished);
          try { localStorage.setItem("madrasa_timetable_published", String(cloudData.timetablePublished)); } catch {}
        }
        {
          const incomingPinSrc = (cloudData.studentPinSource || cloudData.examSettings?.studentPinSource) as StudentPinSourceType | undefined;
          if (incomingPinSrc) {
            try { localStorage.setItem("madrasa_student_pin_source", incomingPinSrc); } catch {}
            setResultsData((prev) => {
              const nextSettings: ExamResultSettings = {
                ...(prev.settings || DEFAULT_EXAM_SETTINGS),
                ...(cloudData.examSettings || {}),
                studentPinSource: incomingPinSrc,
                publicAccessMode: (incomingPinSrc === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
                securityMode: (incomingPinSrc === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
              };
              const updated = { ...prev, settings: nextSettings };
              try {
                const rmKeyHyd = (cloudData.madrasaRegNo || madrasaRegNo || "").trim() || (cloudData.madrasaName || madrasaName || "").toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
                const baseResHyd = getLocalMadrasaResults(rmKeyHyd, cloudData.activeTimetableId || activeTimetableId);
                saveLocalMadrasaResults({ ...baseResHyd, settings: { ...(baseResHyd.settings || DEFAULT_EXAM_SETTINGS), ...nextSettings } });
              } catch {}
              return updated;
            });
          }
        }
      } catch (e) {
        console.warn("Realtime snapshot apply notice:", e);
      } finally {
        setTimeout(() => {
          isApplyingRemoteSnapshotRef.current = false;
        }, 1200);
      }
    };

    applyRemoteModuleSnapshotRef.current = applyRemoteModuleSnapshot;

    const CORE_LISTEN_MODULES: readonly WorkspaceModuleName[] = ["roster", "settings"];
    const unsubs = CORE_LISTEN_MODULES.map((modName) => {
      const modRef = doc(db, "institutions", currentUser.uid, "data", modName);
      return onSnapshot(modRef, (snap) => {
        if (!snap.exists() || snap.metadata.hasPendingWrites) return;
        applyRemoteModuleSnapshot(snap.data());
      }, (error) => {
        console.warn(`Real-time Firestore listener (${modName}) offline/cached mode:`, error.message);
      });
    });

    return () => unsubs.forEach((u) => u());
  }, [currentUser?.uid]);

  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<string | null>(null);

  const buildWorkspaceSnapshotPayload = () => {
    const currentMasterDir = getMasterSubjectsDirectory();
    const rmKeySnap = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
    const localSnapRes = getLocalMadrasaResults(rmKeySnap, activeTimetableId);
    let storedPinSrc: StudentPinSourceType | null = null;
    try { storedPinSrc = localStorage.getItem("madrasa_student_pin_source") as StudentPinSourceType | null; } catch {}
    const authPinSource: StudentPinSourceType =
      effectiveResultsData.settings?.studentPinSource ||
      localSnapRes?.settings?.studentPinSource ||
      storedPinSrc ||
      "dob";
    return stripUndefinedDeep({
      students,
      usthads,
      deletedStudentIds,
      halls,
      madrasaName,
      madrasaRegNo,
      madrasaPlace,
      madrasaPhone: madrasaWhatsapp,
      classSignatureLabel,
      headSignatureLabel,
      signatureLabelsCustomized,
      academicYear,
      activeExamTerm,
      autoCalculateMeeladCategory,
      meeladRuleConfig: getStoredMeeladRuleConfig(),
      madrasaTeams: getStoredMadrasaTeams(),
      teamSpiritConfig: getStoredTeamSpiritConfig(),
      classDivisionsMap,
      classShiftMap,
      attendanceDays,
      examTimetable: classTimetableMap,
      namedTimetables,
      activeTimetableId,
      selectedSyllabusId,
      selectedSyllabusName,
      hallTicketInstructions,
      customSubjectsDirectory: currentMasterDir,
      shiftAllocations: JSON.stringify(shiftAllocations),
      studentPinSource: authPinSource,
      siblingSecurityMode,
      seatingPublished,
      timetablePublished,
      examSettings: {
        ...(effectiveResultsData.settings || DEFAULT_EXAM_SETTINGS),
        studentPinSource: authPinSource,
        siblingSecurityMode,
      },
      isSeatingLocked: Boolean(localStorage.getItem("madrasa_seating_locked") === "true"),
      lastDevice: typeof navigator !== "undefined" && navigator.userAgent.includes("Mobile") ? "Mobile" : "Desktop"
    });
  };
  const buildWorkspaceSnapshotRef = useRef<() => Record<string, any>>(() => ({}));
  buildWorkspaceSnapshotRef.current = buildWorkspaceSnapshotPayload;

  const applyCloudWorkspacePayload = (cloudData: any): { sCount: number; hCount: number } => {
    if (!cloudData || typeof cloudData !== "object") return { sCount: 0, hCount: 0 };
    isApplyingRemoteSnapshotRef.current = true;
    let sCount = 0;
    let hCount = 0;
    try {
      const cloudTombstones: TombstoneEntry[] = Array.isArray(cloudData.deletedStudentIds)
        ? cloudData.deletedStudentIds
        : [];
      setDeletedStudentIds(cloudTombstones);
      saveDeletedTombstones(cloudTombstones);

      if (cloudData.students && Array.isArray(cloudData.students)) {
        const cleanStudents = mergeMasterStudents([], cloudData.students, cloudTombstones, {
          autoCalculateMeeladCategory:
            typeof cloudData.autoCalculateMeeladCategory === "boolean"
              ? cloudData.autoCalculateMeeladCategory
              : autoCalculateMeeladCategory,
        });
        setStudents(cleanStudents);
        sCount = cleanStudents.length;
        try {
          localStorage.setItem("madrasa_students", JSON.stringify(cleanStudents));
          dispatchHubSyncEvent("hub", "students_updated");
        } catch {}
      }
      if (Array.isArray(cloudData.usthads)) {
        const savedU = saveCentralUsthads(
          cloudData.usthads,
          cloudData.madrasaRegNo || cloudData.madrasaName || madrasaRegNo || madrasaName || "demo_madrasa"
        );
        setUsthads(savedU);
      }
      if (cloudData.academicYear) {
        setAcademicYear(cloudData.academicYear);
        try { localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, cloudData.academicYear); } catch {}
      }
      if (
        cloudData.activeExamTerm === "quarterly" ||
        cloudData.activeExamTerm === "half_yearly" ||
        cloudData.activeExamTerm === "annual" ||
        cloudData.activeExamTerm === "model"
      ) {
        setActiveExamTerm(cloudData.activeExamTerm);
        try { localStorage.setItem("madrasa_active_exam_term", cloudData.activeExamTerm); } catch {}
      }
      if (typeof cloudData.autoCalculateMeeladCategory === "boolean") {
        setAutoCalculateMeeladCategoryState(cloudData.autoCalculateMeeladCategory);
        setAutoMeeladCategorySetting(cloudData.autoCalculateMeeladCategory);
      }
      if (cloudData.meeladRuleConfig && typeof cloudData.meeladRuleConfig === "object") {
        saveStoredMeeladRuleConfig(cloudData.meeladRuleConfig);
      }
      if (Array.isArray(cloudData.madrasaTeams) && cloudData.madrasaTeams.length > 0) {
        saveStoredMadrasaTeams(cloudData.madrasaTeams);
      }
      if (cloudData.teamSpiritConfig && typeof cloudData.teamSpiritConfig === "object") {
        saveStoredTeamSpiritConfig(cloudData.teamSpiritConfig);
      }
      if (cloudData.halls && Array.isArray(cloudData.halls)) {
        setHalls(cloudData.halls);
        hCount = cloudData.halls.length;
        try { localStorage.setItem("madrasa_halls", JSON.stringify(cloudData.halls)); } catch {}
      }
      if (cloudData.madrasaName && cloudData.madrasaName.trim()) {
        setMadrasaName(cloudData.madrasaName);
        try { localStorage.setItem("madrasa_name", cloudData.madrasaName); } catch {}
      }
      if (cloudData.madrasaRegNo) {
        setMadrasaRegNo(cloudData.madrasaRegNo);
        try { localStorage.setItem("madrasa_reg_no", cloudData.madrasaRegNo); } catch {}
      }
      if (cloudData.madrasaPlace) {
        setMadrasaPlace(cloudData.madrasaPlace);
        try { localStorage.setItem("madrasa_place", cloudData.madrasaPlace); } catch {}
      }
      if (cloudData.madrasaPhone) {
        setMadrasaWhatsapp(cloudData.madrasaPhone);
        try { localStorage.setItem("madrasa_whatsapp", cloudData.madrasaPhone); } catch {}
      }
      {
        const effSigName = (cloudData.madrasaName && cloudData.madrasaName.trim()) || madrasaName;
        const hydratedSig = resolveHydratedSignatureState(cloudData, effSigName);
        setSignatureLabelsCustomized(hydratedSig.customized);
        setClassSignatureLabel(hydratedSig.classSignatureLabel);
        setHeadSignatureLabel(hydratedSig.headSignatureLabel);
        try {
          if (hydratedSig.customized) {
            localStorage.setItem("signature_labels_customized", "true");
          } else {
            localStorage.removeItem("signature_labels_customized");
          }
          localStorage.setItem("class_signature_label", hydratedSig.classSignatureLabel);
          localStorage.setItem("head_signature_label", hydratedSig.headSignatureLabel);
        } catch {}
      }
      if (cloudData.classDivisionsMap) {
        setClassDivisionsMap(cloudData.classDivisionsMap);
        try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(cloudData.classDivisionsMap)); } catch {}
      }
      if (cloudData.classShiftMap) {
        setClassShiftMap(cloudData.classShiftMap);
        try { localStorage.setItem("madrasa_class_shifts", JSON.stringify(cloudData.classShiftMap)); } catch {}
      }
      if (cloudData.attendanceDays !== undefined) {
        setAttendanceDays(cloudData.attendanceDays);
        try { localStorage.setItem("madrasa_attendance_days", JSON.stringify(cloudData.attendanceDays)); } catch {}
      }
      if (cloudData.examTimetable) {
        setClassTimetableMap(cloudData.examTimetable);
        try { localStorage.setItem("madrasa_exam_timetable", JSON.stringify(cloudData.examTimetable)); } catch {}
      }
      if (cloudData.namedTimetables && Array.isArray(cloudData.namedTimetables)) {
        setNamedTimetables(cloudData.namedTimetables);
        try { localStorage.setItem("madrasa_named_timetables", JSON.stringify(cloudData.namedTimetables)); } catch {}
      }
      if (cloudData.activeTimetableId) {
        setActiveTimetableId(cloudData.activeTimetableId);
        try { localStorage.setItem("madrasa_active_timetable_id", cloudData.activeTimetableId); } catch {}
      }
      if (cloudData.selectedSyllabusId) {
        setSelectedSyllabusId(cloudData.selectedSyllabusId);
        try { localStorage.setItem("madrasa_selected_syllabus_id", cloudData.selectedSyllabusId); } catch {}
      }
      if (cloudData.selectedSyllabusName) {
        setSelectedSyllabusName(cloudData.selectedSyllabusName);
        try { localStorage.setItem("madrasa_selected_syllabus_name", cloudData.selectedSyllabusName); } catch {}
      }
      if (cloudData.hallTicketInstructions && Array.isArray(cloudData.hallTicketInstructions)) {
        setHallTicketInstructions(cloudData.hallTicketInstructions);
        try { localStorage.setItem("madrasa_hall_ticket_instructions", JSON.stringify(cloudData.hallTicketInstructions)); } catch {}
      }
      if (cloudData.customSubjectsDirectory && typeof cloudData.customSubjectsDirectory === "object") {
        saveMasterSubjectsDirectory(cloudData.customSubjectsDirectory, false);
      }
      if (cloudData.shiftAllocations) {
        const parsedAllocations =
          typeof cloudData.shiftAllocations === "string"
            ? JSON.parse(cloudData.shiftAllocations)
            : cloudData.shiftAllocations;
        setShiftAllocations(parsedAllocations);
        if (parsedAllocations[activeShift]) {
          setSeatingResult(parsedAllocations[activeShift]);
        }
        try { localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(parsedAllocations)); } catch {}
      }
      if (cloudData.isSeatingLocked) {
        try { localStorage.setItem("madrasa_seating_locked", "true"); } catch {}
      }
      if (cloudData.siblingSecurityMode) {
        setSiblingSecurityMode(cloudData.siblingSecurityMode);
        try { localStorage.setItem("madrasa_sibling_security_mode", cloudData.siblingSecurityMode); } catch {}
      }
      if (typeof cloudData.seatingPublished === "boolean") {
        setSeatingPublished(cloudData.seatingPublished);
        try { localStorage.setItem("madrasa_seating_published", String(cloudData.seatingPublished)); } catch {}
      }
      if (typeof cloudData.timetablePublished === "boolean") {
        setTimetablePublished(cloudData.timetablePublished);
        try { localStorage.setItem("madrasa_timetable_published", String(cloudData.timetablePublished)); } catch {}
      }
      {
        const incomingPinSrc = (cloudData.studentPinSource || cloudData.examSettings?.studentPinSource) as StudentPinSourceType | undefined;
        if (incomingPinSrc) {
          try { localStorage.setItem("madrasa_student_pin_source", incomingPinSrc); } catch {}
          setResultsData((prev) => {
            const nextSettings: ExamResultSettings = {
              ...(prev.settings || DEFAULT_EXAM_SETTINGS),
              ...(cloudData.examSettings || {}),
              studentPinSource: incomingPinSrc,
              publicAccessMode: (incomingPinSrc === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
              securityMode: (incomingPinSrc === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
            };
            const updated = { ...prev, settings: nextSettings };
            try {
              const rmKeyHyd = (cloudData.madrasaRegNo || madrasaRegNo || "").trim() || (cloudData.madrasaName || madrasaName || "").toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
              const baseResHyd = getLocalMadrasaResults(rmKeyHyd, cloudData.activeTimetableId || activeTimetableId);
              saveLocalMadrasaResults({ ...baseResHyd, settings: { ...(baseResHyd.settings || DEFAULT_EXAM_SETTINGS), ...nextSettings } });
            } catch {}
            return updated;
          });
        }
      }
    } catch (e) {
      console.warn("Apply workspace payload notice:", e);
    } finally {
      setTimeout(() => {
        isApplyingRemoteSnapshotRef.current = false;
      }, 1200);
    }
    return { sCount, hCount };
  };
  const applyCloudWorkspacePayloadRef = useRef<(data: any) => { sCount: number; hCount: number }>(() => ({ sCount: 0, hCount: 0 }));
  applyCloudWorkspacePayloadRef.current = applyCloudWorkspacePayload;

  // Save to Cloud Firestore + Workspace Sync Bridge on explicit sync when logged in (supports both Google & QR-linked devices)
  const syncToCloud = async (isManual = false, options?: { silent?: boolean }) => {
    const showUiToast = isManual && !options?.silent;
    if (!currentUser || !isCloudInitialLoaded) return;
    const fpKey = `examMaster_fp_${currentUser.uid}`;
    const instFpKey = `inst_profile_fp_${currentUser.uid}`;
    const workspacePayload = buildWorkspaceSnapshotPayload();
    const fpDigest = computeFastDigest(JSON.stringify(workspacePayload));
    const instPayload = stripUndefinedDeep({
      name: madrasaName,
      regNo: madrasaRegNo,
      place: madrasaPlace,
      phone: madrasaWhatsapp,
    });
    const instDigest = computeFastDigest(JSON.stringify(instPayload));

    try {
      if (!isManual && localStorage.getItem(fpKey) === fpDigest) {
        setIsSyncPending(false);
        setOfflineSyncQueued(false);
        return;
      }
    } catch (e) {}

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      setOfflineSyncQueued(true);
      if (showUiToast) {
        showToast(
          lang === "ml"
            ? "ഓഫ്‌ലൈൻ ആണ് — ഡാറ്റ ഫോണിൽ സുരക്ഷിതമാണ്. നെറ്റ് വരുമ്പോൾ തനിയെ ക്ലൗഡിലേക്ക് സിങ്ക് ആകും."
            : "Offline — saved locally on this device. Will sync automatically when back online.",
          "info"
        );
      }
      return;
    }

    if (isManual) {
      clearFirestoreQuotaPause();
    }

    const hasFirebaseSession = Boolean(auth.currentUser && auth.currentUser.uid === currentUser.uid);

    if (!isManual && hasFirebaseSession && isFirestoreWritesPaused()) {
      // Keep Express workspace bridge synced for linked devices while pausing Firestore writes until reset
      const bridgeRes = await pushSyncedWorkspaceSnapshot(workspacePayload);
      if (bridgeRes.success) {
        setIsSyncPending(false);
        setOfflineSyncQueued(false);
      } else {
        setOfflineSyncQueued(true);
      }
      return;
    }

    setIsCloudSyncing(true);
    try {
      if (hasFirebaseSession) {
        const modules = splitWorkspaceIntoModules(workspacePayload);
        const instDocRef = doc(db, "institutions", currentUser.uid);
        let instChanged = true;
        try {
          instChanged = localStorage.getItem(instFpKey) !== instDigest;
        } catch {}

        const syncBatch = writeBatch(db);
        let batchOpCount = 0;
        const writtenMods: Array<{ modName: string; modFpKey: string; modOkKey: string; modDigest: string }> = [];

        for (const [modName, modData] of Object.entries(modules)) {
          const typedMod = modName as WorkspaceModuleName;
          // Do not overwrite timetables/seating in Firestore before they have been hydrated for this user
          if (
            !isManual &&
            (typedMod === "timetables" || typedMod === "seating") &&
            loadedWorkspaceModulesRef.current.uid === currentUser.uid &&
            !loadedWorkspaceModulesRef.current.loaded[typedMod]
          ) {
            continue;
          }
          const modFpKey = `examMaster_mod_fp_${currentUser.uid}_${modName}`;
          const modOkKey = `examMaster_mod_ok_${currentUser.uid}_${modName}`;
          const modDigest = computeFastDigest(JSON.stringify(modData));
          let prevModFp = "";
          let prevModOk = false;
          try {
            prevModFp = localStorage.getItem(modFpKey) || "";
            prevModOk = localStorage.getItem(modOkKey) === "1";
          } catch {}

          if (!isManual && prevModFp === modDigest && prevModOk) {
            continue;
          }

          const modKb = (measureUtf8ByteLength(modData) / 1024).toFixed(1);
          console.log(`[Firestore Payload] institutions/${currentUser.uid}/data/${modName} size: ${modKb} KB`);
          const modRef = doc(db, "institutions", currentUser.uid, "data", modName);
          syncBatch.set(
            modRef,
            stripUndefinedDeep({
              ...modData,
              updatedAt: serverTimestamp(),
            }),
            { merge: true }
          );
          batchOpCount += 1;
          writtenMods.push({ modName, modFpKey, modOkKey, modDigest });
        }

        if (instChanged) {
          syncBatch.set(
            instDocRef,
            {
              ...instPayload,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          batchOpCount += 1;
        }

        if (batchOpCount > 0) {
          await withAsyncTimeout(
            syncBatch.commit(),
            15_000,
            "Firestore cloud sync timed out",
            "timeout"
          );
          writtenMods.forEach(({ modFpKey, modOkKey, modDigest }) => {
            try {
              localStorage.setItem(modFpKey, modDigest);
              localStorage.setItem(modOkKey, "1");
            } catch {}
          });
        }
        try { localStorage.setItem(instFpKey, instDigest); } catch (e) {}
        // Mirror to Workspace Sync Bridge so QR-linked devices stay live-synced
        void pushSyncedWorkspaceSnapshot(workspacePayload);
      } else if (getStoredDeviceSessionToken()) {
        // QR-linked device syncs full workspace via verified Device Session Token
        const bridgeRes = await pushSyncedWorkspaceSnapshot(workspacePayload);
        if (!bridgeRes.success) {
          throw new Error(bridgeRes.revoked ? "DEVICE_REVOKED" : "Device sync bridge unavailable");
        }
      }

      try { localStorage.setItem(fpKey, fpDigest); } catch (e) {}
      setLastCloudSyncTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      setIsSyncPending(false);
      setOfflineSyncQueued(false);
      if (isManual && !options?.silent) {
        showToast(
          lang === "ml"
            ? `${students.length} കുട്ടികളുടെ വിവരങ്ങളും മദ്റസ ഡാറ്റയും ക്ലൗഡിൽ സുരക്ഷിതമായി സേവ് ചെയ്തു.`
            : `Synced ${students.length} students and madrasa data to cloud successfully.`,
          "success",
          lang === "ml" ? "ക്ലൗഡ് സിങ്ക് പൂർത്തിയായി" : "Cloud Synced"
        );
      }
    } catch (e: any) {
      if (isFirestoreQuotaError(e)) {
        tripFirestoreQuotaCircuitBreaker(e);
        const bridgeRes = await pushSyncedWorkspaceSnapshot(workspacePayload);
        if (bridgeRes.success) {
          setOfflineSyncQueued(false);
          setIsSyncPending(false);
          if (isManual && !options?.silent) {
            showToast(
              lang === "ml"
                ? "വിവരങ്ങൾ ഫോണിലും പോർട്ടൽ സെർവറിലും സുരക്ഷിതമായി സേവ് ചെയ്തു."
                : "Changes saved safely on this device and portal server.",
              "success"
            );
          }
        } else {
          setOfflineSyncQueued(true);
          if (isManual && !options?.silent) {
            showToast(
              lang === "ml"
                ? "ക്ലൗഡ് സിങ്ക് തടസ്സപ്പെട്ടു. ഡാറ്റ ഫോണിൽ സുരക്ഷിതമാണ് — നെറ്റ് വരുമ്പോൾ സിങ്ക് ആകും."
                : "Cloud sync deferred. Data is safe locally and will sync when back online.",
              "warning"
            );
          }
        }
        return;
      }
      console.warn("Cloud sync deferred (will retry when online):", e);
      if (e?.message !== "DEVICE_REVOKED") {
        setOfflineSyncQueued(true);
        if (isManual && !options?.silent) {
          showToast(
            lang === "ml"
              ? "ക്ലൗഡ് സിങ്ക് താൽക്കാലികമായി തടസ്സപ്പെട്ടു. ഡാറ്റ ഫോണിൽ സുരക്ഷിതമാണ് — നെറ്റ് വരുമ്പോൾ തനിയെ സിങ്ക് ആകും."
              : "Cloud sync deferred. Your data is safe locally and will retry when online.",
            "warning"
          );
        }
      }
    } finally {
      setIsCloudSyncing(false);
    }
  };
  syncToCloudRef.current = syncToCloud;

  // Explicitly pull latest workspace data from Cloud (supports both Google primary & QR-linked devices)
  const pullFromCloud = async () => {
    if (!currentUser) return;
    setIsDemoMode(false);
    setDemoSandboxActive(false);
    setIsCloudLoading(true);
    try {
      const hasFirebaseSession = Boolean(auth.currentUser && auth.currentUser.uid === currentUser.uid);
      let cloudData: any = null;

      if (hasFirebaseSession) {
        const [workspaceFetch, bridge] = await Promise.all([
          fetchModularWorkspaceFromFirestore(currentUser.uid),
          fetchSyncedWorkspaceSnapshot().catch(() => ({ success: false, workspace: null, updatedAt: null })),
        ]);
        const fsData = workspaceFetch.exists ? workspaceFetch.data : null;
        const fsUpdatedMs = workspaceFetch.updatedAtMs;
        const bridgeUpdatedMs = bridge.updatedAt ? new Date(bridge.updatedAt).getTime() : 0;

        cloudData = bridge.success && bridge.workspace && bridgeUpdatedMs > fsUpdatedMs + 2000
          ? bridge.workspace
          : fsData;
      } else if (getStoredDeviceSessionToken()) {
        const bridge = await fetchSyncedWorkspaceSnapshot();
        if (bridge.success && bridge.workspace) {
          cloudData = bridge.workspace;
        }
      }

      if (cloudData) {
        const { sCount, hCount } = applyCloudWorkspacePayload(cloudData);
        setLastCloudSyncTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        setIsCloudInitialLoaded(true);

        showToast(
          lang === "ml"
            ? `📥 ക്ലൗഡിൽ നിന്ന് ${sCount} കുട്ടികളും ${hCount} ഹാളുകളും "${cloudData.madrasaName || madrasaName}" എന്ന മദ്റസ വിവരങ്ങളും വിജയകരമായി ലഭ്യമാക്കി!`
            : `📥 Restored ${sCount} students, ${hCount} halls, and madrasa profile from cloud successfully!`,
          "success",
          lang === "ml" ? "ഡൗൺലോഡ് പൂർത്തിയായി" : "Cloud Restore Complete"
        );
        if (!cloudData.shiftAllocations || Object.keys(cloudData.shiftAllocations).length === 0) {
          setTimeout(() => triggerAllocation(), 100);
        }
      } else {
        showToast(
          lang === "ml" ? "ℹ️ ക്ലൗഡിൽ ഡാറ്റയൊന്നും കണ്ടെത്തിയില്ല." : "ℹ️ No data found in cloud for this account.",
          "info"
        );
      }
    } catch (err) {
      console.error("Cloud pull error:", err);
      showToast(
        lang === "ml" ? "❌ ക്ലൗഡ് വിവരങ്ങൾ ലഭിക്കുന്നതിൽ തടസ്സം നേരിട്ടു." : "❌ Failed to retrieve cloud data.",
        "error"
      );
    } finally {
      setIsCloudLoading(false);
    }
  };

  // --- FAST CLASS-WISE STUDENT BATCH ENTRY STATE ---
  const [batchClass, setBatchClass] = useState<string>("Class 1");
  const [batchGender, setBatchGender] = useState<"Male" | "Female">("Male");
  const [batchDivision, setBatchDivision] = useState<string>("A");
  const [batchStartAdm, setBatchStartAdm] = useState<string>("");
  const [batchNamesText, setBatchNamesText] = useState<string>("");
  const [batchSuccessMsg, setBatchSuccessMsg] = useState<string | null>(null);
  const [replacePlaceholderMode, setReplacePlaceholderMode] = useState<boolean>(true);

  // Centralized Samastha CSV Modal & Student Sync State
  const [isSamasthaModalOpen, setIsSamasthaModalOpen] = useState<boolean>(false);

  const handleImportFromSamastha = useCallback((imported: Student[]) => {
    if (!imported || imported.length === 0) return;
    imported.forEach((s) => {
      if (s.id) removeTombstoneForStudent(s.id);
    });
    const nextTombstones = getDeletedTombstones();
    setDeletedStudentIds(nextTombstones);

    setStudents((prev) => {
      const updated = mergeMasterStudents(prev, imported, nextTombstones, {
        autoCalculateMeeladCategory,
        allowTombstoneRevive: true,
      });
      try {
        localStorage.setItem("madrasa_students", JSON.stringify(updated));
        dispatchHubSyncEvent("hub", "students_updated");
      } catch (err) {}
      return updated;
    });

    setCountGenSuccessMsg(
      lang === "ml"
        ? `✅ ${imported.length} കുട്ടികളുടെ വിവരങ്ങൾ കേന്ദ്രീകൃത ഹബ്ബിലേക്ക് (Central Hub) വിജയകരമായി ചേർത്ത് സിങ്ക് ചെയ്തു!`
        : `✅ Successfully imported & synced ${imported.length} students into Central Hub!`
    );
    setTimeout(() => setCountGenSuccessMsg(null), 5000);
  }, [lang, autoCalculateMeeladCategory]);

  const handleUpsertHubStudents = useCallback((upserted: Student[]) => {
    handleImportFromSamastha(upserted);
  }, [handleImportFromSamastha]);

  const handleUpdateStudentWithheldStatus = useCallback((studentId: string, withheld: boolean, reason?: string) => {
    setResultsData(prev => {
      let changed = false;
      const nextClasses = { ...prev.classes };
      Object.keys(nextClasses).forEach(cls => {
        const list = nextClasses[cls];
        if (!list) return;
        nextClasses[cls] = list.map(st => {
          if (st.studentId === studentId) {
            changed = true;
            return {
              ...st,
              status: (withheld ? "withheld" : "published") as any,
              withheldReason: withheld ? (reason || "ഫീസ് കുടിശ്ശിക") : undefined,
              updatedAt: new Date().toISOString()
            };
          }
          return st;
        });
      });
      if (!changed) return prev;
      const updated = { ...prev, classes: nextClasses, updatedAt: new Date().toISOString() };
      try {
        localStorage.setItem("madrasa_exam_results_v2", JSON.stringify(updated));
        localStorage.setItem("madrasa_exam_results_store", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const handleDeleteHubStudent = useCallback((studentId: string, permanent: boolean = true) => {
    if (!permanent) {
      setStudents((prev) => {
        const next = prev.map((s) =>
          s.id === studentId ? { ...s, isActive: false, updatedAt: new Date().toISOString() } : s
        );
        try {
          localStorage.setItem("madrasa_students", JSON.stringify(next));
          dispatchHubSyncEvent("hub", "students_updated");
        } catch {}
        return next;
      });
      return;
    }
    const target = students.find((s) => s.id === studentId);
    const updatedTombstones = appendTombstones([
      {
        studentId,
        deletedAt: new Date().toISOString(),
        deletedBy: activeUsthadSession?.name || "Sadar Admin",
        name: target?.name,
        classLevel: target?.classLevel,
      },
    ]);
    setDeletedStudentIds(updatedTombstones);
    setStudents((prev) => {
      const next = prev.filter((s) => s.id !== studentId);
      try {
        localStorage.setItem("madrasa_students", JSON.stringify(next));
        dispatchHubSyncEvent("hub", "students_updated");
      } catch {}
      return next;
    });
  }, [students, activeUsthadSession]);

  const handleBulkDeleteHubStudents = useCallback((studentIds: string[]) => {
    if (!studentIds || studentIds.length === 0) return;
    const idSet = new Set(studentIds);
    const now = new Date().toISOString();
    const deletedBy = activeUsthadSession?.name || "Sadar Admin";
    const toAppend = students
      .filter((s) => idSet.has(s.id))
      .map((target) => ({
        studentId: target.id,
        deletedAt: now,
        deletedBy,
        name: target.name,
        classLevel: target.classLevel,
      }));
    const updatedTombstones = appendTombstones(toAppend);
    setDeletedStudentIds(updatedTombstones);
    setStudents((prev) => {
      const next = prev.filter((s) => !idSet.has(s.id));
      try {
        localStorage.setItem("madrasa_students", JSON.stringify(next));
        dispatchHubSyncEvent("hub", "students_updated");
      } catch {}
      return next;
    });
  }, [students, activeUsthadSession]);

  const handleRestoreHubStudent = useCallback((studentId: string) => {
    removeTombstoneForStudent(studentId);
    setDeletedStudentIds(getDeletedTombstones());
    setStudents((prev) => {
      const next = prev.map((s) =>
        s.id === studentId ? { ...s, isActive: true, updatedAt: new Date().toISOString() } : s
      );
      try {
        localStorage.setItem("madrasa_students", JSON.stringify(next));
        dispatchHubSyncEvent("hub", "students_updated");
      } catch {}
      return next;
    });
  }, []);

  const handleCleanDuplicatesAndPlaceholders = useCallback(() => {
    let statsRes = { removedPlaceholders: 0, mergedDuplicates: 0 };
    setStudents((prev) => {
      const res = cleanDuplicateAndPlaceholderStudents(prev, true);
      statsRes = {
        removedPlaceholders: res.removedPlaceholders,
        mergedDuplicates: res.mergedDuplicates,
      };
      try {
        localStorage.setItem("madrasa_students", JSON.stringify(res.cleaned));
        dispatchHubSyncEvent("hub", "students_updated");
      } catch {}
      return res.cleaned;
    });
    return statsRes;
  }, []);

  const handleSaveCentralUsthads = useCallback((nextUsthads: CentralUsthad[]) => {
    const clean = saveCentralUsthads(nextUsthads, madrasaRegNo || madrasaName || "demo_madrasa");
    latestUsthadsRef.current = clean;
    setUsthads(clean);
    setActiveUsthadSession((prev) => {
      if (!prev) return null;
      const found = clean.find((u) => u.id === prev.id);
      if (!found || found.isActive === false || found.isPinLocked === true || found.pin.trim() !== prev.pin.trim()) {
        try {
          localStorage.removeItem("madrasa_active_usthad_session_v2");
          sessionStorage.removeItem(HUB_KEYS.ACTIVE_USTHAD_SESSION);
        } catch {}
        showToast("സദർ അഡ്മിൻ നിങ്ങളുടെ PIN മാറ്റിയതിനാലോ ഉസ്താദ് സ്റ്റാറ്റസ് മാറ്റിയതിനാലോ ലോഗ് ഔട്ട് ചെയ്തു.", "error");
        return null;
      }
      return found;
    });
  }, [madrasaRegNo, madrasaName]);

  const handleUsthadSessionChange = useCallback((usthad: CentralUsthad | null) => {
    setActiveUsthadSession(usthad);
    try {
      if (usthad) {
        localStorage.setItem("madrasa_active_usthad_session_v2", JSON.stringify(usthad));
      } else {
        localStorage.removeItem("madrasa_active_usthad_session_v2");
        sessionStorage.removeItem(HUB_KEYS.ACTIVE_USTHAD_SESSION);
      }
    } catch {}
  }, []);

  const handleUpdateMadrasaProfile = useCallback((patch: {
    madrasaName?: string;
    madrasaRegNo?: string;
    madrasaPlace?: string;
    madrasaWhatsapp?: string;
    academicYear?: string;
    activeExamTerm?: ExamTermType;
    autoCalculateMeeladCategory?: boolean;
    selectedSyllabusId?: string;
    selectedSyllabusName?: string;
  }) => {
    if (patch.madrasaName !== undefined) {
      setMadrasaName(patch.madrasaName);
      try { localStorage.setItem("madrasa_name", patch.madrasaName); } catch {}
    }
    if (patch.madrasaRegNo !== undefined) {
      setMadrasaRegNo(patch.madrasaRegNo);
      try { localStorage.setItem("madrasa_reg_no", patch.madrasaRegNo); } catch {}
    }
    if (patch.madrasaPlace !== undefined) {
      setMadrasaPlace(patch.madrasaPlace);
      try { localStorage.setItem("madrasa_place", patch.madrasaPlace); } catch {}
    }
    if (patch.madrasaWhatsapp !== undefined) {
      setMadrasaWhatsapp(patch.madrasaWhatsapp);
      try { localStorage.setItem("madrasa_whatsapp", patch.madrasaWhatsapp); } catch {}
    }
    if (patch.academicYear !== undefined) {
      setAcademicYear(patch.academicYear);
      try { localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, patch.academicYear); } catch {}
    }
    if (patch.activeExamTerm !== undefined) {
      setActiveExamTerm(patch.activeExamTerm);
      try {
        localStorage.setItem("madrasa_active_exam_term", patch.activeExamTerm);
        const effReg = patch.madrasaRegNo !== undefined ? patch.madrasaRegNo : madrasaRegNo;
        const effName = patch.madrasaName !== undefined ? patch.madrasaName : madrasaName;
        const rmKey = effReg?.trim() || effName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
        const effTimetableId = (() => {
          try {
            return localStorage.getItem("madrasa_active_timetable_id") || "default";
          } catch {
            return "default";
          }
        })();
        const switchedRes = getLocalMadrasaResults(rmKey, effTimetableId, patch.activeExamTerm);
        saveLocalMadrasaResults(switchedRes);
        dispatchHubSyncEvent("hub", "results_updated");
      } catch {}
    }
    if (patch.autoCalculateMeeladCategory !== undefined) {
      setAutoCalculateMeeladCategoryState(patch.autoCalculateMeeladCategory);
      setAutoMeeladCategorySetting(patch.autoCalculateMeeladCategory);
    }
    if (patch.selectedSyllabusId !== undefined) {
      setSelectedSyllabusId(patch.selectedSyllabusId);
      try { localStorage.setItem("madrasa_selected_syllabus_id", patch.selectedSyllabusId); } catch {}
    }
    if (patch.selectedSyllabusName !== undefined) {
      setSelectedSyllabusName(patch.selectedSyllabusName);
      try { localStorage.setItem("madrasa_selected_syllabus_name", patch.selectedSyllabusName); } catch {}
    }
    dispatchHubSyncEvent("hub", "profile_updated");
  }, [madrasaRegNo, madrasaName]);

  // Helper to detect if a student is an auto-generated count/roll placeholder
  const isPlaceholderStudent = useCallback((s: Student): boolean => {
    if (s.isPlaceholder === true) return true;
    if (s.id && (s.id.startsWith("gen-b-") || s.id.startsWith("gen-g-") || s.id.startsWith("gen-"))) return true;
    const n = (s.name || "").trim();
    if (n.startsWith("റോൾ ") || n.startsWith("Roll ") || n.startsWith("Student ") || /^റോൾ\s*\d+/i.test(n)) return true;
    if (/^Class \d+[A-Z]? - (Boy|Girl) #\d+/i.test(n)) return true;
    if (/^Roll #\d+/i.test(n)) return true;
    return false;
  }, []);

  // Matching placeholder count students for the currently selected class, division, and gender
  const matchingCohortPlaceholders = React.useMemo(() => {
    return students.filter(
      s => s.classLevel === batchClass &&
           (s.division || "A").toUpperCase() === (batchDivision || "A").toUpperCase() &&
           s.gender === batchGender &&
           isPlaceholderStudent(s)
    );
  }, [students, batchClass, batchDivision, batchGender, isPlaceholderStudent]);

  // UI Simplification states: Optional Arabic script toggle & Hall reservation collapse
  const [enableArabicInput, setEnableArabicInput] = useState<boolean>(false);
  const [showHallReservationOptions, setShowHallReservationOptions] = useState<boolean>(false);
  const [showMadrasaIdentityEdit, setShowMadrasaIdentityEdit] = useState<boolean>(false);

  // --- HALL TICKET EDITABLE INSTRUCTIONS STATE ---
  const DEFAULT_HALL_TICKET_INSTRUCTIONS = [
    "1. വിദ്യാർത്ഥികൾ പരീക്ഷ ആരംഭിക്കുന്നതിന് 15 മിനിറ്റ് മുമ്പ് തന്നെ അനുവദിച്ച ഹാളിലും സീറ്റിലും പ്രവേശിക്കുക.",
    "2. ഹാൾ ടിക്കറ്റും ആവശ്യമായ എഴുത്തുപകരണങ്ങളും നിർബന്ധമായും കൈയിൽ കരുതുക. മൊബൈൽ ഫോൺ അനുവദനീയമല്ല.",
    "3. പരീക്ഷാ ഹാളിൽ കർശനമായ അച്ചടക്കം പാലിക്കുക. ക്രമക്കേടുകൾ ശ്രദ്ധയിൽ പെട്ടാൽ പരീക്ഷയിൽ നിന്ന് അയോഗ്യരാക്കപ്പെടുന്നതാണ്.",
    "4. ഓരോ ദിവസത്തെയും പരീക്ഷക്ക് ശേഷം ഇൻവിജിലേറ്ററുടെ ഒപ്പ് ഹാൾടിക്കറ്റിൽ രേഖപ്പെടുത്തിയിട്ടുണ്ടെന്ന് ഉറപ്പുവരുത്തുക."
  ];

  const DEFAULT_HALL_TICKET_INSTRUCTIONS_EN = [
    "1. Students must enter their assigned examination hall and seat 15 minutes before the exam begins.",
    "2. Must bring this official Hall Ticket and necessary writing materials. Mobile phones are strictly prohibited.",
    "3. Maintain strict discipline inside the exam hall. Malpractice will result in immediate disqualification.",
    "4. Ensure that the invigilator verifies and signs the hall ticket on each exam day."
  ];

  const [hallTicketInstructions, setHallTicketInstructions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("madrasa_hall_ticket_instructions");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return DEFAULT_HALL_TICKET_INSTRUCTIONS;
  });
  const [showInstructionsModal, setShowInstructionsModal] = useState<boolean>(false);
  const [instructionTextDraft, setInstructionTextDraft] = useState<string>("");

  // --- SINGLE STUDENT EDIT MODAL STATE ---
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  // Helper to import a submitted public Madrasa or client order into active workspace
  const handleImportMadrasa = (subData: any, autoPrint: boolean = false) => {
    const newId = "m-imp-" + Date.now();
    const mName = subData.name || subData.madrasaName || "Submitted Madrasa";
    const mRegNo = subData.regNo || "REG-2026";
    const mPlace = subData.place || "Kerala";
    const mPhone = subData.whatsapp || subData.phone || "";

    const mStudents = (subData.students && Array.isArray(subData.students) ? subData.students : []).map((s: any) => ({
      ...s,
      shift: s.shift === "Morning" ? "Shift 1" : (s.shift === "Afternoon" ? "Shift 2" : (s.shift || "Shift 1"))
    }));

    const defaultSingleHall = [{
      id: "hall-1",
      name: "Hall 1",
      benchesCount: 10,
      benchCapacity: 3,
      isAutomaticCapacity: true,
      reservedShift: "Both"
    }];

    const mHalls = (subData.halls && Array.isArray(subData.halls) && subData.halls.length > 0 ? subData.halls : defaultSingleHall).map((h: any) => ({
      ...h,
      reservedShift: h.reservedShift === "Morning" ? "Shift 1" : (h.reservedShift === "Afternoon" ? "Shift 2" : (h.reservedShift || "Both"))
    }));

    const mShiftMap = subData.classShiftMap || {
      "Class 1": "Shift 1",
      "Class 2": "Shift 1",
      "Class 3": "Shift 1",
      "Class 4": "Shift 1",
      "Class 5": "Shift 1",
      "Class 6": "Shift 2",
      "Class 7": "Shift 2",
      "Class 8": "Shift 2",
      "Class 9": "Shift 2",
      "Class 10": "Shift 2",
    };

    const newM = {
      id: newId,
      name: mName,
      regNo: mRegNo,
      place: mPlace,
      whatsapp: mPhone,
      students: mStudents,
      halls: mHalls,
      classShiftMap: mShiftMap
    };

    // Lock sync effect so it doesn't overwrite newM while transitioning
    isSwitchingRef.current = true;

    // DIRECTLY update all active state so print components and UI immediately see the client's data
    setMadrasaName(mName);
    setMadrasaRegNo(mRegNo);
    setMadrasaPlace(mPlace);
    setMadrasaWhatsapp(mPhone);
    setStudents(mStudents);
    setHalls(mHalls);
    setClassShiftMap(mShiftMap);
    setActiveMadrasaId(newId);

    // Persist to local storage
    localStorage.setItem("active_madrasa_id", newId);
    localStorage.setItem("madrasa_name", mName);
    localStorage.setItem("madrasa_reg_no", mRegNo);
    localStorage.setItem("madrasa_place", mPlace);
    localStorage.setItem("madrasa_whatsapp", mPhone);
    localStorage.setItem("madrasa_students", JSON.stringify(mStudents));
    localStorage.setItem("madrasa_halls", JSON.stringify(mHalls));
    localStorage.setItem("madrasa_class_shifts", JSON.stringify(mShiftMap));

    // Update master array
    setMadrasas(prev => [newM, ...prev.filter(m => m.id !== newId)]);

    // If loaded from a Super Admin Client Order, configure workshop routing slip and required print targets
    if (subData.orderInfo) {
      setWorkshopOrderRouting(subData.orderInfo);
      setIncludeOrderCoverPage(true);

      const orderObj = subData.orderInfo;
      const orderedTargets: Array<"labels" | "hallTickets" | "doorNotice" | "dailyDistribution" | "whatsappNotice" | "masterList" | "attendance" | "benchSummary" | "visualSeatingMap" | "marklist"> = [];
      const itemIds: string[] = orderObj.selectedItemIds || [];
      const itemNames: string[] = (orderObj.items || []).map((it: any) => (it.name || "").toLowerCase());

      const hasStickers = itemIds.includes("desk_stickers") || itemNames.some(n => n.includes("sticker") || n.includes("സ്റ്റിക്കർ") || n.includes("label"));
      const hasHallTickets = itemIds.includes("hall_tickets") || itemNames.some(n => n.includes("hall ticket") || n.includes("ഹാൾ ടിക്കറ്റ്"));
      const hasDoorNotice = itemIds.includes("door_registers") || itemNames.some(n => n.includes("door") || n.includes("ഡോർ"));
      const hasAttendance = itemIds.includes("duty_registers") || itemNames.some(n => n.includes("attendance") || n.includes("അറ്റൻഡൻസ്") || n.includes("duty") || n.includes("register"));
      const hasBenchSummary = itemIds.includes("bench_summary") || itemNames.some(n => n.includes("bench") || n.includes("ബെഞ്ച്"));
      const hasMasterList = itemIds.includes("master_list") || itemNames.some(n => n.includes("master") || n.includes("മാസ്റ്റർ"));

      if (hasStickers) orderedTargets.push("labels");
      if (hasHallTickets) orderedTargets.push("hallTickets");
      if (hasDoorNotice) orderedTargets.push("doorNotice");
      if (hasAttendance) {
        orderedTargets.push("attendance");
        orderedTargets.push("dailyDistribution");
      }
      if (hasBenchSummary) orderedTargets.push("benchSummary");
      if (hasMasterList) orderedTargets.push("masterList");

      if (orderedTargets.length > 0) {
        setSelectedPrintTargets(orderedTargets);
        setPrintTarget(orderedTargets[0]);
      } else {
        setSelectedPrintTargets(["labels", "hallTickets", "doorNotice", "attendance"]);
        setPrintTarget("labels");
      }
    } else {
      setWorkshopOrderRouting(null);
    }

    // Unlock switching lock on next event loop tick
    setTimeout(() => {
      isSwitchingRef.current = false;
    }, 150);

    // Switch view to user workspace
    setRoleMode("user");
    
    if (autoPrint) {
      setActiveTab("printing");
      setTimeout(() => {
        handlePrintDocument();
      }, 700);
    }
  };

  const isSwitchingRef = React.useRef(false);

  // Synchronize master array
  useEffect(() => {
    if (isSwitchingRef.current) return;
    setMadrasas(prev => prev.map(m => {
      if (m.id === activeMadrasaId) {
        return {
          ...m,
          name: madrasaName,
          regNo: madrasaRegNo,
          place: madrasaPlace,
          whatsapp: madrasaWhatsapp,
          students: students,
          halls: halls,
          classShiftMap: classShiftMap
        };
      }
      return m;
    }));
  }, [students, halls, madrasaName, madrasaRegNo, madrasaPlace, madrasaWhatsapp, classShiftMap, activeMadrasaId]);

  // Persist master list
  useEffect(() => {
    localStorage.setItem("madrasas_list", JSON.stringify(madrasas));
  }, [madrasas]);

  useEffect(() => {
    localStorage.setItem("active_madrasa_id", activeMadrasaId);
  }, [activeMadrasaId]);

  useEffect(() => {
    localStorage.setItem("madrasa_whatsapp", madrasaWhatsapp);
  }, [madrasaWhatsapp]);

  const handleSwitchMadrasa = (id: string) => {
    const target = madrasas.find(m => m.id === id);
    if (target) {
      isSwitchingRef.current = true;
      setActiveMadrasaId(id);
      setMadrasaName(target.name);
      setMadrasaRegNo(target.regNo);
      setMadrasaPlace(target.place);
      setMadrasaWhatsapp(target.whatsapp || "");
      
      const normalizedStudents = (target.students || []).map((s: any) => ({
        ...s,
        shift: s.shift === "Morning" ? "Shift 1" : (s.shift === "Afternoon" ? "Shift 2" : s.shift)
      }));
      setStudents(normalizedStudents);

      const normalizedHalls = (target.halls || []).map((h: any) => ({
        ...h,
        reservedShift: h.reservedShift === "Morning" ? "Shift 1" : (h.reservedShift === "Afternoon" ? "Shift 2" : h.reservedShift)
      }));
      setHalls(normalizedHalls);

      setClassShiftMap(target.classShiftMap || {
        "Class 1": "Shift 1",
        "Class 2": "Shift 1",
        "Class 3": "Shift 1",
        "Class 4": "Shift 1",
        "Class 5": "Shift 1",
        "Class 6": "Shift 2",
        "Class 7": "Shift 2",
        "Class 8": "Shift 2",
        "Class 9": "Shift 2",
        "Class 10": "Shift 2",
      });

      setTimeout(() => {
        isSwitchingRef.current = false;
        // Re-run allocation on active shift
        const result = runSeatingAllocation(normalizedStudents, normalizedHalls, activeShift, 0, lang, seatingStrategy);
        setSeatingResult(result);
      }, 50);
    }
  };

  const [showNewMadrasaForm, setShowNewMadrasaForm] = useState(false);
  const [newMadrasaForm, setNewMadrasaForm] = useState({
    name: "",
    regNo: "",
    place: "",
    whatsapp: "",
  });

  const handleCreateNewMadrasa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMadrasaForm.name.trim()) {
      showToast(lang === "ml" ? "ദയവായി മദ്റസയുടെ പേര് നൽകുക." : "Madrasa name is required.", "error");
      return;
    }
    const newId = "m-" + Date.now();
    const newM = {
      id: newId,
      name: newMadrasaForm.name,
      regNo: newMadrasaForm.regNo || "Reg No: Custom",
      place: newMadrasaForm.place || "Kerala",
      whatsapp: newMadrasaForm.whatsapp || "",
      students: [],
      halls: [],
      classShiftMap: {
        "Class 1": "Shift 1" as const,
        "Class 2": "Shift 1" as const,
        "Class 3": "Shift 1" as const,
        "Class 4": "Shift 1" as const,
        "Class 5": "Shift 1" as const,
        "Class 6": "Shift 2" as const,
        "Class 7": "Shift 2" as const,
        "Class 8": "Shift 2" as const,
        "Class 9": "Shift 2" as const,
        "Class 10": "Shift 2" as const,
      }
    };

    setMadrasas(prev => [...prev, newM]);
    setNewMadrasaForm({ name: "", regNo: "", place: "", whatsapp: "" });
    setShowNewMadrasaForm(false);

    setTimeout(() => {
      handleSwitchMadrasa(newId);
    }, 50);
  };

  const handleDeleteMadrasa = (id: string, name: string) => {
    if (madrasas.length <= 1) {
      showToast(
        lang === "ml" ? "കുറഞ്ഞത് ഒരു മദ്റസ വർക്ക്‌സ്‌പേസ് എങ്കിലും ഉണ്ടായിരിക്കണം." : "You must keep at least one Madrasa workspace.",
        "warning"
      );
      return;
    }
    setConfirmDialog({
      title: "മദ്റസ പ്രൊഫൈൽ ഒഴിവാക്കണോ?",
      titleEn: "Delete Madrasa Profile?",
      message: `"${name}" എന്ന മദ്റസ പ്രൊഫൈലും അതിലെ വിദ്യാർത്ഥികളുടെയും ഹാളുകളുടെയും വിവരങ്ങളും ഒഴിവാക്കാൻ നിങ്ങൾ ആഗ്രഹിക്കുന്നുണ്ടോ?`,
      messageEn: `Delete Madrasa Profile "${name}"? This removes all students and halls of this Madrasa from your workspace.`,
      type: "danger",
      icon: "trash",
      confirmText: "ഡിലീറ്റ് ചെയ്യുക",
      confirmTextEn: "Delete Profile",
      cancelText: "റദ്ദാക്കുക",
      cancelTextEn: "Cancel",
      onConfirm: () => {
        const remaining = madrasas.filter(m => m.id !== id);
        setMadrasas(remaining);
        if (activeMadrasaId === id) {
          setTimeout(() => {
            handleSwitchMadrasa(remaining[0].id);
          }, 50);
        }
        showToast(
          lang === "ml" ? `🗑️ "${name}" പ്രൊഫൈൽ ഒഴിവാക്കി.` : `🗑️ Deleted profile "${name}".`,
          "info"
        );
      }
    });
  };

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // State for forms
  const [newStudent, setNewStudent] = useState<Partial<Student>>({
    admissionNumber: "",
    name: "",
    gender: "Male",
    classLevel: "Class 5",
    division: "A",
    shift: "Shift 1",
    fatherName: "",
    phone: "",
    address: "",
  });

  const [newHall, setNewHall] = useState({
    name: "",
    benchesCount: 10,
    benchCapacity: 0, // 0 = Auto (Dynamic) by default
    reservedGender: "None" as "Male" | "Female" | "None",
    reservedClasses: [] as string[],
    reservedDivisions: [] as string[],
    reservedShift: "None" as "Shift 1" | "Shift 2" | "None",
  });

  // Filters for Students Table
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClass, setFilterClass] = useState("All");
  const [filterDivision, setFilterDivision] = useState("All");
  const [filterShift, setFilterShift] = useState("All");
  const [filterGender, setFilterGender] = useState("All");

  // Sorting & Auto-Roll for Students Table
  const [studentSortField, setStudentSortField] = useState<"rollNo" | "admissionNumber" | "id" | "name" | "classLevel" | "division" | "gender" | "shift">("rollNo");
  const [studentSortDirection, setStudentSortDirection] = useState<"asc" | "desc">("asc");
  const [isAutoRollModalOpen, setIsAutoRollModalOpen] = useState(false);
  const [autoRollMode, setAutoRollMode] = useState<"genderWise" | "classContinuous" | "fromAdm">("genderWise");

  // Inline Quick Add Student Row State
  const [quickAddRollNo, setQuickAddRollNo] = useState("");
  const [quickAddAdmNo, setQuickAddAdmNo] = useState("");
  const [quickAddSamasthaId, setQuickAddSamasthaId] = useState("");
  const [quickAddName, setQuickAddName] = useState("");
  const [quickAddGender, setQuickAddGender] = useState<"Male" | "Female">("Male");
  const [quickAddClass, setQuickAddClass] = useState<string>("Class 5");
  const [quickAddDiv, setQuickAddDiv] = useState<string>("A");
  const [quickAddShift, setQuickAddShift] = useState<string>("Shift 1");
  const [quickAddPhone, setQuickAddPhone] = useState<string>("");
  const [quickAddCustomPin, setQuickAddCustomPin] = useState<string>("");

  // Arabic student name is completely removed across the app
  const showArabicNameOnLabel = false;

  // Option to include or exclude Admission / Roll Number in Printed Documents (Defaults to TRUE)
  const [showAdmissionNumberInPrint, setShowAdmissionNumberInPrint] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("madrasa_print_show_admission_no");
      return saved !== null ? saved === "true" : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_print_show_admission_no", showAdmissionNumberInPrint.toString());
    } catch {}
  }, [showAdmissionNumberInPrint]);

  // Visual Desk Map Side Swap (False = Boys Left, Girls Right; True = Girls Left, Boys Right)
  const [deskMapSwapSides, setDeskMapSwapSides] = useState<boolean>(() => {
    try {
      return localStorage.getItem("madrasa_desk_map_swap_sides") === "true";
    } catch {
      return false;
    }
  });

  // Visual Desk Map Numbering Mode: "zone_series" (Default: Boys #1..N, Girls #1..N) vs "continuous" (#1..#Total)
  const [deskMapNumberingMode, setDeskMapNumberingMode] = useState<"zone_series" | "continuous">(() => {
    try {
      return (localStorage.getItem("madrasa_desk_map_numbering_mode") as any) || "zone_series";
    } catch {
      return "zone_series";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_desk_map_numbering_mode", deskMapNumberingMode);
    } catch {}
  }, [deskMapNumberingMode]);

  // Hall Door Notice 1-Page Fit Mode (Default: true to prevent 2-page splits)
  const [doorNotice1PageFit, setDoorNotice1PageFit] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("madrasa_door_notice_1page_fit");
      return saved !== null ? saved === "true" : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_door_notice_1page_fit", String(doorNotice1PageFit));
    } catch {}
  }, [doorNotice1PageFit]);

  // Seating Matrix On-Screen View Mode: "zones" (Boys Left, Girls Right side-by-side like Print Map) vs "continuous"
  const [matrixZoneViewMode, setMatrixZoneViewMode] = useState<"zones" | "continuous">(() => {
    try {
      return (localStorage.getItem("madrasa_matrix_zone_view_mode") as any) || "zones";
    } catch {
      return "zones";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_matrix_zone_view_mode", matrixZoneViewMode);
    } catch {}
  }, [matrixZoneViewMode]);

  // Seating Dispersion Strategy (Full Dispersion vs Standard Paired)
  const [seatingStrategy, setSeatingStrategy] = useState<"full_dispersion" | "standard_paired">(() => {
    try {
      return (localStorage.getItem("madrasa_seating_strategy") as any) || "full_dispersion";
    } catch {
      return "full_dispersion";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_seating_strategy", seatingStrategy);
    } catch {}
  }, [seatingStrategy]);

  // Label Printing & Report Configs
  const [printTarget, setPrintTarget] = useState<"labels" | "hallTickets" | "doorNotice" | "dailyDistribution" | "whatsappNotice" | "masterList" | "attendance" | "benchSummary" | "visualSeatingMap" | "marklist">(() => {
    const saved = localStorage.getItem("madrasa_print_target");
    return (saved as any) || "labels";
  });
  const [selectedPrintTargets, setSelectedPrintTargets] = useState<Array<"labels" | "hallTickets" | "doorNotice" | "dailyDistribution" | "whatsappNotice" | "masterList" | "attendance" | "benchSummary" | "visualSeatingMap" | "marklist">>(() => {
    try {
      const saved = localStorage.getItem("madrasa_selected_print_targets");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return ["labels"];
  });
  const [previewDocView, setPreviewDocView] = useState<string>(() => {
    return localStorage.getItem("madrasa_preview_doc_view") || "all";
  });
  const [selectedPrintHall, setSelectedPrintHall] = useState<string>(() => {
    return localStorage.getItem("madrasa_print_hall") || "All";
  });
  const [selectedPrintClass, setSelectedPrintClass] = useState<string>(() => {
    return localStorage.getItem("madrasa_print_class") || "All";
  });
  const [selectedPrintDivision, setSelectedPrintDivision] = useState<string>(() => {
    return localStorage.getItem("madrasa_print_division") || "All";
  });
  const [selectedPrintShift, setSelectedPrintShift] = useState<"All" | "Shift 1" | "Shift 2" | "Shift 3">(() => {
    return (localStorage.getItem("madrasa_print_shift") as any) || "All";
  });
  const [selectedDistributionDay, setSelectedDistributionDay] = useState<number>(() => {
    const saved = localStorage.getItem("madrasa_print_distribution_day");
    return saved ? Number(saved) : 1;
  });

  // Hall Ticket Print Layout: "2_per_sheet" (2 tickets per A4 page, 50% paper saving) vs "1_per_sheet" (full page)
  const [hallTicketLayout, setHallTicketLayout] = useState<"2_per_sheet" | "1_per_sheet">(() => {
    return (localStorage.getItem("madrasa_hall_ticket_layout") as any) || "2_per_sheet";
  });

  // Mark List Print Orientation: "portrait" (A4 Portrait) vs "landscape" (A4 Landscape)
  const [marklistOrientation, setMarklistOrientation] = useState<"portrait" | "landscape">(() => {
    return (localStorage.getItem("madrasa_marklist_orientation") as any) || "portrait";
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_marklist_orientation", marklistOrientation);
    } catch (e) {}
  }, [marklistOrientation]);


  // Central Workshop Print Job & Manifest Routing State
  const [workshopOrderRouting, setWorkshopOrderRouting] = useState<any | null>(null);
  const [includeOrderCoverPage, setIncludeOrderCoverPage] = useState<boolean>(true);

  // Exam Timetable & Label Settings
  const [showExamTimetableOnLabel, setShowExamTimetableOnLabel] = useState<boolean>(() => {
    const saved = localStorage.getItem("madrasa_print_show_timetable");
    return saved !== null ? saved === "true" : true;
  });
  const [showTimetableModal, setShowTimetableModal] = useState<boolean>(false);
  const [selectedTimetableClass, setSelectedTimetableClass] = useState<string>("Class 5");
  const [centralHubInitialTab, setCentralHubInitialTab] = useState<HubTab>("hub");
  const [centralHubFocusSection, setCentralHubFocusSection] = useState<MadrasaSectionKey | undefined>(undefined);
  const [centralHubFocusNonce, setCentralHubFocusNonce] = useState<number>(0);

  const openCentralHub = useCallback((target?: { tab?: HubTab; section?: MadrasaSectionKey }) => {
    const nextTab: HubTab = target?.tab || (target?.section ? "madrasa" : "hub");
    setCentralHubInitialTab(nextTab);
    setCentralHubFocusSection(target?.section);
    setCentralHubFocusNonce((n) => n + 1);
    sessionStorage.setItem("madrasa_active_view", "central_hub");
    setActiveAppView("central_hub");
    window.history.pushState({}, "", "?view=hub");
  }, []);

  const handleStartFreshMadrasa = useCallback(() => {
    isSwitchingRef.current = true;
    setDemoOptedOut(true);
    setDemoSandboxActive(false);
    setDemoOnboardingDismissed(false);
    setIsDemoMode(false);
    clearDemoRelatedStores();

    const blankDivMap: Record<string, Array<{ id: string; division: string; boys: number; girls: number }>> = {};
    for (let i = 1; i <= 12; i++) {
      blankDivMap[`Class ${i}`] = [{ id: `c${i}-A`, division: "A", boys: 0, girls: 0 }];
    }

    setStudents([]);
    setHalls([]);
    setSeatingResult(null);
    setShiftAllocations({});
    setBatchResults({});
    setMadrasaName("");
    setMadrasaRegNo("");
    setMadrasaPlace("");
    setMadrasaWhatsapp("");
    setActiveExamTerm("quarterly");
    setClassDivisionsMap(blankDivMap);
    const clearedU = saveCentralUsthads([], "default");
    setUsthads(clearedU);
    setNamedTimetables([{ id: "default", name: "Original Timetable", timetable: {} }]);
    setActiveTimetableId("default");
    setActiveMadrasaId("m-default");
    setMadrasas([
      {
        id: "m-default",
        name: "",
        regNo: "",
        place: "",
        whatsapp: "",
        students: [],
        halls: [],
        classShiftMap,
      },
    ]);

    try {
      localStorage.removeItem("madrasa_students");
      localStorage.removeItem("madrasa_halls");
      localStorage.removeItem("madrasa_name");
      localStorage.removeItem("madrasa_reg_no");
      localStorage.removeItem("madrasa_place");
      localStorage.removeItem("madrasa_whatsapp");
      localStorage.removeItem("madrasa_active_exam_term");
      localStorage.removeItem("madrasas_list");
      localStorage.removeItem("madrasa_saved_shift_allocations");
      localStorage.removeItem("madrasa_exam_timetable");
      localStorage.removeItem("madrasa_named_timetables");
      localStorage.removeItem("madrasa_exam_results_v2");
      localStorage.removeItem("madrasa_exam_results_store");
      localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(blankDivMap));
    } catch {}

    setTimeout(() => {
      isSwitchingRef.current = false;
    }, 80);

    openCentralHub({ tab: "madrasa", section: "profile" });
    showToast(
      "✨ ഡെമോ മാറ്റി! ഇപ്പോൾ 01-ൽ നിങ്ങളുടെ മദ്റസയുടെ പേരും വിവരങ്ങളും നൽകി തുടങ്ങാം.",
      "success",
      "സ്വന്തം മദ്റസ സെറ്റപ്പ്"
    );
  }, [classShiftMap, openCentralHub]);
  const [isCreatingNewTimetable, setIsCreatingNewTimetable] = useState<boolean>(false);
  const [newTimetableNameInput, setNewTimetableNameInput] = useState<string>("");
  const [newTimetableStartMode, setNewTimetableStartMode] = useState<"blank" | "copy_current">("blank");

  // --- SEATING MATRIX LOCK & RE-SHUFFLE SAFETY SHIELD ---
  const [isSeatingLocked, setIsSeatingLocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem("madrasa_seating_locked") === "true";
    } catch (e) {
      return false;
    }
  });
  const [showShuffleWarningModal, setShowShuffleWarningModal] = useState<boolean>(false);
  const [autoLockAfterShuffle, setAutoLockAfterShuffle] = useState<boolean>(true);

  // --- DAILY EXAM-DAY SHUFFLING STATE ---
  const [showDailyShufflingModal, setShowDailyShufflingModal] = useState<boolean>(false);
  const [selectedDailyExamDay, setSelectedDailyExamDay] = useState<number>(1);
  const [dailyAllocationStrategy, setDailyAllocationStrategy] = useState<"dispersion" | "standard">("dispersion");
  const [dailyShufflingResult, setDailyShufflingResult] = useState<{ dayNum: number; result: SeatingResult; activeClasses: string[]; studentCount: number } | null>(null);

  // --- BATCH 7-DAY EXAM SEATING GENERATOR STATE ---
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false);
  const [batchStrategy, setBatchStrategy] = useState<"dispersion" | "standard">("dispersion");
  const [batchResults, setBatchResults] = useState<Record<number, SeatingResult>>(() => {
    try {
      const saved = localStorage.getItem("madrasa_batch_seating_results");
      if (saved) return JSON.parse(saved) || {};
    } catch {}
    return {};
  });
  const [seatingMode, setSeatingMode] = useState<"fixed" | "daily_shuffle">(() => {
    try {
      const saved = localStorage.getItem("madrasa_seating_mode");
      if (saved === "daily_shuffle" || saved === "fixed") return saved;
    } catch {}
    return "fixed";
  });
  const [seatingPublished, setSeatingPublished] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("madrasa_seating_published");
      if (saved !== null) return saved === "true";
    } catch {}
    return false;
  });
  const [timetablePublished, setTimetablePublished] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("madrasa_timetable_published");
      if (saved !== null) return saved === "true";
    } catch {}
    return false;
  });

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_batch_seating_results", JSON.stringify(batchResults || {}));
    } catch {}
  }, [batchResults]);

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_seating_mode", seatingMode);
    } catch {}
  }, [seatingMode]);

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_seating_published", String(seatingPublished));
    } catch {}
  }, [seatingPublished]);

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_timetable_published", String(timetablePublished));
    } catch {}
  }, [timetablePublished]);

  const [showRecalculateDropdown, setShowRecalculateDropdown] = useState<boolean>(false);
  const [selectedBatchDay, setSelectedBatchDay] = useState<number>(1);

  const handleBatchGenerateAllDays = () => {
    const results: Record<number, SeatingResult> = {};
    let totalGenerated = 0;
    const allDays = Object.values(classTimetableMap).flatMap((list: any) => (Array.isArray(list) ? list : []).map((item: any) => item.dayNum));
    const maxDay = allDays.length > 0 ? Math.max(...allDays) : 7;
    for (let d = 1; d <= maxDay; d++) {
      const filteredStus = getFilteredStudentsForDay(d);
      if (filteredStus.length > 0) {
        try {
          // Filter halls to those that are not reserved for other shifts or are flexible
          // If mapping exists for this day, only use mapped halls
          const mappedHalls = hallDayMapping[d] || [];
          const allDayHalls = halls.filter(h => !h.reservedShift || h.reservedShift === "None" || h.reservedShift === activeShift);
          const dayHalls = mappedHalls.length > 0 
            ? allDayHalls.filter(h => mappedHalls.includes(h.id))
            : allDayHalls;
          const strategyMode = batchStrategy === "standard" ? "standard_paired" : "full_dispersion";
          const res = runSeatingAllocation(filteredStus, dayHalls, activeShift, variationSeed + d, lang, strategyMode);
          results[d] = res;
          totalGenerated++;
        } catch (e) {
          console.error(`Batch generation error for day ${d}`, e);
        }
      }
    }
    setBatchResults(results);
    setSeatingMode("daily_shuffle");
    setShowBatchModal(false);
    setShowRecalculateDropdown(false);
    const firstGeneratedDay = Object.keys(results).map(Number).sort((a, b) => a - b)[0];
    if (firstGeneratedDay) {
      const firstStudents = getFilteredStudentsForDay(firstGeneratedDay);
      setSelectedBatchDay(firstGeneratedDay);
      setSeatingResult(results[firstGeneratedDay]);
      setDailyShufflingResult({
        dayNum: firstGeneratedDay,
        result: results[firstGeneratedDay],
        activeClasses: Array.from(new Set(firstStudents.map(s => s.classLevel))),
        studentCount: firstStudents.length
      });
    }
    showToast(
      lang === "ml"
        ? `✨ ഇനി ദിവസവും ക്രമീകരിക്കേണ്ടതില്ല! ടൈംടേബിൾ പ്രകാരം ${totalGenerated} ദിവസത്തെയും സീറ്റിംഗ് ഒറ്റയടിക്ക് തയ്യാറാക്കിയിരിക്കുന്നു.`
        : `✨ Done! Scheduled daily changing seating for all ${totalGenerated} exam days at once.`,
      "success",
      lang === "ml" ? "എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് തയ്യാറായി" : "All Exam Days Scheduled"
    );
  };

  // --- 7-DAY EXAM SCHEDULER (QUARTERLY, HALF-YEARLY, ANNUAL) ---
  const [selectedExamTerm, setSelectedExamTerm] = useState<"quarterly" | "half_yearly" | "annual">("half_yearly");
  const [examStartDate, setExamStartDate] = useState<string>("2026-10-24");
  const [skipFridayInExam, setSkipFridayInExam] = useState<boolean>(true);

  const handleToggleSeatingLock = () => {
    const nextLocked = !isSeatingLocked;
    setIsSeatingLocked(nextLocked);
    try {
      localStorage.setItem("madrasa_seating_locked", String(nextLocked));
    } catch (e) {}
    if (currentUser && !isFirestoreWritesPaused()) {
      setDoc(doc(db, "institutions", currentUser.uid, "data", "seating"), {
        isSeatingLocked: nextLocked,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => {
        if (isFirestoreQuotaError(err)) {
          tripFirestoreQuotaCircuitBreaker(err);
        } else {
          console.warn("Firestore lock sync err:", err);
        }
      });
    }
    showToast(
      nextLocked
        ? (lang === "ml"
          ? "🔒 സീറ്റിംഗ് ക്രമീകരണം വിജയകരമായി ലോക്ക് ചെയ്തു! അബദ്ധത്തിൽ ഷഫിൾ ചെയ്യുന്നതോ മാറ്റങ്ങൾ വരുത്തുന്നതോ ഇനി തടയും."
          : "🔒 Seating matrix successfully locked! Accidental reshuffling or changes are now prevented.")
        : (lang === "ml"
          ? "🔓 സീറ്റിംഗ് അൺലോക്ക് ചെയ്തു. ഇനി സീറ്റുകൾ മാറ്റുകയോ ഷഫിൾ ചെയ്യുകയോ ചെയ്യാം."
          : "🔓 Seating matrix unlocked. You can now adjust or reshuffle seats."),
      nextLocked ? "warning" : "info",
      nextLocked ? (lang === "ml" ? "സീറ്റിംഗ് ലോക്കായി" : "Seating Locked") : (lang === "ml" ? "സീറ്റിംഗ് അൺലോക്കായി" : "Seating Unlocked")
    );
  };
  const [namedTimetables, setNamedTimetables] = useState<Array<{ id: string; name: string; isBlank?: boolean; syncedFromBoardId?: string; syncedFromBoardName?: string; syncedFromBoardUpdatedAt?: string; timetable: Record<string, { dayNum: number; dateStr: string; subject: string; timeStr?: string }[]> }>>(() => {
    try {
      const saved = localStorage.getItem("madrasa_named_timetables");
      if (saved) return JSON.parse(saved);
      
      // Migration: Convert old classTimetableMap if it exists
      const oldMapStr = localStorage.getItem("madrasa_exam_timetable");
      if (oldMapStr) {
        return [{ id: "default", name: "Original Timetable", timetable: JSON.parse(oldMapStr) }];
      }
    } catch (e) {
      console.error("Migration error:", e);
    }
    return [{ id: "default", name: "Original Timetable", timetable: {} }];
  });
  const [activeTimetableId, setActiveTimetableId] = useState<string>(() => {
    return localStorage.getItem("madrasa_active_timetable_id") || "default";
  });
  const [editingTimetableId, setEditingTimetableId] = useState<string | null>(null);
  const [editingTimetableName, setEditingTimetableName] = useState("");

  useEffect(() => {
    localStorage.setItem("madrasa_named_timetables", JSON.stringify(namedTimetables));
    localStorage.setItem("madrasa_active_timetable_id", activeTimetableId);
  }, [namedTimetables, activeTimetableId]);

  const activeTimetable = namedTimetables.find(t => t.id === activeTimetableId) || namedTimetables[0];
  const classTimetableMap = activeTimetable ? (activeTimetable.timetable || {}) : {};
  const setClassTimetableMap = (updater: any) => {
    const targetId = activeTimetable ? activeTimetable.id : activeTimetableId;
    const newTimetable = typeof updater === 'function' ? updater(classTimetableMap) : updater;
    setNamedTimetables(prev => {
      if (!prev || prev.length === 0) {
        return [{ id: targetId || "default", name: "Original Timetable", timetable: newTimetable }];
      }
      const matched = prev.some(t => t.id === targetId);
      if (!matched) {
        return prev.map((t, idx) => idx === 0 ? { ...t, timetable: newTimetable } : t);
      }
      return prev.map(t => t.id === targetId ? { ...t, timetable: newTimetable } : t);
    });
  };




  // Official Board Timetable Loader State (SuperAdmin Central Syllabus Integration)
  const [officialBoards, setOfficialBoards] = useState<OfficialBoardTimetable[]>(() => {
    try {
      const cached = localStorage.getItem("madrasa_official_boards_cache");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_OFFICIAL_TIMETABLES;
  });
  const [isLoadingOfficialBoards, setIsLoadingOfficialBoards] = useState<boolean>(false);
  const [isApplyingBoardTimetable, setIsApplyingBoardTimetable] = useState<boolean>(false);
  const [showBoardLoader, setShowBoardLoader] = useState<boolean>(false);
  const [selectedBoardIdToLoad, setSelectedBoardIdToLoad] = useState<string>(() => {
    return DEFAULT_OFFICIAL_TIMETABLES.find(b => b.isDefault)?.id || "ardha_varshika_2026";
  });
  const [boardLoadScope, setBoardLoadScope] = useState<"all_classes" | "current_class_only">("all_classes");
  const [boardCategoryFilter, setBoardCategoryFilter] = useState<"all" | "general" | "school">("general");
  const [editingCustomSubjectIdx, setEditingCustomSubjectIdx] = useState<Record<number, boolean>>({});
  const [timetableNotification, setTimetableNotification] = useState<string | null>(null);
  const [activeBoardMetadata, setActiveBoardMetadata] = useState<{
    boardId?: string;
    boardName?: string;
    boardNameMl?: string;
    term?: string;
    termMl?: string;
    isVerified?: boolean;
    source?: string;
    lastUpdated?: string;
    updatedBy?: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem("madrasa_active_board_metadata");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    const defaultBoard = DEFAULT_OFFICIAL_TIMETABLES.find(b => b.isDefault) || DEFAULT_OFFICIAL_TIMETABLES[0];
    if (defaultBoard) {
      return {
        boardId: defaultBoard.id,
        boardName: defaultBoard.boardName,
        boardNameMl: defaultBoard.boardNameMl,
        term: defaultBoard.term || "quarterly",
        termMl: defaultBoard.termMl || "പാദവാർഷികം",
        isVerified: !!defaultBoard.isVerified,
        source: defaultBoard.source || "superadmin_verified",
        lastUpdated: defaultBoard.lastUpdated || defaultBoard.publishedAt || "2026-07-18",
        updatedBy: defaultBoard.updatedBy || "Super Admin"
      };
    }
    return null;
  });

  // Bench Fix Interactive Confirmation Modal State
  const [benchFixModal, setBenchFixModal] = useState<{
    isOpen: boolean;
    hallId: string;
    hallName: string;
    currentBenches: number;
    totalStudents: number;
    currentMaxDensity: number;
    extraFor4: number;
    extraFor5: number;
    chosenExtra: number;
    mode: "single" | "all";
  } | null>(null);

  // Helper to update official boards catalog WITHOUT silently overwriting user's existing timetable work
  const applyOfficialBoardsList = React.useCallback((boards: OfficialBoardTimetable[], activeBoardIdOverride?: string) => {
    if (!Array.isArray(boards) || boards.length === 0) return;
    setOfficialBoards(boards);
    try {
      localStorage.setItem("madrasa_official_boards_cache", JSON.stringify(boards));
    } catch (e) {}

    const activeBoard =
      (activeBoardIdOverride ? boards.find(b => b.id === activeBoardIdOverride) : undefined) ||
      boards.find(b => b.isDefault) ||
      boards[0];

    if (activeBoard) {
      setSelectedBoardIdToLoad(activeBoard.id);
      const metaToSave = {
        boardId: activeBoard.id,
        boardName: activeBoard.boardName,
        boardNameMl: activeBoard.boardNameMl,
        term: activeBoard.term || "quarterly",
        termMl: activeBoard.termMl || "പാദവാർഷികം",
        isVerified: !!activeBoard.isVerified,
        source: activeBoard.source || (activeBoard.isVerified ? "superadmin_verified" : "crowdsourced"),
        lastUpdated: activeBoard.lastUpdated || activeBoard.publishedAt || new Date().toISOString(),
        updatedBy: activeBoard.updatedBy || "Super Admin"
      };
      setActiveBoardMetadata(metaToSave);
      try {
        localStorage.setItem("madrasa_active_board_metadata", JSON.stringify(metaToSave));
      } catch (e) {}
    }
  }, []);

  // Strictly SuperAdmin-created syllabuses grouped into 2-level Parent Boards -> Child Exam Terms
  const superAdminSyllabuses = React.useMemo(
    () => (officialBoards || []).filter((b) => isSuperAdminSyllabus(b)),
    [officialBoards]
  );

  const superAdminBoardGroups = React.useMemo(
    () => groupSuperAdminBoards(superAdminSyllabuses),
    [superAdminSyllabuses]
  );

  const selectedBoardGroup = React.useMemo(
    () => findBoardGroupBySelection(superAdminBoardGroups, selectedSyllabusId),
    [superAdminBoardGroups, selectedSyllabusId]
  );

  // Auto-select SKIMVB General Madrasa as the default syllabus board when none is chosen
  React.useEffect(() => {
    if (superAdminBoardGroups.length === 0) return;
    if (selectedSyllabusId && findBoardGroupBySelection(superAdminBoardGroups, selectedSyllabusId)) {
      return;
    }
    const defaultGroup = findDefaultSkimvbGeneralBoardGroup(superAdminBoardGroups);
    if (!defaultGroup) return;
    const label = defaultGroup.boardNameMl || defaultGroup.boardName;
    setSelectedSyllabusId(defaultGroup.groupId);
    setSelectedSyllabusName(label);
    try {
      localStorage.setItem("madrasa_selected_syllabus_id", defaultGroup.groupId);
      localStorage.setItem("madrasa_selected_syllabus_name", label);
    } catch {}
  }, [superAdminBoardGroups, selectedSyllabusId]);

  const selectedSyllabusBoard = React.useMemo(
    () => selectedBoardGroup?.latestTerm || null,
    [selectedBoardGroup]
  );

  const effectiveSelectedSyllabusName =
    selectedBoardGroup?.boardNameMl ||
    selectedBoardGroup?.boardName ||
    selectedSyllabusName ||
    "";

  // Smart Timetable Health Analysis across ALL Exam Terms of the selected SuperAdmin Board
  const activeTimetableHealth = React.useMemo(
    () => analyzeTimetableHealth(classTimetableMap, activeTimetable, selectedBoardGroup?.terms || null),
    [classTimetableMap, activeTimetable, selectedBoardGroup]
  );

  // Explicit Permission-First SuperAdmin Syllabus -> Timetable Applier
  const handleApplySuperAdminSyllabusToTimetable = React.useCallback(
    (boardId: string, mode: "new_timetable" | "overwrite_current") => {
      const board = superAdminSyllabuses.find((b) => b.id === boardId);
      if (!board || !board.classes || typeof board.classes !== "object") return;

      const builtMap: Record<string, { dayNum: number; dateStr: string; subject: string; timeStr?: string }[]> = {};
      Object.entries(board.classes).forEach(([clKey, subjs]) => {
        if (Array.isArray(subjs) && subjs.length > 0) {
          const mapped = subjs.filter(Boolean).map((s: any, idx: number) => ({
            dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
            dateStr: (s && typeof s === "object" && s.dateStr) ? formatDateWithDay(s.dateStr) : `Day ${idx + 1}`,
            subject: (s && typeof s === "object" && s.subject) || "",
            timeStr: (s && typeof s === "object" && s.timeStr) || "06:30 AM - 08:30 AM",
          }));
          builtMap[clKey] = mapped;
          const norm = normalizeClassKey(clKey);
          if (norm) builtMap[norm] = mapped;
          const numMatch = clKey.match(/\d+/);
          if (numMatch) {
            const num = numMatch[0];
            builtMap[num] = mapped;
            builtMap[`Class ${num}`] = mapped;
            builtMap[`ക്ലാസ് ${num}`] = mapped;
            builtMap[`std ${num}`] = mapped;
          }
        }
      });

      const boardLabel = board.boardNameMl || board.boardName;
      const boardUpdatedAt = board.lastUpdated || board.publishedAt || new Date().toISOString();

      if (mode === "new_timetable") {
        const newId = `tt_${Date.now()}`;
        const newEntry = {
          id: newId,
          name: board.termMl ? `${boardLabel} (${board.termMl})` : boardLabel,
          isBlank: false,
          syncedFromBoardId: board.id,
          syncedFromBoardName: boardLabel,
          syncedFromBoardUpdatedAt: boardUpdatedAt,
          timetable: builtMap,
        };
        setNamedTimetables((prev) => [...prev, newEntry]);
        setActiveTimetableId(newId);
      } else {
        const targetId = activeTimetable ? activeTimetable.id : activeTimetableId;
        setNamedTimetables((prev) =>
          prev.map((t) =>
            t.id === targetId
              ? {
                  ...t,
                  isBlank: false,
                  syncedFromBoardId: board.id,
                  syncedFromBoardName: boardLabel,
                  syncedFromBoardUpdatedAt: boardUpdatedAt,
                  timetable: builtMap,
                }
              : t
          )
        );
      }

      try {
        localStorage.setItem("madrasa_exam_timetable", JSON.stringify(builtMap));
      } catch (e) {}
    },
    [superAdminSyllabuses, activeTimetable, activeTimetableId]
  );

  // Function to fetch official board timetables: prioritizes Zero-Cost Server API & LocalStorage before falling back to Firestore
  const fetchOfficialTimetables = async (forceFirestoreFallback: boolean = false) => {
    setIsLoadingOfficialBoards(true);
    try {
      let serverBoards: OfficialBoardTimetable[] = [];
      let serverResponded = false;
      let cloudBoards: OfficialBoardTimetable[] = [];
      let cloudActiveId: string | undefined;
      let cloudUpdatedAt = 0;

      // 1. Try Zero-Cost Server API first (0 Firestore reads) with cold-start retry
      try {
        const res = await fetchWithWakeupRetry("/api/official-timetables");
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.timetables)) {
            serverResponded = true;
            serverBoards = data.timetables;
          }
        }
      } catch (err) {
        console.warn("Server API fetch for official timetables failed", err);
      }

      // 2. Check localStorage cache (0 Firestore reads)
      let localBoards: OfficialBoardTimetable[] = [];
      try {
        const cached = localStorage.getItem("madrasa_official_boards_cache");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) localBoards = parsed;
        }
      } catch (e) {}

      // 3. Check Firestore if Server API is empty, LocalCache is empty, or explicitly forced
      if (serverBoards.length === 0 || forceFirestoreFallback) {
        try {
          const docRef = doc(db, "system_settings", "official_timetables");
          const snap = await getDoc(docRef);
          if (snap.exists() && Array.isArray(snap.data()?.timetables)) {
            cloudBoards = snap.data().timetables;
            cloudActiveId = snap.data().activeBoardId;
            cloudUpdatedAt = new Date(snap.data().updatedAt || 0).getTime() || 0;
          }
        } catch (fsErr) {
          console.warn("Firestore official timetables fetch failed", fsErr);
        }
      }

      // If Server cleanly returned [] AND Cloud is also [] (or has an empty state), do NOT resurrect stale localStorage cache
      if (serverResponded && serverBoards.length === 0 && cloudBoards.length === 0) {
        setOfficialBoards([]);
        try {
          localStorage.setItem("madrasa_official_boards_cache", "[]");
          localStorage.removeItem("madrasa_active_board_metadata");
        } catch (e) {}
        setActiveBoardMetadata(null);
        return;
      }

      const getMaxTime = (list: OfficialBoardTimetable[]) => {
        if (!Array.isArray(list) || list.length === 0) return 0;
        return Math.max(...list.map(b => new Date(b.lastUpdated || b.publishedAt || 0).getTime() || 0));
      };

      const candidates = [
        { list: serverBoards, time: getMaxTime(serverBoards), activeId: undefined },
        { list: cloudBoards, time: Math.max(getMaxTime(cloudBoards), cloudUpdatedAt), activeId: cloudActiveId },
        ...(serverResponded ? [] : [{ list: localBoards, time: getMaxTime(localBoards), activeId: undefined }])
      ].filter(c => c.list.length > 0);

      if (candidates.length > 0) {
        candidates.sort((a, b) => b.time - a.time);
        const winner = candidates[0];
        applyOfficialBoardsList(winner.list, winner.activeId);
      }
    } catch (err) {
      console.warn("Failed to load official timetables from server or cloud:", err);
    } finally {
      setIsLoadingOfficialBoards(false);
    }
  };

  // Safe handler to load official timetable onto local madrasa workspace
  const handleApplyOfficialTimetable = async (boardId: string, scope: "all_classes" | "current_class_only") => {
    setIsApplyingBoardTimetable(true);
    // Smooth loading animation delay
    await new Promise(r => setTimeout(r, 650));
    try {
      const board = officialBoards.find(b => b.id === boardId) || officialBoards.find(b => b.isDefault) || officialBoards[0];
      if (!board || !board.classes || typeof board.classes !== "object") {
        showToast(lang === "ml" ? "തിരഞ്ഞെടുത്ത ബോർഡ് ടൈംടേബിൾ ശൂന്യമാണ്." : "Selected board timetable is empty or invalid.", "error");
        return;
      }

    const updated = { ...(classTimetableMap || {}) };

    if (scope === "all_classes") {
      // Overwrite all classes present in the board schedule
      Object.entries(board.classes).forEach(([clsKey, subjects]) => {
        if (Array.isArray(subjects) && subjects.length > 0) {
          const mapped = subjects.filter(Boolean).map((s: any, idx: number) => ({
            dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
            dateStr: (s && typeof s === "object" && s.dateStr) ? formatDateWithDay(s.dateStr) : `Day ${idx + 1}`,
            subject: (s && typeof s === "object" && s.subject) || ""
          }));
          updated[clsKey] = mapped;
          const norm = normalizeClassKey(clsKey);
          if (norm) updated[norm] = mapped;
          const numMatch = clsKey.match(/\d+/);
          if (numMatch) {
            const num = numMatch[0];
            updated[num] = mapped;
            updated[`Class ${num}`] = mapped;
            updated[`ക്ലാസ് ${num}`] = mapped;
            updated[`std ${num}`] = mapped;
          }
        }
      });
      // Also ensure standard Class 1 to 12 get mapped
      for (let i = 1; i <= 12; i++) {
        const clName = `Class ${i}`;
        const numStr = String(i);
        const subjs = board.classes[clName] || board.classes[numStr];
        if (subjs && Array.isArray(subjs) && subjs.length > 0) {
          const mapped = subjs.filter(Boolean).map((s: any, idx: number) => ({
            dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
            dateStr: (s && typeof s === "object" && s.dateStr) ? formatDateWithDay(s.dateStr) : `Day ${idx + 1}`,
            subject: (s && typeof s === "object" && s.subject) || ""
          }));
          updated[clName] = mapped;
          updated[numStr] = mapped;
        }
      }
      setTimetableNotification(
        lang === "ml"
          ? `✓ ${board.boardNameMl || board.boardName} ടൈംടേബിൾ എല്ലാ ക്ലാസ്സുകളിലേക്കും വിജയകരമായി ലോഡ് ചെയ്തു!`
          : `✓ Successfully loaded official timetable from "${board.boardName}" for ALL classes!`
      );
    } else {
      // Apply only to selectedTimetableClass
      const norm = normalizeClassKey(selectedTimetableClass);
      const plainNum = selectedTimetableClass.replace(/\D/g, "");
      const classSubjects = board.classes[selectedTimetableClass] 
        || (plainNum ? board.classes[`Class ${plainNum}`] : undefined)
        || (plainNum ? board.classes[plainNum] : undefined)
        || board.classes[norm];
      if (!classSubjects || !Array.isArray(classSubjects) || classSubjects.length === 0) {
        showToast(`No official subjects found for ${selectedTimetableClass} in ${board.boardName}.`, "error");
        return;
      }
      const mapped = classSubjects.filter(Boolean).map((s: any, idx: number) => ({
        dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
        dateStr: (s && typeof s === "object" && s.dateStr) ? formatDateWithDay(s.dateStr) : `Day ${idx + 1}`,
        subject: (s && typeof s === "object" && s.subject) || ""
      }));
      updated[selectedTimetableClass] = mapped;
      if (norm !== selectedTimetableClass) {
        updated[norm] = mapped;
      }
      if (plainNum) {
        updated[plainNum] = mapped;
        updated[`Class ${plainNum}`] = mapped;
      }
      setTimetableNotification(
        lang === "ml"
          ? `✓ ${selectedTimetableClass}-ലേക്കുള്ള ടൈംടേബിൾ (${board.boardName}) വിജയകരമായി ലോഡ് ചെയ്തു!`
          : `✓ Successfully loaded official timetable for ${selectedTimetableClass} from "${board.boardName}"!`
      );
    }

    setClassTimetableMap(updated);
    const metaToSave = {
      boardId: board.id,
      boardName: board.boardName,
      boardNameMl: board.boardNameMl,
      term: board.term || "quarterly",
      termMl: board.termMl || "പാദവാർഷികം",
      isVerified: !!board.isVerified,
      source: board.source || (board.isVerified ? "superadmin_verified" : "crowdsourced"),
      lastUpdated: board.lastUpdated || board.publishedAt || new Date().toISOString(),
      updatedBy: board.updatedBy || (board.isVerified ? "Super Admin" : "Crowdsourced")
    };
    setActiveBoardMetadata(metaToSave);
    try {
      localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
      localStorage.setItem("madrasa_active_board_metadata", JSON.stringify(metaToSave));
    } catch (e) {}

    setShowBoardLoader(false);
    setTimeout(() => setTimetableNotification(null), 6000);
    } finally {
      setIsApplyingBoardTimetable(false);
    }
  };

  // 7-Day Unified Exam Slot Generator (skips Friday, assigns subjects from official syllabus)
  const handleAutoSlot7Days = (targetScope: "current_class" | "all_classes") => {
    const slots = compute7DayExamSlots(examStartDate, skipFridayInExam);
    const validExamDays = slots.filter(s => !s.isHoliday && s.dayNumber > 0);
    if (validExamDays.length === 0) {
      showToast(
        lang === "ml" ? "സാധുവായ തീയതി നൽകുക." : "Please select a valid start date.",
        "warning"
      );
      return;
    }

    const updated = { ...classTimetableMap };
    const classesToProcess = targetScope === "all_classes"
      ? Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)
      : [selectedTimetableClass];

    classesToProcess.forEach(cName => {
      const syllabus = getSubjectsForClass(cName);
      const mappedEntries = validExamDays.map((slot, idx) => {
        const subjObj = syllabus[idx];
        const subjName = subjObj
          ? (subjObj.nameMl)
          : `Day ${slot.dayNumber} Exam`;
        return {
          dayNum: slot.dayNumber,
          dateStr: formatDateWithDay(slot.dateStr),
          subject: subjName,
          timeStr: "06:30 AM - 08:30 AM"
        };
      });

      updated[cName] = mappedEntries;
      const norm = normalizeClassKey(cName);
      if (norm) updated[norm] = mappedEntries;
      const num = cName.replace(/\D/g, "");
      if (num) {
        updated[num] = mappedEntries;
        updated[`Class ${num}`] = mappedEntries;
        updated[`ക്ലാസ് ${num}`] = mappedEntries;
      }
    });

    setClassTimetableMap(updated);
    try {
      localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
    } catch (e) {}

    const termLabel = selectedExamTerm === "quarterly"
      ? (lang === "ml" ? "പാദവാർഷിക" : "Quarterly")
      : (selectedExamTerm === "half_yearly"
        ? (lang === "ml" ? "അർദ്ധവാർഷിക" : "Half-Yearly")
        : (lang === "ml" ? "വാർഷിക" : "Annual"));

    showToast(
      targetScope === "all_classes"
        ? (lang === "ml"
          ? `✓ 1 മുതൽ 12 വരെയുള്ള മുഴുവൻ ക്ലാസുകളിലേക്കും ${termLabel} പരീക്ഷാ തീയതികൾ 7 ദിവസങ്ങളിലായി വിജയകരമായി ക്രമീകരിച്ചു! (വെള്ളിയാഴ്ച അവധി ഒഴിവാക്കി 🕌)`
          : `✓ Applied 7-day ${termLabel} exam schedule to ALL classes (1-12) successfully! (Friday skipped 🕌)`)
        : (lang === "ml"
          ? `✓ ${selectedTimetableClass}-ലേക്ക് ${termLabel} പരീക്ഷാ തീയതികൾ 7 ദിവസങ്ങളിലായി ക്രമീകരിച്ചു!`
          : `✓ Successfully arranged 7-day ${termLabel} exam schedule for ${selectedTimetableClass}!`),
      "success",
      lang === "ml" ? "7-ദിന ടൈംടേബിൾ തയ്യാറായി" : "7-Day Schedule Ready"
    );
  };

  // Copy success states
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // State for Exam Shifts: 1, 2, or 3 (Default 1)
  const [shiftsCount, setShiftsCount] = useState<1 | 2 | 3>(() => {
    const savedCount = localStorage.getItem("madrasa_shifts_count");
    if (savedCount) return Number(savedCount) as 1 | 2 | 3;
    const saved = localStorage.getItem("madrasa_shifts_mode");
    if (saved === "two") return 2;
    if (saved === "three") return 3;
    return 1;
  });

  const shiftsMode: "single" | "two" | "three" = shiftsCount === 1 ? "single" : (shiftsCount === 2 ? "two" : "three");
  const setShiftsMode = (mode: "single" | "two" | "three") => {
    if (mode === "single") setShiftsCount(1);
    else if (mode === "two") setShiftsCount(2);
    else if (mode === "three") setShiftsCount(3);
  };
  const [showShiftConfigPanel, setShowShiftConfigPanel] = useState<boolean>(false);

  // A4 Preview Viewer States (Zoom, Full-view, Responsive Auto-Fit, Fullscreen Modal)
  const [previewZoom, setPreviewZoom] = useState<number>(100);
  const [previewExpandFull, setPreviewExpandFull] = useState<boolean>(false);
  const [previewFitMode, setPreviewFitMode] = useState<"auto" | "fitPage" | "100" | "custom">("auto");
  const [showFullscreenPreview, setShowFullscreenPreview] = useState<boolean>(false);
  const previewContainerRef = React.useRef<HTMLDivElement>(null);
  const paperContentRef = React.useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(800);
  const [paperContentHeight, setPaperContentHeight] = useState<number>(1123);

  // ResizeObserver for preview container to auto-fit smoothly on any screen
  useEffect(() => {
    if (!previewContainerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(previewContainerRef.current);
    return () => observer.disconnect();
  }, [activeTab]);

  // ResizeObserver for paper content height to maintain seamless visual scaling without ghost gaps
  useEffect(() => {
    if (!paperContentRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.height > 0) {
          setPaperContentHeight(entry.contentRect.height);
        }
      }
    });
    observer.observe(paperContentRef.current);
    return () => observer.disconnect();
  }, [printTarget, selectedPrintTargets, previewDocView, selectedPrintHall, activeTab, shiftsMode, activeShift, selectedPrintShift]);

  // State for searching/filtering registered Madrasas
  const [madrasaSearchQuery, setMadrasaSearchQuery] = useState("");

  const filteredMadrasas = React.useMemo(() => {
    const q = madrasaSearchQuery.toLowerCase().trim();
    const list = q ? madrasas.filter(m => 
      m.name.toLowerCase().includes(q) ||
      (m.regNo && m.regNo.toLowerCase().includes(q)) ||
      (m.place && m.place.toLowerCase().includes(q))
    ) : madrasas;
    
    // Ensure active madrasa is always present in dropdown options so value selection doesn't break
    if (activeMadrasaId && !list.some(m => m.id === activeMadrasaId)) {
      const activeObj = madrasas.find(m => m.id === activeMadrasaId);
      if (activeObj) {
        return [activeObj, ...list];
      }
    }
    return list;
  }, [madrasas, madrasaSearchQuery, activeMadrasaId]);

  // State for Editing Hall
  const [editingHallId, setEditingHallId] = useState<string | null>(null);
  const [inlineEditingHallId, setInlineEditingHallId] = useState<string | null>(null);
  const [inlineEditHallData, setInlineEditHallData] = useState<ExamHall | null>(null);
  const [quickHallMode, setQuickHallMode] = useState<"assistant" | "custom">("assistant");
  const [quickHallsCount, setQuickHallsCount] = useState<number>(3);
  const [quickHallBenchesMap, setQuickHallBenchesMap] = useState<Record<number, number>>({ 1: 12, 2: 10, 3: 15, 4: 12, 5: 10, 6: 12 });
  const [quickHallGenderMap, setQuickHallGenderMap] = useState<Record<number, "None" | "Male" | "Female">>({});
  const [quickHallNamesMap, setQuickHallNamesMap] = useState<Record<number, string>>({});
  const [quickCapacityPerBench, setQuickCapacityPerBench] = useState<number>(0); // 0 = Auto (Dynamic)
  const [quickHallSuccessMsg, setQuickHallSuccessMsg] = useState<string | null>(null);

  // State for Accordion/Expansion in Halls Management (Prevents accidental edits on already-configured halls)
  const [expandedHallIds, setExpandedHallIds] = useState<string[]>([]);
  const isHallExpanded = (hallId: string) => expandedHallIds.includes(hallId);
  const toggleHallExpanded = (hallId: string) => {
    setExpandedHallIds(prev =>
      prev.includes(hallId) ? prev.filter(id => id !== hallId) : [...prev, hallId]
    );
  };
  const expandAllHalls = () => {
    setExpandedHallIds(halls.map(h => h.id));
  };
  const collapseAllHalls = () => {
    setExpandedHallIds([]);
  };

  // States for Custom Label Dimensions (Default: Custom Sticker Print v2 2x6 as per screenshot)
  const [pageWidth, setPageWidth] = useState<number>(() => {
    const saved = localStorage.getItem("label_page_width");
    return saved ? Number(saved) : 21.0;
  });
  const [pageHeight, setPageHeight] = useState<number>(() => {
    const saved = localStorage.getItem("label_page_height");
    return saved ? Number(saved) : 29.7;
  });
  const [labelHeight, setLabelHeight] = useState<number>(() => {
    const saved = localStorage.getItem("label_height");
    return saved ? Number(saved) : 4.4;
  });
  const [labelWidth, setLabelWidth] = useState<number>(() => {
    const saved = localStorage.getItem("label_width");
    return saved ? Number(saved) : 9.95;
  });
  const [topMargin, setTopMargin] = useState<number>(() => {
    const saved = localStorage.getItem("label_top_margin");
    return saved ? Number(saved) : 0.9;
  });
  const [sideMargin, setSideMargin] = useState<number>(() => {
    const saved = localStorage.getItem("label_side_margin");
    return saved ? Number(saved) : 0.4;
  });
  const [verticalPitch, setVerticalPitch] = useState<number>(() => {
    const saved = localStorage.getItem("label_vertical_pitch");
    return saved ? Number(saved) : 4.7;
  });
  const [horizontalPitch, setHorizontalPitch] = useState<number>(() => {
    const saved = localStorage.getItem("label_horizontal_pitch");
    return saved ? Number(saved) : 10.25;
  });
  const [labelCols, setLabelCols] = useState<number>(() => {
    const saved = localStorage.getItem("label_cols");
    return saved ? Number(saved) : 2;
  });
  const [labelRows, setLabelRows] = useState<number>(() => {
    const saved = localStorage.getItem("label_rows");
    return saved ? Number(saved) : 6;
  });
  const [labelPreset, setLabelPreset] = useState<"12_per_page" | "8_per_page" | "10_per_page" | "14_per_page" | "16_per_page" | "24_per_page" | "custom">(() => {
    const saved = localStorage.getItem("madrasa_label_preset");
    return (saved as any) || "12_per_page";
  });
  const [stickerBorderStyle, setStickerBorderStyle] = useState<"dashed" | "solid" | "none">(() => {
    const saved = localStorage.getItem("madrasa_sticker_border_style");
    return (saved as any) || "dashed";
  });
  const [startStickerSlot, setStartStickerSlot] = useState<number>(() => {
    const saved = localStorage.getItem("madrasa_start_sticker_slot");
    return saved ? Number(saved) : 1;
  });
  const [isWorkflowBannerCollapsed, setIsWorkflowBannerCollapsed] = useState(false);
  const [seatingMatrixViewMode, setSeatingMatrixViewMode] = useState<"halls" | "classes">("halls");
  const [deskLabelMode, setDeskLabelMode] = useState<"individual" | "bench_master">(() => {
    const saved = localStorage.getItem("madrasa_desk_label_mode");
    return (saved === "bench_master" || saved === "individual") ? saved : "individual";
  });

  const [benchNumberStyle, setBenchNumberStyle] = useState<"rotated_white" | "upright_white" | "dark">(() => {
    try {
      const saved = localStorage.getItem("madrasa_bench_number_style");
      if (saved === "rotated_white" || saved === "upright_white" || saved === "dark") return saved;
    } catch (e) {}
    return "rotated_white";
  });

  const [benchMasterPrintSubMode, setBenchMasterPrintSubMode] = useState<"shift" | "multiday">((): "shift" | "multiday" => {
    try {
      const saved = localStorage.getItem("madrasa_bench_master_sub_mode");
      if (saved === "shift" || saved === "multiday") return saved;
    } catch (e) {}
    return "multiday";
  });

  const [individualPrintSubMode, setIndividualPrintSubMode] = useState<"student_per_day" | "seat_multiday">((): "student_per_day" | "seat_multiday" => {
    try {
      const saved = localStorage.getItem("madrasa_individual_sub_mode");
      if (saved === "student_per_day" || saved === "seat_multiday") return saved;
    } catch (e) {}
    return "seat_multiday";
  });

  useEffect(() => {
    localStorage.setItem("madrasa_desk_label_mode", deskLabelMode);
  }, [deskLabelMode]);

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_bench_number_style", benchNumberStyle);
    } catch (e) {}
  }, [benchNumberStyle]);

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_bench_master_sub_mode", benchMasterPrintSubMode);
    } catch (e) {}
  }, [benchMasterPrintSubMode]);

  useEffect(() => {
    try {
      localStorage.setItem("madrasa_individual_sub_mode", individualPrintSubMode);
    } catch (e) {}
  }, [individualPrintSubMode]);

  // Attendance Sheet configuration states
  const [attendanceType, setAttendanceType] = useState<"standard" | "multiDay">(() => {
    const saved = localStorage.getItem("madrasa_attendance_type");
    return (saved as any) || "multiDay";
  });
  const [attendanceDays, setAttendanceDays] = useState<number>(() => {
    const saved = localStorage.getItem("madrasa_attendance_days");
    return saved ? Number(saved) : 7;
  });
  const [attendanceGroupBy, setAttendanceGroupBy] = useState<"classPageBreak" | "classMaster" | "classContinuous" | "none" | "class">(() => {
    const saved = localStorage.getItem("madrasa_attendance_group_by");
    return (saved as any) || "classPageBreak";
  });

  // STUDENT INPUT MODES: "name" (Line-by-Line Names) vs "csv" (Samastha CSV & 17-Field Excel Smart Import)
  const [studentEntryMode, setStudentEntryMode] = useState<"name" | "csv">(() => {
    const saved = localStorage.getItem("madrasa_student_entry_mode");
    return saved === "csv" ? "csv" : "name";
  });
  const [rollPatternMode, setRollPatternMode] = useState<"numeric" | "classPrefixed" | "admOnly">(() => {
    const saved = localStorage.getItem("madrasa_roll_pattern_mode");
    if (saved === "numeric" || saved === "classPrefixed" || saved === "admOnly") {
      return saved;
    }
    return "classPrefixed"; // Default: Class & Division prefix with Roll No (5A-B01, 5A-G01)
  });
  const handleSetRollPatternMode = (mode: "numeric" | "classPrefixed" | "admOnly") => {
    setRollPatternMode(mode);
    try {
      localStorage.setItem("madrasa_roll_pattern_mode", mode);
    } catch (e) {}
  };
  const [classDivisionsMap, setClassDivisionsMap] = useState<Record<string, Array<{ id: string; division: string; boys: number; girls: number }>>>(() => {
    const saved = localStorage.getItem("madrasa_class_divisions_map");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (e) {}
    }
    const initial: Record<string, Array<{ id: string; division: string; boys: number; girls: number }>> = {};
    for (let i = 1; i <= 12; i++) {
      initial[`Class ${i}`] = [
        { id: `c${i}-A`, division: "A", boys: 0, girls: 0 }
      ];
    }
    return initial;
  });
  const [countGenSuccessMsg, setCountGenSuccessMsg] = useState<string | null>(null);
  const [isStrengthPanelExpanded, setIsStrengthPanelExpanded] = useState<boolean>(true);

  const autoSyncArmedForUidRef = useRef<string | null>(null);
  const portalSnapArmedForUidRef = useRef<string | null>(null);

  // Smart Hybrid Auto-Sync: Instant Local + 6s Debounced Cloud Sync (skips blind initial hydration echo)
  useEffect(() => {
    if (!currentUser?.uid || !isCloudInitialLoaded) {
      autoSyncArmedForUidRef.current = null;
      return;
    }
    if (isApplyingRemoteSnapshotRef.current) return;
    if (autoSyncArmedForUidRef.current !== currentUser.uid) {
      autoSyncArmedForUidRef.current = currentUser.uid;
      try {
        const snapPayload = buildWorkspaceSnapshotRef.current();
        const fpKey = `examMaster_fp_${currentUser.uid}`;
        if (!localStorage.getItem(fpKey)) {
          localStorage.setItem(fpKey, computeFastDigest(JSON.stringify(snapPayload)));
        }
        if (existingModularDocsRef.current.uid === currentUser.uid) {
          const modMap = splitWorkspaceIntoModules(snapPayload);
          WORKSPACE_MODULES.forEach((modName) => {
            if (!existingModularDocsRef.current.docs[modName]) return;
            const modFpKey = `examMaster_mod_fp_${currentUser.uid}_${modName}`;
            const modOkKey = `examMaster_mod_ok_${currentUser.uid}_${modName}`;
            if (!localStorage.getItem(modFpKey)) {
              localStorage.setItem(modFpKey, computeFastDigest(JSON.stringify(modMap[modName])));
              localStorage.setItem(modOkKey, "1");
            }
          });
        }
        if (instSnapExistsForUidRef.current === currentUser.uid) {
          const instFpKey = `inst_profile_fp_${currentUser.uid}`;
          if (!localStorage.getItem(instFpKey)) {
            const instDigest = computeFastDigest(
              JSON.stringify(
                stripUndefinedDeep({
                  name: madrasaName,
                  regNo: madrasaRegNo,
                  place: madrasaPlace,
                  phone: madrasaWhatsapp,
                })
              )
            );
            localStorage.setItem(instFpKey, instDigest);
          }
        }
      } catch {}
      return;
    }
    setIsSyncPending(true);
    const timer = setTimeout(() => {
      syncToCloudRef.current(false);
    }, 6000);
    return () => clearTimeout(timer);
  }, [
    currentUser?.uid,
    isCloudInitialLoaded,
    students,
    usthads,
    deletedStudentIds,
    halls,
    madrasaName,
    madrasaRegNo,
    madrasaPlace,
    madrasaWhatsapp,
    academicYear,
    activeExamTerm,
    autoCalculateMeeladCategory,
    classDivisionsMap,
    classShiftMap,
    shiftsCount,
    shiftAllocations,
    isSeatingLocked,
    attendanceDays,
    classTimetableMap,
    namedTimetables,
    activeTimetableId,
    selectedSyllabusId,
    selectedSyllabusName,
    hallTicketInstructions,
    classSignatureLabel,
    headSignatureLabel,
    signatureLabelsCustomized,
  ]);

  // Tab-Close / App-Switch Immediate Flush + Offline Auto-Retry Queue
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if ((isSyncPendingRef.current || offlineSyncQueuedRef.current) && !isFirestoreWritesPaused()) {
        syncToCloudRef.current(false);
      }
      if (sadarPortalSyncPendingRef.current) {
        void pushSadarUsthadPortalSnapshotRef.current();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleFlushIfPending = () => {
      if ((isSyncPendingRef.current || offlineSyncQueuedRef.current) && !isFirestoreWritesPaused()) {
        syncToCloudRef.current(false);
      }
      if (sadarPortalSyncPendingRef.current) {
        void pushSadarUsthadPortalSnapshotRef.current();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        handleFlushIfPending();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("pagehide", handleFlushIfPending);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("pagehide", handleFlushIfPending);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const showToastRef = useRef<(message: string, type?: "success" | "info" | "warning" | "error", title?: string) => void>(() => {});

  const SADAR_SYNC_BACKOFF_MS = [4_000, 15_000, 60_000, 300_000]; // 4s, 15s, 60s, 5 min (max 4 retries)

  // Two-Way Real-Time Bridge: Push Sadar Snapshot & Merge External Usthad / Parent Patches Automatically
  const pushSadarUsthadPortalSnapshot = useCallback(async (overrides?: {
    studentPinSource?: StudentPinSourceType;
    siblingSecurityMode?: SiblingSecurityMode;
    seatingPublished?: boolean;
    timetablePublished?: boolean;
    forceFirestore?: boolean;
    serverOnly?: boolean;
    tarbiyahStore?: TarbiyahV2Store;
    isManual?: boolean;
  }): Promise<boolean> => {
    if (overrides?.isManual) {
      if (sadarSyncRetryTimerRef.current) {
        clearTimeout(sadarSyncRetryTimerRef.current);
        sadarSyncRetryTimerRef.current = null;
      }
      sadarSyncRetryCountRef.current = 0;
    }
    if (!currentUser?.uid || currentUser.uid.startsWith("demo_") || currentUser.uid.startsWith("superadmin_")) return true;
    if (
      typeof window !== "undefined" &&
      (window.location.search.includes("view=usthad") ||
        window.location.search.includes("portal=usthad") ||
        window.location.search.includes("view=parent-portal") ||
        window.location.search.includes("portal=parent"))
    ) return true;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSadarPortalSyncPending(true);
      setSadarSyncErrorMessage("ഇന്റർനെറ്റ് കണക്ഷൻ ലഭ്യമല്ല [server-unreachable]");
      setSadarSyncErrorCode("server-unreachable");
      return false;
    }

    const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
    const localRes = getLocalMadrasaResults(rmKey, activeTimetableId);
    const activeTermRes = getLocalMadrasaResults(rmKey, activeTimetableId, activeExamTerm);
    const snapshotResultsByTerm: Record<string, any> = {
      ...(localRes?.resultsByTerm || {}),
      ...(activeTermRes?.resultsByTerm || {}),
    };
    const localTermKey = localRes?.term || "quarterly";
    const existingTermSnap = snapshotResultsByTerm[localTermKey] || {};
    const termPublished =
      existingTermSnap.isPublishedToParents ??
      localRes?.settings?.publishedTerms?.[localTermKey as ExamTermType] ??
      localRes?.isPubliclyPublished ??
      false;
    snapshotResultsByTerm[localTermKey] = {
      examTitle: localRes?.examTitle,
      classes: localRes?.classes || {},
      classSubmissions: localRes?.classSubmissions || {},
      isPublishedToParents: Boolean(termPublished),
      publishedAt: existingTermSnap.publishedAt || localRes?.publishedAt,
      updatedAt: localRes?.updatedAt || new Date().toISOString(),
    };
    const tarMadrasaKey = normalizeTarbiyahMadrasaId(madrasaRegNo, madrasaName, "default");
    let tarStore = overrides?.tarbiyahStore || loadTarbiyahV2Store(tarMadrasaKey);
    if (tarStore.cycles.length === 0 && db && auth?.currentUser?.uid) {
      const hydrateFlag = `tarbiyah_fs_hydrated_${currentUser.uid}`;
      let alreadyTried = false;
      try {
        alreadyTried = sessionStorage.getItem(hydrateFlag) === "1";
      } catch {}
      if (!alreadyTried) {
        try {
          sessionStorage.setItem(hydrateFlag, "1");
        } catch {}
        try {
          const snapRes = await fetchModularPortalSnapshotFromFirestore(db, currentUser.uid, ["tarbiyah"]);
          const snapData = snapRes?.data;
          if (snapData) {
            const rawList = Array.isArray(snapData?.tarbiyahCyclesList) ? snapData.tarbiyahCyclesList : [];
            const deletedSet = new Set(tarStore.deletedIds || []);
            const v2Cycles: TarbiyahCycle[] = rawList.filter(
              (c: any): c is TarbiyahCycle =>
                Boolean(c && c.id && c.schemaVersion === 2 && !deletedSet.has(c.id))
            );
            if (v2Cycles.length === 0 && snapData?.tarbiyahCycle?.id && snapData.tarbiyahCycle.schemaVersion === 2 && !deletedSet.has(snapData.tarbiyahCycle.id)) {
              v2Cycles.push(snapData.tarbiyahCycle as TarbiyahCycle);
            }
            if (v2Cycles.length > 0) {
              tarStore = saveTarbiyahV2StoreLocally(tarMadrasaKey, {
                schemaVersion: 2,
                activeCycleId: v2Cycles[0].id,
                cycles: v2Cycles,
                deletedIds: tarStore.deletedIds,
                updatedAt: new Date().toISOString(),
              });
            }
          }
        } catch {}
      }
    }

    let storedPinSrc: StudentPinSourceType | null = null;
    try { storedPinSrc = localStorage.getItem("madrasa_student_pin_source") as StudentPinSourceType | null; } catch {}
    const activeNonArchivedCycle =
      tarStore.cycles.find((c) => c.id === tarStore.activeCycleId && !c.isArchived) ||
      tarStore.cycles.find((c) => !c.isArchived && c.status !== "archived") ||
      tarStore.cycles[0] ||
      null;

    const resolvedPinSource: StudentPinSourceType =
      overrides?.studentPinSource ||
      (resultsData?.settings?.studentPinSource && resultsData.settings.studentPinSource !== "dob"
        ? resultsData.settings.studentPinSource
        : localRes?.settings?.studentPinSource && localRes.settings.studentPinSource !== "dob"
        ? localRes.settings.studentPinSource
        : storedPinSrc ||
          resultsData?.settings?.studentPinSource ||
          localRes?.settings?.studentPinSource ||
          activeNonArchivedCycle?.parentPinSource ||
          "dob");

    const tarbiyahCyclesList = tarStore.cycles.map((c) =>
      !c.isArchived && c.status !== "archived"
        ? {
            ...c,
            parentPinSource: resolvedPinSource,
            parentSecurityEnabled: resolvedPinSource !== "open_access",
          }
        : c
    );
    const localTarbiyah =
      tarbiyahCyclesList.find((c) => c.id === tarStore.activeCycleId) ||
      tarbiyahCyclesList.find((c) => !c.isArchived && c.status !== "archived") ||
      tarbiyahCyclesList[0] ||
      null;

    const seatingSummary = buildSeatingSummaryMap(
      Object.keys(shiftAllocations || {}).length > 0
        ? shiftAllocations
        : seatingResult
        ? [seatingResult]
        : null
    );
    const dailySeatingSummary = buildDailySeatingSummaryMap(batchResults);
    const meeladData = collectStoredMeeladSnapshot();
    const resolvedSiblingMode =
      overrides?.siblingSecurityMode ||
      siblingSecurityMode ||
      localRes?.settings?.siblingSecurityMode ||
      "strict_family_phone";
    const resolvedSeatingPub =
      typeof overrides?.seatingPublished === "boolean" ? overrides.seatingPublished : seatingPublished;
    const resolvedTimetablePub =
      typeof overrides?.timetablePublished === "boolean" ? overrides.timetablePublished : timetablePublished;

    const feeKeySuffix = madrasaRegNo?.trim() || "default";
    let localFeeRules: any[] = [];
    let localFeePayments: any[] = [];
    let localFeeRefunds: any[] = [];
    try {
      const rRules = localStorage.getItem(`madrasa_fee_rules_${feeKeySuffix}`);
      if (rRules) localFeeRules = JSON.parse(rRules);
      const rPays = localStorage.getItem(`madrasa_fee_payments_${feeKeySuffix}`);
      if (rPays) localFeePayments = JSON.parse(rPays);
      const rRefs = localStorage.getItem(`madrasa_fee_refunds_${feeKeySuffix}`);
      if (rRefs) localFeeRefunds = JSON.parse(rRefs);
    } catch {}

    const baseExamSettings = localRes?.settings || resultsData?.settings || DEFAULT_EXAM_SETTINGS;
    const unifiedExamSettings: ExamResultSettings = {
      ...baseExamSettings,
      studentPinSource: resolvedPinSource,
      publicAccessMode: (resolvedPinSource === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
      securityMode: (resolvedPinSource === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
      siblingSecurityMode: resolvedSiblingMode,
    };

    const snapRes = await pushSadarSnapshotToServer(
      currentUser.uid,
      {
        madrasaProfile: {
          madrasaName,
          madrasaRegNo,
          madrasaPlace,
          madrasaWhatsapp,
          academicYear,
          autoCalculateMeeladCategory,
          siblingSecurityMode: resolvedSiblingMode,
          studentPinSource: resolvedPinSource,
          activeExamTerm,
          seatingPublished: resolvedSeatingPub,
          timetablePublished: resolvedTimetablePub,
          seatingMode,
          classSignatureLabel,
          headSignatureLabel,
          signatureLabelsCustomized,
        },
        usthads: latestUsthadsRef.current,
        students,
        deletedStudentIds,
        classDivisionsMap,
        classTimetables: classTimetableMap,
        examTitle: activeTermRes?.examTitle || localRes?.examTitle,
        examTerm: activeExamTerm,
        examSettings: unifiedExamSettings,
        resultsClasses: activeTermRes?.classes || {},
        classSubmissions: activeTermRes?.classSubmissions || {},
        resultsByTerm: snapshotResultsByTerm,
        tarbiyahCycle: localTarbiyah,
        tarbiyahCyclesList,
        seatingSummary,
        dailySeatingSummary,
        meeladData,
        feeRules: localFeeRules,
        feePayments: localFeePayments,
        feeRefunds: localFeeRefunds,
      },
      {
        forceFirestore: Boolean(overrides?.forceFirestore),
        serverOnly: Boolean(overrides?.serverOnly),
      }
    );
    const ok = Boolean(snapRes?.success);
    setSadarPortalSyncPending(!ok);

    if (snapRes?.aliasWarning) {
      showToastRef.current(snapRes.aliasWarning, "warning");
    }

    if (ok) {
      sadarSyncRetryCountRef.current = 0;
      if (sadarSyncRetryTimerRef.current) {
        clearTimeout(sadarSyncRetryTimerRef.current);
        sadarSyncRetryTimerRef.current = null;
      }
      setSadarSyncErrorMessage(null);
      setSadarSyncErrorCode(null);
      return true;
    }

    // Resolve error code and human-readable Malayalam message
    const errText = snapRes?.firestoreError || "ക്ലൗഡ് സിങ്ക് പരാജയപ്പെട്ടു";
    const rawCode = (snapRes as any)?.firestoreErrorCode || "";
    const combinedStr = `${errText} ${rawCode}`.toLowerCase();

    let resolvedCode = "sync-failed";
    if (combinedStr.includes("quota") || combinedStr.includes("resource-exhausted")) {
      resolvedCode = "quota-exceeded";
    } else if (combinedStr.includes("permission") || combinedStr.includes("denied")) {
      resolvedCode = "permission-denied";
    } else if (combinedStr.includes("too-large") || combinedStr.includes("too large") || combinedStr.includes("1mb")) {
      resolvedCode = "document-too-large";
    } else if (combinedStr.includes("unauthenticated") || combinedStr.includes("auth/") || combinedStr.includes("login")) {
      resolvedCode = "login-expired";
    } else if (combinedStr.includes("network") || combinedStr.includes("offline") || combinedStr.includes("unreachable") || combinedStr.includes("timeout")) {
      resolvedCode = "server-unreachable";
    }

    let mlReason = errText;
    if (resolvedCode === "permission-denied") {
      mlReason = "ഡാറ്റാബേസ് അനുമതി നിഷേധിക്കപ്പെട്ടു (സദർ അക്കൗണ്ട് പരിശോധിക്കുക) [permission-denied]";
    } else if (resolvedCode === "quota-exceeded") {
      mlReason = "ഫയർസ്റ്റോർ ക്വാട്ട താൽക്കാലികമായി കഴിഞ്ഞിരിക്കുന്നു [quota-exceeded]";
    } else if (resolvedCode === "document-too-large") {
      mlReason = "വിവരങ്ങളുടെ വലുപ്പം ഫയർസ്റ്റോർ 1MB പരിധി കവിഞ്ഞു [document-too-large]";
    } else if (resolvedCode === "login-expired") {
      mlReason = "സദർ ലോഗിൻ കാലാവധി കഴിഞ്ഞു, വീണ്ടും ലോഗിൻ ചെയ്യുക [login-expired]";
    } else if (resolvedCode === "server-unreachable") {
      mlReason = "സെർവറിലേക്ക് ബന്ധപ്പെടാനായില്ല, കണക്ഷൻ പരിശോധിക്കുക [server-unreachable]";
    }

    setSadarSyncErrorMessage(mlReason);
    setSadarSyncErrorCode(resolvedCode);
    showToastRef.current(mlReason, "error");

    // Clear any previous timer to ensure strictly one timer at a time
    if (sadarSyncRetryTimerRef.current) {
      clearTimeout(sadarSyncRetryTimerRef.current);
      sadarSyncRetryTimerRef.current = null;
    }

    // Do NOT auto-retry on permission-denied, document-too-large, quota errors or login expired
    const isTerminal =
      resolvedCode === "permission-denied" ||
      resolvedCode === "quota-exceeded" ||
      resolvedCode === "document-too-large" ||
      resolvedCode === "login-expired";

    if (!isTerminal && sadarSyncRetryCountRef.current < SADAR_SYNC_BACKOFF_MS.length) {
      const delayMs = SADAR_SYNC_BACKOFF_MS[sadarSyncRetryCountRef.current];
      sadarSyncRetryCountRef.current += 1;
      const retryNeedsFirestore = !snapRes?.firestoreOk;
      sadarSyncRetryTimerRef.current = setTimeout(() => {
        sadarSyncRetryTimerRef.current = null;
        void pushSadarUsthadPortalSnapshotRef.current({ forceFirestore: retryNeedsFirestore });
      }, delayMs);
    }
    return ok;
  }, [
    currentUser?.uid,
    madrasaName,
    madrasaRegNo,
    madrasaPlace,
    madrasaWhatsapp,
    academicYear,
    activeExamTerm,
    autoCalculateMeeladCategory,
    siblingSecurityMode,
    resultsData?.settings?.studentPinSource,
    usthads,
    students,
    deletedStudentIds,
    classDivisionsMap,
    classTimetableMap,
    activeTimetableId,
    shiftAllocations,
    seatingResult,
    batchResults,
    seatingPublished,
    timetablePublished,
    seatingMode,
  ]);

  const handleUnifiedStudentPinSourceChange = useCallback(async (newSource: StudentPinSourceType) => {
    try { localStorage.setItem("madrasa_student_pin_source", newSource); } catch {}
    const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
    const applySettings = (prevSettings?: ExamResultSettings): ExamResultSettings => ({
      ...(prevSettings || DEFAULT_EXAM_SETTINGS),
      studentPinSource: newSource,
      publicAccessMode: (newSource === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
      securityMode: (newSource === "open_access" ? "direct" : "student_pin") as PublicAccessSecurity,
    });

    setResultsData((prev) => ({
      ...prev,
      settings: applySettings(prev.settings),
      updatedAt: new Date().toISOString(),
    }));

    try {
      const baseRes = getLocalMadrasaResults(rmKey, activeTimetableId);
      saveLocalMadrasaResults({
        ...baseRes,
        settings: applySettings(baseRes.settings),
        updatedAt: new Date().toISOString(),
      });
      const termRes = getLocalMadrasaResults(rmKey, activeTimetableId, activeExamTerm);
      if (termRes) {
        saveLocalMadrasaResults({
          ...termRes,
          settings: applySettings(termRes.settings),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {}

    const tarMadrasaKey = normalizeTarbiyahMadrasaId(madrasaRegNo, madrasaName, "default");
    const curTarStore = loadTarbiyahV2Store(tarMadrasaKey);
    const nowIso = new Date().toISOString();
    const updatedCycles = curTarStore.cycles.map((c) =>
      !c.isArchived && c.status !== "archived"
        ? {
            ...c,
            parentPinSource: newSource,
            parentSecurityEnabled: newSource !== "open_access",
            updatedAt: nowIso,
          }
        : c
    );
    const nextTarStore: TarbiyahV2Store = {
      ...curTarStore,
      cycles: updatedCycles,
      updatedAt: nowIso,
    };

    let finalTarStore = saveTarbiyahV2StoreLocally(tarMadrasaKey, nextTarStore);
    if (updatedCycles.length > 0) {
      const activeTargetCycle =
        updatedCycles.find((c) => c.id === nextTarStore.activeCycleId) ||
        updatedCycles.find((c) => !c.isArchived && c.status !== "archived") ||
        updatedCycles[0];
      const tarPersistRes = await persistTarbiyahV2Store({
        madrasaId: tarMadrasaKey,
        store: nextTarStore,
        cycleToCloud: activeTargetCycle,
        ownerUid: currentUser?.uid || null,
        skipPortalSnapshot: true,
      });
      finalTarStore = tarPersistRes.saved;
    }

    await Promise.all([
      syncToCloudRef.current(false, { silent: true }),
      pushSadarUsthadPortalSnapshot({
        studentPinSource: newSource,
        tarbiyahStore: finalTarStore,
      }),
    ]);
  }, [madrasaRegNo, madrasaName, activeTimetableId, activeExamTerm, currentUser?.uid, pushSadarUsthadPortalSnapshot]);

  const scheduleSadarPortalSnapshotPush = useCallback((delayMs = 1200) => {
    if (sadarSnapDebounceTimerRef.current) {
      clearTimeout(sadarSnapDebounceTimerRef.current);
    }
    sadarSnapDebounceTimerRef.current = setTimeout(() => {
      sadarSnapDebounceTimerRef.current = null;
      void pushSadarUsthadPortalSnapshotRef.current();
    }, delayMs);
  }, []);

  useEffect(() => {
    if (!currentUser?.uid || !isCloudInitialLoaded) {
      portalSnapArmedForUidRef.current = null;
      return;
    }
    if (isApplyingRemoteSnapshotRef.current) return;
    const isInitialArm = portalSnapArmedForUidRef.current !== currentUser.uid;
    portalSnapArmedForUidRef.current = currentUser.uid;
    const t = setTimeout(async () => {
      if (isInitialArm) {
        // In fresh/Incognito browsers, verify once whether portal_snapshots already exists
        // so viewing the dashboard never triggers blind full-snapshot Firestore rewrites.
        let hasLocalMarker = false;
        try {
          hasLocalMarker = localStorage.getItem(`portal_snapshot_last_success_${currentUser.uid}`) === "1";
        } catch {}
        if (!hasLocalMarker && auth.currentUser?.uid === currentUser.uid && !currentUser.uid.startsWith("demo_") && !currentUser.uid.startsWith("superadmin_")) {
          try {
            const existingCore = await getDoc(doc(db, "portal_snapshots", currentUser.uid));
            if (existingCore.exists() && existingCore.data()?.splitModules === true) {
              try { localStorage.setItem(`portal_snapshot_last_success_${currentUser.uid}`, "1"); } catch {}
              void pushSadarUsthadPortalSnapshotRef.current({ serverOnly: true });
              return;
            }
          } catch {}
        }
      }
      void pushSadarUsthadPortalSnapshotRef.current();
    }, isInitialArm ? 1800 : 5500);
    return () => clearTimeout(t);
  }, [currentUser?.uid, isCloudInitialLoaded, pushSadarUsthadPortalSnapshot]);

  useEffect(() => {
    const onLocalMgrChange = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "result_manager") {
        const rmKeyEv = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
        const latestRes = getLocalMadrasaResults(rmKeyEv, activeTimetableId);
        const latestPin = latestRes?.settings?.studentPinSource;
        let prevPin: string | null = null;
        try { prevPin = localStorage.getItem("madrasa_student_pin_source"); } catch {}
        if (latestPin && latestPin !== prevPin) {
          void handleUnifiedStudentPinSourceChange(latestPin);
          return;
        }
        scheduleSadarPortalSnapshotPush(1200);
      } else if (detail?.source === "tarbiyah" || detail?.source === "fee_manager") {
        scheduleSadarPortalSnapshotPush(1200);
      }
    };
    const onTarbiyahHubChange = () => {
      scheduleSadarPortalSnapshotPush(1200);
    };
    window.addEventListener("madrasa_hub_sync", onLocalMgrChange);
    window.addEventListener("tarbiyah-hub-updated", onTarbiyahHubChange);
    return () => {
      window.removeEventListener("madrasa_hub_sync", onLocalMgrChange);
      window.removeEventListener("tarbiyah-hub-updated", onTarbiyahHubChange);
      if (sadarSnapDebounceTimerRef.current) {
        clearTimeout(sadarSnapDebounceTimerRef.current);
        sadarSnapDebounceTimerRef.current = null;
      }
    };
  }, [scheduleSadarPortalSnapshotPush, handleUnifiedStudentPinSourceChange, madrasaRegNo, madrasaName, activeTimetableId]);

  const pushSadarUsthadPortalSnapshotRef = useRef(pushSadarUsthadPortalSnapshot);
  useEffect(() => {
    pushSadarUsthadPortalSnapshotRef.current = pushSadarUsthadPortalSnapshot;
  }, [pushSadarUsthadPortalSnapshot]);

  const syncRemotePatchesRef = useRef<((opts?: { manual?: boolean }) => Promise<void>) | null>(null);
  const [isPullingRemotePatches, setIsPullingRemotePatches] = useState(false);

  useEffect(() => {
    if (!currentUser?.uid || currentUser.uid.startsWith("demo_") || currentUser.uid.startsWith("superadmin_")) return;
    if (
      typeof window !== "undefined" &&
      (window.location.search.includes("view=usthad") ||
        window.location.search.includes("portal=usthad") ||
        window.location.search.includes("view=parent-portal") ||
        window.location.search.includes("portal=parent"))
    ) return;

    let isRunning = false;
    let lastPullAt = 0;
    const syncRemotePatches = async (opts?: { manual?: boolean }) => {
      if (isRunning) return;
      isRunning = true;
      if (opts?.manual) setIsPullingRemotePatches(true);
      try {
        lastPullAt = Date.now();
        const patches = await pullSadarPendingPatches(currentUser.uid);
        if (!patches || patches.length === 0) {
          if (opts?.manual) {
            showToast(
              lang === "ml"
                ? "പുതിയ മാറ്റങ്ങളൊന്നുമില്ല — ക്ലൗഡ് ഡാറ്റ അപ്‌ഡേറ്റ് ആണ്!"
                : "No new portal updates — everything is up to date!",
              "info"
            );
          }
          return;
        }

        const appliedIds: string[] = [];
        let mergedStudentCount = 0;
        let mergedMarksCount = 0;
        let mergedTarbiyahCount = 0;

        const incomingStudents: Student[] = [];
        const pinResetMap: Record<string, string> = {};
        const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
        let currentRes = getLocalMadrasaResults(rmKey, activeTimetableId);
        let resChanged = false;

        const canonicalTarId = normalizeTarbiyahMadrasaId(madrasaRegNo, madrasaName, "default");
        const tarStore = loadTarbiyahV2Store(canonicalTarId);
        const deletedTarSet = new Set(tarStore.deletedIds || []);
        const cycleMap = new Map<string, TarbiyahCycle>(tarStore.cycles.map((c) => [c.id, { ...c }]));
        let tarChanged = false;
        const touchedTarbiyahCycles = new Map<string, { cycle: TarbiyahCycle; patchIds: string[] }>();
        const markTarbiyahCycleTouched = (cycleObj: TarbiyahCycle, patchId?: string) => {
          if (!cycleObj?.id) return;
          const prevEntry = touchedTarbiyahCycles.get(cycleObj.id);
          const nextPatchIds = prevEntry ? [...prevEntry.patchIds] : [];
          if (patchId && !nextPatchIds.includes(patchId)) nextPatchIds.push(patchId);
          touchedTarbiyahCycles.set(cycleObj.id, { cycle: cycleObj, patchIds: nextPatchIds });
        };

        // Hydrate any missing v2 cycle targets from Firestore before merging incoming patches
        const hasTarbiyahPatches = patches.some(
          (p) => p.kind === "tarbiyah_class_save" || p.kind === "parent_window_override" || p.kind === "parent_pin_reset"
        );
        if (hasTarbiyahPatches && db && auth?.currentUser?.uid) {
          const patchCycleIds = Array.from(
            new Set(
              patches
                .filter((p) => p.kind === "tarbiyah_class_save" || p.kind === "parent_window_override" || p.kind === "parent_pin_reset")
                .map((p) => p.payload?.cycleId)
                .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
            )
          );
          for (const cid of patchCycleIds) {
            if (cycleMap.has(cid) || deletedTarSet.has(cid)) continue;
            try {
              const fsCycle = await loadTarbiyahCycleFromFirestore(cid);
              if (fsCycle?.schemaVersion === 2 && fsCycle.id) {
                cycleMap.set(fsCycle.id, fsCycle);
                tarChanged = true;
              }
            } catch {}
          }
          if (cycleMap.size === 0) {
            try {
              const snapRes = await fetchModularPortalSnapshotFromFirestore(db, currentUser.uid, ["tarbiyah"]);
              const snapData = snapRes?.data;
              if (snapData) {
                const rawList = Array.isArray(snapData?.tarbiyahCyclesList) ? snapData.tarbiyahCyclesList : [];
                rawList.forEach((c: any) => {
                  if (c && c.id && c.schemaVersion === 2 && !deletedTarSet.has(c.id)) {
                    cycleMap.set(c.id, c as TarbiyahCycle);
                    tarChanged = true;
                  }
                });
              }
            } catch {}
          }
        }

        const incomingFeePayments: any[] = [];
        const updatedFeePayments: any[] = [];
        const deletedFeePaymentIds = new Set<string>();
        const incomingFeeRefunds: any[] = [];
        const incomingRefundReturns: Array<{ refundId: string; event: any }> = [];
        const incomingFeeRules: any[] = [];
        const deletedFeeRules: Array<{ ruleId: string; cascadePayments: boolean; classLevel?: string }> = [];
        let mergedFeeCount = 0;
        const lockedUsthadAlerts: Array<{
          usthadId: string;
          usthadName?: string;
          lockedAt: string;
          attempts: number;
        }> = [];

        patches.forEach((p) => {
          appliedIds.push(p.id);
          if (p.kind === "pin_lock_alert" && p.payload?.usthadId) {
            lockedUsthadAlerts.push({
              usthadId: String(p.payload.usthadId),
              usthadName: p.payload.usthadName || p.usthadName,
              lockedAt: p.payload.lockedAt || p.createdAt || new Date().toISOString(),
              attempts: Number(p.payload.attempts || 5),
            });
          } else if (p.kind === "students_upsert" && Array.isArray(p.payload?.students)) {
            incomingStudents.push(...p.payload.students);
            mergedStudentCount += p.payload.students.length;
          } else if (p.kind === "parent_pin_reset" && p.payload?.studentId && p.payload?.newCustomPin) {
            const sid = String(p.payload.studentId);
            const newPin = String(p.payload.newCustomPin).trim();
            if (newPin) {
              pinResetMap[sid] = newPin;
              mergedStudentCount += 1;
            }
          } else if (p.kind === "result_class_save" && Array.isArray(p.payload?.entries)) {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const patchTerm = (p.payload?.term || currentRes.term || activeExamTerm) as ExamTermType;
            const currentActiveTerm = (currentRes.term || "quarterly") as ExamTermType;
            const curByTerm = { ...(currentRes.resultsByTerm || {}) };
            const bucket = curByTerm[patchTerm] || {
              examTitle: currentRes.examTitle,
              classes: patchTerm === currentActiveTerm ? { ...(currentRes.classes || {}) } : {},
              classSubmissions: patchTerm === currentActiveTerm ? { ...(currentRes.classSubmissions || {}) } : {},
            };
            const existingCls = Array.isArray(bucket.classes?.[clsKey]) ? [...bucket.classes[clsKey]] : [];
            p.payload.entries.forEach((inc: any) => {
              const idx = existingCls.findIndex((x) => x.studentId === inc.studentId);
              if (idx !== -1) existingCls[idx] = { ...existingCls[idx], ...inc };
              else existingCls.push(inc);
            });
            const updatedClassesForTerm = { ...(bucket.classes || {}), [clsKey]: existingCls };
            curByTerm[patchTerm] = {
              ...bucket,
              classes: updatedClassesForTerm,
              updatedAt: new Date().toISOString(),
            };
            currentRes = {
              ...currentRes,
              classes: patchTerm === currentActiveTerm ? updatedClassesForTerm : currentRes.classes,
              resultsByTerm: curByTerm,
              updatedAt: new Date().toISOString(),
            };
            resChanged = true;
            mergedMarksCount += p.payload.entries.length;
          } else if (p.kind === "result_withhold_update" && Array.isArray(p.payload?.updates)) {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const patchTerm = (p.payload?.term || currentRes.term || activeExamTerm) as ExamTermType;
            const currentActiveTerm = (currentRes.term || "quarterly") as ExamTermType;
            const curByTerm = { ...(currentRes.resultsByTerm || {}) };
            const bucket = curByTerm[patchTerm] || {
              examTitle: currentRes.examTitle,
              classes: patchTerm === currentActiveTerm ? { ...(currentRes.classes || {}) } : {},
              classSubmissions: patchTerm === currentActiveTerm ? { ...(currentRes.classSubmissions || {}) } : {},
            };
            const existingCls = Array.isArray(bucket.classes?.[clsKey]) ? [...bucket.classes[clsKey]] : [];
            let bucketChanged = false;
            p.payload.updates.forEach((u: any) => {
              const nextStatus = u.status === "withheld" ? "withheld" : "published";
              const nextReason = nextStatus === "withheld" ? (u.withheldReason || "ഫീസ് കുടിശ്ശിക") : undefined;
              const idx = existingCls.findIndex((x) => x.studentId === u.studentId);
              if (idx !== -1) {
                existingCls[idx] = {
                  ...existingCls[idx],
                  status: nextStatus,
                  withheldReason: nextReason,
                  updatedAt: new Date().toISOString(),
                };
                bucketChanged = true;
                resChanged = true;
                mergedMarksCount += 1;
              }
            });
            if (bucketChanged) {
              const updatedClassesForTerm = { ...(bucket.classes || {}), [clsKey]: existingCls };
              curByTerm[patchTerm] = {
                ...bucket,
                classes: updatedClassesForTerm,
                updatedAt: new Date().toISOString(),
              };
              currentRes = {
                ...currentRes,
                classes: patchTerm === currentActiveTerm ? updatedClassesForTerm : currentRes.classes,
                resultsByTerm: curByTerm,
                updatedAt: new Date().toISOString(),
              };
            }
          } else if (p.kind === "fee_payment_record" && (p.payload?.payment || Array.isArray(p.payload?.payments))) {
            const payItems = Array.isArray(p.payload?.payments) ? p.payload.payments : [p.payload.payment];
            payItems.forEach((payItem: any) => {
              if (payItem) {
                incomingFeePayments.push(payItem);
                mergedFeeCount += 1;
              }
            });
            if (p.payload?.refundRecord) {
              incomingFeeRefunds.push(p.payload.refundRecord);
              mergedFeeCount += 1;
            }
            const releaseSid = payItems[0]?.studentId;
            if (p.payload.autoReleaseWithheld && releaseSid) {
              const clsKey = normalizeHubClass(p.classKey || p.classLevel);
              const existingCls = Array.isArray(currentRes.classes?.[clsKey]) ? [...currentRes.classes[clsKey]] : [];
              const idx = existingCls.findIndex((x) => x.studentId === releaseSid);
              if (idx !== -1 && existingCls[idx].status === "withheld") {
                existingCls[idx] = {
                  ...existingCls[idx],
                  status: "published",
                  withheldReason: undefined,
                  updatedAt: new Date().toISOString(),
                };
                currentRes = {
                  ...currentRes,
                  classes: { ...(currentRes.classes || {}), [clsKey]: existingCls },
                  updatedAt: new Date().toISOString(),
                };
                resChanged = true;
              }
            }
          } else if (p.kind === "fee_payment_update" && p.payload?.payment) {
            updatedFeePayments.push(p.payload.payment);
            mergedFeeCount += 1;
          } else if (p.kind === "fee_payment_delete" && p.payload?.paymentId) {
            deletedFeePaymentIds.add(String(p.payload.paymentId));
            mergedFeeCount += 1;
          } else if (p.kind === "fee_refund_return" && p.payload?.refundId && p.payload?.event) {
            incomingRefundReturns.push({
              refundId: String(p.payload.refundId),
              event: p.payload.event,
            });
            mergedFeeCount += 1;
          } else if (p.kind === "fee_rule_upsert" && p.payload?.rule) {
            incomingFeeRules.push(p.payload.rule);
            mergedFeeCount += 1;
          } else if (p.kind === "fee_rule_delete" && p.payload?.ruleId) {
            deletedFeeRules.push({
              ruleId: String(p.payload.ruleId),
              cascadePayments: p.payload.cascadePayments !== false,
              classLevel: p.payload.classLevel || p.classLevel,
            });
            mergedFeeCount += 1;
          } else if (p.kind === "tarbiyah_class_save" && p.payload?.records) {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const patchCycleId = p.payload?.cycleId;
            if (!patchCycleId || !deletedTarSet.has(patchCycleId)) {
              const targetCycle =
                (patchCycleId ? cycleMap.get(patchCycleId) : null) ||
                (tarStore.activeCycleId ? cycleMap.get(tarStore.activeCycleId) : null) ||
                Array.from(cycleMap.values())[0] ||
                null;
              if (targetCycle) {
                const existingClsRecords = { ...(targetCycle.records?.[clsKey] || {}) };
                Object.entries(p.payload.records as Record<string, any>).forEach(([sid, incRec]) => {
                  const prevRec = existingClsRecords[sid];
                  existingClsRecords[sid] = prevRec
                    ? mergeTarbiyahStudentRecords(prevRec, incRec, targetCycle.questions, targetCycle)
                    : incRec;
                });
                const updatedCycle: TarbiyahCycle = {
                  ...targetCycle,
                  schemaVersion: 2,
                  records: {
                    ...(targetCycle.records || {}),
                    [clsKey]: existingClsRecords,
                  },
                  updatedAt: new Date().toISOString(),
                };
                cycleMap.set(updatedCycle.id, updatedCycle);
                tarChanged = true;
                markTarbiyahCycleTouched(updatedCycle, p.id);
              }
            }
            mergedTarbiyahCount += Object.keys(p.payload.records).length;
          } else if (p.kind === "working_days_update" && p.payload?.totalWorkingDays) {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const days = Math.round(Number(p.payload.totalWorkingDays));
            if (days > 0) {
              const patchTerm = (p.payload?.term || currentRes.term || activeExamTerm) as ExamTermType;
              const currentActiveTerm = (currentRes.term || "quarterly") as ExamTermType;
              const curByTerm = { ...(currentRes.resultsByTerm || {}) };
              const bucket = curByTerm[patchTerm] || {
                examTitle: currentRes.examTitle,
                classes: patchTerm === currentActiveTerm ? { ...(currentRes.classes || {}) } : {},
                classSubmissions: patchTerm === currentActiveTerm ? { ...(currentRes.classSubmissions || {}) } : {},
              };
              const existingCls = Array.isArray(bucket.classes?.[clsKey]) ? [...bucket.classes[clsKey]] : [];
              const targetDiv = p.payload?.division ? normalizeHubDivision(p.payload.division) : "All";
              const nextCls = existingCls.map((entry: any) => {
                if (targetDiv !== "All" && normalizeHubDivision(entry.division) !== targetDiv) {
                  return entry;
                }
                return {
                  ...entry,
                  totalWorkingDays: days,
                  attendance: typeof entry.daysPresent === "number" ? `${entry.daysPresent} / ${days}` : entry.attendance,
                  updatedAt: new Date().toISOString(),
                };
              });
              const updatedClassesForTerm = { ...(bucket.classes || {}), [clsKey]: nextCls };
              curByTerm[patchTerm] = {
                ...bucket,
                classes: updatedClassesForTerm,
                updatedAt: new Date().toISOString(),
              };
              currentRes = {
                ...currentRes,
                settings: {
                  ...(currentRes.settings || DEFAULT_EXAM_SETTINGS),
                  classWorkingDays: {
                    ...(currentRes.settings?.classWorkingDays || {}),
                    [clsKey]: days,
                  },
                },
                classes: patchTerm === currentActiveTerm ? updatedClassesForTerm : currentRes.classes,
                resultsByTerm: curByTerm,
                updatedAt: new Date().toISOString(),
              };
              resChanged = true;
              mergedMarksCount += 1;
            }
          } else if (p.kind === "class_submit_lock") {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const patchTerm = (p.payload?.term || currentRes.term || activeExamTerm) as ExamTermType;
            const currentActiveTerm = (currentRes.term || "quarterly") as ExamTermType;
            const lockObj = p.payload?.lock || {
              classLevel: clsKey,
              status: "submitted_locked",
              submittedAt: p.createdAt || new Date().toISOString(),
              submittedByUsthadId: p.usthadId,
              submittedByName: p.usthadName,
            };
            const curByTerm = { ...(currentRes.resultsByTerm || {}) };
            const bucket = curByTerm[patchTerm] || {
              examTitle: currentRes.examTitle,
              classes: patchTerm === currentActiveTerm ? { ...(currentRes.classes || {}) } : {},
              classSubmissions: patchTerm === currentActiveTerm ? { ...(currentRes.classSubmissions || {}) } : {},
            };
            const updatedSubsForTerm = { ...(bucket.classSubmissions || {}), [clsKey]: lockObj };
            curByTerm[patchTerm] = {
              ...bucket,
              classSubmissions: updatedSubsForTerm,
              updatedAt: new Date().toISOString(),
            };
            currentRes = {
              ...currentRes,
              classSubmissions: patchTerm === currentActiveTerm ? updatedSubsForTerm : currentRes.classSubmissions,
              resultsByTerm: curByTerm,
              updatedAt: new Date().toISOString(),
            };
            resChanged = true;
            mergedMarksCount += 1;
          } else if (p.kind === "result_term_transfer" && p.payload?.sourceTerm && p.payload?.targetTerm) {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const sourceTerm = p.payload.sourceTerm as ExamTermType;
            const targetTerm = p.payload.targetTerm as ExamTermType;
            const mode = p.payload.mode === "copy" ? "copy" : "move";
            const currentActiveTerm = (currentRes.term || "quarterly") as ExamTermType;
            const curByTerm = { ...(currentRes.resultsByTerm || {}) };
            const srcBucket = curByTerm[sourceTerm] || {
              examTitle: currentRes.examTitle,
              classes: sourceTerm === currentActiveTerm ? { ...(currentRes.classes || {}) } : {},
              classSubmissions: sourceTerm === currentActiveTerm ? { ...(currentRes.classSubmissions || {}) } : {},
            };
            const tgtBucket = curByTerm[targetTerm] || {
              examTitle: currentRes.examTitle,
              classes: targetTerm === currentActiveTerm ? { ...(currentRes.classes || {}) } : {},
              classSubmissions: targetTerm === currentActiveTerm ? { ...(currentRes.classSubmissions || {}) } : {},
            };
            const migratedEntries: any[] = Array.isArray(p.payload.entries) ? p.payload.entries : [];
            const tgtExisting = Array.isArray(tgtBucket.classes?.[clsKey]) ? [...tgtBucket.classes[clsKey]] : [];
            const tgtMap = new Map<string, any>(tgtExisting.map((e: any) => [e.studentId, e]));
            migratedEntries.forEach((e: any) => tgtMap.set(e.studentId, e));
            const nextTgtCls = Array.from(tgtMap.values());
            curByTerm[targetTerm] = {
              ...tgtBucket,
              classes: { ...(tgtBucket.classes || {}), [clsKey]: nextTgtCls },
              updatedAt: new Date().toISOString(),
            };
            let nextSrcCls = Array.isArray(srcBucket.classes?.[clsKey]) ? [...srcBucket.classes[clsKey]] : [];
            if (mode === "move") {
              const movedIds = new Set<string>(Array.isArray(p.payload.studentIds) ? p.payload.studentIds : migratedEntries.map((e: any) => e.studentId));
              nextSrcCls = nextSrcCls
                .filter((e: any) => !movedIds.has(e.studentId) || e.status === "withheld")
                .map((e: any) =>
                  movedIds.has(e.studentId)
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
                        updatedAt: new Date().toISOString(),
                      }
                    : e
                );
              curByTerm[sourceTerm] = {
                ...srcBucket,
                classes: { ...(srcBucket.classes || {}), [clsKey]: nextSrcCls },
                updatedAt: new Date().toISOString(),
              };
            }
            let updatedActiveClasses = currentRes.classes || {};
            if (currentActiveTerm === targetTerm) {
              updatedActiveClasses = { ...updatedActiveClasses, [clsKey]: nextTgtCls };
            } else if (currentActiveTerm === sourceTerm && mode === "move") {
              updatedActiveClasses = { ...updatedActiveClasses, [clsKey]: nextSrcCls };
            }
            currentRes = {
              ...currentRes,
              classes: updatedActiveClasses,
              resultsByTerm: curByTerm,
              updatedAt: new Date().toISOString(),
            };
            resChanged = true;
            mergedMarksCount += Math.max(1, migratedEntries.length);
          } else if (p.kind === "parent_window_override" && p.payload) {
            const clsKey = normalizeHubClass(p.classKey || p.classLevel);
            const patchCycleId = p.payload.cycleId;
            const isRevoke = p.payload.action === "revoke" || p.payload.isOpen === false;
            const targetStuIds: string[] = Array.isArray(p.payload.studentIds)
              ? Array.from(new Set(p.payload.studentIds.map((x: any) => String(x)).filter(Boolean)))
              : p.payload.studentId
                ? [String(p.payload.studentId)]
                : [];
            const applyParentOverrideToTar = (targetTar: TarbiyahCycle): TarbiyahCycle => {
              if (
                (p.payload.scope === "student" || p.payload.scope === "students") &&
                targetStuIds.length > 0
              ) {
                const nextStu = { ...(targetTar.unlockedParentStudentIds || {}) };
                targetStuIds.forEach((sid) => {
                  if (isRevoke) {
                    delete nextStu[sid];
                  } else {
                    nextStu[sid] = {
                      unlockedAt: p.payload.unlockedAt || p.createdAt || new Date().toISOString(),
                      unlockedUntil: p.payload.extendedUntil || undefined,
                      unlockedById: p.payload.unlockedById || p.usthadId,
                      unlockedByName: p.payload.unlockedByName || p.usthadName,
                      reason: p.payload.reason,
                      targetPeriodKey: p.payload.targetPeriodKey || undefined,
                    };
                  }
                });
                return { ...targetTar, schemaVersion: 2, unlockedParentStudentIds: nextStu, updatedAt: new Date().toISOString() };
              }
              const nextCls = { ...(targetTar.classParentOverrides || {}) };
              if (isRevoke) {
                delete nextCls[clsKey];
              } else {
                nextCls[clsKey] = {
                  isOpen: true,
                  extendedUntil: p.payload.extendedUntil || undefined,
                  unlockedAt: p.payload.unlockedAt || p.createdAt || new Date().toISOString(),
                  unlockedById: p.payload.unlockedById || p.usthadId,
                  unlockedByName: p.payload.unlockedByName || p.usthadName,
                  ...(p.payload.targetPeriodKey ? { targetPeriodKey: p.payload.targetPeriodKey } : {}),
                };
              }
              return { ...targetTar, schemaVersion: 2, classParentOverrides: nextCls, updatedAt: new Date().toISOString() };
            };

            const targetCycles = patchCycleId
              ? (cycleMap.has(patchCycleId) ? [cycleMap.get(patchCycleId)!] : [])
              : Array.from(cycleMap.values());
            targetCycles.forEach((c) => {
              const updatedC = applyParentOverrideToTar(c);
              cycleMap.set(updatedC.id, updatedC);
              tarChanged = true;
              markTarbiyahCycleTouched(updatedC, p.id);
            });
            mergedTarbiyahCount += 1;
          }
        });

        const feeKeySuffixForSync = madrasaRegNo?.trim() || "default";
        const hasCascadePaymentDelete = deletedFeeRules.some((dr) => dr.cascadePayments);
        if (
          incomingFeePayments.length > 0 ||
          updatedFeePayments.length > 0 ||
          deletedFeePaymentIds.size > 0 ||
          hasCascadePaymentDelete
        ) {
          const feePayKey = `madrasa_fee_payments_${feeKeySuffixForSync}`;
          try {
            const existingRaw = localStorage.getItem(feePayKey);
            let existingList: any[] = existingRaw ? JSON.parse(existingRaw) : [];
            if (deletedFeePaymentIds.size > 0) {
              existingList = existingList.filter((x: any) => !deletedFeePaymentIds.has(x.id));
            }
            if (hasCascadePaymentDelete) {
              existingList = existingList.filter(
                (x: any) =>
                  !deletedFeeRules.some(
                    (dr) =>
                      dr.cascadePayments &&
                      x.feeRuleId === dr.ruleId &&
                      (!dr.classLevel || normalizeHubClass(x.classLevel) === normalizeHubClass(dr.classLevel))
                  )
              );
            }
            if (updatedFeePayments.length > 0) {
              const updMap = new Map(updatedFeePayments.map((u) => [u.id, u]));
              existingList = existingList.map((x: any) => (updMap.has(x.id) ? { ...x, ...updMap.get(x.id) } : x));
            }
            const seen = new Set(existingList.map((x: any) => x.id));
            const merged = [
              ...incomingFeePayments.filter((x) => !seen.has(x.id) && !deletedFeePaymentIds.has(x.id)),
              ...existingList,
            ];
            localStorage.setItem(feePayKey, JSON.stringify(merged));
            dispatchHubSyncEvent("usthad_portal", "fees_updated");
          } catch {}
        }

        if (incomingFeeRefunds.length > 0 || incomingRefundReturns.length > 0) {
          const feeRefKey = `madrasa_fee_refunds_${feeKeySuffixForSync}`;
          try {
            const existingRaw = localStorage.getItem(feeRefKey);
            let existingRefs: any[] = existingRaw ? JSON.parse(existingRaw) : [];
            const seenRefIds = new Set(existingRefs.map((r: any) => r.id));
            existingRefs = [
              ...incomingFeeRefunds.filter((r) => !seenRefIds.has(r.id)),
              ...existingRefs,
            ];
            if (incomingRefundReturns.length > 0) {
              existingRefs = existingRefs.map((rf: any) => {
                const matchingEvs = incomingRefundReturns.filter((ir) => ir.refundId === rf.id);
                if (matchingEvs.length === 0) return rf;
                const existingEvIds = new Set((rf.events || []).map((ev: any) => ev.id));
                const nextEvents = [...(rf.events || [])];
                matchingEvs.forEach(({ event }) => {
                  if (!existingEvIds.has(event.id)) {
                    nextEvents.push(event);
                    existingEvIds.add(event.id);
                  }
                });
                const changeReturned = Math.min(
                  Number(rf.changeOwed) || 0,
                  nextEvents.reduce((s: number, ev: any) => s + (Number(ev.amount) || 0), 0)
                );
                const status =
                  changeReturned >= (Number(rf.changeOwed) || 0)
                    ? "returned"
                    : changeReturned > 0
                    ? "partial"
                    : "pending";
                return { ...rf, events: nextEvents, changeReturned, status };
              });
            }
            localStorage.setItem(feeRefKey, JSON.stringify(existingRefs));
            dispatchHubSyncEvent("usthad_portal", "fees_updated");
          } catch {}
        }

        if (incomingFeeRules.length > 0 || deletedFeeRules.length > 0) {
          const feeRuleKey = `madrasa_fee_rules_${feeKeySuffixForSync}`;
          try {
            const existingRaw = localStorage.getItem(feeRuleKey);
            const existingRules: any[] = existingRaw ? JSON.parse(existingRaw) : [...DEFAULT_FEE_RULES];
            const deletedIdSet = new Set(deletedFeeRules.map((d) => d.ruleId));
            const nextRules = existingRules.filter((r: any) => !deletedIdSet.has(r.id));
            incomingFeeRules.forEach((ir) => {
              if (deletedIdSet.has(ir.id)) return;
              const idx = nextRules.findIndex((r) => r.id === ir.id);
              if (idx !== -1) nextRules[idx] = ir;
              else nextRules.push(ir);
            });
            localStorage.setItem(feeRuleKey, JSON.stringify(nextRules));
            dispatchHubSyncEvent("usthad_portal", "fees_updated");
          } catch {}
        }

        const hasPinResets = Object.keys(pinResetMap).length > 0;
        if (incomingStudents.length > 0 || hasPinResets) {
          setStudents((prev) => {
            const withIncoming =
              incomingStudents.length > 0
                ? mergeMasterStudents(prev, incomingStudents, getDeletedTombstones(), {
                    autoCalculateMeeladCategory,
                  })
                : [...prev];
            const finalStudents = hasPinResets
              ? withIncoming.map((st) =>
                  pinResetMap[st.id]
                    ? {
                        ...st,
                        customPin: pinResetMap[st.id],
                        accessPin: pinResetMap[st.id],
                        updatedAt: new Date().toISOString(),
                      }
                    : st
                )
              : withIncoming;
            try { localStorage.setItem("madrasa_students", JSON.stringify(finalStudents)); } catch {}
            return finalStudents;
          });
        }

        if (hasPinResets) {
          if (currentRes?.classes) {
            const nextResClasses: Record<string, any[]> = {};
            Object.entries(currentRes.classes).forEach(([cKey, arr]) => {
              nextResClasses[cKey] = (arr || []).map((entry: any) =>
                pinResetMap[entry.studentId]
                  ? { ...entry, customPin: pinResetMap[entry.studentId], accessPin: pinResetMap[entry.studentId] }
                  : entry
              );
            });
            currentRes = { ...currentRes, classes: nextResClasses, updatedAt: new Date().toISOString() };
            resChanged = true;
          }
          cycleMap.forEach((c, cid) => {
            if (!c.records) return;
            let cycleUpdated = false;
            const nextRecords: TarbiyahCycle["records"] = { ...c.records };
            Object.keys(nextRecords).forEach((cKey) => {
              const clsMap = { ...(nextRecords[cKey] || {}) };
              let clsUpdated = false;
              Object.keys(clsMap).forEach((sid) => {
                if (pinResetMap[sid]) {
                  clsMap[sid] = {
                    ...clsMap[sid],
                    customPin: pinResetMap[sid],
                    accessPin: pinResetMap[sid],
                  };
                  clsUpdated = true;
                  cycleUpdated = true;
                }
              });
              if (clsUpdated) nextRecords[cKey] = clsMap;
            });
            if (cycleUpdated) {
              const updatedCycle: TarbiyahCycle = {
                ...c,
                schemaVersion: 2,
                records: nextRecords,
                updatedAt: new Date().toISOString(),
              };
              cycleMap.set(cid, updatedCycle);
              tarChanged = true;
              markTarbiyahCycleTouched(updatedCycle);
            }
          });
        }

        if (resChanged) {
          saveLocalMadrasaResults(currentRes);
          dispatchHubSyncEvent("usthad_portal", "results_updated");
        }

        if (tarChanged) {
          saveTarbiyahV2StoreLocally(canonicalTarId, {
            schemaVersion: 2,
            activeCycleId: tarStore.activeCycleId,
            cycles: Array.from(cycleMap.values()),
            deletedIds: tarStore.deletedIds,
            updatedAt: new Date().toISOString(),
          });
        }

        const failedTarbiyahPatchIds = new Set<string>();
        if (touchedTarbiyahCycles.size > 0 && db && auth?.currentUser?.uid) {
          for (const [, entry] of touchedTarbiyahCycles.entries()) {
            const syncRes = await syncTarbiyahCycleToFirestore(entry.cycle, auth.currentUser.uid);
            if (!syncRes.ok) {
              entry.patchIds.forEach((pid) => failedTarbiyahPatchIds.add(pid));
            }
          }
        }

        if (tarChanged) {
          dispatchHubSyncEvent("usthad_portal", "tarbiyah_updated");
        }

        const ackableIds = appliedIds.filter((pid) => !failedTarbiyahPatchIds.has(pid));
        if (ackableIds.length > 0) {
          await ackSadarPatches(currentUser.uid, ackableIds);
        }
        if (tarChanged || resChanged || incomingStudents.length > 0 || hasPinResets) {
          void pushSadarUsthadPortalSnapshotRef.current();
          if (incomingStudents.length > 0 || hasPinResets) {
            void syncToCloudRef.current(false, { silent: true });
          }
        }

        if (lockedUsthadAlerts.length > 0) {
          const alertById = new Map(lockedUsthadAlerts.map((a) => [a.usthadId, a]));
          setUsthads((prev) => {
            const next = prev.map((u) => {
              const al = alertById.get(u.id);
              if (!al) return u;
              return {
                ...u,
                isPinLocked: true,
                pinLockedAt: al.lockedAt,
                failedPinAttempts: al.attempts,
                updatedAt: new Date().toISOString(),
              };
            });
            const savedU = saveCentralUsthads(next, madrasaRegNo || madrasaName || "demo_madrasa");
            latestUsthadsRef.current = savedU;
            return savedU;
          });
          const names = lockedUsthadAlerts.map((a) => a.usthadName || a.usthadId).join(", ");
          showToast(
            lang === "ml"
              ? `🔒 ${names} ഉസ്താദിന്റെ അക്കൗണ്ട് 5 തെറ്റായ PIN ശ്രമങ്ങൾ കാരണം ലോക്ക് ആയി! സെൻട്രൽ ഹബിൽ നിന്ന് അൺലോക്ക് ചെയ്യാം.`
              : `🔒 Usthad account locked (${names}) after 5 failed PIN attempts! Open Central Hub to unlock & issue a new PIN.`,
            "warning",
            lang === "ml" ? "ഉസ്താദ് അക്കൗണ്ട് ലോക്ക്" : "Usthad Account Locked"
          );
        }

        const totalChanges = mergedStudentCount + mergedMarksCount + mergedTarbiyahCount + mergedFeeCount;
        if (totalChanges > 0 && !(tarChanged || resChanged || incomingStudents.length > 0 || hasPinResets)) {
          scheduleSadarPortalSnapshotPush(300);
        }
        if (totalChanges > 0 && lockedUsthadAlerts.length === 0) {
          showToast(
            lang === "ml"
              ? `☁️ ഉസ്താദ് / രക്ഷിതാക്കളുടെ ഫോണുകളിൽ നിന്ന് ${totalChanges} പുതിയ മാറ്റങ്ങൾ ക്ലൗഡിലേക്ക് സിങ്ക് ചെയ്തു!`
              : `☁️ Synced ${totalChanges} update(s) from Usthad & Parent portals!`,
            "success",
            lang === "ml" ? "തത്സമയ ക്ലൗഡ് സിങ്ക്" : "Live Portal Sync"
          );
        } else if (opts?.manual && totalChanges === 0 && lockedUsthadAlerts.length === 0) {
          showToast(
            lang === "ml"
              ? "പുതിയ മാറ്റങ്ങളൊന്നുമില്ല — ക്ലൗഡ് ഡാറ്റ അപ്‌ഡേറ്റ് ആണ്!"
              : "No new portal updates — everything is up to date!",
            "info"
          );
        }
      } catch {
      } finally {
        isRunning = false;
        if (opts?.manual) setIsPullingRemotePatches(false);
      }
    };

    syncRemotePatchesRef.current = syncRemotePatches;
    void syncRemotePatches();
    const onFocusSync = () => {
      if (Date.now() - lastPullAt >= 60_000) {
        void syncRemotePatches();
      }
    };
    window.addEventListener("focus", onFocusSync);
    return () => {
      syncRemotePatchesRef.current = null;
      window.removeEventListener("focus", onFocusSync);
    };
  }, [currentUser?.uid, madrasaRegNo, madrasaName, academicYear, activeTimetableId, autoCalculateMeeladCategory, lang]);

  // Unified global action feedback popup toasts
  interface GlobalToast {
    id: string;
    type: "success" | "info" | "warning" | "error";
    title?: string;
    message: string;
  }
  const [globalToast, setGlobalToast] = useState<GlobalToast | null>(null);

  const showToast = (message: string, type: "success" | "info" | "warning" | "error" = "success", title?: string) => {
    const id = Math.random().toString(36).substring(7);
    setGlobalToast({ id, type, title, message });
    setTimeout(() => {
      setGlobalToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  };
  showToastRef.current = showToast;

  const handleResetSignatureDefaults = () => {
    const defaults = getDefaultSignatureLabels(madrasaName);
    setSignatureLabelsCustomized(false);
    setClassSignatureLabel(defaults.classSignatureLabel);
    setHeadSignatureLabel(defaults.headSignatureLabel);
    try {
      localStorage.removeItem("signature_labels_customized");
      localStorage.setItem("class_signature_label", defaults.classSignatureLabel);
      localStorage.setItem("head_signature_label", defaults.headSignatureLabel);
    } catch {}
    showToast(
      lang === "ml"
        ? "സ്ഥാപനത്തിന്റെ പേര് അനുസരിച്ച് ഒപ്പ് ലേബലുകൾ ഓട്ടോ-ഡിഫോൾട്ടിലേക്ക് മാറ്റി!"
        : "Signature labels reset to institution auto-defaults!",
      "success"
    );
  };

  // Portal & Submissions SaaS States
  const [isPortalRoute, setIsPortalRoute] = useState(() => {
    return window.location.search.includes("portal=true") || window.location.pathname === "/portal";
  });

  const parsePublicPageFromLocation = (): { page: PublicPageSlug | null; article?: string } => {
    const pathname = window.location.pathname.replace(/\/+$/, "").toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const pageParam = (params.get("page") || "").toLowerCase();
    const articleParam = params.get("article") || undefined;

    if (pathname === "/guides" || pageParam === "guides") return { page: "guides", article: articleParam };
    if (pathname === "/about" || pageParam === "about") return { page: "about" };
    if (pathname === "/privacy" || pageParam === "privacy") return { page: "privacy" };
    if (pathname === "/terms" || pageParam === "terms") return { page: "terms" };
    if (pathname === "/contact" || pageParam === "contact") return { page: "contact" };
    return { page: null };
  };

  const [activePublicPage, setActivePublicPage] = useState<PublicPageSlug>(() => {
    return parsePublicPageFromLocation().page || "guides";
  });
  const [activeGuideSlug, setActiveGuideSlug] = useState<string | undefined>(() => {
    return parsePublicPageFromLocation().article;
  });

  // Navigation View State (Landing Page, Public Info Pages, Central Hub, Workspace, Result Manager, Result Portal, Tarbiyah Suite, Tarbiyah Portal, Dedicated Usthad Portal, Unified Parent Portal, Meelad Fest Suite/Portal/Judge)
  const [activeAppView, setActiveAppView] = useState<"workspace" | "landing" | "public_info" | "central_hub" | "result_manager" | "result_portal" | "tarbiyah_suite" | "tarbiyah_portal" | "usthad_portal" | "parent_portal" | "meelad_suite" | "meelad_portal" | "meelad_judge" | "fee_manager">(() => {
    const search = window.location.search;
    const hash = window.location.hash;
    const params = new URLSearchParams(search);
    if (parsePublicPageFromLocation().page) {
      return "public_info";
    }
    if (search.includes("view=parent-portal") || search.includes("portal=parent") || hash === "#parent-portal") {
      return "parent_portal";
    }
    if (search.includes("view=usthad") || search.includes("portal=usthad") || hash === "#usthad") {
      return "usthad_portal";
    }
    if (search.includes("view=meelad-portal") || search.includes("portal=meelad")) {
      return "meelad_portal";
    }
    if (search.includes("view=meelad-judge")) {
      return "meelad_judge";
    }
    if (search.includes("view=meelad") || search.includes("app=meelad") || hash === "#meelad") {
      return "meelad_suite";
    }
    if (search.includes("view=tarbiyah-portal") || search.includes("portal=tarbiyah")) {
      return "parent_portal";
    }
    if (search.includes("view=tarbiyah") || search.includes("app=tarbiyah") || hash === "#tarbiyah") {
      return "tarbiyah_suite";
    }
    if (search.includes("view=hub") || search.includes("app=hub") || search.includes("unlockUsthad=") || hash === "#hub") {
      return "central_hub";
    }
    if (
      params.get("view") === "result-admin" ||
      params.get("app") === "result" ||
      hash === "#result"
    ) {
      return "result_manager";
    }
    if (params.get("view") === "result" || params.get("portal") === "result") {
      return "result_portal";
    }
    if (search.includes("view=fee") || search.includes("app=fee") || hash === "#fee") {
      return "fee_manager";
    }
    if (search.includes("view=admin") || search.includes("view=superadmin") || search.includes("admin=true") || hash === "#admin" || hash === "#superadmin") {
      return "workspace";
    }
    if (search.includes("view=workspace") || hash === "#workspace") {
      return "workspace";
    }
    if (search.includes("view=landing") || hash === "#landing") {
      return "landing";
    }
    const savedSession = sessionStorage.getItem("madrasa_active_view");
    if (savedSession === "workspace" || savedSession === "central_hub" || savedSession === "result_manager" || savedSession === "tarbiyah_suite" || savedSession === "meelad_suite" || savedSession === "fee_manager") {
      return savedSession as any;
    }
    // Default entry is the Landing Page as requested!
    return "landing";
  });
  activeAppViewRef.current = activeAppView;

  // On-demand hydration + scoped real-time listeners for heavy workspace modules (timetables & seating)
  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid || !db) return;
    if (uid.startsWith("demo_") || uid.startsWith("superadmin_")) return;
    if (!auth.currentUser || auth.currentUser.uid !== uid) return;

    const neededModules: WorkspaceModuleName[] =
      activeAppView === "workspace"
        ? ["timetables", "seating"]
        : activeAppView === "result_manager"
        ? ["timetables"]
        : [];
    if (neededModules.length === 0) return;

    const missing = neededModules.filter(
      (m) => loadedWorkspaceModulesRef.current.uid !== uid || !loadedWorkspaceModulesRef.current.loaded[m]
    );

    let cancelled = false;
    if (missing.length > 0) {
      void fetchModularWorkspaceFromFirestore(uid, missing)
        .then((res) => {
          if (!cancelled && res.exists && res.data) {
            applyRemoteModuleSnapshotRef.current(res.data);
          }
        })
        .catch(() => {});
    }

    if (activeAppView !== "workspace") return;
    const unsubs = (["timetables", "seating"] as const).map((modName) => {
      const modRef = doc(db, "institutions", uid, "data", modName);
      return onSnapshot(
        modRef,
        (snap) => {
          if (!snap.exists() || snap.metadata.hasPendingWrites) return;
          applyRemoteModuleSnapshotRef.current(snap.data());
        },
        (error) => {
          console.warn(`Real-time Firestore listener (${modName}) offline/cached mode:`, error.message);
        }
      );
    });

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [currentUser?.uid, activeAppView]);

  // Keep browser Back/Forward synced with all peer apps, Central Hub & landing routes
  useEffect(() => {
    const handlePopState = () => {
      const curSearch = window.location.search;
      const params = new URLSearchParams(curSearch);
      const view = params.get("view");
      const portal = params.get("portal");
      if (view === "parent-portal" || portal === "parent") {
        setActiveAppView("parent_portal");
        return;
      }
      if (view === "usthad" || portal === "usthad") {
        setActiveAppView("usthad_portal");
        return;
      }
      if (view === "meelad-portal" || portal === "meelad") {
        setActiveAppView("meelad_portal");
        return;
      }
      if (view === "meelad-judge") {
        setActiveAppView("meelad_judge");
        return;
      }
      if (view === "result" || portal === "result") {
        setActiveAppView("result_portal");
        return;
      }
      if (view === "tarbiyah-portal" || portal === "tarbiyah") {
        setActiveAppView("parent_portal");
        return;
      }
      if (view === "hub" || params.get("app") === "hub" || window.location.hash === "#hub") {
        sessionStorage.setItem("madrasa_active_view", "central_hub");
        setActiveAppView("central_hub");
        return;
      }
      if (view === "workspace" || window.location.hash === "#workspace") {
        sessionStorage.setItem("madrasa_active_view", "workspace");
        setActiveAppView("workspace");
        return;
      }
      if (view === "tarbiyah" || params.get("app") === "tarbiyah" || window.location.hash === "#tarbiyah") {
        sessionStorage.setItem("madrasa_active_view", "tarbiyah_suite");
        setActiveAppView("tarbiyah_suite");
        return;
      }
      if (view === "result-admin" || params.get("app") === "result" || window.location.hash === "#result") {
        sessionStorage.setItem("madrasa_active_view", "result_manager");
        setActiveAppView("result_manager");
        return;
      }
      if (view === "meelad" || window.location.hash === "#meelad") {
        sessionStorage.setItem("madrasa_active_view", "meelad_suite");
        setActiveAppView("meelad_suite");
        return;
      }
      if (view === "fee" || params.get("app") === "fee" || window.location.hash === "#fee") {
        sessionStorage.setItem("madrasa_active_view", "fee_manager");
        setActiveAppView("fee_manager");
        return;
      }
      const parsed = parsePublicPageFromLocation();
      if (parsed.page) {
        setActivePublicPage(parsed.page);
        setActiveGuideSlug(parsed.article);
        setActiveAppView("public_info");
      } else if (window.location.pathname === "/" && !window.location.search) {
        sessionStorage.removeItem("madrasa_active_view");
        setActiveAppView("landing");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Enforce Login for Administrative Views (Public visitors only see landing page & login)
  useEffect(() => {
    const isExplicitDemo = typeof window !== "undefined" && (window.location.search.includes("demo=true") || window.location.hash.includes("demo"));
    const protectedViews = ["workspace", "central_hub", "result_manager", "tarbiyah_suite", "fee_manager", "meelad_suite"];
    if (protectedViews.includes(activeAppView) && !currentUser && !isExplicitDemo) {
      setActiveAppView("landing");
      setIsAuthModalOpen(true);
    }
  }, [activeAppView, currentUser]);

  // Ensure authenticated users are strictly in Live Production Mode (clear demo sandbox)
  useEffect(() => {
    if (currentUser && !currentUser.uid?.startsWith("demo_")) {
      setDemoSandboxActive(false);
      setIsDemoMode(false);
    }
  }, [currentUser]);

  const [appSystemConfig, setAppSystemConfig] = useState<SystemConfig>(() => getLocalSystemConfig());

  useEffect(() => {
    fetchRemoteSystemConfig().then(cfg => {
      if (cfg) setAppSystemConfig(cfg);
    });
    const onSystemConfigUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<SystemConfig>)?.detail;
      if (detail && typeof detail === "object") {
        setAppSystemConfig({ ...defaultSystemConfig, ...detail });
      } else {
        setAppSystemConfig(getLocalSystemConfig());
      }
    };
    window.addEventListener("system-config-updated", onSystemConfigUpdated);
    return () => window.removeEventListener("system-config-updated", onSystemConfigUpdated);
  }, []);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [isSubmissionsLoading, setIsSubmissionsLoading] = useState(false);
  const [portalSearch, setPortalSearch] = useState("");
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const [showPortalSimulation, setShowPortalSimulation] = useState(false);

  // Load submissions from Express Server API (SuperAdmin only) with transient-retry resilience
  const fetchSubmissions = async (retries = 2) => {
    if (!isVerifiedSuperAdmin) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }
    setIsSubmissionsLoading(true);
    try {
      const authHeaders = await getSuperAdminAuthHeaders(false);
      let lastErr: unknown = null;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const response = await fetch("/api/submissions", {
            headers: {
              ...authHeaders,
              Accept: "application/json"
            }
          });
          if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
          }
          const contentType = response.headers.get("content-type") || "";
          const text = await response.text();
          if (!contentType.includes("application/json") && text.trim().startsWith("<")) {
            throw new Error("Received HTML instead of JSON");
          }
          const data = JSON.parse(text);
          setSubmissions(Array.isArray(data?.submissions) ? data.submissions : []);
          return;
        } catch (err) {
          lastErr = err;
          if (attempt < retries) {
            await new Promise(resolve => setTimeout(resolve, 800 * (attempt + 1)));
          }
        }
      }
      if (lastErr) {
        console.warn("Submissions sync deferred (server unavailable):", lastErr);
      }
    } finally {
      setIsSubmissionsLoading(false);
    }
  };

  useEffect(() => {
    if (isVerifiedSuperAdmin) {
      fetchSubmissions();
    }
  }, [isVerifiedSuperAdmin]);

  // --- SAVE TO LOCALSTORAGE ---
  useEffect(() => {
    localStorage.setItem("madrasa_students", JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem("madrasa_halls", JSON.stringify(halls));
  }, [halls]);

  useEffect(() => {
    localStorage.setItem("madrasa_class_shifts", JSON.stringify(classShiftMap));
  }, [classShiftMap]);

  useEffect(() => {
    localStorage.setItem("madrasa_name", madrasaName);
  }, [madrasaName]);

  useEffect(() => {
    localStorage.setItem("madrasa_reg_no", madrasaRegNo);
  }, [madrasaRegNo]);

  useEffect(() => {
    localStorage.setItem("madrasa_place", madrasaPlace);
  }, [madrasaPlace]);

  useEffect(() => {
    localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(classDivisionsMap));
  }, [classDivisionsMap]);

  useEffect(() => {
    localStorage.setItem("label_page_width", pageWidth.toString());
  }, [pageWidth]);

  useEffect(() => {
    localStorage.setItem("label_page_height", pageHeight.toString());
  }, [pageHeight]);

  useEffect(() => {
    localStorage.setItem("label_height", labelHeight.toString());
  }, [labelHeight]);

  useEffect(() => {
    localStorage.setItem("label_width", labelWidth.toString());
  }, [labelWidth]);

  useEffect(() => {
    localStorage.setItem("label_top_margin", topMargin.toString());
  }, [topMargin]);

  useEffect(() => {
    localStorage.setItem("label_side_margin", sideMargin.toString());
  }, [sideMargin]);

  useEffect(() => {
    localStorage.setItem("label_vertical_pitch", verticalPitch.toString());
  }, [verticalPitch]);

  useEffect(() => {
    localStorage.setItem("label_horizontal_pitch", horizontalPitch.toString());
  }, [horizontalPitch]);

  useEffect(() => {
    localStorage.setItem("label_cols", labelCols.toString());
  }, [labelCols]);

  useEffect(() => {
    localStorage.setItem("label_rows", labelRows.toString());
  }, [labelRows]);

  // Persist all print preferences
  useEffect(() => {
    localStorage.setItem("madrasa_print_target", printTarget);
  }, [printTarget]);

  useEffect(() => {
    localStorage.setItem("madrasa_selected_print_targets", JSON.stringify(selectedPrintTargets));
  }, [selectedPrintTargets]);

  useEffect(() => {
    localStorage.setItem("madrasa_preview_doc_view", previewDocView);
  }, [previewDocView]);

  useEffect(() => {
    localStorage.setItem("madrasa_print_hall", selectedPrintHall);
  }, [selectedPrintHall]);

  useEffect(() => {
    localStorage.setItem("madrasa_print_class", selectedPrintClass);
  }, [selectedPrintClass]);

  useEffect(() => {
    localStorage.setItem("madrasa_print_division", selectedPrintDivision);
  }, [selectedPrintDivision]);

  useEffect(() => {
    localStorage.setItem("madrasa_print_shift", selectedPrintShift);
  }, [selectedPrintShift]);

  useEffect(() => {
    localStorage.setItem("madrasa_print_distribution_day", selectedDistributionDay.toString());
  }, [selectedDistributionDay]);

  useEffect(() => {
    localStorage.setItem("madrasa_print_show_timetable", showExamTimetableOnLabel.toString());
  }, [showExamTimetableOnLabel]);


  useEffect(() => {
    localStorage.setItem("madrasa_label_preset", labelPreset);
  }, [labelPreset]);

  useEffect(() => {
    localStorage.setItem("madrasa_sticker_border_style", stickerBorderStyle);
  }, [stickerBorderStyle]);

  useEffect(() => {
    localStorage.setItem("madrasa_start_sticker_slot", startStickerSlot.toString());
  }, [startStickerSlot]);

  useEffect(() => {
    localStorage.setItem("madrasa_attendance_type", attendanceType);
  }, [attendanceType]);

  useEffect(() => {
    localStorage.setItem("madrasa_attendance_days", attendanceDays.toString());
  }, [attendanceDays]);

  useEffect(() => {
    localStorage.setItem("madrasa_attendance_group_by", attendanceGroupBy);
  }, [attendanceGroupBy]);

  useEffect(() => {
    localStorage.setItem("madrasa_shifts_mode", shiftsMode);
    if (shiftsMode === "single") {
      setActiveShift("Shift 1");
    }
  }, [shiftsMode]);

  // State for showing advanced customizer (Admin only)
  const [showAdvancedLabelCustomizer, setShowAdvancedLabelCustomizer] = useState(false);

  // Standard pre-populated Classes (Class 1 to 12) & Divisions (A, B, C, D)
  const DEFAULT_CLASSES = React.useMemo(() => [
    "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6",
    "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"
  ], []);
  const DEFAULT_DIVISIONS = React.useMemo(() => ["A", "B", "C", "D"], []);

  // Helper to format any date input into dd MMM yyyy (e.g., "18 Jul 2026")
  const formatToDdMmmYyyy = (dateStr: any): string => {
    if (!dateStr) return "";
    const trimmed = String(dateStr).trim();
    if (/^Day\s+\d+/i.test(trimmed)) return trimmed;
    if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/.test(trimmed)) {
      return trimmed;
    }
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const clean = trimmed.replace(/\s*\([A-Za-z]+\)/g, "").trim();

    const ymdMatch = clean.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
    if (ymdMatch) {
      const y = ymdMatch[1];
      const mIdx = Math.max(0, Math.min(11, parseInt(ymdMatch[2], 10) - 1));
      const d = ymdMatch[3].padStart(2, "0");
      return `${d} ${months[mIdx]} ${y}`;
    }

    const dmyMatch = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
    if (dmyMatch) {
      const d = dmyMatch[1].padStart(2, "0");
      const mIdx = Math.max(0, Math.min(11, parseInt(dmyMatch[2], 10) - 1));
      const y = dmyMatch[3];
      return `${d} ${months[mIdx]} ${y}`;
    }

    const mmmMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]{3})(?:\s+(\d{4}))?$/);
    if (mmmMatch) {
      const d = mmmMatch[1].padStart(2, "0");
      const mStr = mmmMatch[2].slice(0, 1).toUpperCase() + mmmMatch[2].slice(1, 3).toLowerCase();
      const y = mmmMatch[3] || new Date().getFullYear().toString();
      return `${d} ${mStr} ${y}`;
    }

    return trimmed;
  };

  // Compact date representation like "18 Jul" (used on desk labels, slips, and attendance sheets)
  const formatDateShort = (dateStr: any): string => {
    const formatted = formatToDdMmmYyyy(dateStr);
    if (!formatted) return "";
    if (/^Day\s+\d+/i.test(formatted)) return formatted;
    const parts = formatted.split(" ");
    if (parts.length >= 2) {
      return `${parts[0]} ${parts[1]}`;
    }
    return formatted.slice(0, 6);
  };

  // Helper to convert date string into YYYY-MM-DD for standard <input type="date" />
  const toDateInputValue = (dateStr: any): string => {
    if (!dateStr) return "";
    const trimmed = String(dateStr).trim();
    if (/^Day\s+\d+/i.test(trimmed)) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const clean = trimmed.replace(/\s*\([A-Za-z]+\)/g, "").trim();
    const ymdMatch = clean.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
    if (ymdMatch) {
      return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, "0")}-${ymdMatch[3].padStart(2, "0")}`;
    }
    const dmyMatch = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, "0");
      const month = dmyMatch[2].padStart(2, "0");
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }
    const mmmMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]{3})(?:\s+(\d{4}))?$/);
    if (mmmMatch) {
      const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
      const day = mmmMatch[1].padStart(2, "0");
      const mIdx = months.indexOf(mmmMatch[2].toLowerCase());
      const year = mmmMatch[3] || new Date().getFullYear().toString();
      if (mIdx !== -1) {
        const month = String(mIdx + 1).padStart(2, "0");
        return `${year}-${month}-${day}`;
      }
    }
    return "";
  };

  // Predefined Standard Madrasa & School Madrasa Subjects List for Dropdown Selection
  const MADRASA_SUBJECT_OPTIONS = [
    {
      group: "📖 വിശുദ്ധ ഖുർആൻ & തജ്‌വീദ് (Quran & Thajweed)",
      groupEn: "Quran & Thajweed",
      subjects: [
        "ഖുർആൻ (Holy Quran)",
        "തജ്‌വീദ് (Thajweed)",
        "ഹിഫ്ദ് (Hifdh)",
        "ഖുർആൻ / തജ്‌വീദ് (Quran & Thajweed)",
        "ഖുർആൻ പാരായണം (Quran Thilavath)",
        "തജ്‌വീദ് / ഹിഫ്ദ് (Thajweed & Hifdh)"
      ]
    },
    {
      group: "⚖️ ഫിഖ്ഹ് / കർമ്മശാസ്ത്രം (Fiqh)",
      groupEn: "Fiqh & Jurisprudence",
      subjects: [
        "ഫിഖ്ഹ് (Fiqh)",
        "ഉസൂലുൽ ഫിഖ്ഹ് (Usoolul Fiqh)",
        "ഫിഖ്ഹ് & അഖീദ (Fiqh & Aqeedah)",
        "ദീനിയ്യാത്ത് & ഫിഖ്ഹ് (Deeniyath & Fiqh)",
        "കർമ്മശാസ്ത്രം / ഫിഖ്ഹ് (Fiqh)",
        "ഫറാഇദ് (Farayidh / Inheritance Laws)"
      ]
    },
    {
      group: "✨ അഖീദ & തൗഹീദ് (Aqeedah & Belief)",
      groupEn: "Aqeedah & Theology",
      subjects: [
        "അഖീദ (Aqeedah)",
        "തൗഹീദ് (Thowheed)",
        "ഈമാൻ കാര്യങ്ങൾ (Articles of Faith)",
        "തൗഹീദ് & അഖീദ (Thowheed & Aqeedah)",
        "വിശ്വാസ കാര്യങ്ങൾ / അഖീദ (Aqeedah)"
      ]
    },
    {
      group: "📜 തഫ്സീർ & ഹദീസ് (Thafseer & Hadith)",
      groupEn: "Thafseer & Hadith",
      subjects: [
        "തഫ്സീർ (Thafseer)",
        "ഹദീസ് (Hadith)",
        "തഫ്സീർ / ഹദീസ് (Thafseer & Hadith)",
        "ഉസൂലുൽ ഹദീസ് (Musthalahul Hadith)",
        "ഖുർആൻ സ്റ്റഡീസ് & തഫ്സീർ (Quran Studies)"
      ]
    },
    {
      group: "🏛️ താരീഖ് & സീറ (Islamic History)",
      groupEn: "Islamic History & Seerah",
      subjects: [
        "താരീഖ് (Thareekh / Islamic History)",
        "സീറത്തുന്നബവിയ്യ (Seerathunnabaviyya)",
        "താരീഖ് / സീറ (Thareekh & Seerah)",
        "ഖുലഫാഉർറാശിദൂൻ (Khulafa-e-Rashideen)",
        "ഇസ്‌ലാമിക ചരിത്രം & സംസ്കാരം (Islamic Heritage)"
      ]
    },
    {
      group: "🌱 അഖ്‌ലാഖ്, തസവ്വുഫ് & ദുആ (Morals & Adhkar)",
      groupEn: "Akhlaq, Morals & Supplications",
      subjects: [
        "അഖ്‌ലാഖ് (Akhlaq / Islamic Morals)",
        "തസവ്വുഫ് / അഖ്‌ലാഖ് (Thasawwuf & Morals)",
        "അദബ് / മര്യാദകൾ (Islamic Manners)",
        "ദുആ & അദ്കാർ (Dua & Adhkar)",
        "ഇസ്‌ലാമിക് മോറൽസ് & അഖ്‌ലാഖ് (Moral Values)"
      ]
    },
    {
      group: "✍️ ലിസാൻ & അറബിക് ഭാഷ (Arabic Language)",
      groupEn: "Arabic Language & Grammar",
      subjects: [
        "ലിസാൻ (Lisan-ul-Quran)",
        "ലിസാനുൽ ഖുർആൻ (Lisan-ul-Quran)",
        "ദുറൂസുല്ലുഗ (Duroosul Lugha)",
        "നഹ്‌വ് & സർഫ് (Nahv & Sarf)",
        "ബലാഗ / ലിസാൻ (Balagha)",
        "ഇംലാഅ് & ഖത്ത് (Dictation & Writing)",
        "അറബിക് പാഠാവലി (Arabic Reader)",
        "കമ്യൂണിക്കേറ്റീവ് അറബിക് (Communicative Arabic)"
      ]
    },
    {
      group: "🏫 സ്കൂൾ മദ്റസ & ജനറൽ (School Madrasa & General)",
      groupEn: "School Madrasa & General",
      subjects: [
        "ഇസ്‌ലാമിക് സ്റ്റഡീസ് (Islamic Studies)",
        "ദീനിയ്യാത്ത് (Deeniyath)",
        "ഇംഗ്ലീഷ് (English)",
        "മലയാളം (Malayalam)",
        "കണക്ക് / ഗണിതം (Mathematics)",
        "ജനറൽ സയൻസ് (Science)",
        "സോഷ്യൽ സയൻസ് (Social Studies)",
        "കമ്പ്യൂട്ടർ സയൻസ് (Computer)",
        "പൊതുവിജ്ഞാനം (General Knowledge / GK)"
      ]
    }
  ];

  const [, setDirectoryVersion] = React.useState(0);
  React.useEffect(() => {
    const handleDirUpdate = () => setDirectoryVersion(v => v + 1);
    window.addEventListener("subjects-directory-updated", handleDirUpdate);
    return () => window.removeEventListener("subjects-directory-updated", handleDirUpdate);
  }, []);

  // Fetch official board timetables once on app mount via Zero-Cost Server API (skip on standalone portal views!)
  React.useEffect(() => {
    if (
      activeAppView === "parent_portal" ||
      activeAppView === "usthad_portal" ||
      activeAppView === "meelad_portal" ||
      activeAppView === "result_portal"
    ) {
      return;
    }
    fetchOfficialTimetables().catch(() => {});
  }, [applyOfficialBoardsList, activeAppView]);

  // Real-time sync: when Super Admin updates official timetables in same browser, immediately apply!
  React.useEffect(() => {
    const handleOfficialUpdate = (evt: Event) => {
      const customEvt = evt as CustomEvent;
      if (customEvt?.detail?.timetables && Array.isArray(customEvt.detail.timetables)) {
        applyOfficialBoardsList(customEvt.detail.timetables, customEvt.detail?.board?.id);
      } else {
        fetchOfficialTimetables().catch(() => {});
      }
    };
    window.addEventListener("official-timetable-updated", handleOfficialUpdate);
    return () => window.removeEventListener("official-timetable-updated", handleOfficialUpdate);
  }, [applyOfficialBoardsList]);

  // When Timetable modal opens, only fetch if officialBoards is empty
  React.useEffect(() => {
    if (showTimetableModal && officialBoards.length === 0) {
      fetchOfficialTimetables().catch(() => {});
    }
  }, [showTimetableModal, officialBoards.length]);

  const ALL_STANDARD_SUBJECTS = React.useMemo(() => {
    const list = new Set<string>();
    MADRASA_SUBJECT_OPTIONS.forEach(g => g.subjects.forEach(s => list.add(s)));
    Object.values(MASTER_SUBJECTS_DIRECTORY).forEach(arr => {
      arr.forEach(item => {
        list.add(item.nameMl);
        list.add(`${item.nameMl} (${item.nameEn})`);
      });
    });
    return Array.from(list);
  }, []);

  // Helper to get or fallback timetable for a class
  const getTimetableForClass = (classLevel: string, daysCount?: number) => {
    const plainNum = classLevel ? classLevel.replace(/\D/g, "") : "";
    const normKey = normalizeClassKey(classLevel);
    const withClassPrefix = plainNum ? `Class ${plainNum}` : "";

    // Official SKJMCC Exam Dates: 18-07-2026 to 23-07-2026
    const defaultExamDates = [
      "18-07-2026 (Sat)",
      "19-07-2026 (Sun)",
      "20-07-2026 (Mon)",
      "21-07-2026 (Tue)",
      "22-07-2026 (Wed)",
      "23-07-2026 (Thu)"
    ];

    // 1. Check local state (which is kept synced with Super Admin's official timetable)
    const rawUserEntries = classTimetableMap[classLevel] 
      || (withClassPrefix ? classTimetableMap[withClassPrefix] : undefined)
      || (plainNum ? classTimetableMap[plainNum] : undefined)
      || classTimetableMap[normKey];

    // Universal subject directory validation for all classes (allow custom and user-added subjects)
    let userEntries = rawUserEntries;
    if (Array.isArray(rawUserEntries)) {
      const isCorrupted = false;
      if (isCorrupted) {
        userEntries = undefined;
      }
    }

    if (activeTimetable?.isBlank) {
      if (userEntries && Array.isArray(userEntries) && userEntries.length > 0) {
        return userEntries.filter(Boolean).map((s: any, idx: number) => ({
          dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
          dateStr: (s && typeof s === "object" && s.dateStr) ? formatDateWithDay(s.dateStr) : "",
          subject: (s && typeof s === "object" && s.subject) || "",
          timeStr: (s && typeof s === "object" && s.timeStr) || "06:30 AM - 08:30 AM"
        }));
      }
      return [];
    }

    if (userEntries && Array.isArray(userEntries) && userEntries.length > 0 && userEntries.some(e => e && e.dateStr && !String(e.dateStr).startsWith("Day "))) {
      return userEntries.filter(Boolean).map((s: any, idx: number) => ({
        dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
        dateStr: (s && typeof s === "object" && s.dateStr && !String(s.dateStr).startsWith("Day ")) 
          ? formatDateWithDay(s.dateStr) 
          : (defaultExamDates[idx] || formatDateWithDay(`2026-07-${18 + idx}`)),
        subject: (s && typeof s === "object" && s.subject) || "",
        timeStr: (s && typeof s === "object" && s.timeStr) || "06:30 AM - 08:30 AM"
      }));
    }

    // 2. Direct lookup in loaded SuperAdmin official boards (Primary Source of Truth from Super Admin)
    if (officialBoards.length > 0) {
      const activeBoard = officialBoards.find(b => b.isDefault) || officialBoards.find(b => b.id === (activeBoardMetadata?.boardId || selectedBoardIdToLoad)) || officialBoards[0];
      if (activeBoard && activeBoard.classes && typeof activeBoard.classes === "object") {
        let boardSubjs = activeBoard.classes[classLevel] 
          || (withClassPrefix ? activeBoard.classes[withClassPrefix] : undefined)
          || (plainNum ? activeBoard.classes[plainNum] : undefined)
          || activeBoard.classes[normKey];
        
        if (Array.isArray(boardSubjs)) {
          const isCorrupted = false;
          if (isCorrupted) {
            boardSubjs = undefined;
          }
        }

        if (Array.isArray(boardSubjs) && boardSubjs.length > 0) {
          return boardSubjs.filter(Boolean).map((s: any, idx: number) => ({
            dayNum: (s && typeof s === "object" && s.dayNum) || idx + 1,
            dateStr: (s && typeof s === "object" && s.dateStr && !String(s.dateStr).startsWith("Day ")) 
              ? formatDateWithDay(s.dateStr) 
              : (defaultExamDates[idx] || formatDateWithDay(`2026-07-${18 + idx}`)),
            subject: (s && typeof s === "object" && s.subject) || "",
            timeStr: (s && typeof s === "object" && s.timeStr) || "06:30 AM - 08:30 AM"
          }));
        }
      }
    }

    // 3. Fallback to default official board directly
    const defaultBoard = DEFAULT_OFFICIAL_TIMETABLES.find(b => b.isDefault) || DEFAULT_OFFICIAL_TIMETABLES[0];
    const defaultSubjs = defaultBoard?.classes[classLevel] || defaultBoard?.classes[withClassPrefix] || defaultBoard?.classes[plainNum];
    if (defaultSubjs && Array.isArray(defaultSubjs) && defaultSubjs.length > 0) {
      return defaultSubjs.map((s: any, idx: number) => ({
        dayNum: s.dayNum || idx + 1,
        dateStr: s.dateStr ? formatDateWithDay(s.dateStr) : `Day ${idx + 1}`,
        subject: s.subject || "",
        timeStr: s.timeStr || "06:30 AM - 08:30 AM"
      }));
    }

    const syllabusList = getSubjectsForClass(classLevel);
    const totalDays = daysCount || (syllabusList.length > 0 ? syllabusList.length : 5);

    return Array.from({ length: totalDays }, (_, i) => {
      const dayNum = i + 1;
      const dateStr = defaultExamDates[i] || formatDateWithDay(`2026-07-${18 + i}`);
      const subj = syllabusList[i % syllabusList.length];
      return {
        dayNum,
        dateStr,
        subject: subj ? subj.nameMl : `Subject ${dayNum}`
      };
    });
  };

  // Dynamically calculate the maximum number of exam days present in the active timetable
  const timetableMaxDays = React.useMemo(() => {
    let max = 0;
    const sampleClasses = DEFAULT_CLASSES;
    sampleClasses.forEach((cl) => {
      const tt = getTimetableForClass(cl);
      if (Array.isArray(tt) && tt.length > 0) {
        tt.forEach((slot: any) => {
          const num = Number(slot?.dayNum);
          if (!isNaN(num) && num > max) max = num;
        });
        if (tt.length > max) max = tt.length;
      }
    });
    if (classTimetableMap && typeof classTimetableMap === "object") {
      Object.values(classTimetableMap).forEach((list: any) => {
        if (Array.isArray(list)) {
          list.forEach((slot: any) => {
            const num = Number(slot?.dayNum);
            if (!isNaN(num) && num > max) max = num;
          });
          if (list.length > max) max = list.length;
        }
      });
    }
    return max >= 1 ? max : 6;
  }, [classTimetableMap, activeTimetableId]);

  // Synchronize attendanceDays default to active timetable's maximum scheduled days
  useEffect(() => {
    if (timetableMaxDays && timetableMaxDays > 0) {
      setAttendanceDays(timetableMaxDays);
    }
  }, [timetableMaxDays, activeTimetableId]);

  // --- BULK TABLE EDITING STATE ---
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [bulkStudents, setBulkStudents] = useState<Student[]>([]);

  const handleStartBulkEdit = () => {
    setBulkStudents(JSON.parse(JSON.stringify(students)));
    setIsBulkEditing(true);
  };

  const handleSaveBulkEdit = () => {
    // If a student previously was a placeholder but now has a genuine student name, mark isPlaceholder: false
    const sanitized = bulkStudents.map(s => {
      const isPlace = isPlaceholderStudent(s);
      return {
        ...s,
        isPlaceholder: isPlace,
      };
    });
    setStudents(sanitized);

    // Sync seating allocations if seating already generated
    if (seatingResult) {
      const nameMap = new Map<string, string>();
      sanitized.forEach(s => nameMap.set(s.id, s.name));
      setSeatingResult(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          allocations: prev.allocations.map(alloc => ({
            ...alloc,
            benches: alloc.benches.map(bench =>
              bench.map(seat => {
                if (seat.studentId && nameMap.has(seat.studentId)) {
                  return {
                    ...seat,
                    studentName: nameMap.get(seat.studentId) || seat.studentName,
                  };
                }
                return seat;
              })
            ),
          })),
        };
      });
    }

    setIsBulkEditing(false);
    showToast(
      lang === "ml" ? "മാറ്റങ്ങൾ വിജയകരമായി സേവ് ചെയ്തു!" : "Changes saved successfully!",
      "success"
    );
  };

  const handleCancelBulkEdit = () => {
    setIsBulkEditing(false);
  };

  const handleAddBulkRow = () => {
    const maxAdm = bulkStudents.reduce((max, s) => {
      const val = parseInt(String(s.admissionNumber).replace(/\D/g, "")) || 0;
      return val > max ? val : max;
    }, 100);
    const newRow: Student = {
      id: "s-bulk-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
      admissionNumber: (maxAdm + 1).toString(),
      name: "Student " + (bulkStudents.length + 1),
      gender: "Male",
      classLevel: "Class 1",
      division: "A",
      shift: "Shift 1",
      fatherName: "",
      phone: "",
      address: "Kerala"
    };
    setBulkStudents(prev => [...prev, newRow]);
  };

  const handleUpdateBulkField = (index: number, field: keyof Student, value: any) => {
    setBulkStudents(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleAutoFillAllBulkArabic = () => {
    // Deprecated: Arabic student name concept removed
  };

  const handleDeleteBulkRow = (index: number) => {
    setBulkStudents(prev => prev.filter((_, i) => i !== index));
  };

  // --- DYNAMICALLY CALCULATE AVAILABLE CLASSES FOR HALL RESERVATIONS ---
  const availableClassLevels = React.useMemo(() => {
    const studentClasses = Array.from(new Set(students.map(s => s.classLevel))).filter(Boolean);
    const combined = Array.from(new Set([...DEFAULT_CLASSES, ...studentClasses]));
    return combined.sort((a: string, b: string) => {
      const numA = parseInt(String(a).replace(/\D/g, "")) || 0;
      const numB = parseInt(String(b).replace(/\D/g, "")) || 0;
      return numA - numB;
    });
  }, [students, DEFAULT_CLASSES]);

  // --- DYNAMICALLY DETECT CLASS + DIVISION COHORTS (RECONCILED SOURCE OF TRUTH) ---
  const activeClassDivisionCohorts = React.useMemo(() => {
    const map = new Map<string, { classLevel: string; division: string; displayName: string; studentCount: number; key: string }>();

    // 1. First register all divisions configured in classDivisionsMap (from Quick Count or manual additions)
    Object.entries(classDivisionsMap).forEach(([cl, divList]) => {
      if (Array.isArray(divList) && divList.length > 0) {
        divList.forEach(divObj => {
          const div = (divObj.division || "").trim().toUpperCase();
          if (div) {
            const key = `${cl}-${div}`;
            const displayName = `${cl} (${lang === "ml" ? "ഡിവിഷൻ" : "Div"} ${div})`;
            map.set(key, { classLevel: cl, division: div, displayName, studentCount: 0, key });
          }
        });
      }
    });

    // 2. Also register any class/division from students array (from Full Name mode, Excel imports, etc.)
    students.forEach(s => {
      const cl = s.classLevel || "Class 1";
      const div = (s.division || "").trim().toUpperCase();
      const key = div ? `${cl}-${div}` : `${cl}-A`;
      const displayName = div ? `${cl} (${lang === "ml" ? "ഡിവിഷൻ" : "Div"} ${div})` : `${cl} (${lang === "ml" ? "ഡിവിഷൻ" : "Div"} A)`;

      if (!map.has(key)) {
        map.set(key, { classLevel: cl, division: div || "A", displayName, studentCount: 0, key });
      }
      map.get(key)!.studentCount += 1;
    });

    // 3. Ensure every available class level has at least Division A if none exists yet
    availableClassLevels.forEach(cl => {
      const hasAnyDiv = Array.from(map.values()).some(item => item.classLevel === cl);
      if (!hasAnyDiv) {
        const key = `${cl}-A`;
        map.set(key, { classLevel: cl, division: "A", displayName: `${cl} (${lang === "ml" ? "ഡിവിഷൻ" : "Div"} A)`, studentCount: 0, key });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      const numA = parseInt(String(a.classLevel).replace(/\D/g, "")) || 0;
      const numB = parseInt(String(b.classLevel).replace(/\D/g, "")) || 0;
      if (numA !== numB) return numA - numB;
      return a.division.localeCompare(b.division);
    });
  }, [students, classDivisionsMap, availableClassLevels, lang]);

  // --- HIERARCHICAL GROUPING: CLASSES WITH THEIR NESTED DIVISIONS ---
  const groupedClassDivisions = React.useMemo(() => {
    const classMap = new Map<string, {
      classLevel: string;
      totalStudents: number;
      divisions: Array<{
        division: string;
        key: string;
        displayName: string;
        studentCount: number;
      }>;
    }>();

    // Ensure all available classes exist in group even if empty
    availableClassLevels.forEach(cl => {
      classMap.set(cl, {
        classLevel: cl,
        totalStudents: 0,
        divisions: []
      });
    });

    activeClassDivisionCohorts.forEach(cohort => {
      if (!classMap.has(cohort.classLevel)) {
        classMap.set(cohort.classLevel, {
          classLevel: cohort.classLevel,
          totalStudents: 0,
          divisions: []
        });
      }
      const entry = classMap.get(cohort.classLevel)!;
      entry.totalStudents += cohort.studentCount;
      entry.divisions.push(cohort);
    });

    return Array.from(classMap.values()).sort((a, b) => {
      const numA = parseInt(String(a.classLevel).replace(/\D/g, "")) || 0;
      const numB = parseInt(String(b.classLevel).replace(/\D/g, "")) || 0;
      return numA - numB;
    });
  }, [activeClassDivisionCohorts, availableClassLevels]);

  // Quick helper to add a division to any class from Hall tab or anywhere
  const handleQuickAddDivision = (classLevel: string) => {
    const existing = classDivisionsMap[classLevel] || [];
    const usedLetters = existing.map(d => (d.division || "").toUpperCase().trim());
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let nextLetter = "A";
    for (let char of alphabet) {
      if (!usedLetters.includes(char)) {
        nextLetter = char;
        break;
      }
    }
    const newEntry = {
      id: `c-${classLevel}-${nextLetter}-${Date.now()}`,
      division: nextLetter,
      boys: 0,
      girls: 0
    };
    const updated = {
      ...classDivisionsMap,
      [classLevel]: [...existing, newEntry]
    };
    setClassDivisionsMap(updated);
    try {
      localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(updated));
    } catch (e) {}
    showToast(
      lang === "ml"
        ? `✨ ${classLevel} - ഡിവിഷൻ ${nextLetter} ചേർത്തു!`
        : `✨ Added Division ${nextLetter} to ${classLevel}!`,
      "success"
    );
  };

  // Helper to remove a division and either delete its students (with tombstones) or move them to Division A / remaining division
  const handleRemoveDivisionWithStudents = (
    classLevel: string,
    division: string,
    action: "delete_students" | "move_to_a",
    targetDivision?: string
  ) => {
    const normDiv = (division || "A").trim().toUpperCase();
    const existing = classDivisionsMap[classLevel] || [];
    const updatedList = existing.filter(d => (d.division || "").trim().toUpperCase() !== normDiv);
    const fallbackDiv = updatedList.length > 0 ? updatedList : [{ id: `c-${classLevel}-A`, division: "A", boys: 0, girls: 0 }];
    const destDiv = (targetDivision || (normDiv === "A" ? (updatedList[0]?.division || "B") : "A")).trim().toUpperCase();

    const finalDivList =
      action === "move_to_a" && !fallbackDiv.some(d => (d.division || "").trim().toUpperCase() === destDiv)
        ? [...fallbackDiv, { id: `c-${classLevel}-${destDiv}`, division: destDiv, boys: 0, girls: 0 }]
        : fallbackDiv;

    const nextMap = {
      ...classDivisionsMap,
      [classLevel]: finalDivList
    };
    setClassDivisionsMap(nextMap);
    try {
      localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(nextMap));
    } catch (e) {}

    if (action === "delete_students") {
      const matchingToDelete = students.filter(
        s => s.classLevel === classLevel && (s.division || "A").trim().toUpperCase() === normDiv
      );
      const deletedIdSet = new Set(matchingToDelete.map(s => s.id));
      if (matchingToDelete.length > 0) {
        const now = new Date().toISOString();
        const deletedBy = activeUsthadSession?.name || "Sadar Admin";
        const updatedTombstones = appendTombstones(
          matchingToDelete.map(target => ({
            studentId: target.id,
            deletedAt: now,
            deletedBy,
            name: target.name,
            classLevel: target.classLevel,
          }))
        );
        setDeletedStudentIds(updatedTombstones);
      }

      setStudents(prev => {
        const next = prev.filter(s => !(s.classLevel === classLevel && (s.division || "A").trim().toUpperCase() === normDiv));
        try {
          localStorage.setItem("madrasa_students", JSON.stringify(next));
          dispatchHubSyncEvent("hub", "students_updated");
        } catch (e) {}
        return next;
      });

      // Clean division shift mapping
      const shiftKey = `${classLevel}-${normDiv}`;
      if (classShiftMap[shiftKey]) {
        setClassShiftMap(prev => {
          const nextShiftMap = { ...prev };
          delete nextShiftMap[shiftKey];
          return nextShiftMap;
        });
      }

      // Remove deleted student IDs from cached seating allocations so ghost names never reappear in seating/printouts
      if (deletedIdSet.size > 0) {
        const cleanResult = (res: SeatingResult | null | undefined): SeatingResult | null => {
          if (!res) return null;
          return {
            ...res,
            allocations: res.allocations.map(alloc => {
              let removedInHall = 0;
              const nextBenches = alloc.benches.map(row =>
                row.map(seat => {
                  if (seat.studentId && deletedIdSet.has(seat.studentId)) {
                    removedInHall++;
                    return {
                      ...seat,
                      studentId: null,
                      studentName: null,
                      studentAdmissionNo: null,
                      studentClass: null,
                      studentDivision: null,
                      studentGender: null,
                    };
                  }
                  return seat;
                })
              );
              return {
                ...alloc,
                totalStudents: Math.max(0, alloc.totalStudents - removedInHall),
                benches: nextBenches,
              };
            }),
            unallocatedStudents: (res.unallocatedStudents || []).filter(st => !deletedIdSet.has(st.id)),
          };
        };
        setSeatingResult(prev => cleanResult(prev));
        setShiftAllocations(prev => {
          const updated: Record<string, SeatingResult> = {};
          (Object.entries(prev) as [string, SeatingResult][]).forEach(([k, v]) => {
            const cleaned = cleanResult(v);
            if (cleaned) updated[k] = cleaned;
          });
          try {
            localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        });
      }

      if (batchClass === classLevel && (batchDivision || "A").trim().toUpperCase() === normDiv) {
        const nextDivChoice = finalDivList[0]?.division || "A";
        setBatchDivision(nextDivChoice);
        setBatchNamesText("");
      }

      showToast(
        lang === "ml"
          ? `${classLevel} ഡിവിഷൻ ${normDiv}-ഉം അതിലെ ${matchingToDelete.length} കുട്ടികളെയും പൂർണ്ണമായി നീക്കം ചെയ്തു.`
          : `Removed Division ${normDiv} and ${matchingToDelete.length} student(s) from ${classLevel}.`,
        "info"
      );
    } else if (action === "move_to_a") {
      const movedIds = new Set<string>();
      setStudents(prev => {
        const next = prev.map(s => {
          if (s.classLevel === classLevel && (s.division || "A").trim().toUpperCase() === normDiv) {
            movedIds.add(s.id);
            return { ...s, division: destDiv, updatedAt: new Date().toISOString() };
          }
          return s;
        });
        try {
          localStorage.setItem("madrasa_students", JSON.stringify(next));
          dispatchHubSyncEvent("hub", "students_updated");
        } catch (e) {}
        return next;
      });

      if (movedIds.size > 0) {
        const updateMovedSeats = (res: SeatingResult | null | undefined): SeatingResult | null => {
          if (!res) return null;
          return {
            ...res,
            allocations: res.allocations.map(alloc => ({
              ...alloc,
              benches: alloc.benches.map(row =>
                row.map(seat =>
                  seat.studentId && movedIds.has(seat.studentId)
                    ? { ...seat, studentDivision: destDiv }
                    : seat
                )
              ),
            })),
            unallocatedStudents: (res.unallocatedStudents || []).map(st =>
              movedIds.has(st.id) ? { ...st, division: destDiv } : st
            ),
          };
        };
        setSeatingResult(prev => updateMovedSeats(prev));
        setShiftAllocations(prev => {
          const updated: Record<string, SeatingResult> = {};
          (Object.entries(prev) as [string, SeatingResult][]).forEach(([k, v]) => {
            const nextRes = updateMovedSeats(v);
            if (nextRes) updated[k] = nextRes;
          });
          try {
            localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        });
      }

      if (batchClass === classLevel && (batchDivision || "A").trim().toUpperCase() === normDiv) {
        setBatchDivision(destDiv);
      }

      showToast(
        lang === "ml"
          ? `${classLevel} ഡിവിഷൻ ${normDiv}-ലെ കുട്ടികളെ ഡിവിഷൻ ${destDiv}-ലേക്ക് മാറ്റി.`
          : `Moved students from Division ${normDiv} to Division ${destDiv} in ${classLevel}.`,
        "success"
      );
    }
  };

  // Helper to set shift for an entire class (all its divisions)
  const handleSetClassAllDivisionsShift = (classLevel: string, shift: "Shift 1" | "Shift 2" | "Shift 3") => {
    setClassShiftMap(prev => {
      const updated = { ...prev, [classLevel]: shift };
      // Also update every division key for this class
      activeClassDivisionCohorts.forEach(c => {
        if (c.classLevel === classLevel) {
          updated[c.key] = shift;
        }
      });
      return updated;
    });
  };

  // Helper to set shift for a specific division
  const handleSetDivisionShift = (cohortKey: string, classLevel: string, shift: "Shift 1" | "Shift 2" | "Shift 3") => {
    setClassShiftMap(prev => ({
      ...prev,
      [cohortKey]: shift
    }));
  };

  // Smart Live Diagnostics & Validation for Halls
  const hallValidationWarnings = React.useMemo(() => {
    const warnings: { id: string; msg: string; type: "warning" | "info" }[] = [];
    const hasUnrestrictedHall = halls.some(
      h => (!h.reservedClasses || h.reservedClasses.length === 0) && (!h.reservedDivisions || h.reservedDivisions.length === 0)
    );

    halls.forEach(h => {
      if (h.reservedClasses && h.reservedClasses.length > 0) {
        h.reservedClasses.forEach(reservedKey => {
          const cohort = activeClassDivisionCohorts.find(
            c => c.key.toLowerCase() === reservedKey.toLowerCase() || c.classLevel.toLowerCase() === reservedKey.toLowerCase()
          );
          if (cohort && cohort.studentCount === 0) {
            warnings.push({
              id: `${h.id}-${reservedKey}-zero`,
              msg: lang === "ml"
                ? `⚠️ '${h.name}'-ൽ '${reservedKey}' നിശ്ചയിച്ചിട്ടുണ്ട്, എന്നാൽ സ്റ്റുഡന്റ് ലിസ്റ്റിൽ '${reservedKey}'-ൽ കുട്ടികൾ 0 ആണ്. (സ്റ്റുഡന്റ് ടാബിൽ കുട്ടികളെ ചേർക്കാൻ മറന്നതാണോ?)`
                : `⚠️ '${h.name}' is set for '${reservedKey}', but 0 students are enrolled in '${reservedKey}'.`,
              type: "warning"
            });
          }
        });
      }
    });

    if (!hasUnrestrictedHall && halls.length > 0) {
      activeClassDivisionCohorts.forEach(cohort => {
        if (cohort.studentCount <= 0) return;
        const clLower = cohort.classLevel.toLowerCase().trim();
        const keyLower = cohort.key.toLowerCase().trim();
        const divLower = cohort.division.toLowerCase().trim();
        const isCovered = halls.some(h => {
          const classMatch = !h.reservedClasses || h.reservedClasses.length === 0 ||
            h.reservedClasses.some(rc => {
              const rcL = rc.toLowerCase().trim();
              return rcL === clLower || rcL === keyLower;
            });
          const divMatch = !h.reservedDivisions || h.reservedDivisions.length === 0 ||
            h.reservedDivisions.some(rd => rd.toLowerCase().trim() === divLower);
          return classMatch && divMatch;
        });
        if (!isCovered) {
          warnings.push({
            id: `uncovered-${cohort.key}`,
            msg: lang === "ml"
              ? `⚠️ '${cohort.displayName}'-ലെ ${cohort.studentCount} കുട്ടികൾക്ക് ഒരു ഹാളും അനുവദിച്ചിട്ടില്ല! ഹാൾ ക്രമീകരണത്തിൽ (Step 3) ഈ ക്ലാസ്/ഡിവിഷൻ കൂടി ഉൾപ്പെടുത്തുക.`
              : `⚠️ ${cohort.studentCount} students in '${cohort.displayName}' are not assigned to any hall! Select this cohort in Step 3 hall restrictions.`,
            type: "warning"
          });
        }
      });
    }
    return warnings;
  }, [halls, activeClassDivisionCohorts, lang]);

  // --- DYNAMICALLY CALCULATE SHIFTS FOR STUDENTS WITH DIVISION PRECISION ---
  const studentsWithMappedShifts = React.useMemo(() => {
    return students.map(s => {
      if (shiftsMode === "single") {
        return { ...s, shift: "Shift 1" as const };
      }
      const rawCl = s.classLevel || "Class 1";
      const rawDiv = (s.division || "").trim().toUpperCase();
      const divKey = rawDiv ? `${rawCl}-${rawDiv}` : "";
      
      // Check division-specific shift first (e.g. "Class 1-B"), then fallback to class-level shift
      const assigned = (divKey && classShiftMap[divKey]) || classShiftMap[rawCl] || "Shift 1";
      return {
        ...s,
        shift: (assigned as "Shift 1" | "Shift 2" | "Shift 3") || "Shift 1"
      };
    });
  }, [students, classShiftMap, shiftsMode]);

  // Recalculate allocation whenever student list, halls or language change, preserving manual swaps if already saved
  useEffect(() => {
    setShiftAllocations(prev => {
      // If we already have a valid allocation for this shift, keep it so manual swaps are never lost
      if (prev[activeShift] && prev[activeShift].allocations && prev[activeShift].allocations.length > 0) {
        setSeatingResult(prev[activeShift]);
        return prev;
      }
      if (studentsWithMappedShifts.length > 0 && halls.length > 0) {
        try {
          const result = runSeatingAllocation(studentsWithMappedShifts, halls, activeShift, variationSeed, lang, seatingStrategy);
          setSeatingResult(result);
          const updated = { ...prev, [activeShift]: result };
          try {
            localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        } catch (err) {
          console.error("Allocation calculation error:", err);
          return prev;
        }
      }
      return prev;
    });
  }, [studentsWithMappedShifts, halls, lang, seatingStrategy]);

  // Seamless Shift Switch: Use cached allocation if available so manual swaps and settings are never lost
  useEffect(() => {
    if (shiftAllocations[activeShift]) {
      setSeatingResult(shiftAllocations[activeShift]);
    } else if (studentsWithMappedShifts.length > 0 && halls.length > 0) {
      try {
        const result = runSeatingAllocation(studentsWithMappedShifts, halls, activeShift, variationSeed, lang, seatingStrategy);
        setSeatingResult(result);
        setShiftAllocations(prev => {
          const updated = { ...prev, [activeShift]: result };
          try {
            localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        });
      } catch (err) {
        console.error("Shift switch allocation calculation error:", err);
      }
    }
  }, [activeShift, seatingStrategy]);

  const getFilteredStudentsForDay = (dayNum: number) => {
    const classesWithExam = new Set<string>();
    Object.entries(classTimetableMap).forEach(([clsKey, schedule]) => {
      if (Array.isArray(schedule)) {
        const hasExamOnDay = schedule.some((entry: any) => {
          const dNum = Number(entry.dayNum) || 0;
          return dNum === dayNum;
        });
        if (hasExamOnDay) {
          classesWithExam.add(clsKey);
          const norm = normalizeClassKey(clsKey);
          if (norm) classesWithExam.add(norm);
          const numMatch = clsKey.match(/\d+/);
          if (numMatch) {
            classesWithExam.add(numMatch[0]);
            classesWithExam.add(`Class ${numMatch[0]}`);
            classesWithExam.add(`ക്ലാസ് ${numMatch[0]}`);
          }
        }
      }
    });

    return studentsWithMappedShifts.filter(s => {
      if (!s.classLevel) return false;
      const cl = s.classLevel.trim();
      const normCl = normalizeClassKey(cl);
      const numMatch = cl.match(/\d+/);
      const numCl = numMatch ? numMatch[0] : "";

      return (
        classesWithExam.has(cl) ||
        (normCl && classesWithExam.has(normCl)) ||
        (numCl && classesWithExam.has(numCl)) ||
        (numCl && classesWithExam.has(`Class ${numCl}`))
      );
    });
  };

  const triggerAllocation = (explicitShuffle: boolean = false) => {
    if (explicitShuffle && isSeatingLocked) {
      showToast(
        lang === "ml"
          ? "🔒 സീറ്റിംഗ് ഇപ്പോൾ ലോക്ക് ചെയ്തിരിക്കുകയാണ്! പ്രിന്റ് എടുത്ത ലേബലുകളും ഹാൾടിക്കറ്റുകളും പാഴാകാതിരിക്കാൻ ഷഫിൾ തടഞ്ഞിരിക്കുന്നു. റീ-ഷഫിൾ ചെയ്യാൻ ആദ്യം ലോക്ക് ബട്ടൺ ക്ലിക്ക് ചെയ്ത് അൺലോക്ക് ചെയ്യുക."
          : "🔒 Seating matrix is currently locked to safeguard printed arrangements! Unlock first to re-shuffle.",
        "warning",
        lang === "ml" ? "സീറ്റിംഗ് ലോക്ക്ഡ് ആണ്" : "Seating Is Locked"
      );
      return;
    }

    const nextSeed = explicitShuffle ? variationSeed + 1 : variationSeed;
    if (explicitShuffle) {
      setIsRecalculating(true);
      setVariationSeed(nextSeed);
    }
    
    // Realistic optimization animation ONLY when user explicitly clicked Recalculate/Shuffle button
    setTimeout(() => {
      try {
        const activeShiftsList = ["Shift 1"];
        if (shiftsCount >= 2) activeShiftsList.push("Shift 2");
        if (shiftsCount >= 3) activeShiftsList.push("Shift 3");

        const newShiftAllocs: Record<string, SeatingResult> = {};
        activeShiftsList.forEach(shiftName => {
          const shiftRes = runSeatingAllocation(studentsWithMappedShifts, halls, shiftName, nextSeed, lang, seatingStrategy);
          newShiftAllocs[shiftName] = shiftRes;
          if (shiftName === activeShift) {
            setSeatingResult(shiftRes);
          }
        });

        const currentActiveRes = newShiftAllocs[activeShift] || runSeatingAllocation(studentsWithMappedShifts, halls, activeShift, nextSeed, lang, seatingStrategy);
        setSeatingResult(currentActiveRes);
        newShiftAllocs[activeShift] = currentActiveRes;

        setShiftAllocations(prev => {
          const updated = { ...prev, ...newShiftAllocs };
          try {
            localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        });

        if (explicitShuffle && autoLockAfterShuffle) {
          setIsSeatingLocked(true);
          try {
            localStorage.setItem("madrasa_seating_locked", "true");
          } catch (e) {}
          if (currentUser && !isFirestoreWritesPaused()) {
            setDoc(doc(db, "institutions", currentUser.uid, "data", "seating"), {
              isSeatingLocked: true,
              updatedAt: serverTimestamp()
            }, { merge: true }).catch(err => {
              if (isFirestoreQuotaError(err)) {
                tripFirestoreQuotaCircuitBreaker(err);
              } else {
                console.warn("Firestore lock sync err:", err);
              }
            });
          }
        }
      } catch (err) {
        console.error("Trigger allocation calculation error:", err);
        showToast(
          lang === "ml"
            ? "സീറ്റിംഗ് ക്രമീകരണത്തിൽ തടസ്സം നേരിട്ടു. ദയവായി ഹാൾ ക്രമീകരണങ്ങൾ പരിശോധിക്കുക."
            : "Seating allocation encountered an error. Please check hall settings.",
          "warning"
        );
      }
      if (explicitShuffle) {
        setIsRecalculating(false);
        setSwapNotification({
          msg: lang === "ml"
            ? "✨ എല്ലാ ഷിഫ്റ്റുകളിലെയും സീറ്റിംഗ് മാപ്പുകൾ വിജയകരമായി ഷഫിൾ ചെയ്ത് പുനഃക്രമീകരിച്ചു! (പുതിയ ക്രമം സ്വയം ലോക്ക് ചെയ്തു 🔒)"
            : "✨ Seat maps for all shifts successfully recalculated & shuffled! (Auto-locked 🔒)",
          type: "success"
        });
        setTimeout(() => setSwapNotification(null), 4000);
      }
    }, explicitShuffle ? 400 : 0);
  };

  // Detect if seating allocation is outdated due to newly added/removed/edited students or division/class changes
  const { isSeatingStale, unallocatedStudentsCount } = React.useMemo(() => {
    if (studentsWithMappedShifts.length === 0) {
      return { isSeatingStale: false, unallocatedStudentsCount: 0 };
    }
    const activeShiftsList = ["Shift 1"];
    if (shiftsCount >= 2) activeShiftsList.push("Shift 2");
    if (shiftsCount >= 3) activeShiftsList.push("Shift 3");

    const activeStudentMap = new Map<string, Student>();
    studentsWithMappedShifts.forEach(s => {
      activeStudentMap.set(s.id, s);
    });
    const seatedShiftByStudentId = new Map<string, string>();
    let staleGhostSeats = 0;

    activeShiftsList.forEach(sh => {
      const res = (sh === activeShift && seatingResult) ? seatingResult : shiftAllocations[sh];
      res?.allocations?.forEach(alloc => {
        alloc.benches?.forEach(row => {
          row?.forEach(seat => {
            if (seat && seat.studentId) {
              const curStudent = activeStudentMap.get(seat.studentId);
              if (!curStudent) {
                staleGhostSeats++;
                return;
              }
              const expectedShift = shiftsMode === "single" ? "Shift 1" : (curStudent.shift || "Shift 1");
              if (expectedShift !== sh) {
                staleGhostSeats++;
                return;
              }
              if (
                seat.studentClass !== curStudent.classLevel ||
                (seat.studentDivision || "A").trim().toUpperCase() !== (curStudent.division || "A").trim().toUpperCase() ||
                seat.studentName !== curStudent.name
              ) {
                staleGhostSeats++;
              }
              seatedShiftByStudentId.set(seat.studentId, sh);
            }
          });
        });
      });
    });

    const unallocated = studentsWithMappedShifts.filter(s => !seatedShiftByStudentId.has(s.id)).length;
    const isStale = unallocated > 0 || staleGhostSeats > 0;
    return { isSeatingStale: isStale, unallocatedStudentsCount: unallocated };
  }, [studentsWithMappedShifts, shiftAllocations, seatingResult, activeShift, shiftsCount, shiftsMode]);

  const handleRefreshSeatingForUpdatedStudents = () => {
    setIsSeatingLocked(false);
    try {
      localStorage.removeItem("madrasa_seating_locked");
    } catch (e) {}
    triggerAllocation(false);
    showToast(
      lang === "ml"
        ? "✨ സീറ്റിംഗ് അലോക്കേഷൻ റീഫ്രഷ് ചെയ്തു! പുതിയ/മാറ്റം വരുത്തിയ കുട്ടികൾ ഉൾപ്പെട്ടിട്ടുണ്ട്."
        : "✨ Seating refreshed successfully! Updated students are now allocated.",
      "success"
    );
  };

  // Student Swap Functionality in Seating Matrix
  const handleSeatClickForSwap = (hallId: string, benchIdx: number, seatIdx: number, seat: SeatingSeat) => {
    try {
      if (isSeatingLocked) {
        playCancelSound();
        showToast(
          lang === "ml"
            ? "🔒 സീറ്റിംഗ് ക്രമീകരണം ഇപ്പോൾ ലോക്ക് ചെയ്തിരിക്കുകയാണ്! മാനുവൽ ആയി സീറ്റ് മാറ്റാൻ ആദ്യം മുകളിലുള്ള ലോക്ക് അൺലോക്ക് ചെയ്യുക."
            : "🔒 Seating matrix is locked! Please unlock first to swap seats manually.",
          "warning",
          lang === "ml" ? "സീറ്റിംഗ് ലോക്ക്ഡ് ആണ്" : "Seating Is Locked"
        );
        return;
      }
      if (!selectedSwapSeat) {
        if (!seat || !seat.studentId) {
          playCancelSound();
          setSwapNotification({
            msg: lang === "ml"
              ? "💡 സീറ്റ് മാറ്റാനായി ആദ്യം ഒരു വിദ്യാർത്ഥിയിരിക്കുന്ന സീറ്റിൽ ക്ലിക്ക് ചെയ്യുക."
              : "💡 Click an occupied seat first to select for swapping.",
            type: "info"
          });
          setTimeout(() => setSwapNotification(null), 2000);
          return;
        }
        playSelectSound();
        setSelectedSwapSeat({ hallId, benchIdx, seatIdx, seat: { ...seat } });
        setSwapNotification({
          msg: lang === "ml"
            ? `🔄 തിരഞ്ഞെടുക്കപ്പെട്ടു: ${seat.studentName} (${seat.studentClass}, Roll ${seat.studentAdmissionNo}). മാറ്റേണ്ട അടുത്ത സീറ്റിൽ ക്ലിക്ക് ചെയ്യുക.`
            : `🔄 Selected: ${seat.studentName} (${seat.studentClass}, Roll ${seat.studentAdmissionNo}). Click target seat to swap!`,
          type: "info"
        });
      } else {
        // If clicking same seat, cancel
        if (selectedSwapSeat.hallId === hallId && selectedSwapSeat.benchIdx === benchIdx && selectedSwapSeat.seatIdx === seatIdx) {
          playCancelSound();
          setSelectedSwapSeat(null);
          setSwapNotification({
            msg: lang === "ml" ? "തിരഞ്ഞെടുക്കൽ റദ്ദാക്കി." : "Swap selection cancelled.",
            type: "info"
          });
          setTimeout(() => setSwapNotification(null), 1500);
          return;
        }

        if (!seatingResult || !seatingResult.allocations) return;

        const s1 = selectedSwapSeat.seat;
        const s2 = seat;

        // Clear any previous swap highlights immediately so genuine class colors remain visible
        setRecentlySwappedPair(null);

        const updatedAllocations = seatingResult.allocations.map((alloc) => {
          const benches = alloc.benches || [];
          const newBenches = benches.map((bRow, rIdx) => {
            return (bRow || []).map((sItem, sColIdx) => {
              // Position 1 -> receives data of Seat 2
              if (alloc.hallId === selectedSwapSeat.hallId && rIdx === selectedSwapSeat.benchIdx && sColIdx === selectedSwapSeat.seatIdx) {
                return {
                  ...sItem,
                  studentId: s2.studentId || null,
                  studentName: s2.studentName || "",
                  studentAdmissionNo: s2.studentAdmissionNo || "",
                  studentRollNo: s2.studentRollNo || "",
                  studentClass: s2.studentClass || "",
                  studentDivision: s2.studentDivision || "",
                  studentGender: s2.studentGender || "",
                };
              }
              // Position 2 -> receives data of Seat 1
              if (alloc.hallId === hallId && rIdx === benchIdx && sColIdx === seatIdx) {
                return {
                  ...sItem,
                  studentId: s1.studentId || null,
                  studentName: s1.studentName || "",
                  studentAdmissionNo: s1.studentAdmissionNo || "",
                  studentRollNo: s1.studentRollNo || "",
                  studentClass: s1.studentClass || "",
                  studentDivision: s1.studentDivision || "",
                  studentGender: s1.studentGender || "",
                };
              }
              return sItem;
            });
          });

          const totalCount = newBenches.flat().filter((s) => s && s.studentId).length;
          return { ...alloc, benches: newBenches, totalStudents: totalCount };
        });

        try {
          setLastSwapBackup(JSON.parse(JSON.stringify(seatingResult.allocations)));
        } catch (e) {}

        const updatedResult = {
          ...seatingResult,
          allocations: updatedAllocations,
        };
        setSeatingResult(updatedResult);
        setSelectedSwapSeat(null);
        setShiftAllocations(prev => {
          const updated = { ...prev, [activeShift]: updatedResult };
          try {
            localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
          } catch (e) {}

          return updated;
        });

        // 1. Gender Separation Analysis: Boys and Girls must NEVER sit together on the same bench in Madrasa exams
        const alloc1 = updatedAllocations.find(a => a.hallId === selectedSwapSeat.hallId);
        const benchRow1 = alloc1?.benches[selectedSwapSeat.benchIdx];
        const gender1: BenchGenderAnalysis = benchRow1 ? evaluateBenchGender(benchRow1, students) : {
          hasGenderConflict: false, boysCount: 0, girlsCount: 0, statusLabel: { ml: "", en: "" }
        };

        const alloc2 = updatedAllocations.find(a => a.hallId === hallId);
        const benchRow2 = alloc2?.benches[benchIdx];
        const gender2: BenchGenderAnalysis = benchRow2 ? evaluateBenchGender(benchRow2, students) : {
          hasGenderConflict: false, boysCount: 0, girlsCount: 0, statusLabel: { ml: "", en: "" }
        };

        // 2. Class Proximity & Gap Analysis
        const analysis1: BenchSameClassAnalysis = benchRow1 ? evaluateBenchSameClass(benchRow1) : {
          hasSameClass: false, isAdjacentConflict: false, isSafeSpaced: false, isMildCaution: false, conflictingClass: null, adjacentPairIndices: [], statusLabel: { ml: "", en: "" }, severity: "none"
        };

        const analysis2: BenchSameClassAnalysis = benchRow2 ? evaluateBenchSameClass(benchRow2) : {
          hasSameClass: false, isAdjacentConflict: false, isSafeSpaced: false, isMildCaution: false, conflictingClass: null, adjacentPairIndices: [], statusLabel: { ml: "", en: "" }, severity: "none"
        };

        const s1Label = s1.studentName ? `${s1.studentName} (Roll ${s1.studentAdmissionNo})` : (lang === "ml" ? "ഒഴിവുള്ള സീറ്റ്" : "Empty Seat");
        const s2Label = s2.studentName ? `${s2.studentName} (Roll ${s2.studentAdmissionNo})` : (lang === "ml" ? "ഒഴിവുള്ള സീറ്റ്" : "Empty Seat");

        // HIGHEST CRITICAL PRIORITY: Gender Separation Conflict (Boys and Girls on the same bench)
        if (gender1.hasGenderConflict || gender2.hasGenderConflict) {
          playSameClassWarningSound();
          const confGender = gender1.hasGenderConflict ? gender1 : gender2;
          const hallName = gender1.hasGenderConflict ? alloc1?.hallName : alloc2?.hallName;
          const benchNum = gender1.hasGenderConflict ? (selectedSwapSeat.benchIdx + 1) : (benchIdx + 1);
          setSwapNotification({
            msg: lang === "ml"
              ? `🚨 അതീവ ഗുരുതര മുന്നറിയിപ്പ്: ${hallName} ബെഞ്ച് #${benchNum}-ൽ ആൺകുട്ടികളും പെൺകുട്ടികളും ഒന്നിച്ച് വന്നിരിക്കുന്നു (${confGender.boysCount} ആൺ + ${confGender.girlsCount} പെൺ)! മദ്റസാ പരീക്ഷാ ചട്ടപ്രകാരം ഒരേ ബെഞ്ചിൽ ആൺകുട്ടികളെയും പെൺകുട്ടികളെയും ഒരുമിച്ചിരുത്താൻ പാടില്ല. (മാറ്റം സേവ് ചെയ്തിട്ടുണ്ട് ✓)`
              : `🚨 Critical Warning: Boys and Girls seated together on ${hallName} Bench #${benchNum} (${confGender.boysCount} Boys + ${confGender.girlsCount} Girls)! Mixed-gender bench seating is strictly prohibited in Madrasa exams. (Saved to PDF ✓)`,
            type: "warning"
          });
        } else if (analysis1.isAdjacentConflict || analysis2.isAdjacentConflict) {
          playSameClassWarningSound();
          const conf = analysis1.isAdjacentConflict ? analysis1 : analysis2;
          const hallName = analysis1.isAdjacentConflict ? alloc1?.hallName : alloc2?.hallName;
          const benchNum = analysis1.isAdjacentConflict ? (selectedSwapSeat.benchIdx + 1) : (benchIdx + 1);
          setSwapNotification({
            msg: lang === "ml"
              ? `🚨 അതീവ ശ്രദ്ധയ്ക്ക്: ${hallName} ബെഞ്ച് #${benchNum}-ൽ ഒരേ ക്ലാസ്സിലെ കുട്ടികൾ തൊട്ടടുത്ത് വന്നിരിക്കുന്നു (${conf.conflictingClass})! പരീക്ഷയിൽ കോപ്പിയടി ഒഴിവാക്കാൻ വെവ്വേറെ ക്ലാസ്സുകൾ ഇരുത്തുക. (മാറ്റം സേവ് ചെയ്തിട്ടുണ്ട് ✓)`
              : `🚨 High Alert: Adjacent same-class students on ${hallName} Bench #${benchNum} (${conf.conflictingClass})! Separate them to prevent copying. (Saved to PDF ✓)`,
            type: "warning"
          });
        } else if (analysis1.isSafeSpaced || analysis2.isSafeSpaced) {
          playSwapSuccessSound();
          setSwapNotification({
            msg: lang === "ml"
              ? `⚡ ${s1Label} ⇄ ${s2Label} മാറ്റി! (ബെഞ്ചിന്റെ രണ്ട് അറ്റങ്ങളിലായി മതിയായ അകലം പാലിച്ചിട്ടുണ്ട് 🛡️ • PDF-ൽ സേവ് ആയി ✓)`
              : `⚡ Swapped ${s1Label} ⇄ ${s2Label}! (Safe spaced ends with empty gap 🛡️ • Saved to PDF ✓)`,
            type: "success"
          });
        } else if (analysis1.isMildCaution || analysis2.isMildCaution) {
          playSameClassWarningSound();
          const conf = analysis1.isMildCaution ? analysis1 : analysis2;
          const hallName = analysis1.isMildCaution ? alloc1?.hallName : alloc2?.hallName;
          const benchNum = analysis1.isMildCaution ? (selectedSwapSeat.benchIdx + 1) : (benchIdx + 1);
          setSwapNotification({
            msg: lang === "ml"
              ? `⚠️ ശ്രദ്ധിക്കുക: ${hallName} ബെഞ്ച് #${benchNum}-ൽ ഒരേ ക്ലാസ്സിലെ ഒന്നിലധികം കുട്ടികൾ വന്നു (${conf.conflictingClass}). സാധ്യമെങ്കിൽ വെവ്വേറെ ബെഞ്ചുകളിൽ ഇരുത്തുക. (മാറ്റം സേവ് ചെയ്തിട്ടുണ്ട് ✓)`
              : `⚠️ Note: Same class students on ${hallName} Bench #${benchNum} (${conf.conflictingClass}). Consider separating if possible. (Saved to PDF ✓)`,
            type: "warning"
          });
        } else {
          playSwapSuccessSound();
          setSwapNotification({
            msg: lang === "ml"
              ? `⚡ ${s1Label} ⇄ ${s2Label} മാറ്റി! (PDF-ലും പ്രിന്റിലും മാറ്റങ്ങൾ കൃത്യമായി സേവ് ആയിട്ടുണ്ട് ✓)`
              : `⚡ Swapped ${s1Label} ⇄ ${s2Label}! (Changes saved to PDF & Print ✓)`,
            type: "success"
          });
        }

        setSelectedSwapSeat(null);
        setRecentlySwappedPair(null);
        setTimeout(() => setSwapNotification(null), 6000);
      }
    } catch (err) {
      console.error("Swap error:", err);
      playCancelSound();
      setSelectedSwapSeat(null);
      setSwapNotification({
        msg: lang === "ml" ? "⚠️ സീറ്റ് മാറ്റത്തിൽ ചെറിയ തടസ്സം നേരിട്ടു. ദയവായി വീണ്ടും ശ്രമിക്കുക." : "⚠️ Error during seat swap. Please try again.",
        type: "warning"
      });
      setTimeout(() => setSwapNotification(null), 3000);
    }
  };

  // Revert last interactive swap
  const handleUndoLastSwap = () => {
    if (!lastSwapBackup || !seatingResult) return;
    const revertedResult = {
      ...seatingResult,
      allocations: lastSwapBackup,
    };
    setSeatingResult(revertedResult);
    setShiftAllocations(prev => {
      const updated = { ...prev, [activeShift]: revertedResult };
      try {
        localStorage.setItem("madrasa_saved_shift_allocations", JSON.stringify(updated));
      } catch (e) {}

      return updated;
    });
    setLastSwapBackup(null);
    playCancelSound();
    setSwapNotification({
      msg: lang === "ml" ? "മാറ്റം മുൻപത്തെ അവസ്ഥയിലേക്ക് മടക്കി (Swap Undone)" : "Seat swap was reverted successfully",
      type: "info"
    });
    setTimeout(() => setSwapNotification(null), 4000);
  };

  // Helper to detect all benches with > 4 seated students (Strict Warning Detection)
  const getOvercrowdedBenches = () => {
    if (!seatingResult) return [];
    const list: {
      hallId: string;
      hallName: string;
      benchIdx: number;
      benchNum: number;
      seatedCount: number;
      allSeats: SeatingSeat[];
      overcrowdedSeats: {
        seatIndex: number;
        seatNum: number;
        student: SeatingSeat;
      }[];
      extraBenchesNeededForHall: number;
    }[] = [];

    seatingResult.allocations.forEach((alloc) => {
      const hallObj = halls.find((h) => h.id === alloc.hallId);
      const benchesCount = hallObj?.benchesCount || alloc.benches.length;
      // Target benches needed so that totalStudents / benches <= 4:
      const targetBenchesForHall = Math.ceil(alloc.totalStudents / 4);
      const extraBenchesNeeded = Math.max(1, targetBenchesForHall - benchesCount);

      alloc.benches.forEach((row, bIdx) => {
        const seated = row.filter((s) => s.studentId !== null);
        if (seated.length > 4) {
          const overcrowdedSeats = row
            .map((s, sIdx) => ({ seat: s, sIdx }))
            .filter((item) => item.seat.studentId !== null && item.sIdx >= 4)
            .map((item) => ({
              seatIndex: item.sIdx,
              seatNum: item.sIdx + 1,
              student: item.seat,
            }));

          list.push({
            hallId: alloc.hallId,
            hallName: alloc.hallName,
            benchIdx: bIdx,
            benchNum: bIdx + 1,
            seatedCount: seated.length,
            allSeats: row,
            overcrowdedSeats,
            extraBenchesNeededForHall: extraBenchesNeeded,
          });
        }
      });
    });

    return list;
  };

  // Open confirmation modal for solving overcrowded benches for a specific hall
  const handleSolveOvercrowdedHall = (hallId: string, defaultExtra?: number) => {
    const targetHall = halls.find((h) => h.id === hallId);
    const alloc = seatingResult?.allocations.find((a) => a.hallId === hallId);
    if (!targetHall) return;

    const totalStudents = alloc?.totalStudents || 0;
    const currentBenches = targetHall.benchesCount || (alloc ? alloc.benches.length : 0);
    const maxDensity = alloc && alloc.benches.length > 0
      ? Math.max(...alloc.benches.map((b) => b.filter((s) => s.studentId !== null).length), 0)
      : 5;

    const extraFor4 = Math.max(1, Math.ceil(totalStudents / 4) - currentBenches);
    const extraFor5 = Math.max(0, Math.ceil(totalStudents / 5) - currentBenches);

    setBenchFixModal({
      isOpen: true,
      hallId,
      hallName: targetHall.name,
      currentBenches,
      totalStudents,
      currentMaxDensity: maxDensity,
      extraFor4,
      extraFor5,
      chosenExtra: defaultExtra !== undefined ? defaultExtra : extraFor4,
      mode: "single",
    });
  };

  // Solve overcrowded benches across all halls with interactive confirmation
  const handleSolveAllOvercrowdedHalls = () => {
    const overcrowdedList = getOvercrowdedBenches();
    if (overcrowdedList.length === 0) return;
    const firstHallId = overcrowdedList[0].hallId;
    handleSolveOvercrowdedHall(firstHallId);
  };

  // User confirmed action in Bench Fix Modal
  const handleConfirmSolveBenches = (hallId: string, extraToAdd: number) => {
    const targetHall = halls.find((h) => h.id === hallId);
    if (!targetHall) {
      setBenchFixModal(null);
      return;
    }

    if (extraToAdd > 0) {
      const updatedHalls = halls.map((h) => {
        if (h.id === hallId) {
          return {
            ...h,
            benchesCount: h.benchesCount + extraToAdd,
          };
        }
        return h;
      });

      setHalls(updatedHalls);
      localStorage.setItem("madrasa_exam_halls", JSON.stringify(updatedHalls));

      const newResult = runSeatingAllocation(
        students,
        updatedHalls,
        activeShift,
        variationSeed,
        lang
      );
      setSeatingResult(newResult);

      const newTotal = targetHall.benchesCount + extraToAdd;
      setSwapNotification({
        msg: lang === "ml"
          ? `✅ ${targetHall.name}-ലേക്ക് ${extraToAdd} ബെഞ്ചുകൾ വിജയകരമായി ചേർത്തു! ഇപ്പോൾ ആകെ ${newTotal} ബെഞ്ചുകൾ ക്രമീകരിച്ചു.`
          : `✅ Added ${extraToAdd} benches to ${targetHall.name}! Total ${newTotal} benches now configured.`,
        type: "success",
      });
    } else {
      setSwapNotification({
        msg: lang === "ml"
          ? `ℹ️ ${targetHall.name}-ൽ നിലവിലെ ${targetHall.benchesCount} ബെഞ്ചുകൾ നിലനിർത്തി.`
          : `ℹ️ Kept current ${targetHall.benchesCount} benches for ${targetHall.name}.`,
        type: "success",
      });
    }

    setBenchFixModal(null);
    triggerSaveWorkPromptIfNeeded();
  };

  // Handler to adjust individual bench capacity with auto-reallocation of excess students
  const handleUpdateBenchCapacity = (hallId: string, benchIndex: number, newCapacity: number) => {
    if (newCapacity < 1 || newCapacity > 7) return;
    setSeatingResult(prev => {
      if (!prev) return prev;
      const unseatedStudents: any[] = [];
      
      const newAllocations = prev.allocations.map(alloc => {
        const currentHallId = alloc.hall?.id || alloc.hallId;
        if (currentHallId !== hallId) return alloc;
        
        const newBenches = alloc.benches.map((row, bIdx) => {
          if (bIdx !== benchIndex) return row;
          
          if (newCapacity < row.length) {
            // Capacity reduced: extract students from removed seats
            const keptSeats = row.slice(0, newCapacity);
            const removedSeats = row.slice(newCapacity);
            removedSeats.forEach(seat => {
              if (seat.studentId) {
                unseatedStudents.push({
                  studentId: seat.studentId,
                  studentName: seat.studentName,
                  studentClass: seat.studentClass,
                  studentDivision: seat.studentDivision,
                  studentGender: seat.studentGender,
                  studentAdmissionNo: seat.studentAdmissionNo,
                  isPlaceholder: seat.isPlaceholder,
                });
              }
            });
            return keptSeats;
          } else if (newCapacity > row.length) {
            // Capacity increased: add empty seats
            const newRow = [...row];
            for (let i = row.length; i < newCapacity; i++) {
              newRow.push({
                studentId: null,
                studentName: "",
                studentClass: "",
                studentDivision: "",
                studentGender: "Male",
                studentAdmissionNo: "",
                isPlaceholder: false,
              });
            }
            return newRow;
          }
          return row;
        });

        return {
          ...alloc,
          benches: newBenches,
        };
      });

      // If there are unseated students due to capacity reduction, re-allocate them into any available empty seats in the same hall
      if (unseatedStudents.length > 0) {
        newAllocations.forEach(alloc => {
          const currentHallId = alloc.hall?.id || alloc.hallId;
          if (currentHallId === hallId) {
            alloc.benches.forEach(row => {
              row.forEach(seat => {
                if (!seat.studentId && unseatedStudents.length > 0) {
                  const studentToSeat = unseatedStudents.shift()!;
                  seat.studentId = studentToSeat.studentId;
                  seat.studentName = studentToSeat.studentName;
                  seat.studentClass = studentToSeat.studentClass;
                  seat.studentDivision = studentToSeat.studentDivision;
                  seat.studentGender = studentToSeat.studentGender;
                  seat.studentAdmissionNo = studentToSeat.studentAdmissionNo;
                  seat.isPlaceholder = studentToSeat.isPlaceholder;
                }
              });
            });
          }
        });

        if (unseatedStudents.length > 0) {
          showToast(
            lang === "ml"
              ? `⚠️ കപ്പാസിറ്റി കുറച്ചതിനാൽ ${unseatedStudents.length} കുട്ടികൾക്ക് ഇരിക്കാൻ സീറ്റ് ലഭിച്ചില്ല.`
              : `⚠️ ${unseatedStudents.length} students could not be seated due to reduced capacity.`,
            "warning"
          );
        } else {
          showToast(
            lang === "ml"
              ? `✓ ബെഞ്ച് കപ്പാസിറ്റി വിജയകരമായി മാറ്റി.`
              : `✓ Bench capacity updated successfully.`,
            "success"
          );
        }
      } else {
        showToast(
          lang === "ml"
            ? `✓ ബെഞ്ച് കപ്പാസിറ്റി വിജയകരമായി മാറ്റി.`
            : `✓ Bench capacity updated successfully.`,
          "success"
        );
      }

      return {
        ...prev,
        allocations: newAllocations,
      };
    });
  };

  // Helper to obtain seating result for any specific shift without disturbing active shift state
  const getShiftSeatingResult = useCallback((shiftName: string): SeatingResult | null => {
    if (shiftName === activeShift && seatingResult) {
      return seatingResult;
    }
    if (shiftAllocations[shiftName]) {
      return shiftAllocations[shiftName];
    }
    if (studentsWithMappedShifts.length > 0 && halls.length > 0) {
      try {
        return runSeatingAllocation(studentsWithMappedShifts, halls, shiftName, variationSeed, lang, seatingStrategy);
      } catch (err) {
        console.error("Error calculating getShiftSeatingResult:", err);
        return null;
      }
    }
    return null;
  }, [activeShift, seatingResult, shiftAllocations, studentsWithMappedShifts, halls, variationSeed, lang, seatingStrategy]);

  // Target shifts for printing (configured shifts or single selected shift)
  const targetPrintShifts: ("Shift 1" | "Shift 2" | "Shift 3")[] = React.useMemo(() => {
    if (shiftsCount === 1) return ["Shift 1"];
    const allAvailable: ("Shift 1" | "Shift 2" | "Shift 3")[] = shiftsCount === 2 
      ? ["Shift 1", "Shift 2"] 
      : ["Shift 1", "Shift 2", "Shift 3"];
    if (selectedPrintShift === "All") return allAvailable;
    return [selectedPrintShift];
  }, [shiftsCount, selectedPrintShift]);

  // Combined allocations for printing based on selectedPrintShift ("All" or specific shift)
  const activePrintAllocations: HallAllocation[] = React.useMemo(() => {
    if (shiftsCount === 1) {
      return (seatingResult?.allocations || []).map(a => ({ ...a, shift: a.shift || "Shift 1" }));
    }
    return targetPrintShifts.flatMap(sh => {
      if (sh === activeShift && seatingResult?.allocations) {
        return seatingResult.allocations.map(a => ({ ...a, shift: a.shift || sh }));
      }
      const res = getShiftSeatingResult(sh);
      return (res?.allocations || []).map(a => ({ ...a, shift: a.shift || sh }));
    });
  }, [shiftsCount, targetPrintShifts, seatingResult, getShiftSeatingResult, activeShift]);

  // Hall Physical Bench Summary for any given shift
  const getHallBenchSummaryForShift = useCallback((targetShift: string) => {
    const allocResult = getShiftSeatingResult(targetShift);
    return halls.map((hall) => {
      const alloc = allocResult?.allocations.find((a) => a.hallId === hall.id);
      const totalStudentsInHall = alloc ? alloc.totalStudents : 0;
      const physicalBenches = hall.benchesCount || (alloc ? alloc.benches.length : 0);
      const seatedCount = alloc
        ? alloc.benches.reduce((acc, row) => acc + row.filter((s) => s.studentId !== null).length, 0)
        : 0;
      const maxDensity = alloc && alloc.benches.length > 0
        ? Math.max(...alloc.benches.map((row) => row.filter((s) => s.studentId !== null).length), 0)
        : 0;
      const avgDensity = physicalBenches > 0 ? (totalStudentsInHall / physicalBenches).toFixed(1) : "0.0";
      const isOvercrowded = maxDensity > 5;
      const isTight = maxDensity === 5;
      const isComfortable = maxDensity >= 1 && maxDensity <= 4;
      const isSpacious = maxDensity > 0 && maxDensity < 2;

      const classesInHall: string[] = [];
      if (alloc) {
        alloc.benches.forEach(row => {
          row.forEach(seat => {
            if (seat.studentId && seat.classLevel && !classesInHall.includes(seat.classLevel)) {
              classesInHall.push(seat.classLevel);
            }
          });
        });
      }

      let boysCount = 0;
      let girlsCount = 0;
      let boysBenches = 0;
      let girlsBenches = 0;

      if (alloc) {
        alloc.benches.forEach(row => {
          let rowBoys = 0;
          let rowGirls = 0;
          row.forEach(seat => {
            if (seat.studentId) {
              const isBoy = seat.studentGender === "Male" || (seat.studentGender as any) === "Boy";
              if (isBoy) rowBoys++;
              else rowGirls++;
            }
          });
          boysCount += rowBoys;
          girlsCount += rowGirls;
          if (rowBoys > 0 && rowGirls === 0) boysBenches++;
          else if (rowGirls > 0 && rowBoys === 0) girlsBenches++;
          else if (rowBoys > 0 && rowGirls > 0) {
            if (rowBoys >= rowGirls) boysBenches++;
            else girlsBenches++;
          }
        });
      }

      // If there are unallocated physical benches or single gender hall
      if (boysBenches + girlsBenches < physicalBenches) {
        const remaining = physicalBenches - (boysBenches + girlsBenches);
        if (girlsCount === 0 && boysCount > 0) boysBenches += remaining;
        else if (boysCount === 0 && girlsCount > 0) girlsBenches += remaining;
        else {
          const half = Math.ceil(remaining / 2);
          boysBenches += half;
          girlsBenches += (remaining - half);
        }
      }

      return {
        hallId: hall.id,
        hallName: hall.name,
        physicalBenches,
        boysBenches,
        girlsBenches,
        boysCount,
        girlsCount,
        totalStudentsInHall,
        seatedCount,
        maxDensity,
        avgDensity,
        isOvercrowded,
        isTight,
        isComfortable,
        isSpacious,
        classesInHall,
        benchRange: physicalBenches > 0 ? `#1 മുതൽ #${physicalBenches} വരെ` : "-",
        benchRangeEn: physicalBenches > 0 ? `#1 to #${physicalBenches}` : "-",
      };
    });
  }, [getShiftSeatingResult, halls]);

  // Hall Physical Bench Summary Helper (for active shift)
  const getHallBenchSummaryList = () => {
    return getHallBenchSummaryForShift(activeShift);
  };

  // --- HANDLERS ---
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.name?.trim() || !newStudent.classLevel) {
      showToast(lang === "ml" ? "വിദ്യാർത്ഥിയുടെ പേരും ക്ലാസ്സും നിർബന്ധമാണ്." : "Student Name and Class are required.", "warning");
      return;
    }

    const cleanAdm = (newStudent.admissionNumber || "").trim();
    if (cleanAdm) {
      const existingIndex = students.findIndex(s => String(s.admissionNumber || "").trim() === cleanAdm);
      if (existingIndex !== -1) {
        const existing = students[existingIndex];
        if (isPlaceholderStudent(existing)) {
          const updatedStudent = sanitizeStudentRecord({
            ...existing,
            name: newStudent.name.trim(),
            gender: (newStudent.gender as "Male" | "Female") || existing.gender,
            classLevel: newStudent.classLevel || existing.classLevel,
            division: newStudent.division || existing.division,
            fatherName: newStudent.fatherName || existing.fatherName,
            phone: newStudent.phone || existing.phone,
            address: newStudent.address || existing.address,
            isPlaceholder: false,
          }, { autoCalculateMeeladCategory });

          const updatedList = [...students];
          updatedList[existingIndex] = updatedStudent;
          setStudents(updatedList);
          showToast(lang === "ml" ? `✓ ${newStudent.name} അപ്‌ഡേറ്റ് ചെയ്തു!` : `✓ Replaced placeholder with ${newStudent.name}!`, "success");
          setNewStudent({ admissionNumber: "", name: "", gender: "Male", classLevel: "Class 5", division: "A", fatherName: "", phone: "", address: "" });
          return;
        }
        showToast(lang === "ml" ? "ഈ അഡ്മിഷൻ നമ്പറിലുള്ള വിദ്യാർത്ഥി നിലവിലുണ്ട്!" : "Student with this Admission Number already exists!", "warning");
        return;
      }
    }

    const student = sanitizeStudentRecord({
      admissionNumber: cleanAdm,
      name: newStudent.name.trim(),
      gender: (newStudent.gender as "Male" | "Female") || "Male",
      classLevel: newStudent.classLevel,
      division: newStudent.division || "A",
      shift: classShiftMap[newStudent.classLevel] || "Shift 1",
      fatherName: newStudent.fatherName || "",
      phone: newStudent.phone || "",
      address: newStudent.address || madrasaPlace || "",
      aadhaar: sanitizeAadhaarLast6(newStudent.aadhaar),
    }, { autoCalculateMeeladCategory });

    removeTombstoneForStudent(student.id);
    setDeletedStudentIds(getDeletedTombstones());
    setStudents([student, ...students]);
    
    // Auto-sync division to classDivisionsMap
    if (student.division) {
      const existing = classDivisionsMap[student.classLevel] || [];
      const hasDiv = existing.some(d => (d.division || "").toUpperCase() === student.division.toUpperCase());
      if (!hasDiv) {
        const updated = {
          ...classDivisionsMap,
          [student.classLevel]: [...existing, { id: `c-${student.classLevel}-${student.division}-${Date.now()}`, division: student.division, boys: 0, girls: 0 }]
        };
        setClassDivisionsMap(updated);
        try {
          localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(updated));
        } catch (e) {}
      }
    }

    // Reset partial form
    setNewStudent({
      admissionNumber: "",
      name: "",
      gender: "Male",
      classLevel: "Class 5",
      division: "A",
      fatherName: "",
      phone: "",
      address: "",
    });

    setTimeout(() => {
      triggerSaveWorkPromptIfNeeded();
    }, 800);
  };

  // Helper to extract student names string for a specific cohort
  const getCohortStudentNames = useCallback((cClass: string, cDiv: string, cGender: "Male" | "Female", studentList: Student[]) => {
    const matching = studentList
      .filter(
        s => s.classLevel === cClass &&
             (s.division || "A").toUpperCase() === (cDiv || "A").toUpperCase() &&
             s.gender === cGender
      )
      .sort((a, b) => {
        const numA = parseInt(String(a.admissionNumber).replace(/\D/g, ""), 10) || 0;
        const numB = parseInt(String(b.admissionNumber).replace(/\D/g, ""), 10) || 0;
        return numA - numB;
      });

    if (matching.length === 0) return "";
    return matching.map(s => `${s.admissionNumber}. ${s.name}`).join("\n");
  }, []);

  // Automatic sync: when user changes batchClass, batchDivision, or batchGender,
  // automatically load that cohort's student names into the multiline box!
  const prevCohortRef = useRef<{ classLevel: string; division: string; gender: "Male" | "Female" }>({
    classLevel: batchClass,
    division: batchDivision,
    gender: batchGender,
  });
  const initialCohortLoadedRef = useRef(false);

  useEffect(() => {
    const prev = prevCohortRef.current;
    const isCohortChanged =
      prev.classLevel !== batchClass ||
      prev.division !== batchDivision ||
      prev.gender !== batchGender;

    if (isCohortChanged || (!initialCohortLoadedRef.current && students.length > 0)) {
      prevCohortRef.current = { classLevel: batchClass, division: batchDivision, gender: batchGender };
      initialCohortLoadedRef.current = true;
      const text = getCohortStudentNames(batchClass, batchDivision, batchGender, students);
      setBatchNamesText(text);

      // Auto-set starting roll number if students exist in this cohort
      const matching = students.filter(
        s => s.classLevel === batchClass &&
             (s.division || "A").toUpperCase() === (batchDivision || "A").toUpperCase() &&
             s.gender === batchGender
      );
      if (matching.length > 0) {
        const firstAdm = matching[0].admissionNumber;
        if (firstAdm && /^\d+$/.test(firstAdm)) {
          setBatchStartAdm(firstAdm);
        }
      } else {
        setBatchStartAdm("");
      }
    }
  }, [batchClass, batchDivision, batchGender, students, getCohortStudentNames]);

  // Load / Refresh student names of selected class/division/gender manually
  const handleLoadCohortNames = () => {
    const text = getCohortStudentNames(batchClass, batchDivision, batchGender, students);
    if (!text) {
      setBatchNamesText("");
      showToast(lang === "ml" ? "ഈ ക്ലാസ്സിൽ കുട്ടികളെ ചേർത്തിട്ടില്ല." : "No students found in this class.", "info");
      return;
    }
    setBatchNamesText(text);
    const count = text.split("\n").filter(l => l.trim().length > 0).length;
    showToast(lang === "ml" ? `✓ ${count} കുട്ടികളുടെ പേരുകൾ ലോഡ് ചെയ്തു.` : `✓ Loaded ${count} names.`, "success");
  };

  // Fast Class-wise Multiline Student Save Handler (with Smart In-place Update, Zero Duplication & Persistent Textarea)
  const handleSaveBatchStudents = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = batchNamesText
      .split("\n")
      .map(l => l.trim())
      .filter(l => l.length > 0);

    if (lines.length === 0) {
      showToast(lang === "ml" ? "ദയവായി കുറഞ്ഞത് ഒരു കുട്ടിയുടെ പേരെങ്കിലും നൽകുക." : "Please enter at least one student name.", "error");
      return;
    }

    // Determine starting admission / roll number
    let currentAdmNumber = parseInt(batchStartAdm.replace(/\D/g, ""), 10);
    if (isNaN(currentAdmNumber) || currentAdmNumber <= 0) {
      const maxExisting = students.reduce((max, s) => {
        const parsed = parseInt(String(s.admissionNumber).replace(/\D/g, ""), 10);
        return !isNaN(parsed) && parsed > max ? parsed : max;
      }, 100);
      currentAdmNumber = maxExisting + 1;
    }

    const existingAdmSet = new Set(students.map(s => String(s.admissionNumber).trim()));

    // Get existing students in this cohort (class, division, gender) sorted by roll/admission number
    const cohortStudents = students
      .filter(
        s => s.classLevel === batchClass &&
             (s.division || "A").toUpperCase() === (batchDivision || "A").toUpperCase() &&
             s.gender === batchGender
      )
      .sort((a, b) => {
        const numA = parseInt(String(a.admissionNumber).replace(/\D/g, ""), 10) || 0;
        const numB = parseInt(String(b.admissionNumber).replace(/\D/g, ""), 10) || 0;
        return numA - numB;
      });

    const updatedStudentMap = new Map<string, Student>();
    const studentNameMap = new Map<string, string>(); // for updating seating allocations immediately
    const extraNewStudents: Student[] = [];

    const numToUpdate = Math.min(lines.length, cohortStudents.length);
    for (let i = 0; i < numToUpdate; i++) {
      const existing = cohortStudents[i];
      const rawLine = lines[i];
      const parsedInfo = parseBatchStudentLine(rawLine, parseInt(existing.admissionNumber, 10) || (i + 1));
      const sName = parsedInfo.studentName;
      const matchExplicitNo = rawLine.match(/^(\d+)[\.\,\:\s\-]+(.+)$/);
      const sAdm = matchExplicitNo ? parsedInfo.admNo : existing.admissionNumber;

      const updated: Student = {
        ...existing,
        name: sName,
        admissionNumber: sAdm,
        isPlaceholder: false,
      };

      updatedStudentMap.set(existing.id, updated);
      studentNameMap.set(existing.id, sName);
    }

    // Extra new students if lines exceed existing cohort count
    if (lines.length > cohortStudents.length) {
      for (let i = cohortStudents.length; i < lines.length; i++) {
        const rawLine = lines[i];
        const parsedInfo = parseBatchStudentLine(rawLine, currentAdmNumber);
        let admNo = parsedInfo.admNo;
        let studentName = parsedInfo.studentName;

        if (!admNo || existingAdmSet.has(admNo)) {
          while (existingAdmSet.has(String(currentAdmNumber))) {
            currentAdmNumber++;
          }
          admNo = String(currentAdmNumber);
          existingAdmSet.add(admNo);
          currentAdmNumber++;
        } else {
          existingAdmSet.add(admNo);
        }

        extraNewStudents.push({
          id: "s-batch-" + Date.now() + "-" + i + "-" + Math.random().toString(36).substring(2, 6),
          admissionNumber: admNo,
          name: studentName,
          gender: batchGender,
          classLevel: batchClass,
          division: batchDivision,
          shift: shiftsMode === "single" ? "Shift 1" : (classShiftMap[batchClass] || "Shift 1"),
          fatherName: "",
          phone: "",
          address: madrasaPlace || "Kerala",
          isPlaceholder: false,
        });
      }
    }

    // Update students state cleanly with zero duplicates
    setStudents(prev => {
      const nextList = prev.map(s => {
        if (updatedStudentMap.has(s.id)) {
          return updatedStudentMap.get(s.id)!;
        }
        return s;
      });
      return [...extraNewStudents, ...nextList];
    });

    // Synchronize seating allocations immediately so desks reflect real names
    if (seatingResult && studentNameMap.size > 0) {
      setSeatingResult(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          allocations: prev.allocations.map(alloc => ({
            ...alloc,
            benches: alloc.benches.map(bench =>
              bench.map(seat => {
                if (seat.studentId && studentNameMap.has(seat.studentId)) {
                  return {
                    ...seat,
                    studentName: studentNameMap.get(seat.studentId) || seat.studentName,
                  };
                }
                return seat;
              })
            ),
          })),
        };
      });
    }

    // Auto-sync batchDivision into classDivisionsMap
    if (batchDivision) {
      const existing = classDivisionsMap[batchClass] || [];
      const hasDiv = existing.some(d => (d.division || "").toUpperCase() === batchDivision.toUpperCase());
      if (!hasDiv) {
        const updated = {
          ...classDivisionsMap,
          [batchClass]: [...existing, { id: `c-${batchClass}-${batchDivision}-${Date.now()}`, division: batchDivision, boys: 0, girls: 0 }]
        };
        setClassDivisionsMap(updated);
        try {
          localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(updated));
        } catch (e) {}
      }
    }

    // DO NOT CLEAR batchNamesText! Keep entered names in place as requested by user.
    setBatchSuccessMsg(
      lang === "ml"
        ? `✓ ${lines.length} കുട്ടികളുടെ പേരുകൾ വിജയകരമായി സേവ് ചെയ്തു! കൂടുതൽ പേരുകൾ താഴെ തുടർന്ന് ചേർക്കാം.`
        : `✓ Successfully saved ${lines.length} student names! You can continue adding more names below.`
    );
    setTimeout(() => {
      setBatchSuccessMsg(null);
    }, 4500);

    setTimeout(() => {
      triggerSaveWorkPromptIfNeeded();
    }, 800);
  };

  // Reset all student count numbers in the fast strength form
  const handleResetStrengthFormCounts = () => {
    const cleared: Record<string, Array<{ id: string; division: string; boys: number; girls: number }>> = {};
    DEFAULT_CLASSES.forEach((cl, cIdx) => {
      cleared[cl] = [{ id: `c${cIdx + 1}-A`, division: "A", boys: 0, girls: 0 }];
    });
    setClassDivisionsMap(cleared);
    localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(cleared));
    showToast(
      lang === "ml" ? "🔄 ഫോമിലെ എണ്ണങ്ങൾ റീസെറ്റ് ചെയ്തു." : "🔄 Form counts cleared.",
      "info"
    );
  };

  // Count-only quick entry intentionally removed per Central Hub plan.


  // FULL BACKUP EXPORT & RESTORE ENGINE
  const handleExportFullBackup = () => {
    const backupData = {
      version: "1.0",
      appName: "Smart Madrasa Exam Desk",
      exportDate: new Date().toISOString(),
      madrasaProfile: {
        madrasaName,
        madrasaPlace,
        madrasaRegNo,
        madrasaWhatsapp,
        classSignatureLabel,
        headSignatureLabel,
        signatureLabelsCustomized
      },
      shiftsConfig: {
        shiftsCount,
        shiftsMode,
        classShiftMap,
        activeShift
      },
      strengthConfig: {
        classDivisionsMap,
        rollPatternMode
      },
      students,
      halls,
      timetable: {
        classTimetableMap,
        selectedBoardIdToLoad,
        showExamTimetableOnLabel
      },
      labelSettings: {
        labelCols,
        labelRows
      }
    };

    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const cleanName = (madrasaName || "Madrasa").replace(/[^a-zA-Z0-9]/g, "_");
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `${cleanName}_Exam_Backup_${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(
      lang === "ml"
        ? "✅ സമ്പൂർണ്ണ ഡാറ്റ ബാക്കപ്പ് ഫയൽ ഡൗൺലോഡ് ചെയ്തു!"
        : "✅ Complete workspace backup downloaded!",
      "success",
      lang === "ml" ? "ബാക്കപ്പ് തയ്യാറായി" : "Backup Downloaded"
    );
  };

  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const content = evt.target?.result as string;
        const data = JSON.parse(content);

        if (!data || typeof data !== "object") {
          throw new Error("Invalid backup JSON format");
        }

        // 1. Profile
        if (data.madrasaProfile) {
          if (data.madrasaProfile.madrasaName !== undefined) setMadrasaName(data.madrasaProfile.madrasaName);
          if (data.madrasaProfile.madrasaPlace !== undefined) setMadrasaPlace(data.madrasaProfile.madrasaPlace);
          if (data.madrasaProfile.madrasaRegNo !== undefined) setMadrasaRegNo(data.madrasaProfile.madrasaRegNo);
          if (data.madrasaProfile.madrasaWhatsapp !== undefined) setMadrasaWhatsapp(data.madrasaProfile.madrasaWhatsapp);
          const hydratedSig = resolveHydratedSignatureState(data, data.madrasaProfile.madrasaName ?? madrasaName);
          setSignatureLabelsCustomized(hydratedSig.customized);
          setClassSignatureLabel(hydratedSig.classSignatureLabel);
          setHeadSignatureLabel(hydratedSig.headSignatureLabel);
          try {
            if (hydratedSig.customized) {
              localStorage.setItem("signature_labels_customized", "true");
            } else {
              localStorage.removeItem("signature_labels_customized");
            }
            localStorage.setItem("class_signature_label", hydratedSig.classSignatureLabel);
            localStorage.setItem("head_signature_label", hydratedSig.headSignatureLabel);
          } catch {}
        }

        // 2. Shifts
        if (data.shiftsConfig) {
          if (data.shiftsConfig.shiftsCount !== undefined) setShiftsCount(data.shiftsConfig.shiftsCount);
          if (data.shiftsConfig.classShiftMap !== undefined) setClassShiftMap(data.shiftsConfig.classShiftMap);
          if (data.shiftsConfig.activeShift !== undefined) setActiveShift(data.shiftsConfig.activeShift);
        }

        // 3. Divisions & Strength
        if (data.strengthConfig?.classDivisionsMap) {
          setClassDivisionsMap(data.strengthConfig.classDivisionsMap);
          localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(data.strengthConfig.classDivisionsMap));
        }
        if (data.strengthConfig?.rollPatternMode) {
          setRollPatternMode(data.strengthConfig.rollPatternMode);
        }

        // 4. Students (Backwards-compatible: safely imports students from old backups without arabicName)
        if (Array.isArray(data.students)) {
          const sanitizedStudents: Student[] = data.students.map((st: any) => {
            const cleanStudent = st;
            return {
              ...cleanStudent,
              name: st.name || "",
              admissionNumber: st.admissionNumber || st.admissionNo || "",
              classLevel: st.classLevel || st.studentClass || "Class 1",
              division: st.division || "A",
              gender: st.gender || "Male",
            };
          });
          setStudents(sanitizedStudents);
          localStorage.setItem("madrasa_students", JSON.stringify(sanitizedStudents));
        }

        // 5. Halls
        if (Array.isArray(data.halls)) {
          setHalls(data.halls);
          localStorage.setItem("madrasa_halls", JSON.stringify(data.halls));
        }

        // 6. Timetable
        if (data.timetable?.classTimetableMap) {
          setClassTimetableMap(data.timetable.classTimetableMap);
          localStorage.setItem("madrasa_exam_timetable", JSON.stringify(data.timetable.classTimetableMap));
        }
        if (data.timetable?.selectedBoardIdToLoad) {
          setSelectedBoardIdToLoad(data.timetable.selectedBoardIdToLoad);
        }
        if (data.timetable?.showExamTimetableOnLabel !== undefined) {
          setShowExamTimetableOnLabel(data.timetable.showExamTimetableOnLabel);
        }

        // 7. Label layout
        if (data.labelSettings?.labelCols) setLabelCols(data.labelSettings.labelCols);
        if (data.labelSettings?.labelRows) setLabelRows(data.labelSettings.labelRows);

        setTimeout(() => {
          triggerAllocation();
        }, 150);

        showToast(
          lang === "ml"
            ? "🎉 ബാക്കപ്പ് വിജയകരമായി റീസ്റ്റോർ ചെയ്തു! എല്ലാ വിവരങ്ങളും ലോഡ് ആയി."
            : "🎉 Backup restored successfully! All data has been loaded.",
          "success",
          lang === "ml" ? "റീസ്റ്റോർ പൂർത്തിയായി" : "Restored"
        );
      } catch (err) {
        console.error("Backup restore error:", err);
        showToast(
          lang === "ml"
            ? "❌ ബാക്കപ്പ് ഫയൽ റീഡ് ചെയ്യാൻ സാധിച്ചില്ല. ശരിയായ JSON ഫയലാണോ എന്ന് പരിശോധിക്കുക."
            : "❌ Failed to read backup file. Please select a valid JSON backup.",
          "error"
        );
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Single Student Edit Handler (Admission number optional, Aadhaar strictly last 6 digits)
  const handleSaveEditedStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    if (!editingStudent.name.trim()) {
      showToast(lang === "ml" ? "വിദ്യാർത്ഥിയുടെ പേര് നിർബന്ധമാണ്." : "Student Name cannot be empty.", "warning");
      return;
    }
    const cleanStudent = sanitizeStudentRecord({
      ...editingStudent,
      aadhaar: sanitizeAadhaarLast6(editingStudent.aadhaar),
      rollNo: editingStudent.rollNo || editingStudent.rollNumber || editingStudent.admissionNumber || "",
      rollNumber: editingStudent.rollNo || editingStudent.rollNumber || editingStudent.admissionNumber || "",
      isPlaceholder: false,
      updatedAt: new Date().toISOString(),
    }, { autoCalculateMeeladCategory });

    setStudents(prev => {
      const updated = prev.map(s => s.id === cleanStudent.id ? cleanStudent : s);
      try {
        localStorage.setItem("madrasa_students", JSON.stringify(updated));
        dispatchHubSyncEvent("hub", "students_updated");
      } catch (e) {}
      return updated;
    });
    setEditingStudent(null);
    showToast(
      lang === "ml" ? `✅ ${cleanStudent.name} എന്ന കുട്ടിയുടെ വിവരങ്ങൾ പുതുക്കി.` : `✅ Updated student profile for ${cleanStudent.name}.`,
      "success"
    );
  };

  const handleDeleteStudent = (id: string) => {
    const target = students.find(s => s.id === id);
    if (!target) return;
    setConfirmDialog({
      title: "വിദ്യാർത്ഥിയെ ഒഴിവാക്കണോ?",
      titleEn: "Delete Student?",
      message: `"${target.name}" (${formatClassLabel(target.classLevel, lang)}) എന്ന കുട്ടിയെ എല്ലാ ആപ്പുകളിൽ നിന്നും ഒഴിവാക്കാൻ നിങ്ങൾ ആഗ്രഹിക്കുന്നുണ്ടോ?`,
      messageEn: `Are you sure you want to remove student "${target.name}" (${target.classLevel}) across all apps?`,
      type: "danger",
      icon: "trash",
      confirmText: "ഡിലീറ്റ് ചെയ്യുക",
      confirmTextEn: "Delete",
      cancelText: "റദ്ദാക്കുക",
      cancelTextEn: "Cancel",
      onConfirm: () => {
        handleDeleteHubStudent(id, true);
        showToast(
          lang === "ml" ? `🗑️ ${target.name} എന്ന വിദ്യാർത്ഥിയെ ഒഴിവാക്കി.` : `🗑️ Removed ${target.name}.`,
          "info"
        );
      }
    });
  };

  const handleAddHall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHall.name) {
      showToast(lang === "ml" ? "ദയവായി ഹാളിന്റെ പേര് നൽകുക." : "Hall Name is required.", "error");
      return;
    }

    if (editingHallId) {
      setHalls(halls.map(h => {
        if (h.id === editingHallId) {
          return {
            ...h,
            name: newHall.name,
            benchesCount: Number(newHall.benchesCount),
            benchCapacity: Number(newHall.benchCapacity),
            isAutomaticCapacity: Number(newHall.benchCapacity) === 0,
            reservedGender: newHall.reservedGender,
            reservedClasses: newHall.reservedClasses,
            reservedDivisions: newHall.reservedDivisions,
            reservedShift: newHall.reservedShift,
          };
        }
        return h;
      }));
      setEditingHallId(null);
    } else {
      const hall: ExamHall = {
        id: "hall-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
        name: newHall.name,
        benchesCount: Number(newHall.benchesCount),
        benchCapacity: Number(newHall.benchCapacity),
        isAutomaticCapacity: Number(newHall.benchCapacity) === 0,
        reservedGender: newHall.reservedGender,
        reservedClasses: newHall.reservedClasses,
        reservedDivisions: newHall.reservedDivisions,
        reservedShift: newHall.reservedShift,
      };
      setHalls([...halls, hall]);
    }

    setNewHall({
      name: "",
      benchesCount: 10,
      benchCapacity: 0,
      reservedGender: "None",
      reservedClasses: [],
      reservedDivisions: [],
      reservedShift: "None",
    });
  };

  const handleStartEditHall = (hall: ExamHall) => {
    setEditingHallId(hall.id);
    setNewHall({
      name: hall.name,
      benchesCount: hall.benchesCount,
      benchCapacity: hall.isAutomaticCapacity ? 0 : hall.benchCapacity,
      reservedGender: hall.reservedGender,
      reservedClasses: hall.reservedClasses || [],
      reservedDivisions: hall.reservedDivisions || [],
      reservedShift: hall.reservedShift || "None",
    });
  };

  const handleCancelEditHall = () => {
    setEditingHallId(null);
    setNewHall({
      name: "",
      benchesCount: 10,
      benchCapacity: 0,
      reservedGender: "None",
      reservedClasses: [],
      reservedDivisions: [],
      reservedShift: "None",
    });
  };

  // Inline Hall Editing Handlers (Edits hall directly in the card itself)
  const handleStartInlineEditHall = (hall: ExamHall) => {
    setInlineEditingHallId(hall.id);
    setInlineEditHallData({
      ...hall,
      reservedClasses: hall.reservedClasses || [],
      reservedDivisions: hall.reservedDivisions || [],
      reservedGender: hall.reservedGender || "None",
      reservedShift: hall.reservedShift || "None",
    });
  };

  const handleSaveInlineEditHall = () => {
    if (!inlineEditHallData || !inlineEditingHallId) return;
    if (!inlineEditHallData.name.trim()) {
      showToast(lang === "ml" ? "ദയവായി ഹാളിന്റെ പേര് നൽകുക." : "Please enter hall name.", "error");
      return;
    }
    const benches = Math.max(1, Number(inlineEditHallData.benchesCount) || 1);
    const capacity = Number(inlineEditHallData.benchCapacity) || 0;

    setHalls(prev => prev.map(h => {
      if (h.id === inlineEditingHallId) {
        return {
          ...inlineEditHallData,
          benchesCount: benches,
          benchCapacity: capacity,
          isAutomaticCapacity: capacity === 0,
        };
      }
      return h;
    }));
    setInlineEditingHallId(null);
    setInlineEditHallData(null);
  };

  const handleCancelInlineEditHall = () => {
    setInlineEditingHallId(null);
    setInlineEditHallData(null);
  };

  // Unified Hall Management Helpers
  const handleCreatePresetHalls = (count: number) => {
    const generated: ExamHall[] = Array.from({ length: count }, (_, i) => ({
      id: "hall-preset-" + Date.now() + "-" + (i + 1),
      name: lang === "ml" ? `ഹാൾ ${i + 1}` : `Hall ${i + 1}`,
      benchesCount: 12,
      benchCapacity: 2,
      isAutomaticCapacity: false,
      reservedGender: "None",
      reservedClasses: [],
      reservedDivisions: [],
      reservedShift: "None",
    }));
    setHalls(generated);
    setExpandedHallIds([]); // Keep all halls collapsed in clean summary view
    showToast(
      lang === "ml" ? `⚡ ${count} ഹാളുകൾ (12 ബെഞ്ചുകൾ • 24 സീറ്റുകൾ വീതം) തയ്യാറാക്കി!` : `⚡ Generated ${count} halls (12 benches • 24 seats each)!`,
      "success"
    );
  };

  const handleUpdateHallBenches = (hallId: string, delta: number) => {
    setHalls(prev => prev.map(h => {
      if (h.id === hallId) {
        const newTotal = Math.max(1, h.benchesCount + delta);
        const curBoys = typeof h.boysBenchesCount === "number" ? h.boysBenchesCount : Math.ceil(h.benchesCount / 2);
        const curGirls = typeof h.girlsBenchesCount === "number" ? h.girlsBenchesCount : Math.floor(h.benchesCount / 2);
        const curTotal = Math.max(1, curBoys + curGirls);
        const newBoys = Math.max(1, Math.round(newTotal * (curBoys / curTotal)));
        const newGirls = Math.max(0, newTotal - newBoys);
        const finalBoys = newGirls === 0 && newTotal > 1 ? newTotal - 1 : newBoys;
        const finalGirls = newGirls === 0 && newTotal > 1 ? 1 : (newGirls === 0 ? 0 : newGirls);
        return { 
          ...h, 
          benchesCount: newTotal,
          boysBenchesCount: finalBoys,
          girlsBenchesCount: finalGirls
        };
      }
      return h;
    }));
    setTimeout(() => triggerAllocation(), 50);
  };

  const handleSetHallBenches = (hallId: string, benches: number) => {
    setHalls(prev => prev.map(h => {
      if (h.id === hallId) {
        const newTotal = Math.max(1, benches);
        const curBoys = typeof h.boysBenchesCount === "number" ? h.boysBenchesCount : Math.ceil(h.benchesCount / 2);
        const curGirls = typeof h.girlsBenchesCount === "number" ? h.girlsBenchesCount : Math.floor(h.benchesCount / 2);
        const curTotal = Math.max(1, curBoys + curGirls);
        let newBoys = Math.max(1, Math.round(newTotal * (curBoys / curTotal)));
        let newGirls = newTotal - newBoys;
        if (newBoys >= newTotal) {
          newBoys = newTotal - 1;
          newGirls = 1;
        }
        if (newGirls < 0) {
          newGirls = 0;
          newBoys = newTotal;
        }
        if (newTotal === 1) {
          newBoys = 1;
          newGirls = 0;
        }
        return { 
          ...h, 
          benchesCount: newTotal,
          boysBenchesCount: newBoys,
          girlsBenchesCount: newGirls
        };
      }
      return h;
    }));
    setTimeout(() => triggerAllocation(), 50);
  };

  const handleAdjustZoneBenches = (hallId: string, gender: "boys" | "girls", delta: number) => {
    setHalls(prev => prev.map(h => {
      if (h.id !== hallId) return h;
      const curBoys = typeof h.boysBenchesCount === "number" ? h.boysBenchesCount : Math.ceil(h.benchesCount / 2);
      const curGirls = typeof h.girlsBenchesCount === "number" ? h.girlsBenchesCount : Math.floor(h.benchesCount / 2);
      let newBoys = curBoys;
      let newGirls = curGirls;
      if (gender === "boys") {
        newBoys = Math.max(1, curBoys + delta);
      } else {
        newGirls = Math.max(1, curGirls + delta);
      }
      return {
        ...h,
        boysBenchesCount: newBoys,
        girlsBenchesCount: newGirls,
        benchesCount: newBoys + newGirls
      };
    }));
    setTimeout(() => triggerAllocation(), 50);
  };

  const handleAutoFitHallBenches = (hallId: string, bCount?: number, gCount?: number) => {
    setHalls(prev => {
      const targetHall = prev.find(h => h.id === hallId);
      if (!targetHall) return prev;

      const shiftStudents = students.filter(s => (s.shift || "Shift 1").toLowerCase() === activeShift.toLowerCase());
      const activeStudents = shiftStudents.length > 0 ? shiftStudents : students;
      const totalBoys = (typeof bCount === "number" && !isNaN(bCount) && bCount > 0) ? bCount : activeStudents.filter(s => s.gender === "Male").length;
      const totalGirls = (typeof gCount === "number" && !isNaN(gCount) && gCount > 0) ? gCount : activeStudents.filter(s => s.gender === "Female").length;

      const totalHalls = prev.length || 1;
      const cap = targetHall.benchCapacity > 0 ? targetHall.benchCapacity : 3;

      const hallBoys = Math.ceil(totalBoys / totalHalls);
      const hallGirls = Math.ceil(totalGirls / totalHalls);

      let reqBoysBenches = Math.max(1, Math.ceil(hallBoys / cap));
      let reqGirlsBenches = Math.max(1, Math.ceil(hallGirls / cap));

      return prev.map(h => {
        if (h.id !== hallId) return h;
        return {
          ...h,
          boysBenchesCount: reqBoysBenches,
          girlsBenchesCount: reqGirlsBenches,
          benchesCount: reqBoysBenches + reqGirlsBenches
        };
      });
    });

    showToast(
      lang === "ml" 
        ? "⚡ ലഭ്യമായ ഹാളുകൾ, വിദ്യാർത്ഥികൾ, ബെഞ്ച് ശേഷി എന്നിവ കണക്കാക്കി ഓട്ടോ-ഫിറ്റ് ചെയ്തു!" 
        : "⚡ Auto-fitted boys & girls benches based on available halls, student strength & capacity!",
      "success"
    );
    setTimeout(() => triggerAllocation(), 50);
  };

  const handleSetSmallBenchCapacity = (hallId: string, cap: number) => {
    setHalls(prev => prev.map(h => {
      if (h.id !== hallId) return h;
      return {
        ...h,
        benchCapacity: cap,
        isAutomaticCapacity: false,
        isSmallBenchMode: cap <= 2
      };
    }));
    showToast(
      lang === "ml" ? `🪑 ബെഞ്ച് ശേഷി ${cap} പേർ ആയി ക്രമീകരിച്ചു.` : `🪑 Bench capacity set to ${cap} students/bench.`,
      "info"
    );
    setTimeout(() => triggerAllocation(), 50);
  };

  const handleUpdateHallField = (hallId: string, field: keyof ExamHall, value: any) => {
    setHalls(prev => prev.map(h => {
      if (h.id === hallId) {
        if (field === "benchCapacity") {
          return {
            ...h,
            benchCapacity: Number(value),
            isAutomaticCapacity: Number(value) === 0
          };
        }
        return { ...h, [field]: value };
      }
      return h;
    }));
  };

  const handleDuplicateHall = (hallId: string) => {
    const source = halls.find(h => h.id === hallId);
    if (!source) return;
    setConfirmDialog({
      title: "ഹാളിന്റെ പകർപ്പ് (Copy) ഉണ്ടാക്കണോ?",
      titleEn: "Duplicate Exam Hall?",
      message: `"${source.name || "ഈ ഹാൾ"}" (${source.benchesCount} ബെഞ്ചുകൾ) എന്ന ഹാളിന്റെ അതേ ക്രമീകരണങ്ങളോടെ ഒരു പകർപ്പ് (Copy) ഉണ്ടാക്കാൻ നിങ്ങൾ ആഗ്രഹിക്കുന്നുണ്ടോ?`,
      messageEn: `Are you sure you want to create a duplicate copy of exam hall "${source.name || "this hall"}" (${source.benchesCount} benches)?`,
      type: "info",
      icon: "info",
      confirmText: "കോപ്പി ചെയ്യുക",
      confirmTextEn: "Duplicate Hall",
      cancelText: "റദ്ദാക്കുക",
      cancelTextEn: "Cancel",
      onConfirm: () => {
        const duplicated: ExamHall = {
          ...source,
          id: "hall-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
          name: `${source.name} (Copy)`,
          reservedClasses: [...(source.reservedClasses || [])],
          reservedDivisions: [...(source.reservedDivisions || [])],
        };
        setHalls(prev => [...prev, duplicated]);
        showToast(
          lang === "ml" ? `📋 "${source.name}" കോപ്പി ചെയ്തു.` : `📋 Duplicated "${source.name}".`,
          "success"
        );
      }
    });
  };

  const handleQuickAddHall = () => {
    const newNum = halls.length + 1;
    const newId = "hall-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6);

    // Smart Dynamic Calculation:
    // Determine students needing seats (accounting for multi-shift mode if enabled)
    const peakStudents = shiftsCount === 1 
      ? totalStudents 
      : (shiftsCount === 2 ? Math.max(shift1Count, shift2Count) : Math.max(shift1Count, shift2Count, shift3Count));
    const currentAllocatedBenches = halls.reduce((sum, h) => sum + (Number(h.benchesCount) || 0), 0);
    // Assuming 3 students per bench in Madrasa exams:
    const remainingStudents = Math.max(0, peakStudents - (currentAllocatedBenches * 3));
    
    const smartBenches = remainingStudents > 0 
      ? Math.max(1, Math.ceil(remainingStudents / 3)) 
      : (peakStudents > 0 ? Math.max(4, Math.ceil(peakStudents / 3)) : 10);

    const newH: ExamHall = {
      id: newId,
      name: "", // Left blank to invite user to type their custom hall name
      benchesCount: smartBenches,
      benchCapacity: 0, // Auto (Dynamic) by default
      isAutomaticCapacity: true,
      reservedGender: "None",
      reservedClasses: [],
      reservedDivisions: [],
      reservedShift: "None",
    };
    setHalls(prev => [...prev, newH]);
    // Auto-expand ONLY the new hall and collapse all previously configured halls!
    setExpandedHallIds([newId]);
    showToast(
      lang === "ml" ? `➕ പുതിയ ഹാൾ ചേർത്തു. പേര് നൽകുക.` : `➕ Added new hall. Please enter name.`,
      "info"
    );
    // Auto-focus into the new hall's name input field
    setTimeout(() => {
      const el = document.getElementById(`hall-name-input-${newId}`) as HTMLInputElement | null;
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 150);
  };

  const handleFinishHallConfig = (hallId: string, fallbackName: string) => {
    setHalls(prev => prev.map(h => {
      if (h.id === hallId) {
        return {
          ...h,
          name: h.name.trim() ? h.name.trim() : fallbackName
        };
      }
      return h;
    }));
    setExpandedHallIds(prev => prev.filter(id => id !== hallId));
    showToast(
      lang === "ml" ? "✓ ഹാൾ ക്രമീകരണം പൂർത്തിയായി (ചുരുക്കി സൂക്ഷിച്ചു)." : "✓ Hall configured and collapsed safely.",
      "success"
    );
  };

  // Toggle whole class (all divisions) for a hall
  const handleToggleHallClass = (hallId: string, classLevel: string) => {
    setHalls(prev => prev.map(h => {
      if (h.id !== hallId) return h;
      const current = h.reservedClasses || [];
      const clLower = classLevel.toLowerCase().trim();
      const isAlreadyWhole = current.some(c => c.toLowerCase().trim() === clLower);

      if (isAlreadyWhole) {
        // Unselect whole class and any of its specific divisions
        const filtered = current.filter(c => {
          const lower = c.toLowerCase().trim();
          return lower !== clLower && !lower.startsWith(`${clLower}-`);
        });
        return { ...h, reservedClasses: filtered };
      } else {
        // Select whole class: remove any specific division keys of this class, and add whole class
        const filtered = current.filter(c => !c.toLowerCase().trim().startsWith(`${clLower}-`));
        return { ...h, reservedClasses: [...filtered, classLevel] };
      }
    }));
  };

  // Toggle specific cohort (e.g. "Class 2-A" or "Class 2-B") for a hall
  const handleToggleHallCohort = (hallId: string, cohortKey: string) => {
    setHalls(prev => prev.map(h => {
      if (h.id !== hallId) return h;
      const current = h.reservedClasses || [];
      const cohortLower = cohortKey.toLowerCase().trim();
      const parts = cohortKey.split("-");
      const classLevel = parts[0];
      const clLower = classLevel.toLowerCase().trim();

      // Check if whole class was selected
      const isWholeClassSelected = current.some(c => c.toLowerCase().trim() === clLower);

      if (isWholeClassSelected) {
        // Replace whole class with other available divisions except this one
        const otherDivisions = (classDivisionsMap[classLevel] || [])
          .map(d => `${classLevel}-${d.division}`)
          .filter(k => k.toLowerCase().trim() !== cohortLower);
        
        const filtered = current.filter(c => c.toLowerCase().trim() !== clLower);
        return { ...h, reservedClasses: [...filtered, ...otherDivisions] };
      } else {
        const isAlreadySelected = current.some(c => c.toLowerCase().trim() === cohortLower);
        const updated = isAlreadySelected
          ? current.filter(c => c.toLowerCase().trim() !== cohortLower)
          : [...current, cohortKey];
        return { ...h, reservedClasses: updated };
      }
    }));
  };

  const handleSetHallAllCohorts = (hallId: string) => {
    setHalls(prev => prev.map(h => h.id === hallId ? { ...h, reservedClasses: [] } : h));
  };

  // Quick Hall Setup Assistant Generators (kept for backward compatibility)
  const handleGenerateQuickHalls = () => {
    const count = Math.max(1, quickHallsCount);
    const capacity = quickCapacityPerBench; // 0 = Auto (Dynamic)

    const generatedHalls: ExamHall[] = Array.from({ length: count }, (_, i) => {
      const hallNum = i + 1;
      const benches = quickHallBenchesMap[hallNum] || 10;
      const gender = quickHallGenderMap[hallNum] || "None";
      const customName = quickHallNamesMap[hallNum]?.trim();

      return {
        id: "hall-quick-" + Date.now() + "-" + hallNum,
        name: customName || (lang === "ml" ? `ഹാൾ ${hallNum}` : `Hall ${hallNum}`),
        benchesCount: benches,
        benchCapacity: capacity,
        isAutomaticCapacity: capacity === 0,
        reservedGender: gender,
        reservedClasses: [],
        reservedDivisions: [],
        reservedShift: "None",
      };
    });

    setHalls(generatedHalls);
    const totalB = generatedHalls.reduce((acc, h) => acc + h.benchesCount, 0);
    setQuickHallSuccessMsg(
      lang === "ml"
        ? `✓ ${count} ഹാളുകൾ (ആകെ ${totalB} ബെഞ്ചുകൾ) വിജയകരമായി ക്രമീകരിച്ചു!`
        : `✓ Configured ${count} halls (${totalB} total benches) successfully!`
    );
    setTimeout(() => setQuickHallSuccessMsg(null), 4000);
  };



  const handleDeleteHall = (id: string) => {
    const target = halls.find(h => h.id === id);
    if (!target) return;
    setConfirmDialog({
      title: "ഹാൾ ഒഴിവാക്കണോ?",
      titleEn: "Delete Exam Hall?",
      message: `"${target.name}" (${target.benchesCount} ബെഞ്ചുകൾ) എന്ന പരീക്ഷാ ഹാൾ ഒഴിവാക്കാൻ നിങ്ങൾ ആഗ്രഹിക്കുന്നുണ്ടോ?`,
      messageEn: `Are you sure you want to delete exam hall "${target.name}" (${target.benchesCount} benches)?`,
      type: "danger",
      icon: "trash",
      confirmText: "ഡിലീറ്റ് ചെയ്യുക",
      confirmTextEn: "Delete Hall",
      cancelText: "റദ്ദാക്കുക",
      cancelTextEn: "Cancel",
      onConfirm: () => {
        setHalls(prev => prev.filter(h => h.id !== id));
        showToast(
          lang === "ml" ? `🗑️ ഹാൾ "${target.name}" ഒഴിവാക്കി.` : `🗑️ Deleted hall "${target.name}".`,
          "info"
        );
      }
    });
  };


  const handleClearAllStudents = () => {
    if (students.length === 0) return;
    setConfirmDialog({
      title: "മുഴുവൻ വിദ്യാർത്ഥികളെയും ഒഴിവാക്കണോ?",
      titleEn: "Clear All Students?",
      message: `നിലവിലുള്ള ${students.length} വിദ്യാർത്ഥികളുടെ വിവരങ്ങളും ലിസ്റ്റിൽ നിന്നും പൂർണ്ണമായി ഒഴിവാക്കപ്പെടും. ഈ പ്രവർത്തനം പിന്നീട് തിരിച്ചെടുക്കാൻ കഴിയില്ല.`,
      messageEn: `Are you sure you want to remove all ${students.length} students? This action cannot be undone.`,
      type: "danger",
      icon: "trash",
      confirmText: "എല്ലാം ഡിലീറ്റ് ചെയ്യുക",
      confirmTextEn: "Clear All Students",
      cancelText: "റദ്ദാക്കുക",
      cancelTextEn: "Cancel",
      onConfirm: () => {
        const now = new Date().toISOString();
        const tombstones = appendTombstones(
          students.map((s) => ({
            studentId: s.id,
            deletedAt: now,
            deletedBy: activeUsthadSession?.name || "Sadar Admin",
            name: s.name,
            classLevel: s.classLevel,
          }))
        );
        setDeletedStudentIds(tombstones);
        setStudents([]);
        try {
          localStorage.removeItem("madrasa_students");
          localStorage.removeItem("madrasa_students_v2");
          dispatchHubSyncEvent("hub", "students_updated");
        } catch (e) {}
        showToast(
          lang === "ml" ? "എല്ലാ വിദ്യാർത്ഥികളുടെയും വിവരങ്ങൾ നീക്കം ചെയ്തു." : "All students cleared.",
          "info"
        );
      }
    });
  };



  // Memoized unique classes list
  const allUniqueClasses = React.useMemo(() => {
    const classesSet = new Set<string>();
    students.forEach(s => {
      if (s.classLevel) classesSet.add(s.classLevel);
    });
    // Add standard defaults
    ["Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10"].forEach(c => classesSet.add(c));
    return Array.from(classesSet).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, "")) || 0;
      const numB = parseInt(b.replace(/\D/g, "")) || 0;
      return numA - numB;
    });
  }, [students]);

  // Memoized unique divisions list (from students, classDivisionsMap, and defaults)
  const allUniqueDivisions = React.useMemo(() => {
    const divSet = new Set<string>(["A", "B", "C", "D"]);
    students.forEach(s => {
      if (s.division && s.division.trim()) divSet.add(s.division.toUpperCase().trim());
    });
    Object.values(classDivisionsMap).forEach(divList => {
      if (Array.isArray(divList)) {
        divList.forEach(d => {
          if (d.division && d.division.trim()) divSet.add(d.division.toUpperCase().trim());
        });
      }
    });
    return Array.from(divSet).sort();
  }, [students, classDivisionsMap]);

  // Helper to copy content to clipboard
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Filter students for directory view with comprehensive field search (Roll No, Adm No, Name, ID, Phone, Arabic)
  const filteredStudents = studentsWithMappedShifts.filter(s => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = !q ||
                          s.name.toLowerCase().includes(q) ||
                          s.admissionNumber.toLowerCase().includes(q) ||
                          (s.rollNo !== undefined && String(s.rollNo).includes(q)) ||
                          (s.rollNumber !== undefined && String(s.rollNumber).includes(q)) ||
                          (s.id && s.id.toLowerCase().includes(q)) ||
                          (s.samasthaId && s.samasthaId.toLowerCase().includes(q)) ||
                          (s.phone && s.phone.includes(q)) ||
                          (s.fatherName && s.fatherName.toLowerCase().includes(q));
    const matchesClass = filterClass === "All" || s.classLevel === filterClass;
    const matchesDivision = filterDivision === "All" || (s.division || "A").toUpperCase() === filterDivision.toUpperCase();
    const matchesShift = filterShift === "All" || s.shift === filterShift;
    const matchesGender = filterGender === "All" || s.gender === filterGender;
    return matchesSearch && matchesClass && matchesDivision && matchesShift && matchesGender;
  });

  // Header Sorting Controller
  const handleStudentSort = (field: typeof studentSortField) => {
    if (studentSortField === field) {
      setStudentSortDirection(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setStudentSortField(field);
      setStudentSortDirection("asc");
    }
  };

  // Sorted Students List based on Active Header Sort
  const sortedStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      let cmp = 0;
      if (studentSortField === "rollNo") {
        const rA = parseInt(String(a.rollNo ?? a.rollNumber ?? a.admissionNumber), 10);
        const rB = parseInt(String(b.rollNo ?? b.rollNumber ?? b.admissionNumber), 10);
        if (!isNaN(rA) && !isNaN(rB)) {
          cmp = rA - rB;
        } else {
          cmp = String(a.rollNo ?? a.rollNumber ?? "").localeCompare(String(b.rollNo ?? b.rollNumber ?? ""), undefined, { numeric: true });
        }
        if (cmp === 0) {
          cmp = (a.gender || "").localeCompare(b.gender || "");
        }
      } else if (studentSortField === "admissionNumber") {
        cmp = (a.admissionNumber || "").localeCompare(b.admissionNumber || "", undefined, { numeric: true });
      } else if (studentSortField === "name") {
        cmp = (a.name || "").localeCompare(b.name || "");
      } else if (studentSortField === "classLevel") {
        const cA = parseInt(String(a.classLevel).replace(/\D/g, ""), 10) || 0;
        const cB = parseInt(String(b.classLevel).replace(/\D/g, ""), 10) || 0;
        cmp = cA - cB;
      } else if (studentSortField === "division") {
        cmp = (a.division || "A").localeCompare(b.division || "A");
      } else if (studentSortField === "gender") {
        cmp = (a.gender || "").localeCompare(b.gender || "");
      } else if (studentSortField === "shift") {
        cmp = (a.shift || "").localeCompare(b.shift || "");
      } else if (studentSortField === "id") {
        const idA = a.samasthaId || a.id || "";
        const idB = b.samasthaId || b.id || "";
        cmp = idA.localeCompare(idB, undefined, { numeric: true });
      }
      return studentSortDirection === "asc" ? cmp : -cmp;
    });
  }, [filteredStudents, studentSortField, studentSortDirection]);

  // Next Roll Number computation for a class & gender
  const computeNextRoll = (cl: string, gen: "Male" | "Female") => {
    const existing = students.filter(s => s.classLevel === cl && s.gender === gen);
    const maxRoll = existing.reduce((max, s) => {
      const r = parseInt(String(s.rollNo ?? s.rollNumber ?? 0), 10);
      return !isNaN(r) && r > max ? r : max;
    }, 0);
    return String(maxRoll + 1);
  };

  // Fast In-Place Roll Number Auto-Assign Handler (Class-wise + Gender-wise Separate 1..N)
  const handleAutoAssignRollNumbers = (mode: "genderWise" | "classContinuous" | "fromAdm") => {
    setStudents(prev => {
      if (mode === "fromAdm") {
        const updated = prev.map(s => ({
          ...s,
          rollNo: s.admissionNumber,
          rollNumber: s.admissionNumber
        }));
        try { localStorage.setItem("madrasa_students", JSON.stringify(updated)); } catch (e) {}
        return updated;
      }

      // Group students by classLevel and division
      const groups: { [key: string]: Student[] } = {};
      prev.forEach(s => {
        const key = `${s.classLevel}___${s.division || "A"}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(s);
      });

      const updatedMap = new Map<string, Student>();

      Object.values(groups).forEach(groupStudents => {
        if (mode === "genderWise") {
          // Boys separate 1..N
          const boys = groupStudents.filter(s => s.gender === "Male").sort((a, b) => {
            return (a.admissionNumber || a.name).localeCompare(b.admissionNumber || b.name, undefined, { numeric: true });
          });
          boys.forEach((b, idx) => {
            const roll = idx + 1;
            updatedMap.set(b.id, { ...b, rollNo: roll, rollNumber: roll });
          });

          // Girls separate 1..N
          const girls = groupStudents.filter(s => s.gender === "Female").sort((a, b) => {
            return (a.admissionNumber || a.name).localeCompare(b.admissionNumber || b.name, undefined, { numeric: true });
          });
          girls.forEach((g, idx) => {
            const roll = idx + 1;
            updatedMap.set(g.id, { ...g, rollNo: roll, rollNumber: roll });
          });
        } else {
          // Continuous 1..N for all students in that class & division
          const sorted = [...groupStudents].sort((a, b) => {
            if (a.gender !== b.gender) return a.gender === "Male" ? -1 : 1;
            return (a.admissionNumber || a.name).localeCompare(b.admissionNumber || b.name, undefined, { numeric: true });
          });
          sorted.forEach((st, idx) => {
            const roll = idx + 1;
            updatedMap.set(st.id, { ...st, rollNo: roll, rollNumber: roll });
          });
        }
      });

      const result = prev.map(s => updatedMap.get(s.id) || s);
      try { localStorage.setItem("madrasa_students", JSON.stringify(result)); } catch (e) {}
      return result;
    });

    showToast(
      lang === "ml"
        ? (mode === "genderWise"
            ? "✅ ആൺകുട്ടികൾക്കും പെൺകുട്ടികൾക്കും പ്രത്യേകം 1 മുതൽ റോൾ നമ്പറുകൾ നൽകി."
            : "✅ എല്ലാ ക്ലാസ്സുകളിലും റോൾ നമ്പറുകൾ നൽകി.")
        : "✅ Roll numbers automatically assigned successfully.",
      "success"
    );
    setIsAutoRollModalOpen(false);
  };

  // Fast Inline Roll Number Edit per Student
  const handleUpdateStudentRollInline = (studentId: string, newRoll: string) => {
    setStudents(prev => {
      const updated = prev.map(s => {
        if (s.id === studentId) {
          return {
            ...s,
            rollNo: newRoll.trim(),
            rollNumber: newRoll.trim()
          };
        }
        return s;
      });
      try { localStorage.setItem("madrasa_students", JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
  };

  // Instant Quick Add Student Row Submission Handler
  const handleInlineQuickAddStudent = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!quickAddName.trim()) {
      showToast(lang === "ml" ? "വിദ്യാർത്ഥിയുടെ പേര് നൽകുക." : "Please enter student name.", "warning");
      return;
    }
    const nextAdm = quickAddAdmNo.trim() || String(1000 + students.length + 1);
    const assignedRoll = quickAddRollNo.trim() || computeNextRoll(quickAddClass, quickAddGender);
    const newStudent: Student = {
      id: `stu-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      admissionNumber: nextAdm,
      rollNo: assignedRoll,
      rollNumber: assignedRoll,
      name: quickAddName.trim(),
      gender: quickAddGender,
      classLevel: quickAddClass,
      division: quickAddDiv || "A",
      shift: shiftsMode === "single" ? "Shift 1" : (quickAddShift || "Shift 1"),
      samasthaId: quickAddSamasthaId.trim() || undefined,
      phone: quickAddPhone.trim() || undefined,
      customPin: quickAddCustomPin.trim() || undefined,
      address: madrasaPlace || "Kerala"
    };

    const updated = [...students, newStudent];
    setStudents(updated);
    try {
      localStorage.setItem("madrasa_students", JSON.stringify(updated));
    } catch (err) {}

    showToast(
      lang === "ml"
        ? `✅ ${newStudent.name} (ക്ലാസ് ${newStudent.classLevel}, റോൾ ${assignedRoll}) ചേർത്തു.`
        : `✅ Added ${newStudent.name} (${newStudent.classLevel}, Roll ${assignedRoll}).`,
      "success"
    );

    setQuickAddName("");
    setQuickAddAdmNo("");
    setQuickAddSamasthaId("");
    setQuickAddPhone("");
    setQuickAddCustomPin("");
    const nextNum = parseInt(assignedRoll, 10);
    setQuickAddRollNo(!isNaN(nextNum) ? String(nextNum + 1) : "");
  };

  // Calculate some fast statistics
  const totalStudents = studentsWithMappedShifts.length;
  const boysCount = studentsWithMappedShifts.filter(s => s.gender === "Male").length;
  const girlsCount = studentsWithMappedShifts.filter(s => s.gender === "Female").length;
  const shift1Count = studentsWithMappedShifts.filter(s => s.shift === "Shift 1").length;
  const shift2Count = studentsWithMappedShifts.filter(s => s.shift === "Shift 2").length;
  const shift3Count = studentsWithMappedShifts.filter(s => s.shift === "Shift 3").length;

  const totalHallsCount = halls.length;
  const totalBenches = halls.reduce((sum, h) => sum + (Number(h.benchesCount) || 0), 0);
  
  // Seat calculations: standard 2-seater minimum and dynamic 3-seater maximum
  const totalSeatsMin = halls.reduce((sum, h) => {
    const b = Number(h.benchesCount) || 0;
    const cap = (h.benchCapacity && h.benchCapacity > 0) ? h.benchCapacity : 2;
    return sum + (b * cap);
  }, 0);

  const totalSeatsMax = halls.reduce((sum, h) => {
    const b = Number(h.benchesCount) || 0;
    const cap = (h.benchCapacity && h.benchCapacity > 0) ? h.benchCapacity : 3;
    return sum + (b * cap);
  }, 0);

  const hasAutoDynamicHalls = halls.some(h => !h.benchCapacity || h.benchCapacity === 0 || h.isAutomaticCapacity);

  // Peak students sitting for exam at the same time:
  const peakExamStudents = shiftsCount === 1 
    ? totalStudents 
    : (shiftsCount === 2 ? Math.max(shift1Count, shift2Count) : Math.max(shift1Count, shift2Count, shift3Count));

  // In dynamic mode, capacity flexes up to 3 seats per bench (accommodating 2-3 students/bench)
  const totalSeatsCapacity = hasAutoDynamicHalls ? totalSeatsMax : totalSeatsMin;

  // Available classes in our current students list (sorted naturally by numeric class level)
  const classesList: string[] = Array.from(new Set<string>(studentsWithMappedShifts.map(s => s.classLevel).filter((c): c is string => Boolean(c && String(c).trim())))).sort((a, b) => {
    const numA = parseInt(String(a).replace(/\D/g, "")) || 0;
    const numB = parseInt(String(b).replace(/\D/g, "")) || 0;
    return numA - numB;
  });


  if (activeAppView === "landing") {
    return (
      <>
        <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
          <LandingPage
            systemConfig={appSystemConfig}
            isAdminLoggedIn={isVerifiedSuperAdmin}
            currentUser={currentUser}
            currentInstitution={currentInstitution}
            studentsCount={students.filter(s => s.isActive !== false).length}
            usthadsCount={usthads.filter(u => u.isActive !== false).length}
            onOpenCentralHub={() => openCentralHub({ tab: "hub" })}
            onOpenSeatingSuite={() => {
              sessionStorage.setItem("madrasa_active_view", "workspace");
              setActiveAppView("workspace");
              window.history.pushState({}, "", "?view=workspace");
            }}
            onEnterWorkspace={() => openCentralHub({ tab: "hub" })}
            onOpenResultPortal={() => {
              setActiveAppView("result_portal");
              window.history.pushState({}, "", "?view=result");
            }}
            onOpenResultManager={() => {
              sessionStorage.setItem("madrasa_active_view", "result_manager");
              setActiveAppView("result_manager");
              window.history.pushState({}, "", "?view=result-admin");
            }}
            onOpenTarbiyahSuite={() => {
              sessionStorage.setItem("madrasa_active_view", "tarbiyah_suite");
              setActiveAppView("tarbiyah_suite");
              window.history.pushState({}, "", "?view=tarbiyah");
            }}
            onOpenTarbiyahPortal={() => {
              setActiveAppView("parent_portal");
              window.history.pushState({ fromApp: true }, "", "?view=parent-portal&tab=tarbiyah");
            }}
            onOpenParentPortal={() => {
              setActiveAppView("parent_portal");
              window.history.pushState({ fromApp: true }, "", "?view=parent-portal");
            }}
            onOpenUsthadPortal={() => {
              setActiveAppView("usthad_portal");
              window.history.pushState({}, "", "?view=usthad");
            }}
            onOpenFeeManager={() => {
              sessionStorage.setItem("madrasa_active_view", "fee_manager");
              setActiveAppView("fee_manager");
              window.history.pushState({}, "", "?view=fee");
            }}
            onOpenMeeladSuite={() => {
              sessionStorage.setItem("madrasa_active_view", "meelad_suite");
              setActiveAppView("meelad_suite");
              window.history.pushState({}, "", "?view=meelad");
            }}
            onOpenMeeladPortal={() => {
              setActiveAppView("meelad_portal");
              window.history.pushState({}, "", "?view=meelad-portal");
            }}
            onOpenAuthModal={() => {
              setIsAuthModalOpen(true);
            }}
            onOpenPublicPage={(page, guideSlug) => {
              setActivePublicPage(page);
              setActiveGuideSlug(guideSlug);
              setActiveAppView("public_info");
              const url = guideSlug && page === "guides" ? `/guides?article=${encodeURIComponent(guideSlug)}` : `/${page}`;
              window.history.pushState({}, "", url);
            }}
          />
        </Suspense>
        {isAuthModalOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthModalOpen}
              onClose={() => {
                setIsAuthModalOpen(false);
                setAuthSaveDataPrompt(false);
              }}
              currentUser={currentUser}
              currentInstitution={currentInstitution}
              onAuthSuccess={(user, profile) => {
                setCurrentUser(user);
                setCurrentInstitution(profile);
                if (profile.name && !madrasaName) setMadrasaName(profile.name);
                if (profile.regNo && !madrasaRegNo) setMadrasaRegNo(profile.regNo);
                if (profile.place && !madrasaPlace) setMadrasaPlace(profile.place);
                if (profile.phone && !madrasaWhatsapp) setMadrasaWhatsapp(profile.phone);
                if (!pendingQrApprovalCode) {
                  setIsAuthModalOpen(false);
                }
              }}
              lang={lang}
              saveDataPrompt={authSaveDataPrompt}
              isSuperAdmin={isVerifiedSuperAdmin}
              pendingQrApprovalCode={pendingQrApprovalCode}
              onClearPendingQrApproval={() => setPendingQrApprovalCode(null)}
              workspaceSnapshotBuilder={() => buildWorkspaceSnapshotRef.current()}
              onOpenSuperAdminTab={(tab) => {
                if (!isVerifiedSuperAdmin) return;
                setSuperAdminTab(tab);
                setRoleMode("admin");
                sessionStorage.setItem("madrasa_active_view", "workspace");
                setActiveAppView("workspace");
                window.history.pushState({}, "", "?view=workspace");
              }}
            />
          </Suspense>
        )}
      </>
    );
  }

  if (activeAppView === "public_info") {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <PublicInfoPages
          activePage={activePublicPage}
          initialGuideSlug={activeGuideSlug}
          systemConfig={appSystemConfig}
          onNavigatePage={(page, guideSlug) => {
            setActivePublicPage(page);
            setActiveGuideSlug(guideSlug);
            const url = guideSlug && page === "guides" ? `/guides?article=${encodeURIComponent(guideSlug)}` : `/${page}`;
            window.history.pushState({}, "", url);
          }}
          onBackToHome={() => {
            sessionStorage.removeItem("madrasa_active_view");
            setActiveAppView("landing");
            window.history.pushState({}, "", "/");
          }}
          onOpenCentralHub={() => openCentralHub({ tab: "hub" })}
          onEnterWorkspace={() => {
            sessionStorage.setItem("madrasa_active_view", "workspace");
            setActiveAppView("workspace");
            window.history.pushState({}, "", "?view=workspace");
          }}
          onOpenResultPortal={() => {
            setActiveAppView("result_portal");
            window.history.pushState({}, "", "?view=result");
          }}
        />
      </Suspense>
    );
  }

  if (activeAppView === "parent_portal") {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const explicitInst = (params.get("inst") || params.get("madrasa") || "").trim();
    const hasRealSignedInUser = Boolean(currentUser && !currentUser.uid.startsWith("demo_"));
    const isGuestDemoSandbox = !explicitInst && !hasRealSignedInUser && (isDemoMode || isDemoSandboxActive());
    const instParam =
      explicitInst ||
      (isGuestDemoSandbox
        ? "demo_madrasa"
        : currentUser?.uid || madrasaRegNo || madrasaName || "demo_madrasa");
    const defaultMadId = isGuestDemoSandbox
      ? "demo_madrasa"
      : params.get("madrasa") || madrasaRegNo || madrasaName || "demo_madrasa";
    const fromAppState = (window.history.state as any)?.fromApp;
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="parent" />}>
        <ParentPortal
          instId={instParam}
          defaultMadrasaId={defaultMadId}
          isDemoSandbox={isGuestDemoSandbox}
          onBackToApp={
            fromAppState === "tarbiyah_suite"
              ? () => {
                  sessionStorage.setItem("madrasa_active_view", "tarbiyah_suite");
                  setActiveAppView("tarbiyah_suite");
                  window.history.pushState({}, "", "?view=tarbiyah");
                }
              : undefined
          }
          onBackToLanding={() => {
            sessionStorage.removeItem("madrasa_active_view");
            setActiveAppView("landing");
            window.history.pushState({}, "", window.location.pathname);
          }}
        />
      </Suspense>
    );
  }

  if (activeAppView === "usthad_portal") {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const instParam = params.get("inst") || params.get("madrasa") || "";
    const usthadParam = params.get("usthad") || undefined;
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="usthad" />}>
        <UsthadPortal
          instId={instParam}
          preselectedUsthadId={usthadParam}
          onBackToLanding={() => {
            sessionStorage.removeItem("madrasa_active_view");
            setActiveAppView("landing");
            window.history.pushState({}, "", window.location.pathname);
          }}
        />
      </Suspense>
    );
  }

  if (activeAppView === "central_hub") {
    return (
      <>
        <Suspense fallback={<PortalLoadingSkeleton variant="hub" />}>
          <MadrasaCentralHub
          initialTab={centralHubInitialTab}
          focusSection={centralHubFocusSection}
          focusNonce={centralHubFocusNonce}
          isDemoMode={isDemoMode}
          onStartFreshMadrasa={handleStartFreshMadrasa}
          demoHallsCount={halls.length}
          students={students}
          usthads={usthads}
          activeUsthadSession={activeUsthadSession}
          deletedStudentIds={deletedStudentIds}
          onBulkDeleteStudents={handleBulkDeleteHubStudents}
          classDivisionsMap={classDivisionsMap}
          activeTimetableId={activeTimetableId}
          madrasaName={madrasaName}
          madrasaRegNo={madrasaRegNo}
          madrasaPlace={madrasaPlace}
           madrasaWhatsapp={madrasaWhatsapp}
          academicYear={academicYear}
          activeExamTerm={activeExamTerm}
          autoCalculateMeeladCategory={autoCalculateMeeladCategory}
          studentPinSource={(() => {
            const rmKeyDisplay = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
            const localDisplayRes = getLocalMadrasaResults(rmKeyDisplay, activeTimetableId);
            let storedPinDisplay: StudentPinSourceType | null = null;
            try { storedPinDisplay = localStorage.getItem("madrasa_student_pin_source") as StudentPinSourceType | null; } catch {}
            return (
              effectiveResultsData.settings?.studentPinSource && effectiveResultsData.settings.studentPinSource !== "dob"
                ? effectiveResultsData.settings.studentPinSource
                : localDisplayRes?.settings?.studentPinSource && localDisplayRes.settings.studentPinSource !== "dob"
                ? localDisplayRes.settings.studentPinSource
                : storedPinDisplay || effectiveResultsData.settings?.studentPinSource || localDisplayRes?.settings?.studentPinSource || "dob"
            );
          })()}
          siblingSecurityMode={siblingSecurityMode}
          shiftsMode={shiftsMode}
          classShiftMap={classShiftMap}
          isCloudSyncing={isCloudSyncing}
          isCloudSyncPending={Boolean(currentUser && (offlineSyncQueued || sadarPortalSyncPending || isSyncPending))}
          cloudSyncPendingReason={sadarSyncErrorMessage || undefined}
          onRetryCloudSync={() => {
            if (sadarSyncRetryTimerRef.current) {
              clearTimeout(sadarSyncRetryTimerRef.current);
              sadarSyncRetryTimerRef.current = null;
            }
            sadarSyncRetryCountRef.current = 0;
            void syncToCloud(true);
            void pushSadarUsthadPortalSnapshot({ forceFirestore: true, isManual: true });
          }}
          lastSyncedTime={lastCloudSyncTime || undefined}
          institutionUid={currentUser?.uid}
          isSadarAuthenticated={Boolean(currentUser && !currentUser.uid.startsWith("demo_"))}
          onRequireGoogleLogin={() => setIsAuthModalOpen(true)}
          onUpdateStudentPinSource={(newSource) => {
            void handleUnifiedStudentPinSourceChange(newSource).then(() => {
              if (typeof navigator !== "undefined" && navigator.onLine) {
                showToast("✓ പാരന്റ് PIN രീതി ഹബ്ബിലും തർബിയ്യത്തിലും ക്ലൗഡിലും ഏകീകരിച്ച് സേവ് ചെയ്തു!", "success");
              } else {
                showToast("⏳ ഓഫ്‌ലൈൻ: PIN മാറ്റം ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി", "warning");
              }
            });
          }}
          onUpdateSiblingSecurityMode={(newMode) => {
            setSiblingSecurityMode(newMode);
            try { localStorage.setItem("madrasa_sibling_security_mode", newMode); } catch {}
            const rmKeySib = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
            try {
              const baseSibRes = getLocalMadrasaResults(rmKeySib, activeTimetableId);
              saveLocalMadrasaResults({
                ...baseSibRes,
                settings: { ...(baseSibRes.settings || DEFAULT_EXAM_SETTINGS), siblingSecurityMode: newMode },
                updatedAt: new Date().toISOString(),
              });
            } catch {}
            setResultsData((prev) => ({
              ...prev,
              settings: { ...(prev.settings || DEFAULT_EXAM_SETTINGS), siblingSecurityMode: newMode },
              updatedAt: new Date().toISOString(),
            }));
            void syncToCloud(true, { silent: true });
            void pushSadarUsthadPortalSnapshot({ siblingSecurityMode: newMode, forceFirestore: true });
          }}
          onEnsureSnapshotPublished={() => pushSadarUsthadPortalSnapshot({ forceFirestore: true })}
          seatingPublished={seatingPublished}
          timetablePublished={timetablePublished}
          onToggleSeatingPublished={() => {
            const next = !seatingPublished;
            setSeatingPublished(next);
            try { localStorage.setItem("madrasa_seating_published", String(next)); } catch {}
            void syncToCloud(true, { silent: true });
            void pushSadarUsthadPortalSnapshot({ seatingPublished: next, forceFirestore: true });
            if (typeof navigator !== "undefined" && !navigator.onLine) {
              setSadarPortalSyncPending(true);
              showToast("⏳ ഓഫ്‌ലൈൻ: സീറ്റിംഗ് മാറ്റം ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി", "warning");
            } else {
              showToast(next ? "✓ പരീക്ഷാ സീറ്റിംഗ് പാരന്റ് പോർട്ടലിൽ പബ്ലിഷ് ചെയ്തു!" : "സീറ്റിംഗ് പാരന്റ് പോർട്ടലിൽ നിന്ന് മറച്ചുവെച്ചു.", "success");
            }
          }}
          onToggleTimetablePublished={() => {
            const next = !timetablePublished;
            setTimetablePublished(next);
            try { localStorage.setItem("madrasa_timetable_published", String(next)); } catch {}
            void syncToCloud(true, { silent: true });
            void pushSadarUsthadPortalSnapshot({ timetablePublished: next, forceFirestore: true });
            if (typeof navigator !== "undefined" && !navigator.onLine) {
              setSadarPortalSyncPending(true);
              showToast("⏳ ഓഫ്‌ലൈൻ: ടൈംടേബിൾ മാറ്റം ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി", "warning");
            } else {
              showToast(next ? "✓ പരീക്ഷാ ടൈംടേബിൾ പാരന്റ് പോർട്ടലിൽ പബ്ലിഷ് ചെയ്തു!" : "ടൈംടേബിൾ പാരന്റ് പോർട്ടലിൽ നിന്ന് മറച്ചുവെച്ചു.", "success");
            }
          }}
          onBackToLanding={() => {
            setCentralHubInitialTab("hub");
            sessionStorage.removeItem("madrasa_active_view");
            setActiveAppView("landing");
            window.history.pushState({}, "", window.location.pathname);
          }}
          onLaunchSuite={(suite) => {
            setCentralHubInitialTab("hub");
            const nextView =
              suite === "tarbiyah"
                ? "tarbiyah_suite"
                : suite === "meelad"
                ? "meelad_suite"
                : suite === "fee_manager"
                ? "fee_manager"
                : suite;
            sessionStorage.setItem("madrasa_active_view", nextView);
            setActiveAppView(nextView);
            window.history.pushState(
              {},
              "",
              suite === "tarbiyah"
                ? "?view=tarbiyah"
                : suite === "meelad"
                ? "?view=meelad"
                : suite === "fee_manager"
                ? "?view=fee"
                : suite === "result_manager"
                ? "?view=result-admin"
                : "?view=workspace"
            );
          }}
          onUpdateMadrasaProfile={handleUpdateMadrasaProfile}
          superAdminSyllabuses={superAdminSyllabuses}
          selectedSyllabusId={selectedSyllabusId}
          selectedSyllabusName={effectiveSelectedSyllabusName}
          onRefreshSyllabuses={() => fetchOfficialTimetables(true)}
          isRefreshingSyllabuses={isLoadingOfficialBoards}
          onApplySyllabusToTimetable={handleApplySuperAdminSyllabusToTimetable}
          onUpdateClassDivisions={(nextMap) => {
            setClassDivisionsMap(nextMap);
            try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(nextMap)); } catch {}
          }}
          onUpsertStudents={handleUpsertHubStudents}
          onDeleteStudent={handleDeleteHubStudent}
          onRestoreStudent={handleRestoreHubStudent}
          onCleanDuplicatesAndPlaceholders={handleCleanDuplicatesAndPlaceholders}
          onSaveUsthads={handleSaveCentralUsthads}
          onUsthadSessionChange={handleUsthadSessionChange}
          onOpenSamasthaImporter={() => setIsSamasthaModalOpen(true)}
          onSyncToCloud={currentUser ? () => syncToCloud(true) : undefined}
          onPullFromCloud={currentUser ? () => pullFromCloud() : undefined}
          onSadarLogout={currentUser ? handleSadarLogout : undefined}
          onOpenDataManagement={(mode) => setCentralDataModalMode(mode)}
        />
        </Suspense>
        {centralDataModalMode && (
          <Suspense fallback={null}>
            <CentralDataManagementModal
              isOpen={Boolean(centralDataModalMode)}
              initialMode={centralDataModalMode}
              onClose={() => setCentralDataModalMode(null)}
              lang={lang}
              snapshotInput={{
                madrasaName,
                madrasaPlace,
                madrasaRegNo,
                madrasaWhatsapp,
                academicYear,
                activeExamTerm,
                autoCalculateMeeladCategory,
                studentPinSource: effectiveResultsData.settings?.studentPinSource || "dob",
                siblingSecurityMode,
                selectedSyllabusId,
                selectedSyllabusName: effectiveSelectedSyllabusName,
                classSignatureLabel,
                headSignatureLabel,
                signatureLabelsCustomized,
                students,
                deletedStudentIds,
                usthads,
                classDivisionsMap,
                halls,
                shiftsCount,
                shiftsMode,
                classShiftMap,
                activeShift,
                classTimetableMap,
                namedTimetables,
                activeTimetableId,
                selectedBoardIdToLoad,
                showExamTimetableOnLabel,
                rollPatternMode,
                shiftAllocations,
                batchResults,
                hallDayMapping,
                seatingMode,
                seatingStrategy,
                isSeatingLocked,
                seatingPublished,
                timetablePublished,
                labelCols,
                labelRows,
                hallTicketInstructions,
              }}
              restoreHandlers={{
                applyHubState: (hubPayload) => {
                  if (hubPayload.madrasaName !== undefined) {
                    setMadrasaName(hubPayload.madrasaName);
                    try { localStorage.setItem("madrasa_name", hubPayload.madrasaName); } catch {}
                  }
                  if (hubPayload.madrasaPlace !== undefined) {
                    setMadrasaPlace(hubPayload.madrasaPlace);
                    try { localStorage.setItem("madrasa_place", hubPayload.madrasaPlace); } catch {}
                  }
                  if (hubPayload.madrasaRegNo !== undefined) {
                    setMadrasaRegNo(hubPayload.madrasaRegNo);
                    try { localStorage.setItem("madrasa_reg_no", hubPayload.madrasaRegNo); } catch {}
                  }
                  if (hubPayload.madrasaWhatsapp !== undefined) {
                    setMadrasaWhatsapp(hubPayload.madrasaWhatsapp);
                    try { localStorage.setItem("madrasa_whatsapp", hubPayload.madrasaWhatsapp); } catch {}
                  }
                  if (hubPayload.academicYear !== undefined) {
                    setAcademicYear(hubPayload.academicYear);
                    try { localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, hubPayload.academicYear); } catch {}
                  }
                  if (hubPayload.activeExamTerm !== undefined) {
                    setActiveExamTerm(hubPayload.activeExamTerm);
                    try { localStorage.setItem("madrasa_active_exam_term", hubPayload.activeExamTerm); } catch {}
                  }
                  if (hubPayload.autoCalculateMeeladCategory !== undefined) {
                    setAutoCalculateMeeladCategoryState(hubPayload.autoCalculateMeeladCategory);
                    setAutoMeeladCategorySetting(hubPayload.autoCalculateMeeladCategory);
                  }
                  if (hubPayload.siblingSecurityMode !== undefined) {
                    setSiblingSecurityMode(hubPayload.siblingSecurityMode);
                    try { localStorage.setItem("madrasa_sibling_security_mode", hubPayload.siblingSecurityMode); } catch {}
                  }
                  if (hubPayload.selectedSyllabusId !== undefined) {
                    setSelectedSyllabusId(hubPayload.selectedSyllabusId);
                    try { localStorage.setItem("madrasa_selected_syllabus_id", hubPayload.selectedSyllabusId); } catch {}
                  }
                  if (hubPayload.selectedSyllabusName !== undefined) {
                    setSelectedSyllabusName(hubPayload.selectedSyllabusName);
                    try { localStorage.setItem("madrasa_selected_syllabus_name", hubPayload.selectedSyllabusName); } catch {}
                  }
                  const resolvedSig = resolveHydratedSignatureState(
                    {
                      classSignatureLabel: hubPayload.classSignatureLabel,
                      headSignatureLabel: hubPayload.headSignatureLabel,
                      signatureLabelsCustomized: hubPayload.signatureLabelsCustomized,
                    },
                    hubPayload.madrasaName ?? madrasaName
                  );
                  setSignatureLabelsCustomized(resolvedSig.customized);
                  setClassSignatureLabel(resolvedSig.classSignatureLabel);
                  setHeadSignatureLabel(resolvedSig.headSignatureLabel);
                  try {
                    if (resolvedSig.customized) localStorage.setItem("signature_labels_customized", "true");
                    else localStorage.removeItem("signature_labels_customized");
                    localStorage.setItem("class_signature_label", resolvedSig.classSignatureLabel);
                    localStorage.setItem("head_signature_label", resolvedSig.headSignatureLabel);
                  } catch {}
                  if (Array.isArray(hubPayload.students)) {
                    setStudents(hubPayload.students);
                    try { localStorage.setItem("madrasa_students", JSON.stringify(hubPayload.students)); } catch {}
                  }
                  if (Array.isArray(hubPayload.deletedStudentIds)) {
                    setDeletedStudentIds(hubPayload.deletedStudentIds);
                    try { localStorage.setItem("madrasa_deleted_students", JSON.stringify(hubPayload.deletedStudentIds)); } catch {}
                  }
                  if (Array.isArray(hubPayload.usthads)) {
                    setUsthads(hubPayload.usthads);
                    try { localStorage.setItem("madrasa_central_usthads", JSON.stringify(hubPayload.usthads)); } catch {}
                  }
                  if (hubPayload.classDivisionsMap) {
                    setClassDivisionsMap(hubPayload.classDivisionsMap);
                    try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(hubPayload.classDivisionsMap)); } catch {}
                  }
                },
                applySeatingState: (sp) => {
                  if (Array.isArray(sp.halls)) {
                    setHalls(sp.halls);
                    try { localStorage.setItem("madrasa_halls", JSON.stringify(sp.halls)); } catch {}
                  }
                  if (sp.shiftsCount !== undefined) setShiftsCount(sp.shiftsCount);
                  if (sp.classShiftMap !== undefined) setClassShiftMap(sp.classShiftMap);
                  if (sp.activeShift !== undefined) setActiveShift(sp.activeShift);
                  if (sp.rollPatternMode) setRollPatternMode(sp.rollPatternMode as any);
                  if (Array.isArray(sp.namedTimetables) && sp.namedTimetables.length > 0) {
                    setNamedTimetables(sp.namedTimetables);
                  } else if (sp.classTimetableMap) {
                    setClassTimetableMap(sp.classTimetableMap);
                    try { localStorage.setItem("madrasa_exam_timetable", JSON.stringify(sp.classTimetableMap)); } catch {}
                  }
                  if (sp.activeTimetableId !== undefined) setActiveTimetableId(sp.activeTimetableId);
                  if (sp.selectedBoardIdToLoad !== undefined) setSelectedBoardIdToLoad(sp.selectedBoardIdToLoad);
                  if (sp.showExamTimetableOnLabel !== undefined) setShowExamTimetableOnLabel(sp.showExamTimetableOnLabel);
                  if (sp.shiftAllocations !== undefined) setShiftAllocations(sp.shiftAllocations);
                  if (sp.batchResults !== undefined) setBatchResults(sp.batchResults);
                  if (sp.hallDayMapping !== undefined) setHallDayMapping(sp.hallDayMapping);
                  if (sp.seatingMode) setSeatingMode(sp.seatingMode as any);
                  if (sp.seatingStrategy) setSeatingStrategy(sp.seatingStrategy as any);
                  if (sp.isSeatingLocked !== undefined) setIsSeatingLocked(sp.isSeatingLocked);
                  if (sp.seatingPublished !== undefined) setSeatingPublished(sp.seatingPublished);
                  if (sp.timetablePublished !== undefined) setTimetablePublished(sp.timetablePublished);
                  if (sp.labelCols) setLabelCols(sp.labelCols);
                  if (sp.labelRows) setLabelRows(sp.labelRows);
                  if (Array.isArray(sp.hallTicketInstructions)) setHallTicketInstructions(sp.hallTicketInstructions);
                },
                triggerSeatingRecompute: () => triggerAllocation(),
                onPostMutationSync: async () => {
                  const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
                  setResultsData(getLocalMadrasaResults(rmKey, activeTimetableId, activeExamTerm));
                  if (currentUser && !currentUser.uid.startsWith("demo_")) {
                    void syncToCloud(true, { silent: true });
                    void pushSadarUsthadPortalSnapshot({ forceFirestore: true });
                  }
                },
              }}
              resetHandlers={{
                resetHubState: (blankDivisionsMap) => {
                  setStudents([]);
                  setDeletedStudentIds([]);
                  setUsthads([]);
                  setActiveUsthadSession(null);
                  setClassDivisionsMap(blankDivisionsMap);
                  setMadrasaName("");
                  setMadrasaRegNo("");
                  setMadrasaPlace("");
                  setMadrasaWhatsapp("");
                  setAcademicYear("2025-2026");
                  setActiveExamTerm("quarterly");
                  setSelectedSyllabusId("");
                  setSelectedSyllabusName("");
                  setAutoCalculateMeeladCategoryState(true);
                  setSignatureLabelsCustomized(false);
                  const defaults = getDefaultSignatureLabels("");
                  setClassSignatureLabel(defaults.classSignatureLabel);
                  setHeadSignatureLabel(defaults.headSignatureLabel);
                },
                resetSeatingState: () => {
                  setHalls([]);
                  setSeatingResult(null);
                  setShiftAllocations({});
                  setBatchResults({});
                  setHallDayMapping({});
                  setClassShiftMap({});
                  setShiftsCount(1);
                  setActiveShift("Shift 1");
                  setNamedTimetables([{ id: "default", name: "Original Timetable", timetable: {} }]);
                  setActiveTimetableId("default");
                  setIsSeatingLocked(false);
                  setSeatingPublished(false);
                  setTimetablePublished(false);
                  setHallTicketInstructions(DEFAULT_HALL_TICKET_INSTRUCTIONS);
                },
                resetResultsState: () => {
                  const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
                  setResultsData(getLocalMadrasaResults(rmKey, "default", "quarterly"));
                },
                onPostMutationSync: async () => {
                  if (currentUser && !currentUser.uid.startsWith("demo_")) {
                    void syncToCloud(true, { silent: true });
                    void pushSadarUsthadPortalSnapshot({ forceFirestore: true });
                  }
                },
              }}
              cloudContext={{
                uid: currentUser?.uid,
                isDemo: Boolean(!currentUser || currentUser.uid.startsWith("demo_") || isDemoSandboxActive()),
              }}
              onShowToast={showToast}
            />
          </Suspense>
        )}
        {isAuthModalOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthModalOpen}
              onClose={() => {
                setIsAuthModalOpen(false);
                setAuthSaveDataPrompt(false);
              }}
              currentUser={currentUser}
              currentInstitution={currentInstitution}
              onAuthSuccess={(user, profile) => {
                setCurrentUser(user);
                setCurrentInstitution(profile);
                if (!pendingQrApprovalCode) {
                  setIsAuthModalOpen(false);
                }
              }}
              lang={lang}
              saveDataPrompt={authSaveDataPrompt}
              isSuperAdmin={isVerifiedSuperAdmin}
              pendingQrApprovalCode={pendingQrApprovalCode}
              onClearPendingQrApproval={() => setPendingQrApprovalCode(null)}
              workspaceSnapshotBuilder={() => buildWorkspaceSnapshotRef.current()}
            />
          </Suspense>
        )}
        {isSamasthaModalOpen && (
          <Suspense fallback={null}>
            <SamasthaCsvImporterModal
              isOpen={isSamasthaModalOpen}
              onClose={() => setIsSamasthaModalOpen(false)}
              onImportStudents={handleImportFromSamastha}
              defaultClass={batchClass || "Class 1"}
              defaultDivision={batchDivision || "A"}
              existingStudentsCount={students.length}
              existingStudents={students}
            />
          </Suspense>
        )}
      </>
    );
  }

  if (activeAppView === "tarbiyah_suite") {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="tarbiyah" />}>
        <TarbiyahManager
          madrasaName={madrasaName}
          madrasaRegNo={madrasaRegNo}
          madrasaPlace={madrasaPlace}
          madrasaPhone={madrasaWhatsapp || ""}
          workspaceStudents={students}
          usthads={usthads}
          activeUsthadSession={activeUsthadSession}
          deletedStudentIds={deletedStudentIds}
          classDivisionsMap={classDivisionsMap}
          autoCalculateMeeladCategory={autoCalculateMeeladCategory}
          studentPinSource={effectiveResultsData.settings?.studentPinSource || "dob"}
          onSyncStudentPinSource={handleUnifiedStudentPinSourceChange}
          onUpdateWorkspaceStudents={handleImportFromSamastha}
          onImportStudents={handleImportFromSamastha}
          onUpsertStudents={handleUpsertHubStudents}
          onSaveUsthads={handleSaveCentralUsthads}
          onUsthadSessionChange={handleUsthadSessionChange}
          onUpdateClassDivisions={(nextMap) => {
            setClassDivisionsMap(nextMap);
            try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(nextMap)); } catch {}
          }}
          onOpenCentralHub={(target) => openCentralHub(target)}
          onBackToWorkspace={() => openCentralHub({ tab: "hub" })}
          onBackToLanding={() => {
            sessionStorage.removeItem("madrasa_active_view");
            setActiveAppView("landing");
            window.history.pushState({}, "", window.location.pathname);
          }}
          onOpenPublicPortal={() => {
            setActiveAppView("parent_portal");
            window.history.pushState({ fromApp: "tarbiyah_suite" }, "", "?view=parent-portal&tab=tarbiyah");
          }}
        />
      </Suspense>
    );
  }

  if (activeAppView === "meelad_suite" || activeAppView === "meelad_portal" || activeAppView === "meelad_judge") {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const chestParam = params.get("chest");
    const parsedChest = chestParam && /^\d+$/.test(chestParam) ? parseInt(chestParam, 10) : undefined;
    const stageParam = params.get("stage") || undefined;
    const progParam = params.get("prog") || undefined;
    const instParam = params.get("inst") || undefined;
    const initialMode =
      activeAppView === "meelad_portal"
        ? "public"
        : activeAppView === "meelad_judge"
        ? "judge"
        : "admin";
    return (
      <MeeladFestProvider
        hubStudents={students}
        hubProfile={{
          madrasaName,
          madrasaPlace,
          madrasaWhatsapp,
          academicYear,
        }}
        institutionUid={currentUser?.uid}
        isSadarAuthenticated={Boolean(currentUser && !currentUser.uid.startsWith("demo_"))}
        isDark={false}
        publicInstUid={instParam}
      >
        <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
          <MeeladFestSuite
            initialMode={initialMode}
            initialChestNo={parsedChest}
            initialStageId={stageParam}
            initialProgramId={progParam}
            onOpenHubSettings={(section) => openCentralHub({ tab: "madrasa", section })}
            onBackToHub={() => {
              if (initialMode === "public" && instParam) {
                sessionStorage.removeItem("madrasa_active_view");
                setActiveAppView("landing");
                window.history.pushState({}, "", window.location.pathname);
                return;
              }
              openCentralHub({ tab: "hub" });
            }}
          />
        </Suspense>
      </MeeladFestProvider>
    );
  }

  if (activeAppView === "result_portal") {
    const resParams = new URLSearchParams(window.location.search);
    const isPublicLink = resParams.get("view") === "result" || resParams.get("portal") === "result";
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <StudentResultPortal
          defaultMadrasaId={madrasaRegNo || madrasaName || "demo_madrasa"}
          isPublicPortal={isPublicLink}
          isAdminPreview={!isPublicLink}
          onBackToApp={isPublicLink ? undefined : () => {
            openCentralHub({ tab: "hub" });
          }}
        />
      </Suspense>
    );
  }

  if (activeAppView === "result_manager") {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <ResultManager
          madrasaName={madrasaName}
          madrasaRegNo={madrasaRegNo}
          madrasaPlace={madrasaPlace}
          madrasaPhone={madrasaWhatsapp || ""}
          classSignatureLabel={classSignatureLabel}
          headSignatureLabel={headSignatureLabel}
          workspaceStudents={students}
          usthads={usthads}
          activeUsthadSession={activeUsthadSession}
          deletedStudentIds={deletedStudentIds}
          classDivisionsMap={classDivisionsMap}
          autoCalculateMeeladCategory={autoCalculateMeeladCategory}
          studentPinSource={effectiveResultsData.settings?.studentPinSource || "dob"}
          onUpdateWorkspaceStudents={handleImportFromSamastha}
          onUpsertStudents={handleUpsertHubStudents}
          onSaveUsthads={handleSaveCentralUsthads}
          onUsthadSessionChange={handleUsthadSessionChange}
          onUpdateClassDivisions={(nextMap) => {
            setClassDivisionsMap(nextMap);
            try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(nextMap)); } catch {}
          }}
          onOpenCentralHub={(target) => openCentralHub(target)}
          classTimetables={classTimetableMap}
          activeTimetableId={activeTimetableId}
          activeTimetableName={activeTimetable?.name}
          selectedSyllabusBoard={selectedSyllabusBoard}
          selectedSyllabusName={effectiveSelectedSyllabusName}
          activeExamTerm={activeExamTerm}
          onUpdateActiveExamTerm={(nextTerm) => handleUpdateMadrasaProfile({ activeExamTerm: nextTerm })}
          onBackToWorkspace={() => openCentralHub({ tab: "hub" })}
          onBackToLanding={() => {
            sessionStorage.removeItem("madrasa_active_view");
            setActiveAppView("landing");
            window.history.pushState({}, "", window.location.pathname);
          }}
          onOpenPublicResultPortal={() => {
            setActiveAppView("result_portal");
            window.history.pushState({}, "", "?view=result");
          }}
        />
      </Suspense>
    );
  }

  if (activeAppView === "fee_manager") {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <FeeHadiyaManager
          students={students}
          usthads={usthads}
          activeUsthadSession={activeUsthadSession}
          madrasaName={madrasaName}
          madrasaRegNo={madrasaRegNo}
          madrasaPlace={madrasaPlace}
          madrasaPhone={madrasaWhatsapp || ""}
          academicYear={academicYear}
          isSadarAuthenticated={Boolean((currentUser && !currentUser.uid.startsWith("demo_")) || isDemoSandboxActive() || !currentUser)}
          isCloudSyncPending={Boolean(currentUser && (offlineSyncQueued || sadarPortalSyncPending || isSyncPending))}
          isCloudSyncing={isCloudSyncing}
          onRetryCloudSync={() => {
            void syncToCloud(true);
            void pushSadarUsthadPortalSnapshot();
          }}
          onUpdateStudentWithheldStatus={handleUpdateStudentWithheldStatus}
          onBackToHub={() => openCentralHub({ tab: "hub" })}
        />
      </Suspense>
    );
  }

  if (isPortalRoute) {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <PublicPortal 
          initialLang={lang}
          onBackToAdmin={() => {
            window.history.pushState({}, "", window.location.pathname);
            setIsPortalRoute(false);
          }} 
        />
      </Suspense>
    );
  }

  if (roleMode === "admin" && isVerifiedSuperAdmin) {
    return (
      <>
        <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
          <SuperAdminPortal 
            initialTab={superAdminTab}
            onSwitchToUserMode={() => {
              setRoleMode("user");
              fetchOfficialTimetables().catch(() => {});
              fetchRemoteSystemConfig(true).then(cfg => {
                if (cfg) setAppSystemConfig(cfg);
              }).catch(() => {});
            }}
            onImportMadrasaToWorkspace={handleImportMadrasa}
            onOpenAdminCleanup={() => setIsAdminCleanupModalOpen(true)}
          />
        </Suspense>
        {isAdminCleanupModalOpen && (
          <Suspense fallback={null}>
            <AdminCleanupModal isOpen={isAdminCleanupModalOpen} onClose={() => setIsAdminCleanupModalOpen(false)} />
          </Suspense>
        )}
      </>
    );
  }

  return (
    <div className="flex h-screen w-full max-w-full bg-[#f8fafc] text-slate-900 font-sans overflow-hidden">
      
      {/* SIDEBAR NAVIGATION (Clean Enterprise Light, Mobile-Native Drawer) */}
      <aside className={`fixed inset-y-0 left-0 z-50 transform ${
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      } transition-transform duration-300 ease-in-out md:relative md:translate-x-0 w-[288px] sm:w-64 bg-white text-slate-700 flex flex-col shrink-0 no-print border-r border-slate-200 shadow-2xl md:shadow-none`}>
        <div className="px-4 py-3.5 flex items-center justify-between border-b border-slate-200 bg-white">
          <div 
            onClick={() => {
              openCentralHub({ tab: "hub" });
              setIsSidebarOpen(false);
            }}
            className="flex items-center gap-3 cursor-pointer group"
            title={lang === "ml" ? "സെൻട്രൽ ഹബിലേക്ക് മടങ്ങുക" : "Back to Central Hub"}
          >
            <div className="w-9 h-9 bg-emerald-600 group-hover:bg-emerald-700 rounded-xl flex items-center justify-center text-white font-extrabold text-lg tracking-tight shrink-0 transition shadow-xs">M</div>
            <div className="flex flex-col">
              <span className="text-slate-900 font-bold tracking-tight text-sm leading-tight font-display group-hover:text-emerald-700 transition">Seat Manager</span>
              <span className="text-emerald-700 font-semibold text-[11px] leading-tight">
                {lang === "ml" ? "പരീക്ഷാ പോർട്ടൽ" : "Exam Portal"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label={lang === "ml" ? "മെനു അടയ്ക്കുക" : "Close menu"}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 md:hidden cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ACTIVE MADRASA STRIP */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/90 shrink-0 no-print">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-slate-500 font-semibold leading-tight">
                {lang === "ml" ? "സജീവ മദ്റസ" : "Active Madrasa"}
              </div>
              <div className="font-bold truncate text-xs text-slate-900 leading-snug mt-0.5">
                {madrasaName || (lang === "ml" ? "മദ്റസ" : "Default Madrasa")}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {[
            { id: "portal", label: lang === "ml" ? "1. മദ്റസ പ്രൊഫൈൽ" : "1. Madrasa Profile", icon: ClipboardList, count: null as number | null },
            { id: "students", label: lang === "ml" ? "2. വിദ്യാർത്ഥികൾ" : "2. Students", icon: Users, count: students.length },
            { id: "halls", label: lang === "ml" ? "3. പരീക്ഷാ ഹാളുകൾ" : "3. Exam Halls", icon: Building2, count: halls.length },
            { id: "seating", label: lang === "ml" ? "4. സീറ്റിംഗ് മാട്രിക്സ്" : "4. Seating Matrix", icon: CalendarDays, count: seatingResult?.allocations.reduce((acc, a) => acc + a.totalStudents, 0) || 0 },
            { id: "printing", label: lang === "ml" ? "5. പ്രിന്റ് & ലേബൽ" : "5. Print & Labels", icon: Printer, count: null as number | null },
            { id: "results", label: lang === "ml" ? "റിസൾട്ട് മാനേജർ" : "Result Manager", icon: BarChart3, count: null as number | null },
            { id: "settings", label: lang === "ml" ? "ക്രമീകരണങ്ങൾ" : "Settings", icon: Settings, count: null as number | null },
            ...(roleMode === "admin"
              ? [{ id: "deliverables", label: t("navDeliverables"), icon: FileText, count: null as number | null }]
              : [])
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === "results") {
                    setActiveAppView("result_manager");
                  } else {
                    setActiveTab(tab.id as any);
                  }
                  setIsSidebarOpen(false);
                }}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] transition-all text-left cursor-pointer border ${
                  isActive
                    ? "bg-emerald-50 text-emerald-900 font-bold border-emerald-200/80 shadow-2xs"
                    : "text-slate-700 font-medium border-transparent hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? "text-emerald-600" : "text-slate-500"}`} />
                <span className="flex-1 leading-snug whitespace-nowrap">{tab.label}</span>
                {tab.count !== null && (
                  <span className={`text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md ${
                    isActive
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-2 border-t border-slate-200 space-y-1">
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem("madrasa_active_view", "central_hub");
                setActiveAppView("central_hub");
                window.history.pushState({}, "", "?view=hub");
                setIsSidebarOpen(false);
              }}
              className="w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-semibold text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
            >
              <Database className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="flex-1 text-left whitespace-nowrap">{lang === "ml" ? "സെൻട്രൽ ഹബ്" : "Central Hub"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAppView("result_portal");
                setIsSidebarOpen(false);
              }}
              className="w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="flex-1 text-left whitespace-nowrap">{lang === "ml" ? "രക്ഷിതാക്കളുടെ റിസൾട്ട്" : "Parent Results"}</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsAuthModalOpen(true);
                setIsSidebarOpen(false);
              }}
              className="w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              <User className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="flex-1 text-left truncate">
                {currentUser
                  ? (currentInstitution?.name || (lang === "ml" ? "അക്കൗണ്ട്" : "Account"))
                  : (lang === "ml" ? "ലോഗിൻ" : "Sign In")}
              </span>
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setIsSidebarOpen(false);
                  handleSadarLogout();
                }}
                className="w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-semibold text-rose-700 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="flex-1 text-left whitespace-nowrap">{lang === "ml" ? "ലോഗൗട്ട്" : "Sign Out"}</span>
              </button>
            )}

            {isVerifiedSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setRoleMode(roleMode === "admin" ? "user" : "admin");
                  setIsSidebarOpen(false);
                }}
                className="w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-purple-800 hover:bg-purple-50 transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                <span className="flex-1 text-left whitespace-nowrap">
                  {roleMode === "admin"
                    ? (lang === "ml" ? "അഡ്മിൻ ക്ലോസ്" : "Exit Admin")
                    : (lang === "ml" ? "സൂപ്പർ അഡ്മിൻ" : "SuperAdmin")}
                </span>
              </button>
            )}
          </div>
        </nav>
      </aside>

      {/* Backdrop overlay for mobile */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-40 md:hidden no-print"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* MAIN CONTENT CONTAINER */}
      <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        
        {/* TOP HEADER - MOBILE-NATIVE STICKY APP BAR */}
        <header className="sticky top-0 z-30 h-[52px] sm:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 md:px-8 flex items-center justify-between shrink-0 no-print gap-2">
          
          {/* Left Area: Mobile Menu + Unboxed Madrasa Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 md:hidden cursor-pointer shrink-0 transition"
              title="Open Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-sm sm:text-base text-slate-900 block truncate font-display leading-tight">
                  {madrasaName || (lang === "ml" ? "മദ്റസ പരീക്ഷാ മാനേജ്മെന്റ്" : "Madrasa Seat Manager")}
                </span>
                <span className="hidden xl:inline text-slate-300" aria-hidden="true">/</span>
                <span className="hidden xl:inline text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                  {activeTab === "portal" && t("headerStep1")}
                  {activeTab === "students" && t("headerStep2")}
                  {activeTab === "halls" && t("headerStep3")}
                  {activeTab === "seating" && t("headerSeating")}
                  {activeTab === "printing" && t("headerStep5")}
                  {activeTab === "settings" && (lang === "ml" ? "ക്രമീകരണങ്ങൾ" : "Settings")}
                  {activeTab === "deliverables" && t("headerDeliverables")}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate leading-tight">
                {madrasaPlace
                  ? `${madrasaPlace} · ${lang === "ml" ? "സീറ്റ് മാനേജർ" : "Seat Manager"}`
                  : lang === "ml"
                  ? "പരീക്ഷാ സീറ്റിംഗ് & ഹാൾ പ്ലാനർ"
                  : "Exam Seating & Hall Planner"}
              </p>
            </div>
          </div>

          {/* Right Area: Clean Conditional Pending Save Only */}
          <div className="flex items-center gap-2 shrink-0">
            {currentUser && !currentUser.uid.startsWith("demo_") && !currentUser.uid.startsWith("superadmin_") && (
              <button
                type="button"
                onClick={() => {
                  void syncRemotePatchesRef.current?.({ manual: true });
                }}
                disabled={isPullingRemotePatches}
                className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-70"
                title={lang === "ml" ? "ഉസ്താദ്/രക്ഷിതാവ് മാറ്റങ്ങൾ സിങ്ക് ചെയ്യുക" : "Refresh updates from Usthad & Parent portals"}
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isPullingRemotePatches ? "animate-spin text-emerald-600" : ""}`} />
                <span className="hidden lg:inline">{lang === "ml" ? "അപ്‌ഡേറ്റ്" : "Refresh"}</span>
              </button>
            )}
            {currentUser && (isSyncPending || offlineSyncQueued || sadarPortalSyncPending || isCloudSyncing) && (
              <button
                type="button"
                onClick={() => {
                  void syncToCloud(true);
                  void pushSadarUsthadPortalSnapshot();
                  void syncRemotePatchesRef.current?.();
                }}
                disabled={isCloudSyncing}
                className={`min-h-[38px] px-3.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer whitespace-nowrap disabled:opacity-80 ${
                  offlineSyncQueued || sadarPortalSyncPending
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-emerald-600 hover:bg-emerald-500"
                } ${
                  isCloudSyncing ? "btn-saving-active" : ""
                }`}
                title={lang === "ml" ? "മാറ്റങ്ങൾ ക്ലൗഡിലേക്ക് സേവ് ചെയ്യുക" : "Save pending changes to cloud"}
              >
                <SavingButtonContent
                  isSaving={isCloudSyncing}
                  savingLabel={lang === "ml" ? "സേവ്..." : "Saving..."}
                  idleLabel={offlineSyncQueued || sadarPortalSyncPending ? (lang === "ml" ? "സിങ്ക്" : "Sync") : (lang === "ml" ? "സേവ്" : "Save")}
                  icon={offlineSyncQueued || sadarPortalSyncPending ? <Clock className="w-3.5 h-3.5 shrink-0" /> : <Save className="w-3.5 h-3.5 shrink-0" />}
                  spinnerClassName="w-3.5 h-3.5"
                />
              </button>
            )}
            {currentUser && (
              <button
                type="button"
                onClick={handleSadarLogout}
                className="min-h-[38px] px-3 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                title={lang === "ml" ? "സദർ ഉസ്താദ് ലോഗൗട്ട്" : "Sign Out"}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{lang === "ml" ? "ലോഗൗട്ട്" : "Sign Out"}</span>
              </button>
            )}
          </div>
        </header>

        {/* WORKSPACE MAIN BODY */}
        <div className="flex-1 p-3.5 sm:p-5 md:p-6 pb-24 md:pb-8 overflow-y-auto bg-[#f8fafc] print:p-0 print:m-0 print:bg-white print:overflow-visible">
          {currentUser && (offlineSyncQueued || sadarPortalSyncPending) && (
            <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-300 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-950 no-print">
              <div className="flex items-start gap-2.5 min-w-0">
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-extrabold">
                    ⏳ മാറ്റങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി
                  </p>
                  {sadarSyncErrorMessage ? (
                    <p className="text-[11px] text-amber-900 font-semibold mt-0.5">
                      കാരണം: {sadarSyncErrorMessage}
                    </p>
                  ) : (
                    <p className="text-[11px] text-amber-800">
                      നെറ്റ്‌വർക്ക് തിരികെ വരുമ്പോൾ സിങ്ക് ആകും, അല്ലെങ്കിൽ വലതുവശത്തുള്ള ബട്ടൺ അമർത്തുക.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (sadarSyncRetryTimerRef.current) {
                    clearTimeout(sadarSyncRetryTimerRef.current);
                    sadarSyncRetryTimerRef.current = null;
                  }
                  sadarSyncRetryCountRef.current = 0;
                  void syncToCloud(true);
                  void pushSadarUsthadPortalSnapshot({ forceFirestore: true, isManual: true });
                }}
                disabled={isCloudSyncing}
                className="min-h-[36px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                {isCloudSyncing ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}
              </button>
            </div>
          )}

          {currentUser && !isCloudInitialLoaded && isCloudLoading && students.length === 0 && (
            <div className="mb-5 no-print">
              <PortalLoadingSkeleton variant="workspace" />
            </div>
          )}



          {/* GUEST MODE LOGIN BANNER (CLEAN ENTERPRISE LIGHT) */}
          {!currentUser && (
            <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 no-print">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950">
                    {lang === "ml"
                      ? "നിങ്ങൾ ഇപ്പോൾ ഗസ്റ്റ് മോഡിലാണ് (Guest Preview)"
                      : "You are in Guest Preview Mode"}
                  </p>
                  <p className="text-[11px] text-amber-800 leading-snug">
                    {lang === "ml"
                      ? "വിവരങ്ങൾ ക്ലൗഡിൽ സുരക്ഷിതമായി സേവ് ചെയ്യാനും ഏത് ഫോണിൽ നിന്നും എടുക്കാനും ലോഗിൻ ചെയ്യുക."
                      : "Sign in to back up your madrasa seating data safely to the cloud across devices."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                {lang === "ml" ? "ലോഗിൻ ചെയ്യുക" : "Sign In"}
              </button>
            </div>
          )}

          {/* 5-STEP GUIDED WORKFLOW PROGRESS PIPELINE - DESKTOP */}
          <div className="mb-5 hidden md:block bg-white border border-slate-200/90 rounded-3xl p-2.5 shadow-2xs no-print">
            <div className="grid grid-cols-5 gap-2">
              {[
                { step: 1, id: "portal", title: t("step1Title"), desc: t("step1Desc"), icon: ClipboardList },
                { step: 2, id: "students", title: t("step2Title"), desc: t("step2Desc"), icon: Users },
                { step: 3, id: "halls", title: t("step3Title"), desc: t("step3Desc"), icon: Building2 },
                { step: 4, id: "seating", title: lang === "ml" ? "സീറ്റിംഗ് മാട്രിക്സ്" : "Seating Matrix", desc: lang === "ml" ? "ആന്റി-ചീറ്റിംഗ് സീറ്റുകൾ" : "Anti-Cheating Allocations", icon: CalendarDays },
                { step: 5, id: "printing", title: t("step5Title"), desc: t("step5Desc"), icon: Printer },
              ].map((s) => {
                const isActive = activeTab === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(s.id as any);
                    }}
                    className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                      isActive
                        ? "bg-emerald-50 border-emerald-500/80 text-emerald-950 shadow-2xs ring-2 ring-emerald-500/15"
                        : "bg-slate-50/70 border-slate-200/80 text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-xs tabular-nums shrink-0 ${
                      isActive ? "bg-emerald-600 text-white shadow-2xs" : "bg-slate-200 text-slate-700"
                    }`}>
                      {s.step}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold truncate ${isActive ? "text-emerald-950 font-display" : "text-slate-800"}`}>
                        {s.title}
                      </p>
                      <p className={`text-[10px] font-medium truncate ${isActive ? "text-emerald-700" : "text-slate-500"}`}>
                        {s.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>



          <AnimatePresence mode="wait">
          
          {/* TAB 1: STUDENT DIRECTORY (STEP 2) */}
          {activeTab === "students" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                <Step2StudentsTab
                lang={lang}
                t={t}
                madrasaName={madrasaName}
                students={students}
                sortedStudents={sortedStudents}
                filteredStudents={filteredStudents}
                totalStudents={totalStudents}
                boysCount={boysCount}
                girlsCount={girlsCount}
                shiftsCount={shiftsCount}
                shift1Count={shift1Count}
                shift2Count={shift2Count}
                shift3Count={shift3Count}
                studentEntryMode={studentEntryMode}
                setStudentEntryMode={setStudentEntryMode}
                onOpenSamasthaModal={() => setIsSamasthaModalOpen(true)}
                onOpenCentralHub={() => {
                  sessionStorage.setItem("madrasa_active_view", "central_hub");
                  setActiveAppView("central_hub");
                  window.history.pushState({}, "", "?view=hub");
                }}
                onOpenVerificationPrint={() => {
                  setSelectedPrintTargets(["studentVerification"]);
                  setPrintTarget("studentVerification");
                  setActiveTab("printing");
                  showToast(
                    lang === "ml"
                      ? "📑 ക്ലാസ് വെരിഫിക്കേഷൻ രജിസ്റ്റർ പ്രിന്റ് ലേഔട്ടിലേക്ക് മാറ്റി."
                      : "Switched to Student Verification Register print view.",
                    "success"
                  );
                }}
                onOpenAutoRollModal={() => setIsAutoRollModalOpen(true)}
                countGenSuccessMsg={countGenSuccessMsg}
                onViewSeatingFromMsg={() => {
                  setActiveTab("seating");
                  triggerAllocation();
                }}
                batchClass={batchClass}
                setBatchClass={setBatchClass}
                batchGender={batchGender}
                setBatchGender={setBatchGender}
                batchDivision={batchDivision}
                setBatchDivision={setBatchDivision}
                batchNamesText={batchNamesText}
                setBatchNamesText={setBatchNamesText}
                batchStartAdm={batchStartAdm}
                batchSuccessMsg={batchSuccessMsg}
                replacePlaceholderMode={replacePlaceholderMode}
                setReplacePlaceholderMode={setReplacePlaceholderMode}
                matchingCohortPlaceholders={matchingCohortPlaceholders}
                classDivisionsMap={classDivisionsMap}
                setClassDivisionsMap={setClassDivisionsMap}
                onRemoveDivisionWithStudents={handleRemoveDivisionWithStudents}
                onSaveBatchStudents={handleSaveBatchStudents}
                onLoadCohortNames={handleLoadCohortNames}
                onRemovePlaceholderIds={(ids) =>
                  setStudents((prev) => prev.filter((s) => !ids.has(s.id)))
                }
                newStudent={newStudent}
                setNewStudent={setNewStudent}
                onAddStudent={handleAddStudent}
                isBulkEditing={isBulkEditing}
                bulkStudents={bulkStudents}
                onStartBulkEdit={handleStartBulkEdit}
                onSaveBulkEdit={handleSaveBulkEdit}
                onCancelBulkEdit={handleCancelBulkEdit}
                onAddBulkRow={handleAddBulkRow}
                onUpdateBulkField={handleUpdateBulkField}
                onDeleteBulkRow={handleDeleteBulkRow}
                onClearAllStudents={handleClearAllStudents}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                filterClass={filterClass}
                setFilterClass={setFilterClass}
                filterDivision={filterDivision}
                setFilterDivision={setFilterDivision}
                filterShift={filterShift}
                setFilterShift={setFilterShift}
                filterGender={filterGender}
                setFilterGender={setFilterGender}
                availableClassLevels={availableClassLevels}
                allUniqueDivisions={allUniqueDivisions}
                defaultClasses={DEFAULT_CLASSES}
                defaultDivisions={allUniqueDivisions}
                studentSortField={studentSortField}
                studentSortDirection={studentSortDirection}
                onStudentSort={handleStudentSort}
                quickAddRollNo={quickAddRollNo}
                setQuickAddRollNo={setQuickAddRollNo}
                quickAddAdmNo={quickAddAdmNo}
                setQuickAddAdmNo={setQuickAddAdmNo}
                quickAddSamasthaId={quickAddSamasthaId}
                setQuickAddSamasthaId={setQuickAddSamasthaId}
                quickAddName={quickAddName}
                setQuickAddName={setQuickAddName}
                quickAddGender={quickAddGender}
                setQuickAddGender={setQuickAddGender}
                quickAddClass={quickAddClass}
                setQuickAddClass={setQuickAddClass}
                quickAddDiv={quickAddDiv}
                setQuickAddDiv={setQuickAddDiv}
                quickAddShift={quickAddShift}
                setQuickAddShift={setQuickAddShift}
                quickAddPhone={quickAddPhone}
                setQuickAddPhone={setQuickAddPhone}
                quickAddCustomPin={quickAddCustomPin}
                setQuickAddCustomPin={setQuickAddCustomPin}
                computeNextRoll={computeNextRoll}
                onInlineQuickAddStudent={handleInlineQuickAddStudent}
                isPlaceholderStudent={isPlaceholderStudent}
                onUpdateStudentRollInline={handleUpdateStudentRollInline}
                onEditStudent={(s) => setEditingStudent(s)}
                onDeleteStudent={handleDeleteStudent}
                onShowToast={showToast}
                onBackToStep1={() => setActiveTab("portal")}
                onProceedToStep3={() => setActiveTab("halls")}
              />
              </Suspense>
            </motion.div>
          )}

          {/* TAB 2: HALLS CONFIGURATION (STEP 3) */}
          {activeTab === "halls" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                <Step3HallsTab
                lang={lang}
                halls={halls}
                setHalls={setHalls}
                students={students}
                expandedHallIds={expandedHallIds}
                isHallExpanded={isHallExpanded}
                toggleHallExpanded={toggleHallExpanded}
                expandAllHalls={expandAllHalls}
                collapseAllHalls={collapseAllHalls}
                onQuickAddHall={handleQuickAddHall}
                onOpenHallPlannerModal={() => setShowHallPlannerModal(true)}
                hallValidationWarnings={hallValidationWarnings}
                onUpdateHallBenches={handleUpdateHallBenches}
                onAdjustZoneBenches={handleAdjustZoneBenches}
                onAutoFitHallBenches={handleAutoFitHallBenches}
                onDuplicateHall={handleDuplicateHall}
                onDeleteHall={handleDeleteHall}
                onFinishHallConfig={handleFinishHallConfig}
                onSetHallAllCohorts={handleSetHallAllCohorts}
                onToggleHallClass={handleToggleHallClass}
                onToggleHallCohort={handleToggleHallCohort}
                groupedClassDivisions={groupedClassDivisions}
                shiftsCount={shiftsCount}
                shiftsMode={shiftsMode}
                shift1Count={shift1Count}
                shift2Count={shift2Count}
                shift3Count={shift3Count}
                totalBenches={totalBenches}
                totalSeatsMin={totalSeatsMin}
                totalSeatsMax={totalSeatsMax}
                totalSeatsCapacity={totalSeatsCapacity}
                hasAutoDynamicHalls={hasAutoDynamicHalls}
                totalStudents={totalStudents}
                peakExamStudents={peakExamStudents}
                onShowToast={showToast}
                onBackToStep2={() => setActiveTab("students")}
                onProceedToStep4={() => setActiveTab("seating")}
              />
              </Suspense>
            </motion.div>
          )}

          {/* TAB 3: SEATING ALLOCATION DASHBOARD */}
          {activeTab === "seating" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                <Step4SeatingTab
                lang={lang}
                madrasaName={madrasaName}
                madrasaRegNo={madrasaRegNo}
                madrasaPlace={madrasaPlace}
                students={students}
                studentsWithMappedShifts={studentsWithMappedShifts}
                halls={halls}
                seatingResult={seatingResult}
                setSeatingResult={setSeatingResult}
                isSeatingStale={isSeatingStale}
                unallocatedStudentsCount={unallocatedStudentsCount}
                onRefreshSeating={handleRefreshSeatingForUpdatedStudents}
                activeShift={activeShift}
                setActiveShift={setActiveShift}
                shiftsCount={shiftsCount}
                shiftsMode={shiftsMode}
                shift1Count={shift1Count}
                shift2Count={shift2Count}
                shift3Count={shift3Count}
                totalStudents={totalStudents}
                totalSeatsCapacity={totalSeatsCapacity}
                classShiftMap={classShiftMap}
                isSeatingLocked={isSeatingLocked}
                onToggleSeatingLock={handleToggleSeatingLock}
                isRecalculating={isRecalculating}
                showRecalculateDropdown={showRecalculateDropdown}
                setShowRecalculateDropdown={setShowRecalculateDropdown}
                onOpenTimetableModal={() => setShowTimetableModal(true)}
                onOpenShuffleWarningModal={() => setShowShuffleWarningModal(true)}
                onOpenBatchModal={() => setShowBatchModal(true)}
                onOpenHallPlannerModal={() => setShowHallPlannerModal(true)}
                dailyShufflingResult={dailyShufflingResult}
                setDailyShufflingResult={setDailyShufflingResult}
                batchResults={batchResults}
                setBatchResults={setBatchResults}
                getFilteredStudentsForDay={getFilteredStudentsForDay}
                variationSeed={variationSeed}
                dailyAllocationStrategy={dailyAllocationStrategy}
                triggerAllocation={triggerAllocation}
                seatingPublished={seatingPublished}
                onToggleSeatingPublished={() => {
                  const next = !seatingPublished;
                  setSeatingPublished(next);
                  try { localStorage.setItem("madrasa_seating_published", String(next)); } catch {}
                  void syncToCloud(true, { silent: true });
                  void pushSadarUsthadPortalSnapshot({ seatingPublished: next, forceFirestore: true });
                  showToast(next ? "✓ പരീക്ഷാ സീറ്റിംഗ് പാരന്റ് പോർട്ടലിൽ പബ്ലിഷ് ചെയ്തു!" : "സീറ്റിംഗ് പാരന്റ് പോർട്ടലിൽ നിന്ന് മറച്ചുവെച്ചു.", "success");
                }}
                timetablePublished={timetablePublished}
                onToggleTimetablePublished={() => {
                  const next = !timetablePublished;
                  setTimetablePublished(next);
                  try { localStorage.setItem("madrasa_timetable_published", String(next)); } catch {}
                  void syncToCloud(true, { silent: true });
                  void pushSadarUsthadPortalSnapshot({ timetablePublished: next, forceFirestore: true });
                  showToast(next ? "✓ പരീക്ഷാ ടൈംടേബിൾ പാരന്റ് പോർട്ടലിൽ പബ്ലിഷ് ചെയ്തു!" : "ടൈംടേബിൾ പാരന്റ് പോർട്ടലിൽ നിന്ന് മറച്ചുവെച്ചു.", "success");
                }}
                seatingMode={seatingMode}
                onChangeSeatingMode={setSeatingMode}
                seatingMatrixViewMode={seatingMatrixViewMode}
                setSeatingMatrixViewMode={setSeatingMatrixViewMode}
                matrixZoneViewMode={matrixZoneViewMode}
                setMatrixZoneViewMode={setMatrixZoneViewMode}
                deskMapNumberingMode={deskMapNumberingMode}
                setDeskMapNumberingMode={setDeskMapNumberingMode}
                selectedSwapSeat={selectedSwapSeat}
                setSelectedSwapSeat={setSelectedSwapSeat}
                swapNotification={swapNotification}
                setSwapNotification={setSwapNotification}
                lastSwapBackup={lastSwapBackup}
                onUndoLastSwap={handleUndoLastSwap}
                onSeatClickForSwap={handleSeatClickForSwap}
                onUpdateBenchCapacity={handleUpdateBenchCapacity}
                getOvercrowdedBenches={getOvercrowdedBenches}
                onSolveOvercrowdedHall={handleSolveOvercrowdedHall}
                onSolveAllOvercrowdedHalls={handleSolveAllOvercrowdedHalls}
                getHallBenchSummaryList={getHallBenchSummaryList}
                getClassColor={getClassColor}
                onShowToast={showToast}
                onNavigateToHalls={() => {
                  setActiveTab("halls");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onNavigateToPrinting={(opts) => {
                  if (opts?.target) {
                    setSelectedPrintTargets([opts.target as any]);
                    setPrintTarget(opts.target as any);
                  }
                  if (opts?.hallId) {
                    setSelectedPrintHall(opts.hallId);
                  }
                  setActiveTab("printing");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                activeTimetableName={activeTimetable?.name}
                timetableHealth={activeTimetableHealth}
                onLoadNewerSuperAdminTimetable={
                  (activeTimetableHealth.newerBoardId || selectedSyllabusBoard)
                    ? () => {
                        const targetId = activeTimetableHealth.newerBoardId || selectedSyllabusBoard!.id;
                        handleApplySuperAdminSyllabusToTimetable(targetId, "new_timetable");
                        showToast(
                          lang === "ml"
                            ? "പുതിയ SuperAdmin ടൈംടേബിൾ പഴയത് നഷ്ടപ്പെടാതെ ലോഡ് ചെയ്തു!"
                            : "Loaded newer SuperAdmin timetable as a new schedule!",
                          "success"
                        );
                      }
                    : undefined
                }
              />
              </Suspense>
            </motion.div>
          )}

          {/* TAB 4: STICKERS & PRINTING CENTER */}
          {activeTab === "printing" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* HALL TICKET OUTDATED TIMETABLE GUARD BANNER */}
              {(selectedPrintTargets.includes("hall_tickets") || printTarget === "hall_tickets") &&
                (activeTimetableHealth.isOutdated || activeTimetableHealth.hasNewerSuperAdminUpdate) && (
                  <div className="max-w-5xl mx-auto p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
                    <div className="flex items-start gap-3 min-w-0">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-amber-950 leading-relaxed">
                        <div className="font-bold">
                          {activeTimetableHealth.isOutdated
                            ? lang === "ml"
                              ? "ഹാൾടിക്കറ്റ് മുന്നറിയിപ്പ്: പഴയ പരീക്ഷാ തീയതികൾ!"
                              : "Hall Ticket Warning: Past Exam Dates!"
                            : lang === "ml"
                            ? "ഹാൾടിക്കറ്റിന് പുതിയ SuperAdmin ടൈംടേബിൾ ലഭ്യം!"
                            : "Newer SuperAdmin Timetable Available for Hall Tickets!"}
                        </div>
                        <p className="mt-0.5 text-[11px] text-amber-900">
                          {lang === "ml"
                            ? `ഇപ്പോൾ സജീവമായ ടൈംടേബിൾ (${activeTimetable?.name || "Exam Schedule"} · ${activeTimetableHealth.dateRangeLabelMl}) പരിശോധിച്ച ശേഷം മാത്രം ഹാൾടിക്കറ്റ് പ്രിന്റ് ചെയ്യുക.`
                            : `Please verify active timetable (${activeTimetable?.name || "Exam Schedule"} · ${activeTimetableHealth.dateRangeLabel}) before printing Hall Tickets.`}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {activeTimetableHealth.hasNewerSuperAdminUpdate && (activeTimetableHealth.newerBoardId || selectedSyllabusBoard) && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = activeTimetableHealth.newerBoardId || selectedSyllabusBoard!.id;
                            handleApplySuperAdminSyllabusToTimetable(targetId, "new_timetable");
                            showToast(
                              lang === "ml"
                                ? "പുതിയ SuperAdmin ടൈംടേബിൾ ലോഡ് ചെയ്തു!"
                                : "Loaded newer SuperAdmin timetable!",
                              "success"
                            );
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition"
                        >
                          {lang === "ml" ? "പുതിയത് ലോഡ് ചെയ്യുക" : "Load Update"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowTimetableModal(true)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold cursor-pointer transition"
                      >
                        {lang === "ml" ? "ടൈംടേബിൾ മാറ്റുക" : "Edit Timetable"}
                      </button>
                    </div>
                  </div>
                )}

              <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                <Step5PrintControls
                lang={lang}
                t={t}
                madrasaName={madrasaName}
                setMadrasaName={setMadrasaName}
                madrasaRegNo={madrasaRegNo}
                setMadrasaRegNo={setMadrasaRegNo}
                madrasaPlace={madrasaPlace}
                setMadrasaPlace={setMadrasaPlace}
                madrasaWhatsapp={madrasaWhatsapp}
                showMadrasaIdentityEdit={showMadrasaIdentityEdit}
                setShowMadrasaIdentityEdit={setShowMadrasaIdentityEdit}
                isSeatingStale={isSeatingStale}
                unallocatedStudentsCount={unallocatedStudentsCount}
                onRefreshSeating={handleRefreshSeatingForUpdatedStudents}
                onPrintDocument={handlePrintDocument}
                onOpenWhatsAppShareModal={() => setIsWhatsAppShareModalOpen(true)}
                workshopOrderRouting={workshopOrderRouting}
                setWorkshopOrderRouting={setWorkshopOrderRouting}
                includeOrderCoverPage={includeOrderCoverPage}
                setIncludeOrderCoverPage={setIncludeOrderCoverPage}
                selectedPrintTargets={selectedPrintTargets}
                setSelectedPrintTargets={setSelectedPrintTargets}
                printTarget={printTarget}
                setPrintTarget={setPrintTarget}
                shiftsCount={shiftsCount}
                selectedPrintShift={selectedPrintShift}
                setSelectedPrintShift={setSelectedPrintShift}
                setActiveShift={setActiveShift}
                formatShiftLabel={formatShiftLabel}
                totalStudents={totalStudents}
                shift1Count={shift1Count}
                shift2Count={shift2Count}
                shift3Count={shift3Count}
                selectedPrintClass={selectedPrintClass}
                setSelectedPrintClass={setSelectedPrintClass}
                classesList={classesList}
                selectedPrintDivision={selectedPrintDivision}
                setSelectedPrintDivision={setSelectedPrintDivision}
                defaultDivisions={allUniqueDivisions}
                selectedPrintHall={selectedPrintHall}
                setSelectedPrintHall={setSelectedPrintHall}
                halls={halls}
                showExamTimetableOnLabel={showExamTimetableOnLabel}
                setShowExamTimetableOnLabel={setShowExamTimetableOnLabel}
                onOpenTimetableModal={() => setShowTimetableModal(true)}
                showAdmissionNumberInPrint={showAdmissionNumberInPrint}
                setShowAdmissionNumberInPrint={setShowAdmissionNumberInPrint}
                marklistShowAdmNo={marklistShowAdmNo}
                setMarklistShowAdmNo={setMarklistShowAdmNo}
                labelPreset={labelPreset}
                setLabelPreset={setLabelPreset}
                labelCols={labelCols}
                setLabelCols={setLabelCols}
                labelRows={labelRows}
                setLabelRows={setLabelRows}
                labelWidth={labelWidth}
                setLabelWidth={setLabelWidth}
                labelHeight={labelHeight}
                setLabelHeight={setLabelHeight}
                topMargin={topMargin}
                setTopMargin={setTopMargin}
                sideMargin={sideMargin}
                setSideMargin={setSideMargin}
                horizontalPitch={horizontalPitch}
                setHorizontalPitch={setHorizontalPitch}
                verticalPitch={verticalPitch}
                setVerticalPitch={setVerticalPitch}
                pageWidth={pageWidth}
                setPageWidth={setPageWidth}
                pageHeight={pageHeight}
                setPageHeight={setPageHeight}
                isLabelPresetsMinimized={isLabelPresetsMinimized}
                setIsLabelPresetsMinimized={setIsLabelPresetsMinimized}
                showAdvancedLabelCustomizer={showAdvancedLabelCustomizer}
                setShowAdvancedLabelCustomizer={setShowAdvancedLabelCustomizer}
                deskLabelMode={deskLabelMode}
                setDeskLabelMode={setDeskLabelMode}
                individualPrintSubMode={individualPrintSubMode}
                setIndividualPrintSubMode={setIndividualPrintSubMode}
                stickerBorderStyle={stickerBorderStyle}
                setStickerBorderStyle={setStickerBorderStyle}
                startStickerSlot={startStickerSlot}
                setStartStickerSlot={setStartStickerSlot}
                hallTicketInstructions={hallTicketInstructions}
                onOpenInstructionsModal={(draftText) => {
                  setInstructionTextDraft(draftText);
                  setShowInstructionsModal(true);
                }}
                hallTicketLayout={hallTicketLayout}
                setHallTicketLayout={setHallTicketLayout}
                doorNotice1PageFit={doorNotice1PageFit}
                setDoorNotice1PageFit={setDoorNotice1PageFit}
                attendanceType={attendanceType}
                setAttendanceType={setAttendanceType}
                attendanceDays={attendanceDays}
                setAttendanceDays={setAttendanceDays}
                timetableMaxDays={timetableMaxDays}
                attendanceGroupBy={attendanceGroupBy}
                setAttendanceGroupBy={setAttendanceGroupBy}
                onShowToast={showToast}
                classSignatureLabel={classSignatureLabel}
                headSignatureLabel={headSignatureLabel}
                signatureLabelsCustomized={signatureLabelsCustomized}
                onClassSignatureChange={handleClassSignatureChange}
                onHeadSignatureChange={handleHeadSignatureChange}
                onResetSignatureDefaults={handleResetSignatureDefaults}
              />
              </Suspense>

              {/* HIDDEN PRINTABLE CONTENT (PRINTING TAB) */}
              <div id="printable-marklist-all-printing" className="absolute -left-[9999px] top-0 no-print">
                <Suspense fallback={null}>
                  <PrintableMarklistSheet 
                    madrasaName={madrasaName}
                    examTitle={effectiveResultsData.examTitle || "Exam"}
                    academicYear={effectiveResultsData.academicYear || "2026"}
                    resultsData={effectiveResultsData}
                    workspaceStudents={students}
                    examSettings={effectiveResultsData.settings || DEFAULT_EXAM_SETTINGS}
                    classSignatureLabel={classSignatureLabel}
                    headSignatureLabel={headSignatureLabel}
                  />
                </Suspense>
              </div>

              {/* Printable Frame Area Live Preview (Simulates what goes into print) */}
              {(() => {
                const isLandscapeLayout = printTarget === "hallTickets" && hallTicketLayout === "2_per_sheet";
                const standardPaperWidthPx = isLandscapeLayout ? 1123 : 794; // 29.7cm vs 21cm at standard 96dpi
                const standardPaperHeightPx = isLandscapeLayout ? 794 : 1123; // 21cm vs 29.7cm at 96dpi

                const calculatedAutoFitScale = Math.min(
                  1.0,
                  Math.max(0.28, ((containerWidth || 800) - 28) / standardPaperWidthPx)
                );

                const calculatedFitPageScale = Math.min(
                  calculatedAutoFitScale,
                  Math.max(0.25, ((typeof window !== "undefined" ? window.innerHeight * 0.68 : 580) / standardPaperHeightPx))
                );

                let effectiveScale = previewZoom / 100;
                if (previewFitMode === "auto") {
                  effectiveScale = calculatedAutoFitScale;
                } else if (previewFitMode === "fitPage") {
                  effectiveScale = calculatedFitPageScale;
                } else if (previewFitMode === "100") {
                  effectiveScale = 1.0;
                }

                return (
                  <div
                    id="preview-outer-wrapper"
                    className={`${
                      showFullscreenPreview
                        ? "fixed inset-0 z-50 bg-slate-950 p-3 sm:p-5 flex flex-col items-center w-full h-screen overflow-hidden space-y-3"
                        : "bg-slate-900 p-3 sm:p-6 rounded-3xl border border-slate-800 shadow-xl flex flex-col items-center w-full space-y-4"
                    } print:!static print:!inset-auto print:!bg-transparent print:!border-none print:!shadow-none print:!p-0 print:!m-0 print:!w-[210mm] print:!max-w-[210mm] print:!h-auto print:!overflow-visible print:!space-y-0`}
                  >
                    
                    {/* PREVIEW TOOLBAR & ZOOM / SCROLL CONTROLS */}
                    <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-slate-800/90 p-3 sm:p-3.5 rounded-2xl border border-slate-700/80 text-white no-print shrink-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                          <Eye className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold tracking-wide uppercase text-emerald-300 block truncate">
                            {lang === "ml" ? "A4 പ്രിന്റ് പ്രിവ്യൂ" : "A4 Physical Print Preview"}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 flex-wrap tabular-nums">
                            <span>Scale: <strong className="text-emerald-300 font-bold">{Math.round(effectiveScale * 100)}%</strong></span>
                            {previewFitMode === "auto" && <span className="text-emerald-300 font-sans">· Fit Width</span>}
                            {previewFitMode === "fitPage" && <span className="text-blue-300 font-sans">· Fit Page</span>}
                          </span>
                        </div>
                      </div>

                      {/* Zoom and View Controls */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
                        
                        {/* Quick Fit Mode Buttons */}
                        <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1 gap-0.5">
                          <button
                            type="button"
                            onClick={() => setPreviewFitMode("auto")}
                            className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                              previewFitMode === "auto" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-300 hover:text-white"
                            }`}
                            title="Automatically fits paper width to screen with zero horizontal scrolling"
                          >
                            <span>📱</span>
                            <span className="hidden sm:inline">{lang === "ml" ? "സ്ക്രീൻ ഫിറ്റ്" : "Fit Width"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewFitMode("fitPage")}
                            className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                              previewFitMode === "fitPage" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-300 hover:text-white"
                            }`}
                            title="Scales paper so the entire page is visible at once"
                          >
                            <span>📄</span>
                            <span className="hidden sm:inline">{lang === "ml" ? "മുഴുവൻ പേജ്" : "Fit Page"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setPreviewFitMode("100");
                              setPreviewZoom(100);
                            }}
                            className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                              previewFitMode === "100" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-300 hover:text-white"
                            }`}
                            title="1:1 Real Print Scale"
                          >
                            100%
                          </button>
                        </div>

                        {/* Zoom In / Out Buttons */}
                        <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewFitMode("custom");
                              setPreviewZoom(prev => Math.max(30, Math.round((previewFitMode !== "custom" ? effectiveScale * 100 : prev) - 10)));
                            }}
                            title="Zoom Out"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition cursor-pointer"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </button>
                          
                          <select
                            value={previewFitMode === "custom" ? previewZoom : ""}
                            onChange={(e) => {
                              setPreviewFitMode("custom");
                              setPreviewZoom(Number(e.target.value));
                            }}
                            className="bg-transparent text-xs font-mono font-bold text-emerald-400 px-1.5 py-1 outline-none cursor-pointer"
                          >
                            <option value="" disabled className="bg-slate-850 text-slate-400">{Math.round(effectiveScale * 100)}%</option>
                            <option value={40} className="bg-slate-850 text-white">40%</option>
                            <option value={55} className="bg-slate-850 text-white">55%</option>
                            <option value={70} className="bg-slate-850 text-white">70%</option>
                            <option value={85} className="bg-slate-850 text-white">85%</option>
                            <option value={100} className="bg-slate-850 text-white">100%</option>
                            <option value={120} className="bg-slate-850 text-white">120%</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              setPreviewFitMode("custom");
                              setPreviewZoom(prev => Math.min(150, Math.round((previewFitMode !== "custom" ? effectiveScale * 100 : prev) + 10)));
                            }}
                            title="Zoom In"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition cursor-pointer"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Fullscreen Inspector Modal Toggle */}
                        <button
                          type="button"
                          onClick={() => setShowFullscreenPreview(prev => !prev)}
                          title={showFullscreenPreview ? "Exit Fullscreen Paper Inspector" : "Open Fullscreen Paper Inspector"}
                          className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                            showFullscreenPreview
                              ? "bg-rose-600 hover:bg-rose-500 text-white border-rose-500"
                              : "bg-slate-900 hover:bg-slate-800 text-emerald-400 border-emerald-500/40"
                          }`}
                        >
                          {showFullscreenPreview ? (
                            <>
                              <Minimize2 className="w-3.5 h-3.5" />
                              <span>{lang === "ml" ? "അടയ്ക്കുക" : "Exit Full"}</span>
                            </>
                          ) : (
                            <>
                              <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="hidden md:inline">{lang === "ml" ? "ഫുൾസ്ക്രീൻ" : "Fullscreen"}</span>
                            </>
                          )}
                        </button>

                        {showFullscreenPreview && (
                          <button
                            type="button"
                            onClick={handlePrintDocument}
                            className="min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{lang === "ml" ? "പ്രിന്റ്" : "Print"}</span>
                          </button>
                        )}

                        {/* Expand / Scroll Box Toggle */}
                        {!showFullscreenPreview && (
                          <button
                            type="button"
                            onClick={() => setPreviewExpandFull(!previewExpandFull)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                              previewExpandFull
                                ? "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500"
                                : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
                            }`}
                            title={previewExpandFull ? "Switch to scroll box" : "Expand full document flow"}
                          >
                            {previewExpandFull ? (
                              <>
                                <Minimize2 className="w-3.5 h-3.5" /> <span className="hidden md:inline">Box View</span>
                              </>
                            ) : (
                              <>
                                <Layers className="w-3.5 h-3.5" /> <span className="hidden md:inline">Full Flow</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Helper info bar */}
                    {!showFullscreenPreview && (
                      <div className="w-full text-center text-xs text-slate-400 font-sans no-print">
                        {lang === "ml" ? (
                          <span>
                            പേപ്പറിൽ പ്രിന്റ് ചെയ്തു വരുന്ന അതേ A4 അളവുകളാണ് താഴെ കാണുന്നത്.
                          </span>
                        ) : (
                          <span>
                            Exact physical A4 layout preview as printed on paper.
                          </span>
                        )}
                      </div>
                    )}

                    {/* Printable container start */}
                    <div
                      ref={previewContainerRef}
                      id="print-preview-outer-container"
                      className={`bg-slate-950/90 p-2 sm:p-6 rounded-xl border border-slate-700/80 w-full flex justify-center transition-all print:!bg-transparent print:!border-none print:!shadow-none print:!p-0 print:!m-0 ${
                        isLandscapeLayout ? "print:!w-[297mm] print:!max-w-[297mm]" : "print:!w-[210mm] print:!max-w-[210mm]"
                      } print:!max-h-none print:!overflow-visible ${
                        showFullscreenPreview
                          ? "flex-1 overflow-y-auto overflow-x-auto"
                          : previewExpandFull || isPrinting
                          ? "overflow-visible"
                          : "max-h-[82vh] overflow-y-auto overflow-x-hidden"
                      }`}
                    >
                      
                      {/* Scalable Paper Wrapper with Layout-Compensated Sizing */}
                      <div
                        id="paper-wrapper-outer"
                        style={{
                          width: isPrinting ? (isLandscapeLayout ? "297mm" : "210mm") : `${standardPaperWidthPx * effectiveScale}px`,
                          minHeight: isPrinting ? "auto" : (paperContentHeight ? `${paperContentHeight * effectiveScale}px` : undefined),
                          maxWidth: "100%",
                        }}
                        className={`relative transition-[width,min-height] duration-200 ease-out mx-auto shrink-0 select-text ${
                          isLandscapeLayout ? "print:!w-[297mm] print:!max-w-[297mm]" : "print:!w-[210mm] print:!max-w-[210mm]"
                        } print:!min-h-0 print:!m-0 print:!p-0`}
                      >
                        
                        <div
                          ref={paperContentRef}
                          id="printable-paper-inner"
                          style={{
                            width: isPrinting ? (isLandscapeLayout ? "297mm" : "210mm") : `${standardPaperWidthPx}px`,
                            minWidth: isPrinting ? (isLandscapeLayout ? "297mm" : "210mm") : `${standardPaperWidthPx}px`,
                            transform: isPrinting ? "none" : `scale(${effectiveScale})`,
                            transformOrigin: "top left",
                          }}
                          className={`origin-top-left shadow-2xl bg-white text-slate-900 rounded-sm border border-slate-300 print:!border-none print:!shadow-none print:!transform-none ${
                            isLandscapeLayout ? "print:!w-[297mm] print:!min-w-[297mm]" : "print:!w-[210mm] print:!min-w-[210mm]"
                          } print:!m-0 print:!p-0`}
                        >
                          
                          {/* Renders the template selected */}
                          <div className={`bg-white ${
                            isLandscapeLayout ? "print:!w-[297mm] print:!max-w-[297mm]" : "print:!w-[210mm] print:!max-w-[210mm]"
                          } print:!m-0`} id="real-print-content" style={{ width: isPrinting ? (isLandscapeLayout ? "297mm" : "210mm") : `${standardPaperWidthPx}px` }}>
                          
                          {(() => {
                            const rawTargets = (selectedPrintTargets && selectedPrintTargets.length > 0)
                              ? selectedPrintTargets
                              : [printTarget];
                            const activeTargetsToRender = Array.from(new Set(rawTargets));

                            return (
                              <>
                                {/* PAGE 1: CENTRAL WORKSHOP PRINT JOB & DISPATCH ROUTING MANIFEST */}
                                {workshopOrderRouting && includeOrderCoverPage && (
                                  <div className="print-doc-segment print-doc-order-routing">
                                    <div
                                      className="page-break-after bg-white p-8 border-4 border-slate-900 rounded-3xl flex flex-col justify-between"
                                      style={{
                                        minHeight: "27.5cm",
                                        boxSizing: "border-box",
                                        pageBreakAfter: "always",
                                        breakAfter: "page"
                                      }}
                                    >
                                      {/* Top Header */}
                                      <div>
                                        <div className="flex items-center justify-between border-b-4 border-slate-900 pb-4 mb-5">
                                          <div>
                                            <span className="text-[10px] font-black uppercase tracking-widest text-purple-800 bg-purple-100 px-2.5 py-0.5 rounded border border-purple-300">
                                              CENTRAL PRINT & COURIER FULFILLMENT FACILITY
                                            </span>
                                            <h1 className="text-2xl font-black text-slate-900 uppercase font-display tracking-tight mt-1">
                                              PRINT ORDER ROUTING SLIP & PACKING MANIFEST
                                            </h1>
                                            <p className="text-xs text-slate-600 font-mono mt-0.5">
                                              Automated Print Queue • Single Consolidated PDF Package
                                            </p>
                                          </div>
                                          <div className="text-right">
                                            <div className="text-xl font-mono font-black text-slate-900 bg-slate-100 px-3 py-1 rounded-xl border border-slate-300 inline-block">
                                              #{workshopOrderRouting.id || workshopOrderRouting.orderId}
                                            </div>
                                            <div className="text-xs text-slate-500 font-mono mt-1">
                                              Order Date: {new Date(workshopOrderRouting.orderedAt || Date.now()).toLocaleDateString("en-IN")}
                                            </div>
                                            <div className="text-xs font-black uppercase text-emerald-700 font-mono mt-0.5">
                                              Status: {workshopOrderRouting.status || "Confirmed"}
                                            </div>
                                          </div>
                                        </div>

                                        {/* 2-Column Details: Madrasa Consignee & Shipping Destination */}
                                        <div className="grid grid-cols-2 gap-4 mb-5">
                                          {/* Madrasa / Client Card */}
                                          <div className="p-4 bg-slate-50 border-2 border-slate-300 rounded-2xl space-y-2">
                                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                              Consignee Madrasa Details
                                            </div>
                                            <div className="text-base font-black text-slate-900">
                                              {workshopOrderRouting.madrasaName || madrasaName}
                                            </div>
                                            <div className="text-xs text-slate-700 space-y-1">
                                              <div><strong>Registration No:</strong> {workshopOrderRouting.regNo || madrasaRegNo}</div>
                                              <div><strong>Location / Place:</strong> {workshopOrderRouting.place || madrasaPlace}</div>
                                              <div><strong>Contact Person:</strong> {workshopOrderRouting.contactName || "HM / Secretary"}</div>
                                              <div className="flex items-center gap-1.5 text-emerald-800 font-mono font-black text-sm">
                                                <span>📱 WhatsApp:</span>
                                                <span>{workshopOrderRouting.phone || madrasaWhatsapp}</span>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Courier Delivery Card */}
                                          <div className="p-4 bg-purple-50/50 border-2 border-purple-200 rounded-2xl space-y-2">
                                            <div className="text-[10px] font-black uppercase tracking-wider text-purple-700">
                                              Courier Delivery Destination
                                            </div>
                                            <div className="text-xs text-slate-800 space-y-1">
                                              <div className="font-bold text-slate-900">
                                                Delivery Address:
                                              </div>
                                              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-white p-2.5 rounded-xl border border-purple-100 min-h-[48px]">
                                                {workshopOrderRouting.address || `${madrasaName}, ${madrasaPlace}, Kerala`}
                                              </p>
                                              {workshopOrderRouting.notes && (
                                                <div className="text-2xs text-slate-600">
                                                  <strong>Notes:</strong> {workshopOrderRouting.notes}
                                                </div>
                                              )}
                                              <div className="text-xs font-bold text-purple-900 pt-1">
                                                Dispatch Method: Speed Post / Professional Courier Service
                                              </div>
                                            </div>
                                          </div>
                                        </div>

                                        {/* WORKSHOP OPERATOR PRINT & PAPER SPECIFICATION TABLE */}
                                        <div className="border-2 border-slate-900 rounded-2xl overflow-hidden mb-5">
                                          <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between">
                                            <div className="text-xs font-black uppercase tracking-wider">
                                              🖨️ WORKSHOP OPERATOR PAPER ROUTING GUIDE & PAGE MAP
                                            </div>
                                            <div className="text-[10px] font-mono text-emerald-400">
                                              Load trays per specifications below
                                            </div>
                                          </div>

                                          {(() => {
                                            // Calculate dynamic page mappings
                                            let currentPg = 1;
                                            const routingRows: Array<{
                                              doc: string;
                                              pageRange: string;
                                              paperStock: string;
                                              tray: string;
                                              count: number;
                                              unit: string;
                                            }> = [];

                                            // Page 1 is Manifest
                                            routingRows.push({
                                              doc: "Page 1: Order Routing Slip & Courier Manifest",
                                              pageRange: "Page 1",
                                              paperStock: "80 GSM Plain A4 Paper",
                                              tray: "Tray 1 / Manual",
                                              count: 1,
                                              unit: "Sheet"
                                            });
                                            currentPg = 2;

                                            // Desk Stickers
                                            if (activeTargetsToRender.includes("labels")) {
                                              const perPage = Math.max(1, labelCols * labelRows);
                                              const stickerCardsCount = activePrintAllocations.reduce((acc, alloc) => {
                                                if (selectedPrintHall !== "All" && alloc.hallId !== selectedPrintHall) return acc;
                                                let sCount = 0;
                                                alloc.benches.forEach(r => r.forEach(seat => { if (seat.studentId) sCount++; }));
                                                return acc + sCount;
                                              }, 0);
                                              const stickerSheets = Math.max(1, Math.ceil(stickerCardsCount / perPage));
                                              const startP = currentPg;
                                              const endP = currentPg + stickerSheets - 1;
                                              routingRows.push({
                                                doc: "Desk Roll Stickers (Name, Arabic, Roll No)",
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: `High-Gloss Self-Adhesive Sticker Sheets (${labelCols}×${labelRows} Grid)`,
                                                tray: "Tray 1 (Sticker Sheets)",
                                                count: stickerSheets,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            // Hall Tickets
                                            if (activeTargetsToRender.includes("hallTickets")) {
                                              const totalStudentTickets = students.length;
                                              const ticketSheets = hallTicketLayout === "2_per_sheet"
                                                ? Math.max(1, Math.ceil(totalStudentTickets / 2))
                                                : Math.max(1, totalStudentTickets);
                                              const startP = currentPg;
                                              const endP = currentPg + ticketSheets - 1;
                                              routingRows.push({
                                                doc: `Student Examination Hall Tickets (${hallTicketLayout === "2_per_sheet" ? "2 Tickets / A4 Sheet" : "1 Ticket / A4 Sheet"})`,
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: "80-100 GSM Executive Bond Paper",
                                                tray: "Tray 2 (Bond)",
                                                count: ticketSheets,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            // Door Notices
                                            if (activeTargetsToRender.includes("doorNotice")) {
                                              const matchingHalls = selectedPrintHall === "All" ? halls.length : 1;
                                              const startP = currentPg;
                                              const endP = currentPg + matchingHalls - 1;
                                              routingRows.push({
                                                doc: "Examination Hall Door Notices & Seating Matrix",
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: "100 GSM Premium Bond Paper",
                                                tray: "Tray 2 (Bond)",
                                                count: matchingHalls,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            // Attendance Registers
                                            if (activeTargetsToRender.includes("attendance")) {
                                              const matchingHalls = selectedPrintHall === "All" ? halls.length : 1;
                                              const startP = currentPg;
                                              const endP = currentPg + matchingHalls - 1;
                                              routingRows.push({
                                                doc: "Daily Exam Attendance & Superintendent Registers",
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: "Official Register Bond Paper",
                                                tray: "Tray 2 (Bond)",
                                                count: matchingHalls,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            // Daily Distribution
                                            if (activeTargetsToRender.includes("dailyDistribution")) {
                                              const matchingHalls = selectedPrintHall === "All" ? halls.length : 1;
                                              const startP = currentPg;
                                              const endP = currentPg + matchingHalls - 1;
                                              routingRows.push({
                                                doc: "Daily Question Paper & Seating Distribution Sheets",
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: "80 GSM A4 White Paper",
                                                tray: "Tray 2",
                                                count: matchingHalls,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            // Bench Summary
                                            if (activeTargetsToRender.includes("benchSummary")) {
                                              const bSheets = Math.max(1, Math.ceil(halls.length / 3));
                                              const startP = currentPg;
                                              const endP = currentPg + bSheets - 1;
                                              routingRows.push({
                                                doc: "Hall Bench Layout & Physical Capacity Summary",
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: "80 GSM A4 White Paper",
                                                tray: "Tray 2",
                                                count: bSheets,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            // Master List
                                            if (activeTargetsToRender.includes("masterList")) {
                                              const mSheets = Math.max(1, Math.ceil(students.length / 30));
                                              const startP = currentPg;
                                              const endP = currentPg + mSheets - 1;
                                              routingRows.push({
                                                doc: "Consolidated Master Student List & Roll Call",
                                                pageRange: startP === endP ? `Page ${startP}` : `Pages ${startP} - ${endP}`,
                                                paperStock: "80 GSM A4 White Paper",
                                                tray: "Tray 2",
                                                count: mSheets,
                                                unit: "Sheets"
                                              });
                                              currentPg = endP + 1;
                                            }

                                            const totalJobPages = currentPg - 1;

                                            return (
                                              <table className="w-full text-left border-collapse text-xs">
                                                <thead>
                                                  <tr className="bg-slate-100 border-b border-slate-300 text-[10px] font-bold text-slate-700 uppercase">
                                                    <th className="p-2 border-r border-slate-300 w-28">Page Range</th>
                                                    <th className="p-2 border-r border-slate-300">Document Description</th>
                                                    <th className="p-2 border-r border-slate-300">Paper Type & Tray</th>
                                                    <th className="p-2 text-right w-24">Quantity</th>
                                                  </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-300">
                                                  {routingRows.map((row, rIdx) => (
                                                    <tr key={rIdx} className={rIdx === 0 ? "bg-amber-50/50 font-bold" : (rIdx % 2 === 0 ? "bg-slate-50/50" : "bg-white")}>
                                                      <td className="p-2 border-r border-slate-300 font-mono font-black text-slate-900">
                                                        {row.pageRange}
                                                      </td>
                                                      <td className="p-2 border-r border-slate-300 font-bold text-slate-900">
                                                        {row.doc}
                                                      </td>
                                                      <td className="p-2 border-r border-slate-300 font-mono text-slate-700 text-[11px]">
                                                        {row.paperStock} • <span className="font-bold text-purple-900">{row.tray}</span>
                                                      </td>
                                                      <td className="p-2 text-right font-mono font-bold text-slate-900">
                                                        {row.count} {row.unit}
                                                      </td>
                                                    </tr>
                                                  ))}
                                                </tbody>
                                                <tfoot>
                                                  <tr className="bg-slate-900 text-white font-bold text-xs">
                                                    <td colSpan={3} className="p-2 uppercase tracking-wider text-right">
                                                      Total Job Sheets To Print & Pack:
                                                    </td>
                                                    <td className="p-2 text-right font-mono font-black text-emerald-400">
                                                      {totalJobPages} Pages
                                                    </td>
                                                  </tr>
                                                </tfoot>
                                              </table>
                                            );
                                          })()}
                                        </div>

                                        {/* WORKSHOP QUALITY CONTROL & PACKING CHECKLIST */}
                                        <div className="p-4 bg-slate-50 border-2 border-slate-300 rounded-2xl">
                                          <div className="text-[10px] font-black uppercase tracking-wider text-slate-600 mb-2">
                                            Operator Quality Control & Dispatch Checklist
                                          </div>
                                          <div className="grid grid-cols-2 gap-2 text-xs text-slate-800">
                                            <div className="flex items-center gap-2">
                                              <input type="checkbox" className="w-4 h-4 rounded text-slate-900" />
                                              <span>Desk Stickers printed & cut margins aligned</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <input type="checkbox" className="w-4 h-4 rounded text-slate-900" />
                                              <span>Student Arabic names & Roll numbers verified</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <input type="checkbox" className="w-4 h-4 rounded text-slate-900" />
                                              <span>Hall Tickets counted and bundled in order</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <input type="checkbox" className="w-4 h-4 rounded text-slate-900" />
                                              <span>Door notices & Superintendent registers verified</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <input type="checkbox" className="w-4 h-4 rounded text-slate-900" />
                                              <span>Packed in moisture-proof courier polybag sleeve</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <input type="checkbox" className="w-4 h-4 rounded text-slate-900" />
                                              <span>Speed Post / Courier tracking label affixed</span>
                                            </div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Bottom Sign-off Footer */}
                                      <div className="border-t-2 border-slate-900 pt-4 mt-6">
                                        <div className="grid grid-cols-3 text-center text-xs font-bold text-slate-800">
                                          <div>
                                            <div className="w-36 border-b-2 border-slate-800 mb-2 mx-auto h-6"></div>
                                            <span>Print Operator Sign</span>
                                          </div>
                                          <div>
                                            <div className="w-36 border-b-2 border-slate-800 mb-2 mx-auto h-6"></div>
                                            <span>Quality Inspection Sign</span>
                                          </div>
                                          <div>
                                            <div className="w-36 border-b-2 border-slate-800 mb-2 mx-auto h-6"></div>
                                            <span>Courier Dispatch Sign & Seal</span>
                                          </div>
                                        </div>
                                        <div className="mt-4 text-center text-4xs font-mono text-slate-400 uppercase tracking-widest">
                                          Kerala Madrasa Exam Central Fulfillment Hub • Verified Print Package
                                        </div>
                                      </div>
                                    </div>
                                    <div
                                      className="page-break-after"
                                      style={{
                                        pageBreakAfter: "always",
                                        breakAfter: "page",
                                        height: "0px",
                                        margin: 0,
                                        padding: 0,
                                        border: "none",
                                      }}
                                    />
                                  </div>
                                )}

                                {activeTargetsToRender.map((curTarget, curIdx) => (
                                  <div key={`${curTarget}-${curIdx}`} className={`print-doc-segment print-doc-${curTarget}`}>
                                    {curIdx > 0 && (
                                      <div
                                        className="page-break-after"
                                        style={{
                                          pageBreakAfter: "always",
                                          breakAfter: "page",
                                          height: "0px",
                                          margin: 0,
                                          padding: 0,
                                          border: "none",
                                        }}
                                      />
                                    )}

                          {/* OPTION 1: LABELS (STRICT A4 PAGE CHUNKING WITH ZERO TEXT CLIPPING) */}
                          {curTarget === "labels" && (
                      <div className="bg-white">
                        {(() => {
                          type PrintCard = 
                            | {
                                isBenchMaster: false;
                                isSeatMultiDay?: boolean;
                                sName: string;
                                sAdm: string;
                                sClass: string;
                                sDiv: string;
                                sGender: string;
                                sArabic?: string;
                                sPhone?: string;
                                sAddress?: string;
                                hallName: string;
                                seatNo: string;
                                seatLetter?: string;
                                benchNo?: number;
                                seatSchedule?: {
                                  dayNum: number;
                                  dateStr: string;
                                  s1?: { name: string; adm: string; cl: string; div: string; subject: string };
                                  s2?: { name: string; adm: string; cl: string; div: string; subject: string };
                                  s3?: { name: string; adm: string; cl: string; div: string; subject: string };
                                }[];
                              }
                            | {
                                isBenchMaster: true;
                                hallName: string;
                                benchNo: number;
                                benchCapacity: number;
                                isMultiDayBatch?: boolean;
                                daysRoster?: {
                                  dayNum: number;
                                  dateStr: string;
                                  subject?: string;
                                  seats: { seatLetter: string; isVacant: boolean; name?: string; adm?: string; cl?: string; div?: string; subject?: string }[];
                                }[];
                                shift1: { seatLetter: string; isVacant: boolean; name?: string; adm?: string; cl?: string; div?: string }[];
                                shift2: { seatLetter: string; isVacant: boolean; name?: string; adm?: string; cl?: string; div?: string }[];
                                shift3: { seatLetter: string; isVacant: boolean; name?: string; adm?: string; cl?: string; div?: string }[];
                              };

                          const printCards: PrintCard[] = [];

                          if (deskLabelMode === "bench_master") {
                            const printHallsList = halls.filter(h => selectedPrintHall === "All" || h.id === selectedPrintHall);
                            const activeBatchKeys = Object.keys(batchResults).map(k => Number(k)).filter(n => !isNaN(n)).sort((a,b) => a - b);
                            const isMultiDayBatch = benchMasterPrintSubMode === "multiday" && activeBatchKeys.length > 0 && shiftsCount === 1;

                            if (isMultiDayBatch) {
                              printHallsList.forEach(hall => {
                                const benchCount = Math.max(
                                  hall.benchesCount || 1,
                                  ...activeBatchKeys.map(dNum => batchResults[dNum]?.allocations?.find(a => a.hallId === hall.id)?.benches?.length || 0)
                                );

                                const hallBenchCapacity = hall.benchCapacity || 2;

                                for (let bIdx = 0; bIdx < benchCount; bIdx++) {
                                  const maxSeatsOnThisBench = Math.max(
                                    hallBenchCapacity,
                                    ...activeBatchKeys.map(dNum => batchResults[dNum]?.allocations?.find(a => a.hallId === hall.id)?.benches?.[bIdx]?.length || 0)
                                  );

                                  const daysRoster = activeBatchKeys.map(dNum => {
                                    const dayAlloc = batchResults[dNum]?.allocations?.find(a => a.hallId === hall.id);
                                    const row = dayAlloc?.benches?.[bIdx] || [];

                                    let dateStrForDay = `Day ${dNum}`;
                                    const daySubjectsSet = new Set<string>();
                                    const seatList: { seatLetter: string; isVacant: boolean; name?: string; adm?: string; cl?: string; div?: string; subject?: string }[] = [];

                                    for (let sIdx = 0; sIdx < maxSeatsOnThisBench; sIdx++) {
                                      const seatLetter = String.fromCharCode(65 + sIdx);
                                      const seat = row.find(s => s.seatIndexOnBench === sIdx) || row[sIdx];
                                      if (seat && seat.studentId) {
                                        const stClass = seat.studentClass || "";
                                        const ttList = getTimetableForClass(stClass);
                                        const ttEntry = ttList.find(t => t.dayNum === dNum);
                                        const subj = ttEntry?.subject || "";
                                        if (ttEntry?.dateStr) dateStrForDay = ttEntry.dateStr;
                                        if (subj) daySubjectsSet.add(subj);

                                        seatList.push({
                                          seatLetter,
                                          isVacant: false,
                                          name: seat.studentName || "",
                                          adm: seat.studentAdmissionNo || "",
                                          cl: stClass,
                                          div: seat.studentDivision || "",
                                          subject: subj
                                        });
                                      } else {
                                        seatList.push({
                                          seatLetter,
                                          isVacant: true
                                        });
                                      }
                                    }

                                    if (dateStrForDay === `Day ${dNum}`) {
                                      for (const clKey of Object.keys(classTimetableMap)) {
                                        const ttList = classTimetableMap[clKey];
                                        const match = Array.isArray(ttList) ? ttList.find(t => t?.dayNum === dNum) : null;
                                        if (match?.dateStr && match.dateStr !== `Day ${dNum}`) {
                                          dateStrForDay = match.dateStr;
                                          break;
                                        }
                                      }
                                    }

                                    return {
                                      dayNum: dNum,
                                      dateStr: dateStrForDay,
                                      subject: Array.from(daySubjectsSet).join(", "),
                                      seats: seatList
                                    };
                                  });

                                  if (selectedPrintClass !== "All") {
                                    const matches = daysRoster.some(dItem =>
                                      dItem.seats.some(st =>
                                        !st.isVacant &&
                                        String(st.cl).trim() === String(selectedPrintClass).trim() &&
                                        (selectedPrintDivision === "All" || String(st.div || "A").trim() === String(selectedPrintDivision).trim())
                                      )
                                    );
                                    if (!matches) continue;
                                  }

                                  printCards.push({
                                    isBenchMaster: true,
                                    hallName: hall.name,
                                    benchNo: bIdx + 1,
                                    benchCapacity: maxSeatsOnThisBench,
                                    isMultiDayBatch: true,
                                    daysRoster,
                                    shift1: [],
                                    shift2: [],
                                    shift3: []
                                  });
                                }
                              });
                            } else {
                              const shift1Allocations = getShiftSeatingResult("Shift 1")?.allocations || [];
                              const shift2Allocations = shiftsCount >= 2 ? (getShiftSeatingResult("Shift 2")?.allocations || []) : [];
                              const shift3Allocations = shiftsCount >= 3 ? (getShiftSeatingResult("Shift 3")?.allocations || []) : [];

                              printHallsList.forEach(hall => {
                                const h1 = shift1Allocations.find(a => a.hallId === hall.id);
                                const h2 = shift2Allocations.find(a => a.hallId === hall.id);
                                const h3 = shift3Allocations.find(a => a.hallId === hall.id);

                                const benchCount = Math.max(
                                  hall.benchesCount || 1,
                                  h1?.benches?.length || 0,
                                  h2?.benches?.length || 0,
                                  h3?.benches?.length || 0
                                );

                                // Maximum seat slots per bench (from hall configuration or allocated benches)
                                const benchCapacity = hall.benchCapacity || 2;

                                for (let bIdx = 0; bIdx < benchCount; bIdx++) {
                                  const maxSeatsOnThisBench = Math.max(
                                    benchCapacity,
                                    h1?.benches?.[bIdx]?.length || 0,
                                    h2?.benches?.[bIdx]?.length || 0,
                                    h3?.benches?.[bIdx]?.length || 0
                                  );

                                  const getSeats = (alloc?: HallAllocation) => {
                                    const row = alloc?.benches?.[bIdx] || [];
                                    const seatList: { seatLetter: string; isVacant: boolean; name?: string; adm?: string; cl?: string; div?: string }[] = [];

                                    for (let sIdx = 0; sIdx < maxSeatsOnThisBench; sIdx++) {
                                      const seatLetter = String.fromCharCode(65 + sIdx);
                                      const seat = row.find(s => s.seatIndexOnBench === sIdx) || row[sIdx];
                                      if (seat && seat.studentId) {
                                        seatList.push({
                                          seatLetter,
                                          isVacant: false,
                                          name: seat.studentName || "",
                                          adm: seat.studentAdmissionNo || "",
                                          cl: seat.studentClass || "",
                                          div: seat.studentDivision || ""
                                        });
                                      } else {
                                        seatList.push({
                                          seatLetter,
                                          isVacant: true
                                        });
                                      }
                                    }
                                    return seatList;
                                  };

                                  const s1 = (selectedPrintShift === "All" || selectedPrintShift === "Shift 1") ? getSeats(h1) : [];
                                  const s2 = (selectedPrintShift === "All" || selectedPrintShift === "Shift 2") ? getSeats(h2) : [];
                                  const s3 = (selectedPrintShift === "All" || selectedPrintShift === "Shift 3") ? getSeats(h3) : [];

                                  if (selectedPrintClass !== "All") {
                                    const matches = [...s1, ...s2, ...s3].some(st =>
                                      !st.isVacant &&
                                      String(st.cl).trim() === String(selectedPrintClass).trim() &&
                                      (selectedPrintDivision === "All" || String(st.div || "A").trim() === String(selectedPrintDivision).trim())
                                    );
                                    if (!matches) continue;
                                  }

                                  printCards.push({
                                    isBenchMaster: true,
                                    hallName: hall.name,
                                    benchNo: bIdx + 1,
                                    benchCapacity: maxSeatsOnThisBench,
                                    shift1: s1,
                                    shift2: s2,
                                    shift3: s3
                                  });
                                }
                              });
                            }
                          } else {
                            // INDIVIDUAL DESK STICKERS MODE
                            const activeBatchKeys = Object.keys(batchResults).map(k => Number(k)).filter(n => !isNaN(n)).sort((a,b) => a - b);
                            const isMultiDayIndividual = individualPrintSubMode === "seat_multiday" && activeBatchKeys.length > 0 && shiftsCount === 1;

                            if (isMultiDayIndividual) {
                              const printHallsList = halls.filter(h => selectedPrintHall === "All" || h.id === selectedPrintHall);
                              printHallsList.forEach(hall => {
                                const benchCount = Math.max(
                                  hall.benchesCount || 1,
                                  ...activeBatchKeys.map(dNum => batchResults[dNum]?.allocations?.find(a => a.hallId === hall.id)?.benches?.length || 0)
                                );
                                const hallBenchCapacity = hall.benchCapacity || 2;

                                for (let bIdx = 0; bIdx < benchCount; bIdx++) {
                                  const maxSeatsOnThisBench = Math.max(
                                    hallBenchCapacity,
                                    ...activeBatchKeys.map(dNum => batchResults[dNum]?.allocations?.find(a => a.hallId === hall.id)?.benches?.[bIdx]?.length || 0)
                                  );

                                  for (let sIdx = 0; sIdx < maxSeatsOnThisBench; sIdx++) {
                                    const seatLetter = String.fromCharCode(65 + sIdx); // "A", "B", "C"...
                                    const seatSchedule: {
                                      dayNum: number;
                                      dateStr: string;
                                      s1?: { name: string; adm: string; cl: string; div: string; subject: string };
                                      s2?: { name: string; adm: string; cl: string; div: string; subject: string };
                                      s3?: { name: string; adm: string; cl: string; div: string; subject: string };
                                    }[] = [];

                                    let hasAnyCandidate = false;

                                    activeBatchKeys.forEach(dNum => {
                                      const dayResult = batchResults[dNum];
                                      const s1Alloc = dayResult?.allocations?.find(a => a.hallId === hall.id);
                                      const s1Row = s1Alloc?.benches?.[bIdx] || [];
                                      const s1Seat = s1Row.find(s => s.seatIndexOnBench === sIdx) || s1Row[sIdx];

                                      let dateStr = `Day ${dNum}`;
                                      let s1Info: { name: string; adm: string; cl: string; div: string; subject: string } | undefined = undefined;
                                      let s2Info: { name: string; adm: string; cl: string; div: string; subject: string } | undefined = undefined;
                                      let s3Info: { name: string; adm: string; cl: string; div: string; subject: string } | undefined = undefined;

                                      if (s1Seat && s1Seat.studentId) {
                                        hasAnyCandidate = true;
                                        const stClass = s1Seat.studentClass || "";
                                        const ttList = getTimetableForClass(stClass);
                                        const ttEntry = ttList.find(t => t.dayNum === dNum);
                                        if (ttEntry?.dateStr) dateStr = ttEntry.dateStr;
                                        s1Info = {
                                          name: s1Seat.studentName || "",
                                          adm: s1Seat.studentAdmissionNo || "",
                                          cl: stClass,
                                          div: s1Seat.studentDivision || "",
                                          subject: ttEntry?.subject || ""
                                        };
                                      }

                                      // Check Shift 2 seating if multiple shifts exist in shiftAllocations["Shift 2"]
                                      if (shiftsCount >= 2 && shiftAllocations["Shift 2"]) {
                                        const s2Alloc = shiftAllocations["Shift 2"].allocations?.find(a => a.hallId === hall.id);
                                        const s2Row = s2Alloc?.benches?.[bIdx] || [];
                                        const s2Seat = s2Row.find(s => s.seatIndexOnBench === sIdx) || s2Row[sIdx];
                                        if (s2Seat && s2Seat.studentId) {
                                          hasAnyCandidate = true;
                                          const stClass = s2Seat.studentClass || "";
                                          const ttList = getTimetableForClass(stClass);
                                          const ttEntry = ttList.find(t => t.dayNum === dNum);
                                          if (ttEntry?.dateStr && dateStr === `Day ${dNum}`) dateStr = ttEntry.dateStr;
                                          s2Info = {
                                            name: s2Seat.studentName || "",
                                            adm: s2Seat.studentAdmissionNo || "",
                                            cl: stClass,
                                            div: s2Seat.studentDivision || "",
                                            subject: ttEntry?.subject || ""
                                          };
                                        }
                                      }

                                      if (shiftsCount >= 3 && shiftAllocations["Shift 3"]) {
                                        const s3Alloc = shiftAllocations["Shift 3"].allocations?.find(a => a.hallId === hall.id);
                                        const s3Row = s3Alloc?.benches?.[bIdx] || [];
                                        const s3Seat = s3Row.find(s => s.seatIndexOnBench === sIdx) || s3Row[sIdx];
                                        if (s3Seat && s3Seat.studentId) {
                                          hasAnyCandidate = true;
                                          const stClass = s3Seat.studentClass || "";
                                          const ttList = getTimetableForClass(stClass);
                                          const ttEntry = ttList.find(t => t.dayNum === dNum);
                                          if (ttEntry?.dateStr && dateStr === `Day ${dNum}`) dateStr = ttEntry.dateStr;
                                          s3Info = {
                                            name: s3Seat.studentName || "",
                                            adm: s3Seat.studentAdmissionNo || "",
                                            cl: stClass,
                                            div: s3Seat.studentDivision || "",
                                            subject: ttEntry?.subject || ""
                                          };
                                        }
                                      }

                                      if (dateStr === `Day ${dNum}`) {
                                        for (const clKey of Object.keys(classTimetableMap)) {
                                          const ttList = classTimetableMap[clKey];
                                          const match = Array.isArray(ttList) ? ttList.find(t => t?.dayNum === dNum) : null;
                                          if (match?.dateStr && match.dateStr !== `Day ${dNum}`) {
                                            dateStr = match.dateStr;
                                            break;
                                          }
                                        }
                                      }

                                      seatSchedule.push({
                                        dayNum: dNum,
                                        dateStr,
                                        s1: s1Info,
                                        s2: s2Info,
                                        s3: s3Info
                                      });
                                    });

                                    if (selectedPrintClass !== "All") {
                                      const matchesClass = seatSchedule.some(day => {
                                        const checkSt = (st?: { cl: string; div: string }) =>
                                          st && String(st.cl).trim() === String(selectedPrintClass).trim() &&
                                          (selectedPrintDivision === "All" || String(st.div || "A").trim() === String(selectedPrintDivision).trim());
                                        return checkSt(day.s1) || checkSt(day.s2) || checkSt(day.s3);
                                      });
                                      if (!matchesClass) continue;
                                    }

                                    if (hasAnyCandidate) {
                                      printCards.push({
                                        isBenchMaster: false,
                                        isSeatMultiDay: true,
                                        sName: "",
                                        sAdm: "",
                                        sClass: "",
                                        sDiv: "",
                                        sGender: "",
                                        hallName: hall.name,
                                        seatNo: `Bench ${bIdx + 1}, Seat ${seatLetter}`,
                                        seatLetter,
                                        benchNo: bIdx + 1,
                                        seatSchedule
                                      });
                                    }
                                  }
                                }
                              });
                            } else {
                              activePrintAllocations.forEach(alloc => {
                                if (selectedPrintHall !== "All" && alloc.hallId !== selectedPrintHall) return;
                                alloc.benches.forEach((row, bIdx) => {
                                  row.forEach((seat, sIdx) => {
                                    if (seat.studentId) {
                                      if (selectedPrintClass !== "All" && String(seat.studentClass || "").trim() !== String(selectedPrintClass).trim()) return;
                                      if (selectedPrintDivision !== "All" && String(seat.studentDivision || "A").trim().toUpperCase() !== String(selectedPrintDivision).trim().toUpperCase()) return;
                                      printCards.push({
                                        isBenchMaster: false,
                                        isSeatMultiDay: false,
                                        sName: seat.studentName || "",
                                        sAdm: seat.studentAdmissionNo || "",
                                        sClass: seat.studentClass || "",
                                        sDiv: seat.studentDivision || "",
                                        sGender: seat.studentGender || "",
                                        sArabic: "",
                                        sPhone: students.find(st => st.id === seat.studentId)?.phone || "",
                                        sAddress: students.find(st => st.id === seat.studentId)?.address || "",
                                        hallName: alloc.hallName,
                                        seatNo: `Bench ${bIdx + 1}, Seat ${String.fromCharCode(65 + sIdx)}`
                                      });
                                    }
                                  });
                                });
                              });
                            }
                          }

                          if (printCards.length === 0) {
                            return (
                              <div className="text-center py-24 text-slate-400 font-mono text-sm">
                                {lang === "ml"
                                  ? "തെരഞ്ഞെടുത്ത ഫിൽട്ടറുകൾക്ക് അനുസരിച്ചുള്ള അലോക്കേഷൻ വിവരങ്ങൾ ലഭ്യമല്ല."
                                  : "No student or bench allocations found for the active filters."}
                              </div>
                            );
                          }

                          // Calculate items per A4 sheet based on rows and columns
                          const perPage = Math.max(1, labelCols * labelRows);

                          // Support starting from a specific slot on a partially used pre-cut sticker sheet
                          const allSlots: (PrintCard | null)[] = [];
                          const skipCount = Math.max(0, Math.min(startStickerSlot - 1, perPage - 1));
                          for (let s = 0; s < skipCount; s++) {
                            allSlots.push(null);
                          }
                          printCards.forEach(c => allSlots.push(c));

                          // Chunk strictly into pages with exact slot count preservation
                          const pages: (typeof allSlots)[] = [];
                          for (let i = 0; i < allSlots.length; i += perPage) {
                            const pageSlice = allSlots.slice(i, i + perPage);
                            // Pad remaining slots on the page with null so grid rows never collapse or stretch
                            while (pageSlice.length < perPage) {
                              pageSlice.push(null);
                            }
                            pages.push(pageSlice);
                          }

                          return pages.map((pageGroup, pageIdx) => (
                            <div
                              key={pageIdx}
                              style={{
                                width: `${pageWidth}cm`,
                                height: `${pageHeight}cm`,
                                minHeight: `${pageHeight}cm`,
                                maxHeight: `${pageHeight}cm`,
                                paddingTop: `${topMargin}cm`,
                                paddingBottom: "0.2cm",
                                paddingLeft: `${sideMargin}cm`,
                                paddingRight: `${sideMargin}cm`,
                                display: "grid",
                                gridTemplateColumns: `repeat(${labelCols}, ${labelWidth}cm)`,
                                gridTemplateRows: `repeat(${labelRows}, ${labelHeight}cm)`,
                                columnGap: `${Math.max(0, horizontalPitch - labelWidth)}cm`,
                                rowGap: `${Math.max(0, verticalPitch - labelHeight)}cm`,
                                alignContent: "start",
                                justifyContent: "start",
                                boxSizing: "border-box",
                                pageBreakAfter: "always",
                                breakAfter: "page",
                                overflow: "hidden",
                              }}
                              className="bg-white page-break-after"
                            >
                              {pageGroup.map((card, cardIdx) => {
                                if (!card) {
                                  return (
                                    <div
                                      key={`empty-slot-${cardIdx}`}
                                      style={{
                                        width: `${labelWidth}cm`,
                                        height: `${labelHeight}cm`,
                                        boxSizing: "border-box",
                                      }}
                                      className="invisible pointer-events-none border-0"
                                    />
                                  );
                                }

                                const isUltraCompact = labelHeight < 3.8;
                                const isCompact = labelHeight <= 5.0;

                                if (card.isBenchMaster) {
                                  const hasStudents = (seats: typeof card.shift1) => seats && seats.some(s => !s.isVacant);

                                  const renderShiftRoster = (
                                    shiftLabel: string,
                                    badgeBg: string,
                                    borderClass: string,
                                    bgClass: string,
                                    activeBadgeBg: string,
                                    seats: typeof card.shift1
                                  ) => {
                                    const hasAny = hasStudents(seats);
                                    const seatCount = seats ? seats.length : 0;
                                    // Structured fixed column layout:
                                    // 2 seats: 2 columns [A, B]
                                    // 4 seats: 2 columns x 2 rows [A, B / C, D]
                                    // 3 seats: 3 columns [A, B, C]
                                    // 6 seats: 3 columns x 2 rows [A, B, C / D, E, F]
                                    const gridCols = seatCount === 3 || seatCount === 6 ? "grid-cols-3" : "grid-cols-2";

                                    return (
                                      <div className={`${bgClass} border ${borderClass} rounded px-1 py-0.5 flex items-start gap-1`}>
                                        <span className={`${badgeBg} text-white font-black text-[6.5px] sm:text-[7px] px-1 py-0.5 rounded font-mono shrink-0 shadow-2xs mt-0.2`}>
                                          {shiftLabel}
                                        </span>
                                        <div className="flex-1 min-w-0">
                                          {!hasAny ? (
                                            <div className="py-0.2">
                                              <span className="text-slate-400 font-medium italic text-[6px] sm:text-[6.5px]">
                                                {lang === "ml" ? "ഒഴിഞ്ഞ ബെഞ്ച് (Vacant Bench)" : "Vacant Bench"}
                                              </span>
                                            </div>
                                          ) : (
                                            <div className={`grid ${gridCols} gap-x-1 gap-y-0.5 w-full`}>
                                              {seats.map((seat, sIdx) => (
                                                <div
                                                  key={sIdx}
                                                  className={`flex items-center justify-between gap-1 px-1 py-0.2 rounded border min-w-0 leading-tight ${
                                                    seat.isVacant
                                                      ? "bg-slate-50/90 border-dashed border-slate-300 text-slate-400"
                                                      : "bg-white border-slate-300 shadow-2xs text-slate-900"
                                                  }`}
                                                >
                                                  <div className="flex items-center gap-0.8 min-w-0 truncate">
                                                    <span
                                                      className={`font-mono font-black px-0.8 py-0.1 rounded text-[5.5px] sm:text-[6px] shrink-0 leading-none ${
                                                        seat.isVacant ? "bg-slate-200 text-slate-600" : `${activeBadgeBg} text-white`
                                                      }`}
                                                    >
                                                      {seat.seatLetter}
                                                    </span>
                                                    {seat.isVacant ? (
                                                      <span className="italic text-slate-400 text-[5.5px] sm:text-[6px] truncate font-mono">
                                                        {lang === "ml" ? "ഒഴിഞ്ഞത്" : "Vacant"}
                                                      </span>
                                                    ) : (
                                                      <span className="font-bold text-slate-950 text-[6px] sm:text-[6.5px] truncate font-sans">
                                                        {seat.adm ? `${seat.adm}: ` : ""}{seat.name}
                                                      </span>
                                                    )}
                                                  </div>
                                                  {!seat.isVacant && (
                                                    <span className="font-black text-slate-700 bg-slate-100 border border-slate-200 px-0.8 py-0.1 rounded text-[5px] sm:text-[5.5px] shrink-0 font-mono leading-none">
                                                      {seat.cl}{seat.div ? `-${seat.div}` : ""}
                                                    </span>
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  };

                                  return (
                                    <div
                                      key={cardIdx}
                                      style={{
                                        width: `${labelWidth}cm`,
                                        height: `${labelHeight}cm`,
                                        padding: isUltraCompact ? "0.06cm 0.08cm" : isCompact ? "0.08cm 0.12cm" : "0.14cm",
                                        boxSizing: "border-box",
                                        border: stickerBorderStyle === "none"
                                          ? "none"
                                          : stickerBorderStyle === "solid"
                                          ? "1.5px solid #0f172a"
                                          : "1.5px dashed #475569",
                                        position: "relative",
                                        overflow: "hidden",
                                      }}
                                      className="label-print-card bg-white flex flex-col justify-between rounded-sm shadow-2xs"
                                    >
                                      {/* Top Compact Header: Madrasa, Hall and Reg */}
                                      <div className="flex items-center justify-between border-b border-slate-300 pb-0.5 shrink-0 px-0.5 text-slate-800">
                                        <div className="flex items-center gap-1 min-w-0">
                                          <span className={`${isUltraCompact ? "text-[6.5px]" : "text-[7.5px]"} font-black tracking-tight text-slate-900 leading-none uppercase font-display truncate`}>
                                            {madrasaName}
                                          </span>
                                          <span className="text-[6.5px] font-black text-slate-800 bg-slate-100 border border-slate-300 px-1 py-0.2 rounded font-mono truncate">
                                            🏛️ {card.hallName}
                                          </span>
                                        </div>
                                        <div className="text-[6px] text-slate-500 font-mono shrink-0">
                                          {madrasaRegNo ? `REG: ${madrasaRegNo}` : "BENCH MASTER"}
                                        </div>
                                      </div>

                                      {/* Main Body: Left Bench Number Column + Right Structured Grid Roster */}
                                      <div className="flex-1 flex gap-1 min-h-0 overflow-hidden my-0.5">
                                        {/* LEFT COLUMN: BENCH NUMBER BADGE */}
                                        {benchNumberStyle === "rotated_white" ? (
                                          <div className="w-[19%] min-w-[46px] max-w-[62px] bg-white text-slate-950 rounded-lg border-2 border-slate-900 p-0.5 flex flex-col items-center justify-between shrink-0 shadow-2xs select-none relative overflow-hidden">
                                            <div className="w-full text-center border-b border-slate-200 pb-0.5 shrink-0 bg-slate-50 rounded-t">
                                              <span className="text-[5.5px] font-black text-slate-700 font-mono truncate block leading-none">
                                                {card.hallName}
                                              </span>
                                            </div>

                                            <div className="flex-1 flex items-center justify-center w-full my-auto overflow-hidden py-0.5">
                                              <div className="transform -rotate-90 whitespace-nowrap flex items-center justify-center gap-1.5 font-mono select-none">
                                                <span className="text-[7.5px] sm:text-[8px] font-black uppercase tracking-widest text-slate-400">
                                                  BENCH
                                                </span>
                                                <span className={`${String(card.benchNo).length >= 3 ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"} font-black text-slate-950 tracking-tight leading-none`}>
                                                  #{String(card.benchNo).padStart(2, '0')}
                                                </span>
                                              </div>
                                            </div>

                                            <div className="w-full text-center border-t border-slate-200 pt-0.5 shrink-0 bg-slate-50 rounded-b">
                                              <span className="text-[5px] font-extrabold text-slate-600 font-mono leading-none block">
                                                {lang === "ml" ? "ബെഞ്ച്" : "NO."} #{card.benchNo}
                                              </span>
                                            </div>
                                          </div>
                                        ) : benchNumberStyle === "upright_white" ? (
                                          <div className="w-[21%] min-w-[48px] max-w-[64px] bg-white text-slate-950 rounded-lg border-2 border-slate-900 p-0.5 flex flex-col items-center justify-center shrink-0 shadow-2xs select-none relative overflow-hidden">
                                            <span className="text-[6.5px] font-black uppercase tracking-widest text-slate-500 font-mono text-center leading-tight">
                                              BENCH
                                            </span>
                                            <span className="text-[5px] text-slate-400 font-bold leading-none mb-0.5">
                                              {lang === "ml" ? "ബെഞ്ച്" : "NO"}
                                            </span>
                                            <span className={`font-mono font-black ${String(card.benchNo).length >= 3 ? "text-lg sm:text-xl" : isUltraCompact ? "text-xl" : isCompact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"} text-slate-950 tracking-tight leading-none my-auto drop-shadow-2xs`}>
                                              #{card.benchNo}
                                            </span>
                                            <span className="text-[5.5px] text-slate-700 font-mono font-bold mt-auto leading-none text-center truncate w-full px-0.5">
                                              {card.hallName}
                                            </span>
                                          </div>
                                        ) : (
                                          <div className="w-[21%] min-w-[48px] max-w-[64px] bg-slate-950 text-white rounded-lg border-2 border-emerald-400 p-0.5 flex flex-col items-center justify-center shrink-0 shadow-inner select-none relative overflow-hidden">
                                            <div className="absolute top-0 inset-x-0 bg-emerald-500/20 h-1 w-full" />
                                            <span className="text-[6.5px] sm:text-[7.5px] text-amber-300 font-black uppercase tracking-widest font-mono text-center leading-tight">
                                              BENCH
                                            </span>
                                            <span className="text-[5px] text-slate-400 font-bold leading-none mb-0.5">
                                              {lang === "ml" ? "ബെഞ്ച്" : "NO"}
                                            </span>
                                            <span className={`font-mono font-black ${String(card.benchNo).length >= 3 ? "text-lg sm:text-xl" : isUltraCompact ? "text-xl" : isCompact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"} text-emerald-300 tracking-tight leading-none my-auto drop-shadow-sm`}>
                                              #{card.benchNo}
                                            </span>
                                            <span className="text-[5.5px] text-emerald-400/90 font-mono font-bold mt-auto leading-none text-center truncate w-full px-0.5">
                                              {card.hallName}
                                            </span>
                                          </div>
                                        )}

                                        {/* RIGHT COLUMN: DYNAMIC MULTI-DAY BATCH OR SHIFT ROSTER */}
                                        <div className="flex-1 min-w-0 flex flex-col justify-around overflow-hidden">
                                          {card.isMultiDayBatch && card.daysRoster && card.daysRoster.length > 0 ? (() => {
                                            const totalDays = card.daysRoster.length;
                                            const isDense = totalDays >= 4;
                                            const isUltraDense = totalDays >= 8;
                                            const gridContainerClass = totalDays >= 9
                                              ? "grid grid-cols-3 gap-0.5 w-full min-w-0 overflow-hidden"
                                              : totalDays >= 4
                                              ? "grid grid-cols-2 gap-x-1 gap-y-0.5 w-full min-w-0 overflow-hidden"
                                              : "flex flex-col justify-around gap-0.5 w-full min-w-0 overflow-hidden";

                                            const dayBadges = [
                                              { bg: "bg-emerald-700", border: "border-emerald-200", bgLight: "bg-emerald-50/80", activeBadge: "bg-emerald-800" },
                                              { bg: "bg-purple-700", border: "border-purple-200", bgLight: "bg-purple-50/80", activeBadge: "bg-purple-800" },
                                              { bg: "bg-blue-700", border: "border-blue-200", bgLight: "bg-blue-50/80", activeBadge: "bg-blue-800" },
                                              { bg: "bg-teal-700", border: "border-teal-200", bgLight: "bg-teal-50/80", activeBadge: "bg-teal-800" },
                                              { bg: "bg-indigo-700", border: "border-indigo-200", bgLight: "bg-indigo-50/80", activeBadge: "bg-indigo-800" },
                                              { bg: "bg-amber-700", border: "border-amber-200", bgLight: "bg-amber-50/80", activeBadge: "bg-amber-800" },
                                              { bg: "bg-rose-700", border: "border-rose-200", bgLight: "bg-rose-50/80", activeBadge: "bg-rose-800" }
                                            ];

                                            return (
                                              <div className={gridContainerClass}>
                                                {card.daysRoster.map((dayItem) => {
                                                  const bStyle = dayBadges[(dayItem.dayNum - 1) % dayBadges.length];
                                                  const seatCount = dayItem.seats ? dayItem.seats.length : 0;
                                                  const gridCols = seatCount === 3 || seatCount === 6 ? "grid-cols-3" : "grid-cols-2";
                                                  const hasAny = dayItem.seats && dayItem.seats.some(s => !s.isVacant);

                                                  return (
                                                    <div
                                                      key={dayItem.dayNum}
                                                      className={`${bStyle.bgLight} border ${bStyle.border} rounded ${
                                                        isUltraDense ? "px-0.5 py-0.1" : isDense ? "px-0.8 py-0.2" : "px-1 py-0.5"
                                                      } flex flex-col gap-0.2 min-w-0 overflow-hidden`}
                                                    >
                                                      <div className={`flex items-center justify-between gap-0.5 w-full ${
                                                        isUltraDense ? "text-[4.5px]" : isDense ? "text-[5px] sm:text-[5.5px]" : "text-[6px] sm:text-[6.5px]"
                                                      }`}>
                                                        <div className="flex items-center gap-0.5 min-w-0 truncate">
                                                          <span className={`${bStyle.bg} text-white font-black ${
                                                            isUltraDense ? "text-[4.5px] px-0.5" : isDense ? "text-[5px] px-0.8" : "text-[5.5px] sm:text-[6px] px-1"
                                                          } py-0.1 rounded font-mono shrink-0 leading-none shadow-2xs`}>
                                                            DAY {dayItem.dayNum}
                                                          </span>
                                                          <span className="font-bold text-slate-900 font-mono truncate leading-none">
                                                            {dayItem.dateStr}
                                                          </span>
                                                        </div>
                                                        {dayItem.subject && (
                                                          <span className={`${
                                                            isUltraDense ? "text-[4px]" : "text-[5px] sm:text-[5.5px]"
                                                          } font-black text-slate-700 font-sans truncate max-w-[45%] text-right leading-none bg-white/80 px-0.5 py-0.1 rounded border border-slate-200`}>
                                                            {dayItem.subject}
                                                          </span>
                                                        )}
                                                      </div>

                                                      {!hasAny ? (
                                                        <div className="py-0.1">
                                                          <span className={`text-slate-400 font-medium italic ${
                                                            isUltraDense ? "text-[4.5px]" : "text-[5.5px] sm:text-[6px]"
                                                          }`}>
                                                            {lang === "ml" ? "ഒഴിഞ്ഞ ബെഞ്ച്" : "Vacant Bench"}
                                                          </span>
                                                        </div>
                                                      ) : (
                                                        <div className={`grid ${gridCols} gap-x-0.5 gap-y-0.2 w-full`}>
                                                          {dayItem.seats.map((seat, sIdx) => (
                                                            <div
                                                              key={sIdx}
                                                              className={`flex items-center justify-between gap-0.5 ${
                                                                isUltraDense ? "px-0.5 py-0.1" : "px-0.8 py-0.2"
                                                              } rounded border min-w-0 leading-tight ${
                                                                seat.isVacant
                                                                  ? "bg-slate-50/90 border-dashed border-slate-300 text-slate-400"
                                                                  : "bg-white border-slate-300 shadow-2xs text-slate-900"
                                                              }`}
                                                            >
                                                              <div className="flex items-center gap-0.5 min-w-0 truncate">
                                                                <span
                                                                  className={`font-mono font-black ${
                                                                    isUltraDense ? "px-0.5 py-0.1 text-[4.5px]" : "px-0.8 py-0.1 text-[5px] sm:text-[5.5px]"
                                                                  } rounded shrink-0 leading-none ${
                                                                    seat.isVacant ? "bg-slate-200 text-slate-600" : `${bStyle.activeBadge} text-white`
                                                                  }`}
                                                                >
                                                                  {seat.seatLetter}
                                                                </span>
                                                                {seat.isVacant ? (
                                                                  <span className={`italic text-slate-400 ${
                                                                    isUltraDense ? "text-[4.5px]" : "text-[5px] sm:text-[5.5px]"
                                                                  } truncate font-mono`}>
                                                                    {lang === "ml" ? "ഒഴിഞ്ഞത്" : "Vacant"}
                                                                  </span>
                                                                ) : (
                                                                  <span className={`font-bold text-slate-950 ${
                                                                    isUltraDense ? "text-[5px]" : "text-[5.5px] sm:text-[6px]"
                                                                  } truncate font-sans`}>
                                                                    {seat.adm ? `${seat.adm}: ` : ""}{seat.name}
                                                                  </span>
                                                                )}
                                                              </div>
                                                              {!seat.isVacant && (
                                                                <span className={`font-black text-slate-700 bg-slate-100 border border-slate-200 ${
                                                                  isUltraDense ? "px-0.5 py-0.1 text-[4px]" : "px-0.8 py-0.1 text-[4.5px] sm:text-[5px]"
                                                                } rounded shrink-0 font-mono leading-none`}>
                                                                  {seat.cl}{seat.div ? `-${seat.div}` : ""}
                                                                </span>
                                                              )}
                                                            </div>
                                                          ))}
                                                        </div>
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            );
                                          })() : (
                                            <>
                                              {/* SHIFT 1 */}
                                              {renderShiftRoster("S1", "bg-emerald-700", "border-emerald-200", "bg-emerald-50/80", "bg-emerald-800", card.shift1)}

                                              {/* SHIFT 2 */}
                                              {(shiftsCount >= 2 || hasStudents(card.shift2)) && (
                                                renderShiftRoster("S2", "bg-purple-700", "border-purple-200", "bg-purple-50/80", "bg-purple-800", card.shift2)
                                              )}

                                              {/* SHIFT 3 */}
                                              {(shiftsCount >= 3 || hasStudents(card.shift3)) && (
                                                renderShiftRoster("S3", "bg-blue-700", "border-blue-200", "bg-blue-50/80", "bg-blue-800", card.shift3)
                                              )}
                                            </>
                                          )}
                                        </div>
                                      </div>

                                      {/* Footer */}
                                      <div className="flex items-center justify-between border-t border-slate-200 pt-0.5 text-[5px] sm:text-[5.5px] text-slate-400 font-mono px-0.5 shrink-0">
                                        <span>{madrasaPlace || "—"}</span>
                                        <span className="text-slate-500 font-bold uppercase tracking-wider">BENCH MASTER STICKER</span>
                                        <span>{card.benchCapacity ? `${card.benchCapacity} SEATS` : ""}</span>
                                      </div>
                                    </div>
                                  );
                                }

                                const sCard = card as any;

                                if (sCard.isSeatMultiDay && sCard.seatSchedule) {
                                  const isUltraCompact = labelHeight < 3.8;
                                  const isCompact = labelHeight <= 5.0;

                                  return (
                                    <div
                                      key={cardIdx}
                                      style={{
                                        width: `${labelWidth}cm`,
                                        height: `${labelHeight}cm`,
                                        padding: isUltraCompact ? "0.06cm 0.08cm" : isCompact ? "0.08cm 0.12cm" : "0.14cm",
                                        boxSizing: "border-box",
                                        border: stickerBorderStyle === "none"
                                          ? "none"
                                          : stickerBorderStyle === "solid"
                                          ? "1.5px solid #0f172a"
                                          : "1.5px dashed #0f172a",
                                        position: "relative",
                                        overflow: "hidden",
                                      }}
                                      className="label-print-card bg-white flex flex-col justify-between rounded-xs shadow-2xs"
                                    >
                                      {/* Header */}
                                      <div className="flex items-center justify-between border-b-2 border-slate-900 pb-0.5 shrink-0 px-0.5 text-slate-900">
                                        <div className="flex items-center gap-1 min-w-0">
                                          <span className={`${isUltraCompact ? "text-[6.5px]" : "text-[7.5px]"} font-black tracking-tight text-slate-900 leading-none uppercase font-display truncate`}>
                                            {madrasaName}
                                          </span>
                                          <span className="text-[6.5px] font-black text-slate-800 bg-slate-100 border border-slate-300 px-1 py-0.2 rounded font-mono truncate">
                                            🏛️ {sCard.hallName}
                                          </span>
                                        </div>
                                        <div className="text-[7.5px] font-black bg-slate-900 text-white px-1.5 py-0.2 rounded font-mono shrink-0 shadow-2xs">
                                          BENCH #{sCard.benchNo} • SEAT {sCard.seatLetter}
                                        </div>
                                      </div>

                                      {/* Body: Multi-Day Schedule Roster per seat */}
                                      <div className="flex-1 my-0.5 overflow-hidden flex flex-col justify-around gap-0.5">
                                        {sCard.seatSchedule.map((dayItem: any) => {
                                          const hasS1 = !!dayItem.s1;
                                          const hasS2 = !!dayItem.s2;
                                          const hasS3 = !!dayItem.s3;

                                          return (
                                            <div key={dayItem.dayNum} className="bg-slate-50/90 border border-slate-300 rounded px-1 py-0.5 flex flex-col gap-0.2 leading-tight">
                                              {/* Day & Date Row */}
                                              <div className="flex items-center justify-between text-[5.5px] sm:text-[6px] font-mono border-b border-slate-200 pb-0.2">
                                                <span className="font-black text-slate-900 bg-slate-200 px-1 py-0.1 rounded">
                                                  DAY {dayItem.dayNum}
                                                </span>
                                                <span className="font-bold text-slate-700">{formatDateShort(dayItem.dateStr)}</span>
                                              </div>

                                              {/* Candidates for Shift 1 / Shift 2 / Shift 3 */}
                                              <div className="flex flex-col gap-0.2">
                                                {hasS1 && (
                                                  <div className="flex items-center gap-1 text-[6px] sm:text-[6.5px] min-w-0 truncate">
                                                    <span className="bg-emerald-700 text-white font-black text-[5px] px-1 py-0.1 rounded font-mono shrink-0">
                                                      S1
                                                    </span>
                                                    <span className="font-extrabold text-slate-950 truncate">
                                                      {dayItem.s1.adm ? `${dayItem.s1.adm}: ` : ""}{dayItem.s1.name}
                                                    </span>
                                                    {dayItem.s1.subject && (
                                                      <span className="text-[5px] text-slate-600 font-bold truncate max-w-[30%]">
                                                        • {dayItem.s1.subject}
                                                      </span>
                                                    )}
                                                    <span className="font-black text-slate-700 bg-emerald-100 px-0.8 py-0.1 rounded text-[5px] font-mono shrink-0 ml-auto">
                                                      {dayItem.s1.cl}{dayItem.s1.div ? `-${dayItem.s1.div}` : ""}
                                                    </span>
                                                  </div>
                                                )}

                                                {hasS2 && (
                                                  <div className="flex items-center gap-1 text-[6px] sm:text-[6.5px] min-w-0 truncate">
                                                    <span className="bg-purple-700 text-white font-black text-[5px] px-1 py-0.1 rounded font-mono shrink-0">
                                                      S2
                                                    </span>
                                                    <span className="font-extrabold text-slate-950 truncate">
                                                      {dayItem.s2.adm ? `${dayItem.s2.adm}: ` : ""}{dayItem.s2.name}
                                                    </span>
                                                    {dayItem.s2.subject && (
                                                      <span className="text-[5px] text-slate-600 font-bold truncate max-w-[30%]">
                                                        • {dayItem.s2.subject}
                                                      </span>
                                                    )}
                                                    <span className="font-black text-slate-700 bg-purple-100 px-0.8 py-0.1 rounded text-[5px] font-mono shrink-0 ml-auto">
                                                      {dayItem.s2.cl}{dayItem.s2.div ? `-${dayItem.s2.div}` : ""}
                                                    </span>
                                                  </div>
                                                )}

                                                {hasS3 && (
                                                  <div className="flex items-center gap-1 text-[6px] sm:text-[6.5px] min-w-0 truncate">
                                                    <span className="bg-blue-700 text-white font-black text-[5px] px-1 py-0.1 rounded font-mono shrink-0">
                                                      S3
                                                    </span>
                                                    <span className="font-extrabold text-slate-950 truncate">
                                                      {dayItem.s3.adm ? `${dayItem.s3.adm}: ` : ""}{dayItem.s3.name}
                                                    </span>
                                                    {dayItem.s3.subject && (
                                                      <span className="text-[5px] text-slate-600 font-bold truncate max-w-[30%]">
                                                        • {dayItem.s3.subject}
                                                      </span>
                                                    )}
                                                    <span className="font-black text-slate-700 bg-blue-100 px-0.8 py-0.1 rounded text-[5px] font-mono shrink-0 ml-auto">
                                                      {dayItem.s3.cl}{dayItem.s3.div ? `-${dayItem.s3.div}` : ""}
                                                    </span>
                                                  </div>
                                                )}

                                                {!hasS1 && !hasS2 && !hasS3 && (
                                                  <span className="text-[5.5px] text-slate-400 italic text-center">
                                                    {lang === "ml" ? "ഈ ദിവസം പരീക്ഷയില്ല (Vacant)" : "Vacant Seat"}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      {/* Footer */}
                                      <div className="flex items-center justify-between border-t border-slate-200 pt-0.5 text-[5px] sm:text-[5.5px] text-slate-500 font-mono px-0.5 shrink-0">
                                        <span>{madrasaPlace || "—"}</span>
                                        <span className="text-slate-700 font-black uppercase tracking-wider">SEAT {sCard.seatLetter} DESK STICKER</span>
                                        <span>{sCard.hallName}</span>
                                      </div>
                                    </div>
                                  );
                                }

                                const timetableList = getTimetableForClass(sCard.sClass);
                                const hasManySubjects = showExamTimetableOnLabel && timetableList.length > 4;

                                return (
                                  <div
                                    key={cardIdx}
                                    style={{
                                      width: `${labelWidth}cm`,
                                      height: `${labelHeight}cm`,
                                      padding: isUltraCompact ? "0.08cm 0.12cm" : (isCompact && hasManySubjects) ? "0.1cm 0.14cm" : isCompact ? "0.15cm" : "0.22cm",
                                      boxSizing: "border-box",
                                      border: stickerBorderStyle === "none"
                                        ? "none"
                                        : stickerBorderStyle === "solid"
                                        ? "1px solid #cbd5e1"
                                        : "1px dashed #cbd5e1",
                                      position: "relative",
                                      overflow: "hidden",
                                    }}
                                    className="label-print-card bg-white flex flex-col justify-between rounded-xs"
                                  >
                                    {/* Official Madrasa Identity Header */}
                                    <div className="flex flex-col items-center border-b border-dashed border-slate-300 pb-0.5 mb-0.5 shrink-0">
                                      <div className={`${isUltraCompact || (isCompact && hasManySubjects) ? "text-[7px] line-clamp-1" : isCompact ? "text-[8.5px] line-clamp-2" : "text-[9.5px] line-clamp-2"} font-black tracking-tight text-slate-800 leading-tight uppercase text-center font-display break-words max-w-full`}>
                                        {madrasaName}
                                      </div>
                                      {!(isUltraCompact && hasManySubjects) && (
                                        <div className="flex justify-between w-full text-[5.5px] text-slate-500 font-mono leading-none mt-0.5 px-0.5">
                                          <span>Reg: {madrasaRegNo || "—"}</span>
                                          <span>{madrasaPlace || "—"}</span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Roll No & Class Pill - Scaled 5x Visual Prominence */}
                                    {showAdmissionNumberInPrint ? (
                                      <div className={`flex items-center justify-between border-b-2 border-slate-900 ${isUltraCompact || hasManySubjects ? "py-0.5" : "py-1"} mb-1 bg-slate-100/90 px-1.5 rounded-md border border-slate-300 shrink-0`}>
                                        <span className={`font-mono ${isUltraCompact || hasManySubjects ? "text-[9px]" : "text-xs sm:text-sm"} font-bold text-slate-600`}>
                                          ROLL: <strong className={`text-slate-950 ${isUltraCompact || hasManySubjects ? "text-xs" : "text-sm sm:text-base"} font-black`}>{sCard.sAdm}</strong>
                                        </span>
                                        <span className={`${isUltraCompact || hasManySubjects ? "text-xs px-2 py-0.5" : "text-sm sm:text-base font-black px-3 py-0.5"} bg-slate-950 text-white rounded-md uppercase tracking-wide shadow-xs`}>
                                          {sCard.sClass} - {sCard.sDiv}
                                        </span>
                                      </div>
                                    ) : (
                                      <div className={`flex items-center justify-center border-b-2 border-slate-900 ${isUltraCompact || hasManySubjects ? "py-0.5" : "py-1"} mb-1 bg-slate-100/90 px-1.5 rounded-md border border-slate-300 shrink-0`}>
                                        <span className={`${isUltraCompact || hasManySubjects ? "text-xs px-2 py-0.5" : "text-sm sm:text-base font-black px-3 py-0.5"} bg-slate-950 text-white rounded-md uppercase tracking-wide shadow-xs`}>
                                          {sCard.sClass} - {sCard.sDiv}
                                        </span>
                                      </div>
                                    )}

                                    {/* Student Name Box - Scaled Up to 10x Prominence */}
                                    <div className={`my-auto ${isUltraCompact || (isCompact && hasManySubjects) ? "py-0.5 min-h-[22px]" : isCompact ? "py-1 min-h-[34px]" : "py-1.5 min-h-[46px]"} bg-emerald-50/80 px-2 rounded-lg border-2 border-slate-900 text-center flex flex-col justify-center shadow-2xs`}>
                                      <div className={`font-display font-black ${isUltraCompact || (isCompact && hasManySubjects) ? "text-sm sm:text-base line-clamp-1" : isCompact ? "text-lg sm:text-xl line-clamp-2" : "text-xl sm:text-2xl md:text-3xl line-clamp-2"} text-slate-950 leading-tight tracking-tight break-words drop-shadow-2xs`}>
                                        {sCard.sName}
                                      </div>
                                      {showArabicNameOnLabel && sCard.sArabic && !(isCompact && timetableList.length > 6) && (
                                        <div className={`text-center text-emerald-950 font-black ${isUltraCompact || hasManySubjects ? "text-[10px]" : isCompact ? "text-sm" : "text-base"} mt-0.5 font-serif leading-tight`} dir="rtl">
                                          {sCard.sArabic}
                                        </div>
                                      )}
                                    </div>

                                    {/* Hall & Seat Indicator */}
                                    <div className="flex justify-between items-center text-[8px] sm:text-[9px] text-slate-600 border-t border-slate-200 pt-0.5 mt-0.5 shrink-0">
                                      <span className="font-bold break-words line-clamp-1 max-w-[130px] text-slate-800">🏛️ {sCard.hallName}</span>
                                      <span className="font-black text-slate-950 font-mono bg-slate-100 px-1.5 py-0.2 rounded border border-slate-300 text-[8.5px] sm:text-[9.5px]">🪑 {sCard.seatNo}</span>
                                    </div>

                                    {/* Exam Timetable Schedule - Supports 6, 7, 8+ subjects cleanly */}
                                    {showExamTimetableOnLabel && timetableList.length > 0 && (
                                      <div className="border-t border-slate-200 pt-0.5 mt-0.5 shrink-0">
                                        <div className="text-[5px] font-black uppercase text-slate-500 flex justify-between tracking-tight mb-0.2">
                                          <span>EXAM TIMETABLE ({timetableList.length})</span>
                                          <span className="text-emerald-800 font-bold">{sCard.sClass}</span>
                                        </div>
                                        <div className={`grid grid-cols-2 gap-x-1 gap-y-0.2 ${timetableList.length > 6 ? "text-[5px]" : "text-[5.5px]"}`}>
                                          {timetableList.slice(0, 10).map((tt, tIdx) => (
                                            <div key={tIdx} className="flex justify-between items-center bg-slate-50 px-1 py-0.1 rounded border border-slate-200 font-mono leading-tight">
                                              <span className="font-bold text-slate-600 shrink-0 mr-0.5">
                                                {formatDateShort(tt.dateStr)}
                                              </span>
                                              <span className="font-bold text-emerald-900 leading-tight text-right truncate">
                                                {tt.subject}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ));
                        })()}
                      </div>
                    )}

                    {/* OPTION: STUDENT HALL TICKETS (BULK 4 PER A4 PAGE) */}
                    {curTarget === "hallTickets" && (
                      <div className="p-4 bg-white min-h-[29.1cm]">
                        {(() => {
                          const ticketStudents: { sName: string; sAdm: string; sClass: string; sDiv: string; sGender: string; sArabic?: string; sPhone?: string; hallName: string; seatNo: string; shift: string }[] = [];

                          activePrintAllocations.forEach(alloc => {
                            if (selectedPrintHall !== "All" && alloc.hallId !== selectedPrintHall) return;
                            alloc.benches.forEach((row, bIdx) => {
                              row.forEach((seat, sIdx) => {
                                if (seat.studentId) {
                                  const stObj = students.find(st => st.id === seat.studentId);
                                  if (selectedPrintClass !== "All" && seat.studentClass !== selectedPrintClass) return;
                                  if (selectedPrintDivision !== "All" && (seat.studentDivision || "A").trim().toUpperCase() !== String(selectedPrintDivision).trim().toUpperCase()) return;

                                  ticketStudents.push({
                                    sName: seat.studentName || "",
                                    sAdm: seat.studentAdmissionNo || "",
                                    sClass: seat.studentClass || "",
                                    sDiv: seat.studentDivision || "",
                                    sGender: seat.studentGender || "",
                                    sArabic: "",
                                    sPhone: stObj?.phone || "",
                                    hallName: alloc.hallName,
                                    seatNo: `Bench ${bIdx + 1}, Seat ${sIdx + 1}`,
                                    shift: alloc.shift || "Shift 1",
                                  });
                                }
                              });
                            });
                          });

                          if (ticketStudents.length === 0) {
                            return (
                              <div className="text-center py-24 text-slate-400 font-mono text-sm">
                                No students allocated matching the selected filters. Please ensure seating plan is generated.
                              </div>
                            );
                          }

                          // Sort Hall Tickets naturally by class, division, and numeric roll number
                          ticketStudents.sort((a, b) => {
                            const classDiff = classesList.indexOf(a.sClass) - classesList.indexOf(b.sClass);
                            if (classDiff !== 0) return classDiff;
                            const divDiff = (a.sDiv || "A").localeCompare(b.sDiv || "A");
                            if (divDiff !== 0) return divDiff;
                            return compareRollNumbers(a.sAdm, b.sAdm);
                          });

                          if (hallTicketLayout === "2_per_sheet") {
                            // Chunk into pairs of 2 tickets per A4 page (Landscape side-by-side)
                            const ticketPairs: (typeof ticketStudents)[] = [];
                            for (let i = 0; i < ticketStudents.length; i += 2) {
                              ticketPairs.push(ticketStudents.slice(i, i + 2));
                            }

                            return (
                              <div className="space-y-6">
                                {ticketPairs.map((pair, pIdx) => (
                                  <div
                                    key={pIdx}
                                    className="page-break-after bg-white flex flex-row items-stretch justify-between"
                                    style={{
                                      width: "100%",
                                      minHeight: "19.5cm",
                                      maxHeight: "20.5cm",
                                      boxSizing: "border-box",
                                      pageBreakAfter: "always",
                                      breakAfter: "page",
                                    }}
                                  >
                                    {pair.map((st, sIdx) => {
                                      const classSubjects = getTimetableForClass(st.sClass);
                                      return (
                                        <React.Fragment key={st.sAdm + sIdx}>
                                          <div
                                            className="border-3 border-slate-900 rounded-2xl p-3 sm:p-3.5 bg-white flex flex-col justify-between relative overflow-hidden flex-1 shadow-2xs"
                                            style={{
                                              width: pair.length === 1 ? "49.5%" : undefined,
                                              minHeight: "19.2cm",
                                              maxHeight: "20.2cm",
                                              boxSizing: "border-box",
                                            }}
                                          >
                                            <div>
                                              {/* Madrasa Top Identity */}
                                              <div className="text-center border-b-2 border-slate-900 pb-1.5 mb-2">
                                                <div className="text-sm sm:text-base font-black tracking-tight text-slate-900 uppercase font-display leading-tight truncate">
                                                  {madrasaName}
                                                </div>
                                                <div className="flex justify-between items-center text-[9px] text-slate-600 font-mono px-1 mt-0.5">
                                                  <span className="truncate max-w-[95px]">Reg: {madrasaRegNo}</span>
                                                  <span className="bg-slate-900 text-white font-black text-[8.5px] uppercase px-2 py-0.5 rounded-full tracking-wider shrink-0">
                                                    HALL TICKET
                                                  </span>
                                                  <span className="truncate max-w-[95px] text-right">{madrasaPlace}</span>
                                                </div>
                                              </div>

                                              {/* Student Details & Seat Info Row */}
                                              <div className="grid grid-cols-12 gap-1.5 mb-2">
                                                {/* Student Info Box */}
                                                <div className="col-span-7 bg-emerald-50/70 border border-emerald-300 rounded-xl p-1.5 flex justify-between items-center">
                                                  <div className="truncate pr-1.5 min-w-0">
                                                    <div className="text-[8.5px] font-bold text-slate-500 uppercase font-mono">Student Name</div>
                                                    <div className="text-xs sm:text-sm font-black text-slate-900 font-display leading-tight truncate">
                                                      {st.sName}
                                                    </div>
                                                    {showArabicNameOnLabel && st.sArabic && (
                                                      <div className="text-[11px] font-bold text-emerald-900 font-serif leading-none mt-0.5 truncate" dir="rtl">
                                                        {st.sArabic}
                                                      </div>
                                                    )}
                                                  </div>
                                                  <div className="text-right shrink-0">
                                                    <span className="text-[10px] font-black bg-slate-900 text-white px-1.5 py-0.5 rounded inline-block font-mono">
                                                      Roll: {st.sAdm}
                                                    </span>
                                                    <div className="text-[9.5px] font-bold text-emerald-900 mt-0.5 font-mono">
                                                      {st.sClass} ({st.sDiv})
                                                    </div>
                                                  </div>
                                                </div>

                                                {/* Hall & Seat Allocation Box */}
                                                <div className="col-span-5 bg-slate-50 border border-slate-300 rounded-xl p-1.5 flex items-center justify-around text-center">
                                                  <div className="min-w-0">
                                                    <div className="text-[8.5px] font-bold text-slate-500 uppercase">Hall</div>
                                                    <div className="text-[11px] sm:text-xs font-black text-slate-900 leading-tight truncate max-w-[75px]">
                                                      {st.hallName}
                                                    </div>
                                                  </div>
                                                  <div className="border-l border-slate-300 pl-1.5 shrink-0">
                                                    <div className="text-[8.5px] font-bold text-emerald-800 uppercase">Bench & Seat</div>
                                                    <div className="text-xs font-black text-emerald-950 font-mono">
                                                      {st.seatNo.replace("Bench ", "B").replace("Seat ", "S")}
                                                    </div>
                                                  </div>
                                                </div>
                                              </div>

                                              {/* Timetable & Attendance Register Table */}
                                              {showExamTimetableOnLabel && (
                                                <div className="border border-slate-900 rounded-lg overflow-hidden mb-2">
                                                  <table className="w-full text-left border-collapse text-[9.5px]">
                                                    <thead>
                                                      <tr className="bg-slate-900 text-white text-[8.5px] uppercase">
                                                        <th className="p-1 border-r border-slate-700 w-6 text-center">#</th>
                                                        <th className="p-1 border-r border-slate-700 w-20">Date / Day</th>
                                                        <th className="p-1 border-r border-slate-700">Subject</th>
                                                        <th className="p-1 w-20 text-center">Sign</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-300">
                                                      {classSubjects.length === 0 ? (
                                                        <tr>
                                                          <td colSpan={4} className="text-center py-1 text-slate-400 text-[9.5px]">
                                                            Standard Exam Schedule
                                                          </td>
                                                        </tr>
                                                      ) : (
                                                        (() => {
                                                          const isDense = classSubjects.length > 5;
                                                          const isUltraDense = classSubjects.length > 7;
                                                          return classSubjects.map((sub, subIdx) => (
                                                            <tr key={subIdx} className="bg-white">
                                                              <td className={`${isUltraDense ? "p-0.2 text-[8px]" : isDense ? "p-0.5 text-[8.5px]" : "p-0.5 text-[9px]"} border-r border-slate-300 text-center font-mono font-bold text-slate-700`}>
                                                                {subIdx + 1}
                                                              </td>
                                                              <td className={`${isUltraDense ? "p-0.2 text-[8px]" : isDense ? "p-0.5 text-[8.5px]" : "p-0.5 text-[9px]"} border-r border-slate-300 font-mono font-bold text-slate-800`}>
                                                                {formatToDdMmmYyyy(sub.dateStr)}
                                                              </td>
                                                              <td className={`${isUltraDense ? "p-0.2 text-[8px]" : isDense ? "p-0.5 text-[8.5px]" : "p-0.5 text-[9px]"} border-r border-slate-300 font-bold text-slate-900 truncate max-w-[125px]`}>
                                                                {sub.subject}
                                                              </td>
                                                              <td className={`${isUltraDense ? "p-0.2 h-3" : isDense ? "p-0.5 h-3.5" : "p-0.5 h-4"} text-center`}>
                                                                <div className="w-12 border-b border-dashed border-slate-400 mx-auto mt-1"></div>
                                                              </td>
                                                            </tr>
                                                          ));
                                                        })()
                                                      )}
                                                    </tbody>
                                                  </table>
                                                </div>
                                              )}

                                              {/* Compact Instructions */}
                                              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[8.5px] text-slate-600 mb-1 leading-snug">
                                                <span className="font-bold text-slate-800 mr-1">നിർദ്ദേശങ്ങൾ:</span>
                                                <span>ഹാൾ ടിക്കറ്റും ആവശ്യമായ എഴുത്തുപകരണങ്ങളും നിർബന്ധമായും കൊണ്ടുവരിക. പരീക്ഷാ ഹാളിൽ അച്ചടക്കം പാലിക്കുക.</span>
                                              </div>
                                            </div>

                                            {/* Signatures & Seal */}
                                            <div className="border-t border-slate-800 pt-1.5 mt-1">
                                              <div className="grid grid-cols-3 gap-1.5 text-center text-[7.5px] sm:text-[8px] font-bold text-slate-700 leading-tight">
                                                <div className="flex flex-col items-center justify-end">
                                                  <div className="w-16 sm:w-20 border-b border-slate-700 mb-1 mx-auto h-3.5"></div>
                                                  <span>Candidate</span>
                                                </div>
                                                <div className="flex flex-col items-center justify-end">
                                                  <div className="w-16 sm:w-20 border-b border-slate-700 mb-1 mx-auto h-3.5"></div>
                                                  <span className="break-words">{classSignatureLabel}</span>
                                                </div>
                                                <div className="flex flex-col items-center justify-end">
                                                  <div className="w-16 sm:w-20 border-b border-slate-700 mb-1 mx-auto h-3.5"></div>
                                                  <span className="break-words">{headSignatureLabel}</span>
                                                </div>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Scissor Cut Line between the 2 side-by-side tickets (Vertical divider) */}
                                          {sIdx === 0 && pair.length > 1 && (
                                            <div className="mx-2 flex flex-col items-center justify-center border-r-2 border-dashed border-slate-400 relative shrink-0">
                                              <span
                                                className="bg-white px-2 py-1 text-[8.5px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1 shadow-2xs border border-slate-200 rounded"
                                                style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                                              >
                                                ✂️ CUT HERE / ഇവിടെ മുറിക്കുക ✂️
                                              </span>
                                            </div>
                                          )}
                                        </React.Fragment>
                                      );
                                    })}
                                  </div>
                                ))}
                              </div>
                            );
                          }

                          // 1 Ticket per sheet (Full Page)
                          return (
                            <div className="space-y-6">
                              {ticketStudents.map((st, idx) => {
                                return (
                                  <div
                                    key={idx}
                                    className="border-4 border-slate-900 rounded-3xl p-8 bg-white flex flex-col justify-between shadow-sm page-break-after relative overflow-hidden"
                                    style={{ minHeight: "26cm", boxSizing: "border-box" }}
                                  >
                                    {/* Top Madrasa Identity Header */}
                                    <div>
                                      <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
                                        <div className="text-2xl font-black tracking-tight text-slate-900 uppercase font-display leading-tight">
                                          {madrasaName}
                                        </div>
                                        <div className="flex justify-between text-xs text-slate-600 font-mono mt-1 px-4">
                                          <span>Reg No: {madrasaRegNo}</span>
                                          <span>{madrasaPlace}</span>
                                        </div>
                                        <div className="mt-3 inline-block bg-slate-900 text-white text-xs font-black uppercase tracking-widest px-6 py-1.5 rounded-full">
                                          EXAMINATION HALL TICKET
                                        </div>
                                      </div>

                                      {/* Student Details Big Card */}
                                      <div className="bg-emerald-50/60 border-2 border-emerald-300/80 rounded-2xl p-4 mb-4">
                                        <div className="flex justify-between items-start">
                                          <div className="flex-1 pr-4">
                                            <div className="text-3xs font-bold text-slate-500 uppercase tracking-wider font-mono">Student Name</div>
                                            <div className="text-xl font-black text-slate-900 font-display leading-tight mt-0.5">{st.sName}</div>
                                            {showArabicNameOnLabel && st.sArabic && (
                                              <div className="text-base font-bold text-emerald-900 mt-0.5 font-serif" dir="rtl">
                                                {st.sArabic}
                                              </div>
                                            )}
                                          </div>
                                          <div className="text-right shrink-0">
                                            <span className="text-xs font-black bg-slate-900 text-white px-3 py-1 rounded-lg inline-block">
                                              Roll No: {st.sAdm}
                                            </span>
                                            <div className="text-xs font-extrabold text-emerald-900 mt-1.5 font-mono bg-white px-2.5 py-0.5 rounded-lg border border-emerald-200">
                                              {st.sClass} (Div {st.sDiv})
                                            </div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Hall & Seat Allocation Details */}
                                      <div className="grid grid-cols-3 gap-3 mb-4 text-center">
                                        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200">
                                          <div className="text-3xs font-bold text-slate-500 uppercase">Examination Hall</div>
                                          <div className="text-base font-black text-slate-900 break-words leading-tight mt-0.5">{st.hallName}</div>
                                        </div>
                                        <div className="bg-emerald-100 p-3 rounded-xl border-2 border-emerald-400">
                                          <div className="text-3xs font-bold text-emerald-800 uppercase">Assigned Bench & Seat</div>
                                          <div className="text-lg font-black text-emerald-950 font-mono mt-0.5">{st.seatNo}</div>
                                        </div>
                                        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200">
                                          <div className="text-3xs font-bold text-slate-500 uppercase">Exam Shift</div>
                                          <div className="text-base font-black text-slate-900 mt-0.5">{st.shift}</div>
                                        </div>
                                      </div>

                                      {/* Official Exam Timetable & Daily Invigilator Signature Register */}
                                      {showExamTimetableOnLabel && (() => {
                                        const classSubjects = getTimetableForClass(st.sClass);
                                        return (
                                          <div className="border-2 border-slate-900 rounded-xl overflow-hidden mb-4">
                                            <div className="bg-slate-900 text-white text-[11px] font-bold py-1.5 px-3 flex justify-between items-center uppercase tracking-wider">
                                              <span>{lang === "ml" ? "പരീക്ഷാ ടൈംടേബിൾ & ഒപ്പ്" : "EXAM TIMETABLE & SIGNATURE REGISTER"}</span>
                                              <span className="font-mono text-emerald-300 text-3xs">{st.sClass}</span>
                                            </div>
                                            <table className="w-full text-left border-collapse text-xs">
                                              <thead>
                                                <tr className="bg-slate-100 border-b border-slate-300 text-[10px] font-bold text-slate-700 uppercase">
                                                  <th className="p-1.5 border-r border-slate-300 w-12 text-center">Sl No</th>
                                                  <th className="p-1.5 border-r border-slate-300 w-28">Date / Day</th>
                                                  <th className="p-1.5 border-r border-slate-300">Subject</th>
                                                  <th className="p-1.5 w-32 text-center">Signature</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-300">
                                                {classSubjects.length === 0 ? (
                                                  <tr>
                                                    <td colSpan={4} className="text-center py-2 text-slate-400 text-xs">
                                                      No subjects scheduled for this class.
                                                    </td>
                                                  </tr>
                                                ) : (
                                                  classSubjects.map((sub, sIdx) => (
                                                    <tr key={sIdx} className="bg-white">
                                                      <td className="p-1.5 border-r border-slate-300 text-center font-mono font-bold text-slate-800 text-xs">
                                                        {sIdx + 1}
                                                      </td>
                                                      <td className="p-1.5 border-r border-slate-300 font-mono font-bold text-slate-700 text-xs">
                                                        {formatToDdMmmYyyy(sub.dateStr)}
                                                      </td>
                                                      <td className="p-1.5 border-r border-slate-300 font-black text-slate-900 text-xs">
                                                        {sub.subject}
                                                      </td>
                                                      <td className="p-1.5 text-center h-8">
                                                        <div className="w-20 border-b border-dashed border-slate-400 mx-auto mt-3"></div>
                                                      </td>
                                                    </tr>
                                                  ))
                                                )}
                                              </tbody>
                                            </table>
                                          </div>
                                        );
                                      })()}

                                      {/* Instructions & Guidelines Box (Editable by User) */}
                                      <div className="border border-slate-300 rounded-xl p-3.5 bg-slate-50 text-slate-800 space-y-1 text-xs mb-4">
                                        <div className="font-extrabold text-slate-900 text-xs uppercase tracking-wider mb-1 flex items-center justify-between">
                                          <span className="flex items-center gap-1.5">
                                            <span>{lang === "ml" ? "പരീക്ഷാ നിർദ്ദേശങ്ങൾ / Important Instructions:" : "Important Instructions & Guidelines:"}</span>
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setInstructionTextDraft(hallTicketInstructions.join("\n"));
                                              setShowInstructionsModal(true);
                                            }}
                                            className="no-print text-[10px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2 py-0.5 rounded-lg border border-emerald-300/80 transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                            title={lang === "ml" ? "നിർദ്ദേശങ്ങൾ മാറ്റിയെഴുതുക" : "Edit Instructions"}
                                          >
                                            <Edit className="w-2.5 h-2.5 text-emerald-700" />
                                            <span>{lang === "ml" ? "നിർദ്ദേശങ്ങൾ മാറ്റുക" : "Edit Instructions"}</span>
                                          </button>
                                        </div>
                                        <div className="space-y-1 text-xs text-slate-700 leading-relaxed">
                                          {hallTicketInstructions.map((inst, iIdx) => (
                                            <p key={iIdx} className="flex items-start gap-1">
                                              <span>{inst}</span>
                                            </p>
                                          ))}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Signatures & Endorsement Footer */}
                                    <div className="border-t-2 border-slate-900 pt-5 mt-4">
                                      <div className="grid grid-cols-3 text-center text-xs font-bold text-slate-800">
                                        <div className="flex flex-col items-center justify-end">
                                          <div className="w-36 border-b-2 border-slate-800 mb-2 h-8"></div>
                                          <span>Candidate's Signature</span>
                                        </div>
                                        <div className="flex flex-col items-center justify-end">
                                          <div className="w-36 border-b-2 border-slate-800 mb-2 h-8"></div>
                                          <span>{classSignatureLabel}</span>
                                        </div>
                                        <div className="flex flex-col items-center justify-end">
                                          <div className="w-36 border-b-2 border-slate-800 mb-2 h-8"></div>
                                          <span>{headSignatureLabel}</span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* OPTION 2: DOOR NOTICE */}
                    {curTarget === "doorNotice" && (
                      <div className="p-8 space-y-8 bg-white min-h-[29.1cm]">
                        {activePrintAllocations
                          .filter(alloc => selectedPrintHall === "All" || alloc.hallId === selectedPrintHall)
                          .map((alloc, aIdx) => {
                            // Collect students assigned to this hall
                            const allocatedStudents: { adm: string; name: string; class: string; div: string; seat: string }[] = [];
                            alloc.benches.forEach((row, bIdx) => {
                              row.forEach((seat, sIdx) => {
                                if (seat.studentId) {
                                  allocatedStudents.push({
                                    adm: seat.studentAdmissionNo || "",
                                    name: seat.studentName || "",
                                    class: seat.studentClass || "",
                                    div: seat.studentDivision || "",
                                    seat: `Bench ${bIdx + 1}, Seat ${sIdx + 1}`
                                  });
                                }
                              });
                            });

                            const isDualCol = doorNotice1PageFit && allocatedStudents.length > 14;
                            const midPoint = Math.ceil(allocatedStudents.length / 2);
                            const leftBatch = isDualCol ? allocatedStudents.slice(0, midPoint) : allocatedStudents;
                            const rightBatch = isDualCol ? allocatedStudents.slice(midPoint) : [];

                            return (
                              <div
                                key={`${alloc.hallId}-${alloc.shift || "all"}-${aIdx}`}
                                className={`border-4 border-slate-900 ${isDualCol ? "p-5 sm:p-6" : "p-8"} rounded-3xl bg-white page-break-after max-h-[28.7cm] flex flex-col justify-between`}
                                style={{ pageBreakAfter: "always", breakAfter: "page", breakInside: "avoid" }}
                              >
                                <div>
                                  <div className={`text-center border-b-2 border-slate-900 ${isDualCol ? "pb-3 mb-3" : "pb-6 mb-6"}`}>
                                    <div className={`${isDualCol ? "text-base sm:text-lg" : "text-lg sm:text-xl"} font-black text-slate-800 font-display tracking-tight uppercase leading-none`}>
                                      {madrasaName}
                                    </div>
                                    <div className="flex justify-between w-full text-xs text-slate-400 font-mono mt-1 px-4">
                                      <span>{madrasaRegNo}</span>
                                      <span>{madrasaPlace}</span>
                                    </div>
                                    <div className={`border-t border-dashed border-slate-200 ${isDualCol ? "my-2" : "my-4"}`}></div>
                                    <h2 className={`${isDualCol ? "text-lg sm:text-xl" : "text-2xl"} font-display font-black tracking-wider text-slate-900`}>
                                      EXAM HALL DOOR NOTICE
                                    </h2>
                                    <div className={`${isDualCol ? "text-2xl sm:text-3xl mt-2" : "text-4xl mt-4"} font-display font-black text-emerald-800 uppercase`}>
                                      {alloc.hallName}
                                    </div>
                                    <div className={`${isDualCol ? "mt-2" : "mt-3"} flex justify-center gap-2 sm:gap-3`}>
                                      <span className="px-3.5 py-1 bg-slate-900 text-white text-xs font-extrabold tracking-widest rounded-full uppercase">
                                        Shift: {alloc.shift || (selectedPrintShift === "All" ? activeShift : selectedPrintShift)}
                                      </span>
                                      <span className="px-3.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-extrabold tracking-widest rounded-full">
                                        Total Seated: {alloc.totalStudents}
                                      </span>
                                    </div>
                                  </div>

                                  <div className={`text-xs sm:text-sm font-mono font-bold text-slate-500 ${isDualCol ? "mb-2" : "mb-4"} flex justify-between items-center`}>
                                    <span>ALLOCATED CANDIDATES SUMMARY LIST:</span>
                                    {isDualCol && (
                                      <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-bold border border-slate-200">
                                        📄 1-Page Fit (2-Column Grid)
                                      </span>
                                    )}
                                  </div>

                                  {allocatedStudents.length === 0 ? (
                                    <div className="text-center py-12 text-slate-400 font-mono text-sm border border-slate-200 border-dashed rounded">
                                      No students assigned to this hall for the active shift.
                                    </div>
                                  ) : isDualCol ? (
                                    /* Dual-Column 1-Page Fit Roster */
                                    <div className="grid grid-cols-2 gap-3 sm:gap-4 items-start">
                                      {/* Left Column Table */}
                                      <table className="w-full text-left border-collapse text-[10.5px]">
                                        <thead>
                                          <tr className="border-b-2 border-slate-900 bg-slate-100 font-extrabold text-slate-800 text-[10px]">
                                            <th className="p-1.5 w-14">Roll No</th>
                                            <th className="p-1.5">Student Name</th>
                                            <th className="p-1.5 w-20">Class</th>
                                            <th className="p-1.5 w-20 text-right">Seat</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                          {leftBatch.map((st, sIdx) => (
                                            <tr key={sIdx} className="font-semibold text-slate-900">
                                              <td className="p-1.5 font-mono font-black text-xs text-slate-900">{st.adm}</td>
                                              <td className="p-1.5 font-display text-xs font-bold text-slate-950 truncate max-w-[130px]">{st.name}</td>
                                              <td className="p-1.5">
                                                <span className="bg-slate-900 text-white px-1.5 py-0.2 rounded text-[9px] font-bold">
                                                  {st.class} - {st.div}
                                                </span>
                                              </td>
                                              <td className="p-1.5 text-right font-mono font-black text-emerald-800 text-xs">
                                                {st.seat.replace("Bench ", "B").replace("Seat ", "S")}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>

                                      {/* Right Column Table */}
                                      <table className="w-full text-left border-collapse text-[10.5px]">
                                        <thead>
                                          <tr className="border-b-2 border-slate-900 bg-slate-100 font-extrabold text-slate-800 text-[10px]">
                                            <th className="p-1.5 w-14">Roll No</th>
                                            <th className="p-1.5">Student Name</th>
                                            <th className="p-1.5 w-20">Class</th>
                                            <th className="p-1.5 w-20 text-right">Seat</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                          {rightBatch.map((st, sIdx) => (
                                            <tr key={sIdx + midPoint} className="font-semibold text-slate-900">
                                              <td className="p-1.5 font-mono font-black text-xs text-slate-900">{st.adm}</td>
                                              <td className="p-1.5 font-display text-xs font-bold text-slate-950 truncate max-w-[130px]">{st.name}</td>
                                              <td className="p-1.5">
                                                <span className="bg-slate-900 text-white px-1.5 py-0.2 rounded text-[9px] font-bold">
                                                  {st.class} - {st.div}
                                                </span>
                                              </td>
                                              <td className="p-1.5 text-right font-mono font-black text-emerald-800 text-xs">
                                                {st.seat.replace("Bench ", "B").replace("Seat ", "S")}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    /* Standard Single Table */
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b-2 border-slate-900 bg-slate-50 font-bold text-slate-700">
                                          <th className="p-3 w-20">Roll No</th>
                                          <th className="p-3">Student Name</th>
                                          <th className="p-3 w-32">Class & Div</th>
                                          <th className="p-3 w-40 text-right">Assigned Bench & Seat</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-200">
                                        {allocatedStudents.map((st, sIdx) => (
                                          <tr key={sIdx} className="font-semibold text-slate-800">
                                            <td className="p-3 font-mono font-bold text-slate-900 text-sm">{st.adm}</td>
                                            <td className="p-3 font-display text-sm font-bold text-slate-900">{st.name}</td>
                                            <td className="p-3">
                                              <span className="bg-slate-800 text-white px-2 py-0.5 rounded-full text-[10px] font-bold">
                                                {st.class} - {st.div}
                                              </span>
                                            </td>
                                            <td className="p-3 text-right font-mono font-bold text-emerald-800 text-sm">{st.seat}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  )}
                                </div>

                                <div className={`${isDualCol ? "mt-4 pt-3" : "mt-12 pt-6"} border-t border-slate-200 text-center text-4xs font-mono text-slate-400 uppercase tracking-widest`}>
                                  SaaS Madrasa Seating Allocator System • Conforming to dynamic spacing rules
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* OPTION: DAILY EXAM HALL DISTRIBUTION & SIGNATURE REGISTER */}
                    {curTarget === "dailyDistribution" && (
                      <div className="p-6 bg-white min-h-[29.1cm] space-y-8">
                        {classesList
                          .filter(cl => selectedPrintClass === "All" || cl === selectedPrintClass)
                          .flatMap(cl => allUniqueDivisions.filter(d => selectedPrintDivision === "All" || d === String(selectedPrintDivision).trim().toUpperCase()).map(d => ({ clLevel: cl, divName: d })))
                          .map(({ clLevel, divName }) => {
                            // Collect students of this class & division allocated in this shift
                            const classDivStudents: { adm: string; name: string; arabic?: string; gender: string; hallName: string; seat: string }[] = [];
                            
                            activePrintAllocations.forEach(alloc => {
                              if (selectedPrintHall !== "All" && alloc.hallId !== selectedPrintHall) return;
                              alloc.benches.forEach((row, bIdx) => {
                                row.forEach((seat, sIdx) => {
                                  if (seat.studentId && seat.studentClass === clLevel && (seat.studentDivision || "A").trim().toUpperCase() === divName) {
                                    classDivStudents.push({
                                      adm: seat.studentAdmissionNo || "",
                                      name: seat.studentName || "",
                                      arabic: "",
                                      gender: seat.studentGender || "Male",
                                      hallName: alloc.hallName,
                                      seat: `B${bIdx + 1}-S${sIdx + 1}`
                                    });
                                  }
                                });
                              });
                            });

                            if (classDivStudents.length === 0) return null;

                            // Sort: Boys first by Roll No, then Girls by Roll No
                            const boys = classDivStudents.filter(s => s.gender === "Male").sort((a, b) => a.adm.localeCompare(b.adm, undefined, { numeric: true }));
                            const girls = classDivStudents.filter(s => s.gender === "Female").sort((a, b) => a.adm.localeCompare(b.adm, undefined, { numeric: true }));
                            const sortedStudents = [...boys, ...girls];

                            const ttList = getTimetableForClass(clLevel);

                            return (
                              <div key={`daily-dist-${clLevel}-${divName}`} className="border-2 border-slate-900 p-6 rounded-2xl bg-white page-break-after">
                                {/* Header */}
                                <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                                  <div className="text-base font-black text-slate-900 font-display uppercase tracking-tight leading-none">{madrasaName}</div>
                                  <div className="flex justify-between w-full text-xs text-slate-500 font-mono mt-1 px-3">
                                    <span>Reg No: {madrasaRegNo}</span>
                                    <span>Place: {madrasaPlace}</span>
                                  </div>
                                  <div className="border-t border-dashed border-slate-300 my-2"></div>
                                  <h2 className="text-base font-display font-black tracking-wider text-slate-900 uppercase">
                                    DAILY EXAM QUESTION PAPER & ANSWER SHEET DISTRIBUTION REGISTER
                                  </h2>
                                  <p className="text-[10px] text-slate-600 font-bold">
                                    ({lang === "ml" ? "ഹാളിൽ വിതരണം ചെയ്യാനും കുട്ടികൾ ഒപ്പിടാനുമുള്ള ക്ലാസ് & ഡിവിഷൻ തിരിച്ച ഡെയിലി ഷീറ്റ്" : "Class & Division-wise distribution checklist & signature sheet for invigilators"})
                                  </p>
                                  <div className="mt-3 flex flex-wrap justify-between items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs font-mono">
                                    <span className="font-bold text-slate-900 bg-white px-2.5 py-1 rounded border border-slate-300">
                                      Class: <strong className="text-emerald-900 font-black">{clLevel} - Div {divName}</strong>
                                    </span>
                                    <span className="font-bold text-slate-700">
                                      Active Shift: <strong className="text-slate-900">{selectedPrintShift === "All" ? (classShiftMap[clLevel] || (shiftsMode === "single" ? "Shift 1" : "All Shifts")) : selectedPrintShift}</strong>
                                    </span>
                                    <span className="font-bold text-slate-700">
                                      Total Candidates: <strong className="text-slate-900">{sortedStudents.length}</strong> (👦 Boys: {boys.length}, 👧 Girls: {girls.length})
                                    </span>
                                    <span className="font-bold text-slate-700">
                                      Exam Date: <strong>{ttList.length > 0 ? `${formatToDdMmmYyyy(ttList[0].dateStr)}${ttList.length > 1 ? ` - ${formatToDdMmmYyyy(ttList[ttList.length - 1].dateStr)}` : ""}` : "........................"}</strong>
                                    </span>
                                  </div>
                                </div>

                                {/* Timetable Reference */}
                                <div className="mb-3 bg-emerald-50/50 border border-emerald-200 p-2 rounded-lg text-3xs font-mono flex items-center justify-between">
                                  <span className="font-bold text-emerald-950 uppercase">Exam Schedule:</span>
                                  <div className="flex flex-wrap gap-2">
                                    {ttList.map((tt, i) => (
                                      <span key={i} className="bg-white px-1.5 py-0.5 rounded border border-emerald-200 font-bold text-slate-800">
                                        {formatDateShort(tt.dateStr)}: <span className="text-emerald-800">{tt.subject}</span>
                                      </span>
                                    ))}
                                  </div>
                                </div>

                                {/* Distribution Table */}
                                <table className="w-full text-left border-collapse text-[10px] border border-slate-400">
                                  <thead>
                                      <tr className="border-b-2 border-slate-900 bg-slate-900 text-white font-bold uppercase text-[9px]">
                                      <th className="p-2 border border-slate-700 w-10 text-center">Sl</th>
                                      <th className="p-2 border border-slate-700 w-16">Roll No</th>
                                      <th className="p-2 border border-slate-700">Student Name</th>
                                      <th className="p-2 border border-slate-700 w-12 text-center">Gender</th>
                                      <th className="p-2 border border-slate-700 w-28">Hall & Bench</th>
                                      <th className="p-2 border border-slate-700 w-16 text-center">QP Issued</th>
                                      <th className="p-2 border border-slate-700 w-20 text-center">Ans Book No</th>
                                      <th className="p-2 border border-slate-700 w-32 text-right">Student Signature</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-300">
                                    {sortedStudents.map((st, sIdx) => (
                                      <tr key={sIdx} className="font-semibold text-slate-800 hover:bg-slate-50">
                                        <td className="p-1.5 border border-slate-300 text-center font-mono font-bold text-slate-600">{sIdx + 1}</td>
                                        <td className="p-1.5 border border-slate-300 font-mono font-black text-slate-900 text-xs">{st.adm}</td>
                                        <td className="p-1.5 border border-slate-300 font-display text-xs font-bold text-slate-900">
                                          {st.name}
                                          {showArabicNameOnLabel && st.arabic && <span className="ml-2 font-serif text-slate-600 text-xs" dir="rtl">({st.arabic})</span>}
                                        </td>
                                        <td className="p-1.5 border border-slate-300 text-center font-bold">
                                          <span className={`px-1.5 py-0.2 rounded text-[8px] font-bold ${st.gender === "Female" ? "bg-pink-100 text-pink-800" : "bg-blue-100 text-blue-800"}`}>
                                            {st.gender === "Female" ? "Girl" : "Boy"}
                                          </span>
                                        </td>
                                        <td className="p-1.5 border border-slate-300 text-slate-700 font-mono font-semibold text-[9px]">
                                          <span className="font-bold text-slate-900">{st.hallName}</span> ({st.seat})
                                        </td>
                                        <td className="p-1.5 border border-slate-300 text-center">
                                          <span className="inline-block w-4 h-4 border border-slate-400 rounded-xs bg-white"></span>
                                        </td>
                                        <td className="p-1.5 border border-slate-300 text-center font-mono text-slate-400 text-[8px]">
                                          ...................
                                        </td>
                                        <td className="p-1.5 border border-slate-300 text-right text-slate-400 text-[9px] font-mono">
                                          .................................
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>

                                {/* Summary Box & Endorsement */}
                                <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t-2 border-slate-900 text-xs">
                                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5 text-[10px] font-mono">
                                    <div className="font-bold text-slate-900 uppercase border-b border-slate-200 pb-1">EXAM LOG STATISTICS:</div>
                                    <div className="flex justify-between"><span>Total Enrolled Candidates:</span> <strong>{sortedStudents.length}</strong></div>
                                    <div className="flex justify-between"><span>Total Present / Attended:</span> <strong>______</strong></div>
                                    <div className="flex justify-between"><span>Total Absent:</span> <strong>______</strong></div>
                                    <div className="flex justify-between"><span>Question Papers Received:</span> <strong>______</strong></div>
                                    <div className="flex justify-between"><span>QPs Distributed / Returned:</span> <strong>______ / ______</strong></div>
                                  </div>

                                  <div className="flex flex-col justify-between p-2">
                                    <div>
                                      <p className="text-3xs uppercase tracking-wider font-extrabold text-slate-500">INVIGILATOR SIGNATURE & NAME:</p>
                                      <div className="border-b border-slate-300 w-full pt-6"></div>
                                    </div>
                                    <div>
                                      <p className="text-3xs uppercase tracking-wider font-extrabold text-slate-500">{headSignatureLabel}:</p>
                                      <div className="border-b border-slate-300 w-full pt-6"></div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* OPTION: WHATSAPP PARENT GROUP SEAT NOTICE */}
                    {curTarget === "whatsappNotice" && (
                      <div className="p-6 bg-white min-h-[29.1cm] space-y-8">
                        {classesList
                          .filter(cl => selectedPrintClass === "All" || cl === selectedPrintClass)
                          .flatMap(cl => allUniqueDivisions.filter(d => selectedPrintDivision === "All" || d === String(selectedPrintDivision).trim().toUpperCase()).map(d => ({ clLevel: cl, divName: d })))
                          .map(({ clLevel, divName }) => {
                            // Collect students of this class & division allocated in this shift
                            const classDivStudents: { adm: string; name: string; arabic?: string; gender: string; hallName: string; seat: string }[] = [];
                            
                            activePrintAllocations.forEach(alloc => {
                              alloc.benches.forEach((row, bIdx) => {
                                row.forEach((seat, sIdx) => {
                                  if (seat.studentId && seat.studentClass === clLevel && (seat.studentDivision || "A").trim().toUpperCase() === divName) {
                                    classDivStudents.push({
                                      adm: seat.studentAdmissionNo || "",
                                      name: seat.studentName || "",
                                      arabic: "",
                                      gender: seat.studentGender || "Male",
                                      hallName: alloc.hallName,
                                      seat: `Bench ${bIdx + 1}, Seat ${sIdx + 1}`
                                    });
                                  }
                                });
                              });
                            });

                            if (classDivStudents.length === 0) return null;

                            // Group & Sort: Boys first by Roll No, then Girls by Roll No
                            const boys = classDivStudents.filter(s => s.gender === "Male").sort((a, b) => a.adm.localeCompare(b.adm, undefined, { numeric: true }));
                            const girls = classDivStudents.filter(s => s.gender === "Female").sort((a, b) => a.adm.localeCompare(b.adm, undefined, { numeric: true }));

                            const ttList = getTimetableForClass(clLevel);
                            const targetShiftForClass = selectedPrintShift === "All"
                              ? (classShiftMap[clLevel] || (shiftsMode === "single" ? "Shift 1" : "All Shifts"))
                              : selectedPrintShift;

                            // Format WhatsApp Message string
                            const isSchoolInst = isSchoolInstitutionName(madrasaName);
                            const instEmoji = isSchoolInst ? "🏫" : "🕌";
                            const cleanHeadRole = headSignatureLabel.replace(/\s*\(Seal\)\s*/i, "").trim();
                            const waHeadSignoffMl = isSchoolInst && /Principal\s*\/\s*Headmaster/i.test(cleanHeadRole)
                              ? "പ്രിൻസിപ്പാൾ / ഹെഡ്മാസ്റ്റർ"
                              : /Sadar Muallim/i.test(cleanHeadRole)
                              ? "സദർ മുഅല്ലിം"
                              : cleanHeadRole || (isSchoolInst ? "പ്രിൻസിപ്പാൾ" : "സദർ മുഅല്ലിം");
                            const waHeadSignoffEn = cleanHeadRole || (isSchoolInst ? "Principal / Headmaster" : "Sadar Muallim");

                            const whatsappText = lang === "ml" ? `*${instEmoji} ${madrasaName.toUpperCase()}*
📍 ${madrasaPlace} | Reg No: ${madrasaRegNo}
━━━━━━━━━━━━━━━━━━━
📢 *പരീക്ഷാ സീറ്റിംഗ് ക്രമീകരണം*
📚 *ക്ലാസ്സ്: ${formatClassLabel(clLevel, lang)} - ഡിവിഷൻ ${divName}*
⏰ *ഷിഫ്റ്റ്: ${formatShiftLabel(targetShiftForClass, lang)}*
👥 *ആകെ കുട്ടികൾ: ${classDivStudents.length}*
━━━━━━━━━━━━━━━━━━━

👦 *ആൺകുട്ടികൾ (റോൾ നമ്പർ ക്രമത്തിൽ)*
${boys.length === 0 ? "കുട്ടികൾ ആരുമില്ല." : boys.map((b, i) => `${i+1}. *Roll No: ${b.adm}* - ${b.name}\n   🏢 ഹാൾ: *${b.hallName}* | 🪑 സീറ്റ്: *${b.seat}*`).join("\n\n")}

👧 *പെൺകുട്ടികൾ (റോൾ നമ്പർ ക്രമത്തിൽ)*
${girls.length === 0 ? "കുട്ടികൾ ആരുമില്ല." : girls.map((g, i) => `${i+1}. *Roll No: ${g.adm}* - ${g.name}\n   🏢 ഹാൾ: *${g.hallName}* | 🪑 സീറ്റ്: *${g.seat}*`).join("\n\n")}

━━━━━━━━━━━━━━━━━━━
📅 *പരീക്ഷാ ടൈംടേബിൾ:*
${ttList.map(t => `• ${formatToDdMmmYyyy(t.dateStr)}: *${formatSubject(t.subject, lang)}*`).join("\n")}

━━━━━━━━━━━━━━━━━━━
⚠️ *പ്രത്യേക ശ്രദ്ധക്ക്:* എല്ലാ വിദ്യാർത്ഥികളും കൃത്യസമയത്ത് നിശ്ചിത ഹാളുകളിലെത്തിച്ചേരേണ്ടതാണ്.
_${waHeadSignoffMl}, ${madrasaName}_`
: `*${instEmoji} ${madrasaName.toUpperCase()}*
📍 ${madrasaPlace} | Reg No: ${madrasaRegNo}
━━━━━━━━━━━━━━━━━━━
📢 *EXAM SEATING ALLOCATION NOTICE*
📚 *Class: ${clLevel} - Division ${divName}*
⏰ *Shift: ${targetShiftForClass}*
👥 *Total Students: ${classDivStudents.length}*
━━━━━━━━━━━━━━━━━━━

👦 *BOYS (ORDERED BY ROLL NO)*
${boys.length === 0 ? "No boys enrolled." : boys.map((b, i) => `${i+1}. *Roll No: ${b.adm}* - ${b.name}\n   🏢 Hall: *${b.hallName}* | 🪑 Seat: *${b.seat}*`).join("\n\n")}

👧 *GIRLS (ORDERED BY ROLL NO)*
${girls.length === 0 ? "No girls enrolled." : girls.map((g, i) => `${i+1}. *Roll No: ${g.adm}* - ${g.name}\n   🏢 Hall: *${g.hallName}* | 🪑 Seat: *${g.seat}*`).join("\n\n")}

━━━━━━━━━━━━━━━━━━━
📅 *EXAM TIMETABLE:*
${ttList.map(t => `• ${formatToDdMmmYyyy(t.dateStr)}: *${formatSubject(t.subject, lang)}*`).join("\n")}

━━━━━━━━━━━━━━━━━━━
⚠️ *Important Notice:* All students must report to their assigned exam halls promptly.
_${waHeadSignoffEn}, ${madrasaName}_`;

                            return (
                              <div key={`wa-notice-${clLevel}-${divName}`} className="border-2 border-emerald-600 print:border-none p-6 print:p-0 rounded-2xl print:rounded-none bg-white page-break-after space-y-6 print:space-y-0">
                                {/* Action Bar for Copying / Sharing (Screen Only, completely hidden in PDF/Print) */}
                                <div className="bg-emerald-900 text-white p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 no-print print:hidden">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-base font-black uppercase tracking-wider">{clLevel} - Division {divName} WhatsApp Notice</span>
                                      <span className="bg-emerald-700 text-emerald-100 text-3xs font-mono px-2 py-0.5 rounded-full font-bold">Ready to Share</span>
                                    </div>
                                    <p className="text-xs text-emerald-200 mt-0.5">
                                      {lang === "ml" ? "ആൺകുട്ടികളും പെൺകുട്ടികളും റോൾ നമ്പർ ക്രമത്തിൽ തയ്യാറാക്കിയ വാട്സ്ആപ്പ് മെസ്സേജ് ഒറ്റ ക്ലിക്കിൽ കോപ്പി ചെയ്യാം." : "Easily copy the generated WhatsApp message grouped by roll number."}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(whatsappText);
                                        setCopiedText(`${clLevel}-${divName}`);
                                        setTimeout(() => setCopiedText(null), 3000);
                                      }}
                                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black rounded-lg text-xs transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                                    >
                                      <Copy className="w-4 h-4" />
                                      {copiedText === `${clLevel}-${divName}` 
                                        ? (lang === "ml" ? "✓ വാട്സ്ആപ്പ് ടെക്സ്റ്റ് കോപ്പി ചെയ്തു!" : "✓ Text Copied!") 
                                        : (lang === "ml" ? "📋 വാട്സ്ആപ്പ് ടെക്സ്റ്റ് കോപ്പി ചെയ്യുക" : "📋 Copy WhatsApp Text")}
                                    </button>
                                    <a
                                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs transition flex items-center gap-1.5 border border-emerald-400 cursor-pointer"
                                    >
                                      <Share2 className="w-4 h-4" /> Open WhatsApp
                                    </a>
                                  </div>
                                </div>

                                {/* Printable Notice Board View */}
                                <div className="border-2 border-slate-900 p-6 rounded-xl bg-white">
                                  <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                                    <div className="text-base font-black text-slate-900 font-display uppercase tracking-tight leading-none">{madrasaName}</div>
                                    <div className="flex justify-between w-full text-xs text-slate-500 font-mono mt-1 px-3">
                                      <span>Reg No: {madrasaRegNo}</span>
                                      <span>Place: {madrasaPlace}</span>
                                    </div>
                                    <div className="border-t border-dashed border-slate-300 my-2"></div>
                                    <h2 className="text-lg font-display font-black tracking-wider text-slate-900 uppercase">
                                      {lang === "ml" ? "പരീക്ഷാ സീറ്റിംഗ് ലിസ്റ്റ്" : "EXAM SEAT ALLOCATION NOTICE"}
                                    </h2>
                                    <div className="mt-2 flex justify-center items-center gap-4">
                                      <span className="text-sm font-black bg-emerald-800 text-white px-3 py-1 rounded-lg uppercase">
                                        {clLevel} - DIVISION {divName}
                                      </span>
                                      <span className="text-xs font-bold text-slate-700 font-mono">
                                        Shift: {targetShiftForClass} | Total: {classDivStudents.length} Students
                                      </span>
                                    </div>
                                  </div>

                                  {/* BOYS SECTION */}
                                  <div className="mb-6">
                                    <div className="flex justify-between items-center bg-blue-900 text-white px-3 py-1.5 rounded-lg mb-2 text-xs font-bold uppercase">
                                      <span>👦 {lang === "ml" ? "ആൺകുട്ടികൾ (റോൾ നമ്പർ ക്രമത്തിൽ)" : "BOYS CANDIDATES (ROLL NO ORDER)"}</span>
                                      <span className="font-mono text-blue-200">{boys.length} Candidates</span>
                                    </div>
                                    {boys.length === 0 ? (
                                      <div className="text-center py-2 text-slate-400 font-mono text-xs">No boys in this class/division.</div>
                                    ) : (
                                      <table className="w-full text-left border-collapse text-xs border border-slate-300">
                                        <thead>
                                          <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 text-[10px]">
                                            <th className="p-2 w-12 text-center">Sl</th>
                                            <th className="p-2 w-20">Roll No</th>
                                            <th className="p-2">Student Name</th>
                                            <th className="p-2">Assigned Exam Hall</th>
                                            <th className="p-2 w-32 text-right">Bench & Seat</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                          {boys.map((b, idx) => (
                                            <tr key={idx} className="hover:bg-slate-50">
                                              <td className="p-2 text-center font-mono font-bold text-slate-500 text-[10px]">{idx + 1}</td>
                                              <td className="p-2 font-mono font-black text-slate-900">{b.adm}</td>
                                              <td className="p-2 font-display font-bold text-slate-900">
                                                {b.name}
                                                {showArabicNameOnLabel && b.arabic && <span className="ml-2 font-serif text-slate-600 text-xs" dir="rtl">({b.arabic})</span>}
                                              </td>
                                              <td className="p-2 text-slate-700 font-semibold">{b.hallName}</td>
                                              <td className="p-2 text-right font-mono font-black text-emerald-800">{b.seat}</td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}
                                  </div>

                                  {/* GIRLS SECTION */}
                                  <div className="mb-6">
                                    <div className="flex justify-between items-center bg-pink-900 text-white px-3 py-1.5 rounded-lg mb-2 text-xs font-bold uppercase">
                                      <span>👧 {lang === "ml" ? "പെൺകുട്ടികൾ (റോൾ നമ്പർ ക്രമത്തിൽ)" : "GIRLS CANDIDATES (ROLL NO ORDER)"}</span>
                                      <span className="font-mono text-pink-200">{girls.length} Candidates</span>
                                    </div>
                                    {girls.length === 0 ? (
                                      <div className="text-center py-2 text-slate-400 font-mono text-xs">No girls in this class/division.</div>
                                    ) : (
                                      <table className="w-full text-left border-collapse text-xs border border-slate-300">
                                        <thead>
                                          <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 text-[10px]">
                                            <th className="p-2 w-12 text-center">Sl</th>
                                            <th className="p-2 w-20">Roll No</th>
                                            <th className="p-2">Student Name</th>
                                            <th className="p-2">Assigned Exam Hall</th>
                                            <th className="p-2 w-32 text-right">Bench & Seat</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                          {girls.map((g, idx) => (
                                            <tr key={idx} className="hover:bg-slate-50">
                                              <td className="p-2 text-center font-mono font-bold text-slate-500 text-[10px]">{idx + 1}</td>
                                              <td className="p-2 font-mono font-black text-slate-900">{g.adm}</td>
                                              <td className="p-2 font-display font-bold text-slate-900">
                                                {g.name}
                                                {showArabicNameOnLabel && g.arabic && <span className="ml-2 font-serif text-slate-600 text-xs" dir="rtl">({g.arabic})</span>}
                                              </td>
                                              <td className="p-2 text-slate-700 font-semibold">{g.hallName}</td>
                                              <td className="p-2 text-right font-mono font-black text-emerald-800">{g.seat}</td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}
                                  </div>

                                  {/* Notice Footer */}
                                  <div className="mt-8 pt-4 border-t-2 border-slate-900 flex justify-between items-center text-xs font-mono text-slate-600">
                                    <span>Issued by Office of the {headSignatureLabel.replace(/\s*\(Seal\)\s*/i, "").trim() || "Head of Institution"}</span>
                                    <span>Signature & Seal: .......................................</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* OPTION 3: MASTER LIST */}
                    {curTarget === "masterList" && (
                      <div className="p-8 bg-white min-h-[29.1cm]">
                        <div className="border-b-2 border-slate-900 pb-4 mb-6">
                          <div className="text-sm font-black text-slate-800 font-display tracking-tight uppercase leading-none text-center mb-1">{madrasaName}</div>
                          <div className="flex justify-between w-full text-[10px] text-slate-400 font-mono mb-3">
                            <span>{madrasaRegNo}</span>
                            <span>{madrasaPlace}</span>
                          </div>
                          <div className="border-t border-dashed border-slate-200 my-3"></div>
                          <h2 className="text-xl font-display font-black tracking-wider text-slate-900">CONSOLIDATED DIVISION-WISE MASTER SEAT LIST</h2>
                          <div className="flex justify-between items-center mt-2 text-xs font-mono text-slate-500">
                            <span className="uppercase">Target Shift: {selectedPrintShift === "All" ? (shiftsMode === "single" ? "Shift 1" : "All Shifts") : selectedPrintShift}</span>
                            <span>Report Date: {new Date().toLocaleDateString()}</span>
                          </div>
                        </div>

                        {classesList.flatMap(cl => allUniqueDivisions.map(d => ({ clLevel: cl, divName: d }))).map(({ clLevel, divName }) => {
                          // Collect students of this class & division allocated in this shift
                          const classDivAllocated: { adm: string; name: string; arabic?: string; div: string; gender: string; hallName: string; seat: string }[] = [];
                          
                          activePrintAllocations.forEach(alloc => {
                            if (selectedPrintHall !== "All" && alloc.hallId !== selectedPrintHall) return;
                            alloc.benches.forEach((row, bIdx) => {
                              row.forEach((seat, sIdx) => {
                                if (seat.studentId && seat.studentClass === clLevel && (seat.studentDivision || "A").trim().toUpperCase() === divName) {
                                  classDivAllocated.push({
                                    adm: seat.studentAdmissionNo || "",
                                    name: seat.studentName || "",
                                    arabic: "",
                                    div: seat.studentDivision || "A",
                                    gender: seat.studentGender || "Male",
                                    hallName: alloc.hallName,
                                    seat: `Bench ${bIdx + 1}, Seat ${sIdx + 1}`
                                  });
                                }
                              });
                            });
                          });

                          if (classDivAllocated.length === 0) return null;

                          // Sort naturally by Roll Number so Roll 1 is followed by Roll 2, 3, etc. (never 10 before 2)
                          classDivAllocated.sort((a, b) => compareRollNumbers(a.adm, b.adm));

                          return (
                            <div key={`${clLevel}-${divName}`} className="mb-8 page-break-after">
                              <div className="flex justify-between items-center bg-slate-900 text-white px-4 py-2 rounded-lg uppercase mb-3">
                                <h3 className="text-sm font-display font-black tracking-wider">
                                  {clLevel} - Division {divName}
                                </h3>
                                <span className="text-xs font-mono font-bold text-emerald-400">
                                  {classDivAllocated.length} Candidate(s) Seated
                                </span>
                              </div>

                              <table className="w-full text-left border-collapse text-[10px]">
                                <thead>
                                  <tr className="border-b border-slate-300 bg-slate-100 font-bold text-slate-700">
                                    <th className="p-2 w-16">Roll No</th>
                                    <th className="p-2">Student Name</th>
                                    <th className="p-2 w-12 text-center">Div</th>
                                    <th className="p-2 w-16 text-center">Gender</th>
                                    <th className="p-2">Assigned Hall Location</th>
                                    <th className="p-2 text-right">Seat Number</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {classDivAllocated.map((cand, cIdx) => (
                                    <tr key={cIdx} className="hover:bg-slate-50">
                                      <td className="p-2 font-mono font-bold text-slate-900">{cand.adm}</td>
                                      <td className="p-2 font-display font-bold text-slate-800">
                                        {cand.name}
                                        {cand.arabic && <span className="ml-2 font-serif text-slate-600 text-xs" dir="rtl">({cand.arabic})</span>}
                                      </td>
                                      <td className="p-2 font-mono font-bold text-center">{cand.div}</td>
                                      <td className="p-2 text-center text-slate-500 text-3xs font-bold uppercase">{cand.gender}</td>
                                      <td className="p-2 text-slate-600 font-semibold">{cand.hallName}</td>
                                      <td className="p-2 text-right font-mono font-bold text-emerald-800">{cand.seat}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* OPTION: CLASS & DIVISION-WISE STUDENT VERIFICATION REGISTER */}
                    {curTarget === "studentVerification" && (
                      <div className="p-6 bg-white min-h-[29.1cm] space-y-8">
                        {classesList
                          .filter(cl => selectedPrintClass === "All" || cl === selectedPrintClass)
                          .flatMap(cl => allUniqueDivisions.filter(d => selectedPrintDivision === "All" || d === String(selectedPrintDivision).trim().toUpperCase()).map(d => ({ clLevel: cl, divName: d })))
                          .map(({ clLevel, divName }) => {
                            // Collect students of this class & division
                            let classDivStudents = students.filter(st => st.classLevel === clLevel && (st.division || "A").trim().toUpperCase() === divName);

                            // If no full student objects exist in array, check classDivisionsMap for generated/counted counts
                            if (classDivStudents.length === 0) {
                              const divConfigs = classDivisionsMap[clLevel] || [];
                              const matchedConfig = divConfigs.find(d => (d.division || "A").trim().toUpperCase() === divName);
                              if (matchedConfig) {
                                const bCount = Number(matchedConfig.boys) || 0;
                                const gCount = Number(matchedConfig.girls) || 0;
                                const generatedList: Student[] = [];
                                for (let i = 1; i <= bCount; i++) {
                                  generatedList.push({
                                    id: `gen-${clLevel}-${divName}-b-${i}`,
                                    admissionNumber: `${clLevel.replace(/\D/g, "")}${divName}-B${String(i).padStart(2, "0")}`,
                                    rollNo: `${i}`,
                                    name: `${lang === "ml" ? "വിദ്യാർത്ഥി" : "Student Candidate"} ${i}`,
                                    gender: "Male",
                                    classLevel: clLevel,
                                    division: divName,
                                    shift: classShiftMap[clLevel] || "Shift 1"
                                  });
                                }
                                for (let j = 1; j <= gCount; j++) {
                                  generatedList.push({
                                    id: `gen-${clLevel}-${divName}-g-${j}`,
                                    admissionNumber: `${clLevel.replace(/\D/g, "")}${divName}-G${String(j).padStart(2, "0")}`,
                                    rollNo: `${j}`,
                                    name: `${lang === "ml" ? "വിദ്യാർത്ഥിനി" : "Student Candidate"} ${j}`,
                                    gender: "Female",
                                    classLevel: clLevel,
                                    division: divName,
                                    shift: classShiftMap[clLevel] || "Shift 1"
                                  });
                                }
                                classDivStudents = generatedList;
                              }
                            }

                            if (classDivStudents.length === 0) return null;

                            // Sort: Boys first by Roll No / Admission No, then Girls by Roll No / Admission No
                            const boys = classDivStudents.filter(s => isMaleGender(s.gender)).sort((a, b) => compareRollNumbers(String(a.rollNo || a.admissionNumber || ""), String(b.rollNo || b.admissionNumber || "")));
                            const girls = classDivStudents.filter(s => isFemaleGender(s.gender)).sort((a, b) => compareRollNumbers(String(a.rollNo || a.admissionNumber || ""), String(b.rollNo || b.admissionNumber || "")));
                            const sortedStudents = [...boys, ...girls];

                            return (
                              <div key={`verification-${clLevel}-${divName}`} className="border-2 border-slate-900 p-6 rounded-2xl bg-white page-break-after" style={{ pageBreakAfter: "always", breakAfter: "page" }}>
                                {/* Header */}
                                <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                                  <div className="text-base font-black text-slate-900 font-display uppercase tracking-tight leading-none">{madrasaName}</div>
                                  <div className="flex justify-between w-full text-xs text-slate-500 font-mono mt-1 px-3">
                                    <span>Reg No: {madrasaRegNo}</span>
                                    <span>Place: {madrasaPlace}</span>
                                  </div>
                                  <div className="border-t border-dashed border-slate-300 my-2"></div>
                                  <h2 className="text-base font-display font-black tracking-wider text-slate-900 uppercase">
                                    CLASS & DIVISION-WISE CANDIDATE DATA VERIFICATION REGISTER
                                  </h2>
                                  <p className="text-[11px] text-slate-700 font-bold mt-0.5">
                                    ({lang === "ml" ? "വിദ്യാർത്ഥികളുടെ ക്ലാസ്, ജെൻഡർ, റോൾ നമ്പർ വിവരങ്ങൾ ഉറപ്പുവരുത്താനുള്ള അധ്യാപക വെരിഫിക്കേഷൻ ഷീറ്റ്" : "Class Teacher Data Accuracy & Gender Verification Checklist"})
                                  </p>
                                  <div className="mt-3 flex flex-wrap justify-between items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs font-mono">
                                    <span className="font-bold text-slate-900 bg-white px-2.5 py-1 rounded border border-slate-300">
                                      Class & Div: <strong className="text-emerald-900 font-black">{clLevel} - Div {divName}</strong>
                                    </span>
                                    <span className="font-bold text-slate-700">
                                      Assigned Shift: <strong className="text-slate-900">{classShiftMap[clLevel] || "Shift 1"}</strong>
                                    </span>
                                    <span className="font-bold text-slate-700">
                                      Total Candidates: <strong className="text-slate-900">{sortedStudents.length}</strong> (👦 Boys: {boys.length}, 👧 Girls: {girls.length})
                                    </span>
                                  </div>
                                </div>

                                {/* Candidate Table */}
                                <table className="w-full text-left border-collapse border-2 border-slate-900 text-xs mb-4">
                                  <thead>
                                    <tr className="border-b-2 border-slate-900 bg-slate-100 font-black text-slate-900 uppercase text-[10px]">
                                      <th className="p-2 border-r border-slate-900 text-center w-10">Sl No</th>
                                      <th className="p-2 border-r border-slate-900 text-center w-16">Roll No</th>
                                      <th className="p-2 border-r border-slate-900 text-center w-20">Adm. No</th>
                                      <th className="p-2 border-r border-slate-900">Student Name</th>
                                      <th className="p-2 border-r border-slate-900 text-center w-24">Gender Badge</th>
                                      <th className="p-2 border-r border-slate-900 text-center w-20">Shift</th>
                                      <th className="p-2 border-r border-slate-900 text-center w-24">Verification</th>
                                      <th className="p-2">Teacher Remarks / Corrections</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-300">
                                    {sortedStudents.map((st, sIdx) => {
                                      const isMale = isMaleGender(st.gender);
                                      return (
                                        <tr key={st.id || sIdx} className="font-medium text-slate-900 hover:bg-slate-50">
                                          <td className="p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-600">{sIdx + 1}</td>
                                          <td className="p-2 border-r border-slate-900 text-center font-mono font-black text-sm text-slate-900">{st.rollNo || st.admissionNumber || sIdx + 1}</td>
                                          <td className="p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-700">{st.admissionNumber || "-"}</td>
                                          <td className="p-2 border-r border-slate-900 font-display font-bold text-slate-950 text-xs">
                                            {st.name}
                                          </td>
                                          <td className="p-2 border-r border-slate-900 text-center">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                                              isMale ? "bg-blue-100 text-blue-900 border border-blue-300" : "bg-pink-100 text-pink-900 border border-pink-300"
                                            }`}>
                                              <span>{isMale ? "👦" : "👧"}</span>
                                              <span>{isMale ? (lang === "ml" ? "ആൺ" : "Boy") : (lang === "ml" ? "പെൺ" : "Girl")}</span>
                                            </span>
                                          </td>
                                          <td className="p-2 border-r border-slate-900 text-center font-mono font-bold text-[10px] text-slate-700">
                                            {classShiftMap[clLevel] || "Shift 1"}
                                          </td>
                                          <td className="p-2 border-r border-slate-900 text-center">
                                            <div className="w-5 h-5 border-2 border-slate-800 rounded mx-auto flex items-center justify-center text-transparent font-bold">✓</div>
                                          </td>
                                          <td className="p-2 text-slate-400 italic text-[10px]">
                                            ..................................................
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>

                                {/* Endorsement & Signatures */}
                                <div className="border-t-2 border-slate-900 pt-6 mt-6">
                                  <div className="grid grid-cols-2 sm:grid-cols-3 text-center text-xs font-bold text-slate-900 gap-4">
                                    <div className="flex flex-col items-center justify-end">
                                      <div className="w-40 border-b-2 border-slate-800 mb-2 h-10"></div>
                                      <span>{classSignatureLabel}</span>
                                      <span className="text-[10px] text-slate-500 font-normal">{clLevel} - Div {divName}</span>
                                    </div>
                                    <div className="flex flex-col items-center justify-end">
                                      <div className="w-40 border-b-2 border-slate-800 mb-2 h-10"></div>
                                      <span>{headSignatureLabel}</span>
                                    </div>
                                    <div className="flex flex-col items-center justify-end col-span-2 sm:col-span-1">
                                      <div className="w-32 border-b-2 border-slate-800 mb-2 h-10"></div>
                                      <span>{lang === "ml" ? "പരിശോധിച്ച തീയതി" : "Verification Date"}</span>
                                    </div>
                                  </div>

                                  <div className="mt-6 text-center text-4xs font-mono text-slate-400 uppercase tracking-widest">
                                    Kerala Madrasa Exam Hub • Class Data Verification Register Page
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* OPTION 4: ATTENDANCE CHECKLIST */}
                    {curTarget === "attendance" && (
                      <div className="p-4 space-y-8 bg-white min-h-[29.1cm]">
                        {/* Information banner in preview mode */}
                        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2 no-print">
                          <div className="flex items-center gap-2">
                            <span className="text-base">📑</span>
                            <span className="font-semibold">
                              {lang === "ml"
                                ? "ഹാജർ പട്ടിക: ഓരോ ഹാളിലെയും ഓരോ ക്ലാസിലെ കുട്ടികൾക്കും പ്രത്യേക പേജ് ബ്രേക്ക് നൽകിയിരിക്കുന്നു (ക്ലാസ്സ് ടീച്ചർമാർക്ക് അറ്റൻഡൻസ് രജിസ്റ്ററിലേക്ക് പകർത്താൻ എളുപ്പത്തിൽ)."
                                : "Attendance Sheets: Formatted with class-wise page breaks per hall for easy distribution to class teachers."}
                            </span>
                          </div>
                          <span className="text-3xs px-2.5 py-1 rounded-full bg-emerald-200/80 text-emerald-900 font-bold font-mono">
                            {attendanceGroupBy === "classPageBreak" || attendanceGroupBy === "class"
                              ? "✓ Page Break: Per Hall & Class"
                              : attendanceGroupBy === "classMaster"
                              ? "✓ Page Break: Combined by Class"
                              : "Continuous Sheet"}
                          </span>
                        </div>

                        {(() => {
                          const daysArray = Array.from({ length: attendanceDays }, (_, i) => i + 1);
                          const matchingAllocations = activePrintAllocations.filter(
                            alloc => selectedPrintHall === "All" || alloc.hallId === selectedPrintHall
                          ) || [];

                          // Helper row type
                          type AttendanceItem = {
                            adm: string;
                            name: string;
                            class: string;
                            div: string;
                            gender: string;
                            seat: string;
                            hallName: string;
                            hallId: string;
                            shift: string;
                            benchIdx: number;
                            seatIdx: number;
                          };

                          // Helper to extract student rows from an allocation
                          const getStudentsFromAlloc = (alloc: typeof matchingAllocations[0]): AttendanceItem[] => {
                            const list: AttendanceItem[] = [];
                            alloc.benches.forEach((row, bIdx) => {
                              row.forEach((seat, sIdx) => {
                                if (seat.studentId) {
                                  const matchesClass = selectedPrintClass === "All" || seat.studentClass === selectedPrintClass;
                                  const matchesDiv = selectedPrintDivision === "All" || (seat.studentDivision || "A").trim().toUpperCase() === String(selectedPrintDivision).trim().toUpperCase();
                                  if (matchesClass && matchesDiv) {
                                    list.push({
                                      adm: seat.studentAdmissionNo || "",
                                      name: seat.studentName || "",
                                      class: seat.studentClass || "",
                                      div: seat.studentDivision || "",
                                      gender: seat.studentGender || "Male",
                                      seat: `B${bIdx + 1}-S${sIdx + 1}`,
                                      hallName: alloc.hallName,
                                      hallId: alloc.hallId,
                                      shift: alloc.shift,
                                      benchIdx: bIdx,
                                      seatIdx: sIdx
                                    });
                                  }
                                }
                              });
                            });
                            return list;
                          };

                          // Reusable table renderer for Multi-Day and Standard attendance
                          const renderAttendanceTable = (
                            list: AttendanceItem[],
                            isMaster: boolean,
                            refClass: string
                          ) => {
                            if (attendanceType === "multiDay") {
                              return (
                                <table className="w-full text-left border border-slate-300 border-collapse text-[8.5px] table-fixed">
                                  <thead className="bg-slate-100">
                                    <tr className="border-b border-slate-300 font-bold text-slate-800 text-[8px] h-7">
                                      <th className="p-0.5 border border-slate-300 w-7 text-center">Sl</th>
                                      <th className="p-0.5 border border-slate-300 w-14 text-center">Roll No</th>
                                      <th className="p-0.5 px-1 border border-slate-300 w-36">Student Name</th>
                                      {isMaster ? (
                                        <th className="p-0.5 border border-slate-300 w-20 text-center">Hall & Seat</th>
                                      ) : (
                                        <>
                                          <th className="p-0.5 border border-slate-300 w-12 text-center">Class</th>
                                          <th className="p-0.5 border border-slate-300 w-12 text-center">Seat</th>
                                        </>
                                      )}
                                      {daysArray.map((dayNum) => {
                                        const classForTT = refClass || (list[0]?.class || "Class 5");
                                        const groupTT = getTimetableForClass(classForTT);
                                        const dayEntry = groupTT.find((t) => t.dayNum === dayNum);
                                        return (
                                          <th key={dayNum} className="p-0.5 border border-slate-300 text-center text-[7.5px] min-w-[50px] bg-slate-50">
                                            <div className="font-extrabold leading-none text-slate-900">Day {dayNum}</div>
                                            {dayEntry ? (
                                              <div className="mt-0.5 leading-tight">
                                                <div
                                                  className="text-[7px] text-emerald-950 font-bold break-words leading-tight text-center px-0.5"
                                                  title={dayEntry.subject}
                                                >
                                                  {dayEntry.subject}
                                                </div>
                                                <div className="text-[5.5px] text-slate-500 font-mono mt-0.5 leading-none">
                                                  {formatDateShort(dayEntry.dateStr)}
                                                </div>
                                              </div>
                                            ) : (
                                              <div className="text-[5.5px] text-slate-400 font-mono mt-0.5 font-normal leading-none">
                                                Date: ____
                                              </div>
                                            )}
                                          </th>
                                        );
                                      })}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-300">
                                    {list.map((row, rIdx) => (
                                      <tr key={rIdx} className="font-semibold text-slate-800 hover:bg-slate-50/50">
                                        <td className="p-0.5 px-1 border border-slate-300 text-center font-mono text-[8px] text-slate-500 leading-none">
                                          {rIdx + 1}
                                        </td>
                                        <td className="p-0.5 px-1 border border-slate-300 font-mono font-bold text-slate-900 text-[8.5px] text-center leading-tight">
                                          {row.adm}
                                        </td>
                                        <td className="p-0.5 px-1 border border-slate-300 font-display text-[9px] font-black text-slate-900 break-words leading-tight">
                                          {row.name}
                                        </td>
                                        {isMaster ? (
                                          <td className="p-0.5 px-1 border border-slate-300 text-center font-mono font-bold text-slate-700 text-[8px] leading-tight">
                                            <span className="px-1 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 inline-block font-sans font-bold text-[7.5px]">
                                              {row.hallName}
                                            </span>
                                            <div className="text-[7px] text-slate-500 font-mono">{row.seat}</div>
                                          </td>
                                        ) : (
                                          <>
                                            <td className="p-0.5 px-1 border border-slate-300 text-center text-[8.5px] leading-tight">
                                              <span className="bg-slate-100 text-slate-800 px-1 py-0.2 rounded font-bold text-[8px]">
                                                {row.class}{row.div ? `-${row.div}` : ""}
                                              </span>
                                            </td>
                                            <td className="p-0.5 px-1 border border-slate-300 text-center font-mono font-bold text-slate-600 text-[8px] leading-tight">
                                              {row.seat}
                                            </td>
                                          </>
                                        )}
                                        {daysArray.map((dayNum) => (
                                          <td key={dayNum} className="p-0 border border-slate-300 h-6 text-center bg-white">
                                            <div className="flex flex-col h-full justify-center items-center py-0.5 px-0.5 leading-none">
                                              <div className="text-[5.5px] text-slate-400 font-mono leading-none">Inv. ___</div>
                                              <div className="text-[6.5px] text-slate-600 font-sans leading-none mt-0.5">Sign ___</div>
                                            </div>
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              );
                            }

                            // Standard (1-day) table
                            return (
                              <table className="w-full text-left border-collapse border border-slate-300 text-[8.5px]">
                                <thead className="bg-slate-100">
                                  <tr className="border-b border-slate-300 font-bold text-slate-800 text-[8px] h-7">
                                    <th className="p-0.5 border border-slate-300 w-7 text-center">Sl</th>
                                    <th className="p-0.5 border border-slate-300 w-14 text-center">Roll No</th>
                                    <th className="p-0.5 px-1 border border-slate-300 w-40">Student Name</th>
                                    {isMaster ? (
                                      <th className="p-0.5 border border-slate-300 w-24 text-center">Hall & Seat</th>
                                    ) : (
                                      <>
                                        <th className="p-0.5 border border-slate-300 w-12 text-center">Class</th>
                                        <th className="p-0.5 border border-slate-300 w-12 text-center">Seat</th>
                                      </>
                                    )}
                                    <th className="p-0.5 border border-slate-300 w-20 text-center">Status</th>
                                    <th className="p-0.5 px-1 border border-slate-300 w-28 text-right">Student Signature</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-300">
                                  {list.map((row, rIdx) => (
                                    <tr key={rIdx} className="font-semibold text-slate-800 hover:bg-slate-50/50">
                                      <td className="p-0.5 px-1 border border-slate-300 text-center font-mono text-[8px] text-slate-500 leading-none">
                                        {rIdx + 1}
                                      </td>
                                      <td className="p-0.5 px-1 border border-slate-300 font-mono font-bold text-slate-900 text-[8.5px] text-center leading-tight">
                                        {row.adm}
                                      </td>
                                      <td className="p-0.5 px-1 border border-slate-300 font-display text-[9px] font-black text-slate-900 break-words leading-tight">
                                        {row.name}
                                      </td>
                                      {isMaster ? (
                                        <td className="p-0.5 px-1 border border-slate-300 text-center font-mono font-bold text-slate-700 text-[8px] leading-tight">
                                          <span className="px-1 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 inline-block font-sans font-bold text-[7.5px]">
                                            {row.hallName}
                                          </span>
                                          <span className="font-mono text-slate-500 ml-1 text-[7.5px]">{row.seat}</span>
                                        </td>
                                      ) : (
                                        <>
                                          <td className="p-0.5 px-1 border border-slate-300 text-center text-[8.5px] leading-tight">
                                            <span className="bg-slate-100 text-slate-800 px-1 py-0.2 rounded font-bold text-[8px]">
                                              {row.class}{row.div ? `-${row.div}` : ""}
                                            </span>
                                          </td>
                                          <td className="p-0.5 px-1 border border-slate-300 text-center font-mono font-bold text-slate-600 text-[8px] leading-tight">
                                            {row.seat}
                                          </td>
                                        </>
                                      )}
                                      <td className="p-0.5 border border-slate-300 text-center">
                                        <span className="border border-slate-400 px-1.5 py-0.2 rounded font-mono text-[7px] inline-block font-bold">
                                          [ &nbsp; ] P &nbsp; [ &nbsp; ] A
                                        </span>
                                      </td>
                                      <td className="p-0.5 px-1 border border-slate-300 text-right border-b border-dashed border-slate-300 text-slate-300 font-mono text-[8px]">
                                        ................................
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            );
                          };

                          // Renders Boys and Girls sections with distinct WhatsApp slip style banners and separate 1, 2, 3... numbering
                          const renderGenderSections = (
                            studentsList: AttendanceItem[],
                            isMaster: boolean,
                            refClass: string
                          ) => {
                            const boys = studentsList
                              .filter((s) => isMaleGender(s.gender))
                              .sort((a, b) => compareRollNumbers(a.adm, b.adm));
                            const girls = studentsList
                              .filter((s) => isFemaleGender(s.gender))
                              .sort((a, b) => compareRollNumbers(a.adm, b.adm));
                            const unknown = studentsList
                              .filter((s) => !isMaleGender(s.gender) && !isFemaleGender(s.gender))
                              .sort((a, b) => compareRollNumbers(a.adm, b.adm));
                            
                            if (unknown.length > 0) {
                              unknown.forEach((u) => boys.push(u));
                            }

                            return (
                              <div className="space-y-2">
                                {boys.length > 0 && (
                                  <div>
                                    <div className="bg-blue-900 text-white px-2 py-0.5 rounded text-[8.5px] font-black uppercase flex items-center justify-between mb-1 tracking-wide">
                                      <span className="flex items-center gap-1.5">
                                        <span>👦</span>
                                        <span>{lang === "ml" ? "ആൺകുട്ടികൾ (BOYS)" : "BOYS CANDIDATES"}</span>
                                      </span>
                                      <span className="bg-blue-800 text-blue-100 px-1.5 py-0.2 rounded text-[7.5px] font-mono font-bold">
                                        {boys.length} {lang === "ml" ? "കുട്ടികൾ" : "Students"}
                                      </span>
                                    </div>
                                    {renderAttendanceTable(boys, isMaster, refClass)}
                                  </div>
                                )}

                                {girls.length > 0 && (
                                  <div className={boys.length > 0 ? "mt-2" : ""}>
                                    <div className="bg-pink-900 text-white px-2 py-0.5 rounded text-[8.5px] font-black uppercase flex items-center justify-between mb-1 tracking-wide">
                                      <span className="flex items-center gap-1.5">
                                        <span>👧</span>
                                        <span>{lang === "ml" ? "പെൺകുട്ടികൾ (GIRLS)" : "GIRLS CANDIDATES"}</span>
                                      </span>
                                      <span className="bg-pink-800 text-pink-100 px-1.5 py-0.2 rounded text-[7.5px] font-mono font-bold">
                                        {girls.length} {lang === "ml" ? "കുട്ടികൾ" : "Students"}
                                      </span>
                                    </div>
                                    {renderAttendanceTable(girls, isMaster, refClass)}
                                  </div>
                                )}
                              </div>
                            );
                          };

                          // Compact signature footer block
                          const renderAttendanceSignatureFooter = () => (
                            <div className="grid grid-cols-2 gap-4 mt-2.5 pt-1.5 border-t border-slate-200">
                              <div className="space-y-1">
                                <p className="text-[7.5px] uppercase tracking-wider font-extrabold text-slate-600">
                                  {lang === "ml" ? "ഇൻവിജിലേറ്ററുടെ ഒപ്പ്:" : "INVIGILATOR ENDORSEMENT:"}
                                </p>
                                <div className="border-b border-slate-400 w-36 pt-3.5"></div>
                                <p className="text-[6.5px] font-mono text-slate-400">Invigilator Full Name & Signature</p>
                              </div>
                              <div className="space-y-1 text-right flex flex-col items-end">
                                <p className="text-[7.5px] uppercase tracking-wider font-extrabold text-slate-600 text-right">
                                  {headSignatureLabel}:
                                </p>
                                <div className="border-b border-slate-400 w-36 pt-3.5"></div>
                                <p className="text-[6.5px] font-mono text-slate-400 text-right">Verified and sealed</p>
                              </div>
                            </div>
                          );

                          // MODE 1 (DEFAULT / USER INTENT): "classPageBreak" or "class" -> Hall-wise + Class-wise Page Breaks
                          if (attendanceGroupBy === "classPageBreak" || attendanceGroupBy === "class") {
                            return matchingAllocations.map((alloc, aIdx) => {
                              const hallStudents = getStudentsFromAlloc(alloc);

                              if (hallStudents.length === 0) {
                                if (selectedPrintHall !== "All") {
                                  return (
                                    <div key={`${alloc.hallId}-${alloc.shift || ""}-${aIdx}`} className="border-2 border-slate-300 p-8 rounded-xl bg-white text-center text-slate-400 font-mono text-xs">
                                      {lang === "ml"
                                        ? `${alloc.hallName}: ഈ ഹാളിൽ ഫിൽട്ടർ ചെയ്ത വിദ്യാർത്ഥികൾ ആരും ഇരിക്കാൻ അനുവദിച്ചിട്ടില്ല.`
                                        : `No students matching filters in ${alloc.hallName}.`}
                                    </div>
                                  );
                                }
                                return null;
                              }

                              // Group students in this hall by class & division
                              const groupsMap = new Map<string, {
                                className: string;
                                division: string;
                                displayLabel: string;
                                students: AttendanceItem[];
                              }>();

                              hallStudents.forEach((st) => {
                                const gKey = `${st.class}__${st.div || ""}`;
                                if (!groupsMap.has(gKey)) {
                                  groupsMap.set(gKey, {
                                    className: st.class,
                                    division: st.div || "",
                                    displayLabel: st.div ? `${st.class}-${st.div}` : st.class,
                                    students: []
                                  });
                                }
                                groupsMap.get(gKey)!.students.push(st);
                              });

                              const sortedGroups = Array.from(groupsMap.values()).sort((a, b) => {
                                const classDiff = classesList.indexOf(a.className) - classesList.indexOf(b.className);
                                if (classDiff !== 0) return classDiff;
                                return (a.division || "A").localeCompare(b.division || "A");
                              });

                              return sortedGroups.map((group, gIdx) => {
                                const boysCount = group.students.filter(s => isMaleGender(s.gender)).length;
                                const girlsCount = group.students.filter(s => isFemaleGender(s.gender)).length;

                                return (
                                  <div
                                    key={`${alloc.hallId}_${alloc.shift || ""}_${group.displayLabel}_${aIdx}_${gIdx}`}
                                    className="border border-slate-300 p-3 sm:p-4 rounded-xl bg-white page-break-after mb-6 print:mb-0 print:border-none print:p-2"
                                    style={{ pageBreakAfter: "always", breakAfter: "page" }}
                                  >
                                    {/* Header Section */}
                                    <div className="text-center border-b border-slate-300 pb-1.5 mb-2">
                                      <div className="text-[10.5px] font-black text-slate-900 font-display tracking-tight uppercase leading-none">
                                        {madrasaName}
                                      </div>
                                      <div className="flex justify-between w-full text-[7.5px] text-slate-500 font-mono mt-0.5 px-2 leading-none">
                                        <span>{madrasaRegNo}</span>
                                        <span>{madrasaPlace}</span>
                                      </div>
                                      <div className="border-t border-dashed border-slate-200 my-1"></div>
                                      <h2 className="text-[11px] font-display font-black tracking-wider text-slate-900 uppercase leading-tight">
                                        {attendanceType === "multiDay" ? "CONSOLIDATED MULTI-DAY ATTENDANCE REGISTER" : "EXAM HALL ATTENDANCE LOG SHEET"}
                                      </h2>

                                      {/* Informational badges */}
                                      <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1">
                                        <span className="px-2 py-0.5 bg-emerald-800 text-white font-extrabold text-[8.5px] rounded uppercase tracking-wide">
                                          {lang === "ml" ? "ഹാൾ:" : "Hall:"} {alloc.hallName}
                                        </span>
                                        <span className="px-2 py-0.5 bg-indigo-700 text-white font-black text-[8.5px] rounded uppercase tracking-wide">
                                          {lang === "ml" ? `ക്ലാസ്സ്: ${group.displayLabel}` : `Class: ${group.displayLabel}`}
                                        </span>
                                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-800 font-bold text-[8px] rounded border border-slate-300">
                                          {lang === "ml" ? `ആകെ: ${group.students.length}` : `Total: ${group.students.length}`} (👦 {boysCount}, 👧 {girlsCount})
                                        </span>
                                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-800 font-bold text-[8px] rounded border border-slate-300">
                                          {lang === "ml" ? `ഷിഫ്റ്റ്: ${alloc.shift}` : `Shift: ${alloc.shift}`}
                                        </span>
                                        {attendanceType === "standard" && (
                                          <span className="px-1.5 py-0.5 bg-amber-50 text-amber-900 font-bold text-[8px] rounded border border-amber-300 font-mono">
                                            Date: {(() => {
                                              const gTT = getTimetableForClass(group.className);
                                              return gTT.length > 0 ? `${formatToDdMmmYyyy(gTT[0].dateStr)}${gTT.length > 1 ? ` - ${formatToDdMmmYyyy(gTT[gTT.length - 1].dateStr)}` : ""}` : "........................";
                                            })()}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Table Content (WhatsApp Slip Style: Boys & Girls Separated) */}
                                    {renderGenderSections(group.students, false, group.className)}

                                    {/* Signatures blocks at bottom */}
                                    {renderAttendanceSignatureFooter()}
                                  </div>
                                );
                              });
                            });
                          }

                          // MODE 2: "classMaster" -> Combined All Halls per Class with Page Break
                          if (attendanceGroupBy === "classMaster") {
                            const allStudents: AttendanceItem[] = [];
                            matchingAllocations.forEach(alloc => {
                              allStudents.push(...getStudentsFromAlloc(alloc));
                            });

                            if (allStudents.length === 0) {
                              return (
                                <div className="border-2 border-slate-300 p-8 rounded-xl bg-white text-center text-slate-400 font-mono text-xs">
                                  {lang === "ml" ? "വിദ്യാർത്ഥികൾ ആരും ലഭ്യമല്ല." : "No students available."}
                                </div>
                              );
                            }

                            const masterGroupsMap = new Map<string, {
                              className: string;
                              division: string;
                              displayLabel: string;
                              students: AttendanceItem[];
                            }>();

                            allStudents.forEach((st) => {
                              const gKey = `${st.class}__${st.div || ""}`;
                              if (!masterGroupsMap.has(gKey)) {
                                masterGroupsMap.set(gKey, {
                                  className: st.class,
                                  division: st.div || "",
                                  displayLabel: st.div ? `${st.class}-${st.div}` : st.class,
                                  students: []
                                });
                              }
                              masterGroupsMap.get(gKey)!.students.push(st);
                            });

                            const sortedMasterGroups = Array.from(masterGroupsMap.values()).sort((a, b) => {
                              const classDiff = classesList.indexOf(a.className) - classesList.indexOf(b.className);
                              if (classDiff !== 0) return classDiff;
                              return (a.division || "A").localeCompare(b.division || "A");
                            });

                            return sortedMasterGroups.map((group) => {
                              const boysCount = group.students.filter(s => isMaleGender(s.gender)).length;
                              const girlsCount = group.students.filter(s => isFemaleGender(s.gender)).length;

                              return (
                                <div
                                  key={`master_${group.displayLabel}`}
                                  className="border border-slate-300 p-3 sm:p-4 rounded-xl bg-white page-break-after mb-6 print:mb-0 print:border-none print:p-2"
                                  style={{ pageBreakAfter: "always", breakAfter: "page" }}
                                >
                                  {/* Header Section */}
                                  <div className="text-center border-b border-slate-300 pb-1.5 mb-2">
                                    <div className="text-[10.5px] font-black text-slate-900 font-display tracking-tight uppercase leading-none">
                                      {madrasaName}
                                    </div>
                                    <div className="flex justify-between w-full text-[7.5px] text-slate-500 font-mono mt-0.5 px-2 leading-none">
                                      <span>{madrasaRegNo}</span>
                                      <span>{madrasaPlace}</span>
                                    </div>
                                    <div className="border-t border-dashed border-slate-200 my-1"></div>
                                    <h2 className="text-[11px] font-display font-black tracking-wider text-slate-900 uppercase leading-tight">
                                      {attendanceType === "multiDay"
                                        ? "CLASS CONSOLIDATED MASTER ATTENDANCE REGISTER (ALL HALLS)"
                                        : "CLASS CONSOLIDATED MASTER ATTENDANCE LOG (ALL HALLS)"}
                                    </h2>

                                    <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1">
                                      <span className="px-2 py-0.5 bg-indigo-700 text-white font-black text-[8.5px] rounded uppercase tracking-wide">
                                        {lang === "ml" ? `ക്ലാസ്സ്: ${group.displayLabel}` : `Class: ${group.displayLabel}`}
                                      </span>
                                      <span className="px-2 py-0.5 bg-emerald-800 text-white font-extrabold text-[8.5px] rounded uppercase tracking-wide">
                                        {lang === "ml" ? "എല്ലാ ഹാളുകളും" : "All Exam Halls"}
                                      </span>
                                      <span className="px-1.5 py-0.5 bg-slate-100 text-slate-800 font-bold text-[8px] rounded border border-slate-300">
                                        {lang === "ml" ? `ആകെ: ${group.students.length}` : `Total: ${group.students.length}`} (👦 {boysCount}, 👧 {girlsCount})
                                      </span>
                                      {attendanceType === "standard" && (
                                        <span className="px-1.5 py-0.5 bg-amber-50 text-amber-900 font-bold text-[8px] rounded border border-amber-300 font-mono">
                                          Date: {(() => {
                                            const gTT = getTimetableForClass(group.className);
                                            return gTT.length > 0 ? `${formatToDdMmmYyyy(gTT[0].dateStr)}${gTT.length > 1 ? ` - ${formatToDdMmmYyyy(gTT[gTT.length - 1].dateStr)}` : ""}` : "........................";
                                          })()}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Table Content (WhatsApp Slip Style: Boys & Girls Separated) */}
                                  {renderGenderSections(group.students, true, group.className)}

                                  {/* Signatures blocks at bottom */}
                                  <div className="grid grid-cols-2 gap-4 mt-2.5 pt-1.5 border-t border-slate-200">
                                    <div className="space-y-1">
                                      <p className="text-[7.5px] uppercase tracking-wider font-extrabold text-slate-600">
                                        {classSignatureLabel}:
                                      </p>
                                      <div className="border-b border-slate-400 w-36 pt-3.5"></div>
                                      <p className="text-[6.5px] font-mono text-slate-400">{classSignatureLabel}</p>
                                    </div>
                                    <div className="space-y-1 text-right flex flex-col items-end">
                                      <p className="text-[7.5px] uppercase tracking-wider font-extrabold text-slate-600 text-right">
                                        {headSignatureLabel}:
                                      </p>
                                      <div className="border-b border-slate-400 w-36 pt-3.5"></div>
                                      <p className="text-[6.5px] font-mono text-slate-400 text-right">Verified & Register Entry Completed</p>
                                    </div>
                                  </div>
                                </div>
                              );
                            });
                          }

                          // MODE 3 & 4: "classContinuous" or "none" -> Single Sheet per Hall
                          return matchingAllocations.map((alloc, aIdx) => {
                            const hallStudents = getStudentsFromAlloc(alloc);

                            if (hallStudents.length === 0) {
                              if (selectedPrintHall !== "All") {
                                return (
                                  <div key={`${alloc.hallId}-${alloc.shift || ""}-${aIdx}`} className="border-2 border-slate-300 p-8 rounded-xl bg-white text-center text-slate-400 font-mono text-xs">
                                    {lang === "ml"
                                      ? `${alloc.hallName}: ഈ ഹാളിൽ ഫിൽട്ടർ ചെയ്ത വിദ്യാർത്ഥികൾ ആരും ഇരിക്കാൻ അനുവദിച്ചിട്ടില്ല.`
                                      : `No students matching filters in ${alloc.hallName}.`}
                                  </div>
                                );
                              }
                              return null;
                            }

                            if (attendanceGroupBy === "classContinuous") {
                              hallStudents.sort((a, b) => {
                                const classDiff = classesList.indexOf(a.class) - classesList.indexOf(b.class);
                                if (classDiff !== 0) return classDiff;
                                const divDiff = (a.div || "A").localeCompare(b.div || "A");
                                if (divDiff !== 0) return divDiff;
                                return compareRollNumbers(a.adm, b.adm);
                              });
                            } else {
                              // "none" -> maintain seating order
                              hallStudents.sort((a, b) => {
                                if (a.benchIdx !== b.benchIdx) return a.benchIdx - b.benchIdx;
                                return a.seatIdx - b.seatIdx;
                              });
                            }

                            const boysCount = hallStudents.filter(s => isMaleGender(s.gender)).length;
                            const girlsCount = hallStudents.filter(s => isFemaleGender(s.gender)).length;
                            const refClass = selectedPrintClass !== "All" ? selectedPrintClass : (hallStudents[0]?.class || "Class 5");

                            return (
                              <div
                                key={`${alloc.hallId}-${alloc.shift || ""}-${aIdx}`}
                                className="border border-slate-300 p-3 sm:p-4 rounded-xl bg-white page-break-after mb-6 print:mb-0 print:border-none print:p-2"
                                style={{ pageBreakAfter: "always", breakAfter: "page" }}
                              >
                                <div className="text-center border-b border-slate-300 pb-1.5 mb-2">
                                  <div className="text-[10.5px] font-black text-slate-900 font-display tracking-tight uppercase leading-none">{madrasaName}</div>
                                  <div className="flex justify-between w-full text-[7.5px] text-slate-500 font-mono mt-0.5 px-2 leading-none">
                                    <span>{madrasaRegNo}</span>
                                    <span>{madrasaPlace}</span>
                                  </div>
                                  <div className="border-t border-dashed border-slate-200 my-1"></div>
                                  <h2 className="text-[11px] font-display font-black tracking-wider text-slate-900 uppercase leading-tight">
                                    {attendanceType === "multiDay" ? "CONSOLIDATED MULTI-DAY ATTENDANCE REGISTER" : "EXAM HALL ATTENDANCE LOG SHEET"}
                                  </h2>
                                  <div className="text-base font-display font-black text-emerald-800 uppercase mt-0.5">
                                    {alloc.hallName}
                                  </div>
                                  <div className="mt-1 text-[8px] font-mono text-slate-600 uppercase flex flex-wrap justify-center gap-3">
                                    <span>Active Shift: <strong className="text-slate-900 font-bold">{alloc.shift}</strong></span>
                                    <span>Students Count: <strong className="text-slate-900 font-bold">{hallStudents.length}</strong> (👦 {boysCount}, 👧 {girlsCount})</span>
                                    {attendanceType === "standard" && (
                                      <span>
                                        Exam Date: {(() => {
                                          const hTT = getTimetableForClass(refClass);
                                          return hTT.length > 0 ? `${formatToDdMmmYyyy(hTT[0].dateStr)}${hTT.length > 1 ? ` - ${formatToDdMmmYyyy(hTT[hTT.length - 1].dateStr)}` : ""}` : "........................";
                                        })()}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Table Content (WhatsApp Slip Style: Boys & Girls Separated) */}
                                {renderGenderSections(hallStudents, false, refClass)}

                                {/* Signatures blocks at bottom */}
                                {renderAttendanceSignatureFooter()}
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}

                    {/* MARKLIST REPORT SHEET */}
                    {curTarget === "marklist" && (
                      <div className="bg-white p-4 sm:p-6 min-h-[29.1cm] font-sans text-slate-900 overflow-auto space-y-4">
                        {/* Orientation & Page Fit Toolbar */}
                        <div className="bg-slate-900 text-white p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md no-print border border-slate-800">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 bg-emerald-500/20 text-emerald-400 rounded-lg">📄</span>
                            <div>
                              <div className="text-xs font-black text-white leading-tight">
                                {lang === "ml" ? "A4 പ്രിന്റ് പേജ് ലേഔട്ട് ക്രമീകരണം" : "A4 Mark List Layout Controls"}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {lang === "ml" ? "വിഷയങ്ങളുടെ എണ്ണത്തിനനുസരിച്ച് പേജ് ലേഔട്ട് തിരഞ്ഞെടുക്കാം:" : "Choose orientation to perfectly fit subject columns:"}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setMarklistOrientation("portrait")}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                                marklistOrientation === "portrait"
                                  ? "bg-emerald-600 text-white border-emerald-400 shadow-sm"
                                  : "bg-slate-800 text-slate-300 hover:text-white border-slate-700"
                              }`}
                            >
                              <span>📄</span>
                              <span>{lang === "ml" ? "A4 പോർട്രെയ്റ്റ് (Portrait)" : "A4 Portrait (Vertical)"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setMarklistOrientation("landscape")}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                                marklistOrientation === "landscape"
                                  ? "bg-emerald-600 text-white border-emerald-400 shadow-sm"
                                  : "bg-slate-800 text-slate-300 hover:text-white border-slate-700"
                              }`}
                            >
                              <span>📜</span>
                              <span>{lang === "ml" ? "A4 ലാൻഡ്‌സ്‌കേപ്പ് (Landscape)" : "A4 Landscape (Horizontal)"}</span>
                            </button>
                          </div>
                        </div>

                        <Suspense fallback={null}>
                          <PrintableMarklistSheet 
                            madrasaName={madrasaName}
                            examTitle={effectiveResultsData.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം"}
                            academicYear={effectiveResultsData.academicYear || "2025-2026"}
                            resultsData={effectiveResultsData}
                            workspaceStudents={students}
                            examSettings={effectiveResultsData.settings || DEFAULT_EXAM_SETTINGS}
                            isPreview={true}
                            selectedClass={selectedPrintClass}
                            selectedDivision={selectedPrintDivision}
                            showAdmissionNo={showAdmissionNumberInPrint && marklistShowAdmNo}
                            orientation={marklistOrientation}
                            classSignatureLabel={classSignatureLabel}
                            headSignatureLabel={headSignatureLabel}
                          />
                        </Suspense>
                      </div>
                    )}


                    {/* QUESTION PAPER DISTRIBUTION SUMMARY SHEET */}
                    {curTarget === "qpDistribution" && (
                      <div className="bg-white p-6 sm:p-8 min-h-[29.1cm] font-sans text-slate-900 overflow-auto">
                        <Suspense fallback={null}>
                          <PrintableQpDistributionSheet 
                            madrasaName={madrasaName}
                            madrasaRegNo={madrasaRegNo}
                            madrasaPlace={madrasaPlace}
                            examTitle={effectiveResultsData.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം"}
                            academicYear={effectiveResultsData.academicYear || "2025-2026"}
                            halls={halls}
                            allocations={activePrintAllocations}
                            workspaceStudents={students}
                            selectedClass={selectedPrintClass}
                            selectedDivision={selectedPrintDivision}
                            selectedHall={selectedPrintHall}
                            selectedShift={selectedPrintShift}
                            classShiftMap={classShiftMap}
                            isPreview={true}
                          />
                        </Suspense>
                      </div>
                    )}

                    {/* OPTION 8: PHYSICAL BENCH SETUP SUMMARY SHEET (ALL SHIFTS CONSOLIDATED) */}
                    {curTarget === "benchSummary" && (
                      <div className="p-8 bg-white min-h-[29.1cm] font-sans text-slate-900">
                        {(() => {
                          const configuredShifts: string[] = shiftsMode === "single"
                            ? ["Shift 1"]
                            : (shiftsMode === "two" ? ["Shift 1", "Shift 2"] : ["Shift 1", "Shift 2", "Shift 3"]);

                          const isMultiShift = configuredShifts.length > 1;

                          return (
                            <div>
                              {/* Header */}
                              <div className="border-b-2 border-slate-900 pb-4 mb-6">
                                <div className="text-base font-black text-slate-900 font-display tracking-tight uppercase text-center mb-1">
                                  {madrasaName}
                                </div>
                                <div className="flex justify-between w-full text-[11px] text-slate-500 font-mono mb-2">
                                  <span>{madrasaRegNo}</span>
                                  <span>{madrasaPlace}</span>
                                </div>
                                <div className="text-center">
                                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 bg-slate-100 inline-block px-4 py-1 rounded-lg border border-slate-300">
                                    {isMultiShift
                                      ? (lang === "ml"
                                          ? `ഹാൾ തിരിച്ചുള്ള സംയോജിത ഭൗതിക ബെഞ്ചുകളുടെ കണക്ക് (ALL SHIFTS CONSOLIDATED BENCH REGISTER)`
                                          : `ALL SHIFTS CONSOLIDATED EXAM HALL BENCH SETUP REGISTER (${configuredShifts.join(" & ")})`)
                                      : (lang === "ml"
                                          ? "ഹാൾ തിരിച്ചുള്ള ഭൗതിക ബെഞ്ചുകളുടെ കണക്ക് (EXAM HALL BENCH SETUP REGISTER)"
                                          : "EXAM HALL PHYSICAL BENCH SETUP REGISTER")}
                                  </h2>
                                  <p className="text-[10px] text-slate-500 mt-1.5 font-sans">
                                    {isMultiShift
                                      ? (lang === "ml"
                                          ? "പരീക്ഷയ്ക്ക് മുൻപായി ഓരോ ഹാളിലും എല്ലാ ഷിഫ്റ്റുകൾക്കുമായി ആവശ്യമായ പരമാവധി ബെഞ്ചുകൾ (Max Benches) ഇട്ടിട്ടുണ്ടെന്ന് ഉറപ്പുവരുത്തുക."
                                          : "Hall superintendent must verify that the maximum physical benches required across all shifts are placed in each room before exams.")
                                      : (lang === "ml"
                                          ? "പരീക്ഷാ ചുമതലയുള്ള ഉദ്യോഗസ്ഥർ ഓരോ ഹാളിലും താഴെ കാണിച്ച എണ്ണം ബെഞ്ചുകൾ ഇട്ടിട്ടുണ്ടെന്ന് പരിശോധിച്ചു ഒപ്പുവെക്കുക."
                                          : "Hall superintendent must verify and confirm that the exact physical benches listed below are placed in each room before exams.")}
                                  </p>
                                </div>
                              </div>

                              {isMultiShift ? (
                                <div className="space-y-6">
                                  {/* Multi-Shift Consolidated Master Setup Table */}
                                  <div>
                                    <div className="mb-2 flex items-center justify-between">
                                      <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                                        <span>🏛️</span>
                                        <span>
                                          {lang === "ml"
                                            ? "1. എല്ലാ ഷിഫ്റ്റുകൾക്കുമുള്ള സംയോജിത ബെഞ്ച് ആവശ്യകത (Master Bench Placement Table)"
                                            : "1. Consolidated Master Bench Placement Table (All Shifts)"}
                                        </span>
                                      </h3>
                                      <span className="text-[10px] font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
                                        {lang === "ml" ? "എല്ലാ ഷിഫ്റ്റുകളും ഒരുമിച്ച്" : "All Shifts Combined"}
                                      </span>
                                    </div>

                                    {(() => {
                                      const shiftsSummaries = configuredShifts.map((sh) => ({
                                        shift: sh,
                                        summary: getHallBenchSummaryForShift(sh),
                                      }));

                                      const hallRows = halls.map((hall, idx) => {
                                        const perShift = shiftsSummaries.map((s) => {
                                          const hSum = s.summary.find((h) => h.hallId === hall.id);
                                          return {
                                            shift: s.shift,
                                            students: hSum ? hSum.totalStudentsInHall : 0,
                                            benches: hSum ? hSum.physicalBenches : 0,
                                            density: hSum ? hSum.avgDensity : "0.0",
                                          };
                                        });
                                        const maxBenches = Math.max(...perShift.map((p) => p.benches), 0);

                                        return {
                                          index: idx + 1,
                                          hallId: hall.id,
                                          hallName: hall.name,
                                          perShift,
                                          maxBenches,
                                          benchRange: maxBenches > 0 ? `#1 മുതൽ #${maxBenches} വരെ` : "-",
                                          benchRangeEn: maxBenches > 0 ? `#1 to #${maxBenches}` : "-",
                                        };
                                      });

                                      const totalMaxBenches = hallRows.reduce((acc, r) => acc + r.maxBenches, 0);

                                      return (
                                        <table className="w-full text-left border-collapse text-xs border border-slate-300">
                                          <thead>
                                            <tr className="bg-slate-100 border-b-2 border-slate-300 text-[10px] font-black text-slate-800 uppercase">
                                              <th className="p-2 border-r border-slate-300 w-10 text-center">#</th>
                                              <th className="p-2 border-r border-slate-300">{lang === "ml" ? "ഹാളിന്റെ പേര്" : "Hall Name"}</th>
                                              {configuredShifts.map((sh) => (
                                                <th key={sh} className="p-2 border-r border-slate-300 text-center">
                                                  {lang === "ml" ? `${sh} (കുട്ടികൾ / ബെഞ്ച്)` : `${sh} (Std / Benches)`}
                                                </th>
                                              ))}
                                              <th className="p-2 border-r border-slate-300 text-center bg-emerald-50 text-emerald-950 font-black">
                                                {lang === "ml" ? "ഹാളിൽ ഇടേണ്ട പരമാവധി ബെഞ്ചുകൾ" : "Max Benches to Place"}
                                              </th>
                                              <th className="p-2 border-r border-slate-300 text-center">{lang === "ml" ? "ബെഞ്ച് നമ്പർ ക്രമം" : "Bench Range"}</th>
                                              <th className="p-2 border-r border-slate-300 text-center w-24">{lang === "ml" ? "പരിശോധന" : "Verification"}</th>
                                              <th className="p-2 text-right w-28">{lang === "ml" ? "ഒപ്പ്" : "Signature"}</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-200">
                                            {hallRows.map((row, rIdx) => (
                                              <tr key={`${row.hallId}-${rIdx}`} className="hover:bg-slate-50 font-sans">
                                                <td className="p-2 border-r border-slate-300 text-center font-mono font-bold text-slate-500 text-2xs">
                                                  {row.index}
                                                </td>
                                                <td className="p-2 border-r border-slate-300 font-display font-black text-slate-900 text-xs">
                                                  {row.hallName}
                                                </td>
                                                {row.perShift.map((p) => (
                                                  <td key={p.shift} className="p-2 border-r border-slate-300 text-center font-mono text-xs">
                                                    <span className="font-bold text-slate-800">{p.students} {lang === "ml" ? "കുട്ടികൾ" : "std"}</span>
                                                    <span className="text-slate-400 mx-1">/</span>
                                                    <span className="font-extrabold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                                                      {p.benches} {lang === "ml" ? "ബെഞ്ച്" : "b"}
                                                    </span>
                                                  </td>
                                                ))}
                                                <td className="p-2 border-r border-slate-300 text-center font-mono font-black text-sm text-emerald-950 bg-emerald-50/70">
                                                  {row.maxBenches} {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                                                </td>
                                                <td className="p-2 border-r border-slate-300 text-center font-mono text-2xs text-slate-600">
                                                  {lang === "ml" ? row.benchRange : row.benchRangeEn}
                                                </td>
                                                <td className="p-2 border-r border-slate-300 text-center font-mono text-2xs text-slate-600">
                                                  [ &nbsp; ] {lang === "ml" ? "ശരിയാണ്" : "OK"}
                                                </td>
                                                <td className="p-2 text-right font-mono text-slate-300 text-2xs">
                                                  ....................
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                          <tfoot>
                                            <tr className="bg-slate-100 font-black border-t-2 border-slate-400 text-slate-950">
                                              <td colSpan={2} className="p-2 border-r border-slate-300 text-xs">
                                                {lang === "ml" ? "ആകെ സംഗ്രഹം (Total Madrasa):" : "Total Madrasa Summary:"}
                                              </td>
                                              {configuredShifts.map((sh) => {
                                                const sSum = getHallBenchSummaryForShift(sh);
                                                const totStudents = sSum.reduce((acc, h) => acc + h.totalStudentsInHall, 0);
                                                const totBenches = sSum.reduce((acc, h) => acc + h.physicalBenches, 0);
                                                return (
                                                  <td key={sh} className="p-2 border-r border-slate-300 text-center font-mono text-xs">
                                                    <span className="font-bold">{totStudents}</span> / <span className="font-black text-slate-900">{totBenches} ബ</span>
                                                  </td>
                                                );
                                              })}
                                              <td className="p-2 border-r border-slate-300 text-center font-mono text-sm text-emerald-950 bg-emerald-100 font-black">
                                                {totalMaxBenches} {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                                              </td>
                                              <td colSpan={3} className="p-2 text-right text-2xs text-slate-600 font-sans">
                                                {lang === "ml"
                                                  ? `ആകെ ${halls.length} ഹാളുകളിൽ ${totalMaxBenches} ഭൗതിക ബെഞ്ചുകൾ ഇട്ടാൽ എല്ലാ ഷിഫ്റ്റുകളും പൂർണ്ണമാകും.`
                                                  : `Placing ${totalMaxBenches} physical benches across ${halls.length} halls covers all shifts.`}
                                              </td>
                                            </tr>
                                          </tfoot>
                                        </table>
                                      );
                                    })()}
                                  </div>

                                  {/* Shift-Wise Detailed Registers */}
                                  <div className="space-y-5 pt-2">
                                    <div className="flex items-center gap-2 border-b border-slate-300 pb-1.5">
                                      <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                                        {lang === "ml"
                                          ? "2. ഓരോ ഷിഫ്റ്റിലെയും വിശദമായ ഹാൾ കണക്കുകൾ (Shift-wise Hall Breakdown)"
                                          : "2. Shift-wise Detailed Hall Registers"}
                                      </h3>
                                    </div>

                                    {configuredShifts.map((sh, sIdx) => {
                                      const shiftSummary = getHallBenchSummaryForShift(sh);
                                      const shiftClasses = DEFAULT_CLASSES.filter(
                                        (cl) => (classShiftMap[cl] || (sIdx === 0 ? "Shift 1" : "Shift 2")) === sh
                                      );
                                      const totalShiftStudents = shiftSummary.reduce((acc, h) => acc + h.totalStudentsInHall, 0);
                                      const totalShiftBenches = shiftSummary.reduce((acc, h) => acc + h.physicalBenches, 0);

                                      return (
                                        <div key={sh} className="border border-slate-300 rounded-lg overflow-hidden">
                                          <div className="bg-slate-800 text-white p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div className="flex items-center gap-2">
                                              <span className="px-2 py-0.5 bg-emerald-500 text-slate-950 font-black text-2xs rounded">
                                                {sh}
                                              </span>
                                              <span className="font-extrabold text-sm">
                                                {lang === "ml" ? `ഷിഫ്റ്റ് ${sIdx + 1} (${sh})` : sh}
                                              </span>
                                              <span className="text-slate-300 text-2xs">
                                                • {lang === "ml" ? "ഉൾപ്പെടുന്ന ക്ലാസ്സുകൾ:" : "Classes:"}{" "}
                                                <span className="text-white font-bold">{shiftClasses.map(cls => {
                                                  const count = activePrintAllocations.flatMap(alloc => alloc.benches.flatMap(row => row.filter(s => s.studentClass === cls))).length;
                                                  return `${cls} (${count} ${lang === "ml" ? "കുട്ടികൾ" : "Students"})`;
                                                }).join(", ") || "-"}</span>
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-3 font-mono text-2xs">
                                              <span>{lang === "ml" ? "കുട്ടികൾ:" : "Students:"} <strong className="text-emerald-400">{totalShiftStudents}</strong></span>
                                              <span>{lang === "ml" ? "ആവശ്യമായ ബെഞ്ചുകൾ:" : "Benches:"} <strong className="text-emerald-400">{totalShiftBenches}</strong></span>
                                            </div>
                                          </div>

                                          <table className="w-full text-left border-collapse text-xs">
                                            <thead>
                                              <tr className="bg-slate-50 border-b border-slate-300 text-[10px] font-bold text-slate-700 uppercase">
                                                <th className="p-2 border-r border-slate-200 w-10 text-center">#</th>
                                                <th className="p-2 border-r border-slate-200">{lang === "ml" ? "ഹാളിന്റെ പേര്" : "Hall Name"}</th>
                                                <th className="p-2 border-r border-slate-200">{lang === "ml" ? "ഇരിക്കുന്ന ക്ലാസ്സുകൾ" : "Classes Seated"}</th>
                                                <th className="p-2 border-r border-slate-200 text-center">{lang === "ml" ? "കുട്ടികൾ" : "Students"}</th>
                                                <th className="p-2 border-r border-slate-200 text-center">{lang === "ml" ? "ബെഞ്ചുകൾ" : "Benches"}</th>
                                                <th className="p-2 border-r border-slate-200 text-center">{lang === "ml" ? "ബെഞ്ച് നമ്പറുകൾ" : "Bench Range"}</th>
                                                <th className="p-2 border-r border-slate-200 text-center">{lang === "ml" ? "ബെഞ്ചിൽ" : "Students/Bench"}</th>
                                                <th className="p-2 text-center w-24">{lang === "ml" ? "പരിശോധന" : "Verification"}</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                              {shiftSummary.map((h, hIdx) => (
                                                <tr key={`${h.hallId}-${sh}-${hIdx}`} className="hover:bg-slate-50/70 font-sans text-2xs">
                                                  <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-slate-500">
                                                    {hIdx + 1}
                                                  </td>
                                                  <td className="p-2 border-r border-slate-200 font-display font-black text-slate-900 text-xs">
                                                    {h.hallName}
                                                  </td>
                                                  <td className="p-2 border-r border-slate-200 text-slate-700">
                                                    {h.classesInHall && h.classesInHall.length > 0 ? (
                                                      <span className="font-semibold text-slate-800">{h.classesInHall.join(", ")}</span>
                                                    ) : (
                                                      <span className="text-slate-400 italic">{lang === "ml" ? "കുട്ടികളില്ല" : "No students"}</span>
                                                    )}
                                                  </td>
                                                  <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-slate-800">
                                                    {h.totalStudentsInHall}
                                                  </td>
                                                  <td className="p-2 border-r border-slate-200 text-center font-mono font-black text-xs text-slate-900">
                                                    {h.physicalBenches}
                                                  </td>
                                                  <td className="p-2 border-r border-slate-200 text-center font-mono text-3xs text-slate-600">
                                                    {lang === "ml" ? h.benchRange : h.benchRangeEn}
                                                  </td>
                                                  <td className="p-2 border-r border-slate-200 text-center font-mono text-3xs text-slate-700">
                                                    {h.avgDensity} <span className="text-slate-400">({lang === "ml" ? `മാക്സ് ${h.maxDensity}` : `max ${h.maxDensity}`})</span>
                                                  </td>
                                                  <td className="p-2 text-center font-mono text-3xs text-slate-600">
                                                    [ &nbsp; ] {lang === "ml" ? "ശരിയാണ്" : "OK"}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (
                                /* Single Shift Table */
                                (() => {
                                  const benchSummary = getHallBenchSummaryList();
                                  const totalBenches = benchSummary.reduce((acc, h) => acc + h.physicalBenches, 0);
                                  const totalStudents = benchSummary.reduce((acc, h) => acc + h.totalStudentsInHall, 0);

                                  return (
                                    <div className="space-y-6">
                                      <table className="w-full text-left border-collapse text-xs border border-slate-300">
                                        <thead>
                                          <tr className="bg-slate-100 border-b-2 border-slate-300 text-[11px] font-black text-slate-800 uppercase">
                                            <th className="p-3 border-r border-slate-300 w-12 text-center">#</th>
                                            <th className="p-3 border-r border-slate-300">{lang === "ml" ? "ഹാളിന്റെ പേര്" : "Hall Name"}</th>
                                            <th className="p-3 border-r border-slate-300 text-center">{lang === "ml" ? "കുട്ടികൾ" : "Students"}</th>
                                            <th className="p-3 border-r border-slate-300 text-center bg-emerald-50 text-emerald-950 font-black">
                                              {lang === "ml" ? "ആകെ ബെഞ്ചുകൾ" : "Total Benches"}
                                            </th>
                                            <th className="p-3 border-r border-slate-300 text-center bg-blue-50 text-blue-950 font-black">
                                              {lang === "ml" ? "👦 ബോയ്സ്" : "👦 Boys"}
                                            </th>
                                            <th className="p-3 border-r border-slate-300 text-center bg-pink-50 text-pink-950 font-black">
                                              {lang === "ml" ? "👧 ഗേൾസ്" : "👧 Girls"}
                                            </th>
                                            <th className="p-3 border-r border-slate-300 text-center">{lang === "ml" ? "ബെഞ്ച് നമ്പറുകൾ" : "Bench Numbers"}</th>
                                            <th className="p-3 border-r border-slate-300 text-center">{lang === "ml" ? "ബെഞ്ചിൽ" : "Students/Bench"}</th>
                                            <th className="p-3 border-r border-slate-300 text-center">{lang === "ml" ? "പരിശോധന" : "Verification"}</th>
                                            <th className="p-3 text-right">{lang === "ml" ? "സൂപ്രണ്ടിന്റെ ഒപ്പ്" : "Signature"}</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                          {benchSummary.map((h, idx) => (
                                            <tr key={`${h.hallId}-${idx}`} className="hover:bg-slate-50">
                                              <td className="p-3 border-r border-slate-300 text-center font-mono font-bold text-slate-500">
                                                {idx + 1}
                                              </td>
                                              <td className="p-3 border-r border-slate-300 font-display font-black text-slate-900 text-sm">
                                                {h.hallName}
                                              </td>
                                              <td className="p-3 border-r border-slate-300 text-center font-mono font-bold text-slate-800">
                                                {h.totalStudentsInHall}
                                              </td>
                                              <td className="p-3 border-r border-slate-300 text-center font-mono font-black text-base text-emerald-900 bg-emerald-50/50">
                                                {h.physicalBenches}
                                              </td>
                                              <td className="p-3 border-r border-slate-300 text-center font-mono text-2xs text-slate-600">
                                                {lang === "ml" ? h.benchRange : h.benchRangeEn}
                                              </td>
                                              <td className="p-3 border-r border-slate-300 text-center font-mono text-xs text-slate-700">
                                                {h.avgDensity} <span className="text-[10px] text-slate-400">({lang === "ml" ? `മാക്സ് ${h.maxDensity}` : `max ${h.maxDensity}`})</span>
                                              </td>
                                              <td className="p-3 border-r border-slate-300 text-center font-mono text-2xs text-slate-600">
                                                [ &nbsp; ] {lang === "ml" ? "ബെഞ്ചുകൾ ശരിയാണ്" : "OK"}
                                              </td>
                                              <td className="p-3 text-right font-mono text-slate-300 text-xs">
                                                ..........................
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                        <tfoot>
                                          <tr className="bg-slate-100 font-black border-t-2 border-slate-400 text-slate-950">
                                            <td colSpan={2} className="p-3 border-r border-slate-300 text-sm">
                                              {lang === "ml" ? "ആകെ ആകെത്തുക (Total):" : "Total Madrasa Summary:"}
                                            </td>
                                            <td className="p-3 border-r border-slate-300 text-center font-mono text-sm">
                                              {totalStudents}
                                            </td>
                                            <td className="p-3 border-r border-slate-300 text-center font-mono text-lg text-emerald-950 bg-emerald-100">
                                              {totalBenches}
                                            </td>
                                            <td colSpan={4} className="p-3 text-right text-xs text-slate-600 font-sans">
                                              {lang === "ml" ? `ആകെ ${benchSummary.length} ഹാളുകൾ ക്രമീകരിച്ചു` : `Total ${benchSummary.length} halls configured`}
                                            </td>
                                          </tr>
                                        </tfoot>
                                      </table>
                                    </div>
                                  );
                                })()
                              )}

                              {/* Official Verification signoff */}
                              <div className="grid grid-cols-2 gap-8 mt-10 pt-5 border-t-2 border-slate-300">
                                <div className="space-y-3">
                                  <p className="text-xs uppercase tracking-wider font-extrabold text-slate-600">
                                    {lang === "ml" ? "ഹാൾ ക്രമീകരണ ചുമതലക്കാരൻ (Hall In-Charge):" : "HALL IN-CHARGE VERIFICATION:"}
                                  </p>
                                  <div className="border-b border-slate-400 w-3/4 pt-7"></div>
                                  <p className="text-3xs font-mono text-slate-400">Name & Signature with Date</p>
                                </div>
                                <div className="space-y-3 text-right">
                                  <p className="text-xs uppercase tracking-wider font-extrabold text-slate-600 text-right">
                                    {headSignatureLabel}:
                                  </p>
                                  <div className="border-b border-slate-400 w-3/4 ml-auto pt-7"></div>
                                  <p className="text-3xs font-mono text-slate-400 text-right">Office Seal & Signature</p>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* OPTION 9: VISUAL SEATING DESK MAP (HALL-WISE ILLUSTRATED DESK-BY-DESK MAPPING) */}
                    {curTarget === "visualSeatingMap" && (
                      <div className="bg-white p-4 sm:p-6 print:p-2 min-h-[29.1cm] font-sans text-slate-900">
                        {(() => {
                          const targetAllocs = activePrintAllocations.filter(alloc => 
                            selectedPrintHall === "All" || alloc.hallId === selectedPrintHall
                          );

                          if (targetAllocs.length === 0) {
                            return (
                              <div className="text-center py-20 text-slate-400 font-mono text-xs">
                                {lang === "ml" ? "സീറ്റിംഗ് വിവരങ്ങൾ ലഭ്യമല്ല. ദയവായി സീറ്റിംഗ് മാട്രിക്സ് കാൽക്കുലേറ്റ് ചെയ്യുക." : "No seating allocation found. Please calculate seating matrix first."}
                              </div>
                            );
                          }

                          return targetAllocs.map((alloc, aIdx) => {
                            const totalBenches = alloc.benches.length;
                            const totalStudentsInHall = alloc.totalStudents;
                            const classesInHall = Array.from(new Set(
                              alloc.benches.flatMap(row => row.filter(s => s.studentClass).map(s => s.studentClass!))
                            )).sort();
                            const classesInHallWithCount = classesInHall.map(cls => {
                              const count = alloc.benches.flatMap(row => row.filter(s => s.studentClass === cls)).length;
                              return `${cls} (${count})`;
                            }).join(" · ");

                            return (
                              <div 
                                key={`${alloc.hallId}-${alloc.shift || ""}-${aIdx}`} 
                                className="visual-seating-map-sheet page-break-after"
                                style={{
                                  pageBreakAfter: "always",
                                  breakAfter: "page",
                                  boxSizing: "border-box"
                                }}
                              >
                                {aIdx > 0 && <div className="h-6 no-print" />}
                                
                                {/* Header: Official Madrasa Seating Header (Streamlined for 1-Page A4 Fit) */}
                                <div className="border-b-2 border-slate-900 pb-2 mb-2 flex items-center justify-between gap-3">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[9px] font-black uppercase tracking-wider bg-slate-900 text-white px-2 py-0.5 rounded font-mono">
                                        HALL SEATING LAYOUT MAP • ഡെസ്ക് മാപ്പിംഗ് ചാർട്ട്
                                      </span>
                                      <span className="text-[9px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                        {alloc.shift || (selectedPrintShift === "All" ? activeShift : selectedPrintShift)}
                                      </span>
                                      {classesInHall.length > 0 && (
                                        <span className="text-[9px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                          🏷️ {lang === "ml" ? "ക്ലാസുകൾ: " : "Classes: "}<strong>{classesInHallWithCount}</strong>
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-baseline gap-2 flex-wrap">
                                      <h2 className="text-lg sm:text-xl font-black font-display uppercase tracking-tight text-slate-950">
                                        {madrasaName}
                                      </h2>
                                      <p className="text-[10px] text-slate-600 font-medium flex items-center gap-1.5">
                                        <span>Reg No: <strong>{madrasaRegNo || "—"}</strong></span>
                                        <span>•</span>
                                        <span>{madrasaPlace || "Kerala"}</span>
                                      </p>
                                    </div>
                                  </div>

                                  {/* Hall Badge & Capacity */}
                                  <div className="text-right shrink-0 bg-slate-50 border-2 border-slate-800 py-1.5 px-3 rounded-xl min-w-[150px]">
                                    <div className="text-base font-black text-slate-950 font-display flex items-center justify-end gap-1">
                                      <span>🏛️</span>
                                      <span>{alloc.hallName}</span>
                                    </div>
                                    <div className="text-[10.5px] font-mono font-bold text-slate-700 flex justify-end gap-1.5">
                                      <span><strong>{totalBenches}</strong> ബെഞ്ചുകൾ</span>
                                      <span>•</span>
                                      <span className="text-emerald-800 font-black"><strong>{totalStudentsInHall}</strong> കുട്ടികൾ</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Visual Front Board Indicator (Compact) */}
                                <div className="w-full text-center border-b border-dashed border-slate-400 pb-1 mb-2.5">
                                  <span className="text-[9px] font-mono font-black tracking-wider text-slate-700 uppercase bg-slate-100 px-3 py-0.5 rounded-full border border-slate-300">
                                    ◀◀ പരീക്ഷാ ഹാളിന്റെ മുൻഭാഗം / സൂപ്രണ്ട് ബോർഡ് (FRONT OF ROOM) ◀◀
                                  </span>
                                </div>

                                {/* Illustrated Desk Grid (Side-by-Side: Boys Left, Girls Right) */}
                                {(() => {
                                  // Partition benches into boys benches and girls benches
                                  const boysBenchList: { row: typeof alloc.benches[0]; bIdx: number }[] = [];
                                  const girlsBenchList: { row: typeof alloc.benches[0]; bIdx: number }[] = [];

                                  alloc.benches.forEach((row, bIdx) => {
                                    const hasBoys = row.some(s => s.studentId && (s.studentGender === "Male" || (s.studentGender as any) === "Boy"));
                                    const hasGirls = row.some(s => s.studentId && (s.studentGender === "Female" || (s.studentGender as any) === "Girl"));
                                    if (hasBoys && !hasGirls) {
                                      boysBenchList.push({ row, bIdx });
                                    } else if (hasGirls && !hasBoys) {
                                      girlsBenchList.push({ row, bIdx });
                                    } else if (hasBoys && hasGirls) {
                                      const bCount = row.filter(s => s.studentGender === "Male").length;
                                      const gCount = row.filter(s => s.studentGender === "Female").length;
                                      if (bCount >= gCount) boysBenchList.push({ row, bIdx });
                                      else girlsBenchList.push({ row, bIdx });
                                    } else {
                                      // Empty benches: distribute evenly
                                      if (boysBenchList.length <= girlsBenchList.length) {
                                        boysBenchList.push({ row, bIdx });
                                      } else {
                                        girlsBenchList.push({ row, bIdx });
                                      }
                                    }
                                  });

                                  // Default layout: Boys Left, Girls Right (or swapped if user set)
                                  let leftColBenches = deskMapSwapSides ? girlsBenchList : boysBenchList;
                                  let rightColBenches = deskMapSwapSides ? boysBenchList : girlsBenchList;
                                  let leftTitle = deskMapSwapSides ? "👧 പെൺകുട്ടികൾ (GIRLS ZONE)" : "👦 ആൺകുട്ടികൾ (BOYS ZONE)";
                                  let rightTitle = deskMapSwapSides ? "👦 ആൺകുട്ടികൾ (BOYS ZONE)" : "👧 പെൺകുട്ടികൾ (GIRLS ZONE)";
                                  let leftIsBoys = !deskMapSwapSides;

                                  // Fallback if hall is strictly single-gender
                                  if (girlsBenchList.length === 0 && boysBenchList.length > 0) {
                                    const mid = Math.ceil(boysBenchList.length / 2);
                                    leftColBenches = boysBenchList.slice(0, mid);
                                    rightColBenches = boysBenchList.slice(mid);
                                    leftTitle = "👦 ആൺകുട്ടികൾ (ഇടത് വരി - Row 1)";
                                    rightTitle = "👦 ആൺകുട്ടികൾ (വലത് വരി - Row 2)";
                                    leftIsBoys = true;
                                  } else if (boysBenchList.length === 0 && girlsBenchList.length > 0) {
                                    const mid = Math.ceil(girlsBenchList.length / 2);
                                    leftColBenches = girlsBenchList.slice(0, mid);
                                    rightColBenches = girlsBenchList.slice(mid);
                                    leftTitle = "👧 പെൺകുട്ടികൾ (ഇടത് വരി - Row 1)";
                                    rightTitle = "👧 പെൺകുട്ടികൾ (വലത് വരി - Row 2)";
                                    leftIsBoys = false;
                                  }

                                  const renderSingleBench = (row: typeof alloc.benches[0], originalBIdx: number, zoneBenchNum: number, zoneName: string) => {
                                    const seatedCount = row.filter(s => s.studentId).length;
                                    const displayBenchNumber = deskMapNumberingMode === "continuous" ? (originalBIdx + 1) : zoneBenchNum;
                                    const displayDeskLabel = deskMapNumberingMode === "continuous" 
                                      ? `DESK #${originalBIdx + 1}` 
                                      : `${zoneName.toUpperCase()} #${zoneBenchNum}`;

                                    return (
                                      <div 
                                        key={originalBIdx}
                                        className="border-2 border-slate-800 rounded-lg p-1.5 bg-slate-50 flex flex-col justify-between space-y-1 shadow-2xs"
                                      >
                                        {/* Bench Header Strip (Clean, Static - No +/- Buttons in Print) */}
                                        <div className="flex items-center justify-between border-b border-slate-300 pb-0.5">
                                          <div className="flex items-center gap-1.5">
                                             <span className="font-display font-black text-[11px] text-slate-950 bg-slate-200 border border-slate-300 px-1.5 py-0.5 rounded flex items-center gap-1">
                                               🪑 {lang === "ml" ? `ബെഞ്ച് #${displayBenchNumber}` : `Bench #${displayBenchNumber}`}
                                               <span className="font-mono font-bold text-slate-700 ml-1 text-[9px] bg-white px-1 rounded border border-slate-300">
                                                 {row.length} {lang === "ml" ? "സീറ്റ്" : "seats"}
                                               </span>
                                             </span>
                                            <span className="text-[9px] font-mono text-slate-500 font-bold">
                                              ({seatedCount} {lang === "ml" ? "പേർ" : "students"})
                                            </span>
                                          </div>
                                          <span className="text-[8.5px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                                            {displayDeskLabel}
                                          </span>
                                        </div>

                                        {/* Seat Slots Row (Compact min-h-[48px] for 1-Page A4 fit) */}
                                        <div 
                                          className="grid gap-1"
                                          style={{
                                            gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))`
                                          }}
                                        >
                                          {row.map((seat, sIdx) => {
                                            const isOccupied = seat.studentId !== null;
                                            const isMale = seat.studentGender === "Male";

                                            if (!isOccupied) {
                                              return (
                                                <div 
                                                  key={sIdx}
                                                  className="border border-dashed border-slate-300 rounded p-1 bg-white text-center flex flex-col items-center justify-center min-h-[46px]"
                                                >
                                                  <span className="text-[8px] font-mono text-slate-400 font-bold">S{sIdx + 1}</span>
                                                  <span className="text-[8.5px] text-slate-400 font-bold mt-0.5">— ഒഴിവ് —</span>
                                                </div>
                                              );
                                            }

                                            return (
                                              <div 
                                                key={sIdx}
                                                className="border border-slate-700 rounded p-1 bg-white flex flex-col justify-between min-h-[48px] shadow-2xs"
                                              >
                                                {/* Seat Top: Seat No & Admission No */}
                                                <div className="flex items-center justify-between text-[8px] font-mono border-b border-slate-100 pb-0.5 leading-none">
                                                  <span className="font-black text-slate-500 bg-slate-100 px-1 py-0.2 rounded">
                                                    S{sIdx + 1}
                                                  </span>
                                                  {showAdmissionNumberInPrint && (
                                                    <span className="font-black text-slate-900 bg-amber-100 text-amber-950 px-1 py-0.2 rounded border border-amber-300 text-[8.5px]">
                                                      #{seat.studentAdmissionNo}
                                                    </span>
                                                  )}
                                                </div>

                                                {/* Student Name */}
                                                <div className="text-center my-0.5">
                                                  <div className="font-display font-black text-[10.5px] text-slate-950 leading-tight truncate">
                                                    {seat.studentName}
                                                  </div>
                                                  
                                                </div>

                                                {/* Class & Division Badge & Gender Indicator */}
                                                <div className="flex items-center justify-between text-[7.5px] pt-0.5 border-t border-slate-100 leading-none">
                                                  <span className="font-black px-1 py-0.2 rounded bg-slate-900 text-white uppercase tracking-tight">
                                                    {seat.studentClass} {seat.studentDivision ? `(${seat.studentDivision})` : ""}
                                                  </span>
                                                  <span className={`font-bold ${isMale ? "text-blue-700" : "text-pink-700"}`}>
                                                    {isMale ? "👦 ആൺ" : "👧 പെൺ"}
                                                  </span>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );
                                  };

                                  return (
                                    <div className="space-y-2 mb-3">
                                      {/* Two Dedicated Columns: Left Zone (Boys) & Right Zone (Girls) */}
                                      <div className="grid grid-cols-2 gap-3">
                                        {/* Left Column */}
                                        <div className="space-y-1.5">
                                          <div className={`py-1 px-2.5 rounded-lg text-center font-black text-[11px] uppercase tracking-wider border flex items-center justify-between ${
                                            leftIsBoys ? "bg-blue-100/90 text-blue-950 border-blue-300" : "bg-pink-100/90 text-pink-950 border-pink-300"
                                          }`}>
                                            <span className="font-display">{leftTitle}</span>
                                            <span className="font-mono text-[9px] bg-white px-1.5 py-0.5 rounded border border-slate-300 font-bold">
                                              {leftColBenches.length} {lang === "ml" ? "ബെഞ്ചുകൾ" : "Benches"}
                                            </span>
                                          </div>
                                          {leftColBenches.map((item, idx) => renderSingleBench(item.row, item.bIdx, idx + 1, leftIsBoys ? (lang === "ml" ? "ആൺകുട്ടികൾ" : "Boys") : (lang === "ml" ? "പെൺകുട്ടികൾ" : "Girls")))}
                                        </div>

                                        {/* Right Column */}
                                        <div className="space-y-1.5">
                                          <div className={`py-1 px-2.5 rounded-lg text-center font-black text-[11px] uppercase tracking-wider border flex items-center justify-between ${
                                            !leftIsBoys ? "bg-blue-100/90 text-blue-950 border-blue-300" : "bg-pink-100/90 text-pink-950 border-pink-300"
                                          }`}>
                                            <span className="font-display">{rightTitle}</span>
                                            <span className="font-mono text-[9px] bg-white px-1.5 py-0.5 rounded border border-slate-300 font-bold">
                                              {rightColBenches.length} {lang === "ml" ? "ബെഞ്ചുകൾ" : "Benches"}
                                            </span>
                                          </div>
                                          {rightColBenches.map((item, idx) => renderSingleBench(item.row, item.bIdx, idx + 1, !leftIsBoys ? (lang === "ml" ? "ആൺകുട്ടികൾ" : "Boys") : (lang === "ml" ? "പെൺകുട്ടികൾ" : "Girls")))}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()}
                                {/* Bottom Verification & Sign-off (Compact) */}
                                <div className="border-t-2 border-slate-900 pt-2 mt-2 flex items-center justify-between text-xs text-slate-800">
                                  <div className="space-y-0.5">
                                    <span className="text-[9px] uppercase font-bold text-slate-500 block">
                                      ഹാൾ ഇൻവിജിലേറ്ററുടെ പരിശോധനാ ഒപ്പ്:
                                    </span>
                                    <div className="w-44 border-b border-slate-500 pt-2.5"></div>
                                    <span className="text-[8px] text-slate-400 font-mono">Invigilator Sign & Date</span>
                                  </div>

                                  <div className="space-y-0.5 text-right">
                                    <span className="text-[9px] uppercase font-bold text-slate-500 block">
                                      {headSignatureLabel}:
                                    </span>
                                    <div className="w-44 border-b border-slate-500 pt-2.5 ml-auto"></div>
                                    <span className="text-[8px] text-slate-400 font-mono">{headSignatureLabel}</span>
                                  </div>
                                </div>

                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}

                              </div>
                            ))}
                          </>
                        );
                      })()}

                    </div>

                        </div>

                      </div>

                    </div>

                    {/* Bottom Preview Quick Status Bar */}
                    <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400 border-t border-slate-800 pt-3 no-print">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Template: <strong className="text-emerald-400 uppercase">{printTarget}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>Shift: <strong className="text-white">{activeShift}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>Filter: <strong className="text-white">{selectedPrintHall === "All" ? "All Halls" : selectedPrintHall}</strong></span>
                      </div>
                      <button
                        type="button"
                        onClick={handlePrintDocument}
                        className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs font-bold cursor-pointer transition flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{lang === "ml" ? "പ്രിന്റ് ഡയലോഗ് തുറക്കുക" : "Open Print Dialog"}</span>
                      </button>
                    </div>

                  </div>
                );
              })()}

              {/* Step 5 Completion & Navigation Card */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {lang === "ml" ? "പരീക്ഷാ രേഖകൾ പ്രിന്റിംഗിന് തയ്യാർ!" : "All Exam Materials Ready to Print"}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === "ml"
                        ? "തിരഞ്ഞെടുത്ത രേഖകൾ പ്രിന്റ് ചെയ്യുകയോ PDF ആയി സേവ് ചെയ്യുകയോ വാട്സ്ആപ്പ് വഴി ഷെയർ ചെയ്യുകയോ ചെയ്യാം."
                        : "Print selected sheets directly, save as PDF, or share class-wise cards via WhatsApp."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("seating");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{lang === "ml" ? "സ്റ്റെപ്പ് 4: സീറ്റിംഗ് മാട്രിക്സ്" : "Step 4: Seating Matrix"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintDocument}
                    className="min-h-[44px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{lang === "ml" ? "പ്രിന്റ് / PDF സേവ്" : "Print / Save PDF"}</span>
                  </button>
                </div>
              </div>

            </motion.div>
          )}

          {/* TAB: CENTRAL MADRASA PORTAL (STEP 1 PROFILE) */}
          {activeTab === "portal" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {showPortalSimulation ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-center bg-slate-800 p-4 rounded-2xl text-white">
                    <span className="text-xs font-bold font-mono">Simulating public self-service registration portal view...</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPortalSimulation(false);
                        if (isVerifiedSuperAdmin) fetchSubmissions();
                      }}
                      className="min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      ← Back to Central Admin Panel
                    </button>
                  </div>
                  <div className="border border-slate-200 rounded-3xl overflow-hidden bg-white">
                    <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                      <PublicPortal
                        isEmbed={true}
                        onBackToAdmin={() => {
                          setShowPortalSimulation(false);
                          if (isVerifiedSuperAdmin) fetchSubmissions();
                        }}
                      />
                    </Suspense>
                  </div>
                </div>
              ) : (
                <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                  <Step1ProfileTab
                  lang={lang}
                  madrasaName={madrasaName}
                  madrasaRegNo={madrasaRegNo}
                  madrasaPlace={madrasaPlace}
                  madrasaWhatsapp={madrasaWhatsapp}
                  classSignatureLabel={classSignatureLabel}
                  headSignatureLabel={headSignatureLabel}
                  signatureLabelsCustomized={signatureLabelsCustomized}
                  onClassSignatureChange={handleClassSignatureChange}
                  onHeadSignatureChange={handleHeadSignatureChange}
                  onResetSignatureDefaults={handleResetSignatureDefaults}
                  selectedSyllabusName={effectiveSelectedSyllabusName}
                  activeExamTerm={activeExamTerm}
                  onChangeActiveExamTerm={(nextTerm) => handleUpdateMadrasaProfile({ activeExamTerm: nextTerm })}
                  activeTimetableName={activeTimetable?.name}
                  timetableHealth={activeTimetableHealth}
                  onOpenTimetableModal={() => setShowTimetableModal(true)}
                  onLoadNewerSuperAdminTimetable={
                    (activeTimetableHealth.newerBoardId || selectedSyllabusBoard)
                      ? () => {
                          const targetId = activeTimetableHealth.newerBoardId || selectedSyllabusBoard!.id;
                          handleApplySuperAdminSyllabusToTimetable(targetId, "new_timetable");
                          showToast(
                            lang === "ml"
                              ? "പുതിയ ബോർഡ് ടൈംടേബിൾ പഴയത് നഷ്ടപ്പെടാതെ ലോഡ് ചെയ്തു!"
                              : "Loaded newer Board timetable as a new schedule!",
                            "success"
                          );
                        }
                      : undefined
                  }
                  studentsCount={students.length}
                  hallsCount={halls.length}
                  shiftsCount={shiftsCount}
                  setShiftsCount={setShiftsCount}
                  setActiveShift={setActiveShift}
                  setShowShiftConfigPanel={setShowShiftConfigPanel}
                  shift1Count={shift1Count}
                  shift2Count={shift2Count}
                  shift3Count={shift3Count}
                  groupedClassDivisions={groupedClassDivisions}
                  classShiftMap={classShiftMap}
                  onQuickAddDivision={handleQuickAddDivision}
                  onSetClassAllDivisionsShift={handleSetClassAllDivisionsShift}
                  onSetDivisionShift={handleSetDivisionShift}
                  isBackupSectionExpanded={isBackupSectionExpanded}
                  setIsBackupSectionExpanded={setIsBackupSectionExpanded}
                  onExportFullBackup={handleExportFullBackup}
                  onImportBackupFile={handleImportBackupFile}
                  onOpenCentralDataModal={(mode) => setCentralDataModalMode(mode)}
                  onRequestFactoryReset={() => setCentralDataModalMode("reset")}
                  onProceedToStudents={() => setActiveTab("students")}
                  onOpenCentralHub={() => openCentralHub({ tab: "madrasa", section: "data" })}
                  onShowToast={showToast}
                />
                </Suspense>
              )}
            </motion.div>
          )}

          {/* TAB 5: SAAS SCHEMAS & SCRIPTS EXPORT */}
          {activeTab === "settings" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
                <SettingsTab
                  madrasaName={madrasaName}
                  madrasaRegNo={madrasaRegNo}
                  madrasaPlace={madrasaPlace}
                  lang={lang}
                  setLang={setLang}
                  currentUser={currentUser}
                  onRefreshFromCloud={pullFromCloud}
                  onOpenFactoryResetModal={() => setCentralDataModalMode("reset")}
                  onSaveCloudBackup={() => syncToCloud(true)}
                  onOpenAuthModal={() => setIsAuthModalOpen(true)}
                  onOpenCentralHubProfile={() => openCentralHub({ tab: "madrasa", section: "profile" })}
                  onOpenCentralHubSection={(section) => openCentralHub({ tab: "madrasa", section })}
                  onOpenTimetableModal={() => setShowTimetableModal(true)}
                  studentsCount={students.length}
                  hallsCount={halls.length}
                  shiftsCount={shiftsCount}
                  setShiftsCount={setShiftsCount}
                  setActiveShift={setActiveShift}
                  setShowShiftConfigPanel={setShowShiftConfigPanel}
                  shift1Count={shift1Count}
                  shift2Count={shift2Count}
                  shift3Count={shift3Count}
                  groupedClassDivisions={groupedClassDivisions}
                  classShiftMap={classShiftMap}
                  onSetClassAllDivisionsShift={handleSetClassAllDivisionsShift}
                  onSetDivisionShift={handleSetDivisionShift}
                  activeBoardName={
                    lang === "ml"
                      ? activeBoardMetadata?.boardNameMl || activeBoardMetadata?.boardName
                      : activeBoardMetadata?.boardName
                  }
                  activeBoardTerm={
                    lang === "ml"
                      ? activeBoardMetadata?.termMl || activeBoardMetadata?.term
                      : activeBoardMetadata?.term
                  }
                  examDaysCount={
                    Math.max(
                      0,
                      ...Object.values(classTimetableMap).flatMap((list: any) =>
                        Array.isArray(list) ? list.map((item: any) => Number(item.dayNum) || 0) : []
                      )
                    ) || 7
                  }
                />
              </Suspense>
            </motion.div>
          )}

          {activeTab === "deliverables" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading deliverables...</div>}>
                <SaasDeliverablesPanel />
              </Suspense>
            </motion.div>
          )}

            {/* HALL TICKET INSTRUCTIONS EDITOR MODAL */}
        {showInstructionsModal && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50 no-print">
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-2xl w-full shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 text-emerald-800 rounded-2xl flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-display font-extrabold text-slate-900">
                      {lang === "ml" ? "ഹാൾ ടിക്കറ്റ് പരീക്ഷാ നിർദ്ദേശങ്ങൾ എഡിറ്റ് ചെയ്യുക" : "Edit Hall Ticket Exam Instructions"}
                    </h3>
                    <p className="text-xs text-slate-500 font-sans">
                      {lang === "ml" ? "വിദ്യാർത്ഥികളുടെ പ്രിന്റ് ചെയ്യുന്ന ഹാൾ ടിക്കറ്റിൽ വരുന്ന നിർദ്ദേശങ്ങൾ താഴെ മാറ്റിയെഴുതാം." : "Customize the exam rules and guidelines printed on student hall tickets."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInstructionsModal(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-2xl hover:bg-slate-100 transition cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Presets Toolbar */}
              <div className="mb-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-3xs font-bold uppercase text-slate-500 tracking-wider">
                    {lang === "ml" ? "മാതൃകകൾ തെരഞ്ഞെടുക്കാം (Quick Presets):" : "Choose Preset Format:"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const lines = instructionTextDraft.split("\n").map(l => l.replace(/^\d+[\.\)]\s*/, "").replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
                        setInstructionTextDraft(lines.map((l, i) => `${i + 1}. ${l}`).join("\n"));
                      }}
                      className="text-3xs font-bold px-2 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded transition cursor-pointer"
                      title="Auto-number lines (1. 2. 3...)"
                    >
                      🔢 {lang === "ml" ? "നമ്പറുകൾ" : "Auto-Number"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const lines = instructionTextDraft.split("\n").map(l => l.replace(/^\d+[\.\)]\s*/, "").replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
                        setInstructionTextDraft(lines.map(l => `• ${l}`).join("\n"));
                      }}
                      className="text-3xs font-bold px-2 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded transition cursor-pointer"
                      title="Bullet points (•)"
                    >
                      • {lang === "ml" ? "ബുള്ളറ്റ്സ്" : "Bullets"}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInstructionTextDraft(DEFAULT_HALL_TICKET_INSTRUCTIONS.join("\n"))}
                    className="text-3xs font-bold px-2.5 py-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-200 rounded-lg border border-emerald-300 transition cursor-pointer"
                  >
                    ✨ {lang === "ml" ? "മദ്റസ പൊതു പരീക്ഷാ നിർദ്ദേശങ്ങൾ" : "Malayalam Standard"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstructionTextDraft([
                      "1. പരീക്ഷ ആരംഭിക്കുന്നതിന് 15 മിനിറ്റ് മുമ്പ് വിദ്യാർത്ഥികൾ നിർദ്ദിഷ്ട ഹാളിലും സീറ്റിലും ഇരിക്കുക.",
                      "2. ഹാൾ ടിക്കറ്റ്, പേന, പെൻസിൽ, സ്കെയിൽ എന്നിവ നിർബന്ധമായും കരുതുക. കടലാസുകളോ പുസ്തകങ്ങളോ അനുവദിക്കില്ല.",
                      "3. ചോദ്യപേപ്പർ വായിക്കാൻ നൽകുന്ന 10 മിനിറ്റ് സമയം ഉത്തരങ്ങൾ എഴുതാൻ ഉപയോഗിക്കരുത്.",
                      "4. ഉത്തരക്കടലാസിൽ രജിസ്റ്റർ നമ്പർ/റോൾ നമ്പർ കൃത്യമായി രേഖപ്പെടുത്തുക.",
                      "5. പരീക്ഷ അവസാനിക്കുന്നതിന് മുമ്പ് ഇൻവിജിലേറ്ററുടെ ഒപ്പ് ഹാൾടിക്കറ്റിൽ വാങ്ങുക."
                    ].join("\n"))}
                    className="text-3xs font-bold px-2.5 py-1 bg-amber-100 text-amber-900 hover:bg-amber-200 rounded-lg border border-amber-300 transition cursor-pointer"
                  >
                    📋 {lang === "ml" ? "വാർഷിക പരീക്ഷാ നിർദ്ദേശങ്ങൾ (5 Points)" : "Annual Detailed (5 Points)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstructionTextDraft(DEFAULT_HALL_TICKET_INSTRUCTIONS_EN.join("\n"))}
                    className="text-3xs font-bold px-2.5 py-1 bg-blue-100 text-blue-800 hover:bg-blue-200 rounded-lg border border-blue-300 transition cursor-pointer"
                  >
                    🌐 {lang === "ml" ? "English Standard" : "English Standard"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstructionTextDraft([
                      "1. പരീക്ഷക്ക് 10 മിനിറ്റ് മുമ്പ് ഹാളിൽ പ്രവേശിക്കുക.",
                      "2. ഹാൾ ടിക്കറ്റ് നിർബന്ധമായും കൈവശം വെക്കുക.",
                      "3. ദിവസവും ഇൻവിജിലേറ്ററുടെ ഒപ്പ് രേഖപ്പെടുത്തുക."
                    ].join("\n"))}
                    className="text-3xs font-bold px-2.5 py-1 bg-purple-100 text-purple-900 hover:bg-purple-200 rounded-lg border border-purple-300 transition cursor-pointer"
                  >
                    ⚡ {lang === "ml" ? "ലളിതമായ 3 വരികൾ (Compact)" : "Compact (3 Points)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstructionTextDraft(DEFAULT_HALL_TICKET_INSTRUCTIONS.join("\n"))}
                    className="text-3xs font-bold px-2 py-1 bg-slate-200 text-slate-700 hover:bg-slate-300 rounded-lg transition cursor-pointer flex items-center gap-1 ml-auto"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                    <span>{lang === "ml" ? "റീസെറ്റ്" : "Reset"}</span>
                  </button>
                </div>
              </div>

              {/* Instruction Textarea */}
              <div className="space-y-1.5 mb-4">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800">
                    {lang === "ml" ? "നിർദ്ദേശങ്ങൾ ടൈപ്പ് ചെയ്യുക (ഓരോ വരിയും ഓരോ പോയിന്റായി വരും):" : "Type/Edit Instructions (Each line is printed as a point):"}
                  </label>
                  <span className="text-3xs text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded font-mono font-bold">
                    {instructionTextDraft.split("\n").filter(l => l.trim().length > 0).length} {lang === "ml" ? "പോയിന്റുകൾ" : "points"}
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={instructionTextDraft}
                  onChange={(e) => setInstructionTextDraft(e.target.value)}
                  placeholder={lang === "ml" ? "1. പരീക്ഷക്ക് 15 മിനിറ്റ് മുമ്പ് ഹാളിൽ പ്രവേശിക്കുക...\n2. ഹാൾ ടിക്കറ്റ് നിർബന്ധമായും കൈയിൽ കരുതുക..." : "1. Enter examination hall 15 minutes before the start time...\n2. Must bring the official hall ticket..."}
                  className="w-full p-3 border border-slate-300 rounded-2xl bg-slate-50 font-medium text-xs text-slate-900 leading-relaxed outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-y"
                />
              </div>

              {/* Live Preview of Instruction Card */}
              <div className="mb-4 bg-slate-50 p-3 rounded-2xl border border-dashed border-slate-300">
                <div className="text-3xs font-extrabold uppercase text-slate-500 mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  <span>{lang === "ml" ? "തത്സമയ പ്രിവ്യൂ (ഹാൾ ടിക്കറ്റിൽ വരുന്ന രൂപം):" : "Live Hall Ticket Preview:"}</span>
                </div>
                <div className="border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 space-y-1 text-xs shadow-2xs">
                  <div className="font-extrabold text-slate-900 text-3xs uppercase tracking-wider mb-1">
                    {lang === "ml" ? "പരീക്ഷാ നിർദ്ദേശങ്ങൾ / Important Instructions:" : "Important Instructions & Guidelines:"}
                  </div>
                  <div className="space-y-0.5 text-[11px] text-slate-700 leading-relaxed">
                    {instructionTextDraft.split("\n").filter(l => l.trim().length > 0).length === 0 ? (
                      <p className="text-slate-400 italic">നിർദ്ദേശങ്ങൾ ഒന്നും നൽകിയിട്ടില്ല.</p>
                    ) : (
                      instructionTextDraft.split("\n").filter(l => l.trim().length > 0).map((inst, iIdx) => (
                        <p key={iIdx} className="flex items-start gap-1">
                          <span>{inst}</span>
                        </p>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowInstructionsModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const lines = instructionTextDraft
                      .split("\n")
                      .map(l => l.trim())
                      .filter(l => l.length > 0);
                    const finalInstructions = lines.length > 0 ? lines : DEFAULT_HALL_TICKET_INSTRUCTIONS;
                    setHallTicketInstructions(finalInstructions);
                    try {
                      localStorage.setItem("madrasa_hall_ticket_instructions", JSON.stringify(finalInstructions));
                    } catch (e) {}
                    setShowInstructionsModal(false);
                  }}
                  className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-2xl text-xs transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === "ml" ? "നിർദ്ദേശങ്ങൾ സേവ് ചെയ്യുക" : "Save Instructions"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
        </div>

        {/* FLOATING BOTTOM NAVIGATION BAR (MOBILE) & ALIGNED AI ASSISTANT */}
        <div className="print:hidden md:hidden fixed bottom-3 left-2.5 right-2.5 z-40 flex items-center gap-2 pointer-events-none">
          <nav
            aria-label={lang === "ml" ? "പ്രധാന ടാബുകൾ" : "Primary navigation"}
            className="pointer-events-auto flex-1 min-w-0 bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl rounded-2xl px-1.5 py-1 flex items-center justify-between gap-0.5 overflow-x-hidden"
          >
            <button
              type="button"
              onClick={() => openCentralHub({ tab: "hub" })}
              className="flex-1 min-w-0 min-h-[44px] rounded-xl flex items-center justify-center transition cursor-pointer text-slate-600 hover:text-slate-900"
              title="സെൻട്രൽ ഹബ്ബ് / ഹോം"
              aria-label={lang === "ml" ? "ഹോം" : "Home"}
            >
              <Home className="w-[18px] h-[18px] shrink-0 text-amber-600" />
            </button>

            {[
              { id: "students", label: lang === "ml" ? "കുട്ടികൾ" : "Students", icon: Users },
              { id: "halls", label: lang === "ml" ? "ഹാളുകൾ" : "Halls", icon: Building2 },
              { id: "seating", label: lang === "ml" ? "സീറ്റിംഗ്" : "Seating", icon: CalendarDays },
              { id: "printing", label: lang === "ml" ? "പ്രിന്റ്" : "Print", icon: Printer },
              { id: "settings", label: lang === "ml" ? "സെറ്റിംഗ്സ്" : "Settings", icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  aria-label={tab.label}
                  title={tab.label}
                  className={`min-h-[44px] rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                    isActive
                      ? "flex-[1.9] min-w-0 px-2.5 bg-emerald-600 text-white shadow-sm font-extrabold gap-1"
                      : "flex-1 min-w-0 px-1 text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  {isActive && (
                    <span className="text-[11px] leading-tight whitespace-nowrap truncate">{tab.label}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* FLOATING GRADIENT AI CHATBOT BUTTON - PERFECTLY VERTICALLY ALIGNED */}
          <button
            type="button"
            onClick={() => {
              showToast(lang === "ml" ? "AI അസിസ്റ്റന്റ്: ചോദ്യങ്ങൾ ചോദിച്ചും സജഷനുകൾ നൽകിയും സോഫ്റ്റ്‌വെയർ കോൺഫിഗർ ചെയ്യുന്ന ഫീച്ചർ ഉടൻ..." : "AI Assistant coming soon...");
            }}
            className="pointer-events-auto shrink-0 w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 via-pink-500 to-amber-400 text-white shadow-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition active:scale-95"
            title="AI Assistant"
          >
            <Sparkles className="w-5 h-5" />
          </button>
        </div>

      </main>

      {/* FULL HIDDEN CONTAINER RENDERED ONLY ON SYSTEM PRINT (Ctrl+P) */}
      <div className="hidden print-area bg-white text-slate-900" id="print-sheet-root">
        {/* We dynamically clone the exact print contents inside here, or we render them with Tailwind print utility */}
        {/* Since real-print-content contains the exact width and margin parameters suited for physical pages, standard browser print reads it elegantly */}
      </div>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-4 px-8 text-slate-400 no-print text-center text-xs shrink-0 w-full flex flex-col sm:flex-row items-center justify-between gap-4 absolute bottom-0 left-0 right-0 z-50 hidden">
        <p>© 2026 Seat Manager — Madrasa Exam & Label Suite. All rights reserved.</p>
        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
          <span>A4 Label & Hall Ticket Standard</span>
        </div>
      </footer>

      {/* SUPER ADMIN EXAM TIMETABLE & SUBJECTS EDITOR MODAL */}
      <AnimatePresence>
        {showTimetableModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print"
            onClick={() => setShowTimetableModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#F8FAFC] rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden"
            >
              {/* FIXED MOBILE-APP SHEET HEADER */}
              <div className="bg-white border-b border-slate-200 px-4 sm:px-6 pt-2.5 sm:pt-4 pb-3.5 shrink-0 space-y-3">
                <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-emerald-50 border border-emerald-200/80 text-emerald-700 rounded-xl flex items-center justify-center shrink-0">
                      <CalendarDays className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg leading-tight truncate">
                        {lang === "ml"
                          ? "പരീക്ഷാ ടൈംടേബിൾ & വിഷയങ്ങൾ"
                          : "Exam Timetable & Subjects"}
                      </h3>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {lang === "ml"
                          ? "ഓരോ ക്ലാസ്സിലെയും തീയതികളും വിഷയങ്ങളും ക്രമീകരിക്കുക"
                          : "Manage exam dates and subjects for each class"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowTimetableModal(false)}
                    aria-label="Close"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-xl transition cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* CLEAN 2-BUTTON QUICK ACTION BAR */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isCreatingNewTimetable) {
                        setIsCreatingNewTimetable(false);
                      } else {
                        setShowBoardLoader(false);
                        setNewTimetableNameInput(
                          lang === "ml"
                            ? `പരീക്ഷാ ടൈംടേബിൾ ${namedTimetables.length + 1}`
                            : `Exam Schedule ${namedTimetables.length + 1}`
                        );
                        setNewTimetableStartMode("blank");
                        setIsCreatingNewTimetable(true);
                      }
                    }}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                      isCreatingNewTimetable
                        ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                    }`}
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span className="truncate">{lang === "ml" ? "പുതിയ ടൈംടേബിൾ" : "New Timetable"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (showBoardLoader) {
                        setShowBoardLoader(false);
                      } else {
                        setIsCreatingNewTimetable(false);
                        fetchOfficialTimetables();
                        setShowBoardLoader(true);
                      }
                    }}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                      showBoardLoader
                        ? "bg-emerald-50 border-emerald-400 text-emerald-900 shadow-2xs"
                        : "bg-white hover:bg-slate-50 text-slate-800 border-slate-300"
                    }`}
                  >
                    <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">{lang === "ml" ? "ബോർഡ് സിലബസ്" : "Board Syllabus"}</span>
                  </button>
                </div>
              </div>

              {/* SCROLLABLE BODY */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
                {/* SUCCESS / FEEDBACK BANNER */}
                {timetableNotification && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{timetableNotification}</span>
                  </div>
                )}

                {/* DEDICATED MODE 1: CREATE NEW TIMETABLE */}
                {isCreatingNewTimetable ? (
                  <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200 space-y-4 animate-in fade-in duration-150">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center justify-center shrink-0">
                          <Plus className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm sm:text-base text-slate-900">
                            {lang === "ml" ? "പുതിയ ടൈംടേബിൾ നിർമ്മിക്കുക" : "Create New Timetable"}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {lang === "ml"
                              ? "പഴയ ടൈംടേബിൾ മാറാതെ പുതിയൊരു പരീക്ഷാ ടൈംടേബിൾ തുടങ്ങാം"
                              : "Start a fresh exam schedule without changing existing ones"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCreatingNewTimetable(false)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        {lang === "ml" ? "1. പുതിയ ടൈംടേബിളിന്റെ പേര്" : "1. Timetable Name"}
                      </label>
                      <input
                        autoFocus
                        type="text"
                        value={newTimetableNameInput}
                        onChange={(e) => setNewTimetableNameInput(e.target.value)}
                        placeholder={lang === "ml" ? "ഉദാ: അർദ്ധവാർഷിക പരീക്ഷ 2026" : "e.g., Half-Yearly Exam 2026"}
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm font-bold text-slate-900 outline-none bg-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        {lang === "ml" ? "2. എങ്ങനെ തുടങ്ങണം?" : "2. How would you like to start?"}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setNewTimetableStartMode("blank")}
                          className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                            newTimetableStartMode === "blank"
                              ? "bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400"
                              : "bg-slate-50 border-slate-200 hover:bg-white"
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900">
                            {lang === "ml" ? "ശൂന്യമായി തുടങ്ങുക (Blank)" : "Start Blank"}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {lang === "ml"
                              ? "പഴയ വിഷയങ്ങളില്ലാതെ സ്വന്തമായി ആദ്യം മുതൽ ചേർക്കാം"
                              : "Empty schedule — add only the subjects you want"}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setNewTimetableStartMode("copy_current")}
                          className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                            newTimetableStartMode === "copy_current"
                              ? "bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400"
                              : "bg-slate-50 border-slate-200 hover:bg-white"
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900">
                            {lang === "ml" ? "നിലവിലേത് കോപ്പി ചെയ്യുക" : "Copy Current Timetable"}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {lang === "ml"
                              ? "ഇപ്പോഴത്തെ വിഷയങ്ങൾ പകർത്തി തീയതികൾ മാറ്റാം"
                              : "Duplicate current subjects and adjust dates"}
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsCreatingNewTimetable(false)}
                        className="min-h-[44px] px-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const newId = `t-${Date.now()}`;
                          const finalName =
                            newTimetableNameInput.trim() ||
                            (lang === "ml"
                              ? `പരീക്ഷാ ടൈംടേബിൾ ${namedTimetables.length + 1}`
                              : `Exam Schedule ${namedTimetables.length + 1}`);
                          const clonedTimetable =
                            newTimetableStartMode === "copy_current"
                              ? JSON.parse(JSON.stringify(classTimetableMap || {}))
                              : {};
                          const newEntry = {
                            id: newId,
                            name: finalName,
                            isBlank: newTimetableStartMode === "blank",
                            timetable: clonedTimetable,
                          };
                          setNamedTimetables((prev) => [...prev, newEntry]);
                          setActiveTimetableId(newId);
                          setEditingTimetableId(null);
                          setIsCreatingNewTimetable(false);
                          showToast(
                            newTimetableStartMode === "blank"
                              ? lang === "ml"
                                ? `"${finalName}" (പുതിയ ശൂന്യ ടൈംടേബിൾ) നിർമ്മിച്ചു!`
                                : `Created blank timetable "${finalName}"!`
                              : lang === "ml"
                              ? `"${finalName}" കോപ്പി ചെയ്ത് നിർമ്മിച്ചു!`
                              : `Created "${finalName}" from current timetable!`,
                            "success"
                          );
                        }}
                        className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>{lang === "ml" ? "സൃഷ്ടിച്ച് തുടങ്ങുക" : "Create Timetable"}</span>
                      </button>
                    </div>
                  </div>
                ) : showBoardLoader ? (
                  /* DEDICATED MODE 2: OFFICIAL BOARD TIMETABLE LOADER (FULL PANEL — HIDES OLD TIMETABLE) */
                  <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200 space-y-3.5 animate-in fade-in duration-150">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center justify-center shrink-0">
                          <Download className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm sm:text-base text-slate-900">
                            {lang === "ml" ? "ബോർഡ് സിലബസ് ലോഡ് ചെയ്യുക" : "Import Official Board Syllabus"}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {lang === "ml"
                              ? "ബോർഡ് തിരഞ്ഞെടുത്ത് ലോഡ് ചെയ്താൽ ഉടൻ പുതിയ ടൈംടേബിൾ തയ്യാറാകും"
                              : "Select an official board syllabus to replace or fill your timetable"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBoardLoader(false)}
                        className="min-h-[36px] px-2.5 flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer shrink-0"
                      >
                        <span>{lang === "ml" ? "← തിരികെ" : "← Back"}</span>
                      </button>
                    </div>

                    {isLoadingOfficialBoards ? (
                      <div className="py-6 text-center text-xs text-slate-600 font-semibold">
                        {lang === "ml" ? "ബോർഡ് ടൈംടേബിളുകൾ ലോഡ് ചെയ്യുന്നു..." : "Loading available board timetables..."}
                      </div>
                    ) : !selectedBoardGroup ? (
                      <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-3">
                        <div className="text-sm font-bold text-slate-900">
                          {lang === "ml"
                            ? "ആദ്യം നിങ്ങളുടെ മദ്റസയുടെ ബോർഡ് തിരഞ്ഞെടുക്കുക"
                            : "Select Your Madrasa Board First"}
                        </div>
                        <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                          {lang === "ml"
                            ? "സെൻട്രൽ ഹബ്ബിൽ മദ്റസ ബോർഡ് തിരഞ്ഞെടുത്താൽ, ആ ബോർഡിന് കീഴിലുള്ള പരീക്ഷാ ടേമുകൾ (പാദവാർഷികം, അർദ്ധവാർഷികം, വാർഷികം) ഇവിടെ ലഭ്യമാകും."
                            : "Choose your Madrasa Board in Central Hub to view and load Exam Terms under your board here."}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowBoardLoader(false);
                            setShowTimetableModal(false);
                            setCentralHubInitialTab("madrasa");
                            sessionStorage.setItem("madrasa_active_view", "central_hub");
                            setActiveAppView("central_hub");
                            window.history.pushState({}, "", "?view=hub");
                          }}
                          className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition inline-flex items-center gap-1.5"
                        >
                          <span>{lang === "ml" ? "സെൻട്രൽ ഹബ്ബിൽ ബോർഡ് തിരഞ്ഞെടുക്കുക" : "Select Board in Central Hub"}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3.5 text-xs">
                        {/* Selected Parent Board Context Banner */}
                        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-emerald-700">
                              {lang === "ml" ? "തിരഞ്ഞെടുത്ത മദ്റസ ബോർഡ്" : "Selected Madrasa Board"}
                            </div>
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {selectedBoardGroup.boardNameMl || selectedBoardGroup.boardName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setShowBoardLoader(false);
                              setShowTimetableModal(false);
                              setCentralHubInitialTab("madrasa");
                              sessionStorage.setItem("madrasa_active_view", "central_hub");
                              setActiveAppView("central_hub");
                              window.history.pushState({}, "", "?view=hub");
                            }}
                            className="min-h-[34px] px-3 rounded-lg bg-white hover:bg-slate-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer shrink-0 transition"
                          >
                            {lang === "ml" ? "ബോർഡ് മാറ്റുക" : "Change Board"}
                          </button>
                        </div>

                        {/* Exam Term Selection (Strictly Selected Board's Terms Only) */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            {lang === "ml" ? "പരീക്ഷാ ടേം തിരഞ്ഞെടുക്കുക:" : "Select Exam Term:"}
                          </label>
                          {(() => {
                            const filteredBoards = selectedBoardGroup.terms;

                            if (filteredBoards.length === 0) {
                              return (
                                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 text-center border border-dashed border-slate-300">
                                  {lang === "ml" ? "ഈ ബോർഡിന് കീഴിൽ പരീക്ഷാ ടേമുകൾ ലഭ്യമല്ല." : "No exam terms published under this board yet."}
                                </div>
                              );
                            }

                            return (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {filteredBoards.map((board) => (
                                  <button
                                    key={board.id}
                                    type="button"
                                    onClick={() => setSelectedBoardIdToLoad(board.id)}
                                    className={`p-3 rounded-xl text-left border transition cursor-pointer flex flex-col justify-between ${
                                      selectedBoardIdToLoad === board.id
                                        ? "bg-emerald-50/60 border-emerald-500 ring-1 ring-emerald-400"
                                        : "bg-slate-50/70 border-slate-200 hover:bg-white text-slate-700"
                                    }`}
                                  >
                                    <div>
                                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-white text-slate-700 border border-slate-200">
                                          {board.termMl || board.term || "പാദവാർഷികം"}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-0.5">
                                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                          <span>{lang === "ml" ? "ഔദ്യോഗികം" : "Official"}</span>
                                        </span>
                                        {board.academicYear && (
                                          <span className="text-[10px] text-slate-500 font-mono ml-auto">
                                            {board.academicYear}
                                          </span>
                                        )}
                                      </div>
                                      <div className="font-bold text-xs text-slate-900 leading-snug">
                                        {board.termMl || board.term || "പരീക്ഷാ ടൈംടേബിൾ"}
                                        {board.academicYear ? ` (${board.academicYear})` : ""}
                                      </div>
                                    </div>
                                    <div className="text-[11px] text-slate-500 pt-2 flex justify-between items-center border-t border-slate-200/70 mt-2 tabular-nums">
                                      <span className="text-emerald-700 font-bold">{Object.keys(board.classes || {}).length} {lang === "ml" ? "ക്ലാസുകൾ" : "Classes"}</span>
                                      <span className="flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        <span>{board.lastUpdated ? new Date(board.lastUpdated).toLocaleDateString("en-IN", { day: '2-digit', month: 'short', year: 'numeric' }) : new Date(board.publishedAt).toLocaleDateString()}</span>
                                      </span>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Select Scope */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            {lang === "ml" ? "3. എവിടെ ലോഡ് ചെയ്യണം:" : "3. Import Target:"}
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setBoardLoadScope("all_classes")}
                              className={`min-h-[44px] p-3 rounded-xl text-left border text-xs font-bold transition cursor-pointer ${
                                boardLoadScope === "all_classes"
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"
                              }`}
                            >
                              <div>{lang === "ml" ? "എല്ലാ ക്ലാസുകളിലേക്കും" : "All Classes"}</div>
                              <div className={`text-[11px] font-normal mt-0.5 ${boardLoadScope === "all_classes" ? "text-emerald-100" : "text-slate-500"}`}>
                                {lang === "ml" ? "ക്ലാസ് 1 മുതൽ 12 വരെയുള്ള വിഷയങ്ങൾ" : "Loads Class 1 to Class 12"}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setBoardLoadScope("current_class_only")}
                              className={`min-h-[44px] p-3 rounded-xl text-left border text-xs font-bold transition cursor-pointer ${
                                boardLoadScope === "current_class_only"
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"
                              }`}
                            >
                              <div>{lang === "ml" ? `${formatClassLabel(selectedTimetableClass, lang)} മാത്രം` : `Only ${selectedTimetableClass}`}</div>
                              <div className={`text-[11px] font-normal mt-0.5 ${boardLoadScope === "current_class_only" ? "text-emerald-100" : "text-slate-500"}`}>
                                {lang === "ml" ? "മറ്റ് ക്ലാസുകൾ മാറ്റമില്ലാതെ തുടരും" : "Keeps other classes untouched"}
                              </div>
                            </button>
                          </div>
                        </div>

                        {/* Confirm & Cancel Actions */}
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowBoardLoader(false)}
                            className="min-h-[44px] px-4 bg-white text-slate-700 border border-slate-300 rounded-xl font-bold hover:bg-slate-50 transition cursor-pointer"
                          >
                            {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            disabled={isApplyingBoardTimetable}
                            onClick={() => handleApplyOfficialTimetable(selectedBoardIdToLoad, boardLoadScope)}
                            className="min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            {isApplyingBoardTimetable ? (
                              <>
                                <RefreshCw className="w-4 h-4 animate-spin" />
                                <span>{lang === "ml" ? "ലോഡ് ചെയ്യുന്നു..." : "Loading..."}</span>
                              </>
                            ) : (
                              <>
                                <Check className="w-4 h-4" />
                                <span>{lang === "ml" ? "ലോഡ് ചെയ്യുക" : "Load Timetable"}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* DEDICATED MODE 3: ACTIVE TIMETABLE EDITOR */
                  <>
                {/* ACTIVE TIMETABLE SELECTOR & RENAME CARD (CLEAN ENTERPRISE LIGHT) */}
                <div className="bg-white border border-slate-200 p-3 sm:p-3.5 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600">
                      {lang === "ml" ? "സജീവ ടൈംടേബിൾ" : "Active Timetable"}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md tabular-nums">
                      {namedTimetables.length} {lang === "ml" ? "സേവ് ചെയ്തവ" : "Saved"}
                    </span>
                  </div>

                  {editingTimetableId === activeTimetableId ? (
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        type="text"
                        value={editingTimetableName}
                        onChange={(e) => setEditingTimetableName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            const updated = namedTimetables.map(item => item.id === activeTimetableId ? { ...item, name: editingTimetableName } : item);
                            setNamedTimetables(updated);
                            setEditingTimetableId(null);
                            showToast(lang === "ml" ? "ടൈംടേബിളിന്റെ പേര് മാറ്റി സേവ് ചെയ്തു!" : "Saved timetable name!", "success");
                          } else if (e.key === "Escape") {
                            setEditingTimetableId(null);
                          }
                        }}
                        className="flex-1 min-h-[40px] text-xs sm:text-sm font-bold px-3 border-2 border-emerald-500 rounded-xl bg-white text-slate-900 outline-none"
                        placeholder={lang === "ml" ? "ടൈംടേബിളിന്റെ പേര് നൽകുക..." : "Enter timetable name..."}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = namedTimetables.map(item => item.id === activeTimetableId ? { ...item, name: editingTimetableName } : item);
                          setNamedTimetables(updated);
                          setEditingTimetableId(null);
                          showToast(lang === "ml" ? "ടൈംടേബിളിന്റെ പേര് മാറ്റി സേവ് ചെയ്തു!" : "Saved timetable name!", "success");
                        }}
                        aria-label="Save name"
                        className="min-h-[40px] min-w-[40px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center transition cursor-pointer shrink-0"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={activeTimetableId}
                        onChange={(e) => setActiveTimetableId(e.target.value)}
                        className="min-h-[40px] flex-1 min-w-0 text-xs sm:text-sm font-bold bg-slate-50 hover:bg-slate-100/70 text-slate-900 px-3 rounded-xl border border-slate-300 outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        {namedTimetables.map(t => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({Object.keys(t.timetable).length} {lang === "ml" ? "ക്ലാസ്സുകൾ" : "classes"})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingTimetableId(activeTimetableId);
                          setEditingTimetableName(activeTimetable?.name || "");
                        }}
                        className="min-h-[40px] min-w-[40px] bg-white hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-300 flex items-center justify-center transition cursor-pointer shrink-0"
                        title={lang === "ml" ? "പേര് മാറ്റുക" : "Rename Active Timetable"}
                      >
                        <Edit className="w-4 h-4 text-emerald-600" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (namedTimetables.length <= 1) {
                            showToast(
                              lang === "ml" ? "ഒരു ടൈംടേബിൾ എങ്കിലും സോഫ്റ്റ്‌വെയറിൽ ഉണ്ടായിരിക്കണം." : "You must keep at least one timetable schedule.",
                              "warning"
                            );
                            return;
                          }
                          setConfirmDialog({
                            title: lang === "ml" ? "ടൈംടേബിൾ ഒഴിവാക്കണോ?" : "Delete Timetable Schedule?",
                            titleEn: "Delete Timetable Schedule?",
                            message: lang === "ml"
                              ? `"${activeTimetable?.name}" എന്ന ടൈംടേബിളും അതിലെ വിഷയങ്ങളും പൂർണ്ണമായി ഒഴിവാക്കാൻ ആഗ്രഹിക്കുന്നുണ്ടോ?`
                              : `Delete timetable profile "${activeTimetable?.name}" and all scheduled subjects in it?`,
                            type: "danger",
                            icon: "trash",
                            confirmText: lang === "ml" ? "ഡിലീറ്റ് ചെയ്യുക" : "Delete Schedule",
                            confirmTextEn: "Delete Schedule",
                            cancelText: lang === "ml" ? "റദ്ദാക്കുക" : "Cancel",
                            cancelTextEn: "Cancel",
                            onConfirm: () => {
                              const targetId = activeTimetableId;
                              const remaining = namedTimetables.filter(item => item.id !== targetId);
                              setNamedTimetables(remaining);
                              if (remaining.length > 0) {
                                setActiveTimetableId(remaining[0].id);
                              }
                              showToast(
                                lang === "ml" ? `"${activeTimetable?.name}" പ്രൊഫൈൽ ഒഴിവാക്കി.` : `Deleted profile "${activeTimetable?.name}".`,
                                "info"
                              );
                            }
                          });
                        }}
                        className="min-h-[40px] min-w-[40px] bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl border border-rose-200 flex items-center justify-center transition cursor-pointer shrink-0"
                        title={lang === "ml" ? "ഈ ടൈംടേബിൾ ഡിലീറ്റ് ചെയ്യുക" : "Delete Active Timetable"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* HORIZONTAL SWIPEABLE CLASS SELECTOR STRIP */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700">
                      {lang === "ml" ? "ക്ലാസ്സ് തിരഞ്ഞെടുക്കുക" : "Select Class"}
                    </label>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {formatClassLabel(selectedTimetableClass, lang)} · {getTimetableForClass(selectedTimetableClass).length} {lang === "ml" ? "വിഷയങ്ങൾ" : "Subjects"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 no-scrollbar sm:flex-wrap">
                    {Array.from(new Set([
                      ...classesList,
                      ...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)
                    ])).sort((a, b) => {
                      const numA = parseInt(String(a).replace(/\D/g, "")) || 0;
                      const numB = parseInt(String(b).replace(/\D/g, "")) || 0;
                      return numA - numB;
                    }).map((cl) => {
                      const countForClass = getTimetableForClass(cl).length;
                      const isSelected = selectedTimetableClass === cl;
                      return (
                        <button
                          key={cl}
                          type="button"
                          onClick={() => setSelectedTimetableClass(cl)}
                          className={`shrink-0 min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1.5 tabular-nums ${
                            isSelected
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                              : "bg-white text-slate-700 hover:bg-slate-100 border-slate-200"
                          }`}
                        >
                          <span>{formatClassLabel(cl, lang)}</span>
                          {countForClass > 0 && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                                isSelected
                                  ? "bg-emerald-700 text-emerald-50"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {countForClass}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* CLASS SCHEDULE EDITOR CARD */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                  {/* Toolbar: Class Heading + Auto-Fill & Date Sort */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900">
                        {formatClassLabel(selectedTimetableClass, lang)} — {lang === "ml" ? "പരീക്ഷാ വിഷയങ്ങൾ" : "Exam Subjects"}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {lang === "ml"
                          ? "ഓരോ ദിവസത്തെയും തീയതിയും വിഷയവും താഴെ ക്രമീകരിക്കാം"
                          : "Set exam dates and subjects for each day below"}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const syllabus = getSubjectsForClass(selectedTimetableClass);
                          if (!syllabus || syllabus.length === 0) {
                            showToast(lang === "ml" ? "ഈ ക്ലാസ്സിലേക്ക് സിലബസ് വിഷയങ്ങൾ ലഭ്യമല്ല." : "No syllabus found for this class.", "warning");
                            return;
                          }
                          const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                          const mappedList = syllabus.map((sub, idx) => {
                            const existingDay = currentTTList[idx];
                            return {
                              dayNum: idx + 1,
                              dateStr: existingDay?.dateStr || `Day ${idx + 1}`,
                              subject: sub.nameMl
                            };
                          });
                          const updated = { ...classTimetableMap, [selectedTimetableClass]: mappedList };
                          setClassTimetableMap(updated);
                          localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                          showToast(
                            lang === "ml"
                              ? `✨ ${formatClassLabel(selectedTimetableClass, lang)}-ലേക്ക് ${syllabus.length} വിഷയങ്ങൾ ചേർത്തു!`
                              : `✨ Auto-filled ${syllabus.length} syllabus subjects for ${selectedTimetableClass}!`,
                            "success"
                          );
                        }}
                        className="min-h-[40px] px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{lang === "ml" ? "ഓട്ടോ-ഫിൽ" : "Auto-Fill"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const list = [...getTimetableForClass(selectedTimetableClass)];
                          list.sort((a, b) => {
                            const dateA = toDateInputValue(a.dateStr);
                            const dateB = toDateInputValue(b.dateStr);
                            if (dateA && dateB) return dateA.localeCompare(dateB);
                            if (dateA) return -1;
                            if (dateB) return 1;
                            return a.dayNum - b.dayNum;
                          });
                          const reIndexed = list.map((item, i) => ({ ...item, dayNum: i + 1 }));
                          const updated = { ...classTimetableMap, [selectedTimetableClass]: reIndexed };
                          setClassTimetableMap(updated);
                          localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                          showToast(
                            lang === "ml" ? `⚡ തീയതി ക്രമത്തിൽ സോർട്ട് ചെയ്തു!` : `⚡ Sorted ${selectedTimetableClass} by date!`,
                            "success"
                          );
                        }}
                        className="min-h-[40px] px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="truncate">{lang === "ml" ? "തീയതി ക്രമം" : "Sort Date"}</span>
                      </button>
                    </div>
                  </div>

                  {/* ULTRA-COMPACT EXAM DAY ROWS (2-LINE MOBILE / 1-LINE DESKTOP) */}
                  <div className="space-y-1.5">
                    {getTimetableForClass(selectedTimetableClass).length === 0 ? (
                      <div className="p-5 bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-center space-y-3">
                        <p className="text-xs text-slate-600 font-semibold">
                          {lang === "ml"
                            ? `${formatClassLabel(selectedTimetableClass, lang)}-ലേക്ക് വിഷയങ്ങളൊന്നും ചേർത്തിട്ടില്ല.`
                            : `No exam subjects added for ${selectedTimetableClass} yet.`}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            const syllabus = getSubjectsForClass(selectedTimetableClass);
                            const mappedList = syllabus.map((sub, idx) => ({
                              dayNum: idx + 1,
                              dateStr: `Day ${idx + 1}`,
                              subject: sub.nameMl
                            }));
                            const updated = { ...classTimetableMap, [selectedTimetableClass]: mappedList };
                            setClassTimetableMap(updated);
                            localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                          }}
                          className="min-h-[40px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>{lang === "ml" ? "സിലബസ് വിഷയങ്ങൾ ഓട്ടോ-ഫിൽ ചെയ്യുക" : "Auto-Fill Syllabus Subjects"}</span>
                        </button>
                      </div>
                    ) : (
                      getTimetableForClass(selectedTimetableClass).map((tt, idx, arr) => (
                        <div
                          key={idx}
                          className="bg-slate-50/70 hover:bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200 hover:border-emerald-300 transition space-y-1.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                            {/* Line 1 on mobile: Day Badge + Date Input + Compact Up/Down/Delete */}
                            <div className="flex items-center gap-1.5 sm:w-auto shrink-0">
                              <span className="h-9 min-w-[34px] px-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0">
                                D{tt.dayNum}
                              </span>

                              <input
                                type="date"
                                aria-label={lang === "ml" ? "പരീക്ഷാ തീയതി" : "Exam Date"}
                                value={toDateInputValue(tt.dateStr)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const newDate = val ? formatDateWithDay(val) : `Day ${tt.dayNum}`;
                                  const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                                  currentTTList[idx] = { ...currentTTList[idx], dateStr: newDate };
                                  const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                  setClassTimetableMap(updated);
                                  localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                }}
                                className="flex-1 sm:w-36 h-9 text-xs px-2 border border-slate-300 rounded-lg bg-white font-mono font-semibold text-slate-900 focus:border-emerald-500 outline-none cursor-pointer min-w-0"
                              />

                              {/* Mobile-only compact reorder/delete right next to date */}
                              <div className="flex items-center gap-1 shrink-0 sm:hidden">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => {
                                    const currentTTList = [...getTimetableForClass(selectedTimetableClass)].map(item => ({ ...item }));
                                    if (idx <= 0) return;
                                    const prevSubj = currentTTList[idx - 1].subject;
                                    const currSubj = currentTTList[idx].subject;
                                    currentTTList[idx - 1].subject = currSubj;
                                    currentTTList[idx].subject = prevSubj;
                                    const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                    setClassTimetableMap(updated);
                                    localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                  }}
                                  title={lang === "ml" ? "മുകളിലേക്ക്" : "Move Up"}
                                  className="h-9 w-8 bg-white hover:bg-emerald-50 text-slate-600 rounded-lg border border-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === arr.length - 1}
                                  onClick={() => {
                                    const currentTTList = [...getTimetableForClass(selectedTimetableClass)].map(item => ({ ...item }));
                                    if (idx >= currentTTList.length - 1) return;
                                    const nextSubj = currentTTList[idx + 1].subject;
                                    const currSubj = currentTTList[idx].subject;
                                    currentTTList[idx + 1].subject = currSubj;
                                    currentTTList[idx].subject = nextSubj;
                                    const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                    setClassTimetableMap(updated);
                                    localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                  }}
                                  title={lang === "ml" ? "താഴേക്ക്" : "Move Down"}
                                  className="h-9 w-8 bg-white hover:bg-emerald-50 text-slate-600 rounded-lg border border-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                                    const slotDates = currentTTList.map(item => item.dateStr);
                                    currentTTList.splice(idx, 1);
                                    const reindexed = currentTTList.map((item, i) => ({
                                      ...item,
                                      dayNum: i + 1,
                                      dateStr: slotDates[i] || item.dateStr
                                    }));
                                    const updated = { ...classTimetableMap, [selectedTimetableClass]: reindexed };
                                    setClassTimetableMap(updated);
                                    localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                  }}
                                  title={lang === "ml" ? "ഒഴിവാക്കുക" : "Delete"}
                                  className="h-9 w-8 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Line 2 on mobile (inline on desktop): Subject Select + Custom Edit + Desktop Reorder/Delete */}
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                              {(() => {
                                const isEditing = !!editingCustomSubjectIdx[idx];
                                return (
                                  <>
                                    {isEditing ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        aria-label={lang === "ml" ? "വിഷയം" : "Subject"}
                                        value={tt.subject || ""}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                                          currentTTList[idx] = { ...currentTTList[idx], subject: val };
                                          const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                          setClassTimetableMap(updated);
                                          localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            setEditingCustomSubjectIdx(prev => ({ ...prev, [idx]: false }));
                                          }
                                        }}
                                        placeholder={lang === "ml" ? "വിഷയത്തിന്റെ പേര്..." : "Subject name..."}
                                        className="flex-1 min-w-0 h-9 text-xs px-2.5 border border-emerald-500 rounded-lg bg-white font-bold text-slate-900 outline-none"
                                      />
                                    ) : (
                                      <div
                                        onClick={() => setEditingCustomSubjectIdx(prev => ({ ...prev, [idx]: true }))}
                                        className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-white border border-slate-200 flex items-center text-xs font-bold text-slate-900 truncate cursor-pointer hover:border-emerald-300 transition"
                                        title={tt.subject || (lang === "ml" ? "തിരുത്താൻ ടാപ്പ് ചെയ്യുക" : "Tap to edit")}
                                      >
                                        <span className="truncate">
                                          {tt.subject || (lang === "ml" ? "വിഷയം ചേർക്കുക..." : "Add subject name...")}
                                        </span>
                                      </div>
                                    )}

                                    <button
                                      type="button"
                                      title={isEditing ? (lang === "ml" ? "പൂർത്തിയാക്കുക" : "Done") : (lang === "ml" ? "പേര് തിരുത്തുക" : "Edit subject name")}
                                      onClick={() => setEditingCustomSubjectIdx(prev => ({ ...prev, [idx]: !prev[idx] }))}
                                      className={`h-9 w-9 rounded-lg border flex items-center justify-center transition shrink-0 cursor-pointer ${
                                        isEditing
                                          ? "bg-emerald-600 text-white border-emerald-600"
                                          : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                                      }`}
                                    >
                                      {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit className="w-3.5 h-3.5" />}
                                    </button>
                                  </>
                                );
                              })()}

                              {/* Desktop-only reorder/delete */}
                              <div className="hidden sm:flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => {
                                    const currentTTList = [...getTimetableForClass(selectedTimetableClass)].map(item => ({ ...item }));
                                    if (idx <= 0) return;
                                    const prevSubj = currentTTList[idx - 1].subject;
                                    const currSubj = currentTTList[idx].subject;
                                    currentTTList[idx - 1].subject = currSubj;
                                    currentTTList[idx].subject = prevSubj;
                                    const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                    setClassTimetableMap(updated);
                                    localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                  }}
                                  title={lang === "ml" ? "മുകളിലേക്ക്" : "Move Up"}
                                  className="h-9 w-8 bg-white hover:bg-emerald-50 text-slate-600 rounded-lg border border-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === arr.length - 1}
                                  onClick={() => {
                                    const currentTTList = [...getTimetableForClass(selectedTimetableClass)].map(item => ({ ...item }));
                                    if (idx >= currentTTList.length - 1) return;
                                    const nextSubj = currentTTList[idx + 1].subject;
                                    const currSubj = currentTTList[idx].subject;
                                    currentTTList[idx + 1].subject = currSubj;
                                    currentTTList[idx].subject = nextSubj;
                                    const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                    setClassTimetableMap(updated);
                                    localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                  }}
                                  title={lang === "ml" ? "താഴേക്ക്" : "Move Down"}
                                  className="h-9 w-8 bg-white hover:bg-emerald-50 text-slate-600 rounded-lg border border-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                                    const slotDates = currentTTList.map(item => item.dateStr);
                                    currentTTList.splice(idx, 1);
                                    const reindexed = currentTTList.map((item, i) => ({
                                      ...item,
                                      dayNum: i + 1,
                                      dateStr: slotDates[i] || item.dateStr
                                    }));
                                    const updated = { ...classTimetableMap, [selectedTimetableClass]: reindexed };
                                    setClassTimetableMap(updated);
                                    localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                                  }}
                                  title={lang === "ml" ? "ഒഴിവാക്കുക" : "Delete"}
                                  className="h-9 w-8 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {editingCustomSubjectIdx[idx] && (
                            <input
                              type="text"
                              value={tt.subject}
                              placeholder={lang === "ml" ? "വിഷയത്തിന്റെ പേര് ടൈപ്പ് ചെയ്യുക..." : "Type custom subject name..."}
                              onChange={(e) => {
                                const val = e.target.value;
                                const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                                currentTTList[idx] = { ...currentTTList[idx], subject: val };
                                const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                                setClassTimetableMap(updated);
                                localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                              }}
                              className="w-full h-9 text-xs px-3 border-2 border-emerald-500 rounded-lg bg-emerald-50/40 font-bold text-slate-900 outline-none animate-in fade-in"
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add Subject Row & Quick Syllabus Chips */}
                  <div className="pt-1 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddSubjectDropdown(prev => !prev);
                      }}
                      className="w-full sm:w-auto min-h-[44px] px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-emerald-600" />
                      <span>
                        {lang === "ml"
                          ? `വിഷയം / ദിവസം ചേർക്കുക (${getTimetableForClass(selectedTimetableClass).length}/12)`
                          : `Add Subject / Exam Day (${getTimetableForClass(selectedTimetableClass).length}/12)`}
                      </span>
                    </button>

                    {/* Clean One-Tap & Direct Subject Add Form (No Redundant Dropdown) */}
                    {showAddSubjectDropdown && (() => {
                      const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                      const existingNames = new Set(currentTTList.map(item => (item.subject || "").trim().toLowerCase()));
                      const { defaultSubjects, customSubjects } = getSeparatedSubjectsForClass(selectedTimetableClass);
                      const quickSuggestions = [...defaultSubjects, ...customSubjects]
                        .map(s => s.nameMl)
                        .filter((name, i, arr) => name && arr.indexOf(name) === i && !existingNames.has(name.trim().toLowerCase()));

                      const appendSubjectToTimetable = (subjectName: string) => {
                        const chosen = subjectName.trim();
                        if (!chosen) return;
                        const nextDay = currentTTList.length + 1;
                        let nextDate = formatDateWithDay(new Date().toISOString().split("T")[0]);
                        if (currentTTList.length > 0 && currentTTList[currentTTList.length - 1].dateStr) {
                          const lastIso = toDateInputValue(currentTTList[currentTTList.length - 1].dateStr);
                          if (lastIso) {
                            const d = new Date(lastIso);
                            d.setDate(d.getDate() + 1);
                            if (d.getDay() === 5) d.setDate(d.getDate() + 1);
                            nextDate = formatDateWithDay(d.toISOString().split("T")[0]);
                          }
                        }
                        const updatedList = [...currentTTList, { dayNum: nextDay, dateStr: nextDate, subject: chosen }];
                        const updated = { ...classTimetableMap, [selectedTimetableClass]: updatedList };
                        setClassTimetableMap(updated);
                        try {
                          localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                        } catch (e) {}
                        showToast(
                          lang === "ml"
                            ? `"${chosen}" വിജയകരമായി ചേർത്തു!`
                            : `Added "${chosen}" to ${selectedTimetableClass} schedule!`,
                          "success"
                        );
                        setCustomNewSubjectName("");
                      };

                      return (
                        <div className="bg-slate-50 p-3.5 rounded-2xl border border-emerald-200 space-y-3 animate-in fade-in duration-150">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-900">
                              {lang === "ml" ? "പുതിയ വിഷയം ചേർക്കുക" : "Add Subject"}
                            </label>
                            <button
                              type="button"
                              onClick={() => setShowAddSubjectDropdown(false)}
                              className="min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Direct Type & Add Input */}
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={customNewSubjectName}
                              placeholder={lang === "ml" ? "വിഷയത്തിന്റെ പേര് ടൈപ്പ് ചെയ്യുക..." : "Type subject name..."}
                              onChange={(e) => setCustomNewSubjectName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && customNewSubjectName.trim()) {
                                  e.preventDefault();
                                  appendSubjectToTimetable(customNewSubjectName);
                                }
                              }}
                              className="flex-1 min-w-0 min-h-[42px] text-xs sm:text-sm px-3 border border-slate-300 focus:border-emerald-500 rounded-xl bg-white font-bold text-slate-900 outline-none"
                            />
                            <button
                              type="button"
                              disabled={!customNewSubjectName.trim()}
                              onClick={() => appendSubjectToTimetable(customNewSubjectName)}
                              className="min-h-[42px] px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <Plus className="w-4 h-4" />
                              <span>{lang === "ml" ? "ചേർക്കുക" : "Add"}</span>
                            </button>
                          </div>

                          {/* One-Tap Quick Syllabus Suggestions */}
                          {quickSuggestions.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold text-slate-500">
                                {lang === "ml" ? "ഒറ്റ ടാപ്പിൽ ചേർക്കാവുന്ന സിലബസ് വിഷയങ്ങൾ:" : "Quick-add syllabus subjects:"}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {quickSuggestions.map((subName) => (
                                  <button
                                    key={subName}
                                    type="button"
                                    onClick={() => appendSubjectToTimetable(subName)}
                                    className="min-h-[34px] px-2.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer transition"
                                  >
                                    <Plus className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span>{subName}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Quick Directory Chips for Selected Class */}
                    {(() => {
                      const { defaultSubjects, customSubjects } = getSeparatedSubjectsForClass(selectedTimetableClass);
                      const handleAddQuickChip = (subj: SubjectItem) => {
                        const currentTTList = [...getTimetableForClass(selectedTimetableClass)];
                        if (currentTTList.length > 0 && (!currentTTList[currentTTList.length - 1].subject || currentTTList[currentTTList.length - 1].subject.startsWith("Subject "))) {
                          currentTTList[currentTTList.length - 1].subject = subj.nameMl;
                        } else {
                          const nextDay = currentTTList.length + 1;
                          let nextDate = "18-07-2026 (Sat)";
                          if (currentTTList.length > 0 && currentTTList[currentTTList.length - 1].dateStr) {
                            const lastIso = toDateInputValue(currentTTList[currentTTList.length - 1].dateStr);
                            if (lastIso) {
                              const d = new Date(lastIso);
                              d.setDate(d.getDate() + 1);
                              if (d.getDay() === 5) {
                                d.setDate(d.getDate() + 1);
                              }
                              nextDate = formatDateWithDay(d.toISOString().split("T")[0]);
                            }
                          }
                          currentTTList.push({ dayNum: nextDay, dateStr: nextDate, subject: subj.nameMl });
                        }
                        const updated = { ...classTimetableMap, [selectedTimetableClass]: currentTTList };
                        setClassTimetableMap(updated);
                        try {
                          localStorage.setItem("madrasa_exam_timetable", JSON.stringify(updated));
                        } catch (e) {}
                        showToast(
                          lang === "ml"
                            ? `✨ "${subj.nameMl}" വിഷയം ചേർത്തു!`
                            : `✨ Added "${subj.nameMl}"!`,
                          "success"
                        );
                      };

                      if (defaultSubjects.length === 0 && customSubjects.length === 0) return null;

                      return (
                        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2.5">
                          {defaultSubjects.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-bold text-slate-600">
                                {lang === "ml" ? "വേഗത്തിൽ ചേർക്കാവുന്ന വിഷയങ്ങൾ (ടാപ്പ് ചെയ്യുക):" : "Quick Add Syllabus Subjects:"}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {defaultSubjects.map((subj) => (
                                  <button
                                    key={subj.id}
                                    type="button"
                                    onClick={() => handleAddQuickChip(subj)}
                                    className="min-h-[36px] px-3 bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-800 text-xs font-semibold rounded-xl border border-slate-200 hover:border-emerald-300 transition cursor-pointer flex items-center gap-1"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>{subj.nameMl}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {customSubjects.length > 0 && (
                            <div className="space-y-1.5 pt-2 border-t border-slate-200">
                              <div className="text-[11px] font-bold text-slate-600">
                                {lang === "ml" ? "കസ്റ്റം വിഷയങ്ങൾ:" : "Custom Subjects:"}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {customSubjects.map((subj) => (
                                  <button
                                    key={subj.id}
                                    type="button"
                                    onClick={() => handleAddQuickChip(subj)}
                                    className="min-h-[36px] px-3 bg-white hover:bg-indigo-50 text-indigo-800 text-xs font-semibold rounded-xl border border-indigo-200 transition cursor-pointer flex items-center gap-1"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                    <span>{subj.nameMl}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
                  </>
                )}
              </div>

              {/* FIXED MOBILE-APP BOTTOM ACTION FOOTER */}
              <div className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 pb-safe shrink-0 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  {lang === "ml"
                    ? "മാറ്റങ്ങൾ ഫോണിലും ക്ലൗഡിലും സുരക്ഷിതമായി സേവ് ആകും"
                    : "Changes auto-persist to device & cloud"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem("madrasa_exam_timetable", JSON.stringify(classTimetableMap));
                      if (currentUser) {
                        syncToCloud(true);
                      }
                      showToast(
                        lang === "ml"
                          ? "💾 പരീക്ഷാ ടൈംടേബിൾ വിജയകരമായി സേവ് ചെയ്ത് വിൻഡോ അടച്ചു!"
                          : "💾 Exam timetable saved & closed successfully!",
                        "success",
                        lang === "ml" ? "സേവ് ചെയ്ത് അടച്ചു" : "Saved & Closed"
                      );
                    } catch (e) {}
                    setShowTimetableModal(false);
                  }}
                  className="min-h-[48px] sm:min-h-[44px] w-full sm:w-auto px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl text-sm font-bold transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{lang === "ml" ? "സേവ് ചെയ്ത് അടയ്ക്കുക" : "Save & Close"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SEATING SHUFFLE SAFETY WARNING MODAL (SAFEGUARD PRINTED STICKERS & HALL TICKETS) */}
      <AnimatePresence>
        {showShuffleWarningModal && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-amber-300 shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-xs text-rose-700 font-bold">
                    <span>{lang === "ml" ? "പ്രധാന ശ്രദ്ധയ്ക്ക്" : "Important Notice"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-500">{formatShiftLabel(activeShift, lang)}</span>
                  </div>
                  <h3 className="font-display font-bold text-slate-900 text-lg mt-0.5">
                    {lang === "ml"
                      ? "സ്ഥിര സീറ്റ് (എല്ലാ ദിവസവും ഒരേ സീറ്റ്) ക്രമീകരിക്കണോ?"
                      : "Generate Fixed Seat (Same Seat Every Day)?"}
                  </h3>
                </div>
              </div>

              <div className="p-4 bg-amber-50/90 border border-amber-300/80 rounded-xl space-y-2.5 text-xs text-amber-950 leading-relaxed">
                <p className="font-bold">
                  {lang === "ml"
                    ? "📢 ഇതിൽ എല്ലാ പരീക്ഷാ ദിവസങ്ങളിലും കുട്ടികൾക്ക് ഒരേ ഹാളും ഒരേ ബെഞ്ചും ആയിരിക്കും. നിങ്ങൾ ഇതിനകം സ്റ്റിക്കറുകളോ ഹാൾ ടിക്കറ്റുകളോ പ്രിന്റ് ചെയ്തിട്ടുണ്ടെങ്കിൽ:"
                    : "📢 Students keep the same hall and bench across all exam days. If you already printed desk stickers or hall tickets:"}
                </p>
                <div className="bg-white/80 p-3 rounded-lg border border-amber-200 space-y-1.5 text-[11px] font-medium text-slate-800">
                  <p>
                    {lang === "ml"
                      ? "• വീണ്ടും ക്രമീകരിച്ചാൽ കുട്ടികളുടെ സീറ്റ് സ്ഥാനങ്ങൾ പൂർണ്ണമായും മാറും."
                      : "• Recalculating will reassign student seat positions across benches."}
                  </p>
                  <p className="text-rose-700 font-bold">
                    {lang === "ml"
                      ? "• മുമ്പ് പ്രിന്റ് എടുത്ത സ്റ്റിക്കറുകൾ ഉണ്ടെങ്കിൽ അവ വീണ്ടും പ്രിന്റ് ചെയ്യേണ്ടി വരും."
                      : "• Previously printed stickers will be outdated and must be reprinted."}
                  </p>
                </div>
              </div>

              {/* Seating Arrangement Mode Selector inside Modal */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  {lang === "ml" ? "കുട്ടികളെ ഇരുത്തേണ്ട രീതി:" : "Seating Arrangement Style:"}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                    seatingStrategy === "full_dispersion"
                      ? "bg-emerald-50 border-emerald-400 ring-2 ring-emerald-200"
                      : "bg-white border-slate-200 hover:bg-slate-100"
                  }`}>
                    <input
                      type="radio"
                      name="shuffleStrategy"
                      value="full_dispersion"
                      checked={seatingStrategy === "full_dispersion"}
                      onChange={() => {
                        setSeatingStrategy("full_dispersion");
                        try { localStorage.setItem("madrasa_seating_strategy", "full_dispersion"); } catch (e) {}
                      }}
                      className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {lang === "ml" ? "ഒരേ ക്ലാസ്സുകാർ അടുത്തടുത്ത് ഇരിക്കാത്ത രീതി" : "Max Distance (Anti-Cheat)"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {lang === "ml" ? "കോപ്പിയടി തടയാൻ ഒരേ ക്ലാസ്സിലെ കുട്ടികളെ പരമാവധി അകലത്തിൽ ഇരുത്തുന്നു (ശുപാർശ ചെയ്യുന്നത്)." : "Maximum distance between same-class students."}
                      </div>
                    </div>
                  </label>

                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                    seatingStrategy === "standard_paired"
                      ? "bg-indigo-50 border-indigo-400 ring-2 ring-indigo-200"
                      : "bg-white border-slate-200 hover:bg-slate-100"
                  }`}>
                    <input
                      type="radio"
                      name="shuffleStrategy"
                      value="standard_paired"
                      checked={seatingStrategy === "standard_paired"}
                      onChange={() => {
                        setSeatingStrategy("standard_paired");
                        try { localStorage.setItem("madrasa_seating_strategy", "standard_paired"); } catch (e) {}
                      }}
                      className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {lang === "ml" ? "സാധാരണ ക്രമത്തിലുള്ള രീതി" : "Standard Paired"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {lang === "ml" ? "സാധാരണ ക്രമത്തിൽ ബെഞ്ചുകളിൽ ഇരുത്തുന്നു." : "Standard sequential bench pairing."}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Automatic Safety Lock Toggle Option */}
              <label className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-100/70 transition">
                <input
                  type="checkbox"
                  checked={autoLockAfterShuffle}
                  onChange={(e) => setAutoLockAfterShuffle(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-800 block">
                    {lang === "ml" ? "🔒 തയ്യാറാക്കിയ ശേഷം സീറ്റിംഗ് സ്വയം ലോക്ക് ചെയ്യുക" : "🔒 Automatically lock seating after generating"}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {lang === "ml" ? "പ്രിന്റ് എടുക്കുമ്പോൾ അറിയാതെ സീറ്റുകൾ മാറിപ്പോകാതിരിക്കാൻ സഹായിക്കും" : "Prevents accidental re-shuffles while printing"}
                  </span>
                </div>
              </label>

              {/* Action Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShuffleWarningModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക (പഴയ ക്രമം നിലനിർത്തുക)" : "Cancel (Keep Current Seating)"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowShuffleWarningModal(false);
                    triggerAllocation(true);
                  }}
                  className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-2xl text-xs shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>{lang === "ml" ? "അതെ, സ്ഥിര സീറ്റ് ക്രമീകരിക്കുക" : "Yes, Generate Fixed Seating"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DAILY EXAM-DAY SHUFFLING MODAL */}
      <AnimatePresence>
        {showDailyShufflingModal && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 text-indigo-800 rounded-2xl flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg">
                      {lang === "ml" ? "ഒരു ദിവസത്തെ മാത്രം ടൈംടേബിൾ സീറ്റിംഗ്" : "Single-Day Timetable Seating"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {lang === "ml" 
                        ? "തിരഞ്ഞെടുത്ത ദിവസം പരീക്ഷയുള്ള ക്ലാസുകളിലെ കുട്ടികളെ മാത്രം ഹാളുകളിൽ ക്രമീകരിക്കുക." 
                        : "Filter students by a day's exam timetable so only active classes are seated."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDailyShufflingModal(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-2xl transition cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Day Selector */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {lang === "ml" ? "പരീക്ഷാ ദിവസം തിരഞ്ഞെടുക്കുക:" : "Select Exam Day:"}
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map(dNum => (
                      <button
                        key={dNum}
                        type="button"
                        onClick={() => setSelectedDailyExamDay(dNum)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer border whitespace-nowrap ${
                          selectedDailyExamDay === dNum
                            ? "bg-indigo-600 text-white border-indigo-700 shadow-sm"
                            : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200"
                        }`}
                      >
                        {lang === "ml" ? `ദിവസം ${dNum}` : `Day ${dNum}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Allocation Strategy Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {lang === "ml" ? "കുട്ടികളെ ഇരുത്തേണ്ട രീതി തിരഞ്ഞെടുക്കുക:" : "Choose Seating Style:"}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      dailyAllocationStrategy === "dispersion" ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="dailyStrategy"
                        value="dispersion"
                        checked={dailyAllocationStrategy === "dispersion"}
                        onChange={() => setDailyAllocationStrategy("dispersion")}
                        className="mt-0.5 text-emerald-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സുകാർ അടുത്തടുത്ത് ഇരിക്കാത്ത രീതി" : "Max Distance (Anti-Cheat)"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സിലെ കുട്ടികൾ അടുത്തടുത്ത് വരാത്ത ഏറ്റവും സുരക്ഷിതമായ രീതി." : "Maximum separation between students of same class."}
                        </div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      dailyAllocationStrategy === "standard" ? "bg-indigo-50 border-indigo-300 ring-2 ring-indigo-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="dailyStrategy"
                        value="standard"
                        checked={dailyAllocationStrategy === "standard"}
                        onChange={() => setDailyAllocationStrategy("standard")}
                        className="mt-0.5 text-indigo-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിലുള്ള രീതി" : "Standard Sequential"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിൽ ബെഞ്ചുകളിൽ ഇരുത്തുന്ന ലളിതമായ രീതി." : "Standard linear sequential sorting order."}
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Summary of Active Classes for Selected Day */}
                {(() => {
                  const filteredStus = getFilteredStudentsForDay(selectedDailyExamDay);
                  const activeClsSet: string[] = Array.from(new Set(filteredStus.map((s: { classLevel: string }) => String(s.classLevel))));
                  return (
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span>
                          {lang === "ml"
                            ? `ദിവസം ${selectedDailyExamDay} · പരീക്ഷയുള്ള ക്ലാസുകളും കുട്ടികളും`
                            : `Day ${selectedDailyExamDay} · Active Exam Classes`}
                        </span>
                        <span className="text-indigo-700 font-bold tabular-nums">{filteredStus.length} {lang === "ml" ? "കുട്ടികൾ" : "Students"}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeClsSet.length > 0 ? (
                          activeClsSet.map((c) => (
                            <span key={c} className="px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-800 font-bold text-xs shadow-2xs">
                              {formatClassLabel(c, lang)}
                            </span>
                          ))
                        ) : (
                          <span className="text-rose-600 font-bold">
                            {lang === "ml" ? "⚠️ ഈ ദിവസത്തേക്ക് ടൈംടേബിളിൽ പരീക്ഷയുള്ള ക്ലാസുകൾ ഇല്ല." : "⚠️ No classes scheduled for exam on this day in timetable."}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowDailyShufflingModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const filteredStus = getFilteredStudentsForDay(selectedDailyExamDay);
                    if (filteredStus.length === 0) {
                      showToast(
                        lang === "ml" ? "⚠️ ഈ ദിവസത്തേക്ക് പരീക്ഷയുള്ള കുട്ടികൾ ലഭ്യമല്ല!" : "⚠️ No students found with exams on this day!",
                        "warning"
                      );
                      return;
                    }
                    try {
                      const strategyMode = dailyAllocationStrategy === "standard" ? "standard_paired" : "full_dispersion";
                      const res = runSeatingAllocation(filteredStus, halls, activeShift, variationSeed, lang, strategyMode);
                      setSeatingResult(res);
                      setBatchResults((prev) => ({ ...prev, [selectedDailyExamDay]: res }));
                      setSeatingMode("daily_shuffle");
                      setDailyShufflingResult({
                        dayNum: selectedDailyExamDay,
                        result: res,
                        activeClasses: Array.from(new Set(filteredStus.map(s => s.classLevel))),
                        studentCount: filteredStus.length
                      });
                      setShowDailyShufflingModal(false);
                      showToast(
                        lang === "ml"
                          ? `✨ ദിവസം ${selectedDailyExamDay}-ലെ പരീക്ഷാ ക്ലാസുകൾക്കുള്ള സീറ്റിംഗ് തയ്യാറാക്കി! (${filteredStus.length} കുട്ടികൾ)`
                          : `✨ Daily seating for Day ${selectedDailyExamDay} successfully generated! (${filteredStus.length} students)`,
                        "success",
                        lang === "ml" ? "സീറ്റിംഗ് തയ്യാറായി" : "Daily Seating Complete"
                      );
                    } catch (err) {
                      console.error("Daily allocation error:", err);
                      showToast(lang === "ml" ? "സീറ്റിംഗ് തയ്യാറാക്കുന്നതിൽ പിഴവ് സംഭവിച്ചു" : "Error generating daily allocation", "error");
                    }
                  }}
                  className="min-h-[44px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{lang === "ml" ? `ദിവസം ${selectedDailyExamDay} സീറ്റിംഗ് തയ്യാറാക്കുക` : `Generate Day ${selectedDailyExamDay} Seating`}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BATCH 7-DAY EXAM SEATING GENERATION MODAL */}
      <AnimatePresence>
        {showBatchModal && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 text-indigo-800 rounded-2xl flex items-center justify-center shrink-0">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg">
                      {lang === "ml"
                        ? "ടൈംടേബിൾ പ്രകാരം ദിവസേന മാറുന്ന സീറ്റിംഗ് (എല്ലാ ദിവസത്തെയും)"
                        : "Timetable-Based Daily Seating (All Days at Once)"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === "ml"
                        ? "ഇപ്പോൾ ഒരു തവണ ചെയ്താൽ മതി — 1 മുതൽ 7 വരെയുള്ള എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് ഒന്നിച്ച് തയ്യാറാകും."
                        : "Click once now to schedule rotating daily seats for all exam days (Day 1–7)."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-2xl transition cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {lang === "ml" ? "കുട്ടികളെ ഇരുത്തേണ്ട രീതി തിരഞ്ഞെടുക്കുക:" : "Choose Seating Style:"}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      batchStrategy === "dispersion" ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="batchStrategy"
                        value="dispersion"
                        checked={batchStrategy === "dispersion"}
                        onChange={() => setBatchStrategy("dispersion")}
                        className="mt-0.5 text-emerald-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സുകാർ അടുത്തടുത്ത് ഇരിക്കാത്ത രീതി" : "Max Distance (Anti-Cheat)"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "കോപ്പിയടി തടയാൻ ഒരേ ക്ലാസ്സിലെ കുട്ടികളെ പരമാവധി അകലത്തിൽ ഇരുത്തുന്നു (ശുപാർശ ചെയ്യുന്നത്)." : "Maximum separation between students of same class."}
                        </div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      batchStrategy === "standard" ? "bg-indigo-50 border-indigo-300 ring-2 ring-indigo-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="batchStrategy"
                        value="standard"
                        checked={batchStrategy === "standard"}
                        onChange={() => setBatchStrategy("standard")}
                        className="mt-0.5 text-indigo-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിലുള്ള രീതി" : "Standard Sequential"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിൽ ബെഞ്ചുകളിൽ ഇരുത്തുന്ന ലളിതമായ രീതി." : "Standard linear sequential sorting order."}
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-200 text-xs text-indigo-950 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-indigo-700 shrink-0" />
                    <span>{lang === "ml" ? "ഇത് എങ്ങനെയാണ് പ്രവർത്തിക്കുന്നത്?" : "How Does This Work?"}</span>
                  </div>
                  <p className="text-indigo-900 leading-relaxed">
                    {lang === "ml"
                      ? "ടൈംടേബിൾ നോക്കി ഓരോ ദിവസവും പരീക്ഷയുള്ള ക്ലാസുകളെ മാത്രം തിരഞ്ഞെടുക്കുന്നു. ദിവസവും കുട്ടികളുടെ ഇരിപ്പിടം വേറെ ഹാളുകളിലേക്കോ, ഒരേ ഹാളിൽ തന്നെ വേറെ സ്ഥലങ്ങളിലേക്കോ മാറ്റി ക്രമീകരിക്കും. ഇനി ഓരോ ദിവസവും വന്ന് വീണ്ടും അമർത്തേണ്ടതില്ല — ഇപ്പോൾ ഒറ്റ തവണ ചെയ്താൽ 1 മുതൽ 7 വരെയുള്ള എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് ഒന്നിച്ച് റെഡിയാകും."
                      : "The system reads your timetable for every exam day (Day 1–7), seats only students who have exams that day, and rotates halls or bench positions across days. One single click schedules every day in advance — no need to tap daily."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleBatchGenerateAllDays}
                  className="min-h-[44px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{lang === "ml" ? "എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് ഇപ്പോൾ തയ്യാറാക്കുക" : "Schedule All Exam Days Now"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* HALL PLANNER MODAL */}
      <AnimatePresence>
        {showHallPlannerModal && (
          <Suspense fallback={null}>
            <HallPlannerModal
              lang={lang}
              halls={halls}
              hallDayMapping={hallDayMapping}
              setHallDayMapping={setHallDayMapping}
              maxDays={7}
              onClose={() => setShowHallPlannerModal(false)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* MADRASA WORKSPACES & REGISTRATION MODAL */}
      <AnimatePresence>
        {showNewMadrasaForm && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 text-emerald-800 rounded-2xl flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg">
                      {lang === "ml" ? "മദ്റസ വർക്ക്സ്പേസ് & രജിസ്ട്രേഷൻ" : "Madrasa Workspaces & Registration"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {lang === "ml" ? "മദ്റസ സെർച്ച് ചെയ്യുക, വർക്ക്സ്പേസുകൾ മാറുക അല്ലെങ്കിൽ പുതിയ മദ്റസ ചേർക്കുക" : "Search madrasa profiles, switch workspaces, or register a new madrasa"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewMadrasaForm(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-2xl transition cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* SECTION A: REGISTER NEW MADRASA */}
              <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200/80 space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                  <span className="text-xs font-black uppercase text-emerald-900 font-mono flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-emerald-700" />
                    {lang === "ml" ? "പുതിയ മദ്റസ രജിസ്ട്രേഷൻ" : "Register New Madrasa"}
                  </span>
                </div>
                <form onSubmit={handleCreateNewMadrasa} className="space-y-3">
                  <div>
                    <label className="block text-2xs font-bold uppercase text-slate-600 mb-1">
                      {t("madrasaNameLabel")} *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={lang === "ml" ? "ഉദാ: നൂറുൽ ഇസ്ലാം മദ്റസ, മഞ്ചേരി" : "e.g. Noorul Islam Madrasa, Manjeri"}
                      value={newMadrasaForm.name}
                      onChange={(e) => setNewMadrasaForm({ ...newMadrasaForm, name: e.target.value })}
                      className="w-full text-xs p-2.5 border border-slate-200 rounded-lg bg-white font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-2xs font-bold uppercase text-slate-600 mb-1">
                        {t("regNoLabel")}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 1044 / SKIMVB"
                        value={newMadrasaForm.regNo}
                        onChange={(e) => setNewMadrasaForm({ ...newMadrasaForm, regNo: e.target.value })}
                        className="w-full text-xs p-2.5 border border-slate-200 rounded-lg bg-white font-mono font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-2xs font-bold uppercase text-slate-600 mb-1">
                        {t("placeLabel")}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Manjeri"
                        value={newMadrasaForm.place}
                        onChange={(e) => setNewMadrasaForm({ ...newMadrasaForm, place: e.target.value })}
                        className="w-full text-xs p-2.5 border border-slate-200 rounded-lg bg-white font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold rounded-lg transition text-xs shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> {lang === "ml" ? "വർക്ക്സ്പേസ് നിർമ്മിച്ച് മാറ്റുക" : "Create & Switch to New Workspace"}
                  </button>
                </form>
              </div>

{/* SECTION B: SEARCH & SWITCH EXISTING WORKSPACES */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-slate-700 font-mono">
                    {lang === "ml" ? `രജിസ്റ്റർ ചെയ്ത മദ്റസകൾ (${madrasas.length})` : `Search & Switch Registered Profiles (${madrasas.length})`}
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={madrasaSearchQuery}
                    onChange={(e) => setMadrasaSearchQuery(e.target.value)}
                    placeholder={lang === "ml" ? "മദ്റസ പേര്, രജി. നമ്പർ, സ്ഥലം തിരയുക..." : "Search madrasa name, reg no, or location..."}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {filteredMadrasas.map((m: any) => {
                    const isActive = m.id === activeMadrasaId;
                    return (
                      <div
                        key={m.id}
                        className={`p-3 rounded-xl border transition flex items-center justify-between gap-3 ${
                          isActive
                            ? "bg-emerald-50 border-emerald-300 ring-1 ring-emerald-400"
                            : "bg-white hover:bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div
                          className="flex-1 cursor-pointer"
                          onClick={() => {
                            handleSwitchMadrasa(m.id);
                            setShowNewMadrasaForm(false);
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900">{m.name}</span>
                            {isActive && (
                              <span className="text-[10px] bg-emerald-600 text-white font-bold px-1.5 py-0.5 rounded">
                                {lang === "ml" ? "സജീവം" : "Active"}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                            <span>{m.regNo || "Direct"}</span>
                            <span>•</span>
                            <span>{m.place || "Kerala"}</span>
                            <span>•</span>
                            <span>{m.students?.length || 0} {lang === "ml" ? "വിദ്യാർത്ഥികൾ" : "Students"}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              handleSwitchMadrasa(m.id);
                              setShowNewMadrasaForm(false);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              isActive
                                ? "bg-emerald-600 text-white shadow-2xs"
                                : "bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700"
                            }`}
                          >
                            {isActive ? (lang === "ml" ? "തുറന്നിരിക്കുന്നു" : "Selected") : (lang === "ml" ? "മാറുക" : "Switch")}
                          </button>
                          {madrasas.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMadrasa(m.id, m.name)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title={lang === "ml" ? "പ്രൊഫൈൽ ഡിലീറ്റ് ചെയ്യുക" : "Delete Profile"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {filteredMadrasas.length === 0 && (
                    <div className="p-4 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                      {lang === "ml" ? "മദ്റസകൾ കണ്ടെത്തിയില്ല" : "No madrasas found matching query"}
                    </div>
                  )}
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="border-t border-slate-100 pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowNewMadrasaForm(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition cursor-pointer"
                >
                  {lang === "ml" ? "അടയ്ക്കുക" : "Close"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>



      {/* WHATSAPP SHARE MODAL */}
      {isWhatsAppShareModalOpen && (
        <Suspense fallback={null}>
          <WhatsAppShareModal
            isOpen={isWhatsAppShareModalOpen}
            onClose={() => setIsWhatsAppShareModalOpen(false)}
            madrasaName={madrasaName}
            madrasaRegNo={madrasaRegNo}
            madrasaPlace={madrasaPlace}
            activeShift={activeShift}
            totalStudents={students.length}
            totalHalls={halls.length}
            selectedPrintTargets={selectedPrintTargets}
            onTriggerSavePdf={handlePrintDocument}
            lang={lang}
            students={students}
            halls={halls}
            seatingResult={seatingResult}
            classTimetableMap={classTimetableMap}
          />
        </Suspense>
      )}

      {/* SAMASTHA PORTAL CSV IMPORTER MODAL (CENTRALIZED) */}
      {isSamasthaModalOpen && (
        <Suspense fallback={null}>
          <SamasthaCsvImporterModal
            isOpen={isSamasthaModalOpen}
            onClose={() => setIsSamasthaModalOpen(false)}
            onImportStudents={handleImportFromSamastha}
            defaultClass={batchClass || "Class 1"}
            defaultDivision={batchDivision || "A"}
            existingStudentsCount={students.length}
            existingStudents={students}
          />
        </Suspense>
      )}

      {/* SAAS AUTH / PROFILE MODAL */}
      {isAuthModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => {
              setIsAuthModalOpen(false);
              setAuthSaveDataPrompt(false);
            }}
            currentUser={currentUser}
            currentInstitution={currentInstitution}
            onAuthSuccess={(user, profile) => {
              setCurrentUser(user);
              setCurrentInstitution(profile);
              if (profile.name && !madrasaName) setMadrasaName(profile.name);
              if (profile.regNo && !madrasaRegNo) setMadrasaRegNo(profile.regNo);
              if (profile.place && !madrasaPlace) setMadrasaPlace(profile.place);
              if (profile.phone && !madrasaWhatsapp) setMadrasaWhatsapp(profile.phone);

              try {
                window.dispatchEvent(new CustomEvent("madrasa-auth-succeeded", { detail: { user, profile } }));
              } catch {}

              if (students.length > 0 && user.uid && !user.uid.startsWith("demo_") && !user.uid.startsWith("superadmin_")) {
                showToast(lang === "ml" ? "💾 നിങ്ങളുടെ വിവരങ്ങൾ ക്ലൗഡിൽ സുരക്ഷിതമായി സൂക്ഷിച്ചു!" : "💾 Workspace data backed up to cloud!", "success");
              }
            }}
            lang={lang}
            saveDataPrompt={authSaveDataPrompt}
            isSuperAdmin={isVerifiedSuperAdmin}
            pendingQrApprovalCode={pendingQrApprovalCode}
            onClearPendingQrApproval={() => setPendingQrApprovalCode(null)}
            workspaceSnapshotBuilder={() => buildWorkspaceSnapshotRef.current()}
            onOpenSuperAdminTab={(tab) => {
              if (!isVerifiedSuperAdmin) return;
              setSuperAdminTab(tab);
              setRoleMode("admin");
              sessionStorage.setItem("madrasa_active_view", "workspace");
              setActiveAppView("workspace");
              window.history.pushState({}, "", "?view=workspace");
            }}
          />
        </Suspense>
      )}

      {/* ASK TO LOGIN & SAVE DATA PROMPT MODAL */}
      {isSaveWorkPromptOpen && (
        <Suspense fallback={null}>
          <SaveWorkPromptModal
            isOpen={isSaveWorkPromptOpen}
            onClose={() => setIsSaveWorkPromptOpen(false)}
            onLoginClick={() => {
              setAuthSaveDataPrompt(true);
              setIsAuthModalOpen(true);
            }}
            studentsCount={students.length}
            hallsCount={halls.length}
            madrasaName={madrasaName}
            lang={lang}
          />
        </Suspense>
      )}

      {/* UNIFIED CENTRAL DATA MANAGEMENT MODAL (SEAT MANAGER ENTRY) */}
      {centralDataModalMode && (
        <Suspense fallback={null}>
          <CentralDataManagementModal
            isOpen={Boolean(centralDataModalMode)}
            initialMode={centralDataModalMode}
            onClose={() => setCentralDataModalMode(null)}
            lang={lang}
            snapshotInput={{
              madrasaName,
              madrasaPlace,
              madrasaRegNo,
              madrasaWhatsapp,
              academicYear,
              activeExamTerm,
              autoCalculateMeeladCategory,
              studentPinSource: effectiveResultsData.settings?.studentPinSource || "dob",
              siblingSecurityMode,
              selectedSyllabusId,
              selectedSyllabusName: effectiveSelectedSyllabusName,
              classSignatureLabel,
              headSignatureLabel,
              signatureLabelsCustomized,
              students,
              deletedStudentIds,
              usthads,
              classDivisionsMap,
              halls,
              shiftsCount,
              shiftsMode,
              classShiftMap,
              activeShift,
              classTimetableMap,
              namedTimetables,
              activeTimetableId,
              selectedBoardIdToLoad,
              showExamTimetableOnLabel,
              rollPatternMode,
              shiftAllocations,
              batchResults,
              hallDayMapping,
              seatingMode,
              seatingStrategy,
              isSeatingLocked,
              seatingPublished,
              timetablePublished,
              labelCols,
              labelRows,
              hallTicketInstructions,
            }}
            restoreHandlers={{
              applyHubState: (hubPayload) => {
                if (hubPayload.madrasaName !== undefined) {
                  setMadrasaName(hubPayload.madrasaName);
                  try { localStorage.setItem("madrasa_name", hubPayload.madrasaName); } catch {}
                }
                if (hubPayload.madrasaPlace !== undefined) {
                  setMadrasaPlace(hubPayload.madrasaPlace);
                  try { localStorage.setItem("madrasa_place", hubPayload.madrasaPlace); } catch {}
                }
                if (hubPayload.madrasaRegNo !== undefined) {
                  setMadrasaRegNo(hubPayload.madrasaRegNo);
                  try { localStorage.setItem("madrasa_reg_no", hubPayload.madrasaRegNo); } catch {}
                }
                if (hubPayload.madrasaWhatsapp !== undefined) {
                  setMadrasaWhatsapp(hubPayload.madrasaWhatsapp);
                  try { localStorage.setItem("madrasa_whatsapp", hubPayload.madrasaWhatsapp); } catch {}
                }
                if (hubPayload.academicYear !== undefined) {
                  setAcademicYear(hubPayload.academicYear);
                  try { localStorage.setItem(HUB_KEYS.ACADEMIC_YEAR, hubPayload.academicYear); } catch {}
                }
                if (hubPayload.activeExamTerm !== undefined) {
                  setActiveExamTerm(hubPayload.activeExamTerm);
                  try { localStorage.setItem("madrasa_active_exam_term", hubPayload.activeExamTerm); } catch {}
                }
                if (hubPayload.autoCalculateMeeladCategory !== undefined) {
                  setAutoCalculateMeeladCategoryState(hubPayload.autoCalculateMeeladCategory);
                  setAutoMeeladCategorySetting(hubPayload.autoCalculateMeeladCategory);
                }
                if (hubPayload.siblingSecurityMode !== undefined) {
                  setSiblingSecurityMode(hubPayload.siblingSecurityMode);
                  try { localStorage.setItem("madrasa_sibling_security_mode", hubPayload.siblingSecurityMode); } catch {}
                }
                if (hubPayload.selectedSyllabusId !== undefined) {
                  setSelectedSyllabusId(hubPayload.selectedSyllabusId);
                  try { localStorage.setItem("madrasa_selected_syllabus_id", hubPayload.selectedSyllabusId); } catch {}
                }
                if (hubPayload.selectedSyllabusName !== undefined) {
                  setSelectedSyllabusName(hubPayload.selectedSyllabusName);
                  try { localStorage.setItem("madrasa_selected_syllabus_name", hubPayload.selectedSyllabusName); } catch {}
                }
                const resolvedSig = resolveHydratedSignatureState(
                  {
                    classSignatureLabel: hubPayload.classSignatureLabel,
                    headSignatureLabel: hubPayload.headSignatureLabel,
                    signatureLabelsCustomized: hubPayload.signatureLabelsCustomized,
                  },
                  hubPayload.madrasaName ?? madrasaName
                );
                setSignatureLabelsCustomized(resolvedSig.customized);
                setClassSignatureLabel(resolvedSig.classSignatureLabel);
                setHeadSignatureLabel(resolvedSig.headSignatureLabel);
                try {
                  if (resolvedSig.customized) localStorage.setItem("signature_labels_customized", "true");
                  else localStorage.removeItem("signature_labels_customized");
                  localStorage.setItem("class_signature_label", resolvedSig.classSignatureLabel);
                  localStorage.setItem("head_signature_label", resolvedSig.headSignatureLabel);
                } catch {}
                if (Array.isArray(hubPayload.students)) {
                  setStudents(hubPayload.students);
                  try { localStorage.setItem("madrasa_students", JSON.stringify(hubPayload.students)); } catch {}
                }
                if (Array.isArray(hubPayload.deletedStudentIds)) {
                  setDeletedStudentIds(hubPayload.deletedStudentIds);
                  try { localStorage.setItem("madrasa_deleted_students", JSON.stringify(hubPayload.deletedStudentIds)); } catch {}
                }
                if (Array.isArray(hubPayload.usthads)) {
                  setUsthads(hubPayload.usthads);
                  try { localStorage.setItem("madrasa_central_usthads", JSON.stringify(hubPayload.usthads)); } catch {}
                }
                if (hubPayload.classDivisionsMap) {
                  setClassDivisionsMap(hubPayload.classDivisionsMap);
                  try { localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(hubPayload.classDivisionsMap)); } catch {}
                }
              },
              applySeatingState: (sp) => {
                if (Array.isArray(sp.halls)) {
                  setHalls(sp.halls);
                  try { localStorage.setItem("madrasa_halls", JSON.stringify(sp.halls)); } catch {}
                }
                if (sp.shiftsCount !== undefined) setShiftsCount(sp.shiftsCount);
                if (sp.classShiftMap !== undefined) setClassShiftMap(sp.classShiftMap);
                if (sp.activeShift !== undefined) setActiveShift(sp.activeShift);
                if (sp.rollPatternMode) setRollPatternMode(sp.rollPatternMode as any);
                if (Array.isArray(sp.namedTimetables) && sp.namedTimetables.length > 0) {
                  setNamedTimetables(sp.namedTimetables);
                } else if (sp.classTimetableMap) {
                  setClassTimetableMap(sp.classTimetableMap);
                  try { localStorage.setItem("madrasa_exam_timetable", JSON.stringify(sp.classTimetableMap)); } catch {}
                }
                if (sp.activeTimetableId !== undefined) setActiveTimetableId(sp.activeTimetableId);
                if (sp.selectedBoardIdToLoad !== undefined) setSelectedBoardIdToLoad(sp.selectedBoardIdToLoad);
                if (sp.showExamTimetableOnLabel !== undefined) setShowExamTimetableOnLabel(sp.showExamTimetableOnLabel);
                if (sp.shiftAllocations !== undefined) setShiftAllocations(sp.shiftAllocations);
                if (sp.batchResults !== undefined) setBatchResults(sp.batchResults);
                if (sp.hallDayMapping !== undefined) setHallDayMapping(sp.hallDayMapping);
                if (sp.seatingMode) setSeatingMode(sp.seatingMode as any);
                if (sp.seatingStrategy) setSeatingStrategy(sp.seatingStrategy as any);
                if (sp.isSeatingLocked !== undefined) setIsSeatingLocked(sp.isSeatingLocked);
                if (sp.seatingPublished !== undefined) setSeatingPublished(sp.seatingPublished);
                if (sp.timetablePublished !== undefined) setTimetablePublished(sp.timetablePublished);
                if (sp.labelCols) setLabelCols(sp.labelCols);
                if (sp.labelRows) setLabelRows(sp.labelRows);
                if (Array.isArray(sp.hallTicketInstructions)) setHallTicketInstructions(sp.hallTicketInstructions);
              },
              triggerSeatingRecompute: () => triggerAllocation(),
              onPostMutationSync: async () => {
                const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
                setResultsData(getLocalMadrasaResults(rmKey, activeTimetableId, activeExamTerm));
                if (currentUser && !currentUser.uid.startsWith("demo_")) {
                  void syncToCloud(true, { silent: true });
                  void pushSadarUsthadPortalSnapshot({ forceFirestore: true });
                }
              },
            }}
            resetHandlers={{
              resetHubState: (blankDivisionsMap) => {
                setStudents([]);
                setDeletedStudentIds([]);
                setUsthads([]);
                setActiveUsthadSession(null);
                setClassDivisionsMap(blankDivisionsMap);
                setMadrasaName("");
                setMadrasaRegNo("");
                setMadrasaPlace("");
                setMadrasaWhatsapp("");
                setAcademicYear("2025-2026");
                setActiveExamTerm("quarterly");
                setSelectedSyllabusId("");
                setSelectedSyllabusName("");
                setAutoCalculateMeeladCategoryState(true);
                setSignatureLabelsCustomized(false);
                const defaults = getDefaultSignatureLabels("");
                setClassSignatureLabel(defaults.classSignatureLabel);
                setHeadSignatureLabel(defaults.headSignatureLabel);
              },
              resetSeatingState: () => {
                setHalls([]);
                setSeatingResult(null);
                setShiftAllocations({});
                setBatchResults({});
                setHallDayMapping({});
                setClassShiftMap({});
                setShiftsCount(1);
                setActiveShift("Shift 1");
                setNamedTimetables([{ id: "default", name: "Original Timetable", timetable: {} }]);
                setActiveTimetableId("default");
                setIsSeatingLocked(false);
                setSeatingPublished(false);
                setTimetablePublished(false);
                setHallTicketInstructions(DEFAULT_HALL_TICKET_INSTRUCTIONS);
              },
              resetResultsState: () => {
                const rmKey = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";
                setResultsData(getLocalMadrasaResults(rmKey, "default", "quarterly"));
              },
              onPostMutationSync: async () => {
                if (currentUser && !currentUser.uid.startsWith("demo_")) {
                  void syncToCloud(true, { silent: true });
                  void pushSadarUsthadPortalSnapshot({ forceFirestore: true });
                }
              },
            }}
            cloudContext={{
              uid: currentUser?.uid,
              isDemo: Boolean(!currentUser || currentUser.uid.startsWith("demo_") || isDemoSandboxActive()),
            }}
            onShowToast={showToast}
          />
        </Suspense>
      )}

      {/* BENCH FIX CONFIRMATION MODAL (USER CONSENT REQUIRED) */}
      {benchFixModal && benchFixModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-xs no-print">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 max-h-[92vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/25 flex items-center justify-center text-xl">
                  🛋️
                </div>
                <div>
                  <h3 className="font-display font-bold text-base leading-tight">
                    {lang === "ml" ? "ബെഞ്ചുകൾ ചേർക്കൽ സ്ഥിരീകരണം" : "Confirm Adding Benches"}
                  </h3>
                  <p className="text-xs font-medium text-amber-950 mt-0.5">
                    {benchFixModal.hallName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBenchFixModal(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl hover:bg-black/10 transition text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Current Status Overview */}
            <div className="p-5 space-y-4">
              <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? `${benchFixModal.hallName}-ൽ കൂടുതൽ കുട്ടികളുണ്ട്!`
                      : `Overcrowded Capacity in ${benchFixModal.hallName}!`}
                  </span>
                </div>
                <p className="text-2xs text-amber-900 leading-relaxed">
                  {lang === "ml"
                    ? `നിലവിൽ ${benchFixModal.currentBenches} ബെഞ്ചുകളിലായി ${benchFixModal.totalStudents} കുട്ടികളെ ഇരുത്തുമ്പോൾ ഒരു ബെഞ്ചിൽ ${benchFixModal.currentMaxDensity} കുട്ടികൾ വരെ വരുന്നു. നിങ്ങളുടെ അനുവാദമില്ലാതെ ബെഞ്ചുകൾ ചേർക്കില്ല. താഴെയുള്ളതിൽ നിന്ന് അനുയോജ്യമായ ഓപ്ഷൻ തിരഞ്ഞെടുക്കുക:`
                    : `Currently ${benchFixModal.totalStudents} students on ${benchFixModal.currentBenches} benches puts up to ${benchFixModal.currentMaxDensity} students per bench. Benches will not be modified without your approval. Please choose an option below:`}
                </p>
              </div>

              {/* Options selection */}
              <div className="space-y-2.5">
                {/* Option 1: Standard 4 per bench */}
                <button
                  type="button"
                  onClick={() =>
                    setBenchFixModal(prev => (prev ? { ...prev, chosenExtra: prev.extraFor4 } : null))
                  }
                  className={`w-full p-3.5 rounded-xl border text-left transition cursor-pointer flex items-start justify-between gap-3 ${
                    benchFixModal.chosenExtra === benchFixModal.extraFor4
                      ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400"
                      : "bg-white hover:bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-xs text-slate-900">
                        {lang === "ml" ? "🟢 4 കുട്ടികൾ വീതം (ശുപാർശ ചെയ്യുന്നത്)" : "🟢 4 Students / Bench (Recommended)"}
                      </span>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-3xs font-black rounded-md">
                        +{benchFixModal.extraFor4} {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                      </span>
                    </div>
                    <p className="text-3xs text-slate-600 leading-relaxed">
                      {lang === "ml"
                        ? `${benchFixModal.extraFor4} ബെഞ്ചുകൾ കൂടി ചേർത്താൽ ആകെ ${benchFixModal.currentBenches + benchFixModal.extraFor4} ബെഞ്ചുകൾ ആവുകയും, സുഖമായി അകലത്തിൽ പരീക്ഷ എഴുതാനും സാധിക്കും.`
                        : `Adds ${benchFixModal.extraFor4} benches (Total: ${benchFixModal.currentBenches + benchFixModal.extraFor4}). Ensures comfortable spacing.`}
                    </p>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                    benchFixModal.chosenExtra === benchFixModal.extraFor4 ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300"
                  }`}>
                    {benchFixModal.chosenExtra === benchFixModal.extraFor4 && <Check className="w-3 h-3" />}
                  </div>
                </button>

                {/* Option 2: Compact 5 per bench */}
                {benchFixModal.extraFor5 !== benchFixModal.extraFor4 && (
                  <button
                    type="button"
                    onClick={() =>
                      setBenchFixModal(prev => (prev ? { ...prev, chosenExtra: prev.extraFor5 } : null))
                    }
                    className={`w-full p-3.5 rounded-xl border text-left transition cursor-pointer flex items-start justify-between gap-3 ${
                      benchFixModal.chosenExtra === benchFixModal.extraFor5
                        ? "bg-amber-50 border-amber-500 ring-2 ring-amber-400"
                        : "bg-white hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-xs text-slate-900">
                          {lang === "ml" ? "🟡 കഷ്ടിച്ച് 5 പേർ വീതം (ബെഞ്ച് പരിമിതമാണെങ്കിൽ)" : "🟡 Compact 5 / Bench (Tight Spacing)"}
                        </span>
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-900 text-3xs font-black rounded-md">
                          +{benchFixModal.extraFor5} {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                        </span>
                      </div>
                      <p className="text-3xs text-slate-600 leading-relaxed">
                        {lang === "ml"
                          ? `കഷ്ടിച്ച് 5 പേരെ ഇരുത്താൻ ${benchFixModal.extraFor5} ബെഞ്ചുകൾ ചേർത്താൽ മതിയാകും (ആകെ ${benchFixModal.currentBenches + benchFixModal.extraFor5} ബെഞ്ചുകൾ).`
                          : `Adds only ${benchFixModal.extraFor5} benches (Total: ${benchFixModal.currentBenches + benchFixModal.extraFor5}) for tighter seating.`}
                      </p>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                      benchFixModal.chosenExtra === benchFixModal.extraFor5 ? "border-amber-600 bg-amber-600 text-white" : "border-slate-300"
                    }`}>
                      {benchFixModal.chosenExtra === benchFixModal.extraFor5 && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                )}

                {/* Option 3: Custom Number of Benches */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      {lang === "ml" ? "നിങ്ങൾക്കാവശ്യമായ ബെഞ്ചുകളുടെ എണ്ണം:" : "Custom extra benches:"}
                    </span>
                    <span className="text-3xs text-slate-500 font-mono">
                      {lang === "ml"
                        ? `പുതിയ ആകെ ബെഞ്ചുകൾ: ${benchFixModal.currentBenches + benchFixModal.chosenExtra}`
                        : `New Total: ${benchFixModal.currentBenches + benchFixModal.chosenExtra} benches`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBenchFixModal(prev =>
                          prev ? { ...prev, chosenExtra: Math.max(0, prev.chosenExtra - 1) } : null
                        )
                      }
                      className="w-7 h-7 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-9 text-center font-mono font-black text-sm text-slate-900">
                      +{benchFixModal.chosenExtra}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBenchFixModal(prev => (prev ? { ...prev, chosenExtra: prev.chosenExtra + 1 } : null))
                      }
                      className="w-7 h-7 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Buttons */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBenchFixModal(null)}
                className="min-h-[44px] px-4 rounded-2xl text-xs font-bold text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              >
                {lang === "ml" ? "വേണ്ട / റദ്ദാക്കുക" : "Cancel / Keep As Is"}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleConfirmSolveBenches(benchFixModal.hallId, benchFixModal.chosenExtra)
                }
                className="min-h-[44px] px-5 rounded-2xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {lang === "ml"
                    ? `${benchFixModal.chosenExtra} ബെഞ്ചുകൾ ചേർക്കുക`
                    : `Add ${benchFixModal.chosenExtra} Benches`}
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* AUTO ROLL NUMBER MODAL */}
      {isAutoRollModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-300 flex items-center justify-center text-amber-600 shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {lang === "ml" ? "ക്ലാസ്സ് റോൾ നമ്പർ മാനേജർ" : "Class Roll Number Manager"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {lang === "ml"
                      ? "ഫിസിക്കൽ അറ്റൻഡൻസ് ബുക്കിലെ ക്രമമനുസരിച്ച് റോൾ നമ്പർ നൽകാം"
                      : "Assign roll numbers matching your physical register"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAutoRollModalOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Explanatory Box */}
            <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 text-xs space-y-1.5 leading-relaxed">
              <div className="font-black flex items-center gap-1.5 text-amber-900">
                <span>💡 എങ്ങനെയാണ് ഇത് പ്രവർത്തിക്കുന്നത്? (How it works):</span>
              </div>
              <p className="text-[11px] text-amber-900/90 font-medium">
                {lang === "ml"
                  ? "നിങ്ങളുടെ മദ്റസയിലെ ഫിസിക്കൽ ബുക്കിലുള്ള (Attendance Register) റോൾ നമ്പറുകൾ ഒരിക്കൽ ഇവിടെ നൽകിയാൽ, പിന്നീട് മാർക്ക് എൻട്രി, പരീക്ഷാ സീറ്റിംഗ്, തർബിയ്യത്ത്, ഹാൾടിക്കറ്റ്, അറ്റൻഡൻസ് എന്നിവയിലെല്ലാം കൃത്യമായി ആ റോൾ നമ്പർ ക്രമത്തിൽ തന്നെ കുട്ടികളെ കാണാം."
                  : "Once assigned, this roll number is permanently saved for each student. All modules—Mark Entry, Exam Seating, Tarbiyah, Hall Tickets, and Attendance—will follow this exact roll number order."}
              </p>
            </div>

            {/* Smart 1-Click Assignment Options */}
            <div className="space-y-2.5 text-xs">
              <div className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wider">
                {lang === "ml" ? "1-ക്ലിക്ക് ഓട്ടോമാറ്റിക് ഓപ്ഷനുകൾ:" : "1-Click Automatic Options:"}
              </div>

              {/* Option 1: Boys 1..N, Girls 1..N */}
              <div className="p-3.5 rounded-2xl border-2 border-emerald-500/80 bg-emerald-50/40 hover:bg-emerald-50 transition space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-900 text-xs">
                        👦 {lang === "ml" ? "ആൺകുട്ടികൾ 1..N, 👧 പെൺകുട്ടികൾ 1..N" : "Boys 1..N, Girls 1..N"}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase">
                        {lang === "ml" ? "ശുപാർശ ചെയ്യുന്നത്" : "Recommended"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {lang === "ml"
                        ? "ഓരോ ക്ലാസ്സിലും ഡിവിഷനിലും ആൺകുട്ടികൾക്ക് റോൾ 1 മുതൽ, പെൺകുട്ടികൾക്ക് റോൾ 1 മുതൽ പ്രത്യേകമായി നൽകുന്നു. മദ്റസകളിൽ പൊതുവെയുള്ള ക്രമമാണിത്."
                        : "Separate roll numbers 1..N for boys and 1..N for girls in each class/division."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAutoAssignRollNumbers("genderWise")}
                    className="shrink-0 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow-xs cursor-pointer"
                  >
                    ⚡ {lang === "ml" ? "നൽകുക" : "Apply"}
                  </button>
                </div>
              </div>

              {/* Option 2: Continuous 1..N per class */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 text-xs">
                      🔢 {lang === "ml" ? "ക്ലാസ്സ് അടിസ്ഥാനത്തിൽ തുടർച്ചയായി (Continuous 1..N)" : "Continuous 1..N per Class"}
                    </span>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {lang === "ml"
                        ? "ആൺകുട്ടികൾക്ക് ശേഷം പെൺകുട്ടികൾ എന്ന രീതിയിൽ ഒരേ ക്ലാസ്സിൽ 1 മുതൽ അവസാനത്തെ കുട്ടി വരെ തുടർച്ചയായി നൽകുന്നു."
                        : "Continuous roll numbers 1 to total strength for each class."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAutoAssignRollNumbers("classContinuous")}
                    className="shrink-0 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer"
                  >
                    ⚡ {lang === "ml" ? "നൽകുക" : "Apply"}
                  </button>
                </div>
              </div>

              {/* Option 3: Use Admission Number */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 text-xs">
                      📋 {lang === "ml" ? "അഡ്മിഷൻ നമ്പർ തന്നെ റോൾ നമ്പർ ആക്കുക (Roll No = Adm No)" : "Roll No = Admission No"}
                    </span>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {lang === "ml"
                        ? "അഡ്മിഷൻ നമ്പറും റോൾ നമ്പറും ഒന്നായി ഉപയോഗിക്കുന്ന മദ്റസകൾക്ക്."
                        : "Sets each student's admission number directly as their roll number."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAutoAssignRollNumbers("fromAdm")}
                    className="shrink-0 px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    ⚡ {lang === "ml" ? "നൽകുക" : "Apply"}
                  </button>
                </div>
              </div>

              {/* Direct Inline Edit Note */}
              <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 text-blue-950 text-[11px] flex items-start gap-2">
                <span className="text-sm">✏️</span>
                <div>
                  <span className="font-black text-blue-900">
                    {lang === "ml" ? "ഫിസിക്കൽ ബുക്കിലെ അതേ നമ്പർ നേരിട്ട് ടൈപ്പ് ചെയ്യണോ?" : "Want to type manual register numbers?"}
                  </span>
                  <p className="text-blue-800 mt-0.5">
                    {lang === "ml"
                      ? "സ്റ്റുഡന്റ് ലിസ്റ്റിലെ 'റോൾ നമ്പർ' കോളത്തിൽ ക്ലിക്ക് ചെയ്ത് നിങ്ങളുടെ ഫിസിക്കൽ ബുക്കിലുള്ള അതേ നമ്പർ നേരിട്ട് ടൈപ്പ് ചെയ്യാം. ഒരു തവണ മാറ്റിയാൽ അത് തനിയെ സേവ് ആകും."
                      : "You can also directly click the Roll No field in any student's row to type custom register numbers."}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setIsAutoRollModalOpen(false)}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 text-xs cursor-pointer"
              >
                {lang === "ml" ? "അടയ്ക്കുക (Close)" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SINGLE STUDENT EDIT MODAL (INCLUDES CUSTOM PIN, DOB, AADHAAR) */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  {lang === "ml" ? "വിദ്യാർത്ഥിയുടെ വിവരങ്ങൾ തിരുത്തുക" : "Edit Student & Custom Security PIN"}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingStudent.name} · {editingStudent.classLevel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedStudent} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "റോൾ നമ്പർ:" : "Roll No:"}
                  </label>
                  <input
                    type="text"
                    value={editingStudent.rollNo ?? editingStudent.rollNumber ?? ""}
                    onChange={e => setEditingStudent({ ...editingStudent, rollNo: e.target.value, rollNumber: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-300 font-mono font-bold text-emerald-950 bg-emerald-50/30 text-center"
                    placeholder="1"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "അഡ്മിഷൻ നമ്പർ (നിർബന്ധമില്ല):" : "Adm No (Optional):"}
                  </label>
                  <input
                    type="text"
                    value={editingStudent.admissionNumber || ""}
                    onChange={e => setEditingStudent({ ...editingStudent, admissionNumber: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-300 font-mono font-bold text-slate-900"
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "CSV / സമസ്ത ID:" : "CSV / ID:"}
                  </label>
                  <input
                    type="text"
                    value={editingStudent.samasthaId || ""}
                    onChange={e => setEditingStudent({ ...editingStudent, samasthaId: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-300 font-mono font-bold text-slate-700"
                    placeholder="F01664"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "ലിംഗം (Gender):" : "Gender:"}
                  </label>
                  <select
                    value={editingStudent.gender || "Male"}
                    onChange={e => setEditingStudent({ ...editingStudent, gender: e.target.value as any })}
                    className="w-full p-2 rounded-xl border border-slate-300 font-semibold text-slate-900"
                  >
                    <option value="Male">👦 {t("boys")}</option>
                    <option value="Female">👧 {t("girls")}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "ക്ലാസ് & ഡിവിഷൻ:" : "Class & Division:"}
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={editingStudent.classLevel || "Class 1"}
                      onChange={e => setEditingStudent({ ...editingStudent, classLevel: e.target.value })}
                      className="flex-1 p-2 rounded-xl border border-slate-300 font-bold text-slate-900"
                    >
                      {DEFAULT_CLASSES.map(cl => (
                        <option key={cl} value={cl}>{cl}</option>
                      ))}
                    </select>
                    <select
                      value={editingStudent.division || "A"}
                      onChange={e => setEditingStudent({ ...editingStudent, division: e.target.value })}
                      className="w-16 p-2 rounded-xl border border-slate-300 font-bold text-slate-900"
                    >
                      {allUniqueDivisions.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === "ml" ? "വിദ്യാർത്ഥിയുടെ പേര് (Name):" : "Student Name:"} *
                </label>
                <input
                  type="text"
                  required
                  value={editingStudent.name || ""}
                  onChange={e => {
                    const val = e.target.value;
                    setEditingStudent({
                      ...editingStudent,
                      name: val});
                  }}
                  className="w-full p-2 rounded-xl border border-slate-300 font-bold text-slate-900"
                  placeholder="Muhammed Shafi"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "ജനനത്തീയതി (ഏത് ഫോർമാറ്റിലും):" : "DOB (Any Format):"}
                  </label>
                  <input
                    type="text"
                    value={editingStudent.dob || ""}
                    onChange={e => setEditingStudent({ ...editingStudent, dob: e.target.value })}
                    placeholder="DD/MM/YYYY / 2015-05-14"
                    className="w-full p-2 rounded-xl border border-slate-300 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === "ml" ? "ആധാർ (അവസാന 6 അക്കം മാത്രം):" : "Aadhaar (Last 6 Digits):"}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={sanitizeAadhaarLast6(editingStudent.aadhaar)}
                    onChange={e => setEditingStudent({ ...editingStudent, aadhaar: sanitizeAadhaarLast6(e.target.value) })}
                    placeholder="6 Digits (e.g. 482910)"
                    className="w-full p-2 rounded-xl border border-slate-300 font-mono text-slate-900 tracking-wider"
                  />
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-1.5">
                <label className="block font-black text-indigo-950">
                  🔑 {lang === "ml" ? "വ്യക്തിഗത കസ്റ്റം സെക്യൂരിറ്റി PIN (Custom PIN):" : "Individual Custom Security PIN:"}
                </label>
                <input
                  type="text"
                  value={editingStudent.customPin || ""}
                  onChange={e =>
                    setEditingStudent({
                      ...editingStudent,
                      customPin: e.target.value,
                      accessPin: e.target.value.trim() || (editingStudent.accessPin || "")
                    })
                  }
                  placeholder={lang === "ml" ? "ഈ കുട്ടിക്ക് പ്രത്യേക PIN നൽകണമെങ്കിൽ ഇവിടെ ടൈപ്പ് ചെയ്യുക..." : "Enter custom PIN for this student..."}
                  className="w-full p-2 rounded-xl border border-indigo-300 bg-white font-mono font-black text-indigo-950"
                />
                <p className="text-[10px] text-indigo-800 leading-relaxed">
                  {lang === "ml"
                    ? "ഇവിടെ കസ്റ്റം PIN നൽകിയാൽ രക്ഷിതാക്കൾക്ക് പരീക്ഷാ ഫലവും തർബിയ്യത്ത് മൂല്യനിർണ്ണയവും ഈ PIN ഉപയോഗിച്ച് തുറക്കാൻ സാധിക്കും."
                    : "Setting a Custom PIN allows parents to unlock exam results and Tarbiyah portal using this custom PIN."}
                </p>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow-sm"
                >
                  {lang === "ml" ? "സേവ് ചെയ്യുക" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM ACTION MODAL */}
      <ConfirmModal
        isOpen={!!confirmDialog}
        options={confirmDialog}
        onClose={() => setConfirmDialog(null)}
        lang={lang}
      />

      {/* NON-PROFIT COMMUNITY MISSION MODAL */}
      {isMissionModalOpen && (
        <Suspense fallback={null}>
          <CommunityMissionModal
            isOpen={isMissionModalOpen}
            onClose={() => setIsMissionModalOpen(false)}
            lang={lang}
            isFirstTimeConsent={isFirstTimeMissionConsent}
            onAgreeAndContinue={() => {
              localStorage.setItem("madrasa_mission_accepted", "true");
              setIsMissionModalOpen(false);
            }}
          />
        </Suspense>
      )}

      {/* INSTALL APP MODAL */}
      {isInstallModalOpen && (
        <Suspense fallback={null}>
          <InstallAppModal
            isOpen={isInstallModalOpen}
            onClose={() => {
              setIsInstallModalOpen(false);
              try { sessionStorage.setItem("madrasa_install_dismissed", "true"); } catch {}
            }}
            lang={lang}
            onNativeInstall={() => {
              if (deferredInstallPrompt) {
                deferredInstallPrompt.prompt();
                deferredInstallPrompt.userChoice.then((choiceResult: any) => {
                  if (choiceResult && choiceResult.outcome === "accepted") {
                    setIsAppInstalled(true);
                  }
                  setDeferredInstallPrompt(null);
                });
              }
            }}
            canNativeInstall={!!deferredInstallPrompt}
            isInstalled={isAppInstalled}
          />
        </Suspense>
      )}

      {/* GLOBAL ACTION FEEDBACK TOAST */}
      <AnimatePresence>
        {globalToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 left-4 sm:left-auto z-50 p-4 rounded-2xl shadow-xl border max-w-sm flex items-start gap-3 text-xs ${
              globalToast.type === "error"
                ? "bg-rose-900 text-white border-rose-700"
                : globalToast.type === "warning"
                ? "bg-amber-900 text-white border-amber-700"
                : globalToast.type === "info"
                ? "bg-slate-900 text-white border-slate-700"
                : "bg-emerald-900 text-white border-emerald-700"
            }`}
          >
            {globalToast.type === "error" ? (
              <AlertCircle className="w-5 h-5 text-rose-300 shrink-0" />
            ) : globalToast.type === "warning" ? (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
            ) : globalToast.type === "info" ? (
              <Info className="w-5 h-5 text-blue-300 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
            )}
            <div className="flex-1">
              {globalToast.title && <div className="font-bold text-sm mb-0.5">{globalToast.title}</div>}
              <div className="font-medium leading-relaxed">{globalToast.message}</div>
            </div>
            <button
              type="button"
              onClick={() => setGlobalToast(null)}
              className="p-1 hover:bg-white/10 rounded-lg transition cursor-pointer text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offline Status Connectivity Banner */}
      <OfflineIndicator />
    </div>

  );
}
