import type {
  StudentTarbiyahRecord,
  TarbiyahCycle,
  TarbiyahPeriodLogEntry,
  TarbiyahPublishCheckpoint,
  TarbiyahQuestion,
  TarbiyahQuestionCadence,
} from "../types";

export function getQuestionCadence(q: Partial<TarbiyahQuestion> | null | undefined): TarbiyahQuestionCadence {
  if (!q) return "term";
  if (q.cadence === "daily" || q.cadence === "weekly" || q.cadence === "term") {
    return q.cadence;
  }
  if (q.id === "p_namaz" || q.answerType === "namaz_options") {
    return "daily";
  }
  return "term";
}

export function getCadenceLabelMl(cadence: TarbiyahQuestionCadence): string {
  if (cadence === "daily") return "പ്രതിദിനം";
  if (cadence === "weekly") return "ആഴ്ചതോറും";
  return "ടേം അടിസ്ഥാനം";
}

export function getCadenceShortMl(cadence: TarbiyahQuestionCadence): string {
  if (cadence === "daily") return "പ്രതിദിനം";
  if (cadence === "weekly") return "ആഴ്ചതോറും";
  return "ടേം";
}

export function getIstWallDate(nowMs: number = Date.now()): Date {
  const ist = new Date(nowMs + 330 * 60 * 1000);
  return new Date(
    ist.getUTCFullYear(),
    ist.getUTCMonth(),
    ist.getUTCDate(),
    ist.getUTCHours(),
    ist.getUTCMinutes(),
    ist.getUTCSeconds(),
    ist.getUTCMilliseconds()
  );
}

