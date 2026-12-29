import { logError } from "./logError";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import {
  ClassDivisionEntry,
  dispatchHubSyncEvent,
} from "./centralHubSync";
import {
  isFirestoreQuotaError,
  isFirestoreWritesPaused,
  tripFirestoreQuotaCircuitBreaker,
} from "./firestoreQuotaGuard";
import {
  deleteTarbiyahCycleFromFirestore,
  dispatchTarbiyahSyncEvents,
} from "./tarbiyahStore";
import {
  CentralUsthad,
  ExamHall,
  ExamTermType,
  getDefaultSignatureLabels,
  SiblingSecurityMode,
  Student,
  StudentPinSourceType,
  TarbiyahCycle,
  TombstoneEntry,
} from "../types";

const DEFAULT_HALL_TICKET_INSTRUCTIONS = [
  "1. വിദ്യാർത്ഥികൾ പരീക്ഷ ആരംഭിക്കുന്നതിന് 15 മിനിറ്റ് മുമ്പ് തന്നെ അനുവദിച്ച ഹാളിലും സീറ്റിലും പ്രവേശിക്കുക.",
  "2. ഹാൾ ടിക്കറ്റും ആവശ്യമായ എഴുത്തുപകരണങ്ങളും നിർബന്ധമായും കൈയിൽ കരുതുക. മൊബൈൽ ഫോൺ അനുവദനീയമല്ല.",
  "3. പരീക്ഷാ ഹാളിൽ കർശനമായ അച്ചടക്കം പാലിക്കുക. ക്രമക്കേടുകൾ ശ്രദ്ധയിൽ പെട്ടാൽ പരീക്ഷയിൽ നിന്ന് അയോഗ്യരാക്കപ്പെടുന്നതാണ്.",
  "4. ഓരോ ദിവസത്തെയും പരീക്ഷക്ക് ശേഷം ഇൻവിജിലേറ്ററുടെ ഒപ്പ് ഹാൾടിക്കറ്റിൽ രേഖപ്പെടുത്തിയിട്ടുണ്ടെന്ന് ഉറപ്പുവരുത്തുക.",
];

export type AppDataModuleId =
  | "hub"
  | "seating"
  | "results"
  | "tarbiyah"
  | "meelad"
  | "fees";

export const ALL_APP_DATA_MODULES: AppDataModuleId[] = [
  "hub",
  "seating",
  "results",
  "tarbiyah",
  "meelad",
  "fees",
];

export interface AppDataModuleDescriptor {
  id: AppDataModuleId;
  titleMl: string;
  titleEn: string;
  shortTitleMl: string;
  descriptionMl: string;
  descriptionEn: string;
  resetWarningMl: string;
  resetWarningEn: string;
  dependsOnHub: boolean;
}

export const APP_DATA_MODULES: AppDataModuleDescriptor[] = [
  {
    id: "hub",
    titleMl: "മാസ്റ്റർ ഹബ് & പ്രൊഫൈൽ (Master Hub)",
    titleEn: "Master Hub & Profile",
    shortTitleMl: "മാസ്റ്റർ ഹബ്",
    descriptionMl:
      "വിദ്യാർത്ഥികളുടെ മാസ്റ്റർ ലിസ്റ്റ്, ഉസ്താദുമാർ, ഡിവിഷനുകൾ, മദ്റസ പ്രൊഫൈൽ, സിലബസ് & സുരക്ഷാ സെറ്റിംഗ്സ്",
    descriptionEn:
      "Master student directory, usthads, class divisions, madrasa profile, syllabus & portal security",
    resetWarningMl:
      "കുട്ടികളുടെയും ഉസ്താദുമാരുടെയും പ്രധാന ലിസ്റ്റ് നീക്കം ചെയ്യും. സീറ്റിംഗ്, റിസൾട്ട്, തർബിയ്യത്ത്, മീലാദ്, ഫീസ് ആപ്പുകളെയും ഇത് നേരിട്ട് ബാധിക്കും.",
    resetWarningEn:
      "Erases master students, usthads, divisions, and madrasa profile — affecting Seating, Results, Tarbiyah, Meelad & Fees.",
    dependsOnHub: false,
  },
  {
    id: "seating",
    titleMl: "സീറ്റ് മാനേജർ (Seat Manager)",
    titleEn: "Seat Manager",
    shortTitleMl: "സീറ്റ് മാനേജർ",
    descriptionMl:
      "പരീക്ഷാ ഹാളുകൾ, ഷിഫ്റ്റുകൾ, ടൈംടേബിളുകൾ, ബെഞ്ച് സീറ്റിംഗ് അലോക്കേഷനുകൾ, പ്രിന്റ് / ലേബൽ ക്രമീകരണങ്ങൾ",
    descriptionEn:
      "Exam halls, shifts, timetables, bench allocations, attendance & print/label settings",
    resetWarningMl:
      "എല്ലാ പരീക്ഷാ ഹാളുകളും, ഷിഫ്റ്റ് ക്രമീകരണങ്ങളും, തയ്യാറാക്കിയ സീറ്റിംഗ് ചാർട്ടുകളും ടൈംടേബിളുകളും മായ്ക്കും.",
    resetWarningEn:
      "Clears all exam halls, shifts, saved timetables, and generated bench allocations.",
    dependsOnHub: true,
  },
  {
    id: "results",
    titleMl: "റിസൾട്ട് മാനേജർ (Result Manager)",
    titleEn: "Result Manager",
    shortTitleMl: "റിസൾട്ട് മാനേജർ",
    descriptionMl:
      "എല്ലാ ടേമുകളിലെയും പരീക്ഷാ മാർക്കുകൾ, ഗ്രേഡ്/പാസ്സ് റൂളുകൾ, സബ്മിഷൻ ലോക്കുകൾ, പബ്ലിഷ് സ്റ്റാറ്റസ്",
    descriptionEn:
      "Exam marks across terms, grade/subject rules, usthad submission locks & publish status",
    resetWarningMl:
      "എല്ലാ ടേമുകളിലെയും കുട്ടികളുടെ മാർക്കുകളും റാങ്ക് ലിസ്റ്റുകളും പരീക്ഷാ സജ്ജീകരണങ്ങളും സ്ഥിരമായി നഷ്ടപ്പെടും.",
    resetWarningEn:
      "Permanently erases all student marks across terms, rank lists, and grading settings.",
    dependsOnHub: true,
  },
  {
    id: "tarbiyah",
    titleMl: "തർബിയ്യത്ത് സ്യൂട്ട് (Tarbiyah Suite)",
    titleEn: "Tarbiyah Suite",
    shortTitleMl: "തർബിയ്യത്ത്",
    descriptionMl:
      "തർബിയ്യത്ത് ടേമുകൾ (Cycles), ചോദ്യങ്ങൾ, രക്ഷിതാക്കളുടെയും ഉസ്താദുമാരുടെയും മൂല്യനിർണ്ണയ റെക്കോർഡുകൾ",
    descriptionEn:
      "Tarbiyah cycles, question sets, parent & teacher evaluation records",
    resetWarningMl:
      "എല്ലാ തർബിയ്യത്ത് ടേമുകളും കുട്ടികളുടെയും രക്ഷിതാക്കളുടെയും റെക്കോർഡുകളും മായ്ച്ചുകളയും.",
    resetWarningEn:
      "Deletes all Tarbiyah cycles and parent/teacher assessment entries.",
    dependsOnHub: true,
  },
  {
    id: "meelad",
    titleMl: "മീലാദ് ഫെസ്റ്റ് (Meelad Fest)",
    titleEn: "Meelad Fest",
    shortTitleMl: "മീലാദ് ഫെസ്റ്റ്",
    descriptionMl:
      "ടീമുകൾ, കാറ്റഗറി റൂളുകൾ, ചെസ്റ്റ് നമ്പറുകൾ, പ്രോഗ്രാമുകൾ, സ്റ്റേജ്/ജഡ്ജ് സ്കോറുകൾ, ഫിനാൻസ്",
    descriptionEn:
      "Teams, category rules, contestants, programs, stages, judges, scores & fest finance",
    resetWarningMl:
      "മീലാദ് ടീമുകൾ, മത്സര ഇനങ്ങൾ, ചെസ്റ്റ് നമ്പറുകൾ, വിധിനിർണ്ണയ സ്കോറുകൾ എന്നിവ പൂർണ്ണമായി നീക്കം ചെയ്യും.",
    resetWarningEn:
      "Erases all Meelad teams, category rules, festival programs, and judge scores.",
    dependsOnHub: true,
  },
  {
    id: "fees",
    titleMl: "ഫീസ് & ഹദിയ മാനേജർ (Fee & Hadiya)",
    titleEn: "Fee & Hadiya",
    shortTitleMl: "ഫീസ് & ഹദിയ",
    descriptionMl:
      "ഫീസ് നിയമങ്ങൾ, രസീത് പേയ്മെന്റുകൾ, റീഫണ്ടുകൾ, അക്കൗണ്ടന്റ് അക്കൗണ്ടുകൾ",
    descriptionEn:
      "Fee rules, receipt payments, refunds & accountant accounts",
    resetWarningMl:
      "എല്ലാ ഫീസ് റസീതുകളും കളക്ഷൻ കണക്കുകളും ഫീസ് റൂളുകളും അക്കൗണ്ടന്റ് ലിസ്റ്റും മായ്ച്ചുകളയും.",
    resetWarningEn:
      "Clears all fee rules, payment receipts, refund logs, and accountant logins.",
    dependsOnHub: true,
  },
];

