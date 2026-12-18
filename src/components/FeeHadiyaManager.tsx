import React, { useState, useEffect, useMemo } from "react";
import {
  Wallet,
  Receipt,
  Users,
  Plus,
  Search,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Edit3,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  Clock,
  X,
  CreditCard,
  Building,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  History,
  RotateCcw,
  Home,
} from "lucide-react";
import {
  Student,
  CentralUsthad,
  FeeRule,
  FeePaymentRecord,
  FeeRefundRecord,
  FeeRefundEvent,
  AccountantProfile,
  DEFAULT_FEE_RULES,
  normalizeFeeClassKey,
  resolveFeeAmountForClass,
  isFeeRuleApplicableToClass,
  isFeeRuleVisibleForUsthad,
} from "../types";
import {
  normalizeHubClass,
  normalizeHubDivision,
  dispatchHubSyncEvent,
} from "../utils/centralHubSync";

export type { FeeRule, FeePaymentRecord, AccountantProfile };

export interface FeeHadiyaManagerProps {
  students: Student[];
  usthads: CentralUsthad[];
  activeUsthadSession: CentralUsthad | null;
  madrasaName: string;
  madrasaRegNo: string;
  madrasaPlace: string;
  madrasaPhone: string;
  academicYear: string;
  isSadarAuthenticated: boolean;
  isCloudSyncPending?: boolean;
  isCloudSyncing?: boolean;
  onRetryCloudSync?: () => void;
  onUpdateStudentWithheldStatus?: (studentId: string, withheld: boolean, reason?: string) => void;
  onBackToHub?: () => void;
  isDark?: boolean;
}

interface CombinedReceiptPreview {
  receiptNo: string;
  date: string;
  studentName: string;
  classLevel: string;
  division: string;
  paymentMode: "cash" | "upi" | "bank";
  collectedByName: string;
  studentId: string;
  items: FeePaymentRecord[];
  totalPaid: number;
  tenderedAmount?: number;
  changeReturned?: number;
  changePending?: number;
  remainingTotalDue: number;
}

