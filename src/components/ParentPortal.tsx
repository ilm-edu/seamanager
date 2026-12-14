import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ArrowLeft,
  GraduationCap,
  HeartHandshake,
  Trophy,
  CalendarCheck2,
  Lock,
  Unlock,
  KeyRound,
  Users,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Sparkles,
  PhoneCall,
  MessageCircle,
  RefreshCw,
  LogOut,
  Eye,
  EyeOff,
  Calendar,
  MapPin,
  ShieldCheck,
  Send,
  X,
  Check,
  Award,
  UserCheck,
  Clock,
  Home,
  Building2,
  User,
  History,
  GitCompareArrows,
  TrendingUp,
  TrendingDown,
  Minus,
  ReceiptText,
  ChevronRight,
} from "lucide-react";
import {
  Student,
  StudentPinSourceType,
  SiblingSecurityMode,
  ExamResultSettings,
  StudentResultEntry,
  MadrasaExamResult,
  StudentTarbiyahRecord,
  TarbiyahCycle,
  TarbiyahQuestion,
  TarbiyahQuestionCadence,
  TarbiyahCadenceBucketKey,
  StudentSeatingSummary,
  verifyStrictStudentPin,
  deriveStudentPin,
  doesDobMatch,
  formatDobReadable,
  toDobDateInputValue,
  evaluateParentEntryLockStatus,
  getLocalTodayYmd,
  ExamTermType,
  TarbiyahPublishCheckpoint,
  normalizeTarbiyahMadrasaId,
  normalizeTarbiyahClassName,
  isTarbiyahParentQuestion,
  isTarbiyahTeacherQuestion,
  computeTarbiyahQuestionMaxPoints,
  TarbiyahPortalVisibility,
  TarbiyahResultPublishConfig,
  TarbiyahUiStyle,
  isClassApplicableToTarbiyahCycle,
  evaluateTarbiyahPortalVisibility,
  evaluateTarbiyahResultPublished,
} from "../types";
import PortalLoadingSkeleton, { InlineLoginSpinner } from "./PortalLoadingSkeleton";
import {
  ALL_TARBIYAH_CADENCE_BUCKETS,
  getQuestionCadence,
  getQuestionCadenceBucket,
  isPeriodicBucket,
  isCustomIntervalBucket,
  coerceToBucketKey,
  resolveActivePeriodKeyForQuestion,
  getCadenceLabelMl,
  getCadenceShortMl,
  getLoggedPeriodCountForQuestion,
  computeQuestionBaseMaxPoints,
  computeQuestionBonusMaxPoints,
  mergeSidePeriodSubmission,
  computeStudentPublishBreakdown,
  evaluateTarbiyahCadenceAvailability,
  evaluateParentCategorySubmitLock,
  ParentCategoryLockEval,
  formatPeriodKeyMl,
  getIstWallDate,
  getLocalPeriodKey,
  doesPeriodKeyMatchBucket,
  resolvePeriodKeyBucket,
  isTarbiyahPeriodPublishLocked,
  isTarbiyahPeriodBackdatedEditable,
  sortQuestionsPinnedFirst,
  partitionQuestionsByPendingPriority,
  hasPendingQuestionsInActivePeriod,
  buildPeriodHistoryTimeline,
  PartitionedQuestionItem,
  computeTarbiyahHomePrioritySummary,
  TarbiyahUpcomingSlotInfo,
  resolveParentCadenceUrgentCountdown,
  buildParentProgramDayCalendar,
} from "../utils/tarbiyahCadence";
import { ParentProgramCalendarPanel } from "./tarbiyah/ParentProgramCalendarPanel";
import { ParentTarbiyahSwipeDeck } from "./tarbiyah/ParentTarbiyahSwipeDeck";
import {
  loadTarbiyahV2Store,
  saveTarbiyahV2StoreLocally,
} from "../utils/tarbiyahStore";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { fetchWithTimeout, withAsyncTimeout } from "../utils/adminAuthHeaders";
import {
  HUB_KEYS,
  normalizeHubClass,
  normalizeHubDivision,
  normalizePhoneLast10,
  buildSeatingSummaryMap,
  buildDailySeatingSummaryMap,
  collectStoredTarbiyahCycles,
  collectStoredMeeladSnapshot,
  dispatchHubSyncEvent,
  sha256Hex,
  parseDobPartsClient,
  sanitizeAliasDocKey,
} from "../utils/centralHubSync";
import { getLocalMadrasaResults, saveLocalMadrasaResults } from "./ResultManager";
import { renderQuestionInputWidget } from "./TarbiyahManager";
import { TarbiyahBonusToggle, TarbiyahWidgetFeedbackMeta } from "./tarbiyah/TarbiyahWidgets";
import {
  TarbiyahConfettiCanvas,
  TarbiyahFloatingParticle,
  TarbiyahFlyingParticles,
} from "./tarbiyah/TarbiyahGamifiedOverlay";
import {
  isTarbiyahSfxMuted,
  playTarbiyahPointSound,
  playTarbiyahVictoryFanfare,
  prefersReducedMotion,
  setTarbiyahSfxMuted,
  triggerTarbiyahHaptic,
} from "../utils/tarbiyahGamifiedFeedback";
import { triggerCelebration, triggerCelebrationDebounced, shouldSkipTapCelebration, sortClassNames } from "./StudentResultPortal";
import LiveCountdownTimer from "./LiveCountdownTimer";
import { SavingButtonContent } from "./SavingProgressLabel";
import { isDeadlineExpired, formatDeadlineDisplayMl } from "../utils/deadlineTime";
import {
  evaluateSubjectScore,
  calculateStudentOverallResult,
  OFFICIAL_BOARD_GRADE_RULES,
  resolveSubjectAssessment,
  getStudentComponentMarkValue,
} from "../utils/resultUtils";
import { getDynamicAcademicYear } from "../data/subjectDirectory";
import {
  buildDemoParentDirectory,
  buildDemoParentStudentPayload,
  saveDemoParentTarbiyahSubmission,
  isDemoSandboxActive,
} from "../utils/demoMadrasaSandbox";

export type ParentPortalTab = "home" | "exam_seat" | "results" | "tarbiyah" | "profile";

interface DirectoryStudentItem {
  id: string;
  name: string;
  division: string;
  rollNo?: string | number;
  hasCustomPin?: boolean;
  customPin?: string;
  accessPin?: string;
}

interface PublishedResultTermSnapshot {
  examTitle: string;
  examTerm: string;
  academicYear?: string;
  publishedAt?: string;
  settings?: ExamResultSettings | null;
  entry: StudentResultEntry;
}

interface TarbiyahCyclePayload {
  id?: string;
  cycleNumber?: number;
  title?: string;
  uiStyle?: TarbiyahUiStyle;
  status?: TarbiyahCycle["status"];
  academicYear?: string;
  frequency?: string;
  startDate?: string;
  endDate?: string;
  parentStartDate?: string;
  applicableClasses?: TarbiyahCycle["applicableClasses"];
  dailyTimeWindow?: TarbiyahCycle["dailyTimeWindow"];
  portalVisibility?: TarbiyahPortalVisibility;
  portalVisibilityStatus?: "visible" | "upcoming" | "ended" | "hidden";
  cadenceSchedules?: TarbiyahCycle["cadenceSchedules"];
  resultPublishConfig?: TarbiyahResultPublishConfig;
  allowParentEditBeforeDeadline?: boolean;
  allowBackdatedEntries?: boolean;
  isArchived?: boolean;
  isParentWindowOpen?: boolean;
  isTeacherWindowOpen?: boolean;
  isPublishedBySadar?: boolean;
  publishHistory?: TarbiyahPublishCheckpoint[];
  hasPeriodicQuestions?: boolean;
  hasPostSubmitUnlock?: boolean;
  isPostSubmitLocked?: boolean;
  categoryLocks?: Partial<
    Record<
      TarbiyahQuestionCadence,
      {
        isSubmittedForPeriod: boolean;
        isCategoryLocked: boolean;
        hasPostSubmitUnlock: boolean;
        hasPastPeriodUnlock?: boolean;
        isCurrentPeriodPublishLocked?: boolean;
        unlockedTargetPeriodKey?: string;
        lastSubmittedAt?: string;
      }
    >
  >;
  studentUnlockInfo?: {
    unlockedAt?: string;
    unlockedUntil?: string;
    unlockedByName?: string;
    reason?: string;
    targetPeriodKey?: string;
  };
  parentDeadline?: string;
  rawParentDeadline?: string;
  allowUsthadParentUnlock?: boolean;
  classParentOverrides?: TarbiyahCycle["classParentOverrides"];
  unlockedParentStudentIds?: TarbiyahCycle["unlockedParentStudentIds"];
  parentLockReason?: "deadline_expired" | "window_closed" | "manual_closed" | null;
  parentUnlockSource?: "student_override" | "class_override" | "global_window" | null;
  questions: TarbiyahQuestion[];
  record: StudentTarbiyahRecord | null;
}

interface TarbiyahReceiptInfo {
  cycleTitle: string;
  studentName: string;
  classLevel: string;
  division?: string;
  parentEvaluatorName: string;
  submittedAtIso: string;
  totalParentPoints: number;
  maxParentPoints: number;
  madrasaName: string;
}

function formatReceiptDateTime(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const datePart = safeDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timePart = safeDate.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

interface ScopedStudentPayload {
  student: {
    id: string;
    name: string;
    classLevel: string;
    division: string;
    rollNo?: string | number;
    admissionNumber?: string;
    fatherName?: string;
    gender?: "Male" | "Female";
    festivalCategory?: string;
    houseTeam?: string;
    hasCustomPin?: boolean;
    phoneMasked?: string;
    pinResetRequest?: {
      newPin: string;
      requestedAt: string;
      status: "pending" | "approved" | "rejected";
      reviewedAt?: string;
      reviewedBy?: string;
    };
  };
  examResult: {
    examTitle: string;
    examTerm: string;
    academicYear: string;
    settings: ExamResultSettings | null;
    entry: StudentResultEntry | null;
  };
  publishedResultsByTerm?: Partial<Record<string, PublishedResultTermSnapshot>>;
  tarbiyah: TarbiyahCyclePayload | null;
  tarbiyahCycles?: TarbiyahCyclePayload[];
  meelad: {
    eventInfo: any;
    teams: any[];
    categories: any[];
    stages: any[];
    pointSettings?: any;
    festStudent: any;
    myPrograms: any[];
    allProgramsSummary: any[];
  } | null;
  attendanceAndSchedule: {
    daysPresent?: number;
    totalWorkingDays?: number;
    attendanceText?: string;
    seatingPublished?: boolean;
    timetablePublished?: boolean;
    seatingMode?: "fixed" | "daily_shuffle";
    classTimetable: any[];
    seatingSeat: StudentSeatingSummary | null;
    dailySeating?: Record<number, StudentSeatingSummary>;
  };
  adminLinkedSiblings: Array<{
    id: string;
    name: string;
    classLevel: string;
    division: string;
    rollNo?: string | number;
  }>;
}

interface MadrasaHeaderMeta {
  madrasaName: string;
  madrasaPlace: string;
  madrasaRegNo: string;
  madrasaWhatsapp: string;
  academicYear: string;
}

interface ParentPortalProps {
  instId?: string;
  defaultMadrasaId?: string;
  isDemoSandbox?: boolean;
  onBackToApp?: () => void;
  onBackToLanding?: () => void;
}

function getGradeBadgeColor(grade?: string): string {
  if (!grade) return "text-slate-600 bg-slate-100";
  if (grade === "A+") return "text-emerald-800 bg-emerald-100";
  if (grade === "A") return "text-sky-800 bg-sky-100";
  if (grade === "B+" || grade === "B") return "text-indigo-800 bg-indigo-100";
  if (grade === "C" || grade === "D+" || grade === "D") return "text-amber-800 bg-amber-100";
  return "text-rose-800 bg-rose-100";
}

function computeRankPointsFallback(rank?: number | null, isGroup?: boolean, ps?: any): number {
  if (!rank) return 0;
  if (isGroup) {
    if (rank === 1) return Number(ps?.groupFirstPlace ?? 10);
    if (rank === 2) return Number(ps?.groupSecondPlace ?? 6);
    if (rank === 3) return Number(ps?.groupThirdPlace ?? 3);
    return 0;
  }
  if (rank === 1) return Number(ps?.firstPlace ?? 5);
  if (rank === 2) return Number(ps?.secondPlace ?? 3);
  if (rank === 3) return Number(ps?.thirdPlace ?? 1);
  return 0;
}

function computeGradePointsFallback(grade?: string, ps?: any): number {
  if (!grade || grade === "None") return 0;
  switch (grade) {
    case "A+":
      return Number(ps?.gradeAPlus ?? 5);
    case "A":
      return Number(ps?.gradeA ?? 3);
    case "B+":
      return Number(ps?.gradeBPlus ?? 2);
    case "B":
      return Number(ps?.gradeB ?? 1);
    case "C":
      return Number(ps?.gradeC ?? 0);
    case "D":
      return Number(ps?.gradeD ?? 0);
    default:
      return 0;
  }
}

function sanitizeTarbiyahRecordForParent(
  rec: StudentTarbiyahRecord | null | undefined,
  isPublishedBySadar?: boolean,
  resultConfig?: TarbiyahResultPublishConfig
): StudentTarbiyahRecord | null {
  if (!rec) return null;
  const showTeacherMarks = resultConfig?.showTeacherMarks !== false;
  const safeParentPeriodLogs = rec.periodLogs?.parent ? { parent: rec.periodLogs.parent } : undefined;
  if (isPublishedBySadar === true && showTeacherMarks) {
    const hideBreakdown = resultConfig?.showQuestionBreakdown === false;
    return {
      ...rec,
      teacherScores: hideBreakdown ? {} : rec.teacherScores,
      teacherBonusScores: hideBreakdown ? {} : rec.teacherBonusScores,
      periodLogs: hideBreakdown ? safeParentPeriodLogs : rec.periodLogs,
      rank: resultConfig?.showRank === false ? undefined : rec.rank,
      questionRanks: resultConfig?.showRank === false ? undefined : rec.questionRanks,
      remarks: resultConfig?.showRemarks === false ? undefined : rec.remarks,
    };
  }
  const pTotal = rec.totalParentPoints || 0;
  const pMax = rec.maxParentPoints || 0;
  return {
    ...rec,
    teacherScores: {},
    teacherBonusScores: {},
    periodLogs: safeParentPeriodLogs,
    teacherEvaluatedAt: undefined,
    teacherEvaluatorName: undefined,
    totalTeacherPoints: 0,
    maxTeacherPoints: 0,
    totalScore: pTotal,
    maxTotalScore: pMax,
    percentage: pMax > 0 ? Math.round((pTotal / pMax) * 100) : 0,
    rank: isPublishedBySadar === true && resultConfig?.showRank !== false ? rec.rank : undefined,
    questionRanks: undefined,
    remarks: undefined,
  };
}

function computeDynamicClassRankForStudent(
  clsRecords: Record<string, StudentTarbiyahRecord> | undefined | null,
  studentId: string,
  useTeacherMarks: boolean
): number | undefined {
  if (!clsRecords || !studentId) return undefined;
  const evalRows = Object.entries(clsRecords)
    .map(([sid, r]) => {
      if (!r) return null;
      const score = useTeacherMarks ? Number(r.totalScore) || 0 : Number(r.totalParentPoints) || 0;
      const maxScore = useTeacherMarks ? Number(r.maxTotalScore) || 0 : Number(r.maxParentPoints) || 0;
      const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : Number(r.percentage) || 0;
      const hasEval = score > 0 || Boolean(r.parentVerified) || Boolean(r.teacherEvaluatedAt);
      if (!hasEval) return null;
      return { sid, pct, score, name: String(r.studentName || "") };
    })
    .filter(Boolean) as Array<{ sid: string; pct: number; score: number; name: string }>;
  evalRows.sort((a, b) => {
    if (b.pct !== a.pct) return b.pct - a.pct;
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name);
  });
  let curRank = 0;
  let prevPct = -1;
  let prevScore = -1;
  for (let i = 0; i < evalRows.length; i++) {
    const item = evalRows[i];
    if (i === 0 || item.pct !== prevPct || item.score !== prevScore) {
      curRank = i + 1;
      prevPct = item.pct;
      prevScore = item.score;
    }
    if (item.sid === studentId) return curRank;
  }
  return undefined;
}

function getExamTermLabelMl(term?: string): string {
  if (term === "quarterly") return "പാദവാർഷിക പരീക്ഷ";
  if (term === "half_yearly") return "അർദ്ധവാർഷിക പരീക്ഷ";
  if (term === "annual") return "വാർഷിക പരീക്ഷ";
  if (term === "model") return "മോഡൽ പരീക്ഷ";
  return term || "പരീക്ഷാ ഫലം";
}

function hasAnyEnteredResultMarks(entry: StudentResultEntry | null | undefined): boolean {
  if (!entry) return false;
  if (entry.status === "withheld") return true;
  if (Array.isArray(entry.absentSubjects) && entry.absentSubjects.length > 0) return true;
  const marks = entry.subjectMarks || {};
  return Object.values(marks).some((v) => v !== null && v !== undefined && String(v) !== "");
}

interface ParentTarbiyahOutboxItem {
  cycleId: string;
  studentId: string;
  cadenceFilter?: TarbiyahCadenceBucketKey | TarbiyahQuestionCadence;
  targetPeriodKey?: string;
  patchId?: string;
  parentName: string;
  parentScores: Record<string, number>;
  bonusCheckedMap?: Record<string, boolean>;
  submittedAt: string;
  declarationAccepted: boolean;
  pendingRetry: boolean;
  totalParentPoints?: number;
  maxParentPoints?: number;
}

const PARENT_TARBIYAH_OUTBOX_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PARENT_SESSION_STORAGE_PREFIX = "madrasa_parent_session_v1_";
const PARENT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface PersistedParentSession {
  token: string;
  activeChildId: string;
  savedAt: string;
}

function createClientPatchId(prefix: string = "ptar"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function savePersistedParentSession(instKey: string, token: string, activeChildId: string): void {
  try {
    if (!instKey || !token || !token.startsWith("pst1.")) return;
    const payload: PersistedParentSession = {
      token,
      activeChildId,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${PARENT_SESSION_STORAGE_PREFIX}${instKey}`, JSON.stringify(payload));
  } catch {}
}

function readPersistedParentSession(instKey: string): PersistedParentSession | null {
  try {
    if (!instKey) return null;
    const raw = localStorage.getItem(`${PARENT_SESSION_STORAGE_PREFIX}${instKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedParentSession;
    if (!parsed?.token || !parsed.token.startsWith("pst1.")) return null;
    const ts = parsed.savedAt ? new Date(parsed.savedAt).getTime() : 0;
    if (ts > 0 && Date.now() - ts > PARENT_SESSION_TTL_MS) {
      localStorage.removeItem(`${PARENT_SESSION_STORAGE_PREFIX}${instKey}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearPersistedParentSession(instKey: string): void {
  try {
    if (!instKey) return;
    localStorage.removeItem(`${PARENT_SESSION_STORAGE_PREFIX}${instKey}`);
  } catch {}
}

function getParentTarbiyahOutboxKey(
  instKey: string,
  studentId: string,
  cycleId: string,
  cadenceFilter?: TarbiyahCadenceBucketKey | TarbiyahQuestionCadence,
  targetPeriodKey?: string
): string {
  return `tarbiyah_outbox_${instKey}_${studentId}_${cycleId || "default"}${
    cadenceFilter ? `_${cadenceFilter}` : ""
  }${targetPeriodKey ? `_${targetPeriodKey}` : ""}`;
}

function saveParentTarbiyahOutbox(instKey: string, item: ParentTarbiyahOutboxItem): void {
  try {
    localStorage.setItem(
      getParentTarbiyahOutboxKey(
        instKey,
        item.studentId,
        item.cycleId,
        item.cadenceFilter,
        item.targetPeriodKey
      ),
      JSON.stringify(item)
    );
  } catch {}
}

function removeParentTarbiyahOutbox(
  instKey: string,
  studentId: string,
  cycleId: string,
  cadenceFilter?: TarbiyahCadenceBucketKey | TarbiyahQuestionCadence,
  targetPeriodKey?: string
): void {
  try {
    localStorage.removeItem(
      getParentTarbiyahOutboxKey(instKey, studentId, cycleId, cadenceFilter, targetPeriodKey)
    );
  } catch {}
}

function getActiveStudentUnlockTargetPk(
  cycle: TarbiyahCyclePayload | null | undefined,
  studentId: string,
  classLevel?: string
): string {
  if (!cycle || !studentId) return "";
  const fromCat = Object.values(cycle.categoryLocks || {})
    .map((l) => l?.unlockedTargetPeriodKey)
    .find(
      (pk) =>
        typeof pk === "string" &&
        pk.trim().length > 0 &&
        !isTarbiyahPeriodPublishLocked(cycle as Partial<TarbiyahCycle>, classLevel, pk.trim())
    );
  if (fromCat) return fromCat.trim();

  const checkOv = (
    ov:
      | {
          isOpen?: boolean;
          unlockedAt?: string;
          unlockedUntil?: string;
          extendedUntil?: string;
          targetPeriodKey?: string;
        }
      | undefined
  ): string => {
    if (!ov || ov.isOpen === false || !ov.unlockedAt || !ov.targetPeriodKey) return "";
    const until = ov.unlockedUntil || ov.extendedUntil;
    if (until && isDeadlineExpired(until)) return "";
    const pk = String(ov.targetPeriodKey).trim();
    if (!pk) return "";
    if (isTarbiyahPeriodPublishLocked(cycle as Partial<TarbiyahCycle>, classLevel, pk)) return "";
    const rec = cycle.record;
    let lastTargetSubMs = NaN;
    if (pk === "term") {
      lastTargetSubMs = rec?.termEvaluatedAt ? Date.parse(rec.termEvaluatedAt) : NaN;
    } else {
      const pMap = rec?.periodLogs?.parent?.[pk] || {};
      Object.values(pMap).forEach((ent) => {
        const ts = ent?.updatedAt ? Date.parse(ent.updatedAt) : NaN;
        if (!Number.isNaN(ts) && (Number.isNaN(lastTargetSubMs) || ts > lastTargetSubMs)) {
          lastTargetSubMs = ts;
        }
      });
    }
    const unlockedAtMs = Date.parse(ov.unlockedAt);
    if (!Number.isNaN(unlockedAtMs) && (Number.isNaN(lastTargetSubMs) || unlockedAtMs > lastTargetSubMs)) {
      return pk;
    }
    return "";
  };

  const rawCls = String(classLevel || "").trim();
  const normCls = rawCls ? normalizeTarbiyahClassName(rawCls) : "";
  const clsOv = rawCls
    ? cycle.classParentOverrides?.[normCls] || cycle.classParentOverrides?.[rawCls]
    : undefined;

  return (
    checkOv(cycle.studentUnlockInfo) ||
    checkOv(cycle.unlockedParentStudentIds?.[studentId] as any) ||
    checkOv(clsOv as any) ||
    ""
  );
}

function canEditTargetPeriod(
  tc: Partial<TarbiyahCycle> | null | undefined,
  classLevel: string | null | undefined,
  unlockedPk: string | null | undefined,
  targetPk: string | null | undefined
): boolean {
  const pk = String(targetPk || "").trim();
  if (!tc || !pk) return false;
  if (isTarbiyahPeriodPublishLocked(tc, classLevel, pk)) return false;
  if (unlockedPk && unlockedPk === pk) return true;
  return isTarbiyahPeriodBackdatedEditable(tc, classLevel, pk);
}

function computeCycleCategoryLocksSummary(
  tc: Partial<TarbiyahCycle>,
  rawRec: Partial<StudentTarbiyahRecord> | null | undefined,
  studentId: string,
  isWindowLocked: boolean,
  classLevel?: string
) {
  const qs = (tc.questions || []).filter(isTarbiyahParentQuestion);
  const cadencesPresent = ALL_TARBIYAH_CADENCE_BUCKETS.filter((b) =>
    qs.some((q) => getQuestionCadenceBucket(q) === b)
  );
  const categoryLocks: NonNullable<TarbiyahCyclePayload["categoryLocks"]> = {};
  const nowMs = Date.now();
  cadencesPresent.forEach((cad) => {
    const ev = evaluateParentCategorySubmitLock(
      tc,
      qs,
      rawRec,
      studentId,
      cad,
      nowMs,
      isWindowLocked,
      classLevel
    );
    categoryLocks[cad] = {
      isSubmittedForPeriod: ev.isSubmittedForPeriod,
      isCategoryLocked: ev.isCategoryLocked,
      hasPostSubmitUnlock: ev.hasPostSubmitUnlock,
      ...(ev.hasPastPeriodUnlock ? { hasPastPeriodUnlock: true } : {}),
      ...(ev.isCurrentPeriodPublishLocked ? { isCurrentPeriodPublishLocked: true } : {}),
      ...(ev.unlockedTargetPeriodKey ? { unlockedTargetPeriodKey: ev.unlockedTargetPeriodKey } : {}),
      lastSubmittedAt: ev.lastSubmittedAt,
    };
  });
  const anyCategoryUnlocked = cadencesPresent.some((cad) => !categoryLocks[cad]!.isCategoryLocked);
  const allSubmittedLocked =
    cadencesPresent.length > 0
      ? cadencesPresent.every((cad) => categoryLocks[cad]!.isCategoryLocked)
      : Boolean(
          rawRec?.parentVerified &&
            !(Boolean(tc.allowParentEditBeforeDeadline) && !isWindowLocked)
        );
  const anyUnlockActive = cadencesPresent.some(
    (cad) => categoryLocks[cad]!.hasPostSubmitUnlock || categoryLocks[cad]!.hasPastPeriodUnlock
  );
  return { categoryLocks, allSubmittedLocked, anyCategoryUnlocked, anyUnlockActive };
}

function readParentTarbiyahOutboxesForStudent(instKey: string, studentId: string): ParentTarbiyahOutboxItem[] {
  const results: ParentTarbiyahOutboxItem[] = [];
  try {
    const prefix = `tarbiyah_outbox_${instKey}_${studentId}_`;
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(prefix)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as ParentTarbiyahOutboxItem;
      const ts = parsed?.submittedAt ? new Date(parsed.submittedAt).getTime() : 0;
      if (!parsed || !parsed.studentId || (ts > 0 && now - ts > PARENT_TARBIYAH_OUTBOX_TTL_MS)) {
        localStorage.removeItem(k);
        continue;
      }
      results.push(parsed);
    }
  } catch {}
  return results;
}

async function fetchWithWakeupRetry(
  url: string,
  options?: RequestInit,
  onStatusChange?: (statusText: string) => void
): Promise<Response> {
  const maxRetries = 4;
  const delays = [1000, 2000, 4000, 6000];
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0 && onStatusChange) {
        onStatusChange(`സെർവർ സജീവമാക്കുന്നു (${attempt}/${maxRetries})... കണക്റ്റിംഗ്...`);
      }
      const res = await fetchWithTimeout(url, options || {}, 15_000);
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        if (attempt < maxRetries) {
          if (onStatusChange) onStatusChange("സെർവർ സ്ലീപ്പിലാണ്, ഉണർത്തുന്നു... കണക്റ്റിംഗ്...");
          await new Promise((r) => setTimeout(r, delays[attempt] || 4000));
          continue;
        }
      }
      return res;
    } catch (err) {
      if (attempt < maxRetries) {
        if (onStatusChange) onStatusChange("നെറ്റ്‌വർക്ക് കണക്ഷൻ പരിശോധിക്കുന്നു... കണക്റ്റിംഗ്...");
        await new Promise((r) => setTimeout(r, delays[attempt] || 4000));
        continue;
      }
      throw err;
    }
  }
  return fetchWithTimeout(url, options || {}, 15_000);
}

export default function ParentPortal({
  instId,
  defaultMadrasaId,
  isDemoSandbox,
  onBackToApp,
  onBackToLanding,
}: ParentPortalProps) {
  const urlParams = useMemo(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const rawTab = (sp.get("tab") || "").trim();
      const rawView = (sp.get("view") || "").trim();
      const rawPortal = (sp.get("portal") || "").trim();
      const isTarbiyahEntry = rawView === "tarbiyah-portal" || rawPortal === "tarbiyah";
      const mappedTab = rawTab === "attendance" ? "exam_seat" : rawTab || (isTarbiyahEntry ? "tarbiyah" : "home");
      return {
        inst: (sp.get("inst") || "").trim(),
        madrasa: (sp.get("madrasa") || "").trim(),
        cls: (sp.get("class") || "").trim(),
        division: (sp.get("division") || "").trim(),
        student: (sp.get("student") || "").trim(),
        cycle: (sp.get("cycle") || "").trim(),
        year: (sp.get("year") || "").trim(),
        tab: (["home", "exam_seat", "results", "tarbiyah", "profile", "meelad"].includes(mappedTab) ? mappedTab : "home") as ParentPortalTab,
      };
    } catch {
      return { inst: "", madrasa: "", cls: "", division: "", student: "", cycle: "", year: "", tab: "home" as ParentPortalTab };
    }
  }, []);

  const effectiveInstKey = urlParams.inst || instId || urlParams.madrasa || defaultMadrasaId || "demo_madrasa";

  // Directory & source mode state
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [directoryLoadingStatus, setDirectoryLoadingStatus] = useState<string>("മദ്റസ ക്ലൗഡ് ഡാറ്റ സുരക്ഷിതമായി തയ്യാറാക്കുന്നു...");
  const [dataSourceMode, setDataSourceMode] = useState<"server" | "firestore" | "local" | "demo">("server");
  const firestoreFallbackDocRef = useRef<{ instId: string; data: any } | null>(null);
  const [madrasaMeta, setMadrasaMeta] = useState<MadrasaHeaderMeta>({
    madrasaName: "മദ്റസ പാരന്റ് പോർട്ടൽ",
    madrasaPlace: "",
    madrasaRegNo: "",
    madrasaWhatsapp: "",
    academicYear: getDynamicAcademicYear(),
  });
  const [studentPinSource, setStudentPinSource] = useState<StudentPinSourceType>("dob");
  const [siblingSecurityMode, setSiblingSecurityMode] = useState<SiblingSecurityMode>("strict_family_phone");
  const [directoryClasses, setDirectoryClasses] = useState<Record<string, DirectoryStudentItem[]>>({});
  const [divisionsByClass, setDivisionsByClass] = useState<Record<string, string[]>>({});
  const [madrasaUsthads, setMadrasaUsthads] = useState<any[]>([]);

  // Login Form State
  const [selectedClass, setSelectedClass] = useState<string>(urlParams.cls || "");
  const [selectedDivision, setSelectedDivision] = useState<string>(urlParams.division || "");
  const [selectedStudentId, setSelectedStudentId] = useState<string>(urlParams.student || "");
  const [enteredPin, setEnteredPin] = useState<string>("");
  const [showPinText, setShowPinText] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [loginStatusText, setLoginStatusText] = useState<string>("പരിശോധിക്കുന്നു...");

  // Local rate limit guard (used in local fallback mode)
  const [localFailTracker, setLocalFailTracker] = useState<{ count: number; lockUntil: number }>({
    count: 0,
    lockUntil: 0,
  });

  // Session & Multi-Child State
  const [sessionToken, setSessionToken] = useState<string>("");
  const verifiedPinsRef = useRef<Record<string, string>>({});
  const [pendingOutboxNonce, setPendingOutboxNonce] = useState<number>(0);
  const [manualSyncBusy, setManualSyncBusy] = useState<boolean>(false);
  const syncOutboxRef = useRef<((showFeedback?: boolean) => Promise<void>) | null>(null);
  const [linkedChildren, setLinkedChildren] = useState<Record<string, ScopedStudentPayload>>({});
  const [activeChildId, setActiveChildId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<ParentPortalTab>(urlParams.tab || "home");
  const [directoryRefreshNonce, setDirectoryRefreshNonce] = useState<number>(0);
  const [timerRefreshTick, setTimerRefreshTick] = useState<number>(0);

  // Toast feedback
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = useCallback((text: string, type: "success" | "error" | "info" = "success") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3800);
  }, []);

  // Tarbiyah Form State (for active child & cycle)
  const [tarParentName, setTarParentName] = useState<string>("");
  const [tarScores, setTarScores] = useState<Record<string, number>>({});
  const [tarBonusChecked, setTarBonusChecked] = useState<Record<string, boolean>>({});
  const [tarDeclaration, setTarDeclaration] = useState<boolean>(false);
  const [tarSubmitting, setTarSubmitting] = useState<boolean>(false);
  const [confirmTarSubmitOpen, setConfirmTarSubmitOpen] = useState<boolean>(false);
  const [activeParentCadenceTab, setActiveParentCadenceTab] = useState<TarbiyahCadenceBucketKey>("daily");
  const [pendingSubmitCadence, setPendingSubmitCadence] = useState<TarbiyahCadenceBucketKey | null>(null);
  const [selectedTarbiyahCycleId, setSelectedTarbiyahCycleId] = useState<string>("");
  const [activeTargetPeriodKeyOverride, setActiveTargetPeriodKeyOverride] = useState<string>("");
  const [isTarbiyahFocusMode, setIsTarbiyahFocusMode] = useState<boolean>(false);
  const [tarbiyahReceiptData, setTarbiyahReceiptData] = useState<TarbiyahReceiptInfo | null>(null);
  const [isTarbiyahHistoryOpen, setIsTarbiyahHistoryOpen] = useState<boolean>(false);
  const [isTarbiyahCompareOpen, setIsTarbiyahCompareOpen] = useState<boolean>(false);
  const [compareBaseCycleId, setCompareBaseCycleId] = useState<string>("");
  const [compareTargetCycleId, setCompareTargetCycleId] = useState<string>("");
  const [selectedResultTerm, setSelectedResultTerm] = useState<string>("");

  useEffect(() => {
    if (!isTarbiyahFocusMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsTarbiyahFocusMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isTarbiyahFocusMode]);

  useEffect(() => {
    setIsTarbiyahFocusMode(false);
  }, [activeChildId]);

  // Gamified Tarbiyah FX State
  const [gamifiedSfxMuted, setGamifiedSfxMuted] = useState<boolean>(() => isTarbiyahSfxMuted());
  const [floatingParticles, setFloatingParticles] = useState<TarbiyahFloatingParticle[]>([]);
  const [gamifiedHudBumpKey, setGamifiedHudBumpKey] = useState<number>(0);
  const [gamifiedConfettiKey, setGamifiedConfettiKey] = useState<number>(0);
  const particleIdRef = useRef<number>(1);
  const pendingCatFullRef = useRef<boolean>(false);
  const celebratedCatFullKeysRef = useRef<Set<string>>(new Set());

  const toggleGamifiedMute = useCallback(() => {
    setGamifiedSfxMuted((prev) => {
      const next = !prev;
      setTarbiyahSfxMuted(next);
      if (!next) {
        playTarbiyahPointSound(1, { forcePlay: true });
        triggerTarbiyahHaptic("collect", true);
      }
      return next;
    });
  }, []);

  const spawnGamifiedParticle = useCallback(
    (delta: number, x?: number, y?: number, isMilestone?: boolean) => {
      if (!(delta > 0) || prefersReducedMotion()) return;
      const id = particleIdRef.current++;
      const safeX =
        typeof x === "number" && x > 0
          ? x
          : typeof window !== "undefined"
            ? window.innerWidth / 2
            : 180;
      const safeY =
        typeof y === "number" && y > 0
          ? y
          : typeof window !== "undefined"
            ? window.innerHeight * 0.45
            : 240;
      setFloatingParticles((prev) => [...prev.slice(-10), { id, x: safeX, y: safeY, delta, isMilestone }]);
      setTimeout(() => {
        setFloatingParticles((prev) => prev.filter((p) => p.id !== id));
      }, 720);
    },
    []
  );

  const fireGamifiedWidgetFeedback = useCallback(
    (meta: TarbiyahWidgetFeedbackMeta) => {
      const catFullReached = pendingCatFullRef.current;
      pendingCatFullRef.current = false;
      const delta = Number(meta.delta) || 0;
      const isMilestone = Boolean(meta.isMilestone || catFullReached);
      if (delta > 0 || isMilestone) {
        playTarbiyahPointSound(Math.max(1, delta), { isMilestone });
        triggerTarbiyahHaptic(isMilestone ? "milestone" : "collect");
        if (delta > 0) {
          spawnGamifiedParticle(delta, meta.x, meta.y, isMilestone);
          setGamifiedHudBumpKey((k) => k + 1);
        }
        if (isMilestone) {
          setGamifiedConfettiKey((k) => k + 1);
        }
      } else {
        playTarbiyahPointSound(0);
        triggerTarbiyahHaptic("tap");
      }
    },
    [spawnGamifiedParticle]
  );

  // Sibling Switcher State (Pre-linked children only)

  // Reset PIN Request Modal State (both pre-login & logged-in)
  const [isResetPinOpen, setIsResetPinOpen] = useState<boolean>(false);
  const [resetStudentId, setResetStudentId] = useState<string>("");
  const [resetNewPin, setResetNewPin] = useState<string>("");
  const [resetConfirmPin, setResetConfirmPin] = useState<string>("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetConfirmStep, setResetConfirmStep] = useState<boolean>(false);
  const [isResettingPin, setIsResettingPin] = useState<boolean>(false);

  // Helper to generate WhatsApp deep-link message for Usthad
  const getUsthadWhatsAppUrl = useCallback(
    (childStudent?: { name: string; classLevel: string; division?: string } | null, reqPin?: string) => {
      if (!childStudent) return "https://wa.me/";
      const classUsthad =
        madrasaUsthads.find(
          (u: any) =>
            normalizeHubClass(u.classLevel) === normalizeHubClass(childStudent.classLevel) &&
            (!u.division || u.division === "All" || u.division === childStudent.division)
        ) ||
        madrasaUsthads.find((u: any) => u.classLevel === "All") ||
        madrasaUsthads[0];
      const usthadPhone = (classUsthad?.phone || madrasaMeta.madrasaWhatsapp || "").replace(/\D/g, "");
      const studentName = childStudent.name;
      const className = childStudent.classLevel;
      const divName = childStudent.division ? ` (ഡിവിഷൻ ${childStudent.division})` : "";
      const pinPart = reqPin ? ` (പുതിയ PIN: ${reqPin})` : "";
      const text = encodeURIComponent(
        `അസ്സലാമു അലൈക്കും ഉസ്താദ്,\nഞാൻ ${studentName} (${className}${divName}) എന്ന കുട്ടിയുടെ രക്ഷിതാവാണ്. പാരന്റ് പോർട്ടലിൽ രക്ഷിതാവിന്റെ പുതിയ PIN മാറ്റാൻ അപേക്ഷ സമർപ്പിച്ചിട്ടുണ്ട്${pinPart}. ദയവായി അപ്രൂവ് ചെയ്തു തരുമല്ലോ.`
      );
      return usthadPhone ? `https://wa.me/${usthadPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    },
    [madrasaMeta.madrasaWhatsapp, madrasaUsthads]
  );

  // Local Snapshot Builder (when server does not yet have snapshot for local preview)
  const buildLocalScopedPayload = useCallback(
    (studentObj: Student): ScopedStudentPayload => {
      const cls = normalizeHubClass(studentObj.classLevel);
      const rmKey =
        localStorage.getItem(HUB_KEYS.MADRASA_REG_NO)?.trim() ||
        localStorage.getItem(HUB_KEYS.MADRASA_NAME)?.trim().toLowerCase().replace(/\s+/g, "_") ||
        defaultMadrasaId ||
        "demo_madrasa";

      const activeTtId = localStorage.getItem("madrasa_active_timetable_id") || "default";
      const localRes: MadrasaExamResult = getLocalMadrasaResults(rmKey, activeTtId);
      const rawByTerm: Record<string, any> = { ...(localRes?.resultsByTerm || {}) };
      if (localRes?.term && !rawByTerm[localRes.term]) {
        rawByTerm[localRes.term] = {
          examTitle: localRes.examTitle,
          classes: localRes.classes || {},
          isPublishedToParents: localRes.isPubliclyPublished,
          publishedAt: localRes.publishedAt,
        };
      }

      const publishedResultsByTerm: Partial<Record<string, PublishedResultTermSnapshot>> = {};
      Object.entries(rawByTerm).forEach(([termKey, snap]: [string, any]) => {
        if (!snap || typeof snap !== "object") return;
        const explicitFlag = localRes?.settings?.publishedTerms?.[termKey as ExamTermType];
        const isTermPub =
          snap.isPublishedToParents === true ||
          explicitFlag === true ||
          (snap.isPublishedToParents === undefined &&
            explicitFlag === undefined &&
            localRes?.isPubliclyPublished === true &&
            termKey === localRes?.term);
        if (!isTermPub) return;
        if (localRes?.settings?.publishedClasses?.[cls] === false) return;

        const clsList: StudentResultEntry[] = snap.classes?.[cls] || snap.classes?.[studentObj.classLevel] || [];
        const found =
          clsList.find(
            (r) =>
              r.studentId === studentObj.id ||
              (studentObj.admissionNumber && r.admissionNumber === studentObj.admissionNumber)
          ) || null;
        if (!found || found.status === "excluded" || !hasAnyEnteredResultMarks(found)) return;

        publishedResultsByTerm[termKey] = {
          examTitle: snap.examTitle || localRes?.examTitle || getExamTermLabelMl(termKey),
          examTerm: termKey,
          academicYear: localRes?.academicYear || getDynamicAcademicYear(),
          publishedAt: snap.publishedAt || localRes?.publishedAt,
          settings: localRes?.settings || null,
          entry: found,
        };
      });

      const activePubTermKey =
        publishedResultsByTerm[localRes?.term]
          ? localRes.term
          : Object.keys(publishedResultsByTerm)[0] || localRes?.term || "quarterly";
      const activePubSnapshot = publishedResultsByTerm[activePubTermKey] || null;
      const clsResList = localRes?.classes?.[cls] || localRes?.classes?.[studentObj.classLevel] || [];
      const rawActiveEntry =
        clsResList.find(
          (r) =>
            r.studentId === studentObj.id ||
            (studentObj.admissionNumber && r.admissionNumber === studentObj.admissionNumber)
        ) || null;

      const today = getLocalTodayYmd();
      const storedCycles = collectStoredTarbiyahCycles(rmKey);
      const fallbackCycles =
        storedCycles.length > 0 ? storedCycles : collectStoredTarbiyahCycles(defaultMadrasaId || "default");

      const visibleTarbiyahCycles: TarbiyahCyclePayload[] = fallbackCycles
        .map((tc: TarbiyahCycle) => {
          if (!tc || tc.isArchived || tc.status === "draft") return null;
          if (!isClassApplicableToTarbiyahCycle(tc, cls)) return null;

          const visEval = evaluateTarbiyahPortalVisibility(tc);
          if (visEval.status === "hidden") return null;

          const rawRec =
            tc.records?.[cls]?.[studentObj.id] ||
            tc.records?.[studentObj.classLevel]?.[studentObj.id] ||
            null;
          const lockEval = evaluateParentEntryLockStatus(tc, cls, studentObj.id, today);
          const pubEval = evaluateTarbiyahResultPublished(tc);
          const isPublished = pubEval.isPublished;
          const isInvited = visEval.status === "visible" && !lockEval.isLocked;
          const hasSubmitted = Boolean(rawRec?.parentVerified);
          if (!isPublished && !isInvited && !hasSubmitted && visEval.status !== "upcoming") return null;

          const catSummary = computeCycleCategoryLocksSummary(tc, rawRec, studentObj.id, lockEval.isLocked, cls);
          const studentOv = tc.unlockedParentStudentIds?.[studentObj.id];
          const firstUnlockTargetPk = Object.values(catSummary.categoryLocks)
            .map((l) => l?.unlockedTargetPeriodKey)
            .find(Boolean);
          const hasPostSubmitUnlock =
            catSummary.anyUnlockActive ||
            Boolean(
              studentOv?.unlockedAt &&
                (!studentOv.unlockedUntil || !isDeadlineExpired(studentOv.unlockedUntil)) &&
                (!rawRec?.parentEvaluatedAt ||
                  new Date(studentOv.unlockedAt).getTime() > new Date(rawRec.parentEvaluatedAt).getTime())
            );
          const activeStudentUnlockObj =
            studentOv?.unlockedAt && (!studentOv.unlockedUntil || !isDeadlineExpired(studentOv.unlockedUntil))
              ? {
                  unlockedAt: studentOv.unlockedAt,
                  unlockedUntil: studentOv.unlockedUntil,
                  unlockedByName: studentOv.unlockedByName,
                  reason: studentOv.reason,
                  targetPeriodKey: studentOv.targetPeriodKey || firstUnlockTargetPk,
                }
              : undefined;

          const cycleQs = tc.questions || [];
          const hasPeriodicQuestions = cycleQs
            .filter(isTarbiyahParentQuestion)
            .some((q) => isPeriodicBucket(getQuestionCadenceBucket(q)));

          return {
            id: tc.id,
            cycleNumber: tc.cycleNumber || 1,
            title: tc.title,
            uiStyle: tc.uiStyle === "gamified" ? "gamified" : "classic",
            academicYear: tc.academicYear,
            frequency: tc.frequency,
            startDate: tc.startDate,
            endDate: tc.endDate,
            parentStartDate: tc.parentStartDate,
            applicableClasses: tc.applicableClasses,
            dailyTimeWindow: tc.dailyTimeWindow,
            portalVisibility: tc.portalVisibility,
            portalVisibilityStatus: visEval.status,
            cadenceSchedules: tc.cadenceSchedules,
            resultPublishConfig: tc.resultPublishConfig,
            allowParentEditBeforeDeadline: Boolean(tc.allowParentEditBeforeDeadline),
            allowBackdatedEntries: tc.allowBackdatedEntries !== false,
            isParentWindowOpen: visEval.status === "visible" && !lockEval.isLocked,
            isTeacherWindowOpen: tc.isTeacherWindowOpen !== false,
            isPublishedBySadar: isPublished,
            publishHistory: tc.publishHistory,
            hasPeriodicQuestions,
            hasPostSubmitUnlock,
            ...(activeStudentUnlockObj ? { studentUnlockInfo: activeStudentUnlockObj } : {}),
            categoryLocks: catSummary.categoryLocks,
            isPostSubmitLocked: catSummary.allSubmittedLocked,
            parentDeadline: lockEval.effectiveDeadline || tc.parentDeadline,
            rawParentDeadline: tc.parentDeadline,
            allowUsthadParentUnlock: tc.allowUsthadParentUnlock,
            classParentOverrides: tc.classParentOverrides,
            unlockedParentStudentIds: tc.unlockedParentStudentIds,
            parentLockReason: lockEval.lockReason,
            parentUnlockSource: lockEval.unlockSource,
            questions: visEval.status === "upcoming" ? [] : cycleQs,
            record: (() => {
              let sanitized = sanitizeTarbiyahRecordForParent(rawRec, isPublished, tc.resultPublishConfig);
              if (sanitized && isPublished && pubEval.showRank && !sanitized.rank) {
                const dynRank = computeDynamicClassRankForStudent(
                  tc.records?.[cls] || tc.records?.[studentObj.classLevel],
                  studentObj.id,
                  pubEval.showTeacherMarks
                );
                if (dynRank) sanitized = { ...sanitized, rank: dynRank };
              }
              return sanitized;
            })(),
          };
        })
        .filter(Boolean) as TarbiyahCyclePayload[];

      const primaryTarbiyah =
        visibleTarbiyahCycles.find((c) => c.isParentWindowOpen && !c.record?.parentVerified) ||
        visibleTarbiyahCycles[visibleTarbiyahCycles.length - 1] ||
        null;

      const meeladSnap = collectStoredMeeladSnapshot();
      let meeladPayload: ScopedStudentPayload["meelad"] = null;
      if (meeladSnap) {
        const festStudents = meeladSnap.students || [];
        const matchedFest =
          festStudents.find((fs: any) => fs.hubStudentId === studentObj.id || fs.id === studentObj.id) ||
          festStudents.find(
            (fs: any) =>
              String(fs.name || "").trim().toLowerCase() === studentObj.name.trim().toLowerCase()
          ) ||
          null;
        const myPrograms: any[] = [];
        if (matchedFest) {
          (meeladSnap.programs || []).forEach((p: any) => {
            const isPub = p.isPublished === true || p.status === "Published";
            const part = (p.participants || []).find(
              (pt: any) => pt.studentId === matchedFest.id || pt.chestNo === matchedFest.chestNo
            );
            if (part || (matchedFest.assignedProgramIds || []).includes(p.id)) {
              myPrograms.push({
                id: p.id,
                name: p.name,
                code: p.code,
                stageId: p.stageId,
                categoryId: p.categoryId,
                isGroupItem: p.isGroupItem,
                status: isPub ? "Published" : "Pending",
                isPublished: isPub,
                participant: isPub
                  ? part || null
                  : part
                  ? { studentId: part.studentId, chestNo: part.chestNo, teamId: part.teamId }
                  : null,
              });
            }
          });
        }
        const publishedSummary = (meeladSnap.programs || []).filter(
          (p: any) => p.isPublished === true || p.status === "Published"
        );
        meeladPayload = {
          eventInfo: meeladSnap.eventInfo,
          teams: meeladSnap.teams,
          categories: meeladSnap.categories,
          stages: meeladSnap.stages,
          pointSettings: meeladSnap.pointSettings,
          festStudent: matchedFest,
          myPrograms,
          allProgramsSummary: publishedSummary,
        };
      }

      const seatingPublished = localStorage.getItem("madrasa_seating_published") === "true";
      const timetablePublished = localStorage.getItem("madrasa_timetable_published") === "true";
      const seatingMode: "fixed" | "daily_shuffle" =
        localStorage.getItem("madrasa_seating_mode") === "daily_shuffle" ? "daily_shuffle" : "fixed";

      let classTimetables: Record<string, any[]> = {};
      try {
        const rawTt = localStorage.getItem("madrasa_class_timetables");
        if (rawTt) classTimetables = JSON.parse(rawTt);
      } catch {}

      let seatingSeat: StudentSeatingSummary | null = null;
      let dailySeating: Record<number, StudentSeatingSummary> = {};
      if (seatingPublished) {
        try {
          const rawSeat = localStorage.getItem("madrasa_saved_shift_allocations");
          if (rawSeat) {
            const parsedSeat = JSON.parse(rawSeat);
            const seatMap = buildSeatingSummaryMap(parsedSeat);
            seatingSeat = seatMap[studentObj.id] || null;
          }
        } catch {}
        try {
          const rawBatch = localStorage.getItem("madrasa_batch_seating_results");
          if (rawBatch) {
            const parsedBatch = JSON.parse(rawBatch);
            const dailyAll = buildDailySeatingSummaryMap(parsedBatch);
            dailySeating = dailyAll[studentObj.id] || {};
          }
        } catch {}
      }

      const cleanPhone = String(studentObj.phone || "").replace(/\D/g, "");
      const phoneMasked = cleanPhone.length >= 4 ? `******${cleanPhone.slice(-4)}` : "";

      let allStudents: Student[] = [];
      try {
        const rawSt = localStorage.getItem(HUB_KEYS.STUDENTS);
        if (rawSt) allStudents = JSON.parse(rawSt);
      } catch {}
      const adminLinkedSiblings = allStudents
        .filter((o) => o && o.isActive !== false && o.id !== studentObj.id && studentObj.familyId && o.familyId === studentObj.familyId)
        .map((o) => ({
          id: o.id,
          name: o.name,
          classLevel: normalizeHubClass(o.classLevel),
          division: normalizeHubDivision(o.division),
          rollNo: o.rollNo ?? o.rollNumber ?? "",
        }));

      const classWorkingDays =
        localRes?.settings?.classWorkingDays?.[cls] ||
        localRes?.settings?.defaultWorkingDays ||
        180;

      return {
        student: {
          id: studentObj.id,
          name: studentObj.name,
          classLevel: cls,
          division: normalizeHubDivision(studentObj.division),
          rollNo: studentObj.rollNo ?? studentObj.rollNumber ?? "",
          admissionNumber: studentObj.admissionNumber || "",
          fatherName: studentObj.fatherName || "",
          gender: studentObj.gender || "Male",
          festivalCategory: studentObj.festivalCategory || "",
          houseTeam: studentObj.houseTeam || "",
          hasCustomPin: Boolean(studentObj.customPin),
          phoneMasked,
          pinResetRequest: studentObj.pinResetRequest,
        },
        examResult: {
          examTitle: activePubSnapshot?.examTitle || localRes?.examTitle || "പരീക്ഷാ ഫലം",
          examTerm: activePubSnapshot?.examTerm || activePubTermKey,
          academicYear: localRes?.academicYear || getDynamicAcademicYear(),
          settings: localRes?.settings || null,
          entry: activePubSnapshot?.entry || null,
        },
        publishedResultsByTerm,
        tarbiyah: primaryTarbiyah,
        tarbiyahCycles: visibleTarbiyahCycles,
        meelad: meeladPayload,
        attendanceAndSchedule: {
          daysPresent: rawActiveEntry?.daysPresent,
          totalWorkingDays: rawActiveEntry?.totalWorkingDays || classWorkingDays,
          attendanceText: rawActiveEntry?.attendance || "",
          seatingPublished,
          timetablePublished,
          seatingMode,
          classTimetable: timetablePublished ? classTimetables[cls] || classTimetables[studentObj.classLevel] || [] : [],
          seatingSeat,
          dailySeating,
        },
        adminLinkedSiblings,
      };
    },
    [defaultMadrasaId]
  );

  // Scoped payload builder when reading directly from Firestore cold fallback (Zero-PII snapshot or examMaster)
  const buildFirestoreScopedPayload = useCallback(
    (studentObj: any, snap: any): ScopedStudentPayload => {
      const cls = normalizeHubClass(studentObj.classLevel);
      const profile = snap.madrasaProfile || {};
      const examSettings: ExamResultSettings | null = snap.examSettings || null;
      const activeTerm = snap.examTerm || profile.activeExamTerm || "quarterly";

      const rawByTerm: Record<string, any> = { ...(snap.resultsByTerm || {}) };
      if (snap.resultsClasses && Object.keys(snap.resultsClasses).length > 0 && !rawByTerm[activeTerm]) {
        rawByTerm[activeTerm] = {
          examTitle: snap.examTitle,
          classes: snap.resultsClasses,
          isPublishedToParents: Boolean(snap.examSettings?.publicAccessMode),
        };
      }

      const publishedResultsByTerm: Partial<Record<string, PublishedResultTermSnapshot>> = {};
      Object.entries(rawByTerm).forEach(([termKey, tSnap]: [string, any]) => {
        if (!tSnap || typeof tSnap !== "object") return;
        const explicitFlag = examSettings?.publishedTerms?.[termKey as ExamTermType];
        const isTermPub = tSnap.isPublishedToParents === true || explicitFlag === true;
        if (!isTermPub) return;
        if (examSettings?.publishedClasses?.[cls] === false) return;

        const clsList: StudentResultEntry[] = tSnap.classes?.[cls] || tSnap.classes?.[studentObj.classLevel] || [];
        const found =
          clsList.find(
            (r) =>
              r.studentId === studentObj.id ||
              (studentObj.admissionNumber && r.admissionNumber === studentObj.admissionNumber)
          ) || null;
        if (!found || found.status === "excluded" || !hasAnyEnteredResultMarks(found)) return;

        publishedResultsByTerm[termKey] = {
          examTitle: tSnap.examTitle || snap.examTitle || getExamTermLabelMl(termKey),
          examTerm: termKey,
          academicYear: profile.academicYear || getDynamicAcademicYear(),
          publishedAt: tSnap.publishedAt,
          settings: examSettings,
          entry: found,
        };
      });

      const activePubTermKey = publishedResultsByTerm[activeTerm]
        ? activeTerm
        : Object.keys(publishedResultsByTerm)[0] || activeTerm;
      const activePubSnapshot = publishedResultsByTerm[activePubTermKey] || null;
      const clsResList: StudentResultEntry[] =
        snap.resultsClasses?.[cls] ||
        rawByTerm[activeTerm]?.classes?.[cls] ||
        [];
      const rawActiveEntry =
        clsResList.find(
          (r) =>
            r.studentId === studentObj.id ||
            (studentObj.admissionNumber && r.admissionNumber === studentObj.admissionNumber)
        ) || null;

      const today = getLocalTodayYmd();
      const cyclesSrc: any[] =
        Array.isArray(snap.tarbiyahCyclesList) && snap.tarbiyahCyclesList.length > 0
          ? snap.tarbiyahCyclesList
          : snap.tarbiyahCycle
          ? [snap.tarbiyahCycle]
          : [];

      const visibleTarbiyahCycles: TarbiyahCyclePayload[] = cyclesSrc
        .map((tc: TarbiyahCycle) => {
          if (!tc || tc.isArchived || tc.status === "draft") return null;
          if (!isClassApplicableToTarbiyahCycle(tc, cls)) return null;

          const visEval = evaluateTarbiyahPortalVisibility(tc);
          if (visEval.status === "hidden") return null;

          const rawRec =
            tc.records?.[cls]?.[studentObj.id] ||
            tc.records?.[studentObj.classLevel]?.[studentObj.id] ||
            null;
          const lockEval = evaluateParentEntryLockStatus(tc, cls, studentObj.id, today);
          const pubEval = evaluateTarbiyahResultPublished(tc);
          const isPublished = pubEval.isPublished;
          const isInvited = visEval.status === "visible" && !lockEval.isLocked;
          const hasSubmitted = Boolean(rawRec?.parentVerified);
          if (!isPublished && !isInvited && !hasSubmitted && visEval.status !== "upcoming") return null;

          const catSummary = computeCycleCategoryLocksSummary(tc, rawRec, studentObj.id, lockEval.isLocked, cls);
          const studentOv = tc.unlockedParentStudentIds?.[studentObj.id];
          const firstUnlockTargetPk = Object.values(catSummary.categoryLocks)
            .map((l) => l?.unlockedTargetPeriodKey)
            .find(Boolean);
          const hasPostSubmitUnlock =
            catSummary.anyUnlockActive ||
            Boolean(
              studentOv?.unlockedAt &&
                (!studentOv.unlockedUntil || !isDeadlineExpired(studentOv.unlockedUntil)) &&
                (!rawRec?.parentEvaluatedAt ||
                  new Date(studentOv.unlockedAt).getTime() > new Date(rawRec.parentEvaluatedAt).getTime())
            );
          const activeStudentUnlockObj =
            studentOv?.unlockedAt && (!studentOv.unlockedUntil || !isDeadlineExpired(studentOv.unlockedUntil))
              ? {
                  unlockedAt: studentOv.unlockedAt,
                  unlockedUntil: studentOv.unlockedUntil,
                  unlockedByName: studentOv.unlockedByName,
                  reason: studentOv.reason,
                  targetPeriodKey: studentOv.targetPeriodKey || firstUnlockTargetPk,
                }
              : undefined;

          const cycleQs = tc.questions || [];
          const hasPeriodicQuestions = cycleQs
            .filter(isTarbiyahParentQuestion)
            .some((q) => isPeriodicBucket(getQuestionCadenceBucket(q)));

          return {
            id: tc.id,
            cycleNumber: tc.cycleNumber || 1,
            title: tc.title,
            uiStyle: tc.uiStyle === "gamified" ? "gamified" : "classic",
            academicYear: tc.academicYear,
            frequency: tc.frequency,
            startDate: tc.startDate,
            endDate: tc.endDate,
            parentStartDate: tc.parentStartDate,
            applicableClasses: tc.applicableClasses,
            dailyTimeWindow: tc.dailyTimeWindow,
            portalVisibility: tc.portalVisibility,
            portalVisibilityStatus: visEval.status,
            cadenceSchedules: tc.cadenceSchedules,
            resultPublishConfig: tc.resultPublishConfig,
            allowParentEditBeforeDeadline: Boolean(tc.allowParentEditBeforeDeadline),
            allowBackdatedEntries: tc.allowBackdatedEntries !== false,
            isParentWindowOpen: visEval.status === "visible" && !lockEval.isLocked,
            isTeacherWindowOpen: tc.isTeacherWindowOpen !== false,
            isPublishedBySadar: isPublished,
            publishHistory: tc.publishHistory,
            hasPeriodicQuestions,
            hasPostSubmitUnlock,
            ...(activeStudentUnlockObj ? { studentUnlockInfo: activeStudentUnlockObj } : {}),
            categoryLocks: catSummary.categoryLocks,
            isPostSubmitLocked: catSummary.allSubmittedLocked,
            parentDeadline: lockEval.effectiveDeadline || tc.parentDeadline,
            rawParentDeadline: tc.parentDeadline,
            allowUsthadParentUnlock: tc.allowUsthadParentUnlock,
            classParentOverrides: tc.classParentOverrides,
            unlockedParentStudentIds: tc.unlockedParentStudentIds,
            parentLockReason: lockEval.lockReason,
            parentUnlockSource: lockEval.unlockSource,
            questions: visEval.status === "upcoming" ? [] : cycleQs,
            record: (() => {
              let sanitized = sanitizeTarbiyahRecordForParent(rawRec, isPublished, tc.resultPublishConfig);
              if (sanitized && isPublished && pubEval.showRank && !sanitized.rank) {
                const dynRank = computeDynamicClassRankForStudent(
                  tc.records?.[cls] || tc.records?.[studentObj.classLevel],
                  studentObj.id,
                  pubEval.showTeacherMarks
                );
                if (dynRank) sanitized = { ...sanitized, rank: dynRank };
              }
              return sanitized;
            })(),
          };
        })
        .filter(Boolean) as TarbiyahCyclePayload[];

      const primaryTarbiyah =
        visibleTarbiyahCycles.find((c) => c.isParentWindowOpen && !c.record?.parentVerified) ||
        visibleTarbiyahCycles[visibleTarbiyahCycles.length - 1] ||
        null;

      let meeladPayload: ScopedStudentPayload["meelad"] = null;
      const md = snap.meeladData;
      if (md) {
        const festStudents = md.students || [];
        const matchedFest =
          festStudents.find((fs: any) => fs.hubStudentId === studentObj.id || fs.id === studentObj.id) ||
          festStudents.find(
            (fs: any) =>
              String(fs.name || "").trim().toLowerCase() === String(studentObj.name || "").trim().toLowerCase()
          ) ||
          null;
        const myPrograms: any[] = [];
        if (matchedFest) {
          (md.programs || []).forEach((p: any) => {
            const isPub = p.isPublished === true || p.status === "Published";
            const part = (p.participants || []).find(
              (pt: any) => pt.studentId === matchedFest.id || pt.chestNo === matchedFest.chestNo
            );
            if (part || (matchedFest.assignedProgramIds || []).includes(p.id)) {
              myPrograms.push({
                id: p.id,
                name: p.name,
                code: p.code,
                stageId: p.stageId,
                categoryId: p.categoryId,
                isGroupItem: p.isGroupItem,
                status: isPub ? "Published" : "Pending",
                isPublished: isPub,
                participant: isPub
                  ? part || null
                  : part
                  ? { studentId: part.studentId, chestNo: part.chestNo, teamId: part.teamId }
                  : null,
              });
            }
          });
        }
        const publishedSummary = (md.programs || []).filter(
          (p: any) => p.isPublished === true || p.status === "Published"
        );
        meeladPayload = {
          eventInfo: md.eventInfo,
          teams: md.teams,
          categories: md.categories,
          stages: md.stages,
          pointSettings: md.pointSettings,
          festStudent: matchedFest,
          myPrograms,
          allProgramsSummary: publishedSummary,
        };
      }

      const seatingPublished = Boolean(profile.seatingPublished);
      const timetablePublished = Boolean(profile.timetablePublished);
      const seatingMode: "fixed" | "daily_shuffle" =
        profile.seatingMode === "daily_shuffle" ? "daily_shuffle" : "fixed";
      const classTimetables = snap.classTimetables || {};
      const seatingSeat: StudentSeatingSummary | null = seatingPublished
        ? snap.seatingSummary?.[studentObj.id] || null
        : null;
      const dailySeating: Record<number, StudentSeatingSummary> = seatingPublished
        ? snap.dailySeatingSummary?.[studentObj.id] || {}
        : {};

      const allActiveStudents: any[] = Array.isArray(snap.students) ? snap.students : [];
      const adminLinkedSiblings = allActiveStudents
        .filter((o) => o && o.isActive !== false && o.id !== studentObj.id && studentObj.familyId && o.familyId === studentObj.familyId)
        .map((o) => ({
          id: o.id,
          name: o.name,
          classLevel: normalizeHubClass(o.classLevel),
          division: normalizeHubDivision(o.division),
          rollNo: o.rollNo ?? o.rollNumber ?? "",
        }));

      const classWorkingDays =
        examSettings?.classWorkingDays?.[cls] ||
        examSettings?.defaultWorkingDays ||
        180;

      return {
        student: {
          id: studentObj.id,
          name: studentObj.name,
          classLevel: cls,
          division: normalizeHubDivision(studentObj.division),
          rollNo: studentObj.rollNo ?? studentObj.rollNumber ?? "",
          admissionNumber: studentObj.admissionNumber || "",
          fatherName: studentObj.fatherName || "",
          gender: studentObj.gender || "Male",
          festivalCategory: studentObj.festivalCategory || "",
          houseTeam: studentObj.houseTeam || "",
          hasCustomPin: Boolean(studentObj.hasCustomPin || studentObj.customPin),
          phoneMasked: studentObj.phoneMasked || "",
          pinResetRequest: studentObj.pinResetRequest,
        },
        examResult: {
          examTitle: activePubSnapshot?.examTitle || snap.examTitle || "പരീക്ഷാ ഫലം",
          examTerm: activePubSnapshot?.examTerm || activePubTermKey,
          academicYear: profile.academicYear || getDynamicAcademicYear(),
          settings: examSettings,
          entry: activePubSnapshot?.entry || null,
        },
        publishedResultsByTerm,
        tarbiyah: primaryTarbiyah,
        tarbiyahCycles: visibleTarbiyahCycles,
        meelad: meeladPayload,
        attendanceAndSchedule: {
          daysPresent: rawActiveEntry?.daysPresent,
          totalWorkingDays: rawActiveEntry?.totalWorkingDays || classWorkingDays,
          attendanceText: rawActiveEntry?.attendance || "",
          seatingPublished,
          timetablePublished,
          seatingMode,
          classTimetable: timetablePublished ? classTimetables[cls] || classTimetables[studentObj.classLevel] || [] : [],
          seatingSeat,
          dailySeating,
        },
        adminLinkedSiblings,
      };
    },
    []
  );

  const lastServerUpdatedAtRef = useRef<string>("");

  // Load Zero-PII Directory (Real Madrasa Server -> Firestore Cold Fallback -> LocalStorage -> Demo Preview)
  useEffect(() => {
    let cancelled = false;
    async function loadDirectory() {
      setLoadingDirectory(true);
      const hasExternalInstParam = Boolean(urlParams.inst || urlParams.madrasa);
      const shouldForceDemoSandbox = Boolean(
        !hasExternalInstParam && (isDemoSandbox || (effectiveInstKey === "demo_madrasa" && isDemoSandboxActive()))
      );

      const applyStudentParamSelection = (
        clsMap: Record<string, DirectoryStudentItem[]>,
        divMap: Record<string, string[]>
      ) => {
        const sortedCls = sortClassNames(Object.keys(clsMap));
        let initCls =
          urlParams.cls && clsMap[normalizeHubClass(urlParams.cls)]
            ? normalizeHubClass(urlParams.cls)
            : "";
        let matchedStudentDiv = "";
        if (urlParams.student) {
          for (const [cName, list] of Object.entries(clsMap)) {
            const foundSt = list.find((item) => item.id === urlParams.student);
            if (foundSt) {
              initCls = cName;
              matchedStudentDiv = foundSt.division || "";
              break;
            }
          }
        }
        if (!initCls) initCls = sortedCls[0] || "";
        setSelectedClass((prev) => prev || initCls);

        const divsForInit = divMap[initCls] || [];
        if (matchedStudentDiv && divsForInit.includes(matchedStudentDiv)) {
          setSelectedDivision(matchedStudentDiv);
        } else if (urlParams.division && divsForInit.includes(normalizeHubDivision(urlParams.division))) {
          setSelectedDivision(normalizeHubDivision(urlParams.division));
        } else if (divsForInit.length === 1) {
          setSelectedDivision(divsForInit[0]);
        }
        if (urlParams.student) {
          setSelectedStudentId(urlParams.student);
        }
      };

      const dirCacheKey = `parent_portal_dir_cache_v1_${effectiveInstKey}`;
      let cachedDir: any = null;
      try {
        const rawCache = localStorage.getItem(dirCacheKey);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (parsed && parsed.classes && typeof parsed.classes === "object") {
            cachedDir = parsed;
          }
        }
      } catch {}

      const applyServerDirJson = (json: any) => {
        const clsMap: Record<string, DirectoryStudentItem[]> = json.classes || {};
        const hasStudents = Object.values(clsMap).some((arr) => Array.isArray(arr) && arr.length > 0);
        if (!hasStudents) return false;
        if (typeof json.updatedAt === "string" && json.updatedAt) {
          lastServerUpdatedAtRef.current = json.updatedAt;
        }
        setDataSourceMode("server");
        setMadrasaMeta({
          madrasaName: json.madrasaName || "മദ്റസ",
          madrasaPlace: json.madrasaPlace || "",
          madrasaRegNo: json.madrasaRegNo || "",
          madrasaWhatsapp: json.madrasaWhatsapp || "",
          academicYear: json.academicYear || getDynamicAcademicYear(),
        });
        setStudentPinSource(json.studentPinSource || "dob");
        setSiblingSecurityMode(json.siblingSecurityMode || "strict_family_phone");
        if (Array.isArray(json.usthads)) setMadrasaUsthads(json.usthads);
        const divMap: Record<string, string[]> = json.divisionsByClass || {};
        setDirectoryClasses(clsMap);
        setDivisionsByClass(divMap);
        applyStudentParamSelection(clsMap, divMap);
        setLoadingDirectory(false);
        return true;
      };

      const isDeepLinkedStudentMissingFromCache = Boolean(
        urlParams.student &&
        cachedDir?.classes &&
        !Object.values(cachedDir.classes as Record<string, DirectoryStudentItem[]>).some(
          (arr) => Array.isArray(arr) && arr.some((s) => s?.id === urlParams.student)
        )
      );
      const isDirCacheFresh = Boolean(
        cachedDir &&
        directoryRefreshNonce === 0 &&
        !isDeepLinkedStudentMissingFromCache &&
        Date.now() - Number(cachedDir.cachedAt || 0) < 15 * 60 * 1000
      );

      if (!shouldForceDemoSandbox && isDirCacheFresh && !cancelled) {
        if (applyServerDirJson(cachedDir)) {
          return;
        }
      }

      if (!shouldForceDemoSandbox) {
        try {
          const reqHeaders: Record<string, string> = {};
          if (cachedDir?.etag && !isDeepLinkedStudentMissingFromCache) {
            reqHeaders["If-None-Match"] = cachedDir.etag;
          }
          const res = await fetchWithWakeupRetry(
            `/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/directory`,
            Object.keys(reqHeaders).length > 0 ? { headers: reqHeaders } : undefined,
            (st) => setDirectoryLoadingStatus(st)
          );
          if (res.status === 304 && cachedDir && !cancelled) {
            try {
              localStorage.setItem(dirCacheKey, JSON.stringify({ ...cachedDir, cachedAt: Date.now() }));
            } catch {}
            if (applyServerDirJson(cachedDir)) {
              return;
            }
          }
          if (res.ok) {
            const json = await res.json();
            if (json.success && json.exists && !cancelled) {
              if (applyServerDirJson(json)) {
                try {
                  localStorage.setItem(
                    dirCacheKey,
                    JSON.stringify({
                      ...json,
                      etag: res.headers.get("etag") || cachedDir?.etag || "",
                      cachedAt: Date.now(),
                    })
                  );
                } catch {}
                return;
              }
            }
          }
        } catch {
          if (cachedDir && !cancelled && applyServerDirJson(cachedDir)) {
            return;
          }
        }

        // Firestore direct fallback (zero-PII snapshot first, then examMaster) whenever server is cold or returned 0 students
        if (!cancelled && effectiveInstKey !== "demo_madrasa") {
          try {
            let resolvedInstId = effectiveInstKey;
            let snapData: any = null;

            const trySnapshotDoc = async (docId: string) => {
              const s = await withAsyncTimeout(
                getDoc(doc(db, "portal_snapshots", docId)),
                10_000,
                "Firestore read timed out",
                "timeout"
              );
              if (!s.exists()) return null;
              const d = s.data() as any;
              if (d?.isAlias && d?.targetInstId) {
                resolvedInstId = d.targetInstId;
                const ts = await withAsyncTimeout(
                  getDoc(doc(db, "portal_snapshots", d.targetInstId)),
                  10_000,
                  "Firestore read timed out",
                  "timeout"
                );
                return ts.exists() ? (ts.data() as any) : null;
              }
              resolvedInstId = d?.id || d?.targetInstId || docId;
              return d;
            };

            snapData = await trySnapshotDoc(effectiveInstKey);
            if (!snapData || !Array.isArray(snapData.students) || snapData.students.length === 0) {
              const aliasKey = sanitizeAliasDocKey(effectiveInstKey);
              if (aliasKey) {
                const aliasSnap = await trySnapshotDoc(`alias__${aliasKey}`);
                if (aliasSnap && Array.isArray(aliasSnap.students) && aliasSnap.students.length > 0) {
                  snapData = aliasSnap;
                }
              }
            }
            if (!snapData || !Array.isArray(snapData.students) || snapData.students.length === 0) {
              try {
                const emSnap = await withAsyncTimeout(
                  getDoc(doc(db, "institutions", resolvedInstId, "data", "examMaster")),
                  10_000,
                  "Firestore read timed out",
                  "timeout"
                );
                if (emSnap.exists()) {
                  const emData = emSnap.data() as any;
                  if (Array.isArray(emData?.students) && emData.students.length > 0) {
                    snapData = {
                      id: resolvedInstId,
                      madrasaProfile: {
                        madrasaName: emData.madrasaName || "മദ്റസ",
                        madrasaPlace: emData.madrasaPlace || "",
                        madrasaRegNo: emData.madrasaRegNo || "",
                        madrasaWhatsapp: emData.madrasaPhone || "",
                        academicYear: emData.academicYear || getDynamicAcademicYear(),
                        studentPinSource: emData.examSettings?.studentPinSource || "dob",
                        siblingSecurityMode: emData.examSettings?.siblingSecurityMode || "strict_family_phone",
                        ...(emData.madrasaProfile || {}),
                      },
                      ...emData,
                    };
                  }
                }
              } catch {}
            }

            if (snapData && Array.isArray(snapData.students) && !cancelled) {
              const active = snapData.students.filter((s: any) => s && s.isActive !== false && s.name);
              if (active.length > 0) {
                firestoreFallbackDocRef.current = { instId: resolvedInstId, data: snapData };
                const prof = snapData.madrasaProfile || {};
                const activeCyclesForPin: any[] = [
                  ...(Array.isArray(snapData.tarbiyahCyclesList) ? snapData.tarbiyahCyclesList : []),
                  ...(snapData.tarbiyahCycle ? [snapData.tarbiyahCycle] : []),
                ].filter((c) => c && !c.isArchived && c.status !== "draft");
                const tarPinCandidate =
                  activeCyclesForPin.find((c) => c.parentPinSource && c.parentPinSource !== "dob")?.parentPinSource ||
                  activeCyclesForPin[0]?.parentPinSource;
                const basePinSrc = prof.studentPinSource || snapData.examSettings?.studentPinSource;
                const dirPinSource: StudentPinSourceType =
                  basePinSrc && basePinSrc !== "dob"
                    ? basePinSrc
                    : tarPinCandidate && tarPinCandidate !== "dob"
                    ? tarPinCandidate
                    : basePinSrc || tarPinCandidate || "dob";
                const isSchemaV2 =
                  Number(snapData.snapshotPinSchemaVersion ?? prof.snapshotPinSchemaVersion ?? 0) >= 2;
                const clsMap: Record<string, DirectoryStudentItem[]> = {};
                const divSet: Record<string, Set<string>> = {};
                active.forEach((s: any) => {
                  const cls = normalizeHubClass(s.classLevel);
                  const div = normalizeHubDivision(s.division);
                  if (!clsMap[cls]) clsMap[cls] = [];
                  if (!divSet[cls]) divSet[cls] = new Set<string>();
                  divSet[cls].add(div);
                  const hasRawPii = Boolean(
                    s.dob !== undefined ||
                    s.aadhaar !== undefined ||
                    s.accessPin !== undefined ||
                    s.customPin !== undefined
                  );
                  const rawCustom = String(s.customPin || "").trim();
                  const isCustomDob = dirPinSource === "dob" && Boolean(parseDobPartsClient(rawCustom));
                  const approvedReset = s.pinResetRequest?.status === "approved";
                  let isCustom = false;
                  if (hasRawPii) {
                    isCustom = Boolean(
                      (rawCustom && rawCustom !== "1234" && !isCustomDob) ||
                      approvedReset
                    );
                  } else if (isSchemaV2) {
                    isCustom = Boolean(
                      s.hasCustomPin ||
                      s.pinHashes?.custom ||
                      s.pinHashes?.customDigits ||
                      approvedReset
                    );
                  } else if (dirPinSource === "dob" && !approvedReset && (s.pinHashes?.dobCanonical || s.pinHashes?.dobDigits)) {
                    isCustom = false;
                  } else {
                    isCustom = Boolean(
                      s.hasCustomPin ||
                      s.pinHashes?.custom ||
                      s.pinHashes?.customDigits ||
                      approvedReset
                    );
                  }
                  clsMap[cls].push({
                    id: s.id,
                    name: s.name,
                    division: div,
                    rollNo: s.rollNo ?? s.rollNumber ?? "",
                    hasCustomPin: isCustom,
                    customPin: rawCustom && rawCustom !== "1234" && !isCustomDob ? rawCustom : "",
                  });
                });
                const divMap: Record<string, string[]> = {};
                Object.entries(divSet).forEach(([k, v]) => {
                  divMap[k] = Array.from(v).sort();
                });

                setDataSourceMode("firestore");
                setMadrasaMeta({
                  madrasaName: prof.madrasaName || snapData.madrasaName || "മദ്റസ",
                  madrasaPlace: prof.madrasaPlace || snapData.madrasaPlace || "",
                  madrasaRegNo: prof.madrasaRegNo || snapData.madrasaRegNo || "",
                  madrasaWhatsapp: prof.madrasaWhatsapp || snapData.madrasaPhone || "",
                  academicYear: prof.academicYear || snapData.academicYear || getDynamicAcademicYear(),
                });
                setStudentPinSource(dirPinSource);
                setSiblingSecurityMode(prof.siblingSecurityMode || snapData.examSettings?.siblingSecurityMode || "strict_family_phone");
                if (Array.isArray(snapData.usthads)) setMadrasaUsthads(snapData.usthads);
                setDirectoryClasses(clsMap);
                setDivisionsByClass(divMap);
                applyStudentParamSelection(clsMap, divMap);
                setLoadingDirectory(false);
                return;
              }
            }
          } catch {}
        }
      }

      // LocalStorage fallback (strictly own madrasa only, never demo sandbox) -> otherwise Demo Madrasa Preview
      if (!cancelled) {
        let loadedLocal = false;
        const canUseLocalRealMadrasa =
          !shouldForceDemoSandbox &&
          !isDemoSandboxActive() &&
          effectiveInstKey !== "demo_madrasa";

        if (canUseLocalRealMadrasa) {
          try {
            const rawStudents = localStorage.getItem(HUB_KEYS.STUDENTS);
            const parsedStudents: Student[] = rawStudents ? JSON.parse(rawStudents) : [];
            const active = parsedStudents.filter((s) => s && s.isActive !== false && s.name);
            if (active.length > 0) {
              const rmKey = localStorage.getItem(HUB_KEYS.MADRASA_REG_NO) || defaultMadrasaId || effectiveInstKey;
              const localRes = getLocalMadrasaResults(rmKey);
              const localPinSrc = localRes?.settings?.studentPinSource || "dob";

              const clsMap: Record<string, DirectoryStudentItem[]> = {};
              const divSet: Record<string, Set<string>> = {};
              active.forEach((s) => {
                const cls = normalizeHubClass(s.classLevel);
                const div = normalizeHubDivision(s.division);
                if (!clsMap[cls]) clsMap[cls] = [];
                if (!divSet[cls]) divSet[cls] = new Set<string>();
                divSet[cls].add(div);
                const rawCustom = String(s.customPin || "").trim();
                const isCustomDob = localPinSrc === "dob" && Boolean(parseDobPartsClient(rawCustom));
                const isCustom = Boolean(
                  (rawCustom && rawCustom !== "1234" && !isCustomDob) ||
                  s.pinResetRequest?.status === "approved"
                );
                clsMap[cls].push({
                  id: s.id,
                  name: s.name,
                  division: div,
                  rollNo: s.rollNo ?? s.rollNumber ?? "",
                  hasCustomPin: isCustom,
                  customPin: rawCustom && rawCustom !== "1234" && !isCustomDob ? rawCustom : "",
                });
              });
              const divMap: Record<string, string[]> = {};
              Object.entries(divSet).forEach(([k, v]) => {
                divMap[k] = Array.from(v).sort();
              });

              setDataSourceMode("local");
              setMadrasaMeta({
                madrasaName: localStorage.getItem(HUB_KEYS.MADRASA_NAME) || "മദ്റസ പാരന്റ് പോർട്ടൽ",
                madrasaPlace: localStorage.getItem(HUB_KEYS.MADRASA_PLACE) || "",
                madrasaRegNo: localStorage.getItem(HUB_KEYS.MADRASA_REG_NO) || "",
                madrasaWhatsapp: localStorage.getItem(HUB_KEYS.MADRASA_PHONE) || "",
                academicYear: localStorage.getItem(HUB_KEYS.ACADEMIC_YEAR) || getDynamicAcademicYear(),
              });
              setStudentPinSource(localPinSrc);
              setSiblingSecurityMode(
                (localStorage.getItem("madrasa_sibling_security_mode") as SiblingSecurityMode) ||
                  localRes?.settings?.siblingSecurityMode ||
                  "strict_family_phone"
              );
              setDirectoryClasses(clsMap);
              setDivisionsByClass(divMap);

              const sortedCls = sortClassNames(Object.keys(clsMap));
              const initCls =
                urlParams.cls && clsMap[normalizeHubClass(urlParams.cls)]
                  ? normalizeHubClass(urlParams.cls)
                  : sortedCls[0] || "";
              setSelectedClass((prev) => prev || initCls);
              const divsForInit = divMap[initCls] || [];
              if (urlParams.division && divsForInit.includes(normalizeHubDivision(urlParams.division))) {
                setSelectedDivision(normalizeHubDivision(urlParams.division));
              } else if (divsForInit.length === 1) {
                setSelectedDivision(divsForInit[0]);
              }
              if (urlParams.student) setSelectedStudentId(urlParams.student);
              loadedLocal = true;
            }
          } catch {}
        }

        if (!loadedLocal && !hasExternalInstParam) {
          const demoDir = buildDemoParentDirectory();
          const targetStu =
            (urlParams.student && demoDir.students.find((s) => s.id === urlParams.student)) ||
            demoDir.students[0];
          const initCls = targetStu ? normalizeHubClass(targetStu.classLevel) : "Class 1";
          const initDiv = targetStu ? normalizeHubDivision(targetStu.division) : "A";
          const initPin = targetStu ? deriveStudentPin(targetStu, "dob") : "15/05/2018";

          setDataSourceMode("demo");
          setMadrasaMeta({
            madrasaName: demoDir.madrasaMeta.madrasaName,
            madrasaPlace: demoDir.madrasaMeta.madrasaPlace,
            madrasaRegNo: demoDir.madrasaMeta.madrasaRegNo,
            madrasaWhatsapp: demoDir.madrasaMeta.madrasaWhatsapp,
            academicYear: demoDir.madrasaMeta.academicYear,
          });
          setStudentPinSource("dob");
          setSiblingSecurityMode("strict_family_phone");
          setDirectoryClasses(demoDir.directoryClasses);
          setDivisionsByClass(demoDir.divisionsByClass);
          setSelectedClass((prev) => prev || initCls);
          setSelectedDivision((prev) => prev || initDiv);
          setSelectedStudentId((prev) => prev || (targetStu?.id || "demo-stu-1"));
          setEnteredPin((prev) => prev || initPin);
        }
        setLoadingDirectory(false);
      }
    }
    loadDirectory();
    return () => {
      cancelled = true;
    };
  }, [effectiveInstKey, defaultMadrasaId, isDemoSandbox, instId, urlParams.inst, urlParams.madrasa, urlParams.cls, urlParams.division, urlParams.student, directoryRefreshNonce]);

  // Restore stateless pst1 Parent Session Token automatically after page reload or >1hr server restart
  const restoredSessionKeyRef = useRef<string>("");
  useEffect(() => {
    if (loadingDirectory) return;
    if (!effectiveInstKey || effectiveInstKey === "demo_madrasa") return;
    if (dataSourceMode === "demo" || dataSourceMode === "local") return;
    if (activeChildId || sessionToken) return;
    if (restoredSessionKeyRef.current === effectiveInstKey) return;
    const persisted = readPersistedParentSession(effectiveInstKey);
    if (!persisted) return;
    restoredSessionKeyRef.current = effectiveInstKey;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionToken: persisted.token }),
        });
        if (cancelled) return;
        if (res.status === 401) {
          clearPersistedParentSession(effectiveInstKey);
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled || !json?.success || !json.children || typeof json.children !== "object") return;
        const childIds = Object.keys(json.children);
        if (childIds.length === 0) return;

        const nextTok = typeof json.sessionToken === "string" && json.sessionToken ? json.sessionToken : persisted.token;
        const nextChildId = persisted.activeChildId && json.children[persisted.activeChildId] ? persisted.activeChildId : childIds[0];
        if (typeof json.updatedAt === "string" && json.updatedAt) {
          lastServerUpdatedAtRef.current = json.updatedAt;
        }
        if (json.siblingSecurityMode) setSiblingSecurityMode(json.siblingSecurityMode);
        if (json.madrasa) setMadrasaMeta((prev) => ({ ...prev, ...json.madrasa }));
        if (Array.isArray(json.usthads)) setMadrasaUsthads(json.usthads);
        setDataSourceMode("server");
        setSessionToken(nextTok);
        savePersistedParentSession(effectiveInstKey, nextTok, nextChildId);
        setLinkedChildren(json.children);
        setActiveChildId(nextChildId);

        if (Array.isArray(json.appliedPatchIds) && json.appliedPatchIds.length > 0) {
          const appliedSet = new Set<string>(json.appliedPatchIds);
          let removedAny = false;
          childIds.forEach((cid) => {
            readParentTarbiyahOutboxesForStudent(effectiveInstKey, cid).forEach((ob) => {
              if (ob.patchId && appliedSet.has(ob.patchId)) {
                removeParentTarbiyahOutbox(effectiveInstKey, ob.studentId, ob.cycleId, ob.cadenceFilter, ob.targetPeriodKey);
                removedAny = true;
              }
            });
          });
          if (removedAny) setPendingOutboxNonce((n) => n + 1);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [loadingDirectory, effectiveInstKey, dataSourceMode, activeChildId, sessionToken]);

  const sortedClassList = useMemo(() => sortClassNames(Object.keys(directoryClasses)), [directoryClasses]);

  const availableDivisionsForSelectedClass = useMemo(() => {
    if (!selectedClass) return [];
    return divisionsByClass[selectedClass] || ["A"];
  }, [divisionsByClass, selectedClass]);

  // Auto-select single division or reset when class changes
  useEffect(() => {
    if (!selectedClass) return;
    const divs = divisionsByClass[selectedClass] || [];
    if (divs.length === 1) {
      setSelectedDivision(divs[0]);
    } else if (divs.length > 1 && !divs.includes(selectedDivision)) {
      setSelectedDivision("");
    }
  }, [selectedClass, divisionsByClass, selectedDivision]);

  const studentsInSelectedCohort = useMemo(() => {
    if (!selectedClass) return [];
    const list = directoryClasses[selectedClass] || [];
    const divs = divisionsByClass[selectedClass] || [];
    const filtered =
      divs.length > 1 && selectedDivision
        ? list.filter((s) => normalizeHubDivision(s.division) === normalizeHubDivision(selectedDivision))
        : list;
    return [...filtered].sort((a, b) => {
      const ra = parseInt(String(a.rollNo || "").replace(/\D/g, ""), 10) || 9999;
      const rb = parseInt(String(b.rollNo || "").replace(/\D/g, ""), 10) || 9999;
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name);
    });
  }, [directoryClasses, divisionsByClass, selectedClass, selectedDivision]);

  const selectedStudentObj = useMemo(() => {
    if (!selectedStudentId) return null;
    return studentsInSelectedCohort.find((s) => s.id === selectedStudentId) || null;
  }, [studentsInSelectedCohort, selectedStudentId]);

  const rawSelCustom = selectedStudentObj?.customPin ? String(selectedStudentObj.customPin).trim() : "";
  const isSelCustomDob = studentPinSource === "dob" && Boolean(parseDobPartsClient(rawSelCustom));
  const hasStudentCustomPin = Boolean(
    selectedStudentObj?.hasCustomPin ||
    (rawSelCustom && rawSelCustom !== "1234" && !isSelCustomDob)
  );
  const effectiveStudentPinSource: StudentPinSourceType =
    studentPinSource === "open_access"
      ? "open_access"
      : hasStudentCustomPin
      ? "custom_pin"
      : studentPinSource;

  const activeChild = useMemo(
    () => (activeChildId ? linkedChildren[activeChildId] || null : null),
    [linkedChildren, activeChildId]
  );

  // Auto pre-fill the selected demo student's PIN ONLY in demo mode so guest visitors can log in with 1 tap
  useEffect(() => {
    if (dataSourceMode !== "demo" || activeChild || !selectedStudentId) return;
    const demoStu = buildDemoParentDirectory().students.find((s) => s.id === selectedStudentId);
    if (!demoStu) return;
    const autoPin = deriveStudentPin(demoStu, studentPinSource);
    if (autoPin) {
      setEnteredPin(autoPin);
      setLoginError(null);
    }
  }, [dataSourceMode, activeChild, selectedStudentId, studentPinSource]);

  // Derived Published Results Map & Active Term
  const publishedResultsMap = useMemo<Record<string, PublishedResultTermSnapshot>>(() => {
    if (!activeChild) return {};
    const byTerm = activeChild.publishedResultsByTerm || {};
    const valid: Record<string, PublishedResultTermSnapshot> = {};
    (Object.entries(byTerm) as [string, PublishedResultTermSnapshot | undefined][]).forEach(([k, snap]) => {
      if (snap && snap.entry) valid[k] = snap;
    });
    if (Object.keys(valid).length === 0 && activeChild.examResult?.entry) {
      const tKey = activeChild.examResult.examTerm || "quarterly";
      valid[tKey] = {
        examTitle: activeChild.examResult.examTitle,
        examTerm: tKey,
        academicYear: activeChild.examResult.academicYear,
        settings: activeChild.examResult.settings,
        entry: activeChild.examResult.entry,
      };
    }
    return valid;
  }, [activeChild]);

  const publishedResultTerms = useMemo(() => Object.keys(publishedResultsMap), [publishedResultsMap]);

  useEffect(() => {
    if (!activeChild) {
      setSelectedResultTerm("");
      return;
    }
    if (selectedResultTerm && publishedResultsMap[selectedResultTerm]) return;
    const preferred = activeChild.examResult?.examTerm;
    if (preferred && publishedResultsMap[preferred]) {
      setSelectedResultTerm(preferred);
    } else {
      setSelectedResultTerm(publishedResultTerms[0] || "");
    }
  }, [activeChild, publishedResultsMap, publishedResultTerms, selectedResultTerm]);

  const activeResultSnapshot = useMemo(() => {
    if (!activeChild) return null;
    if (selectedResultTerm && publishedResultsMap[selectedResultTerm]) {
      return publishedResultsMap[selectedResultTerm];
    }
    return publishedResultTerms[0] ? publishedResultsMap[publishedResultTerms[0]] : null;
  }, [activeChild, selectedResultTerm, publishedResultsMap, publishedResultTerms]);

  // Derived Multi-Cycle Tarbiyah List & Active Cycle
  const visibleTarbiyahCyclesList = useMemo<TarbiyahCyclePayload[]>(() => {
    if (!activeChild) return [];
    if (Array.isArray(activeChild.tarbiyahCycles) && activeChild.tarbiyahCycles.length > 0) {
      return activeChild.tarbiyahCycles;
    }
    return activeChild.tarbiyah ? [activeChild.tarbiyah] : [];
  }, [activeChild]);

  const defaultTarbiyahCycleId = useMemo(() => {
    if (!activeChild || visibleTarbiyahCyclesList.length === 0) return "";
    const urlCycleTarget = urlParams.cycle.toLowerCase();
    const matchedFromUrl = urlCycleTarget
      ? visibleTarbiyahCyclesList.find(
          (c) =>
            c.id?.toLowerCase() === urlCycleTarget ||
            String(c.cycleNumber) === urlCycleTarget ||
            `c${c.cycleNumber}` === urlCycleTarget
        )
      : undefined;
    const openUnsubmitted = visibleTarbiyahCyclesList.find(
      (c) => c.isParentWindowOpen && !c.isPostSubmitLocked
    );
    const primaryMatch =
      activeChild.tarbiyah?.id &&
      visibleTarbiyahCyclesList.some((c) => c.id === activeChild.tarbiyah?.id)
        ? visibleTarbiyahCyclesList.find((c) => c.id === activeChild.tarbiyah?.id)
        : undefined;
    const chosen =
      matchedFromUrl ||
      openUnsubmitted ||
      primaryMatch ||
      visibleTarbiyahCyclesList[visibleTarbiyahCyclesList.length - 1];
    return chosen?.id || "";
  }, [activeChild, visibleTarbiyahCyclesList, urlParams.cycle]);

  useEffect(() => {
    setSelectedTarbiyahCycleId("");
    setActiveTargetPeriodKeyOverride("");
    setPendingSubmitCadence(null);
    setIsTarbiyahHistoryOpen(false);
    setIsTarbiyahCompareOpen(false);
    setTarbiyahReceiptData(null);
  }, [activeChild?.student.id]);

  useEffect(() => {
    if (!activeChild || visibleTarbiyahCyclesList.length === 0) {
      setSelectedTarbiyahCycleId("");
      return;
    }
    if (selectedTarbiyahCycleId && visibleTarbiyahCyclesList.some((c) => c.id === selectedTarbiyahCycleId)) {
      return;
    }
    setSelectedTarbiyahCycleId(defaultTarbiyahCycleId);
  }, [activeChild, visibleTarbiyahCyclesList, selectedTarbiyahCycleId, defaultTarbiyahCycleId]);

  const activeTarbiyahCycle = useMemo<TarbiyahCyclePayload | null>(() => {
    if (visibleTarbiyahCyclesList.length === 0) return null;
    return (
      visibleTarbiyahCyclesList.find((c) => c.id === selectedTarbiyahCycleId) ||
      visibleTarbiyahCyclesList.find((c) => c.id === defaultTarbiyahCycleId) ||
      visibleTarbiyahCyclesList[0] ||
      null
    );
  }, [visibleTarbiyahCyclesList, selectedTarbiyahCycleId, defaultTarbiyahCycleId]);

  const publishedRecurringCycles = useMemo<TarbiyahCyclePayload[]>(() => {
    return visibleTarbiyahCyclesList.filter(
      (c) => c.isPublishedBySadar === true && c.frequency !== "one_time" && Boolean(c.record)
    );
  }, [visibleTarbiyahCyclesList]);

  const openReceiptForCycle = useCallback(
    (
      cycle: TarbiyahCyclePayload,
      rec: StudentTarbiyahRecord,
      categorySummary?: { labelMl: string; earned: number; max: number },
      celebrateSubmission: boolean = false
    ) => {
      if (!activeChild) return;
      const parentQs = (cycle.questions || []).filter(isTarbiyahParentQuestion);
      const computedMax = parentQs.reduce((s, q) => s + computeTarbiyahQuestionMaxPoints(q), 0);
      const baseTitle = cycle.title || `${cycle.cycleNumber || 1}-ാം ഘട്ട വിലയിരുത്തൽ`;
      if (celebrateSubmission) {
        setIsTarbiyahFocusMode(false);
        if (cycle.uiStyle === "gamified") {
          playTarbiyahVictoryFanfare();
          triggerTarbiyahHaptic("submit");
          setGamifiedConfettiKey((k) => k + 1);
        }
      }
      setTarbiyahReceiptData({
        cycleTitle: categorySummary ? `${baseTitle} · ${categorySummary.labelMl}` : baseTitle,
        studentName: activeChild.student.name,
        classLevel: activeChild.student.classLevel,
        division: activeChild.student.division,
        parentEvaluatorName: rec.parentEvaluatorName || activeChild.student.fatherName || "രക്ഷിതാവ്",
        submittedAtIso: rec.parentEvaluatedAt || new Date().toISOString(),
        totalParentPoints: categorySummary ? categorySummary.earned : (rec.totalParentPoints ?? 0),
        maxParentPoints: categorySummary ? categorySummary.max : (rec.maxParentPoints || computedMax || 0),
        madrasaName: madrasaMeta.madrasaName || "മദ്റസ",
      });
    },
    [activeChild, madrasaMeta.madrasaName]
  );

  const openTarbiyahCompareModal = useCallback(() => {
    if (publishedRecurringCycles.length < 2) return;
    const defaultBase = publishedRecurringCycles[publishedRecurringCycles.length - 2]?.id || "";
    const defaultTarget = publishedRecurringCycles[publishedRecurringCycles.length - 1]?.id || "";
    setCompareBaseCycleId((prev) =>
      prev && publishedRecurringCycles.some((c) => c.id === prev) ? prev : defaultBase
    );
    setCompareTargetCycleId((prev) =>
      prev && publishedRecurringCycles.some((c) => c.id === prev) ? prev : defaultTarget
    );
    setIsTarbiyahCompareOpen(true);
  }, [publishedRecurringCycles]);

  const hydrateTarbiyahDraftForPeriod = useCallback(
    (cycle: TarbiyahCyclePayload | null | undefined, studentId: string, fatherName?: string, targetPkOverride?: string) => {
      if (!cycle) return;
      const rec = cycle.record;
      const qs = (cycle.questions || []).filter(isTarbiyahParentQuestion);
      const nextScores: Record<string, number> = {};
      const nextBonus: Record<string, boolean> = {};
      const cleanPkOverride = typeof targetPkOverride === "string" ? targetPkOverride.trim() : "";
      qs.forEach((q) => {
        const bucket = getQuestionCadenceBucket(q);
        if (isPeriodicBucket(bucket)) {
          const pk =
            cleanPkOverride && doesPeriodKeyMatchBucket(bucket, cleanPkOverride)
              ? cleanPkOverride
              : resolveActivePeriodKeyForQuestion(cycle as Partial<TarbiyahCycle>, q, "parent");
          const periodEntry = rec?.periodLogs?.parent?.[pk]?.[q.id];
          if (periodEntry) {
            nextScores[q.id] = periodEntry.score ?? 0;
            if ((periodEntry.bonusScore || 0) > 0) nextBonus[q.id] = true;
          }
        } else {
          if (rec?.parentScores?.[q.id] !== undefined) {
            nextScores[q.id] = rec.parentScores[q.id];
          }
          if ((rec?.parentBonusScores?.[q.id] || 0) > 0) {
            nextBonus[q.id] = true;
          }
        }
      });
      lastTarSyncKeyRef.current = `${studentId}_${cycle.id || "default"}_${cleanPkOverride || "cur"}`;
      setTarScores(nextScores);
      setTarBonusChecked(nextBonus);
      setTarDeclaration(false);
      setTarParentName(rec?.parentEvaluatorName || fatherName || "");
    },
    []
  );

  const openPastPeriodEditForCycle = useCallback(
    (cycle: TarbiyahCyclePayload, targetPk: string) => {
      if (!activeChild || !targetPk) return;
      if (cycle.id) setSelectedTarbiyahCycleId(cycle.id);
      const matchedBucket = resolvePeriodKeyBucket(targetPk);
      if (matchedBucket) {
        setActiveParentCadenceTab(matchedBucket);
      }
      hydrateTarbiyahDraftForPeriod(cycle, activeChild.student.id, activeChild.student.fatherName, targetPk);
      setActiveTargetPeriodKeyOverride(targetPk);
      setActiveTab("tarbiyah");
      setIsTarbiyahFocusMode(true);
    },
    [activeChild, hydrateTarbiyahDraftForPeriod]
  );

  const lastTarSyncKeyRef = useRef<string>("");
  // Sync Tarbiyah editable state whenever activeChild OR activeTarbiyahCycle OR targetPeriodKeyOverride changes
  useEffect(() => {
    if (!activeChild || !activeTarbiyahCycle?.id) return;
    const syncKey = `${activeChild.student.id}_${activeTarbiyahCycle.id}_${activeTargetPeriodKeyOverride || "cur"}`;
    if (lastTarSyncKeyRef.current === syncKey) return;
    hydrateTarbiyahDraftForPeriod(
      activeTarbiyahCycle,
      activeChild.student.id,
      activeChild.student.fatherName,
      activeTargetPeriodKeyOverride
    );
  }, [activeChild?.student.id, activeTarbiyahCycle?.id, activeTargetPeriodKeyOverride, hydrateTarbiyahDraftForPeriod]);

  const isActiveChildResultPassed = useMemo(() => {
    const entry = activeResultSnapshot?.entry;
    if (!entry || entry.status === "withheld") return false;
    if (entry.overallResult) return entry.overallResult === "passed";
    const settingsObj = activeResultSnapshot?.settings || activeChild?.examResult?.settings || undefined;
    const overallEval = calculateStudentOverallResult(
      entry.subjectMarks || {},
      settingsObj,
      entry.maxMarks,
      entry.absentSubjects,
      entry.classLevel,
      (activeResultSnapshot?.examTerm || activeChild?.examResult?.examTerm) as any
    );
    return overallEval.overallResult === "passed";
  }, [activeChild, activeResultSnapshot]);

  const lastResultCelebrationKeyRef = useRef<string>("");
  useEffect(() => {
    if (activeTab !== "results" || !activeChild || !isActiveChildResultPassed) return;
    const key = `${activeChild.student.id}:${activeResultSnapshot?.examTerm || ""}:${activeResultSnapshot?.examTitle || ""}`;
    if (lastResultCelebrationKeyRef.current !== key) {
      lastResultCelebrationKeyRef.current = key;
      triggerCelebration();
    }
  }, [activeTab, activeChild, activeResultSnapshot, isActiveChildResultPassed]);

  const hasExamSeatData = useMemo(() => {
    if (!activeChild) return false;
    const att = activeChild.attendanceAndSchedule;
    if (!att) return false;
    const hasSeating = Boolean(att.seatingPublished) && (Boolean(att.seatingSeat) || att.seatingMode === "daily_shuffle");
    const hasAttendance = typeof att.daysPresent === "number" || Boolean(att.attendanceText);
    const hasTimetable = Boolean(att.timetablePublished) && Array.isArray(att.classTimetable) && att.classTimetable.length > 0;
    return hasSeating || hasAttendance || hasTimetable;
  }, [activeChild]);

  useEffect(() => {
    if (activeTab === "exam_seat" && !hasExamSeatData) {
      setActiveTab("home");
    }
  }, [activeTab, hasExamSeatData]);

  const hasResultsData = useMemo(() => {
    return publishedResultTerms.length > 0 && Boolean(activeResultSnapshot);
  }, [publishedResultTerms, activeResultSnapshot]);

  useEffect(() => {
    if (activeTab === "results" && !hasResultsData) {
      setActiveTab("home");
    }
  }, [activeTab, hasResultsData]);

  const navTabs = useMemo(() => {
    const tabs: { id: ParentPortalTab; label: string; icon: any }[] = [
      { id: "home", label: "ഹോം", icon: Home },
    ];
    if (hasExamSeatData) {
      tabs.push({ id: "exam_seat", label: "പരീക്ഷ", icon: CalendarCheck2 });
    }
    if (hasResultsData) {
      tabs.push({ id: "results", label: "ഫലം", icon: GraduationCap });
    }
    tabs.push(
      { id: "tarbiyah", label: "തർബിയ്യത്ത്", icon: HeartHandshake },
      { id: "profile", label: "പ്രൊഫൈൽ", icon: User }
    );
    return tabs;
  }, [hasExamSeatData, hasResultsData]);

  // Helper text for PIN label (strictly follows selected student's effective PIN mode)
  const pinInputPrompt = useMemo(() => {
    const mode = activeChild
      ? activeChild.student.hasCustomPin
        ? "custom_pin"
        : studentPinSource
      : effectiveStudentPinSource;
    if (mode === "open_access") return "പാസ്‌വേഡ് ആവശ്യമില്ല (ഓപ്പൺ ആക്സസ്)";
    if (mode === "custom_pin") return "രക്ഷിതാവ് / മദ്റസ സെറ്റ് ചെയ്ത പുതിയ PIN നൽകുക";
    if (mode === "aadhaar_last6") return "ആധാർ നമ്പറിന്റെ അവസാന 6 അക്കം നൽകുക";
    if (mode === "aadhaar_last4") return "ആധാർ നമ്പറിന്റെ അവസാന 4 അക്കം നൽകുക";
    if (mode === "adm_no") return "കുട്ടിയുടെ അഡ്മിഷൻ നമ്പർ നൽകുക";
    return "കലണ്ടറിൽ നിന്ന് കുട്ടിയുടെ ജനനത്തീയതി തിരഞ്ഞെടുക്കുക";
  }, [activeChild, effectiveStudentPinSource, studentPinSource]);

  // Quick 1-click Demo Login helper (also auto-links sibling so visitors experience family switcher)
  const handleDemoQuickLogin = useCallback(
    (targetStudentId: string = "demo-stu-1", initialTab?: ParentPortalTab) => {
      const demoDir = buildDemoParentDirectory();
      const demoStudents = demoDir.students;
      const target = demoStudents.find((s) => s.id === targetStudentId) || demoStudents[0];
      if (!target) return;

      const primaryPayload = buildDemoParentStudentPayload(target) as ScopedStudentPayload;
      const childrenMap: Record<string, ScopedStudentPayload> = {
        [primaryPayload.student.id]: primaryPayload,
      };
      if (target.familyId) {
        demoStudents
          .filter((s) => s.id !== target.id && s.familyId === target.familyId)
          .forEach((sib) => {
            const sibPayload = buildDemoParentStudentPayload(sib) as ScopedStudentPayload;
            childrenMap[sibPayload.student.id] = sibPayload;
          });
      }

      setSessionToken(`demo_${Date.now()}`);
      setLinkedChildren(childrenMap);
      setActiveChildId(primaryPayload.student.id);
      setActiveTab(initialTab || "home");
      setEnteredPin("");
      setLoginError(null);
      showToast(`${primaryPayload.student.name} — ഡെമോ പ്രിവ്യൂ തുറന്നു!`);
    },
    [showToast]
  );

  // Live refresh in Demo mode when Sadar/Usthad unlocks a student/class or releases Withheld status
  useEffect(() => {
    if (dataSourceMode !== "demo") return;
    const childIds = Object.keys(linkedChildren);
    if (childIds.length === 0) return;
    const refreshDemoChildren = () => {
      const demoStudents = buildDemoParentDirectory().students;
      const nextMap: Record<string, ScopedStudentPayload> = {};
      childIds.forEach((cid) => {
        const stObj = demoStudents.find((s) => s.id === cid);
        if (stObj) {
          nextMap[cid] = buildDemoParentStudentPayload(stObj) as ScopedStudentPayload;
        }
      });
      if (Object.keys(nextMap).length > 0) {
        setLinkedChildren(nextMap);
      }
    };
    const onHubSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "parent_portal") return;
      refreshDemoChildren();
    };
    window.addEventListener("madrasa_hub_sync", onHubSync);
    window.addEventListener("storage", refreshDemoChildren);
    return () => {
      window.removeEventListener("madrasa_hub_sync", onHubSync);
      window.removeEventListener("storage", refreshDemoChildren);
    };
  }, [dataSourceMode, linkedChildren]);

  // Handle Login Submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!selectedClass) {
      setLoginError("ദയവായി ക്ലാസ്സ് തിരഞ്ഞെടുക്കുക.");
      return;
    }
    if ((divisionsByClass[selectedClass] || []).length > 1 && !selectedDivision) {
      setLoginError("ദയവായി ഡിവിഷൻ തിരഞ്ഞെടുക്കുക.");
      return;
    }
    if (!selectedStudentId) {
      setLoginError("ദയവായി വിദ്യാർത്ഥിയുടെ പേര് തിരഞ്ഞെടുക്കുക.");
      return;
    }
    if (effectiveStudentPinSource !== "open_access" && !enteredPin.trim()) {
      setLoginError(effectiveStudentPinSource === "dob" ? "ദയവായി കുട്ടിയുടെ ജനനത്തീയതി തിരഞ്ഞെടുക്കുക." : "ദയവായി സുരക്ഷാ PIN നൽകുക.");
      return;
    }

    setIsLoggingIn(true);
    try {
      if (dataSourceMode === "demo") {
        const demoStudents = buildDemoParentDirectory().students;
        const studentObj = demoStudents.find((s) => s.id === selectedStudentId);
        if (!studentObj) {
          setLoginError("വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല.");
          return;
        }
        if (
          effectiveStudentPinSource !== "open_access" &&
          !verifyStrictStudentPin(studentObj, enteredPin.trim(), effectiveStudentPinSource)
        ) {
          setLoginError("നൽകിയ വിവരം ശരിയല്ല. (കലണ്ടറിൽ നിന്ന് 15/05/2018 തിരഞ്ഞെടുക്കുക അല്ലെങ്കിൽ മുകളിലെ 1-ക്ലിക്ക് ഡെമോ ബട്ടൺ ഉപയോഗിക്കുക)");
          return;
        }
        handleDemoQuickLogin(studentObj.id, "home");
        return;
      }

      if (dataSourceMode === "server") {
        const res = await fetchWithWakeupRetry(
          `/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/login`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              studentId: selectedStudentId,
              enteredPin: enteredPin.trim(),
            }),
          },
          (st) => setLoginStatusText(st)
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          setLoginError(json.error || "ലോഗിൻ പരാജയപ്പെട്ടു. ശരിയായ PIN നൽകുക.");
          return;
        }

        const verifiedPinStr = enteredPin.trim();
        verifiedPinsRef.current[json.data.student.id] = verifiedPinStr;
        const tok = String(json.sessionToken || "");
        if (typeof json.updatedAt === "string" && json.updatedAt) {
          lastServerUpdatedAtRef.current = json.updatedAt;
        }
        setSessionToken(tok);
        savePersistedParentSession(effectiveInstKey, tok, json.data.student.id);
        if (json.siblingSecurityMode) setSiblingSecurityMode(json.siblingSecurityMode);
        if (json.madrasa) setMadrasaMeta((prev) => ({ ...prev, ...json.madrasa }));
        if (Array.isArray(json.usthads)) setMadrasaUsthads(json.usthads);
        const payload = json.data as ScopedStudentPayload;
        setLinkedChildren({ [payload.student.id]: payload });
        setActiveChildId(payload.student.id);
        setActiveTab("home");
        setEnteredPin("");
        showToast(`${payload.student.name} — പോർട്ടലിലേക്ക് സ്വാഗതം!`);
      } else if (dataSourceMode === "firestore") {
        // First try server login because server's resolveParentInstRecordAsync auto-hydrates from Firestore if needed
        try {
          const srvRes = await fetchWithWakeupRetry(
            `/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/login`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                studentId: selectedStudentId,
                enteredPin: enteredPin.trim(),
              }),
            },
            (st) => setLoginStatusText(st)
          );
          if (srvRes.status !== 404 && srvRes.status !== 502 && srvRes.status !== 503) {
            const srvJson = await srvRes.json();
            if (!srvRes.ok || !srvJson.success) {
              setLoginError(srvJson.error || "ലോഗിൻ പരാജയപ്പെട്ടു. ശരിയായ PIN നൽകുക.");
              return;
            }
            verifiedPinsRef.current[srvJson.data.student.id] = enteredPin.trim();
            setDataSourceMode("server");
            const tok = String(srvJson.sessionToken || "");
            if (typeof srvJson.updatedAt === "string" && srvJson.updatedAt) {
              lastServerUpdatedAtRef.current = srvJson.updatedAt;
            }
            setSessionToken(tok);
            savePersistedParentSession(effectiveInstKey, tok, srvJson.data.student.id);
            if (srvJson.siblingSecurityMode) setSiblingSecurityMode(srvJson.siblingSecurityMode);
            if (srvJson.madrasa) setMadrasaMeta((prev) => ({ ...prev, ...srvJson.madrasa }));
            if (Array.isArray(srvJson.usthads)) setMadrasaUsthads(srvJson.usthads);
            const payload = srvJson.data as ScopedStudentPayload;
            setLinkedChildren({ [payload.student.id]: payload });
            setActiveChildId(payload.student.id);
            setActiveTab("home");
            setEnteredPin("");
            showToast(`${payload.student.name} — പോർട്ടലിലേക്ക് സ്വാഗതം!`);
            return;
          }
        } catch {
          // Server unreachable — continue with direct Firestore verification fallback
        }
        const now = Date.now();
        if (localFailTracker.lockUntil > now) {
          const secs = Math.ceil((localFailTracker.lockUntil - now) / 1000);
          setLoginError(`സുരക്ഷാ ലോക്ക് സജീവമാണ്. ${secs} സെക്കൻഡിന് ശേഷം ശ്രമിക്കുക.`);
          return;
        }
        const fsEntry = firestoreFallbackDocRef.current;
        const snapData = fsEntry?.data;
        const fsStudents: any[] = Array.isArray(snapData?.students) ? snapData.students : [];
        const studentObj = fsStudents.find((s) => s?.id === selectedStudentId);
        if (!studentObj || !snapData) {
          setLoginError("വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല.");
          return;
        }

        const pinTrim = enteredPin.trim();
        let isMatch = effectiveStudentPinSource === "open_access";
        const isSnapV2 =
          Number(snapData.snapshotPinSchemaVersion ?? snapData.madrasaProfile?.snapshotPinSchemaVersion ?? 0) >= 2;
        if (!isMatch && studentObj.pinHashes && typeof studentObj.pinHashes === "object") {
          const snapInstId = snapData.id || snapData.targetInstId || fsEntry?.instId || effectiveInstKey;
          const sid = String(studentObj.id || "").trim();
          const ph = studentObj.pinHashes as Record<string, string>;
          const pinDigits = pinTrim.replace(/\D/g, "");
          let matchedCustomHash = false;
          if (ph.custom || ph.customDigits) {
            const hCustom = await sha256Hex(`pin:${snapInstId}:${sid}:custom:${pinTrim.toLowerCase()}`);
            const hCustomD = pinDigits ? await sha256Hex(`pin:${snapInstId}:${sid}:customd:${pinDigits}`) : "";
            matchedCustomHash = Boolean((ph.custom && hCustom === ph.custom) || (ph.customDigits && hCustomD && hCustomD === ph.customDigits));
            if (matchedCustomHash) isMatch = true;
          }
          const allowLegacyDobCheck = Boolean(
            !isMatch &&
            !isSnapV2 &&
            studentPinSource === "dob" &&
            studentObj.pinResetRequest?.status !== "approved" &&
            (ph.dobCanonical || ph.dobDigits)
          );
          if (((!ph.custom && !ph.customDigits) || allowLegacyDobCheck) && studentPinSource === "dob") {
            const dobP = parseDobPartsClient(pinTrim);
            if (dobP) {
              const canon = `${dobP.day}/${dobP.month}/${dobP.year}`;
              const hDob = await sha256Hex(`pin:${snapInstId}:${sid}:dob:${canon}`);
              if (ph.dobCanonical && hDob === ph.dobCanonical) isMatch = true;
            }
            if (!isMatch && pinDigits.length >= 6 && ph.dobDigits) {
              const hDobD = await sha256Hex(`pin:${snapInstId}:${sid}:dobd:${pinDigits}`);
              if (hDobD === ph.dobDigits) isMatch = true;
            }
          } else if (!ph.custom && !ph.customDigits && studentPinSource === "aadhaar_last6") {
            if (pinDigits.length >= 6 && ph.aadhaar6) {
              const hA6 = await sha256Hex(`pin:${snapInstId}:${sid}:a6:${pinDigits.slice(-6)}`);
              isMatch = hA6 === ph.aadhaar6;
            }
          } else if (!ph.custom && !ph.customDigits && studentPinSource === "aadhaar_last4") {
            if (pinDigits.length >= 4 && ph.aadhaar4) {
              const hA4 = await sha256Hex(`pin:${snapInstId}:${sid}:a4:${pinDigits.slice(-4)}`);
              isMatch = hA4 === ph.aadhaar4;
            }
          } else if (!ph.custom && !ph.customDigits && studentPinSource === "adm_no") {
            const hAdm = await sha256Hex(`pin:${snapInstId}:${sid}:adm:${pinTrim.toLowerCase()}`);
            const hAdmD = pinDigits ? await sha256Hex(`pin:${snapInstId}:${sid}:admd:${pinDigits}`) : "";
            isMatch = Boolean((ph.adm && hAdm === ph.adm) || (ph.admDigits && hAdmD && hAdmD === ph.admDigits));
          }
        } else if (!isMatch) {
          isMatch = verifyStrictStudentPin(studentObj, pinTrim, effectiveStudentPinSource);
        }

        if (!isMatch) {
          const nextCount = localFailTracker.count + 1;
          if (nextCount >= 5) {
            setLocalFailTracker({ count: 0, lockUntil: now + 120000 });
            setLoginError("5 തവണ തെറ്റായ PIN നൽകിയതിനാൽ 2 മിനിറ്റ് ലോക്ക് ആയി.");
          } else {
            setLocalFailTracker({ count: nextCount, lockUntil: 0 });
            setLoginError(`നൽകിയ PIN ശരിയല്ല (ബാക്കി ശ്രമങ്ങൾ: ${5 - nextCount}).`);
          }
          return;
        }

        setLocalFailTracker({ count: 0, lockUntil: 0 });
        const payload = buildFirestoreScopedPayload(studentObj, snapData);
        verifiedPinsRef.current[payload.student.id] = pinTrim;
        setSessionToken(`fs_${Date.now()}`);
        setLinkedChildren({ [payload.student.id]: payload });
        setActiveChildId(payload.student.id);
        setActiveTab("home");
        setEnteredPin("");
        showToast(`${payload.student.name} — പോർട്ടലിലേക്ക് സ്വാഗതം!`);
      } else {
        // Local verification
        const now = Date.now();
        if (localFailTracker.lockUntil > now) {
          const secs = Math.ceil((localFailTracker.lockUntil - now) / 1000);
          setLoginError(`സുരക്ഷാ ലോക്ക് സജീവമാണ്. ${secs} സെക്കൻഡിന് ശേഷം ശ്രമിക്കുക.`);
          return;
        }
        const rawSt = localStorage.getItem(HUB_KEYS.STUDENTS);
        const list: Student[] = rawSt ? JSON.parse(rawSt) : [];
        const studentObj = list.find((s) => s.id === selectedStudentId);
        if (!studentObj) {
          setLoginError("വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല.");
          return;
        }
        if (!verifyStrictStudentPin(studentObj, enteredPin.trim(), effectiveStudentPinSource)) {
          const nextCount = localFailTracker.count + 1;
          if (nextCount >= 5) {
            setLocalFailTracker({ count: 0, lockUntil: now + 120000 });
            setLoginError("5 തവണ തെറ്റായ PIN നൽകിയതിനാൽ 2 മിനിറ്റ് ലോക്ക് ആയി.");
          } else {
            setLocalFailTracker({ count: nextCount, lockUntil: 0 });
            setLoginError(`നൽകിയ PIN ശരിയല്ല (ബാക്കി ശ്രമങ്ങൾ: ${5 - nextCount}).`);
          }
          return;
        }
        setLocalFailTracker({ count: 0, lockUntil: 0 });
        const payload = buildLocalScopedPayload(studentObj);
        setSessionToken(`local_${Date.now()}`);
        setLinkedChildren({ [payload.student.id]: payload });
        setActiveChildId(payload.student.id);
        setActiveTab("home");
        setEnteredPin("");
        showToast(`${payload.student.name} — പോർട്ടലിലേക്ക് സ്വാഗതം!`);
      }
    } catch {
      setLoginError("നെറ്റ്‌വർക്ക് തടസ്സം. ദയവായി വീണ്ടും ശ്രമിക്കുക.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const tryUpgradeFsSessionToServer = useCallback(
    async (studentId: string, forceFresh: boolean = false): Promise<string | null> => {
      if (dataSourceMode === "demo" || dataSourceMode === "local" || !effectiveInstKey) {
        return null;
      }
      if (!forceFresh && sessionToken && !sessionToken.startsWith("fs_") && !sessionToken.startsWith("local_")) {
        return sessionToken;
      }
      const savedPin = verifiedPinsRef.current[studentId];
      if (savedPin === undefined) return null;
      try {
        const srvRes = await fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId,
            enteredPin: savedPin,
          }),
        });
        if (!srvRes.ok) return null;
        const srvJson = await srvRes.json();
        if (!srvJson?.success || !srvJson?.sessionToken) return null;
        setDataSourceMode("server");
        const nextTok = String(srvJson.sessionToken);
        setSessionToken(nextTok);
        savePersistedParentSession(effectiveInstKey, nextTok, studentId);
        return nextTok;
      } catch {
        return null;
      }
    },
    [dataSourceMode, effectiveInstKey, sessionToken]
  );

  const refreshParentPortalData = useCallback(async () => {
    setDirectoryRefreshNonce((n) => n + 1);
    setTimerRefreshTick((t) => t + 1);

    try {
      if (dataSourceMode === "server" && sessionToken && effectiveInstKey) {
        const res = await fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionToken,
            ...(lastServerUpdatedAtRef.current ? { lastKnownUpdatedAt: lastServerUpdatedAtRef.current } : {}),
          }),
        });
        if (res.status === 401) {
          clearPersistedParentSession(effectiveInstKey);
          setSessionToken("");
          setLinkedChildren({});
          setActiveChildId("");
          showToast("സെഷൻ കാലാവധി കഴിഞ്ഞു. വീണ്ടും ലോഗിൻ ചെയ്യുക.", "error");
          return;
        }
        if (res.ok) {
          const json = await res.json();
          if (typeof json.updatedAt === "string" && json.updatedAt) {
            lastServerUpdatedAtRef.current = json.updatedAt;
          }
          if (json.success && json.notModified) {
            if (typeof json.sessionToken === "string" && json.sessionToken) {
              setSessionToken(json.sessionToken);
              savePersistedParentSession(effectiveInstKey, json.sessionToken, activeChildId);
            }
            if (Array.isArray(json.appliedPatchIds) && json.appliedPatchIds.length > 0) {
              const appliedSet = new Set<string>(json.appliedPatchIds);
              let removedAny = false;
              Object.keys(linkedChildren).forEach((cid) => {
                readParentTarbiyahOutboxesForStudent(effectiveInstKey, cid).forEach((ob) => {
                  if (ob.patchId && appliedSet.has(ob.patchId)) {
                    removeParentTarbiyahOutbox(effectiveInstKey, ob.studentId, ob.cycleId, ob.cadenceFilter, ob.targetPeriodKey);
                    removedAny = true;
                  }
                });
              });
              if (removedAny) setPendingOutboxNonce((n) => n + 1);
            }
            showToast("ഏറ്റവും പുതിയ വിവരങ്ങൾ ഇതിനകം ലഭ്യമാണ്!");
            return;
          }
          if (json.success && json.children && typeof json.children === "object") {
            if (typeof json.sessionToken === "string" && json.sessionToken) {
              setSessionToken(json.sessionToken);
              savePersistedParentSession(effectiveInstKey, json.sessionToken, activeChildId);
            }
            if (json.madrasa) setMadrasaMeta((prev) => ({ ...prev, ...json.madrasa }));
            if (Array.isArray(json.usthads)) setMadrasaUsthads(json.usthads);
            setLinkedChildren((prev) => ({ ...prev, ...json.children }));
            if (Array.isArray(json.appliedPatchIds) && json.appliedPatchIds.length > 0) {
              const appliedSet = new Set<string>(json.appliedPatchIds);
              let removedAny = false;
              Object.keys(json.children).forEach((cid) => {
                readParentTarbiyahOutboxesForStudent(effectiveInstKey, cid).forEach((ob) => {
                  if (ob.patchId && appliedSet.has(ob.patchId)) {
                    removeParentTarbiyahOutbox(effectiveInstKey, ob.studentId, ob.cycleId, ob.cadenceFilter, ob.targetPeriodKey);
                    removedAny = true;
                  }
                });
              });
              if (removedAny) setPendingOutboxNonce((n) => n + 1);
            }
            showToast("പുതിയ വിവരങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്തു!");
            return;
          }
        }
      } else if (dataSourceMode === "firestore" && effectiveInstKey && activeChild) {
        try {
          const upgradedTok = await tryUpgradeFsSessionToServer(activeChild.student.id);
          if (upgradedTok) {
            const res = await fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/refresh`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sessionToken: upgradedTok }),
            });
            if (res.ok) {
              const json = await res.json();
              if (json.success && json.children && typeof json.children === "object") {
                if (json.madrasa) setMadrasaMeta((prev) => ({ ...prev, ...json.madrasa }));
                if (Array.isArray(json.usthads)) setMadrasaUsthads(json.usthads);
                setLinkedChildren((prev) => ({ ...prev, ...json.children }));
                showToast("പുതിയ വിവരങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്തു!");
                return;
              }
            }
          }
        } catch {}

        const resolvedId = firestoreFallbackDocRef.current?.instId || effectiveInstKey;
        const snap = await withAsyncTimeout(
          getDoc(doc(db, "portal_snapshots", resolvedId)),
          10_000,
          "Firestore read timed out",
          "timeout"
        );
        if (snap.exists()) {
          const snapData = snap.data() as any;
          firestoreFallbackDocRef.current = { instId: resolvedId, data: snapData };
          const studentsArr: any[] = Array.isArray(snapData?.students) ? snapData.students : [];
          const refreshedMap: Record<string, ScopedStudentPayload> = {};
          Object.keys(linkedChildren).forEach((cid) => {
            const matched = studentsArr.find((s) => s?.id === cid);
            if (matched) refreshedMap[cid] = buildFirestoreScopedPayload(matched, snapData);
          });
          if (Object.keys(refreshedMap).length > 0) {
            setLinkedChildren((prev) => ({ ...prev, ...refreshedMap }));
            showToast("പുതിയ വിവരങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്തു!");
            return;
          }
        }
      } else if (dataSourceMode === "local" && activeChild) {
        const rawSt = localStorage.getItem(HUB_KEYS.STUDENTS);
        const list: Student[] = rawSt ? JSON.parse(rawSt) : [];
        const refreshedMap: Record<string, ScopedStudentPayload> = {};
        Object.keys(linkedChildren).forEach((cid) => {
          const matched = list.find((s) => s?.id === cid);
          if (matched) refreshedMap[cid] = buildLocalScopedPayload(matched);
        });
        if (Object.keys(refreshedMap).length > 0) {
          setLinkedChildren((prev) => ({ ...prev, ...refreshedMap }));
          showToast("പുതിയ വിവരങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്തു!");
          return;
        }
      }
      showToast("നിലവിലെ വിവരങ്ങൾ പുതുക്കി!", "info");
    } catch {
      showToast("വിവരങ്ങൾ പുതുക്കാനായില്ല. ഇന്റർനെറ്റ് പരിശോധിക്കുക.", "error");
    }
  }, [activeChild, activeChildId, buildFirestoreScopedPayload, buildLocalScopedPayload, dataSourceMode, effectiveInstKey, linkedChildren, sessionToken, showToast, tryUpgradeFsSessionToServer]);

  const lastTarbiyahTabRefreshRef = useRef<number>(0);
  useEffect(() => {
    if (activeTab === "tarbiyah" && activeChild && Date.now() - lastTarbiyahTabRefreshRef.current > 15000) {
      lastTarbiyahTabRefreshRef.current = Date.now();
      void refreshParentPortalData();
    }
  }, [activeTab, activeChild, refreshParentPortalData]);

  const handleParentLogout = () => {
    setIsTarbiyahFocusMode(false);
    clearPersistedParentSession(effectiveInstKey);
    setSessionToken("");
    verifiedPinsRef.current = {};
    setLinkedChildren({});
    setActiveChildId("");
    setEnteredPin("");
    setSelectedTarbiyahCycleId("");
    setActiveTargetPeriodKeyOverride("");
    setSelectedResultTerm("");
    setTarScores({});
    setTarBonusChecked({});
    setTarDeclaration(false);
    setTarParentName("");
    setConfirmTarSubmitOpen(false);
    setActiveTab("home");
    setLoginError(null);
    setDirectoryRefreshNonce((n) => n + 1);
    showToast("പോർട്ടലിൽ നിന്ന് വിജയകരമായി പുറത്തിറങ്ങി.", "info");
  };

  // Open Reset PIN Request Modal
  const openResetPinModal = (studentIdToReset: string) => {
    setResetStudentId(studentIdToReset);
    setResetNewPin("");
    setResetConfirmPin("");
    setResetError(null);
    setResetConfirmStep(false);
    setIsResetPinOpen(true);
  };

  const handleConfirmPinReset = async () => {
    setResetError(null);
    const cleanPin = resetNewPin.trim();
    if (!/^[a-zA-Z0-9]{4,8}$/.test(cleanPin) || cleanPin === "1234" || cleanPin === "0000") {
      setResetError("സുരക്ഷിതമായ 4-8 അക്ക/അക്ഷര PIN നൽകുക (1234, 0000 ഒഴിവാക്കുക).");
      return;
    }
    if (cleanPin !== resetConfirmPin.trim()) {
      setResetError("പുതിയ PIN-ഉം കൺഫേം PIN-ഉം ഒരുപോലെയല്ല.");
      return;
    }
    const applyPendingRequestLocally = (cleanPinVal: string) => {
      setLinkedChildren((prev) => {
        if (!prev[resetStudentId]) return prev;
        return {
          ...prev,
          [resetStudentId]: {
            ...prev[resetStudentId],
            student: {
              ...prev[resetStudentId].student,
              pinResetRequest: {
                newPin: cleanPinVal,
                requestedAt: new Date().toISOString(),
                status: "pending",
              },
            },
          },
        };
      });
    };
    setIsResettingPin(true);
    try {
      if (dataSourceMode === "demo") {
        applyPendingRequestLocally(cleanPin);
        setResetConfirmStep(true);
        showToast("പുതിയ PIN മാറ്റാനുള്ള അപേക്ഷ ഉസ്താദിന്റെ അംഗീകാരത്തിനായി സമർപ്പിച്ചു!", "success");
        return;
      }
      if (dataSourceMode === "server" || dataSourceMode === "firestore") {
        const res = await fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/reset-pin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: resetStudentId,
            newPin: cleanPin,
            sessionToken: sessionToken || undefined,
            patchId: createClientPatchId("ppin"),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setResetError(json.error || "PIN അപേക്ഷ സമർപ്പിക്കാൻ കഴിഞ്ഞില്ല.");
          return;
        }
        applyPendingRequestLocally(cleanPin);
        setResetConfirmStep(true);
        showToast("PIN മാറ്റാനുള്ള അപേക്ഷ ഉസ്താദിന്റെ അംഗീകാരത്തിനായി സമർപ്പിച്ചു!", "success");
      } else {
        const rawSt = localStorage.getItem(HUB_KEYS.STUDENTS);
        const list: Student[] = rawSt ? JSON.parse(rawSt) : [];
        const target = list.find((s) => s.id === resetStudentId);
        if (!target) {
          setResetError("വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല.");
          return;
        }
        const nextList = list.map((s) =>
          s.id === resetStudentId
            ? {
                ...s,
                pinResetRequest: {
                  newPin: cleanPin,
                  requestedAt: new Date().toISOString(),
                  status: "pending" as const,
                },
                updatedAt: new Date().toISOString(),
              }
            : s
        );
        localStorage.setItem(HUB_KEYS.STUDENTS, JSON.stringify(nextList));
        applyPendingRequestLocally(cleanPin);
        dispatchHubSyncEvent("parent_portal", "pin_reset");
        setResetConfirmStep(true);
        showToast("പുതിയ PIN മാറ്റാനുള്ള അപേക്ഷ ഉസ്താദിന്റെ അംഗീകാരത്തിനായി സമർപ്പിച്ചു!", "success");
      }
    } catch {
      setResetError("നെറ്റ്‌വർക്ക് തടസ്സം. വീണ്ടും ശ്രമിക്കുക.");
    } finally {
      setIsResettingPin(false);
    }
  };

  // Tarbiyah Parent Questions & Submit (scoped to activeTarbiyahCycle)
  const parentTarbiyahQuestions = useMemo(() => {
    const qs = activeTarbiyahCycle?.questions || [];
    return sortQuestionsPinnedFirst(qs.filter(isTarbiyahParentQuestion));
  }, [activeTarbiyahCycle]);

  const availableParentCadences = useMemo<TarbiyahCadenceBucketKey[]>(() => {
    return ALL_TARBIYAH_CADENCE_BUCKETS.filter((b) =>
      parentTarbiyahQuestions.some((q) => getQuestionCadenceBucket(q) === b)
    );
  }, [parentTarbiyahQuestions]);

  const activeParentCadence = useMemo<TarbiyahCadenceBucketKey>(() => {
    if (availableParentCadences.length === 0) return "daily";
    if (availableParentCadences.includes(activeParentCadenceTab)) return activeParentCadenceTab;
    return availableParentCadences[0];
  }, [availableParentCadences, activeParentCadenceTab]);

  const lastAutoCadenceScopeRef = useRef<string>("");
  useEffect(() => {
    if (!activeChild || !activeTarbiyahCycle || availableParentCadences.length === 0) return;
    const scopeKey = `${activeChild.student.id}:${activeTarbiyahCycle.id || "default"}`;
    const isScopeChanged = lastAutoCadenceScopeRef.current !== scopeKey;
    const isTabInvalid = !availableParentCadences.includes(activeParentCadenceTab);
    if (!isScopeChanged && !isTabInvalid) return;
    lastAutoCadenceScopeRef.current = scopeKey;

    const isWinLocked = activeTarbiyahCycle.isParentWindowOpen === false;
    const bestCadence =
      availableParentCadences.find((cad) => {
        const ev = evaluateParentCategorySubmitLock(
          activeTarbiyahCycle as Partial<TarbiyahCycle>,
          parentTarbiyahQuestions,
          activeTarbiyahCycle.record,
          activeChild.student.id,
          cad,
          Date.now(),
          isWinLocked,
          activeChild.student.classLevel
        );
        return ev.fixedOpen.length > 0 && !ev.isCategoryLocked;
      }) ||
      availableParentCadences.find((cad) => {
        const ev = evaluateParentCategorySubmitLock(
          activeTarbiyahCycle as Partial<TarbiyahCycle>,
          parentTarbiyahQuestions,
          activeTarbiyahCycle.record,
          activeChild.student.id,
          cad,
          Date.now(),
          isWinLocked,
          activeChild.student.classLevel
        );
        return !ev.isCategoryLocked;
      }) ||
      availableParentCadences[0];
    if (bestCadence && bestCadence !== activeParentCadenceTab) {
      setActiveParentCadenceTab(bestCadence);
    }
  }, [activeChild, activeTarbiyahCycle, availableParentCadences, parentTarbiyahQuestions, activeParentCadenceTab]);

  const teacherTarbiyahQuestions = useMemo(() => {
    const qs = activeTarbiyahCycle?.questions || [];
    return sortQuestionsPinnedFirst(qs.filter(isTarbiyahTeacherQuestion));
  }, [activeTarbiyahCycle]);

  const earnedParentTarbiyah = useMemo(
    () =>
      parentTarbiyahQuestions.reduce((s, q) => {
        const base = tarScores[q.id] || 0;
        const bonus =
          q.bonusConfig?.enabled && tarBonusChecked[q.id]
            ? Math.max(0, Number(q.bonusConfig.points) || 0)
            : 0;
        return s + base + bonus;
      }, 0),
    [parentTarbiyahQuestions, tarScores, tarBonusChecked]
  );
  const maxParentTarbiyah = useMemo(
    () =>
      parentTarbiyahQuestions.reduce(
        (s, q) => s + computeQuestionBaseMaxPoints(q) + computeQuestionBonusMaxPoints(q),
        0
      ),
    [parentTarbiyahQuestions]
  );

  const applySavedTarbiyahRecordToState = useCallback(
    (child: ScopedStudentPayload, cycleId: string | undefined, rawRec: StudentTarbiyahRecord) => {
      const targetCycle =
        (cycleId ? child.tarbiyahCycles?.find((c) => c.id === cycleId) : null) || child.tarbiyah;
      const safeRec =
        sanitizeTarbiyahRecordForParent(rawRec, targetCycle?.isPublishedBySadar, targetCycle?.resultPublishConfig) ||
        rawRec;
      setLinkedChildren((prev) => {
        const cur = prev[child.student.id] || child;
        const nextCycles = Array.isArray(cur.tarbiyahCycles)
          ? cur.tarbiyahCycles.map((c) => {
              if (cycleId && c.id !== cycleId) return c;
              const sum = computeCycleCategoryLocksSummary(
                c as Partial<TarbiyahCycle>,
                safeRec,
                cur.student.id,
                c.isParentWindowOpen === false,
                cur.student.classLevel
              );
              return {
                ...c,
                record: safeRec,
                categoryLocks: sum.categoryLocks,
                isPostSubmitLocked: sum.allSubmittedLocked,
                hasPostSubmitUnlock: sum.anyUnlockActive,
                studentUnlockInfo: sum.anyUnlockActive ? c.studentUnlockInfo : undefined,
              };
            })
          : undefined;
        const primarySum = cur.tarbiyah
          ? computeCycleCategoryLocksSummary(
              cur.tarbiyah as Partial<TarbiyahCycle>,
              safeRec,
              cur.student.id,
              cur.tarbiyah.isParentWindowOpen === false,
              cur.student.classLevel
            )
          : null;
        const nextPrimary =
          cur.tarbiyah && primarySum && (!cycleId || cur.tarbiyah.id === cycleId)
            ? {
                ...cur.tarbiyah,
                record: safeRec,
                categoryLocks: primarySum.categoryLocks,
                isPostSubmitLocked: primarySum.allSubmittedLocked,
                hasPostSubmitUnlock: primarySum.anyUnlockActive,
                studentUnlockInfo: primarySum.anyUnlockActive ? cur.tarbiyah.studentUnlockInfo : undefined,
              }
            : cur.tarbiyah;
        return {
          ...prev,
          [child.student.id]: {
            ...cur,
            tarbiyah: nextPrimary,
            tarbiyahCycles: nextCycles,
          },
        };
      });
    },
    []
  );

  const pendingOutboxForActiveChild = useMemo(() => {
    if (!activeChild || dataSourceMode === "demo" || dataSourceMode === "local") return [];
    return readParentTarbiyahOutboxesForStudent(effectiveInstKey, activeChild.student.id).filter(
      (ob) => ob.pendingRetry === true
    );
  }, [activeChild, dataSourceMode, effectiveInstKey, pendingOutboxNonce]);

  const hasPendingSyncForCycleCat = useCallback(
    (cycleId: string | undefined, cadence?: TarbiyahCadenceBucketKey): boolean => {
      if (pendingOutboxForActiveChild.length === 0) return false;
      const cid = cycleId || "default";
      return pendingOutboxForActiveChild.some(
        (ob) =>
          (ob.cycleId === cid || (cid !== "default" && ob.cycleId === "default")) &&
          (!cadence || !ob.cadenceFilter || ob.cadenceFilter === cadence)
      );
    },
    [pendingOutboxForActiveChild]
  );

  const outboxReplayInFlightRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (
      dataSourceMode === "demo" ||
      dataSourceMode === "local" ||
      sessionToken.startsWith("demo_") ||
      sessionToken.startsWith("local_")
    ) {
      return;
    }
    const children = Object.values(linkedChildren) as ScopedStudentPayload[];
    if (children.length === 0) return;

    const replayOutbox = async (showManualFeedback: boolean = false) => {
      if (showManualFeedback) setManualSyncBusy(true);
      let restoredAny = false;
      let attemptedPending = 0;
      let failedPending = 0;
      let workingToken = sessionToken;

      try {
        for (const child of children) {
          const outboxes = readParentTarbiyahOutboxesForStudent(effectiveInstKey, child.student.id);
          for (const ob of outboxes) {
            const cyclesList =
              Array.isArray(child.tarbiyahCycles) && child.tarbiyahCycles.length > 0
                ? child.tarbiyahCycles
                : child.tarbiyah
                ? [child.tarbiyah]
                : [];
            const matchedCycle =
              cyclesList.find((c) => c.id === ob.cycleId) ||
              (ob.cycleId === "default" ? cyclesList[cyclesList.length - 1] : undefined);
            if (!matchedCycle) continue;

            const obTs = ob.submittedAt ? new Date(ob.submittedAt).getTime() : 0;
            const catLockInfo = ob.cadenceFilter
              ? matchedCycle.categoryLocks?.[ob.cadenceFilter]
              : undefined;
            const serverVerified = Boolean(
              catLockInfo ? catLockInfo.isSubmittedForPeriod : matchedCycle.record?.parentVerified
            );
            const serverTs = catLockInfo?.lastSubmittedAt
              ? new Date(catLockInfo.lastSubmittedAt).getTime()
              : matchedCycle.record?.parentEvaluatedAt
              ? new Date(matchedCycle.record.parentEvaluatedAt).getTime()
              : 0;

            if (!ob.pendingRetry && serverVerified && serverTs >= obTs - 2000) {
              removeParentTarbiyahOutbox(effectiveInstKey, child.student.id, ob.cycleId, ob.cadenceFilter, ob.targetPeriodKey);
              continue;
            }

            if (ob.pendingRetry) attemptedPending++;
            const replayKey = `${child.student.id}:${ob.cycleId}:${ob.cadenceFilter || "all"}:${ob.targetPeriodKey || "cur"}`;
            if (outboxReplayInFlightRef.current.has(replayKey)) continue;
            outboxReplayInFlightRef.current.add(replayKey);
            try {
              let tokenToUse = workingToken;
              if (!tokenToUse || tokenToUse.startsWith("fs_") || tokenToUse.startsWith("local_")) {
                const upgraded = await tryUpgradeFsSessionToServer(child.student.id);
                if (upgraded) {
                  tokenToUse = upgraded;
                  workingToken = upgraded;
                } else {
                  if (ob.pendingRetry) failedPending++;
                  continue;
                }
              }

              const sendTarbiyahPost = (tok: string) =>
                fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/tarbiyah`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    sessionToken: tok,
                    studentId: ob.studentId,
                    cycleId: matchedCycle.id || ob.cycleId,
                    cadenceFilter: ob.cadenceFilter,
                    ...(ob.targetPeriodKey ? { targetPeriodKey: ob.targetPeriodKey } : {}),
                    ...(ob.patchId ? { patchId: ob.patchId } : {}),
                    parentName: ob.parentName,
                    parentScores: ob.parentScores,
                    bonusCheckedMap: ob.bonusCheckedMap,
                    declarationAccepted: ob.declarationAccepted,
                  }),
                });

              let res = await sendTarbiyahPost(tokenToUse);
              if (res.status === 401) {
                const reAuthToken = await tryUpgradeFsSessionToServer(child.student.id, true);
                if (reAuthToken) {
                  workingToken = reAuthToken;
                  res = await sendTarbiyahPost(reAuthToken);
                }
              }

              if (res.status >= 400 && res.status < 500) {
                removeParentTarbiyahOutbox(effectiveInstKey, child.student.id, ob.cycleId, ob.cadenceFilter, ob.targetPeriodKey);
                setPendingOutboxNonce((n) => n + 1);
                continue;
              }
              if (res.ok) {
                const json = await res.json();
                if (json.success && json.record) {
                  applySavedTarbiyahRecordToState(child, matchedCycle.id || ob.cycleId, json.record);
                  saveParentTarbiyahOutbox(effectiveInstKey, {
                    ...ob,
                    submittedAt: json.record.parentEvaluatedAt || ob.submittedAt,
                    pendingRetry: false,
                  });
                  setPendingOutboxNonce((n) => n + 1);
                  restoredAny = true;
                } else if (ob.pendingRetry) {
                  failedPending++;
                }
              } else if (ob.pendingRetry) {
                failedPending++;
              }
            } catch {
              if (ob.pendingRetry) failedPending++;
            } finally {
              outboxReplayInFlightRef.current.delete(replayKey);
            }
          }
        }

        if (restoredAny) {
          showToast("തർബിയ്യത്ത് വിവരങ്ങൾ സർവറിലേക്ക് സുരക്ഷിതമായി സിങ്ക് ചെയ്തു!", "success");
        } else if (showManualFeedback && attemptedPending > 0 && failedPending > 0) {
          showToast("സർവറുമായി ബന്ധപ്പെടാനായില്ല — ഇന്റർനെറ്റ് പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.", "error");
        }
      } finally {
        if (showManualFeedback) setManualSyncBusy(false);
      }
    };

    syncOutboxRef.current = replayOutbox;
    void replayOutbox(false);
    const onOnline = () => {
      void replayOutbox(false);
    };
    window.addEventListener("online", onOnline);
    return () => {
      syncOutboxRef.current = null;
      window.removeEventListener("online", onOnline);
    };
  }, [
    dataSourceMode,
    effectiveInstKey,
    sessionToken,
    linkedChildren,
    applySavedTarbiyahRecordToState,
    tryUpgradeFsSessionToServer,
    showToast,
  ]);

  const handleManualSyncPendingOutbox = useCallback(() => {
    if (syncOutboxRef.current) {
      void syncOutboxRef.current(true);
    }
  }, []);

  const handleConfirmSubmitTarbiyah = async (cadenceOverride?: TarbiyahCadenceBucketKey) => {
    if (!activeChild || !activeTarbiyahCycle) return;
    if (!tarDeclaration) {
      showToast("ദയവായി രക്ഷിതാവിന്റെ സാക്ഷ്യപ്പെടുത്തൽ ചെക്ക് ചെയ്യുക.", "error");
      return;
    }
    const submitCadence: TarbiyahCadenceBucketKey =
      typeof cadenceOverride === "string" ? cadenceOverride : pendingSubmitCadence || activeParentCadence;
    const isWindowLocked = activeTarbiyahCycle.isParentWindowOpen === false;
    const unlockedTargetPk = getActiveStudentUnlockTargetPk(
      activeTarbiyahCycle,
      activeChild.student.id,
      activeChild.student.classLevel
    );
    const effectiveTargetPeriodKey =
      activeTargetPeriodKeyOverride &&
      canEditTargetPeriod(
        activeTarbiyahCycle as Partial<TarbiyahCycle>,
        activeChild.student.classLevel,
        unlockedTargetPk,
        activeTargetPeriodKeyOverride
      ) &&
      doesPeriodKeyMatchBucket(submitCadence, activeTargetPeriodKeyOverride)
        ? activeTargetPeriodKeyOverride
        : undefined;

    if (
      activeTargetPeriodKeyOverride &&
      isTarbiyahPeriodPublishLocked(
        activeTarbiyahCycle as Partial<TarbiyahCycle>,
        activeChild.student.classLevel,
        activeTargetPeriodKeyOverride
      )
    ) {
      setConfirmTarSubmitOpen(false);
      setPendingSubmitCadence(null);
      showToast("🔒 സദർ റിസൾട്ട് പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്ത തീയതിയിൽ മാറ്റങ്ങൾ വരുത്താനാകില്ല.", "error");
      return;
    }

    const catQs = (activeTarbiyahCycle.questions || []).filter(
      (q) => isTarbiyahParentQuestion(q) && getQuestionCadenceBucket(q) === submitCadence
    );
    const catEval = evaluateParentCategorySubmitLock(
      activeTarbiyahCycle as Partial<TarbiyahCycle>,
      activeTarbiyahCycle.questions,
      activeTarbiyahCycle.record,
      activeChild.student.id,
      submitCadence,
      Date.now(),
      isWindowLocked,
      activeChild.student.classLevel
    );

    if (catEval.isCategoryLocked && !effectiveTargetPeriodKey) {
      setConfirmTarSubmitOpen(false);
      setPendingSubmitCadence(null);
      showToast(
        catEval.isCurrentPeriodPublishLocked
          ? "🔒 സദർ റിസൾട്ട് പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു."
          : `${getCadenceShortMl(submitCadence)} വിഭാഗം ഇതിനകം സമർപ്പിച്ച് ലോക്ക് ചെയ്തിരിക്കുന്നു.`,
        "error"
      );
      return;
    }

    const scopedScores: Record<string, number> = {};
    const scopedBonus: Record<string, boolean> = {};
    let catEarned = 0;
    let catMax = 0;
    catQs.forEach((q) => {
      const base = tarScores[q.id] ?? 0;
      const bMax = computeQuestionBonusMaxPoints(q);
      const bChecked = Boolean(tarBonusChecked[q.id]);
      scopedScores[q.id] = base;
      if (bChecked) scopedBonus[q.id] = true;
      catEarned += base + (bChecked && bMax > 0 ? bMax : 0);
      catMax += computeQuestionBaseMaxPoints(q) + bMax;
    });

    const receiptSummary = {
      labelMl: effectiveTargetPeriodKey
        ? `${getCadenceShortMl(submitCadence)} (${formatPeriodKeyMl(effectiveTargetPeriodKey, activeTarbiyahCycle as Partial<TarbiyahCycle>)})`
        : getCadenceShortMl(submitCadence),
      earned: catEarned,
      max: catMax,
    };

    setConfirmTarSubmitOpen(false);
    setPendingSubmitCadence(null);
    setTarSubmitting(true);
    const targetCycleId = activeTarbiyahCycle.id;
    const pName = tarParentName.trim() || activeChild.student.fatherName || "രക്ഷിതാവ്";
    const submittedAtIso = new Date().toISOString();
    const outboxKeyCycleId = targetCycleId || "default";
    const outboxPatchId = createClientPatchId("ptar");
    const outboxDraft: ParentTarbiyahOutboxItem = {
      cycleId: outboxKeyCycleId,
      studentId: activeChild.student.id,
      cadenceFilter: submitCadence,
      ...(effectiveTargetPeriodKey ? { targetPeriodKey: effectiveTargetPeriodKey } : {}),
      patchId: outboxPatchId,
      parentName: pName,
      parentScores: scopedScores,
      bonusCheckedMap: scopedBonus,
      submittedAt: submittedAtIso,
      declarationAccepted: tarDeclaration,
      pendingRetry: true,
      totalParentPoints: catEarned,
      maxParentPoints: catMax,
    };

    const buildOptimisticMergedRec = (): StudentTarbiyahRecord =>
      mergeSidePeriodSubmission({
        questions: activeTarbiyahCycle.questions || [],
        existingRec: activeTarbiyahCycle.record,
        side: "parent",
        periodBaseScores: scopedScores,
        periodBonusChecked: scopedBonus,
        cadenceFilter: submitCadence,
        ...(effectiveTargetPeriodKey ? { targetPeriodKeyOverride: effectiveTargetPeriodKey } : {}),
        studentMeta: {
          studentId: activeChild.student.id,
          studentName: activeChild.student.name,
          classLevel: activeChild.student.classLevel,
          division: activeChild.student.division,
          rollNo: activeChild.student.rollNo != null ? String(activeChild.student.rollNo) : undefined,
          admissionNumber: activeChild.student.admissionNumber,
        },
        evaluatorName: pName,
        nowIso: submittedAtIso,
        cycle: activeTarbiyahCycle as Partial<TarbiyahCycle>,
        skippedDates: activeTarbiyahCycle.cadenceSchedules?.daily?.skippedDates,
        skippedWeeks: activeTarbiyahCycle.cadenceSchedules?.weekly?.skippedWeeks,
      });

    try {
      if (dataSourceMode === "demo") {
        const demoSave = saveDemoParentTarbiyahSubmission(
          activeChild.student.id,
          pName,
          scopedScores,
          targetCycleId,
          scopedBonus,
          submitCadence,
          effectiveTargetPeriodKey
        );
        if (!demoSave.success || !demoSave.record) {
          showToast(demoSave.error || "തർബിയ്യത്ത് സേവ് ചെയ്യാനായില്ല.", "error");
          return;
        }
        const mergedDemoRec = buildOptimisticMergedRec();
        applySavedTarbiyahRecordToState(activeChild, targetCycleId, mergedDemoRec);
        setActiveTargetPeriodKeyOverride("");
        lastTarSyncKeyRef.current = "";
        openReceiptForCycle(activeTarbiyahCycle, mergedDemoRec, receiptSummary, true);
        showToast(`${receiptSummary.labelMl} വിഭാഗം വിജയകരമായി സമർപ്പിച്ച് ലോക്ക് ചെയ്തു!`, "success");
        return;
      }
      if (dataSourceMode === "server" || dataSourceMode === "firestore") {
        saveParentTarbiyahOutbox(effectiveInstKey, outboxDraft);
        setPendingOutboxNonce((n) => n + 1);

        let tokenForSubmit = sessionToken;
        if (!tokenForSubmit || tokenForSubmit.startsWith("fs_") || tokenForSubmit.startsWith("local_")) {
          const upgraded = await tryUpgradeFsSessionToServer(activeChild.student.id);
          if (upgraded) {
            tokenForSubmit = upgraded;
          }
        }

        if (!tokenForSubmit || tokenForSubmit.startsWith("fs_") || tokenForSubmit.startsWith("local_")) {
          const optimisticRec = buildOptimisticMergedRec();
          applySavedTarbiyahRecordToState(activeChild, targetCycleId, optimisticRec);
          setActiveTargetPeriodKeyOverride("");
          lastTarSyncKeyRef.current = "";
          setIsTarbiyahFocusMode(false);
          showToast(
            "ഫോണിൽ സൂക്ഷിച്ചു — ക്ലൗഡ് സിങ്ക് ബാക്കിയാണ്. സർവർ ലഭ്യമാകുമ്പോൾ പച്ച ടിക്ക് (✓) ലഭിക്കും.",
            "info"
          );
          return;
        }

        const postTarbiyah = (tok: string) =>
          fetchWithWakeupRetry(`/api/parent-portal/${encodeURIComponent(effectiveInstKey)}/tarbiyah`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionToken: tok,
              studentId: activeChild.student.id,
              cycleId: targetCycleId,
              cadenceFilter: submitCadence,
              ...(effectiveTargetPeriodKey ? { targetPeriodKey: effectiveTargetPeriodKey } : {}),
              patchId: outboxPatchId,
              parentName: pName,
              parentScores: scopedScores,
              bonusCheckedMap: scopedBonus,
              declarationAccepted: tarDeclaration,
            }),
          });

        let res = await postTarbiyah(tokenForSubmit);
        if (res.status === 401) {
          const freshTok = await tryUpgradeFsSessionToServer(activeChild.student.id, true);
          if (freshTok) {
            res = await postTarbiyah(freshTok);
          }
        }

        let json: any = {};
        try {
          json = await res.json();
        } catch {}
        if (res.status >= 400 && res.status < 500) {
          removeParentTarbiyahOutbox(
            effectiveInstKey,
            activeChild.student.id,
            outboxKeyCycleId,
            submitCadence,
            effectiveTargetPeriodKey
          );
          setPendingOutboxNonce((n) => n + 1);
          showToast(json.error || "തർബിയ്യത്ത് സേവ് ചെയ്യാനായില്ല.", "error");
          return;
        }
        if (!res.ok || !json.success || !json.record) {
          const optimisticRec = buildOptimisticMergedRec();
          applySavedTarbiyahRecordToState(activeChild, targetCycleId, optimisticRec);
          setActiveTargetPeriodKeyOverride("");
          lastTarSyncKeyRef.current = "";
          setIsTarbiyahFocusMode(false);
          showToast(
            "ഫോണിൽ സൂക്ഷിച്ചു — സർവർ തിരക്കിലായതിനാൽ ക്ലൗഡ് സിങ്ക് ബാക്കിയാണ്.",
            "info"
          );
          return;
        }
        const savedRec = json.record as StudentTarbiyahRecord;
        saveParentTarbiyahOutbox(effectiveInstKey, {
          ...outboxDraft,
          submittedAt: savedRec.parentEvaluatedAt || submittedAtIso,
          pendingRetry: false,
        });
        setPendingOutboxNonce((n) => n + 1);
        applySavedTarbiyahRecordToState(activeChild, targetCycleId, savedRec);
        setActiveTargetPeriodKeyOverride("");
        lastTarSyncKeyRef.current = "";
        openReceiptForCycle(activeTarbiyahCycle, savedRec, receiptSummary, true);
        showToast(`സർവറിൽ സേവ് ആയി! ${receiptSummary.labelMl} വിഭാഗം സമർപ്പിച്ചു.`, "success");
      } else {
        // Local v2 store fallback
        const rawReg = localStorage.getItem(HUB_KEYS.MADRASA_REG_NO)?.trim();
        const rawName = localStorage.getItem(HUB_KEYS.MADRASA_NAME)?.trim();
        const primaryMadrasaKey = rawReg || rawName || defaultMadrasaId || "default";
        let storeKeyUsed = primaryMadrasaKey;
        let v2Store = loadTarbiyahV2Store(primaryMadrasaKey);
        if (v2Store.cycles.length === 0 && defaultMadrasaId && defaultMadrasaId !== primaryMadrasaKey) {
          const fallbackStore = loadTarbiyahV2Store(defaultMadrasaId);
          if (fallbackStore.cycles.length > 0) {
            v2Store = fallbackStore;
            storeKeyUsed = defaultMadrasaId;
          }
        }
        const cycleObj =
          (targetCycleId ? v2Store.cycles.find((c) => c.id === targetCycleId) : null) ||
          v2Store.cycles.find((c) => c.id === v2Store.activeCycleId) ||
          v2Store.cycles[v2Store.cycles.length - 1] ||
          null;
        if (!cycleObj) {
          showToast("തർബിയ്യത്ത് ടേം വിവരങ്ങൾ ലോക്കൽ സ്റ്റോറേജിൽ കണ്ടെത്താനായില്ല. പേജ് റീലോഡ് ചെയ്തു വീണ്ടും ശ്രമിക്കുക.", "error");
          return;
        }
        const cls = normalizeHubClass(activeChild.student.classLevel);
        if (cycleObj.isArchived || cycleObj.status === "draft" || !isClassApplicableToTarbiyahCycle(cycleObj, cls)) {
          showToast("ഈ തർബിയ്യത്ത് ടേം നിങ്ങളുടെ ക്ലാസ്സിന് ബാധകമല്ല അല്ലെങ്കിൽ ആർക്കൈവ് ചെയ്തിരിക്കുന്നു.", "error");
          return;
        }
        if (evaluateTarbiyahPortalVisibility(cycleObj).status !== "visible") {
          showToast("ഈ തർബിയ്യത്ത് ടേം നിലവിൽ രക്ഷിതാക്കളുടെ പോർട്ടലിൽ തുറന്നിട്ടില്ല.", "error");
          return;
        }
        const lockEval = evaluateParentEntryLockStatus(cycleObj, cls, activeChild.student.id);
        if (lockEval.isLocked && !effectiveTargetPeriodKey) {
          showToast("ഈ വിലയിരുത്തലിലെ രക്ഷിതാക്കളുടെ മാർക്ക് എൻട്രി സമയം അവസാനിച്ചു.", "error");
          return;
        }
        const prevRec = cycleObj.records?.[cls]?.[activeChild.student.id];
        const localCatEval = evaluateParentCategorySubmitLock(
          cycleObj,
          cycleObj.questions,
          prevRec,
          activeChild.student.id,
          submitCadence,
          Date.now(),
          lockEval.isLocked,
          cls
        );
        if (localCatEval.isCategoryLocked && !effectiveTargetPeriodKey) {
          showToast(`${getCadenceShortMl(submitCadence)} വിഭാഗത്തിലെ രേഖ ഇതിനകം സമർപ്പിച്ച് ലോക്ക് ചെയ്തിരിക്കുന്നു.`, "error");
          return;
        }
        const nextRec = mergeSidePeriodSubmission({
          questions: cycleObj.questions || [],
          existingRec: prevRec,
          side: "parent",
          periodBaseScores: scopedScores,
          periodBonusChecked: scopedBonus,
          cadenceFilter: submitCadence,
          ...(effectiveTargetPeriodKey ? { targetPeriodKeyOverride: effectiveTargetPeriodKey } : {}),
          studentMeta: {
            studentId: activeChild.student.id,
            studentName: activeChild.student.name,
            classLevel: cls,
            division: activeChild.student.division,
            rollNo: activeChild.student.rollNo != null ? String(activeChild.student.rollNo) : undefined,
            admissionNumber: activeChild.student.admissionNumber,
          },
          evaluatorName: pName,
          nowIso: submittedAtIso,
          cycle: cycleObj,
          skippedDates: cycleObj.cadenceSchedules?.daily?.skippedDates,
          skippedWeeks: cycleObj.cadenceSchedules?.weekly?.skippedWeeks,
        });
        const updatedCycle: TarbiyahCycle = {
          ...cycleObj,
          records: {
            ...(cycleObj.records || {}),
            [cls]: {
              ...(cycleObj.records?.[cls] || {}),
              [activeChild.student.id]: nextRec,
            },
          },
          updatedAt: submittedAtIso,
        };
        saveTarbiyahV2StoreLocally(storeKeyUsed, {
          ...v2Store,
          cycles: v2Store.cycles.map((c) => (c.id === updatedCycle.id ? updatedCycle : c)),
          updatedAt: submittedAtIso,
        });
        dispatchHubSyncEvent("parent_portal", "tarbiyah_updated");
        applySavedTarbiyahRecordToState(activeChild, targetCycleId, nextRec);
        setActiveTargetPeriodKeyOverride("");
        lastTarSyncKeyRef.current = "";
        openReceiptForCycle(activeTarbiyahCycle, nextRec, receiptSummary, true);
        showToast(`ജസാക്കല്ലാഹു ഖൈർ! ${receiptSummary.labelMl} വിഭാഗം സമർപ്പിച്ച് ലോക്ക് ചെയ്തു.`, "success");
      }
    } catch {
      if ((dataSourceMode === "server" || dataSourceMode === "firestore") && activeChild && activeTarbiyahCycle) {
        saveParentTarbiyahOutbox(effectiveInstKey, outboxDraft);
        setPendingOutboxNonce((n) => n + 1);
        const optimisticRec = buildOptimisticMergedRec();
        applySavedTarbiyahRecordToState(activeChild, targetCycleId, optimisticRec);
        setActiveTargetPeriodKeyOverride("");
        lastTarSyncKeyRef.current = "";
        setIsTarbiyahFocusMode(false);
        showToast(
          "ഇന്റർനെറ്റ് തടസ്സം — വിവരങ്ങൾ ഫോണിൽ സൂക്ഷിച്ചു, ക്ലൗഡ് സിങ്ക് ബാക്കിയാണ്.",
          "info"
        );
      } else {
        showToast("സബ്മിറ്റ് ചെയ്തപ്പോൾ തടസ്സമുണ്ടായി.", "error");
      }
    } finally {
      setTarSubmitting(false);
    }
  };

  // Compute Meelad Team Leaderboard from activeChild.meelad
  const meeladTeamStandings = useMemo(() => {
    const md = activeChild?.meelad;
    if (!md || !Array.isArray(md.teams)) return [];
    const ps = md.pointSettings;
    const scoreMap: Record<string, { team: any; points: number; gold: number; silver: number; bronze: number }> = {};
    md.teams.forEach((t: any) => {
      scoreMap[t.id] = { team: t, points: 0, gold: 0, silver: 0, bronze: 0 };
    });

    (md.allProgramsSummary || []).forEach((p: any) => {
      const isPub = p.isPublished === true || p.status === "Published";
      if (!isPub) return;
      (p.participants || []).forEach((pt: any) => {
        const entry = scoreMap[pt.teamId];
        if (!entry) return;
        const pts =
          typeof pt.points === "number" && pt.points > 0
            ? pt.points
            : computeRankPointsFallback(pt.rank, p.isGroupItem, ps) +
              computeGradePointsFallback(pt.grade, ps);
        entry.points += pts;
        if (pt.rank === 1) entry.gold += 1;
        else if (pt.rank === 2) entry.silver += 1;
        else if (pt.rank === 3) entry.bronze += 1;
      });
    });
    return Object.values(scoreMap).sort((a, b) => b.points - a.points);
  }, [activeChild]);

  const handleBack = onBackToApp;

  const cleanOfficePhone = (madrasaMeta.madrasaWhatsapp || "").replace(/\D/g, "");
  const formattedOfficeWa = cleanOfficePhone.length === 10 ? `91${cleanOfficePhone}` : cleanOfficePhone;

  // =========================================================================
  // RENDER: PRE-LOGIN SCREEN OR AUTHENTICATED 4-TAB PORTAL
  // =========================================================================
  return (
    <div
      onClick={(e) => {
        if (
          activeTab === "results" &&
          isActiveChildResultPassed &&
          !shouldSkipTapCelebration(e.target)
        ) {
          triggerCelebrationDebounced();
        }
      }}
      className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col"
    >
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 max-w-sm p-3.5 rounded-2xl shadow-xl border text-xs font-bold text-white flex items-center justify-between gap-2 ${
            toast.type === "error"
              ? "bg-rose-600 border-rose-500"
              : toast.type === "info"
              ? "bg-slate-800 border-slate-700"
              : "bg-emerald-600 border-emerald-500"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.type === "error" ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TOP BAR */}
      <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3.5 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {handleBack ? (
            <button
              type="button"
              onClick={handleBack}
              className="min-h-[44px] min-w-[44px] -ml-1 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="തിരികെ"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold font-display text-slate-900 truncate leading-tight">
              {madrasaMeta.madrasaName || "പാരന്റ് & സ്റ്റുഡന്റ് പോർട്ടൽ"}
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              {madrasaMeta.madrasaPlace ? `${madrasaMeta.madrasaPlace} · ` : ""}
              {madrasaMeta.madrasaRegNo ? `Reg ${madrasaMeta.madrasaRegNo} · ` : ""}
              {madrasaMeta.academicYear}
            </p>
          </div>
        </div>

        {activeChild ? (
          <div className="flex items-center gap-1.5 shrink-0">

            <button
              type="button"
              onClick={handleParentLogout}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              title="ലോഗ് ഔട്ട്"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">ലോഗ് ഔട്ട്</span>
            </button>
          </div>
        ) : (
          dataSourceMode !== "demo" &&
          dataSourceMode !== "local" && (
            <button
              type="button"
              onClick={() => setDirectoryRefreshNonce((n) => n + 1)}
              disabled={loadingDirectory}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-60"
              title="വിദ്യാർത്ഥികളുടെ ലിസ്റ്റ് പുതുക്കുക"
              aria-label="വിദ്യാർത്ഥികളുടെ ലിസ്റ്റ് പുതുക്കുക"
            >
              <RefreshCw className={`w-4 h-4 ${loadingDirectory ? "animate-spin text-emerald-600" : ""}`} />
            </button>
          )
        )}
      </header>

      {/* ========================= PRE-LOGIN SCREEN ========================= */}
      {!activeChild ? (
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-6 sm:py-10 space-y-5">
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 font-display leading-snug">
                  ഏകീകൃത പാരന്റ് & സ്റ്റുഡന്റ് പോർട്ടൽ
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  പരീക്ഷാ ഫലം, തർബിയ്യത്ത് മാർക്ക് എൻട്രി, മീലാദ് ഫെസ്റ്റ് പോയിന്റുകൾ, ഹാജർ & പരീക്ഷാ ടൈംടേബിൾ — എല്ലാം ഒറ്റ ലോഗിനിൽ കാണാം.
                </p>
              </div>
            </div>

            {/* 4 Module Preview Strip (Clean icon + text, NO pill clutter) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-[11px] font-bold text-slate-700">
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">പരീക്ഷാ ഫലം</span>
              </div>
              <div className="flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="truncate">തർബിയ്യത്ത്</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="truncate">മീലാദ് ഫെസ്റ്റ്</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CalendarCheck2 className="w-4 h-4 text-sky-600 shrink-0" />
                <span className="truncate">പരീക്ഷ & സീറ്റ്</span>
              </div>
            </div>
          </div>

          {/* Demo Showcase Strip & 1-Click Visual Preview (Guest Demo Mode Only) */}
          {!loadingDirectory && dataSourceMode === "demo" && (
            <div className="bg-emerald-50/90 border border-emerald-200 rounded-3xl p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>ഡെമോ മദ്റസ പ്രിവ്യൂ മോഡ്</span>
                </div>
                <p className="text-xs text-emerald-950/80 leading-relaxed">
                  താഴെയുള്ള ലോഗിൻ ഫോമിൽ ഡെമോ PIN സ്വയം നിറച്ചിട്ടുണ്ട് — ഒറ്റ ടാപ്പിൽ ലോഗിൻ ചെയ്യാം, അല്ലെങ്കിൽ നേരിട്ട് വിവിധ സാമ്പിൾ സാഹചര്യങ്ങൾ തുറന്നുനോക്കാം.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemoQuickLogin("demo-stu-1", "results")}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white text-left transition cursor-pointer flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">മുഹമ്മദ് മിഷാൽ + സഹോദരി</div>
                    <div className="text-[11px] text-emerald-100 tabular-nums truncate">
                      Class 1 & 3 · ഫലം, പ്രിന്റ്, സഹോദര സ്വിച്ച്
                    </div>
                  </div>
                  <Unlock className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoQuickLogin("demo-stu-2", "tarbiyah")}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white hover:bg-emerald-100/60 text-emerald-950 border border-emerald-300 text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">ഫാത്തിമ ഹിബ + സഹോദരൻ</div>
                    <div className="text-[11px] text-emerald-800 tabular-nums truncate">
                      Class 1 & 2 · തർബിയ്യത്ത് എൻട്രി (തുറന്നത്)
                    </div>
                  </div>
                  <HeartHandshake className="w-4 h-4 text-emerald-700 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoQuickLogin("demo-stu-4", "results")}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white hover:bg-amber-50 text-amber-950 border border-amber-300 text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">മറിയം സഫ സി.പി · Withheld</div>
                    <div className="text-[11px] text-amber-800 tabular-nums truncate">
                      Class 1 · ഫീസ് കുടിശ്ശിക വിത്ത്ഹെൽഡ് നില
                    </div>
                  </div>
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoQuickLogin("demo-stu-8", "tarbiyah")}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">ആഇഷ ഫിദ · ലോക്കായ തർബിയ്യത്ത്</div>
                    <div className="text-[11px] text-slate-600 tabular-nums truncate">
                      Class 2 · കാലാവധി കഴിഞ്ഞ ഓട്ടോ-ലോക്ക്
                    </div>
                  </div>
                  <Lock className="w-4 h-4 text-slate-700 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoQuickLogin("demo-stu-3", "meelad")}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white hover:bg-amber-50/70 text-slate-900 border border-slate-300 text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">അഹമ്മദ് ഷഹാൻ · മീലാദ് ഫെസ്റ്റ്</div>
                    <div className="text-[11px] text-slate-600 tabular-nums truncate">
                      Class 1 · പ്രോഗ്രാമുകൾ, ഗ്രേഡ്, ടീം പോയിന്റ്
                    </div>
                  </div>
                  <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoQuickLogin("demo-stu-5", "exam_seat")}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white hover:bg-sky-50 text-slate-900 border border-slate-300 text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">മുഹമ്മദ് റയ്യാൻ · പരീക്ഷ & സീറ്റ്</div>
                    <div className="text-[11px] text-slate-600 tabular-nums truncate">
                      Class 1 B · ടൈംടേബിൾ, ഹാൾ സീറ്റ്, ഹാജർ
                    </div>
                  </div>
                  <CalendarCheck2 className="w-4 h-4 text-sky-600 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {loadingDirectory ? (
            <PortalLoadingSkeleton
              variant="parent"
              label={directoryLoadingStatus}
            />
          ) : sortedClassList.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
              <Users className="w-10 h-10 text-slate-400 mx-auto" />
              <h3 className="text-sm font-extrabold text-slate-900">
                വിദ്യാർത്ഥികളുടെ ഡാറ്റ ലഭ്യമല്ല
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                മദ്റസ സെൻട്രൽ ഹബ്ബിൽ നിന്നും വിവരങ്ങൾ ക്ലൗഡിലേക്ക് സിങ്ക് ചെയ്തതിന് ശേഷം ഈ പോർട്ടൽ തുറക്കുക.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleLoginSubmit}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">
                  രക്ഷിതാവിന്റെ ലോഗിൻ
                </h3>
                <p className="text-[11px] text-slate-500">
                  ക്ലാസ്സും കുട്ടിയുടെ പേരും തിരഞ്ഞെടുത്ത് PIN നൽകുക
                </p>
              </div>

              {/* 1. Class Dropdown */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  1. ക്ലാസ്സ് തിരഞ്ഞെടുക്കുക *
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setSelectedStudentId("");
                    setEnteredPin("");
                    setLoginError(null);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 text-sm font-bold outline-none"
                >
                  <option value="">-- ക്ലാസ്സ് തിരഞ്ഞെടുക്കുക --</option>
                  {sortedClassList.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Conditional Division Dropdown */}
              {selectedClass && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      2. ഡിവിഷൻ {availableDivisionsForSelectedClass.length > 1 ? "*" : ""}
                    </label>
                    {availableDivisionsForSelectedClass.length === 1 && (
                      <span className="text-[11px] font-bold text-emerald-700">
                        ഡിവിഷൻ {availableDivisionsForSelectedClass[0]} (ഓട്ടോ)
                      </span>
                    )}
                  </div>
                  {availableDivisionsForSelectedClass.length > 1 ? (
                    <select
                      value={selectedDivision}
                      onChange={(e) => {
                        setSelectedDivision(e.target.value);
                        setSelectedStudentId("");
                        setEnteredPin("");
                        setLoginError(null);
                      }}
                      className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 text-sm font-bold outline-none"
                    >
                      <option value="">-- ഡിവിഷൻ തിരഞ്ഞെടുക്കുക --</option>
                      {availableDivisionsForSelectedClass.map((div) => (
                        <option key={div} value={div}>
                          ഡിവിഷൻ {div}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              )}

              {/* 3. Student Dropdown */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  3. വിദ്യാർത്ഥിയുടെ പേര് തിരഞ്ഞെടുക്കുക * ({studentsInSelectedCohort.length})
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    setEnteredPin("");
                    setLoginError(null);
                  }}
                  disabled={
                    !selectedClass ||
                    (availableDivisionsForSelectedClass.length > 1 && !selectedDivision)
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 text-sm font-bold outline-none disabled:opacity-60"
                >
                  <option value="">-- കുട്ടിയുടെ പേര് തിരഞ്ഞെടുക്കുക --</option>
                  {studentsInSelectedCohort.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                      {st.rollNo ? ` (Roll ${st.rollNo})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Strict Security Input: Single Date Picker for DOB, Single Password/PIN box otherwise */}
              {effectiveStudentPinSource !== "open_access" && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    {effectiveStudentPinSource === "dob"
                      ? `4. കുട്ടിയുടെ ജനനത്തീയതി (${pinInputPrompt}) *`
                      : `4. സുരക്ഷാ PIN (${pinInputPrompt}) *`}
                  </label>
                  {effectiveStudentPinSource === "dob" ? (
                    <input
                      type="date"
                      required
                      value={toDobDateInputValue(enteredPin)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEnteredPin(val ? formatDobReadable(val) : "");
                        setLoginError(null);
                      }}
                      className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 text-sm font-mono font-bold text-center cursor-pointer outline-none tabular-nums"
                    />
                  ) : (
                    <div className="relative">
                      <input
                        type={showPinText ? "text" : "password"}
                        inputMode={
                          effectiveStudentPinSource === "aadhaar_last4" || effectiveStudentPinSource === "aadhaar_last6"
                            ? "numeric"
                            : "text"
                        }
                        value={enteredPin}
                        onChange={(e) => {
                          setEnteredPin(e.target.value);
                          setLoginError(null);
                        }}
                        placeholder={hasStudentCustomPin ? "റീസെറ്റ് ചെയ്ത പുതിയ PIN നൽകുക..." : "PIN / പാസ്‌വേഡ് നൽകുക..."}
                        className="w-full min-h-[46px] pl-3.5 pr-12 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 text-sm font-mono font-bold tracking-wider outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPinText((p) => !p)}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                        aria-label={showPinText ? "PIN മറയ്ക്കുക" : "PIN കാണിക്കുക"}
                      >
                        {showPinText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  )}

                  {/* Demo Pre-filled Hint + Self-Reset PIN Link */}
                  {selectedStudentId && (() => {
                    const demoStuObj = dataSourceMode === "demo"
                      ? buildDemoParentDirectory().students.find((s) => s.id === selectedStudentId)
                      : null;
                    const demoStrictPin = demoStuObj ? deriveStudentPin(demoStuObj, effectiveStudentPinSource) : "15/05/2018";
                    const isAlreadyPrefilled = enteredPin.trim() === demoStrictPin;
                    return (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1">
                      {dataSourceMode === "demo" ? (
                        <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2 w-full flex-1">
                          <span className="font-semibold">
                            ഡെമോ PIN സ്വയം നിറച്ചിട്ടുണ്ട്:{" "}
                            <strong className="font-mono bg-white px-1.5 py-0.5 rounded border tabular-nums">
                              {demoStrictPin || "15/05/2018"}
                            </strong>
                            {" · "}ഒറ്റ ടാപ്പിൽ പ്രവേശിക്കാം
                          </span>
                          {demoStrictPin && !isAlreadyPrefilled && (
                            <button
                              type="button"
                              onClick={() => {
                                setEnteredPin(demoStrictPin);
                                setLoginError(null);
                              }}
                              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs cursor-pointer shrink-0"
                            >
                              വീണ്ടും നിറയ്ക്കുക
                            </button>
                          )}
                        </div>
                      ) : <div />}
                      <button
                        type="button"
                        onClick={() => openResetPinModal(selectedStudentId)}
                        className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>PIN മറന്നുപോയോ? (Reset)</span>
                      </button>
                    </div>
                    );
                  })()}
                </div>
              )}

              {loginError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className={`w-full min-h-[50px] bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold rounded-2xl text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-75 ${isLoggingIn ? "btn-saving-active" : ""}`}
              >
                <SavingButtonContent
                  isSaving={isLoggingIn}
                  savingLabel={loginStatusText}
                  idleLabel="പോർട്ടലിൽ പ്രവേശിക്കുക"
                  icon={<Unlock className="w-4 h-4 shrink-0" />}
                />
              </button>
            </form>
          )}
        </main>
      ) : (
        /* ========================= AUTHENTICATED 4-TAB PORTAL ========================= */
        <>
          {dataSourceMode === "demo" && (
            <div className="no-print bg-emerald-50 border-b border-emerald-200 px-3.5 sm:px-6 py-2">
              <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>ഡെമോ മദ്റസ പ്രിവ്യൂ — മാതൃകാ വിദ്യാർത്ഥി വിവരങ്ങൾ</span>
                </span>
                <select
                  aria-label="ഡെമോ സാമ്പിൾ തിരഞ്ഞെടുക്കുക"
                  value={`${activeChild.student.id}:${activeTab}`}
                  onChange={(e) => {
                    const [sid, tab] = e.target.value.split(":");
                    if (sid) handleDemoQuickLogin(sid, (tab || "home") as ParentPortalTab);
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-emerald-300 bg-white text-emerald-900 text-xs font-bold outline-none cursor-pointer"
                >
                  <option value={`${activeChild.student.id}:${activeTab}`}>
                    സാമ്പിൾ മാറ്റുക ({activeChild.student.name})
                  </option>
                  <option value="demo-stu-1:results">മുഹമ്മദ് മിഷാൽ · ഫലം & സഹോദര സ്വിച്ച്</option>
                  <option value="demo-stu-2:tarbiyah">ഫാത്തിമ ഹിബ · തർബിയ്യത്ത് എൻട്രി (തുറന്നത്)</option>
                  <option value="demo-stu-4:results">മറിയം സഫ · ഫീസ് വിത്ത്ഹെൽഡ്</option>
                  <option value="demo-stu-8:tarbiyah">ആഇഷ ഫിദ · ലോക്കായ തർബിയ്യത്ത്</option>
                  <option value="demo-stu-3:meelad">അഹമ്മദ് ഷഹാൻ · മീലാദ് ഫെസ്റ്റ്</option>
                  <option value="demo-stu-5:exam_seat">മുഹമ്മദ് റയ്യാൻ · പരീക്ഷ & സീറ്റ്</option>
                </select>
              </div>
            </div>
          )}

          {/* Multi-Child Profile Strip & Desktop Tabs */}
          <div className="no-print bg-white border-b border-slate-200 px-3.5 sm:px-6 py-3">
            <div className="max-w-5xl mx-auto space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                    {activeChild.student.name}
                  </h2>
                  <p className="text-xs text-slate-500 truncate tabular-nums">
                    {activeChild.student.classLevel} · ഡിവിഷൻ {activeChild.student.division}
                    {activeChild.student.rollNo ? ` · Roll ${activeChild.student.rollNo}` : ""}
                    {activeChild.student.fatherName ? ` · രക്ഷിതാവ്: ${activeChild.student.fatherName}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Sibling Switcher Chips (Only when 2+ children verified) */}
                  {Object.keys(linkedChildren).length > 1 &&
                    (Object.values(linkedChildren) as ScopedStudentPayload[]).map((child, idx) => {
                      const isCur = child.student.id === activeChild.student.id;
                      return (
                        <div
                          key={child.student.id}
                          style={{ "--stagger-i": idx } as React.CSSProperties}
                          className={`inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl text-xs font-bold border transition animate-stagger-item interactive-card ${
                            isCur
                              ? "bg-emerald-600 border-emerald-600 text-white shadow-2xs"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveChildId(child.student.id)}
                            className="flex items-center gap-1 cursor-pointer py-1 whitespace-nowrap"
                          >
                            <span>{child.student.name} ({child.student.classLevel.replace("Class ", "C")})</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLinkedChildren((prev) => {
                                const next = { ...prev };
                                delete next[child.student.id];
                                return next;
                              });
                              if (activeChildId === child.student.id) {
                                const remaining = Object.keys(linkedChildren).filter((id) => id !== child.student.id);
                                if (remaining.length > 0) setActiveChildId(remaining[0]);
                              }
                              showToast(`${child.student.name} - ലിങ്ക് ഒഴിവാക്കി`, "info");
                            }}
                            className={`p-1.5 rounded-lg hover:bg-black/10 transition cursor-pointer ${isCur ? "text-emerald-100" : "text-slate-500 hover:text-rose-600"}`}
                            title="സഹോദരനെ ഒഴിവാക്കുക (Unlink Sibling)"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}

                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition ${
                      activeTab === "profile"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                    }`}
                  >
                    <User className={`w-3.5 h-3.5 shrink-0 ${activeTab === "profile" ? "text-white" : "text-indigo-600"}`} />
                    <span>പ്രൊഫൈൽ</span>
                  </button>
                </div>
              </div>

              {/* Desktop Nav Bar */}
              <nav
                aria-label="പാരന്റ് പോർട്ടൽ പേജുകൾ"
                className="hidden md:grid gap-2 p-1 rounded-2xl bg-slate-100"
                style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}
              >
                {navTabs.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`min-h-[44px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                        active ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <main className="flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8 space-y-5">
            {/* ==================== HOME / PRIORITY ACTION DASHBOARD ==================== */}
            {activeTab === "home" && (() => {
              const att = activeChild.attendanceAndSchedule;
              const meeladInfo = activeChild.meelad;
              const publishedMeeladItems = (meeladInfo?.myPrograms || []).filter(
                (p: any) => p.isPublished === true || p.status === "Published"
              );
              const nowHomeMs = Date.now();
              const evaluatedCycles = visibleTarbiyahCyclesList.map((cycle) => {
                const lockEval = evaluateParentEntryLockStatus(
                  {
                    isParentWindowOpen: cycle.isParentWindowOpen,
                    parentDeadline: cycle.parentDeadline,
                    classParentOverrides: cycle.classParentOverrides,
                    unlockedParentStudentIds: cycle.unlockedParentStudentIds,
                  },
                  activeChild.student.classLevel,
                  activeChild.student.id
                );
                const visEvalStatus =
                  cycle.portalVisibilityStatus || evaluateTarbiyahPortalVisibility(cycle).status;
                const effectiveHomeCycle = {
                  ...cycle,
                  isParentWindowOpen:
                    visEvalStatus === "visible" &&
                    cycle.isParentWindowOpen !== false &&
                    !lockEval.isLocked,
                };
                const unlockedTargetPk = getActiveStudentUnlockTargetPk(
                  cycle,
                  activeChild.student.id,
                  activeChild.student.classLevel
                );
                return {
                  cycle,
                  lockEval,
                  visEvalStatus,
                  unlockedTargetPk,
                  evalInfo: computeTarbiyahHomePrioritySummary(
                    effectiveHomeCycle as Partial<TarbiyahCycle>,
                    cycle.record,
                    activeChild.student.id,
                    nowHomeMs
                  ),
                };
              });
              const openTarCards = evaluatedCycles.filter((item) => item.evalInfo.isOpenNow);
              const upcomingTarCards: Array<{ cycle: TarbiyahCyclePayload; slot: TarbiyahUpcomingSlotInfo }> = [];
              evaluatedCycles.forEach(({ cycle, evalInfo }) => {
                evalInfo.upcomingSlots.forEach((slot) => {
                  upcomingTarCards.push({ cycle, slot });
                });
              });
              upcomingTarCards.sort(
                (a, b) => Date.parse(a.slot.targetIso) - Date.parse(b.slot.targetIso)
              );

              const openCycleIds = new Set(openTarCards.map((item) => item.cycle.id));
              const upcomingCycleIds = new Set(upcomingTarCards.map((item) => item.cycle.id));
              const pastUnlockCycles = evaluatedCycles.filter((item) => {
                if (!item.unlockedTargetPk) return false;
                if (!item.evalInfo.isOpenNow) return true;
                const b = resolvePeriodKeyBucket(item.unlockedTargetPk);
                if (!b) return false;
                const activeTodayPk = resolveActivePeriodKeyForQuestion(
                  item.cycle as Partial<TarbiyahCycle>,
                  b,
                  "parent",
                  nowHomeMs
                );
                return activeTodayPk !== item.unlockedTargetPk;
              });
              const pastUnlockIds = new Set(pastUnlockCycles.map((item) => item.cycle.id));
              const otherStatusTarCycles = evaluatedCycles.filter(
                (item) =>
                  !openCycleIds.has(item.cycle.id) &&
                  !upcomingCycleIds.has(item.cycle.id) &&
                  !pastUnlockIds.has(item.cycle.id)
              );

              const publishedTarCycle = visibleTarbiyahCyclesList.find((c) => c.isPublishedBySadar === true);
              const latestResultTermSnap = activeResultSnapshot;
              const isResultWithheld = latestResultTermSnap?.entry?.status === "withheld";
              const isSeatingPub = Boolean(att.seatingPublished);
              const isTimetablePub = Boolean(att.timetablePublished);
              const isDailyShuffle = att.seatingMode === "daily_shuffle";

              const examSettingsObj = activeChild.examResult.settings;
              const scheduledPublishTarget =
                examSettingsObj?.scheduleEnabled &&
                examSettingsObj?.scheduledPublishTime &&
                !isDeadlineExpired(examSettingsObj.scheduledPublishTime)
                  ? examSettingsObj.scheduledPublishTime
                  : undefined;

              const hasAnyPriorityAction =
                visibleTarbiyahCyclesList.length > 0 ||
                openTarCards.length > 0 ||
                upcomingTarCards.length > 0 ||
                pastUnlockCycles.length > 0 ||
                publishedResultTerms.length > 0 ||
                Boolean(scheduledPublishTarget) ||
                Boolean(publishedTarCycle) ||
                isSeatingPub ||
                isTimetablePub ||
                publishedMeeladItems.length > 0;

              return (
                <div className="space-y-4">
                  {/* Pending Cloud Sync Warning Banner (Never show Green Tick until server confirms) */}
                  {pendingOutboxForActiveChild.length > 0 && (
                    <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="text-xs sm:text-sm font-extrabold text-amber-950">
                            ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി
                          </h4>
                          <p className="text-[11px] font-medium text-amber-900/90 leading-relaxed">
                            നിങ്ങളുടെ തർബിയ്യത്ത് രേഖ സർവറിലേക്ക് അയച്ചാലേ പച്ച ടിക്ക് (✓) ലഭിക്കൂ. ഉസ്താദിനും സദറിനും കാണാൻ താഴെ സിങ്ക് ചെയ്യുക.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={manualSyncBusy}
                        onClick={handleManualSyncPendingOutbox}
                        className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap shadow-2xs"
                      >
                        <RefreshCw className={`w-4 h-4 ${manualSyncBusy ? "animate-spin" : ""}`} />
                        <span>{manualSyncBusy ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}</span>
                      </button>
                    </div>
                  )}

                  {/* TOP SECTION: ACTION-FIRST PENDING TASKS, ALERTS & LIVE COUNTDOWNS */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>ഇപ്പോൾ ചെയ്യേണ്ടവ & പ്രധാന അറിയിപ്പുകൾ</span>
                      </h3>
                    </div>

                    {!hasAnyPriorityAction ? (
                      <div className="bg-white border border-slate-200 rounded-3xl p-6 text-center space-y-2 shadow-2xs">
                        <ShieldCheck className="w-9 h-9 text-emerald-600 mx-auto" />
                        <h4 className="text-sm font-extrabold text-slate-900">ഇപ്പോൾ പെൻഡിംഗ് ടാസ്കുകളൊന്നുമില്ല</h4>
                        <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                          തർബിയ്യത്ത് ക്ഷണമോ, പരീക്ഷാ സീറ്റിംഗോ, ഫലപ്രഖ്യാപനമോ മദ്റസയിൽ നിന്ന് പ്രസിദ്ധീകരിക്കുമ്പോൾ ഇവിടെ പ്രധാന കാർഡായി കാണാവുന്നതാണ്.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3.5">
                        {/* HIGHEST PRIORITY: ALL CURRENTLY OPEN TARBIYAH TASKS FIRST */}
                        {openTarCards.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {openTarCards.map(({ cycle: openTarCycle, evalInfo }) => {
                              const openDeadline = openTarCycle.parentDeadline || openTarCycle.rawParentDeadline;
                              const primaryCad = evalInfo.openCadences[0] || "daily";
                              const urgentCd = resolveParentCadenceUrgentCountdown(
                                openTarCycle,
                                primaryCad,
                                openTarCycle.questions || [],
                                null,
                                openDeadline
                              );
                              const openCadLabels = evalInfo.openCadences.map(getCadenceShortMl).join(" · ");
                              return (
                                <div
                                  key={`open-tar-${openTarCycle.id || openTarCycle.cycleNumber}`}
                                  className="bg-emerald-50/90 border-2 border-emerald-400 rounded-2xl p-5 space-y-3 shadow-sm"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                        <HeartHandshake className="w-5 h-5" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
                                          ഇപ്പോൾ തുറന്നത് · മുൻഗണന{openCadLabels ? ` · ${openCadLabels}` : ""}
                                        </div>
                                        <h4 className="font-extrabold text-xs sm:text-sm text-emerald-950 truncate">
                                          {evalInfo.hasUnlockedEdit
                                            ? "തർബിയ്യത്ത് തിരുത്താൻ തുറന്നിരിക്കുന്നു"
                                            : evalInfo.openPendingCount > 0
                                            ? `ഇപ്പോൾ ചെയ്യേണ്ടത്: ${evalInfo.openPendingCount} ചോദ്യങ്ങൾ`
                                            : "തർബിയ്യത്ത് രേഖപ്പെടുത്താൻ തുറന്നിരിക്കുന്നു"}
                                        </h4>
                                        <p className="text-[11px] font-bold text-emerald-800 truncate">
                                          {openTarCycle.title || `${openTarCycle.cycleNumber || 1}-ാം ഘട്ടം`}
                                          {urgentCd.windowInfoMl ? ` · ${urgentCd.windowInfoMl}` : ""}
                                        </p>
                                      </div>
                                    </div>
                                  </div>

                                  {urgentCd.targetIso && (
                                    <LiveCountdownTimer
                                      refreshNonce={timerRefreshTick}
                                      target={urgentCd.targetIso}
                                      label={urgentCd.labelMl}
                                      variant="cards"
                                      tone="emerald"
                                      expiredLabel="സമയം അവസാനിച്ചു — പുതിയ നില അറിയാൻ റീഫ്രഷ് ചെയ്യുക"
                                      refreshLabel="ഇപ്പോൾ റീഫ്രഷ് ചെയ്യുക"
                                      onRefresh={refreshParentPortalData}
                                    />
                                  )}

                                  <p className="text-xs text-emerald-900/90 leading-relaxed">
                                    {activeChild.student.name}-ന്റെ വീട്ടിലെ ദൈനംദിന സ്വഭാവവും ഇബാദത്തുകളും ഇപ്പോൾ തന്നെ രേഖപ്പെടുത്തി സമർപ്പിക്കുക.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveTargetPeriodKeyOverride("");
                                      if (openTarCycle.id) setSelectedTarbiyahCycleId(openTarCycle.id);
                                      if (evalInfo.openCadences[0]) {
                                        setActiveParentCadenceTab(evalInfo.openCadences[0]);
                                      }
                                      setActiveTab("tarbiyah");
                                      setIsTarbiyahFocusMode(true);
                                    }}
                                    className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                                  >
                                    <HeartHandshake className="w-4 h-4" />
                                    <span>ഇപ്പോൾ രേഖപ്പെടുത്തുക</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* UNLOCKED PAST-DAY TARBIYAH RESUBMIT CARDS */}
                        {pastUnlockCycles.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {pastUnlockCycles.map(({ cycle: pastCycle, unlockedTargetPk }) => {
                              const targetLabel = formatPeriodKeyMl(unlockedTargetPk, pastCycle as Partial<TarbiyahCycle>);
                              return (
                                <div
                                  key={`past-unlock-${pastCycle.id || pastCycle.cycleNumber}-${unlockedTargetPk}`}
                                  className="bg-emerald-50/90 border-2 border-emerald-400 rounded-2xl p-5 space-y-3 shadow-sm"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                      <Unlock className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
                                        പ്രത്യേക അനുമതി · തിരുത്തൽ
                                      </div>
                                      <h4 className="font-extrabold text-xs sm:text-sm text-emerald-950 truncate">
                                        കഴിഞ്ഞ ദിവസത്തെ തിരുത്തൽ തുറന്നിരിക്കുന്നു
                                      </h4>
                                      <p className="text-[11px] font-bold text-emerald-800 truncate">
                                        {pastCycle.title || `${pastCycle.cycleNumber || 1}-ാം ഘട്ടം`} · {targetLabel}
                                      </p>
                                    </div>
                                  </div>
                                  <p className="text-xs text-emerald-900/90 leading-relaxed">
                                    {activeChild.student.name}-ന്റെ {targetLabel} തർബിയ്യത്ത് രേഖ ഇപ്പോൾ തിരുത്തി സമർപ്പിക്കാവുന്നതാണ്.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => openPastPeriodEditForCycle(pastCycle, unlockedTargetPk)}
                                    className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                                  >
                                    <Unlock className="w-4 h-4" />
                                    <span>ഇപ്പോൾ തിരുത്തുക</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* SECONDARY GRID: UPCOMING TARBIYAH TIME SLOTS + ACTIVE TARBIYAH STATUS + RESULTS / SEATING */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {/* Priority Card A-2: Upcoming Tarbiyah / Next Time Slot Cards with Live Countdown & Return Prompt */}
                          {upcomingTarCards.map(({ cycle: upCycle, slot }) => (
                            <div
                              key={slot.key}
                              className="bg-amber-50/85 border border-amber-200 rounded-2xl p-5 space-y-3 shadow-2xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                                  <Clock className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                  <h4 className="font-extrabold text-xs sm:text-sm text-amber-950 truncate">
                                    {slot.titleMl}
                                  </h4>
                                  <p className="text-[11px] font-bold text-amber-800 truncate">
                                    {upCycle.title || `${upCycle.cycleNumber || 1}-ാം ഘട്ടം`} · {slot.subtitleMl}
                                  </p>
                                  <p className="text-[11px] font-semibold text-amber-700 truncate">
                                    തുറക്കുന്ന സമയം: {formatDeadlineDisplayMl(slot.targetIso)}
                                  </p>
                                </div>
                              </div>

                              <LiveCountdownTimer
                                refreshNonce={timerRefreshTick}
                                target={slot.targetIso}
                                label="അടുത്ത സ്ലോട്ട് തുറക്കാൻ ബാക്കി സമയം"
                                variant="cards"
                                tone="amber"
                                expiredLabel="സ്ലോട്ട് സമയം എത്തി — എൻട്രി ചെയ്യാൻ റീഫ്രഷ് ചെയ്യുക"
                                refreshLabel="റീഫ്രഷ് ചെയ്ത് തുറക്കുക"
                                onRefresh={refreshParentPortalData}
                              />

                              <p className="text-xs font-semibold text-amber-950/90 leading-relaxed bg-white/70 border border-amber-200/80 rounded-xl p-2.5">
                                {slot.instructionMl}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTargetPeriodKeyOverride("");
                                  if (upCycle.id) setSelectedTarbiyahCycleId(upCycle.id);
                                  if (slot.cadence !== "cycle") {
                                    setActiveParentCadenceTab(coerceToBucketKey(slot.cadence));
                                  }
                                  setActiveTab("tarbiyah");
                                }}
                                className="w-full min-h-[44px] px-4 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                              >
                                <Clock className="w-4 h-4" />
                                <span>സമയക്രമം കാണുക</span>
                              </button>
                            </div>
                          ))}

                          {/* Priority Card A-3: Active Tarbiyah Status Cards for cycles without an open/upcoming slot card */}
                          {otherStatusTarCycles.map(({ cycle: stCycle, lockEval, visEvalStatus }) => {
                            const isUpcomingCycle = visEvalStatus === "upcoming";
                            const isDoneToday = Boolean(stCycle.isPostSubmitLocked || stCycle.record?.parentVerified);
                            const isLockedCycle = Boolean(lockEval.isLocked || stCycle.isParentWindowOpen === false);
                            const statusHeadline = isUpcomingCycle
                              ? "തർബിയ്യത്ത് ഉടൻ തുറക്കും"
                              : isDoneToday
                              ? "ഇന്നത്തെ / ഈ ഘട്ടത്തിലെ എൻട്രി പൂർത്തിയായി ✓"
                              : isLockedCycle
                              ? "തർബിയ്യത്ത് സമയപരിധി അവസാനിച്ചു"
                              : "തർബിയ്യത്ത് വിവരങ്ങൾ";
                            const statusSubtext = isUpcomingCycle && stCycle.portalVisibility?.visibleFrom
                              ? `തുറക്കുന്ന സമയം: ${formatDeadlineDisplayMl(stCycle.portalVisibility.visibleFrom)}`
                              : isDoneToday
                              ? `${activeChild.student.name}-ന്റെ ഇതുവരെയുള്ള രേഖകൾ ക്ലൗഡിൽ സുരക്ഷിതമാണ്.`
                              : isLockedCycle
                              ? "അടുത്ത സ്ലോട്ട് തുറക്കുമ്പോൾ അല്ലെങ്കിൽ ഉസ്താദ് അൺലോക്ക് ചെയ്യുമ്പോൾ ഇവിടെ കാണാം."
                              : "വിശദാംശങ്ങളും കലണ്ടറും കാണാൻ താഴെ തുറക്കുക.";
                            return (
                              <div
                                key={`status-tar-${stCycle.id || stCycle.cycleNumber}`}
                                className={`rounded-2xl p-5 space-y-3 shadow-2xs border ${
                                  isDoneToday && !isUpcomingCycle
                                    ? "bg-emerald-50/75 border-emerald-200"
                                    : "bg-white border-slate-200"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
                                      isDoneToday && !isUpcomingCycle
                                        ? "bg-emerald-600"
                                        : isUpcomingCycle
                                        ? "bg-amber-600"
                                        : "bg-slate-700"
                                    }`}
                                  >
                                    {isDoneToday && !isUpcomingCycle ? (
                                      <CheckCircle2 className="w-5 h-5" />
                                    ) : isUpcomingCycle ? (
                                      <Clock className="w-5 h-5" />
                                    ) : (
                                      <HeartHandshake className="w-5 h-5" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                                      {statusHeadline}
                                    </h4>
                                    <p className="text-[11px] font-bold text-slate-600 truncate">
                                      {stCycle.title || `${stCycle.cycleNumber || 1}-ാം ഘട്ടം`}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-700 leading-relaxed">{statusSubtext}</p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTargetPeriodKeyOverride("");
                                    if (stCycle.id) setSelectedTarbiyahCycleId(stCycle.id);
                                    setActiveTab("tarbiyah");
                                  }}
                                  className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                                >
                                  <HeartHandshake className="w-4 h-4" />
                                  <span>തർബിയ്യത്ത് തുറക്കുക</span>
                                </button>
                              </div>
                            );
                          })}

                        {/* Priority Card F: Upcoming Scheduled Exam Result Countdown */}
                        {scheduledPublishTarget && (
                          <div className="bg-indigo-50/85 border border-indigo-200 rounded-3xl p-5 space-y-3 shadow-2xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                <Clock className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-extrabold text-xs sm:text-sm text-indigo-950 truncate">
                                  {examSettingsObj?.countdownTitle || "പരീക്ഷാ ഫലപ്രഖ്യാപനം ഉടൻ"}
                                </h4>
                                <p className="text-[11px] font-bold text-indigo-700 truncate">
                                  പ്രഖ്യാപന സമയം: {formatDeadlineDisplayMl(scheduledPublishTarget)}
                                </p>
                              </div>
                            </div>

                            <LiveCountdownTimer
                              refreshNonce={timerRefreshTick}
                              target={scheduledPublishTarget}
                              label="ഫലപ്രഖ്യാപന കൗണ്ട്ഡൗൺ"
                              variant="cards"
                              tone="indigo"
                              expiredLabel="ഫലപ്രഖ്യാപന സമയം എത്തി — ഫലം ലഭിക്കാൻ റീഫ്രഷ് ചെയ്യുക"
                              refreshLabel="ഫലം റീഫ്രഷ് ചെയ്യുക"
                              onRefresh={refreshParentPortalData}
                            />

                            <p className="text-xs text-indigo-900/85 leading-relaxed">
                              നിശ്ചിത സമയത്ത് {activeChild.student.name}-ന്റെ പരീക്ഷാ ഫലം ഇവിടെ തത്സമയം ലഭ്യമാകുന്നതാണ്.
                            </p>
                          </div>
                        )}

                        {/* Priority Card B: Published Exam Result */}
                        {publishedResultTerms.length > 0 && latestResultTermSnap && (
                          <div
                            className={`rounded-3xl p-5 space-y-3 shadow-2xs border ${
                              isResultWithheld
                                ? "bg-amber-50/90 border-amber-300"
                                : "bg-emerald-50/80 border-emerald-200"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div
                                  className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
                                    isResultWithheld ? "bg-amber-600" : "bg-emerald-600"
                                  }`}
                                >
                                  <GraduationCap className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                  <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                                    {isResultWithheld ? "പരീക്ഷാ ഫല അറിയിപ്പ് (Withheld)" : "പരീക്ഷാ ഫലം പ്രസിദ്ധീകരിച്ചു"}
                                  </h4>
                                  <p className="text-[11px] font-bold text-slate-600 truncate">
                                    {latestResultTermSnap.examTitle}
                                    {publishedResultTerms.length > 1 ? ` (+${publishedResultTerms.length - 1} ടേം കൂടി)` : ""}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {isResultWithheld
                                ? `${activeChild.student.name}-ന്റെ ഫലം താൽക്കാലികമായി തടഞ്ഞുവെച്ചിരിക്കുന്നു.`
                                : `${activeChild.student.name} (${activeChild.student.classLevel}) — വിഷയങ്ങളുടെ മാർക്കും ഗ്രേഡും ഇപ്പോൾ പരിശോധിക്കാം.`}
                            </p>
                            <button
                              type="button"
                              onClick={() => setActiveTab("results")}
                              className={`w-full min-h-[44px] px-4 rounded-xl text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
                                isResultWithheld ? "bg-amber-700 hover:bg-amber-600" : "bg-emerald-700 hover:bg-emerald-600"
                              }`}
                            >
                              <GraduationCap className="w-4 h-4" />
                              <span>പരീക്ഷാ ഫലം കാണുക</span>
                            </button>
                          </div>
                        )}

                        {/* Priority Card C: Published Seating & Exam Timetable */}
                        {(isSeatingPub || isTimetablePub) && (
                          <div className="bg-indigo-50/75 border border-indigo-200 rounded-3xl p-5 space-y-3 shadow-2xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                <MapPin className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-extrabold text-xs sm:text-sm text-indigo-950 truncate">
                                  {isSeatingPub && isTimetablePub
                                    ? "പരീക്ഷാ ടൈംടേബിളും സീറ്റിംഗും പ്രസിദ്ധീകരിച്ചു"
                                    : isSeatingPub
                                    ? "പരീക്ഷാ ഹാൾ & സീറ്റ് പ്രസിദ്ധീകരിച്ചു"
                                    : "പരീക്ഷാ ടൈംടേബിൾ പ്രസിദ്ധീകരിച്ചു"}
                                </h4>
                                <p className="text-[11px] font-bold text-indigo-700 truncate">
                                  {isSeatingPub
                                    ? isDailyShuffle
                                      ? "ദിവസേന മാറുന്ന സീറ്റിംഗ് (ടൈംടേബിളിൽ കാണാം)"
                                      : att.seatingSeat
                                      ? `${att.seatingSeat.hallName} · ബെഞ്ച് #${att.seatingSeat.benchNumber} · സീറ്റ് #${att.seatingSeat.seatNumber}`
                                      : "സീറ്റ് വിവരങ്ങൾ പരിശോധിക്കുക"
                                    : `${att.classTimetable?.length || 0} പരീക്ഷാ ദിവസങ്ങൾ`}
                                </p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {isDailyShuffle && isSeatingPub
                                ? "ഓരോ ദിവസവും ഇരിക്കേണ്ട പരീക്ഷാ ഹാളും ബെഞ്ചും സീറ്റും ടൈംടേബിൾ പട്ടികയിൽ കാണാവുന്നതാണ്."
                                : "പരീക്ഷാ സമയക്രമവും ഇരിപ്പിട വിവരങ്ങളും ഹാജർ നിലയും പരിശോധിക്കാം."}
                            </p>
                            <button
                              type="button"
                              onClick={() => setActiveTab("exam_seat")}
                              className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <CalendarCheck2 className="w-4 h-4" />
                              <span>ടൈംടേബിൾ & സീറ്റ് കാണുക</span>
                            </button>
                          </div>
                        )}

                        {/* Priority Card D: Published Tarbiyah Report */}
                        {publishedTarCycle && (
                          <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-5 space-y-3 shadow-2xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                <Award className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-extrabold text-xs sm:text-sm text-emerald-950 truncate">
                                  തർബിയ്യത്ത് ഫലം പ്രസിദ്ധീകരിച്ചു
                                </h4>
                                <p className="text-[11px] font-bold text-emerald-700 truncate">
                                  {publishedTarCycle.title || `${publishedTarCycle.cycleNumber || 1}-ാം ഘട്ടം`}
                                  {publishedTarCycle.record ? ` · ആകെ ${publishedTarCycle.record.percentage ?? 0}%` : ""}
                                  {evaluateTarbiyahResultPublished(publishedTarCycle).showRank && publishedTarCycle.record?.rank
                                    ? ` · ക്ലാസ് റാങ്ക് #${publishedTarCycle.record.rank}`
                                    : ""}
                                </p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed">
                              ഉസ്താദിന്റെയും രക്ഷിതാവിന്റെയും സംയുക്ത തർബിയ്യത്ത് റിപ്പോർട്ട് ഇപ്പോൾ പരിശോധിക്കാം.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                if (publishedTarCycle.id) setSelectedTarbiyahCycleId(publishedTarCycle.id);
                                setActiveTab("tarbiyah");
                              }}
                              className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <HeartHandshake className="w-4 h-4" />
                              <span>തർബിയ്യത്ത് റിപ്പോർട്ട് കാണുക</span>
                            </button>
                          </div>
                        )}

                        {/* Priority Card E: Published Meelad Results */}
                        {publishedMeeladItems.length > 0 && (
                          <div className="bg-amber-50/80 border border-amber-200 rounded-3xl p-5 space-y-3 shadow-2xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                                <Trophy className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-extrabold text-xs sm:text-sm text-amber-950 truncate">
                                  മീലാദ് ഫെസ്റ്റ് ഫലം പ്രസിദ്ധീകരിച്ചു
                                </h4>
                                <p className="text-[11px] font-bold text-amber-800 truncate">
                                  {publishedMeeladItems.length} മത്സര ഇനങ്ങളുടെ ഫലം ലഭ്യം
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab("meelad")}
                              className="w-full min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <Trophy className="w-4 h-4" />
                              <span>മീലാദ് ഫലം കാണുക</span>
                            </button>
                          </div>
                        )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quick Module Navigation Grid */}
                  {(() => {
                    const topGridCols = (hasExamSeatData ? 1 : 0) + (hasResultsData ? 1 : 0) + 2;
                    const colClass =
                      topGridCols === 4
                        ? "grid-cols-4"
                        : topGridCols === 3
                        ? "grid-cols-3"
                        : "grid-cols-2";
                    return (
                      <div className="space-y-2 pt-1">
                        <h4 className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide px-0.5">
                          മറ്റ് വിഭാഗങ്ങൾ
                        </h4>
                        <div className={`grid gap-1.5 sm:gap-3 w-full ${colClass}`}>
                          {hasExamSeatData && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("exam_seat")}
                              className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white border border-slate-200 hover:border-indigo-400 flex flex-col items-center sm:items-start text-center sm:text-left gap-1 sm:gap-2 shadow-2xs group transition cursor-pointer active:scale-95"
                            >
                              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition">
                                <CalendarCheck2 className="w-4 h-4 sm:w-5 sm:h-5" />
                              </div>
                              <div className="min-w-0 w-full">
                                <h3 className="font-extrabold text-[11px] sm:text-xs text-slate-900 truncate">പരീക്ഷ & സീറ്റ്</h3>
                                <p className="text-[10px] sm:text-[11px] text-slate-600 tabular-nums truncate hidden xs:block">
                                  {isSeatingPub
                                    ? isDailyShuffle
                                      ? "ദിവസേന സീറ്റ്"
                                      : att.seatingSeat?.hallName || "സീറ്റ് ലഭ്യം"
                                    : isTimetablePub
                                    ? "ടൈംടേബിൾ"
                                    : "ഹാജർ"}
                                </p>
                              </div>
                            </button>
                          )}

                          {hasResultsData && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("results")}
                              className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white border border-slate-200 hover:border-emerald-400 flex flex-col items-center sm:items-start text-center sm:text-left gap-1 sm:gap-2 shadow-2xs group transition cursor-pointer active:scale-95"
                            >
                              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition">
                                <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
                              </div>
                              <div className="min-w-0 w-full">
                                <h3 className="font-extrabold text-[11px] sm:text-xs text-slate-900 truncate">പരീക്ഷാ ഫലം</h3>
                                <p className="text-[10px] sm:text-[11px] text-slate-600 tabular-nums truncate hidden xs:block">
                                  {isResultWithheld
                                    ? "Withheld"
                                    : publishedResultTerms.length > 0
                                    ? `${publishedResultTerms.length} ടേം ലഭ്യം`
                                    : "ലഭ്യം"}
                                </p>
                              </div>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setActiveTab("tarbiyah")}
                            className="p-2 sm:p-4 rounded-xl sm:rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 flex flex-col items-center sm:items-start text-center sm:text-left gap-1 sm:gap-2 shadow-2xs group transition cursor-pointer active:scale-95"
                          >
                            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition">
                              <HeartHandshake className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div className="min-w-0 w-full">
                              <h3 className="font-extrabold text-[11px] sm:text-xs text-slate-900 truncate">തർബിയ്യത്ത്</h3>
                              <p className="text-[10px] sm:text-[11px] text-slate-600 tabular-nums truncate hidden xs:block">
                                {hasPendingSyncForCycleCat(activeTarbiyahCycle?.id)
                                  ? "സിങ്ക് ബാക്കി"
                                  : openTarCards.length > 0
                                  ? "എൻട്രി തുറന്നു"
                                  : upcomingTarCards.length > 0
                                  ? "സ്ലോട്ട് ഉടൻ"
                                  : publishedTarCycle
                                  ? "റിപ്പോർട്ട് ലഭ്യം"
                                  : activeTarbiyahCycle?.record?.parentVerified
                                  ? "സമർപ്പിച്ചു"
                                  : "വിവരങ്ങൾ"}
                              </p>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            {activeTab === "results" && (() => {
              if (publishedResultTerms.length === 0 || !activeResultSnapshot) {
                const examSettingsObj = activeChild.examResult.settings;
                const scheduledPublishTarget =
                  examSettingsObj?.scheduleEnabled &&
                  examSettingsObj?.scheduledPublishTime &&
                  !isDeadlineExpired(examSettingsObj.scheduledPublishTime)
                    ? examSettingsObj.scheduledPublishTime
                    : undefined;

                if (scheduledPublishTarget) {
                  return (
                    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-indigo-200 text-center space-y-4">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                        <Clock className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                          {examSettingsObj?.countdownTitle || "പരീക്ഷാ ഫലപ്രഖ്യാപന കൗണ്ട്ഡൗൺ"}
                        </h3>
                        <p className="text-xs font-bold text-indigo-700">
                          പ്രഖ്യാപന സമയം: {formatDeadlineDisplayMl(scheduledPublishTarget)}
                        </p>
                      </div>
                      <div className="max-w-md mx-auto">
                        <LiveCountdownTimer
                          refreshNonce={timerRefreshTick}
                          target={scheduledPublishTarget}
                          variant="cards"
                          tone="indigo"
                          expiredLabel="ഫലപ്രഖ്യാപന സമയം എത്തി — ഫലം ലോഡ് ചെയ്യാൻ റീഫ്രഷ് ചെയ്യുക"
                          refreshLabel="ഫലം റീഫ്രഷ് ചെയ്യുക"
                          onRefresh={refreshParentPortalData}
                        />
                      </div>
                      <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        നിശ്ചിത സമയത്ത് {activeChild.student.name}-ന്റെ പരീക്ഷാ ഫലം ഇവിടെ തത്സമയം ലഭ്യമാകുന്നതാണ്.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
                    <GraduationCap className="w-10 h-10 text-slate-400 mx-auto" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      പരീക്ഷാ ഫലം തയ്യാറാകുന്നു
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      {activeChild.student.name}-ന്റെ പരീക്ഷാ ഫലം ലഭ്യമാകുമ്പോൾ ഇവിടെ വിശദമായി പരിശോധിക്കാവുന്നതാണ്.
                    </p>
                  </div>
                );
              }

              const resInfo = activeResultSnapshot;
              const entry = resInfo.entry;
              const settings = resInfo.settings || activeChild.examResult.settings;
              const resolvedAcademicYear = resInfo.academicYear || activeChild.examResult.academicYear;

              const termSwitcherBar = (
                <div className="no-print bg-white rounded-2xl p-2.5 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-700 px-1.5">
                    പ്രസിദ്ധീകരിച്ച പരീക്ഷാ ടേമുകൾ:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {publishedResultTerms.map((termKey) => {
                      const snap = publishedResultsMap[termKey];
                      const isSel = termKey === resInfo.examTerm;
                      return (
                        <button
                          key={termKey}
                          type="button"
                          onClick={() => setSelectedResultTerm(termKey)}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                            isSel
                              ? "bg-emerald-600 text-white shadow-2xs"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {getExamTermLabelMl(termKey)}
                          {snap?.entry?.status === "withheld" ? " (Withheld)" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );

              if (entry.status === "withheld") {
                return (
                  <div className="space-y-4">
                    {termSwitcherBar}
                    <div className="bg-rose-50 border-2 border-rose-300 p-6 sm:p-8 rounded-3xl text-center space-y-4 text-rose-950">
                      <div className="w-14 h-14 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto border border-rose-300">
                        <Lock className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-extrabold uppercase text-rose-800">ഔദ്യോഗിക അറിയിപ്പ് · {resInfo.examTitle}</p>
                        <h3 className="text-lg sm:text-xl font-black text-rose-900">
                          പരീക്ഷാ ഫലം തടഞ്ഞുവെച്ചിരിക്കുന്നു (Withheld)
                        </h3>
                      </div>
                      <div className="p-4 bg-white border border-rose-200 rounded-2xl max-w-md mx-auto text-left text-xs">
                        <span className="font-bold text-rose-700 block mb-1">കാരണം:</span>
                        <span className="font-bold text-slate-800">
                          {entry.withheldReason || "ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക."}
                        </span>
                      </div>
                      {cleanOfficePhone && (
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          <a
                            href={`tel:${cleanOfficePhone}`}
                            className="min-h-[44px] px-5 bg-slate-900 text-white font-bold rounded-xl text-xs flex items-center gap-2"
                          >
                            <PhoneCall className="w-4 h-4 text-emerald-400" />
                            <span>ഓഫീസിലേക്ക് വിളിക്കുക</span>
                          </a>
                          <a
                            href={`https://wa.me/${formattedOfficeWa}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-5 bg-emerald-600 text-white font-bold rounded-xl text-xs flex items-center gap-2"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>WhatsApp സന്ദേശം</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              const displayMode = settings?.displayMode || "marks_and_grades";
              const overallEval = calculateStudentOverallResult(
                entry.subjectMarks || {},
                settings || undefined,
                entry.maxMarks,
                entry.absentSubjects,
                entry.classLevel,
                resInfo.examTerm as any
              );
              const isPassed = entry.overallResult ? entry.overallResult === "passed" : overallEval.overallResult === "passed";
              const showPercentage = settings?.showPercentage !== false;
              const showTotalMarks = settings?.showTotalMarks !== false;
              const showRank = Boolean(settings?.showRank && entry.rank !== undefined);
              const showSubjectTable = settings?.showSubjectMarks !== false;

              return (
                <div className="space-y-4">
                  {termSwitcherBar}
                  <div className="no-print flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-600">
                      {resInfo.examTitle} · {resolvedAcademicYear}
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Printer className="w-4 h-4" />
                      <span>മാർക്ക് പത്രിക പ്രിന്റ് / PDF</span>
                    </button>
                  </div>

                  <div className="printable-paper-sheet bg-white text-slate-900 border border-slate-200 rounded-3xl p-5 sm:p-8 shadow-2xs space-y-5">
                    <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-2xl text-center space-y-1">
                      <p className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider">
                        {resInfo.examTitle || "പരീക്ഷാ ഫല പത്രിക (EXAM RESULT)"}
                      </p>
                      <h3 className="text-xl sm:text-2xl font-black text-slate-900 font-display">
                        {madrasaMeta.madrasaName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {madrasaMeta.madrasaPlace ? `${madrasaMeta.madrasaPlace} · ` : ""}
                        അധ്യയന വർഷം {resolvedAcademicYear}
                      </p>
                    </div>

                    {/* Summary Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 p-4 rounded-2xl text-xs">
                      <div>
                        <span className="text-slate-600 block text-[11px]">വിദ്യാർത്ഥി</span>
                        <span className="font-extrabold text-slate-900">{entry.name}</span>
                      </div>
                      <div>
                        <span className="text-slate-600 block text-[11px]">ക്ലാസ്സ് & ഡിവിഷൻ</span>
                        <span className="font-extrabold text-slate-900">
                          {entry.classLevel} {entry.division ? `(${entry.division})` : ""}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block text-[11px]">റോൾ / Adm നം</span>
                        <span className="font-mono font-extrabold text-slate-900 tabular-nums">
                          {entry.admissionNumber || entry.rollNo || "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block text-[11px]">പരീക്ഷാ ഫലം</span>
                        <span className={`font-extrabold ${isPassed ? "text-emerald-700" : "text-rose-700"}`}>
                          {isPassed ? "✓ വിജയിച്ചു (PASSED)" : "✕ തോറ്റു (FAILED)"}
                        </span>
                      </div>
                    </div>

                    {showSubjectTable ? (
                      <div className="border border-slate-200 rounded-2xl overflow-hidden">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                              <th className="py-2.5 px-1.5 sm:px-3 w-8 sm:w-10 text-center">#</th>
                              <th className="py-2.5 px-2 sm:px-3">വിഷയം</th>
                              {displayMode === "marks_and_grades" && (
                                <th className="py-2.5 px-2 sm:px-3 w-24 sm:w-32 text-center whitespace-nowrap">
                                  ലഭിച്ച മാർക്ക്
                                </th>
                              )}
                              {displayMode === "pass_fail_only" ? (
                                <th className="py-2.5 px-2 sm:px-3 w-24 sm:w-32 text-center whitespace-nowrap">
                                  ഫലം
                                </th>
                              ) : (
                                <th className="py-2.5 px-1.5 sm:px-3 w-14 sm:w-24 text-center whitespace-nowrap">
                                  ഗ്രേഡ്
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {Object.keys(entry.subjectMarks || {}).map((sub, idx) => {
                              const mark = entry.subjectMarks[sub];
                              const directGrade = entry.subjectGrades?.[sub];
                              const directPass = entry.subjectPassStatus?.[sub];
                              const isExplicitAbsent = Boolean(entry.absentSubjects?.includes(sub));
                              const scoreEval = evaluateSubjectScore(
                                mark,
                                sub,
                                settings || undefined,
                                entry.maxMarks,
                                isExplicitAbsent,
                                entry.classLevel,
                                resInfo.examTerm as any
                              );
                              const isAbsent = scoreEval.isAbsent;
                              const subjectPassed = directPass
                                ? directPass === "pass"
                                : directGrade
                                ? directGrade !== "F"
                                : scoreEval.isPassed;

                              const resolved = resolveSubjectAssessment(
                                sub,
                                entry.classLevel || "",
                                resInfo.examTerm as any,
                                settings || undefined
                              );
                              const compValues = resolved.components.map((comp, cIdx) => ({
                                comp,
                                val: getStudentComponentMarkValue(entry, sub, comp, cIdx),
                              }));
                              const hasAnyComp = compValues.some((cv) => typeof cv.val === "number");
                              const showBreakdown =
                                settings?.showSubMarksInReport !== false &&
                                !isAbsent &&
                                resolved.hasSplit &&
                                hasAnyComp;

                              return (
                                <tr
                                  key={sub}
                                  style={{ "--stagger-i": idx } as React.CSSProperties}
                                  className={`animate-stagger-item transition-colors ${
                                    !subjectPassed || isAbsent ? "bg-rose-50/40" : "hover:bg-slate-50/70"
                                  }`}
                                >
                                  <td className="py-2.5 px-1.5 sm:px-3 text-center font-mono text-slate-500 tabular-nums">
                                    {idx + 1}
                                  </td>
                                  <td className="py-2.5 px-2 sm:px-3 font-bold text-slate-900 break-words">
                                    {sub}
                                  </td>
                                  {displayMode === "marks_and_grades" && (
                                    <td className="py-2.5 px-2 sm:px-3 text-center font-mono font-extrabold text-slate-900 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                                      {isAbsent ? (
                                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-black tracking-wider">
                                          ABS
                                        </span>
                                      ) : (
                                        <div>
                                          <div>
                                            {mark ?? "-"}
                                            <span className="text-slate-400 font-semibold text-[11px] sm:text-xs">/{scoreEval.maxMark}</span>
                                          </div>
                                          {showBreakdown && (
                                            <div className="text-[10px] font-medium text-slate-500 mt-0.5 leading-tight whitespace-normal">
                                              {compValues.map((cv) => `${cv.comp.labelMl}: ${cv.val ?? 0}`).join(" + ")}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                  )}
                                  {displayMode === "pass_fail_only" ? (
                                    <td className="py-2.5 px-2 sm:px-3 text-center font-bold whitespace-nowrap">
                                      {isAbsent ? (
                                        <span className="text-rose-700">ഹാജരായില്ല</span>
                                      ) : subjectPassed ? (
                                        <span className="text-emerald-700">വിജയിച്ചു</span>
                                      ) : (
                                        <span className="text-rose-700">തോറ്റു</span>
                                      )}
                                    </td>
                                  ) : (
                                    <td className={`py-2.5 px-1.5 sm:px-3 text-center font-extrabold text-xs sm:text-sm whitespace-nowrap ${
                                      !subjectPassed || isAbsent ? "text-rose-700" : "text-emerald-800"
                                    }`}>
                                      {directGrade || scoreEval.grade}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="bg-slate-50 font-black border-t-2 border-slate-300 text-slate-900">
                              <td colSpan={2} className="py-2.5 px-2 sm:px-3 text-right">
                                ആകെ ഫലം:
                              </td>
                              {displayMode === "marks_and_grades" && (
                                <td className="py-2.5 px-2 sm:px-3 text-center font-mono tabular-nums whitespace-nowrap">
                                  {showTotalMarks ? (
                                    <span className="text-emerald-800 text-xs sm:text-sm">
                                      {overallEval.totalMarks}
                                      <span className="text-slate-400 font-semibold text-[11px] sm:text-xs">/{overallEval.maxTotalMarks}</span>
                                    </span>
                                  ) : "-"}
                                  <div className={`text-[10px] font-extrabold mt-0.5 ${isPassed ? "text-emerald-700" : "text-rose-700"}`}>
                                    {isPassed ? "വിജയിച്ചു" : "തോറ്റു"}
                                  </div>
                                </td>
                              )}
                              {displayMode === "pass_fail_only" ? (
                                <td className="py-2.5 px-2 sm:px-3 text-center whitespace-nowrap">
                                  {isPassed ? (
                                    <span className="text-emerald-800">വിജയിച്ചു</span>
                                  ) : (
                                    <span className="text-rose-800">തോറ്റു</span>
                                  )}
                                </td>
                              ) : (
                                <td className={`py-2.5 px-1.5 sm:px-3 text-center text-xs sm:text-sm whitespace-nowrap ${
                                  isPassed ? "text-emerald-800" : "text-rose-700"
                                }`}>
                                  <div>{entry.grade || overallEval.grade}</div>
                                  {displayMode === "grades_only" && (
                                    <div className={`text-[10px] font-extrabold mt-0.5 ${isPassed ? "text-emerald-700" : "text-rose-700"}`}>
                                      {isPassed ? "വിജയിച്ചു" : "തോറ്റു"}
                                    </div>
                                  )}
                                </td>
                              )}
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    ) : null}

                    {displayMode !== "pass_fail_only" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {showPercentage && displayMode === "marks_and_grades" && (
                          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                            <span className="text-[11px] text-emerald-800 font-bold block uppercase">ശതമാനം</span>
                            <span className="text-xl font-black text-emerald-800 font-mono tabular-nums">
                              {overallEval.percentage}%
                            </span>
                          </div>
                        )}
                        <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl text-center">
                          <span className="text-[11px] text-purple-800 font-bold block uppercase">സമഗ്ര ഗ്രേഡ്</span>
                          <span className="text-base font-black text-purple-900">
                            {entry.grade || overallEval.gradeMalayalam}
                          </span>
                        </div>
                        {showRank && (
                          <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-center">
                            <span className="text-[11px] text-amber-800 font-bold block uppercase">ക്ലാസ്സ് റാങ്ക്</span>
                            <span className="text-xl font-black text-amber-800 font-mono tabular-nums">#{entry.rank}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {displayMode !== "pass_fail_only" && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-600 space-y-1">
                        <p className="font-bold text-slate-800">ഗ്രേഡ് മാനദണ്ഡം (D+ മുതൽ മുകളിലേക്ക് വിജയം):</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                          {(settings?.gradeRules || OFFICIAL_BOARD_GRADE_RULES).map((gr) => (
                            <span key={gr.id} className="font-mono">
                              <strong className={gr.isPass ? "text-slate-900" : "text-rose-600"}>{gr.grade}</strong>:{" "}
                              {gr.minPercentage}%+
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ==================== TAB 2: TARBIYAH ENTRY & REPORT ==================== */}
            {activeTab === "tarbiyah" && (() => {
              const tc = activeTarbiyahCycle;
              if (!tc || visibleTarbiyahCyclesList.length === 0) {
                return (
                  <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3">
                    <HeartHandshake className="w-10 h-10 text-emerald-600 mx-auto" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      തർബിയ്യത്ത് വിവരങ്ങൾ സജ്ജമായിട്ടില്ല
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      നിലവിൽ ഈ അധ്യയന വർഷത്തെ തർബിയ്യത്ത് മൂല്യനിർണ്ണയം മദ്റസയിൽ നിന്ന് ആരംഭിച്ചിട്ടില്ല.
                    </p>
                  </div>
                );
              }
              const rec = tc.record;
              const visStatus = tc.portalVisibilityStatus || evaluateTarbiyahPortalVisibility(tc).status;
              const pubEval = evaluateTarbiyahResultPublished(tc);
              const isPublishedBySadar = tc.isPublishedBySadar === true || pubEval.isPublished;
              const showTeacherMarks = pubEval.showTeacherMarks;
              const showQuestionBreakdown = pubEval.showQuestionBreakdown;
              const showRank = pubEval.showRank;
              const showRemarks = pubEval.showRemarks;
              const isPostSubmitLocked = Boolean(
                tc.isPostSubmitLocked ??
                  (rec?.parentVerified &&
                    !tc.hasPostSubmitUnlock &&
                    !(tc.allowParentEditBeforeDeadline && tc.isParentWindowOpen !== false))
              );

              return (
                <div className="space-y-4">
                  {/* Active Assessment Header & Intentional Past/Compare Actions */}
                  <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <HeartHandshake className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                          {tc.title || `${tc.cycleNumber || 1}-ാം ഘട്ട വിലയിരുത്തൽ`}
                        </h3>
                        <p className="text-[11px] text-slate-500 font-semibold truncate">
                          {visStatus === "upcoming"
                            ? "ഉടൻ ആരംഭിക്കുന്നു"
                            : hasPendingSyncForCycleCat(tc.id)
                            ? "ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി"
                            : isPublishedBySadar
                            ? "ഫലം പ്രസിദ്ധീകരിച്ചു"
                            : isPostSubmitLocked
                            ? "✓ സർവറിൽ സേവ് ആയി · ലോക്ക് ചെയ്തു"
                            : rec?.parentVerified
                            ? "✓ സർവറിൽ സേവ് ആയി"
                            : "രക്ഷിതാവിന്റെ വിലയിരുത്തൽ തുറന്നിരിക്കുന്നു"}
                        </p>
                      </div>
                    </div>

                    {(visibleTarbiyahCyclesList.length > 1 || publishedRecurringCycles.length >= 2) && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {visibleTarbiyahCyclesList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setIsTarbiyahHistoryOpen(true)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-300 text-xs font-extrabold text-slate-800 flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                          >
                            <History className="w-4 h-4 text-slate-600 shrink-0" />
                            <span>മുൻകാല വിലയിരുത്തലുകൾ കാണണോ?</span>
                          </button>
                        )}
                        {publishedRecurringCycles.length >= 2 && (
                          <button
                            type="button"
                            onClick={openTarbiyahCompareModal}
                            className="min-h-[44px] px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-extrabold text-indigo-800 flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                          >
                            <GitCompareArrows className="w-4 h-4 text-indigo-600 shrink-0" />
                            <span>താരതമ്യം ചെയ്യുക</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Direct Horizontal Term Switcher when multiple terms exist */}
                  {visibleTarbiyahCyclesList.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {visibleTarbiyahCyclesList.map((cy) => {
                        const isSel = cy.id === tc.id;
                        return (
                          <button
                            key={cy.id}
                            type="button"
                            onClick={() => {
                              if (cy.id) {
                                setActiveTargetPeriodKeyOverride("");
                                setSelectedTarbiyahCycleId(cy.id);
                              }
                            }}
                            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition ${
                              isSel
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {cy.title || "തർബിയ്യത്ത് ടേം"}
                            {cy.isPublishedBySadar
                              ? " · ഫലം വന്നു"
                              : cy.isParentWindowOpen && !cy.record?.parentVerified
                              ? " · തുറന്നിരിക്കുന്നു"
                              : ""}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Previous Assessment Archive Banner */}
                  {visibleTarbiyahCyclesList.length > 1 &&
                    defaultTarbiyahCycleId &&
                    defaultTarbiyahCycleId !== tc.id && (
                    <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 font-bold shadow-2xs">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>നിങ്ങൾ ഇപ്പോൾ കാണുന്നത് മുൻകാല ({tc.title || `${tc.cycleNumber || 1}-ാം ഘട്ടം`}) വിലയിരുത്തലാണ്.</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTarbiyahCycleId(defaultTarbiyahCycleId)}
                        className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs cursor-pointer transition shadow-2xs shrink-0 whitespace-nowrap"
                      >
                        നിലവിലെ വിലയിരുത്തലിലേക്ക് മടങ്ങുക
                      </button>
                    </div>
                  )}

                  {visStatus === "upcoming" && (
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-6 text-center space-y-3 shadow-2xs">
                      <Clock className="w-9 h-9 text-emerald-700 mx-auto" />
                      <h4 className="text-sm sm:text-base font-extrabold text-emerald-950">
                        {tc.title || "തർബിയ്യത്ത് വിലയിരുത്തൽ"} ഉടൻ ആരംഭിക്കുന്നു
                      </h4>
                      <p className="text-xs text-emerald-800 max-w-md mx-auto leading-relaxed">
                        {tc.portalVisibility?.visibleFrom
                          ? `രക്ഷിതാക്കൾക്കുള്ള പോർട്ടൽ ${formatDeadlineDisplayMl(tc.portalVisibility.visibleFrom)} മുതൽ തുറക്കുന്നതാണ്.`
                          : "നിശ്ചിത സമയത്ത് ഈ തർബിയ്യത്ത് ടേം തുറക്കുന്നതാണ്."}
                      </p>
                      {tc.portalVisibility?.visibleFrom && tc.portalVisibility?.showUpcomingCountdown !== false && (
                        <div className="max-w-sm mx-auto">
                          <LiveCountdownTimer
                            refreshNonce={timerRefreshTick}
                            target={tc.portalVisibility.visibleFrom}
                            label="തുറക്കാൻ ബാക്കി സമയം:"
                            variant="cards"
                            tone="emerald"
                            expiredLabel="ഇപ്പോൾ തുറന്നു — റീഫ്രഷ് ചെയ്യുക"
                            refreshLabel="ഇപ്പോൾ റീഫ്രഷ് ചെയ്യുക"
                            onRefresh={refreshParentPortalData}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {visStatus !== "upcoming" && (
                    <>
                      {/* Combined Tarbiyah Summary Strip (Teacher marks strictly hidden until Sadar publishes) */}
                      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <span className="text-[11px] font-bold text-slate-500 block">രക്ഷിതാവിന്റെ മാർക്ക്</span>
                          <span className="text-lg font-extrabold text-emerald-700 font-mono tabular-nums">
                            {rec?.totalParentPoints ?? earnedParentTarbiyah} / {rec?.maxParentPoints || maxParentTarbiyah}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] font-bold text-slate-500 block">ഉസ്താദിന്റെ മാർക്ക്</span>
                          {isPublishedBySadar && showTeacherMarks ? (
                            <span className="text-lg font-extrabold text-indigo-700 font-mono tabular-nums">
                              {rec?.totalTeacherPoints ?? 0} / {rec?.maxTeacherPoints ?? 0}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-slate-400 block mt-1">
                              {isPublishedBySadar ? "മറച്ചിരിക്കുന്നു" : "പ്രസിദ്ധീകരിച്ചിട്ടില്ല"}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[11px] font-bold text-slate-500 block">ആകെ തർബിയ്യത്ത്</span>
                          {isPublishedBySadar && showTeacherMarks ? (
                            <span className="text-lg font-extrabold text-emerald-700 font-mono tabular-nums">
                              {rec?.totalScore ?? 0} / {rec?.maxTotalScore || maxParentTarbiyah}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-slate-400 block mt-1">
                              {isPublishedBySadar ? "മറച്ചിരിക്കുന്നു" : "പ്രസിദ്ധീകരിച്ചിട്ടില്ല"}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[11px] font-bold text-slate-500 block">നില / ശതമാനം</span>
                          <span
                            className={`text-sm sm:text-base font-extrabold font-mono tabular-nums block mt-0.5 ${
                              hasPendingSyncForCycleCat(tc.id)
                                ? "text-amber-700"
                                : rec?.parentVerified
                                ? "text-emerald-700"
                                : "text-slate-900"
                            }`}
                          >
                            {isPublishedBySadar && showTeacherMarks ? `${rec?.percentage ?? 0}% · ` : ""}
                            {hasPendingSyncForCycleCat(tc.id)
                              ? "⏳ സിങ്ക് ബാക്കി"
                              : rec?.parentVerified
                              ? "✓ സമർപ്പിച്ചു"
                              : "പെൻഡിംഗ്"}
                          </span>
                        </div>
                      </div>

                      {isPublishedBySadar && (showRank || showTeacherMarks) && rec && (() => {
                        const pct = rec.percentage ?? 0;
                        const rankNum = showRank ? rec.rank : undefined;
                        const gradeLabelMl =
                          pct >= 90
                            ? "മുമ്താസ് (A+)"
                            : pct >= 75
                            ? "ജയ്യിദ് ജിദ്ദൻ (A)"
                            : pct >= 50
                            ? "ജയ്യിദ് (B)"
                            : "ശ്രദ്ധിക്കണം";
                        return (
                          <div className="bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                                  <Trophy className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                  <h4 className="text-sm font-extrabold text-slate-900 truncate">
                                    തർബിയ്യത്ത് ഫലവും ക്ലാസ് റാങ്കും
                                  </h4>
                                  <p className="text-[11px] font-bold text-slate-600 truncate">
                                    {activeChild.student.name} · {activeChild.student.classLevel}
                                    {activeChild.student.division ? ` (ഡിവിഷൻ ${activeChild.student.division})` : ""}
                                  </p>
                                </div>
                              </div>
                              {rankNum ? (
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-black text-xs sm:text-sm font-mono tabular-nums">
                                  <Award className="w-4 h-4 text-amber-700 shrink-0" />
                                  <span>ക്ലാസ് റാങ്ക് #{rankNum}</span>
                                </span>
                              ) : null}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
                              <div className="bg-white rounded-xl px-3.5 py-2.5 border border-slate-200">
                                <span className="text-[10px] font-bold text-slate-500 block">ആകെ സ്കോർ</span>
                                <span className="text-base font-black font-mono text-emerald-700">
                                  {rec.totalScore ?? 0} / {rec.maxTotalScore || maxParentTarbiyah}
                                </span>
                              </div>
                              <div className="bg-white rounded-xl px-3.5 py-2.5 border border-slate-200">
                                <span className="text-[10px] font-bold text-slate-500 block">ശതമാനം & പദവി</span>
                                <span className="text-base font-black font-mono text-slate-900">
                                  {pct}%
                                </span>
                                <span className="text-[11px] font-extrabold text-emerald-700 ml-1.5">
                                  · {gradeLabelMl}
                                </span>
                              </div>
                              {showRank && (
                                <div className="bg-white rounded-xl px-3.5 py-2.5 border border-amber-200 col-span-2 sm:col-span-1">
                                  <span className="text-[10px] font-bold text-amber-800 block">ക്ലാസിലെ സ്ഥാനം</span>
                                  <span className="text-base font-black font-mono text-amber-700">
                                    {rankNum ? `#${rankNum} റാങ്ക്` : "വിലയിരുത്തൽ തുടരുന്നു"}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {isPublishedBySadar && showTeacherMarks && (() => {
                        const pubBreakdown = computeStudentPublishBreakdown(
                          tc.publishHistory,
                          activeChild.student.classLevel,
                          activeChild.student.id,
                          rec?.totalScore ?? 0,
                          rec?.maxTotalScore || maxParentTarbiyah
                        );
                        if (!pubBreakdown.hasPublishedHistory || pubBreakdown.checkpoints.length === 0) return null;
                        const latestCp = pubBreakdown.checkpoints[pubBreakdown.checkpoints.length - 1];
                        return (
                          <div className="bg-emerald-50/75 border border-emerald-200 rounded-2xl p-4 space-y-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-extrabold text-emerald-950">
                                പ്രസിദ്ധീകരിച്ച ഫല സംഗ്രഹം · {latestCp.label}
                              </span>
                              <span className="text-[11px] font-bold text-emerald-800 tabular-nums">
                                പബ്ലിഷ് ഘട്ടം #{pubBreakdown.checkpoints.length}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
                              <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200/80">
                                <span className="text-[10px] font-bold text-emerald-800 block">ഈ പിരീഡ്</span>
                                <span className="font-mono text-sm font-black text-emerald-700">
                                  {pubBreakdown.latestDeltaScore} / {pubBreakdown.latestDeltaMaxScore}
                                </span>
                              </div>
                              <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200/80">
                                <span className="text-[10px] font-bold text-emerald-800 block">ഇതുവരെ ആകെ</span>
                                <span className="font-mono text-sm font-black text-emerald-950">
                                  {pubBreakdown.totalScore} / {pubBreakdown.totalMaxScore}
                                </span>
                              </div>
                              {pubBreakdown.checkpoints.length >= 2 && (
                                <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200/80 col-span-2 sm:col-span-1">
                                  <span className="text-[10px] font-bold text-slate-600 block">മുൻ ഘട്ടം വരെ</span>
                                  <span className="font-mono text-sm font-extrabold text-slate-800">
                                    {pubBreakdown.previousScore} / {pubBreakdown.previousMaxScore}
                                  </span>
                                </div>
                              )}
                            </div>
                            {pubBreakdown.checkpoints.length > 1 && (
                              <div className="pt-2 border-t border-emerald-200/70 divide-y divide-emerald-100 text-[11px] tabular-nums">
                                {pubBreakdown.checkpoints.slice(-4).reverse().map((cp) => (
                                  <div key={cp.id} className="py-1.5 flex items-center justify-between gap-2 text-emerald-900">
                                    <span className="font-bold truncate">{cp.label}</span>
                                    <span className="font-mono shrink-0">
                                      ഈ പിരീഡ് {cp.periodScore}/{cp.periodMaxScore} · ആകെ {cp.cumulativeScore}/{cp.cumulativeMaxScore}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {!isPublishedBySadar && (
                        <div className="px-4 py-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs text-slate-600 font-medium flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {pubEval.scheduledAt
                              ? `തർബിയ്യത്ത് ഫലം ${formatDeadlineDisplayMl(pubEval.scheduledAt)} ന് പ്രസിദ്ധീകരിക്കുന്നതാണ്.`
                              : "സദർ ഉസ്താദ് തർബിയ്യത്ത് ഫലം പ്രസിദ്ധീകരിക്കുമ്പോൾ ഉസ്താദിന്റെ മാർക്കും ആകെ ശതമാനവും ഇവിടെ കാണാവുന്നതാണ്."}
                          </span>
                        </div>
                      )}

                      {/* Parent Questionnaire Form + 30-Day Program Calendar & Upcoming Days */}
                      {(() => {
                        const calendarData = buildParentProgramDayCalendar(
                          tc as Partial<TarbiyahCycle>,
                          parentTarbiyahQuestions,
                          rec,
                          {
                            isPublishedBySadar,
                            showTeacherMarks,
                            showQuestionBreakdown,
                            allQuestions: tc.questions,
                          }
                        );
                        const hasMultiDayCalendar = calendarData.days.length > 1;

                        const lockEval = evaluateParentEntryLockStatus(
                          {
                            isParentWindowOpen: tc.isParentWindowOpen,
                            parentDeadline: tc.parentDeadline,
                            classParentOverrides: tc.classParentOverrides,
                            unlockedParentStudentIds: tc.unlockedParentStudentIds,
                          },
                          activeChild.student.classLevel,
                          activeChild.student.id
                        );
                        const isEntryLocked = tc.isParentWindowOpen === false || lockEval.isLocked;
                        const lockReason = tc.parentLockReason || lockEval.lockReason;
                        const unlockSource = tc.parentUnlockSource || lockEval.unlockSource;
                        const deadlineText = tc.rawParentDeadline || tc.parentDeadline;
                        const extendedUntil = lockEval.effectiveDeadline || tc.parentDeadline;

                        const categoryEvalsByCad = new Map<TarbiyahCadenceBucketKey, ParentCategoryLockEval>();
                        availableParentCadences.forEach((cad) => {
                          categoryEvalsByCad.set(
                            cad,
                            evaluateParentCategorySubmitLock(
                              tc as Partial<TarbiyahCycle>,
                              parentTarbiyahQuestions,
                              rec,
                              activeChild.student.id,
                              cad,
                              Date.now(),
                              isEntryLocked,
                              activeChild.student.classLevel
                            )
                          );
                        });

                        const curCad: TarbiyahCadenceBucketKey = availableParentCadences.includes(activeParentCadence)
                          ? activeParentCadence
                          : availableParentCadences[0] || "daily";
                        const activeCatEval = categoryEvalsByCad.get(curCad);
                        const catQuestions = activeCatEval?.questions || [];
                        const pendingPriority = activeCatEval?.pendingPriority || [];
                        const fixedOpen = activeCatEval?.fixedOpen || [];
                        const lockedOrClosed = activeCatEval?.lockedOrClosed || [];

                        const unlockedTargetPkForCycle = getActiveStudentUnlockTargetPk(
                          tc,
                          activeChild.student.id,
                          activeChild.student.classLevel
                        );
                        const unlockedMatchesCurCad = Boolean(
                          unlockedTargetPkForCycle && doesPeriodKeyMatchBucket(curCad, unlockedTargetPkForCycle)
                        );
                        const isEditingUnlockedPastPeriod = Boolean(
                          activeTargetPeriodKeyOverride &&
                            canEditTargetPeriod(
                              tc as Partial<TarbiyahCycle>,
                              activeChild.student.classLevel,
                              unlockedTargetPkForCycle,
                              activeTargetPeriodKeyOverride
                            ) &&
                            doesPeriodKeyMatchBucket(curCad, activeTargetPeriodKeyOverride)
                        );
                        const effectiveFixedOpen: PartitionedQuestionItem[] = isEditingUnlockedPastPeriod
                          ? catQuestions.map((q) => {
                              const cad = getQuestionCadence(q);
                              return {
                                q,
                                cad,
                                bucket: curCad,
                                avail: {
                                  cadence: cad,
                                  bucket: curCad,
                                  isOpen: true,
                                  status: "open" as const,
                                  reasonMl: "",
                                  windowLabelMl: formatPeriodKeyMl(activeTargetPeriodKeyOverride, tc as Partial<TarbiyahCycle>),
                                },
                                submittedCurrent: Boolean(
                                  isPeriodicBucket(curCad) &&
                                    rec?.periodLogs?.parent?.[activeTargetPeriodKeyOverride]?.[q.id]
                                ),
                              };
                            })
                          : fixedOpen;

                        const pastPeriodHistory = isPeriodicBucket(curCad)
                          ? buildPeriodHistoryTimeline(
                              rec,
                              "parent",
                              tc as Partial<TarbiyahCycle>,
                              14
                            ).filter((entry) => entry.cadence === curCad)
                          : [];

                        const activeSlotForCat =
                          fixedOpen[0]?.avail?.activeSlot ||
                          lockedOrClosed[0]?.avail?.activeSlot ||
                          null;
                        const catLabelMl = isEditingUnlockedPastPeriod
                          ? `${getCadenceShortMl(curCad)} · ${formatPeriodKeyMl(activeTargetPeriodKeyOverride, tc as Partial<TarbiyahCycle>)}`
                          : activeSlotForCat
                          ? `${getCadenceShortMl(curCad)} · ${activeSlotForCat.labelMl}`
                          : getCadenceLabelMl(curCad);

                        const catEarnedPts = catQuestions.reduce((s, q) => {
                          const base = tarScores[q.id] || 0;
                          const bMax = computeQuestionBonusMaxPoints(q);
                          const bonus = bMax > 0 && tarBonusChecked[q.id] ? bMax : 0;
                          return s + base + bonus;
                        }, 0);
                        const catMaxPts = catQuestions.reduce(
                          (s, q) => s + computeQuestionBaseMaxPoints(q) + computeQuestionBonusMaxPoints(q),
                          0
                        );

                        const activePk = resolveActivePeriodKeyForQuestion(
                          tc as Partial<TarbiyahCycle>,
                          curCad,
                          "parent"
                        );

                        const catSubmittedEarnedPts = catQuestions.reduce((s, q) => {
                          if (isPeriodicBucket(curCad)) {
                            const entry = rec?.periodLogs?.parent?.[activePk]?.[q.id];
                            return s + (entry?.score ?? 0) + (entry?.bonusScore ?? 0);
                          }
                          return s + (rec?.parentScores?.[q.id] ?? 0) + (rec?.parentBonusScores?.[q.id] ?? 0);
                        }, 0);

                        const isGamifiedTerm = tc.uiStyle === "gamified";
                        const completedCatQuestions = effectiveFixedOpen.filter(
                          (item) => typeof tarScores[item.q.id] === "number"
                        ).length;
                        const checkCatFullMilestone = (
                          nextScoreMap: Record<string, number>,
                          nextBonusMap: Record<string, boolean>
                        ) => {
                          if (!isGamifiedTerm || catMaxPts <= 0) return;
                          const nextEarned = catQuestions.reduce((s, cq) => {
                            const b = nextScoreMap[cq.id] || 0;
                            const bM = computeQuestionBonusMaxPoints(cq);
                            const bn = bM > 0 && nextBonusMap[cq.id] ? bM : 0;
                            return s + b + bn;
                          }, 0);
                          const key = `${tc.id || "c"}::${curCad}`;
                          if (catEarnedPts < catMaxPts && nextEarned >= catMaxPts && !celebratedCatFullKeysRef.current.has(key)) {
                            celebratedCatFullKeysRef.current.add(key);
                            pendingCatFullRef.current = true;
                          }
                        };

                        const urgentCountdown = resolveParentCadenceUrgentCountdown(
                          tc as Partial<TarbiyahCycle>,
                          curCad,
                          catQuestions,
                          activeSlotForCat,
                          deadlineText
                        );

                        const renderParentQuestionCard = (
                          { q, bucket, avail, submittedCurrent }: PartitionedQuestionItem,
                          idx: number,
                          isPendingHighlight: boolean
                        ) => {
                          const rawVal = tarScores[q.id];
                          const curBaseVal = rawVal ?? 0;
                          const bonusMax = computeQuestionBonusMaxPoints(q);
                          const bonusEarnedNow = bonusMax > 0 && tarBonusChecked[q.id] ? bonusMax : 0;
                          const loggedCount = getLoggedPeriodCountForQuestion(rec, "parent", q.id, bucket);
                          const accumulatedPts = (rec?.parentScores?.[q.id] || 0) + (rec?.parentBonusScores?.[q.id] || 0);
                          const qTotalNow = curBaseVal + bonusEarnedNow;
                          const qMaxNow = computeQuestionBaseMaxPoints(q) + bonusMax;
                          return (
                            <div
                              key={q.id}
                              className={`p-3.5 sm:p-4 rounded-2xl border space-y-2.5 transition ${
                                !avail.isOpen
                                  ? "bg-slate-100/80 border-slate-200 opacity-80"
                                  : isPendingHighlight
                                  ? "bg-amber-50/60 border-amber-300"
                                  : isGamifiedTerm
                                  ? "bg-gradient-to-br from-emerald-50/75 via-white to-amber-50/40 border-emerald-300 shadow-2xs"
                                  : "bg-emerald-50/35 border-emerald-200"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="text-[11px] font-bold text-emerald-700 font-mono tabular-nums block">
                                    {q.pinned ? "📌 പ്രധാനം · " : ""}
                                    ചോദ്യം {String(idx + 1).padStart(2, "0")} · {getCadenceShortMl(bucket)}
                                    {avail.activeSlot?.labelMl ? ` · ${avail.activeSlot.labelMl}` : ""}
                                    {submittedCurrent ? " · ഈ പിരീഡ് രേഖപ്പെടുത്തി" : ""}
                                    {bucket !== "term" && loggedCount > 0 ? ` · ആകെ ${loggedCount} രേഖ (${accumulatedPts} pt)` : ""}
                                    {avail.windowLabelMl ? ` · ${avail.windowLabelMl}` : ""}
                                  </span>
                                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">{q.titleMl}</h4>
                                  {q.descriptionMl && (
                                    <p className="text-[11px] text-slate-500 mt-0.5">{q.descriptionMl}</p>
                                  )}
                                </div>
                                <span className="text-xs font-mono font-bold text-emerald-700 shrink-0 tabular-nums">
                                  {qTotalNow}/{qMaxNow}
                                </span>
                              </div>
                              {!avail.isOpen && (
                                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5">
                                    <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                    <span>{avail.reasonMl}</span>
                                  </span>
                                  {avail.status === "upcoming" && avail.targetCountdown && (
                                    <LiveCountdownTimer
                                      refreshNonce={timerRefreshTick}
                                      target={avail.targetCountdown}
                                      label="തുറക്കാൻ:"
                                      variant="compact"
                                      tone="amber"
                                      expiredLabel="തുറന്നു"
                                      refreshLabel="റീഫ്രഷ്"
                                      onRefresh={refreshParentPortalData}
                                    />
                                  )}
                                </div>
                              )}
                              <div className={!avail.isOpen ? "opacity-60 pointer-events-none" : ""}>
                                {renderQuestionInputWidget(
                                  q,
                                  rawVal,
                                  (val) => {
                                    if (!avail.isOpen) return;
                                    const nextScores = { ...tarScores, [q.id]: val };
                                    checkCatFullMilestone(nextScores, tarBonusChecked);
                                    setTarScores(nextScores);
                                  },
                                  false,
                                  {
                                    widgetKey: `${activeChild.student.id}_${curCad}_${q.id}`,
                                    ...(isGamifiedTerm
                                      ? { uiStyle: "gamified", onFeedback: fireGamifiedWidgetFeedback }
                                      : {}),
                                  }
                                )}
                              </div>
                              {q.answerType !== "namaz_options" && (
                                <TarbiyahBonusToggle
                                  question={q}
                                  checked={Boolean(tarBonusChecked[q.id])}
                                  disabled={!avail.isOpen}
                                  uiStyle={isGamifiedTerm ? "gamified" : "classic"}
                                  onFeedback={isGamifiedTerm ? fireGamifiedWidgetFeedback : undefined}
                                  onToggle={(next) => {
                                    const nextBonus = {
                                      ...tarBonusChecked,
                                      [q.id]: next,
                                    };
                                    checkCatFullMilestone(tarScores, nextBonus);
                                    setTarBonusChecked(nextBonus);
                                  }}
                                />
                              )}
                            </div>
                          );
                        };

                        const renderCategorySelector = () => {
                          if (availableParentCadences.length === 0) return null;
                          if (availableParentCadences.length === 1) {
                            const singlePendingSync = hasPendingSyncForCycleCat(tc.id, curCad);
                            return (
                              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="font-extrabold text-slate-800">{catLabelMl}</span>
                                <span
                                  className={`font-bold ${
                                    singlePendingSync
                                      ? "text-amber-700"
                                      : activeCatEval?.isCategoryLocked
                                      ? "text-emerald-700"
                                      : activeCatEval && activeCatEval.fixedOpen.length === 0
                                      ? "text-slate-500"
                                      : "text-amber-700"
                                  }`}
                                >
                                  {singlePendingSync
                                    ? "⏳ ക്ലൗഡ് സിങ്ക് ബാക്കി"
                                    : activeCatEval?.isCategoryLocked
                                    ? "✓ സർവറിൽ സേവ് ആയി · ലോക്ക്"
                                    : activeCatEval && activeCatEval.fixedOpen.length === 0
                                    ? "നിലവിൽ തുറന്നിട്ടില്ല"
                                    : `${pendingPriority.length > 0 ? `${pendingPriority.length} ബാക്കി` : "തുറന്നിരിക്കുന്നു"}`}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                              {availableParentCadences.map((cad) => {
                                const ev = categoryEvalsByCad.get(cad);
                                const isSel = cad === curCad;
                                const isCatPendingSync = hasPendingSyncForCycleCat(tc.id, cad);
                                const label = getCadenceShortMl(cad);
                                const statusTxt = isCatPendingSync
                                  ? "⏳ സിങ്ക് ബാക്കി"
                                  : ev?.isCategoryLocked
                                  ? "✓ ലോക്ക്"
                                  : ev && ev.fixedOpen.length === 0
                                  ? "അവധി"
                                  : ev && ev.pendingPriority.length > 0
                                  ? `${ev.pendingPriority.length} ബാക്കി`
                                  : "തുറന്നു";
                                return (
                                  <button
                                    key={cad}
                                    type="button"
                                    onClick={() => {
                                      setActiveTargetPeriodKeyOverride("");
                                      setActiveParentCadenceTab(cad);
                                    }}
                                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition ${
                                      isSel
                                        ? isCatPendingSync
                                          ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                                          : "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                                        : isCatPendingSync
                                        ? "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                                        : ev?.isCategoryLocked
                                        ? "bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:bg-emerald-100/70"
                                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                    }`}
                                  >
                                    <span>{label}</span>
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                        isSel
                                          ? "bg-white/20 text-white"
                                          : isCatPendingSync
                                          ? "bg-amber-200 text-amber-900"
                                          : ev?.isCategoryLocked
                                          ? "bg-emerald-100 text-emerald-800"
                                          : ev && ev.fixedOpen.length === 0
                                          ? "bg-slate-200 text-slate-600"
                                          : "bg-amber-100 text-amber-800"
                                      }`}
                                    >
                                      {statusTxt}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        };

                        const isActiveCatPendingSync = hasPendingSyncForCycleCat(tc.id, curCad);

                        const renderUnlockedPastDayBanner = () => {
                          if (!unlockedTargetPkForCycle) return null;
                          const unlockBucket = resolvePeriodKeyBucket(unlockedTargetPkForCycle) || curCad;
                          const unlockLabel = formatPeriodKeyMl(unlockedTargetPkForCycle, tc as Partial<TarbiyahCycle>);
                          if (isEditingUnlockedPastPeriod) {
                            return (
                              <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                                <div className="flex items-center gap-2 min-w-0 font-extrabold text-emerald-950">
                                  <Unlock className="w-4 h-4 text-emerald-700 shrink-0" />
                                  <span>തിരുത്തൽ മോഡ്: {unlockLabel}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTargetPeriodKeyOverride("");
                                    setIsTarbiyahFocusMode(false);
                                  }}
                                  className="min-h-[38px] px-3 rounded-xl bg-white border border-emerald-300 text-emerald-900 font-bold cursor-pointer shrink-0"
                                >
                                  മടങ്ങുക
                                </button>
                              </div>
                            );
                          }
                          if (!unlockedMatchesCurCad && unlockBucket === curCad) return null;
                          return (
                            <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                              <div className="flex items-start gap-2 min-w-0">
                                <Unlock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                  <p className="font-extrabold text-emerald-950">
                                    കഴിഞ്ഞ പിരീഡ് തിരുത്താൻ തുറന്നിരിക്കുന്നു: {unlockLabel}
                                  </p>
                                  <p className="text-[11px] font-medium text-emerald-800/90">
                                    ഉസ്താദ് നൽകിയ പ്രത്യേക അനുമതി ഉപയോഗിച്ച് ഈ ദിവസത്തെ തർബിയ്യത്ത് തിരുത്തി സമർപ്പിക്കാം.
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => openPastPeriodEditForCycle(tc, unlockedTargetPkForCycle)}
                                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap shadow-2xs"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>ഇപ്പോൾ തിരുത്തുക</span>
                              </button>
                            </div>
                          );
                        };

                        const renderPastHistoryBox = () => {
                          if (!(pastPeriodHistory.length > 0 && !(hasMultiDayCalendar && curCad === "daily"))) {
                            return null;
                          }
                          return (
                            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                  <span>മുൻ പിരീഡുകൾ (ലോക്കാണ്)</span>
                                </p>
                              </div>
                              <div className="divide-y divide-slate-200/70 text-[11px] tabular-nums">
                                {pastPeriodHistory.map((entry) => {
                                  const isPastRowPublishLocked = isTarbiyahPeriodPublishLocked(
                                    tc as Partial<TarbiyahCycle>,
                                    activeChild.student.classLevel,
                                    entry.periodKey
                                  );
                                  const canEditThisPastRow =
                                    !isPastRowPublishLocked &&
                                    canEditTargetPeriod(
                                      tc as Partial<TarbiyahCycle>,
                                      activeChild.student.classLevel,
                                      unlockedTargetPkForCycle,
                                      entry.periodKey
                                    );
                                  return (
                                    <div key={entry.periodKey} className="py-1.5 flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        {isPastRowPublishLocked && (
                                          <Lock className="w-3 h-3 text-amber-700 shrink-0" />
                                        )}
                                        <span className="font-bold text-slate-700 truncate">{entry.labelMl}</span>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        {canEditThisPastRow && (
                                          <button
                                            type="button"
                                            onClick={() => openPastPeriodEditForCycle(tc, entry.periodKey)}
                                            className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                          >
                                            <Unlock className="w-3 h-3" />
                                            <span>തിരുത്തുക</span>
                                          </button>
                                        )}
                                        {isPastRowPublishLocked && (
                                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                                            പബ്ലിഷ് ലോക്ക്
                                          </span>
                                        )}
                                        <span
                                          className={`font-mono font-bold ${
                                            entry.status === "skipped" ? "text-amber-700" : "text-slate-800"
                                          }`}
                                        >
                                          {entry.status === "skipped" ? "അവധി / ഒഴിവാക്കി" : `${entry.earnedPoints} pt`}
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
                          <div className={hasMultiDayCalendar ? "grid grid-cols-1 lg:grid-cols-12 gap-4 items-start" : ""}>
                            <div
                              id="parent-tarbiyah-entry-card"
                              className={`bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-4 ${
                                hasMultiDayCalendar ? "lg:col-span-7" : ""
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                                    രക്ഷിതാവിന്റെ തർബിയ്യത്ത് വിലയിരുത്തൽ ({tc.title || "നിരന്തര മൂല്യനിർണ്ണയം"})
                                  </h3>
                                  <p className="text-xs text-slate-500">
                                    ഓരോ ചോദ്യവും കാർഡ് സ്വൈപ്പ് ചെയ്ത് വേഗത്തിൽ രേഖപ്പെടുത്താം.
                                  </p>
                                </div>
                                <span className="text-xs font-mono font-extrabold text-emerald-700 tabular-nums">
                                  {rec?.parentVerified && isPostSubmitLocked && !isEditingUnlockedPastPeriod
                                    ? `${rec.totalParentPoints ?? 0} / ${rec.maxParentPoints || maxParentTarbiyah} pt`
                                    : `${earnedParentTarbiyah} / ${maxParentTarbiyah} pt`}
                                </span>
                              </div>

                              {parentTarbiyahQuestions.length === 0 ? (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                                  രക്ഷിതാക്കൾക്കുള്ള തർബിയ്യത്ത് ചോദ്യങ്ങൾ ലഭ്യമല്ല.
                                </div>
                              ) : !isEditingUnlockedPastPeriod && activeCatEval?.isCategoryLocked && rec ? (
                                <div className="space-y-3">
                                  {renderCategorySelector()}
                                  {renderUnlockedPastDayBanner()}
                                  {isActiveCatPendingSync ? (
                                    <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                      <div className="space-y-1 min-w-0">
                                        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
                                          <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                                          <span>ഫോണിൽ സൂക്ഷിച്ചു · ക്ലൗഡ് സിങ്ക് ബാക്കി</span>
                                        </div>
                                        <p className="text-[11px] font-medium text-amber-900 leading-relaxed">
                                          നിങ്ങളുടെ വിവരങ്ങൾ ഫോണിൽ സുരക്ഷിതമാണ്. സർവറിലേക്ക് എത്തുമ്പോൾ മാത്രമേ പച്ച ടിക്ക് (✓) ലഭിക്കൂ — എങ്കിൽ മാത്രമേ സദറിനും ഉസ്താദിനും കാണാനാകൂ.
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={manualSyncBusy}
                                        onClick={handleManualSyncPendingOutbox}
                                        className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition shadow-2xs shrink-0 whitespace-nowrap"
                                      >
                                        <RefreshCw className={`w-4 h-4 shrink-0 ${manualSyncBusy ? "animate-spin" : ""}`} />
                                        <span>{manualSyncBusy ? "സിങ്ക് ചെയ്യുന്നു..." : "ഇപ്പോൾ സിങ്ക് ചെയ്യുക"}</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                      <div className="space-y-1 min-w-0">
                                        <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                          <span>
                                            {curCad === "daily"
                                              ? "ഇന്നത്തെ ദൈനംദിന വിവരങ്ങൾ സർവറിൽ സേവ് ആയി · ലോക്ക് ചെയ്തു"
                                              : curCad === "weekly"
                                              ? "ഈ ആഴ്ചയിലെ വിവരങ്ങൾ സർവറിൽ സേവ് ആയി · ലോക്ക് ചെയ്തു"
                                              : isCustomIntervalBucket(curCad)
                                              ? `${activeSlotForCat?.labelMl || getCadenceShortMl(curCad)} വിവരങ്ങൾ സർവറിൽ സേവ് ആയി · ലോക്ക് ചെയ്തു`
                                              : "ടേം തല വിവരങ്ങൾ സർവറിൽ സേവ് ആയി · ലോക്ക് ചെയ്തു"}
                                          </span>
                                        </div>
                                        <p className="text-[11px] font-medium text-emerald-800 leading-relaxed">
                                          വിലയിരുത്തിയത്: <strong>{rec.parentEvaluatorName || "രക്ഷിതാവ്"}</strong>
                                          {(activeCatEval.lastSubmittedAt || rec.parentEvaluatedAt)
                                            ? ` · ${formatReceiptDateTime(activeCatEval.lastSubmittedAt || rec.parentEvaluatedAt)}`
                                            : ""}
                                        </p>
                                        <p className="text-[11px] font-semibold text-emerald-900/85 leading-relaxed">
                                          {curCad === "daily"
                                            ? "നാളത്തെ ദിവസത്തേക്കുള്ള എൻട്രി നാളെ സ്വയം തുറക്കും."
                                            : curCad === "weekly"
                                            ? "അടുത്ത ആഴ്ചയിലെ എൻട്രി അടുത്ത ആഴ്ച സ്വയം തുറക്കും."
                                            : isCustomIntervalBucket(curCad)
                                            ? "അടുത്ത ടാസ്ക് / പിരീഡ് സമയം എത്തുമ്പോൾ സ്വയം തുറക്കും."
                                            : "ഈ ടേം വിഭാഗം ഒരിക്കൽ മാത്രം സമർപ്പിക്കാവുന്നതാണ്."}{" "}
                                          തിരുത്തണമെങ്കിൽ സദർ ഉസ്താദിനെയോ (സദർ അനുമതി നൽകിയ) ക്ലാസ് ഉസ്താദിനെയോ ബന്ധപ്പെടുക.
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openReceiptForCycle(tc, rec, {
                                            labelMl: catLabelMl,
                                            earned: catSubmittedEarnedPts,
                                            max: catMaxPts,
                                          })
                                        }
                                        className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition shadow-2xs shrink-0 whitespace-nowrap"
                                      >
                                        <ReceiptText className="w-4 h-4 shrink-0" />
                                        <span>രസീത് കാണുക</span>
                                      </button>
                                    </div>
                                  )}
                                  {catQuestions.length > 0 && (
                                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                                      {catQuestions.map((q, idx) => {
                                        const periodEntry = isPeriodicBucket(curCad)
                                          ? rec.periodLogs?.parent?.[activePk]?.[q.id]
                                          : undefined;
                                        const submittedScore = periodEntry
                                          ? (periodEntry.score ?? 0) + (periodEntry.bonusScore ?? 0)
                                          : (rec.parentScores?.[q.id] ?? 0) + (rec.parentBonusScores?.[q.id] ?? 0);
                                        const qTotalMax = computeQuestionBaseMaxPoints(q) + computeQuestionBonusMaxPoints(q);
                                        return (
                                          <div
                                            key={q.id}
                                            style={{ "--stagger-i": idx } as React.CSSProperties}
                                            className="px-4 py-3 flex items-center justify-between gap-3 text-xs bg-slate-50/70 hover:bg-slate-100/70 transition-colors animate-stagger-item"
                                          >
                                            <span className="font-bold text-slate-800">
                                              {idx + 1}. {q.titleMl}
                                            </span>
                                            <span className="font-mono font-extrabold text-emerald-700 tabular-nums shrink-0">
                                              {submittedScore} / {qTotalMax}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                  {renderPastHistoryBox()}
                                </div>
                              ) : !isEditingUnlockedPastPeriod && isEntryLocked ? (
                                <div className="space-y-3">
                                  {renderCategorySelector()}
                                  {renderUnlockedPastDayBanner()}
                                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                                    <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                                      <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                                      <span>
                                        {activeCatEval?.isCurrentPeriodPublishLocked
                                          ? "സദർ ഉസ്താദ് ഈ തീയതിയിലെ റിസൾട്ട് പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തിരിക്കുന്നു."
                                          : lockReason === "deadline_expired"
                                          ? `രക്ഷിതാക്കളുടെ മാർക്ക് എൻട്രി അവസാന സമയം (${deadlineText ? formatDeadlineDisplayMl(deadlineText) : ""}) കഴിഞ്ഞു.`
                                          : "ഈ വിലയിരുത്തലിലെ രക്ഷിതാക്കളുടെ മാർക്ക് എൻട്രി നിലവിൽ അവസാനിച്ചിരിക്കുന്നു."}
                                      </span>
                                    </div>
                                    <p className="text-[11px] font-medium text-amber-800 leading-relaxed">
                                      {activeCatEval?.isCurrentPeriodPublishLocked
                                        ? "പബ്ലിഷ് ചെയ്ത തീയതികളിൽ രക്ഷിതാക്കൾക്ക് പുതിയ മാറ്റങ്ങൾ സമർപ്പിക്കാൻ കഴിയില്ല."
                                        : "ഈ വിലയിരുത്തലിലേക്ക് ഇനി പുതിയ രേഖകൾ സമർപ്പിക്കാൻ കഴിയില്ല."}
                                    </p>
                                  </div>
                                  {renderPastHistoryBox()}
                                </div>
                              ) : (
                                <>
                                  {renderCategorySelector()}
                                  {renderUnlockedPastDayBanner()}
                                  {!isEditingUnlockedPastPeriod && urgentCountdown.targetIso && (
                                    <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2">
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-950">
                                        <span>
                                          {curCad === "daily" ? "ഇന്നത്തെ സമയം:" : "സമയപരിധി:"}{" "}
                                          <span className="font-mono">{urgentCountdown.windowInfoMl}</span>
                                        </span>
                                        {curCad !== "term" && urgentCountdown.overallEndText && (
                                          <span className="text-[11px] font-semibold text-emerald-800/80 tabular-nums">
                                            പ്രോഗ്രാം അവസാനം: {formatDeadlineDisplayMl(urgentCountdown.overallEndText)}
                                          </span>
                                        )}
                                      </div>
                                      <LiveCountdownTimer
                                        refreshNonce={timerRefreshTick}
                                        target={urgentCountdown.targetIso}
                                        label={urgentCountdown.labelMl}
                                        variant="compact"
                                        tone="emerald"
                                        expiredLabel={curCad === "daily" ? "ഇന്നത്തെ സമയം അവസാനിച്ചു" : "സമയം അവസാനിച്ചു"}
                                        refreshLabel="റീഫ്രഷ് ചെയ്യുക"
                                        onRefresh={refreshParentPortalData}
                                      />
                                    </div>
                                  )}
                                  {(unlockSource === "student_override" || unlockSource === "class_override" || activeCatEval?.hasPostSubmitUnlock) && !isEditingUnlockedPastPeriod && (
                                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-bold text-emerald-900">
                                      <Unlock className="w-4 h-4 text-emerald-700 shrink-0" />
                                      <span>
                                        {activeCatEval?.hasPostSubmitUnlock
                                          ? `തിരുത്തലിനായി ഈ ${catLabelMl} വിഭാഗം താൽക്കാലികമായി തുറന്നിരിക്കുന്നു. പരിശോധിച്ച് സമർപ്പിക്കുക.`
                                          : unlockSource === "student_override"
                                          ? `ഈ കുട്ടിക്കായി പ്രത്യേക സമയം അനുവദിച്ചിരിക്കുന്നു${extendedUntil ? ` (${formatDeadlineDisplayMl(extendedUntil)} വരെ)` : ""}.`
                                          : `ക്ലാസ്സിനായി സമയം നീട്ടി അനുവദിച്ചിരിക്കുന്നു${extendedUntil ? ` (${formatDeadlineDisplayMl(extendedUntil)} വരെ)` : ""}.`}
                                      </span>
                                    </div>
                                  )}
                                  <div className="space-y-4">
                                    {effectiveFixedOpen.length > 0 ? (
                                      <>
                                        <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3">
                                          <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                                            <div className="min-w-0">
                                              <p className="text-sm font-extrabold text-emerald-950">
                                                {effectiveFixedOpen.length} ചോദ്യങ്ങൾ രേഖപ്പെടുത്താനുണ്ട്
                                              </p>
                                              <p className="text-xs font-semibold text-emerald-800/90 mt-0.5">
                                                {completedCatQuestions}/{effectiveFixedOpen.length} പൂർത്തിയായി · സ്കോർ {Number(catEarnedPts.toFixed(2))}/{Number(catMaxPts.toFixed(2))} pt
                                              </p>
                                            </div>
                                          </div>
                                          <p className="text-xs text-emerald-900/85 leading-relaxed">
                                            മറ്റു വിവരങ്ങളൊന്നും ശ്രദ്ധ തിരിക്കാതെ, ഓരോ ചോദ്യവും ഇടത്-വലത് സ്വൈപ്പ് ചെയ്ത് വേഗത്തിൽ അടയാളപ്പെടുത്താൻ ഫോക്കസ് വ്യൂ തുറക്കുക.
                                          </p>
                                          <button
                                            type="button"
                                            onClick={() => setIsTarbiyahFocusMode(true)}
                                            className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
                                          >
                                            <HeartHandshake className="w-4 h-4 shrink-0" />
                                            <span>
                                              {isEditingUnlockedPastPeriod
                                                ? "തിരുത്തൽ ഫോക്കസ് വ്യൂ തുറക്കുക"
                                                : completedCatQuestions > 0
                                                ? "തുടർന്ന് രേഖപ്പെടുത്തുക (ഫോക്കസ് വ്യൂ)"
                                                : "ഇപ്പോൾ രേഖപ്പെടുത്തുക (ഫോക്കസ് വ്യൂ)"}
                                            </span>
                                            <ChevronRight className="w-4 h-4 shrink-0" />
                                          </button>
                                        </div>

                                        {isTarbiyahFocusMode && (
                                          <ParentTarbiyahSwipeDeck
                                            variant="focus"
                                            resetKey={`${activeChild.student.id}::${tc.id || "c"}::${curCad}::${activeTargetPeriodKeyOverride || "cur"}`}
                                            studentId={activeChild.student.id}
                                            studentName={activeChild.student.name}
                                            cycle={tc as Partial<TarbiyahCycle>}
                                            record={rec}
                                            curCad={curCad}
                                            catLabelMl={catLabelMl}
                                            fixedOpen={effectiveFixedOpen}
                                            tarScores={tarScores}
                                            tarBonusChecked={tarBonusChecked}
                                            tarParentName={tarParentName}
                                            setTarParentName={setTarParentName}
                                            defaultParentNameFallback={activeChild.student.fatherName || "രക്ഷിതാവ്"}
                                            tarDeclaration={tarDeclaration}
                                            setTarDeclaration={setTarDeclaration}
                                            isGamifiedTerm={isGamifiedTerm}
                                            catEarnedPts={Number(catEarnedPts.toFixed(2))}
                                            catMaxPts={Number(catMaxPts.toFixed(2))}
                                            tarSubmitting={tarSubmitting}
                                            activeSlotLabelMl={
                                              isEditingUnlockedPastPeriod
                                                ? formatPeriodKeyMl(activeTargetPeriodKeyOverride, tc as Partial<TarbiyahCycle>)
                                                : activeSlotForCat?.labelMl
                                            }
                                            sfxMuted={gamifiedSfxMuted}
                                            onToggleMute={toggleGamifiedMute}
                                            hudBumpKey={gamifiedHudBumpKey}
                                            onCloseFocus={() => setIsTarbiyahFocusMode(false)}
                                            focusCountdownNode={
                                              !isEditingUnlockedPastPeriod && urgentCountdown.targetIso ? (
                                                <LiveCountdownTimer
                                                  refreshNonce={timerRefreshTick}
                                                  target={urgentCountdown.targetIso}
                                                  variant="compact"
                                                  tone="emerald"
                                                  expiredLabel="സമയം തീർന്നു"
                                                  refreshLabel="റീഫ്രഷ്"
                                                  onRefresh={refreshParentPortalData}
                                                  className="py-1 px-2 text-[11px]"
                                                />
                                              ) : null
                                            }
                                            fireGamifiedWidgetFeedback={isGamifiedTerm ? fireGamifiedWidgetFeedback : undefined}
                                            onChangeScore={(q, val) => {
                                              const nextScores = { ...tarScores, [q.id]: val };
                                              checkCatFullMilestone(nextScores, tarBonusChecked);
                                              setTarScores(nextScores);
                                            }}
                                            onToggleBonus={(q, next) => {
                                              const nextBonus = {
                                                ...tarBonusChecked,
                                                [q.id]: next,
                                              };
                                              checkCatFullMilestone(tarScores, nextBonus);
                                              setTarBonusChecked(nextBonus);
                                            }}
                                            onSubmitCategory={() => {
                                              setPendingSubmitCadence(curCad);
                                              handleConfirmSubmitTarbiyah(curCad);
                                            }}
                                          />
                                        )}
                                      </>
                                    ) : (
                                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 flex items-center justify-center gap-2">
                                        <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                                        <span>ഈ വിഭാഗത്തിൽ നിലവിൽ എൻട്രി തുറന്നിട്ടില്ല</span>
                                      </div>
                                    )}

                                    {!isEditingUnlockedPastPeriod && lockedOrClosed.length > 0 && (
                                      <div className="space-y-2.5">
                                        <div className="flex items-center justify-between gap-2 px-1">
                                          <h4 className="text-xs font-extrabold text-slate-600">
                                            നിലവിൽ തുറക്കാത്തത് / അവധി ({lockedOrClosed.length})
                                          </h4>
                                          <span className="text-[11px] font-semibold text-slate-500">
                                            വായിക്കാൻ മാത്രം
                                          </span>
                                        </div>
                                        <div className="space-y-2.5">
                                          {lockedOrClosed.map((item, idx) =>
                                            renderParentQuestionCard(
                                              item,
                                              effectiveFixedOpen.length + idx,
                                              false
                                            )
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {renderPastHistoryBox()}
                                  </div>
                                </>
                              )}
                            </div>

                            {hasMultiDayCalendar && (
                              <div className="lg:col-span-5">
                                <ParentProgramCalendarPanel
                                  cycle={tc as Partial<TarbiyahCycle>}
                                  parentQuestions={parentTarbiyahQuestions}
                                  allQuestions={tc.questions}
                                  record={rec}
                                  days={calendarData.days}
                                  upcomingDays={calendarData.upcomingDays}
                                  summary={calendarData.summary}
                                  todayYmd={calendarData.todayYmd}
                                  classLevel={activeChild.student.classLevel}
                                  isPublishedBySadar={isPublishedBySadar}
                                  showTeacherMarks={showTeacherMarks}
                                  showQuestionBreakdown={showQuestionBreakdown}
                                  isTodayStillOpen={
                                    !isEntryLocked &&
                                    Boolean(categoryEvalsByCad.get("daily")?.fixedOpen.length) &&
                                    !categoryEvalsByCad.get("daily")?.isCategoryLocked
                                  }
                                  unlockedTargetPeriodKey={unlockedTargetPkForCycle || undefined}
                                  onEditUnlockedDay={(ymd) => openPastPeriodEditForCycle(tc, ymd)}
                                  onJumpToTodayEntry={() => {
                                    setActiveTargetPeriodKeyOverride("");
                                    setActiveParentCadenceTab("daily");
                                    if (typeof document !== "undefined") {
                                      document
                                        .getElementById("parent-tarbiyah-entry-card")
                                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                                    }
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Published Teacher Report (Strictly only when published & showTeacherMarks) */}
                      {isPublishedBySadar &&
                        showTeacherMarks &&
                        ((showQuestionBreakdown && teacherTarbiyahQuestions.length > 0) ||
                          (showRank && rec?.rank) ||
                          (showRemarks && rec?.remarks)) && (
                        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              ഉസ്താദിന്റെ തർബിയ്യത്ത് റിപ്പോർട്ട്
                            </h3>
                            {showRank && rec?.rank && (
                              <span className="text-xs font-extrabold text-amber-700 tabular-nums">
                                ക്ലാസ് റാങ്ക് #{rec.rank}
                              </span>
                            )}
                          </div>
                          {showQuestionBreakdown && teacherTarbiyahQuestions.length > 0 && (
                            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                              {teacherTarbiyahQuestions.map((q) => {
                                const score = rec?.teacherScores?.[q.id] ?? 0;
                                return (
                                  <div key={q.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                                    <span className="font-bold text-slate-800">{q.titleMl}</span>
                                    <span className="font-mono font-extrabold text-indigo-700 tabular-nums shrink-0">
                                      {score} / {computeTarbiyahQuestionMaxPoints(q)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {showRemarks && rec?.remarks && (
                            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                              <span className="font-bold text-slate-900 block mb-0.5">ഉസ്താദിന്റെ കുറിപ്പ്:</span>
                              <span>{rec.remarks}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            {/* ==================== TAB 3: MEELAD FEST POINTS & RESULTS ==================== */}
            {activeTab === "meelad" && (() => {
              const md = activeChild.meelad;
              if (!md || (!md.festStudent && md.teams.length === 0)) {
                return (
                  <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
                    <Trophy className="w-10 h-10 text-amber-500 mx-auto" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      മീലാദ് ഫെസ്റ്റ് വിവരങ്ങൾ ലഭ്യമല്ല
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      മീലാദ് ഫെസ്റ്റ് രജിസ്ട്രേഷനും ഫലങ്ങളും മദ്റസയിൽ നിന്ന് പബ്ലിഷ് ചെയ്യുമ്പോൾ ഇവിടെ കാണാൻ സാധിക്കും.
                    </p>
                  </div>
                );
              }
              const festStudent = md.festStudent;
              const teamObj = md.teams.find((t: any) => t.id === festStudent?.teamId);
              const catObj = md.categories.find((c: any) => c.id === festStudent?.categoryId);

              return (
                <div className="space-y-4">
                  {/* Fest Identity Banner */}
                  <div className="bg-white rounded-3xl p-4 sm:p-5 border border-amber-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex flex-col items-center justify-center font-mono font-black shrink-0 tabular-nums">
                        <span className="text-[9px] font-sans font-bold text-amber-600 leading-none">CHEST</span>
                        <span className="text-base leading-tight">{festStudent?.chestNo || "--"}</span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                          {md.eventInfo?.nameMl || md.eventInfo?.name || "മീലാദ് ഫെസ്റ്റ്"}
                        </h3>
                        <p className="text-xs text-slate-600 truncate">
                          {teamObj?.name || activeChild.student.houseTeam || "ടീം നിർണ്ണയിച്ചിട്ടില്ല"} ·{" "}
                          {catObj?.nameMl || catObj?.name || activeChild.student.festivalCategory || "കാറ്റഗറി"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* My Registered Items */}
                  <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      മത്സരിക്കുന്ന ഇനങ്ങളും ഫലങ്ങളും ({md.myPrograms.length})
                    </h3>
                    {md.myPrograms.length === 0 ? (
                      <p className="text-xs text-slate-500 py-3">
                        ഈ വിദ്യാർത്ഥിക്ക് ഇതുവരെ മത്സര ഇനങ്ങൾ രജിസ്റ്റർ ചെയ്തിട്ടില്ല.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                        {md.myPrograms.map((p: any) => {
                          const part = p.participant;
                          const isPub = p.isPublished === true || p.status === "Published";
                          const stage = md.stages.find((s: any) => s.id === p.stageId);
                          return (
                            <div
                              key={p.id}
                              className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-extrabold text-slate-900">
                                  {p.name} {p.code ? <span className="text-slate-400 font-mono">({p.code})</span> : ""}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {p.isGroupItem ? "ഗ്രൂപ്പ് ഇനം" : "വ്യക്തിഗത ഇനം"}
                                  {stage?.name ? ` · ${stage.name}` : ""}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {isPub && part ? (
                                  <>
                                    {part.rank && (
                                      <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-extrabold tabular-nums">
                                        {part.rank === 1 ? "🥇 1st" : part.rank === 2 ? "🥈 2nd" : part.rank === 3 ? "🥉 3rd" : `#${part.rank}`}
                                      </span>
                                    )}
                                    {part.grade && part.grade !== "None" && (
                                      <span className={`px-2 py-1 rounded-lg font-extrabold ${getGradeBadgeColor(part.grade)}`}>
                                        {part.grade}
                                      </span>
                                    )}
                                    <span className="font-mono font-black text-emerald-700 tabular-nums">
                                      +{part.points ?? 0} pt
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[11px] font-bold text-slate-500">
                                    ഫലം വരാനിരിക്കുന്നു ({p.status || "Pending"})
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Team Leaderboard (Shown ONLY when at least 1 program is published) */}
                  {(md.allProgramsSummary || []).some((p: any) => p.isPublished === true || p.status === "Published") &&
                    meeladTeamStandings.length > 0 && (
                    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>ടീം പോയിന്റ് നിലവാരം (Team Spirit Leaderboard)</span>
                      </h3>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                        {meeladTeamStandings.map((row, idx) => (
                          <div key={row.team.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-6 text-center font-mono font-black text-slate-500 tabular-nums">
                                #{idx + 1}
                              </span>
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                                style={{ backgroundColor: row.team.color || row.team.flagColor || "#059669" }}
                              />
                              <span className="font-extrabold text-slate-900 truncate">{row.team.name}</span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                              <span className="text-[11px] text-slate-500">
                                🥇{row.gold} · 🥈{row.silver} · 🥉{row.bronze}
                              </span>
                              <span className="font-black text-emerald-700 text-sm">{row.points} pt</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ==================== TAB: PROFILE & SECURITY ==================== */}
            {activeTab === "profile" && activeChild && (() => {
              const reqObj = activeChild.student.pinResetRequest;
              const classUsthad =
                madrasaUsthads.find(
                  (u: any) =>
                    normalizeHubClass(u.classLevel) === normalizeHubClass(activeChild.student.classLevel) &&
                    (!u.division || u.division === "All" || u.division === activeChild.student.division)
                ) ||
                madrasaUsthads.find((u: any) => u.classLevel === "All") ||
                madrasaUsthads[0];

              return (
                <div className="space-y-4 max-w-2xl mx-auto">
                  <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-emerald-600" />
                          <span>പ്രൊഫൈലും സുരക്ഷയും</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          {activeChild.student.classLevel} · ഡിവിഷൻ {activeChild.student.division} · Roll: {activeChild.student.rollNo || "—"}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">വിദ്യാർത്ഥി:</span>
                        <span className="font-extrabold text-slate-900">{activeChild.student.name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">ക്ലാസ്സ് & ഡിവിഷൻ:</span>
                        <span className="font-bold text-slate-800">
                          {activeChild.student.classLevel} · ഡിവിഷൻ {activeChild.student.division}
                        </span>
                      </div>
                      {activeChild.student.rollNo && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">റോൾ നമ്പർ:</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">{activeChild.student.rollNo}</span>
                        </div>
                      )}
                      {activeChild.student.admissionNumber && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">അഡ്മിഷൻ നം:</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">{activeChild.student.admissionNumber}</span>
                        </div>
                      )}
                      {activeChild.student.fatherName && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">രക്ഷിതാവിന്റെ പേര്:</span>
                          <span className="font-bold text-slate-800">{activeChild.student.fatherName}</span>
                        </div>
                      )}
                      {activeChild.student.phoneMasked && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">രജിസ്റ്റർ ചെയ്ത ഫോൺ:</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">{activeChild.student.phoneMasked}</span>
                        </div>
                      )}
                    </div>

                    {/* Sibling Switcher / Manager */}
                    {Object.keys(linkedChildren).length > 1 && (
                      <div className="space-y-2">
                        <p className="font-extrabold text-slate-700 text-xs">ബന്ധിപ്പിച്ച സഹോദരങ്ങൾ ({Object.keys(linkedChildren).length}):</p>
                        <div className="space-y-1.5">
                          {(Object.values(linkedChildren) as ScopedStudentPayload[]).map((child) => {
                            const isCur = child.student.id === activeChild.student.id;
                            return (
                              <button
                                key={child.student.id}
                                type="button"
                                onClick={() => {
                                  setActiveChildId(child.student.id);
                                }}
                                className={`w-full min-h-[42px] px-3.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                                  isCur
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-950 font-extrabold"
                                    : "bg-white border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
                                }`}
                              >
                                <span>{child.student.name} ({child.student.classLevel} · {child.student.division})</span>
                                {isCur && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Madrasa Office & Class Usthad Contacts */}
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2 text-xs">
                      <h4 className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>മദ്റസ ഓഫീസും ക്ലാസ് ഉസ്താദ് കോൺടാക്റ്റും</span>
                      </h4>
                      <div className="space-y-1.5 text-slate-700">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">മദ്റസ:</span>
                          <span className="font-bold text-right">{madrasaMeta.madrasaName} {madrasaMeta.madrasaPlace ? `(${madrasaMeta.madrasaPlace})` : ""}</span>
                        </div>
                        {madrasaMeta.madrasaWhatsapp && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">ഓഫീസ് ഫോൺ / WhatsApp:</span>
                            <a href={`https://wa.me/${madrasaMeta.madrasaWhatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="font-mono font-bold text-emerald-700 hover:underline">
                              {madrasaMeta.madrasaWhatsapp}
                            </a>
                          </div>
                        )}
                        {classUsthad ? (
                          <div className="pt-1.5 border-t border-emerald-200/60 space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">ക്ലാസ് ഉസ്താദ് ({activeChild.student.classLevel}):</span>
                              <span className="font-bold text-slate-900">{classUsthad.name}</span>
                            </div>
                            {classUsthad.phone && (
                              <div className="flex justify-between gap-2">
                                <span className="text-slate-500">ഉസ്താദ് ഫോൺ:</span>
                                <a href={`tel:${classUsthad.phone}`} className="font-mono font-bold text-teal-700 hover:underline">
                                  {classUsthad.phone}
                                </a>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-slate-500 text-[11px] pt-1">ക്ലാസ് ഉസ്താദ് വിവരം ലഭ്യമല്ല.</div>
                        )}
                      </div>
                    </div>

                    {/* PIN Reset Request Section */}
                    <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                          <KeyRound className="w-4 h-4 text-indigo-600" />
                          <span>രക്ഷിതാവിന്റെ PIN സുരക്ഷ</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-700 bg-white px-2.5 py-0.5 rounded-lg border">
                          {activeChild.student.hasCustomPin ? "കസ്റ്റം PIN സജീവം" : pinInputPrompt}
                        </span>
                      </div>

                      {reqObj && reqObj.status === "approved" && (
                        <div className="p-3 rounded-xl border bg-emerald-100 border-emerald-300 text-emerald-900 font-bold text-xs">
                          ✅ പുതിയ PIN ഉസ്താദ് അംഗീകരിച്ചു! പുതിയ PIN ഇപ്പോൾ സജീവമാണ്.
                        </div>
                      )}

                      {reqObj && reqObj.status === "rejected" && (
                        <div className="p-3 rounded-xl border bg-rose-100 border-rose-300 text-rose-900 font-bold text-xs">
                          ❌ PIN മാറ്റാനുള്ള അപേക്ഷ നിരസിച്ചു. ദയവായി ഉസ്താദുമായി ബന്ധപ്പെടുക.
                        </div>
                      )}

                      {reqObj && reqObj.status === "pending" ? (
                        <div className="p-3.5 bg-white border border-amber-300 rounded-xl space-y-2.5 text-amber-950">
                          <p className="font-bold text-xs flex items-center gap-1.5">
                            <span>⏳ പുതിയ PIN (<span className="font-mono font-bold">{reqObj.newPin}</span>) മാറ്റാനുള്ള അപേക്ഷ ഉസ്താദിന്റെ അംഗീകാരത്തിനായി കാത്തിരിക്കുന്നു.</span>
                          </p>
                          <a
                            href={getUsthadWhatsAppUrl(activeChild.student, reqObj.newPin)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm transition"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>ഉസ്താദിനെ WhatsApp വഴി അറിയിക്കുക</span>
                          </a>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <p className="text-indigo-900/80 leading-relaxed">
                            {activeChild.student.name}-ന്റെ PIN മാറ്റാൻ ഉസ്താദിന്റെ അനുമതിക്കായി അപേക്ഷിക്കാം.
                          </p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                openResetPinModal(activeChild.student.id);
                              }}
                              className="flex-1 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <KeyRound className="w-4 h-4" />
                              <span>പുതിയ PIN-നായി അപേക്ഷിക്കുക</span>
                            </button>
                            <a
                              href={getUsthadWhatsAppUrl(activeChild.student)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition"
                            >
                              <MessageCircle className="w-4 h-4" />
                              <span>ഉസ്താദ് WhatsApp</span>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Account Logout Button */}
                    <button
                      type="button"
                      onClick={handleParentLogout}
                      className="w-full min-h-[46px] rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>അക്കൗണ്ടിൽ നിന്ന് പുറത്തിറങ്ങുക (Logout)</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* ==================== TAB 1: EXAM TIMETABLE, HALL SEAT & ATTENDANCE ==================== */}
            {activeTab === "exam_seat" && (() => {
              const att = activeChild.attendanceAndSchedule;
              const daysPresent = att.daysPresent;
              const totalDays = att.totalWorkingDays || 180;
              const attPct =
                typeof daysPresent === "number" && totalDays > 0
                  ? Math.round((daysPresent / totalDays) * 100)
                  : null;
              const isSeatingPub = Boolean(att.seatingPublished);
              const isTimetablePub = Boolean(att.timetablePublished);
              const isDailyShuffle = att.seatingMode === "daily_shuffle";

              const hasSeatingData = isSeatingPub || att.seatingSeat;
              const hasAttendanceData = typeof daysPresent === "number" || Boolean(att.attendanceText);
              const hasTimetableData = isTimetablePub && att.classTimetable && att.classTimetable.length > 0;

              if (!hasSeatingData && !hasAttendanceData && !hasTimetableData) {
                return (
                  <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
                    <CalendarCheck2 className="w-10 h-10 text-indigo-600 mx-auto" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      പരീക്ഷാ വിവരങ്ങൾ ലഭ്യമായിട്ടില്ല
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      നിലവിൽ പരീക്ഷാ സീറ്റോ ടൈംടേബിളോ ഹാജർ വിവരങ്ങളോ പ്രസിദ്ധീകരിച്ചിട്ടില്ല. മദ്റസ അധികൃതർ അപ്‌ഡേറ്റ് ചെയ്യുമ്പോൾ ഇവിടെ ലഭ്യമാകും.
                    </p>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Exam Hall & Bench Seat Card */}
                    {hasSeatingData && (
                      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs space-y-3">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-emerald-600" />
                          <span>പരീക്ഷാ ഹാൾ & സീറ്റ് നമ്പർ</span>
                        </h3>
                        {isDailyShuffle ? (
                          <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 font-semibold leading-relaxed">
                            ഈ മദ്റസയിൽ പരീക്ഷാ ഹാളും സീറ്റും ദിവസേന മാറുന്ന രീതിയാണ് (Daily Shuffle). താഴെയുള്ള പരീക്ഷാ ടൈംടേബിളിൽ ഓരോ ദിവസത്തെയും ഹാളും ബെഞ്ചും സീറ്റ് നമ്പറും കാണാവുന്നതാണ്.
                          </div>
                        ) : att.seatingSeat ? (
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                              <span className="text-[10px] font-bold text-emerald-700 block">ഹാൾ</span>
                              <span className="text-xs font-black text-emerald-950 truncate block">
                                {att.seatingSeat.hallName}
                              </span>
                            </div>
                            <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
                              <span className="text-[10px] font-bold text-slate-500 block">ബെഞ്ച്</span>
                              <span className="text-sm font-black font-mono text-slate-900 tabular-nums">
                                #{att.seatingSeat.benchNumber}
                              </span>
                            </div>
                            <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
                              <span className="text-[10px] font-bold text-slate-500 block">സീറ്റ്</span>
                              <span className="text-sm font-black font-mono text-slate-900 tabular-nums">
                                #{att.seatingSeat.seatNumber}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            ഈ വിദ്യാർത്ഥിക്ക് സീറ്റ് നമ്പർ അലോട്ട് ചെയ്തിരിക്കുന്നു.
                          </p>
                        )}
                      </div>
                    )}

                    {/* Attendance Card */}
                    {hasAttendanceData && (
                      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-sky-600" />
                            <span>ഹാജർ വിവരങ്ങൾ (Attendance)</span>
                          </h3>
                          {attPct !== null && (
                            <span className="font-mono font-black text-sky-700 text-base tabular-nums">{attPct}%</span>
                          )}
                        </div>
                        {typeof daysPresent === "number" ? (
                          <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-700 tabular-nums">
                              ഹാജരായ ദിവസങ്ങൾ: <span className="text-slate-900">{daysPresent}</span> / {totalDays} ദിവസം
                            </p>
                            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-sky-600 rounded-full"
                                style={{ width: `${Math.min(100, attPct ?? 0)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm font-extrabold text-sky-800">{att.attendanceText}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Class Timetable Card */}
                  {hasTimetableData && (
                    <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-purple-600" />
                          <span>പരീക്ഷാ ടൈംടേബിൾ ({activeChild.student.classLevel})</span>
                        </h3>
                        {isSeatingPub && isDailyShuffle && (
                          <span className="text-[11px] font-extrabold text-indigo-700">
                            ഓരോ ദിവസത്തെയും ഹാളും സീറ്റും ഉൾപ്പെടുത്തിയിട്ടുണ്ട്
                          </span>
                        )}
                      </div>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                        {att.classTimetable.map((row: any, i: number) => {
                          const dayNum = Number(row.dayNum ?? row.day ?? i + 1);
                          const daySeat = isSeatingPub && isDailyShuffle ? att.dailySeating?.[dayNum] : null;
                          return (
                            <div
                              key={i}
                              style={{ "--stagger-i": i } as React.CSSProperties}
                              className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs animate-stagger-item hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-bold text-slate-500 mr-2 tabular-nums">
                                  Day {dayNum}
                                </span>
                                <span className="font-extrabold text-slate-900">{row.subject}</span>
                                {isSeatingPub && isDailyShuffle && (
                                  <div className="text-[11px] font-bold text-indigo-700 mt-1 tabular-nums">
                                    {daySeat
                                      ? `${daySeat.hallName} · ബെഞ്ച് #${daySeat.benchNumber} · സീറ്റ് #${daySeat.seatNumber}`
                                      : "ഈ ദിവസത്തെ സീറ്റ് അപ്‌ഡേറ്റ് ചെയ്യുന്നു"}
                                  </div>
                                )}
                              </div>
                              <div className="text-right shrink-0 font-mono text-[11px] text-slate-600 tabular-nums">
                                <div>{row.dateStr || "-"}</div>
                                {row.timeStr && <div className="text-slate-400">{row.timeStr}</div>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </main>

          {/* UNIFIED FLOATING BOTTOM NAVIGATION BAR */}
          <div className="no-print print:hidden md:hidden fixed bottom-2.5 left-2.5 right-2.5 z-40 flex items-center pointer-events-none">
            <nav
              aria-label="പാരന്റ് പോർട്ടൽ മൊബൈൽ ടാബുകൾ"
              className="flex-1 min-w-0 pointer-events-auto bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl rounded-2xl px-1.5 py-1 flex items-center justify-between gap-1 overflow-x-hidden"
            >
              {navTabs.map((t) => {
                const Icon = t.icon;
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    aria-label={t.label}
                    title={t.label}
                    className={`min-h-[44px] rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      isActive
                        ? "flex-[1.9] min-w-0 px-3 bg-emerald-600 text-white shadow-sm font-extrabold gap-1.5"
                        : "flex-1 min-w-0 px-1 text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    {isActive && (
                      <span className="text-[11px] leading-tight whitespace-nowrap truncate">{t.label}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </>
      )}

      {/* ========================= MODAL 1: TARBIYAH PREVIEW & VERIFY CONFIRMATION ========================= */}
      {confirmTarSubmitOpen && activeChild && (() => {
        const modalCadence: TarbiyahCadenceBucketKey = pendingSubmitCadence || activeParentCadence;
        const modalCadLabel = getCadenceShortMl(modalCadence);
        const modalQs = parentTarbiyahQuestions.filter((q) => getQuestionCadenceBucket(q) === modalCadence);
        const modalEarned = modalQs.reduce((s, q) => {
          const base = tarScores[q.id] || 0;
          const bMax = computeQuestionBonusMaxPoints(q);
          const bonus = bMax > 0 && tarBonusChecked[q.id] ? bMax : 0;
          return s + base + bonus;
        }, 0);
        const modalMax = modalQs.reduce(
          (s, q) => s + computeQuestionBaseMaxPoints(q) + computeQuestionBonusMaxPoints(q),
          0
        );
        return (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setConfirmTarSubmitOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-sm text-slate-900 truncate">
                    {modalCadLabel} · തർബിയ്യത്ത് വിവരങ്ങൾ പരിശോധിക്കുക
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {activeChild.student.name} · വിലയിരുത്തുന്നത്: {tarParentName.trim() || activeChild.student.fatherName || "രക്ഷിതാവ്"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmTarSubmitOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-900">{modalCadLabel} പോയിന്റ്:</span>
                <strong className="font-mono text-base font-black text-emerald-800 tabular-nums">
                  {modalEarned} / {modalMax}
                </strong>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {modalQs.map((q, idx) => {
                  const baseVal = tarScores[q.id] || 0;
                  const bonusMax = computeQuestionBonusMaxPoints(q);
                  const bonusVal = q.bonusConfig?.enabled && tarBonusChecked[q.id] ? bonusMax : 0;
                  return (
                    <div key={q.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800 block">
                          {idx + 1}. {q.titleMl}
                        </span>
                        {bonusVal > 0 && (
                          <span className="text-[10px] font-bold text-amber-700">
                            + 🕌 {q.bonusConfig?.labelMl} (+{bonusVal})
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-extrabold text-emerald-700 tabular-nums shrink-0">
                        {baseVal + bonusVal} / {computeQuestionBaseMaxPoints(q) + bonusMax}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 font-bold flex items-start gap-2">
                <Lock className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <span>
                  {activeTarbiyahCycle?.allowParentEditBeforeDeadline
                    ? "സമർപ്പിച്ചതിന് ശേഷം അവസാന തീയതിക്ക് മുമ്പ് തിരുത്താവുന്നതാണ്."
                    : `സമർപ്പിച്ച ഉടൻ ഈ ${modalCadLabel} വിഭാഗം ലോക്ക് ആകുന്നതാണ്. തിരുത്തണമെങ്കിൽ സദർ ഉസ്താദിന്റെയോ (അനുമതിയുള്ള) ക്ലാസ് ഉസ്താദിന്റെയോ അൺലോക്ക് ആവശ്യമാണ്.`}
                </span>
              </div>

              <label className="min-h-[44px] p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tarDeclaration}
                  onChange={(e) => setTarDeclaration(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-emerald-600 shrink-0 cursor-pointer"
                />
                <span className="text-xs font-bold text-emerald-950 leading-relaxed">
                  "ഞാൻ കുട്ടിയുടെ രക്ഷിതാവാണ്. മുകളിൽ നൽകിയ എല്ലാ വിവരങ്ങളും എന്റെ സത്യസന്ധമായ വിലയിരുത്തലാണെന്നും സമർപ്പിച്ച ശേഷം ലോക്ക് ആകുമെന്നും ഉറപ്പ് നൽകുന്നു."
                </span>
              </label>
            </div>

            <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setConfirmTarSubmitOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-bold cursor-pointer"
              >
                തിരിച്ചു പോയി തിരുത്തുക
              </button>
              <button
                type="button"
                disabled={!tarDeclaration || tarSubmitting}
                onClick={() => handleConfirmSubmitTarbiyah()}
                className={`min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-65 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${tarSubmitting ? "btn-saving-active" : ""}`}
              >
                <SavingButtonContent
                  isSaving={tarSubmitting}
                  savingLabel="സേവ് ചെയ്യുന്നു..."
                  idleLabel="ഉറപ്പാണ്, Submit & Lock ചെയ്യുക"
                  icon={<Send className="w-4 h-4 shrink-0" />}
                />
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ========================= MODAL: REQUEST PIN RESET (USTHAD APPROVAL) ========================= */}
      {isResetPinOpen && (() => {
        let dirMatch: { stu: DirectoryStudentItem; cls: string } | null = null;
        for (const [clsKey, arr] of Object.entries(directoryClasses) as [string, DirectoryStudentItem[]][]) {
          const found = Array.isArray(arr) ? arr.find((s) => s.id === resetStudentId) : undefined;
          if (found) {
            dirMatch = { stu: found, cls: clsKey };
            break;
          }
        }
        const demoStu =
          dataSourceMode === "demo"
            ? buildDemoParentDirectory().students.find((s) => s.id === resetStudentId)
            : null;
        const targetStudent: { name: string; classLevel: string; division?: string } | null =
          activeChild && activeChild.student.id === resetStudentId
            ? activeChild.student
            : demoStu
            ? demoStu
            : dirMatch
            ? {
                name: dirMatch.stu.name,
                classLevel: dirMatch.cls || selectedClass || "",
                division: dirMatch.stu.division,
              }
            : activeChild?.student || null;

        const classUsthad = targetStudent
          ? madrasaUsthads.find(
              (u: any) =>
                normalizeHubClass(u.classLevel) === normalizeHubClass(targetStudent.classLevel) &&
                (!u.division || u.division === "All" || u.division === targetStudent.division)
            ) ||
            madrasaUsthads.find((u: any) => u.classLevel === "All") ||
            madrasaUsthads[0]
          : madrasaUsthads[0];

        const waUrl = getUsthadWhatsAppUrl(targetStudent, resetNewPin.trim());

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsResetPinOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-indigo-600" />
                    <span>പുതിയ PIN മാറ്റാൻ അപേക്ഷിക്കുക</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {targetStudent ? `${targetStudent.name}${targetStudent.classLevel ? ` (${targetStudent.classLevel})` : ""}` : "രക്ഷിതാവിന്റെ പുതിയ PIN"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsResetPinOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                {targetStudent && (
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-extrabold text-slate-900 block truncate">{targetStudent.name}</span>
                      <span className="text-[11px] text-slate-500">
                        {targetStudent.classLevel} {targetStudent.division ? `· ഡിവിഷൻ ${targetStudent.division}` : ""}
                      </span>
                    </div>
                    {classUsthad && (
                      <span className="text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border shrink-0">
                        ഉസ്താദ്: {classUsthad.name}
                      </span>
                    )}
                  </div>
                )}

                {resetConfirmStep ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-3">
                    <div className="flex items-start gap-2 text-emerald-950 font-bold text-xs">
                      <Check className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-sm text-emerald-900">അപേക്ഷ വിജയകരമായി സമർപ്പിച്ചു!</p>
                        <p className="text-xs text-emerald-800/90 mt-1 leading-relaxed">
                          പുതിയ PIN (<span className="font-mono font-black">{resetNewPin}</span>) സദർ / ക്ലാസ് ഉസ്താദ് അംഗീകരിച്ച ഉടൻ നിലവിൽ വരും.
                        </p>
                      </div>
                    </div>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>ഉസ്താദിനെ WhatsApp വഴി അറിയിക്കുക</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setIsResetPinOpen(false)}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-slate-700 font-extrabold text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      ശരി, പൂർത്തിയായി
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          പുതിയ PIN നൽകുക (4-8 അക്കം) *
                        </label>
                        <input
                          type="text"
                          maxLength={8}
                          value={resetNewPin}
                          onChange={(e) => setResetNewPin(e.target.value)}
                          placeholder="ഉദാ: 4829"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono font-bold tracking-widest text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          പുതിയ PIN ആവർത്തിക്കുക *
                        </label>
                        <input
                          type="text"
                          maxLength={8}
                          value={resetConfirmPin}
                          onChange={(e) => setResetConfirmPin(e.target.value)}
                          placeholder="ഉദാ: 4829"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono font-bold tracking-widest text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {resetError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 font-bold flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                        <span>{resetError}</span>
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={isResettingPin || !resetNewPin || !resetConfirmPin}
                        onClick={handleConfirmPinReset}
                        className={`w-full min-h-[46px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-65 transition ${isResettingPin ? "btn-saving-active" : ""}`}
                      >
                        <SavingButtonContent
                          isSaving={isResettingPin}
                          savingLabel="സമർപ്പിക്കുന്നു..."
                          idleLabel="അപേക്ഷ സമർപ്പിക്കുക (Request PIN Reset)"
                          icon={<KeyRound className="w-4 h-4 shrink-0" />}
                        />
                      </button>

                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[44px] px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-700" />
                        <span>ഉസ്താദിനെ WhatsApp വഴി അറിയിക്കുക</span>
                      </a>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================= MODAL: ANIMATED TICK SUBMISSION RECEIPT ========================= */}
      {tarbiyahReceiptData && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTarbiyahReceiptData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-sm w-full border border-slate-200 shadow-2xl overflow-hidden animate-tarbiyah-pop"
          >
            <div
              className={`px-5 pt-6 pb-4 text-center border-b border-slate-100 ${
                activeTarbiyahCycle?.uiStyle === "gamified"
                  ? "bg-gradient-to-b from-amber-50/95 via-emerald-50/60 to-white"
                  : "bg-gradient-to-b from-emerald-50/90 to-white"
              }`}
            >
              <div
                className={`w-20 h-20 mx-auto mb-3 rounded-full flex items-center justify-center ${
                  activeTarbiyahCycle?.uiStyle === "gamified" ? "bg-amber-100/90" : "bg-emerald-100/80"
                }`}
              >
                <svg
                  viewBox="0 0 72 72"
                  className="w-16 h-16"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="36"
                    cy="36"
                    r="31"
                    stroke="#059669"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    className="animate-tarbiyah-circle"
                  />
                  <path
                    d="M22 37.5L31.5 47L50 26.5"
                    stroke="#059669"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-tarbiyah-check"
                  />
                </svg>
              </div>
              <p className="text-[11px] font-bold text-slate-500 truncate">
                {tarbiyahReceiptData.madrasaName}
              </p>
              <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                തർബിയ്യത്ത് സമർപ്പിച്ചു
              </h3>
              <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                {dataSourceMode === "demo"
                  ? "✓ ഡെമോ പ്രിവ്യൂവിൽ രേഖപ്പെടുത്തി"
                  : dataSourceMode === "local"
                  ? "✓ ലോക്കൽ ഹബ്ബിൽ സേവ് ആയി"
                  : "✓ സർവറിൽ സുരക്ഷിതമായി സേവ് ആയി"}
              </p>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 text-xs">
              <div className="divide-y divide-slate-200/80 border border-slate-200 rounded-2xl bg-slate-50/70 overflow-hidden">
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold shrink-0">വിലയിരുത്തൽ</span>
                  <span className="font-extrabold text-slate-900 text-right truncate">
                    {tarbiyahReceiptData.cycleTitle}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold shrink-0">വിദ്യാർത്ഥി</span>
                  <span className="font-extrabold text-slate-900 text-right truncate">
                    {tarbiyahReceiptData.studentName}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold shrink-0">ക്ലാസ്</span>
                  <span className="font-bold text-slate-800 text-right">
                    {tarbiyahReceiptData.classLevel}
                    {tarbiyahReceiptData.division ? ` · ഡിവിഷൻ ${tarbiyahReceiptData.division}` : ""}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold shrink-0">സമർപ്പിച്ചത്</span>
                  <span className="font-extrabold text-slate-900 text-right truncate">
                    {tarbiyahReceiptData.parentEvaluatorName}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold shrink-0">സമയവും തീയതിയും</span>
                  <span className="font-mono font-bold text-slate-900 text-right tabular-nums">
                    {formatReceiptDateTime(tarbiyahReceiptData.submittedAtIso)}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-emerald-50/70">
                  <span className="text-emerald-900 font-bold shrink-0">രക്ഷിതാവിന്റെ സ്കോർ</span>
                  <span className="font-mono text-sm font-black text-emerald-700 tabular-nums">
                    {tarbiyahReceiptData.totalParentPoints} / {tarbiyahReceiptData.maxParentPoints}
                  </span>
                </div>
              </div>

              <p className="text-[11px] font-medium text-slate-500 text-center leading-relaxed">
                ഈ രസീത് സ്ക്രീൻഷോട്ട് എടുത്ത് വാട്സാപ്പ് ഗ്രൂപ്പിലേക്കോ ഉസ്താദിനോ അയച്ചുകൊടുക്കാവുന്നതാണ്.
              </p>

              <button
                type="button"
                onClick={() => setTarbiyahReceiptData(null)}
                className="w-full min-h-[44px] rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs cursor-pointer transition shadow-2xs"
              >
                ശരി, അടയ്ക്കുക
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================= MODAL: PAST TARBIYAH ASSESSMENTS PICKER ========================= */}
      {isTarbiyahHistoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsTarbiyahHistoryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>തർബിയ്യത്ത് വിലയിരുത്തലുകൾ തിരഞ്ഞെടുക്കുക</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  കാണേണ്ട മുൻകാല വിലയിരുത്തലോ നിലവിലേതോ തിരഞ്ഞെടുക്കുക
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTarbiyahHistoryOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 text-xs">
              {[...visibleTarbiyahCyclesList].reverse().map((cycleItem, idx) => {
                const isSelected = cycleItem.id === activeTarbiyahCycle?.id;
                const isCurrentDefault = cycleItem.id === defaultTarbiyahCycleId;
                const isPub = cycleItem.isPublishedBySadar === true;
                const rec = cycleItem.record;
                return (
                  <button
                    key={cycleItem.id || idx}
                    type="button"
                    onClick={() => {
                      if (cycleItem.id) setSelectedTarbiyahCycleId(cycleItem.id);
                      setIsTarbiyahHistoryOpen(false);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left transition flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-emerald-50 border-emerald-400"
                        : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900 truncate">
                          {cycleItem.title || `${cycleItem.cycleNumber || 1}-ാം ഘട്ട വിലയിരുത്തൽ`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-semibold truncate">
                        {isCurrentDefault ? "നിലവിലെ വിലയിരുത്തൽ" : "മുൻകാല വിലയിരുത്തൽ"}
                        {" · "}
                        {cycleItem.frequency === "one_time" ? "ഒറ്റത്തവണ" : "ആവർത്തിച്ചുള്ളത്"}
                        {" · "}
                        {isPub
                          ? "ഫലം പ്രസിദ്ധീകരിച്ചു"
                          : rec?.parentVerified
                          ? "സമർപ്പിച്ചു"
                          : "സമർപ്പിച്ചിട്ടില്ല"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {isPub && rec ? (
                        <span className="font-mono font-extrabold text-emerald-700 tabular-nums block">
                          {rec.percentage ?? 0}%
                        </span>
                      ) : rec?.parentVerified ? (
                        <span className="font-mono font-bold text-emerald-700 tabular-nums block">
                          {rec.totalParentPoints ?? 0}/{rec.maxParentPoints ?? 0}
                        </span>
                      ) : null}
                      {isSelected && (
                        <span className="text-[10px] font-extrabold text-emerald-700">തിരഞ്ഞെടുത്തത്</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================= MODAL: PUBLISHED RECURRING PROGRESS COMPARISON ========================= */}
      {isTarbiyahCompareOpen && (() => {
        const baseCycle =
          publishedRecurringCycles.find((c) => c.id === compareBaseCycleId) ||
          publishedRecurringCycles[0];
        const targetCycle =
          publishedRecurringCycles.find((c) => c.id === compareTargetCycleId) ||
          publishedRecurringCycles[publishedRecurringCycles.length - 1];

        if (!baseCycle || !targetCycle) return null;

        const baseRec = baseCycle.record;
        const targetRec = targetCycle.record;

        const baseParent = baseRec?.totalParentPoints ?? 0;
        const targetParent = targetRec?.totalParentPoints ?? 0;
        const baseMaxParent = baseRec?.maxParentPoints ?? 0;
        const targetMaxParent = targetRec?.maxParentPoints ?? 0;
        const deltaParent = targetParent - baseParent;

        const baseTeacher = baseRec?.totalTeacherPoints ?? 0;
        const targetTeacher = targetRec?.totalTeacherPoints ?? 0;
        const baseMaxTeacher = baseRec?.maxTeacherPoints ?? 0;
        const targetMaxTeacher = targetRec?.maxTeacherPoints ?? 0;
        const deltaTeacher = targetTeacher - baseTeacher;

        const basePct = baseRec?.percentage ?? 0;
        const targetPct = targetRec?.percentage ?? 0;
        const deltaPct = targetPct - basePct;
        const isSameCycleSelected = baseCycle.id === targetCycle.id;

        const findMatchingQuestion = (list: TarbiyahQuestion[], q: TarbiyahQuestion) => {
          const byId = list.find((item) => item.id === q.id);
          if (byId) return byId;
          const normTitle = (q.titleMl || "").trim().toLowerCase();
          return list.find((item) => (item.titleMl || "").trim().toLowerCase() === normTitle);
        };

        const buildGroupRows = (role: "parent" | "teacher") => {
          const filterFn = role === "parent" ? isTarbiyahParentQuestion : isTarbiyahTeacherQuestion;
          const baseQs = (baseCycle.questions || []).filter(filterFn);
          const targetQs = (targetCycle.questions || []).filter(filterFn);

          return targetQs.map((tq) => {
            const bq = findMatchingQuestion(baseQs, tq);
            const tVal =
              role === "parent"
                ? targetRec?.parentScores?.[tq.id] ?? 0
                : targetRec?.teacherScores?.[tq.id] ?? 0;
            const bVal = bq
              ? role === "parent"
                ? baseRec?.parentScores?.[bq.id] ?? 0
                : baseRec?.teacherScores?.[bq.id] ?? 0
              : null;
            const maxPts = computeTarbiyahQuestionMaxPoints(tq);
            const delta = bVal !== null ? tVal - bVal : null;
            return {
              id: tq.id,
              titleMl: tq.titleMl,
              maxPts,
              bVal,
              tVal,
              delta,
            };
          });
        };

        const parentRows = buildGroupRows("parent");
        const teacherRows = buildGroupRows("teacher");

        const renderDeltaBadge = (delta: number | null, suffix = "") => {
          if (delta === null) return <span className="text-[11px] text-slate-400 font-semibold">പുതിയത്</span>;
          if (delta > 0) {
            return (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-emerald-700 font-mono tabular-nums">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>+{delta}{suffix}</span>
              </span>
            );
          }
          if (delta < 0) {
            return (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-rose-700 font-mono tabular-nums">
                <TrendingDown className="w-3.5 h-3.5" />
                <span>{delta}{suffix}</span>
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-slate-500 font-mono tabular-nums">
              <Minus className="w-3 h-3" />
              <span>0{suffix}</span>
            </span>
          );
        };

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsTarbiyahCompareOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-t-2xl sm:rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <GitCompareArrows className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>പ്രസിദ്ധീകരിച്ച വിലയിരുത്തലുകളുടെ താരതമ്യം</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    സദർ ഉസ്താദ് പ്രസിദ്ധീകരിച്ച ആവർത്തിച്ചുള്ള വിലയിരുത്തലുകൾ മാത്രം
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsTarbiyahCompareOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
                {/* Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">മുൻ വിലയിരുത്തൽ</label>
                    <select
                      value={baseCycle.id || ""}
                      onChange={(e) => setCompareBaseCycleId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 outline-none focus:border-indigo-600"
                    >
                      {publishedRecurringCycles.map((c, i) => (
                        <option key={c.id || i} value={c.id || ""} disabled={c.id === targetCycle.id && publishedRecurringCycles.length > 1}>
                          {c.title || `${c.cycleNumber || i + 1}-ാം ഘട്ടം`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">പുതിയ വിലയിരുത്തൽ</label>
                    <select
                      value={targetCycle.id || ""}
                      onChange={(e) => setCompareTargetCycleId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 outline-none focus:border-indigo-600"
                    >
                      {publishedRecurringCycles.map((c, i) => (
                        <option key={c.id || i} value={c.id || ""} disabled={c.id === baseCycle.id && publishedRecurringCycles.length > 1}>
                          {c.title || `${c.cycleNumber || i + 1}-ാം ഘട്ടം`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {isSameCycleSelected && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-semibold">
                    വ്യത്യാസം കാണുന്നതിന് രണ്ട് വ്യത്യസ്ത വിലയിരുത്തലുകൾ തെരഞ്ഞെടുക്കുക.
                  </p>
                )}

                {/* Overall Score Summary */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 block">രക്ഷിതാവ്</span>
                    <div className="font-mono font-extrabold text-slate-900 tabular-nums text-[11px] sm:text-xs">
                      {baseParent}{baseMaxParent > 0 ? `/${baseMaxParent}` : ""} → {targetParent}{targetMaxParent > 0 ? `/${targetMaxParent}` : ""}
                    </div>
                    {renderDeltaBadge(deltaParent)}
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 block">ഉസ്താദ്</span>
                    <div className="font-mono font-extrabold text-slate-900 tabular-nums text-[11px] sm:text-xs">
                      {baseTeacher}{baseMaxTeacher > 0 ? `/${baseMaxTeacher}` : ""} → {targetTeacher}{targetMaxTeacher > 0 ? `/${targetMaxTeacher}` : ""}
                    </div>
                    {renderDeltaBadge(deltaTeacher)}
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1">
                    <span className="text-[10px] font-bold text-indigo-800 block">ആകെ %</span>
                    <div className="font-mono font-extrabold text-indigo-950 tabular-nums text-[11px] sm:text-xs">
                      {basePct}% → {targetPct}%
                    </div>
                    {renderDeltaBadge(deltaPct, "%")}
                  </div>
                </div>

                {/* Question-by-Question Parent Breakdown */}
                {parentRows.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-extrabold text-slate-900">രക്ഷിതാവിന്റെ ചോദ്യങ്ങളിലെ മാറ്റം</h4>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                      {parentRows.map((row, idx) => (
                        <div key={row.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800 block leading-snug">
                              {idx + 1}. {row.titleMl}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                              {row.bVal !== null ? `${row.bVal} → ` : ""}
                              {row.tVal} / {row.maxPts}
                            </span>
                          </div>
                          <div className="shrink-0">{renderDeltaBadge(row.delta)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Question-by-Question Teacher Breakdown */}
                {teacherRows.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-extrabold text-slate-900">ഉസ്താദിന്റെ ചോദ്യങ്ങളിലെ മാറ്റം</h4>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                      {teacherRows.map((row, idx) => (
                        <div key={row.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800 block leading-snug">
                              {idx + 1}. {row.titleMl}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                              {row.bVal !== null ? `${row.bVal} → ` : ""}
                              {row.tVal} / {row.maxPts}
                            </span>
                          </div>
                          <div className="shrink-0">{renderDeltaBadge(row.delta)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsTarbiyahCompareOpen(false)}
                  className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs cursor-pointer"
                >
                  അടയ്ക്കുക
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <TarbiyahFlyingParticles particles={floatingParticles} />
      <TarbiyahConfettiCanvas burstKey={gamifiedConfettiKey} />
    </div>
  );
}