export interface ModuleCountSummary {
  primaryCount: number;
  summaryMl: string;
  summaryEn: string;
  hasData: boolean;
}

export interface WorkspaceBackupSnapshotInput {
  madrasaName: string;
  madrasaPlace: string;
  madrasaRegNo: string;
  madrasaWhatsapp: string;
  academicYear: string;
  activeExamTerm: ExamTermType;
  autoCalculateMeeladCategory: boolean;
  studentPinSource: StudentPinSourceType;
  siblingSecurityMode: SiblingSecurityMode;
  selectedSyllabusId: string;
  selectedSyllabusName: string;
  classSignatureLabel: string;
  headSignatureLabel: string;
  signatureLabelsCustomized: boolean;
  students: Student[];
  deletedStudentIds: TombstoneEntry[];
  usthads: CentralUsthad[];
  classDivisionsMap: Record<string, ClassDivisionEntry[]>;
  halls: ExamHall[];
  shiftsCount: 1 | 2 | 3;
  shiftsMode: string;
  classShiftMap: Record<string, "Shift 1" | "Shift 2" | "Shift 3">;
  activeShift: string;
  classTimetableMap: Record<string, any[]>;
  namedTimetables: any[];
  activeTimetableId: string;
  selectedBoardIdToLoad: string;
  showExamTimetableOnLabel: boolean;
  rollPatternMode: string;
  shiftAllocations: Record<string, any>;
  batchResults: Record<string, any>;
  hallDayMapping: Record<string, any>;
  seatingMode: string;
  seatingStrategy: string;
  isSeatingLocked: boolean;
  seatingPublished: boolean;
  timetablePublished: boolean;
  labelCols: number;
  labelRows: number;
  hallTicketInstructions: string[];
}

export interface CentralHubBackupFileV2 {
  schemaVersion: "2.0-central-hub";
  appName: string;
  exportedAt: string;
  institutionName: string;
  institutionRegNo: string;
  includedModules: AppDataModuleId[];
  modules: {
    hub?: {
      profile: {
        madrasaName: string;
        madrasaPlace: string;
        madrasaRegNo: string;
        madrasaWhatsapp: string;
        academicYear: string;
        activeExamTerm: ExamTermType;
        autoCalculateMeeladCategory: boolean;
        studentPinSource: StudentPinSourceType;
        siblingSecurityMode: SiblingSecurityMode;
        selectedSyllabusId: string;
        selectedSyllabusName: string;
        classSignatureLabel: string;
        headSignatureLabel: string;
        signatureLabelsCustomized: boolean;
      };
      students: Student[];
      deletedStudentIds: TombstoneEntry[];
      usthads: CentralUsthad[];
      classDivisionsMap: Record<string, ClassDivisionEntry[]>;
      extraStorage: Record<string, string>;
    };
    seating?: {
      halls: ExamHall[];
      shiftsConfig: {
        shiftsCount: 1 | 2 | 3;
        shiftsMode: string;
        classShiftMap: Record<string, "Shift 1" | "Shift 2" | "Shift 3">;
        activeShift: string;
      };
      strengthConfig: {
        rollPatternMode: string;
      };
      timetable: {
        classTimetableMap: Record<string, any[]>;
        namedTimetables: any[];
        activeTimetableId: string;
        selectedBoardIdToLoad: string;
        showExamTimetableOnLabel: boolean;
      };
      allocations: {
        shiftAllocations: Record<string, any>;
        batchResults: Record<string, any>;
        hallDayMapping: Record<string, any>;
        seatingMode: string;
        seatingStrategy: string;
        isSeatingLocked: boolean;
        seatingPublished: boolean;
        timetablePublished: boolean;
      };
      labelSettings: {
        labelCols: number;
        labelRows: number;
        hallTicketInstructions: string[];
      };
      extraStorage: Record<string, string>;
    };
    results?: {
      storageEntries: Record<string, string>;
    };
    tarbiyah?: {
      storageEntries: Record<string, string>;
    };
    meelad?: {
      storageEntries: Record<string, string>;
    };
    fees?: {
      storageEntries: Record<string, string>;
    };
  };
}

export interface InspectedBackupFile {
  isValid: boolean;
  errorMsg?: string;
  format: "v2" | "legacy-v1";
  versionLabel: string;
  exportedAt?: string;
  institutionName?: string;
  availableModules: AppDataModuleId[];
  countsByModule: Record<AppDataModuleId, ModuleCountSummary>;
  rawPayload: any;
}

export interface SelectiveRestoreHandlers {
  applyHubState: (payload: {
    madrasaName?: string;
    madrasaPlace?: string;
    madrasaRegNo?: string;
    madrasaWhatsapp?: string;
    academicYear?: string;
    activeExamTerm?: ExamTermType;
    autoCalculateMeeladCategory?: boolean;
    studentPinSource?: StudentPinSourceType;
    siblingSecurityMode?: SiblingSecurityMode;
    selectedSyllabusId?: string;
    selectedSyllabusName?: string;
    classSignatureLabel?: string;
    headSignatureLabel?: string;
    signatureLabelsCustomized?: boolean;
    students?: Student[];
    deletedStudentIds?: TombstoneEntry[];
    usthads?: CentralUsthad[];
    classDivisionsMap?: Record<string, ClassDivisionEntry[]>;
  }) => void;
  applySeatingState: (payload: {
    halls?: ExamHall[];
    shiftsCount?: 1 | 2 | 3;
    shiftsMode?: string;
    classShiftMap?: Record<string, "Shift 1" | "Shift 2" | "Shift 3">;
    activeShift?: string;
    rollPatternMode?: string;
    classTimetableMap?: Record<string, any[]>;
    namedTimetables?: any[];
    activeTimetableId?: string;
    selectedBoardIdToLoad?: string;
    showExamTimetableOnLabel?: boolean;
    shiftAllocations?: Record<string, any>;
    batchResults?: Record<string, any>;
    hallDayMapping?: Record<string, any>;
    seatingMode?: string;
    seatingStrategy?: string;
    isSeatingLocked?: boolean;
    seatingPublished?: boolean;
    timetablePublished?: boolean;
    labelCols?: number;
    labelRows?: number;
    hallTicketInstructions?: string[];
  }) => void;
  triggerSeatingRecompute?: () => void;
  onPostMutationSync?: (selectedModules: AppDataModuleId[], action: "restore" | "reset") => Promise<void> | void;
}

