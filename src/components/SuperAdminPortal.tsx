import React, { useState, useEffect } from "react";
import { 
  ShieldCheck, 
  Users, 
  Search, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  ExternalLink, 
  PhoneCall, 
  Building, 
  Settings, 
  Sparkles,
  ChevronRight,
  Share2,
  Printer,
  Edit,
  X,
  Save,
  FileText,
  Plus,
  Trash2,
  Eye,
  RotateCcw,
  Check,
  AlignLeft,
  Info,
  Calendar,
  BookOpen,
  Send,
  UserCheck,
  ArrowRight,
  ToggleLeft,
  ToggleRight,
  MessageSquare,
  CheckCheck,
  Download,
  Copy,
  Filter,
  Smartphone,
  MessageCircle,
  XCircle,
  ShieldAlert,
  UserPlus,
  UserMinus,
  Shield,
  Layers,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Upload,
  Database,
  Archive,
  HardDrive,
  AlertCircle
} from "lucide-react";
import { OfficialBoardTimetable, OfficialTimetableEntry, ExamTermType, TimetableSource, MadrasaLicense, AccountsUser, SubjectCategoryItem, SubjectCategoryColorKey, SubjectTermBlueprint, TermBlueprintKey } from "../types";
import { getBoardGroupKey, getCleanBoardBaseName } from "../utils/timetableHealth";
import { 
  EXAM_TERMS, 
  MASTER_SUBJECTS_DIRECTORY, 
  getSubjectsForClass, 
  getSeparatedSubjectsForClass,
  getMasterSubjectsDirectory, 
  saveMasterSubjectsDirectory, 
  resetMasterSubjectsDirectory, 
  fetchRemoteSubjectDirectory,
  getSubjectCategories,
  saveSubjectCategories,
  resetSubjectCategories,
  SubjectItem,
  toDateInputValue,
  formatToDdMmmYyyy,
  formatDateWithDay,
  normalizeClassKey,
  SAMASTHA_SYLLABUS_TEMPLATE,
  getDynamicDefaultStartDate,
  getDynamicAcademicYear,
  getNextUnusedSubject,
  calculateSequentialDates
} from "../data/subjectDirectory";
import TermBlueprintEditor from "./TermBlueprintEditor";
import { DEFAULT_OFFICIAL_TIMETABLES } from "../data/defaultTimetables";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db, auth } from "../firebase";
import ConfirmModal, { ConfirmDialogOptions } from "./ConfirmModal";
import { getSuperAdminAuthHeaders } from "../utils/adminAuthHeaders";
import SuperAdminHifzEditor from "./SuperAdminHifzEditor";
import {
  SystemConfig, 
  defaultSystemConfig, 
  fetchRemoteSystemConfig, 
  updateRemoteSystemConfig, 
  getSuperAdminList,
  addSuperAdminUser,
  removeSuperAdminUser,
  SuperAdminUser,
  getAccountsUsersList,
  addAccountsUser,
  removeAccountsUser,
  isAccountsEmail
} from "../systemConfig";
import DatabaseAuditModal from "./DatabaseAuditModal";

export interface CRMUser {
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
  source: string;
  notes?: string;
  students?: any[];
}

interface SuperAdminPortalProps {
  initialTab?: "madrasas" | "timetables" | "system_settings";
  onSwitchToUserMode: () => void;
  onImportMadrasaToWorkspace?: (madrasaData: any, autoPrint?: boolean) => void;
  onOpenAdminCleanup?: () => void;
}

function getMadrasaLicense(user: { id?: string; regNo?: string; name?: string; phone?: string; email?: string }, licensesMap: Record<string, MadrasaLicense>): MadrasaLicense | null {
  if (!user || !licensesMap) return null;
  const cleanPhone = (user.phone || "").replace(/\D/g, "");
  const p10 = cleanPhone.slice(-10);
  const cleanEmail = (user.email || "").trim().toLowerCase();

  const keys = [
    user.id,
    user.regNo,
    user.name,
    user.phone,
    cleanEmail,
    p10,
    p10.length === 10 ? `91${p10}` : ""
  ].filter(Boolean) as string[];

  for (const k of keys) {
    if (licensesMap[k]) return licensesMap[k];
  }

  for (const [, lic] of Object.entries(licensesMap)) {
    if (!lic) continue;
    if (user.id && lic.madrasaId === user.id) return lic;
    if (cleanEmail && lic.email && lic.email.trim().toLowerCase() === cleanEmail) return lic;
    if (user.regNo && lic.regNo && lic.regNo.trim().toLowerCase() === user.regNo.trim().toLowerCase()) return lic;
    if (user.name && lic.madrasaName && lic.madrasaName.trim().toLowerCase() === user.name.trim().toLowerCase()) return lic;
    if (p10 && lic.phone) {
      const licP = String(lic.phone).replace(/\D/g, "").slice(-10);
      if (licP && licP === p10) return lic;
    }
  }

  return null;
}

