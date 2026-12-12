import React, { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  Receipt,
  Clock,
  Search,
  CheckCircle2,
  Printer,
  MessageCircle,
  Lock,
  Sparkles,
  X,
  ArrowRight,
  TrendingUp,
  Plus,
  Edit3,
  Trash2,
  ChevronDown,
  ChevronUp,
  Layers,
  AlertTriangle,
  History,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  Student,
  CentralUsthad,
  FeeRule,
  FeePaymentRecord,
  FeeRefundRecord,
  FeeRefundEvent,
  StudentResultEntry,
  DEFAULT_FEE_RULES,
  resolveFeeAmountForClass,
  isFeeRuleApplicableToClass,
  isFeeRuleVisibleForUsthad,
} from "../types";
import { normalizeHubClass, normalizeHubDivision } from "../utils/centralHubSync";
import { SavingButtonContent } from "./SavingProgressLabel";

type FeeSubTab = "collection" | "pending" | "ledgers" | "reports" | "rules";

interface UsthadClassFeesViewProps {
  students: Student[];
  usthad: CentralUsthad;
  madrasaName: string;
  madrasaPlace?: string;
  madrasaRegNo?: string;
  academicYear?: string;
  feeRules: FeeRule[];
  feePayments: FeePaymentRecord[];
  feeRefunds?: FeeRefundRecord[];
  resultEntries: StudentResultEntry[];
  activeClass?: string;
  activeDivision?: string;
  isSaving: boolean;
  canCreateFees?: boolean;
  isFeesPendingSync?: boolean;
  pendingFeeStudentIds?: Set<string>;
  pendingFeePaymentIds?: Set<string>;
  isSyncingOutbox?: boolean;
  onSyncPendingOutbox?: () => void;
  onRecordPayment: (
    payment: FeePaymentRecord | FeePaymentRecord[],
    autoReleaseWithheld: boolean,
    refundRecord?: FeeRefundRecord
  ) => Promise<boolean | "queued">;
  onRecordRefundReturn?: (refundId: string, event: FeeRefundEvent) => Promise<boolean | "queued">;
  onUpdatePayment?: (payment: FeePaymentRecord) => Promise<boolean | "queued">;
  onDeletePayment?: (paymentId: string) => Promise<boolean | "queued">;
  onUpsertFeeRule?: (rule: FeeRule) => Promise<boolean | "queued">;
  onDeleteFeeRule?: (ruleId: string) => Promise<boolean | "queued">;
  onCopyOrShareWhatsApp: (phone: string | undefined, message: string, successText: string) => void;
}

interface BatchReceiptPreview {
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

export default function UsthadClassFeesView({
  students,
  usthad,
  madrasaName,
  madrasaPlace,
  madrasaRegNo,
  academicYear,
  feeRules,
  feePayments,
  feeRefunds = [],
  resultEntries,
  activeClass,
  activeDivision,
  isSaving,
  canCreateFees = false,
  isFeesPendingSync = false,
  pendingFeeStudentIds,
  pendingFeePaymentIds,
  isSyncingOutbox = false,
  onSyncPendingOutbox,
  onRecordPayment,
  onRecordRefundReturn,
  onUpdatePayment,
  onDeletePayment,
  onUpsertFeeRule,
  onDeleteFeeRule,
  onCopyOrShareWhatsApp,
}: UsthadClassFeesViewProps) {
  const usthadClass = normalizeHubClass(activeClass || usthad.classLevel);
  const cohortBadge =
    activeDivision && activeDivision !== "All"
      ? `${usthadClass} · ഡിവിഷൻ ${normalizeHubDivision(activeDivision)}`
      : usthadClass;
  const rawRules = feeRules.length > 0 ? feeRules : DEFAULT_FEE_RULES;
  const effectiveRules = useMemo(
    () => rawRules.filter((r) => isFeeRuleVisibleForUsthad(r, usthad.id, usthadClass)),
    [rawRules, usthad.id, usthadClass]
  );

  const [subTab, setSubTab] = useState<FeeSubTab>("collection");
  const [showSummaryDetails, setShowSummaryDetails] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerFilter, setLedgerFilter] = useState<"all" | "receipts" | "refunds">("all");
  const [pendingViewFilter, setPendingViewFilter] = useState<"dues" | "refunds">("dues");
  const [pendingRuleFilter, setPendingRuleFilter] = useState<string>("all");