export default function FeeHadiyaManager({
  students,
  usthads,
  activeUsthadSession,
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  academicYear,
  isSadarAuthenticated,
  isCloudSyncPending = false,
  isCloudSyncing = false,
  onRetryCloudSync,
  onUpdateStudentWithheldStatus,
  onBackToHub,
  isDark = false,
}: FeeHadiyaManagerProps) {
  const storageKeyRules = `madrasa_fee_rules_${madrasaRegNo || "default"}`;
  const storageKeyPayments = `madrasa_fee_payments_${madrasaRegNo || "default"}`;
  const storageKeyRefunds = `madrasa_fee_refunds_${madrasaRegNo || "default"}`;
  const storageKeyAccountants = `madrasa_accountants_${madrasaRegNo || "default"}`;

  const [feeRules, setFeeRules] = useState<FeeRule[]>(() => {
    try {
      const raw = localStorage.getItem(storageKeyRules);
      return raw ? JSON.parse(raw) : DEFAULT_FEE_RULES;
    } catch {
      return DEFAULT_FEE_RULES;
    }
  });

  const [payments, setPayments] = useState<FeePaymentRecord[]>(() => {
    try {
      const raw = localStorage.getItem(storageKeyPayments);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [refunds, setRefunds] = useState<FeeRefundRecord[]>(() => {
    try {
      const raw = localStorage.getItem(storageKeyRefunds);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [accountants, setAccountants] = useState<AccountantProfile[]>(() => {
    try {
      const raw = localStorage.getItem(storageKeyAccountants);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [accountantSession, setAccountantSession] = useState<AccountantProfile | null>(null);
  const [accountantPinInput, setAccountantPinInput] = useState("");
  const [accountantLoginError, setAccountantLoginError] = useState("");

  const isSadarRole = isSadarAuthenticated && !activeUsthadSession && !accountantSession;
  const isAccountantRole = Boolean(accountantSession);
  const isUsthadRole = Boolean(activeUsthadSession && !isSadarAuthenticated);
  const canCreateFees = isSadarRole || Boolean(activeUsthadSession?.permissions?.canCreateFees);

  const currentRoleName = isSadarRole
    ? "സദർ അഡ്മിൻ (Sadar Admin)"
    : isAccountantRole
    ? `അക്കൗണ്ടന്റ് (${accountantSession?.name})`
    : isUsthadRole
    ? `ക്ലാസ് ഉസ്താദ് (${activeUsthadSession?.name} · ${activeUsthadSession?.classLevel})`
    : "അതിഥി വ്യൂ (Guest)";

  const [activeTab, setActiveTab] = useState<
    "collection" | "pending" | "ledgers" | "reports" | "hadiya" | "rules" | "accountants"
  >("collection");

  const [showSummaryDetails, setShowSummaryDetails] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerFilter, setLedgerFilter] = useState<"all" | "receipts" | "refunds">("all");
  const [pendingViewFilter, setPendingViewFilter] = useState<"dues" | "refunds">("dues");
  const [pendingRuleFilter, setPendingRuleFilter] = useState("all");

  // Unified Auto-Allocation + Checkbox Collection State
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [checkedRuleIds, setCheckedRuleIds] = useState<string[]>([]);
  const [customPayAmount, setCustomPayAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "bank">("cash");
  const [changeHandling, setChangeHandling] = useState<"returned_now" | "pending_later">(
    "returned_now"
  );
  const [hadiyaRecipientUsthad, setHadiyaRecipientUsthad] = useState<string>("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);
  const [isOnlineNet, setIsOnlineNet] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  useEffect(() => {
    const onOn = () => setIsOnlineNet(true);
    const onOff = () => setIsOnlineNet(false);
    window.addEventListener("online", onOn);
    window.addEventListener("offline", onOff);
    return () => {
      window.removeEventListener("online", onOn);
      window.removeEventListener("offline", onOff);
    };
  }, []);
  const isOfflineOrPending = Boolean(!isOnlineNet || isCloudSyncPending);
  useEffect(() => {
    if (!isOfflineOrPending && queuedNotice) {
      setQueuedNotice(null);
    }
  }, [isOfflineOrPending, queuedNotice]);
  const [showStudentHistory, setShowStudentHistory] = useState<boolean>(true);

  const [receiptPreview, setReceiptPreview] = useState<CombinedReceiptPreview | null>(null);

  // Refund Settlement Modal State
  const [refundTarget, setRefundTarget] = useState<FeeRefundRecord | null>(null);
  const [refundAmountDraft, setRefundAmountDraft] = useState<string>("");
  const [refundModeDraft, setRefundModeDraft] = useState<"cash" | "upi" | "bank">("cash");
  const [refundNotesDraft, setRefundNotesDraft] = useState<string>("");

  // Ledger Edit & Delete
  const [editingPayment, setEditingPayment] = useState<FeePaymentRecord | null>(null);
  const [editAmountDraft, setEditAmountDraft] = useState("");
  const [editModeDraft, setEditModeDraft] = useState<"cash" | "upi" | "bank">("cash");
  const [editNotesDraft, setEditNotesDraft] = useState("");
  const [deleteConfirmPayment, setDeleteConfirmPayment] = useState<FeePaymentRecord | null>(null);

  // Reports expanded item
  const [expandedReportRuleId, setExpandedReportRuleId] = useState<string | null>(
    DEFAULT_FEE_RULES[0].id
  );

  // Fee Rule Editor Modal (Supports Class Selection & Class-Wise Amounts)
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleAmount, setRuleAmount] = useState("100");
  const [ruleScope, setRuleScope] = useState<"per_student" | "per_family">("per_student");
  const [ruleWithholdOnPending, setRuleWithholdOnPending] = useState(false);
  const [ruleApplicableMode, setRuleApplicableMode] = useState<"all" | "specific">("all");
  const [ruleSelectedClasses, setRuleSelectedClasses] = useState<string[]>([]);
  const [rulePricingMode, setRulePricingMode] = useState<"uniform" | "per_class">("uniform");
  const [ruleClassAmounts, setRuleClassAmounts] = useState<Record<string, string>>({});
  const [ruleModalError, setRuleModalError] = useState<string | null>(null);

  const [deleteConfirmRule, setDeleteConfirmRule] = useState<{
    rule: FeeRule;
    paymentCount: number;
    collectedTotal: number;
  } | null>(null);

  // Accountant Editor Modal
  const [isAccountantEditorOpen, setIsAccountantEditorOpen] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accName, setAccName] = useState("");
  const [accPhone, setAccPhone] = useState("");
  const [accPin, setAccPin] = useState("1234");

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyRules, JSON.stringify(feeRules));
      dispatchHubSyncEvent("fee_manager", "fees_updated");
    } catch {}
  }, [feeRules, storageKeyRules]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyPayments, JSON.stringify(payments));
      dispatchHubSyncEvent("fee_manager", "fees_updated");
    } catch {}
  }, [payments, storageKeyPayments]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyRefunds, JSON.stringify(refunds));
      dispatchHubSyncEvent("fee_manager", "fees_updated");
    } catch {}
  }, [refunds, storageKeyRefunds]);

  useEffect(() => {
    const onHubSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "usthad_portal" && detail?.eventType === "fees_updated") {
        try {
          const rawPays = localStorage.getItem(storageKeyPayments);
          if (rawPays) setPayments(JSON.parse(rawPays));
          const rawRules = localStorage.getItem(storageKeyRules);
          if (rawRules) setFeeRules(JSON.parse(rawRules));
          const rawRefunds = localStorage.getItem(storageKeyRefunds);
          if (rawRefunds) setRefunds(JSON.parse(rawRefunds));
        } catch {}
      }
    };
    window.addEventListener("madrasa_hub_sync", onHubSync);
    return () => window.removeEventListener("madrasa_hub_sync", onHubSync);
  }, [storageKeyPayments, storageKeyRules, storageKeyRefunds]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyAccountants, JSON.stringify(accountants));
    } catch {}
  }, [accountants, storageKeyAccountants]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    for (let i = 1; i <= 10; i++) {
      set.add(`Class ${i}`);
    }
    students.forEach((st) => {
      if (st.classLevel) set.add(normalizeFeeClassKey(st.classLevel));
    });
    return Array.from(set).sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ""), 10);
      const nb = parseInt(b.replace(/\D/g, ""), 10);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
  }, [students]);

  const visibleRules = useMemo(() => {
    if (isUsthadRole && activeUsthadSession) {
      return feeRules.filter((r) =>
        isFeeRuleVisibleForUsthad(r, activeUsthadSession.id, activeUsthadSession.classLevel)
      );
    }
    return feeRules;
  }, [feeRules, isUsthadRole, activeUsthadSession]);

  const openHadiyaRule = useMemo(
    () =>
      visibleRules.find((r) => r.isHadiya) || DEFAULT_FEE_RULES[DEFAULT_FEE_RULES.length - 1],
    [visibleRules]
  );

  const scopedStudents = useMemo(() => {
    const activeList = students.filter((s) => s.isActive !== false);
    if (isUsthadRole && activeUsthadSession) {
      const targetCls = normalizeHubClass(activeUsthadSession.classLevel);
      const targetDiv =
        activeUsthadSession.division && activeUsthadSession.division !== "All"
          ? normalizeHubDivision(activeUsthadSession.division)
          : "All";
      return activeList.filter((s) => {
        if (normalizeHubClass(s.classLevel) !== targetCls) return false;
        if (targetDiv !== "All" && normalizeHubDivision(s.division) !== targetDiv) return false;
        return true;
      });
    }
    return activeList;
  }, [students, isUsthadRole, activeUsthadSession]);

  const pendingRefundByStudentId = useMemo(() => {
    const map = new Map<string, { totalPending: number; records: FeeRefundRecord[] }>();
    refunds.forEach((rf) => {
      const rem = Math.max(0, (Number(rf.changeOwed) || 0) - (Number(rf.changeReturned) || 0));
      const curr = map.get(rf.studentId) || { totalPending: 0, records: [] };
      curr.records.push(rf);
      if (rf.status !== "returned" && rem > 0) {
        curr.totalPending += rem;
      }
      map.set(rf.studentId, curr);
    });
    return map;
  }, [refunds]);

  const pendingRefundRecords = useMemo(() => {
    const base = isUsthadRole && activeUsthadSession
      ? refunds.filter(
          (rf) =>
            normalizeHubClass(rf.classLevel) ===
            normalizeHubClass(activeUsthadSession.classLevel)
        )
      : refunds;
    return base.filter(
      (rf) => rf.status !== "returned" && Math.max(0, rf.changeOwed - rf.changeReturned) > 0
    );
  }, [refunds, isUsthadRole, activeUsthadSession]);

  const studentBalanceMap = useMemo(() => {
    const map = new Map<
      string,
      {
        totalCharged: number;
        totalPaid: number;
        balanceDue: number;
        isFullyPaid: boolean;
        payments: FeePaymentRecord[];
        rulePaidMap: Record<string, number>;
        pendingRules: Array<{ rule: FeeRule; fullAmount: number; due: number; alreadyPaid: number }>;
      }
    >();

    const fixedRules = visibleRules.filter((r) => !r.isHadiya);
    const orderedFixedRules = [...fixedRules].sort((a, b) => {
      const aPri = a.withholdOnPending ? 2 : a.mandatoryForExam ? 1 : 0;
      const bPri = b.withholdOnPending ? 2 : b.mandatoryForExam ? 1 : 0;
      return bPri - aPri;
    });

    students.forEach((st) => {
      const stCls = normalizeHubClass(st.classLevel);
      const stPayments = payments.filter((p) => p.studentId === st.id);
      const rulePaidMap: Record<string, number> = {};
      stPayments.forEach((p) => {
        rulePaidMap[p.feeRuleId] = (rulePaidMap[p.feeRuleId] || 0) + (Number(p.paidAmount) || 0);
      });

      const pendingRules: Array<{
        rule: FeeRule;
        fullAmount: number;
        due: number;
        alreadyPaid: number;
      }> = [];
      let totalCharged = 0;
      let totalPaidCapped = 0;
      let balanceDue = 0;

      orderedFixedRules.forEach((rule) => {
        if (!isFeeRuleApplicableToClass(rule, stCls)) return;
        const resolvedAmt = resolveFeeAmountForClass(rule, stCls);
        if (resolvedAmt <= 0) return;

        totalCharged += resolvedAmt;
        const paidForR = rulePaidMap[rule.id] || 0;
        const capped = Math.min(resolvedAmt, paidForR);
        const due = Math.max(0, resolvedAmt - paidForR);
        totalPaidCapped += capped;
        balanceDue += due;
        if (due > 0) {
          pendingRules.push({ rule, fullAmount: resolvedAmt, due, alreadyPaid: paidForR });
        }
      });

      map.set(st.id, {
        totalCharged,
        totalPaid: totalPaidCapped,
        balanceDue,
        isFullyPaid: balanceDue === 0,
        payments: stPayments,
        rulePaidMap,
        pendingRules,
      });
    });

    return map;
  }, [students, payments, visibleRules]);

  const metrics = useMemo(() => {
    const relevantPayments =
      isUsthadRole && activeUsthadSession
        ? payments.filter(
            (p) =>
              normalizeHubClass(p.classLevel) ===
              normalizeHubClass(activeUsthadSession.classLevel)
          )
        : payments;

    const totalCollected = relevantPayments.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const cashTotal = relevantPayments
      .filter((p) => p.paymentMode === "cash")
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const digitalTotal = relevantPayments
      .filter((p) => p.paymentMode !== "cash")
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayTotal = relevantPayments
      .filter((p) => String(p.date || "").slice(0, 10) === todayIso)
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const hadiyaTotal = relevantPayments
      .filter((p) => p.isHadiya)
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);

    const pendingList = scopedStudents.filter(
      (st) => (studentBalanceMap.get(st.id)?.balanceDue || 0) > 0
    );
    const totalDue = pendingList.reduce(
      (s, st) => s + (studentBalanceMap.get(st.id)?.balanceDue || 0),
      0
    );
    const totalPendingChangeOwed = pendingRefundRecords.reduce(
      (s, rf) => s + Math.max(0, rf.changeOwed - rf.changeReturned),
      0
    );

    return {
      totalCollected,
      cashTotal,
      digitalTotal,
      todayTotal,
      hadiyaTotal,
      pendingCount: pendingList.length,
      totalDue,
      pendingRefundCount: pendingRefundRecords.length,
      totalPendingChangeOwed,
      receiptsCount: relevantPayments.length,
    };
  }, [
    payments,
    scopedStudents,
    studentBalanceMap,
    pendingRefundRecords,
    isUsthadRole,
    activeUsthadSession,
  ]);

  const selectedStudentPendingTotalChecked = useMemo(() => {
    if (!selectedStudent) return 0;
    const bal = studentBalanceMap.get(selectedStudent.id);
    if (!bal) return 0;
    return bal.pendingRules
      .filter((pr) => checkedRuleIds.includes(pr.rule.id))
      .reduce((s, pr) => s + pr.due, 0);
  }, [selectedStudent, studentBalanceMap, checkedRuleIds]);

  const allocationPreview = useMemo(() => {
    if (!selectedStudent) return null;
    const bal = studentBalanceMap.get(selectedStudent.id);
    if (!bal) return null;

    const checkedPending = bal.pendingRules.filter((pr) => checkedRuleIds.includes(pr.rule.id));
    const isHadiyaChecked = checkedRuleIds.includes(openHadiyaRule.id);

    const tendered = parseFloat(customPayAmount);
    const hasTendered = !isNaN(tendered) && tendered > 0;
    const checkedTotalDue = checkedPending.reduce((s, pr) => s + pr.due, 0);

    let remainingCash = hasTendered ? tendered : checkedTotalDue;
    const items: Array<{
      rule: FeeRule;
      fullAmount: number;
      applied: number;
      balanceAfter: number;
    }> = [];
    let totalApplied = 0;

    checkedPending.forEach(({ rule, fullAmount, due }) => {
      if (remainingCash <= 0) return;
      const applied = Math.min(remainingCash, due);
      if (applied > 0) {
        items.push({ rule, fullAmount, applied, balanceAfter: Math.max(0, due - applied) });
        remainingCash -= applied;
        totalApplied += applied;
      }
    });

    if (isHadiyaChecked && checkedPending.length === 0 && hasTendered && tendered > 0) {
      items.push({
        rule: openHadiyaRule,
        fullAmount: tendered,
        applied: tendered,
        balanceAfter: 0,
      });
      totalApplied += tendered;
    }

    const changeToReturn =
      hasTendered && tendered > totalApplied ? Math.max(0, tendered - totalApplied) : 0;
    const remainingDueAfter = Math.max(0, bal.balanceDue - totalApplied);

    return {
      items,
      totalApplied,
      changeToReturn,
      remainingDueAfter,
      checkedTotalDue,
      isHadiyaChecked,
    };
  }, [selectedStudent, studentBalanceMap, checkedRuleIds, customPayAmount, openHadiyaRule]);

  const handleSelectStudent = (st: Student, isolateRuleId?: string) => {
    setSelectedStudent(st);
    setFormError(null);
    setChangeHandling("returned_now");
    const bal = studentBalanceMap.get(st.id);
    const pendingList = bal?.pendingRules || [];

    if (isolateRuleId) {
      setCheckedRuleIds([isolateRuleId]);
      const match = pendingList.find((p) => p.rule.id === isolateRuleId);
      setCustomPayAmount(match ? String(match.due) : "");
      return;
    }

    if (pendingList.length > 0) {
      setCheckedRuleIds(pendingList.map((p) => p.rule.id));
      setCustomPayAmount(String(bal?.balanceDue || 0));
    } else {
      setCheckedRuleIds([openHadiyaRule.id]);
      setCustomPayAmount("");
    }
  };

  const toggleRuleCheckbox = (ruleId: string) => {
    if (!selectedStudent) return;
    const bal = studentBalanceMap.get(selectedStudent.id);
    const isHadiya = ruleId === openHadiyaRule.id;

    setCheckedRuleIds((prev) => {
      let next: string[];
      if (isHadiya) {
        next = prev.includes(ruleId)
          ? bal?.pendingRules.map((p) => p.rule.id) || []
          : [ruleId];
      } else {
        const withoutHadiya = prev.filter((id) => id !== openHadiyaRule.id);
        next = withoutHadiya.includes(ruleId)
          ? withoutHadiya.filter((id) => id !== ruleId)
          : [...withoutHadiya, ruleId];
      }

      const prevTotal = (bal?.pendingRules || [])
        .filter((p) => prev.includes(p.rule.id))
        .reduce((s, p) => s + p.due, 0);
      const nextTotal = (bal?.pendingRules || [])
        .filter((p) => next.includes(p.rule.id))
        .reduce((s, p) => s + p.due, 0);
      if (!customPayAmount || Number(customPayAmount) === prevTotal) {
        setCustomPayAmount(nextTotal > 0 ? String(nextTotal) : "");
      }
      return next;
    });
  };

  const handleIsolateRule = (ruleId: string) => {
    if (!selectedStudent) return;
    const bal = studentBalanceMap.get(selectedStudent.id);
    setCheckedRuleIds([ruleId]);
    if (ruleId === openHadiyaRule.id) {
      setCustomPayAmount("");
    } else {
      const match = bal?.pendingRules.find((p) => p.rule.id === ruleId);
      setCustomPayAmount(match ? String(match.due) : "");
    }
    setFormError(null);
  };

  const getCurrentActor = () => {
    const collectorId = isSadarRole
      ? "sadar_admin"
      : isAccountantRole
      ? accountantSession?.id || "acc"
      : activeUsthadSession?.id || "usthad";
    const collectorName = isSadarRole
      ? "സദർ അഡ്മിൻ"
      : isAccountantRole
      ? accountantSession?.name || "അക്കൗണ്ടന്റ്"
      : activeUsthadSession?.name || "ഉസ്താദ്";
    const collectorRole = isSadarRole ? "sadar" : isAccountantRole ? "accountant" : "class_usthad";
    return { collectorId, collectorName, collectorRole };
  };

  const handleCollectPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedStudent) {
      setFormError("ദയവായി ഒരു വിദ്യാർത്ഥിയെ തിരഞ്ഞെടുക്കുക.");
      return;
    }

    const amountNum = parseFloat(customPayAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setFormError("ദയവായി സാധുവായ തുക നൽകുക.");
      return;
    }

    if (!allocationPreview || allocationPreview.items.length === 0) {
      setFormError("തിരഞ്ഞെടുത്ത ഇനങ്ങളൊന്നും ഇല്ല. കുറഞ്ഞത് ഒരു ഫീസ് ഇനമോ ഹദിയയോ ടിക്ക് ചെയ്യുക.");
      return;
    }

    const { collectorId, collectorName, collectorRole } = getCurrentActor();
    const baseReceiptNo = `REC-${Date.now().toString().slice(-6)}`;
    const nowIso = new Date().toISOString();
    const stCls = normalizeHubClass(selectedStudent.classLevel);
    const stDiv = normalizeHubDivision(selectedStudent.division);

    const newRecords: FeePaymentRecord[] = allocationPreview.items.map((item, idx) => ({
      id: `pay_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      classLevel: stCls,
      division: stDiv,
      familyId: selectedStudent.familyId,
      feeRuleId: item.rule.id,
      feeTitle: item.rule.title,
      totalAmount: item.fullAmount > 0 ? item.fullAmount : item.applied,
      paidAmount: item.applied,
      balanceAmount: item.balanceAfter,
      status: item.balanceAfter === 0 ? "paid" : "partial",
      paymentMode,
      collectedById: collectorId,
      collectedByName: collectorName,
      collectedRole: collectorRole as FeePaymentRecord["collectedRole"],
      receiptNo:
        allocationPreview.items.length > 1 ? `${baseReceiptNo}-${idx + 1}` : baseReceiptNo,
      date: nowIso,
      notes: paymentNotes.trim() || undefined,
      isHadiya: item.rule.isHadiya,
      hadiyaRecipient: item.rule.isHadiya ? hadiyaRecipientUsthad || undefined : undefined,
      tenderedAmount: amountNum,
    }));

    setPayments((prev) => [...newRecords, ...prev]);

    if (allocationPreview.changeToReturn > 0) {
      const rfStatus = changeHandling === "pending_later" ? "pending" : "returned";
      const newRefund: FeeRefundRecord = {
        id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        classLevel: stCls,
        division: stDiv,
        receiptNo: baseReceiptNo,
        tenderedAmount: amountNum,
        appliedAmount: allocationPreview.totalApplied,
        changeOwed: allocationPreview.changeToReturn,
        changeReturned: rfStatus === "returned" ? allocationPreview.changeToReturn : 0,
        status: rfStatus,
        createdAt: nowIso,
        createdById: collectorId,
        createdByName: collectorName,
        events:
          rfStatus === "returned"
            ? [
                {
                  id: `rfev_${Date.now().toString(36)}`,
                  amount: allocationPreview.changeToReturn,
                  date: nowIso,
                  mode: paymentMode,
                  handledById: collectorId,
                  handledByName: collectorName,
                  notes: "പണം സ്വീകരിച്ച സമയത്ത് തന്നെ ബാക്കി നൽകി",
                },
              ]
            : [],
      };
      setRefunds((prev) => [newRefund, ...prev]);
    }

    if (isOfflineOrPending) {
      setSuccessMsg(null);
      setQueuedNotice(
        `${selectedStudent.name} · ₹${allocationPreview.totalApplied} ഫീസ് ഫോണിൽ സൂക്ഷിച്ചു. ക്ലൗഡിലേക്ക് സിങ്ക് ആകുമ്പോൾ ഔദ്യോഗിക രസീത് ഉറപ്പാകും.`
      );
    } else {
      setQueuedNotice(null);
      setReceiptPreview({
        receiptNo: baseReceiptNo,
        date: nowIso,
        studentName: selectedStudent.name,
        classLevel: stCls,
        division: stDiv,
        paymentMode,
        collectedByName: collectorName,
        studentId: selectedStudent.id,
        items: newRecords,
        totalPaid: allocationPreview.totalApplied,
        tenderedAmount: amountNum,
        changeReturned:
          changeHandling === "returned_now" ? allocationPreview.changeToReturn : 0,
        changePending:
          changeHandling === "pending_later" ? allocationPreview.changeToReturn : 0,
        remainingTotalDue: allocationPreview.remainingDueAfter,
      });

      const changeNote =
        allocationPreview.changeToReturn > 0
          ? changeHandling === "pending_later"
            ? ` · പിന്നീട് തിരിച്ചു നൽകാനുള്ള ബാക്കി ₹${allocationPreview.changeToReturn}`
            : ` · തിരിച്ചു നൽകിയ ബാക്കി ₹${allocationPreview.changeToReturn}`
          : "";
      setSuccessMsg(
        `${selectedStudent.name}-ന് ₹${allocationPreview.totalApplied} സ്വീകരിച്ചു! (രസീത്: ${baseReceiptNo}${changeNote})`
      );
    }
    setCustomPayAmount("");
    setPaymentNotes("");
    setChangeHandling("returned_now");

    // Release withheld only when all withhold-triggering applicable fees are cleared
    const bal = studentBalanceMap.get(selectedStudent.id);
    const newlyPaid = new Map<string, number>();
    newRecords.forEach((r) => {
      newlyPaid.set(r.feeRuleId, (newlyPaid.get(r.feeRuleId) || 0) + r.paidAmount);
    });
    const stillHasWithholdDue = visibleRules.some((r) => {
      if (r.isHadiya || !isFeeRuleApplicableToClass(r, stCls)) return false;
      const amt = resolveFeeAmountForClass(r, stCls);
      if (amt <= 0) return false;
      const triggersWithhold =
        r.withholdOnPending === true || (r.withholdOnPending === undefined && r.mandatoryForExam);
      if (!triggersWithhold) return false;
      const paidAfter = (bal?.rulePaidMap[r.id] || 0) + (newlyPaid.get(r.id) || 0);
      return paidAfter < amt;
    });
    if (!stillHasWithholdDue && onUpdateStudentWithheldStatus) {
      onUpdateStudentWithheldStatus(selectedStudent.id, false);
    }
  };

  const handleSaveRefundReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const remOwed = Math.max(0, refundTarget.changeOwed - refundTarget.changeReturned);
    const amt = parseFloat(refundAmountDraft);
    if (isNaN(amt) || amt <= 0 || amt > remOwed) return;

    const { collectorId, collectorName } = getCurrentActor();
    const ev: FeeRefundEvent = {
      id: `rfev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      amount: amt,
      date: new Date().toISOString(),
      mode: refundModeDraft,
      handledById: collectorId,
      handledByName: collectorName,
      notes: refundNotesDraft.trim() || undefined,
    };

    setRefunds((prev) =>
      prev.map((rf) => {
        if (rf.id !== refundTarget.id) return rf;
        const nextReturned = Math.min(rf.changeOwed, (Number(rf.changeReturned) || 0) + ev.amount);
        return {
          ...rf,
          changeReturned: nextReturned,
          status: nextReturned >= rf.changeOwed ? "returned" : "partial",
          events: [...(rf.events || []), ev],
        };
      })
    );
    setSuccessMsg(`${refundTarget.studentName}-ന് ബാക്കി ₹${amt} തിരിച്ചു നൽകിയതായി രേഖപ്പെടുത്തി!`);
    setRefundTarget(null);
    setRefundAmountDraft("");
    setRefundNotesDraft("");
  };

  const handleSaveEditedPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    const nextAmt = parseFloat(editAmountDraft);
    if (isNaN(nextAmt) || nextAmt <= 0) return;

    const rule = feeRules.find((r) => r.id === editingPayment.feeRuleId);
    const resolvedRuleAmt = rule
      ? resolveFeeAmountForClass(rule, editingPayment.classLevel)
      : editingPayment.totalAmount;
    const totalAmt =
      resolvedRuleAmt > 0 ? resolvedRuleAmt : Math.max(editingPayment.totalAmount, nextAmt);
    const otherPaidSameRule = payments
      .filter(
        (p) =>
          p.studentId === editingPayment.studentId &&
          p.feeRuleId === editingPayment.feeRuleId &&
          p.id !== editingPayment.id
      )
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const nextBalance =
      resolvedRuleAmt > 0 && !editingPayment.isHadiya
        ? Math.max(0, totalAmt - (otherPaidSameRule + nextAmt))
        : 0;

    setPayments((prev) =>
      prev.map((p) =>
        p.id === editingPayment.id
          ? {
              ...p,
              paidAmount: nextAmt,
              balanceAmount: nextBalance,
              status: nextBalance === 0 ? "paid" : "partial",
              paymentMode: editModeDraft,
              notes: editNotesDraft.trim() || undefined,
            }
          : p
      )
    );
    setSuccessMsg(`രസീത് ${editingPayment.receiptNo} പുതുക്കി!`);
    setEditingPayment(null);
  };

  const openCreateRuleModal = () => {
    setEditingRuleId(null);
    setRuleTitle("");
    setRuleAmount("100");
    setRuleScope("per_student");
    setRuleWithholdOnPending(false);
    setRuleApplicableMode(isUsthadRole && activeUsthadSession ? "specific" : "all");
    setRuleSelectedClasses(
      isUsthadRole && activeUsthadSession
        ? [normalizeFeeClassKey(activeUsthadSession.classLevel)]
        : []
    );
    setRulePricingMode("uniform");
    setRuleClassAmounts({});
    setRuleModalError(null);
    setIsRuleModalOpen(true);
  };

  const openEditRuleModal = (rule: FeeRule) => {
    const triggersWithhold =
      rule.withholdOnPending === true ||
      (rule.withholdOnPending === undefined && rule.mandatoryForExam);
    const hasSpecificClasses =
      Array.isArray(rule.applicableClasses) &&
      rule.applicableClasses.length > 0 &&
      !rule.applicableClasses.includes("All");
    const hasClassAmounts =
      Boolean(rule.classAmounts) && Object.keys(rule.classAmounts || {}).length > 0;

    setEditingRuleId(rule.id);
    setRuleTitle(rule.title);
    setRuleAmount(String(rule.amount));
    setRuleScope(rule.scope);
    setRuleWithholdOnPending(Boolean(triggersWithhold));
    setRuleApplicableMode(hasSpecificClasses ? "specific" : "all");
    setRuleSelectedClasses(
      hasSpecificClasses
        ? (rule.applicableClasses || []).map((c) => normalizeFeeClassKey(c))
        : []
    );
    setRulePricingMode(hasClassAmounts ? "per_class" : "uniform");
    const draftClassAmts: Record<string, string> = {};
    if (rule.classAmounts) {
      Object.entries(rule.classAmounts).forEach(([k, v]) => {
        draftClassAmts[normalizeFeeClassKey(k)] = String(v);
      });
    }
    setRuleClassAmounts(draftClassAmts);
    setRuleModalError(null);
    setIsRuleModalOpen(true);
  };

  const handleSaveFeeRule = (e: React.FormEvent) => {
    e.preventDefault();
    setRuleModalError(null);
    if (!ruleTitle.trim()) {
      setRuleModalError("ദയവായി ഫീസ് ഇനത്തിന്റെ പേര് നൽകുക.");
      return;
    }
    const amt = parseFloat(ruleAmount);
    if (isNaN(amt) || amt < 0) {
      setRuleModalError("സാധുവായ അടിസ്ഥാന തുക നൽകുക.");
      return;
    }
    if (ruleApplicableMode === "specific" && ruleSelectedClasses.length === 0) {
      setRuleModalError("കുറഞ്ഞത് ഒരു ക്ലാസ്സെങ്കിലും തിരഞ്ഞെടുക്കുക.");
      return;
    }

    let parsedClassAmounts: Record<string, number> | undefined;
    if (rulePricingMode === "per_class") {
      const targetList = ruleApplicableMode === "specific" ? ruleSelectedClasses : availableClasses;
      const map: Record<string, number> = {};
      targetList.forEach((cls) => {
        const raw = ruleClassAmounts[cls];
        if (raw !== undefined && raw.trim() !== "") {
          const val = parseFloat(raw);
          if (!isNaN(val) && val >= 0) {
            map[cls] = val;
          }
        }
      });
      if (Object.keys(map).length > 0) {
        parsedClassAmounts = map;
      }
    }

    const applicableClasses =
      isUsthadRole && activeUsthadSession
        ? [normalizeFeeClassKey(activeUsthadSession.classLevel)]
        : ruleApplicableMode === "specific"
        ? ruleSelectedClasses
        : [];

    if (editingRuleId) {
      setFeeRules((prev) =>
        prev.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                title: ruleTitle.trim(),
                amount: amt,
                scope: ruleScope,
                mandatoryForExam: ruleWithholdOnPending,
                withholdOnPending: ruleWithholdOnPending,
                applicableClasses,
                classAmounts: parsedClassAmounts,
              }
            : r
        )
      );
      setSuccessMsg(`"${ruleTitle.trim()}" പുതുക്കി!`);
    } else {
      const created: FeeRule = {
        id: `fee_custom_${Date.now().toString(36)}`,
        title: ruleTitle.trim(),
        amount: amt,
        scope: ruleScope,
        academicYear: academicYear || "2025-2026",
        mandatoryForExam: ruleWithholdOnPending,
        withholdOnPending: ruleWithholdOnPending,
        applicableClasses,
        classAmounts: parsedClassAmounts,
        ...(isUsthadRole && activeUsthadSession
          ? {
              createdByUsthadId: activeUsthadSession.id,
              createdByName: activeUsthadSession.name,
            }
          : {}),
      };
      setFeeRules((prev) => [...prev, created]);
      setSuccessMsg(`"${created.title}" പുതിയ ഫീസ് ഇനം ചേർത്തു!`);
    }
    setIsRuleModalOpen(false);
    setEditingRuleId(null);
  };

  const handleConfirmDeleteRule = () => {
    if (!deleteConfirmRule) return;
    const ruleId = deleteConfirmRule.rule.id;
    const ruleTitleDel = deleteConfirmRule.rule.title;
    const deletedCount = deleteConfirmRule.paymentCount;
    setFeeRules((prev) => prev.filter((r) => r.id !== ruleId));
    setPayments((prev) => prev.filter((p) => p.feeRuleId !== ruleId));
    setSuccessMsg(
      deletedCount > 0
        ? `"${ruleTitleDel}" ഇനവും ബന്ധപ്പെട്ട ${deletedCount} രസീതുകളും ഒഴിവാക്കി.`
        : `"${ruleTitleDel}" ഫീസ് ഇനം ഒഴിവാക്കി.`
    );
    setDeleteConfirmRule(null);
  };

  const handleSaveAccountant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim() || !accPin.trim()) return;
    if (editingAccId) {
      setAccountants((prev) =>
        prev.map((a) =>
          a.id === editingAccId
            ? { ...a, name: accName.trim(), phone: accPhone.trim(), pin: accPin.trim() }
            : a
        )
      );
    } else {
      const newAcc: AccountantProfile = {
        id: `acc_${Date.now()}`,
        name: accName.trim(),
        phone: accPhone.trim(),
        pin: accPin.trim(),
        canCollectFees: true,
        canIssueReceipts: true,
        canReleaseWithheld: false,
        isActive: true,
      };
      setAccountants((prev) => [...prev, newAcc]);
    }
    setIsAccountantEditorOpen(false);
    setEditingAccId(null);
    setAccName("");
    setAccPhone("");
    setAccPin("1234");
  };

  const handleWhatsAppShareReceipt = (rec: CombinedReceiptPreview) => {
    const dt = new Date(rec.date).toLocaleDateString("ml-IN");
    const lines = [
      `*${madrasaName}*`,
      `ഫീസ് രസീത് (${rec.receiptNo}) · ${dt}`,
      `വിദ്യാർത്ഥി: *${rec.studentName}* (${rec.classLevel} Div ${rec.division})`,
      ...rec.items.map((it) => `• ${it.feeTitle}: ₹${it.paidAmount}`),
      `ആകെ വകയിരുത്തിയത്: *₹${rec.totalPaid}* (${rec.paymentMode.toUpperCase()})`,
      rec.changeReturned && rec.changeReturned > 0
        ? `തന്നത് ₹${rec.tenderedAmount} · തിരിച്ചു നൽകിയ ബാക്കി: ₹${rec.changeReturned}`
        : "",
      rec.changePending && rec.changePending > 0
        ? `തന്നത് ₹${rec.tenderedAmount} · പിന്നീട് തിരിച്ചു നൽകാനുള്ള ബാക്കി: ₹${rec.changePending}`
        : "",
      rec.remainingTotalDue > 0
        ? `ഇനി ആകെ ബാക്കി: ₹${rec.remainingTotalDue}`
        : `സ്റ്റാറ്റസ്: കുടിശ്ശികയില്ല ✓`,
      `സ്വീകരിച്ചത്: ${rec.collectedByName}`,
    ]
      .filter(Boolean)
      .join("\n");

    const stObj = students.find((s) => s.id === rec.studentId);
    const digits = String(stObj?.phone || "").replace(/\D/g, "");
    const url =
      digits.length >= 10
        ? `https://wa.me/91${digits.slice(-10)}?text=${encodeURIComponent(lines)}`
        : `https://wa.me/?text=${encodeURIComponent(lines)}`;
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const filteredLedgerPayments = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    const base = isUsthadRole
      ? payments.filter(
          (p) =>
            normalizeHubClass(p.classLevel) ===
            normalizeHubClass(activeUsthadSession?.classLevel)
        )
      : payments;
    if (!q) return base;
    return base.filter((p) =>
      [p.studentName, p.receiptNo, p.feeTitle, p.collectedByName, p.notes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [payments, ledgerSearch, isUsthadRole, activeUsthadSession]);

  const filteredLedgerRefunds = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    const base = isUsthadRole
      ? refunds.filter(
          (rf) =>
            normalizeHubClass(rf.classLevel) ===
            normalizeHubClass(activeUsthadSession?.classLevel)
        )
      : refunds;
    if (!q) return base;
    return base.filter((rf) =>
      [rf.studentName, rf.receiptNo, rf.createdByName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [refunds, ledgerSearch, isUsthadRole, activeUsthadSession]);

  const selectedStudentHistory = useMemo(() => {
    if (!selectedStudent) return [];
    const items: Array<{
      id: string;
      kind: "payment" | "refund_pending" | "refund_event";
      date: string;
      title: string;
      subtitle: string;
      amount: number;
      refundRec?: FeeRefundRecord;
    }> = [];

    payments
      .filter((p) => p.studentId === selectedStudent.id)
      .forEach((p) => {
        items.push({
          id: `hist_pay_${p.id}`,
          kind: "payment",
          date: p.date,
          title: p.feeTitle,
          subtitle: `${p.receiptNo} · ${p.paymentMode.toUpperCase()} · ${p.collectedByName}${
            p.tenderedAmount && p.tenderedAmount > p.paidAmount
              ? ` (തന്നത് ₹${p.tenderedAmount})`
              : ""
          }`,
          amount: p.paidAmount,
        });
      });

    refunds
      .filter((rf) => rf.studentId === selectedStudent.id)
      .forEach((rf) => {
        const rem = Math.max(0, rf.changeOwed - rf.changeReturned);
        items.push({
          id: `hist_rf_${rf.id}`,
          kind: "refund_pending",
          date: rf.createdAt,
          title:
            rf.status === "returned"
              ? `ചില്ലറ തിരിച്ചു നൽകി (₹${rf.changeOwed})`
              : `തിരിച്ചു നൽകാനുള്ള ബാക്കി: ₹${rem} / ₹${rf.changeOwed}`,
          subtitle: `രസീത് ${rf.receiptNo} · തന്നത് ₹${rf.tenderedAmount} · ഫീസ് ₹${rf.appliedAmount}`,
          amount: rem > 0 ? rem : rf.changeOwed,
          refundRec: rf,
        });
        (rf.events || []).forEach((ev) => {
          items.push({
            id: `hist_rfev_${ev.id}`,
            kind: "refund_event",
            date: ev.date,
            title: `ബാക്കി തിരിച്ചു നൽകി (${ev.mode.toUpperCase()})`,
            subtitle: `${rf.receiptNo} · ${ev.handledByName}${ev.notes ? ` · ${ev.notes}` : ""}`,
            amount: ev.amount,
          });
        });
      });

    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [selectedStudent, payments, refunds]);

  const pendingFilteredStudents = useMemo(() => {
    return scopedStudents.filter((st) => {
      const bal = studentBalanceMap.get(st.id);
      if (!bal) return false;
      if (pendingRuleFilter === "all") return bal.balanceDue > 0;
      return bal.pendingRules.some((pr) => pr.rule.id === pendingRuleFilter && pr.due > 0);
    });
  }, [scopedStudents, studentBalanceMap, pendingRuleFilter]);

  const surface = isDark
    ? "bg-slate-900 text-slate-100 border-slate-800"
    : "bg-white text-slate-900 border-slate-200";
  const inputCls = isDark
    ? "bg-slate-950 border-slate-700 text-white"
    : "bg-slate-50 border-slate-300 text-slate-900";

  return (
    <div
      className={`max-w-7xl mx-auto p-3.5 sm:p-6 space-y-4 ${surface} rounded-3xl border shadow-xl`}
    >
      {/* Header */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 transition ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
              title="സെൻട്രൽ ഹബ്ബിലേക്ക് മടങ്ങുക"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">സെൻട്രൽ ഹബ്</span>
            </button>
          )}
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold truncate">
              മദ്റസ ഫീസ് & ഹദിയ കളക്ഷൻ സ്യൂട്ട്
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              റോൾ:{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">{currentRoleName}</strong> ·
              ലഭിച്ചത് ₹{metrics.totalCollected} · കുടിശ്ശിക {metrics.pendingCount} പേർ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAccountantRole ? (
            <button
              type="button"
              onClick={() => setAccountantSession(null)}
              className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer transition"
            >
              അക്കൗണ്ടന്റ് ലോഗ് ഔട്ട്
            </button>
          ) : !isSadarRole && accountants.length > 0 && !activeUsthadSession ? (
            <div className="flex items-center gap-1.5">
              <input
                type="password"
                maxLength={6}
                value={accountantPinInput}
                onChange={(e) => setAccountantPinInput(e.target.value)}
                placeholder="അക്കൗണ്ടന്റ് PIN"
                className={`w-28 h-9 px-2.5 rounded-xl border text-xs font-mono font-bold outline-none ${inputCls}`}
              />
              <button
                type="button"
                onClick={() => {
                  const found = accountants.find(
                    (a) => a.pin.trim() === accountantPinInput.trim() && a.isActive
                  );
                  if (found) {
                    setAccountantSession(found);
                    setAccountantPinInput("");
                    setAccountantLoginError("");
                  } else {
                    setAccountantLoginError("തെറ്റായ PIN");
                  }
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                ലോഗിൻ
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Compact 1-Line Status Bar + Details Toggle */}
      <div
        className={`print:hidden rounded-2xl border px-3.5 py-2 flex items-center justify-between gap-2 ${
          isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold tabular-nums">
          <span className="text-emerald-600">ആകെ: ₹{metrics.totalCollected}</span>
          <span className="text-slate-300">·</span>
          <span className="text-rose-600">ബാക്കി: ₹{metrics.totalDue}</span>
          {metrics.totalPendingChangeOwed > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => {
                  setPendingViewFilter("refunds");
                  setActiveTab("pending");
                }}
                className="text-amber-600 font-extrabold underline decoration-dotted cursor-pointer"
              >
                തിരിച്ചു നൽകാൻ: ₹{metrics.totalPendingChangeOwed}
              </button>
            </>
          )}
          <span className="hidden sm:inline text-slate-300">·</span>
          <span className="hidden sm:inline text-blue-600">Cash: ₹{metrics.cashTotal}</span>
          <span className="hidden sm:inline text-slate-300">·</span>
          <span className="hidden sm:inline text-purple-600">UPI/Bank: ₹{metrics.digitalTotal}</span>
        </div>
        <button
          type="button"
          onClick={() => setShowSummaryDetails((v) => !v)}
          className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
        >
          <span>{showSummaryDetails ? "ചുരുക്കുക" : "വിശദാംശങ്ങൾ"}</span>
          {showSummaryDetails ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {showSummaryDetails && (
        <div className="print:hidden grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className={`p-3 rounded-2xl border ${surface}`}>
            <span className="text-[11px] text-slate-500 font-semibold block">ഇന്നത്തെ കളക്ഷൻ</span>
            <span className="text-lg font-black font-mono text-emerald-600 tabular-nums">
              ₹{metrics.todayTotal}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${surface}`}>
            <span className="text-[11px] text-slate-500 font-semibold block">ക്യാഷ് / ഡിജിറ്റൽ</span>
            <span className="text-xs font-bold font-mono mt-1 block tabular-nums">
              ₹{metrics.cashTotal} / ₹{metrics.digitalTotal}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${surface}`}>
            <span className="text-[11px] text-slate-500 font-semibold block">കുടിശ്ശികയുള്ളവർ</span>
            <span className="text-lg font-black font-mono text-rose-600 tabular-nums">
              {metrics.pendingCount} / {scopedStudents.length}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${surface}`}>
            <span className="text-[11px] text-slate-500 font-semibold block">
              {metrics.totalPendingChangeOwed > 0 ? "തിരിച്ചു നൽകാനുള്ള ചില്ലറ" : "ഉസ്താദ് ഹദിയ"}
            </span>
            <span
              className={`text-lg font-black font-mono tabular-nums ${
                metrics.totalPendingChangeOwed > 0 ? "text-amber-600" : "text-amber-600"
              }`}
            >
              ₹{metrics.totalPendingChangeOwed > 0 ? metrics.totalPendingChangeOwed : metrics.hadiyaTotal}
            </span>
          </div>
        </div>
      )}

      {accountantLoginError && (
        <div className="print:hidden p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-700 text-xs font-bold">
          {accountantLoginError}
        </div>
      )}

      {(isOfflineOrPending || queuedNotice) && (
        <div className="print:hidden p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-extrabold">⏳ ഫീസ് വിവരങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി</p>
              {queuedNotice && <p className="text-[11px] text-amber-800 mt-0.5">{queuedNotice}</p>}
            </div>
          </div>
          {onRetryCloudSync && (
            <button
              type="button"
              disabled={isCloudSyncing || !isOnlineNet}
              onClick={onRetryCloudSync}
              className="min-h-[34px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-[11px] font-extrabold cursor-pointer shrink-0"
            >
              {isCloudSyncing ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}
            </button>
          )}
        </div>
      )}

      {successMsg && !isOfflineOrPending && (
        <div className="print:hidden p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Wrapping Navigation Tabs (Hidden on mobile to avoid duplication with bottom pill nav) */}
      <div className="print:hidden hidden md:flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("collection")}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "collection"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          }`}
        >
          <CreditCard className="w-4 h-4 shrink-0" />
          <span>ഫീസ് കളക്ഷൻ</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pending")}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "pending"
              ? "bg-rose-600 text-white shadow-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">
            പെൻഡിംഗ് ({metrics.pendingCount}
            {metrics.pendingRefundCount > 0 ? ` + ${metrics.pendingRefundCount}` : ""})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ledgers")}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "ledgers"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          }`}
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">രസീത് ലെഡ്ജർ ({metrics.receiptsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("reports")}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "reports"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          }`}
        >
          <TrendingUp className="w-4 h-4 shrink-0" />
          <span>റിപ്പോർട്ട്</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("hadiya")}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "hadiya"
              ? "bg-amber-600 text-white shadow-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>ഉസ്താദ് ഹദിയ</span>
        </button>

        {(isSadarRole || canCreateFees) && (
          <button
            type="button"
            onClick={() => setActiveTab("rules")}
            className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "rules"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
            }`}
          >
            <Building className="w-4 h-4 shrink-0" />
            <span>ഫീസ് ഇനങ്ങൾ</span>
          </button>
        )}

        {isSadarRole && (
          <button
            type="button"
            onClick={() => setActiveTab("accountants")}
            className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "accountants"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>അക്കൗണ്ടന്റ്</span>
          </button>
        )}
      </div>

      {/* TAB 1: UNIFIED COLLECTION WITH AUTO-ALLOCATION, CHANGE OWED & STUDENT HISTORY */}
      {activeTab === "collection" && (
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="കുട്ടിയെ തിരയുക (പേര് / അഡ്മിഷൻ / ഫോൺ)..."
                className={`w-full min-h-[44px] pl-9 pr-3 rounded-xl border text-xs font-medium outline-none ${inputCls}`}
              />
            </div>

            <div
              className={`max-h-[490px] overflow-y-auto rounded-2xl border divide-y ${
                isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
              }`}
            >
              {scopedStudents
                .filter((st) => {
                  if (!searchQuery.trim()) return true;
                  const q = searchQuery.trim().toLowerCase();
                  return [st.name, st.admissionNumber, st.phone, st.fatherName]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase()
                    .includes(q);
                })
                .slice(0, 60)
                .map((st) => {
                  const bal = studentBalanceMap.get(st.id);
                  const isSel = selectedStudent?.id === st.id;
                  const refundOwed = pendingRefundByStudentId.get(st.id)?.totalPending || 0;
                  return (
                    <button
                      type="button"
                      key={st.id}
                      onClick={() => handleSelectStudent(st)}
                      className={`w-full p-3 flex items-center justify-between gap-3 cursor-pointer text-left transition ${
                        isSel
                          ? isDark
                            ? "bg-emerald-950/60"
                            : "bg-emerald-50"
                          : isDark
                          ? "hover:bg-slate-800/50"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-extrabold text-xs truncate">{st.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {normalizeHubClass(st.classLevel)} · Div{" "}
                          {normalizeHubDivision(st.division)}
                          {st.admissionNumber ? ` · Adm ${st.admissionNumber}` : ""}
                          {refundOwed > 0 && (
                            <span className="text-amber-600 font-extrabold">
                              {" "}
                              · തിരിച്ചു നൽകാൻ ₹{refundOwed}
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-mono font-bold shrink-0 tabular-nums ${
                          bal?.isFullyPaid
                            ? isOfflineOrPending
                              ? "text-amber-700"
                              : "text-emerald-600"
                            : "text-rose-600"
                        }`}
                      >
                        {bal?.isFullyPaid
                          ? isOfflineOrPending
                            ? "⏳ സിങ്ക് ബാക്കി"
                            : "അടച്ചു ✓"
                          : `ബാക്കി ₹${bal?.balanceDue}`}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {selectedStudent ? (
              <>
                <form
                  onSubmit={handleCollectPayment}
                  className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${
                    isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                        {selectedStudent.name}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {normalizeHubClass(selectedStudent.classLevel)} · Div{" "}
                        {normalizeHubDivision(selectedStudent.division)}
                        {selectedStudent.fatherName ? ` · ${selectedStudent.fatherName}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 block">ആകെ ബാക്കി</span>
                      <span className="text-base font-extrabold font-mono text-rose-600 tabular-nums">
                        ₹{studentBalanceMap.get(selectedStudent.id)?.balanceDue || 0}
                      </span>
                    </div>
                  </div>

                  {/* Pending Change Owed Alert Banner */}
                  {(pendingRefundByStudentId.get(selectedStudent.id)?.totalPending || 0) > 0 && (
                    <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 text-xs text-amber-950 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-extrabold">
                          തിരിച്ചു കൊടുക്കാനുള്ള ബാക്കി: ₹
                          {pendingRefundByStudentId.get(selectedStudent.id)?.totalPending}
                        </p>
                        <p className="text-[11px] opacity-85">
                          മുമ്പ് അധികം നൽകിയ തുകയിലെ ചില്ലറ തിരിച്ചു നൽകുമ്പോൾ അടയാളപ്പെടുത്തുക.
                        </p>
                      </div>
                      {(() => {
                        const firstOpen = pendingRefundByStudentId
                          .get(selectedStudent.id)
                          ?.records.find(
                            (r) => r.status !== "returned" && r.changeOwed - r.changeReturned > 0
                          );
                        if (!firstOpen) return null;
                        const rem = firstOpen.changeOwed - firstOpen.changeReturned;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundTarget(firstOpen);
                              setRefundAmountDraft(String(rem));
                              setRefundModeDraft("cash");
                              setRefundNotesDraft("");
                            }}
                            className="min-h-[38px] px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>തിരിച്ചു നൽകി (₹{rem})</span>
                          </button>
                        );
                      })()}
                    </div>
                  )}

                  {/* Amount & Payment Mode Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        കുട്ടി തന്ന തുക (₹) — ഉദാ: 1000 *
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        required
                        value={customPayAmount}
                        onChange={(e) => setCustomPayAmount(e.target.value)}
                        placeholder={String(
                          selectedStudentPendingTotalChecked ||
                            studentBalanceMap.get(selectedStudent.id)?.balanceDue ||
                            500
                        )}
                        className={`w-full min-h-[44px] px-3 rounded-xl border text-base font-mono font-bold outline-none tabular-nums ${inputCls}`}
                      />
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {[500, 1000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCustomPayAmount(String(preset))}
                            className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-mono font-bold cursor-pointer"
                          >
                            ₹{preset}
                          </button>
                        ))}
                        {selectedStudentPendingTotalChecked > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCustomPayAmount(String(selectedStudentPendingTotalChecked))
                            }
                            className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono font-bold cursor-pointer"
                          >
                            കൃത്യം ₹{selectedStudentPendingTotalChecked}
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">പേയ്‌മെന്റ് രീതി</label>
                      <select
                        value={paymentMode}
                        onChange={(e) =>
                          setPaymentMode(e.target.value as "cash" | "upi" | "bank")
                        }
                        className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold outline-none ${inputCls}`}
                      >
                        <option value="cash">ക്യാഷ് (Cash)</option>
                        <option value="upi">UPI / QR Scan</option>
                        <option value="bank">ബാങ്ക് ട്രാൻസ്ഫർ</option>
                      </select>
                    </div>
                  </div>

                  {/* Unified Checklist (No 2-tab switch) */}
                  <div
                    className={`rounded-2xl border p-3 space-y-2 ${
                      isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold">
                        അടയ്ക്കേണ്ട ഫീസ് ഇനങ്ങൾ (ചെക്ക്ബോക്സ് മാറ്റാം)
                      </span>
                      {(studentBalanceMap.get(selectedStudent.id)?.pendingRules.length || 0) > 1 && (
                        <button
                          type="button"
                          onClick={() => handleSelectStudent(selectedStudent)}
                          className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer"
                        >
                          എല്ലാം തിരഞ്ഞെടുക്കുക
                        </button>
                      )}
                    </div>

                    <div
                      className={`divide-y rounded-xl border overflow-hidden ${
                        isDark
                          ? "border-slate-800 divide-slate-800"
                          : "border-slate-200 divide-slate-100"
                      }`}
                    >
                      {(studentBalanceMap.get(selectedStudent.id)?.pendingRules || []).map(
                        ({ rule, due }) => {
                          const isChecked = checkedRuleIds.includes(rule.id);
                          const allocItem = allocationPreview?.items.find(
                            (x) => x.rule.id === rule.id
                          );
                          return (
                            <div
                              key={rule.id}
                              className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                                isChecked ? "" : "opacity-60"
                              }`}
                            >
                              <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleRuleCheckbox(rule.id)}
                                  className="w-4 h-4 rounded accent-emerald-600 shrink-0 cursor-pointer"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold truncate">{rule.title}</p>
                                  <p className="text-[11px] text-slate-500 tabular-nums">
                                    ബാക്കി ₹{due}
                                    {allocItem && (
                                      <span className="text-emerald-600 font-bold ml-1.5">
                                        → ഇപ്പോൾ ₹{allocItem.applied}
                                        {allocItem.balanceAfter > 0
                                          ? ` (ശേഷിക്കുന്നത് ₹${allocItem.balanceAfter})`
                                          : " ✓"}
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </label>
                              <button
                                type="button"
                                onClick={() => handleIsolateRule(rule.id)}
                                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-emerald-600 text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                ഇത് മാത്രം
                              </button>
                            </div>
                          );
                        }
                      )}

                      {(studentBalanceMap.get(selectedStudent.id)?.pendingRules.length || 0) ===
                        0 && (
                        <div className="px-3 py-2.5 text-xs font-bold text-emerald-600">
                          എല്ലാ നിശ്ചിത ഫീസുകളും അടച്ചു തീർന്നു ✓
                        </div>
                      )}

                      {/* Open Hadiya row */}
                      <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checkedRuleIds.includes(openHadiyaRule.id)}
                            onChange={() => toggleRuleCheckbox(openHadiyaRule.id)}
                            className="w-4 h-4 rounded accent-amber-600 shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-amber-700 dark:text-amber-400 truncate">
                              {openHadiyaRule.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              ഓപ്പൺ തുക — ഹദിയ മാത്രം സ്വീകരിക്കാൻ ടിക്ക് ചെയ്യുക
                            </p>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleIsolateRule(openHadiyaRule.id)}
                          className="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          ഹദിയ മാത്രം
                        </button>
                      </div>
                    </div>

                    {checkedRuleIds.includes(openHadiyaRule.id) && (
                      <div className="pt-1">
                        <label className="block text-[11px] font-bold mb-1">
                          ഏത് ഉസ്താദിനുള്ള ഹദിയയാണ്? (ഓപ്ഷണൽ)
                        </label>
                        <select
                          value={hadiyaRecipientUsthad}
                          onChange={(e) => setHadiyaRecipientUsthad(e.target.value)}
                          className={`w-full min-h-[40px] px-3 rounded-xl border text-xs font-bold outline-none ${inputCls}`}
                        >
                          <option value="">-- പൊതു ഹദിയ ഫണ്ട് / ക്ലാസ് ഉസ്താദ് --</option>
                          {usthads.map((u) => (
                            <option key={u.id} value={u.name}>
                              {u.name} ({u.classLevel})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Allocation Summary & Excess Change Calculator */}
                  {allocationPreview &&
                    (allocationPreview.items.length > 0 || allocationPreview.changeToReturn > 0) && (
                      <div
                        className={`p-3 rounded-2xl border space-y-2.5 text-xs ${
                          isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"
                        }`}
                      >
                        {allocationPreview.items.length > 0 && (
                          <div className="space-y-1">
                            <p className="font-extrabold">വകയിരുത്തുന്ന ക്രമം:</p>
                            {allocationPreview.items.map((it) => (
                              <div
                                key={it.rule.id}
                                className="flex items-center justify-between gap-2 tabular-nums"
                              >
                                <span className="truncate">{it.rule.title}</span>
                                <span className="font-mono font-bold text-emerald-600">
                                  ₹{it.applied}
                                </span>
                              </div>
                            ))}
                            <div className="pt-1 border-t border-slate-200 dark:border-slate-700 flex justify-between font-extrabold tabular-nums">
                              <span>ആകെ വകയിരുത്തിയത്:</span>
                              <span className="font-mono text-emerald-600">
                                ₹{allocationPreview.totalApplied}
                              </span>
                            </div>
                          </div>
                        )}

                        {allocationPreview.changeToReturn > 0 && (
                          <div className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 rounded-xl text-amber-950 dark:text-amber-200 space-y-2">
                            <div className="flex items-center justify-between font-extrabold tabular-nums">
                              <span>തിരിച്ചു നൽകാനുള്ള ബാക്കി (Change):</span>
                              <span className="font-mono text-base font-black">
                                ₹{allocationPreview.changeToReturn}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => setChangeHandling("returned_now")}
                                className={`min-h-[38px] px-2.5 rounded-lg border text-left text-[11px] font-bold cursor-pointer transition ${
                                  changeHandling === "returned_now"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white dark:bg-slate-900 border-amber-300"
                                }`}
                              >
                                ഇപ്പോൾ തന്നെ തിരിച്ചു നൽകി ✓
                              </button>
                              <button
                                type="button"
                                onClick={() => setChangeHandling("pending_later")}
                                className={`min-h-[38px] px-2.5 rounded-lg border text-left text-[11px] font-bold cursor-pointer transition ${
                                  changeHandling === "pending_later"
                                    ? "bg-amber-600 text-white border-amber-600"
                                    : "bg-white dark:bg-slate-900 border-amber-300"
                                }`}
                              >
                                പിന്നീട് തിരിച്ചു നൽകാനുണ്ട്
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  <div>
                    <label className="block text-xs font-bold mb-1">കുറിപ്പുകൾ (Optional)</label>
                    <input
                      type="text"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      placeholder="ഉദാ: നവംബർ മാസം..."
                      className={`w-full min-h-[44px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
                    />
                  </div>

                  {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}

                  <button
                    type="submit"
                    className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer transition"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>പണം സ്വീകരിച്ച് രസീത് നൽകുക</span>
                  </button>
                </form>

                {/* Collapsible Per-Student Transaction History */}
                <div
                  className={`rounded-3xl border overflow-hidden ${
                    isDark ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setShowStudentHistory((v) => !v)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 transition"
                  >
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-slate-500" />
                      <span className="text-xs font-extrabold">
                        {selectedStudent.name} — ഇടപാട് ചരിത്രം ({selectedStudentHistory.length})
                      </span>
                    </div>
                    {showStudentHistory ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>

                  {showStudentHistory && (
                    <div
                      className={`border-t divide-y max-h-64 overflow-y-auto ${
                        isDark
                          ? "border-slate-800 divide-slate-800"
                          : "border-slate-100 divide-slate-100"
                      }`}
                    >
                      {selectedStudentHistory.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 text-center">
                          ഇതുവരെ ഇടപാടുകളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.
                        </p>
                      ) : (
                        selectedStudentHistory.map((item) => (
                          <div
                            key={item.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p
                                className={`font-bold truncate ${
                                  item.kind === "refund_pending" &&
                                  item.refundRec?.status !== "returned"
                                    ? "text-amber-600"
                                    : item.kind === "refund_event"
                                    ? "text-teal-600"
                                    : ""
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {new Date(item.date).toLocaleDateString("ml-IN")} · {item.subtitle}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`font-mono font-bold tabular-nums ${
                                  item.kind === "refund_pending" &&
                                  item.refundRec?.status !== "returned"
                                    ? "text-amber-600"
                                    : item.kind === "refund_event"
                                    ? "text-teal-600"
                                    : "text-emerald-600"
                                }`}
                              >
                                ₹{item.amount}
                              </span>
                              {item.kind === "refund_pending" &&
                                item.refundRec &&
                                item.refundRec.status !== "returned" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const rem = Math.max(
                                        0,
                                        item.refundRec!.changeOwed - item.refundRec!.changeReturned
                                      );
                                      setRefundTarget(item.refundRec!);
                                      setRefundAmountDraft(String(rem));
                                      setRefundModeDraft("cash");
                                      setRefundNotesDraft("");
                                    }}
                                    className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    തിരിച്ചു നൽകി
                                  </button>
                                )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div
                className={`p-12 rounded-3xl border text-center space-y-3 ${
                  isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                }`}
              >
                <Wallet className="w-12 h-12 mx-auto text-slate-400" />
                <p className="font-bold text-sm">
                  ഇടപാടുകൾ നടത്താൻ ഇടതുവശത്ത് നിന്ന് ഒരു കുട്ടിയെ തിരഞ്ഞെടുക്കുക
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PENDING DUES & PENDING REFUNDS */}
      {activeTab === "pending" && (
        <div className="print:hidden space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPendingViewFilter("dues")}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer transition ${
                  pendingViewFilter === "dues"
                    ? "bg-rose-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                ഫീസ് കുടിശ്ശിക ({metrics.pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setPendingViewFilter("refunds")}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer transition ${
                  pendingViewFilter === "refunds"
                    ? "bg-amber-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                തിരിച്ചു നൽകാനുള്ള ചില്ലറ ({pendingRefundRecords.length})
              </button>
            </div>

            {pendingViewFilter === "dues" && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={pendingRuleFilter}
                  onChange={(e) => setPendingRuleFilter(e.target.value)}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold outline-none ${inputCls}`}
                >
                  <option value="all">എല്ലാ ഫീസ് ഇനങ്ങളും (ആകെ കുടിശ്ശിക)</option>
                  {visibleRules
                    .filter((r) => !r.isHadiya && r.amount > 0)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                </select>
                <span className="text-xs font-mono font-bold text-rose-600 tabular-nums">
                  {pendingFilteredStudents.length} പേർ · ₹{metrics.totalDue}
                </span>
              </div>
            )}
          </div>

          {pendingViewFilter === "dues" ? (
            <div
              className={`rounded-2xl border overflow-hidden divide-y ${
                isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
              }`}
            >
              {pendingFilteredStudents.length === 0 ? (
                <div className="p-10 text-center text-emerald-600 font-bold text-xs">
                  കുടിശ്ശികയുള്ള കുട്ടികളാരും ഇല്ല ✓
                </div>
              ) : (
                pendingFilteredStudents.map((st) => {
                  const bal = studentBalanceMap.get(st.id);
                  const due =
                    pendingRuleFilter === "all"
                      ? bal?.balanceDue || 0
                      : bal?.pendingRules.find((pr) => pr.rule.id === pendingRuleFilter)?.due || 0;
                  return (
                    <div key={st.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-xs sm:text-sm truncate">{st.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {normalizeHubClass(st.classLevel)} · Div{" "}
                          {normalizeHubDivision(st.division)}
                          {st.phone ? ` · Ph: ${st.phone}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono font-extrabold text-rose-600 tabular-nums">
                          ബാലൻസ്: ₹{due}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectStudent(
                              st,
                              pendingRuleFilter === "all" ? undefined : pendingRuleFilter
                            );
                            setActiveTab("collection");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <span>സ്വീകരിക്കുക</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div
              className={`rounded-2xl border overflow-hidden divide-y ${
                isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
              }`}
            >
              {pendingRefundRecords.length === 0 ? (
                <div className="p-10 text-center text-emerald-600 font-bold text-xs">
                  തിരിച്ചു നൽകാനുള്ള ബാക്കി ചില്ലറയൊന്നും ഇല്ല ✓
                </div>
              ) : (
                pendingRefundRecords.map((rf) => {
                  const rem = Math.max(0, rf.changeOwed - rf.changeReturned);
                  return (
                    <div
                      key={rf.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">
                          {rf.studentName}{" "}
                          <span className="text-xs font-normal text-slate-500">
                            ({rf.classLevel} · Div {rf.division})
                          </span>
                        </p>
                        <p className="text-slate-500 mt-0.5 tabular-nums">
                          രസീത് {rf.receiptNo} · തന്നത് ₹{rf.tenderedAmount} · ഫീസ് ₹
                          {rf.appliedAmount} · തിരിച്ചു നൽകിയത് ₹{rf.changeReturned}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono font-black text-sm text-amber-600 tabular-nums">
                          ബാക്കി ₹{rem}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRefundTarget(rf);
                            setRefundAmountDraft(String(rem));
                            setRefundModeDraft("cash");
                            setRefundNotesDraft("");
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>തിരിച്ചു നൽകി</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LEDGERS (RECEIPTS + CHANGE OWED) */}
      {activeTab === "ledgers" && (
        <div className="print:hidden space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="രസീത് നമ്പർ, കുട്ടി, ഇനം തിരയുക..."
                className={`w-full min-h-[40px] pl-9 pr-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "എല്ലാം" },
                  { id: "receipts", label: `രസീതുകൾ (${filteredLedgerPayments.length})` },
                  { id: "refunds", label: `ചില്ലറ ബാക്കി (${filteredLedgerRefunds.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerFilter(tab.id)}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                    ledgerFilter === tab.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {ledgerFilter !== "receipts" && filteredLedgerRefunds.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-amber-700 dark:text-amber-400">
                ചില്ലറ ബാക്കി & തിരിച്ചു നൽകിയ രേഖകൾ ({filteredLedgerRefunds.length})
              </h4>
              <div
                className={`rounded-2xl border overflow-hidden divide-y ${
                  isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
                }`}
              >
                {filteredLedgerRefunds.map((rf) => {
                  const rem = Math.max(0, rf.changeOwed - rf.changeReturned);
                  return (
                    <div
                      key={rf.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-amber-600">{rf.receiptNo}</span>
                          <span className="font-bold">{rf.studentName}</span>
                          <span className="text-[11px] text-slate-500">
                            {rf.classLevel} ·{" "}
                            {rf.status === "returned"
                              ? "മുഴുവൻ തിരിച്ചു നൽകി ✓"
                              : `തിരിച്ചു നൽകാൻ ബാക്കി: ₹${rem}`}
                          </span>
                        </div>
                        <p className="text-slate-500 mt-0.5 tabular-nums">
                          തന്നത് ₹{rf.tenderedAmount} · ഫീസ് ₹{rf.appliedAmount} · ആകെ ചില്ലറ ₹
                          {rf.changeOwed} · തിരിച്ചു നൽകി ₹{rf.changeReturned}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {rf.status !== "returned" && rem > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundTarget(rf);
                              setRefundAmountDraft(String(rem));
                              setRefundModeDraft("cash");
                              setRefundNotesDraft("");
                            }}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>തിരിച്ചു നൽകി (₹{rem})</span>
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-600">തീർന്നു ✓</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {ledgerFilter !== "refunds" && (
            <div
              className={`rounded-2xl border overflow-hidden divide-y ${
                isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
              }`}
            >
              {filteredLedgerPayments.length === 0 ? (
                <div className="p-10 text-center text-slate-400">
                  ഇതുവരെ കളക്ഷൻ രേഖകളൊന്നും ഇല്ല.
                </div>
              ) : (
                filteredLedgerPayments.map((p) => {
                  const canModify =
                    isSadarRole ||
                    p.collectedById === activeUsthadSession?.id ||
                    p.collectedById === accountantSession?.id;
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-extrabold text-emerald-600">
                            {p.receiptNo}
                          </span>
                          <span className="font-bold">{p.studentName}</span>
                          <span className="text-[11px] text-slate-500">{p.classLevel}</span>
                        </div>
                        <p className="text-slate-500 mt-0.5">
                          {p.feeTitle} · {new Date(p.date).toLocaleDateString("ml-IN")} · ശേഖരിച്ചത്:{" "}
                          {p.collectedByName} ({p.paymentMode.toUpperCase()})
                          {p.tenderedAmount && p.tenderedAmount > p.paidAmount
                            ? ` · തന്നത് ₹${p.tenderedAmount}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right mr-1 tabular-nums">
                          <p className="font-extrabold font-mono text-sm text-emerald-600">
                            ₹{p.paidAmount}
                          </p>
                          {p.balanceAmount > 0 && (
                            <p className="text-[10px] text-rose-500 font-bold">
                              ബാലൻസ്: ₹{p.balanceAmount}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptPreview({
                              receiptNo: p.receiptNo,
                              date: p.date,
                              studentName: p.studentName,
                              classLevel: p.classLevel,
                              division: p.division,
                              paymentMode: p.paymentMode,
                              collectedByName: p.collectedByName,
                              studentId: p.studentId,
                              items: [p],
                              totalPaid: p.paidAmount,
                              tenderedAmount: p.tenderedAmount,
                              remainingTotalDue:
                                studentBalanceMap.get(p.studentId)?.balanceDue || p.balanceAmount,
                            })
                          }
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
                          title="രസീത് പ്രിന്റ്"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {canModify && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPayment(p);
                                setEditAmountDraft(String(p.paidAmount));
                                setEditModeDraft(p.paymentMode);
                                setEditNotesDraft(p.notes || "");
                              }}
                              className="p-2 rounded-xl text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                              title="തിരുത്തുക"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmPayment(p)}
                              className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              title="നീക്കം ചെയ്യുക"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: REPORTS (ITEM-WISE & CLASS-RESOLVED PAYERS / PENDING) */}
      {activeTab === "reports" && (
        <div className="print:hidden space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`p-4 rounded-2xl border ${surface}`}>
              <p className="text-xs text-slate-500 font-bold">ആകെ പിരിച്ച തുക</p>
              <p className="text-2xl font-black font-mono text-emerald-600 mt-1 tabular-nums">
                ₹{metrics.totalCollected}
              </p>
            </div>
            <div className={`p-4 rounded-2xl border ${surface}`}>
              <p className="text-xs text-slate-500 font-bold">ക്യാഷ് (Cash)</p>
              <p className="text-2xl font-black font-mono text-blue-600 mt-1 tabular-nums">
                ₹{metrics.cashTotal}
              </p>
            </div>
            <div className={`p-4 rounded-2xl border ${surface}`}>
              <p className="text-xs text-slate-500 font-bold">UPI / ബാങ്ക്</p>
              <p className="text-2xl font-black font-mono text-purple-600 mt-1 tabular-nums">
                ₹{metrics.digitalTotal}
              </p>
            </div>
            <div className={`p-4 rounded-2xl border ${surface}`}>
              <p className="text-xs text-slate-500 font-bold">ഇന്നത്തെ കളക്ഷൻ</p>
              <p className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
                ₹{metrics.todayTotal}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-extrabold text-sm">
              ഇനം തിരിഞ്ഞുള്ള കളക്ഷനും നൽകിയവരും (Item-wise Summary & Payers)
            </h4>
            {visibleRules.map((rule) => {
              const applicableScoped = scopedStudents.filter((st) =>
                isFeeRuleApplicableToClass(rule, st.classLevel)
              );
              const rulePayments = payments.filter(
                (p) =>
                  p.feeRuleId === rule.id &&
                  (!isUsthadRole ||
                    normalizeHubClass(p.classLevel) ===
                      normalizeHubClass(activeUsthadSession?.classLevel))
              );
              const totalCol = rulePayments.reduce((s, p) => s + p.paidAmount, 0);
              const paidStudents = applicableScoped
                .map((st) => ({
                  student: st,
                  paidAmt: studentBalanceMap.get(st.id)?.rulePaidMap[rule.id] || 0,
                }))
                .filter((x) => x.paidAmt > 0);
              const pendingForRule = !rule.isHadiya
                ? applicableScoped
                    .map((st) => {
                      const expectedAmt = resolveFeeAmountForClass(rule, st.classLevel);
                      if (expectedAmt <= 0) return { student: st, due: 0 };
                      return {
                        student: st,
                        due: Math.max(
                          0,
                          expectedAmt - (studentBalanceMap.get(st.id)?.rulePaidMap[rule.id] || 0)
                        ),
                      };
                    })
                    .filter((x) => x.due > 0)
                : [];
              const isExpanded = expandedReportRuleId === rule.id;
              const hasClassAmounts =
                Boolean(rule.classAmounts) && Object.keys(rule.classAmounts || {}).length > 0;

              return (
                <div
                  key={rule.id}
                  className={`rounded-2xl border overflow-hidden ${
                    isDark ? "border-slate-800" : "border-slate-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedReportRuleId(isExpanded ? null : rule.id)}
                    className="w-full p-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                  >
                    <div>
                      <p className="font-extrabold text-sm">{rule.title}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {paidStudents.length} പേർ നൽകി
                        {!rule.isHadiya ? ` · ${pendingForRule.length} പേർ ബാക്കി` : ""}
                        {rule.isHadiya
                          ? " · ഓപ്പൺ"
                          : hasClassAmounts
                          ? " · ക്ലാസ് വാരി തുക"
                          : ` · നിശ്ചിത തുക ₹${rule.amount}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-base text-emerald-600 tabular-nums">
                        ₹{totalCol}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/60 dark:bg-slate-950/60 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1.5">
                        <p className="font-extrabold text-emerald-600">
                          തന്നവർ ({paidStudents.length})
                        </p>
                        {paidStudents.length === 0 ? (
                          <p className="text-slate-400">ആരും അടച്ചിട്ടില്ല.</p>
                        ) : (
                          <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                            {paidStudents.map(({ student: st, paidAmt }) => (
                              <div
                                key={st.id}
                                className="px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <span className="font-bold truncate">
                                  {st.name}{" "}
                                  <span className="font-normal text-slate-400">
                                    ({normalizeHubClass(st.classLevel)})
                                  </span>
                                </span>
                                <span className="font-mono font-bold text-emerald-600 tabular-nums">
                                  ₹{paidAmt}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {!rule.isHadiya && (
                        <div className="space-y-1.5">
                          <p className="font-extrabold text-rose-600">
                            തരാനുള്ളവർ ({pendingForRule.length})
                          </p>
                          {pendingForRule.length === 0 ? (
                            isOfflineOrPending ? (
                              <p className="text-amber-700 font-bold">⏳ ക്ലൗഡ് സിങ്ക് ബാക്കി</p>
                            ) : (
                              <p className="text-emerald-600 font-bold">എല്ലാവരും അടച്ചു ✓</p>
                            )
                          ) : (
                            <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                              {pendingForRule.map(({ student: st, due }) => (
                                <div
                                  key={st.id}
                                  className="px-3 py-2 flex items-center justify-between gap-2"
                                >
                                  <span className="truncate">
                                    {st.name}{" "}
                                    <span className="text-slate-400">
                                      ({normalizeHubClass(st.classLevel)})
                                    </span>
                                  </span>
                                  <span className="font-mono font-bold text-rose-600 tabular-nums">
                                    ബാക്കി ₹{due}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: HADIYA */}
      {activeTab === "hadiya" && (
        <div className="print:hidden space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm sm:text-base">
              ഉസ്താദ് ഹദിയ & ഗുരുത്വപൂജ ലെഡ്ജർ
            </h3>
            <span className="text-xs font-mono font-bold text-amber-600 tabular-nums">
              ആകെ ഹദിയ: ₹{metrics.hadiyaTotal}
            </span>
          </div>
          <div
            className={`rounded-2xl border overflow-hidden divide-y ${
              isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
            }`}
          >
            {payments.filter((p) => p.isHadiya).length === 0 ? (
              <div className="p-10 text-center text-slate-400">
                ഇതുവരെ ഹദിയ രേഖകളൊന്നും ഇല്ല. കളക്ഷൻ ടാബിൽ 'ഉസ്താദ് ഹദിയ' ടിക്ക് ചെയ്ത് സ്വീകരിക്കാം.
              </div>
            ) : (
              payments
                .filter((p) => p.isHadiya)
                .map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold">
                        {p.studentName} →{" "}
                        <span className="text-amber-600">{p.hadiyaRecipient || "പൊതു ഹദിയ"}</span>
                      </p>
                      <p className="text-slate-500">
                        {p.receiptNo} · {new Date(p.date).toLocaleDateString("ml-IN")}
                      </p>
                    </div>
                    <span className="font-mono font-black text-sm text-amber-600 tabular-nums">
                      ₹{p.paidAmount}
                    </span>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* TAB 6: FEE RULES MANAGEMENT (CLASS-WISE APPLICABILITY, VARIABLE AMOUNTS & CASCADING DELETE) */}
      {activeTab === "rules" && (isSadarRole || canCreateFees) && (
        <div className="print:hidden space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">
                മദ്റസ ഫീസ് ഇനങ്ങളും നിയമങ്ങളും
              </h3>
              <p className="text-[11px] text-slate-500">
                സദർ അഡ്മിന് ക്ലാസ്സുകൾ തിരഞ്ഞെടുക്കാനും ഓരോ ക്ലാസ്സിനും വ്യത്യസ്ത തുക നൽകാനും കഴിയും
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateRuleModal}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>പുതിയ ഫീസ് ഇനം ചേർക്കുക</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleRules.map((rule) => {
              const triggersWithhold =
                rule.withholdOnPending === true ||
                (rule.withholdOnPending === undefined && rule.mandatoryForExam);
              const rulePayments = payments.filter((p) => p.feeRuleId === rule.id);
              const collectedForRule = rulePayments.reduce(
                (s, p) => s + (Number(p.paidAmount) || 0),
                0
              );
              const hasSpecificClasses =
                Array.isArray(rule.applicableClasses) &&
                rule.applicableClasses.length > 0 &&
                !rule.applicableClasses.includes("All");
              const hasClassAmounts =
                Boolean(rule.classAmounts) && Object.keys(rule.classAmounts || {}).length > 0;
              const canManageRule =
                !rule.isHadiya &&
                (isSadarRole ||
                  (isUsthadRole &&
                    Boolean(rule.createdByUsthadId) &&
                    rule.createdByUsthadId === activeUsthadSession?.id));

              return (
                <div
                  key={rule.id}
                  className={`p-4 rounded-2xl border space-y-1.5 ${
                    isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-extrabold text-xs sm:text-sm truncate">{rule.title}</h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono font-bold text-emerald-600 text-sm tabular-nums">
                        {rule.isHadiya
                          ? "ഓപ്പൺ"
                          : hasClassAmounts
                          ? "ക്ലാസ് വാരി"
                          : `₹${rule.amount}`}
                      </span>
                      {canManageRule && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditRuleModal(rule)}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950 cursor-pointer"
                            title="തിരുത്തുക"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirmRule({
                                rule,
                                paymentCount: rulePayments.length,
                                collectedTotal: collectedForRule,
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer"
                            title="ഇനം ഒഴിവാക്കുക"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {rule.scope === "per_student" ? "ഓരോ കുട്ടിക്കും" : "കുടുംബത്തിന്"} ·{" "}
                    {rule.isHadiya
                      ? "ഹദിയ"
                      : triggersWithhold
                      ? "പെൻഡിങ് ആയാൽ റിസൾട്ട് വിത്ത്ഹെൽഡ്"
                      : "ഓപ്ഷണൽ"}
                    {hasSpecificClasses
                      ? ` · ക്ലാസ്സ്: ${rule.applicableClasses!.join(", ")}`
                      : !rule.isHadiya
                      ? " · എല്ലാ ക്ലാസ്സുകൾക്കും"
                      : ""}
                    {rule.createdByName ? ` · ചേർത്തത്: ${rule.createdByName}` : ""}
                  </p>
                  {hasClassAmounts && (
                    <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                      {Object.entries(rule.classAmounts!)
                        .map(([cls, v]) => `${cls}: ₹${v}`)
                        .join(" · ")}
                    </p>
                  )}
                  {rulePayments.length > 0 && (
                    <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                      പിരിച്ചത്: ₹{collectedForRule} ({rulePayments.length} രസീത്)
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 7: ACCOUNTANTS */}
      {activeTab === "accountants" && isSadarRole && (
        <div className="print:hidden space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm sm:text-base">അക്കൗണ്ടന്റ് / ക്ലർക്ക് മാനേജർ</h3>
            <button
              type="button"
              onClick={() => {
                setEditingAccId(null);
                setAccName("");
                setAccPhone("");
                setAccPin("1234");
                setIsAccountantEditorOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>പുതിയ അക്കൗണ്ടന്റിനെ ചേർക്കുക</span>
            </button>
          </div>

          <div
            className={`rounded-2xl border overflow-hidden divide-y ${
              isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-100"
            }`}
          >
            {accountants.length === 0 ? (
              <div className="p-10 text-center text-slate-400">
                ഇതുവരെ അക്കൗണ്ടന്റുമാരെ ആരെയും ചേർത്തിട്ടില്ല.
              </div>
            ) : (
              accountants.map((acc) => (
                <div key={acc.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-sm">{acc.name}</p>
                    <p className="text-slate-500">
                      Ph: {acc.phone || "നൽകിയിട്ടില്ല"} · PIN:{" "}
                      <strong className="font-mono">{acc.pin}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAccountants((prev) => prev.filter((a) => a.id !== acc.id))}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* RULE CREATE/EDIT MODAL (CLASS SELECTION & CLASS-WISE VARIABLE AMOUNTS) */}
      {isRuleModalOpen && (
        <div className="print:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFeeRule}
            className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border p-5 space-y-4 ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                {editingRuleId ? "ഫീസ് ഇനം തിരുത്തുക" : "പുതിയ ഫീസ് ഇനം ചേർക്കുക"}
              </h3>
              <button
                type="button"
                onClick={() => setIsRuleModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingRuleId && payments.some((p) => p.feeRuleId === editingRuleId) && (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  ഈ ഇനത്തിൽ ഇതിനകം രസീതുകളുണ്ട്. തുക മാറ്റുന്നത് ഇനി വരാനുള്ള ബാലൻസ് കണക്കുകളെ ബാധിക്കും.
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">ഫീസിന്റെ പേര് *</label>
              <input
                type="text"
                required
                value={ruleTitle}
                onChange={(e) => setRuleTitle(e.target.value)}
                placeholder="ഉദാ: പരീക്ഷാ ഫീസ് (Term 2)"
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {rulePricingMode === "per_class" ? "ഡിഫോൾട്ട് തുക (₹) *" : "തുക (₹) *"}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={ruleAmount}
                  onChange={(e) => setRuleAmount(e.target.value)}
                  className={`w-full min-h-[44px] px-3 rounded-xl border font-mono font-bold text-xs outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">സ്കോപ്പ്</label>
                <select
                  value={ruleScope}
                  onChange={(e) => setRuleScope(e.target.value as "per_student" | "per_family")}
                  className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold outline-none ${inputCls}`}
                >
                  <option value="per_student">ഓരോ കുട്ടിക്കും</option>
                  <option value="per_family">കുടുംബത്തിന്</option>
                </select>
              </div>
            </div>

            {/* Sadar Class Applicability & Class-Wise Amounts */}
            {!isUsthadRole && (
              <div
                className={`p-3 rounded-2xl border space-y-3 ${
                  isDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="space-y-1.5">
                  <p className="text-xs font-extrabold">ഏതെല്ലാം ക്ലാസ്സുകൾക്ക് ബാധകമാണ്?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRuleApplicableMode("all")}
                      className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        ruleApplicableMode === "all"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      എല്ലാ ക്ലാസ്സുകൾക്കും
                    </button>
                    <button
                      type="button"
                      onClick={() => setRuleApplicableMode("specific")}
                      className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        ruleApplicableMode === "specific"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      തിരഞ്ഞെടുത്ത ക്ലാസ്സുകൾ
                    </button>
                  </div>

                  {ruleApplicableMode === "specific" && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                      {availableClasses.map((cls) => {
                        const checked = ruleSelectedClasses.includes(cls);
                        return (
                          <label
                            key={cls}
                            className={`px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
                              checked
                                ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 text-indigo-700 dark:text-indigo-300"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setRuleSelectedClasses((prev) =>
                                  prev.includes(cls) ? prev.filter((x) => x !== cls) : [...prev, cls]
                                )
                              }
                              className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span>{cls}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-extrabold">തുക നൽകുന്ന രീതി</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRulePricingMode("uniform")}
                      className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        rulePricingMode === "uniform"
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      എല്ലാ ക്ലാസ്സിനും ഒരേ തുക
                    </button>
                    <button
                      type="button"
                      onClick={() => setRulePricingMode("per_class")}
                      className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        rulePricingMode === "per_class"
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      ഓരോ ക്ലാസ്സിനും വ്യത്യസ്ത തുക
                    </button>
                  </div>

                  {rulePricingMode === "per_class" && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                      {(ruleApplicableMode === "specific" && ruleSelectedClasses.length > 0
                        ? ruleSelectedClasses
                        : availableClasses
                      ).map((cls) => (
                        <div key={cls}>
                          <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                            {cls} (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={ruleClassAmounts[cls] ?? ""}
                            onChange={(e) =>
                              setRuleClassAmounts((prev) => ({ ...prev, [cls]: e.target.value }))
                            }
                            placeholder={ruleAmount || "100"}
                            className={`w-full min-h-[38px] px-2.5 rounded-xl border font-mono font-bold text-xs outline-none ${inputCls}`}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 space-y-2">
              <p className="text-xs font-extrabold">
                ഈ ഫീസ് പെൻഡിങ് ആയാൽ കുട്ടിയുടെ പരീക്ഷാ റിസൾട്ട് വിത്ത് ഹോൾഡ് ചെയ്യണോ?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRuleWithholdOnPending(true)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    ruleWithholdOnPending
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                  }`}
                >
                  അതെ, വിത്ത് ഹോൾഡ് ചെയ്യണം
                </button>
                <button
                  type="button"
                  onClick={() => setRuleWithholdOnPending(false)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    !ruleWithholdOnPending
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                  }`}
                >
                  വേണ്ട (നിർബന്ധമല്ല)
                </button>
              </div>
            </div>

            {ruleModalError && <p className="text-xs font-bold text-rose-600">{ruleModalError}</p>}

            <button
              type="submit"
              className="w-full min-h-[46px] bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-2xl text-xs cursor-pointer"
            >
              സേവ് ചെയ്യുക
            </button>
          </form>
        </div>
      )}

      {/* CASCADING FEE RULE DELETE CONFIRMATION MODAL */}
      {deleteConfirmRule && (
        <div className="print:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${surface}`}>
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h3 className="font-extrabold text-sm">ഫീസ് ഇനം ഡിലീറ്റ് ചെയ്യണോ?</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>{deleteConfirmRule.rule.title}</strong> എന്ന ഇനം നീക്കം ചെയ്യാൻ പോകുന്നു.
                </p>
                {deleteConfirmRule.paymentCount > 0 ? (
                  <p className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 text-xs font-bold text-rose-800 dark:text-rose-200">
                    ഈ ഇനത്തിൽ ഇതുവരെ {deleteConfirmRule.paymentCount} രസീതുകളിലായി ₹
                    {deleteConfirmRule.collectedTotal} പിരിച്ചിട്ടുണ്ട്. തുടർന്നാൽ ഈ ഫീസ് ഇനവും
                    ബന്ധപ്പെട്ട {deleteConfirmRule.paymentCount} രസീതുകളും സ്ഥിരമായി ഒഴിവാകും!
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    ഈ ഇനത്തിൽ ഇതുവരെ രസീതുകളൊന്നും പിരിച്ചിട്ടില്ല.
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRule(null)}
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                വേണ്ട
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRule}
                className="min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                {deleteConfirmRule.paymentCount > 0
                  ? "ഇനവും രസീതുകളും ഒഴിവാക്കുക"
                  : "ഒഴിവാക്കുക"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REFUND SETTLEMENT MODAL (MARK CHANGE RETURNED) */}
      {refundTarget && (
        <div className="print:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRefundReturn}
            className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${surface}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm">ബാക്കി തുക തിരിച്ചു നൽകൽ</h3>
                <p className="text-xs text-slate-500">
                  {refundTarget.studentName} · രസീത് {refundTarget.receiptNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 text-xs space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>ആകെ തിരിച്ചു നൽകാനുണ്ടായിരുന്നത്:</span>
                <strong className="font-mono">₹{refundTarget.changeOwed}</strong>
              </div>
              <div className="flex justify-between">
                <span>മുമ്പ് തിരിച്ചു നൽകിയത്:</span>
                <strong className="font-mono">₹{refundTarget.changeReturned}</strong>
              </div>
              <div className="flex justify-between font-extrabold text-amber-800 dark:text-amber-300 pt-1 border-t border-amber-200">
                <span>ഇനി ബാക്കിയുള്ളത്:</span>
                <span className="font-mono">
                  ₹{Math.max(0, refundTarget.changeOwed - refundTarget.changeReturned)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">ഇപ്പോൾ തിരിച്ചു നൽകുന്ന തുക (₹) *</label>
              <input
                type="number"
                min="1"
                max={Math.max(1, refundTarget.changeOwed - refundTarget.changeReturned)}
                required
                value={refundAmountDraft}
                onChange={(e) => setRefundAmountDraft(e.target.value)}
                className={`w-full min-h-[44px] px-3 rounded-xl border font-mono font-bold text-sm outline-none ${inputCls}`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">തിരിച്ചു നൽകിയ രീതി</label>
              <select
                value={refundModeDraft}
                onChange={(e) => setRefundModeDraft(e.target.value as "cash" | "upi" | "bank")}
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold outline-none ${inputCls}`}
              >
                <option value="cash">ക്യാഷ് (Cash)</option>
                <option value="upi">UPI / GPay</option>
                <option value="bank">ബാങ്ക് ട്രാൻസ്ഫർ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">കുറിപ്പ് (Optional)</label>
              <input
                type="text"
                value={refundNotesDraft}
                onChange={(e) => setRefundNotesDraft(e.target.value)}
                placeholder="ഉദാ: രക്ഷിതാവിന്റെ കയ്യിൽ നൽകി"
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] bg-amber-600 hover:bg-amber-500 text-white font-extrabold rounded-2xl text-xs cursor-pointer"
            >
              തിരിച്ചു നൽകിയതായി രേഖപ്പെടുത്തുക
            </button>
          </form>
        </div>
      )}

      {/* PAYMENT EDIT MODAL */}
      {editingPayment && (
        <div className="print:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedPayment}
            className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${surface}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm">രസീത് തിരുത്തുക</h3>
                <p className="text-xs text-slate-500">
                  {editingPayment.receiptNo} · {editingPayment.studentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">അടച്ച തുക (₹) *</label>
              <input
                type="number"
                min="1"
                required
                value={editAmountDraft}
                onChange={(e) => setEditAmountDraft(e.target.value)}
                className={`w-full min-h-[44px] px-3 rounded-xl border font-mono font-bold text-sm outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">പേയ്‌മെന്റ് രീതി</label>
              <select
                value={editModeDraft}
                onChange={(e) => setEditModeDraft(e.target.value as "cash" | "upi" | "bank")}
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold outline-none ${inputCls}`}
              >
                <option value="cash">ക്യാഷ് (Cash)</option>
                <option value="upi">UPI / QR Scan</option>
                <option value="bank">ബാങ്ക് ട്രാൻസ്ഫർ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">കുറിപ്പ്</label>
              <input
                type="text"
                value={editNotesDraft}
                onChange={(e) => setEditNotesDraft(e.target.value)}
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[46px] bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-xs cursor-pointer"
            >
              മാറ്റങ്ങൾ സേവ് ചെയ്യുക
            </button>
          </form>
        </div>
      )}

      {/* PAYMENT DELETE CONFIRM MODAL */}
      {deleteConfirmPayment && (
        <div className="print:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 ${surface}`}>
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0" />
              <div>
                <h3 className="font-extrabold text-sm">രസീത് ഒഴിവാക്കണോ?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {deleteConfirmPayment.receiptNo} · {deleteConfirmPayment.studentName} (₹
                  {deleteConfirmPayment.paidAmount}) നീക്കം ചെയ്യും.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmPayment(null)}
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                വേണ്ട
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayments((prev) => prev.filter((x) => x.id !== deleteConfirmPayment.id));
                  setSuccessMsg(`രസീത് ${deleteConfirmPayment.receiptNo} ഒഴിവാക്കി.`);
                  setDeleteConfirmPayment(null);
                }}
                className="min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                ഒഴിവാക്കുക
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNTANT MODAL */}
      {isAccountantEditorOpen && (
        <div className="print:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveAccountant}
            className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm">അക്കൗണ്ടന്റ് വിവരങ്ങൾ</h3>
              <button
                type="button"
                onClick={() => setIsAccountantEditorOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">പേര് *</label>
              <input
                type="text"
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="ഉദാ: മുഹമ്മദ് അലി"
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ഫോൺ നമ്പർ</label>
              <input
                type="tel"
                value={accPhone}
                onChange={(e) => setAccPhone(e.target.value)}
                placeholder="9847012345"
                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ലോഗിൻ PIN (4-6 അക്കം) *</label>
              <input
                type="text"
                required
                maxLength={6}
                value={accPin}
                onChange={(e) => setAccPin(e.target.value)}
                placeholder="1234"
                className={`w-full min-h-[44px] px-3 rounded-xl border font-mono font-bold text-xs outline-none ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-xs cursor-pointer shadow-md"
            >
              സേവ് ചെയ്യുക
            </button>
          </form>
        </div>
      )}

      {/* PRINTABLE RECEIPT MODAL */}
      {receiptPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 print:static print:bg-transparent print:p-0">
          <div className="bg-white text-slate-900 border border-slate-200 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl print:border-slate-800 print:shadow-none print:max-w-none print:rounded-none">
            <div className="print:hidden flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-extrabold text-emerald-700">ഫീസ് രസീത് പ്രിവ്യൂ</span>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border-2 border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="text-center border-b border-slate-300 pb-2.5 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  OFFICIAL FEE RECEIPT
                </p>
                <h3 className="text-base font-extrabold">{madrasaName}</h3>
                {(madrasaPlace || madrasaRegNo) && (
                  <p className="text-[11px] text-slate-600">
                    {madrasaPlace ? `${madrasaPlace} ` : ""}
                    {madrasaRegNo ? `· Reg: ${madrasaRegNo}` : ""}
                  </p>
                )}
              </div>
              <div className="flex justify-between text-xs font-mono">
                <span>
                  രസീത്: <strong>{receiptPreview.receiptNo}</strong>
                </span>
                <span>{new Date(receiptPreview.date).toLocaleDateString("ml-IN")}</span>
              </div>
              <div className="border-t border-b border-slate-200 py-2 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">വിദ്യാർത്ഥി:</span>
                  <strong>{receiptPreview.studentName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ക്ലാസ്സ്:</span>
                  <span className="font-bold">
                    {receiptPreview.classLevel} · Div {receiptPreview.division}
                  </span>
                </div>
                <div className="pt-1 border-t border-dashed border-slate-200 space-y-1">
                  {receiptPreview.items.map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span>{it.feeTitle}</span>
                      <span className="font-mono font-bold tabular-nums">₹{it.paidAmount}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-500 block">സ്വീകരിച്ച തുക</span>
                  <span className="text-xl font-black font-mono text-emerald-700 tabular-nums">
                    ₹{receiptPreview.totalPaid}
                  </span>
                  {receiptPreview.changeReturned && receiptPreview.changeReturned > 0 ? (
                    <span className="text-[11px] font-bold text-emerald-700 block tabular-nums">
                      തന്നത് ₹{receiptPreview.tenderedAmount} · തിരിച്ചു നൽകിയ ബാക്കി ₹
                      {receiptPreview.changeReturned}
                    </span>
                  ) : null}
                  {receiptPreview.changePending && receiptPreview.changePending > 0 ? (
                    <span className="text-[11px] font-bold text-amber-700 block tabular-nums">
                      തന്നത് ₹{receiptPreview.tenderedAmount} · പിന്നീട് തിരിച്ചു നൽകാനുള്ള ബാക്കി ₹
                      {receiptPreview.changePending}
                    </span>
                  ) : null}
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">ഇനി ആകെ ബാക്കി</span>
                  <span className="text-sm font-bold font-mono tabular-nums">
                    ₹{receiptPreview.remainingTotalDue}
                  </span>
                </div>
              </div>
            </div>

            <div className="print:hidden grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleWhatsAppShareReceipt(receiptPreview)}
                className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp രസീത്</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>പ്രിന്റ് / PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* FLOATING BOTTOM NAVIGATION BAR (MOBILE) & ALIGNED AI ASSISTANT BUTTON */}
      <div className="md:hidden fixed bottom-3 left-2.5 right-2.5 z-40 flex items-center gap-2 pointer-events-none no-print">
        <nav
          aria-label="ഫീസ് മാനേജർ ടാബുകൾ"
          className={`pointer-events-auto flex-1 min-w-0 backdrop-blur-md border shadow-2xl rounded-2xl px-1.5 py-1 flex items-center justify-between gap-0.5 overflow-x-hidden ${
            isDark
              ? "bg-slate-900/95 border-slate-800 text-slate-300"
              : "bg-white/95 border-slate-200/90 text-slate-600"
          }`}
        >
          <button
            type="button"
            onClick={() => onBackToHub?.()}
            className="flex-1 min-w-0 min-h-[44px] rounded-xl flex items-center justify-center transition cursor-pointer text-slate-600 hover:text-slate-900"
            title="സെൻട്രൽ ഹബ്ബ് / ഹോമിലേക്ക് മടങ്ങുക"
            aria-label="ഹോം"
          >
            <Home className="w-[17px] h-[17px] shrink-0 text-amber-600" />
          </button>

          {[
            { id: "collection", label: "കളക്ഷൻ", icon: Receipt },
            { id: "pending", label: "കുടിശ്ശിക", icon: Clock },
            { id: "ledgers", label: "ലെഡ്ജർ", icon: Users },
            { id: "reports", label: "റിപ്പോർട്ട്", icon: TrendingUp },
            { id: "hadiya", label: "ഹദിയ", icon: Sparkles },
            ...(isSadarRole || canCreateFees ? [{ id: "rules", label: "റൂളുകൾ", icon: CreditCard }] : []),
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
                    ? "flex-[1.85] min-w-0 px-2.5 bg-emerald-600 text-white shadow-sm font-extrabold gap-1"
                    : isDark
                    ? "flex-1 min-w-0 px-1 text-slate-400 hover:text-white"
                    : "flex-1 min-w-0 px-1 text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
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
            setSuccessMsg("AI അസിസ്റ്റന്റ്: ചോദ്യങ്ങൾ ചോദിച്ചും സജഷനുകൾ നൽകിയും സോഫ്റ്റ്‌വെയർ കോൺഫിഗർ ചെയ്യുന്ന ഫീച്ചർ ഉടൻ...");
            setTimeout(() => setSuccessMsg(null), 4000);
          }}
          className="pointer-events-auto shrink-0 w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 via-pink-500 to-amber-400 text-white shadow-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition active:scale-95"
          title="AI Assistant"
        >
          <Sparkles className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