export default function SuperAdminPortal({ onSwitchToUserMode, onImportMadrasaToWorkspace, onOpenAdminCleanup, initialTab = "madrasas" }: SuperAdminPortalProps) {
  const [activeTab, setActiveTab] = useState<"madrasas" | "timetables" | "system_settings">(initialTab || "madrasas");

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Madrasa License Directory & WhatsApp Broadcast State
  const [crmUsers, setCrmUsers] = useState<CRMUser[]>([]);
  const [crmSearchQuery, setCrmSearchQuery] = useState("");
  const [crmFilter, setCrmFilter] = useState<"all" | "today" | "week" | "large" | "paid" | "trial" | "expired">("all");
  const [marketingTemplate, setMarketingTemplate] = useState<string>("software_launch");
  const [customMarketingMessage, setCustomMarketingMessage] = useState<string>("");
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Dynamic Madrasa License Management State
  const [licensesMap, setLicensesMap] = useState<Record<string, MadrasaLicense>>(() => {
    try {
      const saved = localStorage.getItem("madrasa_licenses_map");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [selectedUserForLicense, setSelectedUserForLicense] = useState<CRMUser | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<"trial" | "paid" | "expired">("paid");
  const [licensePlan, setLicensePlan] = useState<"bundle" | "seating_only" | "result_only" | "tarbiyah_only">("bundle");
  const [licenseDurationMonths, setLicenseDurationMonths] = useState<number>(12);
  const [licenseAmountPaid, setLicenseAmountPaid] = useState<number>(399);
  const [licenseExpiresAt, setLicenseExpiresAt] = useState<string>(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split("T")[0];
  });
  const [licenseNotes, setLicenseNotes] = useState<string>("");
  const [licenseFeedback, setLicenseFeedback] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);
  const [adminToast, setAdminToast] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const showAdminToast = (text: string, type: "success" | "error" = "error") => {
    setAdminToast({ text, type });
    setTimeout(() => setAdminToast(curr => (curr?.text === text ? null : curr)), 4000);
  };

  // Software License Rates (synced with ads_config.json pricingPlans)
  const [adsConfigState, setAdsConfigState] = useState<any>({
    adsEnabled: true,
    adMode: "hybrid",
    adsensePublisherId: "",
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
  });

  // Direct User Activation by Phone/Email without request
  const [directInput, setDirectInput] = useState<string>("");
  const [directMadrasaName, setDirectMadrasaName] = useState<string>("");
  const [directRegNo, setDirectRegNo] = useState<string>("");
  const [isDirectActivating, setIsDirectActivating] = useState<boolean>(false);
  const [directFeedback, setDirectFeedback] = useState<string | null>(null);

  // System Configuration & Payment Details State
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(defaultSystemConfig);
  const [isSavingSystemConfig, setIsSavingSystemConfig] = useState(false);
  const [systemConfigFeedback, setSystemConfigFeedback] = useState<string | null>(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);

  // Official Board Timetables State
  const [timetables, setTimetables] = useState<OfficialBoardTimetable[]>(() => {
    try {
      const cached = localStorage.getItem("madrasa_official_boards_cache");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_OFFICIAL_TIMETABLES;
  });
  const [activeBoardId, setActiveBoardId] = useState<string>(() => {
    try {
      const meta = localStorage.getItem("madrasa_active_board_metadata");
      if (meta) {
        const parsed = JSON.parse(meta);
        if (parsed?.boardId) return parsed.boardId;
      }
    } catch (e) {}
    return "ardha_varshika_2026";
  });
  const [activeClassKey, setActiveClassKey] = useState<string>("Class 5");
  const [isSavingTimetable, setIsSavingTimetable] = useState(false);
  const [timetableFeedback, setTimetableFeedback] = useState<string | null>(null);
  const [isCreatingBoard, setIsCreatingBoard] = useState(false);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restorePreviewData, setRestorePreviewData] = useState<any>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [serverSnapshotInfo, setServerSnapshotInfo] = useState<{ hasBackup: boolean; createdAt?: string; totalBoards?: number } | null>(null);
  const [batchExamStartDate, setBatchExamStartDate] = useState<string>(() => getDynamicDefaultStartDate());
  const [batchSkipFriday, setBatchSkipFriday] = useState<boolean>(true);
  const [editingDateKey, setEditingDateKey] = useState<string | null>(null);
  const [editingDateText, setEditingDateText] = useState<string>("");
  const [newBoardForm, setNewBoardForm] = useState({
    boardName: "",
    boardNameMl: "",
    academicYear: getDynamicAcademicYear(),
    term: "quarterly" as ExamTermType,
    termMl: "പാദവാർഷിക പരീക്ഷ",
    description: "",
    isVerified: true,
    source: "superadmin_verified" as TimetableSource,
    category: "general" as "general" | "school"
  });

  // 2-Level Board -> Add New Exam Term Modal State (reuses parent board subjects automatically)
  const [showAddTermModal, setShowAddTermModal] = useState(false);
  const [addTermForm, setAddTermForm] = useState({
    term: "half_yearly" as ExamTermType,
    academicYear: getDynamicAcademicYear(),
    startDate: getDynamicDefaultStartDate(),
    timing: "06:30 AM - 08:30 AM",
    skipFriday: true,
    description: "",
  });

  // 3-Step Board Creation Wizard State
  const [boardWizardStep, setBoardWizardStep] = useState<1 | 2 | 3>(1);
  const [wizardActiveCls, setWizardActiveCls] = useState<string>("Class 1");
  const [wizardClasses, setWizardClasses] = useState<Record<string, OfficialTimetableEntry[]>>({});
  const [wizardStartDate, setWizardStartDate] = useState<string>(() => getDynamicDefaultStartDate());
  const [wizardSkipFriday, setWizardSkipFriday] = useState<boolean>(true);
  const [wizardTimingToAll, setWizardTimingToAll] = useState<string>("06:30 AM - 08:30 AM");
  const [wizardNewSubMl, setWizardNewSubMl] = useState("");
  const [wizardNewSubEn, setWizardNewSubEn] = useState("");
  const [wizardNewSubCat, setWizardNewSubCat] = useState<string>("fiqh");

  // Copy Schedule to Other Classes Modal State
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [copySourceClass, setCopySourceClass] = useState<string>("Class 1");
  const [copyTargetClasses, setCopyTargetClasses] = useState<string[]>([]);
  const [copyMode, setCopyMode] = useState<"structure_only" | "full_schedule">("structure_only");

  // Subject Directory & Dynamic Categories State
  const [timetableSubTab, setTimetableSubTab] = useState<"timetables" | "directory" | "hifz_syllabus">("timetables");
  const [masterDir, setMasterDir] = useState<Record<string, SubjectItem[]>>(() => getMasterSubjectsDirectory());
  const [subjectCategories, setSubjectCategories] = useState<SubjectCategoryItem[]>(() => getSubjectCategories());
  const [dirCategoryFilter, setDirCategoryFilter] = useState<string>("all");
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [catEditorForm, setCatEditorForm] = useState<{
    editingId: string | null;
    nameMl: string;
    nameEn: string;
    colorKey: SubjectCategoryColorKey;
  }>({ editingId: null, nameMl: "", nameEn: "", colorKey: "sky" });

  useEffect(() => {
    const handleDirUpdate = () => {
      setMasterDir(getMasterSubjectsDirectory());
    };
    const handleCatUpdate = () => {
      setSubjectCategories(getSubjectCategories());
    };
    window.addEventListener("subjects-directory-updated", handleDirUpdate);
    window.addEventListener("subject-categories-updated", handleCatUpdate);
    return () => {
      window.removeEventListener("subjects-directory-updated", handleDirUpdate);
      window.removeEventListener("subject-categories-updated", handleCatUpdate);
    };
  }, []);
  const [dirSelectedClass, setDirSelectedClass] = useState<string>("Class 5");
  const [isAddingSubjectToDir, setIsAddingSubjectToDir] = useState(false);
  const [dirNewSubjectForm, setDirNewSubjectForm] = useState<{
    nameMl: string;
    nameEn: string;
    category: string;
    termBlueprints: Partial<Record<TermBlueprintKey, SubjectTermBlueprint>>;
  }>({
    nameMl: "",
    nameEn: "",
    category: "fiqh",
    termBlueprints: {}
  });
  const [customEditingDays, setCustomEditingDays] = useState<Record<string, boolean>>({});
  const [swappingDayIndex, setSwappingDayIndex] = useState<number | null>(null);
  const [editingSubject, setEditingSubject] = useState<{ classKey: string; subject: SubjectItem } | null>(null);
  const [editingBoardDetails, setEditingBoardDetails] = useState<OfficialBoardTimetable | null>(null);

  // SuperAdmin Edit/Correction Modal State
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    madrasaName: "",
    regNo: "",
    place: "",
    phone: ""
  });

  // Super Admin Management State
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [isAddingSuperAdmin, setIsAddingSuperAdmin] = useState(false);
  const [superAdminFeedback, setSuperAdminFeedback] = useState<string | null>(null);

  const handleAddSuperAdmin = async () => {
    if (!newAdminEmail.trim()) {
      setSuperAdminFeedback("❌ ഇമെയിൽ വിലാസം നൽകുക (Email required)");
      return;
    }
    setIsAddingSuperAdmin(true);
    setSuperAdminFeedback(null);
    try {
      const res = await addSuperAdminUser(newAdminEmail, newAdminName, "Root Admin");
      if (res.success) {
        setSystemConfig(prev => ({
          ...prev,
          superAdmins: res.list
        }));
        setNewAdminEmail("");
        setNewAdminName("");
        setSuperAdminFeedback(`✅ "${newAdminEmail}" എന്ന ഉപയോക്താവിന് സൂപ്പർ അഡ്മിൻ അധികാരം നൽകി!`);
        setTimeout(() => setSuperAdminFeedback(null), 4000);
      } else {
        setSuperAdminFeedback("❌ " + (res.error || "Failed to add super admin"));
      }
    } catch (e: any) {
      setSuperAdminFeedback("❌ Error: " + e.message);
    } finally {
      setIsAddingSuperAdmin(false);
    }
  };

  const handleRemoveSuperAdmin = (email: string) => {
    setConfirmDialog({
      title: "സൂപ്പർ അഡ്മിൻ ഒഴിവാക്കണോ?",
      message: `"${email}" എന്ന ഉപയോക്താവിനെ സൂപ്പർ അഡ്മിൻ പട്ടികയിൽ നിന്ന് ഒഴിവാക്കണോ?`,
      confirmText: "ഒഴിവാക്കുക",
      type: "danger",
      icon: "trash",
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await removeSuperAdminUser(email);
          if (res.success) {
            setSystemConfig(prev => ({
              ...prev,
              superAdmins: res.list
            }));
            setSuperAdminFeedback(`✓ "${email}" എന്ന അക്കൗണ്ടിന്റെ സൂപ്പർ അഡ്മിൻ പദവി ഒഴിവാക്കി.`);
            setTimeout(() => setSuperAdminFeedback(null), 4000);
          } else {
            showAdminToast(res.error || "Failed to remove super admin", "error");
          }
        } catch (e: any) {
          showAdminToast("Error: " + e.message, "error");
        }
      }
    });
  };

  // Accounts Team Management State
  const [newAccountsEmail, setNewAccountsEmail] = useState("");
  const [newAccountsName, setNewAccountsName] = useState("");
  const [newAccountsPhone, setNewAccountsPhone] = useState("");
  const [isAddingAccountsUser, setIsAddingAccountsUser] = useState(false);
  const [accountsFeedback, setAccountsFeedback] = useState<string | null>(null);

  const handleAddAccountsUser = async () => {
    if (!newAccountsEmail.trim()) {
      setAccountsFeedback("❌ ഇമെയിൽ വിലാസം നൽകുക (Email required)");
      return;
    }
    setIsAddingAccountsUser(true);
    setAccountsFeedback(null);
    try {
      const res = await addAccountsUser(newAccountsEmail, newAccountsName, newAccountsPhone, "Super Admin");
      if (res.success) {
        setSystemConfig(prev => ({
          ...prev,
          accountsUsers: res.list
        }));
        setNewAccountsEmail("");
        setNewAccountsName("");
        setNewAccountsPhone("");
        setAccountsFeedback(`✅ "${newAccountsEmail}" എന്ന അക്കൗണ്ട്സ് ടീം അംഗത്തെ വിജയകരമായി ചേർത്തു!`);
        setTimeout(() => setAccountsFeedback(null), 4000);
      } else {
        setAccountsFeedback("❌ " + (res.error || "Failed to add accounts user"));
      }
    } catch (e: any) {
      setAccountsFeedback("❌ Error: " + e.message);
    } finally {
      setIsAddingAccountsUser(false);
    }
  };

  const handleRemoveAccountsUser = (email: string) => {
    setConfirmDialog({
      title: "അക്കൗണ്ട്സ് ടീമിൽ നിന്ന് ഒഴിവാക്കണോ?",
      message: `"${email}" എന്ന ഉപയോക്താവിനെ അക്കൗണ്ട്സ് ടീമിൽ നിന്ന് ഒഴിവാക്കണോ?`,
      confirmText: "ഒഴിവാക്കുക",
      type: "danger",
      icon: "trash",
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await removeAccountsUser(email);
          if (res.success) {
            setSystemConfig(prev => ({
              ...prev,
              accountsUsers: res.list
            }));
            setAccountsFeedback(`✓ "${email}" എന്നയാളെ അക്കൗണ്ട്സ് ടീമിൽ നിന്ന് ഒഴിവാക്കി.`);
            setTimeout(() => setAccountsFeedback(null), 4000);
          } else {
            showAdminToast(res.error || "Failed to remove accounts user", "error");
          }
        } catch (e: any) {
          showAdminToast("Error: " + e.message, "error");
        }
      }
    });
  };

  const getAdminHeaderEmail = (): string => {
    return auth?.currentUser?.email || "edavachalniyas@gmail.com";
  };

  const getLicensePlanAmount = (
    plan: "bundle" | "seating_only" | "result_only" | "tarbiyah_only" = "bundle",
    months: number = 12
  ): number => {
    const plans = adsConfigState?.pricingPlans || {};
    if (plan === "bundle") return Number(plans.vip_1y ?? 399);
    const isShort = months <= 3;
    if (plan === "seating_only") return Number(isShort ? (plans.seating_3m ?? 99) : (plans.seating_1y ?? 199));
    if (plan === "result_only") return Number(isShort ? (plans.result_3m ?? 99) : (plans.result_1y ?? 199));
    return Number(isShort ? (plans.tarbiyah_3m ?? 99) : (plans.tarbiyah_1y ?? 199));
  };

  const persistLicenseToCloudAndServer = async (newLic: MadrasaLicense): Promise<{ ok: boolean; error?: string }> => {
    let serverOk = false;
    let serverErr: string | undefined;
    try {
      const authHeaders = await getSuperAdminAuthHeaders(true);
      const res = await fetch("/api/licenses", {
        method: "POST",
        headers: {
          ...authHeaders,
          "X-Admin-Email": authHeaders["x-admin-email"] || getAdminHeaderEmail()
        },
        body: JSON.stringify(newLic)
      });
      if (res.ok) {
        serverOk = true;
      } else {
        const errData = await res.json().catch(() => ({}));
        serverErr = errData.error || `HTTP ${res.status}`;
      }
    } catch (e: any) {
      serverErr = e?.message || "Network error";
    }

    let cloudOk = false;
    try {
      if (db) {
        const rawId = newLic.madrasaId || newLic.regNo || newLic.phone || newLic.email || newLic.madrasaName || `lic_${Date.now()}`;
        const safeDocId = String(rawId).replace(/[^a-zA-Z0-9_.-]/g, "_");
        await setDoc(doc(db, "madrasa_licenses", safeDocId), {
          ...newLic,
          updatedAt: new Date().toISOString()
        }, { merge: true });
        cloudOk = true;
      }
    } catch (fsErr: any) {
      console.warn("Firestore madrasa_licenses sync warning:", fsErr?.message || fsErr);
    }

    return { ok: serverOk || cloudOk, error: serverErr };
  };

  const handleQuickToggleLicense = (user: CRMUser) => {
    const existing = getMadrasaLicense(user, licensesMap);
    const isCurrentlyPaid = existing && existing.status === "paid" && (!existing.expiresAt || new Date(existing.expiresAt) > new Date());
    setConfirmDialog({
      title: isCurrentlyPaid ? "ലൈസൻസ് ഡീആക്ടിവേറ്റ് ചെയ്യണോ?" : "1 വർഷത്തെ ലൈസൻസ് ആക്ടിവേറ്റ് ചെയ്യണോ?",
      message: `${user.name || "ഈ മദ്റസയ്ക്ക്"} ${isCurrentlyPaid ? "VIP ലൈസൻസ് ഡീആക്ടിവേറ്റ് ചെയ്യണോ?" : "1 വർഷത്തെ VIP ലൈസൻസ് ആക്ടിവേറ്റ് ചെയ്യണോ?"}`,
      confirmText: isCurrentlyPaid ? "ഡീആക്ടിവേറ്റ് ചെയ്യുക" : "ആക്ടിവേറ്റ് ചെയ്യുക",
      type: isCurrentlyPaid ? "warning" : "success",
      icon: isCurrentlyPaid ? "warning" : "sparkles",
      onConfirm: () => {
        setConfirmDialog(null);
        void executeQuickToggleLicense(user);
      }
    });
  };

  const executeQuickToggleLicense = async (user: CRMUser) => {
    const key = user.id || user.regNo || user.email || user.name;
    const existing = getMadrasaLicense(user, licensesMap);
    const isCurrentlyPaid = existing && existing.status === "paid" && (!existing.expiresAt || new Date(existing.expiresAt) > new Date());

    const newStatus = isCurrentlyPaid ? "trial" : "paid";
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);

    const activePrice = getLicensePlanAmount("bundle", 12);
    const cleanPhone = (user.phone || "").replace(/\D/g, "");
    const p10 = cleanPhone.slice(-10);
    const cleanEmail = (user.email || "").trim().toLowerCase();

    const newLic: MadrasaLicense = {
      madrasaId: key,
      madrasaName: user.name,
      phone: user.phone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      regNo: user.regNo,
      status: newStatus,
      plan: "bundle",
      durationMonths: 12,
      amountPaid: newStatus === "paid" ? activePrice : 0,
      activatedAt: new Date().toISOString(),
      expiresAt: newStatus === "paid" ? d.toISOString() : undefined,
      activatedBy: getAdminHeaderEmail(),
      notes: newStatus === "paid" ? "Quick 1-click activated" : "Deactivated to trial"
    };

    const updated = {
      ...licensesMap,
      [key]: newLic,
      ...(user.regNo ? { [user.regNo]: newLic } : {}),
      ...(user.name ? { [user.name]: newLic } : {}),
      ...(cleanEmail ? { [cleanEmail]: newLic } : {}),
      ...(cleanPhone ? { [cleanPhone]: newLic } : {}),
      ...(p10 && p10.length === 10 ? { [p10]: newLic, [`91${p10}`]: newLic } : {})
    };

    setLicensesMap(updated);
    try { localStorage.setItem("madrasa_licenses_map", JSON.stringify(updated)); } catch (e) {}

    const syncRes = await persistLicenseToCloudAndServer(newLic);
    if (syncRes.ok) {
      setLicenseFeedback(`✅ ${user.name} ലൈസൻസ്: ${newStatus === "paid" ? `Paid Active (₹${activePrice})` : "Trial"}!`);
    } else {
      setLicenseFeedback(`⚠️ ${user.name} ലോക്കലിൽ അപ്ഡേറ്റ് ചെയ്തു, പക്ഷേ സെർവർ സിങ്ക് പരാജയപ്പെട്ടു: ${syncRes.error || "Unknown error"}`);
    }
    setTimeout(() => setLicenseFeedback(null), 3500);
  };

  const executePermanentDeleteUser = async (user: CRMUser) => {
    try {
      if (db) {
        try {
          await deleteDoc(doc(db, "institutions", user.id));
        } catch (e) {
          console.warn("Firestore delete err:", e);
        }
        try {
          const safeDocId = String(user.id || user.regNo || user.phone || user.name).replace(/[^a-zA-Z0-9_.-]/g, "_");
          await deleteDoc(doc(db, "madrasa_licenses", safeDocId));
        } catch (e) {}
      }
      setCrmUsers(prev => prev.filter(u => u.id !== user.id));
      setSubmissions(prev => prev.filter(s => s.id !== user.id && s.ownerUid !== user.id));

      const cleanPhone = (user.phone || "").replace(/\D/g, "");
      const p10 = cleanPhone.slice(-10);
      const cleanEmail = (user.email || "").trim().toLowerCase();
      setLicensesMap(prev => {
        const next = { ...prev };
        [user.id, user.regNo, user.name, user.phone, cleanEmail, cleanPhone, p10, p10 ? `91${p10}` : ""].forEach(k => {
          if (k) delete next[k];
        });
        try { localStorage.setItem("madrasa_licenses_map", JSON.stringify(next)); } catch (e) {}
        return next;
      });

      try {
        const authHeaders = await getSuperAdminAuthHeaders(false);
        await fetch(`/api/admin/delete-user/${user.id}`, {
          method: "DELETE",
          headers: {
            ...authHeaders,
            "x-admin-email": authHeaders["x-admin-email"] || getAdminHeaderEmail()
          }
        });
      } catch (e) {}

      setLicenseFeedback(`✅ "${user.name}" ഉം ബന്ധപ്പെട്ട ഡാറ്റകളും സ്ഥിരമായി നീക്കം ചെയ്തു.`);
      setTimeout(() => setLicenseFeedback(null), 4000);
    } catch (e: any) {
      setLicenseFeedback("❌ Failed to delete user: " + (e.message || "Unknown error"));
    }
  };

  const handlePermanentDeleteUser = (user: CRMUser) => {
    setConfirmDialog({
      title: "യൂസറെ സ്ഥിരമായി നീക്കം ചെയ്യണോ?",
      titleEn: "Permanently Delete User?",
      message: `"${user.name}" എന്ന മദ്റസയെയും ബന്ധപ്പെട്ട എല്ലാ ഡാറ്റാബേസ് രേഖകളെയും സ്ഥിരമായി ഡിലീറ്റ് ചെയ്യണോ?`,
      messageEn: `Permanently delete "${user.name}" and ALL their database records?`,
      subMessage: "ഈ പ്രവർത്തനം പിന്നീട് തിരിച്ചെടുക്കാൻ കഴിയില്ല.",
      confirmText: "സ്ഥിരമായി നീക്കം ചെയ്യുക",
      confirmTextEn: "Delete Permanently",
      type: "danger",
      icon: "trash",
      onConfirm: () => {
        setConfirmDialog(null);
        void executePermanentDeleteUser(user);
      }
    });
  };

  const handleDirectActivateByAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = directInput.trim().toLowerCase();
    if (!clean) {
      setDirectFeedback("❌ Please enter phone number, email or registration number.");
      return;
    }
    setIsDirectActivating(true);
    setDirectFeedback(null);
    try {
      const d = new Date();
      d.setFullYear(d.getFullYear() + 1);
      const mName = directMadrasaName.trim() || `Madrasa (${clean})`;
      const rNo = directRegNo.trim() || "DIRECT-ACTIVE";
      const isEmail = clean.includes("@");
      const cleanPhone = isEmail ? "" : clean.replace(/\D/g, "");
      const p10 = cleanPhone.slice(-10);
      const activePrice = getLicensePlanAmount("bundle", 12);

      const newLic: MadrasaLicense = {
        madrasaId: clean,
        madrasaName: mName,
        phone: isEmail ? "" : clean,
        ...(isEmail ? { email: clean } : {}),
        regNo: rNo,
        status: "paid",
        plan: "bundle",
        durationMonths: 12,
        amountPaid: activePrice,
        activatedAt: new Date().toISOString(),
        expiresAt: d.toISOString(),
        activatedBy: getAdminHeaderEmail(),
        notes: "Direct instant activation from Super Admin Dashboard"
      };

      const updated = {
        ...licensesMap,
        [clean]: newLic,
        [mName]: newLic,
        [rNo]: newLic,
        ...(cleanPhone ? { [cleanPhone]: newLic } : {}),
        ...(p10 && p10.length === 10 ? { [p10]: newLic, [`91${p10}`]: newLic } : {})
      };

      setLicensesMap(updated);
      try { localStorage.setItem("madrasa_licenses_map", JSON.stringify(updated)); } catch (e) {}

      const syncRes = await persistLicenseToCloudAndServer(newLic);
      if (syncRes.ok) {
        setDirectFeedback(`✅ "${clean}" (${mName}) ലൈസൻസ് (₹${activePrice} VIP 1-Year) വിജയകരമായി ആക്റ്റിവേറ്റ് ചെയ്തു!`);
      } else {
        setDirectFeedback(`⚠️ ലോക്കലിൽ ആക്റ്റിവേറ്റ് ചെയ്തു, പക്ഷേ സെർവർ പിശക്: ${syncRes.error}`);
      }
      setDirectInput("");
      setDirectMadrasaName("");
      setDirectRegNo("");
      setTimeout(() => setDirectFeedback(null), 4000);
    } catch (err: any) {
      setDirectFeedback("❌ Error: " + err.message);
    } finally {
      setIsDirectActivating(false);
    }
  };

  const handleOpenEditModal = (item: any) => {
    setEditingItem(item);
    setEditForm({
      madrasaName: item.madrasaName || item.name || "",
      regNo: item.regNo || "",
      place: item.place || "",
      phone: item.phone || ""
    });
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    try {
      const authHeaders = await getSuperAdminAuthHeaders(true);
      const res = await fetch(`/api/submissions/${editingItem.id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          name: editForm.madrasaName,
          regNo: editForm.regNo,
          place: editForm.place,
          phone: editForm.phone
        })
      });
      const data = await res.json();
      if (data.success) {
        setSubmissions(prev => prev.map(s => s.id === editingItem.id ? data.submission : s));
        showAdminToast("Madrasa Registration details updated successfully!", "success");
        setEditingItem(null);
      }
    } catch (e) {
      showAdminToast("Failed to save changes.", "error");
    }
  };

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const adminReadHeaders = await getSuperAdminAuthHeaders(false);
      const [resSubs, resTimetables, resSysConfig, resCrm, resLicenses, resDir, resAdsPublic] = await Promise.all([
        fetch("/api/submissions").then(async r => {
          if (!r.ok) throw new Error("Fetch failed");
          const text = await r.text();
          try { return JSON.parse(text); } catch { return { submissions: [] }; }
        }).catch(() => ({ submissions: [] })),
        fetch("/api/official-timetables").then(r => r.json()).catch(() => null),
        fetchRemoteSystemConfig(true),
        fetch("/api/crm-users", { headers: adminReadHeaders }).then(r => r.json()).catch(() => ({ users: [] })),
        fetch("/api/licenses").then(r => r.json()).catch(() => ({ licenses: {} })),
        fetchRemoteSubjectDirectory().catch(() => null),
        fetch("/api/ads/public").then(r => r.json()).catch(() => null)
      ]);
      
      if (resAdsPublic?.success && resAdsPublic?.config) {
        setAdsConfigState((prev: any) => ({
          ...prev,
          ...resAdsPublic.config,
          pricingPlans: {
            ...prev.pricingPlans,
            ...(resAdsPublic.config.pricingPlans || {})
          }
        }));
      }

      setSubmissions(resSubs.submissions || []);
      setSystemConfig(resSysConfig);

      let unifiedCrm: CRMUser[] = resCrm.users || [];
      try {
        if (db) {
          const instSnap = await getDocs(collection(db, "institutions"));
          instSnap.forEach(d => {
            const data = d.data();
            if (data && (data.name || data.email)) {
              const cleanPhone = (data.phone || "").replace(/[^0-9]/g, "");
              const p10 = cleanPhone.slice(-10);
              const cleanEmail = (data.email || "").trim().toLowerCase();
              const exists = unifiedCrm.some(u => 
                u.id === d.id || 
                (cleanEmail && u.email && u.email.trim().toLowerCase() === cleanEmail) ||
                (p10 && u.phone && u.phone.replace(/[^0-9]/g, "").slice(-10) === p10) ||
                (data.name && u.name && u.name.trim().toLowerCase() === data.name.trim().toLowerCase())
              );
              if (!exists) {
                unifiedCrm.push({
                  id: d.id,
                  name: data.name || "Registered Madrasa",
                  phone: data.phone || "",
                  regNo: data.regNo || "REG-2026",
                  place: data.place || "Kerala",
                  email: data.email || "",
                  studentCount: 0,
                  hallCount: 0,
                  lastActiveAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
                  firstSeenAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
                  lastAction: "Google / Cloud Login",
                  totalActionsCount: 1,
                  source: "Cloud Institution",
                  notes: ""
                });
              }
            }
          });
        }
      } catch (e) {
        console.warn("Firestore institutions sync notice:", e);
      }
      setCrmUsers(unifiedCrm);
      if (resDir) {
        setMasterDir(resDir);
      }

      // Merge licenses from Server API + Firestore madrasa_licenses
      const cloudLicenses: Record<string, MadrasaLicense> = {};
      try {
        if (db) {
          const licSnap = await getDocs(collection(db, "madrasa_licenses"));
          licSnap.forEach(docSnap => {
            const lic = docSnap.data() as MadrasaLicense;
            if (!lic) return;
            if (lic.madrasaId) cloudLicenses[lic.madrasaId] = lic;
            if (lic.regNo) cloudLicenses[lic.regNo] = lic;
            if (lic.madrasaName) cloudLicenses[lic.madrasaName] = lic;
            if (lic.email) cloudLicenses[String(lic.email).trim().toLowerCase()] = lic;
            if (lic.phone) {
              const cp = String(lic.phone).replace(/\D/g, "");
              const p10 = cp.slice(-10);
              if (cp) cloudLicenses[cp] = lic;
              if (p10.length === 10) {
                cloudLicenses[p10] = lic;
                cloudLicenses[`91${p10}`] = lic;
              }
            }
          });
        }
      } catch (e) {}

      const serverLicenses = (resLicenses && resLicenses.licenses) ? resLicenses.licenses : {};
      if (Object.keys(cloudLicenses).length > 0 || Object.keys(serverLicenses).length > 0) {
        setLicensesMap(prev => {
          const merged = { ...prev, ...cloudLicenses, ...serverLicenses };
          try { localStorage.setItem("madrasa_licenses_map", JSON.stringify(merged)); } catch (e) {}
          return merged;
        });
      }

      // Determine latest official timetables across Server API, Firestore Cloud, and Local Cache
      const serverResponded = Boolean(resTimetables && Array.isArray(resTimetables.timetables));
      let serverBoards: OfficialBoardTimetable[] = serverResponded ? resTimetables.timetables : [];
      let localBoards: OfficialBoardTimetable[] = [];
      try {
        const cached = localStorage.getItem("madrasa_official_boards_cache");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) localBoards = parsed;
        }
      } catch (e) {}

      let cloudBoards: OfficialBoardTimetable[] = [];
      let cloudUpdatedAt = 0;
      if (serverBoards.length === 0) {
        try {
          const fsSnap = await getDoc(doc(db, "system_settings", "official_timetables"));
          if (fsSnap.exists() && Array.isArray(fsSnap.data()?.timetables)) {
            cloudBoards = fsSnap.data().timetables;
            cloudUpdatedAt = new Date(fsSnap.data().updatedAt || 0).getTime() || 0;
          }
        } catch (fsErr) {}
      }

      if (serverResponded && serverBoards.length === 0 && cloudBoards.length === 0) {
        // Authoritative empty state: clear stale local cache so deleted boards don't ghost-reappear
        setTimetables([]);
        setActiveBoardId("");
        try {
          localStorage.setItem("madrasa_official_boards_cache", "[]");
          localStorage.removeItem("madrasa_active_board_metadata");
        } catch (e) {}
      } else {
        const getMaxTimestamp = (list: OfficialBoardTimetable[]) => {
          if (!Array.isArray(list) || list.length === 0) return 0;
          return Math.max(...list.map(b => new Date(b.lastUpdated || b.publishedAt || 0).getTime() || 0));
        };

        const candidates = [
          { list: serverBoards, time: getMaxTimestamp(serverBoards) },
          { list: cloudBoards, time: Math.max(getMaxTimestamp(cloudBoards), cloudUpdatedAt) },
          ...(serverResponded ? [] : [{ list: localBoards, time: getMaxTimestamp(localBoards) }])
        ].filter(c => c.list.length > 0);

        if (candidates.length > 0) {
          candidates.sort((a, b) => b.time - a.time);
          const bestBoards = candidates[0].list;
          setTimetables(bestBoards);
          try {
            localStorage.setItem("madrasa_official_boards_cache", JSON.stringify(bestBoards));
          } catch (e) {}
          if (bestBoards.length > 0 && !bestBoards.some((t: any) => t.id === activeBoardId)) {
            const defB = bestBoards.find((t: any) => t.isDefault) || bestBoards[0];
            setActiveBoardId(defB.id);
          }
        }
      }
    } catch (e) {
      console.error("Error loading admin data", e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSystemConfig = async (overrideConfig?: SystemConfig | any) => {
    setIsSavingSystemConfig(true);
    setSystemConfigFeedback(null);
    const isValidOverride =
      Boolean(overrideConfig) &&
      typeof overrideConfig === "object" &&
      "appName" in overrideConfig &&
      !("nativeEvent" in overrideConfig) &&
      !("preventDefault" in overrideConfig);
    const cfgToSave: SystemConfig = isValidOverride ? overrideConfig : systemConfig;
    try {
      const success = await updateRemoteSystemConfig(cfgToSave);
      setSystemConfig({ ...cfgToSave });
      if (success) {
        setSystemConfigFeedback("✅ സിസ്റ്റം ക്രമീകരണങ്ങളും ആപ്പ് മൊഡ്യൂൾ സ്റ്റാറ്റസും ക്ലൗഡിൽ സേവ് ചെയ്തു!");
      } else {
        setSystemConfigFeedback("⚠️ ക്ലൗഡ് കണക്ഷൻ ലഭ്യമല്ല, പ്രാദേശികമായി (Local) സേവ് ചെയ്തു.");
      }
      setTimeout(() => setSystemConfigFeedback(null), 4000);
    } catch (e: any) {
      console.error("handleSaveSystemConfig error:", e);
      setSystemConfigFeedback("❌ സേവ് ചെയ്യുന്നതിൽ പിശക് സംഭവിച്ചു.");
    } finally {
      setIsSavingSystemConfig(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  // Timetable Operations
  const currentBoard = timetables.find(t => t.id === activeBoardId) || timetables[0];

  // Helper to generate sequential dates skipping Friday if requested (Timezone-safe local date math)
  const calculateSequentialDates = (startDateStr: string, count: number, skipFri: boolean): string[] => {
    if (!startDateStr) return [];
    const iso = toDateInputValue(startDateStr) || startDateStr;
    const parts = iso.split("-").map(Number);
    let cur: Date;
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      cur = new Date(parts[0], parts[1] - 1, parts[2]);
    } else {
      cur = new Date(startDateStr);
    }
    if (isNaN(cur.getTime())) return [];
    const daysArr: string[] = [];
    while (daysArr.length < count) {
      // 5 = Friday
      if (skipFri && cur.getDay() === 5) {
        cur.setDate(cur.getDate() + 1);
        continue;
      }
      const yyyy = cur.getFullYear();
      const mm = String(cur.getMonth() + 1).padStart(2, "0");
      const dd = String(cur.getDate()).padStart(2, "0");
      daysArr.push(formatDateWithDay(`${yyyy}-${mm}-${dd}`));
      cur.setDate(cur.getDate() + 1);
    }
    return daysArr;
  };

  const getBoardClassEntries = (board: OfficialBoardTimetable | undefined | null, classKey: string): OfficialTimetableEntry[] => {
    if (!board || !board.classes) return [];
    const norm = normalizeClassKey(classKey);
    const plainNum = norm.replace(/\D/g, "");
    let existing = board.classes[norm] !== undefined
      ? board.classes[norm]
      : (board.classes[classKey] !== undefined)
        ? board.classes[classKey]
        : (plainNum && board.classes[plainNum] !== undefined)
          ? board.classes[plainNum]
          : undefined;

    if (existing !== undefined && Array.isArray(existing)) {
      return existing;
    }

    const stdSubjects = getSubjectsForClass(classKey) || [];
    if (stdSubjects.length > 0) {
      const dates = calculateSequentialDates(batchExamStartDate || getDynamicDefaultStartDate(), stdSubjects.length, batchSkipFriday);
      const generated: OfficialTimetableEntry[] = stdSubjects.map((s, idx) => ({
        dayNum: idx + 1,
        dateStr: dates[idx] || formatDateWithDay(dates[idx]),
        subject: s.nameMl,
        timeStr: wizardTimingToAll || "06:30 AM - 08:30 AM"
      }));
      board.classes[norm] = generated;
      if (plainNum) board.classes[plainNum] = generated;
      return generated;
    }

    return [];
  };

  // Unified real-time persistence helper
  const syncBoardTimetableToSystem = async (
    boardInput: OfficialBoardTimetable,
    baseList?: OfficialBoardTimetable[],
    makeActiveDefault: boolean = true,
    persistToCloud: boolean = false
  ): Promise<OfficialBoardTimetable> => {
    const nowIso = new Date().toISOString();
    const normClasses: Record<string, OfficialTimetableEntry[]> = { ...(boardInput.classes || {}) };

    for (let i = 1; i <= 12; i++) {
      const withPrefix = `Class ${i}`;
      const numStr = String(i);
      const entries = normClasses[withPrefix] !== undefined
        ? normClasses[withPrefix]
        : normClasses[numStr] !== undefined
          ? normClasses[numStr]
          : getBoardClassEntries({ ...boardInput, classes: normClasses }, withPrefix);
      if (Array.isArray(entries)) {
        const cleaned = entries.filter(Boolean).map((e, idx) => ({
          dayNum: e.dayNum || idx + 1,
          dateStr: e.dateStr ? formatDateWithDay(e.dateStr) : `Day ${idx + 1}`,
          subject: e.subject || "",
          timeStr: e.timeStr || wizardTimingToAll || "06:30 AM - 08:30 AM"
        }));
        normClasses[withPrefix] = cleaned;
        normClasses[numStr] = cleaned;
      }
    }
    if (normClasses["Class 11"]) normClasses["+1"] = normClasses["Class 11"];
    if (normClasses["Class 12"]) normClasses["+2"] = normClasses["Class 12"];

    const boardToSave: OfficialBoardTimetable = {
      ...boardInput,
      isDefault: makeActiveDefault ? true : boardInput.isDefault,
      classes: normClasses,
      lastUpdated: nowIso,
      updatedBy: "Super Admin"
    };

    const listSource = baseList || timetables;
    const existsInList = listSource.some(t => t.id === boardToSave.id);
    const updatedList = (existsInList ? listSource.map(t => t.id === boardToSave.id ? boardToSave : t) : [...listSource, boardToSave]).map(t => ({
      ...t,
      isDefault: makeActiveDefault ? t.id === boardToSave.id : t.isDefault
    }));

    setTimetables(updatedList);

    const userTimetableMap: Record<string, { dayNum: number; dateStr: string; subject: string; timeStr?: string }[]> = {};
    Object.entries(normClasses).forEach(([clKey, subjs]) => {
      if (Array.isArray(subjs)) {
        const mapped = subjs.map((s, idx) => ({
          dayNum: s.dayNum || idx + 1,
          dateStr: s.dateStr ? formatDateWithDay(s.dateStr) : `Day ${idx + 1}`,
          subject: s.subject || "",
          timeStr: s.timeStr || wizardTimingToAll || "06:30 AM - 08:30 AM"
        }));
        userTimetableMap[clKey] = mapped;
        const numMatch = clKey.match(/\d+/);
        if (numMatch) {
          const num = numMatch[0];
          userTimetableMap[num] = mapped;
          userTimetableMap[`Class ${num}`] = mapped;
          userTimetableMap[`ക്ലാസ് ${num}`] = mapped;
          userTimetableMap[`std ${num}`] = mapped;
        }
      }
    });

    const metaToSave = {
      boardId: boardToSave.id,
      boardName: boardToSave.boardName,
      boardNameMl: boardToSave.boardNameMl,
      term: boardToSave.term || "quarterly",
      termMl: boardToSave.termMl || "പാദവാർഷികം",
      isVerified: !!boardToSave.isVerified,
      source: boardToSave.source || "superadmin_verified",
      lastUpdated: nowIso,
      updatedBy: "Super Admin"
    };

    try {
      localStorage.setItem("madrasa_official_boards_cache", JSON.stringify(updatedList));
      localStorage.setItem("madrasa_active_board_metadata", JSON.stringify(metaToSave));
      localStorage.setItem("madrasa_exam_timetable", JSON.stringify(userTimetableMap));
    } catch (e) {}

    window.dispatchEvent(new CustomEvent("official-timetable-updated", {
      detail: {
        board: boardToSave,
        timetables: updatedList,
        classTimetableMap: userTimetableMap,
        metadata: metaToSave
      }
    }));
    window.dispatchEvent(new Event("official-timetables-updated"));

    if (persistToCloud) {
      try {
        const cleanBoard = JSON.parse(JSON.stringify(boardToSave));
        const cleanList = JSON.parse(JSON.stringify(updatedList));
        const authHeaders = await getSuperAdminAuthHeaders(true);
        await Promise.allSettled([
          fetch(`/api/official-timetables/${boardToSave.id}`, {
            method: "PUT",
            headers: authHeaders,
            body: JSON.stringify(cleanBoard)
          }).catch(() => {}),
          setDoc(doc(db, "system_settings", "official_timetables"), {
            timetables: cleanList,
            activeBoardId: boardToSave.id,
            updatedAt: nowIso
          }, { merge: true }).catch(() => {})
        ]);
      } catch (err) {
        console.warn("Background timetable sync warning:", err);
      }
    }

    return boardToSave;
  };

  const handleUpdateBoardClassSubject = (classKey: string, dayIndex: number, field: keyof OfficialTimetableEntry, value: any) => {
    if (!currentBoard) return;
    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };
    const classEntries = [...getBoardClassEntries(updatedBoard, classKey)];
    if (classEntries[dayIndex]) {
      let finalVal = value;
      if (field === "dateStr" && typeof value === "string") {
        finalVal = formatDateWithDay(value);
      }
      classEntries[dayIndex] = {
        ...classEntries[dayIndex],
        [field]: finalVal
      };
      const norm = normalizeClassKey(classKey);
      const plainNum = norm.replace(/\D/g, "");
      updatedBoard.classes[norm] = classEntries;
      if (plainNum) updatedBoard.classes[plainNum] = classEntries;
      if (norm === "Class 11") updatedBoard.classes["+1"] = classEntries;
      if (norm === "Class 12") updatedBoard.classes["+2"] = classEntries;
      syncBoardTimetableToSystem(updatedBoard, timetables, true);
    }
  };

  const handleAddDayToClass = (classKey: string) => {
    if (!currentBoard) return;
    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };
    const classEntries = [...getBoardClassEntries(updatedBoard, classKey)];
    const newDayNum = classEntries.length + 1;
    let nextDate = `Day ${newDayNum}`;
    if (classEntries.length > 0 && classEntries[classEntries.length - 1].dateStr) {
      const lastIso = toDateInputValue(classEntries[classEntries.length - 1].dateStr);
      if (lastIso) {
        const parts = lastIso.split("-").map(Number);
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        d.setDate(d.getDate() + 1);
        if (batchSkipFriday && d.getDay() === 5) {
          d.setDate(d.getDate() + 1);
        }
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        nextDate = formatDateWithDay(`${yyyy}-${mm}-${dd}`);
      }
    } else {
      nextDate = formatDateWithDay(batchExamStartDate || getDynamicDefaultStartDate());
    }

    const existingAssigned = classEntries.map(e => e.subject);
    const nextSubject = getNextUnusedSubject(classKey, existingAssigned);

    classEntries.push({
      dayNum: newDayNum,
      dateStr: nextDate,
      subject: nextSubject,
      timeStr: wizardTimingToAll || "06:30 AM - 08:30 AM"
    });
    const norm = normalizeClassKey(classKey);
    const plainNum = norm.replace(/\D/g, "");
    updatedBoard.classes[norm] = classEntries;
    if (plainNum) updatedBoard.classes[plainNum] = classEntries;
    if (norm === "Class 11") updatedBoard.classes["+1"] = classEntries;
    if (norm === "Class 12") updatedBoard.classes["+2"] = classEntries;
    syncBoardTimetableToSystem(updatedBoard, timetables, true);
  };

  const handleApplyCopyScheduleToClasses = () => {
    if (!currentBoard) return;
    const sourceEntries = getBoardClassEntries(currentBoard, copySourceClass);
    if (sourceEntries.length === 0) {
      showAdminToast(`${copySourceClass}-ൽ പരീക്ഷാ തീയതികൾ ഒന്നും ചേർത്തിട്ടില്ല. ആദ്യം ഈ ക്ലാസിൽ ടൈംടേബിൾ നിർമ്മിക്കുക.`, "error");
      return;
    }

    const selectedTargets = copyTargetClasses;

    if (selectedTargets.length === 0) {
      showAdminToast("പകർത്തേണ്ട ലക്ഷ്യ ക്ലാസുകൾ തിരഞ്ഞെടുക്കുക (Select at least one target class)!", "error");
      return;
    }

    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };

    selectedTargets.forEach((targetCls) => {
      const targetSubjects = getSubjectsForClass(targetCls);
      const targetEntries: OfficialTimetableEntry[] = sourceEntries.map((src, idx) => {
        let targetSubj = src.subject;
        if (copyMode === "structure_only") {
          targetSubj = targetSubjects[idx] ? targetSubjects[idx].nameMl : "";
        }
        return {
          dayNum: idx + 1,
          dateStr: src.dateStr,
          timeStr: src.timeStr || wizardTimingToAll || "06:30 AM - 08:30 AM",
          subject: targetSubj
        };
      });

      const norm = normalizeClassKey(targetCls);
      const plainNum = norm.replace(/\D/g, "");
      updatedBoard.classes[norm] = targetEntries;
      if (plainNum) updatedBoard.classes[plainNum] = targetEntries;
      if (norm === "Class 11") updatedBoard.classes["+1"] = targetEntries;
      if (norm === "Class 12") updatedBoard.classes["+2"] = targetEntries;
    });

    syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
    setIsCopyModalOpen(false);
    setTimetableFeedback(`✅ ${copySourceClass} ടൈംടേബിൾ ${selectedTargets.length} ക്ലാസുകളിലേക്ക് വിജയകരമായി പകർത്തി!`);
    setTimeout(() => setTimetableFeedback(null), 5000);
  };

  const handleSwapDaysInClass = (classKey: string, fromIndex: number, toIndex: number) => {
    if (!currentBoard) return;
    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };
    const classEntries = [...getBoardClassEntries(updatedBoard, classKey)].map(e => ({ ...e }));
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= classEntries.length ||
      toIndex >= classEntries.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    // Keep Day 1, Day 2... and their corresponding Dates anchored in order while swapping the subjects & timings
    const fromSubject = classEntries[fromIndex].subject;
    const fromTime = classEntries[fromIndex].timeStr;
    const toSubject = classEntries[toIndex].subject;
    const toTime = classEntries[toIndex].timeStr;

    classEntries[fromIndex] = {
      ...classEntries[fromIndex],
      dayNum: fromIndex + 1,
      subject: toSubject,
      timeStr: toTime
    };
    classEntries[toIndex] = {
      ...classEntries[toIndex],
      dayNum: toIndex + 1,
      subject: fromSubject,
      timeStr: fromTime
    };

    // Also swap custom input mode flags if active
    setCustomEditingDays(prev => {
      const keyA = `${classKey}_${fromIndex}`;
      const keyB = `${classKey}_${toIndex}`;
      return {
        ...prev,
        [keyA]: !!prev[keyB],
        [keyB]: !!prev[keyA]
      };
    });

    const plainNum = classKey.replace(/\D/g, "");
    const withClass = plainNum ? `Class ${plainNum}` : classKey;
    updatedBoard.classes[classKey] = classEntries;
    if (withClass) updatedBoard.classes[withClass] = classEntries;
    if (plainNum) updatedBoard.classes[plainNum] = classEntries;
    if (plainNum === "11") updatedBoard.classes["+1"] = classEntries;
    if (plainNum === "12") updatedBoard.classes["+2"] = classEntries;

    setSwappingDayIndex(null);
    syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
    setTimetableFeedback(
      `✓ Day ${fromIndex + 1} (${classEntries[fromIndex].dateStr}) ↔ Day ${toIndex + 1} (${classEntries[toIndex].dateStr}) വിഷയങ്ങൾ പരസ്പരം മാറ്റി സേവ് ചെയ്തു!`
    );
    setTimeout(() => setTimetableFeedback(null), 3500);
  };

  const handleMoveDayInClass = (classKey: string, dayIndex: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? dayIndex - 1 : dayIndex + 1;
    handleSwapDaysInClass(classKey, dayIndex, targetIndex);
  };

  const handleRemoveDayFromClass = (classKey: string, dayIndex: number) => {
    if (!currentBoard) return;
    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };
    const oldEntries = [...getBoardClassEntries(updatedBoard, classKey)];
    const removedItem = oldEntries[dayIndex];
    // Preserve sequential slot dates so Day 1, Day 2, Day 3 keep their chronological dates when a subject box is deleted
    const slotDates = oldEntries.map(e => e.dateStr);
    const classEntries = oldEntries.filter((_, idx) => idx !== dayIndex);
    // re-index dayNum and assign preserved slot dates
    const reindexed = classEntries.map((entry, idx) => ({
      ...entry,
      dayNum: idx + 1,
      dateStr: slotDates[idx] ? slotDates[idx] : (entry.dateStr.startsWith("Day ") ? `Day ${idx + 1}` : entry.dateStr)
    }));
    const plainNum = classKey.replace(/\D/g, "");
    const withClass = plainNum ? `Class ${plainNum}` : classKey;
    updatedBoard.classes[classKey] = reindexed;
    if (withClass) updatedBoard.classes[withClass] = reindexed;
    if (plainNum) updatedBoard.classes[plainNum] = reindexed;
    if (plainNum === "11") updatedBoard.classes["+1"] = reindexed;
    if (plainNum === "12") updatedBoard.classes["+2"] = reindexed;

    setSwappingDayIndex(null);
    syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
    setTimetableFeedback(
      `🗑️ "${removedItem?.subject || `Day ${dayIndex + 1}`}" ബോക്സ് ഒഴിവാക്കി! ബാക്കിയുള്ള വിഷയങ്ങൾ Day 1, Day 2 ക്രമത്തിലാക്കി സേവ് ചെയ്തു.`
    );
    setTimeout(() => setTimetableFeedback(null), 4000);
  };

  const handleReloadDirectorySubjectsForClass = (classKey: string) => {
    if (!currentBoard) return;
    const stdSubjects = getSubjectsForClass(classKey) || [];
    if (stdSubjects.length === 0) return;
    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };
    const existingEntries = getBoardClassEntries(updatedBoard, classKey);
    const baseStart = batchExamStartDate || getDynamicDefaultStartDate();
    const dates = calculateSequentialDates(baseStart, stdSubjects.length, batchSkipFriday);
    const generated: OfficialTimetableEntry[] = stdSubjects.map((s, idx) => ({
      dayNum: idx + 1,
      dateStr: existingEntries[idx]?.dateStr || dates[idx] || formatDateWithDay(baseStart),
      subject: s.nameMl,
      timeStr: existingEntries[idx]?.timeStr || "06:30 AM - 08:30 AM"
    }));
    const plainNum = classKey.replace(/\D/g, "");
    const withClass = plainNum ? `Class ${plainNum}` : classKey;
    updatedBoard.classes[classKey] = generated;
    if (withClass) updatedBoard.classes[withClass] = generated;
    if (plainNum) updatedBoard.classes[plainNum] = generated;
    if (plainNum === "11") updatedBoard.classes["+1"] = generated;
    if (plainNum === "12") updatedBoard.classes["+2"] = generated;
    syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
    setTimetableFeedback(`✓ ${classKey}-ലേക്ക് ഒഫീഷ്യൽ ഡയറക്ടറിയിലെ ${generated.length} വിഷയങ്ങളും പുനഃസ്ഥാപിച്ചു!`);
    setTimeout(() => setTimetableFeedback(null), 4000);
  };

  const handleSaveBoardTimetable = async () => {
    if (!currentBoard) return;
    setIsSavingTimetable(true);
    setTimetableFeedback(null);
    try {
      await syncBoardTimetableToSystem(currentBoard, timetables, true, true);
      setTimetableFeedback("✓ ഔദ്യോഗിക ബോർഡ് പരീക്ഷാ ടൈംടേബിൾ (തീയതികളും വിഷയങ്ങളും) ക്ലൗഡിലും സെർവറിലും വിജയകരമായി സേവ് ചെയ്തു! എല്ലാ മദ്റസകളിലും യൂസർമാർക്കും ഇത് തത്സമയം ലഭ്യമായി.");
      setTimeout(() => setTimetableFeedback(null), 6000);
    } catch (e: any) {
      showAdminToast("Error publishing timetable: " + e.message, "error");
    } finally {
      setIsSavingTimetable(false);
    }
  };

  const handleApplySequentialDates = (scope: "current_class" | "all_classes") => {
    if (!currentBoard) return;
    const updatedBoard: OfficialBoardTimetable = {
      ...currentBoard,
      classes: { ...(currentBoard.classes || {}) }
    };
    if (scope === "current_class") {
      const classEntries = [...getBoardClassEntries(updatedBoard, activeClassKey)].map(e => ({ ...e }));
      if (classEntries.length === 0) return;
      const dates = calculateSequentialDates(batchExamStartDate, classEntries.length, batchSkipFriday);
      classEntries.forEach((entry, idx) => {
        if (dates[idx]) {
          entry.dateStr = dates[idx];
        }
      });
      const plainNum = activeClassKey.replace(/\D/g, "");
      const withClass = plainNum ? `Class ${plainNum}` : activeClassKey;
      updatedBoard.classes[activeClassKey] = classEntries;
      if (withClass) updatedBoard.classes[withClass] = classEntries;
      if (plainNum) updatedBoard.classes[plainNum] = classEntries;
      syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
      setTimetableFeedback(`✓ ${activeClassKey}-ലേക്ക് തുടർച്ചയായ ${classEntries.length} പരീക്ഷാ തീയതികൾ നൽകി യൂസർമാർക്കായി സേവ് ചെയ്തു!`);
      setTimeout(() => setTimetableFeedback(null), 4000);
    } else {
      let totalUpdated = 0;
      for (let i = 1; i <= 12; i++) {
        const clsKey = `Class ${i}`;
        const classEntries = [...getBoardClassEntries(updatedBoard, clsKey)].map(e => ({ ...e }));
        if (classEntries.length > 0) {
          const dates = calculateSequentialDates(batchExamStartDate, classEntries.length, batchSkipFriday);
          classEntries.forEach((entry, idx) => {
            if (dates[idx]) {
              entry.dateStr = dates[idx];
            }
          });
          const numStr = String(i);
          updatedBoard.classes[clsKey] = classEntries;
          updatedBoard.classes[numStr] = classEntries;
          totalUpdated++;
        }
      }
      syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
      setTimetableFeedback(`✓ മുഴുവൻ ക്ലാസുകളിലേക്കും (${totalUpdated} ക്ലാസുകൾ) തുടർച്ചയായ തീയതികൾ നൽകി യൂസർമാർക്കായി സേവ് ചെയ്തു!`);
      setTimeout(() => setTimetableFeedback(null), 4000);
    }
  };

  // Set Board as Default/Active for all Madrasas
  const handleToggleBoardDefault = async (boardId: string) => {
    const targetBoard = timetables.find(t => t.id === boardId);
    if (!targetBoard) return;
    await syncBoardTimetableToSystem({ ...targetBoard, isDefault: true }, timetables, true, true);
    setTimetableFeedback(`✓ "${targetBoard.boardNameMl || targetBoard.boardName}" പ്രധാന ബോർഡ് ടൈംടേബിൾ ആയി നിശ്ചയിച്ചു! എല്ലാ യൂസർമാർക്കും ഇത് തനിയെ ലോഡ് ആകും.`);
    setTimeout(() => setTimetableFeedback(null), 4000);
  };

  const handleUpdateCurrentBoardMetadata = (field: keyof OfficialBoardTimetable, value: any) => {
    if (!currentBoard) return;
    const updatedBoard = {
      ...currentBoard,
      [field]: value,
      lastUpdated: new Date().toISOString()
    };
    syncBoardTimetableToSystem(updatedBoard, timetables, true);
  };

  const handleOpenBoardWizard = () => {
    setBoardWizardStep(1);
    setWizardActiveCls("Class 1");
    setWizardClasses({});
    setWizardStartDate(batchExamStartDate || getDynamicDefaultStartDate());
    setWizardSkipFriday(batchSkipFriday !== undefined ? batchSkipFriday : true);
    setWizardTimingToAll("06:30 AM - 08:30 AM");
    setWizardNewSubMl("");
    setWizardNewSubEn("");
    setWizardNewSubCat("fiqh");
    setNewBoardForm({
      boardName: "",
      boardNameMl: "",
      academicYear: getDynamicAcademicYear(),
      term: "quarterly",
      termMl: "പാദവാർഷിക പരീക്ഷ",
      description: "",
      isVerified: true,
      source: "superadmin_verified",
      category: "general"
    });
    setIsCreatingBoard(true);
  };

  const handleWizardProceedToStep2 = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newBoardForm.boardName.trim()) {
      showAdminToast("Please enter Board Name (ബോർഡിന്റെ പേര് നൽകുക)!", "error");
      return;
    }
    setBoardWizardStep(2);
  };

  const handleWizardProceedToStep3 = () => {
    const currentDir = getMasterSubjectsDirectory();
    const updatedClasses: Record<string, OfficialTimetableEntry[]> = { ...wizardClasses };

    for (let i = 1; i <= 12; i++) {
      const clsKey = `Class ${i}`;
      const plainNum = String(i);
      const subjs = currentDir[clsKey] || currentDir[plainNum] || [];

      // If not yet populated, create days based on directory subjects
      if (!updatedClasses[clsKey] || updatedClasses[clsKey].length === 0) {
        if (subjs.length > 0) {
          const baseStart = wizardStartDate || getDynamicDefaultStartDate();
          const dates = calculateSequentialDates(baseStart, subjs.length, wizardSkipFriday);
          const entries: OfficialTimetableEntry[] = subjs.map((s, idx) => ({
            dayNum: idx + 1,
            dateStr: dates[idx] || formatDateWithDay(baseStart),
            subject: s.nameMl,
            timeStr: wizardTimingToAll || "06:30 AM - 08:30 AM"
          }));
          updatedClasses[clsKey] = entries;
          updatedClasses[plainNum] = entries;
        } else {
          updatedClasses[clsKey] = [];
          updatedClasses[plainNum] = [];
        }
      }
    }
    setWizardClasses(updatedClasses);
    setBoardWizardStep(3);
  };

  const handleWizardAddSubject = (cls: string) => {
    if (!wizardNewSubMl.trim()) {
      showAdminToast("വിഷയത്തിന്റെ മലയാളം പേര് നൽകുക (Malayalam Name is required)!", "error");
      return;
    }
    const currentList = masterDir[cls] || [];
    const newId = `${cls.toLowerCase().replace(/\s+/g, "_")}_${Date.now()}`;
    const newSubject: SubjectItem = {
      id: newId,
      nameMl: wizardNewSubMl.trim(),
      nameEn: wizardNewSubEn.trim() || wizardNewSubMl.trim(),
      category: wizardNewSubCat,
      defaultOrder: currentList.length + 1,
      isCustom: true
    };
    const plainNum = cls.replace(/\D/g, "");
    const updated = {
      ...masterDir,
      [cls]: [...currentList, newSubject],
      ...(plainNum ? { [plainNum]: [...currentList, newSubject] } : {}),
      ...(plainNum === "11" ? { "+1": [...currentList, newSubject] } : {}),
      ...(plainNum === "12" ? { "+2": [...currentList, newSubject] } : {})
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
    setWizardNewSubMl("");
    setWizardNewSubEn("");
  };

  const handleWizardRemoveSubject = (cls: string, subjectId: string) => {
    const currentList = masterDir[cls] || [];
    const updatedList = currentList.filter(s => s.id !== subjectId);
    const plainNum = cls.replace(/\D/g, "");
    const updated = {
      ...masterDir,
      [cls]: updatedList,
      ...(plainNum ? { [plainNum]: updatedList } : {}),
      ...(plainNum === "11" ? { "+1": updatedList } : {}),
      ...(plainNum === "12" ? { "+2": updatedList } : {})
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
  };

  const handleLoadSamasthaTemplateToDirectory = () => {
    setConfirmDialog({
      title: "സമസ്ത ടെംപ്ലേറ്റ് ലോഡ് ചെയ്യണോ?",
      message: "സമസ്ത സിലബസ് സ്റ്റാൻഡേർഡ് ടെംപ്ലേറ്റ് മുഴുവൻ ക്ലാസുകളിലേക്കും ലോഡ് ചെയ്യണോ? (നിലവിലുള്ള വിഷയങ്ങൾ മാറ്റപ്പെടും)",
      confirmText: "ലോഡ് ചെയ്യുക",
      type: "warning",
      icon: "restore",
      onConfirm: () => {
        setConfirmDialog(null);
        setMasterDir(SAMASTHA_SYLLABUS_TEMPLATE);
        saveMasterSubjectsDirectory(SAMASTHA_SYLLABUS_TEMPLATE);
      }
    });
  };

  const handleClearClassSubjectsInWizard = (cls: string) => {
    setConfirmDialog({
      title: "വിഷയങ്ങൾ നീക്കം ചെയ്യണോ?",
      message: `${cls}-ലെ എല്ലാ വിഷയങ്ങളും നീക്കം ചെയ്യണോ?`,
      confirmText: "നീക്കം ചെയ്യുക",
      type: "danger",
      icon: "trash",
      onConfirm: () => {
        setConfirmDialog(null);
        const plainNum = cls.replace(/\D/g, "");
        const updated = {
          ...masterDir,
          [cls]: [],
          ...(plainNum ? { [plainNum]: [] } : {})
        };
        setMasterDir(updated);
        saveMasterSubjectsDirectory(updated);
      }
    });
  };

  const handleUpdateWizardDaySubject = (cls: string, dayIdx: number, subjectVal: string) => {
    const list = [...(wizardClasses[cls] || [])];
    if (list[dayIdx]) {
      list[dayIdx] = { ...list[dayIdx], subject: subjectVal };
      const plainNum = cls.replace(/\D/g, "");
      setWizardClasses({
        ...wizardClasses,
        [cls]: list,
        ...(plainNum ? { [plainNum]: list } : {})
      });
    }
  };

  const handleUpdateWizardDayDate = (cls: string, dayIdx: number, dateVal: string) => {
    const list = [...(wizardClasses[cls] || [])];
    if (list[dayIdx]) {
      list[dayIdx] = { ...list[dayIdx], dateStr: formatDateWithDay(dateVal) };
      const plainNum = cls.replace(/\D/g, "");
      setWizardClasses({
        ...wizardClasses,
        [cls]: list,
        ...(plainNum ? { [plainNum]: list } : {})
      });
    }
  };

  const handleUpdateWizardDayTime = (cls: string, dayIdx: number, timeVal: string) => {
    const list = [...(wizardClasses[cls] || [])];
    if (list[dayIdx]) {
      list[dayIdx] = { ...list[dayIdx], timeStr: timeVal };
      const plainNum = cls.replace(/\D/g, "");
      setWizardClasses({
        ...wizardClasses,
        [cls]: list,
        ...(plainNum ? { [plainNum]: list } : {})
      });
    }
  };

  const handleWizardAddDay = (cls: string) => {
    const list = [...(wizardClasses[cls] || [])];
    const newDayNum = list.length + 1;
    let nextDate = formatDateWithDay(wizardStartDate || getDynamicDefaultStartDate());
    if (list.length > 0 && list[list.length - 1].dateStr) {
      const lastIso = toDateInputValue(list[list.length - 1].dateStr);
      if (lastIso) {
        const parts = lastIso.split("-").map(Number);
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        d.setDate(d.getDate() + 1);
        if (wizardSkipFriday && d.getDay() === 5) d.setDate(d.getDate() + 1);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        nextDate = formatDateWithDay(`${yyyy}-${mm}-${dd}`);
      }
    }
    const classSubjs = masterDir[cls] || [];
    const assignedSubjs = list.map(d => d.subject);
    const nextSubj = getNextUnusedSubject(cls, assignedSubjs);
    const defaultSubj = nextSubj || (classSubjs.length > 0 ? classSubjs[0].nameMl : "");
    list.push({
      dayNum: newDayNum,
      dateStr: nextDate,
      subject: defaultSubj,
      timeStr: wizardTimingToAll || "06:30 AM - 08:30 AM"
    });
    const plainNum = cls.replace(/\D/g, "");
    setWizardClasses({
      ...wizardClasses,
      [cls]: list,
      ...(plainNum ? { [plainNum]: list } : {})
    });
  };

  const handleWizardRemoveDay = (cls: string, dayIdx: number) => {
    const list = [...(wizardClasses[cls] || [])].filter((_, idx) => idx !== dayIdx).map((d, idx) => ({
      ...d,
      dayNum: idx + 1
    }));
    const plainNum = cls.replace(/\D/g, "");
    setWizardClasses({
      ...wizardClasses,
      [cls]: list,
      ...(plainNum ? { [plainNum]: list } : {})
    });
  };

  const handleWizardMoveDay = (cls: string, dayIdx: number, direction: "up" | "down") => {
    const list = [...(wizardClasses[cls] || [])];
    const targetIdx = direction === "up" ? dayIdx - 1 : dayIdx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[dayIdx];
    list[dayIdx] = list[targetIdx];
    list[targetIdx] = temp;
    const reordered = list.map((d, idx) => ({ ...d, dayNum: idx + 1 }));
    const plainNum = cls.replace(/\D/g, "");
    setWizardClasses({
      ...wizardClasses,
      [cls]: reordered,
      ...(plainNum ? { [plainNum]: reordered } : {})
    });
  };

  const handleWizardApplySequentialDates = (cls: string) => {
    const list = [...(wizardClasses[cls] || [])];
    if (list.length === 0) return;
    const dates = calculateSequentialDates(wizardStartDate, list.length, wizardSkipFriday);
    const updated = list.map((d, idx) => ({
      ...d,
      dateStr: dates[idx] || d.dateStr
    }));
    const plainNum = cls.replace(/\D/g, "");
    setWizardClasses({
      ...wizardClasses,
      [cls]: updated,
      ...(plainNum ? { [plainNum]: updated } : {})
    });
  };

  const handleWizardApplyTimingToAllDays = (cls: string) => {
    const list = [...(wizardClasses[cls] || [])];
    const updated = list.map(d => ({ ...d, timeStr: wizardTimingToAll }));
    const plainNum = cls.replace(/\D/g, "");
    setWizardClasses({
      ...wizardClasses,
      [cls]: updated,
      ...(plainNum ? { [plainNum]: updated } : {})
    });
  };

  const handleWizardAutofillFromDirectory = (cls: string) => {
    const subjs = masterDir[cls] || [];
    if (subjs.length === 0) {
      showAdminToast(`${cls}-ലേക്ക് വിഷയങ്ങൾ ഒന്നും ചേർത്തിട്ടില്ല. Step 2-ൽ പോയി വിഷയം ചേർക്കുക.`, "error");
      return;
    }
    const baseStart = wizardStartDate || getDynamicDefaultStartDate();
    const dates = calculateSequentialDates(baseStart, subjs.length, wizardSkipFriday);
    const entries: OfficialTimetableEntry[] = subjs.map((s, idx) => ({
      dayNum: idx + 1,
      dateStr: dates[idx] || formatDateWithDay(baseStart),
      subject: s.nameMl,
      timeStr: wizardTimingToAll || "06:30 AM - 08:30 AM"
    }));
    const plainNum = cls.replace(/\D/g, "");
    setWizardClasses({
      ...wizardClasses,
      [cls]: entries,
      ...(plainNum ? { [plainNum]: entries } : {})
    });
  };

  const handleWizardSaveAndPublish = async () => {
    if (!newBoardForm.boardName.trim()) {
      showAdminToast("Please enter Board Name!", "error");
      setBoardWizardStep(1);
      return;
    }
    setIsSavingTimetable(true);
    try {
      const nowIso = new Date().toISOString();
      const cleanClasses: Record<string, OfficialTimetableEntry[]> = {};
      for (let i = 1; i <= 12; i++) {
        const cls = `Class ${i}`;
        const plainNum = String(i);
        const entries = wizardClasses[cls] || wizardClasses[plainNum] || [];
        cleanClasses[cls] = entries;
        cleanClasses[plainNum] = entries;
      }
      if (cleanClasses["Class 11"]) cleanClasses["+1"] = cleanClasses["Class 11"];
      if (cleanClasses["Class 12"]) cleanClasses["+2"] = cleanClasses["Class 12"];

      const newBoardBase = {
        id: "board_" + Date.now(),
        boardName: getCleanBoardBaseName(newBoardForm.boardName.trim()) || newBoardForm.boardName.trim(),
        boardNameMl: getCleanBoardBaseName((newBoardForm.boardNameMl || newBoardForm.boardName).trim()) || (newBoardForm.boardNameMl || newBoardForm.boardName).trim(),
        academicYear: newBoardForm.academicYear || getDynamicAcademicYear(),
        term: newBoardForm.term || "quarterly",
        termMl: newBoardForm.termMl || (EXAM_TERMS.find(t => t.id === newBoardForm.term)?.shortMl || "പാദവാർഷികം"),
        category: newBoardForm.category || "general",
        categoryMl: newBoardForm.category === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ",
        description: newBoardForm.description || "Official Exam Schedule",
        isDefault: true,
        isVerified: newBoardForm.isVerified,
        source: newBoardForm.source,
        publishedAt: nowIso,
        lastUpdated: nowIso,
        updatedBy: "Super Admin",
        classes: cleanClasses
      } as OfficialBoardTimetable;

      const newBoard: OfficialBoardTimetable = {
        ...newBoardBase,
        boardGroupId: getBoardGroupKey(newBoardBase),
      };

      const authHeaders = await getSuperAdminAuthHeaders(true);
      const res = await fetch("/api/official-timetables", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(newBoard)
      });
      const data = await res.json();
      const createdBoard = data.success && data.timetable ? data.timetable : newBoard;

      await syncBoardTimetableToSystem(createdBoard, [...timetables, createdBoard], true, true);
      setActiveBoardId(createdBoard.id);
      setIsCreatingBoard(false);
      setBoardWizardStep(1);
      setTimetableFeedback(`"${createdBoard.boardNameMl || createdBoard.boardName}" ടൈംടേബിൾ വിജയകരമായി സേവ് ചെയ്ത് യൂസർമാർക്കായി പബ്ലിഷ് ചെയ്തു!`);
      setTimeout(() => setTimetableFeedback(null), 5000);
    } catch (err: any) {
      showAdminToast("Error publishing timetable: " + err.message, "error");
    } finally {
      setIsSavingTimetable(false);
    }
  };

  // Add a new Exam Term (Quarterly / Half-Yearly / Annual / Public) under the currently selected Parent Board,
  // automatically copying all Class 1-12 subjects from the Parent Board and generating fresh exam dates.
  const handleAddExamTermToCurrentBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBoard) return;
    setIsSavingTimetable(true);
    try {
      const nowIso = new Date().toISOString();
      const parentGroupId = currentBoard.boardGroupId || getBoardGroupKey(currentBoard);
      const cleanNameEn = getCleanBoardBaseName(currentBoard.boardName) || currentBoard.boardName;
      const cleanNameMl = getCleanBoardBaseName(currentBoard.boardNameMl || currentBoard.boardName) || currentBoard.boardNameMl || currentBoard.boardName;
      const termMeta = EXAM_TERMS.find((t) => t.id === addTermForm.term);
      const termMl = termMeta?.shortMl || "അർദ്ധവാർഷികം";

      // Helper to generate sequential exam dates from startDate (skipping Fridays if enabled)
      const buildDateStr = (dayIndex: number): string => {
        if (!addTermForm.startDate) return `Day ${dayIndex + 1}`;
        const base = new Date(addTermForm.startDate + "T00:00:00");
        if (isNaN(base.getTime())) return `Day ${dayIndex + 1}`;
        let added = 0;
        const cur = new Date(base);
        while (added < dayIndex) {
          cur.setDate(cur.getDate() + 1);
          if (addTermForm.skipFriday && cur.getDay() === 5) continue;
          added++;
        }
        if (addTermForm.skipFriday && dayIndex === 0 && cur.getDay() === 5) {
          cur.setDate(cur.getDate() + 1);
        }
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return `${String(cur.getDate()).padStart(2, "0")} ${months[cur.getMonth()]} ${cur.getFullYear()}`;
      };

      const copiedClasses: Record<string, OfficialTimetableEntry[]> = {};
      Object.entries(currentBoard.classes || {}).forEach(([clsKey, entries]) => {
        if (!Array.isArray(entries)) return;
        copiedClasses[clsKey] = entries.map((entry, idx) => ({
          dayNum: idx + 1,
          dateStr: buildDateStr(idx),
          subject: entry.subject || "",
          timeStr: addTermForm.timing || entry.timeStr || "06:30 AM - 08:30 AM",
        }));
      });

      const newTermBoard: OfficialBoardTimetable = {
        id: `${parentGroupId}_${addTermForm.term}_${Date.now()}`,
        boardGroupId: parentGroupId,
        boardName: cleanNameEn,
        boardNameMl: cleanNameMl,
        academicYear: addTermForm.academicYear || getDynamicAcademicYear(),
        term: addTermForm.term,
        termMl,
        category: currentBoard.category || "general",
        categoryMl: currentBoard.categoryMl || (currentBoard.category === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ"),
        description: addTermForm.description.trim() || `${termMl} (${addTermForm.academicYear})`,
        isDefault: false,
        isVerified: true,
        source: "superadmin_verified",
        timing: addTermForm.timing,
        publishedAt: nowIso,
        lastUpdated: nowIso,
        updatedBy: "Super Admin",
        classes: copiedClasses,
      };

      const authHeaders = await getSuperAdminAuthHeaders(true);
      const res = await fetch("/api/official-timetables", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(newTermBoard),
      });
      const data = await res.json();
      const created = data.success && data.timetable ? data.timetable : newTermBoard;

      await syncBoardTimetableToSystem(created, [...timetables, created], true, true);
      setActiveBoardId(created.id);
      setShowAddTermModal(false);
      setTimetableFeedback(`"${cleanNameMl}" ബോർഡിന് കീഴിൽ "${termMl}" ടൈംടേബിൾ (വിഷയങ്ങൾ ഓട്ടോ കോപ്പി ചെയ്ത്) ചേർത്തു!`);
      setTimeout(() => setTimetableFeedback(null), 5000);
    } catch (err: any) {
      showAdminToast("Error adding exam term: " + err.message, "error");
    } finally {
      setIsSavingTimetable(false);
    }
  };

  // Dynamic Category Management Handlers
  const handleSaveCategoryForm = () => {
    if (!catEditorForm.nameMl.trim()) {
      showAdminToast("വിഭാഗത്തിന്റെ മലയാളം പേര് നൽകുക!", "error");
      return;
    }
    let nextCategories: SubjectCategoryItem[];
    if (catEditorForm.editingId) {
      nextCategories = subjectCategories.map((c) =>
        c.id === catEditorForm.editingId
          ? {
              ...c,
              nameMl: catEditorForm.nameMl.trim(),
              nameEn: catEditorForm.nameEn.trim() || catEditorForm.nameMl.trim(),
              colorKey: catEditorForm.colorKey,
            }
          : c
      );
      setTimetableFeedback(`✓ "${catEditorForm.nameMl.trim()}" വിഭാഗം അപ്ഡേറ്റ് ചെയ്തു!`);
    } else {
      const slugBase = (catEditorForm.nameEn || catEditorForm.nameMl)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      const newId = `${slugBase || "cat"}_${Date.now().toString(36)}`;
      nextCategories = [
        ...subjectCategories,
        {
          id: newId,
          nameMl: catEditorForm.nameMl.trim(),
          nameEn: catEditorForm.nameEn.trim() || catEditorForm.nameMl.trim(),
          colorKey: catEditorForm.colorKey,
          order: subjectCategories.length + 1,
        },
      ];
      setTimetableFeedback(`✓ "${catEditorForm.nameMl.trim()}" പുതിയ വിഭാഗമായി ചേർത്തു!`);
    }
    setSubjectCategories(nextCategories);
    saveSubjectCategories(nextCategories, true);
    setCatEditorForm({ editingId: null, nameMl: "", nameEn: "", colorKey: "sky" });
    setTimeout(() => setTimetableFeedback(null), 3500);
  };

  const handleDeleteCategoryItem = (cat: SubjectCategoryItem) => {
    if (subjectCategories.length <= 1) {
      showAdminToast("കുറഞ്ഞത് ഒരു വിഭാഗമെങ്കിലും നിലനിർത്തണം!", "error");
      return;
    }
    const nextCategories = subjectCategories.filter((c) => c.id !== cat.id);
    const fallbackId = nextCategories.find((c) => c.id === "general")?.id || nextCategories[0].id;
    // Safely reassign any subjects using the deleted category
    const updatedDir: Record<string, SubjectItem[]> = { ...masterDir };
    Object.keys(updatedDir).forEach((k) => {
      if (Array.isArray(updatedDir[k])) {
        updatedDir[k] = updatedDir[k].map((s) =>
          s.category === cat.id ? { ...s, category: fallbackId } : s
        );
      }
    });
    setSubjectCategories(nextCategories);
    setMasterDir(updatedDir);
    saveMasterSubjectsDirectory(updatedDir, true);
    saveSubjectCategories(nextCategories, true);
    if (dirCategoryFilter === cat.id) setDirCategoryFilter("all");
    setTimetableFeedback(`🗑️ "${cat.nameMl}" വിഭാഗം നീക്കം ചെയ്തു.`);
    setTimeout(() => setTimetableFeedback(null), 3500);
  };

  // Master Subject Directory Management Handlers
  const handleAddSubjectToDirectory = (classKey: string) => {
    if (!dirNewSubjectForm.nameMl.trim()) {
      showAdminToast("വിഷയത്തിന്റെ മലയാളം പേര് നൽകുക (Malayalam Name is required)!", "error");
      return;
    }
    const currentList = masterDir[classKey] || [];
    const newId = `${classKey.toLowerCase().replace(/\s+/g, "_")}_${Date.now()}`;
    const hasBlueprints = Object.keys(dirNewSubjectForm.termBlueprints || {}).length > 0;
    const newSubject: SubjectItem = {
      id: newId,
      nameMl: dirNewSubjectForm.nameMl.trim(),
      nameEn: dirNewSubjectForm.nameEn.trim() || dirNewSubjectForm.nameMl.trim(),
      category: dirNewSubjectForm.category || subjectCategories[0]?.id || "general",
      defaultOrder: currentList.length + 1,
      isCustom: true,
      ...(hasBlueprints ? { termBlueprints: dirNewSubjectForm.termBlueprints } : {}),
    };
    const plainNum = classKey.replace(/\D/g, "");
    const updated = {
      ...masterDir,
      [classKey]: [...currentList, newSubject],
      ...(plainNum ? { [plainNum]: [...currentList, newSubject] } : {}),
      ...(plainNum === "11" ? { "+1": [...currentList, newSubject] } : {}),
      ...(plainNum === "12" ? { "+2": [...currentList, newSubject] } : {})
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
    setIsAddingSubjectToDir(false);
    setDirNewSubjectForm({
      nameMl: "",
      nameEn: "",
      category: subjectCategories[0]?.id || "fiqh",
      termBlueprints: {}
    });
    setTimetableFeedback(`✓ "${newSubject.nameMl}" വിജയകരമായി ${classKey} സിലബസ് ഡയറക്ടറിയിൽ ചേർത്തു!`);
    setTimeout(() => setTimetableFeedback(null), 4000);
  };

  const handleMoveSubjectInDirectory = (classKey: string, index: number, direction: "up" | "down") => {
    const currentList = [...(masterDir[classKey] || [])];
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= currentList.length) return;
    const temp = currentList[index];
    currentList[index] = currentList[targetIdx];
    currentList[targetIdx] = temp;
    const reordered = currentList.map((item, idx) => ({
      ...item,
      defaultOrder: idx + 1
    }));
    const plainNum = classKey.replace(/\D/g, "");
    const updated: Record<string, SubjectItem[]> = {
      ...masterDir,
      [classKey]: reordered,
      ...(plainNum ? { [plainNum]: reordered } : {}),
      ...(plainNum === "11" ? { "+1": reordered } : {}),
      ...(plainNum === "12" ? { "+2": reordered } : {})
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
    setTimetableFeedback(`✓ "${temp.nameMl}" (${classKey}) സ്ഥാനം Day ${targetIdx + 1}-ലേക്ക് മാറ്റി!`);
    setTimeout(() => setTimetableFeedback(null), 3500);
  };

  const handleRemoveSubjectFromDirectory = (classKey: string, subjectId: string) => {
    const currentList = masterDir[classKey] || [];
    const item = currentList.find(s => s.id === subjectId);
    if (!item) return;
    const updatedList = currentList
      .filter(s => s.id !== subjectId)
      .map((s, idx) => ({ ...s, defaultOrder: idx + 1 }));
    const plainNum = classKey.replace(/\D/g, "");
    const updated: Record<string, SubjectItem[]> = {
      ...masterDir,
      [classKey]: updatedList,
      ...(plainNum ? { [plainNum]: updatedList } : {}),
      ...(plainNum === "11" ? { "+1": updatedList } : {}),
      ...(plainNum === "12" ? { "+2": updatedList } : {})
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
    setTimetableFeedback(`🗑️ "${item.nameMl}" ${classKey} സിലബസ് ഡയറക്ടറിയിൽ നിന്ന് ഒഴിവാക്കി.`);
    setTimeout(() => setTimetableFeedback(null), 4000);
  };

  const handleResetDirectoryToDefault = () => {
    setConfirmDialog({
      title: "സിലബസ് ഡയറക്ടറി റീസെറ്റ് ചെയ്യണോ?",
      message: "സിലബസ് ഡയറക്ടറി സമസ്ത SKJMCC / SKIMVB ഒറിജിനൽ മാനദണ്ഡങ്ങളിലേക്ക് റീസെറ്റ് ചെയ്യണോ? നിങ്ങളുടെ കസ്റ്റം വിഷയങ്ങൾ ഒഴിവാക്കപ്പെടും.",
      confirmText: "റീസെറ്റ് ചെയ്യുക",
      type: "warning",
      icon: "restore",
      onConfirm: () => {
        setConfirmDialog(null);
        resetMasterSubjectsDirectory();
        const fresh = getMasterSubjectsDirectory();
        setMasterDir(fresh);
        setTimetableFeedback("✓ സമസ്തയുടെ ഔദ്യോഗിക സിലബസ് ഡയറക്ടറി വിജയകരമായി പുനഃസ്ഥാപിച്ചു!");
        setTimeout(() => setTimetableFeedback(null), 4000);
      }
    });
  };

  const handleUpdateSubjectInDirectory = (classKey: string, updatedSub: SubjectItem) => {
    if (!updatedSub.nameMl.trim()) {
      showAdminToast("വിഷയത്തിന്റെ മലയാളം പേര് നൽകുക (Malayalam Name is required)!", "error");
      return;
    }
    const currentList = masterDir[classKey] || [];
    const updatedList = currentList.map(s => s.id === updatedSub.id ? updatedSub : s);
    const plainNum = classKey.replace(/\D/g, "");
    const updated: Record<string, SubjectItem[]> = {
      ...masterDir,
      [classKey]: updatedList,
      ...(plainNum ? { [plainNum]: updatedList } : {}),
      ...(plainNum === "11" ? { "+1": updatedList } : {}),
      ...(plainNum === "12" ? { "+2": updatedList } : {})
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
    setEditingSubject(null);
    setTimetableFeedback(`✓ "${updatedSub.nameMl}" (${classKey}) സിലബസ് വിവരങ്ങൾ വിജയകരമായി പുതുക്കി!`);
    setTimeout(() => setTimetableFeedback(null), 4000);
  };

  const handleCopyTermBlueprintToClassSubjects = (
    classKey: string,
    termKey: TermBlueprintKey,
    blueprint: SubjectTermBlueprint
  ) => {
    const currentList = masterDir[classKey] || [];
    const updatedList = currentList.map((s) => ({
      ...s,
      termBlueprints: {
        ...(s.termBlueprints || {}),
        [termKey]: {
          maxMark: blueprint.maxMark,
          passMark: blueprint.passMark,
          components: blueprint.components.map((c) => ({ ...c })),
        },
      },
    }));
    const plainNum = classKey.replace(/\D/g, "");
    const updated: Record<string, SubjectItem[]> = {
      ...masterDir,
      [classKey]: updatedList,
      ...(plainNum ? { [plainNum]: updatedList } : {}),
      ...(plainNum === "11" ? { "+1": updatedList } : {}),
      ...(plainNum === "12" ? { "+2": updatedList } : {}),
    };
    setMasterDir(updated);
    saveMasterSubjectsDirectory(updated);
    setTimetableFeedback(`✓ ${classKey}-ലെ എല്ലാ വിഷയങ്ങളിലേക്കും ടേം മാർക്ക് ഘടന പകർത്തി!`);
    setTimeout(() => setTimetableFeedback(null), 3500);
  };

  const [isSavingDirectory, setIsSavingDirectory] = useState(false);
  const handleSaveDirectoryToCloud = async () => {
    setIsSavingDirectory(true);
    try {
      saveMasterSubjectsDirectory(masterDir, true);
      saveSubjectCategories(subjectCategories, true);
      const authHeaders = await getSuperAdminAuthHeaders(true);
      await fetch("/api/subject-directory", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ directory: masterDir, categories: subjectCategories })
      });
      try {
        await setDoc(doc(db, "system_settings", "subject_directory"), {
          directory: masterDir,
          categories: subjectCategories,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (e) {}

      setTimetableFeedback("✅ സിലബസ് ഡയറക്ടറിയും കാറ്റഗറികളും ക്ലൗഡിലും സെർവറിലും സുരക്ഷിതമായി സേവ് ചെയ്തു!");
      setTimeout(() => setTimetableFeedback(null), 5000);
    } catch (err: any) {
      showAdminToast("Error saving subject directory to cloud: " + err.message, "error");
    } finally {
      setIsSavingDirectory(false);
    }
  };

  const handleResetWorkspace = () => {
    setConfirmDialog({
      title: "ലോക്കൽ ടൈംടേബിൾ ക്ലിയർ ചെയ്യണോ?",
      message: "എല്ലാ ലോക്കൽ ടൈംടേബിൾ ഷെഡ്യൂളുകളും ക്ലിയർ ചെയ്യണോ?",
      confirmText: "ക്ലിയർ ചെയ്യുക",
      type: "warning",
      icon: "trash",
      onConfirm: () => {
        setConfirmDialog(null);
        try {
          localStorage.removeItem("madrasa_exam_timetable");
          localStorage.removeItem("madrasa_active_board_metadata");
          window.dispatchEvent(new CustomEvent("official-timetable-updated", {
            detail: { board: null, timetables: [], classTimetableMap: {}, metadata: null }
          }));
        } catch (e) {}
        setTimetableFeedback("✓ വർക്ക്‌സ്പെയ്സ് ലോക്കൽ ടൈംടേബിൾ ഷെഡ്യൂൾ ക്ലിയർ ചെയ്തു!");
        setTimeout(() => setTimetableFeedback(null), 4000);
      }
    });
  };

  const executeDeleteAllBoards = async () => {
    const nowIso = new Date().toISOString();
    try {
      const authHeaders = await getSuperAdminAuthHeaders(false);
      await fetch("/api/official-timetables", { method: "DELETE", headers: authHeaders }).catch(() => {});
      for (const board of timetables) {
        await fetch(`/api/official-timetables/${board.id}`, { method: "DELETE", headers: authHeaders }).catch(() => {});
      }
      setTimetables([]);
      setActiveBoardId("");
      try {
        localStorage.setItem("madrasa_official_boards_cache", "[]");
        localStorage.removeItem("madrasa_active_board_metadata");
      } catch (e) {}

      try {
        if (db) {
          await setDoc(doc(db, "system_settings", "official_timetables"), {
            timetables: [],
            activeBoardId: "",
            updatedAt: nowIso
          }, { merge: true });
        }
      } catch (fsErr) {}

      window.dispatchEvent(new CustomEvent("official-timetable-updated", {
        detail: { board: null, timetables: [], classTimetableMap: {}, metadata: null }
      }));
      window.dispatchEvent(new Event("official-timetables-updated"));

      setTimetableFeedback("✓ എല്ലാ ടൈംടേബിളുകളും (സെർവർ, ക്ലൗഡ്, ലോക്കൽ കാഷ്) വിജയകരമായി ഒഴിവാക്കി!");
      setTimeout(() => setTimetableFeedback(null), 4500);
    } catch (e: any) {
      console.error(e);
      setTimetableFeedback("❌ ടൈംടേബിളുകൾ ഒഴിവാക്കുന്നതിൽ പിശക്: " + (e?.message || "Unknown error"));
    }
  };

  const handleDeleteAllBoards = () => {
    setConfirmDialog({
      title: "എല്ലാ ടൈംടേബിളുകളും ഡിലീറ്റ് ചെയ്യണോ?",
      message: "എല്ലാ ഔദ്യോഗിക ബോർഡ് ടൈംടേബിളുകളും സ്ഥിരമായി ഒഴിവാക്കണോ?",
      subMessage: "ഈ പ്രവർത്തനം പിന്നീട് തിരിച്ചെടുക്കാൻ കഴിയില്ല.",
      confirmText: "എല്ലാം ഒഴിവാക്കുക",
      type: "danger",
      icon: "trash",
      onConfirm: () => {
        setConfirmDialog(null);
        void executeDeleteAllBoards();
      }
    });
  };

  const handleDeleteBoard = (boardId: string) => {
    const b = timetables.find(t => t.id === boardId);
    if (!b) return;
    setConfirmDialog({
      title: "ബോർഡ് ടൈംടേബിൾ ഒഴിവാക്കണോ?",
      message: `"${b.boardName}" എന്ന ബോർഡ് ടൈംടേബിൾ സ്ഥിരമായി ഒഴിവാക്കണോ?`,
      subMessage: "ഈ പ്രവർത്തനം പിന്നീട് തിരിച്ചെടുക്കാൻ കഴിയില്ല.",
      confirmText: "ഒഴിവാക്കുക",
      type: "danger",
      icon: "trash",
      onConfirm: () => {
        setConfirmDialog(null);
        void executeDeleteBoard(boardId, b);
      }
    });
  };

  const executeDeleteBoard = async (boardId: string, b: OfficialBoardTimetable) => {
    const nowIso = new Date().toISOString();
    try {
      const authHeaders = await getSuperAdminAuthHeaders(false);
      const res = await fetch(`/api/official-timetables/${boardId}`, {
        method: "DELETE",
        headers: authHeaders
      });
      const data = await res.json();
      if (data.success) {
        const remaining = timetables.filter(t => t.id !== boardId);
        const nextActiveId = activeBoardId === boardId
          ? (remaining.length > 0 ? remaining[0].id : "")
          : activeBoardId;
        setTimetables(remaining);
        setActiveBoardId(nextActiveId);

        try {
          localStorage.setItem("madrasa_official_boards_cache", JSON.stringify(remaining));
          if (remaining.length === 0) {
            localStorage.removeItem("madrasa_active_board_metadata");
          }
        } catch (e) {}

        try {
          if (db) {
            await setDoc(doc(db, "system_settings", "official_timetables"), {
              timetables: remaining,
              activeBoardId: nextActiveId,
              updatedAt: nowIso
            }, { merge: true });
          }
        } catch (fsErr) {}

        window.dispatchEvent(new Event("official-timetables-updated"));
        setTimetableFeedback(`✓ "${b.boardName}" ബോർഡ് ടൈംടേബിൾ വിജയകരമായി ഒഴിവാക്കി!`);
        setTimeout(() => setTimetableFeedback(null), 4000);
      } else {
        setTimetableFeedback("❌ Failed to delete board timetable: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      setTimetableFeedback("❌ Error deleting board timetable: " + err.message);
    }
  };

  const handleSaveEditedBoardDetails = async () => {
    if (!editingBoardDetails) return;
    if (!editingBoardDetails.boardName.trim()) {
      showAdminToast("Board name is required!", "error");
      return;
    }
    try {
      await syncBoardTimetableToSystem(editingBoardDetails, timetables, true);
      setEditingBoardDetails(null);
      setTimetableFeedback(`✓ "${editingBoardDetails.boardName}" ബോർഡ് വിവരങ്ങൾ വിജയകരമായി അപ്ഡേറ്റ് ചെയ്തു!`);
      setTimeout(() => setTimetableFeedback(null), 4000);
    } catch (err: any) {
      showAdminToast("Error saving board details: " + err.message, "error");
    }
  };

  // Timetable Backup & Restore Handlers
  const fetchServerSnapshotInfo = async () => {
    try {
      const authHeaders = await getSuperAdminAuthHeaders(false);
      const res = await fetch("/api/official-timetables/backup", { headers: authHeaders });
      const data = await res.json();
      if (data.success && data.hasBackup && data.backup) {
        setServerSnapshotInfo({
          hasBackup: true,
          createdAt: data.backup.createdAt,
          totalBoards: data.backup.totalBoards || (data.backup.timetables ? data.backup.timetables.length : 0)
        });
      } else {
        setServerSnapshotInfo({ hasBackup: false });
      }
    } catch (e) {
      setServerSnapshotInfo({ hasBackup: false });
    }
  };

  const handleDownloadTimetablesBackup = async () => {
    setIsBackingUp(true);
    try {
      const nowIso = new Date().toISOString();
      const dateStr = nowIso.slice(0, 10);
      const backupPayload = {
        appName: "Madrasa Seating Engine",
        backupType: "official_timetables_backup",
        version: "1.0",
        createdAt: nowIso,
        createdBy: "Super Admin",
        activeBoardId,
        totalBoards: timetables.length,
        timetables
      };

      // 1. Create server snapshot
      try {
        const authHeaders = await getSuperAdminAuthHeaders(false);
        await fetch("/api/official-timetables/backup", { method: "POST", headers: authHeaders });
        localStorage.setItem("madrasa_timetables_backup_snapshot", JSON.stringify(backupPayload));
      } catch (e) {}

      // 2. Trigger browser download
      const jsonStr = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `madrasa_exam_timetables_backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setTimetableFeedback("✓ ഔദ്യോഗിക പരീക്ഷാ ടൈംടേബിൾ ബാക്കപ്പ് ഫയൽ ഡൗൺലോഡ് ചെയ്യുകയും സെർവറിൽ സുരക്ഷിതമായി സൂക്ഷിക്കുകയും ചെയ്തു!");
      setTimeout(() => setTimetableFeedback(null), 5000);
    } catch (err: any) {
      showAdminToast("ബാക്കപ്പ് എടുക്കുന്നതിൽ തടസ്സമുണ്ടായി: " + err.message, "error");
    } finally {
      setIsBackingUp(false);
    }
  };

  const ResetTimetableSection = () => (
    <div className="bg-red-950/20 border border-red-500/30 rounded-3xl p-6 space-y-4">
      <h3 className="text-sm font-black text-red-400">⚠️ ഡാറ്റ റിസെറ്റ് (Danger Zone)</h3>
      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleDeleteAllBoards}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition cursor-pointer"
        >
          എല്ലാ ഔദ്യോഗിക ടൈംടേബിളുകളും ഒഴിവാക്കുക
        </button>
        <button
          onClick={handleResetWorkspace}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs transition cursor-pointer"
        >
          വർക്ക്‌സ്പെയ്സ് എക്സാം ഷെഡ്യൂൾ ക്ലിയർ ചെയ്യുക
        </button>
      </div>
    </div>
  );

  const handleDownloadSingleBoardBackup = (board: OfficialBoardTimetable) => {
    try {
      const nowIso = new Date().toISOString();
      const dateStr = nowIso.slice(0, 10);
      const backupPayload = {
        appName: "Madrasa Seating Engine",
        backupType: "single_board_timetable_backup",
        version: "1.0",
        createdAt: nowIso,
        createdBy: "Super Admin",
        board
      };
      const jsonStr = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const cleanName = (board.boardName || "board").toLowerCase().replace(/[^a-z0-9]/g, "_");
      a.download = `${cleanName}_timetable_backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setTimetableFeedback(`✓ "${board.boardName}" ടൈംടേബിൾ ബാക്കപ്പ് ഫയലായി ഡൗൺലോഡ് ചെയ്തു!`);
      setTimeout(() => setTimetableFeedback(null), 4000);
    } catch (err: any) {
      showAdminToast("ബോർഡ് ബാക്കപ്പ് എടുക്കുന്നതിൽ തടസ്സമുണ്ടായി: " + err.message, "error");
    }
  };

  const handleSelectRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        let list: any[] = [];
        if (Array.isArray(parsed)) {
          list = parsed;
        } else if (parsed && Array.isArray(parsed.timetables)) {
          list = parsed.timetables;
        } else if (parsed && parsed.board && parsed.board.classes) {
          list = [parsed.board];
        } else if (parsed && parsed.boardName && parsed.classes) {
          list = [parsed];
        }

        if (list.length === 0) {
          setRestoreError("തിരഞ്ഞെടുത്ത ഫയലിൽ സാധുവായ ടൈംടേബിളുകൾ കണ്ടെത്താനായില്ല.");
          return;
        }

        setRestorePreviewData({
          source: file.name,
          createdAt: parsed.createdAt || new Date().toISOString(),
          timetables: list,
          totalBoards: list.length
        });
      } catch (err: any) {
        setRestoreError("ഫയൽ വായിക്കാൻ സാധിച്ചില്ല. സാധുവായ JSON ഫയൽ തന്നെയെന്ന് ഉറപ്പാക്കുക: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExecuteRestore = async (useSnapshot: boolean = false) => {
    setIsRestoring(true);
    setRestoreError(null);
    try {
      let payload: any = {};
      if (useSnapshot) {
        payload = { useServerSnapshot: true };
      } else {
        if (!restorePreviewData || !restorePreviewData.timetables) {
          setRestoreError("റീസ്റ്റോർ ചെയ്യാനുള്ള വിവരങ്ങൾ ലഭ്യമല്ല.");
          setIsRestoring(false);
          return;
        }
        payload = { timetables: restorePreviewData.timetables };
      }

      const authHeaders = await getSuperAdminAuthHeaders(true);
      const res = await fetch("/api/official-timetables/restore", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success && Array.isArray(data.timetables)) {
        const restoredList: OfficialBoardTimetable[] = data.timetables;
        setTimetables(restoredList);
        if (restoredList.length > 0) {
          const defaultBoard = restoredList.find(b => b.isDefault) || restoredList[0];
          setActiveBoardId(defaultBoard.id);
          syncBoardTimetableToSystem(defaultBoard, restoredList, true, true);
        }

        setIsRestoreModalOpen(false);
        setRestorePreviewData(null);
        setTimetableFeedback(`✓ ${restoredList.length} ബോർഡ് ടൈംടേബിളുകൾ ബാക്കപ്പിൽ നിന്ന് വിജയകരമായി റീസ്റ്റോർ ചെയ്തു!`);
        setTimeout(() => setTimetableFeedback(null), 5000);
      } else {
        setRestoreError(data.error || "റീസ്റ്റോർ പരാജയപ്പെട്ടു.");
      }
    } catch (err: any) {
      setRestoreError("റീസ്റ്റോർ ചെയ്യുമ്പോൾ തടസ്സമുണ്ടായി: " + err.message);
    } finally {
      setIsRestoring(false);
    }
  };


  // --- CRM & USER ACTIVITY MARKETING HELPERS ---
  const formatRelativeTime = (isoString?: string) => {
    if (!isoString) return "Active recently";
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return "Active recently";
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHours = Math.floor(diffMin / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffSec < 60) return "🟢 Active Just Now";
      if (diffMin < 60) return `🟢 Active ${diffMin}m ago`;
      if (diffHours < 24) return `🟢 Today (${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
      if (diffDays === 1) return `🟡 Yesterday (${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
      if (diffDays < 7) return `🟡 ${diffDays} days ago`;
      return `⚪ ${date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}`;
    } catch (e) {
      return "Active recently";
    }
  };

  const getMarketingMessage = (userName: string) => {
    const cleanName = userName || "ഉസ്താദ്";
    const contactPhone = systemConfig.adminWhatsApp || "9633465267";
    if (marketingTemplate === "custom" && customMarketingMessage.trim()) {
      return customMarketingMessage.replace(/{name}/g, cleanName);
    }
    if (marketingTemplate === "software_launch") {
      return `അസ്സലാമു അലൈകും ${cleanName},\n\nഞങ്ങളുടെ മദ്റസ പരീക്ഷാ സീറ്റിംഗ് സോഫ്റ്റ്‌വെയർ (Seat Manager AI Studio) ഉപയോഗിച്ചതിന് വളരെ നന്ദി.\n\nമദ്റസകൾക്കായുള്ള പരീക്ഷാ സീറ്റിംഗ്, റിസൾട്ട് പബ്ലിഷിംഗ് & തർബിയ്യത്ത് സംവിധാനങ്ങളെക്കുറിച്ച് കൂടുതൽ വിവരങ്ങൾക്ക് ബന്ധപ്പെടുക.\n\nഹെൽപ്പ് ലൈൻ / WhatsApp: ${contactPhone}`;
    }
    if (marketingTemplate === "exam_assistance") {
      return `അസ്സലാമു അലൈകും ${cleanName},\n\nവരാനിരിക്കുന്ന പരീക്ഷാ സീറ്റിംഗ് അറേഞ്ച്മെന്റ്, ടൈംടേബിൾ സെറ്റിംഗ് എന്നിവയിൽ എന്തെങ്കിലും സംശയങ്ങളോ സഹായമോ ആവശ്യമുണ്ടെങ്കിൽ ഞങ്ങളെ നേരിട്ട് വാട്സ്ആപ്പിൽ ബന്ധപ്പെടാം.\n\nവാട്സ്ആപ്പ് സപ്പോർട്ട്: ${contactPhone}`;
    }
    return `അസ്സലാമു അലൈകും ${cleanName}, Seat Manager AI Studio ടീമിൽ നിന്നുള്ള സന്ദേശം.`;
  };

  const handleCopyAllPhones = (filteredList: CRMUser[]) => {
    const phones = filteredList
      .map(u => (u.phone || "").replace(/[^0-9]/g, ""))
      .filter(p => p.length >= 10)
      .map(p => p.startsWith("91") ? p : (p.length === 10 ? `91${p}` : p));
    
    const uniquePhones = Array.from(new Set(phones));
    if (uniquePhones.length === 0) {
      showAdminToast("No valid phone numbers found to copy.", "error");
      return;
    }
    const textToCopy = uniquePhones.join(", ");
    navigator.clipboard.writeText(textToCopy);
    setCopyFeedback(`📋 ${uniquePhones.length} വാട്സ്ആപ്പ് നമ്പറുകൾ കോപ്പി ചെയ്തു! (WA Bulk Sender-ൽ പേസ്റ്റ് ചെയ്യാം)`);
    setTimeout(() => setCopyFeedback(null), 4500);
  };

  const handleExportCrmCsv = (filteredList: CRMUser[]) => {
    if (filteredList.length === 0) {
      showAdminToast("No user records to export.", "error");
      return;
    }
    const headers = ["ID", "Madrasa Name", "WhatsApp Phone", "Reg No", "Place / District", "Email", "Total Students", "Total Halls", "Last Active At", "Last Action Taken", "Source"];
    const rows = filteredList.map(u => [
      `"${u.id || ""}"`,
      `"${(u.name || "").replace(/"/g, '""')}"`,
      `"${u.phone || ""}"`,
      `"${u.regNo || ""}"`,
      `"${(u.place || "").replace(/"/g, '""')}"`,
      `"${u.email || ""}"`,
      u.studentCount || 0,
      u.hallCount || 0,
      `"${u.lastActiveAt || ""}"`,
      `"${(u.lastAction || "").replace(/"/g, '""')}"`,
      `"${u.source || ""}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Madrasa_Licenses_Directory_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Unified CRM + Submissions directory (deduplicated across phone, email, regNo, id, name)
  const allUnifiedCrmUsers = React.useMemo(() => {
    const list: CRMUser[] = [];
    const findExistingIdx = (item: { id?: string; phone?: string; email?: string; regNo?: string; name?: string }) => {
      const p10 = (item.phone || "").replace(/[^0-9]/g, "").slice(-10);
      const email = (item.email || "").trim().toLowerCase();
      const regNo = (item.regNo || "").trim().toLowerCase();
      const name = (item.name || "").trim().toLowerCase();
      return list.findIndex(u => {
        if (item.id && u.id === item.id) return true;
        if (p10 && p10.length === 10 && u.phone && u.phone.replace(/[^0-9]/g, "").slice(-10) === p10) return true;
        if (email && u.email && u.email.trim().toLowerCase() === email) return true;
        if (regNo && regNo !== "reg-2026" && regNo !== "direct-active" && u.regNo && u.regNo.trim().toLowerCase() === regNo) return true;
        if (name && name !== "registered madrasa" && u.name && u.name.trim().toLowerCase() === name) return true;
        return false;
      });
    };

    (crmUsers || []).forEach(u => {
      const idx = findExistingIdx(u);
      if (idx === -1) list.push({ ...u });
    });

    (submissions || []).forEach(s => {
      const idx = findExistingIdx(s);
      if (idx !== -1) {
        const existing = list[idx];
        if (!existing.studentCount && s.students?.length) existing.studentCount = s.students.length;
        if (!existing.regNo && s.regNo) existing.regNo = s.regNo;
        if (!existing.place && s.place) existing.place = s.place;
        if (!existing.email && s.email) existing.email = s.email;
        if (!existing.phone && s.phone) existing.phone = s.phone;
        if ((!existing.students || existing.students.length === 0) && Array.isArray(s.students)) {
          (existing as any).students = s.students;
        }
      } else {
        list.push({
          id: s.id,
          name: s.name,
          phone: s.phone || "",
          regNo: s.regNo || "REG-2026",
          place: s.place || "Kerala",
          email: s.email || "",
          studentCount: s.students?.length || 0,
          hallCount: 0,
          students: s.students || [],
          lastActiveAt: s.updatedAt || s.submittedAt || new Date().toISOString(),
          firstSeenAt: s.submittedAt || new Date().toISOString(),
          lastAction: "Registered Madrasa",
          totalActionsCount: 1,
          source: "Portal Submission",
          notes: ""
        } as any);
      }
    });

    return list;
  }, [crmUsers, submissions]);

  // Filter CRM users
  const getFilteredCrmUsers = () => {
    let list = [...allUnifiedCrmUsers];

    if (crmSearchQuery.trim()) {
      const q = crmSearchQuery.toLowerCase();
      list = list.filter(u => 
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.phone && u.phone.includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.place && u.place.toLowerCase().includes(q)) ||
        (u.regNo && u.regNo.toLowerCase().includes(q))
      );
    }

    if (crmFilter === "today") {
      const now = new Date();
      list = list.filter(u => {
        if (!u.lastActiveAt) return false;
        const d = new Date(u.lastActiveAt);
        return d.toDateString() === now.toDateString();
      });
    } else if (crmFilter === "week") {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      list = list.filter(u => {
        if (!u.lastActiveAt) return false;
        return new Date(u.lastActiveAt) >= weekAgo;
      });
    } else if (crmFilter === "large") {
      list = list.filter(u => u.studentCount >= 50);
    } else if (crmFilter === "paid") {
      list = list.filter(u => {
        const lic = getMadrasaLicense(u, licensesMap);
        if (!lic) return false;
        if (lic.status !== "paid") return false;
        if (lic.expiresAt && new Date(lic.expiresAt) < new Date()) return false;
        return true;
      });
    } else if (crmFilter === "trial") {
      list = list.filter(u => {
        const lic = getMadrasaLicense(u, licensesMap);
        return !lic || lic.status === "trial";
      });
    } else if (crmFilter === "expired") {
      list = list.filter(u => {
        const lic = getMadrasaLicense(u, licensesMap);
        if (!lic) return false;
        if (lic.status === "expired") return true;
        if (lic.expiresAt && new Date(lic.expiresAt) < new Date()) return true;
        return false;
      });
    }

    return list;
  };

  const filteredCrmUsersList = getFilteredCrmUsers();

  const handleOpenLicenseModal = (user: CRMUser) => {
    setSelectedUserForLicense(user);
    const existing = getMadrasaLicense(user, licensesMap);
    const rawPlan = existing?.plan || "bundle";
    const defaultPlan: "bundle" | "seating_only" | "result_only" | "tarbiyah_only" = rawPlan === "vip" ? "bundle" : rawPlan;
    const defaultDur = existing?.durationMonths || 12;
    const defaultPrice = getLicensePlanAmount(defaultPlan, defaultDur);

    if (existing) {
      setLicenseStatus(existing.status);
      setLicensePlan(defaultPlan);
      setLicenseDurationMonths(defaultDur);
      setLicenseAmountPaid(existing.amountPaid && existing.amountPaid > 0 ? existing.amountPaid : defaultPrice);
      setLicenseExpiresAt(existing.expiresAt && !isNaN(new Date(existing.expiresAt).getTime()) ? existing.expiresAt.split("T")[0] : "");
      setLicenseNotes(existing.notes || "");
    } else {
      setLicenseStatus("paid");
      setLicensePlan("bundle");
      setLicenseDurationMonths(12);
      setLicenseAmountPaid(defaultPrice);
      const d = new Date();
      d.setFullYear(d.getFullYear() + 1);
      setLicenseExpiresAt(d.toISOString().split("T")[0]);
      setLicenseNotes("");
    }
  };

  const handleSaveLicense = async () => {
    if (!selectedUserForLicense) return;
    const key = selectedUserForLicense.id || selectedUserForLicense.regNo || selectedUserForLicense.email || selectedUserForLicense.name;
    const cleanPhone = (selectedUserForLicense.phone || "").replace(/\D/g, "");
    const p10 = cleanPhone.slice(-10);
    const cleanEmail = (selectedUserForLicense.email || "").trim().toLowerCase();

    let safeExpiresAt: string;
    try {
      if (licenseExpiresAt && !isNaN(new Date(licenseExpiresAt).getTime())) {
        safeExpiresAt = new Date(licenseExpiresAt).toISOString();
      } else {
        safeExpiresAt = new Date(Date.now() + (licenseDurationMonths || 12) * 30 * 24 * 3600 * 1000).toISOString();
      }
    } catch (e) {
      safeExpiresAt = new Date(Date.now() + (licenseDurationMonths || 12) * 30 * 24 * 3600 * 1000).toISOString();
    }

    const newLic: MadrasaLicense = {
      madrasaId: key,
      madrasaName: selectedUserForLicense.name,
      phone: selectedUserForLicense.phone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      regNo: selectedUserForLicense.regNo,
      status: licenseStatus,
      plan: licensePlan,
      durationMonths: licenseDurationMonths,
      amountPaid: licenseAmountPaid,
      activatedAt: new Date().toISOString(),
      expiresAt: safeExpiresAt,
      activatedBy: getAdminHeaderEmail(),
      notes: licenseNotes
    };

    const updated = {
      ...licensesMap,
      [key]: newLic,
      ...(selectedUserForLicense.regNo ? { [selectedUserForLicense.regNo]: newLic } : {}),
      ...(selectedUserForLicense.name ? { [selectedUserForLicense.name]: newLic } : {}),
      ...(cleanEmail ? { [cleanEmail]: newLic } : {}),
      ...(cleanPhone ? { [cleanPhone]: newLic } : {}),
      ...(p10 && p10.length === 10 ? { [p10]: newLic, [`91${p10}`]: newLic } : {})
    };

    setLicensesMap(updated);
    try { localStorage.setItem("madrasa_licenses_map", JSON.stringify(updated)); } catch (e) {}

    const syncRes = await persistLicenseToCloudAndServer(newLic);
    if (syncRes.ok) {
      setLicenseFeedback(`✅ ${selectedUserForLicense.name} ലൈസൻസ് അപ്ഡേറ്റ് ചെയ്തു (${licenseStatus === "paid" ? "Paid Active" : licenseStatus})!`);
    } else {
      setLicenseFeedback(`⚠️ ലോക്കലിൽ സേവ് ചെയ്തു, പക്ഷേ സെർവർ സിങ്ക് പിശക്: ${syncRes.error || "Unknown error"}`);
    }
    setTimeout(() => {
      setLicenseFeedback(null);
      setSelectedUserForLicense(null);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-20 md:pb-8">
      
      {/* MOBILE-NATIVE STICKY TOP APP BAR (Clean Enterprise Light, 52px mobile / 56px desktop) */}
      <header className="sticky top-0 z-30 h-[52px] sm:h-14 backdrop-blur-md bg-white/95 border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight font-display truncate leading-tight">
              സൂപ്പർ അഡ്മിൻ കൺട്രോൾ
            </h1>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              ലൈസൻസ് · ടൈംടേബിൾ · സെറ്റിംഗ്സ്
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchAdminData}
            className="min-h-[44px] px-3 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-300 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
            title="ഡാറ്റ പുതുക്കുക"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-600 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">പുതുക്കുക</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToUserMode}
            className="min-h-[44px] px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" />
            <span className="hidden sm:inline">വർക്ക്സ്പേസ്</span>
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5">

      {/* METRIC HIGHLIGHT STATS (Clean Enterprise Light, Tabular Numerals) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>ആകെ മദ്റസകൾ</span>
            <Building className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{allUnifiedCrmUsers.length}</div>
          <span className="text-[11px] text-slate-500 tabular-nums">{filteredCrmUsersList.length} ലിസ്റ്റിൽ</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>ആക്ടീവ് ലൈസൻസ്</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {allUnifiedCrmUsers.filter(u => {
              const lic = getMadrasaLicense(u, licensesMap);
              return lic && lic.status === "paid" && (!lic.expiresAt || new Date(lic.expiresAt) > new Date());
            }).length}
          </div>
          <span className="text-[11px] text-emerald-700 font-medium">1 വർഷ പ്രിന്റ് പാസ്</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>ട്രയൽ മദ്റസകൾ</span>
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {allUnifiedCrmUsers.filter(u => {
              const lic = getMadrasaLicense(u, licensesMap);
              return !lic || lic.status === "trial";
            }).length}
          </div>
          <span className="text-[11px] text-amber-700 font-medium">ആക്ടിവേഷൻ കാത്തിരിക്കുന്നു</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>സിസ്റ്റം സ്റ്റാറ്റസ്</span>
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono">സജീവം</div>
          <span className="text-[11px] text-slate-500">ക്ലൗഡ് സിങ്ക് സജീവം</span>
        </div>
      </div>

      {/* SUPERADMIN TAB NAVIGATION BAR (DESKTOP) */}
      <div className="hidden md:flex bg-white border border-slate-200 p-1.5 rounded-2xl flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("madrasas")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[44px] ${
            activeTab === "madrasas"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>ലൈസൻസുകൾ</span>
          <span className={`text-[11px] font-mono tabular-nums ${activeTab === "madrasas" ? "text-emerald-100" : "text-slate-400"}`}>
            · {allUnifiedCrmUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("timetables")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[44px] ${
            activeTab === "timetables"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>ടൈംടേബിൾ</span>
          <span className={`text-[11px] font-mono tabular-nums ${activeTab === "timetables" ? "text-emerald-100" : "text-slate-400"}`}>
            · {timetables.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("system_settings")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[44px] ${
            activeTab === "system_settings"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>സെറ്റിംഗ്സ്</span>
        </button>
      </div>

      {/* MOBILE FIXED BOTTOM NAVIGATION BAR (Unified 60px Clean Enterprise Light) */}
      <nav
        aria-label="സൂപ്പർ അഡ്മിൻ ടാബുകൾ"
        className="md:hidden fixed bottom-0 left-0 right-0 h-[60px] pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200 z-40 grid grid-cols-3 items-center px-1"
      >
        {[
          { id: "madrasas", label: "ലൈസൻസ്", icon: ShieldCheck },
          { id: "timetables", label: "ടൈംടേബിൾ", icon: Calendar },
          { id: "system_settings", label: "സെറ്റിംഗ്സ്", icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => setActiveTab(tab.id as any)}
              className={`relative flex flex-col items-center justify-center min-h-[46px] rounded-xl transition-colors duration-150 cursor-pointer ${
                isActive ? "text-emerald-700 bg-emerald-50/80 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-emerald-600" />
              )}
              <Icon className={`w-5 h-5 ${isActive ? "text-emerald-600" : ""}`} />
              <span className="text-[10px] mt-1 leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* CONTENT AREA BASED ON TAB */}
      <div className="space-y-4">


        {/* TAB: OFFICIAL BOARD TIMETABLES */}
        {activeTab === "timetables" && (
          <div className="space-y-6">
            {/* TIMETABLE HEADER BANNER */}
            <div className="bg-white border border-sky-200 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md text-3xs font-mono font-bold bg-sky-50 text-sky-700 border border-sky-200">
                    CENTRAL EXAMINATION BOARD TIMETABLE ENGINE
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Official Cloud Repository
                  </span>
                </div>
                <h3 className="font-black text-xl text-slate-900 pt-1 flex items-center gap-2">
                  <span>📅 Official Board Exam Timetable Management</span>
                </h3>
                <p className="text-xs text-slate-600 max-w-2xl pt-1">
                  Configure official board exam schedules by class and academic year (Samastha SKIMVB, KJM Kerala, General). Madrasas and freelance partners can import this central timetable on demand without overriding their custom local edits.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                {/* BACKUP BUTTON */}
                <button
                  type="button"
                  onClick={handleDownloadTimetablesBackup}
                  disabled={isBackingUp || timetables.length === 0}
                  className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-emerald-700 font-bold rounded-xl text-xs border border-emerald-200 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                  title="ടൈംടേബിൾ ബാക്കപ്പ് ഫയലായി ഡൗൺലോഡ് ചെയ്യുക & സെർവറിൽ സുരക്ഷിതമാക്കുക"
                >
                  <Download className="w-4 h-4 text-emerald-700" />
                  <span>{isBackingUp ? "ബാക്കപ്പ് എടുക്കുന്നു..." : "ബാക്കപ്പ് (Backup)"}</span>
                </button>

                {/* RESTORE BUTTON */}
                <button
                  type="button"
                  onClick={() => {
                    setRestorePreviewData(null);
                    setRestoreError(null);
                    fetchServerSnapshotInfo();
                    setIsRestoreModalOpen(true);
                  }}
                  className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-amber-700 font-bold rounded-xl text-xs border border-amber-200 transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  title="ബാക്കപ്പ് ഫയലിൽ നിന്നോ സെർവറിൽ നിന്നോ ടൈംടേബിൾ റീസ്റ്റോർ ചെയ്യുക"
                >
                  <Upload className="w-4 h-4 text-amber-700" />
                  <span>റീസ്റ്റോർ (Restore)</span>
                </button>

                <button
                  onClick={handleOpenBoardWizard}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-sky-700 font-bold rounded-xl text-xs border border-slate-200 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ New Board</span>
                </button>

                <button
                  onClick={handleSaveBoardTimetable}
                  disabled={isSavingTimetable || !currentBoard}
                  className="flex-1 md:flex-none px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingTimetable ? "Publishing..." : "Save & Publish"}</span>
                </button>
              </div>
            </div>

            {/* TIMETABLE FEEDBACK NOTIFICATION */}
            {timetableFeedback && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 font-bold flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{timetableFeedback}</span>
              </div>
            )}

            {/* SUB-NAVIGATION TABS: BOARD TIMETABLES vs MASTER SUBJECT DIRECTORY */}
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white border border-slate-200 rounded-2xl w-fit shadow-md">
              <button
                type="button"
                onClick={() => setTimetableSubTab("timetables")}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer ${
                  timetableSubTab === "timetables"
                    ? "bg-sky-600 text-white shadow-md shadow-sky-900/40"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>📅 ഔദ്യോഗിക പരീക്ഷാ ടൈംടേബിൾ (Board Timetables)</span>
              </button>

              <button
                type="button"
                onClick={() => setTimetableSubTab("directory")}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer ${
                  timetableSubTab === "directory"
                    ? "bg-purple-600 text-white shadow-md shadow-purple-900/40"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>📚 ക്ലാസ്-വൈസ് സിലബസ് ഡയറക്ടറി (Class Subject Directory)</span>
              </button>

              <button
                type="button"
                onClick={() => setTimetableSubTab("hifz_syllabus")}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer ${
                  timetableSubTab === "hifz_syllabus"
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/40"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>📖 ഹിഫ്‌സ് സിലബസ് (Hifz Surahs)</span>
              </button>
            </div>

            {/* VIEW 1: TIMETABLES SUB-TAB */}
            {timetableSubTab === "timetables" && (
              <div className="space-y-6">
                {/* 3-STEP PROGRESSIVE BOARD CREATION WIZARD */}
                {isCreatingBoard && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 space-y-5 shadow-lg animate-in fade-in duration-200">
                    {/* WIZARD HEADER & CLEAN NON-TRUNCATED PROGRESS TABS */}
                    <div className="border-b border-slate-200 pb-4 space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 font-bold text-xs shrink-0 tabular-nums">
                            {boardWizardStep}/3
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
                              പുതിയ ബോർഡ് &amp; സിലബസ് വിസാർഡ്
                            </h4>
                            <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                              1. ബോർഡ് പേര് · 2. ക്ലാസ് വിഷയങ്ങൾ · 3. ടേം ടൈംടേബിൾ
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsCreatingBoard(false)}
                          aria-label="Close"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition cursor-pointer shrink-0"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {/* STEP BUTTONS / PROGRESS TABS (MOBILE-SAFE, ZERO TRUNCATION) */}
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => setBoardWizardStep(1)}
                          className={`min-h-[44px] px-2 py-2 rounded-xl border text-[11px] sm:text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                            boardWizardStep === 1
                              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900"
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono shrink-0 ${
                            boardWizardStep === 1 ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                          }`}>1</span>
                          <span className="leading-tight text-center">ബോർഡ്</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleWizardProceedToStep2()}
                          className={`min-h-[44px] px-2 py-2 rounded-xl border text-[11px] sm:text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                            boardWizardStep === 2
                              ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900"
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono shrink-0 ${
                            boardWizardStep === 2 ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                          }`}>2</span>
                          <span className="leading-tight text-center">വിഷയങ്ങൾ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleWizardProceedToStep3()}
                          className={`min-h-[44px] px-2 py-2 rounded-xl border text-[11px] sm:text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                            boardWizardStep === 3
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900"
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono shrink-0 ${
                            boardWizardStep === 3 ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                          }`}>3</span>
                          <span className="leading-tight text-center">ടൈംടേബിൾ</span>
                        </button>
                      </div>
                    </div>

                    {/* STEP 1: BOARD IDENTITY ONLY (NO EXAM TERM OR DATES HERE) */}
                    {boardWizardStep === 1 && (
                      <form onSubmit={handleWizardProceedToStep2} className="space-y-4 text-xs">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 leading-relaxed">
                          ഇവിടെ <span className="font-bold text-slate-900">ബോർഡിന്റെ പേരും വിഭാഗവും മാത്രം</span> നൽകുക. ക്ലാസ് വിഷയങ്ങൾ ഘട്ടം 2-ലും, പരീക്ഷാ ടേമും തീയതികളും ഘട്ടം 3-ലും ക്രമീകരിക്കാം.
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-slate-700 font-bold mb-1.5">
                              ബോർഡ് നാമം ഇംഗ്ലീഷിൽ (Board Name - English) <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="ഉദാ: Samastha Central Board അല്ലെങ്കിൽ KJM Board"
                              value={newBoardForm.boardName}
                              onChange={(e) => setNewBoardForm({ ...newBoardForm, boardName: e.target.value })}
                              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 rounded-xl text-slate-900 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>

                          <div>
                            <label className="block text-slate-700 font-bold mb-1.5">
                              ബോർഡ് നാമം മലയാളത്തിൽ (Malayalam Title)
                            </label>
                            <input
                              type="text"
                              placeholder="ഉദാ: SKIMBV ജനറൽ മദ്റസ"
                              value={newBoardForm.boardNameMl}
                              onChange={(e) => setNewBoardForm({ ...newBoardForm, boardNameMl: e.target.value })}
                              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 rounded-xl text-slate-900 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>

                          <div>
                            <label className="block text-slate-700 font-bold mb-1.5">മദ്റസ വിഭാഗം (Category)</label>
                            <select
                              value={newBoardForm.category}
                              onChange={(e) => setNewBoardForm({ ...newBoardForm, category: e.target.value as "general" | "school" })}
                              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 rounded-xl text-slate-900 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                              <option value="general">ജനറൽ മദ്റസ (Morning / Evening Madrasa)</option>
                              <option value="school">സ്കൂൾ മദ്റസ (School-integrated Madrasa)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-slate-700 font-bold mb-1.5">വിവരണം / കുറിപ്പുകൾ (Optional)</label>
                            <input
                              type="text"
                              placeholder="ഉദാ: സമസ്ത കേരള ഇസ്‌ലാം മത വിദ്യാഭ്യാസ ബോർഡ്"
                              value={newBoardForm.description}
                              onChange={(e) => setNewBoardForm({ ...newBoardForm, description: e.target.value })}
                              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 rounded-xl text-slate-900 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => setIsCreatingBoard(false)}
                            className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                          >
                            റദ്ദാക്കുക
                          </button>

                          <button
                            type="submit"
                            className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition flex items-center gap-2 shadow-xs cursor-pointer"
                          >
                            <span>അടുത്തത്: ക്ലാസ് വിഷയങ്ങൾ</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </form>
                    )}

                    {/* STEP 2: CLASS SUBJECTS DIRECTORY BUILDER */}
                    {boardWizardStep === 2 && (
                      <div className="space-y-4 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-50 border border-purple-200 p-3.5 rounded-2xl">
                          <div>
                            <h5 className="font-extrabold text-sm text-purple-800">
                              📚 ക്ലാസ്-വൈസ് സിലബസ് വിഷയങ്ങൾ ചേർക്കുക
                            </h5>
                            <p className="text-3xs text-purple-700/80 pt-0.5">
                              ഓരോ ക്ലാസിലും നിങ്ങൾ ഇവിടെ നൽകുന്ന വിഷയങ്ങൾ മാത്രമേ അടുത്ത ഘട്ടത്തിൽ (Step 3) ടൈംടേബിളിൽ തിരഞ്ഞെടുക്കാൻ ലഭ്യമാകൂ!
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={handleLoadSamasthaTemplateToDirectory}
                              className="px-3 py-1.5 bg-purple-50 hover:bg-purple-800 text-purple-800 border border-purple-200 rounded-xl text-2xs font-bold transition flex items-center gap-1 cursor-pointer"
                              title="സമസ്ത കേരള ഇസ്‌ലാം മത വിദ്യാഭ്യാസ ബോർഡിന്റെ സ്റ്റാൻഡേർഡ് സിലബസ് ടെംപ്ലേറ്റ് ലോഡ് ചെയ്യുക"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                              <span>സമസ്ത ടെംപ്ലേറ്റ് ലോഡ് ചെയ്യുക</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleClearClassSubjectsInWizard(wizardActiveCls)}
                              className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-2xs font-bold transition flex items-center gap-1 cursor-pointer"
                              title={`Clear subjects for ${wizardActiveCls}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{wizardActiveCls} ക്ലിയർ ചെയ്യുക</span>
                            </button>
                          </div>
                        </div>

                        {/* CLASS SELECTION PILLS */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
                          {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((cls) => {
                            const count = (masterDir[cls] || []).length;
                            const isActive = wizardActiveCls === cls;
                            return (
                              <button
                                key={cls}
                                type="button"
                                onClick={() => setWizardActiveCls(cls)}
                                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer shrink-0 border ${
                                  isActive
                                    ? "bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-950/40"
                                    : "bg-slate-50 text-slate-500 border-slate-200 hover:text-slate-900 hover:bg-slate-100"
                                }`}
                              >
                                <span>{cls}</span>
                                <span className={`px-1.5 py-0.2 rounded-full text-3xs font-mono font-bold ${
                                  isActive ? "bg-black/40 text-purple-800" : (count > 0 ? "bg-purple-50 text-purple-700" : "bg-slate-100 text-slate-500")
                                }`}>
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* INLINE SUBJECT ADDER FOR ACTIVE CLASS */}
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                          <span className="font-extrabold text-slate-900 text-xs block">
                            + {wizardActiveCls}-ലേക്ക് പുതിയ വിഷയം ചേർക്കുക (Add Subject to {wizardActiveCls}):
                          </span>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-5">
                              <input
                                type="text"
                                placeholder="വിഷയത്തിന്റെ പേര് മലയാളത്തിൽ (ഉദാ: ഫിഖ്ഹ്)"
                                value={wizardNewSubMl}
                                onChange={(e) => setWizardNewSubMl(e.target.value)}
                                className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-3">
                              <input
                                type="text"
                                placeholder="English / Romanized (Fiqh)"
                                value={wizardNewSubEn}
                                onChange={(e) => setWizardNewSubEn(e.target.value)}
                                className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-600 outline-none focus:ring-2 focus:ring-purple-500 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <select
                                value={wizardNewSubCat}
                                onChange={(e) => setWizardNewSubCat(e.target.value)}
                                className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-purple-500 text-xs"
                              >
                                {subjectCategories.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.nameMl}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-2">
                              <button
                                type="button"
                                onClick={() => handleWizardAddSubject(wizardActiveCls)}
                                className="w-full h-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1 cursor-pointer shadow-md"
                              >
                                <Plus className="w-4 h-4" />
                                <span>ചേർക്കുക</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* LIST OF ADDED SUBJECTS FOR ACTIVE CLASS */}
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                            <span className="font-extrabold text-slate-800">
                              {wizardActiveCls}-ലെ നിലവിലെ വിഷയങ്ങൾ ({(masterDir[wizardActiveCls] || []).length} വിഷയങ്ങൾ):
                            </span>
                            <span className="text-3xs text-slate-500">
                              ഈ ലിസ്റ്റിലുള്ള വിഷയങ്ങൾ മാത്രമേ Step 3 ലെ ഡ്രോപ്പ് ഡൗണിൽ കാണിക്കൂ
                            </span>
                          </div>

                          {(!masterDir[wizardActiveCls] || masterDir[wizardActiveCls].length === 0) ? (
                            <div className="p-6 text-center text-slate-500 text-xs">
                              {wizardActiveCls}-ലേക്ക് വിഷയങ്ങൾ ഒന്നും ചേർത്തിട്ടില്ല. മുകളിലെ ബോക്സ് വഴി വിഷയങ്ങൾ ചേർക്കുക.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                              {(masterDir[wizardActiveCls] || []).map((subj, idx) => (
                                <div
                                  key={subj.id || idx}
                                  className="bg-white border border-slate-200 p-2.5 rounded-xl flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 overflow-hidden">
                                    <span className="w-5 h-5 rounded-md bg-purple-50 text-purple-700 font-mono text-3xs font-black flex items-center justify-center shrink-0">
                                      #{idx + 1}
                                    </span>
                                    <div className="truncate">
                                      <span className="font-bold text-slate-900 text-xs block truncate">{subj.nameMl}</span>
                                      <span className="text-3xs text-slate-500 truncate block">{subj.nameEn}</span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleWizardRemoveSubject(wizardActiveCls, subj.id)}
                                    className="p-1 text-red-700 hover:text-slate-900 hover:bg-red-50 rounded-lg transition shrink-0 cursor-pointer"
                                    title="വിഷയം ഒഴിവാക്കുക"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* WIZARD STEP 2 BUTTONS */}
                        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => setBoardWizardStep(1)}
                            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <ArrowRight className="w-4 h-4 rotate-180" />
                            <span>പിന്നോട്ട് (Step 1)</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleWizardProceedToStep3}
                            className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold transition flex items-center gap-2 shadow-lg shadow-purple-950/50 cursor-pointer"
                          >
                            <span>അടുത്തത്: പരീക്ഷാ ടൈംടേബിൾ തയ്യാറാക്കുക (Step 3)</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STEP 3: TERM-WISE EXAM TIMETABLE BUILDER */}
                    {boardWizardStep === 3 && (
                      <div className="space-y-4 text-xs">
                        {/* TERM, ACADEMIC YEAR, START DATE & TIMING CARD (MOVED FROM STEP 1) */}
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3.5">
                          <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>പരീക്ഷാ ടേം &amp; കലണ്ടർ ക്രമീകരണം ({newBoardForm.boardNameMl || newBoardForm.boardName})</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">പരീക്ഷാ ടേം (Exam Term)</label>
                              <select
                                value={newBoardForm.term}
                                onChange={(e) => {
                                  const termVal = e.target.value as ExamTermType;
                                  const termObj = EXAM_TERMS.find(t => t.id === termVal);
                                  setNewBoardForm({
                                    ...newBoardForm,
                                    term: termVal,
                                    termMl: termObj ? termObj.shortMl : "പാദവാർഷികം"
                                  });
                                }}
                                className="w-full min-h-[42px] bg-white border border-slate-200 px-3 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                              >
                                {EXAM_TERMS.map(term => (
                                  <option key={term.id} value={term.id}>{term.labelMl}</option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">അധ്യയന വർഷം</label>
                              <input
                                type="text"
                                placeholder="2026-2027"
                                value={newBoardForm.academicYear}
                                onChange={(e) => setNewBoardForm({ ...newBoardForm, academicYear: e.target.value })}
                                className="w-full min-h-[42px] bg-white border border-slate-200 px-3 rounded-xl text-slate-900 font-mono font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">പരീക്ഷാ ആരംഭ തീയതി</label>
                              <input
                                type="date"
                                value={wizardStartDate}
                                onChange={(e) => setWizardStartDate(e.target.value)}
                                className="w-full min-h-[42px] bg-white border border-slate-200 px-3 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">പരീക്ഷാ സമയം</label>
                              <input
                                type="text"
                                value={wizardTimingToAll}
                                onChange={(e) => setWizardTimingToAll(e.target.value)}
                                placeholder="06:30 AM - 08:30 AM"
                                className="w-full min-h-[42px] bg-white border border-slate-200 px-3 rounded-xl text-slate-900 font-mono font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3 py-2 rounded-xl border border-slate-200">
                            <input
                              type="checkbox"
                              checked={wizardSkipFriday}
                              onChange={(e) => setWizardSkipFriday(e.target.checked)}
                              className="w-4 h-4 accent-emerald-600 cursor-pointer"
                            />
                            <span className="font-bold text-slate-700 text-xs">വെള്ളിയാഴ്ച ഒഴിവാക്കുക (Skip Friday)</span>
                          </label>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl">
                          <div>
                            <h5 className="font-bold text-sm text-emerald-900">
                              പരീക്ഷാ തീയതികളും വിഷയങ്ങളും ക്രമീകരിക്കുക ({wizardActiveCls})
                            </h5>
                            <p className="text-[11px] text-emerald-800/80 pt-0.5">
                              ഘട്ടം 2-ൽ ചേർത്ത ക്ലാസ് വിഷയങ്ങൾ പ്രകാരം തീയതികൾ താഴെ ക്രമീകരിക്കാം.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleWizardAddDay(wizardActiveCls)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-2xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>+ ഒരു ദിവസം കൂടി ചേർക്കുക</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleWizardAutofillFromDirectory(wizardActiveCls)}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-emerald-700 border border-emerald-200 rounded-xl text-2xs font-bold transition flex items-center gap-1 cursor-pointer"
                              title="ഡയറക്ടറിയിലെ മുഴുവൻ വിഷയങ്ങളും തനിയെ ദിവസങ്ങളാക്കി മാറ്റുക"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>സിലബസ് മുഴുവൻ നിറയ്ക്കുക</span>
                            </button>
                          </div>
                        </div>

                        {/* CLASS SELECTION PILLS */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
                          {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((cls) => {
                            const daysCount = (wizardClasses[cls] || []).length;
                            const isActive = wizardActiveCls === cls;
                            return (
                              <button
                                key={cls}
                                type="button"
                                onClick={() => setWizardActiveCls(cls)}
                                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer shrink-0 border ${
                                  isActive
                                    ? "bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-950/40"
                                    : "bg-slate-50 text-slate-500 border-slate-200 hover:text-slate-900 hover:bg-slate-100"
                                }`}
                              >
                                <span>{cls}</span>
                                <span className={`px-1.5 py-0.2 rounded-full text-3xs font-mono font-bold ${
                                  isActive ? "bg-black/40 text-emerald-800" : (daysCount > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")
                                }`}>
                                  {daysCount} Days
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* BATCH HELPERS ROW */}
                        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                          <div className="flex items-center gap-2">
                            <span className="text-3xs text-slate-500 font-bold">തുടർച്ചയായ തീയതികൾ നൽകുക:</span>
                            <button
                              type="button"
                              onClick={() => handleWizardApplySequentialDates(wizardActiveCls)}
                              className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg text-3xs font-bold transition cursor-pointer"
                            >
                              ⚡ {wizardStartDate} മുതൽ തീയതികൾ നൽകുക
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-3xs text-slate-500 font-bold">പരീക്ഷാ സമയം:</span>
                            <button
                              type="button"
                              onClick={() => handleWizardApplyTimingToAllDays(wizardActiveCls)}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-3xs font-bold transition cursor-pointer"
                            >
                              ⏱️ മുഴുവൻ ദിവസങ്ങൾക്കും ({wizardTimingToAll}) നൽകുക
                            </button>
                          </div>
                        </div>

                        {/* EXAM DAYS TABLE FOR ACTIVE CLASS */}
                        <div className="space-y-2">
                          {(!wizardClasses[wizardActiveCls] || wizardClasses[wizardActiveCls].length === 0) ? (
                            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                              <Calendar className="w-8 h-8 text-slate-600 mx-auto" />
                              <p className="text-xs text-slate-500">
                                {wizardActiveCls}-ൽ പരീക്ഷാ ദിവസങ്ങൾ ഒന്നും ചേർത്തിട്ടില്ല.
                              </p>
                              <div className="flex justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleWizardAutofillFromDirectory(wizardActiveCls)}
                                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold transition"
                                >
                                  🔄 ഡയറക്ടറിയിലെ വിഷയങ്ങൾ വെച്ച് ഷെഡ്യൂൾ ഉണ്ടാക്കുക
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleWizardAddDay(wizardActiveCls)}
                                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold transition"
                                >
                                  + ഒരു ദിവസം ചേർക്കുക
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {wizardClasses[wizardActiveCls].map((dayEntry, dayIdx) => {
                                const classSubjects = masterDir[wizardActiveCls] || [];
                                const hasOptionMatch = classSubjects.some(s => s.nameMl === dayEntry.subject);

                                return (
                                  <div
                                    key={dayIdx}
                                    className="p-3 bg-slate-50 rounded-2xl border border-slate-200 hover:border-emerald-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center transition"
                                  >
                                    {/* DAY BADGE & DATE */}
                                    <div className="sm:col-span-4 flex items-center gap-2">
                                      <span className="w-7 h-7 rounded-xl bg-white border border-slate-200 text-slate-600 font-mono text-3xs font-black flex items-center justify-center shrink-0">
                                        #{dayIdx + 1}
                                      </span>
                                      <input
                                        type="date"
                                        value={toDateInputValue(dayEntry.dateStr)}
                                        onChange={(e) => handleUpdateWizardDayDate(wizardActiveCls, dayIdx, e.target.value)}
                                        style={{ colorScheme: "dark" }}
                                        className="w-full bg-white border border-slate-200 p-2 rounded-xl text-slate-900 font-bold text-xs outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                                      />
                                    </div>

                                    {/* STRICT SUBJECT DROPDOWN */}
                                    <div className="sm:col-span-4">
                                      <select
                                        value={dayEntry.subject || ""}
                                        onChange={(e) => handleUpdateWizardDaySubject(wizardActiveCls, dayIdx, e.target.value)}
                                        className="w-full bg-white border border-slate-200 p-2 rounded-xl text-slate-900 font-extrabold outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer text-xs"
                                      >
                                        <option value="">-- വിഷയം തിരഞ്ഞെടുക്കുക (Select Subject) --</option>
                                        {!hasOptionMatch && dayEntry.subject && (
                                          <option value={dayEntry.subject}>📌 {dayEntry.subject}</option>
                                        )}
                                        {classSubjects.length === 0 ? (
                                          <option value="" disabled>⚠️ ഈ ക്ലാസിൽ വിഷയങ്ങൾ ചേർത്തിട്ടില്ല (Step 2-ൽ പോവുക)</option>
                                        ) : (
                                          classSubjects.map((s) => (
                                            <option key={s.id} value={s.nameMl}>
                                              {s.nameMl} ({s.nameEn})
                                            </option>
                                          ))
                                        )}
                                      </select>
                                    </div>

                                    {/* TIMING INPUT */}
                                    <div className="sm:col-span-2">
                                      <input
                                        type="text"
                                        placeholder="06:30 AM - 08:30 AM"
                                        value={dayEntry.timeStr || ""}
                                        onChange={(e) => handleUpdateWizardDayTime(wizardActiveCls, dayIdx, e.target.value)}
                                        className="w-full bg-white border border-slate-200 p-2 rounded-xl text-slate-600 font-mono text-xs outline-none focus:ring-1 focus:ring-emerald-500"
                                      />
                                    </div>

                                    {/* ACTION CONTROLS */}
                                    <div className="sm:col-span-2 flex items-center justify-end gap-1">
                                      <button
                                        type="button"
                                        disabled={dayIdx === 0}
                                        onClick={() => handleWizardMoveDay(wizardActiveCls, dayIdx, "up")}
                                        className="p-1.5 text-slate-500 hover:text-slate-900 bg-white rounded-lg border border-slate-200 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                                        title="മുകളിലേക്ക് നീക്കുക"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>

                                      <button
                                        type="button"
                                        disabled={dayIdx === wizardClasses[wizardActiveCls].length - 1}
                                        onClick={() => handleWizardMoveDay(wizardActiveCls, dayIdx, "down")}
                                        className="p-1.5 text-slate-500 hover:text-slate-900 bg-white rounded-lg border border-slate-200 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                                        title="താഴേക്ക് നീക്കുക"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleWizardRemoveDay(wizardActiveCls, dayIdx)}
                                        className="p-1.5 text-red-700 hover:text-slate-900 bg-red-50 rounded-lg border border-red-200 hover:bg-red-100 cursor-pointer"
                                        title="ദിവസം ഒഴിവാക്കുക"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* WIZARD STEP 3 BOTTOM BUTTONS */}
                        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => setBoardWizardStep(2)}
                            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <ArrowRight className="w-4 h-4 rotate-180" />
                            <span>പിന്നോട്ട്: ക്ലാസ് വിഷയങ്ങൾ (Step 2)</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleWizardSaveAndPublish}
                            disabled={isSavingTimetable}
                            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-extrabold transition flex items-center gap-2 shadow-xl shadow-emerald-950/60 cursor-pointer disabled:opacity-50"
                          >
                            <Save className="w-4 h-4" />
                            <span>{isSavingTimetable ? "സേവ് ചെയ്യുന്നു..." : "💾 ബോർഡ് ടൈംടേബിൾ സേവ് & പബ്ലിഷ് ചെയ്യുക"}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

            {/* BOARD SELECTOR & CLASS TABS */}
            {timetables.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-2">
                <Calendar className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-500">No board timetables created yet. Click above to add one.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 2-LEVEL PARENT BOARD & CHILD EXAM TERMS SWITCHER */}
                {(() => {
                  const groupedMap = new Map<string, OfficialBoardTimetable[]>();
                  timetables.forEach((tb) => {
                    const gKey = getBoardGroupKey(tb);
                    const arr = groupedMap.get(gKey) || [];
                    arr.push(tb);
                    groupedMap.set(gKey, arr);
                  });
                  const boardGroups = Array.from(groupedMap.entries()).map(([gKey, items]) => ({
                    groupId: gKey,
                    label: getCleanBoardBaseName(items[0].boardNameMl || items[0].boardName) || items[0].boardName,
                    items,
                  }));
                  const activeGroupId = currentBoard ? getBoardGroupKey(currentBoard) : boardGroups[0]?.groupId;
                  const activeGroup = boardGroups.find((g) => g.groupId === activeGroupId) || boardGroups[0];

                  return (
                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
                      {/* Row 1: Parent Boards */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-500 font-bold px-1">മദ്റസ ബോർഡ്:</span>
                        {boardGroups.map((grp) => {
                          const isGrpActive = grp.groupId === activeGroup?.groupId;
                          return (
                            <button
                              key={grp.groupId}
                              type="button"
                              onClick={() => setActiveBoardId(grp.items[0].id)}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                                isGrpActive
                                  ? "bg-slate-900 text-white shadow-xs"
                                  : "bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200"
                              }`}
                            >
                              <span>{grp.label}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${isGrpActive ? "bg-white/20 text-white" : "bg-white text-slate-500"}`}>
                                {grp.items.length}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Row 2: Child Exam Terms under Selected Board + Add Exam Term Button */}
                      {activeGroup && (
                        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100">
                          <span className="text-xs text-slate-500 font-bold px-1">പരീക്ഷാ ടേമുകൾ:</span>
                          {activeGroup.items.map((tb) => {
                            const isTermActive = activeBoardId === tb.id;
                            return (
                              <button
                                key={tb.id}
                                type="button"
                                onClick={() => setActiveBoardId(tb.id)}
                                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                                  isTermActive
                                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                <span>{tb.termMl || tb.term || "ടൈംടേബിൾ"}</span>
                                <span className={`text-[10px] font-mono ${isTermActive ? "text-emerald-100" : "text-slate-400"}`}>
                                  {tb.academicYear}
                                </span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => {
                              setAddTermForm({
                                term: "half_yearly",
                                academicYear: currentBoard?.academicYear || getDynamicAcademicYear(),
                                startDate: getDynamicDefaultStartDate(),
                                timing: currentBoard?.timing || "06:30 AM - 08:30 AM",
                                skipFriday: true,
                                description: "",
                              });
                              setShowAddTermModal(true);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center gap-1 cursor-pointer transition ml-auto"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>പുതിയ പരീക്ഷാ ടേം ചേർക്കുക</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* ADD NEW EXAM TERM UNDER CURRENT BOARD MODAL */}
                {showAddTermModal && currentBoard && (
                  <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <form
                      onSubmit={handleAddExamTermToCurrentBoard}
                      className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            പുതിയ പരീക്ഷാ ടേം ചേർക്കുക
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            ബോർഡ്:{" "}
                            <span className="font-bold text-slate-800">
                              {getCleanBoardBaseName(currentBoard.boardNameMl || currentBoard.boardName)}
                            </span>
                            {" "}· ക്ലാസ് 1–12 വിഷയങ്ങൾ ഓട്ടോമാറ്റിക് ആയി കോപ്പി ആകും.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddTermModal(false)}
                          className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">പരീക്ഷാ ടേം (Exam Term)</label>
                          <select
                            value={addTermForm.term}
                            onChange={(e) => setAddTermForm((f) => ({ ...f, term: e.target.value as ExamTermType }))}
                            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                          >
                            {EXAM_TERMS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.labelMl} ({t.labelEn})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">അധ്യയന വർഷം</label>
                            <input
                              type="text"
                              value={addTermForm.academicYear}
                              onChange={(e) => setAddTermForm((f) => ({ ...f, academicYear: e.target.value }))}
                              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">ആരംഭ തീയതി</label>
                            <input
                              type="date"
                              value={addTermForm.startDate}
                              onChange={(e) => setAddTermForm((f) => ({ ...f, startDate: e.target.value }))}
                              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">പരീക്ഷാ സമയം (Timing)</label>
                          <input
                            type="text"
                            value={addTermForm.timing}
                            onChange={(e) => setAddTermForm((f) => ({ ...f, timing: e.target.value }))}
                            placeholder="06:30 AM - 08:30 AM"
                            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                          />
                        </div>

                        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={addTermForm.skipFriday}
                            onChange={(e) => setAddTermForm((f) => ({ ...f, skipFriday: e.target.checked }))}
                            className="w-4 h-4 accent-emerald-600"
                          />
                          <span className="text-xs font-bold text-slate-700">വെള്ളിയാഴ്ച ഒഴിവാക്കുക (Skip Friday)</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowAddTermModal(false)}
                          className="flex-1 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                        >
                          റദ്ദാക്കുക
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingTimetable}
                          className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                        >
                          {isSavingTimetable ? "സേവ് ചെയ്യുന്നു..." : "ടേം ചേർത്ത് പബ്ലിഷ് ചെയ്യുക"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* CURRENT BOARD DETAILS & CLASS SELECTOR */}
                {currentBoard && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-5 shadow-lg">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-3xs uppercase font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                            {currentBoard.academicYear}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            {currentBoard.termMl || currentBoard.term || "പാദവാർഷികം"}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            {currentBoard.categoryMl || (currentBoard.category === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ")}
                          </span>
                          {currentBoard.isVerified ? (
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                              <span>Verified Super Admin Data</span>
                            </span>
                          ) : (
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 text-amber-700" />
                              <span>Crowdsourced (Unverified)</span>
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1 ml-auto">
                            <Clock className="w-3 h-3 text-slate-500" />
                            <span>Last Updated: {currentBoard.lastUpdated ? new Date(currentBoard.lastUpdated).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : new Date(currentBoard.publishedAt).toLocaleDateString()}</span>
                            {currentBoard.updatedBy && <span className="text-slate-500">({currentBoard.updatedBy})</span>}
                          </span>
                        </div>
                        <h4 className="text-lg font-black text-slate-900 pt-0.5">
                          {currentBoard.boardNameMl || currentBoard.boardName}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {currentBoard.boardName} • {currentBoard.description}
                        </p>

                        {/* METADATA QUICK TOGGLES FOR SUPERADMIN */}
                        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                          <label className="flex items-center gap-1.5 cursor-pointer bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                            <input
                              type="checkbox"
                              checked={!!currentBoard.isVerified}
                              onChange={(e) => {
                                handleUpdateCurrentBoardMetadata("isVerified", e.target.checked);
                                handleUpdateCurrentBoardMetadata("source", e.target.checked ? "superadmin_verified" : "crowdsourced");
                                handleUpdateCurrentBoardMetadata("updatedBy", "Super Admin");
                              }}
                              className="accent-emerald-500 rounded"
                            />
                            <span className="text-slate-600 font-bold">Mark as Verified by Admin</span>
                          </label>

                          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                            <span className="text-slate-500 font-bold">Term:</span>
                            <select
                              value={currentBoard.term || "quarterly"}
                              onChange={(e) => {
                                const termVal = e.target.value as ExamTermType;
                                const termObj = EXAM_TERMS.find(t => t.id === termVal);
                                handleUpdateCurrentBoardMetadata("term", termVal);
                                handleUpdateCurrentBoardMetadata("termMl", termObj ? termObj.shortMl : "പാദവാർഷികം");
                              }}
                              className="bg-transparent text-sky-700 font-bold outline-none cursor-pointer"
                            >
                              {EXAM_TERMS.map(t => (
                                <option key={t.id} value={t.id} className="bg-white text-slate-900">{t.labelMl}</option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                            <span className="text-slate-500 font-bold">Category:</span>
                            <select
                              value={currentBoard.category || "general"}
                              onChange={(e) => {
                                const catVal = e.target.value as "general" | "school";
                                handleUpdateCurrentBoardMetadata("category", catVal);
                                handleUpdateCurrentBoardMetadata("categoryMl", catVal === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ");
                              }}
                              className="bg-transparent text-emerald-700 font-bold outline-none cursor-pointer"
                            >
                              <option value="general" className="bg-white text-slate-900">ജനറൽ മദ്റസ</option>
                              <option value="school" className="bg-white text-slate-900">സ്കൂൾ മദ്റസ</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
                        <button
                          type="button"
                          onClick={() => setEditingBoardDetails({ ...currentBoard })}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-amber-700 border border-amber-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Edit Board Details (പേര്, വർഷം, വിവരണം എഡിറ്റ് ചെയ്യുക)"
                        >
                          <Edit className="w-3.5 h-3.5 text-amber-700" />
                          <span>Edit Board Details</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadSingleBoardBackup(currentBoard)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="ഈ ബോർഡ് മാത്രം ബാക്കപ്പ് ഫയലായി ഡൗൺലോഡ് ചെയ്യുക (Export Board JSON)"
                        >
                          <Download className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Export Board JSON</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteBoard(currentBoard.id)}
                          className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Delete this Board Timetable (ബോർഡ് ടൈംടേബിൾ ഡിലീറ്റ് ചെയ്യുക)"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-700" />
                          <span>Delete Board</span>
                        </button>

                        <button
                          onClick={() => handleAddDayToClass(activeClassKey)}
                          className="px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-sky-600/40 shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Exam Day to {activeClassKey}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCopySourceClass(activeClassKey);
                            setCopyTargetClasses(Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).filter(c => c !== activeClassKey));
                            setIsCopyModalOpen(true);
                          }}
                          className="px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-purple-600/40 shadow-xs"
                          title="ഈ ക്ലാസിലെ പരീക്ഷാ ടൈംടേബിൾ മറ്റു ക്ലാസുകളിലേക്ക് പകർത്തി എഴുതുക (Copy Schedule)"
                        >
                          <Copy className="w-3.5 h-3.5 text-purple-700" />
                          <span>📋 മറ്റു ക്ലാസുകളിലേക്ക് പകർത്തുക (Copy)</span>
                        </button>
                      </div>
                    </div>

                    {/* CLASS SELECTION STRIP (Class 1 to Class 12) */}
                    <div className="space-y-2">
                      <label className="block text-xs text-slate-500 font-bold">
                        Select Madrasa Class to Edit Timetable:
                      </label>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
                        {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((cls) => {
                          const entries = getBoardClassEntries(currentBoard, cls);
                          const hasSubjects = entries.length > 0;
                          return (
                            <button
                              key={cls}
                              onClick={() => setActiveClassKey(cls)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold transition shrink-0 flex items-center gap-1.5 cursor-pointer ${
                                activeClassKey === cls
                                  ? "bg-purple-600 text-white shadow-md shadow-purple-900/30"
                                  : "bg-slate-50 text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              }`}
                            >
                              <span>{cls}</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                                hasSubjects ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                              }`}>
                                {entries.length} days
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* ACTIVE CLASS EXAM SUBJECTS TABLE */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-4 h-4 text-purple-700" />
                          <h5 className="font-extrabold text-sm text-slate-900">
                            Exam Schedule for {activeClassKey}
                          </h5>
                          {currentBoard.isDefault && (
                            <span className="px-2 py-0.5 rounded-full text-3xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ⭐ പ്രൈമറി ബോർഡ് (Default)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleBoardDefault(currentBoard.id)}
                            className={`px-2.5 py-1 rounded-lg text-2xs font-extrabold border transition cursor-pointer flex items-center gap-1 ${
                              currentBoard.isDefault
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-white text-slate-500 border-slate-200 hover:text-slate-900"
                            }`}
                            title="എല്ലാ മദ്റസകളിലും ഡിഫോൾട്ടായി ഈ ബോർഡ് ടൈംടേബിൾ നൽകുക"
                          >
                            <span>{currentBoard.isDefault ? "⭐ പ്രൈമറി ബോർഡ്" : "☆ സെറ്റ് ആസ് പ്രൈമറി ബോർഡ്"}</span>
                          </button>
                          <span className="text-xs text-slate-500 font-mono">
                            {getBoardClassEntries(currentBoard, activeClassKey).length} Examination Papers
                          </span>
                        </div>
                      </div>

                      {/* BATCH SEQUENTIAL EXAM DATE GENERATOR */}
                      <div className="bg-white border border-sky-200 p-3 rounded-2xl space-y-2.5 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="p-1 bg-sky-50 text-sky-700 rounded-md">
                              <Calendar className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              📅 തീയതികൾ ക്രമീകരിക്കുക (Sequential Dates Generator):
                            </span>
                          </div>
                          <label className="flex items-center gap-1.5 text-2xs text-slate-600 font-bold cursor-pointer bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                            <input
                              type="checkbox"
                              checked={batchSkipFriday}
                              onChange={(e) => setBatchSkipFriday(e.target.checked)}
                              className="rounded text-sky-500 focus:ring-0 cursor-pointer"
                            />
                            <span>വെള്ളിയാഴ്ച ഒഴിവാക്കുക (Skip Friday)</span>
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs">
                            <span className="text-[11px] text-slate-500 font-bold">ആരംഭ തീയതി:</span>
                            <input
                              type="date"
                              value={batchExamStartDate}
                              onChange={(e) => setBatchExamStartDate(e.target.value)}
                              style={{ colorScheme: "dark" }}
                              className="bg-transparent text-sky-700 font-bold text-xs outline-none cursor-pointer"
                              title="കലണ്ടറിൽ നിന്ന് ആരംഭ തീയതി തിരഞ്ഞെടുക്കുക"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleApplySequentialDates("current_class")}
                            className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                          >
                            <span>⚡ {activeClassKey}-ലേക്ക് നൽകുക</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDialog({
                                title: "എല്ലാ ക്ലാസുകളിലേക്കും തീയതി നൽകണോ?",
                                message: "ഈ ആരംഭ തീയതി വെച്ച് 1 മുതൽ 12 വരെയുള്ള മുഴുവൻ ക്ലാസുകളിലെയും പരീക്ഷാ ദിവസങ്ങൾക്ക് തുടർച്ചയായ തീയതികൾ നൽകണോ?",
                                confirmText: "നൽകുക",
                                type: "info",
                                icon: "sparkles",
                                onConfirm: () => {
                                  setConfirmDialog(null);
                                  handleApplySequentialDates("all_classes");
                                }
                              });
                            }}
                            className="px-3 py-1.5 bg-purple-700 hover:bg-purple-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                          >
                            <span>🌐 മുഴുവൻ ക്ലാസുകളിലേക്കും (1-12)</span>
                          </button>
                        </div>
                      </div>

                      {/* QUICK SUBJECT SUGGESTION CHIPS FROM MASTER DIRECTORY */}
                      <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-600 font-bold flex items-center gap-1.5">
                            <span>📚 Official & Custom Subjects for {activeClassKey} (ക്ലിക്ക് ചെയ്ത് ചേർക്കുക):</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleReloadDirectorySubjectsForClass(activeClassKey)}
                              className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-lg text-2xs font-extrabold border border-sky-200 flex items-center gap-1 transition cursor-pointer"
                              title="ഡയറക്ടറിയിലെ മുഴുവൻ സിലബസ് വിഷയങ്ങളും Day 1, Day 2 ക്രമത്തിൽ റീലോഡ് ചെയ്യുക"
                            >
                              <RotateCcw className="w-3 h-3 text-sky-700" />
                              <span>സിലബസ് റീലോഡ് (Reload All)</span>
                            </button>
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-lg text-2xs font-extrabold border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                              <span>⬆️ ⬇️ ബോക്സ് മുകളിലേക്കും താഴേക്കും നീക്കാം</span>
                            </span>
                          </div>
                        </div>

                        {(() => {
                          const { defaultSubjects, customSubjects } = getSeparatedSubjectsForClass(activeClassKey);
                          const handleAddSubjectChip = (formattedSubj: string) => {
                            if (!currentBoard) return;
                            const updatedBoard: OfficialBoardTimetable = {
                              ...currentBoard,
                              classes: { ...(currentBoard.classes || {}) }
                            };
                            const entries = [...getBoardClassEntries(updatedBoard, activeClassKey)];
                            const emptyIdx = entries.findIndex(e => !e.subject || e.subject.includes("പുതിയ വിഷയം"));
                            if (emptyIdx !== -1) {
                              entries[emptyIdx] = { ...entries[emptyIdx], subject: formattedSubj };
                            } else {
                              const newDayNum = entries.length + 1;
                              let nextDate = formatDateWithDay(batchExamStartDate || getDynamicDefaultStartDate());
                              if (entries.length > 0 && entries[entries.length - 1].dateStr) {
                                const lastIso = toDateInputValue(entries[entries.length - 1].dateStr);
                                if (lastIso) {
                                  const parts = lastIso.split("-").map(Number);
                                  const d = new Date(parts[0], parts[1] - 1, parts[2]);
                                  d.setDate(d.getDate() + 1);
                                  if (batchSkipFriday && d.getDay() === 5) d.setDate(d.getDate() + 1);
                                  const yyyy = d.getFullYear();
                                  const mm = String(d.getMonth() + 1).padStart(2, "0");
                                  const dd = String(d.getDate()).padStart(2, "0");
                                  nextDate = formatDateWithDay(`${yyyy}-${mm}-${dd}`);
                                }
                              }
                              entries.push({
                                dayNum: newDayNum,
                                dateStr: nextDate,
                                subject: formattedSubj,
                                timeStr: "06:30 AM - 08:30 AM"
                              });
                            }
                            const plainNum = activeClassKey.replace(/\D/g, "");
                            const withClass = plainNum ? `Class ${plainNum}` : activeClassKey;
                            updatedBoard.classes[activeClassKey] = entries;
                            if (withClass) updatedBoard.classes[withClass] = entries;
                            if (plainNum) updatedBoard.classes[plainNum] = entries;
                            syncBoardTimetableToSystem(updatedBoard, timetables, true, true);
                          };

                          const classSubjects = masterDir[activeClassKey] || [];
                          return (
                            <div className="space-y-2">
                              {classSubjects.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  ⚠️ {activeClassKey}-ലേക്ക് വിഷയങ്ങൾ ഒന്നും ചേർത്തിട്ടില്ല. മുകളിലെ <em>"ക്ലാസ്-വൈസ് സിലബസ് ഡയറക്ടറി"</em> ടാബിൽ പോയി വിഷയങ്ങൾ ചേർക്കുക.
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {classSubjects.map((subj) => (
                                    <button
                                      key={subj.id}
                                      type="button"
                                      onClick={() => handleAddSubjectChip(subj.nameMl)}
                                      className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 hover:text-slate-900 rounded-lg text-xs border border-slate-200 hover:border-slate-500 transition cursor-pointer flex items-center gap-1 shadow-2xs"
                                      title={`ക്ലിക്ക് ചെയ്ത് ${subj.nameMl} ചേർക്കുക`}
                                    >
                                      <span>+ {subj.nameMl}</span>
                                      <span className="text-[10px] text-slate-500 font-sans">({subj.nameEn})</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* ACTIVE SWAP HINT BANNER */}
                      {swappingDayIndex !== null && (
                        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-between gap-2 text-xs text-indigo-800 shadow-lg animate-in fade-in">
                          <div className="flex items-center gap-2">
                            <ArrowUpDown className="w-4 h-4 text-indigo-700 animate-bounce shrink-0" />
                            <span>
                              <strong>Day {swappingDayIndex + 1}</strong> തിരഞ്ഞെടുത്തു — പരസ്പരം മാറ്റേണ്ട മറ്റൊരു Day ബോക്സിലെ <strong>"🔄 ഇവിടേക്ക് മാറ്റുക (Swap Here)"</strong> ബട്ടണിൽ ക്ലിക്ക് ചെയ്യുക.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSwappingDayIndex(null)}
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-600 rounded-lg text-2xs font-bold border border-slate-200 cursor-pointer shrink-0"
                          >
                            റദ്ദാക്കുക (Cancel)
                          </button>
                        </div>
                      )}

                      {/* SUBJECTS LIST */}
                      {getBoardClassEntries(currentBoard, activeClassKey).length === 0 ? (
                        <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                          <p className="text-xs text-slate-500">No exam papers added for {activeClassKey} yet.</p>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAddDayToClass(activeClassKey)}
                              className="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                            >
                              + Add Day 1 Subject
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReloadDirectorySubjectsForClass(activeClassKey)}
                              className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>സിലബസ് വിഷയങ്ങൾ ലോഡ് ചെയ്യുക</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {(() => {
                            const totalDaysCount = getBoardClassEntries(currentBoard, activeClassKey).length;
                            return getBoardClassEntries(currentBoard, activeClassKey).map((entry, dayIdx) => {
                              const isSelectedForSwap = swappingDayIndex === dayIdx;
                              const isSwapTarget = swappingDayIndex !== null && swappingDayIndex !== dayIdx;
                              return (
                                <div
                                  key={dayIdx}
                                  className={`grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-2xl border items-center text-xs transition ${
                                    isSelectedForSwap
                                      ? "bg-indigo-50 border-indigo-400 ring-2 ring-indigo-500/40 shadow-lg"
                                      : isSwapTarget
                                      ? "bg-slate-950/90 border-indigo-500/50 hover:border-indigo-400"
                                      : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                                  }`}
                                >
                                  {/* DAY NUMBER & REAL DATE PICKER COLUMN */}
                                  <div className="sm:col-span-4 space-y-1.5">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className="w-7 h-7 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center font-bold text-purple-800 font-mono shrink-0 shadow-xs"
                                        title={`Day ${entry.dayNum || dayIdx + 1}`}
                                      >
                                        {entry.dayNum || dayIdx + 1}
                                      </span>
                                      <div className="relative flex-1 flex items-center gap-1.5">
                                        <input
                                          type="date"
                                          value={toDateInputValue(entry.dateStr)}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            const newDate = val ? formatDateWithDay(val) : `Day ${entry.dayNum || dayIdx + 1}`;
                                            handleUpdateBoardClassSubject(activeClassKey, dayIdx, "dateStr", newDate);
                                          }}
                                          style={{ colorScheme: "dark" }}
                                          className="w-full bg-white border border-slate-200 hover:border-sky-500 focus:border-sky-500 p-2 rounded-xl text-slate-900 font-mono font-bold outline-none text-xs cursor-pointer shadow-inner"
                                          title="കലണ്ടറിൽ നിന്ന് തീയതി തിരഞ്ഞെടുക്കുക (Date Picker)"
                                        />
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            try {
                                              const inputEl = e.currentTarget.previousElementSibling as HTMLInputElement;
                                              inputEl?.focus();
                                              inputEl?.showPicker?.();
                                            } catch (err) {}
                                          }}
                                          className="p-2 bg-sky-50 hover:bg-sky-100 border border-sky-600/40 text-sky-700 rounded-xl transition cursor-pointer shrink-0"
                                          title="കലണ്ടർ തുറക്കുക (Open Calendar)"
                                        >
                                          <Calendar className="w-4 h-4 text-sky-700" />
                                        </button>
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] font-mono pl-9 pr-1 gap-1.5">
                                      {editingDateKey === `${activeClassKey}_${dayIdx}` ? (
                                        <div className="flex items-center gap-1 flex-1 min-w-0">
                                          <input
                                            type="text"
                                            value={editingDateText}
                                            onChange={(e) => setEditingDateText(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter") {
                                                e.preventDefault();
                                                handleUpdateBoardClassSubject(activeClassKey, dayIdx, "dateStr", editingDateText.trim());
                                                setEditingDateKey(null);
                                              } else if (e.key === "Escape") {
                                                setEditingDateKey(null);
                                              }
                                            }}
                                            placeholder="ഉദാ: 18-07-2026 (Sat) / Day 1"
                                            className="flex-1 min-w-0 px-2 py-0.5 text-[11px] bg-white border border-sky-400 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-sky-500"
                                            autoFocus
                                          />
                                          <button
                                            type="button"
                                            onClick={() => {
                                              handleUpdateBoardClassSubject(activeClassKey, dayIdx, "dateStr", editingDateText.trim());
                                              setEditingDateKey(null);
                                            }}
                                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700 cursor-pointer shrink-0"
                                          >
                                            ✓
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setEditingDateKey(null)}
                                            className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold hover:bg-slate-300 cursor-pointer shrink-0"
                                          >
                                            ✕
                                          </button>
                                        </div>
                                      ) : (
                                        <>
                                          <span className="text-emerald-700 font-semibold truncate flex items-center gap-1">
                                            <Calendar className="w-3 h-3 text-emerald-700 inline shrink-0" />
                                            <span>{entry.dateStr ? formatDateWithDay(entry.dateStr) : `Day ${entry.dayNum || dayIdx + 1}`}</span>
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingDateKey(`${activeClassKey}_${dayIdx}`);
                                              setEditingDateText(entry.dateStr || `Day ${dayIdx + 1}`);
                                            }}
                                            className="text-slate-500 hover:text-sky-700 text-3xs underline ml-2 shrink-0 cursor-pointer"
                                            title="കസ്റ്റം ടെക്സ്റ്റ് ആയി മാറ്റുക"
                                          >
                                            ✏️ Text
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {/* SUBJECT DROPDOWN & CUSTOM INPUT COLUMN */}
                                  <div className="sm:col-span-4 space-y-1">
                                    <div className="flex items-center gap-1.5">
                                      {(() => {
                                        const classSubjects = masterDir[activeClassKey] || [];
                                        const hasOptionMatch = classSubjects.some(
                                          s => entry.subject === s.nameMl || entry.subject === `${s.nameMl} (${s.nameEn})`
                                        );
                                        const isCustomMode = !!customEditingDays[`${activeClassKey}_${dayIdx}`];
                                        return (
                                          <>
                                            <select
                                              value={isCustomMode ? "__custom__" : (entry.subject || "")}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                if (val === "__custom__") {
                                                  setCustomEditingDays(prev => ({ ...prev, [`${activeClassKey}_${dayIdx}`]: true }));
                                                } else {
                                                  setCustomEditingDays(prev => ({ ...prev, [`${activeClassKey}_${dayIdx}`]: false }));
                                                  handleUpdateBoardClassSubject(activeClassKey, dayIdx, "subject", val);
                                                }
                                              }}
                                              className="w-full bg-white border border-slate-200 p-2 rounded-xl text-slate-900 font-extrabold outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer text-xs"
                                            >
                                              <option value="">-- {activeClassKey} ലെ വിഷയം തിരഞ്ഞെടുക്കുക (Select Subject) --</option>
                                              {!hasOptionMatch && entry.subject && (
                                                <option value={entry.subject}>📌 {entry.subject}</option>
                                              )}
                                              {classSubjects.length === 0 ? (
                                                <option value="" disabled>⚠️ ഈ ക്ലാസിൽ വിഷയങ്ങൾ ചേർത്തിട്ടില്ല (Add in Subject Directory)</option>
                                              ) : (
                                                classSubjects.map((s) => (
                                                  <option key={s.id} value={s.nameMl}>
                                                    {s.nameMl} ({s.nameEn})
                                                  </option>
                                                ))
                                              )}
                                              <option value="__custom__">✏️ Custom / മറ്റൊരു വിഷയം ടൈപ്പ് ചെയ്യുക...</option>
                                            </select>

                                            <button
                                              type="button"
                                              title="Type custom subject"
                                              onClick={() => setCustomEditingDays(prev => ({
                                                ...prev,
                                                [`${activeClassKey}_${dayIdx}`]: !prev[`${activeClassKey}_${dayIdx}`]
                                              }))}
                                              className={`p-2 rounded-xl border text-xs shrink-0 transition cursor-pointer ${
                                                isCustomMode
                                                  ? "bg-sky-600 text-white border-sky-500 shadow-xs"
                                                  : "bg-slate-100 text-slate-500 border-slate-200 hover:text-slate-900"
                                              }`}
                                            >
                                              ✏️
                                            </button>
                                          </>
                                        );
                                      })()}
                                    </div>

                                    {customEditingDays[`${activeClassKey}_${dayIdx}`] && (
                                      <input
                                        type="text"
                                        placeholder="Type custom subject name (ഉദാ: പ്രത്യേക ഫിഖ്ഹ് പരീക്ഷ)"
                                        value={entry.subject || ""}
                                        onChange={(e) => handleUpdateBoardClassSubject(activeClassKey, dayIdx, "subject", e.target.value)}
                                        className="w-full bg-slate-50 border border-sky-200 p-2 rounded-xl text-sky-800 font-bold outline-none focus:ring-1 focus:ring-sky-400 text-xs animate-in fade-in"
                                      />
                                    )}
                                  </div>

                                  {/* TIMING COLUMN */}
                                  <div className="sm:col-span-2">
                                    <input
                                      type="text"
                                      placeholder="Timing (07:30 - 09:30 AM)"
                                      value={entry.timeStr || ""}
                                      onChange={(e) => handleUpdateBoardClassSubject(activeClassKey, dayIdx, "timeStr", e.target.value)}
                                      className="w-full bg-white border border-slate-200 p-2 rounded-xl text-slate-600 font-mono outline-none focus:ring-1 focus:ring-sky-500 text-xs"
                                    />
                                  </div>

                                  {/* MOVE UP / MOVE DOWN / SWAP / DELETE CONTROLS COLUMN */}
                                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-1.5 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-200">
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={dayIdx === 0}
                                        onClick={() => handleMoveDayInClass(activeClassKey, dayIdx, "up")}
                                        className="px-2.5 py-2 bg-white hover:bg-purple-50 text-purple-700 hover:text-slate-900 border border-slate-200 hover:border-purple-200 rounded-xl transition cursor-pointer disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1 font-bold text-2xs"
                                        title="ബോക്സ് മുകളിലേക്ക് നീക്കുക (Move Box Up)"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                        <span className="sm:hidden">മുകളിലേക്ക്</span>
                                      </button>

                                      <button
                                        type="button"
                                        disabled={dayIdx === totalDaysCount - 1}
                                        onClick={() => handleMoveDayInClass(activeClassKey, dayIdx, "down")}
                                        className="px-2.5 py-2 bg-white hover:bg-purple-50 text-purple-700 hover:text-slate-900 border border-slate-200 hover:border-purple-200 rounded-xl transition cursor-pointer disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1 font-bold text-2xs"
                                        title="ബോക്സ് താഴേക്ക് നീക്കുക (Move Box Down)"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                        <span className="sm:hidden">താഴേക്ക്</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (swappingDayIndex === null) {
                                            setSwappingDayIndex(dayIdx);
                                          } else if (swappingDayIndex === dayIdx) {
                                            setSwappingDayIndex(null);
                                          } else {
                                            handleSwapDaysInClass(activeClassKey, swappingDayIndex, dayIdx);
                                          }
                                        }}
                                        className={`px-2 py-2 rounded-xl border transition cursor-pointer flex items-center gap-1 font-bold text-2xs ${
                                          isSelectedForSwap
                                            ? "bg-indigo-600 text-white border-indigo-400 shadow-sm"
                                            : isSwapTarget
                                            ? "bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-400 animate-pulse"
                                            : "bg-white hover:bg-indigo-50 text-indigo-700 border-slate-200 hover:border-indigo-200"
                                        }`}
                                        title={
                                          isSelectedForSwap
                                            ? "റദ്ദാക്കാൻ ക്ലിക്ക് ചെയ്യുക (Cancel Swap)"
                                            : isSwapTarget
                                            ? `Day ${swappingDayIndex + 1}-ഉം Day ${dayIdx + 1}-ഉം പരസ്പരം മാറ്റുക`
                                            : "മറ്റൊരു ദിവസവുമായി പരസ്പരം മാറ്റുക (Swap Box)"
                                        }
                                      >
                                        <ArrowUpDown className="w-3.5 h-3.5" />
                                        <span className="sm:hidden">
                                          {isSelectedForSwap ? "തിരഞ്ഞെടുത്തു" : isSwapTarget ? "ഇവിടേക്ക് മാറ്റുക" : "Swap"}
                                        </span>
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleRemoveDayFromClass(activeClassKey, dayIdx)}
                                      className="px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 hover:text-slate-900 border border-red-200 hover:border-red-400 rounded-xl transition cursor-pointer flex items-center gap-1 font-bold text-2xs"
                                      title="ഈ ബോക്സ് ഒഴിവാക്കുക (Delete Box)"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span className="sm:hidden">Delete</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            });
                          })()}

                          <button
                            type="button"
                            onClick={() => handleAddDayToClass(activeClassKey)}
                            className="w-full py-2.5 bg-slate-50 hover:bg-white border border-dashed border-slate-200 hover:border-sky-500 text-sky-700 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>+ Add Next Exam Day to {activeClassKey}</span>
                          </button>

                          {/* DEDICATED SAVE & PUBLISH BUTTON FOR CURRENT CLASS & BOARD */}
                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
                            <div>
                              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                                <span>{activeClassKey} ടൈംടേബിൾ മാറ്റങ്ങൾ ക്ലൗഡിൽ സേവ് ചെയ്യുക</span>
                              </div>
                              <p className="text-[11px] text-slate-500">
                                സേവ് ചെയ്യുമ്പോൾ എല്ലാ മദ്റസകളിലെയും യൂസർമാർക്ക് ഈ വിവരങ്ങൾ ക്ലൗഡിൽ നിന്ന് നേരിട്ട് ലഭ്യമാകും
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={handleSaveBoardTimetable}
                              disabled={isSavingTimetable}
                              className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <Save className="w-4 h-4" />
                              <span>{isSavingTimetable ? "സേവ് ചെയ്യുന്നു..." : "💾 ബോർഡ് ടൈംടേബിൾ ക്ലൗഡിൽ സേവ് ചെയ്യുക"}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
                <ResetTimetableSection />
              </div>
            )}

            {/* VIEW 2: MASTER CLASS-WISE SUBJECT DIRECTORY SUB-TAB */}
            {timetableSubTab === "directory" && (
              <div className="space-y-6">
                {/* DIRECTORY HEADER & CONTROLS */}
                <div className="bg-white border border-purple-200 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md text-3xs font-mono font-bold bg-purple-50 text-purple-700 border border-purple-200">
                        SAMASTHA SKJMCC / SKIMVB SYLLABUS DIRECTORY
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Class-Specific Filter Engine
                      </span>
                    </div>
                    <h3 className="font-black text-xl text-slate-900 pt-1 flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-purple-700" />
                      <span>ക്ലാസ് തിരിച്ചുള്ള ഔദ്യോഗിക സിലബസ് ഡയറക്ടറി</span>
                    </h3>
                    <p className="text-xs text-slate-600 max-w-2xl">
                      ഓരോ ക്ലാസിനും ബാധകമായ വിഷയങ്ങൾ കൃത്യമായി ഇവിടെ ക്രമീകരിച്ചിരിക്കുന്നു. ഇവിടെ നൽകിയിട്ടുള്ള വിഷയങ്ങൾ മാത്രമേ ടൈംടേബിൾ തയ്യാറാക്കുമ്പോൾ അതത് ക്ലാസിന്റെ ഡ്രോപ്പ് ഡൗണിൽ കാണിക്കുകയുള്ളൂ.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    <button
                      type="button"
                      onClick={handleSaveDirectoryToCloud}
                      disabled={isSavingDirectory}
                      className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="സിലബസ് മാറ്റങ്ങൾ ക്ലൗഡിലും സെർവറിലും സ്ഥിരമായി സേവ് ചെയ്യുക"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSavingDirectory ? "സേവ് ചെയ്യുന്നു..." : "💾 ക്ലൗഡിലേക്ക് സേവ് ചെയ്യുക (Save to Cloud)"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCategoryManagerOpen(true)}
                      className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>വിഭാഗങ്ങൾ (Categories: {subjectCategories.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAddingSubjectToDir(true)}
                      className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ {dirSelectedClass} ലേക്ക് വിഷയം ചേർക്കുക</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetDirectoryToDefault}
                      title="Reset syllabus to official Samastha curriculum"
                      className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 font-semibold rounded-xl text-xs border border-slate-200 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>റീസെറ്റ് (Reset Defaults)</span>
                    </button>
                  </div>
                </div>

                {/* ADD SUBJECT MODAL (MOBILE BOTTOM-SHEET -> LAPTOP 2-COL ZERO SCROLL) */}
                {isAddingSubjectToDir && (
                  <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in">
                    <div className="bg-white border border-purple-200 rounded-t-3xl sm:rounded-3xl max-w-4xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 shrink-0">
                        <h4 className="font-extrabold text-sm sm:text-base text-purple-800 flex items-center gap-2">
                          <Plus className="w-4 h-4 text-purple-700" />
                          <span>{dirSelectedClass} സിലബസിലേക്ക് പുതിയ വിഷയം ചേർക്കുക</span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => setIsAddingSubjectToDir(false)}
                          className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-slate-600 font-bold mb-1">
                              വിഷയത്തിന്റെ പേര് (മലയാളം - Required):
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="ഉദാ: ദുറൂസുൽ ഇഹ്സാൻ / ഫിഖ്ഹ്"
                              value={dirNewSubjectForm.nameMl}
                              onChange={(e) => setDirNewSubjectForm({ ...dirNewSubjectForm, nameMl: e.target.value })}
                              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-600 font-bold mb-1">
                              ഇംഗ്ലീഷ് നാമം (English Name):
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. Duroos-ul-Ihsan / Fiqh"
                              value={dirNewSubjectForm.nameEn}
                              onChange={(e) => setDirNewSubjectForm({ ...dirNewSubjectForm, nameEn: e.target.value })}
                              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-600 font-bold mb-1">
                              വിഭാഗം (Subject Category):
                            </label>
                            <select
                              value={dirNewSubjectForm.category}
                              onChange={(e) => setDirNewSubjectForm({ ...dirNewSubjectForm, category: e.target.value })}
                              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
                            >
                              {subjectCategories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.nameMl} ({cat.nameEn})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <TermBlueprintEditor
                          subjectNameMl={dirNewSubjectForm.nameMl}
                          termBlueprints={dirNewSubjectForm.termBlueprints}
                          onChange={(nextBp) =>
                            setDirNewSubjectForm({ ...dirNewSubjectForm, termBlueprints: nextBp })
                          }
                        />
                      </div>

                      <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                        <button
                          type="button"
                          onClick={() => setIsAddingSubjectToDir(false)}
                          className="min-h-[42px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
                        >
                          റദ്ദാക്കുക
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddSubjectToDirectory(dirSelectedClass)}
                          className="min-h-[42px] px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          <span>സിലബസിൽ ചേർക്കുക ({dirSelectedClass})</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* CLASS TABS */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-600 uppercase tracking-wider">
                      ക്ലാസ് തിരഞ്ഞെടുക്കുക (Select Class):
                    </span>
                    <span className="text-xs text-purple-700 font-bold bg-purple-50 border border-purple-200 px-3 py-1 rounded-full">
                      {dirSelectedClass} : {(masterDir[dirSelectedClass] || []).length} വിഷയങ്ങൾ
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((clsKey) => {
                      const count = (masterDir[clsKey] || []).length;
                      const isActive = dirSelectedClass === clsKey;
                      return (
                        <button
                          key={clsKey}
                          type="button"
                          onClick={() => setDirSelectedClass(clsKey)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                            isActive
                              ? "bg-purple-600 text-white shadow-md shadow-purple-900/40"
                              : "bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 border border-slate-200"
                          }`}
                        >
                          <span>{clsKey}</span>
                          <span className={`px-1.5 py-0.2 rounded-full text-3xs font-mono font-black ${
                            isActive ? "bg-purple-50 text-purple-800" : "bg-white text-slate-500"
                          }`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* SUBJECTS LIST FOR SELECTED CLASS */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                        <span>{dirSelectedClass} ലെ സിലബസ് വിഷയങ്ങൾ (Official Curriculum)</span>
                      </h4>
                      <p className="text-xs text-slate-500 pt-0.5">
                        {dirSelectedClass} ന്റെ പരീക്ഷാ ടൈംടേബിളിൽ താഴെ പറയുന്ന വിഷയങ്ങൾ മാത്രമേ തിരഞ്ഞെടുക്കാൻ ലഭ്യമാകൂ:
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAddingSubjectToDir(true)}
                      className="px-3.5 py-1.5 bg-purple-50 hover:bg-purple-600/40 text-purple-700 border border-purple-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>വിഷയം ചേർക്കുക</span>
                    </button>
                  </div>

                  {(!masterDir[dirSelectedClass] || masterDir[dirSelectedClass].length === 0) ? (
                    <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                      <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="text-xs text-slate-500">{dirSelectedClass} ലേക്ക് വിഷയങ്ങൾ ഒന്നും ചേർത്തിട്ടില്ല.</p>
                      <button
                        type="button"
                        onClick={() => setIsAddingSubjectToDir(true)}
                        className="px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold transition"
                      >
                        + ആദ്യ വിഷയം ചേർക്കുക
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Interactive Category Filter Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 pb-1">
                        <button
                          type="button"
                          onClick={() => setDirCategoryFilter("all")}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                            dirCategoryFilter === "all"
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          എല്ലാം ({(masterDir[dirSelectedClass] || []).length})
                        </button>
                        {subjectCategories.map((cat) => {
                          const catCount = (masterDir[dirSelectedClass] || []).filter(
                            (s) => s.category === cat.id
                          ).length;
                          if (catCount === 0 && dirCategoryFilter !== cat.id) return null;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setDirCategoryFilter(cat.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                dirCategoryFilter === cat.id
                                  ? "bg-purple-600 text-white"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {cat.nameMl} ({catCount})
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {(masterDir[dirSelectedClass] || [])
                        .filter((subject) => dirCategoryFilter === "all" || subject.category === dirCategoryFilter)
                        .map((subject, idx) => {
                        const matchedCat = subjectCategories.find((c) => c.id === subject.category);
                        const catLabel = matchedCat?.nameMl || subject.category || "ജനറൽ";
                        const bpSummaryParts: string[] = [];
                        if (subject.termBlueprints) {
                          const def = subject.termBlueprints.default;
                          if (def) {
                            bpSummaryParts.push(
                              def.components.length > 1
                                ? `ഡിഫോൾട്ട്: ${def.components.map((c) => `${c.labelMl} ${c.max}`).join("+")}`
                                : `ഡിഫോൾട്ട്: ${def.maxMark}`
                            );
                          }
                          (["quarterly", "half_yearly", "annual", "model"] as TermBlueprintKey[]).forEach((tk) => {
                            const tb = subject.termBlueprints?.[tk];
                            if (tb) {
                              const tShort = tk === "quarterly" ? "Qtr" : tk === "half_yearly" ? "Half" : tk === "annual" ? "Ann" : "Mod";
                              bpSummaryParts.push(
                                tb.components.length > 1
                                  ? `${tShort}: ${tb.components.map((c) => `${c.labelMl} ${c.max}`).join("+")}`
                                  : `${tShort}: ${tb.maxMark}`
                              );
                            }
                          });
                        } else if (subject.markSplit?.enabled) {
                          bpSummaryParts.push(
                            `${subject.markSplit.mainLabelMl} ${subject.markSplit.mainMax}+${subject.markSplit.subLabelMl} ${subject.markSplit.subMax}`
                          );
                        }

                        return (
                          <div
                            key={subject.id || idx}
                            className="bg-slate-50 border border-slate-200 hover:border-purple-200 p-4 rounded-2xl flex flex-col justify-between transition gap-2.5 shadow-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-6 h-6 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 font-mono text-3xs font-black flex items-center justify-center shrink-0 tabular-nums">
                                  #{subject.defaultOrder || idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <h5 className="text-sm font-extrabold text-slate-900 leading-tight truncate">
                                    {subject.nameMl}
                                  </h5>
                                  <p className="text-[11px] text-slate-500 font-medium truncate">
                                    {subject.nameEn}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveSubjectInDirectory(dirSelectedClass, idx, "up")}
                                  title="മുകളിലേക്ക് നീക്കുക (Move Up - Day Order)"
                                  className="p-1.5 text-purple-700 hover:text-slate-900 bg-white hover:bg-purple-100 border border-slate-200 hover:border-purple-200 rounded-lg transition cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === (masterDir[dirSelectedClass] || []).length - 1}
                                  onClick={() => handleMoveSubjectInDirectory(dirSelectedClass, idx, "down")}
                                  title="താഴേക്ക് നീക്കുക (Move Down - Day Order)"
                                  className="p-1.5 text-purple-700 hover:text-slate-900 bg-white hover:bg-purple-100 border border-slate-200 hover:border-purple-200 rounded-lg transition cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSubject({ classKey: dirSelectedClass, subject: { ...subject } })}
                                  title={`${dirSelectedClass}-ലെ "${subject.nameMl}" വിഷയം എഡിറ്റ് ചെയ്യുക`}
                                  className="p-1.5 text-slate-500 hover:text-sky-700 hover:bg-sky-50 border border-transparent hover:border-sky-200 rounded-lg transition cursor-pointer"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSubjectFromDirectory(dirSelectedClass, subject.id)}
                                  title="ഈ ബോക്സ് ഒഴിവാക്കുക (Delete Subject Box)"
                                  className="p-1.5 text-red-700 hover:text-slate-900 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-600 tabular-nums">
                              <span className="font-semibold text-slate-700">
                                വിഭാഗം · {catLabel}
                              </span>
                              <span className="text-[10px] font-mono text-emerald-700 font-bold truncate max-w-full">
                                {bpSummaryParts.length > 0 ? bpSummaryParts.join(" · ") : "ഡിഫോൾട്ട്: 50"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    </div>
                  )}

                  {/* INFO BOX */}
                  <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-600 flex items-start gap-2.5">
                    <span className="text-base">💡</span>
                    <p className="leading-relaxed text-[11px] text-slate-500">
                      <strong className="text-slate-800">സൂചന:</strong> ഇവിടെ കോൺഫിഗർ ചെയ്യുന്ന വിഷയങ്ങളാണ് സൂപ്പർ അഡ്മിൻ ബോർഡ് ടൈംടേബിളിലും മദ്റസ ടൈംടേബിൾ എഡിറ്ററിലും അതത് ക്ലാസിൻ്റെ ഡ്രോപ്പ് ഡൗണിൽ ലഭ്യമാവുക. കൂടുതൽ വിഷയങ്ങൾ ആവശ്യമുണ്ടെങ്കിൽ മുകളിലെ <em>+ വിഷയം ചേർക്കുക</em> ക്ലിക്ക് ചെയ്യുക.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 3: HIFZ SYLLABUS EDITOR SUB-TAB */}
            {timetableSubTab === "hifz_syllabus" && (
              <SuperAdminHifzEditor onShowToast={(msg, type) => showAdminToast(msg, type)} />
            )}
          </div>
        )}

        {/* TAB 2: USER DIRECTORY & WHATSAPP MARKETING CRM */}
        {activeTab === "madrasas" && (
          <div className="space-y-6">
            
            {/* DIRECTORY HEADER & TOP ACTIONS */}
            <div className="bg-white border border-purple-200 rounded-3xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200 font-mono">
                    Madrasa License Directory
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Cloud Sync Active
                  </span>
                </div>
                <h3 className="font-black text-xl text-slate-900 tracking-tight flex items-center gap-2">
                  🛡️ മദ്റസ ലൈസൻസുകൾ & ഡയറക്ടറി (Madrasa Licenses)
                </h3>
                <p className="text-xs text-slate-500 max-w-2xl">
                  രജിസ്റ്റർ ചെയ്ത മദ്റസകളുടെ ലിസ്റ്റും ലൈസൻസ് സ്റ്റാറ്റസും പരിശോധിച്ച് 1-Year ആക്റ്റിവേഷൻ നൽകാം.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopyAllPhones(filteredCrmUsersList)}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-emerald-950/40 cursor-pointer"
                  title="Copy all phone numbers"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy All WhatsApp Nos ({filteredCrmUsersList.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExportCrmCsv(filteredCrmUsersList)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer"
                  title="Download CSV spreadsheet of all madrasas"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={fetchAdminData}
                  className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl border border-slate-200 transition cursor-pointer"
                  title="Refresh Data"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* FEEDBACK TOAST FOR COPIED PHONE NUMBERS */}
            {copyFeedback && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-2xl flex items-center gap-2 shadow-lg animate-in fade-in">
                <CheckCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="font-semibold">{copyFeedback}</span>
              </div>
            )}

            {/* LICENSE STATS ROW */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Total Madrasas</span>
                  <Users className="w-4 h-4 text-purple-700" />
                </div>
                <div className="text-2xl font-black text-slate-900 font-mono">{allUnifiedCrmUsers.length}</div>
                <span className="text-[10px] text-purple-700">Registered in directory</span>
              </div>

              <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Active Today</span>
                  <Clock className="w-4 h-4 text-emerald-700" />
                </div>
                <div className="text-2xl font-black text-emerald-700 font-mono">
                  {allUnifiedCrmUsers.filter(u => {
                    if (!u.lastActiveAt) return false;
                    return new Date(u.lastActiveAt).toDateString() === new Date().toDateString();
                  }).length}
                </div>
                <span className="text-[10px] text-emerald-700">Engaged within 24 hours</span>
              </div>

              <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Total Students Enrolled</span>
                  <UserCheck className="w-4 h-4 text-sky-700" />
                </div>
                <div className="text-2xl font-black text-sky-700 font-mono">
                  {allUnifiedCrmUsers.reduce((sum, u) => sum + (u.studentCount || 0), 0)}
                </div>
                <span className="text-[10px] text-sky-700">Across all institutions</span>
              </div>

              <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-1">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Paid Licenses</span>
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                </div>
                <div className="text-2xl font-black text-amber-700 font-mono">
                  {allUnifiedCrmUsers.filter(u => {
                    const lic = getMadrasaLicense(u, licensesMap);
                    return lic && lic.status === "paid" && (!lic.expiresAt || new Date(lic.expiresAt) > new Date());
                  }).length}
                </div>
                <span className="text-[10px] text-amber-700">Active Print Passes</span>
              </div>
            </div>

            {/* DIRECT USER ACTIVATION BY PHONE / EMAIL (NO REQUEST NEEDED) */}
            <div className="bg-white border-2 border-emerald-200 rounded-3xl p-5 shadow-xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-lg">
                    ⚡
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                      <span>നേരിട്ടുള്ള ലൈസൻസ് ആക്റ്റിവേഷൻ (Direct User Activation)</span>
                      <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-3xs font-mono px-2 py-0.5 rounded-full font-bold uppercase">
                        No Request Needed
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      യൂസർ മെസ്സേജ് അയക്കാതെ തന്നെ, ലോഗിൻ ചെയ്ത ഫോൺ നമ്പറോ ഇമെയിലോ നൽകി അഡ്മിന് തത്സമയം പ്രിന്റിംഗ് ആക്സസ് അൺലോക്ക് ചെയ്യാം.
                    </p>
                  </div>
                </div>
              </div>

              {directFeedback && (
                <div className={`p-3 rounded-xl text-xs font-bold ${directFeedback.startsWith("✅") ? "bg-emerald-50 border border-emerald-200 text-emerald-800" : "bg-red-50 border border-red-200 text-red-800"}`}>
                  {directFeedback}
                </div>
              )}

              <form onSubmit={handleDirectActivateByAdmin} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    required
                    placeholder="WhatsApp Phone Number or Login Email (e.g. 9847012345 or usthad@gmail.com)"
                    value={directInput}
                    onChange={(e) => setDirectInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-400 font-mono"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Madrasa Name (Optional)"
                    value={directMadrasaName}
                    onChange={(e) => setDirectMadrasaName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={isDirectActivating}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/40 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-800" />
                    <span>{isDirectActivating ? "Activating..." : "⚡ Activate 1-Year"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* SEARCH & FILTERS BAR */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5">
              {/* SEARCH INPUT */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search by Madrasa Name, WhatsApp Phone, Reg No, or Place..."
                  value={crmSearchQuery}
                  onChange={(e) => setCrmSearchQuery(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
                {crmSearchQuery && (
                  <button
                    onClick={() => setCrmSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* FILTER CHIPS */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCrmFilter("all")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "all"
                      ? "bg-purple-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  All Users ({allUnifiedCrmUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCrmFilter("paid")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "paid"
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  💳 Paid Licenses
                </button>
                <button
                  type="button"
                  onClick={() => setCrmFilter("trial")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "trial"
                      ? "bg-amber-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  ⏳ Free Trial
                </button>
                <button
                  type="button"
                  onClick={() => setCrmFilter("expired")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "expired"
                      ? "bg-rose-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  🔴 Expired
                </button>
                <button
                  type="button"
                  onClick={() => setCrmFilter("today")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "today"
                      ? "bg-teal-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  🟢 Active Today
                </button>
                <button
                  type="button"
                  onClick={() => setCrmFilter("week")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "week"
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  🟡 Active This Week
                </button>
                <button
                  type="button"
                  onClick={() => setCrmFilter("large")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    crmFilter === "large"
                      ? "bg-sky-600 text-white"
                      : "bg-white text-slate-500 hover:text-slate-900"
                  }`}
                >
                  🎓 Large (&gt;50 Students)
                </button>
              </div>
            </div>

            {/* USERS LIST / CARDS */}
            {filteredCrmUsersList.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-3">
                <Users className="w-12 h-12 text-slate-600 mx-auto" />
                <h4 className="font-bold text-slate-900 text-base">No Madrasa Users Found</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {crmSearchQuery 
                    ? `No users matched "${crmSearchQuery}". Try clearing search filters.`
                    : "Users will automatically be recorded here in real-time as they create seating arrangements or backup workspaces."}
                </p>
                {crmSearchQuery && (
                  <button
                    onClick={() => { setCrmSearchQuery(""); setCrmFilter("all"); }}
                    className="px-4 py-2 bg-purple-600 text-white text-xs font-bold rounded-xl"
                  >
                    Clear Search Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCrmUsersList.map((user) => {
                  const cleanPhone = (user.phone || "").replace(/[^0-9]/g, "");
                  const hasValidPhone = cleanPhone.length >= 10;
                  const waPhone = hasValidPhone ? (cleanPhone.startsWith("91") ? cleanPhone : `91${cleanPhone.slice(-10)}`) : "";
                  const marketingMsg = getMarketingMessage(user.name);
                  const waUrl = hasValidPhone 
                    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(marketingMsg)}`
                    : "#";

                  return (
                    <div 
                      key={user.id} 
                      className="bg-white border border-slate-200 hover:border-purple-200 p-5 rounded-3xl space-y-3.5 shadow-lg transition-all duration-200 group flex flex-col justify-between min-w-0"
                    >
                      {/* TOP BADGES */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-purple-700 font-bold bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                            {user.regNo || "REG-2026"}
                          </span>
                          
                          {/* LAST ACTIVE TIMESTAMP BADGE */}
                          <span 
                            className="text-[10px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200 flex items-center gap-1 shrink-0"
                            title={`Full timestamp: ${user.lastActiveAt || 'Unknown'}`}
                          >
                            {formatRelativeTime(user.lastActiveAt)}
                          </span>
                        </div>

                        {/* NAME & CONTACT DETAILS */}
                        <div>
                          <h4 className="font-extrabold text-base text-slate-900 leading-snug group-hover:text-purple-700 transition-colors">
                            {user.name || "Unnamed Madrasa"}
                          </h4>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                            <span>{user.place || "Kerala"}</span>
                            {user.phone && (
                              <>
                                <span>•</span>
                                <span className="font-mono text-slate-600 font-bold">{user.phone}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* ENGAGEMENT DETAILS & ACTION */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                            <span className="text-slate-500 text-[11px]">Students:</span>
                            <span className="font-mono font-black text-emerald-700">
                              {user.studentCount || 0}
                            </span>
                          </div>

                          <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                            <span className="text-slate-500 text-[11px]">Halls:</span>
                            <span className="font-mono font-black text-sky-700">
                              {user.hallCount || 0}
                            </span>
                          </div>
                        </div>

                        {/* LAST ACTION TAKEN BADGE */}
                        <div className="text-[10px] text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-200 flex items-center justify-between">
                          <span className="truncate">Last Action: <strong className="text-slate-600">{user.lastAction || "Active in software"}</strong></span>
                          <span className="text-[9px] uppercase px-1.5 py-0.2 bg-purple-50 text-purple-700 rounded font-mono shrink-0 ml-1">
                            {user.source || "Web"}
                          </span>
                        </div>

                        {/* LICENSE STATUS PILL */}
                        {(() => {
                          const lic = getMadrasaLicense(user, licensesMap);
                          const isPaid = lic && lic.status === "paid";
                          const isExpired = lic && (lic.status === "expired" || (lic.expiresAt && new Date(lic.expiresAt) < new Date()));
                          
                          if (isExpired) {
                            return (
                              <div className="flex items-center justify-between p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                                <span className="font-bold flex items-center gap-1">
                                  <span>🔴 Expired License</span>
                                </span>
                                <span className="font-mono text-[10px]">
                                  {lic?.expiresAt ? new Date(lic.expiresAt).toLocaleDateString() : "Expired"}
                                </span>
                              </div>
                            );
                          }
                          if (isPaid) {
                            return (
                              <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px]">
                                <span className="font-bold flex items-center gap-1">
                                  <span>🟢 Paid ({lic.plan === "bundle" ? "All Apps" : lic.plan === "seating_only" ? "Seating" : lic.plan === "result_only" ? "Result" : "Tarbiyah"})</span>
                                  {lic.amountPaid ? <span className="font-mono text-slate-900 font-black bg-emerald-50 px-1.5 py-0.2 rounded">₹{lic.amountPaid}</span> : null}
                                </span>
                                <span className="font-mono text-[10px]">
                                  Till: {lic.expiresAt ? new Date(lic.expiresAt).toLocaleDateString() : `${lic.durationMonths || 12}M`}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <div className="flex items-center justify-between p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-[11px]">
                              <span className="font-bold">⏳ Free Experience (Trial)</span>
                              <span className="text-[10px] text-amber-700/80">Unpaid</span>
                            </div>
                          );
                        })()}
                      </div>

                      {/* ACTION BUTTONS */}
                      <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-slate-200">
                        {onImportMadrasaToWorkspace && (
                          <button
                            type="button"
                            onClick={() => {
                              onImportMadrasaToWorkspace({
                                ...user,
                                students: Array.isArray((user as any).students) ? (user as any).students : (Array.isArray((user as any).studentsData) ? (user as any).studentsData : [])
                              }, false);
                              onSwitchToUserMode();
                            }}
                            className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-xs transition cursor-pointer text-center flex items-center justify-center gap-1.5 shadow-md shadow-purple-950/40"
                            title="Open this user's data in the main workspace"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Workspace</span>
                          </button>
                        )}

                        {/* 1-CLICK QUICK TOGGLE LICENSE BUTTON */}
                        {(() => {
                          const key = user.id || user.regNo || user.name;
                          const lic = getMadrasaLicense(user, licensesMap);
                          const isPaid = lic && lic.status === "paid" && (!lic.expiresAt || new Date(lic.expiresAt) > new Date());

                          return (
                            <button
                              type="button"
                              onClick={() => handleQuickToggleLicense(user)}
                              className={`py-2 px-2.5 font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-md ${
                                isPaid 
                                  ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/40"
                                  : "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-950/40"
                              }`}
                              title={isPaid ? "Deactivate License" : "Directly Activate License"}
                            >
                              {isPaid ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-amber-800" />}
                              <span>{isPaid ? "Paid Active" : "⚡ Activate"}</span>
                            </button>
                          );
                        })()}

                        {/* LICENSE BUTTON */}
                        <button
                          type="button"
                          onClick={() => handleOpenLicenseModal(user)}
                          className="py-2 px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-md shadow-indigo-950/40"
                          title="Manage Dynamic License, Paid Status & Expiry"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>License</span>
                        </button>

                        {/* PERMANENT DELETE USER & DATA */}
                        <button
                          type="button"
                          onClick={() => handlePermanentDeleteUser(user)}
                          className="py-2 px-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-md shadow-rose-950/40"
                          title="Permanently Delete User & Database Records"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        {/* 1-CLICK WHATSAPP MARKETING BUTTON */}
                        {hasValidPhone ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-emerald-950/40 cursor-pointer"
                            title="Open WhatsApp Chat with Pre-filled Marketing Message"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="px-3 py-2 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold cursor-not-allowed flex items-center gap-1"
                            title="No valid phone number available"
                          >
                            <MessageCircle className="w-4 h-4 text-slate-600" />
                            <span>No Phone</span>
                          </button>
                        )}

                        {/* EDIT BUTTON */}
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(user)}
                          className="p-2 text-slate-500 hover:text-amber-700 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                          title="Edit details"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* DYNAMIC LICENSE MANAGEMENT MODAL */}
            {selectedUserForLicense && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
                <div className="bg-white border border-purple-200 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 text-slate-900 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-base text-slate-900">
                          ലൈസൻസ് മാനേജ്മെന്റ് (License Control)
                        </h3>
                        <p className="text-xs text-slate-500 font-mono">
                          {selectedUserForLicense.name} ({selectedUserForLicense.regNo || "No RegNo"})
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedUserForLicense(null)}
                      className="text-slate-500 hover:text-slate-900 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {licenseFeedback && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs font-bold text-center">
                      {licenseFeedback}
                    </div>
                  )}

                  {/* 1. STATUS SELECTION */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600">
                      ലൈസൻസ് സ്റ്റാറ്റസ് (Status):
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setLicenseStatus("paid")}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer ${
                          licenseStatus === "paid"
                            ? "bg-emerald-600 border-emerald-400 text-white shadow-md shadow-emerald-950/50"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <span>🟢 Paid</span>
                        <span className="text-[10px] opacity-80">പെയ്ഡ് ആക്ടീവ്</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLicenseStatus("trial")}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer ${
                          licenseStatus === "trial"
                            ? "bg-amber-600 border-amber-400 text-white shadow-md shadow-amber-950/50"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <span>⏳ Free Trial</span>
                        <span className="text-[10px] opacity-80">ഫ്രീ അനുഭവം</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLicenseStatus("expired")}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer ${
                          licenseStatus === "expired"
                            ? "bg-rose-600 border-rose-400 text-white shadow-md shadow-rose-950/50"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <span>🔴 Expired</span>
                        <span className="text-[10px] opacity-80">കാലഹരണപ്പെട്ടത്</span>
                      </button>
                    </div>
                  </div>

                  {/* 2. PLAN SELECTION */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600">
                      പ്ലാൻ (Plan / Module):
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLicensePlan("bundle");
                          setLicenseAmountPaid(getLicensePlanAmount("bundle", licenseDurationMonths));
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          licensePlan === "bundle"
                            ? "bg-purple-50 border-purple-400 text-slate-900"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <div className="text-xs font-black text-purple-700">🌟 All Apps Bundle</div>
                        <div className="text-[10px] text-slate-500">
                          സീറ്റിംഗ് + റിസൾട്ട് + തർബിയ്യത്ത് (₹{adsConfigState?.pricingPlans?.vip_1y ?? 399})
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLicensePlan("seating_only");
                          setLicenseAmountPaid(getLicensePlanAmount("seating_only", licenseDurationMonths));
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          licensePlan === "seating_only"
                            ? "bg-emerald-50 border-emerald-400 text-slate-900"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <div className="text-xs font-black text-emerald-700">🪑 Seating Suite Only</div>
                        <div className="text-[10px] text-slate-500">
                          സീറ്റിംഗ് & ഹാൾടിക്കറ്റ് (₹{adsConfigState?.pricingPlans?.seating_3m ?? 99} / ₹{adsConfigState?.pricingPlans?.seating_1y ?? 199})
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLicensePlan("result_only");
                          setLicenseAmountPaid(getLicensePlanAmount("result_only", licenseDurationMonths));
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          licensePlan === "result_only"
                            ? "bg-purple-50 border-purple-400 text-slate-900"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <div className="text-xs font-black text-purple-700">📊 Result Suite Only</div>
                        <div className="text-[10px] text-slate-500">
                          പരീക്ഷാ ഫല മാനേജ്മെന്റ് (₹{adsConfigState?.pricingPlans?.result_3m ?? 99} / ₹{adsConfigState?.pricingPlans?.result_1y ?? 199})
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLicensePlan("tarbiyah_only");
                          setLicenseAmountPaid(getLicensePlanAmount("tarbiyah_only", licenseDurationMonths));
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          licensePlan === "tarbiyah_only"
                            ? "bg-teal-950/80 border-teal-400 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <div className="text-xs font-black text-teal-700">🤲 Tarbiyah Suite Only</div>
                        <div className="text-[10px] text-slate-500">
                          നിരന്തര മൂല്യനിർണ്ണയം (₹{adsConfigState?.pricingPlans?.tarbiyah_3m ?? 99} / ₹{adsConfigState?.pricingPlans?.tarbiyah_1y ?? 199})
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* 3. DYNAMIC DURATION & EXPIRY */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600">
                      കാലാവധി (Dynamic License Duration):
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "1 Month", months: 1 },
                        { label: "3 Months", months: 3 },
                        { label: "6 Months", months: 6 },
                        { label: "1 Year", months: 12 },
                      ].map((item) => (
                        <button
                          key={item.months}
                          type="button"
                          onClick={() => {
                            setLicenseDurationMonths(item.months);
                            setLicenseAmountPaid(getLicensePlanAmount(licensePlan, item.months));
                            const d = new Date();
                            d.setMonth(d.getMonth() + item.months);
                            setLicenseExpiresAt(d.toISOString().split("T")[0]);
                          }}
                          className={`p-2 rounded-xl border text-xs font-bold transition text-center cursor-pointer ${
                            licenseDurationMonths === item.months
                              ? "bg-indigo-600 border-indigo-400 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4. EXPIRY DATE & AMOUNT RECEIVED */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500">
                        കാലാവധി തിയ്യതി (Expiry Date):
                      </label>
                      <input
                        type="date"
                        value={licenseExpiresAt}
                        onChange={(e) => setLicenseExpiresAt(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-purple-500 font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500">
                        വാങ്ങിയ തുക (Amount Paid ₹):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={licenseAmountPaid}
                          onChange={(e) => setLicenseAmountPaid(Number(e.target.value))}
                          placeholder="e.g. 99, 199, 399"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2.5 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-purple-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 5. NOTES */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">
                      കുറിപ്പ് (SuperAdmin Notes / Payment Reference):
                    </label>
                    <input
                      type="text"
                      value={licenseNotes}
                      onChange={(e) => setLicenseNotes(e.target.value)}
                      placeholder="e.g. GPay received, Special concession for new madrasa, etc."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  {/* SAVE & CANCEL BUTTONS */}
                  <div className="pt-3 flex items-center gap-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setSelectedUserForLicense(null)}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      റദ്ദാക്കുക (Cancel)
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveLicense}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs transition shadow-lg shadow-emerald-950/40 cursor-pointer"
                    >
                      ലൈസൻസ് സേവ് ചെയ്യുക
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: SYSTEM & WHATSAPP / GPAY SETTINGS */}
        {activeTab === "system_settings" && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6">
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
                    <Settings className="w-5 h-5 text-emerald-700" />
                    <span>സിസ്റ്റം, വാട്സ്ആപ്പ് & പേയ്മെന്റ് ക്രമീകരണങ്ങൾ</span>
                  </h3>
                  <p className="text-xs text-slate-500 pt-0.5">
                    SuperAdmin-ന് സോഫ്റ്റ്‌വെയറിന്റെ വാട്സ്ആപ്പ് നമ്പർ, GPay UPI ID, പേര്, വില കാണിക്കണോ വേണ്ടയോ എന്നിവ ഇവിടെ നിന്ന് തത്സമയം മാറ്റാം.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onOpenAdminCleanup && (
                    <button
                      type="button"
                      onClick={onOpenAdminCleanup}
                      className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>ഡാറ്റാ ക്ലീനപ്പ് (Cleanup)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsAuditModalOpen(true)}
                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer"
                  >
                    <AlertCircle className="w-4 h-4" />
                    <span>ഡാറ്റാബേസ് പരിശോധിക്കുക (Audit)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveSystemConfig()}
                    disabled={isSavingSystemConfig}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingSystemConfig ? "സേവ് ചെയ്യുന്നു..." : "സേവ് ചെയ്യുക (Save Config)"}</span>
                  </button>
                </div>
              </div>

              {systemConfigFeedback && (
                <div className={`p-3 rounded-2xl font-bold text-xs flex items-center gap-2 border ${
                  systemConfigFeedback.startsWith("❌")
                    ? "bg-red-50 border-red-200 text-red-800"
                    : systemConfigFeedback.startsWith("⚠️")
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700"
                }`}>
                  {systemConfigFeedback.startsWith("❌") ? (
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                  ) : systemConfigFeedback.startsWith("⚠️") ? (
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                  <span>{systemConfigFeedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6">
                
                {/* CONTACT & APP IDENTITY */}
                <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
                  <h4 className="font-bold text-sm text-emerald-700 flex items-center gap-2">
                    <PhoneCall className="w-4 h-4" />
                    <span>Contact & Software Identity</span>
                  </h4>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1 text-[11px]">
                        Software Name (സോഫ്റ്റ്‌വെയർ പേര്):
                      </label>
                      <input
                        type="text"
                        value={systemConfig.appName}
                        onChange={(e) => setSystemConfig({ ...systemConfig, appName: e.target.value })}
                        className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-bold mb-1 text-[11px]">
                        Official Support & Order WhatsApp Number (വാട്സ്ആപ്പ് ചാറ്റ് & ഓർഡർ നമ്പർ):
                      </label>
                      <input
                        type="text"
                        value={systemConfig.adminWhatsApp}
                        onChange={(e) => setSystemConfig({ ...systemConfig, adminWhatsApp: e.target.value })}
                        className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-emerald-700 font-mono font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. 9876543210"
                      />
                      <p className="text-[10px] text-slate-500 mt-1">
                        ഹോം പേജിലെ 'വാട്സാപ്പിൽ ചാറ്റ് ചെയ്യുക' ബട്ടണിലും ഓർഡറുകളിലും ഈ നമ്പറിലേക്കാണ് ചാറ്റ് തുറക്കുക. (നമ്പർ പരസ്യമായി പേജിൽ കാണിക്കില്ല)
                      </p>
                    </div>

                    <div>
                      <label className="block text-slate-600 font-bold mb-1 text-[11px]">
                        Admin Calling Phone (വിളിക്കാനുള്ള നമ്പർ):
                      </label>
                      <input
                        type="text"
                        value={systemConfig.adminPhone}
                        onChange={(e) => setSystemConfig({ ...systemConfig, adminPhone: e.target.value })}
                        className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="9633465267"
                      />
                    </div>
                  </div>
                </div>

              </div>

              {/* SUPER ADMIN MANAGEMENT SECTION */}
              <div className="bg-slate-50 border border-purple-200 p-5 sm:p-6 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h4 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <span className="p-1.5 bg-purple-50 text-purple-700 rounded-lg border border-purple-200">
                        <Shield className="w-4 h-4" />
                      </span>
                      <span>🛡️ സൂപ്പർ അഡ്മിൻ മാനേജ്മെന്റ് (Super Admin Access Control)</span>
                    </h4>
                    <p className="text-xs text-slate-500 pt-0.5">
                      മറ്റ് സൂപ്പർ അഡ്മിൻമാരെ ആഡ് ചെയ്യാനും ഒഴിവാക്കാനും ഇവിടെ സാധിക്കും. (Add or remove authorized Super Admins)
                    </p>
                  </div>
                  <span className="text-[11px] bg-purple-50 text-purple-700 font-bold px-2.5 py-1 rounded-full border border-purple-200 self-start sm:self-center">
                    Authorized Admins
                  </span>
                </div>

                {/* FEEDBACK NOTICE */}
                {superAdminFeedback && (
                  <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-purple-800 font-bold text-xs">
                    {superAdminFeedback}
                  </div>
                )}

                {/* CURRENT ACTIVE SUPER ADMINS LIST */}
                <div className="space-y-2">
                  <label className="block text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                    നിലവിലെ സൂപ്പർ അഡ്മിൻമാർ (CURRENT SUPER ADMINS):
                  </label>

                  <div className="grid grid-cols-1 gap-2">
                    {(systemConfig.superAdmins && systemConfig.superAdmins.length > 0 
                      ? systemConfig.superAdmins 
                      : getSuperAdminList()
                    ).map((admin) => {
                      const isRoot = admin.isRoot || admin.email.toLowerCase() === "edavachalniyas@gmail.com";

                      return (
                        <div
                          key={admin.email}
                          className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              isRoot 
                                ? "bg-amber-50 text-amber-700 border border-amber-600/50" 
                                : "bg-purple-50 text-purple-700 border border-purple-200"
                            }`}>
                              {isRoot ? "👑" : "SA"}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-slate-900 truncate">{admin.name || admin.email}</span>
                                {isRoot ? (
                                  <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-bold border border-amber-600/40 shrink-0">
                                    പ്രൈമറി റൂട്ട് അഡ്മിൻ
                                  </span>
                                ) : (
                                  <span className="text-[10px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full font-bold border border-purple-200 shrink-0">
                                    സൂപ്പർ അഡ്മിൻ
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate">
                                {admin.email}
                              </div>
                            </div>
                          </div>

                          <div>
                            {isRoot ? (
                              <span className="text-[10px] text-slate-500 font-bold px-2 py-1 bg-slate-50 rounded-lg border border-slate-200">
                                സുരക്ഷിതം (Protected)
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRemoveSuperAdmin(admin.email)}
                                className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                <span>ഒഴിവാക്കുക (Remove)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* FORM TO ADD NEW SUPER ADMIN */}
                <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3 pt-3">
                  <h5 className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-purple-700" />
                    <span>പുതിയ സൂപ്പർ അഡ്മിനെ ചേർക്കുക (Add New Super Admin)</span>
                  </h5>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-slate-500 font-semibold mb-1 text-[11px]">
                        ഇമെയിൽ വിലാസം (Email Address) *:
                      </label>
                      <input
                        type="email"
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="newadmin@example.com"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 font-semibold mb-1 text-[11px]">
                        പേര് (Name / Title):
                      </label>
                      <input
                        type="text"
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="ഉദാ: മുജീബ് ഉസ്താദ് (Admin)"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleAddSuperAdmin}
                      disabled={isAddingSuperAdmin}
                      className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isAddingSuperAdmin ? "ചേർക്കുന്നു..." : "സൂപ്പർ അഡ്മിനായി ചേർക്കുക (+ Add Admin)"}</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* ACCOUNTS TEAM MANAGEMENT SECTION */}
              <div className="bg-slate-50 border border-emerald-200 p-5 sm:p-6 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h4 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <span className="p-1.5 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                        <Users className="w-4 h-4" />
                      </span>
                      <span>💳 അക്കൗണ്ട്സ് ടീം മാനേജ്മെന്റ് (Accounts Team & WhatsApp Payment Approval)</span>
                    </h4>
                    <p className="text-xs text-slate-500 pt-0.5">
                      യൂസർമാർ WhatsApp വഴി പണമടച്ച് അയക്കുമ്പോൾ വെരിഫൈ ചെയ്ത് ലൈസൻസ് ആക്ടിവേറ്റ് ചെയ്യാൻ അക്കൗണ്ട്സ് ടീം അംഗങ്ങളെ ഇവിടെ ചുമതലപ്പെടുത്താം.
                    </p>
                  </div>
                  <span className="text-[11px] bg-emerald-50 text-emerald-700 font-bold px-2.5 py-1 rounded-full border border-emerald-200 self-start sm:self-center">
                    {(systemConfig.accountsUsers && systemConfig.accountsUsers.length) || getAccountsUsersList().length} Accounts Staff
                  </span>
                </div>

                {/* ACCOUNTS FEEDBACK NOTICE */}
                {accountsFeedback && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold text-xs">
                    {accountsFeedback}
                  </div>
                )}

                {/* CURRENT ACTIVE ACCOUNTS USERS LIST */}
                <div className="space-y-2">
                  <label className="block text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                    നിലവിലെ അക്കൗണ്ട്സ് ടീം അംഗങ്ങൾ (CURRENT ACCOUNTS TEAM):
                  </label>

                  <div className="grid grid-cols-1 gap-2">
                    {(systemConfig.accountsUsers && systemConfig.accountsUsers.length > 0 
                      ? systemConfig.accountsUsers 
                      : getAccountsUsersList()
                    ).map((acc) => (
                      <div
                        key={acc.email}
                        className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-black text-xs shrink-0">
                            💳
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900 truncate">{acc.name || acc.email}</span>
                              <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold border border-emerald-200 shrink-0">
                                അക്കൗണ്ട്സ് ടീം
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 truncate flex items-center gap-2">
                              <span>{acc.email}</span>
                              {acc.phone && <span>• 📱 {acc.phone}</span>}
                            </div>
                          </div>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() => handleRemoveAccountsUser(acc.email)}
                            className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>ഒഴിവാക്കുക</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* FORM TO ADD NEW ACCOUNTS TEAM MEMBER */}
                <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3 pt-3">
                  <h5 className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-emerald-700" />
                    <span>പുതിയ അക്കൗണ്ട്സ് ടീം അംഗത്തെ ചേർക്കുക (Assign Accounts Staff)</span>
                  </h5>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block text-slate-500 font-semibold mb-1 text-[11px]">
                        ഇമെയിൽ വിലാസം (Email) *:
                      </label>
                      <input
                        type="email"
                        value={newAccountsEmail}
                        onChange={(e) => setNewAccountsEmail(e.target.value)}
                        placeholder="accounts@example.com"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 font-semibold mb-1 text-[11px]">
                        പേര് (Staff Name):
                      </label>
                      <input
                        type="text"
                        value={newAccountsName}
                        onChange={(e) => setNewAccountsName(e.target.value)}
                        placeholder="ഉദാ: അർഷാദ് (Accounts)"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 font-semibold mb-1 text-[11px]">
                        ഫോൺ / വാട്സ്ആപ്പ്:
                      </label>
                      <input
                        type="text"
                        value={newAccountsPhone}
                        onChange={(e) => setNewAccountsPhone(e.target.value)}
                        placeholder="9847123456"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleAddAccountsUser}
                      disabled={isAddingAccountsUser}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isAddingAccountsUser ? "ചേർക്കുന്നു..." : "+ അക്കൗണ്ട്സ് ടീമിലേക്ക് ചേർക്കുക"}</span>
                    </button>
                  </div>
                </div>

              </div>


            </div>
          </div>
        )}

      </div>

      {/* SUPERADMIN CORRECTION / EDIT MODAL */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl relative text-slate-900 animate-in fade-in zoom-in duration-150">
            
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-amber-700" />
                <h3 className="font-extrabold text-base text-slate-900">
                  {`Edit Madrasa Record #${editingItem.id}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

             <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Madrasa Name (مدرسة):</label>
                <input
                  type="text"
                  value={editForm.madrasaName || ""}
                  onChange={(e) => setEditForm({ ...editForm, madrasaName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Registration No:</label>
                  <input
                    type="text"
                    value={editForm.regNo || ""}
                    onChange={(e) => setEditForm({ ...editForm, regNo: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Place / City:</label>
                  <input
                    type="text"
                    value={editForm.place || ""}
                    onChange={(e) => setEditForm({ ...editForm, place: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Phone Number:</label>
                <input
                  type="text"
                  value={editForm.phone || ""}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                onClick={handleSaveEdit}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Save Corrections
              </button>
            </div>

          </div>
        </div>
      )}


      {/* DYNAMIC SUBJECT CATEGORY MANAGER MODAL */}
      {isCategoryManagerOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in">
          <div className="bg-white border border-sky-200 rounded-t-3xl sm:rounded-3xl max-w-3xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-sky-50 text-sky-700 rounded-xl border border-sky-200">
                  <Layers className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
                    സബ്ജക്ട് കാറ്റഗറികൾ (Add / Edit / Delete Categories)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    സിലബസ് വിഭാഗങ്ങൾ ചേർക്കാനും പേര് തിരുത്താനും ഒഴിവാക്കാനും ഇവിടെ സൗകര്യമുണ്ട്
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryManagerOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              {/* Add / Edit Form */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    മലയാളം പേര് <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={catEditorForm.nameMl}
                    onChange={(e) => setCatEditorForm({ ...catEditorForm, nameMl: e.target.value })}
                    placeholder="ഉദാ: തജ്‌വീദ് & ഹിഫ്ള്"
                    className="w-full min-h-[40px] bg-white border border-slate-200 px-3 py-2 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    English Name
                  </label>
                  <input
                    type="text"
                    value={catEditorForm.nameEn}
                    onChange={(e) => setCatEditorForm({ ...catEditorForm, nameEn: e.target.value })}
                    placeholder="e.g. Thajweed"
                    className="w-full min-h-[40px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="sm:col-span-3 flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleSaveCategoryForm}
                    className="flex-1 min-h-[40px] px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold transition cursor-pointer"
                  >
                    {catEditorForm.editingId ? "അപ്ഡേറ്റ്" : "+ ചേർക്കുക"}
                  </button>
                  {catEditorForm.editingId && (
                    <button
                      type="button"
                      onClick={() => setCatEditorForm({ editingId: null, nameMl: "", nameEn: "", colorKey: "sky" })}
                      className="min-h-[40px] px-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Categories List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {subjectCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-3 rounded-2xl border border-slate-200 bg-white flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm text-slate-900 truncate">{cat.nameMl}</p>
                      <p className="text-[11px] text-slate-500 truncate">{cat.nameEn} · ID: {cat.id}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setCatEditorForm({
                            editingId: cat.id,
                            nameMl: cat.nameMl,
                            nameEn: cat.nameEn,
                            colorKey: cat.colorKey,
                          })
                        }
                        className="p-2 text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                        title="തിരുത്തുക"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategoryItem(cat)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="നീക്കം ചെയ്യുക"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const defaults = resetSubjectCategories();
                  setSubjectCategories(defaults);
                  setTimetableFeedback("✓ ഡിഫോൾട്ട് കാറ്റഗറികൾ പുനഃസ്ഥാപിച്ചു!");
                  setTimeout(() => setTimetableFeedback(null), 3500);
                }}
                className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ഡിഫോൾട്ടിലേക്ക് റീസെറ്റ്</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCategoryManagerOpen(false)}
                className="px-5 py-2 bg-slate-900 text-white rounded-xl font-bold text-xs cursor-pointer"
              >
                അടയ്ക്കുക
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SUBJECT MODAL (UNIFIED TERM BLUEPRINTS + LAPTOP 0-SCROLL) */}
      {editingSubject && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in">
          <div className="bg-white border border-purple-200 rounded-t-3xl sm:rounded-3xl max-w-4xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-purple-50 text-purple-700 rounded-xl border border-purple-200">
                  <Edit className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
                    വിഷയവും ടേം-വൈസ് മാർക്കും എഡിറ്റ് ചെയ്യുക
                  </h4>
                  <p className="text-xs text-purple-700 font-semibold">
                    {editingSubject.classKey} സിലബസ് വിഷയം
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">
                    വിഷയത്തിന്റെ പേര് (മലയാളം) <span className="text-red-700">*</span>:
                  </label>
                  <input
                    type="text"
                    value={editingSubject.subject.nameMl}
                    onChange={(e) => setEditingSubject({
                      ...editingSubject,
                      subject: { ...editingSubject.subject, nameMl: e.target.value }
                    })}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="ഉദാ: ഫിഖ്ഹ് (Fiqh)"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-bold mb-1">
                    ഇംഗ്ലീഷ് നാമം (English Name):
                  </label>
                  <input
                    type="text"
                    value={editingSubject.subject.nameEn}
                    onChange={(e) => setEditingSubject({
                      ...editingSubject,
                      subject: { ...editingSubject.subject, nameEn: e.target.value }
                    })}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Fiqh / Islamic Jurisprudence"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-bold mb-1">
                    വിഭാഗം (Subject Category):
                  </label>
                  <select
                    value={editingSubject.subject.category}
                    onChange={(e) => setEditingSubject({
                      ...editingSubject,
                      subject: { ...editingSubject.subject, category: e.target.value }
                    })}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    {subjectCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nameMl} ({cat.nameEn})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <TermBlueprintEditor
                subjectNameMl={editingSubject.subject.nameMl}
                termBlueprints={editingSubject.subject.termBlueprints || {}}
                legacyMarkSplit={editingSubject.subject.markSplit}
                onChange={(nextBp) =>
                  setEditingSubject({
                    ...editingSubject,
                    subject: { ...editingSubject.subject, termBlueprints: nextBp },
                  })
                }
                onCopyTermToClassSubjects={(termKey, bp) =>
                  handleCopyTermBlueprintToClassSubjects(editingSubject.classKey, termKey, bp)
                }
              />
            </div>

            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="min-h-[42px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                റദ്ദാക്കുക (Cancel)
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSubjectInDirectory(editingSubject.classKey, editingSubject.subject)}
                className="min-h-[42px] px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-extrabold text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>മാറ്റങ്ങൾ സേവ് ചെയ്യുക (Save Changes)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT BOARD DETAILS MODAL */}
      {editingBoardDetails && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in">
          <div className="bg-white border border-amber-200 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-amber-50 text-amber-700 rounded-xl border border-amber-200">
                  <Edit className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="font-extrabold text-base text-slate-900">
                    ബോർഡ് വിവരങ്ങൾ എഡിറ്റ് ചെയ്യുക (Edit Board Details)
                  </h4>
                  <p className="text-xs text-amber-700 font-semibold">
                    {editingBoardDetails.boardName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingBoardDetails(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">
                  ബോർഡ് നാമം (Board Name - English) <span className="text-red-700">*</span>:
                </label>
                <input
                  type="text"
                  value={editingBoardDetails.boardName}
                  onChange={(e) => setEditingBoardDetails({
                    ...editingBoardDetails,
                    boardName: e.target.value
                  })}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">
                  ബോർഡ് നാമം മലയാളത്തിൽ (Malayalam Title):
                </label>
                <input
                  type="text"
                  value={editingBoardDetails.boardNameMl || ""}
                  onChange={(e) => setEditingBoardDetails({
                    ...editingBoardDetails,
                    boardNameMl: e.target.value
                  })}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="ഉദാ: സമസ്ത കേരള ഇസ്‌ലാം മത വിദ്യാഭ്യാസ ബോർഡ്"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">
                    അധ്യയന വർഷം (Academic Year):
                  </label>
                  <input
                    type="text"
                    value={editingBoardDetails.academicYear}
                    onChange={(e) => setEditingBoardDetails({
                      ...editingBoardDetails,
                      academicYear: e.target.value
                    })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-amber-500"
                    placeholder="2025-2026"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-bold mb-1">
                    പരീക്ഷാ ടേം (Exam Term):
                  </label>
                  <select
                    value={editingBoardDetails.term || "quarterly"}
                    onChange={(e) => {
                      const termVal = e.target.value as ExamTermType;
                      const termObj = EXAM_TERMS.find(t => t.id === termVal);
                      setEditingBoardDetails({
                        ...editingBoardDetails,
                        term: termVal,
                        termMl: termObj ? termObj.shortMl : "പാദവാർഷികം"
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {EXAM_TERMS.map(t => (
                      <option key={t.id} value={t.id}>{t.labelMl}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">
                  വിഭാഗം (Board Category):
                </label>
                <select
                  value={editingBoardDetails.category || "general"}
                  onChange={(e) => {
                    const catVal = e.target.value as "general" | "school";
                    setEditingBoardDetails({
                      ...editingBoardDetails,
                      category: catVal,
                      categoryMl: catVal === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ"
                    });
                  }}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="general">ജനറൽ മദ്റസ (General Madrasa)</option>
                  <option value="school">സ്കൂൾ മദ്റസ (School Madrasa)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">
                  വിവരണം (Description):
                </label>
                <textarea
                  rows={2}
                  value={editingBoardDetails.description || ""}
                  onChange={(e) => setEditingBoardDetails({
                    ...editingBoardDetails,
                    description: e.target.value
                  })}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="ടൈംടേബിൾ സംബന്ധിച്ച പൊതുവിവരങ്ങൾ..."
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:border-slate-200">
                  <input
                    type="checkbox"
                    checked={!!editingBoardDetails.isVerified}
                    onChange={(e) => setEditingBoardDetails({
                      ...editingBoardDetails,
                      isVerified: e.target.checked,
                      source: e.target.checked ? "superadmin_verified" : "crowdsourced"
                    })}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                  <div>
                    <span className="text-slate-900 font-bold block">ഔദ്യോഗികമായി വെരിഫൈ ചെയ്തതായി അടയാളപ്പെടുത്തുക (Mark as SuperAdmin Verified)</span>
                    <span className="text-slate-500 text-3xs">യൂസർമാർക്ക് "Verified Super Admin Data" എന്ന ബാഡ്ജ് കാണിക്കും</span>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingBoardDetails(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                റദ്ദാക്കുക (Cancel)
              </button>
              <button
                type="button"
                onClick={handleSaveEditedBoardDetails}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>ബോർഡ് വിവരങ്ങൾ സേവ് ചെയ്യുക (Save Details)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TIMETABLE RESTORE MODAL */}
      {isRestoreModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-amber-200 rounded-3xl p-5 sm:p-6 max-w-xl w-full space-y-5 shadow-2xl text-xs text-slate-800 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0">
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
                    പരീക്ഷാ ടൈംടേബിൾ റീസ്റ്റോർ (Restore Timetable)
                  </h4>
                  <p className="text-3xs text-slate-500">
                    മുൻപ് ബാക്കപ്പ് എടുത്ത ഫയലിൽ നിന്നോ സെർവർ സ്നാപ്പ്ഷോട്ടിൽ നിന്നോ ടൈംടേബിൾ വിവരങ്ങൾ തിരികെ കൊണ്ടുവരിക
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsRestoreModalOpen(false);
                  setRestorePreviewData(null);
                  setRestoreError(null);
                }}
                className="text-slate-500 hover:text-slate-900 p-1 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Message */}
            {restoreError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
                <span>{restoreError}</span>
              </div>
            )}

            {/* OPTION 1: UPLOAD JSON BACKUP FILE */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-amber-700" />
                  <span>രീതി 1: ബാക്കപ്പ് JSON ഫയൽ അപ്‌ലോഡ് ചെയ്യുക (Upload JSON File)</span>
                </span>
                <span className="text-3xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
                  .json
                </span>
              </div>

              <input
                id="timetable-restore-file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleSelectRestoreFile}
                className="hidden"
              />

              <div
                onClick={() => document.getElementById("timetable-restore-file-input")?.click()}
                className="border-2 border-dashed border-slate-200 hover:border-amber-200 rounded-xl p-4 text-center cursor-pointer transition hover:bg-white"
              >
                <Upload className="w-6 h-6 text-slate-500 mx-auto mb-1.5" />
                <p className="font-bold text-slate-600 text-xs">
                  ബാക്കപ്പ് JSON ഫയൽ തിരഞ്ഞെടുക്കുക (Select Backup File)
                </p>
                <p className="text-3xs text-slate-500 pt-0.5">
                  നിങ്ങൾ മുൻപ് ഡൗൺലോഡ് ചെയ്ത് സൂക്ഷിച്ച .json ഫയൽ ഇവിടെ തിരഞ്ഞെടുക്കുക
                </p>
              </div>

              {/* RESTORE FILE PREVIEW */}
              {restorePreviewData && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      <span>സാധുവായ ബാക്കപ്പ് ഫയൽ കണ്ടെത്തി ({restorePreviewData.source})</span>
                    </span>
                    <span className="text-3xs font-mono text-emerald-700">
                      {new Date(restorePreviewData.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="space-y-1 text-slate-600 text-3xs">
                    <p className="font-semibold text-slate-800">അടങ്ങിയിട്ടുള്ള ബോർഡുകൾ ({restorePreviewData.totalBoards}):</p>
                    <div className="flex flex-wrap gap-1.5">
                      {restorePreviewData.timetables.map((tb: any, idx: number) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-mono">
                          {tb.boardName} ({Object.keys(tb.classes || {}).filter((k: string) => k.startsWith("Class ")).length} Classes)
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={() => handleExecuteRestore(false)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl transition shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isRestoring ? "റീസ്റ്റോർ ചെയ്യുന്നു..." : "✓ ഈ ഫയലിൽ നിന്ന് റീസ്റ്റോർ ചെയ്യുക"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* OPTION 2: RESTORE FROM SERVER SNAPSHOT */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-sky-700" />
                  <span>രീതി 2: സെർവർ സ്നാപ്പ്ഷോട്ടിൽ നിന്ന് റീസ്റ്റോർ ചെയ്യുക (Server Snapshot)</span>
                </span>
                <span className="text-3xs px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-mono">
                  Cloud / Server
                </span>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-slate-600">
                    സെർവറിലെ അവസാന ബാക്കപ്പ്:
                  </p>
                  <p className="text-3xs text-slate-500 font-mono">
                    {serverSnapshotInfo?.hasBackup
                      ? `${serverSnapshotInfo.createdAt ? new Date(serverSnapshotInfo.createdAt).toLocaleString("en-IN") : "ലഭ്യമാണ്"} • (${serverSnapshotInfo.totalBoards || 0} ബോർഡുകൾ)`
                      : "സെർവറിൽ സ്നാപ്പ്ഷോട്ട് ബാക്കപ്പുകൾ നിലവിൽ ലഭ്യമല്ല"}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isRestoring || !serverSnapshotInfo?.hasBackup}
                  onClick={() => handleExecuteRestore(true)}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-extrabold rounded-xl text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isRestoring ? "റീസ്റ്റോർ ചെയ്യുന്നു..." : "സ്നാപ്പ്ഷോട്ട് റീസ്റ്റോർ"}</span>
                </button>
              </div>
            </div>

            {/* Note & Close */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-200">
              <span className="text-3xs text-slate-500">
                ⚠️ റീസ്റ്റോർ ചെയ്യുമ്പോൾ നിലവിലെ ടൈംടേബിളുകൾ ഇതിലേക്ക് മാറ്റിസ്ഥാപിക്കപ്പെടും.
              </span>

              <button
                type="button"
                onClick={() => {
                  setIsRestoreModalOpen(false);
                  setRestorePreviewData(null);
                  setRestoreError(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold transition cursor-pointer text-xs"
              >
                അടയ്ക്കുക (Close)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COPY TIMETABLE SCHEDULE MODAL */}
      {isCopyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white border border-purple-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 text-left relative">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200 shrink-0">
                  <Copy className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
                    മറ്റു ക്ലാസുകളിലേക്ക് പകർത്തുക (Copy Schedule)
                  </h4>
                  <p className="text-3xs text-purple-700">
                    സ്രോതസ്സ് ക്ലാസ്: <strong className="text-slate-900">{copySourceClass}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="text-slate-500 hover:text-slate-900 p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* COPY MODE SELECTION */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-600">
                പകർത്തേണ്ട രീതി തിരഞ്ഞെടുക്കുക (Copy Mode):
              </label>
              <div className="grid grid-cols-1 gap-2">
                <label className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                  copyMode === "structure_only" 
                    ? "bg-purple-50 border-purple-200 text-slate-900" 
                    : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                }`}>
                  <input
                    type="radio"
                    name="copyMode"
                    value="structure_only"
                    checked={copyMode === "structure_only"}
                    onChange={() => setCopyMode("structure_only")}
                    className="mt-0.5 accent-purple-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-xs text-purple-800 block">
                      തീയതികളും സമയങ്ങളും മാത്രം പകർത്തുക (Dates & Timings Only)
                    </span>
                    <span className="text-3xs text-slate-500 block pt-0.5">
                      തിരഞ്ഞെടുത്ത ഓരോ ക്ലാസിന്റെയും സിലബസിൽ നിന്നുള്ള യഥാർത്ഥ വിഷയങ്ങൾ അതേക്രമത്തിൽ വരും.
                    </span>
                  </div>
                </label>

                <label className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                  copyMode === "full_schedule" 
                    ? "bg-purple-50 border-purple-200 text-slate-900" 
                    : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                }`}>
                  <input
                    type="radio"
                    name="copyMode"
                    value="full_schedule"
                    checked={copyMode === "full_schedule"}
                    onChange={() => setCopyMode("full_schedule")}
                    className="mt-0.5 accent-purple-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-xs text-purple-800 block">
                      പൂർണ്ണ ഷെഡ്യൂൾ അതേപടി പകർത്തുക (Full Exact Copy including Subjects)
                    </span>
                    <span className="text-3xs text-slate-500 block pt-0.5">
                      തീയതി, സമയം, മലയാളം വിഷയത്തിന്റെ പേര് ഉൾപ്പെടെ {copySourceClass}-ലെ അതേ ക്രമം പകർത്തി മാറ്റിയെഴുതും.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* TARGET CLASSES CHECKBOX GRID */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-600">
                  ഏതൊക്കെ ക്ലാസുകളിലേക്ക് പകർത്തണം? (Target Classes):
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCopyTargetClasses(Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).filter(c => c !== copySourceClass))}
                    className="text-3xs text-purple-700 hover:text-purple-700 underline font-bold cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-slate-600 text-3xs">•</span>
                  <button
                    type="button"
                    onClick={() => setCopyTargetClasses([])}
                    className="text-3xs text-slate-500 hover:text-slate-600 underline font-bold cursor-pointer"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((cls) => {
                  const isSource = cls === copySourceClass;
                  const isChecked = copyTargetClasses.includes(cls);
                  return (
                    <label
                      key={cls}
                      className={`p-2 rounded-xl text-xs font-bold flex items-center justify-between border transition ${
                        isSource 
                          ? "opacity-40 border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed"
                          : isChecked
                          ? "bg-purple-50 border-purple-200 text-purple-800 cursor-pointer"
                          : "bg-white border-slate-200 text-slate-500 hover:text-slate-800 cursor-pointer"
                      }`}
                    >
                      <span>{cls}</span>
                      <input
                        type="checkbox"
                        disabled={isSource}
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCopyTargetClasses([...copyTargetClasses, cls]);
                          } else {
                            setCopyTargetClasses(copyTargetClasses.filter(c => c !== cls));
                          }
                        }}
                        className="accent-purple-500 rounded cursor-pointer disabled:cursor-not-allowed"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold transition cursor-pointer text-xs"
              >
                ക്യാൻസൽ (Cancel)
              </button>

              <button
                type="button"
                disabled={copyTargetClasses.length === 0}
                onClick={handleApplyCopyScheduleToClasses}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold rounded-xl text-xs transition shadow-lg shadow-purple-900/40 flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                <span>{copyTargetClasses.length} ക്ലാസുകളിലേക്ക് പകർത്തുക</span>
              </button>
            </div>
          </div>
        </div>
      )}

      </div>

      {isAuditModalOpen && <DatabaseAuditModal onClose={() => setIsAuditModalOpen(false)} />}
      {adminToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[130] max-w-md w-[92vw]">
          <div className={`px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            adminToast.type === "error"
              ? "bg-rose-600 text-white border-rose-500"
              : "bg-emerald-600 text-white border-emerald-500"
          }`}>
            <span>{adminToast.text}</span>
            <button type="button" onClick={() => setAdminToast(null)} className="opacity-80 hover:opacity-100 cursor-pointer shrink-0">✕</button>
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