export interface SelectiveResetHandlers {
  resetHubState: (blankDivisionsMap: Record<string, ClassDivisionEntry[]>) => void;
  resetSeatingState: () => void;
  resetResultsState?: () => void;
  onPostMutationSync?: (selectedModules: AppDataModuleId[], action: "restore" | "reset") => Promise<void> | void;
}

export interface CloudResetContext {
  uid?: string | null;
  isDemo?: boolean;
  madrasaKeys?: string[];
}

// Strict key maps per module — NEVER calls localStorage.clear()
const HUB_EXACT_KEYS = [
  "madrasa_students",
  "madrasa_students_v2",
  "madrasa_deleted_students",
  "madrasa_central_usthads",
  "madrasa_active_usthad_session_v2",
  "madrasa_class_divisions_map",
  "madrasa_name",
  "madrasa_reg_no",
  "madrasa_place",
  "madrasa_whatsapp",
  "madrasa_academic_year",
  "madrasa_active_exam_term",
  "madrasa_auto_meelad_category",
  "madrasa_student_pin_source",
  "madrasa_sibling_security_mode",
  "madrasa_selected_syllabus_id",
  "madrasa_selected_syllabus_name",
  "signature_labels_customized",
  "class_signature_label",
  "head_signature_label",
  "madrasas_list",
  "active_madrasa_id",
  "madrasa_skimvb_notice_dismissed",
];
const HUB_PREFIX_KEYS = ["madrasa_usthads_"];

const SEATING_EXACT_KEYS = [
  "madrasa_halls",
  "madrasa_exam_halls",
  "madrasa_shifts_count",
  "madrasa_shifts_mode",
  "madrasa_class_shifts",
  "madrasa_exam_timetable",
  "madrasa_named_timetables",
  "madrasa_class_timetables",
  "madrasa_active_timetable_id",
  "madrasa_active_board_metadata",
  "madrasa_roll_pattern_mode",
  "madrasa_saved_shift_allocations",
  "madrasa_cached_allocations",
  "madrasa_batch_seating_results",
  "madrasa_seating_results",
  "madrasa_hall_day_mapping",
  "madrasa_seating_mode",
  "madrasa_seating_strategy",
  "madrasa_seating_locked",
  "madrasa_seating_published",
  "madrasa_timetable_published",
  "madrasa_timetables_backup_snapshot",
  "madrasa_attendance_days",
  "madrasa_attendance_group_by",
  "madrasa_attendance_type",
  "madrasa_bench_master_sub_mode",
  "madrasa_bench_number_style",
  "madrasa_desk_label_mode",
  "madrasa_desk_map_numbering_mode",
  "madrasa_desk_map_swap_sides",
  "madrasa_door_notice_1page_fit",
  "madrasa_hall_ticket_instructions",
  "madrasa_hall_ticket_layout",
  "madrasa_individual_sub_mode",
  "madrasa_label_preset",
  "madrasa_matrix_zone_view_mode",
  "madrasa_preview_doc_view",
  "madrasa_print_class",
  "madrasa_print_distribution_day",
  "madrasa_print_division",
  "madrasa_print_hall",
  "madrasa_print_shift",
  "madrasa_print_show_admission_no",
  "madrasa_print_show_timetable",
  "madrasa_print_target",
  "madrasa_selected_print_targets",
  "madrasa_start_sticker_slot",
  "madrasa_sticker_border_style",
];
const SEATING_PREFIX_KEYS = ["label_"];

const RESULTS_EXACT_KEYS = [
  "madrasa_exam_results_store",
  "madrasa_exam_results_v2",
  "madrasa_mark_entry_view_mode",
  "madrasa_marklist_orientation",
];
const RESULTS_PREFIX_KEYS = [
  "madrasa_exam_results_store_",
  "madrasa_result_pending_sync_",
  "madrasa_result_last_sync_error_",
  "last_published_result_fs_fp_",
  "examMaster_mod_fp_",
];

const TARBIYAH_EXACT_KEYS = [
  "tarbiyah_v2_clean_slate_done",
  "madrasa_tarbiyah_tracker_hidden",
];
const TARBIYAH_PREFIX_KEYS = [
  "madrasa_tarbiyah_v2_",
  "madrasa_tarbiyah_",
  "tarbiyah_cycles_list_",
  "tarbiyah_active_num_",
  "tarbiyah_deleted_ids_",
  "tarbiyah_fp_",
  "tarbiyah_fs_hydrated_",
  "tarbiyah_cycle_fp_",
  "tarbiyah_cycle_success_",
  "tarbiyah_cls_fp_",
  "tarbiyah_cls_ok_",
  "madrasa_tarbiyah_pending_sync_",
  "madrasa_tarbiyah_last_sync_error_",
  "parent_tarbiyah_outbox_",
];

const MEELAD_EXACT_KEYS = [
  "madrasa_meelad_rule_config_v1",
  "madrasa_teams_config_v1",
  "madrasa_team_spirit_config_v1",
  "melad_fest_event_info_v1",
  "melad_fest_teams_v1",
  "melad_fest_categories_v1",
  "melad_fest_students_v1",
  "melad_fest_programs_v1",
  "melad_fest_judges_v1",
  "melad_fest_stages_v1",
  "melad_fest_points_v1",
  "melad_fest_limits_v1",
  "melad_fest_awards_v1",
  "melad_fest_finance_v1",
  "melad_fest_exports_v1",
  "melad_fest_gender_filter_v1",
  "madrasa_meelad_fest_v1",
];
const MEELAD_PREFIX_KEYS = ["meelad_fest_fp_", "meelad_fest_ok_"];

const FEES_EXACT_KEYS: string[] = [];
const FEES_PREFIX_KEYS = [
  "madrasa_fee_rules_",
  "madrasa_fee_payments_",
  "madrasa_fee_refunds_",
  "madrasa_accountants_",
];

function collectMatchingLocalStorage(
  exactKeys: string[],
  prefixes: string[]
): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof window === "undefined") return out;
  try {
    const exactSet = new Set(exactKeys);
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (exactSet.has(k) || prefixes.some((p) => k.startsWith(p))) {
        const val = localStorage.getItem(k);
        if (val !== null) {
          out[k] = val;
        }
      }
    }
  } catch (e) { logError("collectMatchingLocalStorage", e); }
  return out;
}

function removeMatchingLocalStorage(exactKeys: string[], prefixes: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const exactSet = new Set(exactKeys);
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (exactSet.has(k) || prefixes.some((p) => k.startsWith(p))) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch (e) { logError("removeMatchingLocalStorage", e); }
}

