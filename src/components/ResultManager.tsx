import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  BarChart3, 
  Share2, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  Users, 
  Eye, 
  Plus, 
  Trash2, 
  ExternalLink, 
  Copy, 
  MessageCircle, 
  FileText, 
  ArrowLeft,
  X,
  Lock,
  Unlock,
  Filter,
  Check,
  RotateCcw,
  Sparkles,
  Search,
  Settings,
  Printer,
  Award,
  BookOpen,
  HelpCircle,
  AlertTriangle,
  Home,
  Calendar,
  Sun,
  Moon,
  Globe,
  FileSpreadsheet,
  ShieldCheck,
  KeyRound,
  Layers,
  LayoutGrid,
  Clock,
  Edit3,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  User,
  ArrowLeftRight,
  Smartphone,
  Monitor,
  Mail
} from "lucide-react";
import { 
  Student,
  OfficialBoardTimetable,
  CentralUsthad,
  TombstoneEntry,
  StudentResultEntry, 
  MadrasaExamResult, 
  ExamTermType, 
  ExamResultSettings, 
  SubjectRule, 
  SubjectMarkSplitConfig,
  GradeRuleItem,
  ResultDisplayMode,
  PublicAccessSecurity,
  StudentPinSourceType,
  SubjectAssessmentComponent,
  ClassSubmissionLock,
  deriveStudentPin,
  getEffectiveStudentPinInfo,
  formatDobReadable,
  getDefaultSignatureLabels
} from "../types";
import { getSubjectsForClass, SubjectItem, normalizeClassKey } from "../data/subjectDirectory";
import { doc, setDoc, writeBatch } from "firebase/firestore";
import { db, auth } from "../firebase";
import {
  computeFastDigest,
  isFirestoreQuotaError,
  isFirestoreWritesPaused,
  tripFirestoreQuotaCircuitBreaker,
} from "../utils/firestoreQuotaGuard";
import ConfirmModal, { ConfirmDialogOptions } from "./ConfirmModal";
import LiveCountdownTimer from "./LiveCountdownTimer";
import { SavingButtonContent } from "./SavingProgressLabel";
import { fetchWithWakeupRetry, getFirebaseAuthHeaders } from "../utils/adminAuthHeaders";
import {
  toLocalDateTimeInputValue,
  fromLocalDateTimeInputValue,
  formatDeadlineDisplayMl,
  isDeadlineExpired,
} from "../utils/deadlineTime";
import { getClassColor } from "../App";
import {
  formatCohortShortLabel,
  formatUsthadAssignmentsSummary,
  getUsthadAssignedCohorts,
  getUsthadDivisionsForClass,
  isCohortInUsthadScope,
  measureUtf8ByteLength,
} from "../utils/centralHubSync";
import { 
  DEFAULT_EXAM_SETTINGS, 
  OFFICIAL_BOARD_GRADE_RULES,
  OFFICIAL_SPECIAL_SUBJECT_RULES,
  evaluateSubjectScore, 
  determineGradeFromScore,
  getSubjectMarkRules, 
  calculateStudentOverallResult, 
  assignClassRanks,
  sortStudentsByRegisterOrder,
  getActiveSubjectMarkSplit,
  resolveSubjectAssessment,
  getStudentComponentMarkValue,
  getExamTermLabelMl,
  getLocalMadrasaResults,
  saveLocalMadrasaResults
} from "../utils/resultUtils";
export { getExamTermLabelMl, getLocalMadrasaResults, saveLocalMadrasaResults };
import StudentResultPortal from "./StudentResultPortal";
import SamasthaCsvImporterModal from "./SamasthaCsvImporterModal";
import PrintableMarklistSheet from "./PrintableMarklistSheet";
import QuickStudentAddSheet from "./QuickStudentAddSheet";
import TeamSpiritScoreboard from "./TeamSpiritScoreboard";
import {
  computeResultTeamStandings,
  getStoredMadrasaTeams,
  getStoredTeamSpiritConfig,
} from "../utils/meeladTeamEngine";
import {
  ClassDivisionEntry,
  DEFAULT_USTHAD_PERMISSIONS,
  loadCentralUsthads,
  saveCentralUsthads,
  getDeletedTombstones,
  reconcileResultsWithMasterStudents,
  normalizeHubClass,
  sanitizeStudentRecord,
  dispatchHubSyncEvent,
} from "../utils/centralHubSync";
import { syncStaffAllowlistToFirestore } from "../utils/serverlessPortalSync";

interface ResultManagerProps {
  madrasaName: string;
  madrasaRegNo: string;
  madrasaPlace: string;
  madrasaPhone: string;
  workspaceStudents: any[];
  usthads?: CentralUsthad[];
  activeUsthadSession?: CentralUsthad | null;
  deletedStudentIds?: TombstoneEntry[];
  classDivisionsMap?: Record<string, ClassDivisionEntry[]>;
  autoCalculateMeeladCategory?: boolean;
  classTimetables?: Record<string, any[]>;
  activeTimetableId?: string;
  activeTimetableName?: string;
  selectedSyllabusBoard?: OfficialBoardTimetable | null;
  selectedSyllabusName?: string;
  onBackToWorkspace: () => void;
  onBackToLanding?: () => void;
  onOpenPublicResultPortal: () => void;
  onUpdateWorkspaceStudents?: (students: Student[]) => void;
  onUpsertStudents?: (upserted: Student[]) => void;
  onSaveUsthads?: (usthads: CentralUsthad[]) => void;
  onUsthadSessionChange?: (session: CentralUsthad | null) => void;
  onUpdateClassDivisions?: (nextMap: Record<string, ClassDivisionEntry[]>) => void;
  onOpenCentralHub?: (target?: { tab?: "hub" | "madrasa"; section?: "profile" | "divisions" | "security" | "teams" | "meelad" | "data" }) => void;
  studentPinSource?: StudentPinSourceType;
  activeExamTerm?: ExamTermType;
  onUpdateActiveExamTerm?: (term: ExamTermType) => void;
  classSignatureLabel?: string;
  headSignatureLabel?: string;
}