  // Unified Auto-Allocation + Checkbox state
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [checkedRuleIds, setCheckedRuleIds] = useState<string[]>([]);
  const [customPayAmount, setCustomPayAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "bank">("cash");
  const [changeHandling, setChangeHandling] = useState<"returned_now" | "pending_later">("returned_now");
  const [paymentNotes, setPaymentNotes] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [showStudentHistory, setShowStudentHistory] = useState<boolean>(true);

  const [receiptPreview, setReceiptPreview] = useState<BatchReceiptPreview | null>(null);
  const [queuedReceiptNotice, setQueuedReceiptNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isFeesPendingSync && queuedReceiptNotice) {
      setQueuedReceiptNotice(null);
    }
  }, [isFeesPendingSync, queuedReceiptNotice]);

  // Refund Settlement Modal state
  const [refundTarget, setRefundTarget] = useState<FeeRefundRecord | null>(null);
  const [refundAmountDraft, setRefundAmountDraft] = useState<string>("");
  const [refundModeDraft, setRefundModeDraft] = useState<"cash" | "upi" | "bank">("cash");
  const [refundNotesDraft, setRefundNotesDraft] = useState<string>("");

  // Ledger Edit / Delete states
  const [editingPayment, setEditingPayment] = useState<FeePaymentRecord | null>(null);
  const [editAmountDraft, setEditAmountDraft] = useState<string>("");
  const [editModeDraft, setEditModeDraft] = useState<"cash" | "upi" | "bank">("cash");
  const [editNotesDraft, setEditNotesDraft] = useState<string>("");
  const [deleteConfirmPayment, setDeleteConfirmPayment] = useState<FeePaymentRecord | null>(null);

  // Reports expanded item
  const [expandedReportRuleId, setExpandedReportRuleId] = useState<string | null>(
    effectiveRules[0]?.id || null
  );

  // Custom Fee Rule Modal (Create / Edit / Delete Confirm)
  const [isRuleModalOpen, setIsRuleModalOpen] = useState<boolean>(false);
  const [editingRule, setEditingRule] = useState<FeeRule | null>(null);
  const [newRuleTitle, setNewRuleTitle] = useState<string>("");
  const [newRuleAmount, setNewRuleAmount] = useState<string>("100");
  const [newRuleScope, setNewRuleScope] = useState<"per_student" | "per_family">("per_student");
  const [newRuleWithholdOnPending, setNewRuleWithholdOnPending] = useState<boolean>(false);
  const [ruleFormError, setRuleFormError] = useState<string>("");
  const [deleteConfirmRule, setDeleteConfirmRule] = useState<{
    rule: FeeRule;
    paymentCount: number;
    collectedTotal: number;
  } | null>(null);

  const resultEntryMap = useMemo(() => {
    const map = new Map<string, StudentResultEntry>();
    resultEntries.forEach((e) => map.set(e.studentId, e));
    return map;
  }, [resultEntries]);

  const pendingRefundByStudentId = useMemo(() => {
    const map = new Map<string, { totalPending: number; records: FeeRefundRecord[] }>();
    feeRefunds.forEach((rf) => {
      const rem = Math.max(0, (Number(rf.changeOwed) || 0) - (Number(rf.changeReturned) || 0));
      const curr = map.get(rf.studentId) || { totalPending: 0, records: [] };
      curr.records.push(rf);
      if (rf.status !== "returned" && rem > 0) {
        curr.totalPending += rem;
      }
      map.set(rf.studentId, curr);
    });
    return map;
  }, [feeRefunds]);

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
        hasWithholdPending: boolean;
      }
    >();

    const fixedRules = effectiveRules.filter((r) => !r.isHadiya);
    const orderedFixedRules = [...fixedRules].sort((a, b) => {
      const aPri = a.withholdOnPending ? 2 : a.mandatoryForExam ? 1 : 0;
      const bPri = b.withholdOnPending ? 2 : b.mandatoryForExam ? 1 : 0;
      return bPri - aPri;
    });

    students.forEach((st) => {
      const stCls = normalizeHubClass(st.classLevel);
      const stPays = feePayments.filter((p) => p.studentId === st.id);
      const rulePaidMap: Record<string, number> = {};
      stPays.forEach((p) => {
        rulePaidMap[p.feeRuleId] = (rulePaidMap[p.feeRuleId] || 0) + (Number(p.paidAmount) || 0);
      });

      const pendingRules: Array<{ rule: FeeRule; fullAmount: number; due: number; alreadyPaid: number }> = [];
      let totalCharged = 0;
      let totalCappedPaid = 0;
      let balanceDue = 0;
      let hasWithholdPending = false;

      orderedFixedRules.forEach((r) => {
        if (!isFeeRuleApplicableToClass(r, stCls)) return;
        const resolvedAmt = resolveFeeAmountForClass(r, stCls);
        if (resolvedAmt <= 0) return;
        totalCharged += resolvedAmt;
        const paidForR = rulePaidMap[r.id] || 0;
        const capped = Math.min(resolvedAmt, paidForR);
        const due = Math.max(0, resolvedAmt - paidForR);
        totalCappedPaid += capped;
        balanceDue += due;
        if (due > 0) {
          pendingRules.push({ rule: r, fullAmount: resolvedAmt, due, alreadyPaid: paidForR });
          if (r.withholdOnPending === true || (r.withholdOnPending === undefined && r.mandatoryForExam)) {
            hasWithholdPending = true;
          }
        }
      });

      map.set(st.id, {
        totalCharged,
        totalPaid: totalCappedPaid,
        balanceDue,
        isFullyPaid: balanceDue === 0,
        payments: stPays,
        rulePaidMap,
        pendingRules,
        hasWithholdPending,
      });
    });
    return map;
  }, [students, feePayments, effectiveRules]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      [s.name, s.admissionNumber, s.phone, s.fatherName, String(s.rollNo || "")]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [students, searchQuery]);

  const pendingStudents = useMemo(() => {
    return students.filter((st) => {
      const bal = studentBalanceMap.get(st.id);
      if (!bal) return false;
      if (pendingRuleFilter === "all") return bal.balanceDue > 0;
      return bal.pendingRules.some((pr) => pr.rule.id === pendingRuleFilter && pr.due > 0);
    });
  }, [students, studentBalanceMap, pendingRuleFilter]);

  const pendingRefundRecords = useMemo(
    () =>
      feeRefunds.filter(
        (rf) => rf.status !== "returned" && Math.max(0, rf.changeOwed - rf.changeReturned) > 0
      ),
    [feeRefunds]
  );

  const metrics = useMemo(() => {
    const totalCollected = feePayments.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const cashTotal = feePayments
      .filter((p) => p.paymentMode === "cash")
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const digitalTotal = feePayments
      .filter((p) => p.paymentMode !== "cash")
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const totalHadiya = feePayments
      .filter((p) => p.isHadiya)
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayTotal = feePayments
      .filter((p) => String(p.date || "").slice(0, 10) === todayIso)
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);

    const allPending = students.filter((st) => (studentBalanceMap.get(st.id)?.balanceDue || 0) > 0);
    const totalDue = allPending.reduce(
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
      totalHadiya,
      pendingCount: allPending.length,
      totalDue,
      totalPendingChangeOwed,
      pendingRefundCount: pendingRefundRecords.length,
      receiptsCount: feePayments.length,
    };
  }, [feePayments, students, studentBalanceMap, pendingRefundRecords]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const openHadiyaRule = useMemo(
    () => effectiveRules.find((r) => r.isHadiya) || DEFAULT_FEE_RULES[DEFAULT_FEE_RULES.length - 1],
    [effectiveRules]
  );

  const selectedStudentPendingTotalChecked = useMemo(() => {
    if (!selectedStudent) return 0;
    const bal = studentBalanceMap.get(selectedStudent.id);
    if (!bal) return 0;
    return bal.pendingRules
      .filter((pr) => checkedRuleIds.includes(pr.rule.id))
      .reduce((s, pr) => s + pr.due, 0);
  }, [selectedStudent, studentBalanceMap, checkedRuleIds]);

  // Unified Auto-Allocation Preview from checked items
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
    const items: Array<{ rule: FeeRule; fullAmount: number; applied: number; balanceAfter: number }> = [];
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

    // If only Hadiya is checked (or Hadiya checked alongside fixed fees with leftover cash & zero pending fixed fees)
    if (isHadiyaChecked && checkedPending.length === 0 && hasTendered && tendered > 0) {
      items.push({
        rule: openHadiyaRule,
        fullAmount: tendered,
        applied: tendered,
        balanceAfter: 0,
      });
      totalApplied += tendered;
      remainingCash = 0;
    }

    const changeToReturn = hasTendered && tendered > totalApplied ? Math.max(0, tendered - totalApplied) : 0;
    const remainingDueAfter = Math.max(0, bal.balanceDue - totalApplied);

    return {
      items,
      totalApplied,
      changeToReturn,
      remainingDueAfter,
      checkedTotalDue,
      isHadiyaOnly: isHadiyaChecked && checkedPending.length === 0,
    };
  }, [selectedStudent, studentBalanceMap, checkedRuleIds, customPayAmount, openHadiyaRule]);

  const handleSelectStudent = (st: Student, isolateRuleId?: string) => {
    setSelectedStudentId(st.id);
    setFormError("");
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
      // All fixed fees paid -> auto-select Hadiya ready for optional contribution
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
        // Selecting open Hadiya toggles between Hadiya-only or off
        next = prev.includes(ruleId)
          ? (bal?.pendingRules.map((p) => p.rule.id) || [])
          : [ruleId];
      } else {
        const withoutHadiya = prev.filter((id) => id !== openHadiyaRule.id);
        next = withoutHadiya.includes(ruleId)
          ? withoutHadiya.filter((id) => id !== ruleId)
          : [...withoutHadiya, ruleId];
      }

      // Sync default amount only if input was empty or matched previous checked total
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
    setFormError("");
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!selectedStudent) {
      setFormError("ദയവായി ഒരു വിദ്യാർത്ഥിയെ തിരഞ്ഞെടുക്കുക.");
      return;
    }

    const tendered = parseFloat(customPayAmount);
    if (isNaN(tendered) || tendered <= 0) {
      setFormError("ദയവായി സാധുവായ തുക നൽകുക.");
      return;
    }

    const bal = studentBalanceMap.get(selectedStudent.id);
    if (!allocationPreview || allocationPreview.items.length === 0) {
      setFormError("തിരഞ്ഞെടുത്ത ഇനങ്ങളൊന്നും ഇല്ല. കുറഞ്ഞത് ഒരു ഫീസ് ഇനമോ ഹദിയയോ ടിക്ക് ചെയ്യുക.");
      return;
    }

    const baseReceiptNo = `REC-${Date.now().toString().slice(-6)}`;
    const nowIso = new Date().toISOString();
    const stCls = normalizeHubClass(selectedStudent.classLevel);
    const stDiv = normalizeHubDivision(selectedStudent.division);

    const newRecords: FeePaymentRecord[] = allocationPreview.items.map((item, idx) => ({
      id: `pay_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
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
      collectedById: usthad.id,
      collectedByName: usthad.name,
      collectedRole: "class_usthad",
      receiptNo:
        allocationPreview.items.length > 1
          ? `${baseReceiptNo}-${idx + 1}`
          : baseReceiptNo,
      date: nowIso,
      notes: paymentNotes.trim() || undefined,
      isHadiya: item.rule.isHadiya,
      hadiyaRecipient: item.rule.isHadiya ? usthad.name : undefined,
      tenderedAmount: tendered,
    }));

    // Create RefundRecord if there is excess change & user selected pending_later (or record history if returned_now)
    let refundRecord: FeeRefundRecord | undefined;
    if (allocationPreview.changeToReturn > 0) {
      if (changeHandling === "pending_later") {
        refundRecord = {
          id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          classLevel: stCls,
          division: stDiv,
          receiptNo: baseReceiptNo,
          tenderedAmount: tendered,
          appliedAmount: allocationPreview.totalApplied,
          changeOwed: allocationPreview.changeToReturn,
          changeReturned: 0,
          status: "pending",
          createdAt: nowIso,
          createdById: usthad.id,
          createdByName: usthad.name,
          events: [],
        };
      } else {
        // Also keep explicit returned record for audit transparency
        refundRecord = {
          id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          classLevel: stCls,
          division: stDiv,
          receiptNo: baseReceiptNo,
          tenderedAmount: tendered,
          appliedAmount: allocationPreview.totalApplied,
          changeOwed: allocationPreview.changeToReturn,
          changeReturned: allocationPreview.changeToReturn,
          status: "returned",
          createdAt: nowIso,
          createdById: usthad.id,
          createdByName: usthad.name,
          events: [
            {
              id: `rfev_${Date.now().toString(36)}`,
              amount: allocationPreview.changeToReturn,
              date: nowIso,
              mode: paymentMode,
              handledById: usthad.id,
              handledByName: usthad.name,
              notes: "പണം സ്വീകരിച്ച സമയത്ത് തന്നെ ബാക്കി നൽകി",
            },
          ],
        };
      }
    }

    const newlyPaidByRule = new Map<string, number>();
    newRecords.forEach((r) => {
      newlyPaidByRule.set(r.feeRuleId, (newlyPaidByRule.get(r.feeRuleId) || 0) + r.paidAmount);
    });
    const stillHasWithholdPending = effectiveRules.some((r) => {
      if (r.isHadiya || !isFeeRuleApplicableToClass(r, stCls)) return false;
      const amt = resolveFeeAmountForClass(r, stCls);
      if (amt <= 0) return false;
      const triggersWithhold =
        r.withholdOnPending === true || (r.withholdOnPending === undefined && r.mandatoryForExam);
      if (!triggersWithhold) return false;
      const paidNow = (bal?.rulePaidMap[r.id] || 0) + (newlyPaidByRule.get(r.id) || 0);
      return paidNow < amt;
    });

    const stRes = resultEntryMap.get(selectedStudent.id);
    const shouldAutoRelease = Boolean(!stillHasWithholdPending && stRes?.status === "withheld");

    const res = await onRecordPayment(
      newRecords.length === 1 ? newRecords[0] : newRecords,
      shouldAutoRelease,
      refundRecord
    );
    if (res === true) {
      setQueuedReceiptNotice(null);
      setReceiptPreview({
        receiptNo: baseReceiptNo,
        date: nowIso,
        studentName: selectedStudent.name,
        classLevel: stCls,
        division: stDiv,
        paymentMode,
        collectedByName: usthad.name,
        studentId: selectedStudent.id,
        items: newRecords,
        totalPaid: allocationPreview.totalApplied,
        tenderedAmount: tendered,
        changeReturned: changeHandling === "returned_now" ? allocationPreview.changeToReturn : 0,
        changePending: changeHandling === "pending_later" ? allocationPreview.changeToReturn : 0,
        remainingTotalDue: allocationPreview.remainingDueAfter,
      });
      setCustomPayAmount("");
      setPaymentNotes("");
      setChangeHandling("returned_now");
    } else if (res === "queued") {
      setQueuedReceiptNotice(
        `${selectedStudent.name} · ₹${allocationPreview.totalApplied} ഫീസ് ഫോണിൽ സൂക്ഷിച്ചു. ക്ലൗഡിലേക്ക് സിങ്ക് ആകുമ്പോൾ ഔദ്യോഗിക രസീത് ഉറപ്പാകും.`
      );
      setCustomPayAmount("");
      setPaymentNotes("");
      setChangeHandling("returned_now");
    }
  };

  const handleSaveRefundReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget || !onRecordRefundReturn) return;
    const remOwed = Math.max(0, refundTarget.changeOwed - refundTarget.changeReturned);
    const amt = parseFloat(refundAmountDraft);
    if (isNaN(amt) || amt <= 0 || amt > remOwed) return;
    const ev: FeeRefundEvent = {
      id: `rfev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      amount: amt,
      date: new Date().toISOString(),
      mode: refundModeDraft,
      handledById: usthad.id,
      handledByName: usthad.name,
      notes: refundNotesDraft.trim() || undefined,
    };
    const ok = await onRecordRefundReturn(refundTarget.id, ev);
    if (ok === true || ok === "queued") {
      setRefundTarget(null);
      setRefundAmountDraft("");
      setRefundNotesDraft("");
    }
  };

  const handleSaveEditedPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment || !onUpdatePayment) return;
    const nextAmt = parseFloat(editAmountDraft);
    if (isNaN(nextAmt) || nextAmt <= 0) return;

    const rule = effectiveRules.find((r) => r.id === editingPayment.feeRuleId);
    const resolvedTotal = rule
      ? resolveFeeAmountForClass(rule, editingPayment.classLevel)
      : editingPayment.totalAmount;
    const totalAmt = resolvedTotal > 0 ? resolvedTotal : Math.max(editingPayment.totalAmount, nextAmt);
    const otherPaidSameRule = feePayments
      .filter(
        (p) =>
          p.studentId === editingPayment.studentId &&
          p.feeRuleId === editingPayment.feeRuleId &&
          p.id !== editingPayment.id
      )
      .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const nextBalance =
      totalAmt > 0 && !editingPayment.isHadiya ? Math.max(0, totalAmt - (otherPaidSameRule + nextAmt)) : 0;

    const updated: FeePaymentRecord = {
      ...editingPayment,
      paidAmount: nextAmt,
      balanceAmount: nextBalance,
      status: nextBalance === 0 ? "paid" : "partial",
      paymentMode: editModeDraft,
      notes: editNotesDraft.trim() || undefined,
    };
    const ok = await onUpdatePayment(updated);
    if (ok === true || ok === "queued") setEditingPayment(null);
  };

  const handleSaveRuleForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setRuleFormError("");
    if (!newRuleTitle.trim()) {
      setRuleFormError("ദയവായി ഫീസ് ഇനത്തിന്റെ പേര് നൽകുക.");
      return;
    }
    const amt = parseFloat(newRuleAmount);
    if (isNaN(amt) || amt < 0) {
      setRuleFormError("സാധുവായ തുക നൽകുക.");
      return;
    }
    if (!onUpsertFeeRule) return;
    const rulePayload: FeeRule = {
      id: editingRule ? editingRule.id : `fee_custom_${Date.now().toString(36)}`,
      title: newRuleTitle.trim(),
      amount: amt,
      scope: newRuleScope,
      academicYear: academicYear || "2025-2026",
      mandatoryForExam: newRuleWithholdOnPending,
      withholdOnPending: newRuleWithholdOnPending,
      applicableClasses: editingRule?.applicableClasses || [usthadClass],
      createdByUsthadId: usthad.id,
      createdByName: usthad.name,
    };
    const ok = await onUpsertFeeRule(rulePayload);
    if (ok === true || ok === "queued") {
      setIsRuleModalOpen(false);
      setEditingRule(null);
      setNewRuleTitle("");
      setNewRuleAmount("100");
      setNewRuleScope("per_student");
      setNewRuleWithholdOnPending(false);
    }
  };

  const filteredLedgerPayments = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return feePayments;
    return feePayments.filter((p) =>
      [p.studentName, p.receiptNo, p.feeTitle, p.collectedByName, p.notes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [feePayments, ledgerSearch]);

  const filteredLedgerRefunds = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return feeRefunds;
    return feeRefunds.filter((rf) =>
      [rf.studentName, rf.receiptNo, rf.createdByName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [feeRefunds, ledgerSearch]);

  // Selected student combined transaction timeline
  const selectedStudentHistory = useMemo(() => {
    if (!selectedStudent) return [];
    const items: Array<{
      id: string;
      kind: "payment" | "refund_pending" | "refund_event";
      date: string;
      title: string;
      subtitle: string;
      amount: number;
      receiptNo?: string;
      refundRec?: FeeRefundRecord;
    }> = [];

    feePayments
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
          receiptNo: p.receiptNo,
        });
      });

    feeRefunds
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
  }, [selectedStudent, feePayments, feeRefunds]);

  const buildBatchReceiptWhatsAppText = (rec: BatchReceiptPreview) => {
    const dt = new Date(rec.date).toLocaleDateString("ml-IN");
    const itemLines = rec.items
      .map((it) => `• ${it.feeTitle}: ₹${it.paidAmount}`)
      .join("\n");
    return [
      `*${madrasaName}*`,
      `ഫീസ് / ഹദിയ രസീത് (${rec.receiptNo})`,
      `തീയതി: ${dt}`,
      `വിദ്യാർത്ഥി: *${rec.studentName}* (${rec.classLevel} Div ${rec.division})`,
      itemLines,
      `ആകെ വകയിരുത്തിയത്: *₹${rec.totalPaid}* (${rec.paymentMode.toUpperCase()})`,
      rec.changeReturned && rec.changeReturned > 0
        ? `തന്നത് ₹${rec.tenderedAmount} · തിരിച്ചു നൽകിയ ബാക്കി: ₹${rec.changeReturned}`
        : "",
      rec.changePending && rec.changePending > 0
        ? `തന്നത് ₹${rec.tenderedAmount} · പിന്നീട് തിരിച്ചു നൽകാനുള്ള ബാക്കി: ₹${rec.changePending}`
        : "",
      rec.remainingTotalDue > 0
        ? `ഇനി ആകെ കുടിശ്ശിക: ₹${rec.remainingTotalDue}`
        : `സ്റ്റാറ്റസ്: കുടിശ്ശികയില്ല ✓`,
      `സ്വീകരിച്ചത്: ${rec.collectedByName}`,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const buildPendingFeeReminderText = (st: Student, dueAmount: number) => {
    return [
      `അസ്സലാമു അലൈക്കും വറഹ്മതുല്ലാഹ്,`,
      `*${madrasaName}*`,
      `${st.classLevel} വിദ്യാർത്ഥി *${st.name}* - ന്റെ ഫീസ് ഇനത്തിൽ ₹${dueAmount} അടയ്ക്കാൻ ബാക്കിയുണ്ട്.`,
      `ദയവായി ക്ലാസ് ഉസ്താദ് വഴിയോ മദ്റസ ഓഫീസിലോ ഫീസ് അടച്ച് സഹകരിക്കുക.`,
      `- ${usthad.name}`,
    ].join("\n");
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Header & Sub-Tabs */}
      <div className="print:hidden space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">
              ക്ലാസ് ഫീസ് & ഹദിയ · {cohortBadge}
            </h2>
            <p className="text-[11px] text-slate-500">
              ഓട്ടോ-വിഭജനം, ചില്ലറ ബാക്കി കണക്ക്, ഇടപാട് ചരിത്രം & ഇനം റിപ്പോർട്ട്
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab("collection")}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                subTab === "collection"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>കളക്ഷൻ</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("pending")}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                subTab === "pending"
                  ? "bg-rose-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                കുടിശ്ശിക ({metrics.pendingCount}
                {metrics.pendingRefundCount > 0 ? ` + ${metrics.pendingRefundCount}` : ""})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("ledgers")}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                subTab === "ledgers"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span className="tabular-nums">രസീത് ({metrics.receiptsCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("reports")}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                subTab === "reports"
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>റിപ്പോർട്ട്</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("rules")}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                subTab === "rules"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>ഫീസ് ഇനങ്ങൾ</span>
            </button>
          </div>
        </div>

        {/* Compact 1-Line Summary Bar + Collapsible Details */}
        <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold text-slate-700 min-w-0 tabular-nums">
            <span className="text-emerald-700 font-extrabold">ലഭിച്ചത്: ₹{metrics.totalCollected}</span>
            <span className="text-slate-300">·</span>
            <span className="text-rose-600">
              ബാക്കി: ₹{metrics.totalDue} ({metrics.pendingCount} പേർ)
            </span>
            {metrics.totalPendingChangeOwed > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setPendingViewFilter("refunds");
                    setSubTab("pending");
                  }}
                  className="text-amber-700 font-extrabold underline decoration-dotted cursor-pointer"
                >
                  തിരിച്ചു നൽകാൻ: ₹{metrics.totalPendingChangeOwed}
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowSummaryDetails((v) => !v)}
            className="min-h-[34px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{showSummaryDetails ? "ചുരുക്കുക" : "വിശദാംശങ്ങൾ"}</span>
            {showSummaryDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showSummaryDetails && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-fadeIn">
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">ആകെ ലഭിച്ചത്</span>
              <span className="text-lg font-extrabold font-mono text-emerald-700 tabular-nums">
                ₹{metrics.totalCollected}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">ക്യാഷ് / UPI</span>
              <span className="text-xs font-extrabold font-mono text-slate-800 tabular-nums mt-1 block">
                Cash ₹{metrics.cashTotal} · Digital ₹{metrics.digitalTotal}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">കിട്ടാനുള്ള തുക</span>
              <span className="text-lg font-extrabold font-mono text-rose-600 tabular-nums">
                ₹{metrics.totalDue}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">
                {metrics.totalPendingChangeOwed > 0 ? "തിരിച്ചു നൽകാനുള്ള ചില്ലറ" : "ഉസ്താദ് ഹദിയ"}
              </span>
              <span
                className={`text-lg font-extrabold font-mono tabular-nums ${
                  metrics.totalPendingChangeOwed > 0 ? "text-amber-700" : "text-slate-900"
                }`}
              >
                ₹{metrics.totalPendingChangeOwed > 0 ? metrics.totalPendingChangeOwed : metrics.totalHadiya}
              </span>
            </div>
          </div>
        )}

        {(isFeesPendingSync || queuedReceiptNotice) && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-950">
            <div className="flex items-start gap-2 min-w-0">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-extrabold">⏳ ഫീസ് വിവരങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി</p>
                {queuedReceiptNotice && (
                  <p className="text-[11px] text-amber-800 mt-0.5">{queuedReceiptNotice}</p>
                )}
              </div>
            </div>
            {onSyncPendingOutbox && (
              <button
                type="button"
                onClick={onSyncPendingOutbox}
                disabled={isSyncingOutbox}
                className="min-h-[34px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-[11px] font-extrabold cursor-pointer shrink-0"
              >
                {isSyncingOutbox ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* SUB-TAB 1: COLLECTION (UNIFIED AUTO-ALLOCATION + CHECKBOXES + HISTORY) */}
      {subTab === "collection" && (
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="വിദ്യാർത്ഥിയെ തിരയുക (പേര് / അഡ്മിഷൻ / ഫോൺ)..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white border border-slate-200 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {filteredStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  വിദ്യാർത്ഥികളെ കണ്ടെത്തിയില്ല.
                </div>
              ) : (
                filteredStudents.map((st, idx) => {
                  const bal = studentBalanceMap.get(st.id);
                  const isSel = selectedStudent?.id === st.id;
                  const isWithheld = resultEntryMap.get(st.id)?.status === "withheld";
                  const refundOwed = pendingRefundByStudentId.get(st.id)?.totalPending || 0;

                  return (
                    <button
                      key={st.id}
                      type="button"
                      style={{ "--stagger-i": idx } as React.CSSProperties}
                      onClick={() => handleSelectStudent(st)}
                      className={`w-full p-3 flex items-center justify-between gap-2.5 text-left transition cursor-pointer animate-stagger-item ${
                        isSel ? "bg-emerald-50/90" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">
                            {String(st.rollNo || st.rollNumber || idx + 1).padStart(2, "0")}
                          </span>
                          {st.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate tabular-nums">
                          ഡിവിഷൻ {normalizeHubDivision(st.division)}
                          {st.admissionNumber ? ` · Adm ${st.admissionNumber}` : ""}
                          {isWithheld && (
                            <span className="text-amber-700 font-bold"> · വിത്ത്ഹെൽഡ്</span>
                          )}
                          {refundOwed > 0 && (
                            <span className="text-amber-700 font-extrabold">
                              {" "}· തിരിച്ചു നൽകാൻ ₹{refundOwed}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {pendingFeeStudentIds?.has(st.id) ? (
                          <span className="text-xs font-extrabold text-amber-700">
                            ⏳ സിങ്ക് ബാക്കി
                          </span>
                        ) : (
                          <span
                            className={`text-xs font-mono font-bold tabular-nums ${
                              bal?.isFullyPaid ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {bal?.isFullyPaid ? "അടച്ചു ✓" : `ബാക്കി ₹${bal?.balanceDue || 0}`}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3.5">
            {selectedStudent ? (
              <>
                <form
                  onSubmit={handleSubmitPayment}
                  className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        {selectedStudent.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {normalizeHubClass(selectedStudent.classLevel)} · ഡിവിഷൻ{" "}
                        {normalizeHubDivision(selectedStudent.division)}
                        {selectedStudent.fatherName ? ` · ${selectedStudent.fatherName}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[11px] text-slate-500 block">ആകെ ഫീസ് ബാക്കി</span>
                      <span className="text-base font-extrabold font-mono text-rose-600 tabular-nums">
                        ₹{studentBalanceMap.get(selectedStudent.id)?.balanceDue || 0}
                      </span>
                    </div>
                  </div>

                  {/* Pending Change Owed Alert Banner with 1-tap Mark Returned */}
                  {(pendingRefundByStudentId.get(selectedStudent.id)?.totalPending || 0) > 0 && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-extrabold">
                          തിരിച്ചു കൊടുക്കാനുള്ള ബാക്കി: ₹
                          {pendingRefundByStudentId.get(selectedStudent.id)?.totalPending}
                        </p>
                        <p className="text-[11px] text-amber-800">
                          മുമ്പ് അധികം നൽകിയ തുകയിലെ ബാക്കി ചില്ലറ തിരിച്ചു നൽകുമ്പോൾ ഇവിടെ അടയാളപ്പെടുത്തുക.
                        </p>
                      </div>
                      {onRecordRefundReturn && (() => {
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

                  {resultEntryMap.get(selectedStudent.id)?.status === "withheld" && (
                    <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                      <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        ഈ കുട്ടിയുടെ പരീക്ഷാ ഫലം വിത്ത്ഹെൽഡിലാണ്. വിത്ത്ഹെൽഡ് ഫീസുകൾ മുഴുവൻ അടയ്ക്കുമ്പോൾ റിസൾട്ട് ഓട്ടോമാറ്റിക്കായി റിലീസ് ആകും.
                      </span>
                    </div>
                  )}

                  {/* Amount & Payment Mode Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        കുട്ടി തന്ന തുക (₹) — ഉദാ: 1000 *
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        value={customPayAmount}
                        onChange={(e) => setCustomPayAmount(e.target.value)}
                        placeholder={String(
                          selectedStudentPendingTotalChecked ||
                            studentBalanceMap.get(selectedStudent.id)?.balanceDue ||
                            500
                        )}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-base font-mono font-bold outline-none focus:border-emerald-500 tabular-nums"
                      />
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {[500, 1000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCustomPayAmount(String(preset))}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-mono font-bold text-slate-700 cursor-pointer"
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
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[11px] font-mono font-bold text-emerald-700 cursor-pointer"
                          >
                            കൃത്യം ₹{selectedStudentPendingTotalChecked}
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        പേയ്‌മെന്റ് രീതി
                      </label>
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value as "cash" | "upi" | "bank")}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-emerald-500"
                      >
                        <option value="cash">ക്യാഷ് (Cash)</option>
                        <option value="upi">UPI / QR Scan</option>
                        <option value="bank">ബാങ്ക് ട്രാൻസ്ഫർ</option>
                      </select>
                    </div>
                  </div>

                  {/* Unified Checklist of Pending Items + Open Hadiya */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-800">
                        അടയ്ക്കേണ്ട ഫീസ് ഇനങ്ങൾ (ചെക്ക്ബോക്സ് മാറ്റാം)
                      </span>
                      {(studentBalanceMap.get(selectedStudent.id)?.pendingRules.length || 0) > 1 && (
                        <button
                          type="button"
                          onClick={() => handleSelectStudent(selectedStudent)}
                          className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          എല്ലാം തിരഞ്ഞെടുക്കുക
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-slate-200/70 bg-white rounded-xl border border-slate-200 overflow-hidden">
                      {(studentBalanceMap.get(selectedStudent.id)?.pendingRules || []).map(
                        ({ rule, due }) => {
                          const isChecked = checkedRuleIds.includes(rule.id);
                          const allocItem = allocationPreview?.items.find((x) => x.rule.id === rule.id);
                          return (
                            <div
                              key={rule.id}
                              className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                                isChecked ? "bg-white" : "bg-slate-50/60 opacity-65"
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
                                  <p className="font-bold text-slate-800 truncate">{rule.title}</p>
                                  <p className="text-[11px] text-slate-500 tabular-nums">
                                    ബാക്കി ₹{due}
                                    {allocItem ? (
                                      <span className="text-emerald-700 font-bold ml-1.5">
                                        → ഇപ്പോൾ ₹{allocItem.applied}
                                        {allocItem.balanceAfter > 0
                                          ? ` (ശേഷിക്കുന്നത് ₹${allocItem.balanceAfter})`
                                          : " ✓"}
                                      </span>
                                    ) : null}
                                  </p>
                                </div>
                              </label>

                              <button
                                type="button"
                                onClick={() => handleIsolateRule(rule.id)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-[11px] font-bold text-slate-600 cursor-pointer shrink-0"
                              >
                                ഇത് മാത്രം
                              </button>
                            </div>
                          );
                        }
                      )}

                      {/* Open Hadiya row — works seamlessly without tab switching */}
                      <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-amber-50/40">
                        <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checkedRuleIds.includes(openHadiyaRule.id)}
                            onChange={() => toggleRuleCheckbox(openHadiyaRule.id)}
                            className="w-4 h-4 rounded accent-amber-600 shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-amber-900 truncate flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>{openHadiyaRule.title}</span>
                            </p>
                            <p className="text-[11px] text-amber-800/80">
                              കുട്ടി നൽകുന്ന തുക ഹദിയയായി മാത്രം രേഖപ്പെടുത്താൻ
                            </p>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleIsolateRule(openHadiyaRule.id)}
                          className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-[11px] font-bold text-amber-900 cursor-pointer shrink-0"
                        >
                          ഹദിയ മാത്രം
                        </button>
                      </div>
                    </div>

                    {allocationPreview && allocationPreview.totalApplied > 0 && (
                      <div className="flex items-center justify-between pt-1 text-xs font-extrabold tabular-nums">
                        <span className="text-slate-600">ഫീസിലേക്ക് വകയിരുത്തുന്നത്:</span>
                        <span className="font-mono text-emerald-700">
                          ₹{allocationPreview.totalApplied}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Excess Cash -> Change Returned Now vs Pending Change Later */}
                  {allocationPreview && allocationPreview.changeToReturn > 0 && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2 font-extrabold text-amber-950 tabular-nums">
                        <span>തിരിച്ചു നൽകേണ്ട ബാക്കി തുക (Change):</span>
                        <span className="font-mono text-base font-black">
                          ₹{allocationPreview.changeToReturn}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setChangeHandling("returned_now")}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition ${
                            changeHandling === "returned_now"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white text-slate-700 border-amber-200"
                          }`}
                        >
                          അപ്പോൾ തന്നെ തിരിച്ചു നൽകി
                        </button>
                        <button
                          type="button"
                          onClick={() => setChangeHandling("pending_later")}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition ${
                            changeHandling === "pending_later"
                              ? "bg-amber-600 text-white border-amber-600"
                              : "bg-white text-slate-700 border-amber-200"
                          }`}
                        >
                          പിന്നീട് തിരിച്ചു നൽകാനുണ്ട് (ബാക്കി രേഖപ്പെടുത്തുക)
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      കുറിപ്പ് (Optional)
                    </label>
                    <input
                      type="text"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      placeholder="ഉദാ: നവംബർ മാസം / 1000 രൂപ നോട്ട്..."
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-emerald-500"
                    />
                  </div>

                  {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}

                  <button
                    type="submit"
                    disabled={isSaving}
                    className={`w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-80 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition ${
                      isSaving ? "btn-saving-active" : ""
                    }`}
                  >
                    <SavingButtonContent
                      isSaving={isSaving}
                      savingLabel="സേവ് ചെയ്യുന്നു..."
                      idleLabel="പണം സ്വീകരിച്ച് രസീത് നൽകുക"
                      icon={<CheckCircle2 className="w-4 h-4 shrink-0" />}
                    />
                  </button>
                </form>

                {/* Student Transaction History Card */}
                <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowStudentHistory((v) => !v)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-slate-600" />
                      <span className="text-xs font-extrabold text-slate-900">
                        {selectedStudent.name} · ഇടപാട് ചരിത്രം ({selectedStudentHistory.length})
                      </span>
                    </div>
                    {showStudentHistory ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>

                  {showStudentHistory && (
                    <div className="border-t border-slate-100 divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {selectedStudentHistory.length === 0 ? (
                        <div className="p-5 text-center text-xs text-slate-500">
                          ഈ കുട്ടിയുടെ പേരിൽ ഇതുവരെ ഇടപാടുകളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.
                        </div>
                      ) : (
                        selectedStudentHistory.map((h) => (
                          <div
                            key={h.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 truncate">{h.title}</p>
                              <p className="text-[11px] text-slate-500 truncate tabular-nums">
                                {new Date(h.date).toLocaleDateString("ml-IN")} · {h.subtitle}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`font-mono font-extrabold tabular-nums ${
                                  h.kind === "payment"
                                    ? "text-emerald-700"
                                    : h.kind === "refund_event"
                                    ? "text-blue-700"
                                    : h.refundRec?.status === "returned"
                                    ? "text-slate-500"
                                    : "text-amber-700"
                                }`}
                              >
                                {h.kind === "payment"
                                  ? `+₹${h.amount}`
                                  : h.kind === "refund_event"
                                  ? `-₹${h.amount}`
                                  : `₹${h.amount}`}
                              </span>
                              {h.kind === "refund_pending" &&
                                h.refundRec &&
                                h.refundRec.status !== "returned" &&
                                h.refundRec.changeOwed - h.refundRec.changeReturned > 0 &&
                                onRecordRefundReturn && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const rf = h.refundRec!;
                                      setRefundTarget(rf);
                                      setRefundAmountDraft(
                                        String(rf.changeOwed - rf.changeReturned)
                                      );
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
              <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-2.5">
                <Wallet className="w-10 h-10 mx-auto text-slate-400" />
                <p className="text-sm font-bold text-slate-700">
                  ഫീസ് / ഹദിയ രേഖപ്പെടുത്താൻ ഇടതുവശത്ത് നിന്ന് ഒരു കുട്ടിയെ തിരഞ്ഞെടുക്കുക
                </p>
                <p className="text-xs text-slate-500">
                  ഒറ്റത്തവണ തുക വിഭജനം, ചെക്ക്ബോക്സ് തിരഞ്ഞെടുപ്പ്, ബാക്കി ചില്ലറ സെറ്റിൽമെന്റ്, ഇടപാട് ചരിത്രം എന്നിവ ഇവിടെ ലഭിക്കും.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PENDING DUES & PENDING REFUNDS */}
      {subTab === "pending" && (
        <div className="print:hidden space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setPendingViewFilter("dues")}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                    pendingViewFilter === "dues"
                      ? "bg-white text-rose-600 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  ഫീസ് കുടിശ്ശിക ({pendingStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPendingViewFilter("refunds")}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                    pendingViewFilter === "refunds"
                      ? "bg-white text-amber-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  തിരിച്ചു നൽകാനുള്ള ചില്ലറ ({pendingRefundRecords.length})
                </button>
              </div>

              {pendingViewFilter === "dues" && (
                <select
                  value={pendingRuleFilter}
                  onChange={(e) => setPendingRuleFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none"
                >
                  <option value="all">എല്ലാ ഫീസ് ഇനങ്ങളും</option>
                  {effectiveRules
                    .filter((r) => !r.isHadiya)
                    .map((r) => {
                      const amt = resolveFeeAmountForClass(r, usthadClass);
                      if (amt <= 0) return null;
                      return (
                        <option key={r.id} value={r.id}>
                          {r.title} (₹{amt})
                        </option>
                      );
                    })}
                </select>
              )}
            </div>

            <span className="text-xs font-mono font-bold text-rose-600 tabular-nums">
              {pendingViewFilter === "dues"
                ? `${pendingStudents.length} കുട്ടികൾ · ആകെ ബാക്കി ₹${metrics.totalDue}`
                : `തിരിച്ചു നൽകാൻ: ₹${metrics.totalPendingChangeOwed}`}
            </span>
          </div>

          {pendingViewFilter === "dues" ? (
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
              {pendingStudents.length === 0 ? (
                <div className="p-10 text-center text-sm font-bold text-emerald-700">
                  ഈ വിഭാഗത്തിൽ കുടിശ്ശികയുള്ള കുട്ടികളാരും ഇല്ല!
                </div>
              ) : (
                pendingStudents.map((st, idx) => {
                  const bal = studentBalanceMap.get(st.id);
                  const ruleSpecificDue =
                    pendingRuleFilter === "all"
                      ? bal?.balanceDue || 0
                      : bal?.pendingRules.find((pr) => pr.rule.id === pendingRuleFilter)?.due || 0;
                  return (
                    <div
                      key={st.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">
                            {String(st.rollNo || st.rollNumber || idx + 1).padStart(2, "0")}
                          </span>
                          {st.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate tabular-nums">
                          രക്ഷിതാവ്: {st.fatherName || "—"}
                          {st.phone ? ` · ${st.phone}` : ""} · ബാക്കി:{" "}
                          <strong className="font-mono text-rose-600">₹{ruleSpecificDue}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onCopyOrShareWhatsApp(
                              st.phone,
                              buildPendingFeeReminderText(st, ruleSpecificDue),
                              `${st.name}-നുള്ള ഫീസ് റിമൈൻഡർ തയ്യാറായി!`
                            )
                          }
                          className="min-h-[42px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectStudent(
                              st,
                              pendingRuleFilter !== "all" ? pendingRuleFilter : undefined
                            );
                            setSubTab("collection");
                          }}
                          className="min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
              {pendingRefundRecords.length === 0 ? (
                <div className="p-10 text-center text-sm font-bold text-emerald-700">
                  തിരിച്ചു നൽകാൻ ബാക്കിയുള്ള ചില്ലറ തുകകളൊന്നുമില്ല!
                </div>
              ) : (
                pendingRefundRecords.map((rf) => {
                  const rem = Math.max(0, rf.changeOwed - rf.changeReturned);
                  return (
                    <div
                      key={rf.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {rf.studentName}{" "}
                          <span className="font-mono text-xs text-slate-400">· {rf.receiptNo}</span>
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          തന്നത് ₹{rf.tenderedAmount} · ഫീസ് ₹{rf.appliedAmount} · തിരിച്ചു നൽകിയത് ₹
                          {rf.changeReturned} ·{" "}
                          <strong className="text-amber-700">ബാക്കി ₹{rem}</strong>
                        </p>
                      </div>
                      {onRecordRefundReturn && (
                        <button
                          type="button"
                          onClick={() => {
                            setRefundTarget(rf);
                            setRefundAmountDraft(String(rem));
                            setRefundModeDraft("cash");
                            setRefundNotesDraft("");
                          }}
                          className="min-h-[42px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>തിരിച്ചു നൽകി (₹{rem})</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: RECEIPT & REFUND LEDGER */}
      {subTab === "ledgers" && (
        <div className="print:hidden space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="രസീത് നമ്പർ, കുട്ടി, അല്ലെങ്കിൽ ഫീസ് ഇനം തിരയുക..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-2xl bg-white border border-slate-200 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 self-start">
              {(
                [
                  { id: "all", label: "എല്ലാം" },
                  { id: "receipts", label: "രസീതുകൾ" },
                  { id: "refunds", label: `ചില്ലറ ബാക്കി (${feeRefunds.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLedgerFilter(t.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                    ledgerFilter === t.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {ledgerFilter !== "receipts" && filteredLedgerRefunds.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-3xl overflow-hidden divide-y divide-amber-200/70">
              {filteredLedgerRefunds.map((rf) => {
                const rem = Math.max(0, rf.changeOwed - rf.changeReturned);
                return (
                  <div
                    key={rf.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-extrabold text-amber-800">
                          {rf.receiptNo}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{rf.studentName}</span>
                        <span
                          className={`text-[11px] font-bold ${
                            rf.status === "returned" ? "text-emerald-700" : "text-amber-800"
                          }`}
                        >
                          {rf.status === "returned"
                            ? "· ചില്ലറ മുഴുവൻ തിരിച്ചു നൽകി ✓"
                            : `· തിരിച്ചു നൽകാൻ ബാക്കി: ₹${rem}`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                        തന്നത് ₹{rf.tenderedAmount} · ഫീസ് ₹{rf.appliedAmount} · ആകെ ചില്ലറ ₹
                        {rf.changeOwed} · തിരിച്ചു നൽകിയത് ₹{rf.changeReturned}
                      </p>
                      {rf.events && rf.events.length > 0 && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {rf.events
                            .map(
                              (ev) =>
                                `${new Date(ev.date).toLocaleDateString("ml-IN")}: ₹${ev.amount} (${ev.mode.toUpperCase()})`
                            )
                            .join(" · ")}
                        </p>
                      )}
                    </div>

                    {rem > 0 && onRecordRefundReturn && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundTarget(rf);
                          setRefundAmountDraft(String(rem));
                          setRefundModeDraft("cash");
                          setRefundNotesDraft("");
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>തിരിച്ചു നൽകി</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {ledgerFilter !== "refunds" && (
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
              {filteredLedgerPayments.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  ഇതുവരെ ഫീസ് രസീതുകളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.
                </div>
              ) : (
                filteredLedgerPayments.map((p) => {
                  const canModify =
                    p.collectedById === usthad.id || p.collectedRole === "class_usthad";
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`font-mono text-xs font-bold tabular-nums ${
                              pendingFeePaymentIds?.has(p.id) ? "text-amber-700" : "text-emerald-700"
                            }`}
                          >
                            {p.receiptNo}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{p.studentName}</span>
                          {pendingFeePaymentIds?.has(p.id) && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                              ⏳ ക്ലൗഡ് സിങ്ക് ബാക്കി
                            </span>
                          )}
                          {p.isHadiya && (
                            <span className="text-[11px] font-bold text-amber-700 inline-flex items-center gap-0.5">
                              <Sparkles className="w-3 h-3" /> ഹദിയ
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {p.feeTitle} · {new Date(p.date).toLocaleDateString("ml-IN")} ·{" "}
                          {p.collectedByName} ({p.paymentMode.toUpperCase()})
                          {p.notes ? ` · "${p.notes}"` : ""}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <div className="text-right mr-1">
                          <p className="text-sm font-extrabold font-mono text-emerald-700 tabular-nums">
                            ₹{p.paidAmount}
                          </p>
                          {p.balanceAmount > 0 && (
                            <p className="text-[11px] font-mono text-rose-600 tabular-nums">
                              ബാക്കി ₹{p.balanceAmount}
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
                          className="min-h-[40px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          title="രസീത് പ്രിന്റ് / WhatsApp"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">രസീത്</span>
                        </button>
                        {canModify && onUpdatePayment && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPayment(p);
                              setEditAmountDraft(String(p.paidAmount));
                              setEditModeDraft(p.paymentMode);
                              setEditNotesDraft(p.notes || "");
                            }}
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 flex items-center justify-center cursor-pointer"
                            title="തിരുത്തുക"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canModify && onDeletePayment && (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmPayment(p)}
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                            title="ഒഴിവാക്കുക"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* SUB-TAB 4: ITEM-WISE & DAILY REPORTS */}
      {subTab === "reports" && (
        <div className="print:hidden space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">ആകെ കളക്ഷൻ</span>
              <span className="text-lg font-black font-mono text-emerald-700 tabular-nums">
                ₹{metrics.totalCollected}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">ക്യാഷ് (Cash)</span>
              <span className="text-lg font-black font-mono text-blue-700 tabular-nums">
                ₹{metrics.cashTotal}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">UPI / ബാങ്ക്</span>
              <span className="text-lg font-black font-mono text-purple-700 tabular-nums">
                ₹{metrics.digitalTotal}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3">
              <span className="text-[11px] font-semibold text-slate-500 block">
                {metrics.totalPendingChangeOwed > 0 ? "ചില്ലറ തിരിച്ചു നൽകാൻ" : "ഇന്നത്തെ കളക്ഷൻ"}
              </span>
              <span
                className={`text-lg font-black font-mono tabular-nums ${
                  metrics.totalPendingChangeOwed > 0 ? "text-amber-700" : "text-slate-900"
                }`}
              >
                ₹{metrics.totalPendingChangeOwed > 0 ? metrics.totalPendingChangeOwed : metrics.todayTotal}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              ഓരോ ഫീസ് ഇനത്തിലും പിരിച്ചെടുത്തതും നൽകിയവരും (Item-wise Collection)
            </h3>

            {effectiveRules.map((rule) => {
              const rulePays = feePayments.filter((p) => p.feeRuleId === rule.id);
              const totalCollectedForRule = rulePays.reduce(
                (s, p) => s + (Number(p.paidAmount) || 0),
                0
              );
              const classFeeAmount = resolveFeeAmountForClass(rule, usthadClass);

              const paidStudents = students
                .map((st) => {
                  const paidAmt = studentBalanceMap.get(st.id)?.rulePaidMap[rule.id] || 0;
                  return { student: st, paidAmt };
                })
                .filter((x) => x.paidAmt > 0);

              const pendingForRule =
                !rule.isHadiya && classFeeAmount > 0
                  ? students
                      .map((st) => {
                        const paidAmt = studentBalanceMap.get(st.id)?.rulePaidMap[rule.id] || 0;
                        const amtForSt = resolveFeeAmountForClass(rule, st.classLevel);
                        const due = Math.max(0, amtForSt - paidAmt);
                        return { student: st, due };
                      })
                      .filter((x) => x.due > 0)
                  : [];

              const isExpanded = expandedReportRuleId === rule.id;

              return (
                <div
                  key={rule.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedReportRuleId(isExpanded ? null : rule.id)}
                    className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">{rule.title}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {paidStudents.length} പേർ നൽകി
                        {!rule.isHadiya && classFeeAmount > 0
                          ? ` · ${pendingForRule.length} പേർ ബാക്കി`
                          : ""}
                        {classFeeAmount > 0 ? ` · നിശ്ചിത തുക ₹${classFeeAmount}` : " · ഓപ്പൺ"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-black text-base text-emerald-700 tabular-nums">
                        ₹{totalCollectedForRule}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-100 p-3.5 bg-slate-50/70 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1.5">
                        <p className="font-extrabold text-emerald-700">
                          തന്നവർ ({paidStudents.length} പേർ)
                        </p>
                        {paidStudents.length === 0 ? (
                          <p className="text-slate-400">ആരും അടച്ചിട്ടില്ല.</p>
                        ) : (
                          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto">
                            {paidStudents.map(({ student: st, paidAmt }) => (
                              <div
                                key={st.id}
                                className="px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <span className="font-bold text-slate-800 truncate">{st.name}</span>
                                <span className="font-mono font-bold text-emerald-700 shrink-0">
                                  ₹{paidAmt}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {!rule.isHadiya && classFeeAmount > 0 && (
                        <div className="space-y-1.5">
                          <p className="font-extrabold text-rose-600">
                            തരാനുള്ളവർ ({pendingForRule.length} പേർ)
                          </p>
                          {pendingForRule.length === 0 ? (
                            isFeesPendingSync ? (
                              <p className="text-amber-700 font-bold">⏳ ക്ലൗഡ് സിങ്ക് ബാക്കി</p>
                            ) : (
                              <p className="text-emerald-700 font-bold">എല്ലാവരും അടച്ചു ✓</p>
                            )
                          ) : (
                            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto">
                              {pendingForRule.map(({ student: st, due }) => (
                                <div
                                  key={st.id}
                                  className="px-3 py-2 flex items-center justify-between gap-2"
                                >
                                  <span className="font-medium text-slate-700 truncate">
                                    {st.name}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSelectStudent(st, rule.id);
                                      setSubTab("collection");
                                    }}
                                    className="font-mono font-bold text-rose-600 hover:underline shrink-0 cursor-pointer"
                                  >
                                    ബാക്കി ₹{due} →
                                  </button>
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

      {/* SUB-TAB 5: FEE ITEMS / CREATOR-SCOPED CUSTOM FEES */}
      {subTab === "rules" && (
        <div className="print:hidden space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                മദ്റസ ഫീസ് ഇനങ്ങൾ ({effectiveRules.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                {canCreateFees
                  ? "നിങ്ങൾ നിർമ്മിക്കുന്ന ഫീസ് ഇനങ്ങൾ നിങ്ങളുടെ ക്ലാസ്സിന് മാത്രമായി കാണിക്കും (തിരുത്താനും ഡിലീറ്റ് ചെയ്യാനും സാധിക്കും)."
                  : "പുതിയ ഫീസ് ഇനങ്ങൾ ചേർക്കാൻ സദർ ഉസ്താദിന്റെ അനുമതി (canCreateFees) ആവശ്യമാണ്."}
              </p>
            </div>

            {canCreateFees && onUpsertFeeRule && (
              <button
                type="button"
                onClick={() => {
                  setRuleFormError("");
                  setEditingRule(null);
                  setNewRuleTitle("");
                  setNewRuleAmount("100");
                  setNewRuleScope("per_student");
                  setNewRuleWithholdOnPending(false);
                  setIsRuleModalOpen(true);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>പുതിയ ഫീസ് ഇനം ചേർക്കുക</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {effectiveRules.map((rule) => {
              const triggersWithhold =
                rule.withholdOnPending === true ||
                (rule.withholdOnPending === undefined && rule.mandatoryForExam);
              const classAmt = resolveFeeAmountForClass(rule, usthadClass);
              const isOwnCustomRule = Boolean(
                rule.createdByUsthadId && rule.createdByUsthadId === usthad.id
              );
              const linkedPayments = feePayments.filter((p) => p.feeRuleId === rule.id);
              const linkedTotal = linkedPayments.reduce(
                (s, p) => s + (Number(p.paidAmount) || 0),
                0
              );

              return (
                <div
                  key={rule.id}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                      {rule.title}
                    </h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono font-bold text-emerald-700 text-sm">
                        {classAmt > 0 ? `₹${classAmt}` : "ഓപ്പൺ"}
                      </span>
                      {isOwnCustomRule && canCreateFees && onUpsertFeeRule && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRule(rule);
                            setNewRuleTitle(rule.title);
                            setNewRuleAmount(String(rule.amount));
                            setNewRuleScope(rule.scope);
                            setNewRuleWithholdOnPending(Boolean(triggersWithhold));
                            setRuleFormError("");
                            setIsRuleModalOpen(true);
                          }}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 flex items-center justify-center cursor-pointer"
                          title="തിരുത്തുക"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isOwnCustomRule && canCreateFees && onDeleteFeeRule && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirmRule({
                              rule,
                              paymentCount: linkedPayments.length,
                              collectedTotal: linkedTotal,
                            })
                          }
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                          title="ഒഴിവാക്കുക"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {rule.scope === "per_student" ? "ഓരോ കുട്ടിക്കും" : "കുടുംബത്തിന്"}
                    {" · "}
                    {isOwnCustomRule ? "നിങ്ങൾ നിർമ്മിച്ചത് (ഈ ക്ലാസ്സ്)" : "സദർ / പൊതു ഫീസ്"}
                    {" · "}
                    {rule.isHadiya
                      ? "ഹദിയ ഇനം"
                      : triggersWithhold
                      ? "പെൻഡിങ് ആയാൽ റിസൾട്ട് വിത്ത്ഹെൽഡ്"
                      : "ഓപ്ഷണൽ"}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MARK CHANGE RETURNED MODAL */}
      {refundTarget && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveRefundReturn}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  ബാക്കി ചില്ലറ തിരിച്ചു നൽകി (Mark Returned)
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  {refundTarget.studentName} · {refundTarget.receiptNo} · ബാക്കി ₹
                  {Math.max(0, refundTarget.changeOwed - refundTarget.changeReturned)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs flex justify-between font-bold tabular-nums">
              <span>തന്നത്: ₹{refundTarget.tenderedAmount}</span>
              <span>ഫീസ്: ₹{refundTarget.appliedAmount}</span>
              <span>തിരിച്ചു നൽകിയത്: ₹{refundTarget.changeReturned}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ഇപ്പോൾ തിരിച്ചു നൽകുന്ന തുക (₹) *
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, refundTarget.changeOwed - refundTarget.changeReturned)}
                required
                value={refundAmountDraft}
                onChange={(e) => setRefundAmountDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                തിരിച്ചു നൽകിയ രീതി
              </label>
              <select
                value={refundModeDraft}
                onChange={(e) => setRefundModeDraft(e.target.value as "cash" | "upi" | "bank")}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none"
              >
                <option value="cash">ക്യാഷ് (Cash)</option>
                <option value="upi">UPI / GPay</option>
                <option value="bank">ബാങ്ക്</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">കുറിപ്പ്</label>
              <input
                type="text"
                value={refundNotesDraft}
                onChange={(e) => setRefundNotesDraft(e.target.value)}
                placeholder="ഉദാ: രക്ഷിതാവിന്റെ കയ്യിൽ കൊടുത്തു..."
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                വേണ്ട
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className={`min-h-[44px] px-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-80 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  isSaving ? "btn-saving-active" : ""
                }`}
              >
                <SavingButtonContent
                  isSaving={isSaving}
                  savingLabel="സേവ്..."
                  idleLabel="രേഖപ്പെടുത്തുക"
                  icon={<CheckCircle2 className="w-4 h-4 shrink-0" />}
                />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT PAYMENT MODAL */}
      {editingPayment && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveEditedPayment}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">രസീത് തിരുത്തുക</h3>
                <p className="text-xs text-slate-500">
                  {editingPayment.receiptNo} · {editingPayment.studentName} ·{" "}
                  {editingPayment.feeTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">അടച്ച തുക (₹) *</label>
              <input
                type="number"
                min={1}
                required
                value={editAmountDraft}
                onChange={(e) => setEditAmountDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">പേയ്‌മെന്റ് രീതി</label>
              <select
                value={editModeDraft}
                onChange={(e) => setEditModeDraft(e.target.value as "cash" | "upi" | "bank")}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none"
              >
                <option value="cash">ക്യാഷ് (Cash)</option>
                <option value="upi">UPI / QR Scan</option>
                <option value="bank">ബാങ്ക് ട്രാൻസ്ഫർ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">കുറിപ്പ്</label>
              <input
                type="text"
                value={editNotesDraft}
                onChange={(e) => setEditNotesDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className={`min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-80 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  isSaving ? "btn-saving-active" : ""
                }`}
              >
                <SavingButtonContent
                  isSaving={isSaving}
                  savingLabel="സേവ് ചെയ്യുന്നു..."
                  idleLabel="മാറ്റങ്ങൾ സേവ് ചെയ്യുക"
                  icon={<Save className="w-4 h-4 shrink-0" />}
                />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE PAYMENT CONFIRM MODAL */}
      {deleteConfirmPayment && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">രസീത് ഒഴിവാക്കണോ?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  {deleteConfirmPayment.receiptNo} · {deleteConfirmPayment.studentName} (₹
                  {deleteConfirmPayment.paidAmount}) ലെഡ്ജറിൽ നിന്ന് നീക്കം ചെയ്യപ്പെടും.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmPayment(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                വേണ്ട
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  if (onDeletePayment) {
                    const ok = await onDeletePayment(deleteConfirmPayment.id);
                    if (ok === true || ok === "queued") setDeleteConfirmPayment(null);
                  }
                }}
                className={`min-h-[42px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-80 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  isSaving ? "btn-saving-active" : ""
                }`}
              >
                <SavingButtonContent
                  isSaving={isSaving}
                  savingLabel="നീക്കുന്നു..."
                  idleLabel="ഒഴിവാക്കുക"
                  icon={<Trash2 className="w-4 h-4 shrink-0" />}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CUSTOM FEE RULE CASCADING CONFIRMATION MODAL */}
      {deleteConfirmRule && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-extrabold text-slate-900">
                  ഫീസ് ഇനവും രസീതുകളും നീക്കം ചെയ്യണോ?
                </h3>
                <p className="text-xs text-slate-700 font-bold">
                  "{deleteConfirmRule.rule.title}"
                </p>
                {deleteConfirmRule.paymentCount > 0 ? (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 font-semibold">
                    മുന്നറിയിപ്പ്: ഈ ഇനത്തിൽ ഇതിനകം{" "}
                    <strong className="font-mono">{deleteConfirmRule.paymentCount}</strong> രസീതുകൾ
                    (ആകെ <strong className="font-mono">₹{deleteConfirmRule.collectedTotal}</strong>)
                    പിരിച്ചിട്ടുണ്ട്. സ്ഥിരീകരിച്ചാൽ ഫീസ് ഇനത്തോടൊപ്പം ബന്ധപ്പെട്ട രസീതുകളും
                    നീക്കം ചെയ്യപ്പെടും!
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    ഈ ഫീസ് ഇനത്തിൽ ഇതുവരെ തുകയൊന്നും പിരിച്ചിട്ടില്ല.
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRule(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  if (onDeleteFeeRule) {
                    const ok = await onDeleteFeeRule(deleteConfirmRule.rule.id);
                    if (ok === true || ok === "queued") setDeleteConfirmRule(null);
                  }
                }}
                className={`min-h-[44px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-80 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                  isSaving ? "btn-saving-active" : ""
                }`}
              >
                <SavingButtonContent
                  isSaving={isSaving}
                  savingLabel="നീക്കം ചെയ്യുന്നു..."
                  idleLabel="ഉറപ്പാണ്, നീക്കം ചെയ്യുക"
                  icon={<Trash2 className="w-4 h-4 shrink-0" />}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT CUSTOM FEE RULE MODAL */}
      {isRuleModalOpen && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveRuleForm}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {editingRule ? "കസ്റ്റം ഫീസ് ഇനം തിരുത്തുക" : "പുതിയ ഫീസ് ഇനം ചേർക്കുക"}
                </h3>
                <p className="text-[11px] text-indigo-700 font-bold">
                  {cohortBadge} · നിങ്ങളുടെ അക്കൗണ്ടിന് മാത്രമായി
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsRuleModalOpen(false);
                  setEditingRule(null);
                }}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingRule && (() => {
              const cnt = feePayments.filter((p) => p.feeRuleId === editingRule.id).length;
              if (cnt === 0) return null;
              return (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
                  ശ്രദ്ധിക്കുക: ഈ ഇനത്തിൽ ഇതിനകം {cnt} രസീതുകൾ രേഖപ്പെടുത്തിയിട്ടുണ്ട്. തുക മാറ്റുന്നത് നിലവിലുള്ള കുട്ടികളുടെ ബാക്കി കണക്കുകളെ ബാധിക്കും.
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ഫീസിന്റെ പേര് *</label>
              <input
                type="text"
                required
                value={newRuleTitle}
                onChange={(e) => setNewRuleTitle(e.target.value)}
                placeholder="ഉദാ: ക്ലാസ് ലൈബ്രറി ഫണ്ട്"
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">തുക (₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newRuleAmount}
                  onChange={(e) => setNewRuleAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">സ്കോപ്പ്</label>
                <select
                  value={newRuleScope}
                  onChange={(e) => setNewRuleScope(e.target.value as "per_student" | "per_family")}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none"
                >
                  <option value="per_student">ഓരോ കുട്ടിക്കും</option>
                  <option value="per_family">കുടുംബത്തിന്</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <p className="text-xs font-extrabold text-slate-900">
                ഈ ഫീസ് പെൻഡിങ് ആയാൽ കുട്ടിയുടെ പരീക്ഷാ റിസൾട്ട് വിത്ത് ഹോൾഡ് (Withheld) ചെയ്യണോ?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewRuleWithholdOnPending(true)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    newRuleWithholdOnPending
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  അതെ, വിത്ത് ഹോൾഡ് ചെയ്യണം
                </button>
                <button
                  type="button"
                  onClick={() => setNewRuleWithholdOnPending(false)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    !newRuleWithholdOnPending
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  വേണ്ട (നിർബന്ധമല്ല)
                </button>
              </div>
            </div>

            {ruleFormError && <p className="text-xs font-bold text-rose-600">{ruleFormError}</p>}

            <button
              type="submit"
              disabled={isSaving}
              className={`w-full min-h-[46px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-80 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                isSaving ? "btn-saving-active" : ""
              }`}
            >
              <SavingButtonContent
                isSaving={isSaving}
                savingLabel="സേവ് ചെയ്യുന്നു..."
                idleLabel={editingRule ? "മാറ്റങ്ങൾ സേവ് ചെയ്യുക" : "ഫീസ് ഇനം സേവ് ചെയ്യുക"}
                icon={<Save className="w-4 h-4 shrink-0" />}
              />
            </button>
          </form>
        </div>
      )}

      {/* PRINTABLE RECEIPT MODAL */}
      {receiptPreview && (() => {
        const isReceiptPendingCloud = receiptPreview.items.some((it) => pendingFeePaymentIds?.has(it.id));
        return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:static print:bg-transparent print:p-0">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl print:border-slate-800 print:shadow-none print:max-w-none print:rounded-none">
            <div className="print:hidden flex items-center justify-between border-b border-slate-100 pb-3">
              <span className={`text-xs font-extrabold ${isReceiptPendingCloud ? "text-amber-700" : "text-emerald-700"}`}>
                {isReceiptPendingCloud ? "⏳ താൽക്കാലിക രസീത് (സിങ്ക് ബാക്കി)" : "ഫീസ് രസീത് പ്രിവ്യൂ"}
              </span>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isReceiptPendingCloud && (
              <div className="print:hidden p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-900 flex items-center justify-between gap-2">
                <span>⏳ ഈ രസീത് ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡിലേക്ക് സിങ്ക് ആയിട്ടില്ല.</span>
                {onSyncPendingOutbox && (
                  <button
                    type="button"
                    onClick={onSyncPendingOutbox}
                    disabled={isSyncingOutbox}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-extrabold shrink-0 cursor-pointer"
                  >
                    {isSyncingOutbox ? "സിങ്ക്..." : "സിങ്ക്"}
                  </button>
                )}
              </div>
            )}

            <div className="border-2 border-slate-800 rounded-2xl p-4 space-y-3 text-slate-900">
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

              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span>
                  രസീത്: <strong>{receiptPreview.receiptNo}</strong>
                </span>
                <span>{new Date(receiptPreview.date).toLocaleDateString("ml-IN")}</span>
              </div>

              <div className="border-t border-b border-slate-200 py-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">വിദ്യാർത്ഥി:</span>
                  <strong className="text-right">{receiptPreview.studentName}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">ക്ലാസ്സ്:</span>
                  <span className="font-bold">
                    {receiptPreview.classLevel} · Div {receiptPreview.division}
                    {academicYear ? ` (${academicYear})` : ""}
                  </span>
                </div>
                <div className="pt-1 space-y-1 border-t border-dashed border-slate-200">
                  {receiptPreview.items.map((it) => (
                    <div key={it.id} className="flex justify-between gap-2 tabular-nums">
                      <span className="text-slate-700">{it.feeTitle}</span>
                      <span className="font-mono font-bold">₹{it.paidAmount}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between gap-2 pt-1 border-t border-slate-100">
                  <span className="text-slate-500">പേയ്‌മെന്റ് രീതി:</span>
                  <span className="font-mono uppercase font-bold">{receiptPreview.paymentMode}</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-500 block">സ്വീകരിച്ച തുക</span>
                  <span className="text-xl font-black font-mono text-emerald-700 tabular-nums">
                    ₹{receiptPreview.totalPaid}
                  </span>
                  {receiptPreview.changeReturned && receiptPreview.changeReturned > 0 ? (
                    <span className="text-[11px] font-bold text-emerald-700 block">
                      തന്നത് ₹{receiptPreview.tenderedAmount} · തിരിച്ചു നൽകിയ ബാക്കി ₹
                      {receiptPreview.changeReturned}
                    </span>
                  ) : null}
                  {receiptPreview.changePending && receiptPreview.changePending > 0 ? (
                    <span className="text-[11px] font-bold text-amber-700 block">
                      തന്നത് ₹{receiptPreview.tenderedAmount} · തിരിച്ചു നൽകാനുള്ള ബാക്കി ₹
                      {receiptPreview.changePending}
                    </span>
                  ) : null}
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">ഇനി ആകെ ബാക്കി</span>
                  <span className="text-sm font-bold font-mono text-slate-800 tabular-nums">
                    ₹{receiptPreview.remainingTotalDue}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <span>സ്വീകരിച്ചത്: {receiptPreview.collectedByName}</span>
                <span>ഒപ്പ് / സീൽ</span>
              </div>
            </div>

            <div className="print:hidden grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const stObj = students.find((s) => s.id === receiptPreview.studentId);
                  onCopyOrShareWhatsApp(
                    stObj?.phone,
                    buildBatchReceiptWhatsAppText(receiptPreview),
                    "രസീത് സന്ദേശം WhatsApp / ക്ലിപ്പ്ബോർഡിൽ തയ്യാറായി!"
                  );
                }}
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
        );
      })()}
    </div>
  );
}