function writeStorageEntries(
  entries: Record<string, string> | undefined,
  allowedExact: string[],
  allowedPrefixes: string[]
): void {
  if (typeof window === "undefined" || !entries) return;
  const exactSet = new Set(allowedExact);
  Object.entries(entries).forEach(([k, v]) => {
    if (
      typeof k === "string" &&
      typeof v === "string" &&
      (exactSet.has(k) || allowedPrefixes.some((p) => k.startsWith(p)))
    ) {
      try {
        localStorage.setItem(k, v);
      } catch (e) { logError("writeStorageEntries", e); }
    }
  });
}

function clearPortalAndSyncFingerprints(): void {
  if (typeof window === "undefined") return;
  try {
    const toClear: string[] = [];
    const prefixes = [
      "portal_snap_fp_",
      "portal_snap_ok_",
      "portal_snapshot_last_success_",
      "portal_snapshot_active_cycle_",
      "madrasa_result_pending_sync_",
      "madrasa_result_last_sync_error_",
      "last_published_result_fs_fp_",
      "examMaster_mod_fp_",
      "tarbiyah_fp_",
      "tarbiyah_cycle_fp_",
      "tarbiyah_cycle_success_",
      "tarbiyah_cls_fp_",
      "tarbiyah_cls_ok_",
      "madrasa_tarbiyah_pending_sync_",
      "madrasa_tarbiyah_last_sync_error_",
      "meelad_fest_fp_",
      "meelad_fest_ok_",
    ];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && prefixes.some((p) => k.startsWith(p))) {
        toClear.push(k);
      }
    }
    toClear.forEach((k) => localStorage.removeItem(k));
  } catch (e) { logError("clearPortalAndSyncFingerprints", e); }
}

function safeParseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function summarizeResultsStorage(entries: Record<string, string>): ModuleCountSummary {
  let termCount = 0;
  let studentMarkCount = 0;
  const seenKeys = new Set<string>();
  Object.entries(entries).forEach(([k, raw]) => {
    if (!k.startsWith("madrasa_exam_results_store")) return;
    const parsed = safeParseJson<any>(raw, null);
    if (!parsed || typeof parsed !== "object") return;
    if (parsed.resultsByTerm && typeof parsed.resultsByTerm === "object") {
      Object.entries(parsed.resultsByTerm).forEach(([term, termObj]: [string, any]) => {
        if (!termObj || typeof termObj !== "object") return;
        const clsMap = termObj.classes || {};
        const countInTerm: number = Object.values(clsMap).reduce<number>(
          (sum, arr: any) => sum + (Array.isArray(arr) ? arr.length : 0),
          0
        );
        if (countInTerm > 0 && !seenKeys.has(`term:${term}`)) {
          seenKeys.add(`term:${term}`);
          termCount += 1;
          studentMarkCount += countInTerm;
        }
      });
    }
    if (parsed.classes && typeof parsed.classes === "object") {
      const countCur: number = Object.values(parsed.classes).reduce<number>(
        (sum, arr: any) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      );
      if (studentMarkCount === 0 && countCur > 0) {
        studentMarkCount = countCur;
        termCount = Math.max(1, termCount);
      }
    }
  });
  return {
    primaryCount: studentMarkCount,
    summaryMl:
      studentMarkCount > 0
        ? `${studentMarkCount} മാർക്ക് എൻട്രികൾ · ${termCount || 1} ടേം`
        : "മാർക്ക് എൻട്രികൾ ഇല്ല",
    summaryEn:
      studentMarkCount > 0
        ? `${studentMarkCount} mark records · ${termCount || 1} term(s)`
        : "No exam mark records",
    hasData: studentMarkCount > 0 || Object.keys(entries).length > 0,
  };
}

function summarizeTarbiyahStorage(entries: Record<string, string>): ModuleCountSummary {
  const cycleIds = new Set<string>();
  let recordsCount = 0;
  Object.entries(entries).forEach(([k, raw]) => {
    if (!k.startsWith("madrasa_tarbiyah_v2_")) return;
    const parsed = safeParseJson<any>(raw, null);
    if (!parsed || !Array.isArray(parsed.cycles)) return;
    parsed.cycles.forEach((c: TarbiyahCycle) => {
      if (!c || !c.id || cycleIds.has(c.id)) return;
      cycleIds.add(c.id);
      if (c.records && typeof c.records === "object") {
        Object.values(c.records).forEach((clsMap: any) => {
          if (clsMap && typeof clsMap === "object") {
            recordsCount += Object.keys(clsMap).length;
          }
        });
      }
    });
  });
  const cyclesCount = cycleIds.size;
  return {
    primaryCount: cyclesCount,
    summaryMl:
      cyclesCount > 0
        ? `${cyclesCount} ടേമുകൾ · ${recordsCount} റെക്കോർഡുകൾ`
        : "തർബിയ്യത്ത് ടേമുകൾ ഇല്ല",
    summaryEn:
      cyclesCount > 0
        ? `${cyclesCount} cycle(s) · ${recordsCount} record(s)`
        : "No Tarbiyah cycles",
    hasData: cyclesCount > 0,
  };
}

function summarizeMeeladStorage(entries: Record<string, string>): ModuleCountSummary {
  const teams = safeParseJson<any[]>(entries["melad_fest_teams_v1"], []);
  const hubTeams = safeParseJson<any[]>(entries["madrasa_teams_config_v1"], []);
  const programs = safeParseJson<any[]>(entries["melad_fest_programs_v1"], []);
  const contestants = safeParseJson<any[]>(entries["melad_fest_students_v1"], []);
  const hasRules = Boolean(entries["madrasa_meelad_rule_config_v1"]);
  const teamsCount = Math.max(
    Array.isArray(teams) ? teams.length : 0,
    Array.isArray(hubTeams) ? hubTeams.length : 0
  );
  const programsCount = Array.isArray(programs) ? programs.length : 0;
  const contestantsCount = Array.isArray(contestants) ? contestants.length : 0;
  const hasData = programsCount > 0 || contestantsCount > 0 || teamsCount > 0 || hasRules;
  return {
    primaryCount: programsCount + contestantsCount,
    summaryMl:
      programsCount > 0 || contestantsCount > 0
        ? `${programsCount} പ്രോഗ്രാം · ${contestantsCount} മത്സരാർത്ഥികൾ · ${teamsCount} ടീം`
        : teamsCount > 0 || hasRules
        ? `${teamsCount} ടീം കോൺഫിഗ് & കാറ്റഗറി റൂളുകൾ`
        : "മീലാദ് ഡാറ്റ ഇല്ല",
    summaryEn:
      programsCount > 0 || contestantsCount > 0
        ? `${programsCount} programs · ${contestantsCount} contestants · ${teamsCount} teams`
        : teamsCount > 0 || hasRules
        ? `${teamsCount} team configs & category rules`
        : "No Meelad Fest data",
    hasData,
  };
}

function summarizeFeesStorage(entries: Record<string, string>): ModuleCountSummary {
  let rulesCount = 0;
  let paymentsCount = 0;
  let accountantsCount = 0;
  Object.entries(entries).forEach(([k, raw]) => {
    const arr = safeParseJson<any[]>(raw, []);
    if (!Array.isArray(arr)) return;
    if (k.startsWith("madrasa_fee_rules_")) rulesCount += arr.length;
    else if (k.startsWith("madrasa_fee_payments_")) paymentsCount += arr.length;
    else if (k.startsWith("madrasa_accountants_")) accountantsCount += arr.length;
  });
  const hasData = rulesCount > 0 || paymentsCount > 0 || accountantsCount > 0;
  return {
    primaryCount: paymentsCount + rulesCount,
    summaryMl: hasData
      ? `${rulesCount} ഫീസ് റൂൾ · ${paymentsCount} രസീതുകൾ`
      : "ഫീസ് വിവരങ്ങൾ ഇല്ല",
    summaryEn: hasData
      ? `${rulesCount} rule(s) · ${paymentsCount} receipt(s)`
      : "No Fee & Hadiya records",
    hasData,
  };
}