export function getLocalIsoWeekKey(dateInput?: Date): string {
  const d = dateInput ? new Date(dateInput.getTime()) : getIstWallDate();
  const localMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayNum = localMidnight.getDay() || 7;
  localMidnight.setDate(localMidnight.getDate() + 4 - dayNum);
  const yearStart = new Date(localMidnight.getFullYear(), 0, 1);
  const weekNo = Math.ceil(((localMidnight.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${localMidnight.getFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getLocalPeriodKey(cadence: TarbiyahQuestionCadence, dateInput?: Date): string {
  const d = dateInput || getIstWallDate();
  if (cadence === "daily") {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  if (cadence === "weekly") {
    return getLocalIsoWeekKey(d);
  }
  return "term";
}

export function formatPeriodKeyMl(periodKey: string): string {
  if (!periodKey || periodKey === "term") return "ഈ ടേം";
  if (/^\d{4}-W\d{2}$/.test(periodKey)) {
    const [yr, wk] = periodKey.split("-W");
    return `${yr} · ആഴ്ച ${Number(wk)}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(periodKey)) {
    const [y, m, d] = periodKey.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const today = getLocalPeriodKey("daily");
    if (periodKey === today) return "ഇന്ന്";
    return dt.toLocaleDateString("ml-IN", { day: "numeric", month: "short" });
  }
  return periodKey;
}

export function computeQuestionBaseMaxPoints(q: TarbiyahQuestion): number {
  if (!q) return 0;
  if (q.answerType === "namaz_options") {
    if (Array.isArray(q.options) && q.options.length > 0) {
      return Math.max(...q.options.map((o) => Number(o.points) || 0), 0);
    }
    return Number(q.maxPoints) || 10;
  }
  if ((q.answerType === "mcq_points" || q.answerType === "grade_pills" || q.answerType === "yes_no") && Array.isArray(q.options) && q.options.length > 0) {
    return Math.max(...q.options.map((o) => Number(o.points) || 0), 0);
  }
  if (q.answerType === "stars") {
    if (q.pointsPerStar != null) {
      const sc = Number(q.starCount) || 5;
      const pps = Number(q.pointsPerStar) || 1;
      return Number(q.maxPoints) > 0 ? Number(q.maxPoints) : sc * pps;
    }
    return Number(q.maxPoints) > 0 ? Number(q.maxPoints) : (Number(q.starCount) || 5);
  }
  return Number(q.maxPoints) || 5;
}

export function computeQuestionBonusMaxPoints(q: TarbiyahQuestion): number {
  if (q?.bonusConfig?.enabled && Number(q.bonusConfig.points) > 0) {
    return Number(q.bonusConfig.points);
  }
  return 0;
}

export function getLoggedPeriodCountForQuestion(
  rec: Partial<StudentTarbiyahRecord> | null | undefined,
  side: "parent" | "teacher",
  questionId: string,
  cadence: TarbiyahQuestionCadence
): number {
  if (cadence === "term") return 1;
  const sideLogs = rec?.periodLogs?.[side];
  if (!sideLogs) return 0;
  let count = 0;
  Object.entries(sideLogs).forEach(([pk, qMap]) => {
    if (cadence === "daily" && /^\d{4}-\d{2}-\d{2}$/.test(pk) && qMap?.[questionId]) {
      count++;
    } else if (cadence === "weekly" && /^\d{4}-W\d{2}$/.test(pk) && qMap?.[questionId]) {
      count++;
    }
  });
  return count;
}

export function sortQuestionsPinnedFirst<T extends Partial<TarbiyahQuestion>>(list: T[]): T[] {
  return [...(list || [])].sort((a, b) => {
    const pinDiff = (b?.pinned ? 1 : 0) - (a?.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return (Number(a?.order) || 0) - (Number(b?.order) || 0);
  });
}

export interface ProgramWeekSlot {
  weekKey: string;
  index: number;
  startYmd: string;
  endYmd: string;
  labelMl: string;
  rangeLabel: string;
}

function formatYmdShortMl(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dt.toLocaleDateString("ml-IN", { day: "numeric", month: "short" });
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function enumerateProgramWeeks(startDate?: string, endDate?: string): ProgramWeekSlot[] {
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startDate || "").trim());
  const eMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(endDate || "").trim());
  const startDt = sMatch
    ? new Date(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]))
    : new Date();
  const endDt = eMatch
    ? new Date(Number(eMatch[1]), Number(eMatch[2]) - 1, Number(eMatch[3]))
    : new Date(startDt.getTime() + 30 * 86400000);

  if (endDt.getTime() < startDt.getTime()) return [];

  const slots: ProgramWeekSlot[] = [];
  const seen = new Map<string, ProgramWeekSlot>();
  const cursor = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
  let guard = 0;

  while (cursor.getTime() <= endDt.getTime() && guard < 420) {
    guard++;
    const wk = getLocalIsoWeekKey(cursor);
    const ymd = toYmd(cursor);
    const existing = seen.get(wk);
    if (existing) {
      existing.endYmd = ymd;
      existing.rangeLabel = `${formatYmdShortMl(existing.startYmd)} – ${formatYmdShortMl(ymd)}`;
    } else if (slots.length < 60) {
      const slot: ProgramWeekSlot = {
        weekKey: wk,
        index: slots.length + 1,
        startYmd: ymd,
        endYmd: ymd,
        labelMl: `ആഴ്ച ${slots.length + 1}`,
        rangeLabel: formatYmdShortMl(ymd),
      };
      seen.set(wk, slot);
      slots.push(slot);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return slots;
}

export interface ProgramDaySlot {
  ymd: string;
  index: number;
  dayOfWeek: number;
  labelMl: string;
  dateLabel: string;
  weekdayMl: string;
  monthKey: string;
  monthLabelMl: string;
}

export function enumerateProgramDays(startDate?: string, endDate?: string): ProgramDaySlot[] {
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startDate || "").trim());
  const eMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(endDate || "").trim());
  const startDt = sMatch
    ? new Date(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]))
    : new Date();
  const endDt = eMatch
    ? new Date(Number(eMatch[1]), Number(eMatch[2]) - 1, Number(eMatch[3]))
    : new Date(startDt.getTime() + 30 * 86400000);

  if (endDt.getTime() < startDt.getTime()) return [];

  const slots: ProgramDaySlot[] = [];
  const cursor = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
  let guard = 0;

  while (cursor.getTime() <= endDt.getTime() && guard < 420) {
    guard++;
    const ymd = toYmd(cursor);
    const dayOfWeek = cursor.getDay();
    const monthKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    const monthLabelMl = cursor.toLocaleDateString("ml-IN", { month: "long", year: "numeric" });
    slots.push({
      ymd,
      index: slots.length + 1,
      dayOfWeek,
      labelMl: `ദിവസം ${slots.length + 1}`,
      dateLabel: formatYmdShortMl(ymd),
      weekdayMl: WEEKDAY_LABELS_ML[dayOfWeek] || "ഞായർ",
      monthKey,
      monthLabelMl,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return slots;
}

export interface RolePeriodBreakdown {
  totalQuestions: number;
  dailyQuestions: number;
  weeklyQuestions: number;
  termQuestions: number;
  expectedEntries: number;
}

export interface ProgramPeriodSummary {
  startYmd: string;
  endYmd: string;
  totalDays: number;
  skippedDaysCount: number;
  activeDays: number;
  totalWeeks: number;
  skippedWeeksCount: number;
  activeWeeks: number;
  parent: RolePeriodBreakdown;
  teacher: RolePeriodBreakdown;
}

export function computeProgramPeriodSummary(params: {
  startDate?: string;
  endDate?: string;
  questions?: TarbiyahQuestion[] | null;
  skippedDates?: string[];
  skippedWeeks?: string[];
  dailyEnabled?: boolean;
  weeklyEnabled?: boolean;
  termEnabled?: boolean;
}): ProgramPeriodSummary {
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(params.startDate || "").trim());
  const eMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(params.endDate || "").trim());
  const startDt = sMatch
    ? new Date(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]))
    : new Date();
  const endDt = eMatch
    ? new Date(Number(eMatch[1]), Number(eMatch[2]) - 1, Number(eMatch[3]))
    : new Date(startDt.getTime() + 30 * 86400000);

  const skippedDateSet = new Set(params.skippedDates || []);
  let totalDays = 0;
  let skippedDaysCount = 0;

  if (endDt.getTime() >= startDt.getTime()) {
    const cursor = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
    let guard = 0;
    while (cursor.getTime() <= endDt.getTime() && guard < 420) {
      guard++;
      totalDays++;
      if (skippedDateSet.has(toYmd(cursor))) {
        skippedDaysCount++;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  const activeDays = Math.max(0, totalDays - skippedDaysCount);
  const weeks = enumerateProgramWeeks(params.startDate, params.endDate);
  const skippedWeekSet = new Set(params.skippedWeeks || []);
  const totalWeeks = weeks.length;
  const skippedWeeksCount = weeks.filter((w) => skippedWeekSet.has(w.weekKey)).length;
  const activeWeeks = Math.max(0, totalWeeks - skippedWeeksCount);

  const activeQuestions = (Array.isArray(params.questions) ? params.questions : []).filter(
    (q) => q && q.enabled !== false
  );

  const dailyOn = params.dailyEnabled !== false;
  const weeklyOn = params.weeklyEnabled !== false;
  const termOn = params.termEnabled !== false;

  const parent: RolePeriodBreakdown = {
    totalQuestions: 0,
    dailyQuestions: 0,
    weeklyQuestions: 0,
    termQuestions: 0,
    expectedEntries: 0,
  };
  const teacher: RolePeriodBreakdown = {
    totalQuestions: 0,
    dailyQuestions: 0,
    weeklyQuestions: 0,
    termQuestions: 0,
    expectedEntries: 0,
  };

  activeQuestions.forEach((q) => {
    const cad = getQuestionCadence(q);
    if (q.target === "parent" || q.target === "both") {
      parent.totalQuestions++;
      if (cad === "daily") parent.dailyQuestions++;
      else if (cad === "weekly") parent.weeklyQuestions++;
      else parent.termQuestions++;
    }
    if (q.target === "teacher" || q.target === "both") {
      teacher.totalQuestions++;
      if (cad === "daily") teacher.dailyQuestions++;
      else if (cad === "weekly") teacher.weeklyQuestions++;
      else teacher.termQuestions++;
    }
  });

  parent.expectedEntries =
    (dailyOn ? parent.dailyQuestions * activeDays : 0) +
    (weeklyOn ? parent.weeklyQuestions * activeWeeks : 0) +
    (termOn ? parent.termQuestions : 0);

  teacher.expectedEntries =
    (dailyOn ? teacher.dailyQuestions * activeDays : 0) +
    (weeklyOn ? teacher.weeklyQuestions * activeWeeks : 0) +
    (termOn ? teacher.termQuestions : 0);

  return {
    startYmd: toYmd(startDt),
    endYmd: toYmd(endDt),
    totalDays,
    skippedDaysCount,
    activeDays,
    totalWeeks,
    skippedWeeksCount,
    activeWeeks,
    parent,
    teacher,
  };
}

export function mergeSidePeriodSubmission(params: {
  questions: TarbiyahQuestion[];
  existingRec?: StudentTarbiyahRecord | null;
  side: "parent" | "teacher";
  periodBaseScores: Record<string, number>;
  periodBonusChecked: Record<string, boolean>;
  studentMeta: {
    studentId: string;
    studentName: string;
    classLevel: string;
    division?: string;
    rollNo?: string;
    admissionNumber?: string;
  };
  evaluatorName?: string;
  nowIso?: string;
  skippedDates?: string[];
  skippedWeeks?: string[];
  cycle?: Partial<TarbiyahCycle> | null;
}): StudentTarbiyahRecord {
  const {
    questions,
    existingRec,
    side,
    periodBaseScores,
    periodBonusChecked,
    studentMeta,
    evaluatorName,
    nowIso = new Date().toISOString(),
  } = params;

  const activeQuestions = (questions || []).filter((q) => q && q.enabled !== false);
  const existingPeriodLogs = existingRec?.periodLogs || {};
  const nextSidePeriodLogs: Record<string, Record<string, TarbiyahPeriodLogEntry>> = {
    ...(existingPeriodLogs[side] || {}),
  };

  const todayKey = getLocalPeriodKey("daily");
  const weekKey = params.cycle ? resolveActiveWeeklyPeriodKey(params.cycle, side) : getLocalPeriodKey("weekly");

  const nextScores: Record<string, number> = {
    ...(side === "parent" ? existingRec?.parentScores : existingRec?.teacherScores),
  };
  const nextBonusScores: Record<string, number> = {
    ...(side === "parent" ? existingRec?.parentBonusScores : existingRec?.teacherBonusScores),
  };

  activeQuestions.forEach((q) => {
    const appliesToSide =
      q.target === "both" || (side === "parent" ? q.target === "parent" : q.target === "teacher");
    if (!appliesToSide) return;

    const cadence = getQuestionCadence(q);
    const hasIncomingScore = periodBaseScores[q.id] !== undefined;
    const baseScore = Number(periodBaseScores[q.id] ?? 0) || 0;
    const bonusPts =
      q.bonusConfig?.enabled && periodBonusChecked[q.id] ? Number(q.bonusConfig.points) || 0 : 0;

    if (cadence === "daily" || cadence === "weekly") {
      const pk = cadence === "daily" ? todayKey : weekKey;
      if (hasIncomingScore || periodBonusChecked[q.id] !== undefined) {
        nextSidePeriodLogs[pk] = {
          ...(nextSidePeriodLogs[pk] || {}),
          [q.id]: {
            score: baseScore,
            bonusScore: bonusPts,
            updatedAt: nowIso,
          },
        };
      }
      // Sum across all matching periods in nextSidePeriodLogs
      let sumBase = 0;
      let sumBonus = 0;
      let foundPeriod = false;
      Object.entries(nextSidePeriodLogs).forEach(([logKey, qMap]) => {
        const matchesCadence =
          (cadence === "daily" && /^\d{4}-\d{2}-\d{2}$/.test(logKey)) ||
          (cadence === "weekly" && /^\d{4}-W\d{2}$/.test(logKey));
        if (matchesCadence && qMap?.[q.id]) {
          foundPeriod = true;
          sumBase += Number(qMap[q.id].score) || 0;
          sumBonus += Number(qMap[q.id].bonusScore) || 0;
        }
      });
      if (foundPeriod) {
        nextScores[q.id] = sumBase;
        if (q.bonusConfig?.enabled) {
          nextBonusScores[q.id] = sumBonus;
        }
      } else if (hasIncomingScore) {
        nextScores[q.id] = baseScore;
        if (q.bonusConfig?.enabled) nextBonusScores[q.id] = bonusPts;
      }
    } else {
      if (hasIncomingScore) {
        nextScores[q.id] = baseScore;
      }
      if (q.bonusConfig?.enabled && periodBonusChecked[q.id] !== undefined) {
        nextBonusScores[q.id] = bonusPts;
      }
    }
  });

  const parentPeriodLogs = side === "parent" ? nextSidePeriodLogs : existingPeriodLogs.parent;
  const teacherPeriodLogs = side === "teacher" ? nextSidePeriodLogs : existingPeriodLogs.teacher;

  const finalParentScores = side === "parent" ? nextScores : { ...(existingRec?.parentScores || {}) };
  const finalTeacherScores = side === "teacher" ? nextScores : { ...(existingRec?.teacherScores || {}) };
  const finalParentBonus = side === "parent" ? nextBonusScores : { ...(existingRec?.parentBonusScores || {}) };
  const finalTeacherBonus = side === "teacher" ? nextBonusScores : { ...(existingRec?.teacherBonusScores || {}) };

  let totalParentPoints = 0;
  let maxParentPoints = 0;
  let totalTeacherPoints = 0;
  let maxTeacherPoints = 0;
  let bonusPointsTotal = 0;

  const skippedDatesSet = new Set(params.skippedDates || []);
  const skippedWeeksSet = new Set(params.skippedWeeks || []);

  activeQuestions.forEach((q) => {
    const cadence = getQuestionCadence(q);
    const qBaseMax = computeQuestionBaseMaxPoints(q);
    const qBonusMax = computeQuestionBonusMaxPoints(q);

    if (q.target === "parent" || q.target === "both") {
      const earnedBase = Number(finalParentScores[q.id]) || 0;
      const earnedBonus = Number(finalParentBonus[q.id]) || 0;
      totalParentPoints += earnedBase + earnedBonus;
      bonusPointsTotal += earnedBonus;

      if (cadence === "daily" || cadence === "weekly") {
        let pCount = 0;
        Object.entries(parentPeriodLogs || {}).forEach(([pk, qMap]) => {
          const isSkipped =
            (cadence === "daily" && skippedDatesSet.has(pk)) ||
            (cadence === "weekly" && skippedWeeksSet.has(pk));
          if (isSkipped) return;
          const ok =
            (cadence === "daily" && /^\d{4}-\d{2}-\d{2}$/.test(pk)) ||
            (cadence === "weekly" && /^\d{4}-W\d{2}$/.test(pk));
          if (ok && qMap?.[q.id]) pCount++;
        });
        const effPeriods = Math.max(1, pCount);
        maxParentPoints += qBaseMax * effPeriods + qBonusMax * effPeriods;
      } else {
        maxParentPoints += qBaseMax + qBonusMax;
      }
    }

    if (q.target === "teacher" || q.target === "both") {
      const earnedBase = Number(finalTeacherScores[q.id]) || 0;
      const earnedBonus = Number(finalTeacherBonus[q.id]) || 0;
      totalTeacherPoints += earnedBase + earnedBonus;
      bonusPointsTotal += earnedBonus;

      if (cadence === "daily" || cadence === "weekly") {
        let pCount = 0;
        Object.entries(teacherPeriodLogs || {}).forEach(([pk, qMap]) => {
          const isSkipped =
            (cadence === "daily" && skippedDatesSet.has(pk)) ||
            (cadence === "weekly" && skippedWeeksSet.has(pk));
          if (isSkipped) return;
          const ok =
            (cadence === "daily" && /^\d{4}-\d{2}-\d{2}$/.test(pk)) ||
            (cadence === "weekly" && /^\d{4}-W\d{2}$/.test(pk));
          if (ok && qMap?.[q.id]) pCount++;
        });
        const effPeriods = Math.max(1, pCount);
        maxTeacherPoints += qBaseMax * effPeriods + qBonusMax * effPeriods;
      } else {
        maxTeacherPoints += qBaseMax + qBonusMax;
      }
    }
  });

  const totalScore = totalParentPoints + totalTeacherPoints;
  const maxTotalScore = maxParentPoints + maxTeacherPoints;
  const percentage = maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 100) : 0;

  return {
    ...(existingRec || {
      studentId: studentMeta.studentId,
      studentName: studentMeta.studentName,
      classLevel: studentMeta.classLevel,
      division: studentMeta.division,
      rollNo: studentMeta.rollNo,
      admissionNumber: studentMeta.admissionNumber,
      parentVerified: false,
    }),
    studentId: studentMeta.studentId,
    studentName: studentMeta.studentName || existingRec?.studentName || "",
    classLevel: studentMeta.classLevel || existingRec?.classLevel || "",
    division: studentMeta.division ?? existingRec?.division,
    rollNo: studentMeta.rollNo ?? existingRec?.rollNo,
    admissionNumber: studentMeta.admissionNumber ?? existingRec?.admissionNumber,
    parentScores: finalParentScores,
    parentBonusScores: finalParentBonus,
    teacherScores: finalTeacherScores,
    teacherBonusScores: finalTeacherBonus,
    periodLogs: {
      ...(parentPeriodLogs ? { parent: parentPeriodLogs } : {}),
      ...(teacherPeriodLogs ? { teacher: teacherPeriodLogs } : {}),
    },
    ...(side === "parent"
      ? {
          parentVerified: true,
          parentEvaluatedAt: nowIso,
          parentEvaluatorName: evaluatorName || existingRec?.parentEvaluatorName || "രക്ഷിതാവ്",
        }
      : {
          teacherEvaluatedAt: nowIso,
          teacherEvaluatorName: evaluatorName || existingRec?.teacherEvaluatorName || "ഉസ്താദ്",
        }),
    totalParentPoints,
    maxParentPoints,
    totalTeacherPoints,
    maxTeacherPoints,
    bonusPointsTotal,
    totalScore,
    maxTotalScore,
    percentage,
  };
}

export interface StudentCumulativePublishBreakdown {
  hasPublishedHistory: boolean;
  checkpoints: Array<{
    id: string;
    label: string;
    publishedAt: string;
    totalScore: number;
    maxTotalScore: number;
    deltaScore: number;
    deltaMaxScore: number;
    periodScore: number;
    periodMaxScore: number;
    cumulativeScore: number;
    cumulativeMaxScore: number;
  }>;
  previousScore: number;
  previousMaxScore: number;
  latestDeltaScore: number;
  latestDeltaMaxScore: number;
  totalScore: number;
  totalMaxScore: number;
  unPublishedDeltaScore: number;
  unPublishedDeltaMaxScore: number;
  lastPublishedAt?: string;
}

export function computeStudentPublishBreakdown(
  publishHistory: TarbiyahPublishCheckpoint[] | undefined,
  classLevel: string,
  studentId: string,
  liveTotalScore: number,
  liveMaxTotalScore: number
): StudentCumulativePublishBreakdown {
  const relevant = (Array.isArray(publishHistory) ? publishHistory : [])
    .filter((cp) => cp && (cp.classLevel === "ALL" || cp.classLevel === classLevel))
    .slice()
    .sort((a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime());

  if (relevant.length === 0) {
    return {
      hasPublishedHistory: false,
      checkpoints: [],
      previousScore: 0,
      previousMaxScore: 0,
      latestDeltaScore: liveTotalScore,
      latestDeltaMaxScore: liveMaxTotalScore,
      totalScore: liveTotalScore,
      totalMaxScore: liveMaxTotalScore,
      unPublishedDeltaScore: 0,
      unPublishedDeltaMaxScore: 0,
    };
  }

  let runningPrev = 0;
  let runningPrevMax = 0;
  const checkpoints = relevant.map((cp) => {
    const snap = cp.studentTotals?.[studentId];
    const pSnap = cp.periodTotals?.[studentId];
    const snapScore = snap ? Number(snap.totalScore) || 0 : runningPrev;
    const snapMax = snap ? Number(snap.maxTotalScore) || 0 : runningPrevMax;
    const deltaScore = pSnap ? Number(pSnap.totalScore) || 0 : Math.max(0, snapScore - runningPrev);
    const deltaMaxScore = pSnap ? Number(pSnap.maxTotalScore) || 0 : Math.max(0, snapMax - runningPrevMax);
    runningPrev = snapScore;
    runningPrevMax = snapMax;
    return {
      id: cp.id,
      label: cp.label,
      publishedAt: cp.publishedAt,
      totalScore: snapScore,
      maxTotalScore: snapMax,
      deltaScore,
      deltaMaxScore,
      periodScore: deltaScore,
      periodMaxScore: deltaMaxScore,
      cumulativeScore: snapScore,
      cumulativeMaxScore: snapMax,
    };
  });

  const latest = checkpoints[checkpoints.length - 1];
  const prevCheckpoint = checkpoints.length >= 2 ? checkpoints[checkpoints.length - 2] : null;
  const previousScore = prevCheckpoint ? prevCheckpoint.totalScore : 0;
  const previousMaxScore = prevCheckpoint ? prevCheckpoint.maxTotalScore : 0;
  const latestDeltaScore = latest.periodScore;
  const latestDeltaMaxScore = latest.periodMaxScore;

  return {
    hasPublishedHistory: true,
    checkpoints,
    previousScore,
    previousMaxScore,
    latestDeltaScore,
    latestDeltaMaxScore,
    totalScore: Math.max(liveTotalScore, latest.totalScore),
    totalMaxScore: Math.max(liveMaxTotalScore, latest.maxTotalScore),
    unPublishedDeltaScore: Math.max(0, liveTotalScore - latest.totalScore),
    unPublishedDeltaMaxScore: Math.max(0, liveMaxTotalScore - latest.maxTotalScore),
    lastPublishedAt: latest.publishedAt,
  };
}

const WEEKDAY_LABELS_ML = ["ഞായർ", "തിങ്കൾ", "ചൊവ്വ", "ബുധൻ", "വ്യാഴം", "വെള്ളി", "ശനി"];

export function formatWeekdayMl(dayIndex: number): string {
  const safe = ((Number(dayIndex) || 0) % 7 + 7) % 7;
  return WEEKDAY_LABELS_ML[safe] || "ഞായർ";
}

function parseHHmmMinutes(hhmm?: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export function format12HourTime(hhmm?: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!m) return String(hhmm || "");
  const hh = Number(m[1]);
  const mm = m[2];
  const suffix = hh >= 12 ? "PM" : "AM";
  const hr12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hr12}:${mm} ${suffix}`;
}

function parseBoundaryMs(val?: string | null, isEnd: boolean = false): number | null {
  const s = String(val || "").trim();
  if (!s) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return Date.parse(`${y}-${m}-${d}T${isEnd ? "23:59:59.999" : "00:00:00.000"}+05:30`);
  }
  const naiveDt = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (naiveDt) {
    const [, y, m, d, hh, mm, ss] = naiveDt;
    return Date.parse(
      `${y}-${m}-${d}T${hh}:${mm}:${ss !== undefined ? ss : isEnd ? "59" : "00"}.${isEnd ? "999" : "000"}+05:30`
    );
  }
  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface TarbiyahCadenceAvailability {
  cadence: TarbiyahQuestionCadence;
  isOpen: boolean;
  status:
    | "open"
    | "upcoming"
    | "outside_daily_time"
    | "outside_weekly_days"
    | "expired"
    | "disabled"
    | "skipped";
  targetCountdown?: string;
  startDate?: string;
  endDate?: string;
  reasonMl: string;
  windowLabelMl: string;
}

export function getRoleDailyDefaultWindow(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  side: "parent" | "teacher"
): { startTime?: string; endTime?: string } {
  const sched = cycle?.cadenceSchedules?.daily;
  const roleStart = side === "parent" ? sched?.parentDailyStartTime : sched?.teacherDailyStartTime;
  const roleEnd = side === "parent" ? sched?.parentDailyEndTime : sched?.teacherDailyEndTime;
  if (roleStart && roleEnd) {
    return { startTime: roleStart, endTime: roleEnd };
  }
  const sharedStart = sched?.dailyStartTime || (cycle?.dailyTimeWindow?.enabled ? cycle.dailyTimeWindow.startTime : undefined);
  const sharedEnd = sched?.dailyEndTime || (cycle?.dailyTimeWindow?.enabled ? cycle.dailyTimeWindow.endTime : undefined);
  if (sharedStart && sharedEnd) {
    return { startTime: sharedStart, endTime: sharedEnd };
  }
  return {};
}

export function resolveQuestionDailyWindow(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  question: Partial<TarbiyahQuestion> | null | undefined,
  side: "parent" | "teacher"
): { startTime?: string; endTime?: string; isCustom: boolean } {
  const def = getRoleDailyDefaultWindow(cycle, side);
  const qWin = question?.dailyTimeBySide?.[side];
  if (qWin?.startTime && qWin?.endTime) {
    const matchesDef =
      Boolean(def.startTime && def.endTime) &&
      qWin.startTime === def.startTime &&
      qWin.endTime === def.endTime;
    return {
      startTime: qWin.startTime,
      endTime: qWin.endTime,
      isCustom: !matchesDef,
    };
  }
  return {
    startTime: def.startTime,
    endTime: def.endTime,
    isCustom: false,
  };
}

export function formatQuestionDailySummaryMl(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  question: Partial<TarbiyahQuestion> | null | undefined
): string {
  if (!question || getQuestionCadence(question) !== "daily") return "";
  const parts: string[] = [];
  if (question.target === "parent" || question.target === "both") {
    const pw = resolveQuestionDailyWindow(cycle, question, "parent");
    if (pw.startTime && pw.endTime) {
      parts.push(`രക്ഷിതാവ്: ${format12HourTime(pw.startTime)}–${format12HourTime(pw.endTime)}`);
    }
  }
  if (question.target === "teacher" || question.target === "both") {
    const tw = resolveQuestionDailyWindow(cycle, question, "teacher");
    if (tw.startTime && tw.endTime) {
      parts.push(`ഉസ്താദ്: ${format12HourTime(tw.startTime)}–${format12HourTime(tw.endTime)}`);
    }
  }
  return parts.join(" · ");
}

export interface ResolvedWeeklyWindow {
  startYmd?: string;
  endYmd?: string;
  startDay: number;
  endDay: number;
  startTime?: string;
  endTime?: string;
  isCustom: boolean;
}

export function getRoleWeeklyDefaultWindow(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  side: "parent" | "teacher"
): { startDay: number; endDay: number; startTime?: string; endTime?: string } {
  const sched = cycle?.cadenceSchedules?.weekly;
  const roleWin = side === "teacher" ? sched?.teacherWeeklyWindow : sched?.parentWeeklyWindow;
  const rawStartDay = roleWin?.startDay ?? sched?.weeklyStartDay ?? 4;
  const rawEndDay = roleWin?.endDay ?? sched?.weeklyEndDay ?? 5;
  return {
    startDay: ((Number(rawStartDay) % 7) + 7) % 7,
    endDay: ((Number(rawEndDay) % 7) + 7) % 7,
    ...(roleWin?.startTime ? { startTime: roleWin.startTime } : {}),
    ...(roleWin?.endTime ? { endTime: roleWin.endTime } : {}),
  };
}

export function resolveWeekEffectiveWindow(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  weekKey: string,
  side: "parent" | "teacher"
): ResolvedWeeklyWindow {
  const def = getRoleWeeklyDefaultWindow(cycle, side);
  const ov = cycle?.cadenceSchedules?.weekly?.weekOverrides?.[weekKey]?.[side];
  if (!ov) {
    return {
      startDay: def.startDay,
      endDay: def.endDay,
      ...(def.startTime ? { startTime: def.startTime } : {}),
      ...(def.endTime ? { endTime: def.endTime } : {}),
      isCustom: false,
    };
  }
  const hasAny = Boolean(
    ov.startYmd ||
      ov.endYmd ||
      ov.startDay !== undefined ||
      ov.endDay !== undefined ||
      ov.startTime ||
      ov.endTime
  );
  const sDay = ov.startDay !== undefined ? ((Number(ov.startDay) % 7) + 7) % 7 : def.startDay;
  const eDay = ov.endDay !== undefined ? ((Number(ov.endDay) % 7) + 7) % 7 : def.endDay;
  const startTime = ov.startTime !== undefined ? ov.startTime : def.startTime;
  const endTime = ov.endTime !== undefined ? ov.endTime : def.endTime;
  return {
    ...(ov.startYmd ? { startYmd: ov.startYmd } : {}),
    ...(ov.endYmd ? { endYmd: ov.endYmd } : {}),
    startDay: sDay,
    endDay: eDay,
    ...(startTime ? { startTime } : {}),
    ...(endTime ? { endTime } : {}),
    isCustom: hasAny,
  };
}

export function computeDefaultWeekDatesForSlot(
  wk: ProgramWeekSlot,
  startDay: number,
  endDay: number
): { startYmd: string; endYmd: string } {
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(wk.startYmd);
  if (!sMatch) {
    return { startYmd: wk.startYmd, endYmd: wk.endYmd };
  }
  const sDt = new Date(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]));
  const toIso = (d: number) => {
    const safe = ((Number(d) % 7) + 7) % 7;
    return safe === 0 ? 7 : safe;
  };
  const slotStartIso = toIso(sDt.getDay());
  const mondayDt = new Date(sDt.getFullYear(), sDt.getMonth(), sDt.getDate() - (slotStartIso - 1));

  const targetStartIso = toIso(startDay);
  const targetEndIso = toIso(endDay);
  const startOffset = targetStartIso - 1;
  const endOffset = targetEndIso >= targetStartIso ? targetEndIso - 1 : targetEndIso + 6;

  const candStartDt = new Date(mondayDt.getFullYear(), mondayDt.getMonth(), mondayDt.getDate() + startOffset);
  const candEndDt = new Date(mondayDt.getFullYear(), mondayDt.getMonth(), mondayDt.getDate() + endOffset);

  const clampYmd = (dt: Date) => {
    const ymd = toYmd(dt);
    if (ymd < wk.startYmd) return wk.startYmd;
    if (ymd > wk.endYmd) return wk.endYmd;
    return ymd;
  };

  const startYmd = clampYmd(candStartDt);
  let endYmd = clampYmd(candEndDt);
  if (endYmd < startYmd) endYmd = startYmd;
  return { startYmd, endYmd };
}

export function formatWeeklyWindowSummaryMl(win: ResolvedWeeklyWindow): string {
  const hasStartTime = Boolean(win.startTime);
  const hasEndTime = Boolean(win.endTime);
  const sTimeLbl = hasStartTime ? ` ${format12HourTime(win.startTime)}` : "";
  const eTimeLbl = hasEndTime ? ` ${format12HourTime(win.endTime)}` : "";

  if (win.startYmd && win.endYmd) {
    const sDate = formatYmdShortMl(win.startYmd);
    const eDate = formatYmdShortMl(win.endYmd);
    if (win.startYmd === win.endYmd) {
      return `${sDate}${hasStartTime && hasEndTime ? ` (${format12HourTime(win.startTime)} – ${format12HourTime(win.endTime)})` : ""}`;
    }
    return `${sDate}${sTimeLbl} – ${eDate}${eTimeLbl}`;
  }

  const sDayLbl = formatWeekdayMl(win.startDay);
  const eDayLbl = formatWeekdayMl(win.endDay);
  if (win.startDay === win.endDay) {
    return `${sDayLbl}${hasStartTime && hasEndTime ? ` (${format12HourTime(win.startTime)} – ${format12HourTime(win.endTime)})` : ""}`;
  }
  return `${sDayLbl}${sTimeLbl} – ${eDayLbl}${eTimeLbl}`;
}

function checkWeeklyWindowOpen(
  nowDt: Date,
  todayYmd: string,
  win: ResolvedWeeklyWindow
): boolean {
  const nowMin = nowDt.getHours() * 60 + nowDt.getMinutes();
  const sMin = parseHHmmMinutes(win.startTime);
  const eMin = parseHHmmMinutes(win.endTime);

  if (win.startYmd && win.endYmd) {
    const sYmd = win.startYmd <= win.endYmd ? win.startYmd : win.endYmd;
    const eYmd = win.startYmd <= win.endYmd ? win.endYmd : win.startYmd;
    if (todayYmd < sYmd || todayYmd > eYmd) return false;
    if (sYmd === eYmd) {
      if (sMin !== null && eMin !== null) {
        return sMin <= eMin ? nowMin >= sMin && nowMin <= eMin : nowMin >= sMin || nowMin <= eMin;
      }
      if (sMin !== null) return nowMin >= sMin;
      if (eMin !== null) return nowMin <= eMin;
      return true;
    }
    if (todayYmd === sYmd && sMin !== null && nowMin < sMin) return false;
    if (todayYmd === eYmd && eMin !== null && nowMin > eMin) return false;
    return true;
  }

  const startDay = win.startDay;
  const endDay = win.endDay;
  const todayDay = nowDt.getDay();
  const inDays =
    startDay <= endDay
      ? todayDay >= startDay && todayDay <= endDay
      : todayDay >= startDay || todayDay <= endDay;
  if (!inDays) return false;

  if (startDay === endDay) {
    if (sMin !== null && eMin !== null) {
      return sMin <= eMin ? nowMin >= sMin && nowMin <= eMin : nowMin >= sMin || nowMin <= eMin;
    }
    if (sMin !== null) return nowMin >= sMin;
    if (eMin !== null) return nowMin <= eMin;
    return true;
  }

  if (todayDay === startDay && sMin !== null && nowMin < sMin) return false;
  if (todayDay === endDay && eMin !== null && nowMin > eMin) return false;
  return true;
}

export function evaluateTarbiyahCadenceAvailability(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  cadence: TarbiyahQuestionCadence,
  nowMs: number = Date.now(),
  side?: "parent" | "teacher",
  question?: Partial<TarbiyahQuestion> | null
): TarbiyahCadenceAvailability {
  const sched = cycle?.cadenceSchedules?.[cadence];
  if (sched && sched.enabled === false) {
    return {
      cadence,
      isOpen: false,
      status: "disabled",
      reasonMl: `${getCadenceShortMl(cadence)} വിഭാഗം താൽക്കാലികമായി നിർത്തിവച്ചിരിക്കുന്നു.`,
      windowLabelMl: "നിർത്തിവച്ചു",
    };
  }

  const nowDt = getIstWallDate(nowMs);
  const todayYmd = getLocalPeriodKey("daily", nowDt);
  const currentWeekKey = getLocalPeriodKey("weekly", nowDt);
  const effSide: "parent" | "teacher" = side || "parent";

  if (cadence === "daily" && Array.isArray(sched?.skippedDates) && sched.skippedDates.includes(todayYmd)) {
    return {
      cadence,
      isOpen: false,
      status: "skipped",
      reasonMl: "ഇന്ന് അവധി / ഒഴിവാക്കിയ ദിവസമാണ് (Skipped Holiday).",
      windowLabelMl: "അവധി (ഒഴിവാക്കിയത്)",
    };
  }

  // Check if any non-skipped week has an exact custom date range matching todayYmd
  let shiftedDateOverrideWin: ResolvedWeeklyWindow | null = null;
  if (cadence === "weekly" && sched?.weekOverrides) {
    const skippedSet = new Set(sched.skippedWeeks || []);
    for (const [wkKey, roleMap] of Object.entries(sched.weekOverrides)) {
      if (skippedSet.has(wkKey)) continue;
      const ov = roleMap?.[effSide];
      if (ov?.startYmd && ov?.endYmd) {
        const sYmd = ov.startYmd <= ov.endYmd ? ov.startYmd : ov.endYmd;
        const eYmd = ov.startYmd <= ov.endYmd ? ov.endYmd : ov.startYmd;
        if (todayYmd >= sYmd && todayYmd <= eYmd) {
          shiftedDateOverrideWin = resolveWeekEffectiveWindow(cycle, wkKey, effSide);
          break;
        }
      }
    }
  }

  if (
    cadence === "weekly" &&
    !shiftedDateOverrideWin &&
    Array.isArray(sched?.skippedWeeks) &&
    sched.skippedWeeks.includes(currentWeekKey)
  ) {
    return {
      cadence,
      isOpen: false,
      status: "skipped",
      reasonMl: "ഈ ആഴ്ച പ്രോഗ്രാമിൽ നിന്ന് ഒഴിവാക്കിയിരിക്കുന്നു (Skipped Week).",
      windowLabelMl: "ഒഴിവാക്കിയ ആഴ്ച",
    };
  }

  const effectiveStart =
    sched?.startDate ||
    (side === "teacher" ? cycle?.teacherStartDate : cycle?.parentStartDate) ||
    cycle?.startDate;
  const effectiveEnd =
    sched?.endDate ||
    (side === "teacher" ? cycle?.teacherDeadline : cycle?.parentDeadline) ||
    cycle?.endDate;

  const startMs = parseBoundaryMs(effectiveStart, false);
  if (startMs !== null && nowMs < startMs) {
    return {
      cadence,
      isOpen: false,
      status: "upcoming",
      targetCountdown: effectiveStart,
      startDate: effectiveStart,
      endDate: effectiveEnd,
      reasonMl: `${getCadenceShortMl(cadence)} എൻട്രി നിശ്ചിത സമയത്ത് മാത്രമേ തുറക്കൂ.`,
      windowLabelMl: effectiveStart || "ഉടൻ തുറക്കും",
    };
  }

  const endMs = parseBoundaryMs(effectiveEnd, true);
  if (endMs !== null && nowMs > endMs) {
    return {
      cadence,
      isOpen: false,
      status: "expired",
      startDate: effectiveStart,
      endDate: effectiveEnd,
      reasonMl: `${getCadenceShortMl(cadence)} എൻട്രി സമയപരിധി അവസാനിച്ചു.`,
      windowLabelMl: "സമയം അവസാനിച്ചു",
    };
  }

  if (cadence === "daily") {
    const resolvedDaily = resolveQuestionDailyWindow(cycle, question, effSide);
    const dailyStart = resolvedDaily.startTime;
    const dailyEnd = resolvedDaily.endTime;

    if (dailyStart && dailyEnd) {
      const sMin = parseHHmmMinutes(dailyStart);
      const eMin = parseHHmmMinutes(dailyEnd);
      if (sMin !== null && eMin !== null) {
        const nowMin = nowDt.getHours() * 60 + nowDt.getMinutes();
        const inWindow =
          sMin <= eMin
            ? nowMin >= sMin && nowMin <= eMin
            : nowMin >= sMin || nowMin <= eMin; // overnight support
        const rangeLabel = `${format12HourTime(dailyStart)} – ${format12HourTime(dailyEnd)}`;
        if (!inWindow) {
          return {
            cadence,
            isOpen: false,
            status: "outside_daily_time",
            startDate: effectiveStart,
            endDate: effectiveEnd,
            reasonMl: `ദിവസേന ${rangeLabel} സമയത്ത് മാത്രമേ ഈ ചോദ്യം രേഖപ്പെടുത്താൻ കഴിയൂ.`,
            windowLabelMl: rangeLabel,
          };
        }
        return {
          cadence,
          isOpen: true,
          status: "open",
          targetCountdown: effectiveEnd,
          startDate: effectiveStart,
          endDate: effectiveEnd,
          reasonMl: `ദിവസേന ${rangeLabel} വരെ തുറന്നിരിക്കുന്നു`,
          windowLabelMl: rangeLabel,
        };
      }
    }
  }

  if (cadence === "weekly") {
    const hasConfiguredWeekly = Boolean(
      shiftedDateOverrideWin ||
        sched?.parentWeeklyWindow ||
        sched?.teacherWeeklyWindow ||
        sched?.weeklyStartDay !== undefined ||
        sched?.weeklyEndDay !== undefined ||
        sched?.weekOverrides?.[currentWeekKey]?.[effSide]
    );

    if (hasConfiguredWeekly) {
      const effWin = shiftedDateOverrideWin || resolveWeekEffectiveWindow(cycle, currentWeekKey, effSide);
      const windowLabel = formatWeeklyWindowSummaryMl(effWin);
      const isOpenNow = checkWeeklyWindowOpen(nowDt, todayYmd, effWin);

      if (!isOpenNow) {
        return {
          cadence,
          isOpen: false,
          status: "outside_weekly_days",
          startDate: effectiveStart,
          endDate: effectiveEnd,
          reasonMl: `${effSide === "teacher" ? "ഉസ്താദിന്" : "രക്ഷിതാവിന്"} ആഴ്ചതോറും ${windowLabel} സമയത്ത് മാത്രമേ Weekly ചോദ്യങ്ങൾ തുറക്കൂ.`,
          windowLabelMl: windowLabel,
        };
      }

      return {
        cadence,
        isOpen: true,
        status: "open",
        targetCountdown: effectiveEnd,
        startDate: effectiveStart,
        endDate: effectiveEnd,
        reasonMl: `ആഴ്ച വിൻഡോ: ${windowLabel}`,
        windowLabelMl: windowLabel,
      };
    }
  }

  return {
    cadence,
    isOpen: true,
    status: "open",
    targetCountdown: effectiveEnd,
    startDate: effectiveStart,
    endDate: effectiveEnd,
    reasonMl: "നിലവിൽ തുറന്നിരിക്കുന്നു",
    windowLabelMl: effectiveEnd ? "സജീവം" : "പരിധിയില്ല",
  };
}

export function resolveActiveWeeklyPeriodKey(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  side: "parent" | "teacher",
  nowMs: number = Date.now()
): string {
  const dt = getIstWallDate(nowMs);
  const todayYmd = getLocalPeriodKey("daily", dt);
  const sched = cycle?.cadenceSchedules?.weekly;
  if (sched?.weekOverrides) {
    const skippedSet = new Set(sched.skippedWeeks || []);
    for (const [wkKey, roleMap] of Object.entries(sched.weekOverrides)) {
      if (skippedSet.has(wkKey)) continue;
      const ov = roleMap?.[side];
      if (ov?.startYmd && ov?.endYmd) {
        const sYmd = ov.startYmd <= ov.endYmd ? ov.startYmd : ov.endYmd;
        const eYmd = ov.startYmd <= ov.endYmd ? ov.endYmd : ov.startYmd;
        if (todayYmd >= sYmd && todayYmd <= eYmd) {
          return wkKey;
        }
      }
    }
  }
  return getLocalPeriodKey("weekly", dt);
}

export function isQuestionSubmittedInActivePeriod(
  rec: Partial<StudentTarbiyahRecord> | null | undefined,
  side: "parent" | "teacher",
  q: TarbiyahQuestion,
  nowMs: number = Date.now(),
  cycle?: Partial<TarbiyahCycle> | null
): boolean {
  if (!rec || !q) return false;
  const cad = getQuestionCadence(q);
  const dt = getIstWallDate(nowMs);
  if (cad === "daily") {
    const todayKey = getLocalPeriodKey("daily", dt);
    return Boolean(rec.periodLogs?.[side]?.[todayKey]?.[q.id]);
  }
  if (cad === "weekly") {
    const weekKey = cycle ? resolveActiveWeeklyPeriodKey(cycle, side, nowMs) : getLocalPeriodKey("weekly", dt);
    return Boolean(rec.periodLogs?.[side]?.[weekKey]?.[q.id]);
  }
  const scores = side === "parent" ? rec.parentScores : rec.teacherScores;
  return typeof scores?.[q.id] === "number" && !Number.isNaN(scores[q.id]);
}

export interface PartitionedQuestionItem {
  q: TarbiyahQuestion;
  cad: TarbiyahQuestionCadence;
  avail: TarbiyahCadenceAvailability;
  submittedCurrent: boolean;
}

export function evaluateTarbiyahQuestionAvailability(
  cycle: Partial<TarbiyahCycle> | null | undefined,
  question: Partial<TarbiyahQuestion>,
  side: "parent" | "teacher",
  nowMs: number = Date.now()
): TarbiyahCadenceAvailability {
  const cad = getQuestionCadence(question);
  return evaluateTarbiyahCadenceAvailability(cycle, cad, nowMs, side, question);
}

export function partitionQuestionsByPendingPriority(
  questions: TarbiyahQuestion[],
  rec: Partial<StudentTarbiyahRecord> | null | undefined,
  side: "parent" | "teacher",
  cycle: Partial<TarbiyahCycle> | null | undefined,
  nowMs: number = Date.now()
): {
  pendingPriority: PartitionedQuestionItem[];
  completedCurrent: PartitionedQuestionItem[];
  lockedOrClosed: PartitionedQuestionItem[];
} {
  const ordered = sortQuestionsPinnedFirst(
    (questions || []).filter((q) => {
      if (!q || q.enabled === false) return false;
      return q.target === "both" || q.target === side;
    })
  );

  const pendingPriority: PartitionedQuestionItem[] = [];
  const completedCurrent: PartitionedQuestionItem[] = [];
  const lockedOrClosed: PartitionedQuestionItem[] = [];

  ordered.forEach((q) => {
    const cad = getQuestionCadence(q);
    const avail = evaluateTarbiyahQuestionAvailability(cycle, q, side, nowMs);
    const submittedCurrent = isQuestionSubmittedInActivePeriod(rec, side, q, nowMs, cycle);
    const item: PartitionedQuestionItem = { q, cad, avail, submittedCurrent };

    if (!avail.isOpen) {
      lockedOrClosed.push(item);
    } else if (!submittedCurrent) {
      pendingPriority.push(item);
    } else {
      completedCurrent.push(item);
    }
  });

  return { pendingPriority, completedCurrent, lockedOrClosed };
}

export function hasPendingQuestionsInActivePeriod(
  questions: TarbiyahQuestion[] | undefined | null,
  rec: Partial<StudentTarbiyahRecord> | null | undefined,
  side: "parent" | "teacher",
  cycle: Partial<TarbiyahCycle> | null | undefined,
  nowMs: number = Date.now()
): { hasPending: boolean; pendingCount: number; openQuestionCount: number; pendingByCadence: Record<TarbiyahQuestionCadence, number> } {
  const { pendingPriority, completedCurrent } = partitionQuestionsByPendingPriority(
    questions || [],
    rec,
    side,
    cycle,
    nowMs
  );
  const pendingByCadence: Record<TarbiyahQuestionCadence, number> = {
    daily: 0,
    weekly: 0,
    term: 0,
  };
  pendingPriority.forEach((p) => {
    pendingByCadence[p.cad]++;
  });
  return {
    hasPending: pendingPriority.length > 0,
    pendingCount: pendingPriority.length,
    openQuestionCount: pendingPriority.length + completedCurrent.length,
    pendingByCadence,
  };
}

export interface PeriodHistoryEntry {
  periodKey: string;
  labelMl: string;
  cadence: "daily" | "weekly";
  status: "submitted" | "skipped" | "locked_missed";
  earnedPoints: number;
  itemCount: number;
}

export function buildPeriodHistoryTimeline(
  rec: Partial<StudentTarbiyahRecord> | null | undefined,
  side: "parent" | "teacher",
  cycle: Partial<TarbiyahCycle> | null | undefined,
  limit: number = 14,
  nowMs: number = Date.now()
): PeriodHistoryEntry[] {
  const logs = rec?.periodLogs?.[side] || {};
  const skippedDates = new Set(cycle?.cadenceSchedules?.daily?.skippedDates || []);
  const skippedWeeks = new Set(cycle?.cadenceSchedules?.weekly?.skippedWeeks || []);
  const nowDt = getIstWallDate(nowMs);
  const todayKey = getLocalPeriodKey("daily", nowDt);
  const thisWeekKey = getLocalPeriodKey("weekly", nowDt);

  const entries: PeriodHistoryEntry[] = [];
  const seenKeys = new Set<string>();

  Object.entries(logs).forEach(([pk, qMap]) => {
    const isDaily = /^\d{4}-\d{2}-\d{2}$/.test(pk);
    const isWeekly = /^\d{4}-W\d{2}$/.test(pk);
    if (!isDaily && !isWeekly) return;
    if (pk === todayKey || pk === thisWeekKey) return;
    seenKeys.add(pk);
    const vals = Object.values(qMap || {});
    const earned = vals.reduce((s, e) => s + (Number(e?.score) || 0) + (Number(e?.bonusScore) || 0), 0);
    const isSkipped = isDaily ? skippedDates.has(pk) : skippedWeeks.has(pk);
    entries.push({
      periodKey: pk,
      labelMl: formatPeriodKeyMl(pk),
      cadence: isDaily ? "daily" : "weekly",
      status: isSkipped ? "skipped" : "submitted",
      earnedPoints: earned,
      itemCount: vals.length,
    });
  });

  skippedDates.forEach((dk) => {
    if (dk < todayKey && !seenKeys.has(dk)) {
      seenKeys.add(dk);
      entries.push({
        periodKey: dk,
        labelMl: formatPeriodKeyMl(dk),
        cadence: "daily",
        status: "skipped",
        earnedPoints: 0,
        itemCount: 0,
      });
    }
  });

  skippedWeeks.forEach((wk) => {
    if (wk < thisWeekKey && !seenKeys.has(wk)) {
      seenKeys.add(wk);
      entries.push({
        periodKey: wk,
        labelMl: formatPeriodKeyMl(wk),
        cadence: "weekly",
        status: "skipped",
        earnedPoints: 0,
        itemCount: 0,
      });
    }
  });

  return entries
    .sort((a, b) => b.periodKey.localeCompare(a.periodKey))
    .slice(0, limit);
}

export function summarizeCycleQuestionCadences(questions?: TarbiyahQuestion[] | null): {
  daily: number;
  weekly: number;
  term: number;
  total: number;
  parentCount: number;
  teacherCount: number;
} {
  const active = (Array.isArray(questions) ? questions : []).filter((q) => q && q.enabled !== false);
  let daily = 0;
  let weekly = 0;
  let term = 0;
  let parentCount = 0;
  let teacherCount = 0;
  active.forEach((q) => {
    const cad = getQuestionCadence(q);
    if (cad === "daily") daily++;
    else if (cad === "weekly") weekly++;
    else term++;
    if (q.target === "parent" || q.target === "both") parentCount++;
    if (q.target === "teacher" || q.target === "both") teacherCount++;
  });
  return {
    daily,
    weekly,
    term,
    total: active.length,
    parentCount,
    teacherCount,
  };
}


