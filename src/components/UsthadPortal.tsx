import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Users,
  Award,
  HeartHandshake,
  LogOut,
  RefreshCw,
  Search,
  Plus,
  Edit3,
  KeyRound,
  CheckCircle2,
  Lock,
  Save,
  Delete,
  X,
  AlertCircle,
  Cloud,
  ChevronLeft,
  ChevronRight,
  User,
  BookOpen,
  ArrowLeft,
  Sparkles,
  Printer,
  MessageCircle,
  Wallet,
  Clock,
  Trophy,
  Unlock,
  Copy,
  Filter,
  Calendar,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
  Home,
  ArrowRightLeft,
  Briefcase,
  Star,
  Volume2,
  VolumeX,
  Download,
  Share2,
  Loader2,
  FileSpreadsheet,
} from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import {
  Student,
  CentralUsthad,
  UsthadCohortAssignment,
  ExamResultSettings,
  StudentResultEntry,
  SubjectAssessmentComponent,
  TarbiyahCycle,
  TarbiyahQuestion,
  TarbiyahNamazDetailRecord,
  StudentTarbiyahRecord,
  FeeRule,
  FeePaymentRecord,
  FeeRefundRecord,
  FeeRefundEvent,
  ClassSubmissionLock,
  DEFAULT_FEE_RULES,
  isFeeRuleVisibleForUsthad,
  resolveFeeAmountForClass,
  evaluateParentEntryLockStatus,
  getLocalTodayYmd,
  getEffectiveStudentPinInfo,
  getPasswordFieldMetaMl,
  isStudentPasswordMissing,
  StudentPinSourceType,
  formatDobReadable,
  ExamTermType,
  isTarbiyahTeacherQuestion,
  isTarbiyahParentQuestion,
  computeTarbiyahQuestionMaxPoints,
  isClassApplicableToTarbiyahCycle,
  evaluateTarbiyahResultPublished,
} from "../types";
import { getSubjectsForClass } from "../data/subjectDirectory";
import {
  ClassDivisionEntry,
  UsthadPortalPublicMeta,
  UsthadPortalScopedState,
  DEFAULT_USTHAD_PERMISSIONS,
  normalizeHubClass,
  normalizeHubDivision,
  normalizeUsthadDivisionScope,
  getUsthadAssignedClasses,
  getUsthadAssignedCohorts,
  doesStudentMatchCohort,
  doesStudentBelongToUsthad,
  formatCohortShortLabel,
  formatCohortFullLabel,
  formatUsthadAssignmentsSummary,
  sanitizeStudentRecord,
  mergeMasterStudents,
  buildParentPortalUrl,
  fetchModularPortalSnapshotFromFirestore,
} from "../utils/centralHubSync";
import {
  DEFAULT_EXAM_SETTINGS,
  calculateStudentOverallResult,
  resolveSubjectAssessment,
  getStudentComponentMarkValue,
} from "../utils/resultUtils";
import {
  DEFAULT_TARBIYAH_QUESTIONS,
  renderQuestionInputWidget,
} from "./TarbiyahManager";
import {
  PointRewardChip,
  TarbiyahBonusToggle,
  TarbiyahWidgetFeedbackMeta,
} from "./tarbiyah/TarbiyahWidgets";
import TarbiyahDailyLedgerModal from "./tarbiyah/TarbiyahDailyLedgerModal";
import {
  TarbiyahFloatingParticle,
  TarbiyahFlyingParticles,
} from "./tarbiyah/TarbiyahGamifiedOverlay";
import {
  isTarbiyahSfxMuted,
  playTarbiyahPointSound,
  prefersReducedMotion,
  setTarbiyahSfxMuted,
  triggerTarbiyahHaptic,
} from "../utils/tarbiyahGamifiedFeedback";
import QuickStudentAddSheet from "./QuickStudentAddSheet";
import UsthadClassFeesView from "./UsthadClassFeesView";
import {
  UsthadTabulationRegisterSheet,
  UsthadTarbiyahReportSheet,
} from "./UsthadPrintViews";
import HifzRegisterPrintModal from "./HifzRegisterPrintModal";
import SamasthaCsvImporterModal from "./SamasthaCsvImporterModal";
import UsthadKitTab from "./UsthadKitTab";
import {
  EMPTY_HIFZ_SYLLABUS,
  fetchHifzSyllabus,
  getLocalHifzSyllabus,
  hasHifzSyllabusForClass,
} from "../utils/hifzSyllabus";
import { HifzSyllabusData, UsthadAuthMode } from "../types";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import {
  readPortalSnapshotAuthMode,
  verifyGoogleUsthadMembership,
  submitUsthadInboxPatchToFirestore,
  UsthadInboxPatchType,
} from "../utils/serverlessPortalSync";
import DateTimeDeadlineInput from "./DateTimeDeadlineInput";
import LiveCountdownTimer from "./LiveCountdownTimer";
import { SavingButtonContent } from "./SavingProgressLabel";
import {
  fetchWithTimeout,
  withAsyncTimeout,
  fetchWithWakeupRetry as sharedFetchWithWakeupRetry,
  wakeUpServerInBackground,
} from "../utils/adminAuthHeaders";
import {
  isDeadlineExpired,
  formatDeadlineDisplayMl,
  joinDateAndTime,
} from "../utils/deadlineTime";

import {
  buildDemoUsthadPortalMeta,
  buildDemoUsthadPortalState,
  applyDemoUsthadSyncPatch,
} from "../utils/demoMadrasaSandbox";
import PortalLoadingSkeleton, { InlineLoginSpinner } from "./PortalLoadingSkeleton";
import {
  getQuestionCadenceBucket,
  isPeriodicBucket,
  resolveActivePeriodKeyForQuestion,
  getCadenceShortMl,
  formatPeriodKeyMl,
  getIstWallDate,
  getLocalPeriodKey,
  mergeSidePeriodSubmission,
  computeStudentPublishBreakdown,
  sortQuestionsPinnedFirst,
  partitionQuestionsByPendingPriority,
  evaluateSideActivePeriodCompletion,
  buildPeriodHistoryTimeline,
  isTarbiyahPeriodPublishLocked,
  isTarbiyahPeriodBackdatedEditable,
  evaluateDateLockStatus,
  formatQuestionSpecialSummaryMl,
  PartitionedQuestionItem,
} from "../utils/tarbiyahCadence";
import {
  downloadElementAsPng,
  shareElementPngToWhatsApp,
} from "../utils/pngExportShare";

type UsthadPortalTab = "home" | "students" | "marks" | "tarbiyah" | "fees" | "kit";

function extractTeacherDraftForCycle(
  clsTarbiyah: Record<string, any> | undefined,
  cycleQuestions: TarbiyahQuestion[] | undefined,
  cycleObj?: Partial<TarbiyahCycle>,
  nowMs: number = Date.now()
): {
  scores: Record<string, Record<string, number>>;
  bonus: Record<string, Record<string, boolean>>;
  checklist: Record<string, Record<string, string[]>>;
  namaz: Record<string, Record<string, TarbiyahNamazDetailRecord>>;
} {
  const qs = Array.isArray(cycleQuestions) && cycleQuestions.length > 0 ? cycleQuestions : DEFAULT_TARBIYAH_QUESTIONS;
  const activeTeacherQs = qs.filter((q) => q && q.enabled !== false && isTarbiyahTeacherQuestion(q));

  const scores: Record<string, Record<string, number>> = {};
  const bonus: Record<string, Record<string, boolean>> = {};
  const checklist: Record<string, Record<string, string[]>> = {};
  const namaz: Record<string, Record<string, TarbiyahNamazDetailRecord>> = {};

  Object.entries(clsTarbiyah || {}).forEach(([sid, rec]: [string, any]) => {
    const sMap: Record<string, number> = {};
    const bMap: Record<string, boolean> = {};
    const cMap: Record<string, string[]> = {};
    const nMap: Record<string, TarbiyahNamazDetailRecord> = {};
    if (activeTeacherQs.length > 0) {
      activeTeacherQs.forEach((q) => {
        const bucket = getQuestionCadenceBucket(q);
        if (isPeriodicBucket(bucket)) {
          const pk = resolveActivePeriodKeyForQuestion(cycleObj, q, "teacher", nowMs);
          const pEntry = rec?.periodLogs?.teacher?.[pk]?.[q.id];
          if (pEntry) {
            if (typeof pEntry.score === "number") sMap[q.id] = pEntry.score;
            if ((pEntry.bonusScore || 0) > 0) bMap[q.id] = true;
            if (Array.isArray(pEntry.selectedChecklist)) cMap[q.id] = pEntry.selectedChecklist;
            if (pEntry.namazDetail) nMap[q.id] = pEntry.namazDetail;
          }
        } else {
          if (typeof rec?.teacherScores?.[q.id] === "number") {
            sMap[q.id] = rec.teacherScores[q.id];
          }
          if (Number(rec?.teacherBonusScores?.[q.id] || 0) > 0) {
            bMap[q.id] = true;
          }
          if (Array.isArray(rec?.teacherChecklistSelections?.[q.id])) {
            cMap[q.id] = rec.teacherChecklistSelections[q.id];
          }
          if (rec?.teacherNamazDetails?.[q.id]) {
            nMap[q.id] = rec.teacherNamazDetails[q.id];
          }
        }
      });
    } else {
      Object.assign(sMap, rec?.teacherScores || {});
      Object.entries(rec?.teacherBonusScores || {}).forEach(([qid, pts]) => {
        if (Number(pts) > 0) bMap[qid] = true;
      });
    }
    scores[sid] = sMap;
    if (Object.keys(bMap).length > 0) bonus[sid] = bMap;
    if (Object.keys(cMap).length > 0) checklist[sid] = cMap;
    if (Object.keys(nMap).length > 0) namaz[sid] = nMap;
  });

  return { scores, bonus, checklist, namaz };
}

function isUsthadBeforeStartTimestamp(val?: string | null, nowMs: number = Date.now()): boolean {
  const s = String(val || "").trim();
  if (!s) return false;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return nowMs < new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0).getTime();
  }
  const naiveDt = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (naiveDt) {
    const [, y, m, d, hh, mm, ss] = naiveDt;
    return (
      nowMs <
      new Date(
        Number(y),
        Number(m) - 1,
        Number(d),
        Number(hh),
        Number(mm),
        ss !== undefined ? Number(ss) : 0,
        0
      ).getTime()
    );
  }
  const ts = Date.parse(s);
  return !Number.isNaN(ts) && nowMs < ts;
}

interface UsthadOutboxItem {
  id: string;
  dedupKey: string;
  kind:
    | "tarbiyah_class_save"
    | "result_class_save"
    | "class_submit_lock"
    | "students_upsert"
    | "working_days_update"
    | "parent_window_override"
    | "fee_payment_record"
    | "fee_payment_update"
    | "fee_payment_delete"
    | "fee_refund_return"
    | "fee_rule_upsert"
    | "fee_rule_delete"
    | "result_withhold_update"
    | "result_term_transfer";
  classKey?: string;
  payload: any;
  createdAt: string;
  retryPending: boolean;
  syncedAt?: string;
}

const USTHAD_OUTBOX_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const USTHAD_OUTBOX_KINDS = new Set<string>([
  "tarbiyah_class_save",
  "result_class_save",
  "class_submit_lock",
  "students_upsert",
  "working_days_update",
  "parent_window_override",
  "fee_payment_record",
  "fee_payment_update",
  "fee_payment_delete",
  "fee_refund_return",
  "fee_rule_upsert",
  "fee_rule_delete",
  "result_withhold_update",
]);

function getUsthadOutboxKey(instId: string, usthadId: string): string {
  return `usthad_outbox_${instId}_${usthadId}`;
}

function getUsthadOutboxDedupKey(kind: string, classKey: string | undefined, payload: any): string {
  if (kind === "students_upsert") {
    const ids = Array.isArray(payload?.students)
      ? payload.students.map((s: any) => s?.id).filter(Boolean).slice(0, 6).join(",")
      : "batch";
    return `students_upsert::${classKey || "all"}::${ids || Date.now()}`;
  }
  if (kind === "fee_payment_record") {
    const pid =
      payload?.payment?.id ||
      (Array.isArray(payload?.payments) && payload.payments[0]?.id) ||
      Date.now();
    return `fee_payment_record::${classKey || "all"}::${pid}`;
  }
  if (kind === "fee_payment_update") {
    return `fee_payment_update::${classKey || "all"}::${payload?.payment?.id || Date.now()}`;
  }
  if (kind === "fee_payment_delete") {
    return `fee_payment_delete::${classKey || "all"}::${payload?.paymentId || Date.now()}`;
  }
  if (kind === "fee_refund_return") {
    return `fee_refund_return::${classKey || "all"}::${payload?.refundId || "ref"}::${payload?.event?.id || Date.now()}`;
  }
  if (kind === "fee_rule_upsert") {
    return `fee_rule_upsert::${classKey || "all"}::${payload?.rule?.id || Date.now()}`;
  }
  if (kind === "fee_rule_delete") {
    return `fee_rule_delete::${classKey || "all"}::${payload?.ruleId || Date.now()}`;
  }
  if (kind === "result_withhold_update") {
    const firstStu = Array.isArray(payload?.updates) ? payload.updates[0]?.studentId : "";
    return `result_withhold_update::${classKey || "all"}::${payload?.term || "quarterly"}::${firstStu || Date.now()}`;
  }
  if (kind === "result_term_transfer") {
    return `result_term_transfer::${classKey || "all"}::${payload?.sourceTerm || ""}::${payload?.targetTerm || ""}`;
  }
  const scope = payload?.cycleId || payload?.term || payload?.studentId || payload?.scope || "default";
  return `${kind}::${classKey || "all"}::${scope}`;
}

function loadUsthadOutbox(instId: string, usthadId: string): UsthadOutboxItem[] {
  try {
    const raw = localStorage.getItem(getUsthadOutboxKey(instId, usthadId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const kept = parsed.filter((item: any) => {
      if (!item || !item.kind || !item.createdAt) return false;
      const ts = new Date(item.createdAt).getTime();
      return !(ts > 0 && now - ts > USTHAD_OUTBOX_TTL_MS);
    });
    if (kept.length !== parsed.length) {
      localStorage.setItem(getUsthadOutboxKey(instId, usthadId), JSON.stringify(kept));
    }
    return kept;
  } catch {
    return [];
  }
}

function loadPendingUsthadOutbox(instId: string, usthadId: string): UsthadOutboxItem[] {
  return loadUsthadOutbox(instId, usthadId).filter((ob) => ob.retryPending === true);
}

function saveUsthadOutbox(instId: string, usthadId: string, list: UsthadOutboxItem[]): void {
  try {
    const key = getUsthadOutboxKey(instId, usthadId);
    const pendingOnly = list.filter((ob) => ob.retryPending === true);
    if (pendingOnly.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(pendingOnly));
  } catch {}
}

function upsertUsthadOutbox(instId: string, usthadId: string, item: UsthadOutboxItem): void {
  const list = loadUsthadOutbox(instId, usthadId).filter((x) => x.dedupKey !== item.dedupKey);
  if (item.retryPending === true) {
    list.push(item);
  }
  saveUsthadOutbox(instId, usthadId, list);
}

function removeUsthadOutboxItem(instId: string, usthadId: string, dedupKey: string): void {
  const list = loadUsthadOutbox(instId, usthadId).filter((x) => x.dedupKey !== dedupKey);
  saveUsthadOutbox(instId, usthadId, list);
}

function overlayPendingUsthadOutboxOnState(
  baseState: UsthadPortalScopedState,
  pendingOutbox: UsthadOutboxItem[],
  fallbackClass: string
): UsthadPortalScopedState {
  if (!pendingOutbox || pendingOutbox.length === 0) return baseState;
  let state: UsthadPortalScopedState = { ...baseState };
  const sadarTerm = (state.madrasaProfile?.activeExamTerm || state.examTerm || "quarterly") as ExamTermType;

  for (const ob of pendingOutbox) {
    const clsKey = normalizeHubClass(ob.classKey || fallbackClass);
    if (ob.kind === "students_upsert" && Array.isArray(ob.payload?.students)) {
      state = {
        ...state,
        students: mergeMasterStudents(state.students || [], ob.payload.students, []),
      };
    } else if (ob.kind === "tarbiyah_class_save" && ob.payload?.records) {
      const targetCycleId = ob.payload?.cycleId || state.tarbiyahCycle?.id;
      const patchMap = ob.payload.records || {};
      const mergeCycle = (c: any) => {
        if (!c || (targetCycleId && c.id !== targetCycleId)) return c;
        return {
          ...c,
          records: {
            ...(c.records || {}),
            [clsKey]: {
              ...(c.records?.[clsKey] || {}),
              ...patchMap,
            },
          },
        };
      };
      state = {
        ...state,
        tarbiyahCycle: state.tarbiyahCycle ? mergeCycle(state.tarbiyahCycle) : state.tarbiyahCycle,
        tarbiyahCyclesList: Array.isArray(state.tarbiyahCyclesList)
          ? state.tarbiyahCyclesList.map(mergeCycle)
          : state.tarbiyahCyclesList,
      };
    } else if (ob.kind === "parent_window_override" && ob.payload) {
      const targetCycleId = ob.payload?.cycleId || state.tarbiyahCycle?.id;
      const isRevoke = ob.payload.action === "revoke" || ob.payload.isOpen === false;
      const targetStuIds: string[] = Array.isArray(ob.payload.studentIds)
        ? Array.from(new Set(ob.payload.studentIds.map((x: any) => String(x)).filter(Boolean)))
        : ob.payload.studentId
        ? [String(ob.payload.studentId)]
        : [];
      const applyOv = (c: any) => {
        if (!c || (targetCycleId && c.id !== targetCycleId)) return c;
        if (
          (ob.payload.scope === "student" || ob.payload.scope === "students") &&
          targetStuIds.length > 0
        ) {
          const nextStu = { ...(c.unlockedParentStudentIds || {}) };
          targetStuIds.forEach((sid) => {
            if (isRevoke) {
              delete nextStu[sid];
            } else {
              nextStu[sid] = {
                unlockedAt: ob.createdAt,
                unlockedUntil: ob.payload.extendedUntil || undefined,
                unlockedById: ob.payload.unlockedById,
                unlockedByName: ob.payload.unlockedByName,
                targetPeriodKey: ob.payload.targetPeriodKey || undefined,
              };
            }
          });
          return { ...c, unlockedParentStudentIds: nextStu };
        }
        const nextCls = { ...(c.classParentOverrides || {}) };
        if (isRevoke) {
          delete nextCls[clsKey];
        } else {
          nextCls[clsKey] = {
            isOpen: true,
            extendedUntil: ob.payload.extendedUntil || undefined,
            unlockedAt: ob.createdAt,
            unlockedByName: ob.payload.unlockedByName,
            ...(ob.payload.targetPeriodKey ? { targetPeriodKey: ob.payload.targetPeriodKey } : {}),
          };
        }
        return { ...c, classParentOverrides: nextCls };
      };
      state = {
        ...state,
        tarbiyahCycle: state.tarbiyahCycle ? applyOv(state.tarbiyahCycle) : state.tarbiyahCycle,
        tarbiyahCyclesList: Array.isArray(state.tarbiyahCyclesList)
          ? state.tarbiyahCyclesList.map(applyOv)
          : state.tarbiyahCyclesList,
      };
    } else if (ob.kind === "result_class_save" && Array.isArray(ob.payload?.entries)) {
      const termKey = (ob.payload?.term || sadarTerm) as ExamTermType;
      const incoming: StudentResultEntry[] = ob.payload.entries;
      const incomingIds = new Set(incoming.map((e) => e.studentId));
      const curByTerm = { ...(state.resultsByTerm || {}) };
      const termBucket = curByTerm[termKey];
      const baseList =
        termBucket?.classes?.[clsKey] ||
        (termKey === sadarTerm ? state.resultsClasses?.[clsKey] : undefined) ||
        [];
      const mergedEntries = [...baseList.filter((e) => !incomingIds.has(e.studentId)), ...incoming];
      curByTerm[termKey] = {
        examTitle: termBucket?.examTitle || state.examTitle,
        classes: { ...(termBucket?.classes || {}), [clsKey]: mergedEntries },
        classSubmissions: termBucket?.classSubmissions || {},
        updatedAt: ob.createdAt,
      };
      state = {
        ...state,
        resultsClasses:
          termKey === sadarTerm
            ? { ...(state.resultsClasses || {}), [clsKey]: mergedEntries }
            : state.resultsClasses,
        resultsByTerm: curByTerm,
      };
    } else if (ob.kind === "working_days_update") {
      const days = Number(ob.payload?.totalWorkingDays ?? ob.payload?.workingDays);
      if (days > 0) {
        const termKey = (ob.payload?.term || sadarTerm) as ExamTermType;
        const targetDiv = ob.payload?.division ? normalizeUsthadDivisionScope(ob.payload.division) : "All";
        const curByTerm = { ...(state.resultsByTerm || {}) };
        const termBucket = curByTerm[termKey];
        const baseList =
          termBucket?.classes?.[clsKey] ||
          (termKey === sadarTerm ? state.resultsClasses?.[clsKey] : undefined) ||
          [];
        const nextList = baseList.map((e) =>
          targetDiv !== "All" && normalizeHubDivision(e.division) !== targetDiv
            ? e
            : {
                ...e,
                totalWorkingDays: days,
                attendance: typeof e.daysPresent === "number" ? `${e.daysPresent}/${days}` : e.attendance,
              }
        );
        curByTerm[termKey] = {
          examTitle: termBucket?.examTitle || state.examTitle,
          classes: { ...(termBucket?.classes || {}), [clsKey]: nextList },
          classSubmissions: termBucket?.classSubmissions || {},
          updatedAt: ob.createdAt,
        };
        state = {
          ...state,
          examSettings: {
            ...(state.examSettings || DEFAULT_EXAM_SETTINGS),
            classWorkingDays: {
              ...(state.examSettings?.classWorkingDays || {}),
              [clsKey]: days,
            },
          },
          resultsClasses:
            termKey === sadarTerm
              ? { ...(state.resultsClasses || {}), [clsKey]: nextList }
              : state.resultsClasses,
          resultsByTerm: curByTerm,
        };
      }
    } else if (ob.kind === "result_withhold_update" && Array.isArray(ob.payload?.updates)) {
      const termKey = (ob.payload?.term || sadarTerm) as ExamTermType;
      const curByTerm = { ...(state.resultsByTerm || {}) };
      const termBucket = curByTerm[termKey];
      const baseList =
        termBucket?.classes?.[clsKey] ||
        (termKey === sadarTerm ? state.resultsClasses?.[clsKey] : undefined) ||
        [];
      const updateMap = new Map<string, any>(ob.payload.updates.map((u: any) => [u.studentId, u]));
      const nextList = baseList.map((e) => {
        const u = updateMap.get(e.studentId);
        return u ? { ...e, status: u.status, withheldReason: u.withheldReason } : e;
      });
      curByTerm[termKey] = {
        examTitle: termBucket?.examTitle || state.examTitle,
        classes: { ...(termBucket?.classes || {}), [clsKey]: nextList },
        classSubmissions: termBucket?.classSubmissions || {},
        updatedAt: ob.createdAt,
      };
      state = {
        ...state,
        resultsClasses:
          termKey === sadarTerm
            ? { ...(state.resultsClasses || {}), [clsKey]: nextList }
            : state.resultsClasses,
        resultsByTerm: curByTerm,
      };
    } else if (ob.kind === "class_submit_lock") {
      const termKey = (ob.payload?.term || sadarTerm) as ExamTermType;
      const lockObj: ClassSubmissionLock = {
        classLevel: clsKey,
        status: ob.payload?.status || "submitted_locked",
        submittedAt: ob.createdAt,
        note: ob.payload?.note,
      };
      const curByTerm = { ...(state.resultsByTerm || {}) };
      const termBucket = curByTerm[termKey];
      curByTerm[termKey] = {
        examTitle: termBucket?.examTitle || state.examTitle,
        classes: termBucket?.classes || {},
        classSubmissions: { ...(termBucket?.classSubmissions || {}), [clsKey]: lockObj },
        updatedAt: ob.createdAt,
      };
      state = {
        ...state,
        classSubmissions:
          termKey === sadarTerm
            ? { ...(state.classSubmissions || {}), [clsKey]: lockObj }
            : state.classSubmissions,
        resultsByTerm: curByTerm,
      };
    } else if (ob.kind === "fee_payment_record") {
      const list: FeePaymentRecord[] = Array.isArray(ob.payload?.payments)
        ? ob.payload.payments
        : ob.payload?.payment
        ? [ob.payload.payment]
        : [];
      const existingIds = new Set((state.feePayments || []).map((p) => p.id));
      const newPays = list.filter((p) => p?.id && !existingIds.has(p.id));
      const nextRefunds = [...(state.feeRefunds || [])];
      if (ob.payload?.refundRecord?.id && !nextRefunds.some((r) => r.id === ob.payload.refundRecord.id)) {
        nextRefunds.unshift(ob.payload.refundRecord);
      }
      state = {
        ...state,
        feePayments: [...newPays, ...(state.feePayments || [])],
        feeRefunds: nextRefunds,
      };
    } else if (ob.kind === "fee_payment_update" && ob.payload?.payment?.id) {
      state = {
        ...state,
        feePayments: (state.feePayments || []).map((p) =>
          p.id === ob.payload.payment.id ? ob.payload.payment : p
        ),
      };
    } else if (ob.kind === "fee_payment_delete" && ob.payload?.paymentId) {
      state = {
        ...state,
        feePayments: (state.feePayments || []).filter((p) => p.id !== ob.payload.paymentId),
      };
    } else if (ob.kind === "fee_refund_return" && ob.payload?.refundId && ob.payload?.event) {
      state = {
        ...state,
        feeRefunds: (state.feeRefunds || []).map((rf) => {
          if (rf.id !== ob.payload.refundId) return rf;
          const ev = ob.payload.event;
          if ((rf.events || []).some((x) => x.id === ev.id)) return rf;
          const nextEvents = [...(rf.events || []), ev];
          const totalRet = Math.min(
            rf.changeOwed,
            nextEvents.reduce((s, x) => s + (Number(x.amount) || 0), 0)
          );
          return {
            ...rf,
            events: nextEvents,
            changeReturned: totalRet,
            status: totalRet >= rf.changeOwed ? "returned" : totalRet > 0 ? "partial" : "pending",
          };
        }),
      };
    } else if (ob.kind === "fee_rule_upsert" && ob.payload?.rule?.id) {
      const baseRules =
        Array.isArray(state.feeRules) && state.feeRules.length > 0 ? [...state.feeRules] : [...DEFAULT_FEE_RULES];
      const idx = baseRules.findIndex((r) => r.id === ob.payload.rule.id);
      if (idx !== -1) baseRules[idx] = ob.payload.rule;
      else baseRules.push(ob.payload.rule);
      state = { ...state, feeRules: baseRules };
    } else if (ob.kind === "fee_rule_delete" && ob.payload?.ruleId) {
      state = {
        ...state,
        feeRules: (state.feeRules || []).filter((r) => r.id !== ob.payload.ruleId),
        feePayments: (state.feePayments || []).filter((p) => p.feeRuleId !== ob.payload.ruleId),
      };
    }
  }
  return state;
}

interface UsthadPortalProps {
  instId: string;
  preselectedUsthadId?: string;
  onBackToLanding?: () => void;
}

async function fetchWithWakeupRetry(
  url: string,
  options?: RequestInit,
  onStatusChange?: (statusText: string) => void
): Promise<Response> {
  return sharedFetchWithWakeupRetry(url, options, { onStatusChange });
}

export default function UsthadPortal({ instId, preselectedUsthadId, onBackToLanding }: UsthadPortalProps) {
  const [metaLoading, setMetaLoading] = useState<boolean>(true);
  const [metaError, setMetaError] = useState<string>("");
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const isExplicitDemoUrl = typeof window !== "undefined" && (window.location.search.includes("demo=true") || window.location.hash.includes("demo"));
  const [publicMeta, setPublicMeta] = useState<UsthadPortalPublicMeta | null>(null);
  const [fallbackUsthads, setFallbackUsthads] = useState<CentralUsthad[]>([]);
  const [fallbackCloudData, setFallbackCloudData] = useState<any | null>(null);

  const [selectedUsthadId, setSelectedUsthadId] = useState<string>(preselectedUsthadId || "");
  const [pinInput, setPinInput] = useState<string>("");
  const [portalAuthMode, setPortalAuthMode] = useState<UsthadAuthMode>("pin");
  const [snapshotOwnerUid, setSnapshotOwnerUid] = useState<string>("");
  const [googleAuthLoading, setGoogleAuthLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    if (!instId || instId === "demo_madrasa") return;
    void readPortalSnapshotAuthMode(instId).then((res) => {
      if (!active) return;
      setPortalAuthMode(res.mode);
      if (res.ownerUid) setSnapshotOwnerUid(res.ownerUid);
    });
    return () => {
      active = false;
    };
  }, [instId]);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginStatusText, setLoginStatusText] = useState<string>("പരിശോധിക്കുന്നു...");
  const [loginError, setLoginError] = useState<string>("");
  const [cooldownRemainingSec, setCooldownRemainingSec] = useState<number>(0);
  const [lockedUsthadInfo, setLockedUsthadInfo] = useState<{
    usthadId: string;
    usthadName: string;
    classLevel: string;
    division: string;
    lockedAt?: string | null;
    sadarWhatsapp?: string;
    errorMsg?: string;
  } | null>(null);
  const [demoFailCountMap, setDemoFailCountMap] = useState<Record<string, number>>({});

  useEffect(() => {
    if (cooldownRemainingSec <= 0) return;
    const t = setInterval(() => {
      setCooldownRemainingSec((sec) => (sec <= 1 ? 0 : sec - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldownRemainingSec]);

  // --- AUTHENTICATED USTHAD STATE (STICKY IN LOCALSTORAGE UNTIL LOGOUT OR SADAR PIN RESET/LOCK) ---
  const [loggedInUsthad, setLoggedInUsthad] = useState<CentralUsthad | null>(() => {
    try {
      const raw =
        localStorage.getItem(`usthad_portal_auth_${instId}`) ||
        sessionStorage.getItem(`usthad_portal_auth_${instId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.usthad && parsed?.pin) return parsed.usthad;
      }
    } catch {}
    return null;
  });
  const [activePin, setActivePin] = useState<string>(() => {
    try {
      const raw =
        localStorage.getItem(`usthad_portal_auth_${instId}`) ||
        sessionStorage.getItem(`usthad_portal_auth_${instId}`);
      if (raw) return JSON.parse(raw)?.pin || "";
    } catch {}
    return "";
  });
  const [portalState, setPortalState] = useState<UsthadPortalScopedState | null>(null);
  const [isSyncingState, setIsSyncingState] = useState<boolean>(false);
  const [isSavingPatch, setIsSavingPatch] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [pendingOutboxItems, setPendingOutboxItems] = useState<UsthadOutboxItem[]>(() => {
    if (!loggedInUsthad?.id || !instId || instId === "demo_madrasa") return [];
    return loadPendingUsthadOutbox(instId, loggedInUsthad.id);
  });
  const [manualOutboxSyncBusy, setManualOutboxSyncBusy] = useState<boolean>(false);
  const [lastSyncErrorReason, setLastSyncErrorReason] = useState<string | null>(null);

  const syncOutboxState = useCallback(
    (ustIdOverride?: string) => {
      const uid = ustIdOverride || loggedInUsthad?.id;
      if (!uid || !instId || instId === "demo_madrasa" || isDemoMode) {
        setPendingOutboxItems([]);
        return [];
      }
      const next = loadPendingUsthadOutbox(instId, uid);
      setPendingOutboxItems(next);
      return next;
    },
    [instId, isDemoMode, loggedInUsthad?.id]
  );

  useEffect(() => {
    syncOutboxState();
  }, [syncOutboxState]);

  const isTarbiyahPendingSync = useMemo(
    () => pendingOutboxItems.some((ob) => ob.kind === "tarbiyah_class_save" || ob.kind === "parent_window_override"),
    [pendingOutboxItems]
  );
  const isMarksPendingSync = useMemo(
    () =>
      pendingOutboxItems.some(
        (ob) =>
          ob.kind === "result_class_save" ||
          ob.kind === "result_withhold_update" ||
          ob.kind === "result_term_transfer" ||
          ob.kind === "class_submit_lock"
      ),
    [pendingOutboxItems]
  );
  const isWorkingDaysPendingSync = useMemo(
    () => pendingOutboxItems.some((ob) => ob.kind === "working_days_update"),
    [pendingOutboxItems]
  );
  const isFeesPendingSync = useMemo(
    () =>
      pendingOutboxItems.some((ob) =>
        [
          "fee_payment_record",
          "fee_payment_update",
          "fee_payment_delete",
          "fee_refund_return",
          "fee_rule_upsert",
          "fee_rule_delete",
        ].includes(ob.kind)
      ),
    [pendingOutboxItems]
  );
  const pendingFeeStudentIds = useMemo(() => {
    const ids = new Set<string>();
    pendingOutboxItems.forEach((ob) => {
      if (ob.kind === "fee_payment_record") {
        const list = Array.isArray(ob.payload?.payments)
          ? ob.payload.payments
          : ob.payload?.payment
          ? [ob.payload.payment]
          : [];
        list.forEach((p: any) => {
          if (p?.studentId) ids.add(p.studentId);
        });
      } else if (ob.kind === "fee_payment_update" && ob.payload?.payment?.studentId) {
        ids.add(ob.payload.payment.studentId);
      }
    });
    return ids;
  }, [pendingOutboxItems]);
  const pendingFeePaymentIds = useMemo(() => {
    const ids = new Set<string>();
    pendingOutboxItems.forEach((ob) => {
      if (ob.kind === "fee_payment_record") {
        const list = Array.isArray(ob.payload?.payments)
          ? ob.payload.payments
          : ob.payload?.payment
          ? [ob.payload.payment]
          : [];
        list.forEach((p: any) => {
          if (p?.id) ids.add(p.id);
        });
      } else if (ob.kind === "fee_payment_update" && ob.payload?.payment?.id) {
        ids.add(ob.payload.payment.id);
      }
    });
    return ids;
  }, [pendingOutboxItems]);

  // --- MULTI-COHORT (CLASS + DIVISION) MANAGEMENT & SWITCHING STATE ---
  const [activeCohort, setActiveCohort] = useState<UsthadCohortAssignment>(() => {
    try {
      const savedCohortRaw = localStorage.getItem(`usthad_portal_active_cohort_${instId}`);
      if (savedCohortRaw) {
        const parsed = JSON.parse(savedCohortRaw);
        if (parsed?.classLevel) {
          return {
            classLevel: normalizeHubClass(parsed.classLevel),
            division: normalizeUsthadDivisionScope(parsed.division || "All"),
          };
        }
      }
      const savedCls = localStorage.getItem(`usthad_portal_active_class_${instId}`);
      if (savedCls) {
        return { classLevel: normalizeHubClass(savedCls), division: "All" };
      }
    } catch {}
    return { classLevel: "Class 1", division: "All" };
  });
  const activeCohortRef = useRef<UsthadCohortAssignment>(activeCohort);
  useEffect(() => {
    activeCohortRef.current = activeCohort;
  }, [activeCohort]);
  const [isClassSwitchModalOpen, setIsClassSwitchModalOpen] = useState<boolean>(false);
  const [pendingSwitchCohort, setPendingSwitchCohort] = useState<UsthadCohortAssignment | null>(null);
  const [isSelectingInitialClass, setIsSelectingInitialClass] = useState<boolean>(false);

  // --- WORKSPACE TABS & FILTERS ---
  const [activeTab, setActiveTab] = useState<UsthadPortalTab>("home");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterMissingPasswordOnly, setFilterMissingPasswordOnly] = useState<boolean>(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);
  const [quickEditStudent, setQuickEditStudent] = useState<Student | null>(null);
  const [showMarksDetails, setShowMarksDetails] = useState<boolean>(false);
  const [showTarbiyahDetails, setShowTarbiyahDetails] = useState<boolean>(false);
  const [showAllHomeTools, setShowAllHomeTools] = useState<boolean>(false);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [isUsthadSamasthaModalOpen, setIsUsthadSamasthaModalOpen] = useState<boolean>(false);

  const handleImportScopedSamasthaStudents = async (imported: Student[]) => {
    const targetClass = normalizeHubClass(assignedClass);
    const filtered = imported.filter((s) => {
      const sClass = normalizeHubClass(s.classLevel || assignedClass);
      if (sClass !== targetClass) return false;
      if (assignedDiv !== "All") {
        const sDiv = normalizeHubDivision(s.division || assignedDiv);
        return sDiv === assignedDiv;
      }
      return true;
    }).map((s) => ({
      ...s,
      classLevel: assignedClass,
      division: assignedDiv !== "All" ? assignedDiv : normalizeHubDivision(s.division),
    }));

    if (filtered.length === 0 && imported.length > 0) {
      showToast(`⚠️ CSV ഫയലിൽ ${assignedClass} ക്ലാസിലെ കുട്ടികളെ കണ്ടെത്തിയില്ല.`, "error");
      return;
    }

    await handleUpsertScopedStudents(filtered);
    setIsUsthadSamasthaModalOpen(false);
    showToast(`✨ സമസ്ത CSV വഴി ${filtered.length} കുട്ടികളെ ${assignedClass} ക്ലാസിലേക്ക് ഇംപോർട്ട് ചെയ്തു!`, "success");
  };

  // Marks Draft State (studentId -> { subjectMarks, subjectSubMarks, subjectComponentMarks, absentSubjects, daysPresent, totalWorkingDays })
  const [marksDraftMap, setMarksDraftMap] = useState<
    Record<
      string,
      {
        subjectMarks: Record<string, number | null>;
        subjectSubMarks?: Record<string, { main?: number | null; sub?: number | null }>;
        subjectComponentMarks?: Record<string, Record<string, number | null>>;
        absentSubjects: string[];
        daysPresent?: number;
        totalWorkingDays?: number;
      }
    >
  >({});
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [markEntryMode, setMarkEntryMode] = useState<"subject" | "student">("subject");
  const [marksSubTab, setMarksSubTab] = useState<"entry" | "pending_withheld" | "tabulation">("entry");
  const [showPendingMarksOnly, setShowPendingMarksOnly] = useState<boolean>(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [hasUnsavedMarks, setHasUnsavedMarks] = useState<boolean>(false);

  // Withheld Modal State
  const [withholdTargetStudent, setWithholdTargetStudent] = useState<Student | null>(null);
  const [withholdReasonDraft, setWithholdReasonDraft] = useState<string>(
    "ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)"
  );

  // Tarbiyah Draft & Sub-Tab State
  const [selectedTarbiyahCycleId, setSelectedTarbiyahCycleId] = useState<string>("");
  const [tarbiyahDraftMap, setTarbiyahDraftMap] = useState<Record<string, Record<string, number>>>({});
  const [tarbiyahBonusDraftMap, setTarbiyahBonusDraftMap] = useState<Record<string, Record<string, boolean>>>({});
  const [tarbiyahChecklistDraftMap, setTarbiyahChecklistDraftMap] = useState<Record<string, Record<string, string[]>>>({});
  const [tarbiyahNamazDraftMap, setTarbiyahNamazDraftMap] = useState<Record<string, Record<string, TarbiyahNamazDetailRecord>>>({});
  const [expandedTarbiyahStudentId, setExpandedTarbiyahStudentId] = useState<string | null>(null);
  const [hasUnsavedTarbiyah, setHasUnsavedTarbiyah] = useState<boolean>(false);
  const [tarbiyahRankPngBusy, setTarbiyahRankPngBusy] = useState<"download" | "whatsapp" | null>(null);
  const [tarbiyahLedgerModalOpen, setTarbiyahLedgerModalOpen] = useState<boolean>(false);
  const [tarbiyahSubTab, setTarbiyahSubTab] = useState<"entry" | "pending_reminders" | "rank_print">("entry");
  const [tarbiyahEntryFilter, setTarbiyahEntryFilter] = useState<"all" | "pending_usthad">("all");
  const [tarbiyahPendingFilter, setTarbiyahPendingFilter] = useState<"parent_pending" | "usthad_pending" | "completed">("parent_pending");
  const [selectedTarbiyahDateYmd, setSelectedTarbiyahDateYmd] = useState<string>(() =>
    getLocalPeriodKey("daily", getIstWallDate())
  );
  const [selectedUnlockStudentIds, setSelectedUnlockStudentIds] = useState<string[]>([]);

  // Syllabus, Working Days, Submit & Lock, Parent Unlock, Timetable & Seating Modal States
  const [showSyllabusBreakdown, setShowSyllabusBreakdown] = useState<boolean>(false);
  const [workingDaysDraft, setWorkingDaysDraft] = useState<string>("180");
  const [isSubmitLockModalOpen, setIsSubmitLockModalOpen] = useState<boolean>(false);
  const [submitLockNote, setSubmitLockNote] = useState<string>("");
  const [isUnlockParentClassModalOpen, setIsUnlockParentClassModalOpen] = useState<boolean>(false);
  const [classUnlockDayChoice, setClassUnlockDayChoice] = useState<"latest" | "yesterday" | "custom">("latest");
  const [classUnlockCustomDate, setClassUnlockCustomDate] = useState<string>("");
  const [studentUnlockModalTarget, setStudentUnlockModalTarget] = useState<{
    studentIds: string[];
    studentNames: string[];
    isCurrentlyUnlocked: boolean;
  } | null>(null);
  const [studentUnlockDayChoice, setStudentUnlockDayChoice] = useState<"latest" | "yesterday" | "custom">("latest");
  const [studentUnlockCustomDate, setStudentUnlockCustomDate] = useState<string>("");
  const [studentUnlockDurationHours, setStudentUnlockDurationHours] = useState<24 | 48 | 168>(24);
  const [isClassSeatingModalOpen, setIsClassSeatingModalOpen] = useState<boolean>(false);
  const [seatingPreviewDay, setSeatingPreviewDay] = useState<number>(1);
  const [isHifzPrintOpen, setIsHifzPrintOpen] = useState<boolean>(false);
  const [hifzSyllabus, setHifzSyllabus] = useState<HifzSyllabusData>(() => getLocalHifzSyllabus());
  useEffect(() => {
    let active = true;
    fetchHifzSyllabus(true).then((d) => {
      if (active) setHifzSyllabus(d || EMPTY_HIFZ_SYLLABUS);
    });
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<HifzSyllabusData>).detail;
      if (detail) setHifzSyllabus(detail);
    };
    window.addEventListener("hifz-syllabus-updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("hifz-syllabus-updated", onUpdated);
    };
  }, []);
  const [parentExtendDateDraft, setParentExtendDateDraft] = useState<string>(() => {
    const dt = new Date(Date.now() + 7 * 86400000);
    const ymd = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    return joinDateAndTime(ymd, "23:59");
  });

  const hasUnsavedMarksRef = useRef(false);
  const hasUnsavedTarbiyahRef = useRef(false);
  const selectedTarbiyahCycleIdRef = useRef<string>("");
  const selectedTarbiyahDateYmdRef = useRef<string>(selectedTarbiyahDateYmd);
  useEffect(() => {
    hasUnsavedMarksRef.current = hasUnsavedMarks;
  }, [hasUnsavedMarks]);
  useEffect(() => {
    hasUnsavedTarbiyahRef.current = hasUnsavedTarbiyah;
  }, [hasUnsavedTarbiyah]);
  useEffect(() => {
    selectedTarbiyahCycleIdRef.current = selectedTarbiyahCycleId;
  }, [selectedTarbiyahCycleId]);
  useEffect(() => {
    selectedTarbiyahDateYmdRef.current = selectedTarbiyahDateYmd;
  }, [selectedTarbiyahDateYmd]);

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToastMsg({ text, type });
    setTimeout(() => {
      setToastMsg((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  // --- HYDRATE DRAFTS WHEN SCOPED STATE LOADS ---
  const selectedExamTermRef = useRef<ExamTermType>("quarterly");
  const prevSadarTermInStateRef = useRef<ExamTermType | null>(null);

  const applyScopedStateToDrafts = useCallback(
    (
      st: UsthadPortalScopedState,
      ust: CentralUsthad,
      forceOverwriteDrafts = false,
      overrideCohort?: UsthadCohortAssignment | string
    ) => {
      const sadarTerm = (st.madrasaProfile?.activeExamTerm || st.examTerm || "quarterly") as ExamTermType;
      const sadarTermChanged = prevSadarTermInStateRef.current !== null && prevSadarTermInStateRef.current !== sadarTerm;
      prevSadarTermInStateRef.current = sadarTerm;

      let effectiveTermToUse: ExamTermType = selectedExamTermRef.current;
      if (forceOverwriteDrafts || sadarTermChanged) {
        effectiveTermToUse = sadarTerm;
        selectedExamTermRef.current = sadarTerm;
        setSelectedExamTerm(sadarTerm);
      }

      setPortalState((prev) => {
        if (!prev || !prev.students || prev.students.length === 0) return st;
        return {
          ...st,
          students: mergeMasterStudents(prev.students, st.students || [], []),
        };
      });
      setLastSyncedAt(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );

      const fallbackCohort = getUsthadAssignedCohorts(ust)[0] || {
        classLevel: normalizeHubClass(ust.classLevel),
        division: normalizeUsthadDivisionScope(ust.division || "All"),
      };
      const resolvedCohort: UsthadCohortAssignment =
        typeof overrideCohort === "string"
          ? { classLevel: normalizeHubClass(overrideCohort), division: fallbackCohort.division }
          : overrideCohort
          ? {
              classLevel: normalizeHubClass(overrideCohort.classLevel),
              division: normalizeUsthadDivisionScope(overrideCohort.division),
            }
          : activeCohortRef.current || fallbackCohort;
      const targetCls = resolvedCohort.classLevel;
      const targetDiv = resolvedCohort.division;

      const rawClsResults =
        st.resultsByTerm?.[effectiveTermToUse]?.classes?.[targetCls] ||
        (effectiveTermToUse === sadarTerm ? st.resultsClasses?.[targetCls] : undefined) ||
        [];
      const clsResults =
        targetDiv === "All"
          ? rawClsResults
          : rawClsResults.filter((entry) => normalizeHubDivision(entry.division) === targetDiv);

      if (forceOverwriteDrafts || sadarTermChanged || !hasUnsavedMarksRef.current) {
        const nextMarks: Record<
          string,
          {
            subjectMarks: Record<string, number | null>;
            subjectSubMarks?: Record<string, { main?: number | null; sub?: number | null }>;
            subjectComponentMarks?: Record<string, Record<string, number | null>>;
            absentSubjects: string[];
            daysPresent?: number;
            totalWorkingDays?: number;
          }
        > = {};
        clsResults.forEach((entry) => {
          nextMarks[entry.studentId] = {
            subjectMarks: { ...(entry.subjectMarks || {}) },
            subjectSubMarks: entry.subjectSubMarks ? { ...entry.subjectSubMarks } : {},
            subjectComponentMarks: entry.subjectComponentMarks ? { ...entry.subjectComponentMarks } : {},
            absentSubjects: Array.isArray(entry.absentSubjects) ? [...entry.absentSubjects] : [],
            daysPresent: entry.daysPresent,
            totalWorkingDays: entry.totalWorkingDays,
          };
        });
        setMarksDraftMap(nextMarks);
      }

      if (forceOverwriteDrafts || !hasUnsavedTarbiyahRef.current) {
        const cyclesArr = Array.isArray(st.tarbiyahCyclesList) && st.tarbiyahCyclesList.length > 0
          ? st.tarbiyahCyclesList
          : st.tarbiyahCycle
          ? [st.tarbiyahCycle]
          : [];
        const curCycleId = selectedTarbiyahCycleIdRef.current;
        const preferredCycle =
          (curCycleId ? cyclesArr.find((c: any) => c?.id === curCycleId) : null) ||
          cyclesArr.find((c: any) => c?.id === st.tarbiyahCycle?.id) ||
          cyclesArr[cyclesArr.length - 1] ||
          st.tarbiyahCycle;
        if (preferredCycle?.id && !curCycleId) {
          selectedTarbiyahCycleIdRef.current = preferredCycle.id;
          setSelectedTarbiyahCycleId(preferredCycle.id);
        }
        const rawClsTarbiyah = preferredCycle?.records?.[targetCls] || {};
        const clsTarbiyah =
          targetDiv === "All"
            ? rawClsTarbiyah
            : Object.fromEntries(
                Object.entries(rawClsTarbiyah).filter(([, rec]: [string, any]) =>
                  normalizeHubDivision(rec?.division) === targetDiv
                )
              );
        const curWallToday = getLocalPeriodKey("daily", getIstWallDate());
        const curSelectedDate = selectedTarbiyahDateYmdRef.current;
        const evalNow =
          curSelectedDate && curSelectedDate < curWallToday
            ? Date.parse(`${curSelectedDate}T12:00:00+05:30`) || Date.now()
            : Date.now();
        const extracted = extractTeacherDraftForCycle(clsTarbiyah, preferredCycle?.questions, preferredCycle, evalNow);
        setTarbiyahDraftMap(extracted.scores);
        setTarbiyahBonusDraftMap(extracted.bonus);
        setTarbiyahChecklistDraftMap(extracted.checklist);
        setTarbiyahNamazDraftMap(extracted.namaz);
      }
    },
    []
  );

  // --- LOAD PUBLIC META (+ FIRESTORE FALLBACK + INSTANT DEMO PREVIEW FOR NEW VISITORS) ---
  useEffect(() => {
    const activateDemoFallback = () => {
      const demo = buildDemoUsthadPortalMeta();
      setIsDemoMode(true);
      setPublicMeta(demo.meta);
      setFallbackUsthads(demo.usthads);
      setMetaError("");
      setSelectedUsthadId((prev) => prev || demo.usthads[0]?.id || "");
      setMetaLoading(false);
    };

    const isExplicitDemoUrl = typeof window !== "undefined" && (window.location.search.includes("demo=true") || window.location.hash.includes("demo") || instId === "demo_madrasa");

    if (!instId || instId === "demo_madrasa") {
      if (isExplicitDemoUrl) {
        activateDemoFallback();
      } else {
        setIsDemoMode(false);
        setMetaLoading(false);
        setMetaError("സാധുവായ മദ്റസ ക്ലൗഡ് ലിങ്ക് വഴി പ്രവേശിക്കുക അല്ലെങ്കിൽ സദർ ഉസ്താദ് അയച്ച ലിങ്ക് ഉപയോഗിക്കുക.");
      }
      return;
    }

    let cancelled = false;
    const loadMeta = async () => {
      setMetaLoading(true);
      setMetaError("");
      // Zero-server mode: Read zero-PII modular portal_snapshots directly from Firestore
      try {
        if (db) {
          let portalSnapData: any = null;
          try {
            const modSnap = await fetchModularPortalSnapshotFromFirestore(
              db,
              instId,
              ["results", "tarbiyah"]
            );
            if (modSnap?.data) portalSnapData = modSnap.data;
          } catch {}
          let cloudData: any = portalSnapData;
          if (!cloudData && auth?.currentUser?.uid === instId) {
            try {
              const snap = await withAsyncTimeout(
                getDoc(doc(db, "institutions", instId, "data", "examMaster")),
                10_000,
                "Firestore read timed out",
                "timeout"
              );
              cloudData = snap.exists() ? snap.data() : null;
            } catch {}
          }
          if (cloudData && !cancelled) {
            const mergedCloud = portalSnapData
              ? {
                  ...cloudData,
                  tarbiyahCycle: portalSnapData.tarbiyahCycle || cloudData.tarbiyahCycle,
                  tarbiyahCyclesList: portalSnapData.tarbiyahCyclesList || cloudData.tarbiyahCyclesList,
                  resultsClasses: portalSnapData.resultsClasses || cloudData.resultsClasses,
                  resultsByTerm: portalSnapData.resultsByTerm || cloudData.resultsByTerm,
                }
              : cloudData;
            setFallbackCloudData(mergedCloud);
            const rawUsthads: CentralUsthad[] = Array.isArray(mergedCloud.usthads) ? mergedCloud.usthads : [];
            setFallbackUsthads(rawUsthads);
            const mappedList = rawUsthads
              .filter((u) => u?.isActive !== false)
              .map((u) => {
                const cohorts = getUsthadAssignedCohorts(u);
                return {
                  id: u.id,
                  name: u.name,
                  classLevel: cohorts[0]?.classLevel || normalizeHubClass(u.classLevel),
                  assignedClasses: getUsthadAssignedClasses(u),
                  division: cohorts[0]?.division || u.division || "All",
                  assignedCohorts: cohorts,
                  role: u.role || "class_usthad",
                };
              });
            setPublicMeta({
              exists: true,
              madrasaName: mergedCloud.madrasaName || mergedCloud.madrasaProfile?.madrasaName || "Madrasa",
              madrasaPlace: mergedCloud.madrasaPlace || mergedCloud.madrasaProfile?.madrasaPlace || "",
              madrasaRegNo: mergedCloud.madrasaRegNo || mergedCloud.madrasaProfile?.madrasaRegNo || "",
              academicYear: mergedCloud.academicYear || mergedCloud.madrasaProfile?.academicYear || "2025-2026",
              usthadList: mappedList,
            });
            if (preselectedUsthadId && mappedList.some((u) => u.id === preselectedUsthadId)) {
              setSelectedUsthadId(preselectedUsthadId);
            } else if (mappedList.length === 1) {
              setSelectedUsthadId(mappedList[0].id);
            }
            setMetaLoading(false);
            return;
          }
        }
      } catch {}

      if (!cancelled) {
        if (isExplicitDemoUrl) {
          const demo = buildDemoUsthadPortalMeta();
          setIsDemoMode(true);
          setPublicMeta(demo.meta);
          setFallbackUsthads(demo.usthads);
          setMetaError("");
          setSelectedUsthadId((prev) => prev || demo.usthads[0]?.id || "");
          setMetaLoading(false);
        } else {
          setIsDemoMode(false);
          setMetaLoading(false);
          setMetaError("ഈ മദ്റസയിലെ ഉസ്താദ് വിവരങ്ങൾ ക്ലൗഡിൽ കണ്ടെത്തിയില്ല. സദർ ഉസ്താദുമായി ബന്ധപ്പെടുക.");
        }
      }
    };

    loadMeta();
    return () => {
      cancelled = true;
    };
  }, [instId, preselectedUsthadId]);

  const persistStickySession = useCallback(
    (usthad: CentralUsthad, pin: string) => {
      try {
        localStorage.setItem(`usthad_portal_auth_${instId}`, JSON.stringify({ usthad, pin }));
      } catch {}
    },
    [instId]
  );

  const clearStickySession = useCallback(
    (reason?: string) => {
      setLoggedInUsthad(null);
      setActivePin("");
      setPortalState(null);
      hasPortalStateRef.current = false;
      etagByUsthadRef.current = {};
      lastFreshFetchAtRef.current = 0;
      setPinInput("");
      try {
        localStorage.removeItem(`usthad_portal_auth_${instId}`);
        sessionStorage.removeItem(`usthad_portal_auth_${instId}`);
      } catch {}
      if (reason) {
        setLoginError(reason);
        showToast(reason, "error");
      }
    },
    [instId, showToast]
  );

  const outboxReplayInFlightRef = useRef(false);
  const etagByUsthadRef = useRef<Record<string, string>>({});
  const lastFreshFetchAtRef = useRef<number>(0);
  const hasPortalStateRef = useRef<boolean>(false);
  useEffect(() => {
    hasPortalStateRef.current = Boolean(portalState);
  }, [portalState]);

  // --- AUTO-HYDRATE SAVED SESSION ON RELOAD ---
  const fetchFreshState = useCallback(
    async (ust: CentralUsthad, pin: string, forceOverwrite = false, manual = false) => {
      if (!instId || instId === "demo_madrasa" || isDemoMode || !pin) {
        if (isDemoMode || !instId || instId === "demo_madrasa") {
          const demoState = buildDemoUsthadPortalState(ust);
          applyScopedStateToDrafts(demoState, ust, forceOverwrite);
        }
        return;
      }
      setIsSyncingState(true);
      try {
        // Zero-server mode: read modular portal_snapshots directly from Firestore
        let portalSnapData: any = null;
        if (db) {
          try {
            const modSnap = await fetchModularPortalSnapshotFromFirestore(
              db,
              instId,
              ["results", "tarbiyah", "seating"]
            );
            if (modSnap?.data) portalSnapData = modSnap.data;
          } catch {}
        }

        let cloudData: any = portalSnapData;
        if (!cloudData && db && auth?.currentUser?.uid === instId) {
          try {
            const snap = await withAsyncTimeout(
              getDoc(doc(db, "institutions", instId, "data", "examMaster")),
              10_000,
              "Firestore read timed out",
              "timeout"
            );
            cloudData = snap.exists() ? snap.data() : null;
          } catch {}
        }

        if (!cloudData) {
          setIsSyncingState(false);
          if (manual) {
            showToast("ക്ലൗഡ് ഡാറ്റ ലഭ്യമല്ല. ഇന്റർനെറ്റ് കണക്ഷൻ പരിശോധിക്കുക.", "error");
          }
          return;
        }

        const rawUsthads: CentralUsthad[] = Array.isArray(cloudData.usthads) ? cloudData.usthads : [];
        const matchedUsthad =
          rawUsthads.find((u) => u?.id === ust.id) || ust;

        if (matchedUsthad.isActive === false) {
          clearStickySession("ഈ ഉസ്താദ് അക്കൗണ്ട് സദർ ഉസ്താദ് താൽക്കാലികമായി നിർജ്ജീവമാക്കിയിരിക്കുന്നു.");
          setIsSyncingState(false);
          return;
        }

        if (matchedUsthad.isPinLocked) {
          clearStickySession("അക്കൗണ്ട് സുരക്ഷയ്ക്കായി ലോക്ക് ചെയ്തിരിക്കുന്നു.");
          setLockedUsthadInfo({
            usthadId: matchedUsthad.id,
            usthadName: matchedUsthad.name,
            classLevel: normalizeHubClass(matchedUsthad.classLevel),
            division: matchedUsthad.division || "All",
            lockedAt: matchedUsthad.pinLockedAt || null,
            sadarWhatsapp: cloudData.madrasaPhone || publicMeta?.sadarWhatsapp || "",
          });
          setIsSyncingState(false);
          return;
        }

        const isGoogleSession = Boolean(
          pin && (pin === matchedUsthad.googleEmail || pin === matchedUsthad.id || pin.includes("@"))
        );
        if (
          !isGoogleSession &&
          matchedUsthad.pin &&
          String(matchedUsthad.pin).trim() !== String(pin).trim()
        ) {
          clearStickySession("സദർ ഉസ്താദ് PIN മാറ്റിയതിനാൽ വീണ്ടും ലോഗിൻ ചെയ്യുക.");
          setIsSyncingState(false);
          return;
        }

        setFallbackCloudData(cloudData);
        if (rawUsthads.length > 0) setFallbackUsthads(rawUsthads);
        setLoggedInUsthad(matchedUsthad);
        lastFreshFetchAtRef.current = Date.now();

        const allStudents: Student[] = Array.isArray(cloudData.students) ? cloudData.students : [];
        const scopedStudents = allStudents.filter((s) =>
          doesStudentBelongToUsthad(s, matchedUsthad)
        );
        const activeTerm: ExamTermType =
          cloudData.activeExamTerm === "quarterly" ||
          cloudData.activeExamTerm === "half_yearly" ||
          cloudData.activeExamTerm === "annual" ||
          cloudData.activeExamTerm === "model"
            ? cloudData.activeExamTerm
            : "quarterly";

        let effectiveState: UsthadPortalScopedState = {
          updatedAt: new Date().toISOString(),
          madrasaProfile: {
            madrasaName: cloudData.madrasaName || cloudData.madrasaProfile?.madrasaName || "Madrasa",
            madrasaRegNo: cloudData.madrasaRegNo || cloudData.madrasaProfile?.madrasaRegNo || "",
            madrasaPlace: cloudData.madrasaPlace || cloudData.madrasaProfile?.madrasaPlace || "",
            madrasaWhatsapp: cloudData.madrasaPhone || cloudData.madrasaProfile?.madrasaWhatsapp || "",
            academicYear: cloudData.academicYear || cloudData.madrasaProfile?.academicYear || "2025-2026",
            autoCalculateMeeladCategory: cloudData.autoCalculateMeeladCategory ?? true,
            activeExamTerm: activeTerm,
          },
          classDivisionsMap: cloudData.classDivisionsMap || {},
          classTimetables: cloudData.examTimetable || cloudData.classTimetables || {},
          examTitle: cloudData.examTitle || "പരീക്ഷാ ഫലം 2026",
          examTerm: activeTerm,
          examSettings: cloudData.examSettings || DEFAULT_EXAM_SETTINGS,
          students: scopedStudents,
          resultsClasses: cloudData.resultsClasses || {},
          resultsByTerm: cloudData.resultsByTerm,
          classSubmissions: cloudData.classSubmissions,
          tarbiyahCycle: cloudData.tarbiyahCycle || null,
          tarbiyahCyclesList: Array.isArray(cloudData.tarbiyahCyclesList)
            ? cloudData.tarbiyahCyclesList
            : undefined,
          feePayments: Array.isArray(cloudData.feePayments) ? cloudData.feePayments : undefined,
          feeRefunds: Array.isArray(cloudData.feeRefunds) ? cloudData.feeRefunds : undefined,
          feeRules: Array.isArray(cloudData.feeRules) ? cloudData.feeRules : undefined,
        };

        // Reconcile & Replay Local Outbox directly to Firestore portal_inbox_usthad queue
        const outboxItems = loadPendingUsthadOutbox(instId, matchedUsthad.id);
        if (outboxItems.length > 0 && !outboxReplayInFlightRef.current) {
          outboxReplayInFlightRef.current = true;
          try {
            const targetCls = normalizeHubClass(matchedUsthad.classLevel);
            const nextOutbox: UsthadOutboxItem[] = [];
            const toReplay: UsthadOutboxItem[] = [];

            for (const ob of outboxItems) {
              const clsKey = normalizeHubClass(ob.classKey || targetCls);
              let isConfirmed = false;

              if (ob.kind === "tarbiyah_class_save") {
                const cycles = Array.isArray(effectiveState.tarbiyahCyclesList) && effectiveState.tarbiyahCyclesList.length > 0
                  ? effectiveState.tarbiyahCyclesList
                  : effectiveState.tarbiyahCycle
                  ? [effectiveState.tarbiyahCycle]
                  : [];
                const srvCycle =
                  cycles.find((c: any) => c?.id === ob.payload?.cycleId) || effectiveState.tarbiyahCycle;
                const srvRecs = srvCycle?.records?.[clsKey] || {};
                const obRecs = ob.payload?.records || {};
                const evaluatedEntries = Object.entries(obRecs).filter(
                  ([, r]: [string, any]) => Boolean(r?.teacherEvaluatedAt)
                );
                if (evaluatedEntries.length === 0) {
                  isConfirmed = Boolean(srvCycle);
                } else {
                  isConfirmed = evaluatedEntries.every(([sid, r]: [string, any]) => {
                    const sr = srvRecs[sid];
                    if (!sr?.teacherEvaluatedAt) return false;
                    const sTs = new Date(sr.teacherEvaluatedAt).getTime();
                    const rTs = new Date(r.teacherEvaluatedAt).getTime();
                    return sTs >= rTs - 2000 && Number(sr.totalTeacherPoints || 0) === Number(r.totalTeacherPoints || 0);
                  });
                }
              } else if (ob.kind === "result_class_save") {
                const termKey = (ob.payload?.term || effectiveState.examTerm || "quarterly") as ExamTermType;
                const srvCls =
                  effectiveState.resultsByTerm?.[termKey]?.classes?.[clsKey] ||
                  (termKey === effectiveState.examTerm ? effectiveState.resultsClasses?.[clsKey] : undefined) ||
                  [];
                const obEntries: any[] = Array.isArray(ob.payload?.entries) ? ob.payload.entries : [];
                if (obEntries.length === 0) {
                  isConfirmed = true;
                } else {
                  const srvById = new Map(srvCls.map((e: any) => [e.studentId, e]));
                  isConfirmed = obEntries.every((oe: any) => {
                    const se = srvById.get(oe.studentId);
                    if (!se?.updatedAt || !oe.updatedAt) return false;
                    return new Date(se.updatedAt).getTime() >= new Date(oe.updatedAt).getTime() - 2000;
                  });
                }
              } else if (ob.kind === "class_submit_lock") {
                const termKey = (ob.payload?.term || effectiveState.examTerm || "quarterly") as ExamTermType;
                const subLock =
                  effectiveState.resultsByTerm?.[termKey]?.classSubmissions?.[clsKey] ||
                  (termKey === effectiveState.examTerm ? effectiveState.classSubmissions?.[clsKey] : undefined);
                isConfirmed = subLock?.status === "submitted_locked";
              } else if (ob.kind === "students_upsert") {
                const obStudents: any[] = Array.isArray(ob.payload?.students) ? ob.payload.students : [];
                const srvIds = new Set(
                  (Array.isArray(effectiveState.students) ? effectiveState.students : [])
                    .map((s: any) => s?.id)
                    .filter(Boolean)
                );
                isConfirmed = obStudents.length === 0 || obStudents.every((s: any) => s?.id && srvIds.has(s.id));
              } else if (ob.kind === "working_days_update") {
                const srvDays = Number(effectiveState.examSettings?.classWorkingDays?.[clsKey]);
                const expectedDays = Number(ob.payload?.totalWorkingDays ?? ob.payload?.workingDays);
                isConfirmed = Boolean(expectedDays > 0 && srvDays === expectedDays);
              } else if (ob.kind === "parent_window_override") {
                const cycles = Array.isArray(effectiveState.tarbiyahCyclesList) && effectiveState.tarbiyahCyclesList.length > 0
                  ? effectiveState.tarbiyahCyclesList
                  : effectiveState.tarbiyahCycle
                  ? [effectiveState.tarbiyahCycle]
                  : [];
                const srvCycle =
                  cycles.find((c: any) => c?.id === ob.payload?.cycleId) || effectiveState.tarbiyahCycle;
                const obStuIds: string[] = Array.isArray(ob.payload?.studentIds)
                  ? ob.payload.studentIds.map((x: any) => String(x)).filter(Boolean)
                  : ob.payload?.studentId
                  ? [String(ob.payload.studentId)]
                  : [];
                if (ob.payload?.scope === "class") {
                  const ov = srvCycle?.classParentOverrides?.[clsKey];
                  isConfirmed = ob.payload?.isOpen
                    ? Boolean(ov?.isOpen) &&
                      (!ob.payload?.targetPeriodKey || ov?.targetPeriodKey === ob.payload.targetPeriodKey)
                    : !ov?.isOpen;
                } else if (obStuIds.length > 0) {
                  isConfirmed = obStuIds.every((sid) => {
                    const sov = srvCycle?.unlockedParentStudentIds?.[sid];
                    return ob.payload?.isOpen
                      ? Boolean(sov?.unlockedAt) &&
                          (!ob.payload?.targetPeriodKey || sov?.targetPeriodKey === ob.payload.targetPeriodKey)
                      : !sov;
                  });
                } else {
                  isConfirmed = true;
                }
              } else if (ob.kind === "fee_payment_record") {
                const list = Array.isArray(ob.payload?.payments)
                  ? ob.payload.payments
                  : ob.payload?.payment
                  ? [ob.payload.payment]
                  : [];
                const srvIds = new Set((effectiveState.feePayments || []).map((p) => p.id));
                isConfirmed = list.length === 0 || list.every((p: any) => p?.id && srvIds.has(p.id));
              } else if (ob.kind === "fee_payment_delete") {
                isConfirmed = !(effectiveState.feePayments || []).some((p) => p.id === ob.payload?.paymentId);
              } else if (ob.kind === "fee_refund_return") {
                const rf = (effectiveState.feeRefunds || []).find((r) => r.id === ob.payload?.refundId);
                isConfirmed = Boolean(rf && (rf.events || []).some((ev) => ev.id === ob.payload?.event?.id));
              } else if (ob.kind === "fee_rule_upsert") {
                isConfirmed = (effectiveState.feeRules || []).some((r) => r.id === ob.payload?.rule?.id);
              } else if (ob.kind === "fee_rule_delete") {
                isConfirmed = !(effectiveState.feeRules || []).some((r) => r.id === ob.payload?.ruleId);
              }

              if (isConfirmed) continue;
              if (ob.retryPending) {
                toReplay.push(ob);
              }
            }

            let replayedCount = 0;
            const ownerForInbox = snapshotOwnerUid || instId;
            for (const ob of toReplay) {
              try {
                const kindStr = String(ob.kind || "");
                const mappedType: UsthadInboxPatchType = kindStr.includes("tarbiyah") || kindStr.includes("window")
                  ? "tarbiyah"
                  : kindStr.includes("fee")
                    ? "fees"
                    : kindStr.includes("working_days")
                      ? "attendance"
                      : kindStr.includes("pin_reset")
                        ? "pin_reset_approve"
                        : "marks";
                const basePayload = typeof ob.payload === "object" && ob.payload ? ob.payload : { value: ob.payload };
                const replayRes = await submitUsthadInboxPatchToFirestore({
                  ownerUid: ownerForInbox,
                  instId,
                  usthadId: matchedUsthad.id,
                  usthadName: matchedUsthad.name,
                  pinOrDigest: pin || matchedUsthad.googleEmail || matchedUsthad.id,
                  patchType: mappedType,
                  classKey: ob.classKey || undefined,
                  payload: {
                    ...basePayload,
                    _originalKind: ob.kind,
                    _classLevel: activeCohortRef.current?.classLevel || ob.classKey || "",
                    _division: activeCohortRef.current?.division || "All",
                  },
                });
                if (replayRes.ok) {
                  replayedCount += 1;
                  continue;
                }
                setLastSyncErrorReason(replayRes.error || "സദർ ഇൻബോക്സിലേക്ക് അയക്കാനായില്ല");
                nextOutbox.push(ob);
              } catch {
                setLastSyncErrorReason("ക്ലൗഡ് കണക്ഷൻ ലഭ്യമല്ല");
                nextOutbox.push(ob);
              }
            }

            saveUsthadOutbox(instId, matchedUsthad.id, nextOutbox);
            setPendingOutboxItems(nextOutbox);
            if (replayedCount > 0) {
              setLastSyncErrorReason(null);
              showToast("ഫോണിൽ സേവ് ചെയ്ത മാറ്റങ്ങൾ സദർ ഇൻബോക്സിലേക്ക് (Firestore Queue) അയച്ചു!");
            }
          } finally {
            outboxReplayInFlightRef.current = false;
          }
        }

        // Preserve any locally queued unconfirmed edits across refreshes until Sadar merges them
        const remainingOutbox = loadPendingUsthadOutbox(instId, matchedUsthad.id);
        setPendingOutboxItems(remainingOutbox);
        if (remainingOutbox.length > 0) {
          effectiveState = overlayPendingUsthadOutboxOnState(
            effectiveState,
            remainingOutbox,
            normalizeHubClass(matchedUsthad.classLevel)
          );
        }

        applyScopedStateToDrafts(effectiveState, matchedUsthad, forceOverwrite);
        hasPortalStateRef.current = true;
        if (manual) {
          showToast("ക്ലൗഡ് ഡാറ്റ പുതുക്കി!");
        }
      } catch {}
      setIsSyncingState(false);
    },
    [instId, isDemoMode, snapshotOwnerUid, applyScopedStateToDrafts, clearStickySession, publicMeta?.sadarWhatsapp, showToast]
  );

  const handleManualSyncOutbox = useCallback(async () => {
    if (!loggedInUsthad || !activePin) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      showToast("ഇന്റർനെറ്റ് കണക്ഷൻ ഇല്ല — ഓൺലൈൻ ആകുമ്പോൾ വീണ്ടും ശ്രമിക്കുക.", "error");
      return;
    }
    setManualOutboxSyncBusy(true);
    try {
      await fetchFreshState(loggedInUsthad, activePin, false);
      const remaining = loadPendingUsthadOutbox(instId, loggedInUsthad.id);
      setPendingOutboxItems(remaining);
      if (remaining.length === 0) {
        showToast("എല്ലാ മാറ്റങ്ങളും ക്ലൗഡിൽ സുരക്ഷിതമായി സിങ്ക് ചെയ്തു!");
      } else {
        showToast("ക്ലൗഡുമായി ബന്ധപ്പെടാൻ സാധിച്ചില്ല — ഉടൻ വീണ്ടും ശ്രമിക്കുക.", "error");
      }
    } finally {
      setManualOutboxSyncBusy(false);
    }
  }, [activePin, fetchFreshState, instId, loggedInUsthad, showToast]);

  const [timerRefreshTick, setTimerRefreshTick] = useState<number>(0);

  const handleInPlaceTimerRefresh = useCallback(async () => {
    setTimerRefreshTick((t) => t + 1);
    if (loggedInUsthad && activePin) {
      await fetchFreshState(loggedInUsthad, activePin, false);
    }
  }, [fetchFreshState, loggedInUsthad, activePin]);

  useEffect(() => {
    if (loggedInUsthad && activePin && !portalState) {
      fetchFreshState(loggedInUsthad, activePin, true);
    }
  }, [loggedInUsthad, activePin, portalState, fetchFreshState]);

  // --- COST-OPTIMIZED SYNC: ON-LOAD, ONLINE RECONNECT, 5-MIN THROTTLED RESUME & MANUAL REFRESH ---
  useEffect(() => {
    if (!loggedInUsthad || !activePin || !instId || isDemoMode || instId === "demo_madrasa") return;

    const handleOnlineReconnect = () => {
      fetchFreshState(loggedInUsthad, activePin, false);
    };
    const handleVisibilityResume = () => {
      if (document.visibilityState !== "visible") return;
      const elapsed = Date.now() - lastFreshFetchAtRef.current;
      const hasPending = loadPendingUsthadOutbox(instId, loggedInUsthad.id).length > 0;
      if (hasPending || elapsed >= 5 * 60 * 1000) {
        fetchFreshState(loggedInUsthad, activePin, false);
      }
    };
    window.addEventListener("online", handleOnlineReconnect);
    document.addEventListener("visibilitychange", handleVisibilityResume);

    return () => {
      window.removeEventListener("online", handleOnlineReconnect);
      document.removeEventListener("visibilitychange", handleVisibilityResume);
    };
  }, [loggedInUsthad, activePin, instId, isDemoMode, fetchFreshState]);

  // --- LIVE DEMO HUB/STORAGE SYNC (SADAR <-> USTHAD <-> PARENT IN DEMO MODE) ---
  useEffect(() => {
    if (!loggedInUsthad || !(isDemoMode || !instId || instId === "demo_madrasa")) return;
    const refreshFromLiveDemo = () => {
      const freshMeta = buildDemoUsthadPortalMeta();
      setFallbackUsthads(freshMeta.usthads);
      const latestUsthad = freshMeta.usthads.find((u) => u.id === loggedInUsthad.id);
      if (
        !latestUsthad ||
        latestUsthad.isActive === false ||
        latestUsthad.isPinLocked === true ||
        String(latestUsthad.pin || "").trim() !== String(activePin).trim()
      ) {
        clearStickySession("സദർ ഉസ്താദ് PIN പുതുക്കിയതിനാൽ വീണ്ടും ലോഗിൻ ചെയ്യുക.");
        return;
      }
      setLoggedInUsthad(latestUsthad);
      const freshState = buildDemoUsthadPortalState(latestUsthad);
      applyScopedStateToDrafts(freshState, latestUsthad, false);
    };
    const onHubSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "usthad_portal") return;
      refreshFromLiveDemo();
    };
    window.addEventListener("madrasa_hub_sync", onHubSync);
    window.addEventListener("storage", refreshFromLiveDemo);
    return () => {
      window.removeEventListener("madrasa_hub_sync", onHubSync);
      window.removeEventListener("storage", refreshFromLiveDemo);
    };
  }, [loggedInUsthad, activePin, instId, isDemoMode, applyScopedStateToDrafts, clearStickySession]);

  // --- DEMO INSTANT LOGIN HELPER ---
  const loginDemoUsthad = (targetUsthad: CentralUsthad) => {
    const demoState = buildDemoUsthadPortalState(targetUsthad);
    const assignedCohorts = getUsthadAssignedCohorts(targetUsthad);
    const initialCohort = assignedCohorts[0] || { classLevel: "Class 1", division: "All" };
    setLoggedInUsthad(targetUsthad);
    setActivePin(targetUsthad.pin);
    activeCohortRef.current = initialCohort;
    setActiveCohort(initialCohort);
    if (assignedCohorts.length > 1) {
      setIsSelectingInitialClass(true);
    } else {
      setIsSelectingInitialClass(false);
      setActiveTab("home");
    }
    try {
      localStorage.setItem(`usthad_portal_active_cohort_${instId}`, JSON.stringify(initialCohort));
    } catch {}
    applyScopedStateToDrafts(demoState, targetUsthad, true, initialCohort);
    setPinInput("");
    setLoginError("");
    showToast(`${targetUsthad.name} · ഡെമോ പോർട്ടലിലേക്ക് സ്വാഗതം!`);
  };

  // --- HANDLE PIN LOGIN SUBMIT (WITH 5-ATTEMPT PROGRESSIVE LOCKOUT) ---
  const handlePinSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (cooldownRemainingSec > 0) return;

    const cleanPin = pinInput.trim();
    if (!cleanPin) {
      setLoginError("ദയവായി 6 അക്ക PIN നൽകുക");
      return;
    }

    if (isDemoMode || !instId || instId === "demo_madrasa") {
      const targetDemo = selectedUsthadId ? fallbackUsthads.find((u) => u.id === selectedUsthadId) : null;
      if (targetDemo?.isPinLocked) {
        setLockedUsthadInfo({
          usthadId: targetDemo.id,
          usthadName: targetDemo.name,
          classLevel: normalizeHubClass(targetDemo.classLevel),
          division: targetDemo.division || "All",
          sadarWhatsapp: publicMeta?.sadarWhatsapp || "",
        });
        return;
      }
      const matched = fallbackUsthads.find(
        (u) =>
          (!selectedUsthadId || u.id === selectedUsthadId) &&
          String(u.pin || "").trim() === cleanPin
      );
      if (matched) {
        if (matched.isPinLocked) {
          setLockedUsthadInfo({
            usthadId: matched.id,
            usthadName: matched.name,
            classLevel: normalizeHubClass(matched.classLevel),
            division: matched.division || "All",
            sadarWhatsapp: publicMeta?.sadarWhatsapp || "",
          });
          return;
        }
        setDemoFailCountMap((prev) => ({ ...prev, [selectedUsthadId || "_demo_"]: 0 }));
        loginDemoUsthad(matched);
      } else {
        const key = selectedUsthadId || "_demo_";
        const nextFails = (demoFailCountMap[key] || 0) + 1;
        setDemoFailCountMap((prev) => ({ ...prev, [key]: nextFails }));
        if (nextFails >= 5) {
          if (targetDemo) {
            setFallbackUsthads((prev) =>
              prev.map((u) => (u.id === targetDemo.id ? { ...u, isPinLocked: true } : u))
            );
          }
          setLockedUsthadInfo({
            usthadId: targetDemo?.id || key,
            usthadName: targetDemo?.name || "ഡെമോ ഉസ്താദ്",
            classLevel: targetDemo ? normalizeHubClass(targetDemo.classLevel) : "Class 1",
            division: targetDemo?.division || "All",
            sadarWhatsapp: publicMeta?.sadarWhatsapp || "",
          });
          setPinInput("");
          setLoginError("5 തവണ തെറ്റായ PIN നൽകിയതിനാൽ അക്കൗണ്ട് ലോക്ക് ചെയ്തിരിക്കുന്നു.");
        } else if (nextFails === 4) {
          setCooldownRemainingSec(60);
          setLoginError("4 തവണ PIN തെറ്റിച്ചു! സുരക്ഷയ്ക്കായി 60 സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.");
        } else if (nextFails === 2) {
          setCooldownRemainingSec(30);
          setLoginError("2 തവണ PIN തെറ്റിച്ചു! സുരക്ഷയ്ക്കായി 30 സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.");
        } else if (nextFails === 3) {
          setLoginError("ഡെമോ PIN ശരിയല്ല (ഉദാ: 111111). ഇനി 1 തവണ കൂടി തെറ്റിച്ചാൽ 60 സെക്കൻഡ് ലോക്ക് ആകും.");
        } else {
          setLoginError("ഡെമോ PIN ശരിയല്ല (ഉദാ: 111111). ഇനി 1 തവണ കൂടി തെറ്റിച്ചാൽ 30 സെക്കൻഡ് ലോക്ക് ആകും.");
        }
      }
      return;
    }

    setLoginLoading(true);
    setLoginError("");
    try {
      // Zero-server mode: verify PIN directly against Firestore portal snapshot
      if (fallbackCloudData && fallbackUsthads.length > 0) {
        const matched = fallbackUsthads.find(
          (u) =>
            u.isActive !== false &&
            (!selectedUsthadId || u.id === selectedUsthadId) &&
            String(u.pin || "").trim() === cleanPin
        );
        if (matched) {
          if (matched.isPinLocked) {
            setLockedUsthadInfo({
              usthadId: matched.id,
              usthadName: matched.name,
              classLevel: normalizeHubClass(matched.classLevel),
              division: matched.division || "All",
              lockedAt: matched.pinLockedAt || null,
              sadarWhatsapp: fallbackCloudData.madrasaPhone || publicMeta?.sadarWhatsapp || "",
            });
            setPinInput("");
            setLoginLoading(false);
            return;
          }
          const allStudents: Student[] = Array.isArray(fallbackCloudData.students)
            ? fallbackCloudData.students
            : [];
          const scopedStudents = allStudents.filter((s) =>
            doesStudentBelongToUsthad(s, matched)
          );
          const coldActiveTerm: ExamTermType =
            fallbackCloudData.activeExamTerm === "quarterly" ||
            fallbackCloudData.activeExamTerm === "half_yearly" ||
            fallbackCloudData.activeExamTerm === "annual" ||
            fallbackCloudData.activeExamTerm === "model"
              ? fallbackCloudData.activeExamTerm
              : "quarterly";
          const coldState: UsthadPortalScopedState = {
            updatedAt: new Date().toISOString(),
            madrasaProfile: {
              madrasaName: fallbackCloudData.madrasaName || fallbackCloudData.madrasaProfile?.madrasaName || "Madrasa",
              madrasaRegNo: fallbackCloudData.madrasaRegNo || fallbackCloudData.madrasaProfile?.madrasaRegNo || "",
              madrasaPlace: fallbackCloudData.madrasaPlace || fallbackCloudData.madrasaProfile?.madrasaPlace || "",
              madrasaWhatsapp: fallbackCloudData.madrasaPhone || fallbackCloudData.madrasaProfile?.madrasaWhatsapp || "",
              academicYear: fallbackCloudData.academicYear || fallbackCloudData.madrasaProfile?.academicYear || "2025-2026",
              autoCalculateMeeladCategory: fallbackCloudData.autoCalculateMeeladCategory ?? true,
              activeExamTerm: coldActiveTerm,
            },
            classDivisionsMap: fallbackCloudData.classDivisionsMap || {},
            classTimetables: fallbackCloudData.examTimetable || fallbackCloudData.classTimetables || {},
            examTitle: fallbackCloudData.examTitle || "പരീക്ഷാ ഫലം 2026",
            examTerm: coldActiveTerm,
            examSettings: fallbackCloudData.examSettings || DEFAULT_EXAM_SETTINGS,
            students: scopedStudents,
            resultsClasses: fallbackCloudData.resultsClasses || {},
            resultsByTerm: fallbackCloudData.resultsByTerm,
            tarbiyahCycle: fallbackCloudData.tarbiyahCycle || null,
            tarbiyahCyclesList: Array.isArray(fallbackCloudData.tarbiyahCyclesList)
              ? fallbackCloudData.tarbiyahCyclesList
              : undefined,
          };

          setDemoFailCountMap((prev) => ({ ...prev, [selectedUsthadId || "_pin_"]: 0 }));
          setLoggedInUsthad(matched);
          setActivePin(cleanPin);
          setLockedUsthadInfo(null);
          setCooldownRemainingSec(0);
          const assignedCohorts = getUsthadAssignedCohorts(matched);
          const initialCohort = assignedCohorts[0] || { classLevel: "Class 1", division: "All" };
          activeCohortRef.current = initialCohort;
          setActiveCohort(initialCohort);
          if (assignedCohorts.length > 1) {
            setIsSelectingInitialClass(true);
          } else {
            setIsSelectingInitialClass(false);
            setActiveTab("home");
          }
          try {
            localStorage.setItem(`usthad_portal_active_cohort_${instId}`, JSON.stringify(initialCohort));
          } catch {}
          applyScopedStateToDrafts(coldState, matched, true, initialCohort);
          persistStickySession(matched, cleanPin);
          setPinInput("");
          setLoginLoading(false);
          return;
        }
        const failKey = selectedUsthadId || "_pin_";
        const nextFails = (demoFailCountMap[failKey] || 0) + 1;
        setDemoFailCountMap((prev) => ({ ...prev, [failKey]: nextFails }));
        if (nextFails >= 5) {
          setCooldownRemainingSec(120);
          setLoginError("5 തവണ തെറ്റായ PIN നൽകിയതിനാൽ താൽക്കാലികമായി ലോക്ക് ചെയ്തിരിക്കുന്നു.");
        } else if (nextFails === 4) {
          setCooldownRemainingSec(60);
          setLoginError("4 തവണ PIN തെറ്റിച്ചു! സുരക്ഷയ്ക്കായി 60 സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.");
        } else if (nextFails === 2) {
          setCooldownRemainingSec(30);
          setLoginError("2 തവണ PIN തെറ്റിച്ചു! സുരക്ഷയ്ക്കായി 30 സെക്കൻഡ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.");
        } else {
          setLoginError("നൽകിയ PIN നമ്പർ ശരിയല്ല.");
        }
        return;
      }

      setLoginError("മദ്റസയുടെ ക്ലൗഡ് ഡാറ്റ കണ്ടെത്താനായില്ല.");
    } catch {
      setLoginError("നെറ്റ്‌വർക്ക് തകരാർ. ദയവായി വീണ്ടും ശ്രമിക്കുക.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setIsSelectingInitialClass(false);
    setIsClassSwitchModalOpen(false);
    setPendingSwitchCohort(null);
    clearStickySession();
  };

  const handleApprovePinReset = async (studentId: string, approve: boolean) => {
    if (!loggedInUsthad || !activePin) return;
    const targetStu = (portalState?.students || []).find((s) => s.id === studentId);
    const newPin = String(targetStu?.pinResetRequest?.newPin || "").trim();
    const nowIso = new Date().toISOString();

    // Optimistically update UI immediately so the request card reflects action right away
    setPortalState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        students: (prev.students || []).map((st) => {
          if (st.id !== studentId) return st;
          return {
            ...st,
            ...(approve && newPin ? { customPin: newPin, accessPin: newPin } : {}),
            pinResetRequest: st.pinResetRequest
              ? {
                  ...st.pinResetRequest,
                  status: approve ? ("approved" as const) : ("rejected" as const),
                  reviewedAt: nowIso,
                  reviewedBy: loggedInUsthad.name,
                }
              : undefined,
            updatedAt: nowIso,
          };
        }),
      };
    });

    try {
      const ownerForInbox = snapshotOwnerUid || instId;
      const inboxRes = await submitUsthadInboxPatchToFirestore({
        ownerUid: ownerForInbox,
        instId,
        usthadId: loggedInUsthad.id,
        usthadName: loggedInUsthad.name,
        pinOrDigest: activePin || loggedInUsthad.googleEmail || loggedInUsthad.id,
        patchType: "pin_reset_approve",
        classKey: targetStu?.classLevel || "",
        payload: {
          studentId,
          approve,
          ...(approve && newPin ? { newCustomPin: newPin } : {}),
          _originalKind: "parent_pin_reset",
          _classLevel: targetStu?.classLevel || "",
          _division: targetStu?.division || "All",
        },
      });
      if (inboxRes.ok) {
        showToast(approve ? `✅ പാരന്റ് PIN (${newPin || "പുതിയ PIN"}) സദർ ഇൻബോക്സിലേക്ക് അയച്ചു.` : "അഭ്യർത്ഥന നിരസിച്ചു.");
      } else {
        showToast(inboxRes.error || "നടപടി പരാജയപ്പെട്ടു.", "error");
      }
    } catch {
      showToast("നെറ്റ്‌വർക്ക് തകരാർ.", "error");
    }
  };

  // --- SCOPED DATA & PERMISSIONS ---
  const perms = loggedInUsthad?.permissions || DEFAULT_USTHAD_PERMISSIONS;
  const canEditStudents = perms.canEditStudents !== false;
  const canResetParentPin = perms.canResetParentPin !== false;
  const canEnterMarks = perms.canEnterMarks !== false;
  const canManageTarbiyah = perms.canManageTarbiyah !== false;
  const canCollectFees = Boolean(perms.canCollectFees);
  const canManageWithheld = Boolean(perms.canManageWithheld);
  const canCreateFees = Boolean(perms.canCreateFees);
  const canEditWorkingDays = perms.canEditWorkingDays !== false;
  const canUnlockParentEntry = Boolean(perms.canUnlockParentEntry);
  const canPrintClassReports = perms.canPrintClassReports !== false;

  const assignedCohortsList = useMemo(() => {
    return getUsthadAssignedCohorts(loggedInUsthad);
  }, [loggedInUsthad]);

  const assignedClassesList = useMemo(() => {
    return getUsthadAssignedClasses(loggedInUsthad);
  }, [loggedInUsthad]);

  useEffect(() => {
    if (loggedInUsthad) {
      const validCohorts = getUsthadAssignedCohorts(loggedInUsthad);
      const normCls = normalizeHubClass(activeCohort.classLevel);
      const normDiv = normalizeUsthadDivisionScope(activeCohort.division);
      const matchesValid = validCohorts.some(
        (c) => normalizeHubClass(c.classLevel) === normCls && normalizeUsthadDivisionScope(c.division) === normDiv
      );
      if (!matchesValid) {
        const nextCohort = validCohorts[0] || {
          classLevel: normalizeHubClass(loggedInUsthad.classLevel) || "Class 1",
          division: normalizeUsthadDivisionScope(loggedInUsthad.division || "All"),
        };
        activeCohortRef.current = nextCohort;
        setActiveCohort(nextCohort);
        try {
          localStorage.setItem(`usthad_portal_active_cohort_${instId}`, JSON.stringify(nextCohort));
        } catch {}
      }
    }
  }, [loggedInUsthad, activeCohort, instId]);

  const assignedClass = normalizeHubClass(activeCohort.classLevel);
  const assignedDiv = normalizeUsthadDivisionScope(activeCohort.division);
  const activeCohortShort = useMemo(
    () => formatCohortShortLabel({ classLevel: assignedClass, division: assignedDiv }),
    [assignedClass, assignedDiv]
  );
  const activeCohortFull = useMemo(
    () => formatCohortFullLabel({ classLevel: assignedClass, division: assignedDiv }),
    [assignedClass, assignedDiv]
  );

  const hasClassHifzSyllabus = useMemo(
    () => hasHifzSyllabusForClass(hifzSyllabus, assignedClass, true),
    [hifzSyllabus, assignedClass]
  );

  const classStudents = useMemo(() => {
    const list = portalState?.students || [];
    return list
      .filter((s) => {
        if (!s || s.isActive === false) return false;
        if (normalizeHubClass(s.classLevel) !== assignedClass) return false;
        if (assignedDiv !== "All" && normalizeHubDivision(s.division) !== assignedDiv) return false;
        return true;
      })
      .sort((a, b) => {
        const ra = parseInt(String(a.rollNo || a.rollNumber || "9999"), 10) || 9999;
        const rb = parseInt(String(b.rollNo || b.rollNumber || "9999"), 10) || 9999;
        if (ra !== rb) return ra - rb;
        return (a.name || "").localeCompare(b.name || "");
      });
  }, [portalState?.students, assignedClass, assignedDiv]);

  const scopedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter((s) => {
      const hay = [s.name, s.admissionNumber, s.fatherName, s.phone, String(s.rollNo || "")]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [classStudents, searchQuery]);

  const classSubjects = useMemo(() => {
    const tt = portalState?.classTimetables;
    const num = assignedClass.replace(/\D/g, "");
    const rawList = tt?.[assignedClass] || (num ? tt?.[num] : undefined);
    if (Array.isArray(rawList) && rawList.length > 0) {
      const names = rawList
        .map((item: any) =>
          String(item?.subject || "")
            .replace(/\s*\([^)]*[\u0600-\u06FF]+[^)]*\)\s*$/, "")
            .trim()
        )
        .filter((s) => Boolean(s) && !/^--/.test(s));
      if (names.length > 0) return Array.from(new Set(names));
    }
    const syllabus = getSubjectsForClass(assignedClass);
    if (syllabus.length > 0) return syllabus.map((s) => s.nameMl);
    return ["ഖുർആൻ", "ഫിഖ്ഹ്", "അഖീദ", "താരീഖ്", "ലിസാൻ"];
  }, [portalState?.classTimetables, assignedClass]);

  useEffect(() => {
    if (classSubjects.length > 0 && (!selectedSubject || !classSubjects.includes(selectedSubject))) {
      setSelectedSubject(classSubjects[0]);
    }
  }, [classSubjects, selectedSubject]);

  useEffect(() => {
    if (scopedStudents.length > 0 && (!selectedStudentId || !scopedStudents.some((s) => s.id === selectedStudentId))) {
      setSelectedStudentId(scopedStudents[0].id);
    }
  }, [scopedStudents, selectedStudentId]);

  const examSettings: ExamResultSettings = portalState?.examSettings || DEFAULT_EXAM_SETTINGS;
  const activePinSource: StudentPinSourceType = examSettings.studentPinSource || "dob";
  const passwordFieldMeta = useMemo(
    () => getPasswordFieldMetaMl(activePinSource),
    [activePinSource]
  );
  const missingPasswordStudents = useMemo(() => {
    if (activePinSource === "open_access") return [];
    return classStudents.filter((st) => isStudentPasswordMissing(st, activePinSource));
  }, [classStudents, activePinSource]);

  const pendingPinResetStudents = useMemo(() => {
    return classStudents.filter((st) => st.pinResetRequest && st.pinResetRequest.status === 'pending');
  }, [classStudents]);

  const sadarActiveTerm: ExamTermType = (
    portalState?.madrasaProfile?.activeExamTerm ||
    portalState?.examTerm ||
    "quarterly"
  ) as ExamTermType;

  const [selectedExamTerm, setSelectedExamTerm] = useState<ExamTermType>(
    () => sadarActiveTerm
  );

  useEffect(() => {
    selectedExamTermRef.current = selectedExamTerm;
  }, [selectedExamTerm]);

  const activeExamTerm: ExamTermType = selectedExamTerm;
  const currentClassWorkingDays =
    examSettings.classWorkingDays?.[assignedClass] || examSettings.defaultWorkingDays || 180;

  const classSubmissionLock: ClassSubmissionLock | undefined = useMemo(() => {
    const termSnapshot = portalState?.resultsByTerm?.[activeExamTerm];
    if (termSnapshot?.classSubmissions?.[assignedClass]) {
      return termSnapshot.classSubmissions[assignedClass];
    }
    if (sadarActiveTerm === activeExamTerm && portalState?.classSubmissions?.[assignedClass]) {
      return portalState.classSubmissions[assignedClass];
    }
    return undefined;
  }, [portalState?.resultsByTerm, portalState?.classSubmissions, sadarActiveTerm, assignedClass, activeExamTerm]);

  const isClassSubmittedLocked = classSubmissionLock?.status === "submitted_locked";

  useEffect(() => {
    setWorkingDaysDraft(String(currentClassWorkingDays));
  }, [currentClassWorkingDays]);

  const classResultEntries: StudentResultEntry[] = useMemo(() => {
    const termSnapshot = portalState?.resultsByTerm?.[activeExamTerm];
    const raw =
      termSnapshot?.classes?.[assignedClass] ||
      (sadarActiveTerm === activeExamTerm ? portalState?.resultsClasses?.[assignedClass] : undefined) ||
      [];
    if (assignedDiv === "All") return raw;
    return raw.filter((e) => normalizeHubDivision(e.division) === assignedDiv);
  }, [portalState?.resultsByTerm, portalState?.resultsClasses, sadarActiveTerm, assignedClass, assignedDiv, activeExamTerm]);

  const [isTermTransferModalOpen, setIsTermTransferModalOpen] = useState(false);
  const [transferSourceTerm, setTransferSourceTerm] = useState<ExamTermType>("quarterly");
  const [transferTargetTerm, setTransferTargetTerm] = useState<ExamTermType>("half_yearly");
  const [transferMode, setTransferMode] = useState<"move" | "copy">("move");

  const getExamTermLabelMlLocal = (t: ExamTermType) =>
    t === "quarterly"
      ? "പാദവാർഷികം"
      : t === "half_yearly"
      ? "അർദ്ധവാർഷികം"
      : t === "annual"
      ? "വാർഷികം"
      : "മോഡൽ പരീക്ഷ";

  const handleSwitchExamTerm = (newTerm: ExamTermType) => {
    if (newTerm === selectedExamTerm) return;
    if (hasUnsavedMarksRef.current) {
      handleSaveClassMarks();
    }
    selectedExamTermRef.current = newTerm;
    setSelectedExamTerm(newTerm);

    const termSnapshot = portalState?.resultsByTerm?.[newTerm];
    const rawEntries = termSnapshot?.classes?.[assignedClass] ||
      (sadarActiveTerm === newTerm ? portalState?.resultsClasses?.[assignedClass] : undefined) || [];
    const targetEntries =
      assignedDiv === "All"
        ? rawEntries
        : rawEntries.filter((e) => normalizeHubDivision(e.division) === assignedDiv);

    const nextMarks: Record<string, any> = {};
    targetEntries.forEach((entry) => {
      nextMarks[entry.studentId] = {
        subjectMarks: { ...(entry.subjectMarks || {}) },
        subjectSubMarks: entry.subjectSubMarks ? { ...entry.subjectSubMarks } : {},
        subjectComponentMarks: entry.subjectComponentMarks ? { ...entry.subjectComponentMarks } : {},
        absentSubjects: Array.isArray(entry.absentSubjects) ? [...entry.absentSubjects] : [],
        daysPresent: entry.daysPresent,
        totalWorkingDays: entry.totalWorkingDays,
      };
    });
    setMarksDraftMap(nextMarks);
    setHasUnsavedMarks(false);
    showToast(`✓ ${getExamTermLabelMlLocal(newTerm)} ടേമിലേക്ക് മാറി.`);
  };

  const resultEntryByStudentId = useMemo(() => {
    const map = new Map<string, StudentResultEntry>();
    classResultEntries.forEach((e) => map.set(e.studentId, e));
    return map;
  }, [classResultEntries]);

  // Live Marks & Withheld Summary
  const marksMetrics = useMemo(() => {
    const totalSlots = scopedStudents.length * classSubjects.length;
    let filledSlots = 0;
    const pendingBySubject: Array<{ subject: string; pendingCount: number }> = classSubjects.map((sub) => ({
      subject: sub,
      pendingCount: 0,
    }));
    const pendingStudents: Array<{ student: Student; missingSubjects: string[] }> = [];
    const withheldList: Array<{ student: Student; entry: StudentResultEntry }> = [];

    let passedCount = 0;
    let failedCount = 0;
    let studentsMissingAttendanceCount = 0;

    scopedStudents.forEach((st) => {
      const existingEntry = resultEntryByStudentId.get(st.id);
      const draft = marksDraftMap[st.id] || {
        subjectMarks: existingEntry?.subjectMarks || {},
        absentSubjects: existingEntry?.absentSubjects || [],
        daysPresent: existingEntry?.daysPresent,
        totalWorkingDays: existingEntry?.totalWorkingDays,
      };
      if (
        draft.daysPresent === undefined ||
        draft.daysPresent === null ||
        Number.isNaN(Number(draft.daysPresent))
      ) {
        studentsMissingAttendanceCount++;
      }
      if (existingEntry?.status === "withheld") {
        withheldList.push({ student: st, entry: existingEntry });
      }
      const missingForSt: string[] = [];
      classSubjects.forEach((sub, idx) => {
        const isAbs = draft.absentSubjects.includes(sub);
        const mk = draft.subjectMarks[sub];
        if (isAbs || (typeof mk === "number" && mk !== null)) {
          filledSlots++;
        } else {
          missingForSt.push(sub);
          pendingBySubject[idx].pendingCount++;
        }
      });
      if (missingForSt.length > 0) {
        pendingStudents.push({ student: st, missingSubjects: missingForSt });
      }
      const evalStats = calculateStudentOverallResult(
        draft.subjectMarks,
        examSettings,
        existingEntry?.maxMarks,
        draft.absentSubjects,
        assignedClass,
        activeExamTerm
      );
      if (existingEntry?.status !== "withheld" && !evalStats.isPending) {
        if (evalStats.overallResult === "passed") passedCount++;
        else failedCount++;
      }
    });

    const pendingSlots = Math.max(0, totalSlots - filledSlots);
    const completionPct = totalSlots > 0 ? Math.round((filledSlots / totalSlots) * 100) : 100;

    return {
      totalSlots,
      filledSlots,
      pendingSlots,
      completionPct,
      pendingBySubject,
      pendingStudents,
      withheldList,
      passedCount,
      failedCount,
      studentsMissingAttendanceCount,
    };
  }, [scopedStudents, classSubjects, marksDraftMap, resultEntryByStudentId, examSettings, assignedClass, activeExamTerm]);

  const tarbiyahCyclesList = useMemo(() => {
    const list = Array.isArray(portalState?.tarbiyahCyclesList) && portalState.tarbiyahCyclesList.length > 0
      ? portalState.tarbiyahCyclesList
      : portalState?.tarbiyahCycle
      ? [portalState.tarbiyahCycle]
      : [];
    return [...list]
      .filter((c: any) => c && !c.isArchived && c.status !== "draft" && isClassApplicableToTarbiyahCycle(c, assignedClass))
      .sort((a: any, b: any) => {
        const oa = a?.sortOrder ?? a?.cycleNumber ?? 999;
        const ob = b?.sortOrder ?? b?.cycleNumber ?? 999;
        if (oa !== ob) return oa - ob;
        return String(a?.createdAt || "").localeCompare(String(b?.createdAt || ""));
      });
  }, [portalState?.tarbiyahCyclesList, portalState?.tarbiyahCycle, assignedClass]);

  const activeTarbiyahCycle = useMemo(() => {
    if (tarbiyahCyclesList.length === 0) return null;
    return (
      tarbiyahCyclesList.find((c: any) => c?.id === selectedTarbiyahCycleId) ||
      tarbiyahCyclesList.find((c: any) => c?.id === portalState?.tarbiyahCycle?.id) ||
      tarbiyahCyclesList[tarbiyahCyclesList.length - 1]
    );
  }, [tarbiyahCyclesList, selectedTarbiyahCycleId, portalState?.tarbiyahCycle]);

  const isGamifiedTarbiyah = activeTarbiyahCycle?.uiStyle === "gamified";
  const [tarbiyahSfxMuted, setTarbiyahSfxMutedState] = useState<boolean>(() => isTarbiyahSfxMuted());
  const [tarbiyahParticles, setTarbiyahParticles] = useState<TarbiyahFloatingParticle[]>([]);
  const tarbiyahParticleIdRef = useRef(1);

  const handleToggleTarbiyahMute = () => {
    setTarbiyahSfxMutedState((prev) => {
      const next = !prev;
      setTarbiyahSfxMuted(next);
      return next;
    });
  };

  const fireGamifiedWidgetFeedback = (meta: TarbiyahWidgetFeedbackMeta) => {
    if (!isGamifiedTarbiyah) return;
    const delta = Number(meta.delta) || 0;
    playTarbiyahPointSound(delta, { isMilestone: meta.isMilestone });
    triggerTarbiyahHaptic(meta.isMilestone ? "milestone" : delta > 0 ? "collect" : "tap");
    if (delta > 0 && !prefersReducedMotion()) {
      const pid = tarbiyahParticleIdRef.current++;
      const x = meta.x && meta.x > 0 ? meta.x : typeof window !== "undefined" ? window.innerWidth / 2 : 180;
      const y = meta.y && meta.y > 0 ? meta.y : typeof window !== "undefined" ? window.innerHeight * 0.45 : 240;
      setTarbiyahParticles((prev) => [...prev.slice(-8), { id: pid, x, y, delta, isMilestone: meta.isMilestone }]);
      window.setTimeout(() => {
        setTarbiyahParticles((prev) => prev.filter((p) => p.id !== pid));
      }, 900);
    }
  };

  const isTarbiyahTeacherNotStarted = useMemo(() => {
    return Boolean(
      activeTarbiyahCycle?.teacherStartDate && isUsthadBeforeStartTimestamp(activeTarbiyahCycle.teacherStartDate)
    );
  }, [activeTarbiyahCycle?.teacherStartDate]);

  const todayTarbiyahWallYmd = useMemo(() => getLocalPeriodKey("daily", getIstWallDate()), []);
  const isPastTarbiyahDate = selectedTarbiyahDateYmd < todayTarbiyahWallYmd;
  const tarbiyahEvalNowMs = useMemo(() => {
    if (!isPastTarbiyahDate) return Date.now();
    const parsed = Date.parse(`${selectedTarbiyahDateYmd}T12:00:00+05:30`);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }, [isPastTarbiyahDate, selectedTarbiyahDateYmd]);

  const isSelectedTarbiyahDatePublishLocked = useMemo(
    () => isTarbiyahPeriodPublishLocked(activeTarbiyahCycle, assignedClass, selectedTarbiyahDateYmd),
    [activeTarbiyahCycle, assignedClass, selectedTarbiyahDateYmd]
  );

  const isSelectedTarbiyahDateBackdatedAllowed = useMemo(() => {
    if (isSelectedTarbiyahDatePublishLocked) return false;
    if (!isPastTarbiyahDate) return true;
    return isTarbiyahPeriodBackdatedEditable(activeTarbiyahCycle, assignedClass, selectedTarbiyahDateYmd);
  }, [
    isSelectedTarbiyahDatePublishLocked,
    isPastTarbiyahDate,
    activeTarbiyahCycle,
    assignedClass,
    selectedTarbiyahDateYmd,
  ]);

  const isTarbiyahTeacherLocked = useMemo(() => {
    if (isClassSubmittedLocked) return true;
    if (isSelectedTarbiyahDatePublishLocked) return true;
    if (isPastTarbiyahDate && !isSelectedTarbiyahDateBackdatedAllowed) return true;
    if (activeTarbiyahCycle?.isTeacherWindowOpen === false) return true;
    if (isTarbiyahTeacherNotStarted) return true;
    if (activeTarbiyahCycle?.teacherDeadline && isDeadlineExpired(activeTarbiyahCycle.teacherDeadline)) {
      return true;
    }
    return false;
  }, [
    isClassSubmittedLocked,
    isSelectedTarbiyahDatePublishLocked,
    isPastTarbiyahDate,
    isSelectedTarbiyahDateBackdatedAllowed,
    activeTarbiyahCycle?.isTeacherWindowOpen,
    isTarbiyahTeacherNotStarted,
    activeTarbiyahCycle?.teacherDeadline,
  ]);

  const reloadTarbiyahDraftsForCycleAndDate = useCallback(
    (cycle: any, dateYmd: string) => {
      const wallToday = getLocalPeriodKey("daily", getIstWallDate());
      const nowMs =
        dateYmd && dateYmd < wallToday
          ? Date.parse(`${dateYmd}T12:00:00+05:30`) || Date.now()
          : Date.now();
      const rawClsRecs = cycle?.records?.[assignedClass] || {};
      const clsRecs =
        assignedDiv === "All"
          ? rawClsRecs
          : Object.fromEntries(
              Object.entries(rawClsRecs).filter(([, rec]: [string, any]) =>
                normalizeHubDivision(rec?.division) === assignedDiv
              )
            );
      const extracted = extractTeacherDraftForCycle(clsRecs, cycle?.questions, cycle, nowMs);
      setTarbiyahDraftMap(extracted.scores);
      setTarbiyahBonusDraftMap(extracted.bonus);
      setTarbiyahChecklistDraftMap(extracted.checklist);
      setTarbiyahNamazDraftMap(extracted.namaz);
      setHasUnsavedTarbiyah(false);
    },
    [assignedClass, assignedDiv]
  );

  const handleSelectTarbiyahCycle = useCallback(
    (cycle: any) => {
      if (!cycle?.id || cycle.id === activeTarbiyahCycle?.id) return;
      setSelectedTarbiyahCycleId(cycle.id);
      reloadTarbiyahDraftsForCycleAndDate(cycle, selectedTarbiyahDateYmd);
    },
    [activeTarbiyahCycle?.id, reloadTarbiyahDraftsForCycleAndDate, selectedTarbiyahDateYmd]
  );

  const allTarbiyahQuestions: TarbiyahQuestion[] = useMemo(() => {
    const qs: TarbiyahQuestion[] =
      Array.isArray(activeTarbiyahCycle?.questions) && activeTarbiyahCycle.questions.length > 0
        ? activeTarbiyahCycle.questions
        : DEFAULT_TARBIYAH_QUESTIONS;
    return qs.filter((q) => q.enabled);
  }, [activeTarbiyahCycle?.questions]);

  const teacherQuestions: TarbiyahQuestion[] = useMemo(
    () => sortQuestionsPinnedFirst(allTarbiyahQuestions.filter(isTarbiyahTeacherQuestion)),
    [allTarbiyahQuestions]
  );

  const parentQuestions: TarbiyahQuestion[] = useMemo(
    () => sortQuestionsPinnedFirst(allTarbiyahQuestions.filter(isTarbiyahParentQuestion)),
    [allTarbiyahQuestions]
  );

  const tarbiyahAnalytics = useMemo(() => {
    const clsRecords = activeTarbiyahCycle?.records?.[assignedClass] || {};
    const maxTeacherPts = teacherQuestions.reduce((s, q) => s + computeTarbiyahQuestionMaxPoints(q), 0);
    const maxParentPts = parentQuestions.reduce((s, q) => s + computeTarbiyahQuestionMaxPoints(q), 0);
    const checkpoints = activeTarbiyahCycle?.publishHistory || [];
    const hasCheckpoints = checkpoints.length > 0;
    const skippedDates = activeTarbiyahCycle?.cadenceSchedules?.daily?.skippedDates;
    const skippedWeeks = activeTarbiyahCycle?.cadenceSchedules?.weekly?.skippedWeeks;

    const rows = scopedStudents.map((st) => {
      const rec: StudentTarbiyahRecord | undefined = clsRecords[st.id];
      const tScores = tarbiyahDraftMap[st.id] || {};
      const tBonusFlags = tarbiyahBonusDraftMap[st.id] || {};
      const hasDraftOverride = Boolean(tarbiyahDraftMap[st.id] || tarbiyahBonusDraftMap[st.id]);

      const previewMerged = hasDraftOverride
        ? mergeSidePeriodSubmission({
            questions: allTarbiyahQuestions,
            existingRec: rec,
            side: "teacher",
            periodBaseScores: tScores,
            periodBonusChecked: tBonusFlags,
            studentMeta: {
              studentId: st.id,
              studentName: st.name || "",
              classLevel: assignedClass,
              division: st.division,
            },
            evaluatorName: portalState?.usthadName || "ഉസ്താദ്",
            nowMs: tarbiyahEvalNowMs,
            cycle: activeTarbiyahCycle,
            skippedDates,
            skippedWeeks,
          })
        : rec;

      const teacherPts = previewMerged?.totalTeacherPoints ?? 0;

      const parentScores = rec?.parentScores || {};
      const parentBasePts: number =
        parentQuestions.length > 0
          ? parentQuestions.reduce((sum, q) => sum + (Number(parentScores[q.id]) || 0), 0)
          : Object.values(parentScores).reduce<number>((sum, v) => sum + (Number(v) || 0), 0);
      const parentBonusPts = parentQuestions.reduce(
        (sum, q) => sum + (Number(rec?.parentBonusScores?.[q.id]) || 0),
        0
      );
      const parentPts =
        typeof rec?.totalParentPoints === "number"
          ? rec.totalParentPoints
          : parentBasePts + (Object.keys(parentScores).length > 0 ? parentBonusPts : 0);

      const usthadPendEval = evaluateSideActivePeriodCompletion(
        teacherQuestions,
        previewMerged,
        "teacher",
        activeTarbiyahCycle,
        tarbiyahEvalNowMs
      );
      const parentPendEval = evaluateSideActivePeriodCompletion(
        parentQuestions,
        rec,
        "parent",
        activeTarbiyahCycle
      );

      const savedUsthadPendEval = evaluateSideActivePeriodCompletion(
        teacherQuestions,
        rec,
        "teacher",
        activeTarbiyahCycle,
        tarbiyahEvalNowMs
      );
      const savedTeacherDone =
        savedUsthadPendEval.openQuestionCount > 0
          ? savedUsthadPendEval.isDone
          : teacherQuestions.length > 0
          ? teacherQuestions.every(
              (q) => typeof rec?.teacherScores?.[q.id] === "number" && !Number.isNaN(rec.teacherScores[q.id])
            )
          : true;

      const teacherDone =
        usthadPendEval.openQuestionCount > 0
          ? usthadPendEval.isDone
          : teacherQuestions.length > 0
          ? teacherQuestions.every(
              (q) =>
                (typeof tScores[q.id] === "number" && !Number.isNaN(tScores[q.id])) ||
                (typeof rec?.teacherScores?.[q.id] === "number" && !Number.isNaN(rec.teacherScores[q.id]))
            )
          : true;
      const parentDone =
        parentPendEval.openQuestionCount > 0
          ? parentPendEval.isDone
          : Boolean(rec?.parentVerified);

      const maxTeacherActual = Math.max(maxTeacherPts, previewMerged?.maxTeacherPoints || 0);
      const maxParentActual = Math.max(maxParentPts, rec?.maxParentPoints || 0);
      const maxTotal = maxTeacherActual + maxParentActual;
      const totalScore = teacherPts + parentPts;
      const percentage = maxTotal > 0 ? Math.round((totalScore / maxTotal) * 100) : 0;
      const breakdown = computeStudentPublishBreakdown(checkpoints, assignedClass, st.id, totalScore, maxTotal);

      return {
        student: st,
        record: rec,
        previewRecord: previewMerged,
        teacherPts,
        parentPts,
        totalScore,
        maxTotalScore: maxTotal,
        percentage,
        savedTeacherDone,
        teacherDone,
        parentDone,
        usthadPendingCount: usthadPendEval.pendingCount,
        parentPendingCount: parentPendEval.pendingCount,
        previousPublishedScore: breakdown.previousScore,
        newSinceLastPublish: breakdown.latestDeltaScore,
      };
    });

    const savedPendingUsthad = rows.filter((r) => !r.savedTeacherDone);
    const pendingUsthad = rows.filter((r) => !r.teacherDone);
    const pendingParents = rows.filter((r) => !r.parentDone);
    const bothCompleted = rows.filter((r) => r.teacherDone && r.parentDone);
    // Keep students strictly in Roll Number order during evaluation entry so rows never jump mid-tap
    const entrySortedRows = rows;
    const rankedRows = [...rows].sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return b.percentage - a.percentage;
    });

    return {
      maxTeacherPts,
      maxParentPts,
      hasCheckpoints,
      rows,
      entrySortedRows,
      savedPendingUsthad,
      pendingUsthad,
      pendingParents,
      bothCompleted,
      rankedRows,
      usthadDoneCount: rows.length - pendingUsthad.length,
      parentDoneCount: rows.length - pendingParents.length,
    };
  }, [
    scopedStudents,
    activeTarbiyahCycle,
    assignedClass,
    allTarbiyahQuestions,
    teacherQuestions,
    parentQuestions,
    tarbiyahDraftMap,
    tarbiyahBonusDraftMap,
    tarbiyahEvalNowMs,
    portalState?.usthadName,
  ]);

  const effectiveFeeRules: FeeRule[] = useMemo(() => {
    const raw =
      Array.isArray(portalState?.feeRules) && portalState.feeRules.length > 0
        ? portalState.feeRules
        : DEFAULT_FEE_RULES;
    return raw.filter((r) => isFeeRuleVisibleForUsthad(r, loggedInUsthad?.id, assignedClass));
  }, [portalState?.feeRules, loggedInUsthad?.id, assignedClass]);

  const scopedFeePayments: FeePaymentRecord[] = useMemo(() => {
    const raw = Array.isArray(portalState?.feePayments) ? portalState.feePayments : [];
    const stuIds = new Set(classStudents.map((s) => s.id));
    return raw.filter((p) => {
      if (stuIds.has(p.studentId)) return true;
      if (normalizeHubClass(p.classLevel) !== assignedClass) return false;
      if (assignedDiv !== "All" && normalizeHubDivision(p.division) !== assignedDiv) return false;
      return true;
    });
  }, [portalState?.feePayments, classStudents, assignedClass, assignedDiv]);

  const scopedFeeRefunds: FeeRefundRecord[] = useMemo(() => {
    const raw = Array.isArray(portalState?.feeRefunds) ? portalState.feeRefunds : [];
    const stuIds = new Set(classStudents.map((s) => s.id));
    return raw.filter((rf) => {
      if (stuIds.has(rf.studentId)) return true;
      if (normalizeHubClass(rf.classLevel) !== assignedClass) return false;
      if (assignedDiv !== "All" && normalizeHubDivision(rf.division) !== assignedDiv) return false;
      return true;
    });
  }, [portalState?.feeRefunds, classStudents, assignedClass, assignedDiv]);

  const feeBalanceByStudentId = useMemo(() => {
    const map = new Map<string, number>();
    const totalCharge = effectiveFeeRules.reduce(
      (s, r) => s + (r.isHadiya ? 0 : resolveFeeAmountForClass(r, assignedClass)),
      0
    );
    scopedStudents.forEach((st) => {
      const paid = scopedFeePayments
        .filter((p) => p.studentId === st.id && !p.isHadiya)
        .reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
      map.set(st.id, Math.max(0, totalCharge - paid));
    });
    return map;
  }, [scopedStudents, effectiveFeeRules, scopedFeePayments, assignedClass]);

  const resolvedInstForLinks =
    instId ||
    (isDemoMode ? "demo_madrasa" : portalState?.madrasaProfile?.madrasaRegNo || "");

  const handleCopyOrShareWhatsApp = useCallback(
    (phone: string | undefined, message: string, successText: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(message).catch(() => {});
        }
      } catch {}
      const cleanDigits = String(phone || "").replace(/\D/g, "");
      if (cleanDigits.length >= 10) {
        const last10 = cleanDigits.slice(-10);
        const url = `https://wa.me/91${last10}?text=${encodeURIComponent(message)}`;
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      showToast(successText);
    },
    [showToast]
  );

  // --- SYNC PATCH ACTIONS ---
  const sendSyncPatch = async (
    kind:
      | "students_upsert"
      | "result_class_save"
      | "result_withhold_update"
      | "tarbiyah_class_save"
      | "working_days_update"
      | "class_submit_lock"
      | "parent_window_override"
      | "fee_payment_record"
      | "fee_payment_update"
      | "fee_payment_delete"
      | "fee_refund_return"
      | "fee_rule_upsert"
      | "fee_rule_delete"
      | "result_term_transfer",
    payload: any,
    classKey?: string
  ): Promise<"synced" | "queued" | "error"> => {
    if (!loggedInUsthad || !activePin) return "error";
    if (isDemoMode || !instId || instId === "demo_madrasa") {
      const demoRes = applyDemoUsthadSyncPatch(loggedInUsthad, kind, payload, classKey);
      if (!demoRes.success) {
        showToast(demoRes.error || "ഡെമോ ഡാറ്റ സേവ് ചെയ്യുന്നതിൽ തടസ്സമുണ്ടായി.", "error");
        return "error";
      }
      if (demoRes.state) {
        setPortalState(demoRes.state);
      }
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      return "synced";
    }
    setIsSavingPatch(true);
    const isOutboxKind = USTHAD_OUTBOX_KINDS.has(kind);
    const outboxDedupKey = getUsthadOutboxDedupKey(kind, classKey, payload);
    const outboxEntry: UsthadOutboxItem | null = isOutboxKind
      ? {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          dedupKey: outboxDedupKey,
          kind: kind as UsthadOutboxItem["kind"],
          classKey,
          payload,
          createdAt: new Date().toISOString(),
          retryPending: true,
        }
      : null;
    if (outboxEntry) {
      upsertUsthadOutbox(instId, loggedInUsthad.id, outboxEntry);
      syncOutboxState(loggedInUsthad.id);
    }
    try {
      // Zero-server mode: submit directly to create-only Firestore portal_inbox_usthad queue
      const ownerForInbox = snapshotOwnerUid || instId;
      if (ownerForInbox && !isDemoMode) {
        const kindStr = String(kind || "");
        const mappedType: UsthadInboxPatchType = kindStr.includes("tarbiyah") || kindStr.includes("window")
          ? "tarbiyah"
          : kindStr.includes("fee")
            ? "fees"
            : kindStr.includes("working_days")
              ? "attendance"
              : kindStr.includes("pin_reset")
                ? "pin_reset_approve"
                : "marks";
        const basePayload = typeof payload === "object" && payload ? payload : { value: payload };
        const inboxRes = await submitUsthadInboxPatchToFirestore({
          ownerUid: ownerForInbox,
          instId,
          usthadId: loggedInUsthad.id,
          usthadName: loggedInUsthad.name,
          pinOrDigest: activePin || loggedInUsthad.googleEmail || loggedInUsthad.id,
          patchType: mappedType,
          classKey: classKey || undefined,
          payload: {
            ...basePayload,
            _originalKind: kind,
            _classLevel: activeCohortRef.current?.classLevel || classKey || "",
            _division: activeCohortRef.current?.division || "All",
          },
        });
        if (inboxRes.ok) {
          if (outboxEntry) {
            removeUsthadOutboxItem(instId, loggedInUsthad.id, outboxDedupKey);
            syncOutboxState(loggedInUsthad.id);
          }
          setLastSyncErrorReason(null);
          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
          showToast("സദർ ഇൻബോക്സിലേക്ക് (Firestore Queue) വിജയകരമായി അയച്ചു!", "success");
          return "synced";
        }
        const qErr = inboxRes.error || "സദർ ഇൻബോക്സിലേക്ക് അയക്കാനായില്ല.";
        setLastSyncErrorReason(qErr);
        if (outboxEntry) {
          showToast(`${qErr} — മാറ്റങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു.`, "error");
          return "queued";
        }
        showToast(qErr, "error");
        return "error";
      }
      return "synced";
    } catch {
      const netMsg = "ക്ലൗഡിലേക്ക് ബന്ധപ്പെടാനായില്ല, ഇന്റർനെറ്റ് കണക്ഷൻ പരിശോധിക്കുക.";
      setLastSyncErrorReason(netMsg);
      if (outboxEntry) {
        showToast(`${netMsg} — മാറ്റങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു, ക്ലൗഡ് സിങ്ക് ബാക്കി.`, "error");
        return "queued";
      }
      showToast(netMsg, "error");
      return "error";
    } finally {
      setIsSavingPatch(false);
    }
  };

  const handleUpsertScopedStudents = async (upserted: Student[]) => {
    const sanitized = upserted.map((s) =>
      sanitizeStudentRecord(
        {
          ...s,
          classLevel: assignedClass,
          division: assignedDiv !== "All" ? assignedDiv : normalizeHubDivision(s.division),
        },
        { autoCalculateMeeladCategory: portalState?.madrasaProfile?.autoCalculateMeeladCategory ?? true }
      )
    );
    setPortalState((prev) =>
      prev
        ? {
            ...prev,
            students: mergeMasterStudents(prev.students || [], sanitized, []),
          }
        : prev
    );
    const syncRes = await sendSyncPatch("students_upsert", { students: sanitized }, assignedClass);
    if (syncRes === "synced") {
      showToast(`${sanitized.length} വിദ്യാർത്ഥി വിവരങ്ങൾ സദറിന്റെ ക്ലൗഡിലേക്ക് സിങ്ക് ചെയ്തു!`);
    }
  };

  const handleSaveClassMarks = async (): Promise<boolean> => {
    if (isClassSubmittedLocked) {
      showToast("ഈ ക്ലാസ് സദറിന് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു.", "error");
      return false;
    }
    const entries: StudentResultEntry[] = scopedStudents.map((st) => {
      const existingEntry = resultEntryByStudentId.get(st.id);
      const draft = marksDraftMap[st.id] || {
        subjectMarks: {},
        absentSubjects: [],
        daysPresent: existingEntry?.daysPresent,
        totalWorkingDays: existingEntry?.totalWorkingDays,
      };
      const subjectMarks: Record<string, number | null> = { ...draft.subjectMarks };
      classSubjects.forEach((sub) => {
        if (!(sub in subjectMarks)) subjectMarks[sub] = null;
      });
      const evalStats = calculateStudentOverallResult(
        subjectMarks,
        examSettings,
        undefined,
        draft.absentSubjects,
        assignedClass,
        activeExamTerm
      );
      return {
        ...(existingEntry || { status: "published" as const }),
        studentId: st.id,
        admissionNumber: st.admissionNumber || "",
        rollNo: st.rollNo ?? st.rollNumber ?? "",
        name: st.name,
        classLevel: assignedClass,
        division: normalizeHubDivision(st.division),
        gender: st.gender,
        dob: st.dob || "",
        fatherName: st.fatherName || "",
        phone: st.phone || "",
        aadhaar: st.aadhaar || "",
        customPin: st.customPin,
        accessPin:
          st.accessPin ||
          getEffectiveStudentPinInfo(st, examSettings.studentPinSource || "dob").pinValue,
        subjectMarks,
        subjectSubMarks:
          draft.subjectSubMarks && Object.keys(draft.subjectSubMarks).length > 0
            ? draft.subjectSubMarks
            : existingEntry?.subjectSubMarks,
        subjectComponentMarks:
          draft.subjectComponentMarks && Object.keys(draft.subjectComponentMarks).length > 0
            ? draft.subjectComponentMarks
            : existingEntry?.subjectComponentMarks,
        absentSubjects: draft.absentSubjects,
        daysPresent: draft.daysPresent ?? existingEntry?.daysPresent,
        totalWorkingDays: draft.totalWorkingDays ?? existingEntry?.totalWorkingDays,
        totalMarks: evalStats.totalMarks,
        maxTotalMarks: evalStats.maxTotalMarks,
        percentage: evalStats.percentage,
        overallResult: evalStats.overallResult,
        failedSubjects: evalStats.failedSubjects,
        grade: evalStats.gradeMalayalam,
        status: existingEntry?.status || "published",
        withheldReason: existingEntry?.withheldReason,
        updatedAt: new Date().toISOString(),
      };
    });

    setPortalState((prev) => {
      if (!prev) return prev;
      const currentByTerm = { ...(prev.resultsByTerm || {}) };
      const existingTermBucket = currentByTerm[activeExamTerm];
      const existingClassList =
        existingTermBucket?.classes?.[assignedClass] ||
        (activeExamTerm === sadarActiveTerm ? prev.resultsClasses?.[assignedClass] : undefined) ||
        [];
      const incomingIds = new Set(entries.map((e) => e.studentId));
      const mergedEntries = [
        ...existingClassList.filter((e) => !incomingIds.has(e.studentId)),
        ...entries,
      ];
      currentByTerm[activeExamTerm] = {
        examTitle: existingTermBucket?.examTitle || prev.examTitle,
        classes: {
          ...(existingTermBucket?.classes || {}),
          [assignedClass]: mergedEntries,
        },
        classSubmissions: {
          ...(existingTermBucket?.classSubmissions || {}),
          ...(prev.classSubmissions || {}),
        },
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        resultsClasses: activeExamTerm === sadarActiveTerm
          ? {
              ...(prev.resultsClasses || {}),
              [assignedClass]: mergedEntries,
            }
          : prev.resultsClasses,
        resultsByTerm: currentByTerm,
      };
    });

    const syncRes = await sendSyncPatch(
      "result_class_save",
      { term: activeExamTerm, division: assignedDiv, entries },
      assignedClass
    );
    if (syncRes === "synced") {
      setHasUnsavedMarks(false);
      showToast(`${activeCohortFull} (${getExamTermLabelMlLocal(activeExamTerm)}) മാർക്കുകൾ ക്ലൗഡിൽ സേവ് ചെയ്തു!`);
      return true;
    }
    if (syncRes === "queued") {
      setHasUnsavedMarks(false);
    }
    return false;
  };

  const handleToggleStudentWithheld = async (
    student: Student,
    withhold: boolean,
    reason?: string
  ) => {
    if (!canManageWithheld) {
      showToast("വിത്ത്ഹെൽഡ് നിയന്ത്രിക്കാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.", "error");
      return;
    }
    const cleanReason = withhold
      ? (reason?.trim() || "ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)")
      : undefined;

    const syncRes = await sendSyncPatch(
      "result_withhold_update",
      {
        term: activeExamTerm,
        updates: [
          {
            studentId: student.id,
            status: withhold ? "withheld" : "published",
            withheldReason: cleanReason,
          },
        ],
      },
      assignedClass
    );
    if (syncRes === "error") return;

    setPortalState((prev) => {
      if (!prev) return prev;
      const termBucket = prev.resultsByTerm?.[activeExamTerm];
      const baseList = termBucket?.classes?.[assignedClass] ||
        (activeExamTerm === sadarActiveTerm ? prev.resultsClasses?.[assignedClass] : undefined) || [];
      const existingCls = [...baseList];
      const idx = existingCls.findIndex((e) => e.studentId === student.id);
      if (idx !== -1) {
        existingCls[idx] = {
          ...existingCls[idx],
          status: withhold ? "withheld" : "published",
          withheldReason: cleanReason,
          updatedAt: new Date().toISOString(),
        };
      } else {
        existingCls.push({
          studentId: student.id,
          admissionNumber: student.admissionNumber || "",
          rollNo: student.rollNo ?? student.rollNumber ?? "",
          name: student.name,
          classLevel: assignedClass,
          division: normalizeHubDivision(student.division),
          gender: student.gender,
          dob: student.dob || "",
          subjectMarks: marksDraftMap[student.id]?.subjectMarks || {},
          absentSubjects: marksDraftMap[student.id]?.absentSubjects || [],
          status: withhold ? "withheld" : "published",
          withheldReason: cleanReason,
          updatedAt: new Date().toISOString(),
        });
      }
      const nextByTerm = { ...(prev.resultsByTerm || {}) };
      nextByTerm[activeExamTerm] = {
        examTitle: termBucket?.examTitle || prev.examTitle,
        classes: { ...(termBucket?.classes || {}), [assignedClass]: existingCls },
        classSubmissions: termBucket?.classSubmissions || {},
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        resultsClasses: activeExamTerm === sadarActiveTerm
          ? {
              ...(prev.resultsClasses || {}),
              [assignedClass]: existingCls,
            }
          : prev.resultsClasses,
        resultsByTerm: nextByTerm,
      };
    });

    setWithholdTargetStudent(null);
    if (syncRes === "synced") {
      showToast(
        withhold
          ? `${student.name}-ന്റെ ഫലം വിത്ത്ഹെൽഡ് ചെയ്തു.`
          : `${student.name}-ന്റെ ഫലം റിലീസ് ചെയ്തു (Published)!`
      );
    }
  };

  const handleRecordClassFeePayments = async (
    paymentsInput: FeePaymentRecord | FeePaymentRecord[],
    autoReleaseWithheld: boolean,
    refundRecord?: FeeRefundRecord
  ): Promise<boolean | "queued"> => {
    const paymentList = Array.isArray(paymentsInput) ? paymentsInput : [paymentsInput];
    if (paymentList.length === 0) return false;
    const syncRes = await sendSyncPatch(
      "fee_payment_record",
      {
        payment: paymentList[0],
        payments: paymentList,
        refundRecord,
        autoReleaseWithheld,
      },
      assignedClass
    );
    if (syncRes === "error") return false;

    const targetStudentId = paymentList[0].studentId;
    const totalPaidBatch = paymentList.reduce((sum, p) => sum + (Number(p.paidAmount) || 0), 0);

    setPortalState((prev) => {
      if (!prev) return prev;
      const nextPayments = [...paymentList, ...(prev.feePayments || [])];
      const nextRefunds = refundRecord
        ? [refundRecord, ...(prev.feeRefunds || [])]
        : prev.feeRefunds || [];
      let nextResultsClasses = prev.resultsClasses || {};
      if (autoReleaseWithheld) {
        const clsList = nextResultsClasses[assignedClass] || [];
        nextResultsClasses = {
          ...nextResultsClasses,
          [assignedClass]: clsList.map((e) =>
            e.studentId === targetStudentId && e.status === "withheld"
              ? { ...e, status: "published" as const, withheldReason: undefined, updatedAt: new Date().toISOString() }
              : e
          ),
        };
      }
      return {
        ...prev,
        feePayments: nextPayments,
        feeRefunds: nextRefunds,
        resultsClasses: nextResultsClasses,
      };
    });

    if (syncRes === "synced") {
      showToast(
        autoReleaseWithheld
          ? `₹${totalPaidBatch} സ്വീകരിച്ചു · പരീക്ഷാ വിത്ത്ഹെൽഡ് ഓട്ടോമാറ്റിക്കായി റിലീസ് ചെയ്തു!`
          : `${paymentList[0].studentName}-ന്റെ ₹${totalPaidBatch} രസീത് (${paymentList[0].receiptNo}) സേവ് ചെയ്തു!`
      );
      return true;
    }
    return "queued";
  };

  const handleRecordRefundReturn = async (
    refundId: string,
    event: FeeRefundEvent
  ): Promise<boolean | "queued"> => {
    const syncRes = await sendSyncPatch(
      "fee_refund_return",
      { refundId, event },
      assignedClass
    );
    if (syncRes === "error") return false;
    setPortalState((prev) => {
      if (!prev) return prev;
      const nextRefunds = (prev.feeRefunds || []).map((rf) => {
        if (rf.id !== refundId) return rf;
        const nextEvents = [...(rf.events || []), event];
        const totalReturned = Math.min(
          rf.changeOwed,
          nextEvents.reduce((s, ev) => s + (Number(ev.amount) || 0), 0)
        );
        const status: FeeRefundRecord["status"] =
          totalReturned >= rf.changeOwed
            ? "returned"
            : totalReturned > 0
            ? "partial"
            : "pending";
        return { ...rf, events: nextEvents, changeReturned: totalReturned, status };
      });
      return { ...prev, feeRefunds: nextRefunds };
    });
    if (syncRes === "synced") {
      showToast(`₹${event.amount} ബാക്കി തുക തിരിച്ചു നൽകിയതായി രേഖപ്പെടുത്തി!`);
      return true;
    }
    return "queued";
  };

  const handleUpdateClassFeePayment = async (updatedPayment: FeePaymentRecord): Promise<boolean | "queued"> => {
    const syncRes = await sendSyncPatch(
      "fee_payment_update",
      { payment: updatedPayment },
      assignedClass
    );
    if (syncRes === "error") return false;
    setPortalState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        feePayments: (prev.feePayments || []).map((p) =>
          p.id === updatedPayment.id ? updatedPayment : p
        ),
      };
    });
    if (syncRes === "synced") {
      showToast(`രസീത് ${updatedPayment.receiptNo} പുതുക്കി!`);
      return true;
    }
    return "queued";
  };

  const handleDeleteClassFeePayment = async (paymentId: string): Promise<boolean | "queued"> => {
    const syncRes = await sendSyncPatch(
      "fee_payment_delete",
      { paymentId },
      assignedClass
    );
    if (syncRes === "error") return false;
    setPortalState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        feePayments: (prev.feePayments || []).filter((p) => p.id !== paymentId),
      };
    });
    if (syncRes === "synced") {
      showToast("ഫീസ് രസീത് ലെഡ്ജറിൽ നിന്ന് നീക്കം ചെയ്തു!");
      return true;
    }
    return "queued";
  };

  const handleUpsertClassFeeRule = async (rule: FeeRule): Promise<boolean | "queued"> => {
    if (!canCreateFees) {
      showToast("പുതിയ ഫീസ് ഇനം ചേർക്കാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.", "error");
      return false;
    }
    const scopedRule: FeeRule = {
      ...rule,
      createdByUsthadId: loggedInUsthad?.id,
      createdByName: loggedInUsthad?.name,
      applicableClasses:
        Array.isArray(rule.applicableClasses) && rule.applicableClasses.length > 0
          ? rule.applicableClasses
          : [assignedClass],
    };
    const syncRes = await sendSyncPatch(
      "fee_rule_upsert",
      { rule: scopedRule },
      assignedClass
    );
    if (syncRes === "error") return false;
    setPortalState((prev) => {
      if (!prev) return prev;
      const baseRules =
        Array.isArray(prev.feeRules) && prev.feeRules.length > 0
          ? [...prev.feeRules]
          : [...DEFAULT_FEE_RULES];
      const idx = baseRules.findIndex((r) => r.id === scopedRule.id);
      if (idx !== -1) baseRules[idx] = scopedRule;
      else baseRules.push(scopedRule);
      return {
        ...prev,
        feeRules: baseRules,
      };
    });
    if (syncRes === "synced") {
      showToast(`"${scopedRule.title}" ഫീസ് ഇനം സേവ് ചെയ്തു!`);
      return true;
    }
    return "queued";
  };

  const handleDeleteClassFeeRule = async (ruleId: string): Promise<boolean | "queued"> => {
    if (!canCreateFees) {
      showToast("ഫീസ് ഇനം നീക്കം ചെയ്യാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.", "error");
      return false;
    }
    const syncRes = await sendSyncPatch(
      "fee_rule_delete",
      { ruleId, cascadePayments: true },
      assignedClass
    );
    if (syncRes === "error") return false;
    setPortalState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        feeRules: (prev.feeRules || []).filter((r) => r.id !== ruleId),
        feePayments: (prev.feePayments || []).filter((p) => p.feeRuleId !== ruleId),
      };
    });
    if (syncRes === "synced") {
      showToast("ഫീസ് ഇനവും ബന്ധപ്പെട്ട രസീതുകളും നീക്കം ചെയ്തു!");
      return true;
    }
    return "queued";
  };

  const handleSaveClassTarbiyah = async () => {
    if (isSelectedTarbiyahDatePublishLocked) {
      showToast("ഈ തീയതിയിലെ റിസൾട്ട് സദർ പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുകയാണ്.", "error");
      return false;
    }
    if (isPastTarbiyahDate && !isSelectedTarbiyahDateBackdatedAllowed) {
      showToast("തിരഞ്ഞെടുത്ത പഴയ തീയതിയിൽ എൻട്രി അനുവദിച്ചിട്ടില്ല.", "error");
      return false;
    }
    if (isTarbiyahTeacherLocked) {
      showToast("അധ്യാപക തർബിയ്യത്ത് എൻട്രി നിലവിൽ ലോക്ക് ചെയ്തിരിക്കുകയാണ്.", "error");
      return false;
    }
    const maxTeacherPts = teacherQuestions.reduce((acc, q) => acc + computeTarbiyahQuestionMaxPoints(q), 0);
    const recordsPatch: Record<string, StudentTarbiyahRecord> = {};
    const existingRecs = activeTarbiyahCycle?.records?.[assignedClass] || {};
    const targetCycleId = activeTarbiyahCycle?.id;
    const nowIso = new Date().toISOString();

    scopedStudents.forEach((st) => {
      const prev: StudentTarbiyahRecord = existingRecs[st.id] || ({} as StudentTarbiyahRecord);
      const tScores: Record<string, number> = tarbiyahDraftMap[st.id] || {};
      const tBonusFlags: Record<string, boolean> = tarbiyahBonusDraftMap[st.id] || {};
      const hasDraftChange = Boolean(tarbiyahDraftMap[st.id] || tarbiyahBonusDraftMap[st.id]);

      const merged = mergeSidePeriodSubmission({
        questions: allTarbiyahQuestions,
        existingRec: prev,
        side: "teacher",
        periodBaseScores: tScores,
        periodBonusChecked: tBonusFlags,
        periodChecklistSelections: tarbiyahChecklistDraftMap[st.id],
        periodNamazDetails: tarbiyahNamazDraftMap[st.id],
        studentMeta: {
          studentId: st.id,
          studentName: st.name || "",
          classLevel: assignedClass,
          division: normalizeHubDivision(st.division),
          rollNo: String(st.rollNo ?? st.rollNumber ?? ""),
          admissionNumber: String(st.admissionNumber || ""),
        },
        evaluatorName: loggedInUsthad?.name || portalState?.usthadName || "ഉസ്താദ്",
        nowIso,
        nowMs: tarbiyahEvalNowMs,
        cycle: activeTarbiyahCycle,
        skippedDates: activeTarbiyahCycle?.cadenceSchedules?.daily?.skippedDates,
        skippedWeeks: activeTarbiyahCycle?.cadenceSchedules?.weekly?.skippedWeeks,
      });

      const hasAnyTeacherScore =
        merged.totalTeacherPoints > 0 ||
        teacherQuestions.some(
          (q) =>
            (typeof tScores[q.id] === "number" && !Number.isNaN(tScores[q.id])) ||
            (typeof prev.teacherScores?.[q.id] === "number" && !Number.isNaN(prev.teacherScores[q.id]))
        );

      recordsPatch[st.id] = {
        ...prev,
        ...merged,
        studentId: st.id,
        studentName: st.name,
        classLevel: assignedClass,
        division: normalizeHubDivision(st.division),
        rollNo: String(st.rollNo ?? st.rollNumber ?? ""),
        admissionNumber: String(st.admissionNumber || ""),
        dob: st.dob || "",
        aadhaar: st.aadhaar || "",
        customPin: st.customPin,
        accessPin: st.accessPin,
        parentPhone: st.phone || "",
        parentScores: prev.parentScores || {},
        parentBonusScores: prev.parentBonusScores,
        parentVerified: Boolean(prev.parentVerified),
        teacherEvaluatedAt: hasAnyTeacherScore
          ? hasDraftChange
            ? nowIso
            : prev.teacherEvaluatedAt || nowIso
          : prev.teacherEvaluatedAt,
        teacherEvaluatorName: hasAnyTeacherScore
          ? hasDraftChange
            ? loggedInUsthad?.name
            : prev.teacherEvaluatorName || loggedInUsthad?.name
          : prev.teacherEvaluatorName,
        maxTeacherPoints: Math.max(maxTeacherPts, merged.maxTeacherPoints || 0),
      };
    });

    setPortalState((prev) => {
      if (!prev) return prev;
      const nextPrimary =
        !targetCycleId || prev.tarbiyahCycle?.id === targetCycleId
          ? {
              ...(prev.tarbiyahCycle || { id: targetCycleId || "tarbiyah_local", records: {} }),
              records: {
                ...(prev.tarbiyahCycle?.records || {}),
                [assignedClass]: {
                  ...(prev.tarbiyahCycle?.records?.[assignedClass] || {}),
                  ...recordsPatch,
                },
              },
            }
          : prev.tarbiyahCycle;
      const nextList = Array.isArray(prev.tarbiyahCyclesList)
        ? prev.tarbiyahCyclesList.map((c: any) =>
            c?.id === targetCycleId
              ? {
                  ...c,
                  records: {
                    ...(c.records || {}),
                    [assignedClass]: {
                      ...(c.records?.[assignedClass] || {}),
                      ...recordsPatch,
                    },
                  },
                }
              : c
          )
        : prev.tarbiyahCyclesList;
      return {
        ...prev,
        tarbiyahCycle: nextPrimary,
        tarbiyahCyclesList: nextList,
      };
    });

    const syncRes = await sendSyncPatch(
      "tarbiyah_class_save",
      {
        cycleId: targetCycleId,
        division: assignedDiv,
        records: recordsPatch,
        ...(isPastTarbiyahDate ? { targetPeriodYmd: selectedTarbiyahDateYmd } : {}),
      },
      assignedClass
    );
    if (syncRes === "synced") {
      setHasUnsavedTarbiyah(false);
      showToast(`${activeCohortFull} തർബിയ്യത്ത് വിവരങ്ങൾ ക്ലൗഡിലേക്ക് സിങ്ക് ചെയ്തു!`);
      return true;
    }
    if (syncRes === "queued") {
      setHasUnsavedTarbiyah(false);
    }
    return false;
  };

  const handleSaveClassWorkingDays = async () => {
    if (!canEditWorkingDays) {
      showToast("പ്രവർത്തി ദിനങ്ങൾ മാറ്റാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.", "error");
      return;
    }
    if (isClassSubmittedLocked) {
      showToast("ക്ലാസ് സബ്മിറ്റ് ലോക്ക് ചെയ്തതിനാൽ തിരുത്താൻ സാധിക്കില്ല.", "error");
      return;
    }
    const parsedDays = Math.min(365, Math.max(1, parseInt(workingDaysDraft, 10) || 0));
    if (!parsedDays) {
      showToast("സാധുവായ പ്രവർത്തി ദിനങ്ങൾ നൽകുക.", "error");
      return;
    }
    const syncRes = await sendSyncPatch(
      "working_days_update",
      { term: activeExamTerm, totalWorkingDays: parsedDays, division: assignedDiv },
      assignedClass
    );
    if (syncRes === "error") return;

    setPortalState((prev) => {
      if (!prev) return prev;
      const nextSettings: ExamResultSettings = {
        ...(prev.examSettings || DEFAULT_EXAM_SETTINGS),
        classWorkingDays: {
          ...(prev.examSettings?.classWorkingDays || {}),
          [assignedClass]: parsedDays,
        },
      };
      const termBucket = prev.resultsByTerm?.[activeExamTerm];
      const baseList = termBucket?.classes?.[assignedClass] ||
        (activeExamTerm === sadarActiveTerm ? prev.resultsClasses?.[assignedClass] : undefined) || [];
      const clsEntries = baseList.map((e) => {
        if (assignedDiv !== "All" && normalizeHubDivision(e.division) !== assignedDiv) {
          return e;
        }
        return {
          ...e,
          totalWorkingDays: parsedDays,
          attendance:
            typeof e.daysPresent === "number"
              ? `${e.daysPresent}/${parsedDays}`
              : e.attendance,
          updatedAt: new Date().toISOString(),
        };
      });
      const nextByTerm = { ...(prev.resultsByTerm || {}) };
      nextByTerm[activeExamTerm] = {
        examTitle: termBucket?.examTitle || prev.examTitle,
        classes: { ...(termBucket?.classes || {}), [assignedClass]: clsEntries },
        classSubmissions: termBucket?.classSubmissions || {},
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        examSettings: nextSettings,
        resultsClasses: activeExamTerm === sadarActiveTerm
          ? {
              ...(prev.resultsClasses || {}),
              [assignedClass]: clsEntries,
            }
          : prev.resultsClasses,
        resultsByTerm: nextByTerm,
      };
    });

    setMarksDraftMap((prev) => {
      const next = { ...prev };
      scopedStudents.forEach((st) => {
        const curr = next[st.id] || { subjectMarks: {}, absentSubjects: [] };
        next[st.id] = { ...curr, totalWorkingDays: parsedDays };
      });
      return next;
    });

    if (syncRes === "synced") {
      showToast(`${activeCohortFull} പ്രവർത്തി ദിനങ്ങൾ ${parsedDays} ആയി പുതുക്കി!`);
    }
  };

  const openTermTransferModal = (src?: ExamTermType, tgt?: ExamTermType) => {
    const s = src || activeExamTerm;
    const t = tgt && tgt !== s ? tgt : sadarActiveTerm !== s ? sadarActiveTerm : s === "quarterly" ? "half_yearly" : "quarterly";
    setTransferSourceTerm(s);
    setTransferTargetTerm(t);
    setTransferMode("move");
    setIsTermTransferModalOpen(true);
  };

  const handleConfirmTermTransfer = async () => {
    if (!loggedInUsthad) return;
    if (transferSourceTerm === transferTargetTerm) {
      showToast("വ്യത്യസ്തമായ സോഴ്‌സും ടാർഗെറ്റ് ടേമും തിരഞ്ഞെടുക്കുക.", "error");
      return;
    }
    if (hasUnsavedMarksRef.current) {
      const savedOk = await handleSaveClassMarks();
      if (!savedOk) return;
    }

    const syncRes = await sendSyncPatch(
      "result_term_transfer",
      {
        term: transferTargetTerm,
        sourceTerm: transferSourceTerm,
        targetTerm: transferTargetTerm,
        mode: transferMode,
        division: assignedDiv,
      },
      assignedClass
    );
    if (syncRes !== "synced") return;

    const nowIso = new Date().toISOString();
    let migratedDraftEntries: StudentResultEntry[] = [];
    setPortalState((prev) => {
      if (!prev) return prev;
      const curByTerm = { ...(prev.resultsByTerm || {}) };
      const srcSnap = curByTerm[transferSourceTerm] || {
        examTitle: prev.examTitle,
        classes: transferSourceTerm === sadarActiveTerm ? { ...(prev.resultsClasses || {}) } : {},
        classSubmissions: {},
      };
      const tgtSnap = curByTerm[transferTargetTerm] || {
        examTitle: prev.examTitle,
        classes: transferTargetTerm === sadarActiveTerm ? { ...(prev.resultsClasses || {}) } : {},
        classSubmissions: {},
      };
      const rawSrc = Array.isArray(srcSnap.classes?.[assignedClass]) ? [...srcSnap.classes[assignedClass]] : [];
      const scopedSrc =
        assignedDiv === "All"
          ? rawSrc
          : rawSrc.filter((e) => normalizeHubDivision(e.division) === assignedDiv);
      const tgtExisting = Array.isArray(tgtSnap.classes?.[assignedClass]) ? [...tgtSnap.classes[assignedClass]] : [];
      const tgtMap = new Map<string, StudentResultEntry>(tgtExisting.map((e) => [e.studentId, e]));
      scopedSrc.forEach((e) => {
        const cloned = { ...e, updatedAt: nowIso };
        tgtMap.set(e.studentId, cloned);
      });
      const fullTargetClass = Array.from(tgtMap.values());
      migratedDraftEntries =
        assignedDiv === "All"
          ? fullTargetClass
          : fullTargetClass.filter((e) => normalizeHubDivision(e.division) === assignedDiv);
      curByTerm[transferTargetTerm] = {
        ...tgtSnap,
        classes: { ...(tgtSnap.classes || {}), [assignedClass]: fullTargetClass },
        updatedAt: nowIso,
      };
      let nextSrcArr = rawSrc;
      if (transferMode === "move") {
        const movedIds = new Set(scopedSrc.map((e) => e.studentId));
        nextSrcArr = rawSrc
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
        curByTerm[transferSourceTerm] = {
          ...srcSnap,
          classes: { ...(srcSnap.classes || {}), [assignedClass]: nextSrcArr },
          updatedAt: nowIso,
        };
      }
      return {
        ...prev,
        resultsClasses:
          sadarActiveTerm === transferTargetTerm
            ? { ...(prev.resultsClasses || {}), [assignedClass]: fullTargetClass }
            : sadarActiveTerm === transferSourceTerm && transferMode === "move"
            ? { ...(prev.resultsClasses || {}), [assignedClass]: nextSrcArr }
            : prev.resultsClasses,
        resultsByTerm: curByTerm,
      };
    });

    selectedExamTermRef.current = transferTargetTerm;
    setSelectedExamTerm(transferTargetTerm);
    const nextMarks: Record<string, any> = {};
    migratedDraftEntries.forEach((entry) => {
      nextMarks[entry.studentId] = {
        subjectMarks: { ...(entry.subjectMarks || {}) },
        subjectSubMarks: entry.subjectSubMarks ? { ...entry.subjectSubMarks } : {},
        subjectComponentMarks: entry.subjectComponentMarks ? { ...entry.subjectComponentMarks } : {},
        absentSubjects: Array.isArray(entry.absentSubjects) ? [...entry.absentSubjects] : [],
        daysPresent: entry.daysPresent,
        totalWorkingDays: entry.totalWorkingDays,
      };
    });
    setMarksDraftMap(nextMarks);
    setHasUnsavedMarks(false);
    setIsTermTransferModalOpen(false);
    showToast(
      `✓ ${activeCohortFull} മാർക്കുകൾ ${getExamTermLabelMlLocal(transferSourceTerm)}-ൽ നിന്ന് ${getExamTermLabelMlLocal(transferTargetTerm)}-ലേക്ക് ${transferMode === "move" ? "മാറ്റി" : "കോപ്പി ചെയ്തു"}!`
    );
  };

  const handleConfirmSubmitAndLock = async () => {
    if (isClassSubmittedLocked || !loggedInUsthad) return;
    if (hasUnsavedMarksRef.current) {
      const savedMarks = await handleSaveClassMarks();
      if (!savedMarks) return;
    }
    if (hasUnsavedTarbiyahRef.current) {
      const savedTar = await handleSaveClassTarbiyah();
      if (!savedTar) return;
    }
    const cleanNote = submitLockNote.trim() || undefined;
    const syncRes = await sendSyncPatch(
      "class_submit_lock",
      { term: activeExamTerm, status: "submitted_locked", note: cleanNote },
      assignedClass
    );
    if (syncRes === "error") return;

    const nowIso = new Date().toISOString();
    setPortalState((prev) => {
      if (!prev) return prev;
      const lockObj: ClassSubmissionLock = {
        classLevel: assignedClass,
        status: "submitted_locked",
        submittedAt: nowIso,
        submittedBy: loggedInUsthad.name,
        note: cleanNote,
      };
      const currentByTerm = { ...(prev.resultsByTerm || {}) };
      const existingTermClasses = currentByTerm[activeExamTerm]?.classes?.[assignedClass] ||
        (activeExamTerm === sadarActiveTerm ? prev.resultsClasses?.[assignedClass] : undefined) || [];
      currentByTerm[activeExamTerm] = {
        examTitle: prev.examTitle,
        classes: {
          ...(currentByTerm[activeExamTerm]?.classes || {}),
          [assignedClass]: existingTermClasses,
        },
        classSubmissions: {
          ...(currentByTerm[activeExamTerm]?.classSubmissions || {}),
          [assignedClass]: lockObj,
        },
        updatedAt: nowIso,
      };
      return {
        ...prev,
        classSubmissions: activeExamTerm === sadarActiveTerm
          ? {
              ...(prev.classSubmissions || {}),
              [assignedClass]: lockObj,
            }
          : prev.classSubmissions,
        resultsByTerm: currentByTerm,
      };
    });
    setIsSubmitLockModalOpen(false);
    setSubmitLockNote("");
    if (syncRes === "synced") {
      showToast(`${activeCohortFull} (${getExamTermLabelMlLocal(activeExamTerm)}) പരിശോധന പൂർത്തിയാക്കി സദറിന് Submit & Lock ചെയ്തു!`);
    }
  };

  const handleParentWindowOverride = async (opts: {
    scope: "class" | "student" | "students";
    studentId?: string;
    studentIds?: string[];
    isOpen: boolean;
    extendedUntil?: string;
    targetPeriodKey?: string;
  }) => {
    const targetCycle = activeTarbiyahCycle || portalState?.tarbiyahCycle;
    if (!canUnlockParentEntry || targetCycle?.allowUsthadParentUnlock !== true) {
      showToast("പാരന്റ് എൻട്രി അൺലോക്ക് ചെയ്യാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.", "error");
      return;
    }
    if (
      opts.isOpen &&
      opts.targetPeriodKey &&
      isTarbiyahPeriodPublishLocked(targetCycle, assignedClass, opts.targetPeriodKey)
    ) {
      showToast("തിരഞ്ഞെടുത്ത തീയതിയിലെ റിസൾട്ട് സദർ പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുകയാണ്.", "error");
      return;
    }
    const targetStuIds: string[] = Array.isArray(opts.studentIds) && opts.studentIds.length > 0
      ? Array.from(new Set(opts.studentIds.map((x) => String(x)).filter(Boolean)))
      : opts.studentId
      ? [String(opts.studentId)]
      : [];

    const effectiveScope: "class" | "student" | "students" =
      opts.scope === "class" ? "class" : targetStuIds.length > 1 ? "students" : "student";

    const syncRes = await sendSyncPatch(
      "parent_window_override",
      {
        cycleId: targetCycle?.id,
        scope: effectiveScope,
        action: opts.isOpen ? "unlock" : "revoke",
        studentId: targetStuIds[0],
        ...(targetStuIds.length > 0 ? { studentIds: targetStuIds } : {}),
        isOpen: opts.isOpen,
        extendedUntil: opts.extendedUntil,
        targetPeriodKey: opts.targetPeriodKey,
      },
      assignedClass
    );
    if (syncRes === "error") return;

    const nowIso = new Date().toISOString();
    const applyOverrideToCycle = (prevCycle: any) => {
      if (effectiveScope === "class") {
        const nextClsOverrides = { ...(prevCycle.classParentOverrides || {}) };
        if (opts.isOpen) {
          nextClsOverrides[assignedClass] = {
            isOpen: true,
            extendedUntil: opts.extendedUntil,
            unlockedAt: nowIso,
            unlockedByName: loggedInUsthad?.name || "ക്ലാസ് ഉസ്താദ്",
            ...(opts.targetPeriodKey ? { targetPeriodKey: opts.targetPeriodKey } : {}),
          };
        } else {
          delete nextClsOverrides[assignedClass];
        }
        return { ...prevCycle, classParentOverrides: nextClsOverrides };
      }
      if (targetStuIds.length > 0) {
        const nextStuOverrides = { ...(prevCycle.unlockedParentStudentIds || {}) };
        targetStuIds.forEach((sid) => {
          if (opts.isOpen) {
            nextStuOverrides[sid] = {
              unlockedAt: nowIso,
              unlockedUntil: opts.extendedUntil,
              unlockedById: loggedInUsthad?.id,
              unlockedByName: loggedInUsthad?.name || "ക്ലാസ് ഉസ്താദ്",
              targetPeriodKey: opts.targetPeriodKey,
            };
          } else {
            delete nextStuOverrides[sid];
          }
        });
        return { ...prevCycle, unlockedParentStudentIds: nextStuOverrides };
      }
      return prevCycle;
    };

    setPortalState((prev) => {
      if (!prev) return prev;
      const fallbackBase = prev.tarbiyahCycle || {
        id: targetCycle?.id || "tarbiyah_local",
        madrasaId: prev.madrasaProfile?.madrasaRegNo || "",
        madrasaName: prev.madrasaProfile?.madrasaName || "മദ്റസ",
        title: "തർബിയ്യത്ത് മൂല്യനിർണ്ണയം",
        academicYear: prev.madrasaProfile?.academicYear || "2025-2026",
        frequency: "monthly" as const,
        startDate: nowIso.slice(0, 10),
        endDate: nowIso.slice(0, 10),
        teacherDeadline: nowIso.slice(0, 10),
        parentDeadline: nowIso.slice(0, 10),
        isParentWindowOpen: true,
        isTeacherWindowOpen: true,
        isPublishedBySadar: false,
        questions: DEFAULT_TARBIYAH_QUESTIONS,
        records: {},
        updatedAt: nowIso,
      };
      const nextPrimary =
        !targetCycle?.id || fallbackBase.id === targetCycle.id
          ? applyOverrideToCycle(fallbackBase)
          : fallbackBase;
      const nextList = Array.isArray(prev.tarbiyahCyclesList)
        ? prev.tarbiyahCyclesList.map((c: any) => (c?.id === targetCycle?.id ? applyOverrideToCycle(c) : c))
        : prev.tarbiyahCyclesList;
      return {
        ...prev,
        tarbiyahCycle: nextPrimary,
        tarbiyahCyclesList: nextList,
      };
    });

    if (effectiveScope === "class") {
      setIsUnlockParentClassModalOpen(false);
      if (syncRes === "synced") {
        showToast(
          opts.isOpen
            ? `${assignedClass} ക്ലാസ്സിലെ മുഴുവൻ കുട്ടികൾക്കും ${opts.extendedUntil || ""} വരെ പാരന്റ് എൻട്രി തുറന്നു!`
            : `${activeCohortFull} അൺലോക്ക് ഒഴിവാക്കി.`
        );
      }
    } else {
      setSelectedUnlockStudentIds([]);
      if (syncRes === "synced") {
        showToast(
          opts.isOpen
            ? `${targetStuIds.length > 1 ? `${targetStuIds.length} കുട്ടികളുടെ` : "തിരഞ്ഞെടുത്ത കുട്ടിയുടെ"} രക്ഷിതാക്കൾക്ക് എൻട്രി തുറന്നു!`
            : `പാരന്റ് എൻട്രി അൺലോക്ക് ഒഴിവാക്കി.`
        );
      }
    }
  };

  const performCohortSwitch = (nextCohort: UsthadCohortAssignment) => {
    const normalizedNext: UsthadCohortAssignment = {
      classLevel: normalizeHubClass(nextCohort.classLevel),
      division: normalizeUsthadDivisionScope(nextCohort.division),
    };
    activeCohortRef.current = normalizedNext;
    setActiveCohort(normalizedNext);
    try {
      localStorage.setItem(`usthad_portal_active_cohort_${instId}`, JSON.stringify(normalizedNext));
    } catch {}
    setSearchQuery("");
    setFilterMissingPasswordOnly(false);
    setHasUnsavedMarks(false);
    setHasUnsavedTarbiyah(false);
    if (portalState && loggedInUsthad) {
      applyScopedStateToDrafts(portalState, loggedInUsthad, true, normalizedNext);
    }
    setPendingSwitchCohort(null);
    setIsClassSwitchModalOpen(false);
    setIsSelectingInitialClass(false);
    showToast(`${formatCohortFullLabel(normalizedNext)} തിരഞ്ഞെടുത്തു!`);
  };

  const requestCohortSwitch = (nextCohort: UsthadCohortAssignment) => {
    const normCls = normalizeHubClass(nextCohort.classLevel);
    const normDiv = normalizeUsthadDivisionScope(nextCohort.division);
    if (normCls === assignedClass && normDiv === assignedDiv) {
      setIsClassSwitchModalOpen(false);
      return;
    }
    const isDirty =
      (hasUnsavedMarks && !isClassSubmittedLocked) ||
      (hasUnsavedTarbiyah && !isTarbiyahTeacherLocked);
    if (isDirty) {
      setPendingSwitchCohort({ classLevel: normCls, division: normDiv });
      setIsClassSwitchModalOpen(true);
    } else {
      performCohortSwitch({ classLevel: normCls, division: normDiv });
    }
  };

  // =========================================================================
  // VIEW 1: DEDICATED MOBILE-NATIVE PIN LOGIN SCREEN (PRE-LOGIN)
  // =========================================================================
  if (!loggedInUsthad) {
    const usthadOptions = publicMeta?.usthadList || [];
    const selectedMeta = usthadOptions.find((u) => u.id === selectedUsthadId);
    const activeLockedInfo =
      lockedUsthadInfo ||
      (selectedMeta?.isPinLocked
        ? {
            usthadId: selectedMeta.id,
            usthadName: selectedMeta.name,
            classLevel: selectedMeta.classLevel,
            division: selectedMeta.division,
            lockedAt: selectedMeta.pinLockedAt || null,
            sadarWhatsapp: publicMeta?.sadarWhatsapp || "",
          }
        : null);

    const buildUnlockWhatsAppUrl = () => {
      if (!activeLockedInfo) return "#";
      const baseUrl =
        typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
      const targetId = activeLockedInfo.usthadId || selectedUsthadId || "";
      const unlockUrl = targetId
        ? `${baseUrl}?view=hub&unlockUsthad=${encodeURIComponent(targetId)}`
        : `${baseUrl}?view=hub`;
      const madrasaTitle = publicMeta?.madrasaName || "മദ്റസ";
      const assignedSummary = selectedMeta
        ? formatUsthadAssignmentsSummary(selectedMeta)
        : `${activeLockedInfo.classLevel}${activeLockedInfo.division && activeLockedInfo.division !== "All" ? ` (${activeLockedInfo.division})` : ""}`;
      const msg = [
        `അസ്സലാമു അലൈക്കും സദർ ഉസ്താദ്,`,
        ``,
        `${madrasaTitle} ഉസ്താദ് പോർട്ടലിൽ തുടർച്ചയായി തെറ്റായ PIN നൽകിയതിനാൽ അക്കൗണ്ട് സുരക്ഷയ്ക്കായി ലോക്ക് ആയിട്ടുണ്ട്.`,
        `ഉസ്താദ്: ${activeLockedInfo.usthadName}`,
        `ചുമതല: ${assignedSummary}`,
        ``,
        `ദയവായി അക്കൗണ്ട് അൺലോക്ക് ചെയ്ത് പുതിയ 6 അക്ക PIN അനുവദിക്കുക:`,
        unlockUrl,
      ].join("\n");
      const rawWa = String(activeLockedInfo.sadarWhatsapp || publicMeta?.sadarWhatsapp || "").replace(/\D/g, "");
      const waNum = rawWa.length === 10 ? `91${rawWa}` : rawWa;
      return waNum
        ? `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    };

    const isInputBlocked = cooldownRemainingSec > 0 || loginLoading;

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between px-4 py-5 sm:py-8">
        <div className="max-w-lg w-full mx-auto space-y-5">
          {isDemoMode && (
            <div className="flex justify-end">
              <span className="text-[11px] font-bold text-amber-800">
                ഡെമോ പ്രിവ്യൂ മോഡ്
              </span>
            </div>
          )}

          {/* Madrasa Header */}
          <div className="text-center space-y-1.5 pt-1">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-sm">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              {publicMeta?.madrasaName || "മദ്റസ ഉസ്താദ് പോർട്ടൽ"}
            </h1>
            <p className="text-xs text-slate-500">
              {publicMeta?.madrasaPlace ? `${publicMeta.madrasaPlace} · ` : ""}
              ഉസ്താദ് PIN ലോഗിൻ · തത്സമയ ക്ലൗഡ് സിങ്ക്
            </p>
          </div>

          {/* Interactive Demo Quick Access Card only when explicitly testing with ?demo=true */}
          {isExplicitDemoUrl && isDemoMode && fallbackUsthads.length > 0 && !metaLoading && (
            <div className="bg-white border border-emerald-200 rounded-3xl p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    ഉസ്താദ് പോർട്ടൽ ഡെമോ വേർഷൻ (?demo=true)
                  </h2>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    ഡെമോ പരീക്ഷണത്തിനായി മാത്രം നൽകിയിട്ടുള്ള സാമ്പിൾ അക്കൗണ്ടുകൾ. ലോഗിൻ ചെയ്യാൻ താഴെയുള്ള ഉസ്താദിനെ തിരഞ്ഞെടുക്കുക.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {fallbackUsthads.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedUsthadId(u.id);
                      if (u.isPinLocked) {
                        setLockedUsthadInfo({
                          usthadId: u.id,
                          usthadName: u.name,
                          classLevel: normalizeHubClass(u.classLevel),
                          division: u.division || "All",
                          sadarWhatsapp: publicMeta?.sadarWhatsapp || "",
                        });
                        return;
                      }
                      loginDemoUsthad(u);
                    }}
                    className="min-h-[46px] p-2.5 rounded-2xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition cursor-pointer flex flex-col justify-between"
                  >
                    <span className="text-xs font-extrabold text-slate-900 truncate block w-full">
                      {u.name}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 tabular-nums mt-0.5 truncate block w-full">
                      {formatUsthadAssignmentsSummary(u)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {metaLoading ? (
            <PortalLoadingSkeleton variant="usthad" label="ഉസ്താദ് പോർട്ടൽ വിവരങ്ങൾ തയ്യാറാക്കുന്നു..." />
          ) : metaError ? (
            <div className="bg-white border border-rose-200 rounded-3xl p-6 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-sm font-bold text-slate-800">{metaError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                വീണ്ടും ശ്രമിക്കുക
              </button>
            </div>
          ) : activeLockedInfo ? (
            /* LOCKED ACCOUNT SECURITY CARD WITH 1-TAP WHATSAPP SADAR UNLOCK REQUEST */
            <div className="bg-white border-2 border-rose-200 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-rose-700">
                    അക്കൗണ്ട് സുരക്ഷാ ലോക്ക്
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900 mt-0.5">
                    {activeLockedInfo.usthadName} · ലോക്ക് ചെയ്തു
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    തുടർച്ചയായി 5 തവണ തെറ്റായ PIN നൽകിയതിനാൽ ഈ ഉസ്താദ് അക്കൗണ്ട് സുരക്ഷയ്ക്കായി താൽക്കാലികമായി ലോക്ക് ചെയ്തിരിക്കുന്നു.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/80 text-xs text-rose-900 space-y-1">
                <p className="font-bold">
                  ചുമതല:{" "}
                  {selectedMeta
                    ? formatUsthadAssignmentsSummary(selectedMeta)
                    : `${activeLockedInfo.classLevel}${
                        activeLockedInfo.division && activeLockedInfo.division !== "All"
                          ? ` · ഡിവിഷൻ ${activeLockedInfo.division}`
                          : ""
                      }`}
                </p>
                <p className="text-[11px] text-rose-800">
                  സദർ ഉസ്താദിന് WhatsApp വഴി അപേക്ഷ അയച്ച് അക്കൗണ്ട് അൺലോക്ക് ചെയ്ത് പുതിയ 6 അക്ക PIN വാങ്ങുക.
                </p>
              </div>

              <div className="space-y-2.5">
                <a
                  href={buildUnlockWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[50px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition shadow-xs"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  <span>സദർ ഉസ്താദിനോട് WhatsApp വഴി അൺലോക്ക് അഭ്യർത്ഥിക്കുക</span>
                </a>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const baseUrl = `${window.location.origin}${window.location.pathname}`;
                      const targetId = activeLockedInfo.usthadId || selectedUsthadId || "";
                      const unlockUrl = targetId
                        ? `${baseUrl}?view=hub&unlockUsthad=${encodeURIComponent(targetId)}`
                        : `${baseUrl}?view=hub`;
                      try {
                        await navigator.clipboard.writeText(unlockUrl);
                        showToast("അൺലോക്ക് ലിങ്ക് കോപ്പി ചെയ്തു! സദർ ഉസ്താദിന് അയക്കാം.");
                      } catch {}
                    }}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-slate-500" />
                    <span>അൺലോക്ക് ലിങ്ക് കോപ്പി</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLockedUsthadInfo(null);
                      setSelectedUsthadId("");
                      setLoginError("");
                      setPinInput("");
                    }}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-500" />
                    <span>മറ്റൊരു ഉസ്താദ് ലോഗിൻ</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handlePinSubmit}
              className="bg-white border border-slate-200 rounded-3xl p-5 space-y-5 shadow-xs"
            >
              {/* Dual-Mode Indicator & Google Login Option */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <span className="text-[11px] font-bold text-slate-500">
                  ലോഗിൻ രീതി
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                    portalAuthMode === "google"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {portalAuthMode === "google" ? "Google Login (ഉയർന്ന സുരക്ഷ)" : "PIN Login (Default)"}
                </span>
              </div>

              {portalAuthMode === "google" && (
                <div className="space-y-2.5 pb-4 border-b border-slate-100">
                  <button
                    type="button"
                    disabled={googleAuthLoading}
                    onClick={async () => {
                      setGoogleAuthLoading(true);
                      setLoginError("");
                      try {
                        const provider = new GoogleAuthProvider();
                        const cred = await signInWithPopup(auth, provider);
                        const email = cred.user?.email || "";
                        const ownerForCheck = snapshotOwnerUid || instId;
                        const check = await verifyGoogleUsthadMembership(ownerForCheck, email);
                        if (!check.allowed || !check.member) {
                          setLoginError(check.error || "ഈ Google ഇമെയിലിന് അനുമതിയില്ല.");
                          return;
                        }
                        const matched =
                          fallbackUsthads.find((u) => u.id === check.member?.usthadId) ||
                          ({
                            id: check.member.usthadId,
                            name: check.member.name || email.split("@")[0],
                            googleEmail: email,
                            classLevel: check.member.assignedClasses?.[0] || "Class 1",
                            assignedClasses: check.member.assignedClasses || [],
                            division: "All",
                            pin: "",
                            role: check.member.role,
                            isActive: true,
                          } as CentralUsthad);
                        setSelectedUsthadId(matched.id);
                        if (fallbackCloudData) {
                          const allStudents: Student[] = Array.isArray(fallbackCloudData.students)
                            ? fallbackCloudData.students
                            : [];
                          const scopedStudents = allStudents.filter((s) =>
                            doesStudentBelongToUsthad(s, matched)
                          );
                          const googleActiveTerm: ExamTermType =
                            fallbackCloudData.activeExamTerm === "quarterly" ||
                            fallbackCloudData.activeExamTerm === "half_yearly" ||
                            fallbackCloudData.activeExamTerm === "annual" ||
                            fallbackCloudData.activeExamTerm === "model"
                              ? fallbackCloudData.activeExamTerm
                              : "quarterly";
                          const googleState: UsthadPortalScopedState = {
                            updatedAt: new Date().toISOString(),
                            madrasaProfile: {
                              madrasaName: fallbackCloudData.madrasaName || fallbackCloudData.madrasaProfile?.madrasaName || "Madrasa",
                              madrasaRegNo: fallbackCloudData.madrasaRegNo || fallbackCloudData.madrasaProfile?.madrasaRegNo || "",
                              madrasaPlace: fallbackCloudData.madrasaPlace || fallbackCloudData.madrasaProfile?.madrasaPlace || "",
                              madrasaWhatsapp: fallbackCloudData.madrasaPhone || fallbackCloudData.madrasaProfile?.madrasaWhatsapp || "",
                              academicYear: fallbackCloudData.academicYear || fallbackCloudData.madrasaProfile?.academicYear || "2025-2026",
                              autoCalculateMeeladCategory: fallbackCloudData.autoCalculateMeeladCategory ?? true,
                              activeExamTerm: googleActiveTerm,
                            },
                            classDivisionsMap: fallbackCloudData.classDivisionsMap || {},
                            classTimetables: fallbackCloudData.examTimetable || fallbackCloudData.classTimetables || {},
                            examTitle: fallbackCloudData.examTitle || "പരീക്ഷാ ഫലം 2026",
                            examTerm: googleActiveTerm,
                            examSettings: fallbackCloudData.examSettings || DEFAULT_EXAM_SETTINGS,
                            students: scopedStudents,
                            resultsClasses: fallbackCloudData.resultsClasses || {},
                            resultsByTerm: fallbackCloudData.resultsByTerm,
                            tarbiyahCycle: fallbackCloudData.tarbiyahCycle || null,
                            tarbiyahCyclesList: Array.isArray(fallbackCloudData.tarbiyahCyclesList)
                              ? fallbackCloudData.tarbiyahCyclesList
                              : undefined,
                          };
                          setLoggedInUsthad(matched);
                          setActivePin(`google:${email.toLowerCase()}`);
                          setLockedUsthadInfo(null);
                          setCooldownRemainingSec(0);
                          const assignedCohorts = getUsthadAssignedCohorts(matched);
                          const initialCohort = assignedCohorts[0] || { classLevel: "Class 1", division: "All" };
                          activeCohortRef.current = initialCohort;
                          setActiveCohort(initialCohort);
                          if (assignedCohorts.length > 1) {
                            setIsSelectingInitialClass(true);
                          } else {
                            setIsSelectingInitialClass(false);
                            setActiveTab("home");
                          }
                          try {
                            localStorage.setItem(`usthad_portal_active_cohort_${instId}`, JSON.stringify(initialCohort));
                          } catch {}
                          applyScopedStateToDrafts(googleState, matched, true, initialCohort);
                          persistStickySession(matched, `google:${email.toLowerCase()}`);
                          showToast(`Google ലോഗിൻ വിജയകരം: ${matched.name}`, "success");
                        } else {
                          const googlePinToken = `google:${email.toLowerCase()}`;
                          setLoggedInUsthad(matched);
                          setActivePin(googlePinToken);
                          setLockedUsthadInfo(null);
                          setCooldownRemainingSec(0);
                          const assignedCohorts = getUsthadAssignedCohorts(matched);
                          const initialCohort = assignedCohorts[0] || { classLevel: "Class 1", division: "All" };
                          activeCohortRef.current = initialCohort;
                          setActiveCohort(initialCohort);
                          if (assignedCohorts.length > 1) {
                            setIsSelectingInitialClass(true);
                          } else {
                            setIsSelectingInitialClass(false);
                            setActiveTab("home");
                          }
                          try {
                            localStorage.setItem(`usthad_portal_active_cohort_${instId}`, JSON.stringify(initialCohort));
                          } catch {}
                          persistStickySession(matched, googlePinToken);
                          showToast(`Google ലോഗിൻ സ്ഥിരീകരിച്ചു: ${matched.name}. ഡാറ്റ ലോഡ് ചെയ്യുന്നു...`, "info");
                        }
                      } catch (err: any) {
                        setLoginError(err?.message || "Google ലോഗിൻ പരാജയപ്പെട്ടു.");
                      } finally {
                        setGoogleAuthLoading(false);
                      }
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {googleAuthLoading ? "പരിശോധിക്കുന്നു..." : "Google അക്കൗണ്ട് വഴി ലോഗിൻ ചെയ്യുക"}
                    </span>
                  </button>
                  <p className="text-[11px] text-slate-500 text-center">
                    സദർ ചേർത്ത Google Email ഉപയോഗിച്ച് നേരിട്ട് കയറുക.
                  </p>
                </div>
              )}

              {/* Usthad Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  ഉസ്താദിനെ തിരഞ്ഞെടുക്കുക
                </label>
                {usthadOptions.length > 0 ? (
                  <select
                    value={selectedUsthadId}
                    onChange={(e) => {
                      setSelectedUsthadId(e.target.value);
                      setLockedUsthadInfo(null);
                      setLoginError("");
                    }}
                    className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                  >
                    <option value="">-- എല്ലാ ഉസ്താദുമാരും (PIN വഴി തിരിച്ചറിയുക) --</option>
                    {usthadOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} · {formatUsthadAssignmentsSummary(u)}
                        {u.isPinLocked ? " (ലോക്കാണ്)" : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-slate-500 py-2">
                    സദർ അഡ്മിൻ ഉസ്താദുമാരെ ചേർത്തിട്ടില്ല. PIN നൽകി തുടരുക.
                  </p>
                )}
                {selectedMeta && (
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    ചുമതല: {formatUsthadAssignmentsSummary(selectedMeta)}
                  </p>
                )}
              </div>

              {/* Live Cooldown Timer Banner */}
              {cooldownRemainingSec > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-amber-950">
                      PIN സുരക്ഷാ ടൈമർ
                    </p>
                    <p className="text-xs font-mono font-bold text-amber-800 tabular-nums mt-0.5">
                      ദയവായി {cooldownRemainingSec} സെക്കൻഡ് കാത്തിരിക്കുക...
                    </p>
                  </div>
                </div>
              )}

              {/* PIN Display / Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  സദർ നൽകിയ 6 അക്ക PIN നമ്പർ
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={isInputBlocked}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 6));
                    setLoginError("");
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[52px] px-4 rounded-2xl border border-slate-200 bg-slate-50 text-center text-2xl font-mono font-extrabold tracking-[0.4em] text-slate-900 outline-none focus:border-emerald-500 tabular-nums disabled:opacity-50"
                />
              </div>

              {/* Tactile 44px+ Mobile Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={isInputBlocked}
                    onClick={() => {
                      if (pinInput.length < 6) setPinInput((p) => p + digit);
                      setLoginError("");
                    }}
                    className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.97] disabled:opacity-45 text-lg font-bold font-mono text-slate-900 transition cursor-pointer tabular-nums"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={isInputBlocked}
                  onClick={() => {
                    setPinInput("");
                    setLoginError("");
                  }}
                  className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.97] disabled:opacity-45 text-xs font-bold text-slate-600 transition cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={isInputBlocked}
                  onClick={() => {
                    if (pinInput.length < 6) setPinInput((p) => p + "0");
                    setLoginError("");
                  }}
                  className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.97] disabled:opacity-45 text-lg font-bold font-mono text-slate-900 transition cursor-pointer tabular-nums"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={isInputBlocked}
                  onClick={() => {
                    setPinInput((p) => p.slice(0, -1));
                    setLoginError("");
                  }}
                  className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.97] disabled:opacity-45 flex items-center justify-center text-slate-700 transition cursor-pointer"
                  aria-label="Backspace"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 text-center">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={isInputBlocked || !pinInput.trim()}
                className="w-full min-h-[50px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer tabular-nums"
              >
                {loginLoading ? <InlineLoginSpinner /> : <KeyRound className="w-4 h-4" />}
                <span>
                  {cooldownRemainingSec > 0
                    ? `കാത്തിരിക്കുക (${cooldownRemainingSec}s)`
                    : loginLoading
                    ? loginStatusText
                    : "ഉസ്താദ് ലോഗിൻ"}
                </span>
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-[11px] text-slate-400 pt-6">
          സുരക്ഷിത ഉസ്താദ് ലോഗിൻ · Google അക്കൗണ്ട് ആവശ്യമില്ല
        </p>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1.5: MULTI-COHORT SELECTION SCREEN (SHOWN WHEN USTHAD HAS 2+ COHORTS)
  // =========================================================================
  if (isSelectingInitialClass && assignedCohortsList.length > 1) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center p-4 sm:p-6">
        <div className="max-w-md w-full space-y-5">
          {/* Top Title & Branding */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>{assignedCohortsList.length} ക്ലാസ്/ഡിവിഷൻ ചുമതലകൾ</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black font-display text-slate-900 tracking-tight">
              ക്ലാസ്സും ഡിവിഷനും തിരഞ്ഞെടുക്കുക
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              അസ്സലാമു അലൈകും, <strong className="text-slate-900">{loggedInUsthad.name}</strong>!<br />
              ഇപ്പോൾ ഏത് ക്ലാസ്സ്-ഡിവിഷനിലേക്കാണ് പ്രവേശിക്കേണ്ടത്?
            </p>
          </div>

          {/* Cards for each assigned class+division cohort */}
          <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-2.5">
            {assignedCohortsList.map((cohort) => {
              const cohortKey = `${cohort.classLevel}::${cohort.division}`;
              const shortCode = formatCohortShortLabel(cohort);
              const fullTitle = formatCohortFullLabel(cohort);
              const studentsInCohort = (portalState?.students || []).filter((s) =>
                doesStudentMatchCohort(s, cohort)
              );
              return (
                <button
                  key={cohortKey}
                  type="button"
                  onClick={() => {
                    performCohortSwitch(cohort);
                    setActiveTab("home");
                  }}
                  className="w-full min-h-[58px] p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 flex items-center justify-between gap-3 text-left transition group cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="min-w-[44px] px-2 h-10 rounded-xl bg-emerald-100 group-hover:bg-emerald-600 group-hover:text-white text-emerald-800 flex items-center justify-center font-black text-xs sm:text-sm shrink-0 transition tabular-nums">
                      {shortCode}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-900 truncate">
                        {fullTitle}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {studentsInCohort.length > 0
                          ? `${studentsInCohort.length} വിദ്യാർത്ഥികൾ`
                          : "വിദ്യാർത്ഥി വിവരങ്ങൾ ലഭ്യമാണ്"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                    <span>തുടങ്ങുക</span>
                    <ChevronRight className="w-4 h-4 transition transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1 px-2 text-xs text-slate-500">
            <span className="text-[11px]">ഉള്ളിൽ നിന്നും മുകളിലെ സ്വിച്ചർ വഴി എപ്പോൾ വേണമെങ്കിലും മാറാം</span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-rose-600 font-bold hover:underline cursor-pointer flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ലോഗ് ഔട്ട്</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: SCOPED USTHAD WORKSPACE (POST-LOGIN, MOBILE-NATIVE)
  // =========================================================================
  const allowedTabs: { id: UsthadPortalTab; label: string; icon: any }[] = [
    { id: "home", label: "ഹോം", icon: Home },
    { id: "students", label: "കുട്ടികൾ", icon: Users },
    ...(canEnterMarks ? [{ id: "marks" as const, label: "മാർക്ക്", icon: Award }] : []),
    ...(canManageTarbiyah ? [{ id: "tarbiyah" as const, label: "തർബിയ്യത്ത്", icon: HeartHandshake }] : []),
    ...(canCollectFees ? [{ id: "fees" as const, label: "ഫീസ്", icon: Wallet }] : []),
    { id: "kit", label: "ഉസ്താദ് കിറ്റ്", icon: Briefcase },
  ];

  const boysCount = scopedStudents.filter((s) => s.gender === "Male").length;
  const girlsCount = scopedStudents.filter((s) => s.gender === "Female").length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8 print:bg-white print:pb-0">
      {/* COMPACT STICKY TOP APP BAR */}
      <header className="print:hidden sticky top-0 z-30 h-[52px] sm:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold font-display truncate leading-tight">
            {portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ ഉസ്താദ് പോർട്ടൽ"}
          </h1>
          <p className="text-[11px] text-slate-500 truncate tabular-nums">
            {loggedInUsthad.name} · {activeCohortFull}
            {isExplicitDemoUrl && isDemoMode ? " · ഡെമോ പ്രിവ്യൂ" : lastSyncedAt ? ` · സിങ്ക് ${lastSyncedAt}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {assignedCohortsList.length > 1 && (
            <>
              {assignedCohortsList.length <= 4 && (
                <div className="hidden sm:inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
                  {assignedCohortsList.map((cohort) => {
                    const isCur =
                      normalizeHubClass(cohort.classLevel) === assignedClass &&
                      normalizeUsthadDivisionScope(cohort.division) === assignedDiv;
                    const shortCode = formatCohortShortLabel(cohort);
                    return (
                      <button
                        key={`${cohort.classLevel}::${cohort.division}`}
                        type="button"
                        onClick={() => requestCohortSwitch(cohort)}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-extrabold tabular-nums transition cursor-pointer whitespace-nowrap ${
                          isCur
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                        title={formatCohortFullLabel(cohort)}
                      >
                        {shortCode}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setPendingSwitchCohort(null);
                  setIsClassSwitchModalOpen(true);
                }}
                className={`min-h-[38px] px-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition tabular-nums ${
                  assignedCohortsList.length <= 4 ? "sm:hidden" : ""
                }`}
                title="ക്ലാസ്സ് / ഡിവിഷൻ മാറ്റുക"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{activeCohortShort}</span>
              </button>
            </>
          )}
          {((hasUnsavedMarks && !isClassSubmittedLocked) || (hasUnsavedTarbiyah && !isTarbiyahTeacherLocked)) && (
            <button
              type="button"
              onClick={async () => {
                if (activeTab === "marks") {
                  if (hasUnsavedMarks && !isClassSubmittedLocked) await handleSaveClassMarks();
                } else if (activeTab === "tarbiyah") {
                  if (hasUnsavedTarbiyah && !isTarbiyahTeacherLocked) await handleSaveClassTarbiyah();
                } else {
                  if (hasUnsavedMarks && !isClassSubmittedLocked) await handleSaveClassMarks();
                  if (hasUnsavedTarbiyah && !isTarbiyahTeacherLocked) await handleSaveClassTarbiyah();
                }
              }}
              disabled={isSavingPatch}
              className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-75 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap transition ${isSavingPatch ? "btn-saving-active" : ""}`}
              title="മാറ്റങ്ങൾ സേവ് ചെയ്യുക"
            >
              <SavingButtonContent
                isSaving={isSavingPatch}
                savingLabel="സേവ്..."
                idleLabel="സേവ്"
                icon={<Save className="w-4 h-4 shrink-0" />}
              />
            </button>
          )}
          {(!isDemoMode || !isExplicitDemoUrl) && (
            <button
              type="button"
              onClick={() => fetchFreshState(loggedInUsthad, activePin, false, true)}
              disabled={isSyncingState}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="ക്ലൗഡ് ഡാറ്റ പുതുക്കുക"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingState ? "animate-spin text-emerald-600" : ""}`} />
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] px-3 rounded-xl flex items-center gap-1.5 text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer whitespace-nowrap"
            title="ലോഗ് ഔട്ട്"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">ലോഗ് ഔട്ട്</span>
          </button>
        </div>
      </header>

      {isExplicitDemoUrl && isDemoMode && (
        <div className="print:hidden bg-amber-50 border-b border-amber-200 px-3 sm:px-6 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            ഡെമോ പ്രിവ്യൂ: മാർക്ക് പെൻഡിംഗ്, വിത്ത്ഹെൽഡ്, ടാബുലേഷൻ പ്രിന്റ്, തർബിയ്യത്ത് റാങ്ക്, ഫീസ് രസീത് എന്നിവയെല്ലാം പരീക്ഷിക്കാം.
          </span>
        </div>
      )}

      {pendingOutboxItems.length > 0 && (
        <div className="print:hidden bg-amber-50 border-b border-amber-200 px-3 sm:px-6 py-2.5">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-950">
            <div className="flex items-start gap-2 min-w-0">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-extrabold leading-snug block">
                  ⏳ {pendingOutboxItems.length} മാറ്റങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി (
                  {[
                    isTarbiyahPendingSync ? "തർബിയ്യത്ത്" : "",
                    isMarksPendingSync ? "മാർക്ക്" : "",
                    isWorkingDaysPendingSync ? "ഹാജർ ദിനങ്ങൾ" : "",
                    isFeesPendingSync ? "ഫീസ്" : "",
                  ]
                    .filter(Boolean)
                    .join(", ") || "ക്ലാസ് ഡാറ്റ"}
                  )
                </span>
                {lastSyncErrorReason ? (
                  <span className="text-[11px] text-amber-900 font-semibold block mt-0.5">
                    കാരണം: {lastSyncErrorReason}
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-800 block mt-0.5">
                    നെറ്റ്‌വർക്ക് തിരികെ വരുമ്പോൾ തനിയെ സിങ്ക് ആകും.
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleManualSyncOutbox}
              disabled={manualOutboxSyncBusy || isSyncingState}
              className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-70 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
            >
              {manualOutboxSyncBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{manualOutboxSyncBusy ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}</span>
            </button>
          </div>
        </div>
      )}

      {/* FLOATING TOAST (SAFELY ABOVE MOBILE BOTTOM NAV) */}
      {toastMsg && (
        <div className="print:hidden fixed bottom-20 md:bottom-6 right-4 sm:right-6 left-4 sm:left-auto z-50 max-w-sm">
          <div
            className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 text-white shadow-xl border ${
              toastMsg.type === "error"
                ? "bg-rose-600 border-rose-500"
                : "bg-emerald-600 border-emerald-500"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {toastMsg.type === "error" ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{toastMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center hover:bg-white/15 cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="max-w-5xl mx-auto w-full px-3.5 sm:px-6 pt-4 space-y-4 flex-1 print:max-w-none print:px-0 print:pt-0">
        {/* DESKTOP SEGMENTED WORKSPACE NAVIGATION (HIDDEN ON MOBILE TO PREVENT DUPLICATION WITH BOTTOM NAV) */}
        <div className="print:hidden hidden md:flex bg-white border border-slate-200/90 rounded-2xl p-2 shadow-2xs items-center justify-between gap-2 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
            {allowedTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <div className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0 px-2 hidden sm:block">
            {activeCohortShort} · {scopedStudents.length} കുട്ടികൾ
          </div>
        </div>

        {/* =================================================================== */}
        {!portalState && isSyncingState ? (
          <PortalLoadingSkeleton variant="usthad" label="ക്ലാസ് ഡാറ്റ ലോഡ് ചെയ്യുന്നു..." />
        ) : activeTab === "home" && (() => {
          const sadarTermSnap = portalState?.resultsByTerm?.[sadarActiveTerm];
          const sadarTermLock =
            sadarTermSnap?.classSubmissions?.[assignedClass] ||
            (sadarActiveTerm === activeExamTerm ? classSubmissionLock : undefined);
          const isSadarLocked = sadarTermLock?.status === "submitted_locked";
          const rawSadarEntries =
            sadarTermSnap?.classes?.[assignedClass] || portalState?.resultsClasses?.[assignedClass] || [];
          const sadarTermEntries =
            assignedDiv === "All"
              ? rawSadarEntries
              : rawSadarEntries.filter((e) => normalizeHubDivision(e.division) === assignedDiv);
          const sadarEntryMap = new Map<string, StudentResultEntry>(sadarTermEntries.map((e) => [e.studentId, e]));
          let sadarPendingSlots = 0;
          scopedStudents.forEach((st) => {
            const ent = sadarEntryMap.get(st.id);
            classSubjects.forEach((sub) => {
              const abs = ent?.absentSubjects?.includes(sub);
              const mk = ent?.subjectMarks?.[sub];
              if (!abs && (mk === undefined || mk === null)) sadarPendingSlots++;
            });
          });

          const tarLockEval = activeTarbiyahCycle
            ? evaluateParentEntryLockStatus(activeTarbiyahCycle, assignedClass)
            : null;
          const isTimetablePub = Boolean(portalState?.madrasaProfile?.timetablePublished);
          const isSeatingPub = Boolean(portalState?.madrasaProfile?.seatingPublished);
          const seatingMode = portalState?.madrasaProfile?.seatingMode || "fixed";
          const classTtRows = (() => {
            const tt = portalState?.classTimetables;
            const num = assignedClass.replace(/\D/g, "");
            return tt?.[assignedClass] || (num ? tt?.[num] : []) || [];
          })();
          const hasAnySeatingForClass = scopedStudents.some(
            (st) => Boolean(portalState?.seatingSummary?.[st.id] || portalState?.dailySeatingSummary?.[st.id])
          );
          const showSeatingActionCard =
            isTimetablePub || isSeatingPub || classTtRows.length > 0 || hasAnySeatingForClass;

          const examSettingsObj = portalState?.examSettings || DEFAULT_EXAM_SETTINGS;
          const isExamScheduledCountdown = Boolean(
            examSettingsObj.scheduleEnabled &&
              examSettingsObj.scheduledPublishTime &&
              !isDeadlineExpired(examSettingsObj.scheduledPublishTime)
          );
          const hasStartedMarksEntry = sadarTermEntries.some((e) =>
            Object.values(e?.subjectMarks || {}).some((v) => v !== null && v !== undefined)
          );

          // Smart Campaign Detection: show ONLY genuinely active campaign(s) at top; tuck secondary cards cleanly away
          const isTarbiyahCampaignActive = Boolean(
            canManageTarbiyah &&
              activeTarbiyahCycle &&
              !evaluateTarbiyahResultPublished(activeTarbiyahCycle).isPublished &&
              (!isTarbiyahTeacherLocked ||
                (tarLockEval && !tarLockEval.isLocked) ||
                tarbiyahAnalytics.pendingUsthad.length > 0 ||
                tarbiyahAnalytics.pendingParents.length > 0)
          );

          const isExamCampaignActive = Boolean(
            canEnterMarks &&
              !isSadarLocked &&
              (sadarTermLock?.status === "unlocked_by_sadar" ||
                hasStartedMarksEntry ||
                isTimetablePub ||
                isSeatingPub ||
                isExamScheduledCountdown ||
                (!isTarbiyahCampaignActive && sadarPendingSlots > 0))
          );

          const hasFocusedPrimaryCampaign = isTarbiyahCampaignActive || isExamCampaignActive;

          const tarbiyahDeadlineForCountdown =
            (!isTarbiyahTeacherLocked && activeTarbiyahCycle?.teacherDeadline && !isDeadlineExpired(activeTarbiyahCycle.teacherDeadline)
              ? activeTarbiyahCycle.teacherDeadline
              : tarLockEval && !tarLockEval.isLocked && tarLockEval.effectiveDeadline && !isDeadlineExpired(tarLockEval.effectiveDeadline)
              ? tarLockEval.effectiveDeadline
              : undefined);

          const secondaryCardsCount =
            (!isExamCampaignActive && canEnterMarks ? 1 : 0) +
            (!isTarbiyahCampaignActive && canManageTarbiyah && activeTarbiyahCycle ? 1 : 0) +
            (showSeatingActionCard && !isExamCampaignActive ? 1 : 0) +
            1 + // Class Roster card
            (hasClassHifzSyllabus ? 1 : 0);

          const renderExamCard = () =>
            canEnterMarks ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-3.5 shadow-2xs">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold text-emerald-700">
                      സജീവ പരീക്ഷ · {getExamTermLabelMlLocal(sadarActiveTerm)}
                    </span>
                    <span className="tabular-nums font-semibold">
                      {isSadarLocked
                        ? "സദറിന് സമർപ്പിച്ചു"
                        : sadarTermLock?.status === "unlocked_by_sadar"
                        ? "തിരുത്തലിന് തുറന്നു"
                        : sadarPendingSlots > 0
                        ? `${sadarPendingSlots} മാർക്ക് ബാക്കി`
                        : "എൻട്രി പൂർത്തി"}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                    {sadarTermSnap?.examTitle || portalState?.examTitle || "പരീക്ഷാ മാർക്ക് എൻട്രി"}
                  </h3>
                  {isExamScheduledCountdown && examSettingsObj.scheduledPublishTime && (
                    <LiveCountdownTimer
                      refreshNonce={timerRefreshTick}
                      target={examSettingsObj.scheduledPublishTime}
                      label="ഫലപ്രഖ്യാപനം:"
                      variant="compact"
                      tone="indigo"
                      expiredLabel="ഫലം പ്രഖ്യാപിച്ചു"
                      refreshLabel="റീഫ്രഷ്"
                      onRefresh={handleInPlaceTimerRefresh}
                    />
                  )}
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isSadarLocked
                      ? "ഈ ടേമിലെ മാർക്കുകൾ പരിശോധിച്ചു സദർ ഉസ്താദിന് സബ്മിറ്റ് & ലോക്ക് ചെയ്തിരിക്കുന്നു."
                      : sadarPendingSlots > 0
                      ? `${classSubjects.length} വിഷയങ്ങളിലായി ${sadarPendingSlots} മാർക്ക് സ്ലോട്ടുകൾ പൂർത്തിയാക്കാനുണ്ട്.`
                      : "എല്ലാ വിഷയങ്ങളുടെയും മാർക്കുകൾ നൽകിയിട്ടുണ്ട് — പരിശോധിച്ച് Submit & Lock ചെയ്യാം."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedExamTerm !== sadarActiveTerm) {
                      handleSwitchExamTerm(sadarActiveTerm);
                    }
                    setActiveTab("marks");
                  }}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>മാർക്ക് എൻട്രിയിലേക്ക്</span>
                </button>
              </div>
            ) : null;

          const renderTarbiyahCard = () =>
            canManageTarbiyah && activeTarbiyahCycle ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3.5 shadow-2xs">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold text-emerald-700">
                      തർബിയ്യത്ത് ടേം {tarbiyahCyclesList.length > 1 ? `· ${activeTarbiyahCycle.title || "ടേം"}` : ""}
                    </span>
                    <span className="tabular-nums font-semibold">
                      {evaluateTarbiyahResultPublished(activeTarbiyahCycle).isPublished
                        ? "പ്രസിദ്ധീകരിച്ചു"
                        : isTarbiyahTeacherNotStarted
                        ? "തുടങ്ങാനിരിക്കുന്നു"
                        : tarLockEval && !tarLockEval.isLocked
                        ? "പാരന്റ് എൻട്രി തുറന്നു"
                        : "മൂല്യനിർണ്ണയം"}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                    {activeTarbiyahCycle.title || "തർബിയ്യത്ത് മൂല്യനിർണ്ണയം"}
                  </h3>
                  {tarbiyahDeadlineForCountdown && (
                    <LiveCountdownTimer
                      refreshNonce={timerRefreshTick}
                      target={tarbiyahDeadlineForCountdown}
                      label={!isTarbiyahTeacherLocked && activeTarbiyahCycle?.teacherDeadline === tarbiyahDeadlineForCountdown ? "ഉസ്താദ് അവസാന സമയം:" : "പാരന്റ് അവസാന സമയം:"}
                      variant="compact"
                      tone="emerald"
                      expiredLabel="സമയം കഴിഞ്ഞു"
                      refreshLabel="റീഫ്രഷ്"
                      onRefresh={handleInPlaceTimerRefresh}
                    />
                  )}
                  <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
                    ഉസ്താദ് പൂർത്തി: {tarbiyahAnalytics.usthadDoneCount}/{scopedStudents.length} · രക്ഷിതാവ്: {tarbiyahAnalytics.parentDoneCount}/{scopedStudents.length}
                    {tarbiyahAnalytics.pendingUsthad.length > 0
                      ? ` · ഉസ്താദ് നൽകാനുള്ളത് ${tarbiyahAnalytics.pendingUsthad.length} പേർ`
                      : ""}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab("tarbiyah")}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
                >
                  <HeartHandshake className="w-4 h-4 shrink-0" />
                  <span>തർബിയ്യത്തിലേക്ക്</span>
                </button>
              </div>
            ) : null;

          const renderSeatingCard = () =>
            showSeatingActionCard ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-3.5 shadow-2xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold text-indigo-700">പരീക്ഷാ ടൈംടേബിൾ & സീറ്റിംഗ്</span>
                    <span className="font-semibold">
                      {isSeatingPub && seatingMode === "daily_shuffle"
                        ? "ദിവസേന സീറ്റ് (Shuffle)"
                        : isSeatingPub
                        ? "ഫിക്സ്ഡ് സീറ്റിംഗ്"
                        : isTimetablePub
                        ? "ടൈംടേബിൾ ലഭ്യം"
                        : "തയ്യാറാണ്"}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                    {assignedClass} പരീക്ഷാ സമയക്രമവും ഹാൾ സീറ്റും
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
                    {classTtRows.length > 0 ? `${classTtRows.length} പരീക്ഷാ ദിനങ്ങൾ` : "ടൈംടേബിൾ"}
                    {isSeatingPub
                      ? seatingMode === "daily_shuffle"
                        ? " · ഓരോ ദിവസവും മാറുന്ന ഹാൾ & ബെഞ്ച് സീറ്റ് ലിസ്റ്റ് പരിശോധിക്കാം."
                        : " · ക്ലാസിലെ കുട്ടികളുടെ ഹാൾ & ബെഞ്ച് സീറ്റ് നമ്പറുകൾ കാണാം."
                      : " · പരീക്ഷാ ഹാൾ സീറ്റിംഗ് സദർ പബ്ലിഷ് ചെയ്യുമ്പോൾ കാണാം."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSeatingPreviewDay(1);
                    setIsClassSeatingModalOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>ടൈംടേബിൾ & സീറ്റ് കാണുക</span>
                </button>
              </div>
            ) : null;

          const renderRosterCard = () => (
            <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-3.5 shadow-2xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-bold text-slate-700">ക്ലാസ്സ് & വിദ്യാർത്ഥി വിവരങ്ങൾ</span>
                  <span className="tabular-nums font-semibold">
                    {assignedClass} {assignedDiv !== "All" ? `· Div ${assignedDiv}` : ""}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] text-slate-500 font-semibold">ആകെ</div>
                    <div className="text-base font-black text-slate-900 tabular-nums">{scopedStudents.length}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] text-slate-500 font-semibold">ആൺ</div>
                    <div className="text-base font-black text-blue-700 tabular-nums">{boysCount}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] text-slate-500 font-semibold">പെൺ</div>
                    <div className="text-base font-black text-pink-700 tabular-nums">{girlsCount}</div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("students")}
                className="w-full min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>കുട്ടികളുടെ ലിസ്റ്റ് & PIN</span>
              </button>
            </div>
          );

          const renderHifzCard = () =>
            hasClassHifzSyllabus ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-3.5 shadow-2xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold text-emerald-700">ഹിഫ്‌സ് രജിസ്റ്റർ പ്രിന്റ്</span>
                    <span className="tabular-nums font-semibold">വാർഷിക രജിസ്റ്റർ (A4)</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                    {assignedClass} ഹിഫ്‌സ് പ്രോഗ്രസ് ഷീറ്റ് പ്രിന്റൗട്ട്
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    ക്ലാസിലെ കുട്ടികളുടെ പേരും സിലബസിലെ സൂറത്തുകളും ഓരോ ആയത്ത് നമ്പറുകളും അടങ്ങിയ വാർഷിക രജിസ്റ്റർ ഷീറ്റ്.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!canPrintClassReports) {
                      showToast("പ്രിന്റൗട്ട് അനുമതി സദർ ഉസ്താദ് ലോക്ക് ചെയ്തിരിക്കുകയാണ്.", "error");
                      return;
                    }
                    setIsHifzPrintOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>ഹിഫ്‌സ് രജിസ്റ്റർ പ്രിന്റ്</span>
                </button>
              </div>
            ) : null;

          return (
            <div className="space-y-4">
              {pendingPinResetStudents.length > 0 && (
                <div className="p-4 rounded-3xl bg-indigo-50 border border-indigo-300 text-indigo-950 space-y-3 shadow-2xs">
                  <div className="flex items-start gap-3">
                    <KeyRound className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs sm:text-sm font-extrabold">
                        🔑 രക്ഷിതാക്കളുടെ {pendingPinResetStudents.length} PIN മാറ്റൽ അപേക്ഷകൾ അപ്രൂവൽ കാത്തിരിക്കുന്നു!
                      </p>
                      <p className="text-[11px] text-indigo-900/85 leading-relaxed">
                        പാരന്റ് പോർട്ടലിൽ നിന്ന് പുതിയ PIN ആവശ്യപ്പെട്ട രക്ഷിതാക്കളുടെ അപേക്ഷ ഇവിടെ പരിശോധിച്ച് അംഗീകരിക്കുകയോ (Approve) നിരസിക്കുകയോ ചെയ്യാം.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2 pt-1">
                    {pendingPinResetStudents.map((st) => (
                      <div key={st.id} className="p-3 bg-white border border-indigo-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {st.name} <span className="font-mono text-slate-500 font-normal">({assignedClass} · Roll: {st.rollNo || st.rollNumber || "—"})</span>
                          </p>
                          <p className="text-[11px] text-slate-600">
                            പുതിയ PIN അപേക്ഷ: <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">{st.pinResetRequest?.newPin}</span>
                            {st.pinResetRequest?.requestedAt ? ` · ${new Date(st.pinResetRequest.requestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleApprovePinReset(st.id, true)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>അംഗീകരിക്കുക</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApprovePinReset(st.id, false)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>നിരസിക്കുക</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {missingPasswordStudents.length > 0 && activePinSource !== "open_access" && (
                <div className="p-4 rounded-3xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-start gap-3 min-w-0">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs sm:text-sm font-extrabold">
                        പ്രത്യേക ശ്രദ്ധ: ക്ലാസിലെ {missingPasswordStudents.length} വിദ്യാർത്ഥികളുടെ പാസ്‌വേഡ് ഫീൽഡ് ({passwordFieldMeta.shortFieldMl}) ബ്ലാങ്കാണ്!
                      </p>
                      <p className="text-[11px] text-amber-900/85 leading-relaxed">
                        തിരഞ്ഞെടുത്ത പാസ്‌വേഡ് ({passwordFieldMeta.fieldNameMl}) മാത്രമേ ലോഗിൻ ചെയ്യാൻ പ്രവർത്തിക്കൂ. വിവരം ബ്ലാങ്കായ കുട്ടികൾക്ക് പാരന്റ് പോർട്ടലിൽ കയറാൻ ഇവരുടെ വിവരം ചേർക്കുക.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMissingPasswordOnly(true);
                      setActiveTab("students");
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer transition whitespace-nowrap"
                  >
                    <span>ബ്ലാങ്കായവർ ({missingPasswordStudents.length})</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* SMART ACTIVE-CAMPAIGN PRIORITY CARDS */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {hasFocusedPrimaryCampaign ? `ഇപ്പോഴത്തെ സജീവ ക്യാമ്പെയ്ൻ (${activeCohortShort})` : `പ്രധാന പ്രവർത്തനങ്ങൾ (${activeCohortShort})`}
                  </h2>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {scopedStudents.length} കുട്ടികൾ · {workingDaysDraft} പ്രവർത്തി ദിനങ്ങൾ
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {isTarbiyahCampaignActive && renderTarbiyahCard()}
                  {isExamCampaignActive && renderExamCard()}
                  {isExamCampaignActive && showSeatingActionCard && renderSeatingCard()}
                </div>

                {/* COLLAPSIBLE SECONDARY / OTHER TOOLS */}
                {secondaryCardsCount > 0 && (
                  <div className="pt-1 space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowAllHomeTools((v) => !v)}
                      className="w-full min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition"
                    >
                      <span>
                        {showAllHomeTools
                          ? "മറ്റ് ടൂളുകൾ ചുരുക്കുക"
                          : `മറ്റ് ടൂളുകൾ തുറക്കുക (${secondaryCardsCount} എണ്ണം — ലിസ്റ്റ്, ഹിഫ്‌സ്, മറ്റുള്ളവ)`}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${showAllHomeTools ? "rotate-180" : ""}`}
                      />
                    </button>

                    {showAllHomeTools && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {!isTarbiyahCampaignActive && renderTarbiyahCard()}
                        {!isExamCampaignActive && renderExamCard()}
                        {!isExamCampaignActive && showSeatingActionCard && renderSeatingCard()}
                        {renderRosterCard()}
                        {renderHifzCard()}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ==================== TAB 1: STUDENTS ==================== */}
        {activeTab === "students" && (() => {
          const displayedStudents = filterMissingPasswordOnly
            ? scopedStudents.filter((s) => isStudentPasswordMissing(s, activePinSource))
            : scopedStudents;
          return (
          <div className="space-y-4 print:hidden">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">
                  {assignedClass}
                  {assignedDiv !== "All" ? ` · ഡിവിഷൻ ${assignedDiv}` : ""} വിദ്യാർത്ഥികൾ
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  ആകെ {scopedStudents.length} · ആൺ {boysCount} · പെൺ {girlsCount}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {canEditStudents && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsUsthadSamasthaModalOpen(true)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      title="സമസ്ത CSV / Excel വഴി കുട്ടികളെ ഇംപോർട്ട് ചെയ്യുക"
                    >
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <span>സമസ്ത CSV ഇംപോർട്ട്</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickEditStudent(null);
                        setIsQuickAddOpen(true);
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>കുട്ടിയെ ചേർക്കുക</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {pendingPinResetStudents.length > 0 && (
              <div className="p-4 rounded-3xl bg-indigo-50 border border-indigo-300 text-indigo-950 space-y-3 shadow-2xs">
                <div className="flex items-start gap-3">
                  <KeyRound className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-extrabold">
                      🔑 രക്ഷിതാക്കളുടെ {pendingPinResetStudents.length} PIN മാറ്റൽ അപേക്ഷകൾ അപ്രൂവൽ കാത്തിരിക്കുന്നു!
                    </p>
                    <p className="text-[11px] text-indigo-900/85 leading-relaxed">
                      രക്ഷിതാവ് ആവശ്യപ്പെട്ട പുതിയ PIN ഇവിടെ പരിശോധിച്ച് അംഗീകരിക്കുകയോ (Approve) നിരസിക്കുകയോ ചെയ്യാം.
                    </p>
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  {pendingPinResetStudents.map((st) => (
                    <div key={st.id} className="p-3 bg-white border border-indigo-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {st.name} <span className="font-mono text-slate-500 font-normal">({assignedClass} · Roll: {st.rollNo || st.rollNumber || "—"})</span>
                        </p>
                        <p className="text-[11px] text-slate-600">
                          പുതിയ PIN അപേക്ഷ: <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">{st.pinResetRequest?.newPin}</span>
                          {st.pinResetRequest?.requestedAt ? ` · ${new Date(st.pinResetRequest.requestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleApprovePinReset(st.id, true)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>അംഗീകരിക്കുക</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprovePinReset(st.id, false)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>നിരസിക്കുക</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {missingPasswordStudents.length > 0 && activePinSource !== "open_access" && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs font-bold leading-snug">
                    {missingPasswordStudents.length} വിദ്യാർത്ഥികളുടെ <span className="underline">{passwordFieldMeta.shortFieldMl}</span> ബ്ലാങ്കാണ് — ഇവരുടെ വിവരം ചേർത്താൽ മാത്രമേ പാരന്റ് പോർട്ടലിൽ ലോഗിൻ ചെയ്യാനാകൂ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFilterMissingPasswordOnly((prev) => !prev)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition ${
                    filterMissingPasswordOnly
                      ? "bg-slate-900 text-white"
                      : "bg-amber-600 hover:bg-amber-500 text-white"
                  }`}
                >
                  {filterMissingPasswordOnly
                    ? "എല്ലാ കുട്ടികളെയും കാണുക"
                    : `ബ്ലാങ്കായവർ മാത്രം (${missingPasswordStudents.length})`}
                </button>
              </div>
            )}

            {/* Instant Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="പേര്, റോൾ നമ്പർ, അഡ്മിഷൻ നമ്പർ..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white border border-slate-200 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            {/* Clean Hairline Student List */}
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
              {displayedStudents.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400">
                    <Users className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold text-slate-500 max-w-sm">
                    {filterMissingPasswordOnly
                      ? `ഈ ക്ലാസിലെ എല്ലാ കുട്ടികൾക്കും ${passwordFieldMeta.shortFieldMl} ചേർത്തിട്ടുണ്ട്.`
                      : "ഈ ക്ലാസിൽ വിദ്യാർത്ഥികളെ കണ്ടെത്തിയില്ല."}
                  </p>
                  {!filterMissingPasswordOnly && canEditStudents && (
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickEditStudent(null);
                          setIsQuickAddOpen(true);
                        }}
                        className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95"
                      >
                        <Plus className="w-4 h-4" />
                        <span>+ കുട്ടിയെ ചേർക്കുക</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsUsthadSamasthaModalOpen(true)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-200 cursor-pointer transition active:scale-95"
                      >
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        <span>സമസ്ത CSV ഇംപോർട്ട്</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                displayedStudents.map((st, idx) => {
                  const pinInfo = getEffectiveStudentPinInfo(st, activePinSource);
                  const resEntry = resultEntryByStudentId.get(st.id);
                  const feeDue = feeBalanceByStudentId.get(st.id) || 0;
                  const isMissingPwd = activePinSource !== "open_access" && pinInfo.missingPrimaryField;
                  return (
                    <div
                      key={st.id}
                      style={{ "--stagger-i": idx } as React.CSSProperties}
                      className="p-3.5 flex items-center justify-between gap-3 animate-stagger-item hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-900 truncate flex items-center gap-1.5">
                            <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                              {String(st.rollNo || st.rollNumber || idx + 1).padStart(2, "0")}
                            </span>
                            <span className="truncate">{st.name}</span>
                          </p>
                          {isMissingPwd && (
                            <span className="text-[11px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md shrink-0">
                              ⚠️ {passwordFieldMeta.shortFieldMl} ബ്ലാങ്കാണ്
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate tabular-nums">
                          {st.gender === "Female" ? "പെൺ" : "ആൺ"} · ഡിവിഷൻ {st.division || "A"}
                          {st.dob ? ` · DOB: ${formatDobReadable(st.dob)}` : ""}
                          {` · PIN: ${pinInfo.pinValue || "—"}`}
                        </p>
                        {(resEntry?.status === "withheld" || (canCollectFees && feeDue > 0)) && (
                          <p className="text-[11px] font-bold flex flex-wrap items-center gap-2 pt-0.5 tabular-nums">
                            {resEntry?.status === "withheld" && (
                              <span className="text-amber-700">ഫലം വിത്ത്ഹെൽഡ്</span>
                            )}
                            {canCollectFees && feeDue > 0 && (
                              <span className="text-rose-600">ഫീസ് ബാക്കി ₹{feeDue}</span>
                            )}
                          </p>
                        )}
                      </div>

                      {(canEditStudents || canResetParentPin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuickEditStudent(st);
                            setIsQuickAddOpen(true);
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                            isMissingPwd
                              ? "bg-amber-600 hover:bg-amber-500 text-white"
                              : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isMissingPwd ? `${passwordFieldMeta.shortFieldMl} ചേർക്കുക` : "എഡിറ്റ് / PIN"}</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
          );
        })()}

        {/* ==================== TAB 2: RESULT SUITE (MARKS, PENDING, WITHHELD, TABULATION) ==================== */}
        {activeTab === "marks" && canEnterMarks && (
          <div className={`space-y-3.5 ${hasUnsavedMarks && !isClassSubmittedLocked && marksSubTab === "entry" ? "pb-16 md:pb-0" : ""}`}>
            <div className="print:hidden space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold">
                    പരീക്ഷാ മാർക്ക് & ഫലം · {activeCohortFull}
                  </h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {portalState?.examTitle || "പരീക്ഷാ ഫലം"} ·{" "}
                    {activeExamTerm === "quarterly"
                      ? "പാദവാർഷികം"
                      : activeExamTerm === "half_yearly"
                      ? "അർദ്ധവാർഷികം"
                      : activeExamTerm === "annual"
                      ? "വാർഷികം"
                      : "മോഡൽ പരീക്ഷ"}{" "}
                    · പൂർത്തീകരണം {marksMetrics.completionPct}%
                  </p>
                </div>

                {!isClassSubmittedLocked ? (
                  <button
                    type="button"
                    onClick={() => setIsSubmitLockModalOpen(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap tabular-nums"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      സബ്മിറ്റ് &amp; ലോക്ക്
                      {marksMetrics.pendingSlots > 0 ? ` (${marksMetrics.pendingSlots} ബാക്കി)` : ""}
                    </span>
                  </button>
                ) : (
                  <span className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0">
                    <Lock className="w-3.5 h-3.5 text-slate-600" />
                    <span>സദറിന് സബ്മിറ്റ് &amp; ലോക്ക് ചെയ്തു</span>
                  </span>
                )}
              </div>

              {/* EXAM TERM SWITCHER BAR */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100 border border-slate-200">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] font-extrabold text-slate-500 px-2 shrink-0">പരീക്ഷാ ടേം:</span>
                  {(["quarterly", "half_yearly", "annual", "model"] as const).map((t) => {
                    const isCur = activeExamTerm === t;
                    const isSadarDefault = sadarActiveTerm === t;
                    const label = t === "quarterly" ? "പാദവാർഷികം" : t === "half_yearly" ? "അർദ്ധവാർഷികം" : t === "annual" ? "വാർഷികം" : "മോഡൽ";
                    const termEntries = portalState?.resultsByTerm?.[t]?.classes?.[assignedClass] || (sadarActiveTerm === t ? portalState?.resultsClasses?.[assignedClass] : []);
                    const filled = Array.isArray(termEntries) ? termEntries.filter((e: any) => (e.absentSubjects && e.absentSubjects.length > 0) || Object.values(e.subjectMarks || {}).some((v: any) => v !== null && v !== undefined)).length : 0;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleSwitchExamTerm(t)}
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          isCur
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-700 hover:bg-white"
                        }`}
                      >
                        <span>{label}</span>
                        {isSadarDefault && (
                          <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-extrabold ${isCur ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800"}`}>
                            സജീവം
                          </span>
                        )}
                        {filled > 0 && (
                          <span className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md font-bold ${isCur ? "bg-emerald-700 text-white" : "bg-slate-200 text-slate-800"}`}>
                            {filled}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => openTermTransferModal(activeExamTerm)}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shrink-0"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-amber-700" />
                    <span>ടേം മാറ്റുക</span>
                  </button>
                </div>
              </div>

              {/* NON-ACTIVE TERM WARNING BANNER */}
              {activeExamTerm !== sadarActiveTerm && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-950">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-extrabold">
                        ശ്രദ്ധിക്കുക: സദർ ഉസ്താദ് നിശ്ചയിച്ച നിലവിലെ സജീവ പരീക്ഷ &apos;{getExamTermLabelMlLocal(sadarActiveTerm)}&apos; ആണ്.
                      </p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        നിങ്ങൾ ഇപ്പോൾ കാണുന്നതും നൽകുന്നതും &apos;{getExamTermLabelMlLocal(activeExamTerm)}&apos; പരീക്ഷയിലെ മാർക്കുകളാണ്. തെറ്റി എൻ്റർ ചെയ്തതാണെങ്കിൽ ഒറ്റ ക്ലിക്കിൽ സജീവ ടേമിലേക്ക് മാറ്റാം.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSwitchExamTerm(sadarActiveTerm)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs cursor-pointer transition"
                    >
                      സജീവ ടേമിലേക്ക് മടങ്ങുക
                    </button>
                    <button
                      type="button"
                      onClick={() => openTermTransferModal(activeExamTerm, sadarActiveTerm)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs flex items-center gap-1 cursor-pointer transition"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>മാർക്കുകൾ മാറ്റുക</span>
                    </button>
                  </div>
                </div>
              )}

              {/* CLASS SUBMISSION LOCK / UNLOCKED BANNER */}
              {isClassSubmittedLocked ? (
                <div className="p-3.5 rounded-2xl bg-slate-100 border border-slate-300 flex items-start gap-2.5 text-xs text-slate-900">
                  <Lock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-extrabold">
                      ഈ ക്ലാസ് സദർ ഉസ്താദിന് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു (കാണാൻ മാത്രം).
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      മാർക്ക്, പ്രവർത്തി ദിനങ്ങൾ, വിത്ത്ഹെൽഡ്, തർബിയ്യത്ത് എന്നിവ ഇനി മാറ്റണമെങ്കിൽ സദർ ഉസ്താദിനോട് ക്ലാസ് അൺലോക്ക് ചെയ്യാൻ ആവശ്യപ്പെടുക.
                    </p>
                  </div>
                </div>
              ) : classSubmissionLock?.status === "unlocked_by_sadar" ? (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-950">
                  <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-bold">
                    സദർ ഉസ്താദ് ഈ ക്ലാസ് തിരുത്തലുകൾക്കായി അൺലോക്ക് ചെയ്തിരിക്കുന്നു. മാറ്റങ്ങൾക്ക് ശേഷം വീണ്ടും സബ്മിറ്റ് &amp; ലോക്ക് ചെയ്യുക.
                  </span>
                </div>
              ) : null}

              {/* ACTIVE TERM, SYLLABUS BREAKDOWN & CLASS WORKING DAYS BAR (collapsed on mobile until details toggled) */}
              <div className={`${showMarksDetails ? "grid" : "hidden md:grid"} grid-cols-1 md:grid-cols-2 gap-3`}>
                {/* Active Syllabus & Term Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-500 block">
                        സജീവ പരീക്ഷാ ടേം & സിലബസ് ({classSubjects.length} വിഷയങ്ങൾ)
                      </span>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate mt-0.5">
                        {activeExamTerm === "quarterly"
                          ? "പാദവാർഷിക പരീക്ഷ"
                          : activeExamTerm === "half_yearly"
                          ? "അർദ്ധവാർഷിക പരീക്ഷ"
                          : activeExamTerm === "annual"
                          ? "വാർഷിക പൊതുപരീക്ഷ"
                          : "മോഡൽ പരീക്ഷ"}{" "}
                        · {portalState?.examTitle || "പരീക്ഷാ ഫലം"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSyllabusBreakdown((v) => !v)}
                      className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{showSyllabusBreakdown ? "മറയ്ക്കുക" : "സിലബസ് & മാർക്ക്"}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSyllabusBreakdown ? "rotate-180" : ""}`} />
                    </button>
                  </div>

                  {showSyllabusBreakdown && (
                    <div className="pt-2 border-t border-slate-100 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                      {classSubjects.map((sub) => {
                        const res = resolveSubjectAssessment(sub, assignedClass, activeExamTerm, examSettings);
                        const comps = res.components || [];
                        return (
                          <div key={sub} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-800 truncate">{sub}</span>
                            <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                              {res.hasSplit && comps.length > 1
                                ? `${comps.map((c) => `${c.labelMl}(${c.max})`).join("+")} = `
                                : ""}
                              <strong>Max {res.maxMark}</strong> · Pass {res.passMark}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Class Total Working Days Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{assignedClass} · ആകെ പ്രവർത്തി ദിനങ്ങൾ</span>
                      </span>
                      <p className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                        നിലവിലെ എണ്ണം: {currentClassWorkingDays} ദിനങ്ങൾ
                      </p>
                    </div>
                  </div>

                  {canEditWorkingDays ? (
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={365}
                        disabled={isClassSubmittedLocked || isSavingPatch}
                        value={workingDaysDraft}
                        onChange={(e) => setWorkingDaysDraft(e.target.value)}
                        className="w-24 min-h-[44px] px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-center text-sm font-mono font-bold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-50"
                      />
                      <button
                        type="button"
                        disabled={isClassSubmittedLocked || isSavingPatch}
                        onClick={handleSaveClassWorkingDays}
                        className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        ക്ലാസ്സിലേക്ക് ബാധകമാക്കുക
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 font-semibold">
                      പ്രവർത്തി ദിനങ്ങൾ മാറ്റാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്.
                    </p>
                  )}
                </div>
              </div>

              {/* Compact 1-Line Marks Summary Bar + Collapsible Details */}
              <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-slate-700 min-w-0">
                  <span className="text-emerald-700 font-extrabold tabular-nums">
                    പൂർത്തി: {marksMetrics.completionPct}% ({marksMetrics.filledSlots}/{marksMetrics.totalSlots})
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-rose-600 tabular-nums">ബാക്കി: {marksMetrics.pendingSlots}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-amber-700 tabular-nums">വിത്ത്ഹെൽഡ്: {marksMetrics.withheldList.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMarksDetails((v) => !v)}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>{showMarksDetails ? "ചുരുക്കുക" : "വിശദാംശങ്ങൾ"}</span>
                  <span className="font-mono">{showMarksDetails ? "▴" : "▾"}</span>
                </button>
              </div>

              {showMarksDetails && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-fadeIn">
                  <div className="bg-white border border-slate-200 rounded-2xl p-3">
                    <span className="text-[11px] font-semibold text-slate-500 block">എൻട്രി പൂർത്തിയായത്</span>
                    <span className="text-lg font-extrabold font-mono text-emerald-700 tabular-nums">
                      {marksMetrics.filledSlots} / {marksMetrics.totalSlots}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMarksSubTab("pending_withheld")}
                    className="bg-white border border-slate-200 hover:border-rose-300 rounded-2xl p-3 text-left cursor-pointer transition"
                  >
                    <span className="text-[11px] font-semibold text-slate-500 block">മാർക്ക് ബാക്കിയുള്ളവ</span>
                    <span className="text-lg font-extrabold font-mono text-rose-600 tabular-nums">
                      {marksMetrics.pendingSlots} എണ്ണം
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarksSubTab("pending_withheld")}
                    className="bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-3 text-left cursor-pointer transition"
                  >
                    <span className="text-[11px] font-semibold text-slate-500 block">വിത്ത്ഹെൽഡ്</span>
                    <span className="text-lg font-extrabold font-mono text-amber-700 tabular-nums">
                      {marksMetrics.withheldList.length} പേർ
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarksSubTab("tabulation")}
                    className="bg-white border border-slate-200 hover:border-slate-400 rounded-2xl p-3 text-left cursor-pointer transition"
                  >
                    <span className="text-[11px] font-semibold text-slate-500 block">ജയം / തോൽവി</span>
                    <span className="text-lg font-extrabold font-mono text-slate-900 tabular-nums">
                      {marksMetrics.passedCount} / {marksMetrics.failedCount}
                    </span>
                  </button>
                </div>
              )}

              {/* Marks Section Sub-Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex w-full sm:w-auto max-w-full overflow-x-auto scrollbar-thin items-center gap-1 p-1 rounded-xl bg-white border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setMarksSubTab("entry")}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                      marksSubTab === "entry" ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    മാർക്ക് എൻട്രി
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarksSubTab("pending_withheld")}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 tabular-nums ${
                      marksSubTab === "pending_withheld" ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    പെൻഡിംഗ് &amp; വിത്ത്ഹെൽഡ് ({new Set([
                      ...marksMetrics.pendingStudents.map((x) => x.student.id),
                      ...marksMetrics.withheldList.map((x) => x.student.id),
                    ]).size})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarksSubTab("tabulation")}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                      marksSubTab === "tabulation" ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    ടാബുലേഷൻ &amp; പ്രിന്റ്
                  </button>
                </div>

                {marksSubTab === "entry" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPendingMarksOnly((v) => !v)}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                        showPendingMarksOnly
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <Filter className="w-3.5 h-3.5 shrink-0" />
                      <span>ബാക്കിയുള്ളവ മാത്രം</span>
                    </button>

                    <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setMarkEntryMode("subject")}
                        className={`min-h-[44px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                          markEntryMode === "subject"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span>വിഷയം തിരിച്ച്</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMarkEntryMode("student")}
                        className={`min-h-[44px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                          markEntryMode === "student"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span>കുട്ടി തിരിച്ച്</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {marksSubTab === "entry" && (markEntryMode === "subject" ? (
              <>
                {/* Subject Picker */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2">
                  <label className="block text-xs font-bold text-slate-600">വിഷയം തിരഞ്ഞെടുക്കുക</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-emerald-500"
                  >
                    {classSubjects.map((sub) => {
                      const pCount = marksMetrics.pendingBySubject.find((x) => x.subject === sub)?.pendingCount || 0;
                      return (
                        <option key={sub} value={sub}>
                          {sub}{" "}
                          {pCount > 0
                            ? `(${pCount} ബാക്കി)`
                            : isMarksPendingSync
                            ? "(⏳ സിങ്ക് ബാക്കി)"
                            : "(പൂർത്തി ✓)"}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Student Mark Inputs for Selected Subject */}
                {(() => {
                  const resolved = selectedSubject
                    ? resolveSubjectAssessment(selectedSubject, assignedClass, activeExamTerm, examSettings)
                    : null;
                  const components = resolved?.components || [];
                  const hasSplit = Boolean(resolved?.hasSplit && components.length > 1);
                  const maxForSub = resolved?.maxMark || examSettings.defaultMaxMark || 50;
                  const passForSub = resolved?.passMark || examSettings.defaultPassMark || 18;
                  const filteredSubjectStudents = scopedStudents.filter((st) => {
                    if (!showPendingMarksOnly) return true;
                    const d = marksDraftMap[st.id];
                    const isAbs = d?.absentSubjects?.includes(selectedSubject);
                    const mk = d?.subjectMarks?.[selectedSubject];
                    return !isAbs && (mk === undefined || mk === null);
                  });
                  return (
                    <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
                      {resolved && (
                        <div className="px-4 py-2.5 bg-emerald-50/80 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-900">
                          <span>
                            {selectedSubject}:{" "}
                            {hasSplit
                              ? `${components.map((c) => `${c.labelMl} (${c.max})`).join(" + ")} = ${maxForSub}`
                              : `Max ${maxForSub} · Pass ${passForSub}`}
                            {resolved.isCollapsedToFullTe ? " · Full TE" : ""}
                          </span>
                          <span className="text-[11px] font-semibold text-emerald-700">
                            {hasSplit ? "പ്രത്യേകം അല്ലെങ്കിൽ ആകെ നൽകാം" : "സദർ / ബോർഡ് നിയമം അനുസരിച്ച്"}
                          </span>
                        </div>
                      )}
                      {scopedStudents.length === 0 ? (
                        <div className="p-8 text-center space-y-2">
                          <p className="text-xs font-semibold text-slate-500">
                            ഈ ക്ലാസിൽ വിദ്യാർത്ഥികളെ കണ്ടെത്തിയില്ല.
                          </p>
                        </div>
                      ) : filteredSubjectStudents.length === 0 ? (
                        <div className="p-8 text-center space-y-3">
                          <p className="text-xs font-bold text-emerald-700">
                            ഈ വിഷയത്തിൽ മാർക്ക് ബാക്കിയുള്ള കുട്ടികളില്ല!
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowPendingMarksOnly(false)}
                            className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                          >
                            എല്ലാ കുട്ടികളെയും കാണുക
                          </button>
                        </div>
                      ) : null}
                      {filteredSubjectStudents.map((st, idx) => {
                        const draft = marksDraftMap[st.id] || {
                          subjectMarks: {},
                          subjectSubMarks: {},
                          subjectComponentMarks: {},
                          absentSubjects: [],
                        };
                        const existingEntry = resultEntryByStudentId.get(st.id);
                        const isWithheld = existingEntry?.status === "withheld";
                        const currentMark = draft.subjectMarks[selectedSubject];
                        const isAbsent = draft.absentSubjects.includes(selectedSubject);
                        const isFailed = !isAbsent && typeof currentMark === "number" && currentMark < passForSub;
                        const evalRes = calculateStudentOverallResult(
                          draft.subjectMarks,
                          examSettings,
                          undefined,
                          draft.absentSubjects,
                          assignedClass,
                          activeExamTerm
                        );

                        const updateComponentPart = (comp: SubjectAssessmentComponent, raw: string) => {
                          if (!hasSplit) return;
                          const parsed = raw === "" ? null : Math.min(comp.max, Math.max(0, Number(raw)));
                          setHasUnsavedMarks(true);
                          setMarksDraftMap((prev) => {
                            const curr = prev[st.id] || {
                              subjectMarks: {},
                              subjectSubMarks: {},
                              subjectComponentMarks: {},
                              absentSubjects: [],
                            };
                            const nextCompMap: Record<string, number | null> = {};
                            components.forEach((c, cIdx) => {
                              nextCompMap[c.id] =
                                c.id === comp.id
                                  ? parsed
                                  : getStudentComponentMarkValue(curr, selectedSubject, c, cIdx);
                            });
                            const hasAny = components.some((c) => typeof nextCompMap[c.id] === "number");
                            const combined = hasAny
                              ? Math.min(
                                  maxForSub,
                                  components.reduce((sum, c) => sum + (nextCompMap[c.id] ?? 0), 0)
                                )
                              : null;
                            const nextSubParts = { ...(curr.subjectSubMarks || {}) };
                            if (components.length === 2) {
                              nextSubParts[selectedSubject] = {
                                main: nextCompMap[components[0].id] ?? null,
                                sub: nextCompMap[components[1].id] ?? null,
                              };
                            }
                            return {
                              ...prev,
                              [st.id]: {
                                ...curr,
                                subjectMarks: { ...curr.subjectMarks, [selectedSubject]: combined },
                                subjectSubMarks: nextSubParts,
                                subjectComponentMarks: {
                                  ...(curr.subjectComponentMarks || {}),
                                  [selectedSubject]: nextCompMap,
                                },
                              },
                            };
                          });
                        };

                        return (
                          <div
                            key={st.id}
                            style={{ "--stagger-i": idx } as React.CSSProperties}
                            className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-stagger-item transition-colors ${
                              isAbsent
                                ? "bg-amber-50/50"
                                : isFailed
                                ? "bg-rose-50/70"
                                : "hover:bg-slate-50/70"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">
                                  {String(st.rollNo || st.rollNumber || idx + 1).padStart(2, "0")}
                                </span>
                                {st.name}
                              </p>
                              <p className="text-[11px] text-slate-500 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span>ആകെ: {evalRes.totalMarks}/{evalRes.maxTotalMarks} · {evalRes.grade}</span>
                                {isAbsent && (
                                  <span className="text-amber-700 font-bold">· ഹാജരില്ല</span>
                                )}
                                {isFailed && (
                                  <span className="text-rose-700 font-bold">· തോറ്റു</span>
                                )}
                                {isWithheld && (
                                  <span className="text-amber-700 font-bold">· വിത്ത്ഹെൽഡ്</span>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                              <button
                                type="button"
                                disabled={isClassSubmittedLocked}
                                onClick={() => {
                                  if (isClassSubmittedLocked) return;
                                  setHasUnsavedMarks(true);
                                  setMarksDraftMap((prev) => {
                                    const curr = prev[st.id] || {
                                      subjectMarks: {},
                                      subjectSubMarks: {},
                                      subjectComponentMarks: {},
                                      absentSubjects: [],
                                    };
                                    const nextAbs = isAbsent
                                      ? curr.absentSubjects.filter((s) => s !== selectedSubject)
                                      : [...curr.absentSubjects, selectedSubject];
                                    const nextSubs = { ...curr.subjectMarks };
                                    const nextSubParts = { ...(curr.subjectSubMarks || {}) };
                                    const nextCompAll = { ...(curr.subjectComponentMarks || {}) };
                                    if (!isAbsent) {
                                      nextSubs[selectedSubject] = null;
                                      delete nextSubParts[selectedSubject];
                                      delete nextCompAll[selectedSubject];
                                    }
                                    return {
                                      ...prev,
                                      [st.id]: {
                                        ...curr,
                                        subjectMarks: nextSubs,
                                        subjectSubMarks: nextSubParts,
                                        subjectComponentMarks: nextCompAll,
                                        absentSubjects: nextAbs,
                                      },
                                    };
                                  });
                                }}
                                className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                  isAbsent
                                    ? "bg-amber-600 text-white border-amber-600"
                                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                AB
                              </button>

                              {hasSplit ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {components.map((comp, cIdx) => {
                                    const compVal = getStudentComponentMarkValue(draft, selectedSubject, comp, cIdx);
                                    const compColor =
                                      comp.kind === "ce"
                                        ? "border-slate-300 bg-slate-50"
                                        : comp.kind === "practical" || comp.kind === "sub_paper"
                                        ? "border-amber-200 bg-amber-50/60"
                                        : "border-emerald-200 bg-emerald-50/40";
                                    return (
                                      <React.Fragment key={comp.id}>
                                        {cIdx > 0 && <span className="text-slate-400 font-bold mt-4">+</span>}
                                        <div className="flex flex-col items-center">
                                          <span className="text-[11px] font-bold text-slate-600 leading-tight mb-0.5 truncate max-w-[74px]">
                                            {comp.labelMl}
                                          </span>
                                          <input
                                            type="number"
                                            inputMode="numeric"
                                            min={0}
                                            max={comp.max}
                                            disabled={isAbsent || isClassSubmittedLocked}
                                            value={compVal === null || compVal === undefined ? "" : compVal}
                                            placeholder={`/${comp.max}`}
                                            onChange={(e) => updateComponentPart(comp, e.target.value)}
                                            className={`w-14 sm:w-16 min-h-[44px] px-1 rounded-xl border text-center text-sm font-mono font-bold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-40 ${compColor}`}
                                          />
                                        </div>
                                      </React.Fragment>
                                    );
                                  })}
                                  <span className="text-slate-400 font-bold mt-4">=</span>
                                  <div className="flex flex-col items-center">
                                    <span className="text-[11px] font-bold text-slate-700 leading-tight mb-0.5">
                                      ആകെ
                                    </span>
                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      min={0}
                                      max={maxForSub}
                                      disabled={isAbsent || isClassSubmittedLocked}
                                      value={currentMark === null || currentMark === undefined ? "" : currentMark}
                                      placeholder={`/${maxForSub}`}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        const val = raw === "" ? null : Math.min(maxForSub, Math.max(0, Number(raw)));
                                        setHasUnsavedMarks(true);
                                        setMarksDraftMap((prev) => {
                                          const curr = prev[st.id] || {
                                            subjectMarks: {},
                                            subjectSubMarks: {},
                                            subjectComponentMarks: {},
                                            absentSubjects: [],
                                          };
                                          const nextSubParts = { ...(curr.subjectSubMarks || {}) };
                                          const nextCompAll = { ...(curr.subjectComponentMarks || {}) };
                                          delete nextSubParts[selectedSubject];
                                          delete nextCompAll[selectedSubject];
                                          return {
                                            ...prev,
                                            [st.id]: {
                                              ...curr,
                                              subjectMarks: { ...curr.subjectMarks, [selectedSubject]: val },
                                              subjectSubMarks: nextSubParts,
                                              subjectComponentMarks: nextCompAll,
                                            },
                                          };
                                        });
                                      }}
                                      className={`w-16 min-h-[44px] px-1.5 rounded-xl border text-center text-sm font-mono font-extrabold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-40 ${
                                        isFailed
                                          ? "border-rose-400 bg-white text-rose-700"
                                          : "border-slate-300 bg-white text-slate-900"
                                      }`}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={maxForSub}
                                  disabled={isAbsent || isClassSubmittedLocked}
                                  value={currentMark === null || currentMark === undefined ? "" : currentMark}
                                  placeholder={`/${maxForSub}`}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const val = raw === "" ? null : Math.min(maxForSub, Math.max(0, Number(raw)));
                                    setHasUnsavedMarks(true);
                                    setMarksDraftMap((prev) => {
                                      const curr = prev[st.id] || {
                                        subjectMarks: {},
                                        subjectSubMarks: {},
                                        subjectComponentMarks: {},
                                        absentSubjects: [],
                                      };
                                      return {
                                        ...prev,
                                        [st.id]: {
                                          ...curr,
                                          subjectMarks: { ...curr.subjectMarks, [selectedSubject]: val },
                                        },
                                      };
                                    });
                                  }}
                                  className={`w-20 min-h-[44px] px-2 rounded-xl border text-center text-base font-mono font-bold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-40 ${
                                    isFailed
                                      ? "border-rose-400 bg-white text-rose-700"
                                      : "border-slate-200 bg-slate-50 text-slate-900"
                                  }`}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </>
            ) : (
              /* ==================== STUDENT-WISE MARK ENTRY MODE ==================== */
              (() => {
                if (scopedStudents.length === 0) {
                  return (
                    <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-3">
                      <p className="text-xs font-semibold text-slate-500">
                        ഈ ക്ലാസിൽ വിദ്യാർത്ഥികളെ കണ്ടെത്തിയില്ല.
                      </p>
                      {canEditStudents && (
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setQuickEditStudent(null);
                              setIsQuickAddOpen(true);
                            }}
                            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95"
                          >
                            <Plus className="w-4 h-4" />
                            <span>കുട്ടിയെ ചേർക്കുക</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsUsthadSamasthaModalOpen(true)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-200 cursor-pointer transition active:scale-95"
                          >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                            <span>സമസ്ത CSV ഇംപോർട്ട്</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }

                const focusedIdx = Math.max(0, scopedStudents.findIndex((s) => s.id === selectedStudentId));
                const focusedStudent = scopedStudents[focusedIdx] || scopedStudents[0];
                const draft = marksDraftMap[focusedStudent.id] || {
                  subjectMarks: {},
                  subjectSubMarks: {},
                  subjectComponentMarks: {},
                  absentSubjects: [],
                };
                const evalRes = calculateStudentOverallResult(
                  draft.subjectMarks,
                  examSettings,
                  undefined,
                  draft.absentSubjects,
                  assignedClass,
                  activeExamTerm
                );
                const filledCount = classSubjects.filter(
                  (sub) =>
                    draft.absentSubjects.includes(sub) ||
                    (typeof draft.subjectMarks[sub] === "number" && draft.subjectMarks[sub] !== null)
                ).length;

                return (
                  <div className="space-y-3">
                    {/* Student Navigator & Live Evaluation Summary Bar */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 space-y-3 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-4">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <button
                          type="button"
                          disabled={focusedIdx <= 0}
                          onClick={() => focusedIdx > 0 && setSelectedStudentId(scopedStudents[focusedIdx - 1].id)}
                          aria-label="മുൻ കുട്ടി"
                          className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 text-slate-700 font-bold flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="flex-1 min-w-0">
                          <select
                            value={focusedStudent.id}
                            onChange={(e) => setSelectedStudentId(e.target.value)}
                            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                          >
                            {scopedStudents.map((st, sIdx) => (
                              <option key={st.id} value={st.id}>
                                #{String(st.rollNo || st.rollNumber || sIdx + 1).padStart(2, "0")} · {st.name}
                                {st.admissionNumber ? ` (${st.admissionNumber})` : ""}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={focusedIdx >= scopedStudents.length - 1}
                          onClick={() =>
                            focusedIdx < scopedStudents.length - 1 &&
                            setSelectedStudentId(scopedStudents[focusedIdx + 1].id)
                          }
                          aria-label="അടുത്ത കുട്ടി"
                          className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 text-slate-700 font-bold flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Live Totals & Progress Metadata */}
                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-x-4 gap-y-1.5 text-xs border-t lg:border-t-0 pt-2.5 lg:pt-0 border-slate-100 shrink-0 tabular-nums">
                        <span className="font-mono font-bold text-slate-500">
                          {focusedIdx + 1} / {scopedStudents.length} കുട്ടി
                        </span>
                        <span className="text-slate-600 font-semibold">
                          വിഷയങ്ങൾ: <strong className="font-mono text-slate-900">{filledCount}/{classSubjects.length}</strong>
                        </span>
                        <span className="text-slate-600 font-semibold">
                          ആകെ: <strong className="font-mono text-emerald-700">{evalRes.totalMarks}/{evalRes.maxTotalMarks}</strong> ({evalRes.percentage}%)
                        </span>
                        <span
                          className={`font-extrabold whitespace-nowrap ${
                            evalRes.isPending
                              ? "text-slate-500"
                              : isMarksPendingSync
                              ? "text-amber-700"
                              : evalRes.overallResult === "passed"
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {evalRes.isPending
                            ? "മാർക്ക് നൽകുക"
                            : isMarksPendingSync
                            ? `⏳ സിങ്ക് ബാക്കി (${evalRes.grade})`
                            : evalRes.overallResult === "passed"
                            ? `✓ വിജയിച്ചു (${evalRes.grade})`
                            : `✕ തോറ്റു (${evalRes.grade})`}
                        </span>
                      </div>
                    </div>

                    {/* All Subjects Grid for Selected Student (1-col Mobile, 2-col Laptop 0-Scroll) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                      {classSubjects.map((sub) => {
                        const resolved = resolveSubjectAssessment(sub, assignedClass, activeExamTerm, examSettings);
                        const components = resolved.components;
                        const hasSplit = resolved.hasSplit && components.length > 1;
                        const currentMark = draft.subjectMarks[sub];
                        const isAbsent = draft.absentSubjects.includes(sub);
                        const maxForSub = resolved.maxMark;
                        const passForSub = resolved.passMark;
                        const isFailed = !isAbsent && typeof currentMark === "number" && currentMark < passForSub;

                        const updateStudentSubjectComponent = (comp: SubjectAssessmentComponent, raw: string) => {
                          if (!hasSplit) return;
                          const parsed = raw === "" ? null : Math.min(comp.max, Math.max(0, Number(raw)));
                          setHasUnsavedMarks(true);
                          setMarksDraftMap((prev) => {
                            const curr = prev[focusedStudent.id] || {
                              subjectMarks: {},
                              subjectSubMarks: {},
                              subjectComponentMarks: {},
                              absentSubjects: [],
                            };
                            const nextCompMap: Record<string, number | null> = {};
                            components.forEach((c, cIdx) => {
                              nextCompMap[c.id] =
                                c.id === comp.id ? parsed : getStudentComponentMarkValue(curr, sub, c, cIdx);
                            });
                            const hasAny = components.some((c) => typeof nextCompMap[c.id] === "number");
                            const combined = hasAny
                              ? Math.min(
                                  maxForSub,
                                  components.reduce((sum, c) => sum + (nextCompMap[c.id] ?? 0), 0)
                                )
                              : null;
                            const nextSubParts = { ...(curr.subjectSubMarks || {}) };
                            if (components.length === 2) {
                              nextSubParts[sub] = {
                                main: nextCompMap[components[0].id] ?? null,
                                sub: nextCompMap[components[1].id] ?? null,
                              };
                            }
                            return {
                              ...prev,
                              [focusedStudent.id]: {
                                ...curr,
                                subjectMarks: { ...curr.subjectMarks, [sub]: combined },
                                subjectSubMarks: nextSubParts,
                                subjectComponentMarks: {
                                  ...(curr.subjectComponentMarks || {}),
                                  [sub]: nextCompMap,
                                },
                              },
                            };
                          });
                        };

                        return (
                          <div
                            key={sub}
                            className={`p-3 rounded-2xl border flex ${
                              hasSplit ? "flex-col sm:flex-row sm:items-center" : "items-center"
                            } justify-between gap-2.5 transition ${
                              isAbsent
                                ? "bg-amber-50/70 border-amber-200"
                                : isFailed
                                ? "bg-rose-50 border-rose-300"
                                : typeof currentMark === "number"
                                ? "bg-emerald-50/50 border-emerald-200"
                                : "bg-white border-slate-200"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-slate-900 truncate">{sub}</p>
                              <p className="text-[11px] font-mono text-slate-500 tabular-nums flex flex-wrap items-center gap-x-2">
                                <span>
                                  Max: {maxForSub} · Pass: {passForSub}
                                </span>
                                {isAbsent && (
                                  <span className="font-sans text-amber-700 font-bold">· ഹാജരില്ല</span>
                                )}
                                {isFailed && (
                                  <span className="font-sans text-rose-700 font-bold">· തോറ്റു</span>
                                )}
                              </p>
                            </div>

                            <div className={`flex flex-wrap items-center ${hasSplit ? "justify-start sm:justify-end" : "justify-end"} gap-1.5 shrink-0`}>
                              <button
                                type="button"
                                disabled={isClassSubmittedLocked}
                                onClick={() => {
                                  if (isClassSubmittedLocked) return;
                                  setHasUnsavedMarks(true);
                                  setMarksDraftMap((prev) => {
                                    const curr = prev[focusedStudent.id] || {
                                      subjectMarks: {},
                                      subjectSubMarks: {},
                                      subjectComponentMarks: {},
                                      absentSubjects: [],
                                    };
                                    const nextAbs = isAbsent
                                      ? curr.absentSubjects.filter((s) => s !== sub)
                                      : [...curr.absentSubjects, sub];
                                    const nextSubs = { ...curr.subjectMarks };
                                    const nextSubParts = { ...(curr.subjectSubMarks || {}) };
                                    const nextCompAll = { ...(curr.subjectComponentMarks || {}) };
                                    if (!isAbsent) {
                                      nextSubs[sub] = null;
                                      delete nextSubParts[sub];
                                      delete nextCompAll[sub];
                                    }
                                    return {
                                      ...prev,
                                      [focusedStudent.id]: {
                                        ...curr,
                                        subjectMarks: nextSubs,
                                        subjectSubMarks: nextSubParts,
                                        subjectComponentMarks: nextCompAll,
                                        absentSubjects: nextAbs,
                                      },
                                    };
                                  });
                                }}
                                className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                  isAbsent
                                    ? "bg-amber-600 text-white border-amber-600"
                                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                AB
                              </button>

                              {hasSplit ? (
                                <div className="flex flex-wrap items-end gap-1.5">
                                  {components.map((comp, cIdx) => {
                                    const compVal = getStudentComponentMarkValue(draft, sub, comp, cIdx);
                                    const compColor =
                                      comp.kind === "ce"
                                        ? "border-slate-300 bg-slate-50"
                                        : comp.kind === "practical" || comp.kind === "sub_paper"
                                        ? "border-amber-200 bg-amber-50/70"
                                        : "border-emerald-200 bg-white";
                                    return (
                                      <React.Fragment key={comp.id}>
                                        {cIdx > 0 && <span className="text-slate-400 text-xs font-bold mb-3">+</span>}
                                        <div className="flex flex-col items-center">
                                          <span className="text-[11px] font-bold text-slate-600 leading-tight mb-0.5 truncate max-w-[68px]">
                                            {comp.labelMl}
                                          </span>
                                          <input
                                            type="number"
                                            inputMode="numeric"
                                            min={0}
                                            max={comp.max}
                                            disabled={isAbsent || isClassSubmittedLocked}
                                            value={compVal === null || compVal === undefined ? "" : compVal}
                                            placeholder={`/${comp.max}`}
                                            title={`${comp.labelMl} (Max ${comp.max})`}
                                            onChange={(e) => updateStudentSubjectComponent(comp, e.target.value)}
                                            className={`w-14 min-h-[44px] px-1 rounded-xl border text-center text-sm font-mono font-bold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-40 ${compColor}`}
                                          />
                                        </div>
                                      </React.Fragment>
                                    );
                                  })}
                                  <span className="text-slate-400 text-xs font-bold mb-3">=</span>
                                  <div className="flex flex-col items-center">
                                    <span className="text-[11px] font-bold text-slate-700 leading-tight mb-0.5">
                                      ആകെ
                                    </span>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={maxForSub}
                                    disabled={isAbsent || isClassSubmittedLocked}
                                    value={currentMark === null || currentMark === undefined ? "" : currentMark}
                                    placeholder={`/${maxForSub}`}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      const val = raw === "" ? null : Math.min(maxForSub, Math.max(0, Number(raw)));
                                      setHasUnsavedMarks(true);
                                      setMarksDraftMap((prev) => {
                                        const curr = prev[focusedStudent.id] || {
                                          subjectMarks: {},
                                          subjectSubMarks: {},
                                          subjectComponentMarks: {},
                                          absentSubjects: [],
                                        };
                                        const nextSubParts = { ...(curr.subjectSubMarks || {}) };
                                        const nextCompAll = { ...(curr.subjectComponentMarks || {}) };
                                        delete nextSubParts[sub];
                                        delete nextCompAll[sub];
                                        return {
                                          ...prev,
                                          [focusedStudent.id]: {
                                            ...curr,
                                            subjectMarks: { ...curr.subjectMarks, [sub]: val },
                                            subjectSubMarks: nextSubParts,
                                            subjectComponentMarks: nextCompAll,
                                          },
                                        };
                                      });
                                    }}
                                      className={`w-14 min-h-[44px] px-1 rounded-xl border text-center text-sm font-mono font-extrabold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-40 ${
                                        isFailed
                                          ? "border-rose-400 bg-white text-rose-700"
                                          : "border-slate-300 bg-white text-slate-900"
                                      }`}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={maxForSub}
                                  disabled={isAbsent || isClassSubmittedLocked}
                                  value={currentMark === null || currentMark === undefined ? "" : currentMark}
                                  placeholder={`/${maxForSub}`}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const val = raw === "" ? null : Math.min(maxForSub, Math.max(0, Number(raw)));
                                    setHasUnsavedMarks(true);
                                    setMarksDraftMap((prev) => {
                                      const curr = prev[focusedStudent.id] || {
                                        subjectMarks: {},
                                        subjectSubMarks: {},
                                        subjectComponentMarks: {},
                                        absentSubjects: [],
                                      };
                                      return {
                                        ...prev,
                                        [focusedStudent.id]: {
                                          ...curr,
                                          subjectMarks: { ...curr.subjectMarks, [sub]: val },
                                        },
                                      };
                                    });
                                  }}
                                  className={`w-20 min-h-[44px] px-2 rounded-xl border bg-white text-center text-base font-mono font-bold outline-none focus:border-emerald-500 tabular-nums disabled:opacity-40 ${
                                    isFailed
                                      ? "border-rose-400 text-rose-700"
                                      : "border-slate-200 text-slate-900"
                                  }`}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Attendance Input Bar for Selected Student */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-bold text-slate-700">
                        ഹാജർ നില · {focusedStudent.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-500 font-semibold">ഹാജർ ദിനങ്ങൾ</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={365}
                          disabled={isClassSubmittedLocked}
                          value={draft.daysPresent ?? ""}
                          placeholder="ഉദാ: 175"
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : Math.max(0, Number(e.target.value));
                            setHasUnsavedMarks(true);
                            setMarksDraftMap((prev) => ({
                              ...prev,
                              [focusedStudent.id]: {
                                ...(prev[focusedStudent.id] || { subjectMarks: {}, absentSubjects: [] }),
                                daysPresent: val,
                              },
                            }));
                          }}
                          className="w-20 min-h-[44px] px-2 rounded-xl border border-slate-200 bg-slate-50 text-center text-sm font-mono font-bold tabular-nums outline-none focus:border-emerald-500 disabled:opacity-50"
                        />
                        <span className="text-slate-400 font-bold">/</span>
                        <label className="text-[11px] text-slate-500 font-semibold">ആകെ</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={365}
                          disabled={isClassSubmittedLocked || !canEditWorkingDays}
                          value={draft.totalWorkingDays ?? currentClassWorkingDays}
                          placeholder={String(currentClassWorkingDays)}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : Math.max(0, Number(e.target.value));
                            setHasUnsavedMarks(true);
                            setMarksDraftMap((prev) => ({
                              ...prev,
                              [focusedStudent.id]: {
                                ...(prev[focusedStudent.id] || { subjectMarks: {}, absentSubjects: [] }),
                                totalWorkingDays: val,
                              },
                            }));
                          }}
                          className="w-20 min-h-[44px] px-2 rounded-xl border border-slate-200 bg-slate-50 text-center text-sm font-mono font-bold tabular-nums outline-none focus:border-emerald-500 disabled:opacity-50"
                        />
                      </div>
                    </div>

                    {/* Quick Prev/Next Footer Bar (Thumb-friendly on Mobile & Easy Step on Laptop) */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={focusedIdx <= 0}
                        onClick={() => focusedIdx > 0 && setSelectedStudentId(scopedStudents[focusedIdx - 1].id)}
                        className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>മുൻ കുട്ടി</span>
                      </button>

                      <button
                        type="button"
                        disabled={focusedIdx >= scopedStudents.length - 1}
                        onClick={() =>
                          focusedIdx < scopedStudents.length - 1 &&
                          setSelectedStudentId(scopedStudents[focusedIdx + 1].id)
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>അടുത്ത കുട്ടി</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })()
            ))}

            {/* MARKS SUB-TAB 2: PENDING TRACKER & WITHHELD MANAGER */}
            {marksSubTab === "pending_withheld" && (
              <div className="space-y-4">
                {/* Pending By Subject */}
                <div className="bg-white border border-slate-200 rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold">വിഷയം തിരിച്ചുള്ള മാർക്ക് ബാക്കി കണക്ക്</h3>
                    <span className="text-xs font-mono font-bold text-rose-600 tabular-nums">
                      ആകെ ബാക്കി: {marksMetrics.pendingSlots}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {marksMetrics.pendingBySubject.map((item) => (
                      <button
                        key={item.subject}
                        type="button"
                        onClick={() => {
                          setSelectedSubject(item.subject);
                          setMarkEntryMode("subject");
                          setShowPendingMarksOnly(item.pendingCount > 0);
                          setMarksSubTab("entry");
                        }}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          item.pendingCount > 0
                            ? "bg-rose-50/60 border-rose-200 hover:bg-rose-50"
                            : isMarksPendingSync
                            ? "bg-amber-50/60 border-amber-200"
                            : "bg-emerald-50/40 border-emerald-200"
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 truncate">{item.subject}</p>
                        <p className={`text-xs font-mono font-extrabold tabular-nums mt-0.5 ${
                          item.pendingCount > 0
                            ? "text-rose-700"
                            : isMarksPendingSync
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}>
                          {item.pendingCount > 0
                            ? `${item.pendingCount} കുട്ടികൾ ബാക്കി`
                            : isMarksPendingSync
                            ? "⏳ ക്ലൗഡ് സിങ്ക് ബാക്കി"
                            : "പൂർത്തിയായി ✓"}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pending By Student */}
                <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
                  <div className="px-4 py-3 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800">
                      മാർക്ക് എൻട്രി ബാക്കിയുള്ള വിദ്യാർത്ഥികൾ ({marksMetrics.pendingStudents.length})
                    </span>
                  </div>
                  {marksMetrics.pendingStudents.length === 0 ? (
                    <div className="p-6 text-center text-xs font-bold text-emerald-700">
                      മുഴുവൻ കുട്ടികളുടെയും എല്ലാ വിഷയങ്ങളും എൻട്രി പൂർത്തിയാക്കി!
                    </div>
                  ) : (
                    marksMetrics.pendingStudents.map(({ student: st, missingSubjects }) => (
                      <div key={st.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{st.name}</p>
                          <p className="text-xs text-rose-600 font-semibold">
                            ബാക്കിയുള്ള വിഷയങ്ങൾ: {missingSubjects.join(", ")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(st.id);
                            setMarkEntryMode("student");
                            setMarksSubTab("entry");
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shrink-0 self-start sm:self-center"
                        >
                          മാർക്ക് നൽകുക
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Withheld Manager */}
                <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
                  <div className="px-4 py-3 bg-amber-50/60 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                        ഫലം തടഞ്ഞുവെച്ചവർ / വിത്ത്ഹെൽഡ് ({marksMetrics.withheldList.length})
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        {canManageWithheld
                          ? "നിങ്ങൾക്ക് കുട്ടികളെ വിത്ത്ഹെൽഡ് ചെയ്യാനും റിലീസ് ചെയ്യാനും സദർ അനുമതിയുണ്ട്."
                          : "വിത്ത്ഹെൽഡ് ലിസ്റ്റ് കാണാം; മാറ്റാൻ സദർ ഉസ്താദിന്റെ അനുമതി ആവശ്യമാണ്."}
                      </p>
                    </div>
                    {canManageWithheld && !isClassSubmittedLocked && scopedStudents.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          const target = scopedStudents.find((s) => s.id === e.target.value);
                          if (target) {
                            setWithholdReasonDraft("ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)");
                            setWithholdTargetStudent(target);
                          }
                        }}
                        className="min-h-[44px] px-3 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-900 outline-none cursor-pointer"
                      >
                        <option value="">+ കുട്ടിയെ വിത്ത്ഹെൽഡ് ചെയ്യുക</option>
                        {scopedStudents
                          .filter((s) => resultEntryByStudentId.get(s.id)?.status !== "withheld")
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>

                  {marksMetrics.withheldList.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      നിലവിൽ വിത്ത്ഹെൽഡ് ചെയ്ത കുട്ടികളാരും ഇല്ല.
                    </div>
                  ) : (
                    marksMetrics.withheldList.map(({ student: st, entry }) => (
                      <div key={st.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">{st.name}</p>
                          <p className="text-xs text-amber-800 font-medium mt-0.5">
                            കാരണം: {entry.withheldReason || "ഫീസ് കുടിശ്ശിക"}
                          </p>
                        </div>
                        {canManageWithheld && !isClassSubmittedLocked ? (
                          <button
                            type="button"
                            disabled={isSavingPatch}
                            onClick={() => handleToggleStudentWithheld(st, false)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>വിത്ത്ഹെൽഡ് ഒഴിവാക്കുക</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-bold text-slate-500">
                            {isClassSubmittedLocked ? "ക്ലാസ് ലോക്കാണ്" : "സദർ ലോക്ക് ചെയ്തത്"}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* MARKS SUB-TAB 3: TABULATION PREVIEW, A4 PRINT & RESULT SHARE */}
            {marksSubTab === "tabulation" && (
              <div className="space-y-4">
                <div className="print:hidden bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      ക്ലാസ്സ് ടാബുലേഷൻ രജിസ്റ്റർ & പ്രിന്റ് (A4 Sheet)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      മുഴുവൻ വിഷയങ്ങളും %, ഗ്രേഡ്, ഫലം, ഹാജർ എന്നിവയടങ്ങിയ പ്രിന്റബിൾ ഷീറ്റ്
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const url = buildParentPortalUrl(resolvedInstForLinks, {
                          madrasa: portalState?.madrasaProfile?.madrasaRegNo || portalState?.madrasaProfile?.madrasaName,
                          classLevel: assignedClass,
                          division: assignedDiv,
                          tab: "results",
                        });
                        const msg = `*${portalState?.madrasaProfile?.madrasaName || "മദ്റസ"}* · ${activeCohortFull} പരീക്ഷാ ഫലം പരിശോധിക്കാൻ ഈ ലിങ്ക് തുറക്കുക:\n${url}`;
                        handleCopyOrShareWhatsApp(
                          undefined,
                          msg,
                          "റിസൾട്ട് ലിങ്ക് ക്ലിപ്പ്ബോർഡിൽ കോപ്പി ചെയ്തു!"
                        );
                      }}
                      className="min-h-[44px] px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>റിസൾട്ട് ലിങ്ക് കോപ്പി</span>
                    </button>
                    {canPrintClassReports ? (
                      <button
                        type="button"
                        onClick={() => {
                          document.body.classList.add("print-landscape");
                          const cleanup = () => {
                            document.body.classList.remove("print-landscape");
                            window.removeEventListener("afterprint", cleanup);
                          };
                          window.addEventListener("afterprint", cleanup);
                          window.setTimeout(() => {
                            window.print();
                            window.setTimeout(cleanup, 1200);
                          }, 80);
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>ടാബുലേഷൻ പ്രിന്റ് / PDF</span>
                      </button>
                    ) : (
                      <span className="min-h-[44px] px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        <span>പ്രിന്റ് അനുമതി സദർ നിയന്ത്രിച്ചിരിക്കുന്നു</span>
                      </span>
                    )}
                  </div>
                </div>

                <UsthadTabulationRegisterSheet
                  madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ"}
                  madrasaPlace={portalState?.madrasaProfile?.madrasaPlace}
                  madrasaRegNo={portalState?.madrasaProfile?.madrasaRegNo}
                  academicYear={portalState?.madrasaProfile?.academicYear}
                  examTitle={portalState?.examTitle || "പരീക്ഷാ ഫലം"}
                  examTerm={activeExamTerm}
                  assignedClass={assignedClass}
                  assignedDiv={assignedDiv}
                  usthadName={loggedInUsthad.name}
                  students={scopedStudents}
                  resultEntries={classResultEntries}
                  classSubjects={classSubjects}
                  examSettings={examSettings}
                  marksDraftMap={marksDraftMap}
                />
              </div>
            )}

            {/* Mobile Floating Save Bar when scrolling with unsaved marks */}
            {hasUnsavedMarks && !isClassSubmittedLocked && marksSubTab === "entry" && (
              <div className="print:hidden md:hidden fixed bottom-[76px] left-3 right-3 z-30 flex justify-center pointer-events-none">
                <button
                  type="button"
                  disabled={isSavingPatch}
                  onClick={handleSaveClassMarks}
                  className={`pointer-events-auto w-full max-w-sm min-h-[46px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-75 text-white text-xs font-extrabold shadow-xl flex items-center justify-center gap-2 cursor-pointer transition ${
                    isSavingPatch ? "btn-saving-active" : ""
                  }`}
                >
                  <SavingButtonContent
                    isSaving={isSavingPatch}
                    savingLabel="മാർക്കുകൾ സേവ് ചെയ്യുന്നു..."
                    idleLabel="സേവ് ചെയ്യാത്ത മാറ്റങ്ങൾ · ഇപ്പോൾ സേവ് ചെയ്യുക"
                    icon={<Save className="w-4 h-4 shrink-0" />}
                  />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: TARBIYAH COMPLETE SUITE ==================== */}
        {activeTab === "tarbiyah" && canManageTarbiyah && !activeTarbiyahCycle && (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2 shadow-2xs">
            <HeartHandshake className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {activeCohortFull} ക്ലാസ്സിന് സജീവ തർബിയ്യത്ത് ടേമുകൾ ഇല്ല
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              നിലവിൽ സദർ ഉസ്താദ് ഈ ക്ലാസ്സിനായി തർബിയ്യത്ത് മൂല്യനിർണ്ണയം അസൈൻ ചെയ്തിട്ടില്ല.
            </p>
          </div>
        )}

        {activeTab === "tarbiyah" && canManageTarbiyah && activeTarbiyahCycle && (
          <div className="space-y-4">
            {isGamifiedTarbiyah && <TarbiyahFlyingParticles particles={tarbiyahParticles} />}
            <div className="print:hidden space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold">
                    തർബിയ്യത്ത് മൂല്യനിർണ്ണയം · {activeCohortFull}
                  </h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {activeTarbiyahCycle?.title || "തർബിയ്യത്ത് ടേം"} · {teacherQuestions.length} അധ്യാപക ചോദ്യങ്ങൾ · ഉസ്താദ് {tarbiyahAnalytics.usthadDoneCount}/{scopedStudents.length} · രക്ഷിതാവ് {tarbiyahAnalytics.parentDoneCount}/{scopedStudents.length}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isGamifiedTarbiyah && (
                    <button
                      type="button"
                      onClick={handleToggleTarbiyahMute}
                      aria-label={tarbiyahSfxMuted ? "ശബ്ദവും വൈബ്രേഷനും ഓൺ ചെയ്യുക" : "ശബ്ദവും വൈബ്രേഷനും മ്യൂട്ട് ചെയ്യുക"}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        tarbiyahSfxMuted
                          ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          : "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                      }`}
                    >
                      {tarbiyahSfxMuted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
                      <span>{tarbiyahSfxMuted ? "മ്യൂട്ട്" : "ശബ്ദം"}</span>
                    </button>
                  )}

                  {tarbiyahCyclesList.length > 1 && (
                    <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200 overflow-x-auto max-w-full">
                      {tarbiyahCyclesList.map((cy: any) => {
                        const isCur = cy.id === activeTarbiyahCycle?.id;
                        return (
                          <button
                            key={cy.id}
                            type="button"
                            onClick={() => handleSelectTarbiyahCycle(cy)}
                            className={`min-h-[44px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                              isCur ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {cy.title || "തർബിയ്യത്ത് ടേം"}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {isClassSubmittedLocked ? (
                <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center gap-2 text-xs font-bold text-indigo-950">
                  <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>ഈ ക്ലാസ് സബ്മിറ്റ് ചെയ്ത് ലോക്ക് ചെയ്തതിനാൽ അധ്യാപക തർബിയ്യത്ത് സ്കോറുകൾ നിലവിൽ മാറ്റാനാവില്ല.</span>
                </div>
              ) : isTarbiyahTeacherNotStarted ? (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-950">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      അധ്യാപക തർബിയ്യത്ത് എൻട്രി ആരംഭിക്കുന്ന സമയം:{" "}
                      <span className="font-mono">
                        {formatDeadlineDisplayMl(activeTarbiyahCycle.teacherStartDate!)}
                      </span>
                    </span>
                  </div>
                  <LiveCountdownTimer
                    refreshNonce={timerRefreshTick}
                    target={activeTarbiyahCycle.teacherStartDate!}
                    label="തുറക്കാൻ:"
                    variant="compact"
                    tone="amber"
                    expiredLabel="ഇപ്പോൾ തുറന്നു"
                    refreshLabel="റീഫ്രഷ് ചെയ്യുക"
                    onRefresh={handleInPlaceTimerRefresh}
                  />
                </div>
              ) : isTarbiyahTeacherLocked ? (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs font-bold text-amber-950">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>സദർ ഉസ്താദ് ഈ ടേമിലെ അധ്യാപക തർബിയ്യത്ത് എൻട്രി വിൻഡോ ക്ലോസ് ചെയ്തിരിക്കുന്നു.</span>
                </div>
              ) : null}

              {/* Parent Tarbiyah Deadline Auto-Lock Status & Class Unlock Control */}
              {(() => {
                const parentLockEval = evaluateParentEntryLockStatus(activeTarbiyahCycle, assignedClass);
                const canUsthadUnlockHere =
                  canUnlockParentEntry && activeTarbiyahCycle?.allowUsthadParentUnlock === true;
                const clsOverride = activeTarbiyahCycle?.classParentOverrides?.[assignedClass];
                const isClsOverridden =
                  Boolean(clsOverride?.isOpen) &&
                  (!clsOverride?.extendedUntil || !isDeadlineExpired(clsOverride.extendedUntil));

                return (
                  <div
                    className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                      parentLockEval.isLocked
                        ? "bg-amber-50 border-amber-200 text-amber-950"
                        : "bg-white border-slate-200 text-slate-800"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {parentLockEval.isLocked ? (
                        <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-1">
                        <span className="font-extrabold block">
                          രക്ഷിതാക്കളുടെ തർബിയ്യത്ത് സമയം:{" "}
                          {parentLockEval.isLocked
                            ? "അവസാനിച്ചു (ലോക്കാണ്)"
                            : isClsOverridden
                            ? `അൺലോക്ക് ഓവർറൈഡ് സജീവം (വരെ: ${parentLockEval.effectiveDeadline ? formatDeadlineDisplayMl(parentLockEval.effectiveDeadline) : "തുറന്നു"})`
                            : `തുറന്നിരിക്കുന്നു (അവസാന സമയം: ${parentLockEval.effectiveDeadline ? formatDeadlineDisplayMl(parentLockEval.effectiveDeadline) : "പരിധി ഇല്ല"})`}
                        </span>
                        <div className="flex flex-wrap items-center gap-3">
                          {!parentLockEval.isLocked && parentLockEval.effectiveDeadline && (
                            <LiveCountdownTimer
                              refreshNonce={timerRefreshTick}
                              target={parentLockEval.effectiveDeadline}
                              label="പാരന്റ്:"
                              variant="compact"
                              tone="emerald"
                              expiredLabel="സമയം കഴിഞ്ഞു"
                              refreshLabel="റീഫ്രഷ്"
                              onRefresh={handleInPlaceTimerRefresh}
                            />
                          )}
                          {!isTarbiyahTeacherLocked && activeTarbiyahCycle?.teacherDeadline && (
                            <LiveCountdownTimer
                              refreshNonce={timerRefreshTick}
                              target={activeTarbiyahCycle.teacherDeadline}
                              label="ഉസ്താദ്:"
                              variant="compact"
                              tone="indigo"
                              expiredLabel="സമയം കഴിഞ്ഞു"
                              refreshLabel="റീഫ്രഷ്"
                              onRefresh={handleInPlaceTimerRefresh}
                            />
                          )}
                        </div>
                        <span className="text-[11px] opacity-80 block">
                          {canUsthadUnlockHere
                            ? "ലോക്കായ ക്ലാസ്സോ തിരഞ്ഞെടുത്ത കുട്ടിയെയോ നിങ്ങൾക്ക് അൺലോക്ക് ചെയ്തു കൊടുക്കാം."
                            : "അൺലോക്ക് അനുമതി സദർ ഉസ്താദിന് മാത്രമാണ് നിയന്ത്രിച്ചിരിക്കുന്നത്."}
                        </span>
                      </div>
                    </div>

                    {canUsthadUnlockHere && (
                      <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
                        {isClsOverridden ? (
                          <button
                            type="button"
                            disabled={isSavingPatch}
                            onClick={() => handleParentWindowOverride({ scope: "class", isOpen: false })}
                            className="min-h-[44px] px-3 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer"
                          >
                            {assignedClass} അൺലോക്ക് ഒഴിവാക്കുക
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isSavingPatch}
                            onClick={() => setIsUnlockParentClassModalOpen(true)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>ഈ ക്ലാസ്സിലെ മുഴുവൻ കുട്ടികൾക്കും അൺലോക്ക്</span>
                          </button>
                        )}
                        <span className="text-[11px] opacity-80 leading-snug">
                          {assignedClass} ക്ലാസ്സിലെ രക്ഷിതാക്കൾക്ക് മാത്രം തുറക്കും (മറ്റ് ക്ലാസ്സുകളെ ബാധിക്കില്ല)
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Compact Tarbiyah Summary Bar + Collapsible Details */}
              <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-700">
                  <span className="text-emerald-700 font-extrabold tabular-nums">
                    ഉസ്താദ്: {tarbiyahAnalytics.usthadDoneCount}/{scopedStudents.length}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-emerald-700 tabular-nums">രക്ഷിതാവ്: {tarbiyahAnalytics.parentDoneCount}/{scopedStudents.length}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-rose-600 tabular-nums">ബാക്കി: {tarbiyahAnalytics.pendingParents.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTarbiyahDetails((v) => !v)}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition"
                >
                  <span>{showTarbiyahDetails ? "ചുരുക്കുക" : "വിശദാംശങ്ങൾ"}</span>
                  <span className="font-mono text-[10px]">{showTarbiyahDetails ? "▴" : "▾"}</span>
                </button>
              </div>

              {showTarbiyahDetails && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-fadeIn">
                  <div className="bg-white border border-slate-200 rounded-2xl p-3">
                    <span className="text-[11px] font-semibold text-slate-500 block">ഉസ്താദ് പൂർത്തിയായത്</span>
                    <span className="text-lg font-extrabold font-mono text-emerald-700 tabular-nums">
                      {tarbiyahAnalytics.usthadDoneCount} / {scopedStudents.length}
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-3">
                    <span className="text-[11px] font-semibold text-slate-500 block">രക്ഷിതാവ് സമർപ്പിച്ചത്</span>
                    <span className="text-lg font-extrabold font-mono text-emerald-700 tabular-nums">
                      {tarbiyahAnalytics.parentDoneCount} / {scopedStudents.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTarbiyahPendingFilter("parent_pending");
                      setTarbiyahSubTab("pending_reminders");
                    }}
                    className="bg-white border border-slate-200 hover:border-rose-300 rounded-2xl p-3 text-left cursor-pointer"
                  >
                    <span className="text-[11px] font-semibold text-slate-500 block">രക്ഷിതാവ് ബാക്കി</span>
                    <span className="text-lg font-extrabold font-mono text-rose-600 tabular-nums">
                      {tarbiyahAnalytics.pendingParents.length} പേർ
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTarbiyahSubTab("rank_print")}
                    className="bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-3 text-left cursor-pointer"
                  >
                    <span className="text-[11px] font-semibold text-slate-500 block">ക്ലാസ്സ് 1st റാങ്ക്</span>
                    <span className="text-xs font-extrabold text-amber-700 truncate block mt-1">
                      {tarbiyahAnalytics.rankedRows[0]?.student.name || "—"}
                    </span>
                  </button>
                </div>
              )}

              {/* Tarbiyah Sub-Tabs (Clean Segmented Control) */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="p-1 rounded-2xl bg-slate-100/90 border border-slate-200/80 flex items-center gap-1 overflow-x-auto max-w-full shadow-2xs">
                  {[
                    { id: "entry", label: "മൂല്യനിർണ്ണയം" },
                    {
                      id: "pending_reminders",
                      label: "ബാക്കി & റിമൈൻഡർ",
                      badge: tarbiyahAnalytics.pendingParents.length + tarbiyahAnalytics.pendingUsthad.length,
                    },
                    { id: "rank_print", label: "റാങ്ക് ലിസ്റ്റ് & പ്രിന്റ്" },
                  ].map((tab) => {
                    const isCur = tarbiyahSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTarbiyahSubTab(tab.id as any)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                          isCur
                            ? "bg-white text-slate-950 shadow-xs"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
                        }`}
                      >
                        <span>{tab.label}</span>
                        {tab.badge !== undefined && tab.badge > 0 && (
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                              isCur ? "bg-rose-100 text-rose-800 font-black" : "bg-slate-200/80 text-slate-700"
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {tarbiyahSubTab === "entry" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        aria-label="തർബിയ്യത്ത് തീയതി"
                        value={selectedTarbiyahDateYmd}
                        min={String(activeTarbiyahCycle?.startDate || "").slice(0, 10) || undefined}
                        max={todayTarbiyahWallYmd}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const clamped = val > todayTarbiyahWallYmd ? todayTarbiyahWallYmd : val;
                          if (hasUnsavedTarbiyah) {
                            showToast("തീയതി മാറ്റുന്നതിന് മുമ്പ് നിലവിലുള്ള മാറ്റങ്ങൾ സേവ് ചെയ്യുക.", "error");
                            return;
                          }
                          setSelectedTarbiyahDateYmd(clamped);
                          reloadTarbiyahDraftsForCycleAndDate(activeTarbiyahCycle, clamped);
                        }}
                        className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900 shadow-2xs"
                      />
                      {isPastTarbiyahDate && (
                        <button
                          type="button"
                          onClick={() => {
                            if (hasUnsavedTarbiyah) {
                              showToast("ആദ്യം നിലവിലുള്ള മാറ്റങ്ങൾ സേവ് ചെയ്യുക.", "error");
                              return;
                            }
                            setSelectedTarbiyahDateYmd(todayTarbiyahWallYmd);
                            reloadTarbiyahDraftsForCycleAndDate(activeTarbiyahCycle, todayTarbiyahWallYmd);
                          }}
                          className="min-h-[40px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          ഇന്ന്
                        </button>
                      )}
                    </div>
                    <div className="p-1 rounded-2xl bg-slate-100/90 border border-slate-200/80 inline-flex items-center gap-1 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setTarbiyahEntryFilter("all")}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                          tarbiyahEntryFilter === "all" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        എല്ലാവരും
                      </button>
                      <button
                        type="button"
                        onClick={() => setTarbiyahEntryFilter("pending_usthad")}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold cursor-pointer transition tabular-nums flex items-center gap-1 ${
                          tarbiyahEntryFilter === "pending_usthad" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <span>ബാക്കി</span>
                        <span className="font-mono text-[10px] bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded-md font-bold">
                          {tarbiyahAnalytics.savedPendingUsthad.length}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {tarbiyahSubTab === "entry" && isSelectedTarbiyahDatePublishLocked && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs font-bold text-rose-900">
                <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                <span>ഈ തീയതിയിലെ ({selectedTarbiyahDateYmd}) റിസൾട്ട് സദർ ഉസ്താദ് പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു. മാറ്റങ്ങൾ അനുവദനീയമല്ല.</span>
              </div>
            )}
            {tarbiyahSubTab === "entry" &&
              !isSelectedTarbiyahDatePublishLocked &&
              evaluateDateLockStatus(activeTarbiyahCycle, selectedTarbiyahDateYmd, "teacher").isLocked && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs font-bold text-rose-900">
                  <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>ഈ തീയതി ({selectedTarbiyahDateYmd}) സദർ ഉസ്താദ് ലോക്ക് ചെയ്തിരിക്കുകയാണ്. മാറ്റങ്ങൾ അനുവദനീയമല്ല.</span>
                </div>
              )}
            {tarbiyahSubTab === "entry" && !isSelectedTarbiyahDatePublishLocked && isPastTarbiyahDate && !isSelectedTarbiyahDateBackdatedAllowed && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs font-bold text-amber-950">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {activeTarbiyahCycle?.allowBackdatedEntries === false
                    ? "പഴയ തീയതികളിലെ എൻട്രി സദർ ഉസ്താദ് ക്രമീകരണത്തിൽ നിന്ന് ഓഫ് ചെയ്തിരിക്കുകയാണ്."
                    : `തിരഞ്ഞെടുത്ത തീയതി (${selectedTarbiyahDateYmd}) അവധി അല്ലെങ്കിൽ കാലാവധിക്ക് പുറത്താണ്.`}
                </span>
              </div>
            )}
            {tarbiyahSubTab === "entry" && !isSelectedTarbiyahDatePublishLocked && isPastTarbiyahDate && isSelectedTarbiyahDateBackdatedAllowed && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs font-bold text-emerald-900">
                <span>🗓️ പഴയ തീയതി ({selectedTarbiyahDateYmd}) എൻട്രി / തിരുത്തൽ മോഡ് സജീവം</span>
              </div>
            )}

            {/* TARBIYAH SUB-TAB 1: EVALUATION ENTRY */}
            {tarbiyahSubTab === "entry" && (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {tarbiyahAnalytics.entrySortedRows
                  .filter((r) => (tarbiyahEntryFilter === "pending_usthad" ? !r.savedTeacherDone : true))
                  .map((row, idx) => {
                    const st = row.student;
                    const scores: Record<string, number> = tarbiyahDraftMap[st.id] || {};
                    const isExpanded = expandedTarbiyahStudentId === st.id;
                    const rawPartitioned = isExpanded
                      ? partitionQuestionsByPendingPriority(
                          teacherQuestions,
                          row.previewRecord,
                          "teacher",
                          activeTarbiyahCycle,
                          tarbiyahEvalNowMs
                        )
                      : null;
                    const partitioned =
                      rawPartitioned && isPastTarbiyahDate && isSelectedTarbiyahDateBackdatedAllowed
                        ? (() => {
                            const skippedDaily = new Set(activeTarbiyahCycle?.cadenceSchedules?.daily?.skippedDates || []);
                            const skippedWeekly = new Set(activeTarbiyahCycle?.cadenceSchedules?.weekly?.skippedWeeks || []);
                            const nextOpen = [...rawPartitioned.fixedOpen];
                            const nextPending = [...rawPartitioned.pendingPriority];
                            const nextCompleted = [...rawPartitioned.completedCurrent];
                            const remainingClosed: typeof rawPartitioned.lockedOrClosed = [];
                            rawPartitioned.lockedOrClosed.forEach((item) => {
                              const pk = resolveActivePeriodKeyForQuestion(
                                activeTarbiyahCycle,
                                item.q,
                                "teacher",
                                tarbiyahEvalNowMs
                              );
                              const isSkipped =
                                (item.bucket === "daily" && skippedDaily.has(pk)) ||
                                (item.bucket === "weekly" && skippedWeekly.has(pk)) ||
                                (activeTarbiyahCycle?.cadenceSchedules?.[item.bucket]?.skippedSlots || []).includes(pk);
                              if (!isSkipped && item.bucket !== "term") {
                                const sub = typeof scores[item.q.id] === "number";
                                const openItem = { ...item, avail: { ...item.avail, isOpen: true }, submittedCurrent: sub };
                                nextOpen.push(openItem);
                                if (sub) nextCompleted.push(openItem);
                                else nextPending.push(openItem);
                              } else {
                                remainingClosed.push(item);
                              }
                            });
                            return {
                              fixedOpen: nextOpen,
                              pendingPriority: nextPending,
                              completedCurrent: nextCompleted,
                              lockedOrClosed: remainingClosed,
                            };
                          })()
                        : rawPartitioned;
                    const pastTeacherTimeline = isExpanded
                      ? buildPeriodHistoryTimeline(row.record, "teacher", activeTarbiyahCycle, 7)
                      : [];

                    const renderTeacherQ = (
                      { q, bucket, avail, submittedCurrent }: PartitionedQuestionItem,
                      highlightPending: boolean,
                      qIdx?: number
                    ) => {
                      const isBonusChecked = Boolean(tarbiyahBonusDraftMap[st.id]?.[q.id]);
                      const teacherDateLock = evaluateDateLockStatus(
                        activeTarbiyahCycle,
                        selectedTarbiyahDateYmd,
                        "teacher"
                      );
                      const qDisabled = isTarbiyahTeacherLocked || !avail.isOpen || teacherDateLock.isLocked;
                      const specialWinSummary = q.specialWindow?.enabled
                        ? formatQuestionSpecialSummaryMl(q)
                        : "";
                      const slotTag = avail.activeSlot?.labelMl ? ` · ${avail.activeSlot.labelMl}` : "";
                      const qMaxPts = computeTarbiyahQuestionMaxPoints(q);
                      const qBonusPts = q.bonusConfig?.enabled && Number(q.bonusConfig.points) > 0 ? Number(q.bonusConfig.points) : 0;
                      const qEarnedNow = (scores[q.id] ?? 0) + (isBonusChecked ? qBonusPts : 0);
                      const qTotalMaxNow = qMaxPts + qBonusPts;
                      return (
                        <div
                          key={q.id}
                          className={`p-3 rounded-2xl border space-y-2 ${
                            !avail.isOpen
                              ? "bg-slate-100/80 border-slate-200 opacity-75"
                              : highlightPending
                              ? "bg-amber-50/60 border-amber-300"
                              : isGamifiedTarbiyah
                              ? "bg-gradient-to-br from-emerald-50/75 via-white to-amber-50/40 border-emerald-300 shadow-2xs"
                              : "bg-emerald-50/35 border-emerald-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-bold text-slate-800">
                                {typeof qIdx === "number" && (
                                  <span className="font-mono text-[11px] text-slate-400 mr-1.5 tabular-nums">
                                    {String(qIdx + 1).padStart(2, "0")}.
                                  </span>
                                )}
                                {q.pinned ? "📌 " : ""}
                                {q.titleMl || q.title}
                              </p>
                              {specialWinSummary && (
                                <p className="text-[11px] font-semibold text-indigo-700 tabular-nums">
                                  {specialWinSummary}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-col items-end gap-0.5 shrink-0 tabular-nums">
                              {isGamifiedTarbiyah && (
                                <div className="flex items-center gap-1">
                                  <PointRewardChip points={qEarnedNow} selected={qEarnedNow > 0} compact />
                                  <span className="text-[10px] font-mono text-slate-500">/ {qTotalMaxNow}</span>
                                </div>
                              )}
                              <span
                                className={`text-[11px] font-bold tabular-nums ${
                                  submittedCurrent
                                    ? isTarbiyahPendingSync
                                      ? "text-amber-700"
                                      : "text-emerald-700"
                                    : avail.isOpen
                                    ? "text-amber-700"
                                    : "text-slate-500"
                                }`}
                              >
                                {getCadenceShortMl(bucket)}{slotTag}
                                {submittedCurrent
                                  ? isTarbiyahPendingSync
                                    ? " · ⏳ സിങ്ക് ബാക്കി"
                                    : " · രേഖപ്പെടുത്തി ✓"
                                  : avail.isOpen
                                  ? " · ബാക്കി"
                                  : ` · ${avail.windowLabelMl}`}
                              </span>
                            </div>
                          </div>
                          {!avail.isOpen && (
                            <p className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>{avail.reasonMl}</span>
                            </p>
                          )}
                          <div className={qDisabled ? "opacity-60 pointer-events-none" : ""}>
                            {renderQuestionInputWidget(
                              q,
                              scores[q.id],
                              (val) => {
                                if (qDisabled) return;
                                setHasUnsavedTarbiyah(true);
                                setTarbiyahDraftMap((prev) => ({
                                  ...prev,
                                  [st.id]: {
                                    ...(prev[st.id] || {}),
                                    [q.id]: val,
                                  },
                                }));
                              },
                              false,
                              {
                                widgetKey: `${st.id}_${q.id}`,
                                selectedChecklist: tarbiyahChecklistDraftMap[st.id]?.[q.id],
                                onChecklistChange: (keys, totalScore) => {
                                  if (qDisabled) return;
                                  setHasUnsavedTarbiyah(true);
                                  setTarbiyahChecklistDraftMap((prev) => ({
                                    ...prev,
                                    [st.id]: { ...(prev[st.id] || {}), [q.id]: keys },
                                  }));
                                  setTarbiyahDraftMap((prev) => ({
                                    ...prev,
                                    [st.id]: { ...(prev[st.id] || {}), [q.id]: totalScore },
                                  }));
                                },
                                initialNamazDetail: tarbiyahNamazDraftMap[st.id]?.[q.id],
                                onNamazDetailChange: (detail) => {
                                  if (qDisabled) return;
                                  setHasUnsavedTarbiyah(true);
                                  setTarbiyahNamazDraftMap((prev) => ({
                                    ...prev,
                                    [st.id]: { ...(prev[st.id] || {}), [q.id]: detail },
                                  }));
                                },
                                ...(isGamifiedTarbiyah
                                  ? { uiStyle: "gamified", onFeedback: fireGamifiedWidgetFeedback }
                                  : {}),
                              }
                            )}
                          </div>
                          {q.answerType !== "namaz_options" && (
                            <TarbiyahBonusToggle
                              question={q}
                              checked={isBonusChecked}
                              disabled={qDisabled}
                              uiStyle={isGamifiedTarbiyah ? "gamified" : "classic"}
                              onFeedback={isGamifiedTarbiyah ? fireGamifiedWidgetFeedback : undefined}
                              onToggle={(checked) => {
                                if (qDisabled) return;
                                setHasUnsavedTarbiyah(true);
                                setTarbiyahBonusDraftMap((prev) => ({
                                  ...prev,
                                  [st.id]: {
                                    ...(prev[st.id] || {}),
                                    [q.id]: checked,
                                  },
                                }));
                              }}
                            />
                          )}
                        </div>
                      );
                    };

                    return (
                      <div key={st.id} className="p-3.5 space-y-3">
                        <button
                          type="button"
                          onClick={() => setExpandedTarbiyahStudentId(isExpanded ? null : st.id)}
                          className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">
                                {String(st.rollNo || st.rollNumber || idx + 1).padStart(2, "0")}
                              </span>
                              {st.name}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              ഉസ്താദ്: <strong className="text-emerald-700">{row.teacherPts}/{tarbiyahAnalytics.maxTeacherPts}</strong>
                              {" · "}
                              <strong className={row.usthadPendingCount > 0 || isTarbiyahPendingSync ? "text-amber-700" : "text-emerald-700"}>
                                {row.usthadPendingCount > 0
                                  ? `${row.usthadPendingCount} ചോദ്യം ബാക്കി`
                                  : isTarbiyahPendingSync
                                  ? "⏳ ക്ലൗഡ് സിങ്ക് ബാക്കി"
                                  : "ഈ പിരീഡ് പൂർത്തി ✓"}
                              </strong>
                              {" · "}രക്ഷിതാവ്:{" "}
                              <strong className={row.parentDone ? "text-emerald-700" : "text-rose-600"}>
                                {row.parentDone ? `${row.parentPts}/${tarbiyahAnalytics.maxParentPts} ✓` : "ബാക്കി"}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isGamifiedTarbiyah && (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-mono text-xs font-black tabular-nums border ${
                                  row.teacherPts > 0
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-2xs"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                <Star
                                  className={`w-3 h-3 shrink-0 ${
                                    row.teacherPts > 0 ? "fill-slate-950 text-slate-950" : "text-amber-500"
                                  }`}
                                />
                                <span>{row.teacherPts}/{tarbiyahAnalytics.maxTeacherPts}</span>
                              </span>
                            )}
                            <span className="text-xs font-bold text-emerald-700 shrink-0">
                              {isExpanded ? "ചുരുക്കുക" : "മാർക്ക് നൽകുക"}
                            </span>
                          </div>
                        </button>

                        {isExpanded && partitioned && (
                          <div className="pt-2 border-t border-slate-100 space-y-3">
                            {partitioned.fixedOpen.length > 0 && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold tabular-nums">
                                  <span className={partitioned.pendingPriority.length > 0 || isTarbiyahPendingSync ? "text-amber-800" : "text-emerald-800"}>
                                    {partitioned.pendingPriority.length > 0
                                      ? `ചെയ്യാൻ ബാക്കിയുള്ളവ: ${partitioned.pendingPriority.length} · രേഖപ്പെടുത്തിയത്: ${partitioned.completedCurrent.length}`
                                      : isTarbiyahPendingSync
                                      ? `⏳ ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി (${partitioned.completedCurrent.length})`
                                      : `ഈ പിരീഡിലെ എല്ലാ ചോദ്യങ്ങളും പൂർത്തിയായി ✓ (${partitioned.completedCurrent.length})`}
                                  </span>
                                  <span className="text-slate-500 font-bold">നിശ്ചിത ക്രമം</span>
                                </div>
                                {partitioned.fixedOpen.map((item, qIdx) =>
                                  renderTeacherQ(item, !item.submittedCurrent, qIdx)
                                )}
                              </div>
                            )}
                            {partitioned.lockedOrClosed.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-[11px] font-bold text-slate-500">
                                  നിലവിൽ തുറക്കാത്തത് / അവധി ({partitioned.lockedOrClosed.length})
                                </p>
                                {partitioned.lockedOrClosed.map((item, qIdx) =>
                                  renderTeacherQ(item, false, partitioned.fixedOpen.length + qIdx)
                                )}
                              </div>
                            )}
                            {pastTeacherTimeline.length > 0 && (
                              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-[11px] tabular-nums">
                                <p className="font-bold text-slate-700 flex items-center gap-1">
                                  <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                                  <span>മുൻ പിരീഡുകൾ (ലോക്കാണ്)</span>
                                </p>
                                <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-600">
                                  {pastTeacherTimeline.map((ep) => (
                                    <span key={ep.periodKey}>
                                      {ep.labelMl}: <strong>{ep.status === "skipped" ? "അവധി" : `${ep.earnedPoints}p`}</strong>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}

            {/* TARBIYAH SUB-TAB 2: PENDING TRACKER & WHATSAPP REMINDERS */}
            {tarbiyahSubTab === "pending_reminders" && (
              <div className="space-y-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div
                    role="tablist"
                    aria-label="തർബിയ്യത്ത് നില ഫിൽട്ടർ"
                    className="p-1 rounded-2xl bg-slate-100/90 border border-slate-200/80 grid grid-cols-3 sm:inline-flex items-center gap-1 w-full lg:w-auto shadow-2xs"
                  >
                    {[
                      {
                        id: "parent_pending" as const,
                        label: "രക്ഷിതാവ് ബാക്കി",
                        count: tarbiyahAnalytics.pendingParents.length,
                        badgeCls: "bg-rose-100 text-rose-800",
                      },
                      {
                        id: "usthad_pending" as const,
                        label: "ഉസ്താദ് ബാക്കി",
                        count: tarbiyahAnalytics.pendingUsthad.length,
                        badgeCls: "bg-amber-100 text-amber-900",
                      },
                      {
                        id: "completed" as const,
                        label: "പൂർത്തിയായവർ",
                        count: tarbiyahAnalytics.bothCompleted.length,
                        badgeCls: "bg-emerald-100 text-emerald-800",
                      },
                    ].map((opt) => {
                      const isActive = tarbiyahPendingFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setTarbiyahPendingFilter(opt.id)}
                          className={`min-h-[44px] px-2 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition whitespace-nowrap tabular-nums ${
                            isActive
                              ? "bg-white text-slate-950 shadow-xs"
                              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md font-extrabold tabular-nums shrink-0 ${
                              isActive ? opt.badgeCls : "bg-slate-200/80 text-slate-700"
                            }`}
                          >
                            {opt.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {tarbiyahAnalytics.pendingParents.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const url = buildParentPortalUrl(resolvedInstForLinks, {
                            madrasa: portalState?.madrasaProfile?.madrasaRegNo || portalState?.madrasaProfile?.madrasaName,
                            classLevel: assignedClass,
                            division: assignedDiv,
                            cycle: activeTarbiyahCycle?.id,
                            year: portalState?.madrasaProfile?.academicYear,
                            tab: "tarbiyah",
                          });
                          const names = tarbiyahAnalytics.pendingParents
                            .map((r, i) => `${i + 1}. ${r.student.name}`)
                            .join("\n");
                          const msg = [
                            `അസ്സലാമു അലൈക്കും വറഹ്മതുല്ലാഹ്,`,
                            `*${portalState?.madrasaProfile?.madrasaName || "മദ്റസ"}* (${assignedClass})`,
                            `ഈ മാസത്തെ *തർബിയ്യത്ത് റിപ്പോർട്ട്* സമർപ്പിക്കാൻ ബാക്കിയുള്ള കുട്ടികൾ:`,
                            names,
                            `\nലിങ്ക് തുറന്ന് ഇപ്പോൾ തന്നെ പൂരിപ്പിക്കുക:\n${url}`,
                          ].join("\n");
                          handleCopyOrShareWhatsApp(
                            undefined,
                            msg,
                            "ക്ലാസ്സ് ഗ്രൂപ്പ് റിമൈൻഡർ ക്ലിപ്പ്ബോർഡിൽ കോപ്പി ചെയ്തു!"
                          );
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>കോപ്പി</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const url = buildParentPortalUrl(resolvedInstForLinks, {
                            madrasa: portalState?.madrasaProfile?.madrasaRegNo || portalState?.madrasaProfile?.madrasaName,
                            classLevel: assignedClass,
                            division: assignedDiv,
                            cycle: activeTarbiyahCycle?.id,
                            year: portalState?.madrasaProfile?.academicYear,
                            tab: "tarbiyah",
                          });
                          const names = tarbiyahAnalytics.pendingParents
                            .map((r, i) => `${i + 1}. ${r.student.name}`)
                            .join("\n");
                          const msg = [
                            `അസ്സലാമു അലൈക്കും വറഹ്മതുല്ലാഹ്,`,
                            `*${portalState?.madrasaProfile?.madrasaName || "മദ്റസ"}* (${assignedClass})`,
                            `ഈ മാസത്തെ *തർബിയ്യത്ത് റിപ്പോർട്ട്* സമർപ്പിക്കാൻ ബാക്കിയുള്ള കുട്ടികൾ:`,
                            names,
                            `\nലിങ്ക് തുറന്ന് ഇപ്പോൾ തന്നെ പൂരിപ്പിക്കുക:\n${url}`,
                          ].join("\n");
                          const a = document.createElement("a");
                          a.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
                          a.target = "_blank";
                          a.rel = "noopener noreferrer";
                          a.click();
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp ഗ്രൂപ്പ് ഷെയർ</span>
                      </button>
                    </div>
                  )}
                </div>

                {canUnlockParentEntry && activeTarbiyahCycle?.allowUsthadParentUnlock !== true && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      രക്ഷിതാക്കൾക്ക് റീ-സബ്മിറ്റ് അൺലോക്ക് നൽകാൻ സദർ ഉസ്താദ് തർബിയ്യത്ത് ക്രമീകരണത്തിൽ നിന്ന് അനുമതി നൽകേണ്ടതുണ്ട്.
                    </span>
                  </div>
                )}

                {canUnlockParentEntry &&
                  activeTarbiyahCycle?.allowUsthadParentUnlock === true &&
                  (() => {
                    const displayedRows =
                      tarbiyahPendingFilter === "parent_pending"
                        ? tarbiyahAnalytics.pendingParents
                        : tarbiyahPendingFilter === "usthad_pending"
                        ? tarbiyahAnalytics.pendingUsthad
                        : tarbiyahAnalytics.bothCompleted;
                    const displayedIds = displayedRows.map((r) => r.student.id);
                    const selectedRows = displayedRows.filter((r) =>
                      selectedUnlockStudentIds.includes(r.student.id)
                    );
                    return (
                      <div className="bg-sky-50/80 border border-sky-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-sky-950">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedUnlockStudentIds((prev) =>
                                prev.length === displayedIds.length ? [] : displayedIds
                              )
                            }
                            className="min-h-[36px] px-3 rounded-xl bg-white border border-sky-200 text-sky-900 font-extrabold cursor-pointer"
                          >
                            {selectedUnlockStudentIds.length > 0 &&
                            selectedUnlockStudentIds.length === displayedIds.length
                              ? "തിരഞ്ഞെടുക്കൽ ഒഴിവാക്കുക"
                              : `എല്ലാവരെയും തിരഞ്ഞെടുക്കുക (${displayedIds.length})`}
                          </button>
                          {selectedUnlockStudentIds.length > 0 && (
                            <span className="text-sky-800 font-extrabold tabular-nums">
                              {selectedUnlockStudentIds.length} കുട്ടികൾ തിരഞ്ഞെടുത്തു
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedRows.length > 0 && (
                            <button
                              type="button"
                              disabled={isSavingPatch}
                              onClick={() => {
                                const yestYmd = getLocalPeriodKey("daily", getIstWallDate(Date.now() - 86400000));
                                setStudentUnlockDayChoice("latest");
                                setStudentUnlockCustomDate(yestYmd);
                                setStudentUnlockDurationHours(24);
                                setStudentUnlockModalTarget({
                                  studentIds: selectedRows.map((r) => r.student.id),
                                  studentNames: selectedRows.map((r) => r.student.name),
                                  isCurrentlyUnlocked: false,
                                });
                              }}
                              className="min-h-[38px] px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Unlock className="w-3.5 h-3.5 shrink-0" />
                              <span>തിരഞ്ഞെടുത്തവരെ അൺലോക്ക് ചെയ്യുക ({selectedRows.length})</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isSavingPatch}
                            onClick={() => {
                              const yestYmd = getLocalPeriodKey("daily", getIstWallDate(Date.now() - 86400000));
                              setClassUnlockDayChoice("latest");
                              setClassUnlockCustomDate(yestYmd);
                              setIsUnlockParentClassModalOpen(true);
                            }}
                            className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Unlock className="w-3.5 h-3.5 shrink-0" />
                            <span>മുഴുവൻ ക്ലാസും അൺലോക്ക്</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                  {(tarbiyahPendingFilter === "parent_pending"
                    ? tarbiyahAnalytics.pendingParents
                    : tarbiyahPendingFilter === "usthad_pending"
                    ? tarbiyahAnalytics.pendingUsthad
                    : tarbiyahAnalytics.bothCompleted
                  ).length === 0 ? (
                    <div className="p-8 text-center text-xs font-bold text-slate-500">
                      ഈ ലിസ്റ്റിൽ നിലവിൽ കുട്ടികളാരും ഇല്ല.
                    </div>
                  ) : (
                    (tarbiyahPendingFilter === "parent_pending"
                      ? tarbiyahAnalytics.pendingParents
                      : tarbiyahPendingFilter === "usthad_pending"
                      ? tarbiyahAnalytics.pendingUsthad
                      : tarbiyahAnalytics.bothCompleted
                    ).map((row, idx) => (
                      <div
                        key={row.student.id}
                        style={{ "--stagger-i": idx } as React.CSSProperties}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-stagger-item hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {canUnlockParentEntry && activeTarbiyahCycle?.allowUsthadParentUnlock === true && (
                            <input
                              type="checkbox"
                              aria-label={`${row.student.name} അൺലോക്കിനായി തിരഞ്ഞെടുക്കുക`}
                              checked={selectedUnlockStudentIds.includes(row.student.id)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSelectedUnlockStudentIds((prev) =>
                                  checked
                                    ? Array.from(new Set([...prev, row.student.id]))
                                    : prev.filter((id) => id !== row.student.id)
                                );
                              }}
                              className="w-4 h-4 mt-1 accent-sky-600 shrink-0 cursor-pointer"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{row.student.name}</p>
                            <p className="text-xs text-slate-500 truncate tabular-nums">
                              രക്ഷിതാവ്: {row.student.fatherName || "—"}
                              {row.student.phone ? ` · ${row.student.phone}` : ""}
                              {" · "}ഉസ്താദ് {row.teacherPts} / രക്ഷിതാവ് {row.parentPts}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {canUnlockParentEntry &&
                            activeTarbiyahCycle?.allowUsthadParentUnlock === true &&
                            (() => {
                              const stOv = activeTarbiyahCycle?.unlockedParentStudentIds?.[row.student.id] as
                                | {
                                    unlockedAt?: string;
                                    unlockedUntil?: string;
                                    extendedUntil?: string;
                                    isOpen?: boolean;
                                    targetPeriodKey?: string;
                                  }
                                | undefined;
                              const effectiveUntil = stOv?.unlockedUntil || stOv?.extendedUntil;
                              const stTargetPk = typeof stOv?.targetPeriodKey === "string" ? stOv.targetPeriodKey.trim() : "";
                              let stLastSub: string | undefined =
                                row.record?.parentEvaluatedAt || row.record?.termEvaluatedAt;
                              if (stTargetPk) {
                                if (stTargetPk === "term") {
                                  stLastSub = row.record?.termEvaluatedAt;
                                } else {
                                  const pMap = row.record?.periodLogs?.parent?.[stTargetPk] || {};
                                  let latestTs = NaN;
                                  Object.values(pMap).forEach((ent: any) => {
                                    const ts = ent?.updatedAt ? Date.parse(ent.updatedAt) : NaN;
                                    if (!Number.isNaN(ts) && (Number.isNaN(latestTs) || ts > latestTs)) {
                                      latestTs = ts;
                                    }
                                  });
                                  stLastSub = !Number.isNaN(latestTs) ? new Date(latestTs).toISOString() : undefined;
                                }
                              }
                              const isUnlocked =
                                Boolean(stOv?.unlockedAt || stOv?.isOpen) &&
                                (!effectiveUntil || !isDeadlineExpired(effectiveUntil)) &&
                                (!stLastSub || !stOv?.unlockedAt || Date.parse(stOv.unlockedAt) > Date.parse(stLastSub));
                              return (
                                <button
                                  type="button"
                                  disabled={isSavingPatch}
                                  onClick={() => {
                                    const yestYmd = getLocalPeriodKey("daily", getIstWallDate(Date.now() - 86400000));
                                    setStudentUnlockDayChoice("latest");
                                    setStudentUnlockCustomDate(yestYmd);
                                    setStudentUnlockDurationHours(24);
                                    setStudentUnlockModalTarget({
                                      studentIds: [row.student.id],
                                      studentNames: [row.student.name],
                                      isCurrentlyUnlocked: isUnlocked,
                                    });
                                  }}
                                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                                    isUnlocked
                                      ? "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                                      : "bg-sky-600 hover:bg-sky-500 border-sky-600 text-white"
                                  }`}
                                >
                                  <Unlock className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {isUnlocked
                                      ? stTargetPk
                                        ? `തുറന്നു (${formatPeriodKeyMl(stTargetPk, activeTarbiyahCycle as Partial<TarbiyahCycle>)})`
                                        : "അൺലോക്ക് സജീവം"
                                      : "റീ-സബ്മിറ്റ് അൺലോക്ക്"}
                                  </span>
                                </button>
                              );
                            })()}
                          {tarbiyahPendingFilter === "parent_pending" && (
                            <button
                              type="button"
                              onClick={() => {
                                const url = buildParentPortalUrl(resolvedInstForLinks, {
                                  madrasa: portalState?.madrasaProfile?.madrasaRegNo || portalState?.madrasaProfile?.madrasaName,
                                  classLevel: assignedClass,
                                  division: assignedDiv,
                                  studentId: row.student.id,
                                  cycle: activeTarbiyahCycle?.id,
                                  year: portalState?.madrasaProfile?.academicYear,
                                  tab: "tarbiyah",
                                });
                                const msg = [
                                  `അസ്സലാമു അലൈക്കും വറഹ്മതുല്ലാഹ്,`,
                                  `*${portalState?.madrasaProfile?.madrasaName || "മദ്റസ"}*`,
                                  `${assignedClass} വിദ്യാർത്ഥി *${row.student.name}* - ന്റെ ഈ മാസത്തെ തർബിയ്യത്ത് ഫോം രക്ഷിതാവ് പൂരിപ്പിക്കാൻ ബാക്കിയുണ്ട്.`,
                                  `താഴെ കാണുന്ന ലിങ്ക് തുറന്ന് ഉടൻ സമർപ്പിക്കുക:\n${url}`,
                                ].join("\n");
                                handleCopyOrShareWhatsApp(
                                  row.student.phone,
                                  msg,
                                  `${row.student.name}-നുള്ള തർബിയ്യത്ത് റിമൈൻഡർ തയ്യാറായി!`
                                );
                              }}
                              className="min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp റിമൈൻഡർ</span>
                            </button>
                          )}

                          {tarbiyahPendingFilter === "usthad_pending" && (
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedTarbiyahStudentId(row.student.id);
                                setTarbiyahSubTab("entry");
                              }}
                              className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                            >
                              മാർക്ക് നൽകുക
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TARBIYAH SUB-TAB 3: RANK LIST & PRINT */}
            {tarbiyahSubTab === "rank_print" && (
              <div className="space-y-4">
                <div className="print:hidden bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      ക്ലാസ്സ് തർബിയ്യത്ത് റാങ്ക് ലിസ്റ്റ് & ബെസ്റ്റ് സ്റ്റുഡന്റ്
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      ഉസ്താദിന്റെയും രക്ഷിതാവിന്റെയും സ്കോർ സംയോജിപ്പിച്ച റാങ്ക് പട്ടിക
                    </p>
                  </div>
                  {canPrintClassReports ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={tarbiyahRankPngBusy !== null}
                        onClick={async () => {
                          const el = document.getElementById("usthad-tarbiyah-rank-sheet");
                          if (!el) return;
                          setTarbiyahRankPngBusy("download");
                          try {
                            const slug = `${(portalState?.madrasaProfile?.madrasaName || "Madrasa").replace(/\s+/g, "_")}_${assignedClass.replace(/\s+/g, "_")}_Tarbiyah_Rank.png`;
                            await downloadElementAsPng(el, slug);
                            showToast("ക്ലാസ് റാങ്ക് പട്ടിക ചിത്രമായി (PNG) ഡൗൺലോഡ് ചെയ്തു!", "success");
                          } catch {
                            showToast("ചിത്രം തയ്യാറാക്കുന്നതിൽ തടസ്സമുണ്ടായി.", "error");
                          } finally {
                            setTarbiyahRankPngBusy(null);
                          }
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {tarbiyahRankPngBusy === "download" ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        <span>ചിത്രമായി (PNG)</span>
                      </button>
                      <button
                        type="button"
                        disabled={tarbiyahRankPngBusy !== null}
                        onClick={async () => {
                          const el = document.getElementById("usthad-tarbiyah-rank-sheet");
                          if (!el) return;
                          setTarbiyahRankPngBusy("whatsapp");
                          try {
                            const mName = portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ";
                            const divLabel = assignedDiv !== "All" ? ` ഡിവിഷൻ ${assignedDiv}` : "";
                            const slug = `${mName.replace(/\s+/g, "_")}_${assignedClass.replace(/\s+/g, "_")}_Tarbiyah_Rank.png`;
                            const resMode = await shareElementPngToWhatsApp(el, {
                              fileName: slug,
                              title: `${mName} - ${assignedClass} തർബിയ്യത്ത് റാങ്ക് പട്ടിക`,
                              text: `*${mName}* — ${assignedClass}${divLabel} തർബിയ്യത്ത് റാങ്ക് പട്ടിക (${activeTarbiyahCycle?.title || "വിലയിരുത്തൽ"})`,
                            });
                            showToast(
                              resMode === "web_share"
                                ? "വാട്സ്ആപ്പ് ഷെയർ തുറന്നു!"
                                : "PNG ചിത്രം സേവ് ചെയ്തു — വാട്സ്ആപ്പിൽ അയക്കാം.",
                              "success"
                            );
                          } catch {
                            showToast("വാട്സ്ആപ്പ് ഷെയർ തയ്യാറാക്കാൻ കഴിഞ്ഞില്ല.", "error");
                          } finally {
                            setTarbiyahRankPngBusy(null);
                          }
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {tarbiyahRankPngBusy === "whatsapp" ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Share2 className="w-4 h-4" />
                        )}
                        <span>വാട്സ്ആപ്പ് (PNG)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTarbiyahLedgerModalOpen(true)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition"
                        title="ക്ലാസ്-ഡിവിഷൻ ആൺ/പെൺ ഡേ-വൈസ് പോയിന്റ് ലെഡ്ജറും പേന കൊണ്ട് എഴുതാനുള്ള A4 പ്രിന്റും"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                        <span>ഡേ-വൈസ് ലെഡ്ജർ (PDF)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>പ്രിന്റ് / PDF</span>
                      </button>
                    </div>
                  ) : (
                    <span className="min-h-[44px] px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>പ്രിന്റ് അനുമതി സദർ നിയന്ത്രിച്ചിരിക്കുന്നു</span>
                    </span>
                  )}
                </div>

                {/* Top 3 Podium (Screen View) */}
                {tarbiyahAnalytics.rankedRows.length > 0 && (
                  <div className="print:hidden grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {tarbiyahAnalytics.rankedRows.slice(0, 3).map((item, idx) => (
                      <div
                        key={item.student.id}
                        className={`bg-white border rounded-2xl p-4 text-center space-y-1 ${
                          idx === 0 ? "border-amber-400" : "border-slate-200"
                        }`}
                      >
                        <div className="inline-flex items-center justify-center gap-1 text-xs font-extrabold text-amber-700">
                          <Trophy className="w-4 h-4" />
                          <span>{idx === 0 ? "1st · ബെസ്റ്റ് സ്റ്റുഡന്റ്" : idx === 1 ? "2nd സ്ഥാനം" : "3rd സ്ഥാനം"}</span>
                        </div>
                        <p className="text-sm font-extrabold text-slate-900 truncate">{item.student.name}</p>
                        <p className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                          {item.totalScore} / {item.maxTotalScore} ({item.percentage}%)
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <UsthadTarbiyahReportSheet
                  madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ"}
                  madrasaPlace={portalState?.madrasaProfile?.madrasaPlace}
                  madrasaRegNo={portalState?.madrasaProfile?.madrasaRegNo}
                  academicYear={portalState?.madrasaProfile?.academicYear}
                  cycleTitle={activeTarbiyahCycle?.title || "തർബിയ്യത്ത് മൂല്യനിർണ്ണയം"}
                  assignedClass={assignedClass}
                  assignedDiv={assignedDiv}
                  usthadName={loggedInUsthad.name}
                  rankedRows={tarbiyahAnalytics.rankedRows}
                  hasCheckpoints={tarbiyahAnalytics.hasCheckpoints}
                />

                <TarbiyahDailyLedgerModal
                  isOpen={tarbiyahLedgerModalOpen}
                  onClose={() => setTarbiyahLedgerModalOpen(false)}
                  cycle={activeTarbiyahCycle}
                  students={classStudents}
                  madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ"}
                  madrasaPlace={portalState?.madrasaProfile?.madrasaPlace}
                  madrasaRegNo={portalState?.madrasaProfile?.madrasaRegNo}
                  isSadarView={false}
                  lockedClassLevel={assignedClass}
                  initialDivisionFilter={assignedDiv}
                />
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 4: CLASS FEES & HADIYA ==================== */}
        {activeTab === "fees" && canCollectFees && (
          <UsthadClassFeesView
            students={scopedStudents}
            usthad={loggedInUsthad}
            activeClass={assignedClass}
            activeDivision={assignedDiv}
            madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ"}
            madrasaPlace={portalState?.madrasaProfile?.madrasaPlace}
            madrasaRegNo={portalState?.madrasaProfile?.madrasaRegNo}
            academicYear={portalState?.madrasaProfile?.academicYear}
            feeRules={effectiveFeeRules}
            feePayments={scopedFeePayments}
            feeRefunds={scopedFeeRefunds}
            resultEntries={classResultEntries}
            isSaving={isSavingPatch}
            canCreateFees={canCreateFees}
            isFeesPendingSync={isFeesPendingSync}
            pendingFeeStudentIds={pendingFeeStudentIds}
            pendingFeePaymentIds={pendingFeePaymentIds}
            isSyncingOutbox={manualOutboxSyncBusy}
            onSyncPendingOutbox={handleManualSyncOutbox}
            onRecordPayment={handleRecordClassFeePayments}
            onRecordRefundReturn={handleRecordRefundReturn}
            onUpdatePayment={handleUpdateClassFeePayment}
            onDeletePayment={handleDeleteClassFeePayment}
            onUpsertFeeRule={handleUpsertClassFeeRule}
            onDeleteFeeRule={handleDeleteClassFeeRule}
            onCopyOrShareWhatsApp={handleCopyOrShareWhatsApp}
          />
        )}
        {/* ==================== TAB 5: USTHAD KIT ==================== */}
        {activeTab === "kit" && (
          <UsthadKitTab
            madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "മദ്റസ"}
            madrasaPlace={portalState?.madrasaProfile?.madrasaPlace || publicMeta?.madrasaPlace}
            academicYear={portalState?.madrasaProfile?.academicYear}
            assignedClass={assignedClass}
            assignedDiv={assignedDiv}
            usthadName={loggedInUsthad.name}
            students={classStudents}
            classRosterAll={classStudents}
            classSubjects={classSubjects}
            hasClassHifzSyllabus={hasClassHifzSyllabus}
            canPrintClassReports={canPrintClassReports}
            onOpenHifzPrint={() => setIsHifzPrintOpen(true)}
            onShowToast={showToast}
            examSettings={examSettings}
            activeExamTerm={activeExamTerm}
            sadarActiveTerm={sadarActiveTerm}
            resultsByTerm={portalState?.resultsByTerm}
            fallbackResultsClasses={portalState?.resultsClasses}
            marksDraftMap={marksDraftMap}
            defaultWorkingDays={currentClassWorkingDays}
            tarbiyahRows={tarbiyahAnalytics.rows.map((r) => ({
              studentId: r.student.id,
              totalScore: r.totalScore,
              maxTotalScore: r.maxTotalScore,
              percentage: r.percentage,
              teacherDone: r.teacherDone,
            }))}
          />
        )}
      </main>

      {/* ZERO-SCROLL MOBILE BOTTOM NAVIGATION BAR */}
      <div className="print:hidden md:hidden fixed bottom-3 left-2.5 right-2.5 z-40 flex items-center pointer-events-none">
        <nav
          aria-label="ഉസ്താദ് പോർട്ടൽ ടാബുകൾ"
          className="flex-1 min-w-0 pointer-events-auto bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl rounded-2xl px-1.5 py-1.5 flex items-center gap-1 overflow-x-hidden"
        >
          {allowedTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-label={tab.label}
                title={tab.label}
                className={`min-h-[44px] rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "flex-[1.9] min-w-0 px-2.5 bg-emerald-600 text-white shadow-sm font-extrabold gap-1.5"
                    : "flex-1 min-w-0 px-1.5 bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {isActive ? (
                  <span className="text-[11px] leading-tight whitespace-nowrap truncate">{tab.label}</span>
                ) : (
                  <span className="sr-only">{tab.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* WITHHELD REASON MODAL */}
      {withholdTargetStudent && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  ഫലം വിത്ത്ഹെൽഡ് ചെയ്യുക
                </h3>
                <p className="text-xs text-slate-500">{withholdTargetStudent.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setWithholdTargetStudent(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">കാരണം തിരഞ്ഞെടുക്കുക / എഴുതുക</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "ഫീസ് കുടിശ്ശിക (ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക)",
                  "ഹാജർ കുറവ് (സദർ ഉസ്താദിനെ കാണുക)",
                  "രേഖകൾ സമർപ്പിക്കാൻ ബാക്കി",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWithholdReasonDraft(preset)}
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      withholdReasonDraft === preset
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {preset.split(" (")[0]}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={withholdReasonDraft}
                onChange={(e) => setWithholdReasonDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWithholdTargetStudent(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                disabled={isSavingPatch}
                onClick={() =>
                  handleToggleStudentWithheld(withholdTargetStudent, true, withholdReasonDraft)
                }
                className="min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
              >
                വിത്ത്ഹെൽഡ് ഉറപ്പാക്കുക
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRE-SUBMIT CLASS READINESS & LOCK CHECKLIST MODAL */}
      {isSubmitLockModalOpen && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {activeCohortFull} · പരിശോധന പൂർത്തിയാക്കി സബ്മിറ്റ് &amp; ലോക്ക്
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    സദർ ഉസ്താദിന് ഫലം പ്രസിദ്ധീകരിക്കാനുള്ള അന്തിമ സമർപ്പണം
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitLockModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const hasIncomplete =
                marksMetrics.pendingSlots > 0 ||
                marksMetrics.studentsMissingAttendanceCount > 0 ||
                tarbiyahAnalytics.pendingUsthad.length > 0;
              return (
                <div className="space-y-2.5 text-xs">
                  {hasIncomplete ? (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-amber-950">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span className="font-bold leading-snug">
                        മുന്നറിയിപ്പ്: താഴെ കാണുന്ന ചില എൻട്രികൾ ഇനിയും ബാക്കിയുണ്ട്. എന്നിരുന്നാലും വേണമെങ്കിൽ നിങ്ങൾക്ക് ഇപ്പോൾ ലോക്ക് ചെയ്യാം.
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-950 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>എല്ലാ മാർക്കുകളും ഹാജർ വിവരങ്ങളും പൂർത്തിയായിരിക്കുന്നു!</span>
                    </div>
                  )}

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden tabular-nums">
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">മാർക്ക് എൻട്രി ബാക്കി</span>
                      <span className={`font-mono font-extrabold ${marksMetrics.pendingSlots > 0 ? "text-rose-600" : isMarksPendingSync ? "text-amber-700" : "text-emerald-700"}`}>
                        {marksMetrics.pendingSlots > 0
                          ? `${marksMetrics.pendingSlots} സ്ലോട്ടുകൾ ബാക്കി`
                          : isMarksPendingSync
                          ? "⏳ സിങ്ക് ബാക്കി"
                          : "പൂർത്തി ✓"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">ഹാജർ ദിനങ്ങൾ ബാക്കി</span>
                      <span className={`font-mono font-extrabold ${marksMetrics.studentsMissingAttendanceCount > 0 || isWorkingDaysPendingSync || isMarksPendingSync ? "text-amber-700" : "text-emerald-700"}`}>
                        {marksMetrics.studentsMissingAttendanceCount > 0
                          ? `${marksMetrics.studentsMissingAttendanceCount} കുട്ടികൾ`
                          : isWorkingDaysPendingSync || isMarksPendingSync
                          ? "⏳ സിങ്ക് ബാക്കി"
                          : "പൂർത്തി ✓"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">ഉസ്താദ് തർബിയ്യത്ത് ബാക്കി</span>
                      <span className={`font-mono font-extrabold ${tarbiyahAnalytics.pendingUsthad.length > 0 || isTarbiyahPendingSync ? "text-amber-700" : "text-emerald-700"}`}>
                        {tarbiyahAnalytics.pendingUsthad.length > 0
                          ? `${tarbiyahAnalytics.pendingUsthad.length} കുട്ടികൾ`
                          : isTarbiyahPendingSync
                          ? "⏳ സിങ്ക് ബാക്കി"
                          : "പൂർത്തി ✓"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">തടഞ്ഞുവെച്ചവർ (Withheld)</span>
                      <span className="font-mono font-bold text-slate-700">{marksMetrics.withheldList.length} കുട്ടികൾ</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                സദർ ഉസ്താദിനുള്ള കുറിപ്പ് (നിർബന്ധമില്ല)
              </label>
              <input
                type="text"
                value={submitLockNote}
                onChange={(e) => setSubmitLockNote(e.target.value)}
                placeholder="ഉദാ: എല്ലാ പേപ്പറുകളും പുനഃപരിശോധിച്ചു"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsSubmitLockModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                വീണ്ടും പരിശോധിക്കുക
              </button>
              <button
                type="button"
                disabled={isSavingPatch}
                onClick={handleConfirmSubmitAndLock}
                className={`min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-75 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${isSavingPatch ? "btn-saving-active" : ""}`}
              >
                <SavingButtonContent
                  isSaving={isSavingPatch}
                  savingLabel="ലോക്ക് ചെയ്യുന്നു..."
                  idleLabel="ഉറപ്പാക്കുക · Submit & Lock"
                  icon={<Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNLOCK PARENT TARBIYAH FOR WHOLE CLASS MODAL */}
      {isUnlockParentClassModalOpen && (() => {
        const todayYmd = getLocalPeriodKey("daily", getIstWallDate());
        const yestYmd = getLocalPeriodKey("daily", getIstWallDate(Date.now() - 86400000));
        const minDateYmd = activeTarbiyahCycle?.startDate || "";
        const classTargetPk =
          classUnlockDayChoice === "yesterday"
            ? yestYmd
            : classUnlockDayChoice === "custom"
            ? classUnlockCustomDate.trim() || yestYmd
            : undefined;
        const isClassTargetLocked = Boolean(
          classTargetPk && isTarbiyahPeriodPublishLocked(activeTarbiyahCycle, assignedClass, classTargetPk)
        );
        return (
          <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {activeCohortFull} മുഴുവൻ കുട്ടികൾക്കും അൺലോക്ക്
                  </h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                    ഈ ക്ലാസ്-ഡിവിഷനിലെ ({activeCohortShort}) രക്ഷിതാക്കൾക്ക് മാത്രമായി തിരഞ്ഞെടുത്ത ദിവസവും സമയവും തുറക്കാം.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUnlockParentClassModalOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-extrabold text-slate-800 block">തുറന്നു നൽകേണ്ട ദിവസം / പിരീഡ്:</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200">
                  {[
                    { id: "latest" as const, label: "ഇന്ന് / ഇപ്പോൾ" },
                    { id: "yesterday" as const, label: "ഇന്നലെ" },
                    { id: "custom" as const, label: "മറ്റു തീയതി" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setClassUnlockDayChoice(opt.id)}
                      className={`min-h-[40px] px-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                        classUnlockDayChoice === opt.id
                          ? "bg-white text-slate-950 shadow-xs font-extrabold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {classUnlockDayChoice === "custom" && (
                  <input
                    type="date"
                    value={classUnlockCustomDate}
                    min={minDateYmd || undefined}
                    max={todayYmd}
                    onChange={(e) => setClassUnlockCustomDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-slate-900 outline-none"
                  />
                )}
                {isClassTargetLocked && (
                  <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>ഈ തീയതിയിലെ റിസൾട്ട് സദർ പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുകയാണ്. അൺലോക്ക് അനുവദിക്കില്ല.</span>
                  </p>
                )}
              </div>

              <DateTimeDeadlineInput
                label="എന്നുവരെ തുറന്നുകൊടുക്കണം? (തീയതി & സമയം)"
                value={parentExtendDateDraft}
                onChange={setParentExtendDateDraft}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsUnlockParentClassModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  റദ്ദാക്കുക
                </button>
                <button
                  type="button"
                  disabled={isSavingPatch || !parentExtendDateDraft || isClassTargetLocked}
                  onClick={() =>
                    handleParentWindowOverride({
                      scope: "class",
                      isOpen: true,
                      extendedUntil: parentExtendDateDraft,
                      targetPeriodKey: classTargetPk,
                    })
                  }
                  className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>അൺലോക്ക് ചെയ്യുക</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* STUDENT PAST-DAY / RESUBMIT UNLOCK MODAL (SINGLE OR MULTI, SADAR-GATED) */}
      {studentUnlockModalTarget && (() => {
        const todayYmd = getLocalPeriodKey("daily", getIstWallDate());
        const yestYmd = getLocalPeriodKey("daily", getIstWallDate(Date.now() - 86400000));
        const minDateYmd = activeTarbiyahCycle?.startDate || "";
        const computedTargetPk =
          studentUnlockDayChoice === "yesterday"
            ? yestYmd
            : studentUnlockDayChoice === "custom"
            ? studentUnlockCustomDate.trim() || yestYmd
            : undefined;
        const isTargetPublishLocked = Boolean(
          computedTargetPk && isTarbiyahPeriodPublishLocked(activeTarbiyahCycle, assignedClass, computedTargetPk)
        );
        const computeExtendedUntil = () => {
          const d = new Date(Date.now() + studentUnlockDurationHours * 3600000);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
        };
        const isBulk = studentUnlockModalTarget.studentIds.length > 1;
        return (
          <div
            className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setStudentUnlockModalTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-1.5">
                    <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>രക്ഷിതാവിന് റീ-സബ്മിറ്റ് അൺലോക്ക് നൽകുക</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isBulk
                      ? `${studentUnlockModalTarget.studentIds.length} വിദ്യാർത്ഥികൾ (${studentUnlockModalTarget.studentNames.slice(0, 3).join(", ")}${studentUnlockModalTarget.studentNames.length > 3 ? "..." : ""})`
                      : studentUnlockModalTarget.studentNames[0]}{" "}
                    · {activeCohortFull}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStudentUnlockModalTarget(null)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-extrabold text-slate-800 block">തുറന്നു നൽകേണ്ട ദിവസം / പിരീഡ്:</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200">
                  {[
                    { id: "latest" as const, label: "ഇന്ന് / ഇപ്പോൾ" },
                    { id: "yesterday" as const, label: "ഇന്നലെ" },
                    { id: "custom" as const, label: "മറ്റു തീയതി" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStudentUnlockDayChoice(opt.id)}
                      className={`min-h-[42px] px-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                        studentUnlockDayChoice === opt.id
                          ? "bg-white text-slate-950 shadow-xs font-extrabold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {studentUnlockDayChoice === "custom" && (
                  <div className="pt-1 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>കഴിഞ്ഞ തീയതി തിരഞ്ഞെടുക്കുക</span>
                    </label>
                    <input
                      type="date"
                      value={studentUnlockCustomDate}
                      min={minDateYmd || undefined}
                      max={todayYmd}
                      onChange={(e) => setStudentUnlockCustomDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-slate-900 outline-none"
                    />
                  </div>
                )}
                {isTargetPublishLocked && (
                  <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>തിരഞ്ഞെടുത്ത തീയതിയിലെ റിസൾട്ട് സദർ പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുകയാണ്.</span>
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-xs font-extrabold text-slate-800 block">അൺലോക്ക് കാലാവധി:</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200">
                  {[
                    { hrs: 24 as const, label: "24 മണിക്കൂർ" },
                    { hrs: 48 as const, label: "48 മണിക്കൂർ" },
                    { hrs: 168 as const, label: "7 ദിവസം" },
                  ].map((opt) => (
                    <button
                      key={opt.hrs}
                      type="button"
                      onClick={() => setStudentUnlockDurationHours(opt.hrs)}
                      className={`min-h-[40px] px-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                        studentUnlockDurationHours === opt.hrs
                          ? "bg-white text-slate-950 shadow-xs font-extrabold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                {studentUnlockModalTarget.isCurrentlyUnlocked ? (
                  <button
                    type="button"
                    disabled={isSavingPatch}
                    onClick={() => {
                      const ids = studentUnlockModalTarget.studentIds;
                      setStudentUnlockModalTarget(null);
                      handleParentWindowOverride({
                        scope: ids.length > 1 ? "students" : "student",
                        studentId: ids[0],
                        studentIds: ids,
                        isOpen: false,
                      });
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 text-xs font-extrabold cursor-pointer"
                  >
                    അൺലോക്ക് പിൻവലിക്കുക
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStudentUnlockModalTarget(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    റദ്ദാക്കുക
                  </button>
                  <button
                    type="button"
                    disabled={isSavingPatch || isTargetPublishLocked}
                    onClick={() => {
                      const ids = studentUnlockModalTarget.studentIds;
                      setStudentUnlockModalTarget(null);
                      handleParentWindowOverride({
                        scope: ids.length > 1 ? "students" : "student",
                        studentId: ids[0],
                        studentIds: ids,
                        isOpen: true,
                        extendedUntil: computeExtendedUntil(),
                        targetPeriodKey: computedTargetPk,
                      });
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isBulk ? `${studentUnlockModalTarget.studentIds.length} പേർക്ക് അൺലോക്ക് നൽകുക` : "അൺലോക്ക് നൽകുക"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1-CLICK TERM MARK TRANSFER MODAL (MOVE / COPY) */}
      {isTermTransferModalOpen && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 truncate">
                    {activeCohortFull} മാർക്കുകൾ മറ്റൊരു ടേമിലേക്ക് മാറ്റുക
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    തെറ്റായ ടേമിൽ എൻ്റർ ചെയ്ത മാർക്കുകൾ ഒറ്റ ക്ലിക്കിൽ ശരിയായ ടേമിലേക്ക് മാറ്റാം
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTermTransferModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">ഏത് ടേമിൽ നിന്ന്</label>
                <select
                  value={transferSourceTerm}
                  onChange={(e) => setTransferSourceTerm(e.target.value as ExamTermType)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-900 outline-none"
                >
                  <option value="quarterly">പാദവാർഷികം</option>
                  <option value="half_yearly">അർദ്ധവാർഷികം</option>
                  <option value="annual">വാർഷികം</option>
                  <option value="model">മോഡൽ പരീക്ഷ</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ഏത് ടേമിലേക്ക്</label>
                <select
                  value={transferTargetTerm}
                  onChange={(e) => setTransferTargetTerm(e.target.value as ExamTermType)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-900 outline-none"
                >
                  <option value="quarterly">പാദവാർഷികം</option>
                  <option value="half_yearly">അർദ്ധവാർഷികം</option>
                  <option value="annual">വാർഷികം</option>
                  <option value="model">മോഡൽ പരീക്ഷ</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-700">രീതി</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTransferMode("move")}
                  className={`min-h-[44px] p-2.5 rounded-xl border text-left cursor-pointer ${
                    transferMode === "move"
                      ? "bg-amber-50 border-amber-500 text-amber-950"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="font-extrabold">നീക്കുക (Move)</div>
                  <div className="text-[11px] opacity-80">പഴയ ടേമിൽ നിന്ന് മാറ്റി ഒഴിവാക്കും</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTransferMode("copy")}
                  className={`min-h-[44px] p-2.5 rounded-xl border text-left cursor-pointer ${
                    transferMode === "copy"
                      ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="font-extrabold">പകർത്തുക (Copy)</div>
                  <div className="text-[11px] opacity-80">രണ്ടിലും മാർക്കുകൾ നിലനിൽക്കും</div>
                </button>
              </div>
            </div>

            {(() => {
              const rawSrcEntries =
                portalState?.resultsByTerm?.[transferSourceTerm]?.classes?.[assignedClass] ||
                (sadarActiveTerm === transferSourceTerm ? portalState?.resultsClasses?.[assignedClass] : []) ||
                [];
              const srcEntries =
                assignedDiv === "All"
                  ? rawSrcEntries
                  : rawSrcEntries.filter((e) => normalizeHubDivision(e.division) === assignedDiv);
              const filledCount = srcEntries.filter(
                (e) =>
                  (e.absentSubjects && e.absentSubjects.length > 0) ||
                  Object.values(e.subjectMarks || {}).some((v) => v !== null && v !== undefined)
              ).length;
              return (
                <div className={`p-3 rounded-xl text-xs font-bold ${
                  filledCount > 0 ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
                }`}>
                  {filledCount > 0
                    ? `✓ ${getExamTermLabelMlLocal(transferSourceTerm)}-ൽ ${filledCount} കുട്ടികളുടെ മാർക്കുകൾ മാറ്റാൻ തയ്യാറാണ്.`
                    : `⚠️ ${getExamTermLabelMlLocal(transferSourceTerm)}-ൽ മാർക്കുകളൊന്നും സേവ് ചെയ്തിട്ടില്ല.`}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsTermTransferModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                disabled={isSavingPatch || transferSourceTerm === transferTargetTerm}
                onClick={handleConfirmTermTransfer}
                className={`min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-65 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${isSavingPatch ? "btn-saving-active" : ""}`}
              >
                <SavingButtonContent
                  isSaving={isSavingPatch}
                  savingLabel="മാറ്റുന്നു..."
                  idleLabel={transferMode === "move" ? "ഇപ്പോൾ മാറ്റുക" : "കോപ്പി ചെയ്യുക"}
                  icon={<ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CLASS EXAM TIMETABLE & SEATING VIEWER MODAL */}
      {isClassSeatingModalOpen && (() => {
        const num = assignedClass.replace(/\D/g, "");
        const ttRows: any[] =
          portalState?.classTimetables?.[assignedClass] ||
          (num ? portalState?.classTimetables?.[num] : undefined) ||
          [];
        const isSeatingPub = Boolean(portalState?.madrasaProfile?.seatingPublished);
        const isTimetablePub = Boolean(portalState?.madrasaProfile?.timetablePublished);
        const seatingMode = portalState?.madrasaProfile?.seatingMode || "fixed";
        const dayNumbers = Array.from(
          new Set([
            ...ttRows.map((r: any, i: number) => Number(r.dayNum ?? r.day ?? i + 1)),
            ...scopedStudents.flatMap((st) =>
              Object.keys(portalState?.dailySeatingSummary?.[st.id] || {}).map((k) => Number(k))
            ),
          ])
        )
          .filter((n) => n > 0)
          .sort((a, b) => a - b);

        const activeDay = dayNumbers.includes(seatingPreviewDay) ? seatingPreviewDay : dayNumbers[0] || 1;

        return (
          <div
            className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsClassSeatingModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {activeCohortFull} · പരീക്ഷാ ടൈംടേബിൾ & ഹാൾ സീറ്റിംഗ്
                  </h3>
                  <p className="text-xs text-slate-500">
                    {seatingMode === "daily_shuffle"
                      ? "ദിവസേന മാറുന്ന ഹാൾ സീറ്റിംഗ് (Daily Shuffle)"
                      : "ഫിക്സ്ഡ് ഹാൾ സീറ്റിംഗ്"}
                    {!isSeatingPub ? " · സീറ്റിംഗ് സദർ പബ്ലിഷ് ചെയ്തിട്ടില്ല" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsClassSeatingModalOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 text-xs">
                {/* Class Timetable Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-slate-900">പരീക്ഷാ ടൈംടേബിൾ</h4>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {isTimetablePub ? "പബ്ലിഷ് ചെയ്തത്" : "ഡ്രാഫ്റ്റ്"}
                    </span>
                  </div>
                  {ttRows.length > 0 ? (
                    <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                      {ttRows.map((row: any, idx: number) => (
                        <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-slate-500 mr-2 tabular-nums">
                              Day {row.dayNum ?? row.day ?? idx + 1}
                            </span>
                            <span className="font-bold text-slate-900">{row.subject}</span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                            {row.dateStr || "-"} {row.timeStr ? `· ${row.timeStr}` : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-slate-500 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      ടൈംടേബിൾ ഇതുവരെ തയ്യാറാക്കിയിട്ടില്ല.
                    </p>
                  )}
                </div>

                {/* Class Student Seating Section */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-extrabold text-slate-900">വിദ്യാർത്ഥികളുടെ ഹാൾ & സീറ്റ് നമ്പർ</h4>
                    {seatingMode === "daily_shuffle" && dayNumbers.length > 0 && (
                      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 overflow-x-auto max-w-full">
                        {dayNumbers.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setSeatingPreviewDay(d)}
                            className={`min-h-[40px] px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap tabular-nums ${
                              activeDay === d ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600"
                            }`}
                          >
                            Day {d}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                    {scopedStudents.map((st, idx) => {
                      const seat =
                        seatingMode === "daily_shuffle"
                          ? portalState?.dailySeatingSummary?.[st.id]?.[activeDay] || portalState?.seatingSummary?.[st.id]
                          : portalState?.seatingSummary?.[st.id];
                      return (
                        <div key={st.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="font-mono text-slate-400 mr-1.5 tabular-nums">
                              {String(st.rollNo ?? st.rollNumber ?? idx + 1).padStart(2, "0")}
                            </span>
                            <span className="font-bold text-slate-900">{st.name}</span>
                          </div>
                          {seat ? (
                            <span className="font-mono font-bold text-emerald-800 tabular-nums shrink-0">
                              {seat.hallName} · B{seat.benchNumber} · S{seat.seatNumber}
                            </span>
                          ) : (
                            <span className="text-slate-400 shrink-0">നിർണ്ണയിച്ചിട്ടില്ല</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SCOPED QUICK STUDENT ADD / EDIT SHEET */}
      <QuickStudentAddSheet
        isOpen={isQuickAddOpen}
        onClose={() => {
          setIsQuickAddOpen(false);
          setQuickEditStudent(null);
        }}
        students={scopedStudents}
        classDivisionsMap={portalState?.classDivisionsMap || {}}
        madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "Madrasa"}
        madrasaPlace={portalState?.madrasaProfile?.madrasaPlace || ""}
        autoCalculateMeeladCategory={portalState?.madrasaProfile?.autoCalculateMeeladCategory ?? true}
        initialMode={quickEditStudent ? "single" : "batch_names"}
        initialStudentToEdit={quickEditStudent}
        defaultClass={assignedClass}
        defaultDivision={assignedDiv !== "All" ? assignedDiv : "A"}
        lockedClassLevel={assignedClass}
        lockedDivision={assignedDiv !== "All" ? assignedDiv : undefined}
        onUpsertStudents={handleUpsertScopedStudents}
        studentPinSource={portalState?.madrasaProfile?.studentPinSource || "dob"}
        onOpenSamasthaImporter={() => {
          setIsQuickAddOpen(false);
          setIsUsthadSamasthaModalOpen(true);
        }}
      />

      {/* HIFZ REGISTER PRINTOUT STUDIO */}
      <HifzRegisterPrintModal
        isOpen={isHifzPrintOpen}
        onClose={() => setIsHifzPrintOpen(false)}
        students={classStudents}
        madrasaName={portalState?.madrasaProfile?.madrasaName || publicMeta?.madrasaName || "Madrasa"}
        madrasaPlace={portalState?.madrasaProfile?.madrasaPlace || publicMeta?.madrasaPlace || ""}
        madrasaRegNo={portalState?.madrasaProfile?.madrasaRegNo || ""}
        academicYear={portalState?.madrasaProfile?.academicYear || "2026-2027"}
        usthadName={loggedInUsthad?.name || ""}
        initialClass={assignedClass}
        initialDivision={assignedDiv}
        allowClassSwitch={false}
      />

      {/* SAMASTHA CSV / EXCEL SCOPED IMPORTER MODAL */}
      <SamasthaCsvImporterModal
        isOpen={isUsthadSamasthaModalOpen}
        onClose={() => setIsUsthadSamasthaModalOpen(false)}
        onImportStudents={handleImportScopedSamasthaStudents}
        defaultClass={assignedClass}
        defaultDivision={assignedDiv !== "All" ? assignedDiv : "A"}
        lockedClassLevel={assignedClass}
        lockedDivision={assignedDiv !== "All" ? assignedDiv : undefined}
        existingStudentsCount={scopedStudents.length}
        existingStudents={scopedStudents}
      />

      {/* CLASS / DIVISION COHORT SWITCHER & UNSAVED CHANGES MODAL */}
      {isClassSwitchModalOpen && (
        <div
          className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            setPendingSwitchCohort(null);
            setIsClassSwitchModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            {pendingSwitchCohort ? (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        സേവ് ചെയ്യാത്ത മാറ്റങ്ങളുണ്ട്
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {activeCohortFull}-ൽ നൽകിയ വിവരങ്ങൾ സേവ് ചെയ്യാതെ{" "}
                        <strong>{formatCohortFullLabel(pendingSwitchCohort)}</strong>-ലേക്ക് മാറണോ?
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSwitchCohort(null);
                      setIsClassSwitchModalOpen(false);
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isSavingPatch}
                    onClick={async () => {
                      let allOk = true;
                      if (hasUnsavedMarks && !isClassSubmittedLocked) {
                        const ok = await handleSaveClassMarks();
                        if (!ok) allOk = false;
                      }
                      if (allOk && hasUnsavedTarbiyah && !isTarbiyahTeacherLocked) {
                        const ok = await handleSaveClassTarbiyah();
                        if (!ok) allOk = false;
                      }
                      if (allOk && pendingSwitchCohort) {
                        performCohortSwitch(pendingSwitchCohort);
                      }
                    }}
                    className="w-full min-h-[46px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Save className="w-4 h-4" />
                    <span>സേവ് ചെയ്ത് {formatCohortShortLabel(pendingSwitchCohort)}-ലേക്ക് മാറുക</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingSwitchCohort) performCohortSwitch(pendingSwitchCohort);
                      }}
                      className="min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                    >
                      സേവ് ചെയ്യാതെ മാറുക
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingSwitchCohort(null);
                        setIsClassSwitchModalOpen(false);
                      }}
                      className="min-h-[44px] rounded-xl border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      തുടരുക ({activeCohortShort})
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      ക്ലാസ്സും ഡിവിഷനും മാറ്റുക
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      നിങ്ങൾക്ക് ചുമതലയുള്ള {assignedCohortsList.length} ചുമതലകളിൽ ഒന്ന് തിരഞ്ഞെടുക്കുക
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsClassSwitchModalOpen(false)}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                  {assignedCohortsList.map((cohort) => {
                    const isCur =
                      normalizeHubClass(cohort.classLevel) === assignedClass &&
                      normalizeUsthadDivisionScope(cohort.division) === assignedDiv;
                    const shortCode = formatCohortShortLabel(cohort);
                    const fullTitle = formatCohortFullLabel(cohort);
                    const cohortCount = (portalState?.students || []).filter((s) =>
                      doesStudentMatchCohort(s, cohort)
                    ).length;
                    return (
                      <button
                        key={`${cohort.classLevel}::${cohort.division}`}
                        type="button"
                        onClick={() => requestCohortSwitch(cohort)}
                        className={`w-full min-h-[54px] p-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                          isCur
                            ? "border-emerald-500 bg-emerald-50/70"
                            : "border-slate-200 hover:border-emerald-400 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`min-w-[44px] px-2 h-9 rounded-xl flex items-center justify-center text-xs font-black tabular-nums shrink-0 ${
                              isCur ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {shortCode}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                              {fullTitle}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {cohortCount} വിദ്യാർത്ഥികൾ
                            </p>
                          </div>
                        </div>
                        {isCur ? (
                          <span className="text-[11px] font-extrabold text-emerald-700 shrink-0">
                            ഇപ്പോൾ സജീവം
                          </span>
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