export function inspectWorkspaceModulesData(
  input: WorkspaceBackupSnapshotInput
): Record<AppDataModuleId, ModuleCountSummary> {
  const activeStudents = input.students.filter((s) => s && s.isActive !== false).length;
  const activeUsthads = input.usthads.filter((u) => u && u.isActive !== false).length;
  const timetableEntries = Object.values(input.classTimetableMap || {}).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );
  const resEntries = collectMatchingLocalStorage(RESULTS_EXACT_KEYS, RESULTS_PREFIX_KEYS);
  const tarEntries = collectMatchingLocalStorage(TARBIYAH_EXACT_KEYS, TARBIYAH_PREFIX_KEYS);
  const meeladEntries = collectMatchingLocalStorage(MEELAD_EXACT_KEYS, MEELAD_PREFIX_KEYS);
  const feeEntries = collectMatchingLocalStorage(FEES_EXACT_KEYS, FEES_PREFIX_KEYS);

  return {
    hub: {
      primaryCount: activeStudents,
      summaryMl: `${activeStudents} വിദ്യാർത്ഥികൾ · ${activeUsthads} ഉസ്താദുമാർ`,
      summaryEn: `${activeStudents} student(s) · ${activeUsthads} usthad(s)`,
      hasData: activeStudents > 0 || activeUsthads > 0 || Boolean(input.madrasaName?.trim()),
    },
    seating: {
      primaryCount: input.halls.length,
      summaryMl: `${input.halls.length} ഹാളുകൾ · ${timetableEntries} ടൈംടേബിൾ എൻട്രികൾ`,
      summaryEn: `${input.halls.length} hall(s) · ${timetableEntries} timetable items`,
      hasData: input.halls.length > 0 || timetableEntries > 0 || Object.keys(input.shiftAllocations || {}).length > 0,
    },
    results: summarizeResultsStorage(resEntries),
    tarbiyah: summarizeTarbiyahStorage(tarEntries),
    meelad: summarizeMeeladStorage(meeladEntries),
    fees: summarizeFeesStorage(feeEntries),
  };
}

export function buildSelectiveBackupPayload(
  selectedModules: AppDataModuleId[],
  input: WorkspaceBackupSnapshotInput
): CentralHubBackupFileV2 {
  const uniqueSelected = ALL_APP_DATA_MODULES.filter((id) => selectedModules.includes(id));
  const modules: CentralHubBackupFileV2["modules"] = {};

  if (uniqueSelected.includes("hub")) {
    modules.hub = {
      profile: {
        madrasaName: input.madrasaName,
        madrasaPlace: input.madrasaPlace,
        madrasaRegNo: input.madrasaRegNo,
        madrasaWhatsapp: input.madrasaWhatsapp,
        academicYear: input.academicYear,
        activeExamTerm: input.activeExamTerm,
        autoCalculateMeeladCategory: input.autoCalculateMeeladCategory,
        studentPinSource: input.studentPinSource,
        siblingSecurityMode: input.siblingSecurityMode,
        selectedSyllabusId: input.selectedSyllabusId,
        selectedSyllabusName: input.selectedSyllabusName,
        classSignatureLabel: input.classSignatureLabel,
        headSignatureLabel: input.headSignatureLabel,
        signatureLabelsCustomized: input.signatureLabelsCustomized,
      },
      students: input.students,
      deletedStudentIds: input.deletedStudentIds,
      usthads: input.usthads,
      classDivisionsMap: input.classDivisionsMap,
      extraStorage: collectMatchingLocalStorage(["madrasas_list", "active_madrasa_id"], HUB_PREFIX_KEYS),
    };
  }

  if (uniqueSelected.includes("seating")) {
    modules.seating = {
      halls: input.halls,
      shiftsConfig: {
        shiftsCount: input.shiftsCount,
        shiftsMode: input.shiftsMode,
        classShiftMap: input.classShiftMap,
        activeShift: input.activeShift,
      },
      strengthConfig: {
        rollPatternMode: input.rollPatternMode,
      },
      timetable: {
        classTimetableMap: input.classTimetableMap,
        namedTimetables: input.namedTimetables,
        activeTimetableId: input.activeTimetableId,
        selectedBoardIdToLoad: input.selectedBoardIdToLoad,
        showExamTimetableOnLabel: input.showExamTimetableOnLabel,
      },
      allocations: {
        shiftAllocations: input.shiftAllocations,
        batchResults: input.batchResults,
        hallDayMapping: input.hallDayMapping,
        seatingMode: input.seatingMode,
        seatingStrategy: input.seatingStrategy,
        isSeatingLocked: input.isSeatingLocked,
        seatingPublished: input.seatingPublished,
        timetablePublished: input.timetablePublished,
      },
      labelSettings: {
        labelCols: input.labelCols,
        labelRows: input.labelRows,
        hallTicketInstructions: input.hallTicketInstructions,
      },
      extraStorage: collectMatchingLocalStorage(SEATING_EXACT_KEYS, SEATING_PREFIX_KEYS),
    };
  }

  if (uniqueSelected.includes("results")) {
    modules.results = {
      storageEntries: collectMatchingLocalStorage(RESULTS_EXACT_KEYS, RESULTS_PREFIX_KEYS),
    };
  }

  if (uniqueSelected.includes("tarbiyah")) {
    modules.tarbiyah = {
      storageEntries: collectMatchingLocalStorage(TARBIYAH_EXACT_KEYS, TARBIYAH_PREFIX_KEYS),
    };
  }

  if (uniqueSelected.includes("meelad")) {
    modules.meelad = {
      storageEntries: collectMatchingLocalStorage(MEELAD_EXACT_KEYS, MEELAD_PREFIX_KEYS),
    };
  }

  if (uniqueSelected.includes("fees")) {
    modules.fees = {
      storageEntries: collectMatchingLocalStorage(FEES_EXACT_KEYS, FEES_PREFIX_KEYS),
    };
  }

  return {
    schemaVersion: "2.0-central-hub",
    appName: "Smart Madrasa Central Hub",
    exportedAt: new Date().toISOString(),
    institutionName: input.madrasaName || "Madrasa",
    institutionRegNo: input.madrasaRegNo || "",
    includedModules: uniqueSelected,
    modules,
  };
}