export default function ResultManager({
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  madrasaPhone,
  workspaceStudents,
  usthads: propUsthads,
  activeUsthadSession,
  deletedStudentIds: propDeletedStudentIds,
  classDivisionsMap,
  autoCalculateMeeladCategory = true,
  classTimetables,
  activeTimetableId,
  activeTimetableName,
  onBackToWorkspace,
  onBackToLanding,
  onOpenPublicResultPortal,
  onUpdateWorkspaceStudents,
  onUpsertStudents,
  onSaveUsthads: propOnSaveUsthads,
  onUsthadSessionChange,
  onUpdateClassDivisions,
  onOpenCentralHub,
  selectedSyllabusBoard,
  studentPinSource: propStudentPinSource,
  activeExamTerm: propActiveExamTerm,
  onUpdateActiveExamTerm,
  classSignatureLabel: propClassSignatureLabel,
  headSignatureLabel: propHeadSignatureLabel,
}: ResultManagerProps) {
  const defaultSigs = getDefaultSignatureLabels(madrasaName);
  const resolvedClassSig = (propClassSignatureLabel || "").trim() || defaultSigs.classSignatureLabel;
  const resolvedHeadSig = (propHeadSignatureLabel || "").trim() || defaultSigs.headSignatureLabel;
  const madrasaId = madrasaRegNo?.trim() || madrasaName?.toLowerCase().replace(/\s+/g, "_") || "demo_madrasa";

  const [resultsData, setResultsData] = useState<MadrasaExamResult>(() => {
    const loaded = getLocalMadrasaResults(madrasaId, activeTimetableId, propActiveExamTerm);
    return {
      ...loaded,
      madrasaName: madrasaName || loaded.madrasaName,
      regNo: madrasaRegNo || loaded.regNo,
      place: madrasaPlace || loaded.place,
      phone: madrasaPhone || loaded.phone,
      timetableId: activeTimetableId,
      timetableName: activeTimetableName,
      settings: loaded.settings || DEFAULT_EXAM_SETTINGS
    };
  });

  useEffect(() => {
    const loaded = getLocalMadrasaResults(madrasaId, activeTimetableId);
    setResultsData({
      ...loaded,
      madrasaName: madrasaName || loaded.madrasaName,
      regNo: madrasaRegNo || loaded.regNo,
      place: madrasaPlace || loaded.place,
      phone: madrasaPhone || loaded.phone,
      timetableId: activeTimetableId,
      timetableName: activeTimetableName,
      settings: loaded.settings || DEFAULT_EXAM_SETTINGS
    });
  }, [activeTimetableId, madrasaId, madrasaName, madrasaRegNo, madrasaPlace, madrasaPhone, activeTimetableName]);

  // Active Tab: Mark Entry, Tabulation Sheet, Settings, Portal Preview
  const [activeTab, setActiveTab] = useState<"mark_entry" | "tabulation" | "settings" | "portal_preview">("mark_entry");

  const [selectedClass, setSelectedClass] = useState<string>("Class 5");
  const [selectedDivision, setSelectedDivision] = useState<string>("All");
  const [examTitle, setExamTitle] = useState<string>(resultsData.examTitle || "പാദവാർഷിക പരീക്ഷാ ഫലം 2026");
  const [academicYear, setAcademicYear] = useState<string>(resultsData.academicYear || "2025-2026");
  const [examTerm, setExamTerm] = useState<ExamTermType>(propActiveExamTerm || resultsData.term || "quarterly");

  useEffect(() => {
    const onHubSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.type === "results_updated" && detail?.source === "usthad_portal") {
        const fresh = getLocalMadrasaResults(madrasaId, activeTimetableId, examTerm);
        setResultsData(fresh);
      }
    };
    window.addEventListener("madrasa_hub_sync", onHubSync);
    return () => window.removeEventListener("madrasa_hub_sync", onHubSync);
  }, [madrasaId, activeTimetableId, examTerm]);

  const prevPropActiveTermRef = useRef<ExamTermType | undefined>(propActiveExamTerm);
  useEffect(() => {
    if (propActiveExamTerm && propActiveExamTerm !== prevPropActiveTermRef.current) {
      prevPropActiveTermRef.current = propActiveExamTerm;
      if (propActiveExamTerm !== examTerm) {
        const fresh = getLocalMadrasaResults(madrasaId, activeTimetableId, propActiveExamTerm);
        setExamTerm(propActiveExamTerm);
        setExamTitle(fresh.examTitle);
        setResultsData(fresh);
      }
    }
  }, [propActiveExamTerm, madrasaId, activeTimetableId, examTerm]);

  // 1-Click Exam Term Transfer (Move / Copy) Modal State
  const [isTermTransferModalOpen, setIsTermTransferModalOpen] = useState(false);
  const [transferSourceTerm, setTransferSourceTerm] = useState<ExamTermType>("quarterly");
  const [transferTargetTerm, setTransferTargetTerm] = useState<ExamTermType>("half_yearly");
  const [transferScope, setTransferScope] = useState<"class" | "all">("class");
  const [transferMode, setTransferMode] = useState<"move" | "copy">("move");

  // Exam and Pass Mark Settings
  const [examSettings, setExamSettings] = useState<ExamResultSettings>(() => {
    return resultsData.settings || DEFAULT_EXAM_SETTINGS;
  });

  // Selected students for bulk action
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  
  // Withhold modal state
  const [withholdModalStudent, setWithholdModalStudent] = useState<StudentResultEntry | null>(null);
  const [bulkWithholdModalOpen, setBulkWithholdModalOpen] = useState(false);
  const [withheldReasonText, setWithheldReasonText] = useState("ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)");

  // Add custom subject column state
  const [newSubjectName, setNewSubjectName] = useState("");
  const [showAddSubjectInput, setShowAddSubjectInput] = useState(false);

  // Status & Feedback
  const [suiteTheme, setSuiteTheme] = useState<"light" | "dark">("light");
  const isDark = suiteTheme === "dark";
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hasPendingChanges, setHasPendingChanges] = useState<boolean>(false);
  const [resultPendingSync, setResultPendingSync] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`madrasa_result_pending_sync_${madrasaId}`) === "1";
    } catch {
      return false;
    }
  });
  const [lastResultSyncError, setLastResultSyncError] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`madrasa_result_last_sync_error_${madrasaId}`);
    } catch {
      return null;
    }
  });
  const setResultPendingSyncFlag = (pending: boolean, errorDetail?: string | null) => {
    setResultPendingSync(pending);
    try {
      if (pending) {
        localStorage.setItem(`madrasa_result_pending_sync_${madrasaId}`, "1");
        if (errorDetail) {
          localStorage.setItem(`madrasa_result_last_sync_error_${madrasaId}`, errorDetail);
          setLastResultSyncError(errorDetail);
        }
      } else {
        localStorage.removeItem(`madrasa_result_pending_sync_${madrasaId}`);
        localStorage.removeItem(`madrasa_result_last_sync_error_${madrasaId}`);
        setLastResultSyncError(null);
      }
      window.dispatchEvent(new CustomEvent("madrasa_pending_sync_updated", { detail: { source: "result_manager", pending } }));
    } catch {}
  };
  const lastSavedResultFpRef = useRef<string | null>(null);
  const [isSamasthaModalOpen, setIsSamasthaModalOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<"batch_names" | "single" | "excel_csv">("batch_names");
  const [quickEditStudent, setQuickEditStudent] = useState<Student | null>(null);

  // Usthad PIN Login & Class Assignment States (Unified with Central Hub)
  const [localUsthads, setLocalUsthads] = useState<CentralUsthad[]>(() => {
    const central = loadCentralUsthads(madrasaId);
    if (central.length > 0) return central;
    return [
      { id: "ust-1", name: "ഉസ്താദ് അബ്ദുല്ല", classLevel: "Class 5", division: "A", pin: "1234", role: "class_usthad", permissions: { ...DEFAULT_USTHAD_PERMISSIONS }, isActive: true },
      { id: "ust-2", name: "ഉസ്താദ് മുഹമ്മദ്", classLevel: "Class 4", division: "B", pin: "5678", role: "class_usthad", permissions: { ...DEFAULT_USTHAD_PERMISSIONS }, isActive: true }
    ];
  });

  const usthads: CentralUsthad[] = useMemo(() => {
    if (propUsthads && propUsthads.length > 0) return propUsthads;
    return localUsthads;
  }, [propUsthads, localUsthads]);

  const [loggedInUsthad, setLoggedInUsthad] = useState<CentralUsthad | null>(() => {
    if (activeUsthadSession) return activeUsthadSession;
    try {
      const saved = sessionStorage.getItem(`madrasa_logged_in_usthad_${madrasaId}`);
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });

  useEffect(() => {
    if (activeUsthadSession !== undefined) {
      setLoggedInUsthad(activeUsthadSession);
    }
  }, [activeUsthadSession]);

  const canUsthadEditStudents = !loggedInUsthad || loggedInUsthad.permissions?.canEditStudents !== false;
  const canUsthadResetPin = !loggedInUsthad || loggedInUsthad.permissions?.canResetParentPin !== false;
  const canUsthadPrintReports = !loggedInUsthad || loggedInUsthad.permissions?.canPrintClassReports !== false;

  const [usthadPinInput, setUsthadPinInput] = useState("");
  const [selectedUsthadIdForLogin, setSelectedUsthadIdForLogin] = useState("");
  const [showUsthadLoginModal, setShowUsthadLoginModal] = useState(false);
  const [newUsthadName, setNewUsthadName] = useState("");
  const [newUsthadClass, setNewUsthadClass] = useState("Class 5");
  const [newUsthadDivision, setNewUsthadDivision] = useState("All");
  const [newUsthadPin, setNewUsthadPin] = useState("");
  const [newUsthadEmail, setNewUsthadEmail] = useState("");
  const [editingEmailUsthadId, setEditingEmailUsthadId] = useState<string | null>(null);
  const [editingEmailValue, setEditingEmailValue] = useState("");
  const [confirmDeleteUsthadId, setConfirmDeleteUsthadId] = useState<string | null>(null);
  const [showMobileSummary, setShowMobileSummary] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [isCard2Expanded, setIsCard2Expanded] = useState(false);
  const [settingsSubTab, setSettingsSubTab] = useState<"general" | "marks_rules" | "scheduling" | "portal_security" | "attendance" | "staff_pins" | "all">("general");

  const handlePrintActiveClass = () => {
    document.body.classList.remove("printing-all-marklists");
    document.body.classList.add("print-landscape");
    const cleanup = () => {
      document.body.classList.remove("print-landscape");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 40);
  };

  const handlePrintAllClasses = () => {
    document.body.classList.add("printing-all-marklists", "print-landscape");
    const cleanup = () => {
      document.body.classList.remove("printing-all-marklists", "print-landscape");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };

  const handleSaveUsthads = (newList: CentralUsthad[]) => {
    const saved = saveCentralUsthads(newList, madrasaId);
    setLocalUsthads(saved);
    propOnSaveUsthads?.(saved);
    const currentUid = auth?.currentUser?.uid;
    if (currentUid) {
      void syncStaffAllowlistToFirestore(currentUid, saved);
    }
  };

  const handleUsthadLogout = () => {
    setLoggedInUsthad(null);
    setSelectedDivision("All");
    setSelectedStudentIds([]);
    try {
      sessionStorage.removeItem(`madrasa_logged_in_usthad_${madrasaId}`);
    } catch {}
    onUsthadSessionChange?.(null);
    setFeedback("🔓 ഉസ്താദ് ലോഗ് ഔട്ട് ചെയ്തു.");
    setTimeout(() => setFeedback(null), 2500);
  };

  const openQuickAdd = (mode: "batch_names" | "single" | "excel_csv" = "batch_names", editStudent: Student | null = null) => {
    setQuickAddMode(editStudent ? "single" : mode);
    setQuickEditStudent(editStudent);
    setQuickAddOpen(true);
  };

  const handleQuickEditResultStudent = (entry: StudentResultEntry) => {
    const wsMatch = Array.isArray(workspaceStudents)
      ? workspaceStudents.find(
          (w) =>
            w.id === entry.studentId ||
            (entry.admissionNumber &&
              w.admissionNumber &&
              String(w.admissionNumber).trim() === String(entry.admissionNumber).trim())
        )
      : undefined;
    const studentObj: Student = wsMatch
      ? sanitizeStudentRecord(wsMatch, { autoCalculateMeeladCategory })
      : sanitizeStudentRecord(
          {
            id: entry.studentId,
            name: entry.name,
            classLevel: entry.classLevel || selectedClass,
            division: entry.division || "A",
            gender: entry.gender || "Male",
            admissionNumber: entry.admissionNumber,
            rollNo: entry.rollNo,
            dob: entry.dob,
            aadhaar: entry.aadhaar,
            fatherName: entry.fatherName,
            phone: entry.phone,
            samasthaId: entry.samasthaId,
            customPin: entry.customPin,
            accessPin: entry.accessPin,
          },
          { autoCalculateMeeladCategory }
        );
    openQuickAdd("single", studentObj);
  };

  const handleShareUsthadViaWhatsApp = (ust: { id?: string; name: string; classLevel: string; division?: string; pin: string }) => {
    const divText = ust.division && ust.division !== "All" ? ` (${ust.division} ഡിവിഷൻ)` : " (എല്ലാ ഡിവിഷനും)";
    const usthadPortalUrl = `${window.location.origin}${window.location.pathname}?view=usthad&madrasa=${encodeURIComponent(madrasaId)}&usthad=${encodeURIComponent(ust.id || "")}`;
    const shareText = `📢 *${madrasaName || "മദ്റസ"} - ഉസ്താദ് മാർക്ക് എൻട്രി ലോഗിൻ വിവരങ്ങൾ*

അസ്സലാമു അലൈക്കും, *${ust.name}*
${madrasaName || "മദ്റസ"} പരീക്ഷാ റിസൾട്ടുകൾ രേഖപ്പെടുത്തുന്നതിന് താങ്കൾക്ക് അസൈൻ ചെയ്ത വിവരങ്ങളും PIN നമ്പറും താഴെ നൽകുന്നു:

🏫 *ക്ലാസ്സ്:* ${ust.classLevel}${divText}
🔑 *ലോഗിൻ PIN നമ്പർ:* *${ust.pin}*

📌 *മാർക്ക് എൻട്രി പോർട്ടൽ ലിങ്ക്:*
${usthadPortalUrl}

*ലോഗിൻ ചെയ്യേണ്ട വിധം:*
1. മുകളിലെ ലിങ്ക് തുറക്കുക.
2. "ഉസ്താദ് ലോഗിൻ" ബട്ടണിൽ ക്ലിക്ക് ചെയ്ത് ${ust.name} എന്നത് തിരഞ്ഞെടുക്കുക.
3. നിങ്ങളുടെ PIN നമ്പർ (*${ust.pin}*) ടൈപ്പ് ചെയ്ത് ലോഗിൻ ചെയ്യുക.`;

    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    const a = document.createElement("a");
    a.href = waUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Pre-publish verification modal state
  const [showPublishPendingConfirmModal, setShowPublishPendingConfirmModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);

  // Mark Entry View Mode ("cards" vs "grid" vs "student") with localStorage persistence
  const [markEntryViewMode, setMarkEntryViewMode] = useState<"cards" | "grid" | "student">(() => {
    try {
      const saved = localStorage.getItem("madrasa_mark_entry_view_mode");
      if (saved === "cards" || saved === "grid" || saved === "student") return saved;
    } catch (e) {}
    return typeof window !== "undefined" && window.innerWidth < 768 ? "cards" : "grid";
  });
  const [studentFocusId, setStudentFocusId] = useState<string>("");

  const handleSetViewMode = (mode: "cards" | "grid" | "student") => {
    setMarkEntryViewMode(mode);
    try {
      localStorage.setItem("madrasa_mark_entry_view_mode", mode);
    } catch (e) {}
  };

  // Helpers for Class, Division & Gender normalization
  const normalizeDiv = (d?: string): string => (d || "A").trim().toUpperCase();

  const normalizeGenderValue = (g?: string): "Male" | "Female" | undefined => {
    const val = (g || "").trim().toLowerCase();
    if (!val) return undefined;
    if (val === "male" || val === "m" || val === "boy" || val === "boys" || val === "ആൺ") return "Male";
    if (val === "female" || val === "f" || val === "girl" || val === "girls" || val === "പെൺ") return "Female";
    return undefined;
  };

  const getShortClassDivLabel = (cls: string, div: string): string => {
    const num = cls.replace(/\D/g, "");
    if (!div || div === "All") return cls;
    return num ? `${num}${div}` : `${cls} (${div})`;
  };

  const getStudentGender = (st: StudentResultEntry): "Male" | "Female" | null => {
    const direct = normalizeGenderValue(st.gender);
    if (direct) return direct;
    if (Array.isArray(workspaceStudents) && workspaceStudents.length > 0) {
      const match = workspaceStudents.find(
        w =>
          (w.admissionNumber && st.admissionNumber && String(w.admissionNumber).trim() === String(st.admissionNumber).trim()) ||
          (w.id && st.studentId && w.id === st.studentId) ||
          (w.name && st.name && w.name.trim().toLowerCase() === st.name.trim().toLowerCase() &&
            normalizeClassKey(w.classLevel || w.class || "") === normalizeClassKey(st.classLevel || selectedClass))
      );
      const fromWs = normalizeGenderValue(match?.gender);
      if (fromWs) return fromWs;
    }
    return null;
  };

  const usthadAssignedCohorts = useMemo(
    () => (loggedInUsthad ? getUsthadAssignedCohorts(loggedInUsthad) : []),
    [loggedInUsthad]
  );

  // Enforce Usthad Role Access Control (Usthad restricted to assigned cohorts & Mark Entry tab only)
  useEffect(() => {
    if (loggedInUsthad) {
      if (activeTab !== "mark_entry") {
        setActiveTab("mark_entry");
      }
      const primary = usthadAssignedCohorts[0] || {
        classLevel: loggedInUsthad.classLevel,
        division: loggedInUsthad.division || "All",
      };
      const isValidSelection = isCohortInUsthadScope(loggedInUsthad, selectedClass, selectedDivision);
      if (!isValidSelection) {
        const clsAllowedDivs = getUsthadDivisionsForClass(loggedInUsthad, selectedClass);
        if (clsAllowedDivs.length > 0) {
          const nextDiv = clsAllowedDivs[0] || "All";
          if (selectedDivision !== nextDiv) setSelectedDivision(nextDiv);
        } else {
          if (selectedClass !== primary.classLevel) setSelectedClass(primary.classLevel);
          if (selectedDivision !== primary.division) setSelectedDivision(primary.division);
        }
      }
    }
  }, [loggedInUsthad, usthadAssignedCohorts, activeTab, selectedClass, selectedDivision]);

  // Helper to get subjects for a class prioritizing Official Board Exam Timetable (classTimetables),
  // then Central Hub Selected SuperAdmin Syllabus, then Master Syllabus Directory
  const getClassSubjectNames = (clsName: string): string[] => {
    const norm = normalizeClassKey(clsName);
    const plainNum = clsName.replace(/\D/g, "");
    const ttList =
      classTimetables?.[clsName] ||
      (plainNum ? classTimetables?.[`Class ${plainNum}`] || classTimetables?.[plainNum] : undefined) ||
      classTimetables?.[norm];

    if (Array.isArray(ttList) && ttList.length > 0) {
      const fromTt = ttList
        .map(item => {
          const rawSub = (item?.subject || "").trim();
          if (!rawSub || /^--/.test(rawSub)) return "";
          return rawSub.replace(/\s*\([^)]*[\u0600-\u06FF]+[^)]*\)\s*$/, "").trim() || rawSub;
        })
        .filter(Boolean);
      if (fromTt.length > 0) {
        return Array.from(new Set(fromTt));
      }
    }

    if (selectedSyllabusBoard?.classes) {
      const boardClasses = selectedSyllabusBoard.classes;
      const sbList =
        boardClasses[clsName] ||
        (plainNum ? boardClasses[`Class ${plainNum}`] || boardClasses[plainNum] : undefined) ||
        boardClasses[norm];
      if (Array.isArray(sbList) && sbList.length > 0) {
        const fromBoard = sbList
          .map(item => {
            const rawSub = (item?.subject || "").trim();
            if (!rawSub || /^--/.test(rawSub)) return "";
            return rawSub.replace(/\s*\([^)]*[\u0600-\u06FF]+[^)]*\)\s*$/, "").trim() || rawSub;
          })
          .filter(Boolean);
        if (fromBoard.length > 0) {
          return Array.from(new Set(fromBoard));
        }
      }
    }

    const syllabusList = getSubjectsForClass(clsName);
    if (syllabusList.length > 0) {
      return syllabusList.map(s => s.nameMl);
    }
    return ["ഖുർആൻ", "ഫിഖ്ഹ്", "അഖീദ", "താരീഖ്", "ലിസാൻ", "അഖ്‌ലാഖ്"];
  };

  // Calculate Sadar Mark Completion Progress Summary (Class & Division wise)
  const markCompletionSummary = useMemo(() => {
    const summaryByClass: Record<
      string,
      {
        total: number;
        completed: number;
        pending: number;
        subjects: string[];
        divisions: Record<string, { total: number; completed: number; pending: number; boys: number; girls: number }>;
      }
    > = {};
    let globalTotal = 0;
    let globalCompleted = 0;
    let globalPending = 0;

    const allClasses = ["Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10"];

    allClasses.forEach(cls => {
      const studentsInCls = resultsData.classes?.[cls] || [];
      const subs = getClassSubjectNames(cls);
      let completedCount = 0;
      let pendingCount = 0;
      const divisions: Record<string, { total: number; completed: number; pending: number; boys: number; girls: number }> = {};

      studentsInCls.forEach(st => {
        const marks = st.subjectMarks || {};
        const isComplete = subs.length > 0 && subs.every(sub => marks[sub] !== null && marks[sub] !== undefined && !isNaN(Number(marks[sub])));
        const div = normalizeDiv(st.division);
        if (!divisions[div]) {
          divisions[div] = { total: 0, completed: 0, pending: 0, boys: 0, girls: 0 };
        }
        divisions[div].total++;
        const g = getStudentGender(st);
        if (g === "Male") divisions[div].boys++;
        else if (g === "Female") divisions[div].girls++;

        if (isComplete) {
          completedCount++;
          divisions[div].completed++;
        } else {
          pendingCount++;
          divisions[div].pending++;
        }
      });

      summaryByClass[cls] = {
        total: studentsInCls.length,
        completed: completedCount,
        pending: pendingCount,
        subjects: subs,
        divisions
      };

      globalTotal += studentsInCls.length;
      globalCompleted += completedCount;
      globalPending += pendingCount;
    });

    return { summaryByClass, globalTotal, globalCompleted, globalPending };
  }, [resultsData.classes, classTimetables, workspaceStudents]);

  // Import from Samastha Portal CSV / Excel (Multi-Class aware & synced to Central Hub)
  const handleImportFromSamastha = (importedStudents: Student[]) => {
    if (!importedStudents || importedStudents.length === 0) return;

    // Group imported entries by normalized class so multi-class sheets route cleanly
    setResultsData(prev => {
      const nextClasses: Record<string, StudentResultEntry[]> = { ...(prev.classes || {}) };

      importedStudents.forEach((st, idx) => {
        const studentClass = normalizeHubClass(st.classLevel || selectedClass);
        const defaultSubs = getClassSubjectNames(studentClass);
        const marksMap: Record<string, number | null> = {};
        defaultSubs.forEach(sub => {
          marksMap[sub] = null;
        });

        const initialEval = calculateStudentOverallResult(marksMap, examSettings, undefined, undefined, studentClass, examTerm);
        const entry: StudentResultEntry = {
          studentId: st.id || `st_samastha_${st.admissionNumber || idx}`,
          admissionNumber: st.admissionNumber || "",
          rollNo: st.rollNo || st.rollNumber || "",
          name: st.name || `Student ${idx + 1}`,
          classLevel: studentClass,
          division: normalizeDiv(st.division),
          gender: normalizeGenderValue(st.gender),
          dob: st.dob || "",
          fatherName: st.fatherName || "",
          phone: st.phone || "",
          aadhaar: st.aadhaar || "",
          samasthaId: st.samasthaId || "",
          customPin: st.customPin || "",
          accessPin: st.customPin || st.accessPin || deriveStudentPin(st, propStudentPinSource || examSettings.studentPinSource || "dob"),
          subjectMarks: marksMap,
          totalMarks: initialEval.totalMarks,
          maxTotalMarks: initialEval.maxTotalMarks,
          percentage: initialEval.percentage,
          overallResult: initialEval.overallResult,
          failedSubjects: initialEval.failedSubjects,
          grade: initialEval.gradeMalayalam,
          status: "published",
          updatedAt: new Date().toISOString()
        };

        const clsList = [...(nextClasses[studentClass] || [])];
        const matchIdx = clsList.findIndex(
          c =>
            c.studentId === entry.studentId ||
            (entry.admissionNumber && c.admissionNumber && c.admissionNumber === entry.admissionNumber)
        );
        if (matchIdx >= 0) {
          const old = clsList[matchIdx];
          clsList[matchIdx] = {
            ...entry,
            subjectMarks: Object.keys(old.subjectMarks || {}).length > 0 ? old.subjectMarks : entry.subjectMarks,
            subjectGrades: old.subjectGrades || entry.subjectGrades,
            subjectPassStatus: old.subjectPassStatus || entry.subjectPassStatus,
            daysPresent: old.daysPresent ?? entry.daysPresent,
            totalMarks: old.totalMarks ?? entry.totalMarks,
            percentage: old.percentage ?? entry.percentage,
            grade: old.grade ?? entry.grade,
          };
        } else {
          clsList.push(entry);
        }
        nextClasses[studentClass] = clsList;
      });

      const updated: MadrasaExamResult = {
        ...prev,
        classes: nextClasses,
        updatedAt: new Date().toISOString()
      };
      saveLocalMadrasaResults(updated);
      return updated;
    });

    setFeedback(`✅ ${importedStudents.length} കുട്ടികളെ കേന്ദ്രീകൃത ഹബ്ബിലേക്കും റിസൾട്ട് ഷീറ്റിലേക്കും വിജയകരമായി ചേർത്തു!`);
    if (onUpsertStudents) {
      onUpsertStudents(importedStudents);
    } else if (onUpdateWorkspaceStudents) {
      onUpdateWorkspaceStudents(importedStudents);
    }
    setTimeout(() => setFeedback(null), 4000);
  };
  const [isSaving, setIsSaving] = useState(false);
  const [, setTimerRefreshTick] = useState(0);
  const handleInPlaceTimerRefresh = () => {
    const latest = getLocalMadrasaResults(madrasaId, activeTimetableId, examTerm);
    if (latest && latest.updatedAt && latest.updatedAt !== resultsData.updatedAt) {
      setResultsData((prev) => ({
        ...prev,
        ...latest,
        settings: latest.settings || prev.settings,
      }));
    }
    setTimerRefreshTick((t) => t + 1);
  };
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const availableClasses = [
    "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", 
    "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", 
    "Class 11", "Class 12"
  ];

  // All classes with data or available presets
  const allClassesWithData = useMemo(() => {
    const set = new Set<string>(availableClasses);
    if (resultsData?.classes) {
      Object.keys(resultsData.classes).forEach(cls => set.add(cls));
    }
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, "")) || 0;
      const numB = parseInt(b.replace(/\D/g, "")) || 0;
      return numA - numB;
    });
  }, [availableClasses, resultsData?.classes]);

  // Check if class is published (default is true)
  const isClassPublished = (cls: string): boolean => {
    if (!examSettings.publishedClasses) return true;
    return examSettings.publishedClasses[cls] !== false;
  };

  // Toggle single class publish / unpublish
  const handleToggleClassPublish = (cls: string) => {
    const currentStatus = isClassPublished(cls);
    const updatedPublishedClasses = {
      ...(examSettings.publishedClasses || {}),
      [cls]: !currentStatus
    };
    applySettingsToResults({
      ...examSettings,
      publishedClasses: updatedPublishedClasses
    });
    setFeedback(`✓ ${cls} റിസൾട്ട് ${!currentStatus ? "പബ്ലിഷ് ചെയ്തു (രക്ഷിതാക്കൾക്ക് കാണാം)" : "തടഞ്ഞുവെച്ചു / അൺപബ്ലിഷ് ചെയ്തു"}`);
  };

  // Bulk set all classes published or unpublished
  const handleBulkSetClassPublish = (publishAll: boolean) => {
    const updated: Record<string, boolean> = {};
    allClassesWithData.forEach(cls => {
      updated[cls] = publishAll;
    });
    applySettingsToResults({
      ...examSettings,
      publishedClasses: updated
    });
    setFeedback(publishAll ? "✓ എല്ലാ ക്ലാസ്സുകളിലെയും ഫലം പബ്ലിഷ് ചെയ്തു." : "✓ എല്ലാ ക്ലാസ്സുകളിലെയും ഫലം അൺപബ്ലിഷ് ചെയ്തു (തടഞ്ഞുവെച്ചു).");
  };

  const isTermPublishedToParents = (t: ExamTermType): boolean => {
    const snap = resultsData.resultsByTerm?.[t];
    if (snap?.isPublishedToParents !== undefined) return Boolean(snap.isPublishedToParents);
    if (examSettings.publishedTerms?.[t] !== undefined) return Boolean(examSettings.publishedTerms[t]);
    return t === examTerm ? Boolean(resultsData.isPubliclyPublished) : false;
  };

  const handleToggleTermPublishToParents = (t: ExamTermType) => {
    const nextPub = !isTermPublishedToParents(t);
    const nowIso = new Date().toISOString();
    const nextSettings: ExamResultSettings = {
      ...examSettings,
      publishedTerms: {
        ...(examSettings.publishedTerms || {}),
        [t]: nextPub,
      },
    };
    const nextByTerm = { ...(resultsData.resultsByTerm || {}) };
    const existingSnap = nextByTerm[t] || {
      examTitle: t === examTerm ? examTitle : `${getExamTermLabelMl(t)} ഫലം`,
      classes: t === examTerm ? (resultsData.classes || {}) : {},
      classSubmissions: t === examTerm ? (resultsData.classSubmissions || {}) : {},
    };
    nextByTerm[t] = {
      ...existingSnap,
      isPublishedToParents: nextPub,
      publishedAt: nextPub ? (existingSnap.publishedAt || nowIso) : existingSnap.publishedAt,
      updatedAt: nowIso,
    };
    const nextData: MadrasaExamResult = {
      ...resultsData,
      settings: nextSettings,
      resultsByTerm: nextByTerm,
      isPubliclyPublished: t === examTerm ? nextPub : resultsData.isPubliclyPublished,
      publishedAt: t === examTerm && nextPub ? nowIso : resultsData.publishedAt,
      updatedAt: nowIso,
    };
    setExamSettings(nextSettings);
    setResultsData(nextData);
    saveLocalMadrasaResults(nextData);
    dispatchHubSyncEvent("result_manager", "results_updated");
    setFeedback(
      nextPub
        ? `✓ ${getExamTermLabelMl(t)} പാരന്റ് പോർട്ടലിൽ പബ്ലിഷ് ചെയ്തു!`
        : `${getExamTermLabelMl(t)} പാരന്റ് പോർട്ടലിൽ നിന്ന് മറച്ചുവെച്ചു.`
    );
    setTimeout(() => setFeedback(null), 3500);
  };

  const publishedClassesCount = useMemo(() => {
    return allClassesWithData.filter(cls => isClassPublished(cls)).length;
  }, [allClassesWithData, examSettings.publishedClasses]);

  const handleUnlockClassSubmission = (cls: string) => {
    if (loggedInUsthad) {
      setFeedback("⚠️ ലോക്കായ ക്ലാസ് അൺലോക്ക് ചെയ്യാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.");
      setTimeout(() => setFeedback(null), 3500);
      return;
    }
    const prevLock = resultsData.classSubmissions?.[cls];
    const nextLock: ClassSubmissionLock = {
      ...(prevLock || { classLevel: cls }),
      classLevel: cls,
      status: "unlocked_by_sadar",
      unlockedAt: new Date().toISOString(),
      unlockedBy: "സദർ ഉസ്താദ്",
    };
    const updatedData: MadrasaExamResult = {
      ...resultsData,
      classSubmissions: {
        ...(resultsData.classSubmissions || {}),
        [cls]: nextLock,
      },
      updatedAt: new Date().toISOString(),
    };
    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    dispatchHubSyncEvent("result_manager", "results_updated");
    setFeedback(`✓ ${cls} സബ്മിഷൻ ലോക്ക് അൺലോക്ക് ചെയ്തു! ക്ലാസ് ഉസ്താദിന് ഇപ്പോൾ തിരുത്താം.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Current class student results list (stably sorted by Roll No / Admission No canonical register order)
  const currentClassStudents: StudentResultEntry[] = useMemo(() => {
    return sortStudentsByRegisterOrder(resultsData.classes[selectedClass] || []);
  }, [resultsData.classes, selectedClass]);

  // Available divisions for the selected class (sorted e.g. ["A", "B"])
  const availableDivisionsForClass: string[] = useMemo(() => {
    const divs = new Set<string>();
    currentClassStudents.forEach(st => divs.add(normalizeDiv(st.division)));
    return Array.from(divs).sort();
  }, [currentClassStudents]);

  // Division-level Boys / Girls / Total breakdown for selector pills
  const divisionStatsMap = useMemo(() => {
    const map: Record<string, { total: number; boys: number; girls: number }> = {};
    currentClassStudents.forEach(st => {
      const div = normalizeDiv(st.division);
      if (!map[div]) map[div] = { total: 0, boys: 0, girls: 0 };
      map[div].total++;
      const g = getStudentGender(st);
      if (g === "Male") map[div].boys++;
      else if (g === "Female") map[div].girls++;
    });
    return map;
  }, [currentClassStudents, workspaceStudents]);

  // Effective active division (Usthad is strictly locked to assigned division for selected class; Sadar uses selectedDivision)
  const activeDivision: string = useMemo(() => {
    if (loggedInUsthad) {
      const allowedDivs = getUsthadDivisionsForClass(loggedInUsthad, selectedClass);
      if (allowedDivs.includes("All")) {
        if (selectedDivision !== "All" && availableDivisionsForClass.includes(selectedDivision)) {
          return selectedDivision;
        }
        return "All";
      }
      const normSel = selectedDivision.trim().toUpperCase();
      if (allowedDivs.includes(normSel)) return normSel;
      return allowedDivs[0] || "A";
    }
    if (selectedDivision !== "All" && availableDivisionsForClass.includes(selectedDivision)) {
      return selectedDivision;
    }
    return "All";
  }, [loggedInUsthad, selectedClass, selectedDivision, availableDivisionsForClass]);

  const activeScopeLabel = activeDivision === "All"
    ? selectedClass
    : getShortClassDivLabel(selectedClass, activeDivision);

  const isInActiveDivision = (st: StudentResultEntry): boolean =>
    activeDivision === "All" || normalizeDiv(st.division) === activeDivision;

  // Students strictly belonging to the active class + division
  const activeDivisionStudents: StudentResultEntry[] = useMemo(() => {
    if (activeDivision === "All") return currentClassStudents;
    return currentClassStudents.filter(st => normalizeDiv(st.division) === activeDivision);
  }, [currentClassStudents, activeDivision]);

  // Current class total working days
  const currentClassWorkingDays = examSettings.classWorkingDays?.[selectedClass] || examSettings.defaultWorkingDays || 180;

  // Determine subjects for current class
  const currentSubjects: string[] = useMemo(() => {
    const subjectSet = new Set<string>();
    const hasAnyNonNullMark = currentClassStudents.some(st =>
      Object.values(st.subjectMarks || {}).some(v => v !== null && v !== undefined)
    );

    if (hasAnyNonNullMark) {
      // Preserve existing recorded mark columns first
      currentClassStudents.forEach(st => {
        Object.keys(st.subjectMarks || {}).forEach(sub => subjectSet.add(sub));
      });
    }

    // Include Official Board Exam Timetable / Syllabus subjects
    const timetableOrSyllabusSubs = getClassSubjectNames(selectedClass);
    timetableOrSyllabusSubs.forEach(sub => subjectSet.add(sub));

    // Also include any custom columns already added to students
    currentClassStudents.forEach(st => {
      Object.keys(st.subjectMarks || {}).forEach(sub => subjectSet.add(sub));
    });

    // Default fallback if still empty
    if (subjectSet.size === 0) {
      ["ഖുർആൻ", "ഫിഖ്ഹ്", "അഖീദ", "താരീഖ്", "ലിസാൻ", "അഖ്‌ലാഖ്"].forEach(s => subjectSet.add(s));
    }

    return Array.from(subjectSet);
  }, [currentClassStudents, selectedClass, classTimetables, selectedSyllabusBoard]);

  // Sync / Import students from Workspace
  const handleImportStudentsFromWorkspace = () => {
    const matchingWorkspaceStudents = workspaceStudents.filter(s => {
      return normalizeClassKey(s.classLevel || s.class) === selectedClass;
    });

    if (matchingWorkspaceStudents.length === 0) {
      setFeedback(`വർക്ക്‌സ്‌പേസിൽ ${selectedClass}-ൽ ഉൾപ്പെടുന്ന കുട്ടികളെ കണ്ടെത്താനായില്ല.`);
      setTimeout(() => setFeedback(null), 3500);
      return;
    }

    const defaultSubs = getClassSubjectNames(selectedClass);

    const importedEntries: StudentResultEntry[] = matchingWorkspaceStudents.map((st, idx) => {
      const marksMap: Record<string, number | null> = {};
      defaultSubs.forEach(sub => {
        marksMap[sub] = null;
      });

      const initialEval = calculateStudentOverallResult(marksMap, examSettings, undefined, undefined, selectedClass, examTerm);

      return {
        studentId: st.id || `st_${st.admissionNumber || idx}`,
        admissionNumber: st.admissionNumber || String(idx + 101),
        rollNo: st.rollNo || st.rollNumber || "",
        name: st.name || `Student ${idx + 1}`,
        classLevel: selectedClass,
        division: normalizeDiv(st.division),
        gender: normalizeGenderValue(st.gender),
        dob: st.dob || "",
        fatherName: st.fatherName || "",
        phone: st.phone || "",
        aadhaar: st.aadhaar || "",
        samasthaId: st.samasthaId || "",
        accessPin: deriveStudentPin(st, propStudentPinSource || examSettings.studentPinSource || "dob"),
        subjectMarks: marksMap,
        totalMarks: initialEval.totalMarks,
        maxTotalMarks: initialEval.maxTotalMarks,
        percentage: initialEval.percentage,
        overallResult: initialEval.overallResult,
        failedSubjects: initialEval.failedSubjects,
        grade: initialEval.gradeMalayalam,
        status: "published",
        updatedAt: new Date().toISOString()
      };
    });

    const updated = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: importedEntries
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updated);
    saveLocalMadrasaResults(updated);
    setFeedback(`✓ ${matchingWorkspaceStudents.length} വിദ്യാർത്ഥികളെ ${selectedClass} റിസൾട്ട് ഷീറ്റിലേക്ക് ചേർത്തു!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Automatically reconcile Results with Central Hub Master Students (atomic Class/Division moves preserve marks, tombstones cascade)
  useEffect(() => {
    const tombstones = propDeletedStudentIds || getDeletedTombstones();
    const hasMaster = Array.isArray(workspaceStudents) && workspaceStudents.length > 0;
    if (!hasMaster && tombstones.length === 0) return;

    const pinSource = propStudentPinSource || examSettings.studentPinSource || "dob";
    const { nextClasses, changed } = reconcileResultsWithMasterStudents(
      resultsData.classes || {},
      workspaceStudents || [],
      tombstones,
      pinSource,
      getClassSubjectNames,
      (marksMap) => calculateStudentOverallResult(marksMap, examSettings, undefined, undefined, undefined, examTerm)
    );

    if (changed) {
      const nextData: MadrasaExamResult = {
        ...resultsData,
        classes: nextClasses,
        updatedAt: new Date().toISOString()
      };
      setResultsData(nextData);
      saveLocalMadrasaResults(nextData);
    }
  }, [workspaceStudents, propDeletedStudentIds, examSettings.studentPinSource, propStudentPinSource]);

  // Recalculate whole class when settings or examTerm change
  const applySettingsToResults = (newSettings: ExamResultSettings, overrideTerm?: ExamTermType) => {
    const activeTerm = overrideTerm || examTerm;
    setExamSettings(newSettings);
    const pinSource = newSettings.studentPinSource || propStudentPinSource || "dob";

    const updatedClasses: Record<string, StudentResultEntry[]> = {};
    Object.keys(resultsData.classes).forEach(cls => {
      const students = resultsData.classes[cls] || [];
      const recalculated = students.map(st => {
        const wsMatch = Array.isArray(workspaceStudents)
          ? workspaceStudents.find(
              w =>
                (w.admissionNumber && String(w.admissionNumber).trim() === String(st.admissionNumber).trim()) ||
                w.id === st.studentId
            )
          : undefined;
        const mergedDob = st.dob || wsMatch?.dob || "";
        const mergedAadhaar = st.aadhaar || wsMatch?.aadhaar || "";
        const mergedCustomPin = st.customPin || (wsMatch as any)?.customPin || "";
        const computedPin = deriveStudentPin(
          { aadhaar: mergedAadhaar, dob: mergedDob, admissionNumber: st.admissionNumber, accessPin: st.accessPin, customPin: mergedCustomPin },
          pinSource
        );
        const stats = calculateStudentOverallResult(st.subjectMarks || {}, newSettings, st.maxMarks, st.absentSubjects, cls, activeTerm);
        return {
          ...st,
          dob: mergedDob,
          aadhaar: mergedAadhaar,
          customPin: mergedCustomPin,
          accessPin: computedPin,
          totalMarks: stats.totalMarks,
          maxTotalMarks: stats.maxTotalMarks,
          percentage: stats.percentage,
          overallResult: stats.overallResult,
          failedSubjects: stats.failedSubjects,
          grade: stats.gradeMalayalam,
          updatedAt: new Date().toISOString()
        };
      });
      updatedClasses[cls] = newSettings.showRank ? assignClassRanks(recalculated) : recalculated;
    });

    const updatedData: MadrasaExamResult = {
      ...resultsData,
      term: activeTerm,
      settings: newSettings,
      classes: updatedClasses,
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback("✓ പരീക്ഷാ ക്രമീകരണങ്ങൾ അപ്ഡേറ്റ് ചെയ്യുകയും എല്ലാ മാർക്കുകളും പുനർനിർണ്ണയിക്കുകയും ചെയ്തു!");
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleExamTermChange = (nextTerm: ExamTermType) => {
    // 1. Snapshot current term's data so it is 100% safely preserved
    const currentTerm = examTerm;
    const currentByTerm = { ...(resultsData.resultsByTerm || {}) };
    currentByTerm[currentTerm] = {
      examTitle: examTitle,
      classes: resultsData.classes,
      classSubmissions: resultsData.classSubmissions,
      updatedAt: new Date().toISOString()
    };

    // 2. Fetch or initialize target term's isolated snapshot
    const targetSnapshot = currentByTerm[nextTerm];
    const targetClasses = targetSnapshot?.classes || {};
    const targetSubmissions = targetSnapshot?.classSubmissions || {};
    const targetTitle = targetSnapshot?.examTitle || (
      nextTerm === "quarterly" ? "പാദവാർഷിക പരീക്ഷാ ഫലം" :
      nextTerm === "half_yearly" ? "അർദ്ധവാർഷിക പരീക്ഷാ ഫലം" :
      nextTerm === "annual" ? "വാർഷിക പൊതുപരീക്ഷാ ഫലം" : "മോഡൽ പരീക്ഷാ ഫലം"
    );

    setExamTerm(nextTerm);
    setExamTitle(targetTitle);

    const updatedData: MadrasaExamResult = {
      ...resultsData,
      term: nextTerm,
      examTitle: targetTitle,
      classes: targetClasses,
      classSubmissions: targetSubmissions,
      resultsByTerm: currentByTerm,
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    dispatchHubSyncEvent("result_manager", "results_updated");
    setFeedback(`✓ ${getExamTermLabelMl(nextTerm)} ഡാറ്റയിലേക്ക് മാറി. മുൻ ടേമുകളിലെ മാർക്കുകൾ സുരക്ഷിതമാണ്!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const openTermTransferModal = (src?: ExamTermType, tgt?: ExamTermType) => {
    const s = src || examTerm;
    const defaultTgt: ExamTermType = tgt && tgt !== s
      ? tgt
      : propActiveExamTerm && propActiveExamTerm !== s
      ? propActiveExamTerm
      : s === "quarterly"
      ? "half_yearly"
      : "quarterly";
    setTransferSourceTerm(s);
    setTransferTargetTerm(defaultTgt);
    setTransferScope("class");
    setTransferMode("move");
    setIsTermTransferModalOpen(true);
  };

  const executeTermTransfer = () => {
    if (transferSourceTerm === transferTargetTerm) {
      setFeedback("⚠️ വ്യത്യസ്തമായ സോഴ്‌സും ടാർഗെറ്റ് ടേമും തിരഞ്ഞെടുക്കുക.");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    const nowIso = new Date().toISOString();
    const currentByTerm = { ...(resultsData.resultsByTerm || {}) };
    currentByTerm[examTerm] = {
      examTitle,
      classes: resultsData.classes,
      classSubmissions: resultsData.classSubmissions,
      updatedAt: nowIso,
    };

    const srcSnap = currentByTerm[transferSourceTerm] || {
      examTitle: `${getExamTermLabelMl(transferSourceTerm)} ഫലം`,
      classes: {},
      classSubmissions: {},
    };
    const tgtSnap = currentByTerm[transferTargetTerm] || {
      examTitle: `${getExamTermLabelMl(transferTargetTerm)} ഫലം`,
      classes: {},
      classSubmissions: {},
    };

    const classKeysToProcess =
      transferScope === "all"
        ? Object.keys(srcSnap.classes || {})
        : [selectedClass];

    let transferredCount = 0;
    const nextSrcClasses = { ...(srcSnap.classes || {}) };
    const nextTgtClasses = { ...(tgtSnap.classes || {}) };

    classKeysToProcess.forEach((clsKey) => {
      const srcList = Array.isArray(nextSrcClasses[clsKey]) ? [...nextSrcClasses[clsKey]] : [];
      const filledSrc = srcList.filter(
        (st) =>
          (st.absentSubjects && st.absentSubjects.length > 0) ||
          Object.values(st.subjectMarks || {}).some((v) => v !== null && v !== undefined)
      );
      if (filledSrc.length === 0) return;

      const tgtList = Array.isArray(nextTgtClasses[clsKey]) ? [...nextTgtClasses[clsKey]] : [];
      const tgtMap = new Map<string, StudentResultEntry>(tgtList.map((e) => [e.studentId, e]));

      filledSrc.forEach((srcEntry) => {
        const evalStats = calculateStudentOverallResult(
          srcEntry.subjectMarks || {},
          examSettings,
          srcEntry.maxMarks,
          srcEntry.absentSubjects,
          clsKey,
          transferTargetTerm
        );
        tgtMap.set(srcEntry.studentId, {
          ...srcEntry,
          totalMarks: evalStats.totalMarks,
          maxTotalMarks: evalStats.maxTotalMarks,
          percentage: evalStats.percentage,
          overallResult: evalStats.overallResult,
          failedSubjects: evalStats.failedSubjects,
          grade: evalStats.gradeMalayalam,
          updatedAt: nowIso,
        });
        transferredCount += 1;
      });

      nextTgtClasses[clsKey] = Array.from(tgtMap.values());

      if (transferMode === "move") {
        const movedIds = new Set(filledSrc.map((e) => e.studentId));
        nextSrcClasses[clsKey] = srcList
          .filter((e) => !movedIds.has(e.studentId) || e.status === "withheld")
          .map((e) =>
            movedIds.has(e.studentId)
              ? {
                  ...e,
                  subjectMarks: {},
                  subjectSubMarks: undefined,
                  subjectComponentMarks: undefined,
                  absentSubjects: [],
                  totalMarks: 0,
                  percentage: 0,
                  overallResult: "pending" as const,
                  failedSubjects: [],
                  updatedAt: nowIso,
                }
              : e
          );
      }
    });

    if (transferredCount === 0) {
      setFeedback("⚠️ തിരഞ്ഞെടുത്ത ടേമിൽ മാറ്റാൻ മാർക്കുകളൊന്നും കണ്ടെത്തിയില്ല.");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    currentByTerm[transferSourceTerm] = {
      ...srcSnap,
      classes: nextSrcClasses,
      updatedAt: nowIso,
    };
    const tgtTitle =
      tgtSnap.examTitle ||
      `${getExamTermLabelMl(transferTargetTerm)} ഫലം ${academicYear ? academicYear.split("-")[1] || "" : "2026"}`.trim();
    currentByTerm[transferTargetTerm] = {
      ...tgtSnap,
      examTitle: tgtTitle,
      classes: nextTgtClasses,
      updatedAt: nowIso,
    };

    const updatedData: MadrasaExamResult = {
      ...resultsData,
      term: transferTargetTerm,
      examTitle: tgtTitle,
      classes: nextTgtClasses,
      classSubmissions: tgtSnap.classSubmissions || {},
      resultsByTerm: currentByTerm,
      updatedAt: nowIso,
    };

    setExamTerm(transferTargetTerm);
    setExamTitle(tgtTitle);
    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    dispatchHubSyncEvent("result_manager", "results_updated");
    setIsTermTransferModalOpen(false);
    setFeedback(
      `✓ ${transferredCount} കുട്ടികളുടെ മാർക്കുകൾ ${getExamTermLabelMl(transferSourceTerm)}-ൽ നിന്ന് ${getExamTermLabelMl(transferTargetTerm)}-ലേക്ക് വിജയകരമായി ${transferMode === "move" ? "മാറ്റി" : "കോപ്പി ചെയ്തു"}!`
    );
    setTimeout(() => setFeedback(null), 4500);
  };

  // Update individual student Custom PIN & sync back to Central Hub
  const handleStudentCustomPinChange = (studentId: string, newCustomPin: string) => {
    const pinTrimmed = newCustomPin.trim();
    const pinSource = propStudentPinSource || examSettings.studentPinSource || "dob";
    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      const nextPin = pinTrimmed || deriveStudentPin({ ...st, customPin: "" }, pinSource);
      return {
        ...st,
        customPin: pinTrimmed,
        accessPin: nextPin,
        updatedAt: new Date().toISOString()
      };
    });
    const updatedData: MadrasaExamResult = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };
    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);

    const wsTarget = Array.isArray(workspaceStudents)
      ? workspaceStudents.find((w) => w.id === studentId)
      : undefined;
    if (wsTarget && onUpsertStudents) {
      onUpsertStudents([
        {
          ...wsTarget,
          customPin: pinTrimmed,
          accessPin: pinTrimmed || deriveStudentPin({ ...wsTarget, customPin: "" }, pinSource),
          updatedAt: new Date().toISOString(),
        },
      ]);
    }
  };

  // Generate random 4-digit custom PINs for students in active class & division
  const handleGenerateRandomCustomPins = () => {
    const updatedList = currentClassStudents.map((st, idx) => {
      if (!isInActiveDivision(st)) return st;
      const randPin = String(1000 + ((parseInt(st.admissionNumber.replace(/\D/g, ""), 10) || (idx + 1)) * 73 + Math.floor(Math.random() * 8999)) % 9000);
      return {
        ...st,
        customPin: randPin,
        accessPin: randPin,
        updatedAt: new Date().toISOString()
      };
    });
    const updatedData: MadrasaExamResult = {
      ...resultsData,
      settings: {
        ...examSettings,
        publicAccessMode: "student_pin",
        securityMode: "student_pin",
        studentPinSource: "custom_pin"
      },
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };
    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback(`✓ ${activeScopeLabel}-ലെ ${activeDivisionStudents.length} കുട്ടികൾക്കും 4-അക്ക കസ്റ്റം PIN ജനറേറ്റ് ചെയ്തു!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Clear custom PINs in active class & division to revert to automatic rule (Aadhaar/DOB/AdmNo)
  const handleClearCustomPinsInClass = () => {
    const currentSrc = propStudentPinSource || examSettings.studentPinSource || "dob";
    const pinSource = currentSrc === "custom_pin" ? "dob" : currentSrc;
    const updatedList = currentClassStudents.map(st => {
      if (!isInActiveDivision(st)) return st;
      const autoPin = deriveStudentPin({ ...st, customPin: "" }, pinSource);
      return {
        ...st,
        customPin: "",
        accessPin: autoPin,
        updatedAt: new Date().toISOString()
      };
    });
    const updatedData: MadrasaExamResult = {
      ...resultsData,
      settings: {
        ...examSettings,
        studentPinSource: pinSource
      },
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };
    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback(`✓ ${activeScopeLabel}-ൽ കസ്റ്റം PIN ഒഴിവാക്കി ഓട്ടോമാറ്റിക് PIN സംവിധാനത്തിലേക്ക് മാറ്റി!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Handle Mark Change
  const handleMarkChange = (studentId: string, subject: string, valStr: string) => {
    const { maxMark } = getSubjectMarkRules(subject, examSettings, undefined, selectedClass, examTerm);
    const isBlank = valStr.trim() === "";
    const val = isBlank ? null : Math.min(maxMark, Math.max(0, parseInt(valStr, 10) || 0));

    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      // Entering or clearing a mark removes this subject from absent list
      const updatedAbsents = (st.absentSubjects || []).filter(s => s !== subject);
      const updatedMarks = {
        ...st.subjectMarks,
        [subject]: val
      };
      const stats = calculateStudentOverallResult(updatedMarks, examSettings, st.maxMarks, updatedAbsents, st.classLevel || selectedClass, examTerm);
      return {
        ...st,
        subjectMarks: updatedMarks,
        absentSubjects: updatedAbsents,
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        overallResult: stats.overallResult,
        failedSubjects: stats.failedSubjects,
        grade: stats.gradeMalayalam,
        updatedAt: new Date().toISOString()
      };
    });

    const rankedList = examSettings.showRank ? assignClassRanks(updatedList) : updatedList;

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: rankedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Spreadsheet-style vertical keyboard navigation (Enter / ArrowDown / ArrowUp) inside Grid mark entry
  const handleGridMarkKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colKey: string
  ) => {
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const delta = e.key === "ArrowUp" ? -1 : 1;
    const totalRows = filteredStudents.length;
    let nextRow = rowIdx + delta;
    while (nextRow >= 0 && nextRow < totalRows) {
      const selector = `input[data-grid-row="${nextRow}"][data-grid-col="${colKey}"]:not(:disabled)`;
      const target = document.querySelector<HTMLInputElement>(selector);
      if (target) {
        target.focus();
        target.select?.();
        target.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
      nextRow += delta;
    }
  };

  // Handle Multi-Component Mark Change (TE + CE + Practical + Sub-paper -> sums to subjectMarks)
  const handleComponentMarkChange = (
    studentId: string,
    subject: string,
    component: SubjectAssessmentComponent,
    valStr: string,
    components: SubjectAssessmentComponent[]
  ) => {
    const isBlank = valStr.trim() === "";
    const parsedVal = isBlank ? null : Math.min(component.max, Math.max(0, parseInt(valStr, 10) || 0));

    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      const updatedAbsents = (st.absentSubjects || []).filter(s => s !== subject);

      const nextCompMap: Record<string, number | null> = {};
      components.forEach((c, idx) => {
        if (c.id === component.id) {
          nextCompMap[c.id] = parsedVal;
        } else {
          nextCompMap[c.id] = getStudentComponentMarkValue(st, subject, c, idx);
        }
      });

      const hasAnyPart = components.some(c => typeof nextCompMap[c.id] === "number");
      const summedTotal = hasAnyPart
        ? components.reduce((sum, c) => sum + (typeof nextCompMap[c.id] === "number" ? (nextCompMap[c.id] as number) : 0), 0)
        : null;

      const updatedComponentMarks = {
        ...(st.subjectComponentMarks || {}),
        [subject]: nextCompMap
      };

      const updatedSubMarks = { ...(st.subjectSubMarks || {}) };
      if (components.length === 2) {
        updatedSubMarks[subject] = {
          main: nextCompMap[components[0].id] ?? null,
          sub: nextCompMap[components[1].id] ?? null,
        };
      }

      const updatedMarks = {
        ...st.subjectMarks,
        [subject]: summedTotal
      };
      const stats = calculateStudentOverallResult(updatedMarks, examSettings, st.maxMarks, updatedAbsents, st.classLevel || selectedClass, examTerm);
      return {
        ...st,
        subjectMarks: updatedMarks,
        subjectSubMarks: updatedSubMarks,
        subjectComponentMarks: updatedComponentMarks,
        absentSubjects: updatedAbsents,
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        overallResult: stats.overallResult,
        failedSubjects: stats.failedSubjects,
        grade: stats.gradeMalayalam,
        updatedAt: new Date().toISOString()
      };
    });

    const rankedList = examSettings.showRank ? assignClassRanks(updatedList) : updatedList;
    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: rankedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Handle Toggle Absent for a specific subject
  const handleToggleAbsent = (studentId: string, subject: string) => {
    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      const currentAbsents = st.absentSubjects || [];
      const isCurrentlyAbsent = currentAbsents.includes(subject);

      let nextAbsents: string[];
      let nextMark: number | null = st.subjectMarks?.[subject] ?? null;

      if (isCurrentlyAbsent) {
        // Toggle OFF absent: remove from absentSubjects list
        nextAbsents = currentAbsents.filter(s => s !== subject);
        nextMark = null; // Blank, ready for mark entry
      } else {
        // Toggle ON absent: add to absentSubjects list
        nextAbsents = [...currentAbsents, subject];
        nextMark = null;
      }

      const updatedMarks = {
        ...st.subjectMarks,
        [subject]: nextMark
      };
      const stats = calculateStudentOverallResult(updatedMarks, examSettings, st.maxMarks, nextAbsents, st.classLevel || selectedClass, examTerm);
      return {
        ...st,
        subjectMarks: updatedMarks,
        absentSubjects: nextAbsents,
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        overallResult: stats.overallResult,
        failedSubjects: stats.failedSubjects,
        grade: stats.gradeMalayalam,
        updatedAt: new Date().toISOString()
      };
    });

    const rankedList = examSettings.showRank ? assignClassRanks(updatedList) : updatedList;
    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: rankedList
      },
      updatedAt: new Date().toISOString()
    };
    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Handle Attendance Change (Days Present and Working Days)
  const handleAttendanceChange = (studentId: string, val: string) => {
    const classTotalDays = examSettings.classWorkingDays?.[selectedClass] || examSettings.defaultWorkingDays || 180;
    const numVal = parseInt(val, 10);
    const isValidNumber = !isNaN(numVal) && numVal >= 0;

    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      return {
        ...st,
        daysPresent: isValidNumber ? numVal : undefined,
        totalWorkingDays: classTotalDays,
        attendance: isValidNumber ? `${numVal} / ${classTotalDays}` : val,
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Handle Class-specific Total Working Days Change
  const handleClassWorkingDaysChange = (totalDays: number) => {
    const updatedSettings = {
      ...examSettings,
      classWorkingDays: {
        ...(examSettings.classWorkingDays || {}),
        [selectedClass]: totalDays
      }
    };
    applySettingsToResults(updatedSettings);
    setFeedback(`✓ ${selectedClass}-ലെ ആകെ പ്രവർത്തി ദിനങ്ങൾ ${totalDays} ആയി നിശ്ചയിച്ചു.`);
    setTimeout(() => setFeedback(null), 3000);
  };

  // Bulk Full Attendance for all students in active class & division
  const handleBulkFullAttendance = () => {
    const classTotalDays = examSettings.classWorkingDays?.[selectedClass] || examSettings.defaultWorkingDays || 180;
    const updatedList = currentClassStudents.map(st => {
      if (!isInActiveDivision(st)) return st;
      return {
        ...st,
        daysPresent: classTotalDays,
        totalWorkingDays: classTotalDays,
        attendance: `${classTotalDays} / ${classTotalDays}`,
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback(`✓ ${activeScopeLabel}-ലെ ${activeDivisionStudents.length} കുട്ടികൾക്കും മുഴുവൻ ഹാജർ (${classTotalDays}/${classTotalDays} ദിനം) നൽകി!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Handle Direct Pass/Fail for a Subject
  const handleDirectPassFailChange = (studentId: string, subject: string, status: "pass" | "fail" | "absent") => {
    const { passMark } = getSubjectMarkRules(subject, examSettings, undefined, selectedClass, examTerm);
    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      const updatedPassStatus = {
        ...(st.subjectPassStatus || {}),
        [subject]: status
      };

      const simulatedMark = status === "pass" ? passMark : (status === "fail" ? Math.max(0, passMark - 2) : null);
      const updatedMarks = {
        ...st.subjectMarks,
        [subject]: simulatedMark
      };

      const allSubjectsPass = Object.keys(updatedPassStatus).every(sub => updatedPassStatus[sub] === "pass");
      const hasAnyFail = Object.values(updatedPassStatus).some(s => s === "fail" || s === "absent");
      const stats = calculateStudentOverallResult(updatedMarks, examSettings, st.maxMarks, st.absentSubjects, st.classLevel || selectedClass, examTerm);

      return {
        ...st,
        subjectMarks: updatedMarks,
        subjectPassStatus: updatedPassStatus,
        overallResult: (hasAnyFail ? "failed" : (allSubjectsPass ? "passed" : stats.overallResult)) as "passed" | "failed",
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        grade: hasAnyFail ? "തോറ്റു (F)" : "വിജയിച്ചു",
        updatedAt: new Date().toISOString()
      };
    });

    const rankedList = examSettings.showRank ? assignClassRanks(updatedList) : updatedList;
    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: rankedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Handle Direct Grade for a Subject
  const handleDirectGradeChange = (studentId: string, subject: string, grade: string) => {
    const { maxMark, passMark } = getSubjectMarkRules(subject, examSettings, undefined, selectedClass, examTerm);
    
    let simulatedMark: number | null = null;
    if (grade === "A+") simulatedMark = Math.round(maxMark * 0.95);
    else if (grade === "A") simulatedMark = Math.round(maxMark * 0.85);
    else if (grade === "B") simulatedMark = Math.round(maxMark * 0.70);
    else if (grade === "C") simulatedMark = Math.round(maxMark * 0.55);
    else if (grade === "D") simulatedMark = passMark;
    else if (grade === "F") simulatedMark = Math.max(0, passMark - 3);

    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      const updatedGrades = {
        ...(st.subjectGrades || {}),
        [subject]: grade
      };

      const updatedMarks = {
        ...st.subjectMarks,
        [subject]: simulatedMark
      };

      const hasFail = Object.values(updatedGrades).some(g => g === "F" || g === "Absent");
      const stats = calculateStudentOverallResult(updatedMarks, examSettings, st.maxMarks, st.absentSubjects, st.classLevel || selectedClass, examTerm);

      return {
        ...st,
        subjectMarks: updatedMarks,
        subjectGrades: updatedGrades,
        overallResult: (hasFail ? "failed" : "passed") as "passed" | "failed",
        grade: stats.gradeMalayalam,
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        updatedAt: new Date().toISOString()
      };
    });

    const rankedList = examSettings.showRank ? assignClassRanks(updatedList) : updatedList;
    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: rankedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Toggle overall pass / fail directly
  const handleToggleOverallPassFail = (studentId: string) => {
    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== studentId) return st;
      const currentPassed = st.overallResult === "passed";
      const nextResult: "passed" | "failed" = currentPassed ? "failed" : "passed";

      const updatedPassStatus: Record<string, "pass" | "fail" | "absent"> = {};
      const updatedMarks: Record<string, number | null> = {};

      currentSubjects.forEach(sub => {
        const { passMark } = getSubjectMarkRules(sub, examSettings, undefined, st.classLevel || selectedClass, examTerm);
        updatedPassStatus[sub] = nextResult === "passed" ? "pass" : "fail";
        updatedMarks[sub] = nextResult === "passed" ? passMark : Math.max(0, passMark - 2);
      });

      return {
        ...st,
        overallResult: nextResult,
        subjectPassStatus: updatedPassStatus,
        subjectMarks: updatedMarks,
        grade: nextResult === "passed" ? "വിജയിച്ചു" : "തോറ്റു",
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
  };

  // Bulk All Pass (for Pass/Fail only mode, scoped to active division)
  const handleBulkAllPass = () => {
    if (activeDivisionStudents.length === 0) return;

    const updatedList = currentClassStudents.map(st => {
      if (!isInActiveDivision(st)) return st;
      const passMap: Record<string, "pass" | "fail" | "absent"> = {};
      const marksMap: Record<string, number | null> = {};

      currentSubjects.forEach(sub => {
        const { passMark } = getSubjectMarkRules(sub, examSettings, undefined, st.classLevel || selectedClass, examTerm);
        passMap[sub] = "pass";
        marksMap[sub] = passMark;
      });

      const stats = calculateStudentOverallResult(marksMap, examSettings, st.maxMarks, st.absentSubjects, st.classLevel || selectedClass, examTerm);

      return {
        ...st,
        subjectPassStatus: passMap,
        subjectMarks: marksMap,
        overallResult: "passed" as const,
        grade: "വിജയിച്ചു (Passed)",
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback(`✓ ${activeScopeLabel}-ലെ ${activeDivisionStudents.length} വിദ്യാർത്ഥികളെയും ഒറ്റയടിക്ക് പാസ്സാക്കി (All Passed)!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Bulk All Grade (for Grades only mode, scoped to active division)
  const handleBulkAllGrade = (presetGrade: string) => {
    if (activeDivisionStudents.length === 0) return;

    const updatedList = currentClassStudents.map(st => {
      if (!isInActiveDivision(st)) return st;
      const gradesMap: Record<string, string> = {};
      const marksMap: Record<string, number | null> = {};

      currentSubjects.forEach(sub => {
        const { maxMark, passMark } = getSubjectMarkRules(sub, examSettings, undefined, st.classLevel || selectedClass, examTerm);
        gradesMap[sub] = presetGrade;

        let mark = passMark;
        if (presetGrade === "A+") mark = Math.round(maxMark * 0.95);
        else if (presetGrade === "A") mark = Math.round(maxMark * 0.85);
        else if (presetGrade === "B") mark = Math.round(maxMark * 0.70);
        else if (presetGrade === "C") mark = Math.round(maxMark * 0.55);

        marksMap[sub] = mark;
      });

      const stats = calculateStudentOverallResult(marksMap, examSettings, st.maxMarks, st.absentSubjects, st.classLevel || selectedClass, examTerm);

      return {
        ...st,
        subjectGrades: gradesMap,
        subjectMarks: marksMap,
        overallResult: "passed" as const,
        grade: presetGrade,
        totalMarks: stats.totalMarks,
        maxTotalMarks: stats.maxTotalMarks,
        percentage: stats.percentage,
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback(`✓ ${activeScopeLabel}-ലെ ${activeDivisionStudents.length} കുട്ടികൾക്കും "${presetGrade}" ഗ്രേഡ് നൽകി!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Add Custom Subject Column
  const handleAddCustomSubject = () => {
    if (!newSubjectName.trim()) return;
    const subName = newSubjectName.trim();

    const updatedList = currentClassStudents.map(st => ({
      ...st,
      subjectMarks: {
        ...st.subjectMarks,
        [subName]: st.subjectMarks[subName] ?? null
      }
    }));

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setNewSubjectName("");
    setShowAddSubjectInput(false);
    setFeedback(`✓ "${subName}" എന്ന പുതിയ കോളം ചേർത്തു!`);
    setTimeout(() => setFeedback(null), 3000);
  };

  // Single Student Toggle Withhold
  const handleConfirmSingleWithhold = (reason: string) => {
    if (!withholdModalStudent) return;
    
    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== withholdModalStudent.studentId) return st;
      return {
        ...st,
        status: "withheld" as const,
        withheldReason: reason.trim() || "ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)",
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setWithholdModalStudent(null);
    setFeedback(`✓ "${withholdModalStudent.name}" ന്റെ റിസൾട്ട് തടഞ്ഞുവെച്ചു (Withheld).`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Release Withhold (Publish)
  const handleReleaseWithhold = (student: StudentResultEntry) => {
    const updatedList = currentClassStudents.map(st => {
      if (st.studentId !== student.studentId) return st;
      return {
        ...st,
        status: "published" as const,
        withheldReason: undefined,
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setFeedback(`✓ "${student.name}" ന്റെ റിസൾട്ട് പബ്ലിഷ് ചെയ്തു (Released).`);
    setTimeout(() => setFeedback(null), 3500);
  };

  // Bulk Actions (scoped strictly to currently visible/filtered students in active division)
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedStudentIds(filteredStudents.map(s => s.studentId));
    } else {
      setSelectedStudentIds([]);
    }
  };

  const handleToggleSelectStudent = (id: string) => {
    setSelectedStudentIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Bulk Withhold Execution
  const handleExecuteBulkWithhold = (reason: string) => {
    if (selectedStudentIds.length === 0) return;

    const updatedList = currentClassStudents.map(st => {
      if (!selectedStudentIds.includes(st.studentId)) return st;
      return {
        ...st,
        status: "withheld" as const,
        withheldReason: reason.trim() || "ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)",
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setBulkWithholdModalOpen(false);
    setSelectedStudentIds([]);
    setFeedback(`✓ ${selectedStudentIds.length} വിദ്യാർത്ഥികളുടെ റിസൾട്ട് വിജയകരമായി തടഞ്ഞുവെച്ചു (Withheld)!`);
    setTimeout(() => setFeedback(null), 4000);
  };

  // Bulk Release / Publish
  const handleExecuteBulkRelease = () => {
    if (selectedStudentIds.length === 0) return;

    const updatedList = currentClassStudents.map(st => {
      if (!selectedStudentIds.includes(st.studentId)) return st;
      return {
        ...st,
        status: "published" as const,
        withheldReason: undefined,
        updatedAt: new Date().toISOString()
      };
    });

    const updatedData = {
      ...resultsData,
      classes: {
        ...resultsData.classes,
        [selectedClass]: updatedList
      },
      updatedAt: new Date().toISOString()
    };

    setResultsData(updatedData);
    saveLocalMadrasaResults(updatedData);
    setSelectedStudentIds([]);
    setFeedback(`✓ ${selectedStudentIds.length} വിദ്യാർത്ഥികളുടെ റിസൾട്ട് പബ്ലിഷ് ചെയ്തു!`);
    setTimeout(() => setFeedback(null), 4000);
  };

  // Bulk Exclude
  const handleExecuteBulkExclude = () => {
    if (selectedStudentIds.length === 0) return;
    setConfirmDialog({
      title: "വിദ്യാർത്ഥികളെ ഒഴിവാക്കണോ?",
      message: `തിരഞ്ഞെടുത്ത ${selectedStudentIds.length} കുട്ടികളെ റിസൾട്ട് ലിസ്റ്റിൽ നിന്ന് ഒഴിവാക്കണോ?`,
      confirmText: "ഒഴിവാക്കുക",
      type: "danger",
      icon: "trash",
      onConfirm: () => {
        setConfirmDialog(null);
        const updatedList = currentClassStudents.filter(st => !selectedStudentIds.includes(st.studentId));
        const updatedData = {
          ...resultsData,
          classes: {
            ...resultsData.classes,
            [selectedClass]: updatedList
          },
          updatedAt: new Date().toISOString()
        };
        setResultsData(updatedData);
        saveLocalMadrasaResults(updatedData);
        setSelectedStudentIds([]);
        setFeedback(`✓ ${selectedStudentIds.length} കുട്ടികളെ ലിസ്റ്റിൽ നിന്ന് ഒഴിവാക്കി.`);
        setTimeout(() => setFeedback(null), 3500);
      }
    });
  };

  // Save to Remote Firebase Firestore
  const executePublishToCloud = async (): Promise<boolean> => {
    setIsSaving(true);
    setFeedback(null);

    const nowIso = new Date().toISOString();
    const nextSettings: ExamResultSettings = {
      ...examSettings,
      publishedTerms: {
        ...(examSettings.publishedTerms || {}),
        [examTerm]: true,
      },
    };
    const nextByTerm = { ...(resultsData.resultsByTerm || {}) };
    nextByTerm[examTerm] = {
      ...(nextByTerm[examTerm] || { examTitle, classes: resultsData.classes || {}, classSubmissions: resultsData.classSubmissions || {} }),
      examTitle,
      classes: resultsData.classes || {},
      classSubmissions: resultsData.classSubmissions || {},
      isPublishedToParents: true,
      publishedAt: nowIso,
      updatedAt: nowIso,
    };

    const payload: MadrasaExamResult = {
      ...resultsData,
      examTitle,
      academicYear,
      term: examTerm,
      settings: nextSettings,
      resultsByTerm: nextByTerm,
      madrasaName,
      regNo: madrasaRegNo,
      place: madrasaPlace,
      phone: madrasaPhone,
      isPubliclyPublished: true,
      publishedAt: nowIso,
      updatedAt: nowIso
    };

    setExamSettings(nextSettings);
    setResultsData(payload);
    saveLocalMadrasaResults(payload);
    dispatchHubSyncEvent("result_manager", "results_updated");

    // Check network availability before claiming cloud publish
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setResultPendingSyncFlag(true);
      setHasPendingChanges(true);
      setIsSaving(false);
      setFeedback("⏳ ഓഫ്‌ലൈൻ ആണ് — റിസൾട്ടുകൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി.");
      setTimeout(() => setFeedback(null), 4500);
      return false;
    }

    // Zero-server mode: Firestore is the sole cloud store for published results
    try {
      const nowCached = Date.now();
      sessionStorage.setItem(`result_cache_${madrasaId}`, JSON.stringify(payload));
      localStorage.setItem(
        `lresult_cache_${madrasaId}`,
        JSON.stringify({ cachedAt: nowCached, docId: madrasaId, data: payload })
      );
      if (activeTimetableId) {
        sessionStorage.setItem(`result_cache_${madrasaId}_${activeTimetableId}`, JSON.stringify(payload));
        localStorage.setItem(
          `lresult_cache_${madrasaId}_${activeTimetableId}`,
          JSON.stringify({ cachedAt: nowCached, docId: madrasaId, data: payload })
        );
      }
    } catch {}

    // 2. Deduplicate Firestore writes
    const contentFingerprint = JSON.stringify({
      classes: payload.classes,
      resultsByTerm: payload.resultsByTerm,
      settings: payload.settings,
      examTitle: payload.examTitle,
      term: payload.term,
      madrasaName: payload.madrasaName,
      isPubliclyPublished: payload.isPubliclyPublished,
    });
    const contentDigest = computeFastDigest(contentFingerprint);
    const fsHashKey = `last_published_result_fs_fp_${madrasaId}`;
    const fsOkKey = `last_published_result_fs_ok_${madrasaId}`;

    try {
      const fsAlreadyMatches =
        localStorage.getItem(fsHashKey) === contentDigest && localStorage.getItem(fsOkKey) === "1";
      if (fsAlreadyMatches) {
        lastSavedResultFpRef.current = contentFingerprint;
        setHasPendingChanges(false);
        setResultPendingSyncFlag(false);
        setFeedback("✅ റിസൾട്ടുകൾ ക്ലൗഡിൽ ഇതിനകം സുരക്ഷിതമായി സേവ് ആണ്!");
        setTimeout(() => setFeedback(null), 4000);
        setIsSaving(false);
        return true;
      }
    } catch {}

    if (isFirestoreWritesPaused()) {
      setResultPendingSyncFlag(true);
      setHasPendingChanges(true);
      setFeedback("⏳ റിസൾട്ടുകൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി.");
      setTimeout(() => setFeedback(null), 4500);
      setIsSaving(false);
      return false;
    }

    try {
      const docRef = doc(db, "madrasa_results", madrasaId);
      const currentUid = auth?.currentUser?.uid || null;
      const firestorePayload: any = currentUid
        ? { ...payload, ownerUid: currentUid }
        : payload;

      const payloadBytes = measureUtf8ByteLength(firestorePayload);

      const isLarge = payloadBytes > 25_000 && Boolean(currentUid);

      if (isLarge && currentUid) {
        const allClassKeys = new Set<string>(Object.keys(payload.classes || {}));
        Object.values(payload.resultsByTerm || {}).forEach((tVal: any) => {
          Object.keys(tVal?.classes || {}).forEach((ck) => allClassKeys.add(ck));
        });

        const slimClasses: Record<string, any[]> = {};
        const classStudentCounts: Record<string, number> = {};
        Object.entries(payload.classes || {}).forEach(([ck, list]) => {
          slimClasses[ck] = [];
          const count = Array.isArray(list) ? list.length : 0;
          if (count > 0) classStudentCounts[ck] = count;
        });

        const slimResultsByTerm: Record<string, any> = {};
        const termClassCounts: Record<string, Record<string, number>> = {};
        Object.entries(payload.resultsByTerm || {}).forEach(([tk, tVal]: [string, any]) => {
          if (!tVal || typeof tVal !== "object") return;
          const slimTermClasses: Record<string, any[]> = {};
          const tcMap: Record<string, number> = {};
          Object.entries(tVal.classes || {}).forEach(([ck, list]) => {
            slimTermClasses[ck] = [];
            const count = Array.isArray(list) ? list.length : 0;
            if (count > 0) tcMap[ck] = count;
          });
          termClassCounts[tk] = tcMap;
          slimResultsByTerm[tk] = {
            ...tVal,
            classes: slimTermClasses,
          };
        });

        const mainPayload = {
          ...firestorePayload,
          classes: slimClasses,
          resultsByTerm: slimResultsByTerm,
          classStudentCounts,
          termClassCounts,
          recordsInSubdocs: true,
        };

        const { updatedAt: _omitTs, publishedAt: _omitPub, ...metaFpBody } = mainPayload;
        const metaDigest = computeFastDigest(JSON.stringify(metaFpBody));
        const metaFpKey = `madrasa_res_meta_fp_${madrasaId}`;
        const metaOkKey = `madrasa_res_meta_ok_${madrasaId}`;
        let prevMetaFp = "";
        let metaOk = false;
        try {
          prevMetaFp = localStorage.getItem(metaFpKey) || "";
          metaOk = localStorage.getItem(metaOkKey) === "1";
        } catch {}

        if (prevMetaFp !== metaDigest || !metaOk) {
          await setDoc(docRef, mainPayload, { merge: false });
          try {
            localStorage.setItem(metaFpKey, metaDigest);
            localStorage.setItem(metaOkKey, "1");
          } catch {}
        }

        const pendingSubdocs: Array<{
          ref: ReturnType<typeof doc>;
          data: Record<string, any>;
          clsFpKey: string;
          clsOkKey: string;
          clsDigest: string;
        }> = [];

        for (const clsKey of Array.from(allClassKeys)) {
          const safeClsId = encodeURIComponent(clsKey);
          const termEntries: Record<string, any[]> = {};
          Object.entries(payload.resultsByTerm || {}).forEach(([tk, tVal]: [string, any]) => {
            if (tk === payload.term) return;
            if (Array.isArray(tVal?.classes?.[clsKey])) {
              termEntries[tk] = tVal.classes[clsKey];
            }
          });
          const subDocBody = {
            classKey: clsKey,
            ownerUid: currentUid,
            entries: payload.classes?.[clsKey] || [],
            term: payload.term,
            termEntries,
          };
          const clsDigest = computeFastDigest(JSON.stringify(subDocBody));
          const clsFpKey = `madrasa_res_cls_fp_${madrasaId}_${safeClsId}`;
          const clsOkKey = `madrasa_res_cls_ok_${madrasaId}_${safeClsId}`;
          let prevClsFp = "";
          let clsOk = false;
          try {
            prevClsFp = localStorage.getItem(clsFpKey) || "";
            clsOk = localStorage.getItem(clsOkKey) === "1";
          } catch {}

          if (prevClsFp === clsDigest && clsOk) {
            continue;
          }

          pendingSubdocs.push({
            ref: doc(db, "madrasa_results", madrasaId, "classes", safeClsId),
            data: {
              ...subDocBody,
              updatedAt: nowIso,
            },
            clsFpKey,
            clsOkKey,
            clsDigest,
          });
        }

        if (pendingSubdocs.length > 0) {
          const subBatch = writeBatch(db);
          pendingSubdocs.forEach((item) => {
            subBatch.set(item.ref, item.data, { merge: false });
          });
          await subBatch.commit();
          pendingSubdocs.forEach((item) => {
            try {
              localStorage.setItem(item.clsFpKey, item.clsDigest);
              localStorage.setItem(item.clsOkKey, "1");
            } catch {}
          });
        }
      } else {
        await setDoc(docRef, firestorePayload, { merge: true });
      }
      try {
        localStorage.setItem(fsHashKey, contentDigest);
        localStorage.setItem(fsOkKey, "1");
      } catch {}
      lastSavedResultFpRef.current = contentFingerprint;
      setHasPendingChanges(false);
      setResultPendingSyncFlag(false);
      setFeedback("✅ റിസൾട്ടുകൾ തത്സമയം പബ്ലിഷ് ചെയ്തു! രക്ഷിതാക്കൾക്ക് ഇപ്പോൾ ഓൺലൈനായി കാണാം.");
      setTimeout(() => setFeedback(null), 4000);
      return true;
    } catch (e: any) {
      if (isFirestoreQuotaError(e)) {
        tripFirestoreQuotaCircuitBreaker(e);
      }
      console.warn("Firestore error:", e);
      const errCode = e?.code || "";
      const isQuota = isFirestoreQuotaError(e);
      const isPerm = errCode === "permission-denied" || String(e?.message).includes("permission");
      const isLarge = errCode === "document-too-large" || String(e?.message).includes("too large");
      const reasonMsg = isQuota
        ? "ഫയർസ്റ്റോർ ക്വാട്ട താൽക്കാലികമായി കഴിഞ്ഞിരിക്കുന്നു [quota-exceeded]"
        : isPerm
        ? "അനുമതി നിഷേധിക്കപ്പെട്ടു [permission-denied]"
        : isLarge
        ? "വിവരങ്ങളുടെ വലുപ്പം 1MB പരിധി കവിഞ്ഞു [document-too-large]"
        : e?.message || "ക്ലൗഡിലേക്ക് സേവ് ചെയ്യാനായില്ല [sync-failed]";
      setResultPendingSyncFlag(true, reasonMsg);
      setHasPendingChanges(true);
      setFeedback("⏳ റിസൾട്ടുകൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി.");
      setTimeout(() => setFeedback(null), 4500);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const onOnlineRetry = () => {
      if (resultPendingSync) {
        void executePublishToCloud();
      }
    };
    window.addEventListener("online", onOnlineRetry);
    return () => window.removeEventListener("online", onOnlineRetry);
  }, [resultPendingSync]);

  useEffect(() => {
    const fp = JSON.stringify({
      classes: resultsData.classes,
      settings: examSettings,
      examTitle,
      term: examTerm,
      madrasaName
    });
    if (lastSavedResultFpRef.current === null) {
      lastSavedResultFpRef.current = fp;
      setHasPendingChanges(false);
      return;
    }
    setHasPendingChanges(lastSavedResultFpRef.current !== fp);
  }, [resultsData.classes, examSettings, examTitle, examTerm, madrasaName]);

  const handleSaveToCloud = async (): Promise<boolean> => {
    if (markCompletionSummary.globalPending > 0) {
      setShowPublishPendingConfirmModal(true);
      return false;
    }
    return await executePublishToCloud();
  };

  // WhatsApp Share Message & Link Generator
  const portalUrl = `${window.location.origin}${window.location.pathname}?view=result&madrasa=${encodeURIComponent(madrasaId)}${activeTimetableId ? `&timetable=${encodeURIComponent(activeTimetableId)}` : ""}`;
  const whatsappShareText = `📢 *${madrasaName || "മദ്റസ"} - ${examTitle}*

ബഹുമാനപ്പെട്ട രക്ഷിതാക്കളുടെ ശ്രദ്ധയ്ക്ക്,
ഞങ്ങളുടെ മദ്റസയിലെ പരീക്ഷാ ഫലം ഓൺലൈനായി പ്രസിദ്ധീകരിച്ചിട്ടുണ്ട്. താഴെ കാണുന്ന ലിങ്കിൽ ക്ലിക്ക് ചെയ്ത് ക്ലാസ്സും കുട്ടിയുടെ പേരും സെലക്ട് ചെയ്ത് റിസൾട്ട് പരിശോധിക്കാവുന്നതാണ്:

🔗 *റിസൾട്ട് ലിങ്ക്:*
${portalUrl}

(പരീക്ഷാ സംബന്ധമായ വിവരങ്ങൾക്ക് ഓഫീസുമായി ബന്ധപ്പെടുക: ${madrasaPhone || "മദ്റസ ഓഫീസ്"})`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(portalUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const handleOpenWhatsAppShare = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappShareText)}`;
    const a = document.createElement("a");
    a.href = waUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Filtered students by active division & search query
  const filteredStudents = activeDivisionStudents.filter(st => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      st.name.toLowerCase().includes(q) ||
      st.admissionNumber.toLowerCase().includes(q)
    );
  });

  // Active Class & Division Level Statistics (includes Boys / Girls breakdown)
  const classStats = useMemo(() => {
    const total = activeDivisionStudents.length;
    let boys = 0;
    let girls = 0;
    let appeared = 0;
    let passed = 0;
    let failed = 0;
    let withheld = 0;
    let distinctions = 0;

    activeDivisionStudents.forEach(st => {
      const g = getStudentGender(st);
      if (g === "Male") boys++;
      else if (g === "Female") girls++;

      if (st.status === "withheld") {
        withheld++;
      }
      const evalResult = calculateStudentOverallResult(st.subjectMarks || {}, examSettings, st.maxMarks, st.absentSubjects, selectedClass, examTerm);
      if (evalResult.scoredSubjectsCount > 0) {
        appeared++;
        if (evalResult.overallResult === "passed") {
          passed++;
          if (evalResult.percentage >= 80) distinctions++;
        } else {
          failed++;
        }
      }
    });

    const passPct = appeared > 0 ? Math.round((passed / appeared) * 100) : 0;

    return { total, boys, girls, appeared, passed, failed, withheld, distinctions, passPct };
  }, [activeDivisionStudents, examSettings, workspaceStudents, selectedClass, examTerm]);

  // Update specific subject rule (Madrasa/Sadar-level custom override)
  const handleUpdateSubjectRule = (subject: string, maxMark: number, passMark: number) => {
    const existingRule = examSettings.subjectRules?.[subject];
    const updatedRules: Record<string, SubjectRule> = {
      ...examSettings.subjectRules,
      [subject]: {
        ...existingRule,
        subject,
        maxMark: maxMark > 0 ? maxMark : 50,
        passMark: passMark > 0 ? passMark : 18,
        isCustomOverride: true
      }
    };

    applySettingsToResults({
      ...examSettings,
      subjectRules: updatedRules
    });
  };

  // Update manual split marks configuration for a specific subject (Madrasa-level override)
  const handleUpdateSubjectSplit = (subject: string, markSplit: SubjectMarkSplitConfig) => {
    const { maxMark, passMark } = getSubjectMarkRules(subject, examSettings, undefined, selectedClass, examTerm);
    const totalFromSplit = markSplit.enabled ? (markSplit.mainMax + markSplit.subMax) : maxMark;
    const existingRule = examSettings.subjectRules?.[subject];
    const updatedRules: Record<string, SubjectRule> = {
      ...examSettings.subjectRules,
      [subject]: {
        ...existingRule,
        subject,
        maxMark: totalFromSplit > 0 ? totalFromSplit : maxMark,
        passMark,
        markSplit,
        isCustomOverride: true
      }
    };

    applySettingsToResults({
      ...examSettings,
      subjectRules: updatedRules
    });
  };

  // Sadar Quick Exam Presets (e.g. Model Exam 25/30/50/100 marks)
  const handleApplyQuickExamPreset = (presetMax: number) => {
    const clampedMax = Math.min(200, Math.max(10, Math.round(presetMax)));
    const nextPass = clampedMax === 50 ? 18 : Math.max(1, Math.round((clampedMax * 18) / 50));
    const isStandardBoard = clampedMax === 50;

    const scaledRules: Record<string, SubjectRule> = {};
    Object.entries(OFFICIAL_SPECIAL_SUBJECT_RULES).forEach(([sub, rule]) => {
      scaledRules[sub] = {
        ...rule,
        maxMark: clampedMax,
        passMark: isStandardBoard ? rule.passMark : Math.max(1, Math.round((clampedMax * rule.passMark) / 50)),
        isCustomOverride: false,
      };
    });

    Object.entries((examSettings.subjectRules || {}) as Record<string, SubjectRule>).forEach(([sub, rule]) => {
      if (OFFICIAL_SPECIAL_SUBJECT_RULES[sub] && !rule.isCustomOverride) return;
      if (rule.isCustomOverride) {
        scaledRules[sub] = {
          ...rule,
          maxMark: clampedMax,
          passMark: Math.max(1, Math.round((clampedMax * (rule.passMark || 18)) / (rule.maxMark || 50))),
        };
      }
    });

    applySettingsToResults({
      ...examSettings,
      defaultMaxMark: clampedMax,
      defaultPassMark: nextPass,
      useLocalMaxOverride: !isStandardBoard,
      subjectRules: scaledRules,
    });
    setFeedback(
      isStandardBoard
        ? "✓ 50 മാർക്ക് ബോർഡ് ക്രമം (പാസ്സ്: 18 / ഖുർആൻ: 20) സെറ്റ് ചെയ്തു!"
        : `✓ ലോക്കൽ / മോഡൽ പരീക്ഷയ്ക്കായി ${clampedMax} മാർക്ക് പ്രീസെറ്റ് (പാസ്സ്: ${nextPass}) പ്രയോഗിച്ചു!`
    );
    setTimeout(() => setFeedback(null), 3500);
  };

  // 1-Click Reset back to SuperAdmin & Board Blueprint defaults
  const handleResetRulesToSuperAdmin = () => {
    applySettingsToResults({
      ...examSettings,
      defaultMaxMark: 50,
      defaultPassMark: 18,
      useLocalMaxOverride: false,
      ignoreCePracticalSplits: false,
      collapseAllSplitsToTe: false,
      subjectRules: { ...OFFICIAL_SPECIAL_SUBJECT_RULES },
    });
    setFeedback("✓ സൂപ്പർ അഡ്മിൻ & ബോർഡ് സിലബസ് ഡിഫോൾട്ട് നിയമങ്ങളിലേക്ക് പുനഃസ്ഥാപിച്ചു!");
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleResetSingleSubjectRule = (subject: string) => {
    const nextRules = { ...(examSettings.subjectRules || {}) };
    if (OFFICIAL_SPECIAL_SUBJECT_RULES[subject]) {
      nextRules[subject] = { ...OFFICIAL_SPECIAL_SUBJECT_RULES[subject] };
    } else {
      delete nextRules[subject];
    }
    applySettingsToResults({
      ...examSettings,
      subjectRules: nextRules,
    });
  };

  // Grade Rules Handlers & Customization
  const currentGradeRules: GradeRuleItem[] = (examSettings.gradeRules && examSettings.gradeRules.length > 0)
    ? examSettings.gradeRules 
    : OFFICIAL_BOARD_GRADE_RULES;

  const handleUpdateGradeRule = (ruleId: string, updates: Partial<GradeRuleItem>) => {
    const updated = currentGradeRules.map(r => r.id === ruleId ? { ...r, ...updates } : r);
    applySettingsToResults({
      ...examSettings,
      gradeRules: updated
    });
  };

  const handleAddGradeRule = () => {
    const newId = `g_custom_${Date.now()}`;
    const newRule: GradeRuleItem = {
      id: newId,
      grade: "E",
      label: "പ്രത്യേക ഗ്രേഡ് (Grade E)",
      minMark: 10,
      maxMark: 17,
      minPercentage: 20,
      maxPercentage: 35,
      isPass: false
    };
    applySettingsToResults({
      ...examSettings,
      gradeRules: [...currentGradeRules, newRule]
    });
    setFeedback("✓ പുതിയ ഗ്രേഡ് നിര ചേർത്തു!");
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleDeleteGradeRule = (ruleId: string) => {
    if (currentGradeRules.length <= 2) {
      setFeedback("കുറഞ്ഞത് രണ്ട് ഗ്രേഡുകൾ എങ്കിലും ഉണ്ടായിരിക്കണം!");
      setTimeout(() => setFeedback(null), 3500);
      return;
    }
    const updated = currentGradeRules.filter(r => r.id !== ruleId);
    applySettingsToResults({
      ...examSettings,
      gradeRules: updated
    });
    setFeedback("✓ ഗ്രേഡ് നിര നീക്കം ചെയ്തു!");
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleResetGradeRulesToOfficial = () => {
    applySettingsToResults({
      ...examSettings,
      gradeRules: [...OFFICIAL_BOARD_GRADE_RULES]
    });
    setFeedback("✓ ഔദ്യോഗിക ബോർഡ് ഗ്രേഡ് നിയമങ്ങളിലേക്ക് പുനഃസ്ഥാപിച്ചു!");
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleApplyOfficialSpecialSubjectRules = () => {
    applySettingsToResults({
      ...examSettings,
      subjectRules: {
        ...examSettings.subjectRules,
        ...OFFICIAL_SPECIAL_SUBJECT_RULES
      }
    });
    setFeedback("✓ ബോർഡ് നിബന്ധന: ഖുർആൻ, തഫ്ഹീമുത്തിലാവ, ദുറൂസ്, കേട്ടെഴുത്ത് എന്നിവയ്ക്ക് 20 പാസ്സ് മാർക്ക് നിശ്ചയിച്ചു!");
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className={`min-h-screen font-sans p-3 sm:p-6 lg:p-8 pb-24 md:pb-8 space-y-4 sm:space-y-6 transition-colors ${
      isDark ? "bg-slate-950 text-slate-100 selection:bg-emerald-500" : "bg-slate-50 text-slate-900 selection:bg-emerald-500"
    }`}>
      
      {/* MOBILE APPLICATION APP-BAR (CLEAN HEADER WITH BACK & PENDING-ONLY SAVE) */}
      <header className={`md:hidden sticky top-0 z-30 h-14 px-3 -mx-3 -mt-3 mb-2 border-b flex items-center justify-between gap-2 backdrop-blur-md transition-colors ${
        isDark ? "bg-slate-950/95 border-slate-800 text-white" : "bg-white/95 border-slate-200 text-slate-900"
      }`}>
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (onOpenCentralHub) onOpenCentralHub({ tab: "hub" });
              else if (onBackToLanding) onBackToLanding();
              else onBackToWorkspace();
            }}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition ${
              isDark
                ? "border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
            title="സെൻട്രൽ ഹബ്ബിലേക്ക് മടങ്ങുക"
            aria-label="സെൻട്രൽ ഹബ്ബിലേക്ക് മടങ്ങുക"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>ഹബ്</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-extrabold font-display text-sm truncate leading-tight">Result Suite</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {activeScopeLabel} · {examTitle ? examTitle.slice(0, 16) : "Exam"}
            </p>
          </div>
        </div>

        {(hasPendingChanges || isSaving) && (
          <button
            type="button"
            onClick={handleSaveToCloud}
            disabled={isSaving}
            className={`min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-80 ${
              isSaving ? "btn-saving-active" : ""
            }`}
            title="ക്ലൗഡ് പബ്ലിഷ് / സേവ്"
          >
            <SavingButtonContent
              isSaving={isSaving}
              savingLabel="സേവ്..."
              idleLabel="സേവ്"
              icon={<Save className="w-4 h-4 shrink-0" />}
            />
          </button>
        )}
      </header>

      {/* TOP APPLICATION BAR: CLEAN DESKTOP HEADER WITH BACK & PENDING-ONLY SAVE */}
      <div className={`hidden md:flex items-center justify-between gap-4 p-5 rounded-3xl transition-colors ${
        isDark ? "bg-slate-900/90 border border-slate-800 text-white shadow-sm" : "bg-white border border-slate-200/90 text-slate-900 shadow-2xs"
      }`}>
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (onOpenCentralHub) onOpenCentralHub({ tab: "hub" });
              else if (onBackToLanding) onBackToLanding();
              else onBackToWorkspace();
            }}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 transition ${
              isDark
                ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
            title="സെൻട്രൽ ഹബ്ബിലേക്ക് മടങ്ങുക"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>സെൻട്രൽ ഹബ്</span>
          </button>
          <div className="min-w-0">
            <h1 className={`text-base sm:text-lg font-black font-display truncate ${isDark ? "text-white" : "text-slate-900"}`}>
              മദ്റസ പരീക്ഷാ റിസൾട്ട് ആപ്പ്
            </h1>
            <p className={`text-xs pt-0.5 truncate ${isDark ? "text-slate-400" : "text-slate-600 font-medium"}`}>
              {madrasaName} {madrasaRegNo && `(${madrasaRegNo})`} · {examTitle} ({academicYear})
            </p>
          </div>
        </div>

        {(hasPendingChanges || isSaving) && (
          <button
            type="button"
            onClick={handleSaveToCloud}
            disabled={isSaving}
            className={`min-h-[42px] px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-80 ${
              isSaving ? "btn-saving-active" : ""
            }`}
          >
            <SavingButtonContent
              isSaving={isSaving}
              savingLabel="സേവ് ചെയ്യുന്നു..."
              idleLabel="സേവ് ചെയ്യുക"
              icon={<Save className="w-4 h-4 shrink-0" />}
            />
          </button>
        )}
      </div>

      {/* CONDITIONAL AMBER PENDING CLOUD SYNC BANNER */}
      {resultPendingSync && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs print:hidden">
          <div className="flex items-start gap-2.5 min-w-0">
            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold">
                ⏳ റിസൾട്ട് മാറ്റങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി
              </p>
              {lastResultSyncError ? (
                <p className="text-[11px] text-amber-900 font-semibold mt-0.5">
                  കാരണം: {lastResultSyncError}
                </p>
              ) : (
                <p className="text-[11px] text-amber-800">
                  നെറ്റ്‌വർക്ക് തിരികെ വരുമ്പോൾ സിങ്ക് ആകും, അല്ലെങ്കിൽ താഴെയുള്ള ബട്ടൺ അമർത്തുക.
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void executePublishToCloud()}
            disabled={isSaving}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shrink-0"
          >
            {isSaving ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}
          </button>
        </div>
      )}

      {/* FLOATING FEEDBACK TOAST (ALWAYS VISIBLE ABOVE BOTTOM BAR) */}
      {feedback && (() => {
        const isPendingWarn = feedback.startsWith("⏳") || feedback.startsWith("⚠️");
        return (
          <div
            className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 left-4 sm:left-auto z-50 p-3.5 border rounded-2xl font-bold text-xs flex items-center justify-between gap-2 max-w-sm shadow-xl ${
              isPendingWarn
                ? "bg-amber-50 border-amber-300 text-amber-950"
                : isDark
                ? "bg-slate-900 border-emerald-500/50 text-emerald-200"
                : "bg-slate-900 border-slate-800 text-white"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isPendingWarn ? (
                <Clock className="w-4 h-4 shrink-0 text-amber-700" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              )}
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className={`min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center cursor-pointer shrink-0 ${
                isPendingWarn ? "hover:bg-amber-200/50" : "hover:bg-white/10"
              }`}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })()}

      {/* RESULT APPLICATION MAIN NAVIGATION TABS (DESKTOP) */}
      <div className={`hidden md:flex items-center gap-2 border-b pb-2.5 overflow-x-auto ${
        isDark ? "border-slate-800" : "border-slate-200"
      }`}>
        {[
          { id: "mark_entry" as const, label: "മാർക്ക് എൻട്രി", icon: FileText },
          ...(!loggedInUsthad
            ? [
                { id: "tabulation" as const, label: "ടാബുലേഷൻ", icon: Printer },
                { id: "settings" as const, label: "ക്രമീകരണങ്ങൾ", icon: Settings },
                { id: "portal_preview" as const, label: "പ്രിവ്യൂ", icon: Eye },
              ]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border whitespace-nowrap shrink-0 ${
                isActive
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                  : isDark
                  ? "bg-slate-900/80 text-slate-300 hover:text-white hover:bg-slate-800 border-slate-800"
                  : "bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 border-slate-200"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        {loggedInUsthad ? (
          <div className={`ml-auto flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 ${
            isDark
              ? "bg-amber-950/50 border-amber-700/60 text-amber-200"
              : "bg-amber-50 border-amber-300 text-amber-900"
          }`}>
            <span>പ്രിവ്യൂ: {loggedInUsthad.name} ({activeScopeLabel})</span>
            <button 
              type="button"
              onClick={handleUsthadLogout}
              className="px-2.5 py-1 bg-amber-600 text-white rounded-lg text-[11px] font-bold hover:bg-amber-700 ml-1 cursor-pointer whitespace-nowrap"
            >
              സദർ മോഡ്
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowUsthadLoginModal(true)}
            className={`ml-auto min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? "bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800"
                : "bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            <span>ഉസ്താദ് ലോഗിൻ</span>
          </button>
        )}
      </div>

      {/* TAB 1: MARK ENTRY VIEW */}
      {activeTab === "mark_entry" && (
        <div className="space-y-3.5">
          {/* OPT-IN TEAM SPIRIT SCOREBOARD (Only shown if enabled in Central Hub) */}
          {(() => {
            const spiritCfg = getStoredTeamSpiritConfig();
            if (!spiritCfg.enableInResults) return null;
            const teams = getStoredMadrasaTeams();
            const allRows: Array<{
              studentId: string;
              name: string;
              totalMarks: number;
              maxMarks: number;
              isPassed: boolean;
              isEvaluated: boolean;
            }> = [];
            Object.entries(resultsData.classes || {}).forEach(([cls, list]) => {
              if (!Array.isArray(list)) return;
              list.forEach((st) => {
                const ev = calculateStudentOverallResult(
                  st.subjectMarks || {},
                  examSettings,
                  st.maxMarks,
                  st.absentSubjects,
                  cls,
                  examTerm
                );
                allRows.push({
                  studentId: st.studentId,
                  name: st.name,
                  totalMarks: ev.totalMarks,
                  maxMarks: ev.maxTotalMarks,
                  isPassed: ev.overallResult === "passed",
                  isEvaluated: !ev.isPending && ev.scoredSubjectsCount > 0,
                });
              });
            });
            const standings = computeResultTeamStandings(workspaceStudents, allRows, teams);
            return <TeamSpiritScoreboard mode="results" standings={standings} isDark={isDark} />;
          })()}
          
          {/* USTHAD MODE BANNER OR SADAR MARK COMPLETION SUMMARY */}
          {loggedInUsthad ? (
            <div className={`border p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-bold text-xs ${
              isDark
                ? "bg-amber-950/40 border-amber-700/70 text-amber-100"
                : "bg-amber-50 border-amber-300 text-amber-950"
            }`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="p-2 bg-amber-500 text-white rounded-xl shrink-0">
                  <Users className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <span className="font-black text-sm block truncate">ഉസ്താദ് പ്രിവ്യൂ / മോഡ് സജീവമാണ് ({loggedInUsthad.name})</span>
                  <span className={`text-xs font-medium block mt-0.5 ${isDark ? "text-amber-200/80" : "text-slate-700"}`}>
                    നിങ്ങൾക്ക് നിയുക്തമായ {formatUsthadAssignmentsSummary(loggedInUsthad)} വിദ്യാർത്ഥികളുടെ മാർക്കുകൾ മാത്രമാണ് ഇവിടെ കാണുന്നത്.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleUsthadLogout}
                className="min-h-[40px] px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-2xs shrink-0 cursor-pointer whitespace-nowrap"
              >
                സദർ മോഡിലേക്ക് മടങ്ങുക
              </button>
            </div>
          ) : (
            /* SADAR COMPLETION PROGRESS SUMMARY DASHBOARD */
            <div className="space-y-2.5">
              {/* Mobile Compact Summary + Quick Class Picker (keeps students immediately visible) */}
              <div className={`md:hidden border p-3 rounded-2xl space-y-2.5 ${
                isDark ? "bg-slate-900/90 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900 shadow-xs"
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {activeScopeLabel} · {classStats.total} വിദ്യാർത്ഥികൾ
                    </div>
                    <div className={`text-[11px] font-mono tabular-nums ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                      {markCompletionSummary.globalCompleted}/{markCompletionSummary.globalTotal} പൂർണ്ണം · {classStats.passPct}% വിജയം
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMobileSummary((prev) => !prev)}
                    className={`min-h-[44px] px-3 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition ${
                      isDark
                        ? "bg-slate-800 border-slate-700 text-emerald-300 hover:bg-slate-700"
                        : "bg-slate-50 border-slate-200 text-emerald-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{showMobileSummary ? "ചുരുക്കുക" : "ക്ലാസ് & സംഗ്രഹം"}</span>
                    {showMobileSummary ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="mobile-class-select" className={`text-[11px] font-bold shrink-0 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                    ക്ലാസ്സ്:
                  </label>
                  <select
                    id="mobile-class-select"
                    value={selectedClass}
                    onChange={(e) => {
                      setSelectedClass(e.target.value);
                      setSelectedDivision("All");
                      setSelectedStudentIds([]);
                    }}
                    className={`flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  >
                    {availableClasses.map((cls) => {
                      const info = markCompletionSummary.summaryByClass[cls];
                      return (
                        <option key={cls} value={cls}>
                          {cls}{info && info.total > 0 ? ` (${info.completed}/${info.total})` : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className={`${showMobileSummary ? "block" : "hidden"} md:block border p-3.5 rounded-2xl space-y-3 transition-colors ${
                isDark ? "bg-slate-900/80 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900 shadow-xs"
              }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2 border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">
                    മാർക്ക് എൻട്രി പ്രോഗ്രസ് സംഗ്രഹം
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    ആകെ {markCompletionSummary.globalTotal} കുട്ടികളിൽ {markCompletionSummary.globalCompleted} പേർ പൂർത്തിയായി · {markCompletionSummary.globalPending} പേർ ബാക്കി
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums shrink-0">
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {markCompletionSummary.globalCompleted} പൂർണ്ണം
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className={markCompletionSummary.globalPending > 0 ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}>
                    {markCompletionSummary.globalPending > 0 ? `${markCompletionSummary.globalPending} ബാക്കി` : "100%"}
                  </span>
                </div>
              </div>

              {/* CLASS-WISE COMPLETION CARDS (Balanced responsive grid so labels & divisions never clip on laptops) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
                {availableClasses.map(cls => {
                  const info = markCompletionSummary.summaryByClass[cls] || {
                    total: 0,
                    completed: 0,
                    pending: 0,
                    subjects: [] as string[],
                    divisions: {} as Record<string, { total: number; completed: number; pending: number; boys: number; girls: number }>
                  };
                  const pct = info.total > 0 ? Math.round((info.completed / info.total) * 100) : 0;
                  const isAllDone = info.total > 0 && info.pending === 0;
                  const isSelected = selectedClass === cls;
                  const divEntries = (Object.entries(info.divisions || {}) as Array<
                    [string, { total: number; completed: number; pending: number; boys: number; girls: number }]
                  >).sort(([a], [b]) => a.localeCompare(b));

                  return (
                    <div
                      key={cls}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedClass(cls);
                        setSelectedDivision("All");
                        setSelectedStudentIds([]);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedClass(cls);
                          setSelectedDivision("All");
                          setSelectedStudentIds([]);
                        }
                      }}
                      className={`group relative p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between gap-2 min-h-[76px] ${
                        isSelected
                          ? isDark
                            ? "bg-emerald-950/80 border-emerald-500 ring-2 ring-emerald-500/90 shadow-lg shadow-emerald-950/50"
                            : "bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-500/90 shadow-md shadow-emerald-100"
                          : isDark
                          ? "bg-slate-900/90 border-slate-800/90 hover:border-slate-700 hover:bg-slate-900 shadow-xs"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-xs"
                      } active:scale-[0.98]`}
                    >
                      {/* TOP ROW: CLASS TITLE & PROGRESS SVG RING */}
                      <div className="flex items-center justify-between w-full">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${
                            isSelected
                              ? "bg-emerald-600"
                              : info.total === 0
                              ? "bg-slate-400/40"
                              : isAllDone
                              ? "bg-emerald-500"
                              : "bg-amber-500"
                          }`} />
                          <span className={`text-xs sm:text-sm font-extrabold tracking-tight truncate ${
                            isSelected
                              ? (isDark ? "text-emerald-300" : "text-emerald-950")
                              : (isDark ? "text-white" : "text-slate-900")
                          }`}>
                            {cls}
                          </span>
                        </div>

                        {/* CIRCULAR PROGRESS SVG */}
                        <div className="relative flex items-center justify-center shrink-0 w-7 h-7">
                          <svg className="w-7 h-7 transform -rotate-90" viewBox="0 0 36 36">
                            <circle
                              cx="18"
                              cy="18"
                              r="14"
                              fill="none"
                              strokeWidth="3.5"
                              className={isDark ? "stroke-slate-800" : "stroke-slate-100"}
                            />
                            {info.total > 0 && (
                              <circle
                                cx="18"
                                cy="18"
                                r="14"
                                fill="none"
                                strokeWidth="3.5"
                                strokeDasharray={87.96}
                                strokeDashoffset={87.96 - (pct / 100) * 87.96}
                                strokeLinecap="round"
                                className={`transition-all duration-500 ${
                                  isAllDone ? "stroke-emerald-500" : "stroke-amber-500"
                                }`}
                              />
                            )}
                          </svg>
                          <span className={`absolute text-[11px] font-bold font-mono tabular-nums ${
                            info.total === 0
                              ? (isDark ? "text-slate-500" : "text-slate-400")
                              : isAllDone
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}>
                            {info.total === 0 ? "0" : isAllDone ? "✓" : `${pct}%`}
                          </span>
                        </div>
                      </div>

                      {/* DIVISION QUICK CHIPS WHEN MULTIPLE DIVISIONS EXIST */}
                      {divEntries.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {divEntries.map(([divKey, divStats]) => {
                            const isDivSelected = isSelected && activeDivision === divKey;
                            const divDone = divStats.total > 0 && divStats.pending === 0;
                            return (
                              <button
                                key={divKey}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedClass(cls);
                                  setSelectedDivision(divKey);
                                  setSelectedStudentIds([]);
                                }}
                                className={`min-h-[30px] px-2 py-0.5 rounded-md text-[11px] font-bold font-mono cursor-pointer border transition ${
                                  isDivSelected
                                    ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                                    : divDone
                                    ? isDark ? "bg-emerald-950/60 text-emerald-300 border-emerald-800/50 hover:border-emerald-500" : "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100"
                                    : isDark ? "bg-slate-800 text-slate-300 border-slate-700 hover:border-emerald-500" : "bg-slate-100 text-slate-700 border-slate-200 hover:border-emerald-400"
                                }`}
                                title={`${getShortClassDivLabel(cls, divKey)} (${divStats.total} വിദ്യാർത്ഥികൾ)`}
                              >
                                {getShortClassDivLabel(cls, divKey)}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* BOTTOM ROW: UNBOXED STUDENT COUNT & STATUS TEXT */}
                      <div className="flex items-center justify-between gap-1 w-full pt-1.5 border-t border-slate-100 dark:border-slate-800/80 text-[11px] tabular-nums">
                        {info.total > 0 ? (
                          <>
                            <span className={`font-bold font-mono ${
                              isDark ? "text-slate-400" : "text-slate-600"
                            }`}>
                              {info.completed}/{info.total}
                            </span>
                            <span className={`font-bold truncate ${
                              resultsData.classSubmissions?.[cls]?.status === "submitted_locked"
                                ? (isDark ? "text-slate-300" : "text-slate-700")
                                : isAllDone
                                ? (isDark ? "text-emerald-400" : "text-emerald-700")
                                : (isDark ? "text-amber-400" : "text-amber-700")
                            }`}>
                              {resultsData.classSubmissions?.[cls]?.status === "submitted_locked"
                                ? "ലോക്ക്"
                                : isAllDone
                                ? "പൂർണ്ണം"
                                : `${info.pending} ബാക്കി`}
                            </span>
                          </>
                        ) : (
                          <span className={`text-[11px] italic ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                            ഡാറ്റ ഇല്ല
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              </div>
            </div>
          )}

          {/* EXAM TERM & TITLE INTERACTIVE BAR WITH MULTI-TERM ISOLATION */}
          <div className="space-y-2">
            <div className={`p-3 px-4 rounded-2xl border flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 text-xs ${
              isDark ? "bg-slate-900/40 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700"
            }`}>
              <div className="flex flex-wrap items-center gap-2 font-bold min-w-0">
                <span className="text-slate-500 shrink-0">പരീക്ഷാ ടേം:</span>
                <div className="inline-flex p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 gap-1 flex-wrap">
                  {(["quarterly", "half_yearly", "annual", "model"] as const).map((t) => {
                    const isCur = examTerm === t;
                    const isSadarDefault = propActiveExamTerm === t;
                    const label = t === "quarterly" ? "പാദവാർഷികം" : t === "half_yearly" ? "അർദ്ധവാർഷികം" : t === "annual" ? "വാർഷികം" : "മോഡൽ";
                    const termSnapshot = resultsData.resultsByTerm?.[t];
                    const count: number = termSnapshot?.classes
                      ? Object.values(termSnapshot.classes).reduce<number>((acc, c) => acc + (Array.isArray(c) ? c.filter((e: any) => (e.absentSubjects && e.absentSubjects.length > 0) || Object.values(e.subjectMarks || {}).some((v) => v !== null && v !== undefined)).length : 0), 0)
                      : (t === examTerm ? Object.values(resultsData.classes || {}).reduce<number>((acc, c) => acc + (Array.isArray(c) ? c.filter((e: any) => (e.absentSubjects && e.absentSubjects.length > 0) || Object.values(e.subjectMarks || {}).some((v) => v !== null && v !== undefined)).length : 0), 0) : 0);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleExamTermChange(t)}
                        className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          isCur
                            ? "bg-emerald-600 text-white shadow-xs"
                            : isDark
                            ? "text-slate-300 hover:text-white hover:bg-slate-700"
                            : "text-slate-700 hover:text-slate-900 hover:bg-white"
                        }`}
                      >
                        <span>{label}</span>
                        {isSadarDefault && (
                          <span className={`text-[11px] font-bold ${isCur ? "text-emerald-100" : "text-emerald-700 dark:text-emerald-400"}`}>
                            · സജീവം
                          </span>
                        )}
                        {count > 0 && (
                          <span className={`text-[11px] font-mono tabular-nums ${isCur ? "text-emerald-100" : "text-slate-500 dark:text-slate-400"}`}>
                            ({count})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-bold shrink-0 self-end lg:self-auto">
                <span className="font-extrabold text-slate-900 dark:text-white truncate max-w-xs">{examTitle || "പരീക്ഷാ ഫലം 2026"}</span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">{academicYear || "2025-2026"}</span>
                <button
                  type="button"
                  onClick={() => openTermTransferModal(examTerm)}
                  className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                    isDark
                      ? "border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
                      : "border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                  }`}
                  title="തെറ്റായ ടേമിൽ മാർക്ക് എൻ്റർ ചെയ്തെങ്കിൽ മറ്റൊരു ടേമിലേക്ക് മാറ്റാം"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>ടേം മാറ്റുക</span>
                </button>
                {!loggedInUsthad && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsSubTab("general");
                      setActiveTab("settings");
                    }}
                    className="min-h-[44px] sm:min-h-0 px-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline font-bold shrink-0 cursor-pointer"
                  >
                    ക്രമീകരണങ്ങൾ
                  </button>
                )}
              </div>
            </div>

            {propActiveExamTerm && examTerm !== propActiveExamTerm && (
              <div className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                isDark ? "bg-amber-950/35 border-amber-800 text-amber-200" : "bg-amber-50 border-amber-300 text-amber-950"
              }`}>
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-black">ശ്രദ്ധിക്കുക:</strong> മദ്റസയിലെ നിലവിലെ സജീവ പരീക്ഷ{" "}
                    <strong className="underline">{getExamTermLabelMl(propActiveExamTerm)}</strong> ആണ്. നിങ്ങൾ ഇപ്പോൾ കാണുന്നത്{" "}
                    <strong>{getExamTermLabelMl(examTerm)}</strong> ടേമിലെ ഡാറ്റയാണ്.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleExamTermChange(propActiveExamTerm)}
                    className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    സജീവ ടേമിലേക്ക് മടങ്ങുക
                  </button>
                  <button
                    type="button"
                    onClick={() => openTermTransferModal(examTerm, propActiveExamTerm)}
                    className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-extrabold cursor-pointer flex items-center gap-1"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>മാർക്കുകൾ സജീവ ടേമിലേക്ക് മാറ്റുക</span>
                  </button>
                  {!loggedInUsthad && onUpdateActiveExamTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateActiveExamTerm(examTerm);
                        setFeedback(`✓ ${getExamTermLabelMl(examTerm)} മദ്റസയിലെ സജീവ പരീക്ഷയായി സജ്ജമാക്കി!`);
                        setTimeout(() => setFeedback(null), 3000);
                      }}
                      className="px-3 py-1 rounded-xl border border-emerald-500 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold cursor-pointer"
                    >
                      ഇത് സജീവമാക്കുക
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* USTHAD LOCKED CLASS & DIVISION INDICATOR (Switch only across authorized cohorts) */}
          {loggedInUsthad && (
            <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              isDark ? "bg-slate-900/80 border-amber-700/50 text-amber-200" : "bg-amber-50/70 border-amber-300 text-amber-950"
            }`}>
              <div className="flex flex-wrap items-center gap-2 font-bold">
                <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>നിങ്ങളുടെ ക്ലാസ്സ് & ഡിവിഷൻ:</span>
                {usthadAssignedCohorts.length > 1 ? (
                  <div className="inline-flex flex-wrap items-center gap-1">
                    {usthadAssignedCohorts.map((c) => {
                      const isCur = c.classLevel === selectedClass && c.division === activeDivision;
                      return (
                        <button
                          key={`${c.classLevel}_${c.division}`}
                          type="button"
                          onClick={() => {
                            setSelectedClass(c.classLevel);
                            setSelectedDivision(c.division);
                          }}
                          className={`px-2.5 py-1 rounded-xl font-black font-mono text-xs cursor-pointer border transition ${
                            isCur
                              ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                              : isDark
                              ? "bg-slate-950 text-amber-200 border-amber-700/60 hover:bg-slate-800"
                              : "bg-white text-amber-900 border-amber-300 hover:bg-amber-100"
                          }`}
                        >
                          {formatCohortShortLabel(c)}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-amber-600 text-white font-black font-mono text-xs">
                    {selectedClass}{activeDivision !== "All" ? ` • Division ${activeDivision} (${activeScopeLabel})` : " • എല്ലാ ഡിവിഷനുകളും"}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold font-mono text-amber-800 dark:text-amber-300 tabular-nums">
                ആകെ {activeDivisionStudents.length} വിദ്യാർത്ഥികൾ
              </span>
            </div>
          )}

          {/* CLASS SUBMISSION LOCK & SADAR UNLOCK BANNER */}
          {(() => {
            const clsLock = resultsData.classSubmissions?.[selectedClass];
            if (!clsLock || clsLock.status === "open") return null;
            const isLocked = clsLock.status === "submitted_locked";
            return (
              <div
                className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                  isLocked
                    ? isDark
                      ? "bg-emerald-950/40 border-emerald-800 text-emerald-200"
                      : "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : isDark
                    ? "bg-sky-950/30 border-sky-800 text-sky-200"
                    : "bg-sky-50 border-sky-200 text-sky-950"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isLocked ? (
                    <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Unlock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <span className="font-extrabold block">
                      {isLocked
                        ? `${selectedClass} പരിശോധന പൂർത്തിയാക്കി സബ്മിറ്റ് & ലോക്ക് ചെയ്തിരിക്കുന്നു`
                        : `${selectedClass} സദർ ഉസ്താദ് തിരുത്തലിനായി അൺലോക്ക് ചെയ്തിരിക്കുന്നു`}
                    </span>
                    <span className="text-[11px] opacity-80 block mt-0.5">
                      {isLocked
                        ? `സബ്മിറ്റ് ചെയ്തത്: ${clsLock.submittedBy || "ക്ലാസ് ഉസ്താദ്"}${
                            clsLock.note ? ` · കുറിപ്പ്: ${clsLock.note}` : ""
                          }`
                        : `അൺലോക്ക് ചെയ്തത്: ${clsLock.unlockedBy || "സദർ ഉസ്താദ്"}`}
                    </span>
                  </div>
                </div>
                {isLocked && !loggedInUsthad && (
                  <button
                    type="button"
                    onClick={() => handleUnlockClassSubmission(selectedClass)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>ക്ലാസ് അൺലോക്ക് ചെയ്യുക</span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* SADAR DIVISION SELECTOR & BOYS / GIRLS / TOTAL STUDENT COUNT BAR */}
          <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
            isDark ? "bg-slate-900/70 border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800 shadow-xs"
          }`}>
            {!loggedInUsthad && availableDivisionsForClass.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`font-extrabold text-[11px] mr-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  ഡിവിഷൻ ({selectedClass}):
                </span>
                {availableDivisionsForClass.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDivision("All");
                      setSelectedStudentIds([]);
                    }}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border ${
                      activeDivision === "All"
                        ? "bg-emerald-600 text-white border-emerald-500 shadow-xs font-black"
                        : isDark ? "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700" : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    എല്ലാ ഡിവിഷനും ({currentClassStudents.length})
                  </button>
                )}
                {availableDivisionsForClass.map(div => {
                  const dStat = divisionStatsMap[div] || { total: 0, boys: 0, girls: 0 };
                  const isDivActive = activeDivision === div;
                  return (
                    <button
                      key={div}
                      type="button"
                      onClick={() => {
                        setSelectedDivision(div);
                        setSelectedStudentIds([]);
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border font-mono ${
                        isDivActive
                          ? "bg-emerald-600 text-white border-emerald-500 shadow-xs font-black"
                          : isDark ? "bg-slate-950 text-emerald-300 border-emerald-900/60 hover:bg-slate-800" : "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                      }`}
                    >
                      {getShortClassDivLabel(selectedClass, div)} ({dStat.total})
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-2 font-extrabold text-xs">
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{activeScopeLabel} വിദ്യാർത്ഥി കണക്ക്</span>
              </div>
            )}

            {/* COMPACT INLINE CLASS/DIVISION COUNTS (No duplicate Boys/Girls row) */}
            <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 font-bold text-xs tabular-nums ${
              isDark ? "text-slate-200" : "text-slate-800"
            }`}>
              <span className={`font-black ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>
                {activeScopeLabel}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="font-mono font-bold">
                {classStats.total} ആകെ ({classStats.boys} ആൺ / {classStats.girls} പെൺ)
              </span>
            </div>
          </div>

          {/* COMPACT ACTIVE CLASS & DIVISION KPI STRIP */}
          <div className={`${showMobileSummary ? "grid" : "hidden"} md:grid grid-cols-3 lg:grid-cols-6 gap-2 text-xs tabular-nums`}>
            <div className={`border px-3 py-2 rounded-xl flex items-baseline justify-between gap-2 ${
              isDark ? "bg-slate-900/90 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
              <span className={`text-[11px] font-bold truncate ${isDark ? "text-slate-400" : "text-slate-500"}`}>എഴുതിയവർ</span>
              <span className="text-base font-black font-mono">{classStats.appeared}<span className="text-[11px] font-semibold text-slate-400">/{classStats.total}</span></span>
            </div>

            <div className={`border px-3 py-2 rounded-xl flex items-baseline justify-between gap-2 ${
              isDark ? "bg-emerald-950/35 border-emerald-800/60 text-emerald-300" : "bg-emerald-50/70 border-emerald-200 text-emerald-900"
            }`}>
              <span className="text-emerald-700 dark:text-emerald-400 text-[11px] font-bold truncate">വിജയിച്ചവർ</span>
              <span className="text-base font-black text-emerald-600 dark:text-emerald-300 font-mono">{classStats.passed}</span>
            </div>

            <div className={`border px-3 py-2 rounded-xl flex items-baseline justify-between gap-2 ${
              isDark ? "bg-rose-950/35 border-rose-800/60 text-rose-300" : "bg-rose-50/70 border-rose-200 text-rose-900"
            }`}>
              <span className="text-rose-700 dark:text-rose-400 text-[11px] font-bold truncate">തോറ്റവർ</span>
              <span className="text-base font-black text-rose-600 dark:text-rose-300 font-mono">{classStats.failed}</span>
            </div>

            <div className={`border px-3 py-2 rounded-xl flex items-baseline justify-between gap-2 ${
              isDark ? "bg-slate-900/90 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}>
              <span className={`text-[11px] font-bold truncate ${isDark ? "text-slate-400" : "text-slate-500"}`}>വിജയ %</span>
              <span className={`text-base font-black font-mono ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>{classStats.passPct}%</span>
            </div>

            <div className={`border px-3 py-2 rounded-xl flex items-baseline justify-between gap-2 ${
              isDark ? "bg-slate-900/90 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}>
              <span className={`text-[11px] font-bold truncate ${isDark ? "text-slate-400" : "text-slate-500"}`}>ബാക്കിയുള്ളവ</span>
              <span className={`text-base font-black font-mono ${classStats.total - classStats.appeared > 0 ? (isDark ? "text-sky-300" : "text-sky-700") : (isDark ? "text-slate-400" : "text-slate-500")}`}>{Math.max(0, classStats.total - classStats.appeared)}</span>
            </div>

            <div className={`border px-3 py-2 rounded-xl flex items-baseline justify-between gap-2 ${
              isDark ? "bg-amber-950/35 border-amber-800/60 text-amber-300" : "bg-amber-50/70 border-amber-200 text-amber-900"
            }`}>
              <span className="text-amber-700 dark:text-amber-400 text-[11px] font-bold truncate">തടഞ്ഞുവെച്ചവ</span>
              <span className="text-base font-black text-amber-700 dark:text-amber-300 font-mono">{classStats.withheld}</span>
            </div>
          </div>

          {/* ACTIVE PASS & GRADING RULES LINE & MODE SWITCHER */}
          <div className={`flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl text-xs transition-colors border ${
            isDark ? "bg-slate-900/40 border-slate-800 text-slate-300" : "bg-white border-slate-200 text-slate-700 shadow-xs"
          }`}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
              <span className={`font-bold ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>
                {examSettings.displayMode === "marks_and_grades"
                  ? "മാർക്കും ഗ്രേഡും"
                  : examSettings.displayMode === "pass_fail_only"
                  ? "പാസ്സ്/തോൽവി മാത്രം"
                  : "ഗ്രേഡ് മാത്രം"}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span>പരമാവധി: <strong className={`font-mono ${isDark ? "text-white" : "text-slate-900"}`}>{examSettings.defaultMaxMark}</strong></span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span>പാസ്സ്: <strong className={`font-mono ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>{examSettings.defaultPassMark}</strong></span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span>ഖുർആൻ: <strong className={`font-mono ${isDark ? "text-amber-300" : "text-amber-700"}`}>{examSettings.subjectRules?.["ഖുർആൻ"]?.passMark || 20}</strong></span>
              {examSettings.useLocalMaxOverride && (
                <>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-bold text-amber-700 dark:text-amber-400">ലോക്കൽ Max {examSettings.defaultMaxMark}</span>
                </>
              )}
              {examSettings.ignoreCePracticalSplits && (
                <>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">Full TE</span>
                </>
              )}
            </div>

            {!loggedInUsthad && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applySettingsToResults({
                      ...examSettings,
                      ignoreCePracticalSplits: !examSettings.ignoreCePracticalSplits,
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    examSettings.ignoreCePracticalSplits
                      ? "bg-sky-600 text-white border-sky-600"
                      : isDark
                      ? "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                  }`}
                  title="CE / പ്രാക്ടിക്കൽ ഒഴിവാക്കി മുഴുവൻ മാർക്കും എഴുത്തുപരീക്ഷ (TE) ആയി നൽകുക"
                >
                  {examSettings.ignoreCePracticalSplits ? "✓ Full TE (CE ഒഴിവാക്കി)" : "Full TE ആക്കുക"}
                </button>
                {(examSettings.useLocalMaxOverride || examSettings.ignoreCePracticalSplits) && (
                  <button
                    type="button"
                    onClick={handleResetRulesToSuperAdmin}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      isDark
                        ? "bg-amber-950/60 text-amber-300 border-amber-700 hover:bg-amber-900"
                        : "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                    }`}
                  >
                    ബോർഡ് ഡിഫോൾട്ട്
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSettingsSubTab("marks_rules");
                    setActiveTab("settings");
                  }}
                  className={`font-bold flex items-center gap-1 underline cursor-pointer ${
                    isDark ? "text-emerald-400 hover:text-emerald-300" : "text-emerald-700 hover:text-emerald-800"
                  }`}
                >
                  <span>നിയമങ്ങൾ മാറ്റുക (Settings)</span>
                </button>
              </div>
            )}
          </div>

          {/* TABLE ACTION CONTROLS */}
          <div className={`p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 text-xs transition-colors border ${
            isDark ? "bg-slate-900/90 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800 shadow-xs"
          }`}>
            
            <div className="flex flex-wrap items-center gap-2">
              {canUsthadEditStudents && (
                <button
                  type="button"
                  onClick={() => openQuickAdd("batch_names")}
                  className={`px-3.5 py-2 rounded-xl font-black transition flex items-center gap-1.5 cursor-pointer border ${
                    isDark
                      ? "bg-emerald-950/90 hover:bg-emerald-900 text-emerald-300 border-emerald-600/50"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 shadow-xs"
                  }`}
                  title="ഈ ക്ലാസ്സിലേക്ക് നേരിട്ട് കുട്ടികളെ ചേർക്കുക / Excel"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ വിദ്യാർത്ഥി / Excel</span>
                </button>
              )}

              {canUsthadEditStudents && (
                <button
                  type="button"
                  onClick={() => setIsSamasthaModalOpen(true)}
                  className={`px-3.5 py-2 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    isDark
                      ? "bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-600/40"
                      : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                  }`}
                  title="online.samastha.info പോർട്ടലിൽ നിന്നും ഡൗൺലോഡ് ചെയ്ത CSV ഫയൽ ഇമ്പോർട്ട് ചെയ്യുക"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>സമസ്ത CSV / Excel</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleImportStudentsFromWorkspace}
                className={`px-3.5 py-2 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  isDark
                    ? "bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-600/40"
                    : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                }`}
                title="സെൻട്രൽ ഹബ് / സീറ്റിംഗ് പ്ലാനറിലെ കുട്ടികളെ ഈ ക്ലാസിലേക്ക് സിങ്ക് ചെയ്യുക"
              >
                <Users className="w-3.5 h-3.5" />
                <span>ഹബ് / സീറ്റിംഗ് സിങ്ക്</span>
              </button>

              {/* QUICK BULK ACTIONS DEPENDING ON ACTIVE DISPLAY MODE */}
              {examSettings.displayMode === "pass_fail_only" && (
                <button
                  type="button"
                  onClick={handleBulkAllPass}
                  className={`px-3 py-2 rounded-xl font-extrabold transition flex items-center gap-1.5 cursor-pointer shadow-xs border ${
                    isDark
                      ? "bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border-emerald-600/50"
                      : "bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-300"
                  }`}
                  title="ഈ ക്ലാസിലെ എല്ലാ കുട്ടികളെയും ഒറ്റയടിക്ക് പാസ്സാക്കുക"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>എല്ലാവരെയും പാസ്സാക്കുക</span>
                </button>
              )}

              {examSettings.displayMode === "grades_only" && (
                <div className={`flex items-center gap-1 p-1 rounded-xl border ${
                  isDark ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-200"
                }`}>
                  <span className={`text-[11px] font-bold px-1.5 ${isDark ? "text-slate-400" : "text-slate-600"}`}>ബൾക്ക് ഗ്രേഡ്:</span>
                  {["A+", "A", "B", "C"].map(gr => (
                    <button
                      key={gr}
                      type="button"
                      onClick={() => handleBulkAllGrade(gr)}
                      className={`px-2 py-0.5 text-[11px] font-black rounded cursor-pointer ${
                        isDark ? "bg-slate-800 hover:bg-blue-900 text-slate-300 hover:text-blue-200" : "bg-white hover:bg-sky-50 text-slate-700 hover:text-sky-800 border border-slate-200"
                      }`}
                    >
                      {gr}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowAddSubjectInput(!showAddSubjectInput)}
                className={`px-3 py-2 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  isDark
                    ? "bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700"
                    : "bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>വിഷയ കോളം ചേർക്കുക</span>
              </button>

              {showAddSubjectInput && (
                <div className={`flex items-center gap-1.5 p-1 rounded-xl border ${
                  isDark ? "bg-slate-950 border-sky-500/50" : "bg-white border-sky-300 shadow-xs"
                }`}>
                  <input
                    type="text"
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="വിഷയത്തിന്റെ പേര്..."
                    className={`px-2 py-1 text-xs outline-none w-32 ${isDark ? "bg-transparent text-white" : "bg-white text-slate-900"}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddCustomSubject();
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSubject}
                    className="p-1 bg-sky-600 hover:bg-sky-500 text-white rounded-lg cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* CLASS WORKING DAYS & QUICK FULL ATTENDANCE */}
              <div className={`flex items-center gap-1.5 p-1.5 rounded-xl border ${
                isDark ? "bg-slate-950 border-sky-900/60" : "bg-slate-50 border-slate-200"
              }`}>
                <span className={`text-[11px] font-bold px-1 flex items-center gap-1 ${isDark ? "text-sky-400" : "text-sky-800"}`}>
                  <Calendar className="w-3.5 h-3.5 text-sky-500" />
                  <span>ആകെ പ്രവർത്തി ദിനങ്ങൾ:</span>
                </span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={currentClassWorkingDays}
                  onChange={(e) => handleClassWorkingDaysChange(Math.max(1, parseInt(e.target.value, 10) || 180))}
                  className={`w-14 p-1 rounded-lg text-center font-mono font-bold text-xs outline-none border ${
                    isDark ? "bg-slate-900 border-slate-700 text-white focus:border-sky-500" : "bg-white border-slate-300 text-slate-900 focus:border-sky-500"
                  }`}
                  title="ഈ ക്ലാസ്സിലെ ആകെ പ്രവർത്തി ദിനങ്ങൾ മാറ്റുക"
                />
                <button
                  type="button"
                  onClick={handleBulkFullAttendance}
                  className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer border ${
                    isDark
                      ? "bg-slate-800 hover:bg-slate-700 text-emerald-300 border-slate-700"
                      : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                  }`}
                  title="ഈ ക്ലാസ്സിലെ എല്ലാ കുട്ടികൾക്കും മുഴുവൻ ഹാജർ നൽകുക"
                >
                  <Sparkles className="w-3 h-3 text-sky-500" />
                  <span>മുഴുവൻ ഹാജർ</span>
                </button>
              </div>
            </div>

            {/* SEARCH & BULK ACTIONS & VIEW SWITCHER */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="വിദ്യാർത്ഥിയെ തിരയുക..."
                  className={`pl-8 pr-3 py-1.5 rounded-xl text-xs outline-none border w-40 sm:w-44 ${
                    isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500"
                  }`}
                />
              </div>

              {/* VIEW MODE SWITCHER (CARDS VS GRID TABLE VS STUDENT-WISE) */}
              <div className={`inline-flex items-center gap-1 p-1 rounded-xl border shrink-0 overflow-x-auto max-w-full ${
                isDark ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-200"
              }`}>
                <button
                  type="button"
                  onClick={() => handleSetViewMode("cards")}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    markEntryViewMode === "cards"
                      ? "bg-emerald-600 text-white shadow-xs font-black"
                      : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                  title="കുട്ടികളുടെ ടച്ച് കാർഡ് രൂപത്തിൽ കാണുക"
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>കാർഡുകൾ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSetViewMode("grid")}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    markEntryViewMode === "grid"
                      ? "bg-emerald-600 text-white shadow-xs font-black"
                      : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                  title="പൂർണ്ണ ഫുൾ ടേബിൾ ഗ്രിഡ് രൂപത്തിൽ കാണുക"
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>ഗ്രിഡ്</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSetViewMode("student")}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    markEntryViewMode === "student"
                      ? "bg-emerald-600 text-white shadow-xs font-black"
                      : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                  title="ഒരു കുട്ടിയുടെ എല്ലാ വിഷയങ്ങളും ഒറ്റ സ്ക്രീനിൽ"
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span>കുട്ടി തിരിച്ച്</span>
                </button>
              </div>

              {selectedStudentIds.length > 0 && (
                <div className={`flex flex-wrap items-center gap-1.5 p-1 rounded-xl border animate-in fade-in ${
                  isDark ? "bg-slate-950 border-emerald-500/40" : "bg-emerald-50 border-emerald-300"
                }`}>
                  <span className={`text-[11px] font-bold px-2 ${isDark ? "text-emerald-300" : "text-emerald-900"}`}>
                    {selectedStudentIds.length} പേർ സെലക്ട് ചെയ്തു:
                  </span>

                  <button
                    type="button"
                    onClick={() => setBulkWithholdModalOpen(true)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer border ${
                      isDark
                        ? "bg-red-950/80 hover:bg-red-900 text-red-300 border-red-700/50"
                        : "bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300"
                    }`}
                    title="തിരഞ്ഞെടുത്തവരുടെ റിസൾട്ട് തടഞ്ഞുവെക്കുക"
                  >
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>തടഞ്ഞുവെക്കുക</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExecuteBulkRelease}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer border ${
                      isDark
                        ? "bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-700/50"
                        : "bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-300"
                    }`}
                    title="തിരഞ്ഞെടുത്തവരുടെ റിസൾട്ട് റിലീസ് ചെയ്യുക"
                  >
                    <Unlock className="w-3 h-3 shrink-0" />
                    <span>റിലീസ്</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExecuteBulkExclude}
                    className={`min-h-[32px] min-w-[32px] p-1 flex items-center justify-center rounded-lg transition cursor-pointer ${
                      isDark
                        ? "text-slate-400 hover:text-red-400 hover:bg-red-950/40"
                        : "text-slate-500 hover:text-rose-700 hover:bg-rose-100"
                    }`}
                    title="ലിസ്റ്റിൽ നിന്ന് ഒഴിവാക്കുക"
                    aria-label="ലിസ്റ്റിൽ നിന്ന് ഒഴിവാക്കുക"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

          </div>

          {/* STUDENT MARK ENTRY CARDS VIEW */}
          <div className={markEntryViewMode === "cards" ? "space-y-3.5" : "hidden"}>
            {filteredStudents.length === 0 ? (
              <div className={`p-8 text-center rounded-3xl border ${
                isDark ? "bg-slate-900/80 border-slate-800 text-slate-400" : "bg-white border-slate-200 text-slate-600 shadow-xs"
              }`}>
                <Users className="w-10 h-10 mx-auto text-slate-500 mb-2" />
                <p className="font-bold text-xs">{activeScopeLabel}-ൽ നിലവിൽ കുട്ടികളില്ല.</p>
                {!loggedInUsthad && activeDivision !== "All" && currentClassStudents.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDivision("All");
                      setSelectedStudentIds([]);
                    }}
                    className="mt-3 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <span>എല്ലാ ഡിവിഷനുകളും കാണുക</span>
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {canUsthadEditStudents && (
                      <button
                        type="button"
                        onClick={() => openQuickAdd("batch_names")}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>+ കുട്ടികളെ ചേർക്കുക / Excel</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleImportStudentsFromWorkspace}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Users className="w-4 h-4" />
                      <span>ഹബ്ബിൽ നിന്നും സിങ്ക് ചെയ്യുക</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              filteredStudents.map((student, idx) => {
                const isSelected = selectedStudentIds.includes(student.studentId);
                const isWithheld = student.status === "withheld";
                const studentEval = calculateStudentOverallResult(student.subjectMarks || {}, examSettings, student.maxMarks, student.absentSubjects, student.classLevel || selectedClass, examTerm);
                let isPassed = studentEval.overallResult === "passed";
                if (student.overallResult) {
                  isPassed = student.overallResult === "passed";
                }
                const classColor = getClassColor(student.classLevel || selectedClass);
                const stDiv = normalizeDiv(student.division);
                const stGender = getStudentGender(student);

                return (
                  <div
                    id={`mob-card-${student.studentId}`}
                    key={`mob-${student.studentId}-${student.admissionNumber}`}
                    className={`p-4 rounded-3xl border transition-all space-y-3.5 shadow-sm ${
                      isDark
                        ? isWithheld ? "bg-red-950/20 border-red-800/80" : isSelected ? "bg-emerald-950/30 border-emerald-500/80 ring-1 ring-emerald-500/50" : "bg-slate-900/90 border-slate-800"
                        : isWithheld ? "bg-rose-50/80 border-rose-200" : isSelected ? "bg-emerald-50/90 border-emerald-400 ring-1 ring-emerald-400" : "bg-white border-slate-200"
                    }`}
                  >
                    {/* CARD HEADER: CHECKBOX, REG NO, NAME, RESULT BADGE */}
                    <div className="flex items-center justify-between gap-2 border-b pb-2.5 border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectStudent(student.studentId)}
                          className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                        />
                        <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-mono font-black text-xs flex items-center justify-center shrink-0 border border-emerald-300/40">
                          #{student.admissionNumber}
                        </span>
                        <div className="min-w-0">
                          <h4 className={`font-black text-sm leading-tight truncate ${isDark ? "text-white" : "text-slate-900"}`}>
                            {student.name}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                            <span className={`px-1.5 py-0.2 rounded-md font-bold text-[11px] ${classColor.pill}`}>
                              {getShortClassDivLabel(student.classLevel || selectedClass, stDiv)}
                            </span>
                            <span className={isDark ? "text-slate-400" : "text-slate-500"}>
                              · റെഗ്: {student.admissionNumber}
                            </span>
                            {stGender && (
                              <span className={isDark ? "text-slate-400" : "text-slate-500"}>
                                · {stGender === "Male" ? "ആൺ" : "പെൺ"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* RESULT BADGE & QUICK EDIT TRIGGER */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(canUsthadEditStudents || canUsthadResetPin) && (
                          <button
                            type="button"
                            onClick={() => handleQuickEditResultStudent(student)}
                            className={`p-1.5 rounded-xl border transition cursor-pointer ${
                              isDark
                                ? "bg-slate-800 border-slate-700 text-slate-300 hover:text-white"
                                : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200"
                            }`}
                            title="വിവരങ്ങൾ തിരുത്തുക / PIN മാറ്റുക"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isWithheld ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                            തടഞ്ഞു
                          </span>
                        ) : isPassed ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                            ✓ {studentEval.grade || "PASS"}
                          </span>
                        ) : studentEval.isPending ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300">
                            മാർക്ക് നൽകുക
                          </span>
                        ) : studentEval.hasAnyAbsent && studentEval.scoredSubjectsCount === 0 ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                            ✕ ഹാജരായില്ല
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                            ✕ {studentEval.grade || "FAIL"}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* ATTENDANCE ENTRY */}
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 text-xs">
                      <span className={`font-bold flex items-center gap-1.5 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                        <Calendar className="w-3.5 h-3.5 text-sky-500" />
                        <span>ഹാജർ നില (Present / Total Days):</span>
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          min={0}
                          max={currentClassWorkingDays}
                          value={student.daysPresent !== undefined ? student.daysPresent : (student.attendance || "")}
                          onChange={(e) => handleAttendanceChange(student.studentId, e.target.value)}
                          placeholder={String(currentClassWorkingDays)}
                          className={`w-16 p-1.5 rounded-xl text-center font-mono font-bold text-xs outline-none border transition ${
                            isDark ? "bg-slate-900 border-slate-700 text-sky-300 focus:border-sky-500" : "bg-white border-slate-300 text-sky-900 focus:border-sky-500"
                          }`}
                        />
                        <span className={`text-[11px] font-mono ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                          /{currentClassWorkingDays}
                        </span>
                      </div>
                    </div>

                    {/* SUBJECT MARK INPUTS */}
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-extrabold uppercase tracking-wider ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                          വിഷയ മാർക്കുകൾ (Subject Marks):
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {currentSubjects.map((sub) => {
                          const resolved = resolveSubjectAssessment(sub, student.classLevel || selectedClass, examTerm, examSettings);
                          const { maxMark, passMark, components, hasSplit } = resolved;
                          const markVal = student.subjectMarks ? student.subjectMarks[sub] : undefined;
                          const isAbsent = Boolean(student.absentSubjects?.includes(sub));
                          const displayVal = isAbsent ? "" : (markVal !== null && markVal !== undefined ? String(markVal) : "");
                          const isFailed = !isAbsent && typeof markVal === "number" && markVal < passMark;

                          return (
                            <div
                              key={`m-sub-${sub}`}
                              className={`p-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 transition ${
                                isFailed
                                  ? isDark ? "bg-rose-950/40 border-rose-800" : "bg-rose-50 border-rose-300"
                                  : typeof markVal === "number" && !isAbsent
                                  ? isDark ? "bg-emerald-950/30 border-emerald-800/80" : "bg-emerald-50/70 border-emerald-200"
                                  : isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <span className={`block font-bold text-xs truncate ${isDark ? "text-white" : "text-slate-900"}`}>
                                  {sub}
                                </span>
                                <span className={`text-[11px] font-mono block truncate tabular-nums ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                                  Max: {maxMark} | Pass: <strong className={passMark === 20 ? "text-amber-500 font-bold" : "text-emerald-500 font-bold"}>{passMark}</strong>
                                  {hasSplit ? ` · ${components.map(c => `${c.labelMl}(${c.max})`).join("+")}` : ""}
                                </span>
                              </div>

                              {/* MARKS ENTRY CONTROLS BY DISPLAY MODE */}
                              {examSettings.displayMode === "pass_fail_only" ? (
                                <div className={`inline-flex items-center gap-1 p-1 rounded-xl border ${
                                  isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                                }`}>
                                  <button
                                    type="button"
                                    onClick={() => handleDirectPassFailChange(student.studentId, sub, "pass")}
                                    className={`min-h-[44px] min-w-[38px] px-2 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                      student.subjectPassStatus?.[sub] === "pass" || (!isAbsent && typeof markVal === "number" && markVal >= passMark)
                                        ? "bg-emerald-600 text-white"
                                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                                    }`}
                                  >
                                    P
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDirectPassFailChange(student.studentId, sub, "fail")}
                                    className={`min-h-[44px] min-w-[38px] px-2 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                      student.subjectPassStatus?.[sub] === "fail" || (!isAbsent && typeof markVal === "number" && markVal < passMark && markVal > 0)
                                        ? "bg-rose-600 text-white"
                                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                                    }`}
                                  >
                                    F
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDirectPassFailChange(student.studentId, sub, "absent")}
                                    className={`min-h-[44px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                      student.subjectPassStatus?.[sub] === "absent" || isAbsent
                                        ? "bg-amber-600 text-white"
                                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                                    }`}
                                    title="ഹാജരില്ല (Absent)"
                                  >
                                    Abs
                                  </button>
                                </div>
                              ) : examSettings.displayMode === "grades_only" ? (
                                <select
                                  value={student.subjectGrades?.[sub] || (isAbsent ? "Absent" : typeof markVal === "number" ? determineGradeFromScore(markVal, maxMark, passMark, examSettings.gradeRules).grade : "-")}
                                  onChange={(e) => handleDirectGradeChange(student.studentId, sub, e.target.value)}
                                  className={`p-1.5 rounded-xl text-xs font-black outline-none border ${
                                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                                  }`}
                                >
                                  <option value="-">-</option>
                                  <option value="A+">A+</option>
                                  <option value="A">A</option>
                                  <option value="B">B</option>
                                  <option value="C">C</option>
                                  <option value="D">D</option>
                                  <option value="F">F</option>
                                  <option value="Absent">Abs</option>
                                </select>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  {hasSplit && !isAbsent && (
                                    <div className="flex flex-wrap items-center gap-1">
                                      {components.map((comp, cIdx) => {
                                        const compVal = getStudentComponentMarkValue(student, sub, comp, cIdx);
                                        const colorCls =
                                          comp.kind === "ce"
                                            ? isDark ? "bg-slate-900 border-sky-700/70 text-sky-200" : "bg-sky-50/80 border-sky-300 text-slate-900"
                                            : comp.kind === "practical"
                                            ? isDark ? "bg-slate-900 border-violet-700/70 text-violet-200" : "bg-violet-50/80 border-violet-300 text-slate-900"
                                            : comp.kind === "sub_paper"
                                            ? isDark ? "bg-slate-900 border-amber-700/70 text-amber-200" : "bg-amber-50/70 border-amber-300 text-slate-900"
                                            : isDark ? "bg-slate-900 border-emerald-700/70 text-emerald-200" : "bg-emerald-50/70 border-emerald-300 text-slate-900";
                                        return (
                                          <React.Fragment key={comp.id}>
                                            {cIdx > 0 && <span className="text-[11px] font-bold text-slate-400">+</span>}
                                            <input
                                              type="number"
                                              inputMode="numeric"
                                              min={0}
                                              max={comp.max}
                                              value={typeof compVal === "number" ? compVal : ""}
                                              onChange={(e) => handleComponentMarkChange(student.studentId, sub, comp, e.target.value, components)}
                                              placeholder={`${comp.labelMl.slice(0, 3)}(${comp.max})`}
                                              title={`${comp.labelMl} (Max ${comp.max})`}
                                              className={`w-12 p-1.5 rounded-lg text-center font-mono font-bold text-xs outline-none border tabular-nums ${colorCls}`}
                                            />
                                          </React.Fragment>
                                        );
                                      })}
                                      <span className="text-[11px] font-bold text-slate-400">=</span>
                                    </div>
                                  )}
                                  <div className="relative">
                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      min={0}
                                      max={maxMark}
                                      value={displayVal}
                                      disabled={isAbsent}
                                      onChange={(e) => handleMarkChange(student.studentId, sub, e.target.value)}
                                      onWheel={(e) => e.currentTarget.blur()}
                                      placeholder={isAbsent ? "ABS" : (hasSplit ? "ആകെ" : "മാർക്ക്")}
                                      className={`w-16 sm:w-20 p-2 rounded-xl text-center font-mono font-bold text-sm outline-none border transition tabular-nums ${
                                        isAbsent
                                          ? "bg-amber-100/90 dark:bg-amber-950/70 border-amber-400 text-amber-900 dark:text-amber-200 placeholder:text-amber-800 font-black cursor-not-allowed"
                                          : isFailed
                                          ? "bg-rose-50 dark:bg-rose-950/80 border-rose-400 text-rose-900 dark:text-rose-200 font-black"
                                          : isDark ? "bg-slate-900 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200 placeholder:text-slate-400 font-bold shadow-2xs"
                                      }`}
                                    />
                                    {isFailed && (
                                      <span className="block text-center text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5 leading-none" title={`പാസ്സ് മാർക്ക്: ${passMark}`}>
                                        തോറ്റു
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleAbsent(student.studentId, sub)}
                                    className={`px-2.5 py-2 rounded-xl text-xs font-black transition cursor-pointer border ${
                                      isAbsent
                                        ? "bg-amber-600 hover:bg-amber-700 text-white border-amber-600 shadow-sm"
                                        : isDark ? "bg-slate-800 text-slate-400 hover:text-white border-slate-700" : "bg-slate-100 hover:bg-amber-100 hover:text-amber-900 text-slate-600 border-slate-200"
                                    }`}
                                    title={isAbsent ? "അബ്സെന്റ് ഒഴിവാക്കി മാർക്ക് നൽകുക" : "അബ്സെന്റ് (Abs) എന്ന് രേഖപ്പെടുത്തുക"}
                                  >
                                    {isAbsent ? "✓ Abs" : "Abs"}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* CARD FOOTER: TOTAL & NEXT BUTTON */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <div className="font-mono text-slate-600 dark:text-slate-400">
                        <span className="font-extrabold text-slate-900 dark:text-white">ആകെ: {studentEval.totalMarks}</span>
                        <span className="mx-1">•</span>
                        <span className="font-bold">{studentEval.percentage}%</span>
                      </div>

                      {idx < filteredStudents.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextCard = document.getElementById(`mob-card-${filteredStudents[idx + 1].studentId}`);
                            if (nextCard) {
                              nextCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }
                          }}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs transition flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
                        >
                          <span>അടുത്ത കുട്ടി ➔</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* SPREADSHEET GRID TABLE VIEW (Sticky header + Sticky student identity columns + Enter/Arrow nav) */}
          <div className={markEntryViewMode === "grid" ? `rounded-2xl overflow-hidden border transition-colors ${
            isDark ? "bg-slate-900/90 border-slate-800 shadow-2xl" : "bg-white border-slate-200 shadow-sm"
          }` : "hidden"}>
            <div className="overflow-auto max-h-[70vh] relative">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-20">
                  <tr className={`border-b text-[11px] font-bold shadow-2xs ${
                    isDark ? "bg-slate-950 text-slate-300 border-slate-800" : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}>
                    <th className={`p-2.5 w-10 min-w-[40px] text-center sticky left-0 z-30 ${isDark ? "bg-slate-950" : "bg-slate-100"}`}>
                      <input
                        type="checkbox"
                        aria-label="എല്ലാ കുട്ടികളെയും തിരഞ്ഞെടുക്കുക"
                        checked={filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentIds.includes(s.studentId))}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </th>
                    <th className={`p-2.5 w-14 min-w-[56px] text-center sticky left-[40px] z-30 ${isDark ? "bg-slate-950" : "bg-slate-100"}`}>റോൾ</th>
                    <th className={`p-2.5 min-w-[165px] max-w-[200px] sticky left-[96px] z-30 border-r ${
                      isDark ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-300"
                    }`}>വിദ്യാർത്ഥിയുടെ പേര്</th>
                    
                    {/* ATTENDANCE COLUMN */}
                    <th className={`p-2.5 text-center min-w-[105px] border-l ${isDark ? "border-slate-800/60" : "border-slate-200"}`} title="ഹാജർ നില">
                      <span className={`block font-bold ${isDark ? "text-white" : "text-slate-900"}`}>ഹാജർ</span>
                      <span className={`text-[11px] font-mono block tabular-nums ${isDark ? "text-emerald-400" : "text-emerald-700 font-bold"}`}>/{currentClassWorkingDays} ദിനം</span>
                    </th>

                    {/* DYNAMIC SUBJECT COLUMNS WITH MAX & PASS MARKS OR P/F OR GRADES */}
                    {currentSubjects.map(sub => {
                      const resolved = resolveSubjectAssessment(sub, selectedClass, examTerm, examSettings);
                      const { maxMark, passMark, components, hasSplit } = resolved;
                      return (
                        <th key={sub} className={`p-3 text-center min-w-[105px] border-l ${isDark ? "border-slate-800/60" : "border-slate-200"}`}>
                          <span className={`block font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{sub}</span>
                          {examSettings.displayMode === "pass_fail_only" ? (
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold block">P / F / Abs</span>
                          ) : examSettings.displayMode === "grades_only" ? (
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold block">ഗ്രേഡ്</span>
                          ) : (
                            <span className={`text-[11px] font-mono block tabular-nums ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                              {maxMark}{hasSplit ? ` (${components.map(c => c.max).join("+")})` : ""} · P:{passMark}
                            </span>
                          )}
                        </th>
                      );
                    })}

                    {examSettings.displayMode === "marks_and_grades" && (
                      <>
                        <th className={`p-3 text-center w-20 border-l ${isDark ? "border-slate-800" : "border-slate-200"}`}>ആകെ</th>
                        <th className="p-3 text-center w-16">%</th>
                      </>
                    )}

                    <th className={`p-3 text-center min-w-[110px] border-l ${isDark ? "border-slate-800" : "border-slate-200"}`}>ഫലം (Result)</th>
                    
                    {examSettings.displayMode !== "pass_fail_only" && (
                      <th className="p-3 text-center w-20">ഗ്രേഡ്</th>
                    )}

                    {examSettings.showRank && (
                      <th className="p-3 text-center w-16">റാങ്ക്</th>
                    )}

                    <th className="p-3 text-center min-w-[110px]">സ്റ്റാറ്റസ്</th>
                    <th className="p-3 text-center w-20">ആക്ഷൻസ്</th>
                  </tr>
                </thead>

                <tbody className={`divide-y ${isDark ? "divide-slate-800/60" : "divide-slate-200"}`}>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={10 + currentSubjects.length} className="p-12 text-center text-slate-500">
                        <div className="max-w-md mx-auto space-y-3">
                          <Users className="w-10 h-10 text-slate-600 mx-auto" />
                          <p className="font-bold text-slate-400 text-sm">
                            {activeScopeLabel}-ൽ ഇതുവരെ വിദ്യാർത്ഥികളെ ചേർത്തിട്ടില്ല.
                          </p>
                          <p className="text-xs text-slate-500">
                            സെൻട്രൽ ഹബ് / സീറ്റിംഗിൽ നിന്ന് സിങ്ക് ചെയ്യുകയോ, നേരിട്ട് വിദ്യാർത്ഥികളെ ചേർക്കുകയോ ചെയ്യാം.
                          </p>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {canUsthadEditStudents && (
                              <button
                                type="button"
                                onClick={() => openQuickAdd("batch_names")}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                              >
                                <UserPlus className="w-4 h-4" />
                                <span>+ വിദ്യാർത്ഥി / Excel</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleImportStudentsFromWorkspace}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                            >
                              <Users className="w-4 h-4" />
                              <span>ഹബ് / സീറ്റിംഗ് സിങ്ക്</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((student, rowIdx) => {
                      const isSelected = selectedStudentIds.includes(student.studentId);
                      const isWithheld = student.status === "withheld";
                      const studentEval = calculateStudentOverallResult(student.subjectMarks || {}, examSettings, student.maxMarks, student.absentSubjects, student.classLevel || selectedClass, examTerm);
                      const stDiv = normalizeDiv(student.division);
                      const stGender = getStudentGender(student);
                      const stickyCellBg = isDark
                        ? isWithheld
                          ? "bg-red-950"
                          : isSelected
                          ? "bg-emerald-950"
                          : "bg-slate-900"
                        : isWithheld
                        ? "bg-rose-50"
                        : isSelected
                        ? "bg-emerald-50"
                        : "bg-white";
                      
                      let isPassed = studentEval.overallResult === "passed";
                      if (student.overallResult) {
                        isPassed = student.overallResult === "passed";
                      }

                      return (
                        <tr 
                          key={`${student.studentId}-${student.admissionNumber}`}
                          className={`transition border-b ${
                            isDark
                              ? `border-slate-800/60 hover:bg-slate-800/40 ${isWithheld ? "bg-red-950/20" : isSelected ? "bg-emerald-950/20" : ""}`
                              : `border-slate-200 hover:bg-slate-50 ${isWithheld ? "bg-red-50/60" : isSelected ? "bg-emerald-50/60" : ""}`
                          }`}
                        >
                          {/* CHECKBOX */}
                          <td className={`p-2.5 text-center sticky left-0 z-10 w-10 min-w-[40px] ${stickyCellBg}`}>
                            <input
                              type="checkbox"
                              aria-label={`${student.name} തിരഞ്ഞെടുക്കുക`}
                              checked={isSelected}
                              onChange={() => handleToggleSelectStudent(student.studentId)}
                              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                            />
                          </td>

                          {/* ADMISSION NO / ROLL */}
                          <td className={`p-2.5 font-mono font-bold text-[11px] text-center sticky left-[40px] z-10 w-14 min-w-[56px] tabular-nums ${stickyCellBg} ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                            {student.admissionNumber || rowIdx + 1}
                          </td>

                          {/* STUDENT NAME & INLINE CUSTOM PIN EDITOR */}
                          <td className={`p-2.5 sticky left-[96px] z-10 min-w-[165px] max-w-[200px] border-r ${stickyCellBg} ${isDark ? "border-slate-800" : "border-slate-300"}`}>
                            <div className={`font-extrabold text-xs truncate ${isDark ? "text-white" : "text-slate-900"}`} title={student.name}>
                              {student.name}
                            </div>
                            <div className={`text-[11px] font-medium mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                              {getShortClassDivLabel(student.classLevel || selectedClass, stDiv)}
                              {stGender ? ` · ${stGender === "Male" ? "ആൺ" : "പെൺ"}` : ""}
                            </div>

                            {(propStudentPinSource || examSettings.studentPinSource) !== "open_access" && ((examSettings.publicAccessMode || examSettings.securityMode) === "student_pin" || !examSettings.publicAccessMode) && (() => {
                              const pinInfo = getEffectiveStudentPinInfo(student, propStudentPinSource || examSettings.studentPinSource || "dob");
                              return (
                                <div className="flex items-center gap-1 mt-1">
                                  <span className={`text-[11px] font-bold px-1.5 py-0.2 rounded border ${
                                    pinInfo.isCustom
                                      ? isDark ? "bg-amber-950/60 text-amber-300 border-amber-700" : "bg-amber-50 text-amber-800 border-amber-300"
                                      : pinInfo.isFallback
                                      ? isDark ? "bg-sky-950/60 text-sky-300 border-sky-700" : "bg-sky-50 text-sky-800 border-sky-300"
                                      : isDark ? "bg-slate-950 text-slate-400 border-slate-800" : "bg-slate-100 text-slate-600 border-slate-200"
                                  }`} title={pinInfo.sourceLabelMl}>
                                    🔑 {pinInfo.isCustom ? "കസ്റ്റം PIN:" : pinInfo.isFallback ? "Fallback PIN:" : "PIN:"}
                                  </span>
                                  <input
                                    type="text"
                                    value={student.customPin !== undefined && student.customPin !== "" ? student.customPin : ""}
                                    placeholder={pinInfo.pinValue}
                                    onChange={(e) => handleStudentCustomPinChange(student.studentId, e.target.value)}
                                    title="ഇവിടെ ടൈപ്പ് ചെയ്ത് ഈ കുട്ടിക്ക് മാത്രമായി ഒരു കസ്റ്റം PIN നൽകാം (ഒഴിവാക്കിയാൽ ഓട്ടോമാറ്റിക് PIN പ്രവർത്തിക്കും)"
                                    className={`w-20 px-1.5 py-0.5 rounded text-[11px] font-mono font-bold outline-none border transition ${
                                      student.customPin
                                        ? isDark ? "bg-amber-950/40 border-amber-500 text-amber-200" : "bg-amber-50 border-amber-400 text-amber-950"
                                        : isDark ? "bg-slate-950 border-slate-800 text-slate-300 placeholder:text-slate-400 focus:border-emerald-500" : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-600 focus:border-emerald-500"
                                    }`}
                                  />
                                </div>
                              );
                            })()}
                            {isWithheld && (
                              <div className="text-[11px] text-red-500 font-bold flex items-center gap-1 pt-0.5">
                                <Lock className="w-2.5 h-2.5 shrink-0" />
                                <span>തടഞ്ഞുവെച്ചു: {student.withheldReason || "ഫീസ് കുടിശ്ശിക"}</span>
                              </div>
                            )}
                          </td>

                          {/* ATTENDANCE INPUT (DAYS PRESENT & WORKING DAYS) */}
                          <td className={`p-2 border-l text-center ${isDark ? "border-slate-800/60" : "border-slate-200"}`}>
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="flex items-center gap-1 justify-center">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  data-grid-row={rowIdx}
                                  data-grid-col="__attendance__"
                                  value={student.daysPresent !== undefined ? student.daysPresent : (student.attendance || "")}
                                  onChange={(e) => handleAttendanceChange(student.studentId, e.target.value)}
                                  onKeyDown={(e) => handleGridMarkKeyDown(e, rowIdx, "__attendance__")}
                                  placeholder={String(currentClassWorkingDays)}
                                  className={`w-14 p-1 rounded-lg text-center font-mono font-bold text-xs outline-none border ${
                                    isDark
                                      ? "bg-slate-950 border-slate-700 text-sky-300 focus:border-sky-500"
                                      : "bg-white border-slate-300 text-sky-800 focus:border-sky-500"
                                  }`}
                                  title={`ഹാജരായ ദിനം (ആകെ: ${currentClassWorkingDays})`}
                                />
                                <span className={`text-[11px] font-mono ${isDark ? "text-slate-500" : "text-slate-500"}`}>/{currentClassWorkingDays}</span>
                              </div>
                              {student.daysPresent !== undefined && currentClassWorkingDays > 0 && (
                                <span className={`text-[11px] font-mono font-bold ${isDark ? "text-sky-400" : "text-sky-700"}`}>
                                  {((student.daysPresent / currentClassWorkingDays) * 100).toFixed(0)}%
                                </span>
                              )}
                            </div>
                          </td>

                          {/* SUBJECT MARKS INPUTS ACCORDING TO DISPLAY MODE */}
                          {currentSubjects.map(sub => {
                            const resolved = resolveSubjectAssessment(sub, student.classLevel || selectedClass, examTerm, examSettings);
                            const { maxMark, passMark, components, hasSplit } = resolved;
                            const markVal = student.subjectMarks[sub];
                            const isAbsent = Boolean(student.absentSubjects?.includes(sub));
                            const displayVal = isAbsent ? "" : (markVal !== null && markVal !== undefined ? String(markVal) : "");
                            const isFail = !isAbsent && typeof markVal === "number" && markVal < passMark;

                            // 1. PASS / FAIL DIRECT ENTRY
                            if (examSettings.displayMode === "pass_fail_only") {
                              const currentPassStatus =
                                student.subjectPassStatus?.[sub] ||
                                (isAbsent
                                  ? "absent"
                                  : typeof markVal === "number"
                                  ? markVal >= passMark
                                    ? "pass"
                                    : "fail"
                                  : "");

                              return (
                                <td key={sub} className={`p-2 border-l text-center ${isDark ? "border-slate-800/60" : "border-slate-200"}`}>
                                  <div className={`inline-flex items-center gap-1 p-1 rounded-xl border shadow-inner ${
                                    isDark ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-200"
                                  }`}>
                                    <button
                                      type="button"
                                      onClick={() => handleDirectPassFailChange(student.studentId, sub, "pass")}
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                        currentPassStatus === "pass"
                                          ? "bg-emerald-600 text-white shadow-xs"
                                          : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-600 hover:text-slate-900"
                                      }`}
                                      title="പാസ്സ് (Pass)"
                                    >
                                      P
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDirectPassFailChange(student.studentId, sub, "fail")}
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                        currentPassStatus === "fail"
                                          ? "bg-rose-600 text-white shadow-xs"
                                          : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-600 hover:text-slate-900"
                                      }`}
                                      title="തോറ്റു (Fail)"
                                    >
                                      F
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDirectPassFailChange(student.studentId, sub, "absent")}
                                      className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                        currentPassStatus === "absent"
                                          ? "bg-amber-600 text-white shadow-xs"
                                          : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-600 hover:text-slate-900"
                                      }`}
                                      title="ഹാജരില്ല (Absent)"
                                    >
                                      Abs
                                    </button>
                                  </div>
                                </td>
                              );
                            }

                            // 2. GRADES ONLY DIRECT ENTRY
                            if (examSettings.displayMode === "grades_only") {
                              const currentGr = student.subjectGrades?.[sub] || (
                                typeof markVal === "number"
                                  ? evaluateSubjectScore(markVal, sub, examSettings, student.maxMarks, false, student.classLevel || selectedClass, examTerm).grade
                                  : "-"
                              );

                              return (
                                <td key={sub} className={`p-2 border-l text-center ${isDark ? "border-slate-800/60" : "border-slate-200"}`}>
                                  <select
                                    value={currentGr}
                                    onChange={(e) => handleDirectGradeChange(student.studentId, sub, e.target.value)}
                                    className={`p-1.5 rounded-xl text-xs font-black outline-none cursor-pointer border ${
                                      isDark ? "bg-slate-950" : "bg-white"
                                    } ${
                                      currentGr === "A+" || currentGr === "A" ? (isDark ? "border-emerald-500/60 text-emerald-300" : "border-emerald-400 text-emerald-800") :
                                      currentGr === "B" ? (isDark ? "border-blue-500/60 text-blue-300" : "border-blue-400 text-blue-800") :
                                      currentGr === "C" ? (isDark ? "border-amber-500/60 text-amber-300" : "border-amber-400 text-amber-800") :
                                      currentGr === "F" ? (isDark ? "border-rose-500/80 text-rose-300 bg-rose-950/40" : "border-rose-400 text-rose-800 bg-rose-50") :
                                      (isDark ? "border-slate-700 text-slate-300" : "border-slate-300 text-slate-700")
                                    }`}
                                  >
                                    <option value="-">-</option>
                                    <option value="A+">A+</option>
                                    <option value="A">A</option>
                                    <option value="B">B</option>
                                    <option value="C">C</option>
                                    <option value="D">D</option>
                                    <option value="F">F (Fail)</option>
                                    <option value="Absent">Abs</option>
                                  </select>
                                </td>
                              );
                            }

                            // 3. FULL NUMERIC MARKS ENTRY (with dynamic multi-component breakdown TE/CE/Prac/SubPaper -> Total)
                            return (
                              <td key={sub} className={`p-1.5 border-l text-center ${isDark ? "border-slate-800/60" : "border-slate-200"}`}>
                                <div className="inline-flex flex-col items-center gap-1">
                                  {hasSplit && !isAbsent && (
                                    <div className="inline-flex flex-wrap items-center justify-center gap-0.5">
                                      {components.map((comp, cIdx) => {
                                        const compVal = getStudentComponentMarkValue(student, sub, comp, cIdx);
                                        const colorCls =
                                          comp.kind === "ce"
                                            ? isDark ? "bg-slate-950 border-sky-700/70 text-sky-200" : "bg-sky-50 border-sky-300 text-slate-900"
                                            : comp.kind === "practical"
                                            ? isDark ? "bg-slate-950 border-violet-700/70 text-violet-200" : "bg-violet-50 border-violet-300 text-slate-900"
                                            : comp.kind === "sub_paper"
                                            ? isDark ? "bg-slate-950 border-amber-700/70 text-amber-200" : "bg-amber-50 border-amber-300 text-slate-900"
                                            : isDark ? "bg-slate-950 border-emerald-700/70 text-emerald-200" : "bg-emerald-50 border-emerald-300 text-slate-900";
                                        return (
                                          <React.Fragment key={comp.id}>
                                            {cIdx > 0 && <span className="text-[11px] font-bold text-slate-400">+</span>}
                                              <input
                                                type="number"
                                                inputMode="numeric"
                                                min="0"
                                                max={comp.max}
                                                data-grid-row={rowIdx}
                                                data-grid-col={`${sub}__comp_${comp.id}`}
                                                value={typeof compVal === "number" ? compVal : ""}
                                                onChange={(e) => handleComponentMarkChange(student.studentId, sub, comp, e.target.value, components)}
                                                onKeyDown={(e) => handleGridMarkKeyDown(e, rowIdx, `${sub}__comp_${comp.id}`)}
                                                onWheel={(e) => e.currentTarget.blur()}
                                                placeholder={`${comp.labelMl.slice(0, 3)}(${comp.max})`}
                                                title={`${comp.labelMl} (Max ${comp.max})`}
                                                className={`w-10 px-0.5 py-0.5 rounded text-center font-mono font-bold text-[11px] outline-none border tabular-nums ${colorCls}`}
                                              />
                                            </React.Fragment>
                                          );
                                        })}
                                      </div>
                                    )}
                                    <div className="inline-flex items-center gap-1">
                                      <div className="relative inline-block">
                                        <input
                                          type="number"
                                          inputMode="numeric"
                                          min="0"
                                          max={maxMark}
                                          data-grid-row={rowIdx}
                                          data-grid-col={sub}
                                          value={displayVal}
                                          disabled={isAbsent}
                                          onChange={(e) => handleMarkChange(student.studentId, sub, e.target.value)}
                                          onKeyDown={(e) => handleGridMarkKeyDown(e, rowIdx, sub)}
                                          onWheel={(e) => e.currentTarget.blur()}
                                          placeholder={isAbsent ? "ABS" : (hasSplit ? "ആകെ" : "0")}
                                          className={`w-14 p-1.5 rounded-lg text-center font-mono font-bold text-xs outline-none transition tabular-nums ${
                                            isAbsent
                                              ? (isDark ? "bg-amber-950/40 border border-amber-600/70 text-amber-300 placeholder:text-amber-400 font-black cursor-not-allowed" : "bg-amber-100 border border-amber-300 text-amber-900 placeholder:text-amber-800 font-black cursor-not-allowed")
                                              : isFail 
                                              ? (isDark ? "bg-rose-950/60 border border-rose-500/80 text-rose-200 focus:ring-2 focus:ring-rose-500" : "bg-rose-50 border border-rose-300 text-rose-800 focus:ring-2 focus:ring-rose-400")
                                              : (isDark ? "bg-slate-950 border border-slate-700 text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-400")
                                          }`}
                                        />
                                      {isFail && (
                                        <span className="block text-center text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5 leading-none" title={`പാസ്സ് മാർക്ക്: ${passMark}`}>
                                          F
                                        </span>
                                      )}
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleToggleAbsent(student.studentId, sub)}
                                      className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold uppercase transition cursor-pointer border ${
                                        isAbsent
                                          ? "bg-amber-600 hover:bg-amber-700 text-white border-amber-600 shadow-xs"
                                          : (isDark ? "bg-slate-900 hover:bg-amber-950/60 text-slate-400 hover:text-amber-300 border-slate-800" : "bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-800 border-slate-200")
                                      }`}
                                      title={isAbsent ? "അബ്സെന്റ് മാറ്റി മാർക്ക് നൽകുക" : "ഹാജരില്ല (Absent) എന്ന് രേഖപ്പെടുത്തുക"}
                                    >
                                      {isAbsent ? "✓ Abs" : "Abs"}
                                    </button>
                                  </div>
                                </div>
                              </td>
                            );
                          })}

                          {/* TOTAL & PERCENTAGE (ONLY ON FULL MARKS MODE) */}
                          {examSettings.displayMode === "marks_and_grades" && (
                            <>
                              <td className={`p-3 border-l text-center font-mono font-extrabold ${isDark ? "border-slate-800 text-white" : "border-slate-200 text-slate-900"}`}>
                                <span>{studentEval.totalMarks}</span>
                                <span className={`text-[11px] ${isDark ? "text-slate-500" : "text-slate-400"}`}>/{studentEval.maxTotalMarks}</span>
                              </td>

                              <td className={`p-3 text-center font-mono font-bold ${isDark ? "text-sky-400" : "text-sky-700"}`}>
                                {studentEval.percentage}%
                              </td>
                            </>
                          )}

                          {/* PASS / FAIL BADGE & DIRECT TOGGLE BUTTON */}
                          <td className={`p-3 text-center border-l ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                            {examSettings.displayMode === "pass_fail_only" ? (
                              <button
                                type="button"
                                onClick={() => handleToggleOverallPassFail(student.studentId)}
                                className={`px-3 py-1 rounded-full text-xs font-black transition cursor-pointer border ${
                                  isPassed
                                    ? (isDark ? "bg-emerald-950 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900" : "bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200")
                                    : (isDark ? "bg-rose-950 text-rose-300 border-rose-500/50 hover:bg-rose-900" : "bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200")
                                }`}
                                title="ക്ലിക്ക് ചെയ്ത് പാസ്സ് / തോൽവി മാറ്റുക"
                              >
                                {isPassed ? "✓ വിജയിച്ചു" : "✕ തോറ്റു"}
                              </button>
                            ) : (
                              studentEval.scoredSubjectsCount === 0 ? (
                                <span className="text-slate-400 text-[11px] font-bold">-</span>
                              ) : isPassed ? (
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 ${
                                  isDark ? "bg-emerald-950 text-emerald-300 border-emerald-500/40" : "bg-emerald-100 text-emerald-800 border-emerald-300"
                                }`}>
                                  <CheckCircle2 className={`w-2.5 h-2.5 ${isDark ? "text-emerald-400" : "text-emerald-600"}`} />
                                  <span>വിജയിച്ചു</span>
                                </span>
                              ) : (
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 ${
                                  isDark ? "bg-rose-950 text-rose-300 border-rose-500/40" : "bg-rose-100 text-rose-800 border-rose-300"
                                }`} title={`തോറ്റ വിഷയങ്ങൾ: ${studentEval.failedSubjects.join(", ")}`}>
                                  <AlertTriangle className={`w-2.5 h-2.5 ${isDark ? "text-rose-400" : "text-rose-600"}`} />
                                  <span>തോറ്റു ({studentEval.failedSubjects.length})</span>
                                </span>
                              )
                            )}
                          </td>

                          {/* GRADE */}
                          {examSettings.displayMode !== "pass_fail_only" && (
                            <td className="p-3 text-center">
                              <span className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${
                                (student.grade || studentEval.grade)?.includes("A+")
                                  ? (isDark ? "bg-emerald-950/80 text-emerald-300 border-emerald-600/40" : "bg-emerald-100 text-emerald-800 border-emerald-300")
                                  : (student.grade || studentEval.grade)?.includes("A")
                                  ? (isDark ? "bg-teal-950/80 text-teal-300 border-teal-600/40" : "bg-teal-100 text-teal-800 border-teal-300")
                                  : (student.grade || studentEval.grade)?.includes("B")
                                  ? (isDark ? "bg-blue-950/80 text-blue-300 border-blue-600/40" : "bg-blue-100 text-blue-800 border-blue-300")
                                  : (student.grade || studentEval.grade)?.includes("C")
                                  ? (isDark ? "bg-amber-950/80 text-amber-300 border-amber-600/40" : "bg-amber-100 text-amber-800 border-amber-300")
                                  : (isDark ? "bg-slate-900 text-slate-400 border-slate-800" : "bg-slate-100 text-slate-700 border-slate-300")
                              }`}>
                                {student.grade || studentEval.grade || "-"}
                              </span>
                            </td>
                          )}

                          {/* RANK */}
                          {examSettings.showRank && (
                            <td className={`p-3 text-center font-bold font-mono ${isDark ? "text-amber-300" : "text-amber-700"}`}>
                              {student.rank ? `#${student.rank}` : "-"}
                            </td>
                          )}

                          {/* STATUS BADGE */}
                          <td className="p-3 text-center">
                            {isWithheld ? (
                              <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 ${
                                isDark ? "bg-red-950 text-red-300 border-red-500/50" : "bg-rose-100 text-rose-800 border-rose-300"
                              }`}>
                                <Lock className={`w-2.5 h-2.5 ${isDark ? "text-red-400" : "text-rose-600"}`} />
                                <span>തടഞ്ഞുവെച്ചു</span>
                              </span>
                            ) : (
                              <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 ${
                                isDark ? "bg-emerald-950 text-emerald-300 border-emerald-500/50" : "bg-emerald-100 text-emerald-800 border-emerald-300"
                              }`}>
                                <CheckCircle2 className={`w-2.5 h-2.5 ${isDark ? "text-emerald-400" : "text-emerald-600"}`} />
                                <span>പ്രസിദ്ധീകരിച്ചു</span>
                              </span>
                            )}
                          </td>

                          {/* ACTIONS */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {(canUsthadEditStudents || canUsthadResetPin) && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickEditResultStudent(student)}
                                  title="കുട്ടിയുടെ വിവരങ്ങൾ തിരുത്തുക / PIN മാറ്റുക"
                                  className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                    isDark
                                      ? "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
                                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              )}
                              {isWithheld ? (
                                <button
                                  type="button"
                                  onClick={() => handleReleaseWithhold(student)}
                                  title="റിസൾട്ട് റിലീസ് ചെയ്യുക"
                                  className={`px-2 py-1 rounded-lg text-3xs font-bold transition flex items-center gap-1 cursor-pointer border ${
                                    isDark
                                      ? "bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-600/40"
                                      : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                                  }`}
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>റിലീസ്</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setWithholdModalStudent(student)}
                                  title="ഫലം തടഞ്ഞുവെക്കുക"
                                  className={`px-2 py-1 rounded-lg text-3xs font-bold transition flex items-center gap-1 cursor-pointer border ${
                                    isDark
                                      ? "bg-red-950/80 hover:bg-red-900 text-red-300 border-red-600/40"
                                      : "bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200"
                                  }`}
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>തടയുക</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* STUDENT-WISE SINGLE-SCREEN MARK ENTRY VIEW */}
          {markEntryViewMode === "student" && (() => {
            if (filteredStudents.length === 0) {
              return (
                <div className={`p-8 text-center rounded-3xl border ${
                  isDark ? "bg-slate-900/80 border-slate-800 text-slate-400" : "bg-white border-slate-200 text-slate-600 shadow-xs"
                }`}>
                  <Users className="w-10 h-10 mx-auto text-slate-500 mb-2" />
                  <p className="font-bold text-xs">{activeScopeLabel}-ൽ നിലവിൽ കുട്ടികളില്ല.</p>
                </div>
              );
            }

            const focusedIdx = Math.max(0, filteredStudents.findIndex(s => s.studentId === studentFocusId));
            const student = filteredStudents[focusedIdx] || filteredStudents[0];
            const isWithheld = student.status === "withheld";
            const studentEval = calculateStudentOverallResult(student.subjectMarks || {}, examSettings, student.maxMarks, student.absentSubjects, student.classLevel || selectedClass, examTerm);
            let isPassed = studentEval.overallResult === "passed";
            if (student.overallResult) {
              isPassed = student.overallResult === "passed";
            }
            const classColor = getClassColor(student.classLevel || selectedClass);
            const stDiv = normalizeDiv(student.division);
            const stGender = getStudentGender(student);
            const pinSourceActive = propStudentPinSource || examSettings.studentPinSource || "dob";
            const showInlinePin = pinSourceActive !== "open_access" && ((examSettings.publicAccessMode || examSettings.securityMode) === "student_pin" || !examSettings.publicAccessMode);
            const pinInfo = showInlinePin ? getEffectiveStudentPinInfo(student, pinSourceActive) : null;

            return (
              <div className={`rounded-3xl border p-4 sm:p-5 space-y-3.5 transition ${
                isDark
                  ? isWithheld ? "bg-red-950/20 border-red-800/80" : "bg-slate-900/90 border-slate-800"
                  : isWithheld ? "bg-rose-50/70 border-rose-200" : "bg-white border-slate-200 shadow-xs"
              }`}>
                {/* TOP NAVIGATOR & STUDENT SUMMARY */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <button
                      type="button"
                      disabled={focusedIdx <= 0}
                      onClick={() => focusedIdx > 0 && setStudentFocusId(filteredStudents[focusedIdx - 1].studentId)}
                      aria-label="മുൻ കുട്ടി"
                      className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-35 shrink-0 ${
                        isDark ? "bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800" : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex-1 min-w-0">
                      <select
                        value={student.studentId}
                        onChange={(e) => setStudentFocusId(e.target.value)}
                        className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-bold outline-none ${
                          isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500"
                        }`}
                      >
                        {filteredStudents.map((st, sIdx) => (
                          <option key={st.studentId} value={st.studentId}>
                            #{st.admissionNumber || sIdx + 1} · {st.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={focusedIdx >= filteredStudents.length - 1}
                      onClick={() => focusedIdx < filteredStudents.length - 1 && setStudentFocusId(filteredStudents[focusedIdx + 1].studentId)}
                      aria-label="അടുത്ത കുട്ടി"
                      className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-35 shrink-0 ${
                        isDark ? "bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800" : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* STUDENT META + QUICK ATTENDANCE & PIN + EDIT */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 text-xs">
                    <span className={`px-2 py-1 rounded-lg font-bold text-[11px] ${classColor.pill}`}>
                      {getShortClassDivLabel(student.classLevel || selectedClass, stDiv)}
                    </span>
                    <span className={`font-mono font-bold tabular-nums ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      {focusedIdx + 1}/{filteredStudents.length}
                      {stGender ? ` · ${stGender === "Male" ? "ആൺ" : "പെൺ"}` : ""}
                    </span>

                    {/* Inline Compact Attendance */}
                    <div className={`flex items-center gap-1 px-2 py-1 rounded-xl border ${
                      isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                    }`}>
                      <Calendar className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      <span className="text-[11px] font-bold">ഹാജർ:</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={currentClassWorkingDays}
                        value={student.daysPresent !== undefined ? student.daysPresent : (student.attendance || "")}
                        onChange={(e) => handleAttendanceChange(student.studentId, e.target.value)}
                        placeholder={String(currentClassWorkingDays)}
                        className={`w-12 px-1 py-0.5 rounded-lg text-center font-mono font-bold text-xs outline-none border tabular-nums ${
                          isDark ? "bg-slate-900 border-slate-700 text-sky-300" : "bg-white border-slate-300 text-sky-900"
                        }`}
                      />
                      <span className="text-[11px] font-mono text-slate-400">/{currentClassWorkingDays}</span>
                    </div>

                    {showInlinePin && pinInfo && (
                      <div className={`flex items-center gap-1 px-2 py-1 rounded-xl border ${
                        isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                      }`}>
                        <span className="text-[11px] font-bold text-slate-500">PIN:</span>
                        <input
                          type="text"
                          value={student.customPin !== undefined && student.customPin !== "" ? student.customPin : ""}
                          placeholder={pinInfo.pinValue}
                          onChange={(e) => handleStudentCustomPinChange(student.studentId, e.target.value)}
                          className={`w-16 px-1.5 py-0.5 rounded text-[11px] font-mono font-bold outline-none border ${
                            student.customPin
                              ? isDark ? "bg-amber-950/40 border-amber-500 text-amber-200" : "bg-amber-50 border-amber-400 text-amber-950"
                              : isDark ? "bg-slate-900 border-slate-700 text-slate-300" : "bg-white border-slate-300 text-slate-800"
                          }`}
                        />
                      </div>
                    )}

                    {(canUsthadEditStudents || canUsthadResetPin) && (
                      <button
                        type="button"
                        onClick={() => handleQuickEditResultStudent(student)}
                        className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          isDark ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700" : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>എഡിറ്റ്</span>
                      </button>
                    )}

                    {isWithheld ? (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 whitespace-nowrap">
                        തടഞ്ഞു
                      </span>
                    ) : isPassed ? (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 whitespace-nowrap">
                        ✓ {studentEval.grade || "PASS"}
                      </span>
                    ) : studentEval.isPending ? (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 whitespace-nowrap">
                        മാർക്ക് നൽകുക
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 whitespace-nowrap">
                        ✕ {studentEval.grade || "FAIL"}
                      </span>
                    )}
                  </div>
                </div>

                {/* SUBJECTS GRID: 1-COL MOBILE, 2-COL LAPTOP 0-SCROLL */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {currentSubjects.map((sub) => {
                    const resolved = resolveSubjectAssessment(sub, student.classLevel || selectedClass, examTerm, examSettings);
                    const { maxMark, passMark, components, hasSplit } = resolved;
                    const markVal = student.subjectMarks ? student.subjectMarks[sub] : undefined;
                    const isAbsent = Boolean(student.absentSubjects?.includes(sub));
                    const displayVal = isAbsent ? "" : (markVal !== null && markVal !== undefined ? String(markVal) : "");
                    const isFailed = !isAbsent && typeof markVal === "number" && markVal < passMark;

                    return (
                      <div
                        key={`st-focus-${student.studentId}-${sub}`}
                        className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 transition ${
                          isFailed
                            ? isDark ? "bg-rose-950/40 border-rose-800" : "bg-rose-50 border-rose-300"
                            : typeof markVal === "number" && !isAbsent
                            ? isDark ? "bg-emerald-950/30 border-emerald-800/80" : "bg-emerald-50/70 border-emerald-200"
                            : isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <span className={`block font-bold text-xs sm:text-sm truncate ${isDark ? "text-white" : "text-slate-900"}`}>
                            {sub}
                          </span>
                          <span className={`text-[11px] font-mono tabular-nums block truncate ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                            Max: {maxMark} · Pass: <strong className={passMark === 20 ? "text-amber-500" : "text-emerald-600"}>{passMark}</strong>
                            {hasSplit ? ` · ${components.map(c => `${c.labelMl}(${c.max})`).join("+")}` : ""}
                          </span>
                        </div>

                        {examSettings.displayMode === "pass_fail_only" ? (
                          <div className={`inline-flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
                            isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                          }`}>
                            <button
                              type="button"
                              onClick={() => handleDirectPassFailChange(student.studentId, sub, "pass")}
                              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black transition cursor-pointer ${
                                student.subjectPassStatus?.[sub] === "pass" || (!isAbsent && typeof markVal === "number" && markVal >= passMark)
                                  ? "bg-emerald-600 text-white"
                                  : "text-slate-400 hover:text-slate-700"
                              }`}
                            >
                              P
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDirectPassFailChange(student.studentId, sub, "fail")}
                              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black transition cursor-pointer ${
                                student.subjectPassStatus?.[sub] === "fail" || (!isAbsent && typeof markVal === "number" && markVal < passMark && markVal > 0)
                                  ? "bg-rose-600 text-white"
                                  : "text-slate-400 hover:text-slate-700"
                              }`}
                            >
                              F
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDirectPassFailChange(student.studentId, sub, "absent")}
                              className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                student.subjectPassStatus?.[sub] === "absent" || isAbsent
                                  ? "bg-amber-600 text-white"
                                  : "text-slate-400 hover:text-slate-700"
                              }`}
                            >
                              Abs
                            </button>
                          </div>
                        ) : examSettings.displayMode === "grades_only" ? (
                          <select
                            value={student.subjectGrades?.[sub] || (isAbsent ? "Absent" : typeof markVal === "number" ? determineGradeFromScore(markVal, maxMark, passMark, examSettings.gradeRules).grade : "-")}
                            onChange={(e) => handleDirectGradeChange(student.studentId, sub, e.target.value)}
                            className={`min-h-[44px] px-2.5 rounded-xl text-xs font-black outline-none border shrink-0 ${
                              isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                            }`}
                          >
                            <option value="-">-</option>
                            <option value="A+">A+</option>
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                            <option value="D">D</option>
                            <option value="F">F</option>
                            <option value="Absent">Abs</option>
                          </select>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {hasSplit && !isAbsent && (
                              <div className="flex flex-wrap items-center gap-1">
                                {components.map((comp, cIdx) => {
                                  const compVal = getStudentComponentMarkValue(student, sub, comp, cIdx);
                                  const colorCls =
                                    comp.kind === "ce"
                                      ? isDark ? "bg-slate-900 border-sky-700/70 text-sky-200" : "bg-sky-50/80 border-sky-300 text-slate-900"
                                      : comp.kind === "practical"
                                      ? isDark ? "bg-slate-900 border-violet-700/70 text-violet-200" : "bg-violet-50/80 border-violet-300 text-slate-900"
                                      : comp.kind === "sub_paper"
                                      ? isDark ? "bg-slate-900 border-amber-700/70 text-amber-200" : "bg-amber-50/70 border-amber-300 text-slate-900"
                                      : isDark ? "bg-slate-900 border-emerald-700/70 text-emerald-200" : "bg-emerald-50/70 border-emerald-300 text-slate-900";
                                  return (
                                    <React.Fragment key={comp.id}>
                                      {cIdx > 0 && <span className="text-[11px] font-bold text-slate-400">+</span>}
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        min={0}
                                        max={comp.max}
                                        value={typeof compVal === "number" ? compVal : ""}
                                        onChange={(e) => handleComponentMarkChange(student.studentId, sub, comp, e.target.value, components)}
                                        placeholder={`${comp.labelMl.slice(0, 3)}(${comp.max})`}
                                        title={`${comp.labelMl} (Max ${comp.max})`}
                                        className={`w-12 min-h-[44px] p-1 rounded-xl text-center font-mono font-bold text-xs outline-none border tabular-nums ${colorCls}`}
                                      />
                                    </React.Fragment>
                                  );
                                })}
                                <span className="text-[11px] font-bold text-slate-400">=</span>
                              </div>
                            )}
                            <div className="relative">
                              <input
                                type="number"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                min={0}
                                max={maxMark}
                                value={displayVal}
                                disabled={isAbsent}
                                onChange={(e) => handleMarkChange(student.studentId, sub, e.target.value)}
                                onWheel={(e) => e.currentTarget.blur()}
                                placeholder={isAbsent ? "ABS" : (hasSplit ? "ആകെ" : "മാർക്ക്")}
                                className={`w-16 sm:w-20 min-h-[44px] p-1.5 rounded-xl text-center font-mono font-bold text-sm outline-none border tabular-nums transition ${
                                  isAbsent
                                    ? "bg-amber-100/90 dark:bg-amber-950/70 border-amber-400 text-amber-900 dark:text-amber-200 font-black cursor-not-allowed"
                                    : isFailed
                                    ? "bg-rose-50 dark:bg-rose-950/80 border-rose-400 text-rose-900 dark:text-rose-200 font-black"
                                    : isDark ? "bg-slate-900 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200"
                                }`}
                              />
                              {isFailed && (
                                <span className="block text-center text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5 leading-none">
                                  തോറ്റു
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleAbsent(student.studentId, sub)}
                              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-black transition cursor-pointer border whitespace-nowrap ${
                                isAbsent
                                  ? "bg-amber-600 hover:bg-amber-700 text-white border-amber-600"
                                  : isDark ? "bg-slate-800 text-slate-400 hover:text-white border-slate-700" : "bg-white hover:bg-amber-100 hover:text-amber-900 text-slate-600 border-slate-200"
                              }`}
                            >
                              {isAbsent ? "✓ Abs" : "Abs"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* FOOTER BAR: LIVE TOTAL + PREV / NEXT STEPPING */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="font-mono tabular-nums">
                    <span className={`font-extrabold ${isDark ? "text-white" : "text-slate-900"}`}>
                      ആകെ: {studentEval.totalMarks}/{studentEval.maxTotalMarks}
                    </span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="font-bold text-emerald-600">{studentEval.percentage}%</span>
                    {student.rank && examSettings.showRank && (
                      <>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="font-bold text-amber-600">Rank #{student.rank}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={focusedIdx <= 0}
                      onClick={() => focusedIdx > 0 && setStudentFocusId(filteredStudents[focusedIdx - 1].studentId)}
                      className={`min-h-[44px] px-3.5 rounded-xl border font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                        isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>മുൻ കുട്ടി</span>
                    </button>
                    <button
                      type="button"
                      disabled={focusedIdx >= filteredStudents.length - 1}
                      onClick={() => focusedIdx < filteredStudents.length - 1 && setStudentFocusId(filteredStudents[focusedIdx + 1].studentId)}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-bold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>അടുത്ത കുട്ടി</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

        </div>
      )}

      {/* TAB 2: TABULATION REGISTER SHEET & PRINT */}
      {activeTab === "tabulation" && (
        <div className="space-y-4">
          
          {/* ACTION BAR */}
          <div className={`no-print border p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
            isDark
              ? "bg-slate-900/90 border-slate-800 text-slate-100"
              : "bg-white border-slate-200 text-slate-900 shadow-xs"
          }`}>
            <div className="flex flex-wrap items-center gap-2">
              <Printer className={`w-4 h-4 shrink-0 ${isDark ? "text-emerald-400" : "text-emerald-700"}`} />
              <span className="font-extrabold">ക്ലാസ്സ് ടാബുലേഷൻ ഷീറ്റ് (A4 Landscape)</span>
              <span className={isDark ? "text-slate-500" : "text-slate-400"} aria-hidden="true">·</span>
              <span className={`font-bold ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>{activeScopeLabel}</span>

              {!loggedInUsthad && availableDivisionsForClass.length > 1 && (
                <div className="flex flex-wrap items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDivision("All")}
                    className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition ${
                      activeDivision === "All"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : isDark
                        ? "bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    All
                  </button>
                  {availableDivisionsForClass.map(div => (
                    <button
                      key={div}
                      type="button"
                      onClick={() => setSelectedDivision(div)}
                      className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold font-mono cursor-pointer border transition ${
                        activeDivision === div
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : isDark
                          ? "bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700"
                          : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                      }`}
                    >
                      {getShortClassDivLabel(selectedClass, div)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className={`min-h-[44px] sm:min-h-[38px] flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
                isDark
                  ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700/80"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}>
                <input
                  type="checkbox"
                  checked={examSettings.showSubColumnsInPrintMarklist !== false}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showSubColumnsInPrintMarklist: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
                <span>ഉപ-കോളങ്ങൾ (40+10)</span>
              </label>
              {canUsthadPrintReports ? (
                <>
                  <button
                    type="button"
                    onClick={handlePrintAllClasses}
                    className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer border transition ${
                      isDark
                        ? "bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300"
                    }`}
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>എല്ലാ ക്ലാസ്സും പ്രിന്റ്</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintActiveClass}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer shadow-xs transition"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>പ്രിന്റ് എടുക്കുക (A4)</span>
                  </button>
                </>
              ) : (
                <span className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>പ്രിന്റ് / PDF അനുമതി സദർ നിയന്ത്രിച്ചിരിക്കുന്നു</span>
                </span>
              )}
            </div>
          </div>

          {/* HIDDEN PRINTABLE CONTENT */}
          <div id="printable-marklist-all" className="absolute -left-[9999px] top-0">
            <PrintableMarklistSheet 
              madrasaName={madrasaName}
              examTitle={examTitle}
              academicYear={academicYear}
              resultsData={resultsData}
              workspaceStudents={workspaceStudents}
              examSettings={examSettings}
              classSignatureLabel={resolvedClassSig}
              headSignatureLabel={resolvedHeadSig}
              orientation="landscape"
              embeddedPrintAll={true}
            />
          </div>

          {/* TABULATION SHEET PAPER (PRINTABLE) */}
          <div id="real-print-content" className="printable-paper-sheet bg-white text-slate-900 border border-slate-300 rounded-3xl p-6 sm:p-10 shadow-2xl space-y-6 print:m-0 print:p-2 print:border-none print:shadow-none">
            
            {/* OFFICIAL HEADER */}
            <div className="text-center border-b-2 border-slate-800 pb-4 space-y-1">
              <div className="text-[11px] font-black text-slate-700 uppercase tracking-widest">
                OFFICIAL EXAMINATION TABULATION REGISTER
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-950 font-display">
                {madrasaName}
              </h2>
              <p className="text-xs text-slate-700 font-bold">
                {madrasaPlace && `${madrasaPlace} • `}
                {madrasaRegNo && `Reg No: ${madrasaRegNo} • `}
                {examTitle} • അധ്യയന വർഷം: {academicYear}
              </p>
              <div className="inline-block mt-1 px-3 py-0.5 bg-slate-100 border border-slate-400 rounded-full text-xs font-black text-slate-800">
                ക്ലാസ്സ്: {activeScopeLabel} • {classStats.boys} Boys (ആൺ) · {classStats.girls} Girls (പെൺ) · ആകെ വിദ്യാർത്ഥികൾ: {activeDivisionStudents.length}
              </div>
            </div>

            {/* REGISTER TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-black border-b border-slate-400 text-[11px]">
                    <th className="p-2 border border-slate-300 text-center w-8">#</th>
                    <th className="p-2 border border-slate-300 w-16 text-center">റോൾ</th>
                    <th className="p-2 border border-slate-300 min-w-[150px]">വിദ്യാർത്ഥിയുടെ പേര്</th>
                    
                    {currentSubjects.map(sub => {
                      const { maxMark, passMark } = getSubjectMarkRules(sub, examSettings, undefined, selectedClass, examTerm);
                      return (
                        <th key={sub} className="p-2 border border-slate-300 text-center min-w-[70px]">
                          <span className="block font-bold">{sub}</span>
                          <span className="text-[11px] font-mono text-slate-600 block tabular-nums">({maxMark} | P:{passMark})</span>
                        </th>
                      );
                    })}

                    <th className="p-2 border border-slate-300 text-center w-16">ആകെ</th>
                    <th className="p-2 border border-slate-300 text-center w-12">%</th>
                    <th className="p-2 border border-slate-300 text-center w-24">ഫലം</th>
                    <th className="p-2 border border-slate-300 text-center w-24">ഗ്രേഡ്</th>
                  </tr>
                </thead>
                <tbody>
                  {activeDivisionStudents.map((st, idx) => {
                    const evalResult = calculateStudentOverallResult(st.subjectMarks || {}, examSettings, st.maxMarks, st.absentSubjects, st.classLevel || selectedClass, examTerm);
                    const isPassed = evalResult.overallResult === "passed";

                    return (
                      <tr key={`${st.studentId}-${st.admissionNumber}-${idx}`} className="hover:bg-slate-50 border-b border-slate-300">
                        <td className="p-2 border border-slate-300 text-center font-mono text-slate-600">{idx + 1}</td>
                        <td className="p-2 border border-slate-300 text-center font-mono font-bold">{st.admissionNumber}</td>
                        <td className="p-2 border border-slate-300">
                          <div className="font-extrabold text-slate-900">{st.name}</div>
                        </td>

                        {currentSubjects.map(sub => {
                          const { passMark } = getSubjectMarkRules(sub, examSettings, undefined, st.classLevel || selectedClass, examTerm);
                          const mark = st.subjectMarks[sub];
                          const isAbsent = Boolean(st.absentSubjects?.includes(sub));
                          const isFail = !isAbsent && typeof mark === "number" && mark < passMark;

                          return (
                            <td key={sub} className={`p-2 border border-slate-300 text-center font-mono font-bold ${
                              isAbsent
                                ? (examSettings.absentFail !== false ? "text-rose-700 bg-rose-50/70" : "text-amber-800 bg-amber-50/70")
                                : isFail ? "text-rose-700 bg-rose-50" : "text-slate-900"
                            }`}>
                              {isAbsent ? (
                                <span className={`px-1.5 py-0.5 rounded text-[11px] font-black tracking-wider inline-block ${
                                  examSettings.absentFail !== false ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"
                                }`}>ABS</span>
                              ) : (mark === undefined || mark === null) ? "-" : mark}
                              {isFail && <span className="text-[11px] text-rose-700 block font-bold">FAIL</span>}
                            </td>
                          );
                        })}

                        <td className="p-2 border border-slate-300 text-center font-mono font-extrabold text-slate-900">
                          {evalResult.totalMarks}
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-mono font-bold text-slate-800">
                          {evalResult.percentage}%
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-extrabold">
                          {st.status === "withheld" ? (
                            <span className="text-amber-800 font-bold">തടഞ്ഞു</span>
                          ) : isPassed ? (
                            <span className="text-emerald-700 font-black">വിജയിച്ചു</span>
                          ) : (
                            <span className="text-rose-700 font-black">തോറ്റു</span>
                          )}
                        </td>
                        <td className="p-2 border border-slate-300 text-center text-xs font-bold text-slate-700">
                          {evalResult.grade || "-"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* SUMMARY PERFORMANCE REGISTER BOX */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-slate-400 p-4 rounded-xl text-xs bg-slate-50 tabular-nums">
              <div>
                <span className="text-slate-600 block text-[11px]">ആകെ വിദ്യാർത്ഥികൾ:</span>
                <span className="font-extrabold font-mono text-slate-900 text-sm">{classStats.total}</span>
              </div>
              <div>
                <span className="text-slate-600 block text-[11px]">പരീക്ഷ എഴുതിയവർ:</span>
                <span className="font-extrabold font-mono text-slate-900 text-sm">{classStats.appeared}</span>
              </div>
              <div>
                <span className="text-slate-600 block text-[11px]">വിജയിച്ചവർ / തോറ്റവർ:</span>
                <span className="font-extrabold font-mono text-emerald-800 text-sm">
                  {classStats.passed} ജയിച്ചു / <span className="text-rose-700">{classStats.failed} തോറ്റു</span>
                </span>
              </div>
              <div>
                <span className="text-slate-600 block text-[11px]">വിജയ ശതമാനം (Pass %):</span>
                <span className="font-black font-mono text-slate-900 text-base">{classStats.passPct}%</span>
              </div>
            </div>

            {/* OFFICIAL SIGNATURE BLOCK */}
            <div className="pt-10 flex items-center justify-between text-xs text-slate-800">
              <div className="text-center space-y-6">
                <div className="h-6"></div>
                <div className="border-t-2 border-slate-800 px-6 font-bold">{resolvedClassSig}</div>
              </div>

              <div className="text-center space-y-6">
                <div className="h-6"></div>
                <div className="border-t-2 border-slate-800 px-6 font-bold">പരീക്ഷാ കൺട്രോളർ / Exam Controller</div>
              </div>

              <div className="text-center space-y-6">
                <div className="h-6"></div>
                <div className="border-t-2 border-slate-800 px-6 font-bold">{resolvedHeadSig}</div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* TAB 3: EXAM SETTINGS VIEW */}
      {activeTab === "settings" && (
        <div className={`border p-6 sm:p-8 rounded-3xl space-y-8 max-w-4xl mx-auto shadow-2xl transition ${
          isDark ? "bg-slate-900/90 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900 shadow-xl"
        }`}>
          
          <div className={`border-b pb-4 flex flex-wrap items-center justify-between gap-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <div className="flex items-center gap-3">
              <span className={`p-2.5 rounded-2xl border ${
                isDark ? "bg-emerald-950 text-emerald-400 border-emerald-800/60" : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}>
                <Settings className="w-5 h-5" />
              </span>
              <div>
                <h3 className={`text-lg font-black ${isDark ? "text-white" : "text-slate-900"}`}>പരീക്ഷാ & പാസ്സ് മാർക്ക് ക്രമീകരണങ്ങൾ</h3>
                <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>പരമാവധി മാർക്ക്, പാസ്സ് മാർക്ക്, ഖുർആൻ പ്രത്യേക നിബന്ധനകൾ, പ്രദർശന രീതികൾ</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("mark_entry")}
              className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                isDark ? "bg-slate-800 hover:bg-slate-700 text-slate-200" : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
              }`}
            >
              തിരികെ മാർക്ക് എൻട്രിയിലേക്ക്
            </button>
          </div>

          {/* SUB-SETTINGS TABS NAVIGATION BAR */}
          <div className={`p-2 rounded-2xl border transition-colors ${
            isDark ? "bg-slate-950/80 border-slate-800" : "bg-slate-100/90 border-slate-200"
          }`}>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
              {[
                { id: "general" as const, label: "പൊതു വിവരങ്ങൾ" },
                { id: "marks_rules" as const, label: "മാർക്ക് & നിയമം" },
                { id: "scheduling" as const, label: "റിലീസ് ഷെഡ്യൂൾ" },
                { id: "portal_security" as const, label: "പോർട്ടൽ & PIN" },
                { id: "attendance" as const, label: "പ്രവർത്തി ദിനം" },
                { id: "staff_pins" as const, label: "ഉസ്താദ് ചുമതല" },
                { id: "all" as const, label: "എല്ലാം കാണുക" },
              ].map(sub => {
                const isActive = settingsSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSettingsSubTab(sub.id)}
                    className={`min-h-[44px] sm:min-h-[38px] py-2 px-3 rounded-xl text-center transition flex items-center justify-center cursor-pointer border text-xs font-bold whitespace-nowrap ${
                      isActive
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                        : isDark
                        ? "bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800"
                        : "bg-white border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{sub.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. GENERAL EXAM METADATA */}
          {(settingsSubTab === "general" || settingsSubTab === "all") && (
            <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">1. പൊതു പരീക്ഷാ വിവരങ്ങൾ</h4>
                <p className="text-xs text-slate-500">പരീക്ഷാ നാമം, അധ്യയന വർഷം, പരീക്ഷാ ടേം എന്നിവ ക്രമീകരിക്കാം.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  പരീക്ഷാ നാമം (Exam Title):
                </label>
                <input
                  type="text"
                  value={examTitle || ""}
                  onChange={(e) => setExamTitle(e.target.value)}
                  className={`w-full border p-2.5 rounded-xl font-bold outline-none ${
                    isDark ? "bg-slate-900 border-slate-700 text-white focus:ring-2 focus:ring-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500"
                  }`}
                  placeholder="ഉദാ: പാദവാർഷിക പരീക്ഷാ ഫലം 2026"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  അധ്യയന വർഷം (Academic Year):
                </label>
                <input
                  type="text"
                  value={academicYear || ""}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className={`w-full border p-2.5 rounded-xl font-mono outline-none ${
                    isDark ? "bg-slate-900 border-slate-700 text-white focus:ring-2 focus:ring-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500"
                  }`}
                  placeholder="2025-2026"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  പരീക്ഷാ ടേം (Exam Term):
                </label>
                <select
                  value={examTerm}
                  onChange={(e) => handleExamTermChange(e.target.value as ExamTermType)}
                  className={`w-full border p-2.5 rounded-xl outline-none font-bold ${
                    isDark ? "bg-slate-900 border-slate-700 text-white focus:ring-2 focus:ring-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500"
                  }`}
                >
                  <option value="quarterly">പാദവാർഷിക പരീക്ഷ (Quarterly)</option>
                  <option value="half_yearly">അർദ്ധവാർഷിക പരീക്ഷ (Half Yearly)</option>
                  <option value="annual">വാർഷിക പൊതുപരീക്ഷ (Annual)</option>
                  <option value="model">മോഡൽ പരീക്ഷ (Model Exam)</option>
                </select>
              </div>
            </div>

            {!loggedInUsthad && onUpdateActiveExamTerm && (
              <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                isDark ? "bg-slate-900 border-slate-800 text-slate-300" : "bg-white border-slate-200 text-slate-700"
              }`}>
                <div className="min-w-0">
                  <span className="font-extrabold block text-slate-900 dark:text-white">
                    സദർ നിശ്ചയിച്ച സജീവ പരീക്ഷ (Default for Usthad Portal):{" "}
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {getExamTermLabelMl(propActiveExamTerm || examTerm)}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    ക്ലാസ് ഉസ്താദ് പോർട്ടൽ തുറക്കുമ്പോൾ ഡിഫോൾട്ടായി തുറക്കേണ്ട പരീക്ഷയാണിത്.
                  </span>
                </div>
                {propActiveExamTerm !== examTerm ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateActiveExamTerm(examTerm);
                      setFeedback(`✓ ${getExamTermLabelMl(examTerm)} ക്ലാസ് ഉസ്താദുമാർക്കുള്ള സജീവ പരീക്ഷയായി സജ്ജമാക്കി!`);
                      setTimeout(() => setFeedback(null), 3500);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shrink-0 cursor-pointer transition"
                  >
                    ✓ {getExamTermLabelMl(examTerm)} സജീവ ടേം ആക്കുക
                  </button>
                ) : (
                  <span className="px-3 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-extrabold text-[11px] shrink-0">
                    ✓ നിലവിൽ സജീവം
                  </span>
                )}
              </div>
            )}
          </div>
          )}

          {/* 2. MARKS & PASS CRITERIA (EXPANDABLE ACCORDION) */}
          {(settingsSubTab === "marks_rules" || settingsSubTab === "all") && (
            <div className={`p-6 rounded-2xl border space-y-6 ${isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">📊</span>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">2. മാർക്കുകളും പാസ്സ് മാനദണ്ഡങ്ങളും</h4>
                  <p className="text-xs text-slate-500">ഡിഫോൾട്ട് മാർക്കുകൾ, വിഷയ പാസ്സ് നിബന്ധനകൾ, ഗ്രേഡ് കാൽകുലേഷൻ എന്നിവ ക്രമീകരിക്കാം.</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCard2Expanded(!isCard2Expanded)}
                className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0 border ${
                  isCard2Expanded
                    ? (isDark ? "bg-slate-800 text-white border-slate-700 hover:bg-slate-700" : "bg-slate-200 text-slate-900 border-slate-300 hover:bg-slate-300")
                    : (isDark ? "bg-emerald-950 text-emerald-300 border-emerald-800 hover:bg-emerald-900" : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100")
                }`}
              >
                <span>{isCard2Expanded ? "ചുരുക്കുക ▲" : "അഡ്വാൻസ്ഡ് നിയമങ്ങൾ കാണുക ▼"}</span>
              </button>
            </div>

            {!isCard2Expanded ? (
              <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    ഡിഫോൾട്ട് മാർക്ക്: <span className="font-mono text-emerald-600 dark:text-emerald-400 font-extrabold">{examSettings.defaultMaxMark}</span>
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    പാസ്സ് മാർക്ക്: <span className="font-mono text-emerald-600 dark:text-emerald-400 font-extrabold">{examSettings.defaultPassMark}</span>
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-amber-600 dark:text-amber-400 font-bold">
                    ഖുർആൻ: 20 പാസ്സ്
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className={`font-bold ${examSettings.absentFail !== false ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`}>
                    അബ്സെന്റ് (Abs): {examSettings.absentFail !== false ? "ഫെയിൽ ആകും" : "ഫെയിൽ ആകില്ല"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCard2Expanded(true)}
                  className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer text-xs"
                >
                  മാറ്റങ്ങൾ വരുത്തുക ➔
                </button>
              </div>
            ) : (
              <>
                {/* SADAR QUICK EXAM PRESETS & ONE-SWITCH FULL-TE OVERRIDE */}
                <div className={`p-4 rounded-2xl border space-y-4 ${
                  isDark ? "bg-slate-900/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className={`font-extrabold text-xs sm:text-sm ${isDark ? "text-white" : "text-slate-900"}`}>
                        മോഡൽ / പ്രാദേശിക പരീക്ഷാ വേഗത്തിലുള്ള സെറ്റിംഗ്സ് (Quick Presets & Local Override)
                      </h5>
                      <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                        സൂപ്പർ അഡ്മിൻ 50 മാർക്ക് സെറ്റ് ചെയ്താലും, മദ്റസാ തലത്തിൽ മോഡൽ പരീക്ഷയോ ടേം പരീക്ഷയോ നടത്തുമ്പോൾ 25, 30, 100 പോലുള്ള മാർക്ക് 1-ക്ലിക്കിൽ മാറ്റാം:
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetRulesToSuperAdmin}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                        isDark
                          ? "bg-amber-950/60 border-amber-700 text-amber-300 hover:bg-amber-900"
                          : "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>സൂപ്പർ അഡ്മിൻ ഡിഫോൾട്ടിലേക്ക് മടങ്ങുക</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { max: 25, label: "25 മാർക്ക് (മോഡൽ)" },
                      { max: 30, label: "30 മാർക്ക്" },
                      { max: 50, label: "50 മാർക്ക് (ബോർഡ്)" },
                      { max: 100, label: "100 മാർക്ക്" },
                    ].map((preset) => {
                      const isActive = examSettings.defaultMaxMark === preset.max;
                      return (
                        <button
                          key={preset.max}
                          type="button"
                          onClick={() => handleApplyQuickExamPreset(preset.max)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            isActive
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                              : isDark
                              ? "bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800"
                              : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-emerald-50"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* ONE-SWITCH FULL-TE OVERRIDE */}
                  <div className={`pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDark ? "border-slate-800" : "border-slate-200"
                  }`}>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 rounded-md text-[11px] font-black">
                          Full TE
                        </span>
                        <h6 className={`font-extrabold text-xs ${isDark ? "text-white" : "text-slate-900"}`}>
                          CE / പ്രാക്ടിക്കൽ ഒഴിവാക്കി മുഴുവൻ മാർക്കും എഴുത്തുപരീക്ഷ (TE) ആയി നൽകുക
                        </h6>
                      </div>
                      <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                        ഓൺ ആക്കിയാൽ സൂപ്പർ അഡ്മിൻ സെറ്റ് ചെയ്ത TE+CE+Practical മാർക്കുകൾ ഒറ്റ TE മാർക്കായി ലയിക്കും (ഉദാ: 30+10+10 → 50 TE).
                      </p>
                      {examSettings.ignoreCePracticalSplits && (
                        <label className="inline-flex items-center gap-2 pt-1 cursor-pointer text-[11px] font-bold text-sky-700 dark:text-sky-300">
                          <input
                            type="checkbox"
                            checked={Boolean(examSettings.collapseAllSplitsToTe)}
                            onChange={(e) =>
                              applySettingsToResults({
                                ...examSettings,
                                collapseAllSplitsToTe: e.target.checked,
                              })
                            }
                            className="w-3.5 h-3.5 accent-sky-600 rounded cursor-pointer"
                          />
                          <span>ഉപപാഠം പോലുള്ള സബ്-പേപ്പറുകളും TE-യിൽ ലയിപ്പിക്കുക (Collapse Sub-papers too)</span>
                        </label>
                      )}
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(examSettings.ignoreCePracticalSplits)}
                      onClick={() =>
                        applySettingsToResults({
                          ...examSettings,
                          ignoreCePracticalSplits: !examSettings.ignoreCePracticalSplits,
                        })
                      }
                      className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer rounded-full p-1"
                    >
                      <span className={`text-xs font-black whitespace-nowrap ${
                        examSettings.ignoreCePracticalSplits
                          ? "text-sky-600 dark:text-sky-400"
                          : "text-slate-500 dark:text-slate-400"
                      }`}>
                        {examSettings.ignoreCePracticalSplits ? "ON (മുഴുവൻ TE)" : "OFF (ബോർഡ് വിഭജനം)"}
                      </span>
                      <span className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border-2 transition-colors duration-200 ${
                        examSettings.ignoreCePracticalSplits
                          ? "bg-sky-600 border-sky-600"
                          : isDark
                          ? "bg-slate-700 border-slate-600"
                          : "bg-slate-300 border-slate-300"
                      }`}>
                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                          examSettings.ignoreCePracticalSplits ? "translate-x-7" : "translate-x-1"
                        }`} />
                      </span>
                    </button>
                  </div>
                </div>

                {/* SECTION B: GLOBAL MARKS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={`block font-bold text-xs mb-1 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                      ഡിഫോൾട്ട് പരമാവധി മാർക്ക് (Default Max Mark):
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="200"
                      value={examSettings.defaultMaxMark}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 50;
                        applySettingsToResults({
                          ...examSettings,
                          defaultMaxMark: val,
                          useLocalMaxOverride: val !== 50,
                        });
                      }}
                      className={`w-full border p-2.5 rounded-xl font-mono font-bold outline-none text-sm transition ${
                        isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-600 focus:bg-white"
                      }`}
                    />
                    <span className={`text-[11px] ${isDark ? "text-slate-500" : "text-slate-500"}`}>മദ്റസാ പരീക്ഷകൾക്ക് സാധാരണയായി 50 ആണ്.</span>
                  </div>

                  <div>
                    <label className={`block font-bold text-xs mb-1 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                      ഡിഫോൾട്ട് പാസ്സ് മാർക്ക് (Default Pass Mark):
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={examSettings.defaultMaxMark}
                      value={examSettings.defaultPassMark}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 18;
                        applySettingsToResults({ ...examSettings, defaultPassMark: val });
                      }}
                      className={`w-full border p-2.5 rounded-xl font-mono font-bold outline-none text-sm transition ${
                        isDark ? "bg-slate-950 border-slate-700 text-emerald-400 focus:border-emerald-500" : "bg-slate-50 border-slate-300 text-emerald-700 focus:border-emerald-600 focus:bg-white"
                      }`}
                    />
                    <span className={`text-[11px] ${isDark ? "text-slate-500" : "text-slate-500"}`}>50-ൽ 18 മാർക്കാണ് സാധാരണ പാസ്സ് മാർക്ക്.</span>
                  </div>
                </div>

                {/* ABSENT EVALUATION RULE TOGGLE */}
                <div className={`p-4 rounded-2xl border transition ${
                  isDark ? "bg-slate-900/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 rounded-md text-xs font-black">
                          Abs
                        </span>
                        <h5 className={`font-extrabold text-xs sm:text-sm ${isDark ? "text-white" : "text-slate-900"}`}>
                          അബ്സെന്റ് (Absent) ഫെയിൽ ആയി കണക്കാക്കുക (Mark Absent as Fail)
                        </h5>
                      </div>
                      <p className={`text-[11px] leading-relaxed max-w-xl ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                        {examSettings.absentFail !== false 
                          ? "✓ നിലവിൽ പരീക്ഷ എഴുതാത്ത കുട്ടികൾ (Abs) ഫെയിൽ (തോറ്റു) ആയി കണക്കാക്കപ്പെടുന്നു (Samastha ബോർഡ് രീതി)." 
                          : "⚠️ അബ്സെന്റ് രേഖപ്പെടുത്തിയാലും കുട്ടിയെ ഫെയിൽ ആക്കില്ല; പ്രത്യേക 'Absent' സ്റ്റാറ്റസ് ആയി തുടരും."}
                      </p>
                    </div>

                    {(() => {
                      const isAbsentFailOn = examSettings.absentFail !== false;
                      return (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isAbsentFailOn}
                          aria-label="അബ്സെന്റ് (Absent) ഫെയിൽ ആയി കണക്കാക്കുക"
                          onClick={() => applySettingsToResults({ ...examSettings, absentFail: !isAbsentFailOn })}
                          className="inline-flex items-center gap-3 shrink-0 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-full p-1"
                        >
                          <span className={`text-xs font-black tracking-wide whitespace-nowrap ${
                            isAbsentFailOn
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-500 dark:text-slate-400"
                          }`}>
                            {isAbsentFailOn ? "ON (ഫെയിൽ ആക്കും)" : "OFF (ഫെയിൽ ആക്കില്ല)"}
                          </span>
                          <span className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border-2 transition-colors duration-200 ${
                            isAbsentFailOn
                              ? "bg-rose-600 border-rose-600"
                              : isDark
                              ? "bg-slate-700 border-slate-600"
                              : "bg-slate-300 border-slate-300"
                          }`}>
                            <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                              isAbsentFailOn ? "translate-x-7" : "translate-x-1"
                            }`} />
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {/* SECTION C: SUBJECT SPECIFIC RULES (QURAN 20, ETC.) */}
                <div className={`space-y-3 pt-4 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                        വിഷയാടിസ്ഥാനത്തിലുള്ള പ്രത്യേക നിബന്ധനകൾ (Subject-wise Rules):
                      </label>
                      <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                        സൂപ്പർ അഡ്മിൻ സിലബസ് ബ്ലൂപ്രിന്റ് ഓട്ടോമാറ്റിക്കായി സിങ്ക് ചെയ്യപ്പെടും; മദ്റസാ തലത്തിൽ ആവശ്യമെങ്കിൽ ഇവിടെ കസ്റ്റമൈസ് ചെയ്യാം:
                      </p>
                    </div>
                  </div>

                  <div className={`overflow-x-auto border rounded-2xl ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b font-bold ${isDark ? "bg-slate-950 text-slate-400 border-slate-800" : "bg-slate-100 text-slate-700 border-slate-200"}`}>
                          <th className="p-3">വിഷയം (Subject)</th>
                          <th className="p-3 text-center w-28">പരമാവധി</th>
                          <th className="p-3 text-center w-28">പാസ്സ്</th>
                          <th className="p-3 text-left">ഉപ-മാർക്ക് വിഭജനം (Term Blueprint / Split)</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDark ? "divide-slate-800/60" : "divide-slate-200"}`}>
                        {currentSubjects.map(sub => {
                          const resolved = resolveSubjectAssessment(sub, selectedClass, examTerm, examSettings);
                          const { maxMark, passMark, source, components, hasSplit } = resolved;
                          const existingRule = examSettings.subjectRules?.[sub];
                          const existingSplit = existingRule?.markSplit;
                          const syllabusSub = getSubjectsForClass(selectedClass).find(
                            (s) => s.nameMl.trim().toLowerCase() === sub.trim().toLowerCase()
                          );
                          const effectiveSplit = existingSplit ?? syllabusSub?.markSplit;
                          const isSplitEnabled = Boolean(effectiveSplit?.enabled);
                          return (
                            <tr key={sub} className={isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50"}>
                              <td className={`p-3 font-bold ${isDark ? "text-white" : "text-slate-900"}`}>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <BookOpen className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-emerald-400" : "text-emerald-600"}`} />
                                  <span>{sub}</span>
                                  <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                                    source === "sadar_custom"
                                      ? isDark ? "bg-amber-950 text-amber-300" : "bg-amber-100 text-amber-800"
                                      : source === "superadmin_term"
                                      ? isDark ? "bg-emerald-950 text-emerald-300" : "bg-emerald-100 text-emerald-800"
                                      : source === "superadmin_default"
                                      ? isDark ? "bg-sky-950 text-sky-300" : "bg-sky-100 text-sky-800"
                                      : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-200 text-slate-700"
                                  }`}>
                                    {source === "sadar_custom"
                                      ? "സദർ കസ്റ്റം"
                                      : source === "superadmin_term"
                                      ? "സൂപ്പർ അഡ്മിൻ (ടേം)"
                                      : source === "superadmin_default"
                                      ? "സൂപ്പർ അഡ്മിൻ"
                                      : "ബോർഡ്"}
                                  </span>
                                  {existingRule?.isCustomOverride && (
                                    <button
                                      type="button"
                                      onClick={() => handleResetSingleSubjectRule(sub)}
                                      className="text-[11px] underline text-amber-600 dark:text-amber-400 font-bold cursor-pointer"
                                    >
                                      റീസെറ്റ്
                                    </button>
                                  )}
                                </div>
                                {hasSplit && (
                                  <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                                    {components.map((c) => `${c.labelMl}: ${c.max}`).join(" + ")}
                                  </div>
                                )}
                                {passMark > examSettings.defaultPassMark && (
                                  <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                                    isDark ? "bg-amber-950 text-amber-300" : "bg-amber-100 text-amber-800"
                                  }`}>
                                    പ്രത്യേക പാസ്സ്: {passMark}
                                  </span>
                                )}
                              </td>

                              <td className="p-2 text-center">
                                <input
                                  type="number"
                                  min="10"
                                  max="200"
                                  value={maxMark}
                                  onChange={(e) => {
                                    const newMax = parseInt(e.target.value, 10) || examSettings.defaultMaxMark;
                                    handleUpdateSubjectRule(sub, newMax, passMark);
                                  }}
                                  className={`w-16 p-1.5 border rounded-lg text-center font-mono font-bold text-xs outline-none transition ${
                                    isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                                  }`}
                                />
                              </td>

                              <td className="p-2 text-center">
                                <input
                                  type="number"
                                  min="1"
                                  max={maxMark}
                                  value={passMark}
                                  onChange={(e) => {
                                    const newPass = parseInt(e.target.value, 10) || examSettings.defaultPassMark;
                                    handleUpdateSubjectRule(sub, maxMark, newPass);
                                  }}
                                  className={`w-16 p-1.5 border rounded-lg text-center font-mono font-bold text-xs outline-none transition ${
                                    passMark === 20
                                      ? (isDark ? "bg-slate-950 border-amber-500 text-amber-300" : "bg-amber-50 border-amber-400 text-amber-800")
                                      : (isDark ? "bg-slate-950 border-slate-700 text-emerald-400" : "bg-white border-slate-300 text-emerald-700")
                                  }`}
                                />
                              </td>

                              <td className="p-2">
                                <div className="space-y-1.5">
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[11px]">
                                    <input
                                      type="checkbox"
                                      checked={isSplitEnabled}
                                      onChange={(e) => {
                                        handleUpdateSubjectSplit(sub, {
                                          enabled: e.target.checked,
                                          mainLabelMl: effectiveSplit?.mainLabelMl || sub.replace(/\(.*\)/, "").trim(),
                                          mainMax: effectiveSplit?.mainMax ?? 40,
                                          subLabelMl: effectiveSplit?.subLabelMl || "ഉപപാഠം",
                                          subMax: effectiveSplit?.subMax ?? 10,
                                          examScope: effectiveSplit?.examScope || "all",
                                        });
                                      }}
                                      className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                                    />
                                    <span>{isSplitEnabled ? "സബ്-മാർക്ക് ON" : "സബ്-മാർക്ക് ചേർക്കുക"}</span>
                                  </label>

                                  {isSplitEnabled && effectiveSplit && (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                      <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={effectiveSplit.mainMax}
                                        onChange={(e) => handleUpdateSubjectSplit(sub, { ...effectiveSplit, mainMax: parseInt(e.target.value, 10) || 40 })}
                                        title="പ്രധാന മാർക്ക്"
                                        className={`w-12 px-1.5 py-1 border rounded-lg text-center font-mono font-bold text-[11px] ${
                                          isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                                        }`}
                                      />
                                      <span className="text-[11px] font-bold text-slate-400">+</span>
                                      <input
                                        type="text"
                                        value={effectiveSplit.subLabelMl}
                                        onChange={(e) => handleUpdateSubjectSplit(sub, { ...effectiveSplit, subLabelMl: e.target.value })}
                                        placeholder="ഉപപാഠം / CE"
                                        className={`w-20 px-1.5 py-1 border rounded-lg font-bold text-[11px] ${
                                          isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                                        }`}
                                      />
                                      <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={effectiveSplit.subMax}
                                        onChange={(e) => handleUpdateSubjectSplit(sub, { ...effectiveSplit, subMax: parseInt(e.target.value, 10) || 10 })}
                                        title="ഉപ-മാർക്ക്"
                                        className={`w-12 px-1.5 py-1 border rounded-lg text-center font-mono font-bold text-[11px] ${
                                          isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                                        }`}
                                      />
                                      <select
                                        value={effectiveSplit.examScope}
                                        onChange={(e) => handleUpdateSubjectSplit(sub, { ...effectiveSplit, examScope: e.target.value as "all" | "annual_only" })}
                                        className={`px-1.5 py-1 border rounded-lg text-[11px] font-bold ${
                                          isDark ? "bg-slate-950 border-slate-700 text-slate-200" : "bg-white border-slate-300 text-slate-800"
                                        }`}
                                      >
                                        <option value="all">എല്ലാ പരീക്ഷയ്ക്കും</option>
                                        <option value="annual_only">വാർഷികം മാത്രം</option>
                                      </select>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* SECTION C2: GRADE RULES (ഔദ്യോഗിക ബോർഡ് ഗ്രേഡ് നിയമങ്ങളും കസ്റ്റമൈസേഷനും) */}
                <div className={`space-y-4 pt-4 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-500" />
                        <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                          ഗ്രേഡ് നിശ്ചയിക്കുന്ന വിധം & കസ്റ്റമൈസേഷൻ (Grade Scale & Determination):
                        </label>
                      </div>
                      <p className={`text-[11px] mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                        ഔദ്യോഗിക സമസ്ത മദ്റസാ ബോർഡ് സർക്കുലർ പ്രകാരമുള്ള ഗ്രേഡ് ക്രമവും, നിങ്ങളുടെ ആവശ്യാനുസരണം മാറ്റങ്ങൾ വരുത്താനുള്ള സൗകര്യവും:
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetGradeRulesToOfficial}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                          isDark 
                            ? "bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800" 
                            : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50 shadow-xs"
                        }`}
                        title="ഔദ്യോഗിക ബോർഡ് സർക്കുലറിലെ മാനദണ്ഡങ്ങളിലേക്ക് റീസെറ്റ് ചെയ്യുക"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
                        <span>ബോർഡ് ക്രമം റീസെറ്റ്</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleAddGradeRule}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-xs cursor-pointer ${
                          isDark 
                            ? "bg-emerald-600 hover:bg-emerald-500 text-white" 
                            : "bg-emerald-700 hover:bg-emerald-800 text-white"
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>പുതിയ ഗ്രേഡ്</span>
                      </button>
                    </div>
                  </div>

                  {/* OFFICIAL BOARD CIRCULAR NOTICE & SPECIAL 20 MARK SUBJECTS SHORTCUT */}
                  <div className={`p-4 rounded-2xl border text-xs space-y-2.5 ${
                    isDark ? "bg-amber-950/30 border-amber-800/40 text-amber-200" : "bg-amber-50/80 border-amber-200 text-amber-950"
                  }`}>
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-1.5 flex-1">
                        <div className="font-extrabold text-xs flex items-center justify-between">
                          <span>ബോർഡ് സർക്കുലർ പ്രകാരമുള്ള പ്രധാന നിബന്ധനകൾ (Official Board Circular):</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed opacity-90">
                          <li>
                            <strong>D+ ഉം അതിനു മുകളിലും</strong> ഗ്രേഡ് ലഭിച്ചവരെ മാത്രമേ <strong>വിജയികളായി</strong> പരിഗണിക്കൂ. (D ഗ്രേഡ് = പരാജയം / തോറ്റു).
                          </li>
                          <li>
                            <strong>രണ്ടു മുതൽ ഏഴുവരെ ക്ലാസുകളിൽ ഖുർആനിനും ഒന്നാം തരത്തിലെ തഫ്ഹീമുത്തിലാവക്കും ദുറൂസ് അറബി മലയാളത്തിനും കേട്ടെഴുത്തിനും</strong> ജയിക്കുന്നതിനാവശ്യമായ D+ ഗ്രേഡ് ലഭിക്കാൻ <strong>20 മാർക്ക്</strong> നിർബന്ധമാണ്.
                          </li>
                        </ul>
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={handleApplyOfficialSpecialSubjectRules}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                              isDark 
                                ? "bg-amber-900/60 border-amber-600 text-amber-200 hover:bg-amber-800" 
                                : "bg-white border-amber-300 text-amber-900 hover:bg-amber-100 shadow-xs"
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                            <span>ഈ 4 വിഷയങ്ങൾക്കും 20 പാസ്സ് മാർക്ക് നിശ്ചയിക്കുക (Apply 20 Pass Mark Rule)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* VISUAL BOARD LADDER PREVIEW */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    {currentGradeRules.map((gr) => (
                      <div 
                        key={gr.id}
                        className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-between ${
                          gr.isPass 
                            ? (isDark ? "bg-slate-900/60 border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800")
                            : (isDark ? "bg-rose-950/30 border-rose-900/50 text-rose-300" : "bg-rose-50 border-rose-200 text-rose-900")
                        }`}
                      >
                        <div className={`text-base font-black px-2.5 py-0.5 rounded-md ${
                          gr.grade === "A+" ? "bg-emerald-500 text-white" :
                          gr.grade === "A" ? "bg-emerald-600 text-white" :
                          gr.grade === "B+" ? "bg-blue-500 text-white" :
                          gr.grade === "B" ? "bg-blue-600 text-white" :
                          gr.grade === "C+" ? "bg-amber-500 text-white" :
                          gr.grade === "C" ? "bg-amber-600 text-white" :
                          gr.grade === "D+" ? "bg-slate-600 text-white" :
                          "bg-rose-600 text-white"
                        }`}>
                          {gr.grade}
                        </div>
                        <div className="text-[11px] font-bold mt-1 font-mono">
                          {gr.minMark}-{gr.maxMark} <span className="text-[11px] font-normal text-slate-500">({gr.minPercentage}%)</span>
                        </div>
                        <span className={`text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full mt-1 ${
                          gr.isPass 
                            ? (isDark ? "bg-emerald-950 text-emerald-300" : "bg-emerald-100 text-emerald-800")
                            : (isDark ? "bg-rose-950 text-rose-300" : "bg-rose-100 text-rose-800")
                        }`}>
                          {gr.isPass ? "വിജയം" : "പരാജയം"}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* EDITABLE GRADE RULES TABLE */}
                  <div className={`overflow-x-auto border rounded-2xl ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b font-bold ${isDark ? "bg-slate-950 text-slate-400 border-slate-800" : "bg-slate-100 text-slate-700 border-slate-200"}`}>
                          <th className="p-3 w-24">ഗ്രേഡ്</th>
                          <th className="p-3 text-center w-48">മാർക്ക് പരിധി (50-ൽ)</th>
                          <th className="p-3 text-center w-40">ശതമാനം (%)</th>
                          <th className="p-3 text-center w-36">വിജയ പദവി</th>
                          <th className="p-3 text-center w-20">ആക്ഷൻ</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDark ? "divide-slate-800/60" : "divide-slate-200"}`}>
                        {currentGradeRules.map((rule) => {
                          return (
                            <tr key={rule.id} className={isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50"}>
                              {/* GRADE SYMBOL */}
                              <td className="p-2.5">
                                <input
                                  type="text"
                                  value={rule.grade}
                                  onChange={(e) => handleUpdateGradeRule(rule.id, { grade: e.target.value.trim().toUpperCase(), label: e.target.value.trim().toUpperCase() })}
                                  className={`w-16 p-1.5 border rounded-lg font-black text-center text-xs outline-none transition ${
                                    isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                                  }`}
                                />
                              </td>

                              {/* MIN / MAX MARK */}
                              <td className="p-2.5 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={rule.minMark}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10) || 0;
                                      handleUpdateGradeRule(rule.id, { minMark: val });
                                    }}
                                    className={`w-16 p-1.5 border rounded-lg text-center font-mono font-bold text-xs outline-none transition ${
                                      isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                                    }`}
                                  />
                                  <span className="text-slate-400 font-bold">-</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={rule.maxMark}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10) || 0;
                                      handleUpdateGradeRule(rule.id, { maxMark: val });
                                    }}
                                    className={`w-16 p-1.5 border rounded-lg text-center font-mono font-bold text-xs outline-none transition ${
                                      isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                                    }`}
                                  />
                                </div>
                              </td>

                              {/* MIN / MAX PERCENTAGE */}
                              <td className="p-2.5 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={rule.minPercentage}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10) || 0;
                                      handleUpdateGradeRule(rule.id, { minPercentage: val });
                                    }}
                                    className={`w-14 p-1.5 border rounded-lg text-center font-mono text-xs outline-none transition ${
                                      isDark ? "bg-slate-950 border-slate-700 text-slate-300 focus:border-emerald-500" : "bg-white border-slate-300 text-slate-700 focus:border-emerald-600"
                                    }`}
                                  />
                                  <span className="text-slate-400">%</span>
                                  <span className="text-slate-400 font-bold">-</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={rule.maxPercentage}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10) || 0;
                                      handleUpdateGradeRule(rule.id, { maxPercentage: val });
                                    }}
                                    className={`w-14 p-1.5 border rounded-lg text-center font-mono text-xs outline-none transition ${
                                      isDark ? "bg-slate-950 border-slate-700 text-slate-300 focus:border-emerald-500" : "bg-white border-slate-300 text-slate-700 focus:border-emerald-600"
                                    }`}
                                  />
                                  <span className="text-slate-400">%</span>
                                </div>
                              </td>

                              {/* PASS OR FAIL TOGGLE */}
                              <td className="p-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateGradeRule(rule.id, { isPass: !rule.isPass })}
                                  className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                                    rule.isPass 
                                      ? (isDark ? "bg-emerald-950 border-emerald-800 text-emerald-300 hover:bg-emerald-900" : "bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200")
                                      : (isDark ? "bg-rose-950 border-rose-800 text-rose-300 hover:bg-rose-900" : "bg-rose-100 border-rose-300 text-rose-800 hover:bg-rose-200")
                                  }`}
                                >
                                  {rule.isPass ? "✓ വിജയം (Pass)" : "✕ തോറ്റു (Fail)"}
                                </button>
                              </td>

                              {/* DELETE BUTTON */}
                              <td className="p-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGradeRule(rule.id)}
                                  className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                    isDark ? "border-slate-800 text-slate-500 hover:text-rose-400 hover:border-rose-900" : "border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300"
                                  }`}
                                  title="ഈ ഗ്രേഡ് ഒഴിവാക്കുക"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
          )}

          {/* 3. SCHEDULE RELEASE & CLASS-WISE PUBLISHING */}
          {(settingsSubTab === "scheduling" || settingsSubTab === "all") && (
            <div className={`p-6 rounded-2xl border space-y-6 ${isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">⏳</span>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      3. ഫലപ്രഖ്യാപന ഷെഡ്യൂളും ക്ലാസ്സ് പബ്ലിഷിംഗും
                    </h4>
                    <p className="text-xs text-slate-500">
                      നിർദ്ദിഷ്ട സമയത്ത് ഫലം ഓട്ടോമാറ്റിക് ആയി പുറത്തുവിടാനും, ഓരോ ക്ലാസ്സിന്റെയും ഫലം പ്രത്യേകം പബ്ലിഷ് / അൺപബ്ലിഷ് ചെയ്യാനും സാധിക്കും.
                    </p>
                  </div>
                </div>
              </div>

              {/* 1. SCHEDULE RELEASE & LIVE COUNTDOWN */}
              <div className={`border p-4 sm:p-5 rounded-2xl space-y-4 ${
                isDark ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">⏰</span>
                    <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                      ഫലപ്രഖ്യാപനം ഷെഡ്യൂൾ ചെയ്യുക & കൗണ്ട്ഡൗൺ (Schedule Release & Countdown)
                    </label>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examSettings.scheduleEnabled}
                      onChange={(e) => applySettingsToResults({ ...examSettings, scheduleEnabled: e.target.checked })}
                      className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span className={`text-xs font-bold ${examSettings.scheduleEnabled ? "text-emerald-600 dark:text-emerald-400" : (isDark ? "text-slate-400" : "text-slate-500")}`}>
                      {examSettings.scheduleEnabled ? "ഷെഡ്യൂളിംഗ് ഓൺ" : "ഷെഡ്യൂളിംഗ് ഓഫ്"}
                    </span>
                  </label>
                </div>

                <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  നിർദ്ദിഷ്ട തീയതിയിലും സമയത്തും കൃത്യമായി റിസൾട്ട് ഓൺ ആക്കാനും, അതുവരെ പബ്ലിക് ലിങ്കിൽ ലൈവ് കൗണ്ട്ഡൗൺ കാണിക്കാനും ഇത് ഉപയോഗിക്കാം.
                </p>

                {examSettings.scheduleEnabled && (
                  <div className={`space-y-4 pt-3 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={`block font-bold text-xs mb-1 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                          ഫലം പ്രഖ്യാപിക്കുന്ന തീയതിയും സമയവും:
                        </label>
                        <input
                          type="datetime-local"
                          value={toLocalDateTimeInputValue(examSettings.scheduledPublishTime)}
                          onChange={(e) => {
                            const isoStr = fromLocalDateTimeInputValue(e.target.value);
                            applySettingsToResults({ ...examSettings, scheduledPublishTime: isoStr });
                          }}
                          className={`w-full min-h-[44px] border p-2.5 rounded-xl font-mono font-bold outline-none text-xs ${
                            isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                          }`}
                        />
                      </div>

                      <div>
                        <label className={`block font-bold text-xs mb-1 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                          കൗണ്ട്ഡൗൺ തലക്കെട്ട് (Countdown Title):
                        </label>
                        <input
                          type="text"
                          value={examSettings.countdownTitle || ""}
                          onChange={(e) => applySettingsToResults({ ...examSettings, countdownTitle: e.target.value })}
                          placeholder="ഉദാ: വാർഷിക പരീക്ഷാ ഫലപ്രഖ്യാപനം"
                          className={`w-full min-h-[44px] border p-2.5 rounded-xl font-bold outline-none text-xs ${
                            isDark ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                          }`}
                        />
                      </div>
                    </div>

                    {examSettings.scheduledPublishTime && (
                      <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        isDark ? "bg-slate-950/70 border-slate-800" : "bg-emerald-50/60 border-emerald-200/80"
                      }`}>
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          പ്രഖ്യാപന സമയം: <span className="font-mono">{formatDeadlineDisplayMl(examSettings.scheduledPublishTime)}</span>
                        </div>
                        <LiveCountdownTimer
                          target={examSettings.scheduledPublishTime}
                          label="ബാക്കി സമയം:"
                          variant="compact"
                          tone="indigo"
                          expiredLabel="✓ പ്രഖ്യാപന സമയം എത്തിക്കഴിഞ്ഞു"
                          onRefresh={handleInPlaceTimerRefresh}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 1B. TERM-WISE PARENT PORTAL PUBLISH CONTROLS */}
              <div className={`border p-4 sm:p-5 rounded-2xl space-y-3 ${
                isDark ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
                  <div>
                    <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                      ടേം തിരിച്ചുള്ള പാരന്റ് പോർട്ടൽ പബ്ലിഷിംഗ് (Term-wise Release)
                    </label>
                    <p className={`text-[11px] mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      പബ്ലിഷ് ചെയ്ത ടേമുകൾ മാത്രമേ രക്ഷിതാക്കളുടെ പോർട്ടലിൽ കാണിക്കുകയുള്ളൂ. മാർക്കുകൾ എൻട്രി പൂർത്തിയാകാത്ത ടേമുകൾ മറച്ചുവെക്കാം.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(["quarterly", "half_yearly", "annual", "model"] as ExamTermType[]).map((t) => {
                    const pub = isTermPublishedToParents(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleToggleTermPublishToParents(t)}
                        className={`min-h-[46px] p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                          pub
                            ? "bg-emerald-50/90 border-emerald-400 text-emerald-950 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-200"
                            : isDark
                            ? "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{getExamTermLabelMl(t)}</div>
                          <div className="text-[11px] font-semibold opacity-80">
                            {pub ? "പാരന്റ് പോർട്ടലിൽ ലഭ്യമാണ്" : "മറച്ചുവെച്ചിരിക്കുന്നു"}
                          </div>
                        </div>
                        <span className={`text-xs font-black shrink-0 ${pub ? "text-emerald-700 dark:text-emerald-400" : "text-slate-400"}`}>
                          {pub ? "✓ ഓൺ" : "ഓഫ്"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. CLASS-WISE PUBLISH & UNPUBLISH CONTROLS */}
              <div className={`border p-4 sm:p-5 rounded-2xl space-y-4 ${
                isDark ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">📢</span>
                      <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                        ക്ലാസ്സ് തിരിച്ചുള്ള പബ്ലിഷിംഗ് (Class-wise Release Controls)
                      </label>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      ഓരോ ക്ലാസ്സിലെയും റിസൾട്ട് വെവ്വേറെ പബ്ലിഷ് ചെയ്യാനും അൺപബ്ലിഷ് ചെയ്യാനും സാധിക്കും. <strong>Default ആയി എല്ലാ ക്ലാസ്സുകളും പബ്ലിഷ്ഡ് ആണ്.</strong>
                    </p>
                  </div>

                  {/* BULK ACTION BUTTONS */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleBulkSetClassPublish(true)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1 cursor-pointer"
                      title="എല്ലാ ക്ലാസ്സുകളുടെയും ഫലം പബ്ലിഷ് ചെയ്യുക"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>എല്ലാം പബ്ലിഷ് ചെയ്യുക</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkSetClassPublish(false)}
                      className={`px-3 py-1.5 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer border ${
                        isDark ? "bg-rose-950/60 hover:bg-rose-900 text-rose-300 border-rose-800" : "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                      }`}
                      title="എല്ലാ ക്ലാസ്സുകളുടെയും ഫലം അൺപബ്ലിഷ് ചെയ്യുക"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>എല്ലാം തടഞ്ഞുവെക്കുക</span>
                    </button>
                  </div>
                </div>

                {/* SUMMARY STATS BAR */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 font-bold ${
                    isDark ? "bg-slate-950 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}>
                    <span>ആകെ ക്ലാസ്സുകൾ:</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{allClassesWithData.length}</span>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 font-bold ${
                    isDark ? "bg-emerald-950/40 border-emerald-800/60 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800"
                  }`}>
                    <span>പബ്ലിഷ് ചെയ്തവ:</span>
                    <span className="font-mono">{publishedClassesCount}</span>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 font-bold ${
                    isDark ? "bg-rose-950/40 border-rose-800/60 text-rose-300" : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}>
                    <span>തടഞ്ഞുവെച്ചവ:</span>
                    <span className="font-mono">{allClassesWithData.length - publishedClassesCount}</span>
                  </div>
                </div>

                {/* CLASS GRID */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {allClassesWithData.map(cls => {
                    const isPub = isClassPublished(cls);
                    const studentCount = (resultsData.classes[cls] || []).length;
                    return (
                      <div
                        key={cls}
                        className={`p-3.5 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                          isPub
                            ? (isDark ? "bg-slate-950/90 border-slate-800" : "bg-slate-50/80 border-slate-200")
                            : (isDark ? "bg-rose-950/20 border-rose-900/40" : "bg-rose-50/40 border-rose-200")
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h5 className="font-black text-sm text-slate-900 dark:text-white">{cls}</h5>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums block">
                              {studentCount > 0 ? `${studentCount} വിദ്യാർത്ഥികൾ` : "കുട്ടികളെ ചേർത്തിട്ടില്ല"}
                            </span>
                            {resultsData.classSubmissions?.[cls]?.status === "submitted_locked" && (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                                🔒 സബ്മിറ്റ് & ലോക്ക് ചെയ്തു
                              </span>
                            )}
                          </div>
                          <span className={`text-xs font-extrabold ${
                            isPub
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-700 dark:text-rose-400"
                          }`}>
                            {isPub ? "✓ പബ്ലിഷ്ഡ്" : "തടഞ്ഞുവെച്ചു"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 min-w-0 truncate">
                            {isPub ? "രക്ഷിതാക്കൾക്ക് ഫലം കാണാം" : "പോർട്ടലിൽ ലിസ്റ്റ് ചെയ്യില്ല"}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleClassPublish(cls)}
                            className={`min-h-[44px] px-3 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                              isPub
                                ? (isDark ? "bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/60" : "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200")
                                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs"
                            }`}
                          >
                            {isPub ? (
                              <>
                                <Lock className="w-3 h-3" />
                                <span>അൺപബ്ലിഷ് ചെയ്യുക</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                <span>പബ്ലിഷ് ചെയ്യുക</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. PARENT PORTAL DISPLAY & SECURITY PIN */}
          {(settingsSubTab === "portal_security" || settingsSubTab === "all") && (
            <div className={`p-6 rounded-2xl border space-y-6 ${isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-sky-100 text-sky-800 rounded-xl">🔒</span>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">4. രക്ഷിതാക്കളുടെ പോർട്ടൽ & സുരക്ഷാ പിൻ</h4>
                  <p className="text-xs text-slate-500">രക്ഷിതാക്കൾക്കുള്ള ഡിസ്‌പ്ലേ മോഡുകൾ, സെക്യൂരിറ്റി PIN, കോളം കണ്ട്രോളുകൾ, ഷെഡ്യൂൾഡ് റിലീസ്.</p>
                </div>
              </div>
            </div>

            {/* SECTION D: PARENT DISPLAY MODE */}
            <div className="space-y-3">
              <div>
                <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                  രക്ഷിതാക്കൾക്ക് ഫലം കാണിക്കുന്ന രീതി (Parent Result Display Mode):
                </label>
                <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  ചില മദ്റസകളിൽ കുട്ടികളുടെ മാർക്ക് രക്ഷിതാക്കൾക്ക് കാണിക്കാതെ പാസ്സ് / തോൽവി മാത്രം നൽകാൻ താല്പര്യപ്പെടാറുണ്ട്:
                </p>
              </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              
              {/* MODE 1: MARKS AND GRADES */}
              <button
                type="button"
                onClick={() => applySettingsToResults({ ...examSettings, displayMode: "marks_and_grades" })}
                className={`p-4 rounded-2xl text-left border space-y-1.5 transition cursor-pointer ${
                  examSettings.displayMode === "marks_and_grades"
                    ? (isDark ? "bg-emerald-950/80 border-emerald-400 text-white shadow-lg" : "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-md")
                    : (isDark ? "bg-slate-950 border-slate-800 text-slate-400 hover:text-white" : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900")
                }`}
              >
                <div className={`font-extrabold text-xs flex items-center justify-between ${
                  examSettings.displayMode === "marks_and_grades" ? (isDark ? "text-white" : "text-emerald-950") : (isDark ? "text-white" : "text-slate-800")
                }`}>
                  <span>മാർക്കുകളും ഗ്രേഡും (Full Marks)</span>
                  {examSettings.displayMode === "marks_and_grades" && <Check className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  നേടിയ മാർക്ക്, മാക്സിമം മാർക്ക്, പാസ്സ് മാർക്ക്, ഗ്രേഡ്, ശതമാനം എല്ലാം വിശദമായി കാണിക്കും.
                </p>
              </button>

              {/* MODE 2: PASS / FAIL ONLY */}
              <button
                type="button"
                onClick={() => applySettingsToResults({ ...examSettings, displayMode: "pass_fail_only" })}
                className={`p-4 rounded-2xl text-left border space-y-1.5 transition cursor-pointer ${
                  examSettings.displayMode === "pass_fail_only"
                    ? (isDark ? "bg-emerald-950/80 border-emerald-400 text-white shadow-lg" : "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-md")
                    : (isDark ? "bg-slate-950 border-slate-800 text-slate-400 hover:text-white" : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900")
                }`}
              >
                <div className={`font-extrabold text-xs flex items-center justify-between ${
                  examSettings.displayMode === "pass_fail_only" ? (isDark ? "text-white" : "text-emerald-950") : (isDark ? "text-white" : "text-slate-800")
                }`}>
                  <span>പാസ്സ് / തോൽവി മാത്രം (Pass/Fail Only)</span>
                  {examSettings.displayMode === "pass_fail_only" && <Check className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  മാർക്കുകളുടെ എണ്ണം കാണിക്കില്ല. കുട്ടി പാസ്സായോ തോറ്റോ എന്ന് മാത്രം രക്ഷിതാക്കൾക്ക് അറിയാം.
                </p>
              </button>

              {/* MODE 3: GRADES ONLY */}
              <button
                type="button"
                onClick={() => applySettingsToResults({ ...examSettings, displayMode: "grades_only" })}
                className={`p-4 rounded-2xl text-left border space-y-1.5 transition cursor-pointer ${
                  examSettings.displayMode === "grades_only"
                    ? (isDark ? "bg-emerald-950/80 border-emerald-400 text-white shadow-lg" : "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-md")
                    : (isDark ? "bg-slate-950 border-slate-800 text-slate-400 hover:text-white" : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900")
                }`}
              >
                <div className={`font-extrabold text-xs flex items-center justify-between ${
                  examSettings.displayMode === "grades_only" ? (isDark ? "text-white" : "text-emerald-950") : (isDark ? "text-white" : "text-slate-800")
                }`}>
                  <span>ഗ്രേഡ് മാത്രം (Grades Only)</span>
                  {examSettings.displayMode === "grades_only" && <Check className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  മാർക്കുകളുടെ നമ്പർ കാണിക്കാതെ ഗ്രേഡുകളും (A+, A, B, C, D) പാസ്സ്/ഫെയിലും മാത്രം കാണിക്കും.
                </p>
              </button>

            </div>
          </div>

          {/* SECTION E: PUBLIC DISPLAY & COLUMN VISIBILITY CONTROLS */}
          <div className={`space-y-3 pt-4 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <div>
              <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                പബ്ലിക് പോർട്ടൽ ഹെഡ്ഡറുകൾ & വിവരങ്ങളുടെ നിയന്ത്രണം (Public Header & Column Controls):
              </label>
              <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                രക്ഷിതാക്കൾക്ക് പബ്ലിക് ലിങ്കിൽ ഏതൊക്കെ വിവരങ്ങൾ കാണിക്കണം, ഏതൊക്കെ മറച്ചുവെക്കണം എന്ന് ഇവിടെ നിയന്ത്രിക്കാം:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              
              {/* TOGGLE PERCENTAGE */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>ശതമാനം % കാണിക്കുക</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>പബ്ലിക് കാർഡിൽ ആകെ ശതമാനം പ്രദർശിപ്പിക്കും</span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.showPercentage}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showPercentage: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

              {/* TOGGLE RANK */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>ക്ലാസ്സ് റാങ്ക് കാണിക്കുക</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>കുട്ടിയുടെ ക്ലാസ്സ് റാങ്ക് (#1, #2...) കാണിക്കും</span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.showRank}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showRank: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

              {/* TOGGLE ATTENDANCE */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>ഹാജർ നില കാണിക്കുക</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>കുട്ടിയുടെ ഹാജർ വിവരങ്ങൾ രക്ഷിതാക്കൾക്ക് കാണിക്കും</span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.showAttendance}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showAttendance: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

              {/* TOGGLE TOTAL MARKS */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>ആകെ മാർക്ക് കാണിക്കുക</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>ആകെ നേടിയ മാർക്കും ആകെ മാർക്കും കാണിക്കും</span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.showTotalMarks}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showTotalMarks: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

              {/* TOGGLE SUBJECT MARKS TABLE */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>വിഷയ പട്ടിക കാണിക്കുക</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>ഓരോ വിഷയത്തിന്റെയും വിശദ പട്ടിക കാണിക്കും</span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.showSubjectMarks}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showSubjectMarks: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

              {/* MANUAL TOGGLE: ANNUAL EXAM SPLIT MARKS (e.g. Fiqh 40 + CE 10) */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>വാർഷിക പരീക്ഷാ സബ്-മാർക്ക് (CE 40+10)</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>വാർഷിക പരീക്ഷയ്ക്ക് മാത്രമായി സെറ്റ് ചെയ്ത സബ്-മാർക്കുകൾ (ഉദാ: ഫിഖ്ഹ് CE) മാനുവലായി ഓൺ ചെയ്യുക</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(examSettings.enableAnnualSplitMarks)}
                  onChange={(e) => applySettingsToResults({ ...examSettings, enableAnnualSplitMarks: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

              {/* MANUAL TOGGLE: SHOW SPLIT BREAKDOWN IN REPORT / PROGRESS CARD */}
              <label className={`flex items-center justify-between p-3.5 border rounded-2xl cursor-pointer transition ${
                isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-slate-50 border-slate-200 hover:border-slate-300"
              }`}>
                <div>
                  <span className={`text-xs font-bold block ${isDark ? "text-white" : "text-slate-900"}`}>റിപ്പോർട്ടിൽ ഉപ-മാർക്ക് (40+10) പ്രത്യേകം കാണിക്കുക</span>
                  <span className={`text-[11px] block ${isDark ? "text-slate-400" : "text-slate-500"}`}>ഓൺ ആക്കിയാൽ 36 + 9 = 45 എന്നും, ഓഫ് ആക്കിയാൽ ആകെ 45 മാത്രവും കാണിക്കും</span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.showSubMarksInReport !== false}
                  onChange={(e) => applySettingsToResults({ ...examSettings, showSubMarksInReport: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </label>

            </div>
          </div>

          {/* SUB-SECTION F1: STUDENT SEARCH & SELECTION METHOD */}
          <div className={`space-y-3 pt-4 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <div>
              <label className={`block font-extrabold text-xs uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                സ്റ്റുഡന്റ് സെർച്ച് & സെലക്ഷൻ രീതി (Student Search & Selection Method):
              </label>
              <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                രക്ഷിതാക്കൾ പബ്ലിക് പോർട്ടലിൽ പ്രവേശിക്കുമ്പോൾ കുട്ടിയെ തിരഞ്ഞെടുക്കേണ്ട രീതി നിശ്ചയിക്കുക (ഡിഫോൾട്ട്: ഡ്രോപ്ഡൗൺ ലിസ്റ്റ്):
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: "dropdown",
                  label: "1. ഡ്രോപ്ഡൗൺ ലിസ്റ്റ് (Dropdown List)",
                  badge: "Default",
                  desc: "ക്ലാസ്സ് തിരഞ്ഞെടുത്ത ശേഷം ലിസ്റ്റിൽ നിന്ന് കുട്ടിയുടെ പേര് ഡ്രോപ്ഡൗൺ വഴി തിരഞ്ഞെടുക്കാം."
                },
                {
                  id: "live_search",
                  label: "2. പേര് / അഡ്മിഷൻ (രജിസ്റ്റർ) നമ്പർ ലൈവ് സെർച്ച്",
                  desc: "കുട്ടിയുടെ പേര് അല്ലെങ്കിൽ അഡ്മിഷൻ (രജിസ്റ്റർ) നമ്പർ ടൈപ്പ് ചെയ്ത് ലൈവായി സെർച്ച് ചെയ്യാം."
                },
                {
                  id: "all",
                  label: "3. എല്ലാ സെർച്ച് രീതികളും (All Search Methods)",
                  desc: "ഡ്രോപ്ഡൗൺ ലിസ്റ്റും പേര്/അഡ്മിഷൻ നമ്പർ ലൈവ് സെർച്ചും ഒരുമിച്ച് ലഭിക്കും."
                }
              ].map(srcOpt => {
                const isSelected = (examSettings.publicSearchMethod || "dropdown") === srcOpt.id;
                return (
                  <button
                    key={srcOpt.id}
                    type="button"
                    onClick={() => applySettingsToResults({ ...examSettings, publicSearchMethod: srcOpt.id as any })}
                    className={`p-3.5 rounded-2xl text-left border space-y-1 transition cursor-pointer ${
                      isSelected
                        ? (isDark ? "bg-emerald-950/70 border-emerald-400 text-white shadow" : "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-md")
                        : (isDark ? "bg-slate-950 border-slate-800 text-slate-400 hover:text-white" : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900")
                    }`}
                  >
                    <div className={`font-bold text-xs flex items-center justify-between ${
                      isSelected ? (isDark ? "text-white" : "text-emerald-950") : (isDark ? "text-white" : "text-slate-800")
                    }`}>
                      <span className="flex items-center gap-1.5">
                        <span>{srcOpt.label}</span>
                        {srcOpt.badge && (
                          <span className="text-[11px] font-black px-1.5 py-0.2 bg-emerald-600 text-white rounded">
                            {srcOpt.badge}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>
                    <p className={`text-[11px] leading-relaxed ${isDark ? "text-slate-400" : "text-slate-600"}`}>{srcOpt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SUB-SECTION F2: PARENT SECURITY & VERIFICATION (CENTRAL HUB SYNCED) */}
          <div className={`space-y-3 pt-4 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <div className={`p-4 rounded-2xl border space-y-3 ${
              isDark ? "bg-emerald-950/30 border-emerald-800" : "bg-emerald-50/70 border-emerald-200"
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-black text-xs uppercase tracking-wider ${isDark ? "text-emerald-200" : "text-emerald-950"}`}>
                        രക്ഷിതാക്കളുടെ സുരക്ഷാ പരിശോധന (Parent Security & Verification)
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                        സെൻട്രൽ ഹബ്ബ് സിങ്ക്
                      </span>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${isDark ? "text-emerald-300" : "text-emerald-800"}`}>
                      പബ്ലിക് ലിങ്കിലൂടെ പ്രവേശിക്കുമ്പോൾ രക്ഷിതാക്കൾക്കുള്ള ലോഗിൻ പരിശോധന സെൻട്രൽ ഹബ്ബ് പ്രൊഫൈലിൽ നിന്നാണ് തത്സമയം നിയന്ത്രിക്കുന്നത്.
                    </p>
                  </div>
                </div>

                {onOpenCentralHub && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => onOpenCentralHub({ tab: "madrasa", section: "security" })}
                      className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <span>PIN സുരക്ഷ മാറ്റുക (03)</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCentralHub({ tab: "madrasa", section: "teams" })}
                      className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>ടീം സ്കോർബോർഡ് (04)</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* ACTIVE SECURITY STATUS CARD */}
              {(() => {
                const effectivePinSource: StudentPinSourceType = propStudentPinSource || examSettings.studentPinSource || "dob";
                const pinSourceLabels: Record<StudentPinSourceType, { label: string; desc: string }> = {
                  dob: { label: "ജനനത്തീയതി (DOB) - ഡിഫോൾട്ട്", desc: "കലണ്ടറിൽ നിന്ന് കുട്ടിയുടെ ജനനത്തീയതി തിരഞ്ഞെടുത്ത് ഫലം കാണാം" },
                  aadhaar_last6: { label: "ആധാർ അവസാന 6 അക്കം", desc: "കുട്ടിയുടെ ആധാർ നമ്പറിന്റെ അവസാന 6 അക്കങ്ങൾ നൽകി ഫലം കാണാം" },
                  aadhaar_last4: { label: "ആധാർ അവസാന 4 അക്കം", desc: "കുട്ടിയുടെ ആധാർ നമ്പറിന്റെ അവസാന 4 അക്കങ്ങൾ നൽകി ഫലം കാണാം" },
                  adm_no: { label: "അഡ്മിഷൻ നമ്പർ (Adm No)", desc: "കുട്ടിയുടെ മദ്റസ അഡ്മിഷൻ / റോൾ നമ്പർ നൽകി ഫലം കാണാം" },
                  custom_pin: { label: "വ്യക്തിഗത കസ്റ്റം PIN", desc: "ഓരോ കുട്ടിക്കും ഉസ്താദ് നൽകുന്ന പ്രത്യേക PIN നമ്പർ നൽകി ഫലം കാണാം" },
                  open_access: { label: "പാസ്‌വേഡ് ആവശ്യമില്ല (ഓപ്പൺ ആക്സസ്)", desc: "പാസ്‌വേഡോ PIN കോഡോ ഇല്ലാതെ ഡ്രോപ്ഡൗണിൽ നിന്ന് സെലക്ട് ചെയ്ത് നേരിട്ട് ഫലം കാണാം" },
                };
                const currentInfo = pinSourceLabels[effectivePinSource] || pinSourceLabels.dob;

                return (
                  <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    isDark ? "bg-slate-900/90 border-slate-700" : "bg-white border-emerald-200 shadow-2xs"
                  }`}>
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        നിലവിലെ ആക്റ്റീവ് ലോഗിൻ രീതി:
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{currentInfo.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        {currentInfo.desc}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`text-[11px] font-mono font-bold px-2 py-1 rounded-lg border ${
                        effectivePinSource === "open_access"
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300"
                          : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300"
                      }`}>
                        {effectivePinSource === "open_access" ? "No Password" : "PIN Active"}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <p className={`text-[11px] leading-relaxed italic ${isDark ? "text-emerald-300/80" : "text-emerald-900/80"}`}>
                * സുരക്ഷാ രീതിയിൽ (DOB, ആധാർ, അഡ്മിഷൻ നമ്പർ, ഓപ്പൺ ആക്സസ്) മാറ്റം വരുത്താൻ സെൻട്രൽ ഹബ്ബിലെ &ldquo;മദ്റസ&rdquo; പ്രൊഫൈൽ ടാബ് സന്ദർശിക്കുക.
              </p>
            </div>

                {/* STRICT SINGLE-POLICY REQUIREMENT NOTE */}
                <div className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                  isDark ? "bg-slate-950/90 border-amber-700/50 text-amber-200" : "bg-amber-50/90 border-amber-200 text-amber-950"
                }`}>
                  <div className="font-extrabold flex items-center gap-1.5 text-xs">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>ആധാർ നമ്പറോ ജനനത്തീയതിയോ (DOB) ഡാറ്റയിൽ ഇല്ലെങ്കിൽ ശ്രദ്ധിക്കേണ്ടത്:</span>
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90">
                    സെൻട്രൽ ഹബ്ബിൽ തിരഞ്ഞെടുത്ത <strong>നിലവിലെ പോളിസി പ്രകാരമുള്ള വിവരം</strong> (ഉദാ: പൂർണ്ണ ജനനത്തീയതി അല്ലെങ്കിൽ ആധാർ നമ്പർ) മാത്രമേ രക്ഷിതാക്കൾക്ക് ലോഗിൻ ചെയ്യാൻ സ്വീകരിക്കുകയുള്ളൂ. ഏതെങ്കിലും കുട്ടിയുടെ വിവരം ബ്ലാങ്കാണെങ്കിൽ അധ്യാപകനോ സദർ ഉസ്താദോ അത് ചേർക്കുകയോ ആ കുട്ടിക്ക് താഴെ കാണുന്ന പട്ടികയിൽ നിന്ന് കസ്റ്റം PIN നൽകുകയോ ചെയ്യുക.
                  </p>
                </div>

                {/* INDIVIDUAL STUDENT CUSTOM PIN MANAGER TABLE */}
                <div className={`p-3.5 rounded-xl border space-y-3 ${
                  isDark ? "bg-slate-950/90 border-slate-800" : "bg-white border-emerald-200"
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? "text-white" : "text-slate-900"}`}>
                        <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                        <span>ഓരോ കുട്ടിക്കും കസ്റ്റം PIN നൽകുക / പരിശോധിക്കുക ({selectedClass}):</span>
                      </h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        ഏതെങ്കിലും കുട്ടിക്ക് പ്രത്യേക കസ്റ്റം PIN നൽകണമെങ്കിൽ താഴെ ആ കുട്ടിയുടെ പേരിന് നേരെയുള്ള കസ്റ്റം PIN ബോക്സിൽ ടൈപ്പ് ചെയ്യുക. (മാർക്ക് എൻട്രി ടേബിളിലും പേരിന് താഴെ കസ്റ്റം PIN മാറ്റാൻ സൗകര്യമുണ്ട്).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleGenerateRandomCustomPins}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition cursor-pointer shadow-2xs"
                      >
                        🎲 എല്ലാ കുട്ടികൾക്കും 4-അക്ക കസ്റ്റം PIN ഉണ്ടാക്കുക
                      </button>
                      <button
                        type="button"
                        onClick={handleClearCustomPinsInClass}
                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                          isDark ? "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800" : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                        }`}
                      >
                        ↺ ഓട്ടോമാറ്റിക് PIN-ലേക്ക് റീസെറ്റ് ചെയ്യുക
                      </button>
                    </div>
                  </div>

                  {currentClassStudents.length > 0 && (
                    <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className={isDark ? "bg-slate-900 text-slate-400 border-b border-slate-800" : "bg-slate-100 text-slate-700 border-b border-slate-200"}>
                            <th className="p-2 font-bold">Adm No</th>
                            <th className="p-2 font-bold">കുട്ടിയുടെ പേര്</th>
                            <th className="p-2 font-bold">ആധാർ / DOB</th>
                            <th className="p-2 font-bold">നിലവിലെ Active PIN</th>
                            <th className="p-2 font-bold">കസ്റ്റം PIN നൽകാൻ (Custom PIN)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {currentClassStudents.map(st => {
                            const pinInfo = getEffectiveStudentPinInfo(st, propStudentPinSource || examSettings.studentPinSource || "dob");
                            return (
                              <tr key={st.studentId} className={isDark ? "hover:bg-slate-900/50" : "hover:bg-slate-50"}>
                                <td className="p-2 font-mono font-bold">{st.admissionNumber}</td>
                                <td className="p-2 font-bold">{st.name}</td>
                                <td className="p-2 font-mono text-[11px] opacity-80">
                                  <div>Aadhaar: {st.aadhaar ? `...${st.aadhaar.replace(/\D/g, "").slice(-4)}` : <span className="text-amber-500 font-bold">ഇല്ല (Missing)</span>}</div>
                                  <div>DOB: {st.dob ? formatDobReadable(st.dob) : <span className="text-amber-500 font-bold">ഇല്ല (Missing)</span>}</div>
                                </td>
                                <td className="p-2">
                                  <span className={`font-mono font-black px-2 py-0.5 rounded text-xs ${
                                    pinInfo.isCustom
                                      ? "bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40"
                                      : pinInfo.isFallback
                                      ? "bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/40"
                                      : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40"
                                  }`}>
                                    {pinInfo.pinValue}
                                  </span>
                                  <div className="text-[11px] opacity-75 mt-0.5">{pinInfo.sourceLabelMl}</div>
                                </td>
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={st.customPin || ""}
                                    onChange={(e) => handleStudentCustomPinChange(st.studentId, e.target.value)}
                                    placeholder="കസ്റ്റം PIN ടൈപ്പ് ചെയ്യുക..."
                                    className={`w-36 px-2 py-1 rounded-lg text-xs font-mono font-bold border outline-none ${
                                      isDark ? "bg-slate-900 border-slate-700 text-white focus:border-emerald-500" : "bg-white border-slate-300 text-slate-900 focus:border-emerald-600"
                                    }`}
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

          {/* SUB-SECTION F3: DEDICATED CAPTCHA TOGGLE */}
          <div className={`pt-4 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <div className={`p-4 rounded-2xl border transition ${
              isDark ? "bg-slate-950 border-slate-800 hover:border-slate-700" : "bg-white border-slate-200 shadow-xs hover:border-slate-300"
            }`}>
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <span className={`text-xs font-extrabold block ${isDark ? "text-white" : "text-slate-900"}`}>
                    ലളിതമായ ക്യാപ്‌ച കോഡ് (Simple Captcha) നിർബന്ധമാക്കുക
                  </span>
                  <span className={`text-[11px] block mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    4 അക്ക സുരക്ഷാ നമ്പർ അടിച്ച് സ്ഥിരീകരിച്ച ശേഷം മാത്രം റിസൾട്ട് തുറക്കുക (ഓഫ് / ഓൺ ആക്കാം)
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={examSettings.requireCaptcha}
                  onChange={(e) => applySettingsToResults({ ...examSettings, requireCaptcha: e.target.checked })}
                  className="w-5 h-5 accent-emerald-600 rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>
        </div>
        )}

          {/* 5. CLASS-WISE TOTAL WORKING DAYS CONFIGURATION */}
          {(settingsSubTab === "attendance" || settingsSubTab === "all") && (
            <div className={`p-6 rounded-2xl border space-y-4 ${isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">📅</span>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">5. ക്ലാസ്സ് തിരിച്ചുള്ള പ്രവർത്തി ദിനങ്ങൾ</h4>
                  <p className="text-xs text-slate-500">ഹാജർ വിവരങ്ങൾ രേഖപ്പെടുത്താൻ ഓരോ ക്ലാസ്സിലെയും ആകെ പ്രവർത്തി ദിനങ്ങൾ നൽകാം.</p>
                </div>
              </div>
            </div>

            <div className={`border p-4 rounded-2xl space-y-4 ${
              isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
            }`}>
              <div className="max-w-xs">
                <label className={`block font-bold text-xs mb-1 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                  മദ്റസ പൊതുവായ പ്രവർത്തി ദിനങ്ങൾ (Default):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={examSettings.defaultWorkingDays || 180}
                    onChange={(e) => {
                      const val = Math.max(1, parseInt(e.target.value, 10) || 180);
                      applySettingsToResults({ ...examSettings, defaultWorkingDays: val });
                    }}
                    className={`w-28 border p-2 rounded-xl font-mono font-bold text-center text-sm outline-none ${
                      isDark ? "bg-slate-900 border-slate-700 text-sky-400 focus:border-sky-500" : "bg-white border-slate-300 text-sky-800 focus:border-sky-500"
                    }`}
                  />
                  <span className={`text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-600"}`}>ദിനങ്ങൾ</span>
                </div>
              </div>

              <div className={`pt-3 border-t ${isDark ? "border-slate-800/80" : "border-slate-200"}`}>
                <label className={`block text-xs font-bold mb-2 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  ഓരോ ക്ലാസ്സിലെയും ആകെ പ്രവർത്തി ദിനങ്ങൾ (പ്രത്യേകമായി മാറ്റാൻ):
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {availableClasses.map(cls => {
                    const classDays = examSettings.classWorkingDays?.[cls] || examSettings.defaultWorkingDays || 180;
                    return (
                      <div key={cls} className={`p-2 border rounded-xl space-y-1 text-center ${
                        isDark ? "bg-slate-900/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
                      }`}>
                        <span className={`block text-[11px] font-bold ${isDark ? "text-slate-300" : "text-slate-700"}`}>{cls}</span>
                        <input
                          type="number"
                          min="1"
                          max="365"
                          value={classDays}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value, 10) || 180);
                            applySettingsToResults({
                              ...examSettings,
                              classWorkingDays: {
                                ...(examSettings.classWorkingDays || {}),
                                [cls]: val
                              }
                            });
                          }}
                          className={`w-full border p-1 rounded-lg font-mono font-bold text-center text-xs outline-none ${
                            isDark ? "bg-slate-950 border-slate-700 text-sky-300 focus:border-sky-500" : "bg-slate-50 border-slate-300 text-sky-800 focus:border-sky-500"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          )}

          {/* 6. USTHAD (TEACHER) CLASS ASSIGNMENT & PIN MANAGEMENT */}
          {(settingsSubTab === "staff_pins" || settingsSubTab === "all") && (
            <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${isDark ? "bg-slate-950 border-slate-800 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-900"}`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <div>
                <h4 className="font-bold text-sm">6. ഉസ്താദ് ക്ലാസ്സ് ചുമതല & പിൻ മാനേജ്മെന്റ്</h4>
                <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  ഓരോ ക്ലാസ്സിലെയും മാർക്ക് എൻട്രിക്ക് ഉസ്താദുമാർക്ക് പിൻ നമ്പറും Google Login ഇമെയിലും വാട്സ്ആപ്പ് ലിങ്കും നൽകാം.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  placeholder="ഉസ്താദിന്റെ പേര്"
                  value={newUsthadName}
                  onChange={(e) => setNewUsthadName(e.target.value)}
                  className={`min-h-[44px] sm:min-h-[38px] p-2.5 border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
                <input
                  type="email"
                  placeholder="Google Email (ഐച്ഛികം)"
                  value={newUsthadEmail}
                  onChange={(e) => setNewUsthadEmail(e.target.value)}
                  className={`min-h-[44px] sm:min-h-[38px] p-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
                <select
                  value={newUsthadClass}
                  onChange={(e) => setNewUsthadClass(e.target.value)}
                  className={`min-h-[44px] sm:min-h-[38px] p-2.5 border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                  }`}
                >
                  {["Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10"].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={newUsthadDivision}
                  onChange={(e) => setNewUsthadDivision(e.target.value)}
                  className={`min-h-[44px] sm:min-h-[38px] p-2.5 border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                  }`}
                >
                  <option value="All">എല്ലാ ഡിവിഷനും (All)</option>
                  {["A", "B", "C", "D"].map(divOpt => {
                    const clsNum = newUsthadClass.replace(/\D/g, "");
                    return (
                      <option key={divOpt} value={divOpt}>
                        Division {divOpt} ({clsNum ? `${clsNum}${divOpt}` : divOpt})
                      </option>
                    );
                  })}
                </select>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="PIN (1234)"
                    value={newUsthadPin}
                    onChange={(e) => setNewUsthadPin(e.target.value)}
                    className={`min-h-[44px] sm:min-h-[38px] p-2.5 border rounded-xl text-xs font-mono font-bold flex-1 min-w-0 outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmedName = newUsthadName.trim();
                      const trimmedPin = newUsthadPin.trim();
                      const trimmedEmail = newUsthadEmail.trim().toLowerCase();
                      if (!trimmedName || !trimmedPin) {
                        setFeedback("ദയവായി ഉസ്താദിന്റെ പേരും പിൻ നമ്പറും നൽകുക.");
                        setTimeout(() => setFeedback(null), 3000);
                        return;
                      }
                      const updated: CentralUsthad[] = [
                        ...usthads,
                        {
                          id: `ust-${Date.now()}`,
                          name: trimmedName,
                          classLevel: newUsthadClass,
                          division: newUsthadDivision,
                          pin: trimmedPin,
                          ...(trimmedEmail ? { googleEmail: trimmedEmail } : {}),
                          role: "class_usthad",
                          permissions: { ...DEFAULT_USTHAD_PERMISSIONS },
                          isActive: true,
                          updatedAt: new Date().toISOString()
                        }
                      ];
                      handleSaveUsthads(updated);
                      setNewUsthadName("");
                      setNewUsthadPin("");
                      setNewUsthadEmail("");
                      setFeedback(`✓ പുതിയ ഉസ്താദ് (${trimmedName}) കേന്ദ്രീകൃത ഹബ്ബിലും ചേർത്തു.`);
                      setTimeout(() => setFeedback(null), 3000);
                    }}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shrink-0 cursor-pointer transition"
                  >
                    ചേർക്കുക
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                {usthads.length === 0 ? (
                  <p className={`text-xs text-center py-6 rounded-xl border border-dashed ${
                    isDark ? "text-slate-400 border-slate-800" : "text-slate-500 border-slate-300"
                  }`}>
                    ഉസ്താദുമാരെ ഇതുവരെ ചേർത്തിട്ടില്ല. മുകളിലെ ഫോമിൽ നിന്ന് ചേർക്കാം.
                  </p>
                ) : usthads.map(u => {
                  const isEditingEmail = editingEmailUsthadId === u.id;
                  const isConfirmingDelete = confirmDeleteUsthadId === u.id;
                  return (
                    <div
                      key={u.id}
                      className={`p-3.5 border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition ${
                        isDark
                          ? "bg-slate-900 border-slate-800 text-slate-100"
                          : "bg-white border-slate-200 text-slate-900 shadow-2xs"
                      }`}
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold">{u.name}</span>
                          <span className={isDark ? "text-slate-600" : "text-slate-300"} aria-hidden="true">·</span>
                          <span className={`font-semibold ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>
                            {u.classLevel}
                            {u.division && u.division !== "All"
                              ? ` (${getShortClassDivLabel(u.classLevel, u.division.trim().toUpperCase())})`
                              : " (All)"}
                          </span>
                          <span className={isDark ? "text-slate-600" : "text-slate-300"} aria-hidden="true">·</span>
                          <span className={`font-mono font-bold tabular-nums ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                            PIN: {u.pin}
                          </span>
                        </div>

                        {isEditingEmail ? (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="email"
                              value={editingEmailValue}
                              onChange={(e) => setEditingEmailValue(e.target.value)}
                              placeholder="usthad@gmail.com"
                              className={`min-h-[38px] px-2.5 py-1.5 border rounded-lg text-xs flex-1 min-w-[180px] outline-none focus:ring-2 focus:ring-emerald-500 ${
                                isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const cleaned = editingEmailValue.trim().toLowerCase();
                                const updated = usthads.map(item =>
                                  item.id === u.id
                                    ? { ...item, googleEmail: cleaned || undefined, updatedAt: new Date().toISOString() }
                                    : item
                                );
                                handleSaveUsthads(updated);
                                setEditingEmailUsthadId(null);
                                setEditingEmailValue("");
                                setFeedback(`✓ ${u.name} - Google Email അപ്ഡേറ്റ് ചെയ്തു.`);
                                setTimeout(() => setFeedback(null), 3000);
                              }}
                              className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                            >
                              സേവ്
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEmailUsthadId(null);
                                setEditingEmailValue("");
                              }}
                              className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                                isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-300 text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              റദ്ദാക്കുക
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <Mail className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-slate-400" : "text-slate-500"}`} />
                            <span className={u.googleEmail ? (isDark ? "text-slate-300" : "text-slate-700") : (isDark ? "text-slate-500 italic" : "text-slate-400 italic")}>
                              {u.googleEmail || "Google Email നൽകിയിട്ടില്ല"}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEmailUsthadId(u.id);
                                setEditingEmailValue(u.googleEmail || "");
                              }}
                              className={`font-bold hover:underline cursor-pointer ${isDark ? "text-emerald-400" : "text-emerald-700"}`}
                            >
                              {u.googleEmail ? "മാറ്റുക" : "ചേർക്കുക"}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isConfirmingDelete ? (
                          <>
                            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                              നീക്കം ചെയ്യണോ?
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = usthads.filter(item => item.id !== u.id);
                                handleSaveUsthads(updated);
                                setConfirmDeleteUsthadId(null);
                                setFeedback(`✓ ${u.name} എന്ന ഉസ്താദിനെ നീക്കം ചെയ്തു.`);
                                setTimeout(() => setFeedback(null), 3000);
                              }}
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs cursor-pointer"
                            >
                              ഉറപ്പ്, നീക്കുക
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUsthadId(null)}
                              className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 border font-bold rounded-xl text-xs cursor-pointer ${
                                isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-300 text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              വേണ്ട
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleShareUsthadViaWhatsApp(u)}
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition"
                              title="വാട്സ്ആപ്പിലൂടെ ലോഗിൻ വിവരങ്ങളും പിന്നും ലിങ്കും അയക്കുക"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUsthadId(u.id)}
                              className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl font-bold text-xs cursor-pointer border transition ${
                                isDark
                                  ? "border-rose-900/60 text-rose-400 hover:bg-rose-950/60"
                                  : "border-rose-200 text-rose-600 hover:bg-rose-50"
                              }`}
                              title="ഈ ഉസ്താദിനെ നീക്കം ചെയ്യുക"
                            >
                              നീക്കം ചെയ്യുക
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          )}

          {/* SAVE & SUB-SETTINGS NAVIGATION FOOTER */}
          <div className={`pt-4 border-t flex flex-wrap items-center justify-between gap-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <div className="flex items-center gap-2">
              {settingsSubTab !== "general" && settingsSubTab !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    const order: Array<"general" | "marks_rules" | "scheduling" | "portal_security" | "attendance" | "staff_pins"> = [
                      "general", "marks_rules", "scheduling", "portal_security", "attendance", "staff_pins"
                    ];
                    const currIdx = order.indexOf(settingsSubTab as any);
                    if (currIdx > 0) setSettingsSubTab(order[currIdx - 1]);
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    isDark ? "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700" : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>മുൻപത്തേത്</span>
                </button>
              )}

              {settingsSubTab !== "staff_pins" && settingsSubTab !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    const order: Array<"general" | "marks_rules" | "scheduling" | "portal_security" | "attendance" | "staff_pins"> = [
                      "general", "marks_rules", "scheduling", "portal_security", "attendance", "staff_pins"
                    ];
                    const currIdx = order.indexOf(settingsSubTab as any);
                    if (currIdx >= 0 && currIdx < order.length - 1) setSettingsSubTab(order[currIdx + 1]);
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    isDark ? "bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border-emerald-800" : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                  }`}
                >
                  <span>അടുത്തത്</span>
                  <span aria-hidden="true">→</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  const ok = await handleSaveToCloud();
                  if (ok) {
                    setActiveTab("mark_entry");
                  }
                }}
                className={`min-h-[44px] sm:min-h-[40px] px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-75 text-white font-bold rounded-xl text-xs transition shadow-xs cursor-pointer flex items-center gap-2 ${
                  isSaving ? "btn-saving-active" : ""
                }`}
              >
                <SavingButtonContent
                  isSaving={isSaving}
                  savingLabel="സേവ് ചെയ്യുന്നു..."
                  idleLabel="സേവ് ചെയ്ത് മാർക്ക് എൻട്രി കാണുക"
                  icon={<Save className="w-4 h-4 shrink-0" />}
                />
              </button>
            </div>
          </div>

        </div>
      )}

      {/* TAB 4: PORTAL PREVIEW */}
      {activeTab === "portal_preview" && (
        <div className="space-y-4">
          <div className={`p-3.5 sm:p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs border transition ${
            isDark ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              <Eye className={`w-4 h-4 shrink-0 ${isDark ? "text-emerald-400" : "text-emerald-700"}`} />
              <span className={`font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>
                രക്ഷിതാക്കൾ കാണുന്ന ലൈവ് റിസൾട്ട് പോർട്ടൽ പ്രിവ്യൂ
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className={`hidden sm:inline-flex items-center gap-1 p-1 rounded-xl border ${
                isDark ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-200"
              }`}>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("desktop")}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
                    previewDevice === "desktop"
                      ? "bg-emerald-600 text-white"
                      : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>ഡെസ്ക്ടോപ്പ്</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("mobile")}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
                    previewDevice === "mobile"
                      ? "bg-emerald-600 text-white"
                      : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>മൊബൈൽ</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onOpenPublicResultPortal}
                className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${
                  isDark ? "bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border-emerald-700/50" : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>പുതിയ ടാബിൽ തുറക്കുക</span>
              </button>
            </div>
          </div>

          <div className={`mx-auto transition-all duration-200 ${previewDevice === "mobile" ? "max-w-[400px]" : "w-full"}`}>
            <div className={`border rounded-3xl overflow-hidden shadow-lg ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <StudentResultPortal 
                defaultMadrasaId={madrasaId} 
                initialResultData={resultsData} 
                isAdminPreview={true} 
              />
            </div>
          </div>
        </div>
      )}

      {/* SINGLE WITHHOLD MODAL (MOBILE BOTTOM SHEET / LAPTOP 0-SCROLL) */}
      {withholdModalStudent && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className={`border rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-md md:max-w-xl w-full shadow-2xl space-y-4 transition max-h-[92vh] overflow-y-auto ${
            isDark ? "bg-slate-900 border-red-500/40" : "bg-white border-red-200"
          }`}>
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className={`flex items-center justify-between border-b pb-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <div className="flex items-center gap-2 text-rose-600">
                <Lock className="w-5 h-5" />
                <h4 className={`font-extrabold font-display text-base ${isDark ? "text-white" : "text-slate-900"}`}>ഫലം തടഞ്ഞുവെക്കുക (Withhold)</h4>
              </div>
              <button
                type="button"
                onClick={() => setWithholdModalStudent(null)}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer ${isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className={isDark ? "text-slate-300" : "text-slate-700"}>
                വിദ്യാർത്ഥി: <strong className={isDark ? "text-white" : "text-slate-900"}>{withholdModalStudent.name}</strong> (റോൾ: {withholdModalStudent.admissionNumber})
              </p>
              <p className={isDark ? "text-slate-400" : "text-slate-500"}>
                തടഞ്ഞുവെച്ചാൽ രക്ഷിതാവിന് മാർക്ക് ലിസ്റ്റ് കാണാൻ കഴിയില്ല. പകരം നിങ്ങൾ നൽകുന്ന കാരണം സ്ക്രീനിൽ തെളിയും.
              </p>
            </div>

            <div>
              <label className={`block font-bold text-xs mb-1.5 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                തടഞ്ഞുവെക്കാനുള്ള കാരണം (രക്ഷിതാവ് കാണുന്നത്):
              </label>
              <textarea
                rows={3}
                defaultValue="ഫീസ് കുടിശ്ശികയുള്ളതിനാൽ ഫലം തടഞ്ഞുവെച്ചിരിക്കുന്നു. ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക."
                id="singleWithholdReasonInput"
                className={`w-full border p-3 rounded-xl text-xs outline-none focus:border-red-500 ${
                  isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900 focus:bg-white"
                }`}
              />
            </div>

            <div className={`flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <button
                type="button"
                onClick={() => setWithholdModalStudent(null)}
                className={`w-full sm:w-auto min-h-[44px] px-4 rounded-xl font-bold text-xs cursor-pointer ${
                  isDark ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                }`}
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                onClick={() => {
                  const input = document.getElementById("singleWithholdReasonInput") as HTMLTextAreaElement;
                  handleConfirmSingleWithhold(input?.value || "ഫീസ് കുടിശ്ശിക");
                }}
                className="w-full sm:w-auto min-h-[44px] px-5 bg-red-600 hover:bg-red-500 text-white rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>തടഞ്ഞുവെക്കുക</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BULK WITHHOLD MODAL (MOBILE BOTTOM SHEET / LAPTOP 0-SCROLL) */}
      {bulkWithholdModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className={`border rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-md md:max-w-xl w-full shadow-2xl space-y-4 transition max-h-[92vh] overflow-y-auto ${
            isDark ? "bg-slate-900 border-red-500/40" : "bg-white border-red-200"
          }`}>
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className={`flex items-center justify-between border-b pb-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <div className="flex items-center gap-2 text-rose-600">
                <Lock className="w-5 h-5" />
                <h4 className={`font-extrabold font-display text-base ${isDark ? "text-white" : "text-slate-900"}`}>ബൾക്ക് വിത്ത്‌ഹെൽഡ് ({selectedStudentIds.length} പേർ)</h4>
              </div>
              <button
                type="button"
                onClick={() => setBulkWithholdModalOpen(false)}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer ${isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className={isDark ? "text-slate-300" : "text-slate-700"}>
                തിരഞ്ഞെടുത്ത <strong className="text-red-600">{selectedStudentIds.length} കുട്ടികളുടെ</strong> പരീക്ഷാ ഫലം ഒന്നിച്ച് തടഞ്ഞുവെക്കാൻ പോകുന്നു.
              </p>
            </div>

            <div>
              <label className={`block font-bold text-xs mb-1.5 ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                രക്ഷിതാക്കൾക്ക് കാണിക്കേണ്ട കാരണം:
              </label>
              <textarea
                rows={3}
                value={withheldReasonText}
                onChange={(e) => setWithheldReasonText(e.target.value)}
                className={`w-full border p-3 rounded-xl text-xs outline-none focus:border-red-500 ${
                  isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900 focus:bg-white"
                }`}
              />
            </div>

            <div className={`flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <button
                type="button"
                onClick={() => setBulkWithholdModalOpen(false)}
                className={`w-full sm:w-auto min-h-[44px] px-4 rounded-xl font-bold text-xs cursor-pointer ${
                  isDark ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                }`}
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                onClick={() => handleExecuteBulkWithhold(withheldReasonText)}
                className="w-full sm:w-auto min-h-[44px] px-5 bg-red-600 hover:bg-red-500 text-white rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{selectedStudentIds.length} പേരുടെ റിസൾട്ട് തടയുക</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WHATSAPP SHARE MODAL (MOBILE BOTTOM SHEET / LAPTOP 0-SCROLL) */}
      {shareModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className={`border rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-lg md:max-w-2xl w-full shadow-2xl space-y-4 transition max-h-[92vh] overflow-y-auto ${
            isDark ? "bg-slate-900 border-emerald-500/40" : "bg-white border-emerald-200"
          }`}>
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className={`flex items-center justify-between border-b pb-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <div className="flex items-center gap-2.5">
                <span className={`p-2 rounded-xl border ${
                  isDark ? "bg-emerald-950/80 text-emerald-400 border-emerald-800/50" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}>
                  <Share2 className="w-4 h-4" />
                </span>
                <div>
                  <h4 className={`font-extrabold font-display text-base ${isDark ? "text-white" : "text-slate-900"}`}>വാട്സ്ആപ്പ് ഗ്രൂപ്പിൽ ഷെയർ ചെയ്യാം</h4>
                  <p className={`text-xs font-semibold ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>രക്ഷിതാക്കൾക്ക് ക്ലാസ്സും പേരും സെലക്ട് ചെയ്ത് റിസൾട്ട് കാണാം</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer ${isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  രക്ഷിതാക്കൾക്ക് അയക്കേണ്ട വാട്സ്ആപ്പ് സന്ദേശം:
                </label>
                <div className={`border p-3.5 rounded-xl text-xs font-mono whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed ${
                  isDark ? "bg-slate-950 border-slate-800 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}>
                  {whatsappShareText}
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  ഡയറക്ട് റിസൾട്ട് ലിങ്ക് (Direct URL):
                </label>
                <div className={`flex items-center gap-2 p-2 rounded-xl border ${
                  isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                }`}>
                  <span className={`font-mono text-[11px] truncate flex-1 ${isDark ? "text-emerald-400" : "text-emerald-700 font-bold"}`}>
                    {portalUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`min-h-[40px] px-3 rounded-lg font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      isDark ? "bg-slate-800 hover:bg-slate-700 text-white" : "bg-white hover:bg-slate-100 text-slate-800 border border-slate-200"
                    }`}
                  >
                    {copiedLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? "കോപ്പി ചെയ്തു" : "കോപ്പി"}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className={`flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <button
                type="button"
                onClick={onOpenPublicResultPortal}
                className={`w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer border ${
                  isDark ? "bg-slate-800 hover:bg-slate-700 text-sky-300 border-transparent" : "bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>ലിങ്ക് തുറന്ന് പരിശോധിക്കുക</span>
              </button>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareModalOpen(false)}
                  className={`w-full sm:w-auto min-h-[44px] px-4 rounded-xl font-bold text-xs cursor-pointer ${
                    isDark ? "bg-slate-800 text-slate-400 hover:text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  ക്ലോസ്
                </button>
                <button
                  type="button"
                  onClick={handleOpenWhatsAppShare}
                  className="w-full sm:w-auto min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>വാട്സ്ആപ്പിലേക്ക് ഷെയർ</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING BOTTOM NAVIGATION BAR (MOBILE) */}
      <div className="print:hidden md:hidden fixed bottom-3 left-2.5 right-2.5 z-40">
        <nav
          aria-label="റിസൾട്ട് മാനേജർ ടാബുകൾ"
          className={`w-full backdrop-blur-md border shadow-2xl rounded-2xl px-1.5 py-1 flex items-center justify-between gap-1 ${
            isDark ? "bg-slate-900/95 border-slate-800" : "bg-white/95 border-slate-200/90"
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenCentralHub?.({ tab: "hub" })}
            className={`min-h-[44px] min-w-[44px] px-2 rounded-xl flex flex-col items-center justify-center transition cursor-pointer shrink-0 ${
              isDark ? "text-slate-300 hover:text-white hover:bg-slate-800" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
            title="സെൻട്രൽ ഹബ്ബ് / ഹോം"
            aria-label="ഹോം"
          >
            <Home className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[11px] font-medium leading-tight mt-0.5">ഹോം</span>
          </button>

          {[
            { id: "mark_entry", label: "മാർക്ക്", icon: FileText },
            ...(!loggedInUsthad
              ? [
                  { id: "tabulation", label: "പട്ടിക", icon: Printer },
                  { id: "settings", label: "സെറ്റിംഗ്സ്", icon: Settings },
                  { id: "portal_preview", label: "പ്രിവ്യൂ", icon: Eye },
                ]
              : []),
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
                className={`flex-1 min-w-0 min-h-[44px] px-1.5 rounded-xl flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-xs font-bold"
                    : isDark
                    ? "text-slate-400 hover:text-white hover:bg-slate-800"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="text-[11px] leading-tight whitespace-nowrap truncate mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* SADAR PRE-PUBLISH PENDING WARNING MODAL (MOBILE BOTTOM SHEET) */}
      {showPublishPendingConfirmModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-5 text-slate-900 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 rounded-xl">⚠️</span>
                <h3 className="font-bold font-display text-base">മാർക്ക് എൻട്രി അപൂർണ്ണമാണ്</h3>
              </div>
              <button onClick={() => setShowPublishPendingConfirmModal(false)} className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer rounded-xl">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <p className="font-bold text-slate-800 dark:text-slate-200">
                ശ്രദ്ധിക്കുക: ചില ക്ലാസുകളിൽ മാർക്ക് എൻട്രി പൂർത്തിയാകാത്ത കുട്ടികളുണ്ട്!
              </p>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl space-y-1 font-mono text-amber-950 dark:text-amber-200 tabular-nums">
                <div className="flex justify-between">
                  <span>ആകെ കുട്ടികൾ:</span>
                  <span className="font-bold">{markCompletionSummary.globalTotal}</span>
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>മാർക്ക് പൂർത്തിയായത്:</span>
                  <span className="font-bold">{markCompletionSummary.globalCompleted}</span>
                </div>
                <div className="flex justify-between text-amber-700 dark:text-amber-300 font-black">
                  <span>മാർക്ക് ബാക്കിയുള്ളത്:</span>
                  <span>{markCompletionSummary.globalPending} പേർ</span>
                </div>
              </div>
              <p className="text-slate-500 dark:text-slate-400">
                അപൂർണ്ണമായ റിസൾട്ടുകളോടെ ക്ലൗഡിൽ പ്രസിദ്ധീകരിക്കാൻ താത്പര്യപ്പെടുന്നുവോ?
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPublishPendingConfirmModal(false)}
                className="w-full sm:flex-1 min-h-[44px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                മടങ്ങുക
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowPublishPendingConfirmModal(false);
                  await executePublishToCloud();
                }}
                className="w-full sm:flex-1 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                തുടരുക & പബ്ലിഷ്
              </button>
            </div>
          </div>
        </div>
      )}

      {/* USTHAD PIN LOGIN MODAL (MOBILE BOTTOM SHEET) */}
      {showUsthadLoginModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-5 text-slate-900 max-h-[92vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-amber-100 text-amber-800 rounded-xl"><KeyRound className="w-4 h-4" /></span>
                <h3 className="font-bold font-display text-base">ഉസ്താദ് പിൻ ലോഗിൻ</h3>
              </div>
              <button onClick={() => setShowUsthadLoginModal(false)} className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer rounded-xl">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ഉസ്താദിനെ തെരഞ്ഞെടുക്കുക:</label>
                <select
                  value={selectedUsthadIdForLogin}
                  onChange={(e) => setSelectedUsthadIdForLogin(e.target.value)}
                  className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 text-slate-900 outline-none focus:border-amber-500"
                >
                  <option value="">-- ഉസ്താദിനെ തെരഞ്ഞെടുക്കുക --</option>
                  {usthads.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.classLevel}{u.division && u.division !== "All" ? ` · Div ${u.division}` : ""})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">രഹസ്യ പിൻ നമ്പർ (PIN):</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={usthadPinInput}
                  onChange={(e) => setUsthadPinInput(e.target.value)}
                  placeholder="ഉദാ: 1234"
                  className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl font-mono text-center text-base font-bold tracking-widest bg-slate-50 text-slate-900 outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const ust = usthads.find(u => u.id === selectedUsthadIdForLogin);
                  if (!ust) {
                    setFeedback("ദയവായി ഉസ്താദിനെ തെരഞ്ഞെടുക്കുക.");
                    setTimeout(() => setFeedback(null), 3000);
                    return;
                  }
                  if (ust.pin !== usthadPinInput.trim()) {
                    setFeedback("തെറ്റായ പിൻ നമ്പർ! ദയവായി ശരിയായ പിൻ നൽകുക.");
                    setTimeout(() => setFeedback(null), 3000);
                    return;
                  }
                  const sessionData: CentralUsthad = {
                    ...ust,
                    permissions: ust.permissions || { ...DEFAULT_USTHAD_PERMISSIONS },
                  };
                  setLoggedInUsthad(sessionData);
                  setSelectedClass(ust.classLevel); // Auto set class for this Usthad
                  setSelectedDivision(
                    ust.division && ust.division.toLowerCase() !== "all"
                      ? ust.division.trim().toUpperCase()
                      : "All"
                  );
                  setSelectedStudentIds([]);
                  try {
                    sessionStorage.setItem(`madrasa_logged_in_usthad_${madrasaId}`, JSON.stringify(sessionData));
                  } catch (e) {}
                  onUsthadSessionChange?.(sessionData);
                  setShowUsthadLoginModal(false);
                  setUsthadPinInput("");
                  setFeedback(`സ്വാഗതം ${ust.name}! ${ust.classLevel}${ust.division && ust.division !== "All" ? ` (${ust.division} Div)` : ""} മാർക്ക് എൻട്രി ലോഗിൻ ചെയ്തു.`);
                  setTimeout(() => setFeedback(null), 3000);
                }}
                className="w-full min-h-[48px] bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-sm transition cursor-pointer"
              >
                ലോഗിൻ ചെയ്യുക
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK STUDENT ADD / EDIT / PIN RESET / EXCEL SHEET */}
      <QuickStudentAddSheet
        isOpen={quickAddOpen}
        onClose={() => {
          setQuickAddOpen(false);
          setQuickEditStudent(null);
        }}
        students={Array.isArray(workspaceStudents) ? workspaceStudents : []}
        classDivisionsMap={classDivisionsMap}
        madrasaName={madrasaName}
        madrasaPlace={madrasaPlace}
        autoCalculateMeeladCategory={autoCalculateMeeladCategory}
        initialMode={quickAddMode}
        initialStudentToEdit={quickEditStudent}
        defaultClass={selectedClass}
        defaultDivision={activeDivision !== "All" ? activeDivision : "A"}
        lockedClassLevel={loggedInUsthad ? selectedClass : undefined}
        lockedDivision={loggedInUsthad && activeDivision !== "All" ? activeDivision : undefined}
        onUpsertStudents={(upserted) => {
          handleImportFromSamastha(upserted);
        }}
        onUpdateClassDivisions={onUpdateClassDivisions}
        onOpenSamasthaImporter={() => setIsSamasthaModalOpen(true)}
        onOpenCentralHub={onOpenCentralHub ? () => onOpenCentralHub({ tab: "hub" }) : undefined}
        studentPinSource={propStudentPinSource || examSettings.studentPinSource || "dob"}
        isDark={isDark}
      />

      {/* SAMASTHA CSV IMPORT MODAL */}
      <SamasthaCsvImporterModal
        isOpen={isSamasthaModalOpen}
        onClose={() => setIsSamasthaModalOpen(false)}
        onImportStudents={handleImportFromSamastha}
        defaultClass={selectedClass}
        isDark={isDark}
      />

      {/* 1-CLICK TERM MARK TRANSFER MODAL (MOVE / COPY) */}
      {isTermTransferModalOpen && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className={`border rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl ${
            isDark ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold truncate">മാർക്കുകൾ മറ്റൊരു ടേമിലേക്ക് മാറ്റുക</h3>
                  <p className="text-[11px] text-slate-500">തെറ്റായ ടേമിൽ എൻ്റർ ചെയ്ത മാർക്കുകൾ ഒറ്റ ക്ലിക്കിൽ മാറ്റാം</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTermTransferModalOpen(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">ഏത് ടേമിൽ നിന്ന് (From)</label>
                <select
                  value={transferSourceTerm}
                  onChange={(e) => setTransferSourceTerm(e.target.value as ExamTermType)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border font-bold outline-none ${
                    isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                >
                  <option value="quarterly">പാദവാർഷികം</option>
                  <option value="half_yearly">അർദ്ധവാർഷികം</option>
                  <option value="annual">വാർഷികം</option>
                  <option value="model">മോഡൽ</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">ഏത് ടേമിലേക്ക് (To)</label>
                <select
                  value={transferTargetTerm}
                  onChange={(e) => setTransferTargetTerm(e.target.value as ExamTermType)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border font-bold outline-none ${
                    isDark ? "bg-slate-950 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                >
                  <option value="quarterly">പാദവാർഷികം</option>
                  <option value="half_yearly">അർദ്ധവാർഷികം</option>
                  <option value="annual">വാർഷികം</option>
                  <option value="model">മോഡൽ</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold">പരിധി (Scope)</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTransferScope("class")}
                  className={`min-h-[40px] px-3 rounded-xl border font-bold cursor-pointer ${
                    transferScope === "class"
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : isDark
                      ? "bg-slate-950 border-slate-700 text-slate-300"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  {selectedClass} മാത്രം
                </button>
                <button
                  type="button"
                  onClick={() => setTransferScope("all")}
                  className={`min-h-[40px] px-3 rounded-xl border font-bold cursor-pointer ${
                    transferScope === "all"
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : isDark
                      ? "bg-slate-950 border-slate-700 text-slate-300"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  എല്ലാ ക്ലാസുകളും
                </button>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold">രീതി (Mode)</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTransferMode("move")}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    transferMode === "move"
                      ? "bg-amber-50 border-amber-500 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100"
                      : isDark
                      ? "bg-slate-950 border-slate-800 text-slate-300"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="font-extrabold">Move (മാറ്റുക)</div>
                  <div className="text-[11px] opacity-80">പഴയ ടേമിൽ നിന്ന് മാറ്റി ശൂന്യമാക്കും</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTransferMode("copy")}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    transferMode === "copy"
                      ? "bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100"
                      : isDark
                      ? "bg-slate-950 border-slate-800 text-slate-300"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="font-extrabold">Copy (കോപ്പി ചെയ്യുക)</div>
                  <div className="text-[11px] opacity-80">രണ്ടിലും മാർക്കുകൾ നിലനിൽക്കും</div>
                </button>
              </div>
            </div>

            {(() => {
              const srcSnap = transferSourceTerm === examTerm
                ? { classes: resultsData.classes }
                : resultsData.resultsByTerm?.[transferSourceTerm];
              const clsList = transferScope === "all" ? Object.keys(srcSnap?.classes || {}) : [selectedClass];
              const readyCount = clsList.reduce((acc, cls) => {
                const arr = srcSnap?.classes?.[cls] || [];
                return acc + arr.filter((e) => (e.absentSubjects && e.absentSubjects.length > 0) || Object.values(e.subjectMarks || {}).some((v) => v !== null && v !== undefined)).length;
              }, 0);
              return (
                <div className={`p-3 rounded-xl text-xs font-bold ${
                  readyCount > 0
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                }`}>
                  {readyCount > 0
                    ? `✓ ${getExamTermLabelMl(transferSourceTerm)}-ൽ ${readyCount} കുട്ടികളുടെ മാർക്കുകൾ മാറ്റാൻ തയ്യാറാണ്.`
                    : `⚠️ ${getExamTermLabelMl(transferSourceTerm)}-ൽ മാർക്കുകളൊന്നും കണ്ടെത്തിയില്ല.`}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsTermTransferModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                disabled={transferSourceTerm === transferTargetTerm}
                onClick={executeTermTransfer}
                className="min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{transferMode === "move" ? "ഇപ്പോൾ മാറ്റുക" : "കോപ്പി ചെയ്യുക"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDialog)}
        options={confirmDialog}
        onClose={() => setConfirmDialog(null)}
        lang="ml"
      />

    </div>
  );
}