export function downloadSelectiveBackupJson(
  selectedModules: AppDataModuleId[],
  input: WorkspaceBackupSnapshotInput
): CentralHubBackupFileV2 {
  const payload = buildSelectiveBackupPayload(selectedModules, input);
  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const cleanName = (input.madrasaName || "Madrasa").replace(/[^a-zA-Z0-9]/g, "_");
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${cleanName}_Central_Backup_${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return payload;
}

function emptyCountsMap(): Record<AppDataModuleId, ModuleCountSummary> {
  return {
    hub: { primaryCount: 0, summaryMl: "ഫയലിൽ ഇല്ല", summaryEn: "Not in file", hasData: false },
    seating: { primaryCount: 0, summaryMl: "ഫയലിൽ ഇല്ല", summaryEn: "Not in file", hasData: false },
    results: { primaryCount: 0, summaryMl: "ഫയലിൽ ഇല്ല", summaryEn: "Not in file", hasData: false },
    tarbiyah: { primaryCount: 0, summaryMl: "ഫയലിൽ ഇല്ല", summaryEn: "Not in file", hasData: false },
    meelad: { primaryCount: 0, summaryMl: "ഫയലിൽ ഇല്ല", summaryEn: "Not in file", hasData: false },
    fees: { primaryCount: 0, summaryMl: "ഫയലിൽ ഇല്ല", summaryEn: "Not in file", hasData: false },
  };
}

export function inspectBackupFilePayload(parsed: any): InspectedBackupFile {
  const emptyCounts = emptyCountsMap();
  if (!parsed || typeof parsed !== "object") {
    return {
      isValid: false,
      errorMsg: "സാധുവായ JSON ബാക്കപ്പ് ഫയൽ അല്ല.",
      format: "v2",
      versionLabel: "Unknown",
      availableModules: [],
      countsByModule: emptyCounts,
      rawPayload: parsed,
    };
  }

  // Case 1: v2.0 Central Hub Selective Backup
  if (parsed.schemaVersion === "2.0-central-hub" && parsed.modules && typeof parsed.modules === "object") {
    const mods = parsed.modules as CentralHubBackupFileV2["modules"];
    const availableModules: AppDataModuleId[] = [];
    const countsByModule = emptyCountsMap();

    if (mods.hub) {
      availableModules.push("hub");
      const stCount = Array.isArray(mods.hub.students) ? mods.hub.students.filter((s) => s?.isActive !== false).length : 0;
      const ustCount = Array.isArray(mods.hub.usthads) ? mods.hub.usthads.filter((u) => u?.isActive !== false).length : 0;
      countsByModule.hub = {
        primaryCount: stCount,
        summaryMl: `${stCount} വിദ്യാർത്ഥികൾ · ${ustCount} ഉസ്താദുമാർ`,
        summaryEn: `${stCount} student(s) · ${ustCount} usthad(s)`,
        hasData: true,
      };
    }

    if (mods.seating) {
      availableModules.push("seating");
      const hallsCount = Array.isArray(mods.seating.halls) ? mods.seating.halls.length : 0;
      const ttCount = mods.seating.timetable?.classTimetableMap
        ? Object.values(mods.seating.timetable.classTimetableMap).reduce(
            (sum: number, arr: any) => sum + (Array.isArray(arr) ? arr.length : 0),
            0
          )
        : 0;
      countsByModule.seating = {
        primaryCount: hallsCount,
        summaryMl: `${hallsCount} ഹാളുകൾ · ${ttCount} ടൈംടേബിൾ എൻട്രികൾ`,
        summaryEn: `${hallsCount} hall(s) · ${ttCount} timetable items`,
        hasData: true,
      };
    }

    if (mods.results) {
      availableModules.push("results");
      countsByModule.results = {
        ...summarizeResultsStorage(mods.results.storageEntries || {}),
        hasData: true,
      };
    }

    if (mods.tarbiyah) {
      availableModules.push("tarbiyah");
      countsByModule.tarbiyah = {
        ...summarizeTarbiyahStorage(mods.tarbiyah.storageEntries || {}),
        hasData: true,
      };
    }

    if (mods.meelad) {
      availableModules.push("meelad");
      countsByModule.meelad = {
        ...summarizeMeeladStorage(mods.meelad.storageEntries || {}),
        hasData: true,
      };
    }

    if (mods.fees) {
      availableModules.push("fees");
      countsByModule.fees = {
        ...summarizeFeesStorage(mods.fees.storageEntries || {}),
        hasData: true,
      };
    }

    if (availableModules.length === 0) {
      return {
        isValid: false,
        errorMsg: "ഈ ബാക്കപ്പ് ഫയലിൽ ആപ്പ് ഡാറ്റയൊന്നും കണ്ടെത്താനായില്ല.",
        format: "v2",
        versionLabel: "v2.0 Central Hub",
        exportedAt: parsed.exportedAt,
        institutionName: parsed.institutionName,
        availableModules: [],
        countsByModule,
        rawPayload: parsed,
      };
    }

    return {
      isValid: true,
      format: "v2",
      versionLabel: "v2.0 Central Hub Backup",
      exportedAt: parsed.exportedAt,
      institutionName: parsed.institutionName,
      availableModules,
      countsByModule,
      rawPayload: parsed,
    };
  }

  // Case 2: Legacy v1.0 Seat Manager Backup JSON
  const looksLikeLegacyV1 = Boolean(
    parsed.madrasaProfile ||
      Array.isArray(parsed.students) ||
      Array.isArray(parsed.halls) ||
      parsed.timetable ||
      parsed.shiftsConfig
  );
  if (looksLikeLegacyV1) {
    const availableModules: AppDataModuleId[] = [];
    const countsByModule = emptyCountsMap();

    const hasHubPart = Boolean(
      parsed.madrasaProfile || Array.isArray(parsed.students) || parsed.strengthConfig?.classDivisionsMap
    );
    if (hasHubPart) {
      availableModules.push("hub");
      const stCount = Array.isArray(parsed.students) ? parsed.students.length : 0;
      countsByModule.hub = {
        primaryCount: stCount,
        summaryMl: `${stCount} വിദ്യാർത്ഥികൾ · മദ്റസ പ്രൊഫൈൽ (Legacy v1.0)`,
        summaryEn: `${stCount} student(s) · profile (Legacy v1.0)`,
        hasData: true,
      };
    }

    const hasSeatingPart = Boolean(
      Array.isArray(parsed.halls) || parsed.shiftsConfig || parsed.timetable || parsed.labelSettings
    );
    if (hasSeatingPart) {
      availableModules.push("seating");
      const hallsCount = Array.isArray(parsed.halls) ? parsed.halls.length : 0;
      countsByModule.seating = {
        primaryCount: hallsCount,
        summaryMl: `${hallsCount} ഹാളുകൾ · ഷിഫ്റ്റ് & ടൈംടേബിൾ (Legacy v1.0)`,
        summaryEn: `${hallsCount} hall(s) · shifts & timetable (Legacy v1.0)`,
        hasData: true,
      };
    }

    return {
      isValid: availableModules.length > 0,
      errorMsg: availableModules.length === 0 ? "ബാക്കപ്പ് ഫയലിൽ ഡാറ്റ ഇല്ല." : undefined,
      format: "legacy-v1",
      versionLabel: "v1.0 Seat Manager (Compatible)",
      exportedAt: parsed.exportDate,
      institutionName: parsed.madrasaProfile?.madrasaName,
      availableModules,
      countsByModule,
      rawPayload: parsed,
    };
  }

  return {
    isValid: false,
    errorMsg: "അറിയാത്ത ബാക്കപ്പ് ഫയൽ ഫോർമാറ്റ് ആണ്. സാധുവായ JSON ബാക്കപ്പ് തിരഞ്ഞെടുക്കുക.",
    format: "v2",
    versionLabel: "Unknown",
    availableModules: [],
    countsByModule: emptyCounts,
    rawPayload: parsed,
  };
}

export async function applySelectiveBackupRestore(
  inspected: InspectedBackupFile,
  selectedModules: AppDataModuleId[],
  handlers: SelectiveRestoreHandlers
): Promise<{ restoredModules: AppDataModuleId[] }> {
  if (!inspected.isValid) {
    throw new Error(inspected.errorMsg || "Invalid backup payload");
  }

  const targetModules = selectedModules.filter((m) => inspected.availableModules.includes(m));
  if (targetModules.length === 0) {
    throw new Error("റീസ്റ്റോർ ചെയ്യാൻ കുറഞ്ഞത് ഒരു ആപ്പ് എങ്കിലും തിരഞ്ഞെടുക്കുക.");
  }

  const raw = inspected.rawPayload;

  if (inspected.format === "legacy-v1") {
    if (targetModules.includes("hub")) {
      const sanitizedStudents: Student[] | undefined = Array.isArray(raw.students)
        ? raw.students.map((st: any) => ({
            ...st,
            name: st.name || "",
            admissionNumber: st.admissionNumber || st.admissionNo || "",
            classLevel: st.classLevel || st.studentClass || "Class 1",
            division: st.division || "A",
            gender: st.gender || "Male",
          }))
        : undefined;
      handlers.applyHubState({
        madrasaName: raw.madrasaProfile?.madrasaName,
        madrasaPlace: raw.madrasaProfile?.madrasaPlace,
        madrasaRegNo: raw.madrasaProfile?.madrasaRegNo,
        madrasaWhatsapp: raw.madrasaProfile?.madrasaWhatsapp,
        classSignatureLabel: raw.madrasaProfile?.classSignatureLabel,
        headSignatureLabel: raw.madrasaProfile?.headSignatureLabel,
        signatureLabelsCustomized: raw.madrasaProfile?.signatureLabelsCustomized,
        students: sanitizedStudents,
        classDivisionsMap: raw.strengthConfig?.classDivisionsMap,
      });
    }
    if (targetModules.includes("seating")) {
      handlers.applySeatingState({
        halls: Array.isArray(raw.halls) ? raw.halls : undefined,
        shiftsCount: raw.shiftsConfig?.shiftsCount,
        shiftsMode: raw.shiftsConfig?.shiftsMode,
        classShiftMap: raw.shiftsConfig?.classShiftMap,
        activeShift: raw.shiftsConfig?.activeShift,
        rollPatternMode: raw.strengthConfig?.rollPatternMode,
        classTimetableMap: raw.timetable?.classTimetableMap,
        selectedBoardIdToLoad: raw.timetable?.selectedBoardIdToLoad,
        showExamTimetableOnLabel: raw.timetable?.showExamTimetableOnLabel,
        labelCols: raw.labelSettings?.labelCols,
        labelRows: raw.labelSettings?.labelRows,
      });
      setTimeout(() => handlers.triggerSeatingRecompute?.(), 150);
    }
  } else {
    const mods = (raw as CentralHubBackupFileV2).modules;

    if (targetModules.includes("hub") && mods.hub) {
      if (mods.hub.extraStorage) {
        writeStorageEntries(mods.hub.extraStorage, ["madrasas_list", "active_madrasa_id"], HUB_PREFIX_KEYS);
      }
      handlers.applyHubState({
        ...mods.hub.profile,
        students: Array.isArray(mods.hub.students) ? mods.hub.students : [],
        deletedStudentIds: Array.isArray(mods.hub.deletedStudentIds) ? mods.hub.deletedStudentIds : [],
        usthads: Array.isArray(mods.hub.usthads) ? mods.hub.usthads : [],
        classDivisionsMap: mods.hub.classDivisionsMap || {},
      });
    }

    if (targetModules.includes("seating") && mods.seating) {
      if (mods.seating.extraStorage) {
        writeStorageEntries(mods.seating.extraStorage, SEATING_EXACT_KEYS, SEATING_PREFIX_KEYS);
      }
      handlers.applySeatingState({
        halls: Array.isArray(mods.seating.halls) ? mods.seating.halls : [],
        ...(mods.seating.shiftsConfig || {}),
        ...(mods.seating.strengthConfig || {}),
        ...(mods.seating.timetable || {}),
        ...(mods.seating.allocations || {}),
        ...(mods.seating.labelSettings || {}),
      });
      setTimeout(() => handlers.triggerSeatingRecompute?.(), 150);
    }

    if (targetModules.includes("results") && mods.results) {
      removeMatchingLocalStorage(RESULTS_EXACT_KEYS, RESULTS_PREFIX_KEYS);
      writeStorageEntries(mods.results.storageEntries, RESULTS_EXACT_KEYS, RESULTS_PREFIX_KEYS);
    }

    if (targetModules.includes("tarbiyah") && mods.tarbiyah) {
      removeMatchingLocalStorage(TARBIYAH_EXACT_KEYS, TARBIYAH_PREFIX_KEYS);
      writeStorageEntries(mods.tarbiyah.storageEntries, TARBIYAH_EXACT_KEYS, TARBIYAH_PREFIX_KEYS);
      dispatchTarbiyahSyncEvents();
    }

    if (targetModules.includes("meelad") && mods.meelad) {
      removeMatchingLocalStorage(MEELAD_EXACT_KEYS, MEELAD_PREFIX_KEYS);
      writeStorageEntries(mods.meelad.storageEntries, MEELAD_EXACT_KEYS, MEELAD_PREFIX_KEYS);
    }

    if (targetModules.includes("fees") && mods.fees) {
      removeMatchingLocalStorage(FEES_EXACT_KEYS, FEES_PREFIX_KEYS);
      writeStorageEntries(mods.fees.storageEntries, FEES_EXACT_KEYS, FEES_PREFIX_KEYS);
    }
  }

  clearPortalAndSyncFingerprints();
  dispatchHubSyncEvent("central_data_restore", targetModules.join(","));

  if (handlers.onPostMutationSync) {
    try {
      await handlers.onPostMutationSync(targetModules, "restore");
    } catch (err) {
      console.warn("Post-restore sync warning:", err);
    }
  }

  return { restoredModules: targetModules };
}

function buildBlankDivisionsMap(): Record<string, ClassDivisionEntry[]> {
  const blankMap: Record<string, ClassDivisionEntry[]> = {};
  for (let i = 1; i <= 12; i++) {
    blankMap[`Class ${i}`] = [{ id: `c${i}-A`, division: "A", boys: 0, girls: 0 }];
  }
  return blankMap;
}

async function deleteOwnedCollectionWithClassesSubdocs(
  collectionName: "tarbiyah_cycles" | "madrasa_results",
  uid: string
): Promise<void> {
  if (!db || !uid || isFirestoreWritesPaused()) return;
  try {
    const snap = await getDocs(
      query(collection(db, collectionName), where("ownerUid", "==", uid))
    );
    if (snap.empty) return;
    for (const parentDoc of snap.docs) {
      if (collectionName === "tarbiyah_cycles") {
        await deleteTarbiyahCycleFromFirestore(parentDoc.id, uid);
      } else {
        try {
          const subSnap = await getDocs(
            query(
              collection(db, "madrasa_results", parentDoc.id, "classes"),
              where("ownerUid", "==", uid)
            )
          );
          if (!subSnap.empty) {
            await Promise.allSettled(subSnap.docs.map((d) => deleteDoc(d.ref)));
          }
        } catch (e) { logError("deleteOwnedCollectionWithClassesSubdocs", e); }
        try {
          await deleteDoc(parentDoc.ref);
        } catch (e) { logError("deleteOwnedCollectionWithClassesSubdocs", e); }
      }
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      tripFirestoreQuotaCircuitBreaker(err);
    } else {
      console.warn(`Failed wiping Firestore ${collectionName}:`, err);
    }
  }
}

async function resetFirestoreModules(
  selectedModules: AppDataModuleId[],
  uid?: string | null
): Promise<void> {
  if (!db || !uid || uid.startsWith("demo_") || uid.startsWith("superadmin_")) return;
  if (isFirestoreWritesPaused()) return;

  const nowIso = new Date().toISOString();
  const blankDivisions = buildBlankDivisionsMap();
  const defaultSigs = getDefaultSignatureLabels("");
  const tasks: Promise<any>[] = [];

  if (selectedModules.includes("hub")) {
    tasks.push(
      setDoc(
        doc(db, "institutions", uid, "data", "roster"),
        {
          students: [],
          usthads: [],
          deletedStudentIds: [],
          classDivisionsMap: blankDivisions,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    tasks.push(
      setDoc(
        doc(db, "institutions", uid, "data", "settings"),
        {
          madrasaName: "",
          madrasaPlace: "",
          madrasaRegNo: "",
          madrasaWhatsapp: "",
          academicYear: "2025-2026",
          activeExamTerm: "quarterly",
          autoCalculateMeeladCategory: true,
          studentPinSource: "dob",
          siblingSecurityMode: "strict_family_phone",
          signatureLabelsCustomized: false,
          classSignatureLabel: defaultSigs.classSignatureLabel,
          headSignatureLabel: defaultSigs.headSignatureLabel,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    tasks.push(
      setDoc(
        doc(db, "portal_snapshots", `${uid}__core`),
        {
          id: `${uid}__core`,
          ownerUid: uid,
          targetInstId: uid,
          splitModules: true,
          moduleType: "core",
          students: [],
          usthads: [],
          classDivisionsMap: blankDivisions,
          madrasaProfile: {},
          updatedAt: nowIso,
        },
        { merge: true }
      )
    );
  }

  if (selectedModules.includes("seating")) {
    tasks.push(
      setDoc(
        doc(db, "institutions", uid, "data", "seating"),
        {
          halls: [],
          classShiftMap: {},
          shiftAllocations: "{}",
          isSeatingLocked: false,
          hallTicketInstructions: DEFAULT_HALL_TICKET_INSTRUCTIONS,
          attendanceDays: 7,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    tasks.push(
      setDoc(
        doc(db, "institutions", uid, "data", "timetables"),
        {
          examTimetable: {},
          namedTimetables: [],
          activeTimetableId: "",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    tasks.push(
      setDoc(
        doc(db, "portal_snapshots", `${uid}__seating`),
        {
          id: `${uid}__seating`,
          ownerUid: uid,
          targetInstId: uid,
          splitModules: true,
          moduleType: "seating",
          seatingSummary: {},
          dailySeatingSummary: {},
          updatedAt: nowIso,
        },
        { merge: true }
      )
    );
  }

  if (selectedModules.includes("results")) {
    tasks.push(
      setDoc(
        doc(db, "institutions", uid, "data", "examMaster"),
        {
          results: {},
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    tasks.push(
      setDoc(
        doc(db, "portal_snapshots", `${uid}__results`),
        {
          id: `${uid}__results`,
          ownerUid: uid,
          targetInstId: uid,
          splitModules: true,
          moduleType: "results",
          resultsClasses: {},
          resultsByTerm: {},
          classSubmissions: {},
          updatedAt: nowIso,
        },
        { merge: true }
      )
    );
    tasks.push(deleteOwnedCollectionWithClassesSubdocs("madrasa_results", uid));
  }

  if (selectedModules.includes("tarbiyah")) {
    tasks.push(
      setDoc(
        doc(db, "portal_snapshots", `${uid}__tarbiyah`),
        {
          id: `${uid}__tarbiyah`,
          ownerUid: uid,
          targetInstId: uid,
          splitModules: true,
          moduleType: "tarbiyah",
          tarbiyahCycle: null,
          tarbiyahCyclesList: [],
          updatedAt: nowIso,
        },
        { merge: true }
      )
    );
    tasks.push(deleteOwnedCollectionWithClassesSubdocs("tarbiyah_cycles", uid));
  }

  if (selectedModules.includes("meelad")) {
    for (const docId of [
      "meeladFest",
      "meeladFest_setup",
      "meeladFest_students",
      "meeladFest_scores",
    ] as const) {
      tasks.push(
        setDoc(
          doc(db, "institutions", uid, "data", docId),
          {
            cleared: true,
            updatedAt: serverTimestamp(),
          },
          { merge: false }
        )
      );
    }
    tasks.push(
      setDoc(
        doc(db, "portal_snapshots", `${uid}__seating`),
        {
          id: `${uid}__seating`,
          ownerUid: uid,
          targetInstId: uid,
          splitModules: true,
          moduleType: "seating",
          meeladData: {},
          updatedAt: nowIso,
        },
        { merge: true }
      )
    );
  }

  if (selectedModules.includes("fees")) {
    tasks.push(
      setDoc(
        doc(db, "portal_snapshots", `${uid}__core`),
        {
          id: `${uid}__core`,
          ownerUid: uid,
          targetInstId: uid,
          splitModules: true,
          moduleType: "core",
          feeRules: [],
          updatedAt: nowIso,
        },
        { merge: true }
      )
    );
  }

  const settled = await Promise.allSettled(tasks);
  settled.forEach((res) => {
    if (res.status === "rejected") {
      if (isFirestoreQuotaError(res.reason)) {
        tripFirestoreQuotaCircuitBreaker(res.reason);
      } else {
        console.warn("Firestore selective reset warning:", res.reason);
      }
    }
  });
}

export async function executeSelectiveFactoryReset(
  selectedModules: AppDataModuleId[],
  handlers: SelectiveResetHandlers,
  cloudContext?: CloudResetContext
): Promise<{ resetModules: AppDataModuleId[] }> {
  const uniqueSelected = ALL_APP_DATA_MODULES.filter((id) => selectedModules.includes(id));
  if (uniqueSelected.length === 0) {
    throw new Error("റീസെറ്റ് ചെയ്യാൻ കുറഞ്ഞത് ഒരു ആപ്പ് എങ്കിലും തിരഞ്ഞെടുക്കുക.");
  }

  const blankDivisions = buildBlankDivisionsMap();

  if (uniqueSelected.includes("hub")) {
    removeMatchingLocalStorage(HUB_EXACT_KEYS, HUB_PREFIX_KEYS);
    try {
      localStorage.setItem("madrasa_class_divisions_map", JSON.stringify(blankDivisions));
    } catch (e) { logError("executeSelectiveFactoryReset", e); }
    handlers.resetHubState(blankDivisions);
  }

  if (uniqueSelected.includes("seating")) {
    removeMatchingLocalStorage(SEATING_EXACT_KEYS, SEATING_PREFIX_KEYS);
    handlers.resetSeatingState();
  }

  if (uniqueSelected.includes("results")) {
    removeMatchingLocalStorage(RESULTS_EXACT_KEYS, RESULTS_PREFIX_KEYS);
    handlers.resetResultsState?.();
  }

  if (uniqueSelected.includes("tarbiyah")) {
    removeMatchingLocalStorage(TARBIYAH_EXACT_KEYS, TARBIYAH_PREFIX_KEYS);
    try {
      localStorage.setItem("tarbiyah_v2_clean_slate_done", "1");
    } catch (e) { logError("executeSelectiveFactoryReset", e); }
    dispatchTarbiyahSyncEvents();
  }

  if (uniqueSelected.includes("meelad")) {
    removeMatchingLocalStorage(MEELAD_EXACT_KEYS, MEELAD_PREFIX_KEYS);
  }

  if (uniqueSelected.includes("fees")) {
    removeMatchingLocalStorage(FEES_EXACT_KEYS, FEES_PREFIX_KEYS);
  }

  clearPortalAndSyncFingerprints();
  dispatchHubSyncEvent("central_data_reset", uniqueSelected.join(","));

  if (cloudContext?.uid && !cloudContext.isDemo) {
    await resetFirestoreModules(uniqueSelected, cloudContext.uid);
  }

  if (handlers.onPostMutationSync) {
    try {
      await handlers.onPostMutationSync(uniqueSelected, "reset");
    } catch (err) {
      console.warn("Post-reset sync warning:", err);
    }
  }

  return { resetModules: uniqueSelected };
}
