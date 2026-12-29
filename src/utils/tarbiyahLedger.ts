import {
  Student,
  StudentTarbiyahRecord,
  TarbiyahCycle,
  TarbiyahPeriodLogEntry,
  isClassApplicableToTarbiyahCycle,
  normalizeTarbiyahClassName,
} from "../types";

export type LedgerScoreSource = "combined" | "parent" | "teacher";
export type LedgerPrintMode = "report" | "pen";
export type LedgerRowHeight = "compact" | "normal" | "pen";

export interface LedgerDateColumn {
  ymd: string;
  dayNumber: number; // 1-based index from start of range
  shortDateLabel: string; // e.g. "12/03"
  weekdayMl: string;
  isFuture: boolean;
}

export interface LedgerStudentRow {
  studentId: string;
  admissionNumber: string;
  name: string;
  gender: "Male" | "Female";
  classLevel: string;
  division: string;
  dayScores: Record<string, number | null>;
  nonDailyScore: number;
  hasAnyDayEntry: boolean;
}

export interface LedgerClassGroup {
  key: string;
  classLevel: string;
  division: string;
  displayLabel: string;
  boys: LedgerStudentRow[];
  girls: LedgerStudentRow[];
  hasNonDailyScores: boolean;
}

export interface LedgerDayCellValue {
  ymd: string;
  score: number | null;
  hasEntry: boolean;
  runningTotal: number;
  runningTotalHasAny: boolean;
}

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS_ML_SHORT = ["ഞാ", "തി", "ചൊ", "ബു", "വ്യാ", "വെ", "ശ"];

export function roundLedgerPoints(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function formatLedgerPoint(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  const rounded = roundLedgerPoints(value);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function getLocalTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function extractYmd(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const m = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function parseLocalYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function toLocalYmd(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysYmd(ymd: string, days: number): string {
  const dt = parseLocalYmd(ymd);
  dt.setDate(dt.getDate() + days);
  return toLocalYmd(dt);
}

export function resolveCycleDateBounds(cycle: Partial<TarbiyahCycle>): {
  startYmd: string;
  endYmd: string;
} {
  const loggedDates: string[] = [];
  const recordsByClass = cycle.records || {};
  for (const clsMap of Object.values(recordsByClass)) {
    if (!clsMap) continue;
    for (const rec of Object.values(clsMap)) {
      const pLogs = rec?.periodLogs?.parent;
      const tLogs = rec?.periodLogs?.teacher;
      if (pLogs) {
        for (const pk of Object.keys(pLogs)) {
          if (YMD_RE.test(pk)) loggedDates.push(pk);
        }
      }
      if (tLogs) {
        for (const pk of Object.keys(tLogs)) {
          if (YMD_RE.test(pk)) loggedDates.push(pk);
        }
      }
    }
  }
  loggedDates.sort();

  const today = getLocalTodayYmd();
  const cycleStart = extractYmd(cycle.startDate) || extractYmd(cycle.parentStartDate) || extractYmd(cycle.teacherStartDate);
  const cycleEnd = extractYmd(cycle.endDate) || extractYmd(cycle.parentDeadline) || extractYmd(cycle.teacherDeadline);

  let startYmd = cycleStart || loggedDates[0] || today;
  let endYmd = cycleEnd || loggedDates[loggedDates.length - 1] || addDaysYmd(startYmd, 6);

  if (endYmd < startYmd) {
    endYmd = startYmd;
  }
  return { startYmd, endYmd };
}

export function buildLedgerDates(
  fromYmd: string,
  toYmd: string,
  skippedDates?: string[],
  skipHolidays = true
): LedgerDateColumn[] {
  if (!YMD_RE.test(fromYmd) || !YMD_RE.test(toYmd) || toYmd < fromYmd) {
    return [];
  }
  const skippedSet = new Set(
    skipHolidays && Array.isArray(skippedDates)
      ? skippedDates.map((d) => String(d).trim()).filter((d) => YMD_RE.test(d))
      : []
  );
  const todayYmd = getLocalTodayYmd();
  const out: LedgerDateColumn[] = [];
  let cursor = fromYmd;
  let dayNumber = 1;
  // Hard safety cap of 180 days so accidental far-future dates never freeze the browser
  let guard = 0;
  while (cursor <= toYmd && guard < 180) {
    guard += 1;
    if (!skippedSet.has(cursor)) {
      const dt = parseLocalYmd(cursor);
      const dd = String(dt.getDate()).padStart(2, "0");
      const mm = String(dt.getMonth() + 1).padStart(2, "0");
      out.push({
        ymd: cursor,
        dayNumber,
        shortDateLabel: `${dd}/${mm}`,
        weekdayMl: WEEKDAYS_ML_SHORT[dt.getDay()] || "",
        isFuture: cursor > todayYmd,
      });
      dayNumber += 1;
    }
    cursor = addDaysYmd(cursor, 1);
  }
  return out;
}

function sumPeriodEntryMap(map?: Record<string, TarbiyahPeriodLogEntry>): number | null {
  if (!map || typeof map !== "object") return null;
  let found = false;
  let sum = 0;
  for (const entry of Object.values(map)) {
    if (!entry) continue;
    const base = Number(entry.score);
    const bonus = Number(entry.bonusScore || 0);
    if (Number.isFinite(base)) {
      found = true;
      sum += base + (Number.isFinite(bonus) ? bonus : 0);
    }
  }
  return found ? roundLedgerPoints(sum) : null;
}

function extractStudentDayScores(
  rec: StudentTarbiyahRecord | undefined,
  source: LedgerScoreSource
): { dayScores: Record<string, number | null>; nonDailyScore: number; hasAnyDayEntry: boolean } {
  const dayScores: Record<string, number | null> = {};
  let nonDailyScore = 0;
  let hasAnyDayEntry = false;
  if (!rec) return { dayScores, nonDailyScore, hasAnyDayEntry };

  const parentLogs = rec.periodLogs?.parent || {};
  const teacherLogs = rec.periodLogs?.teacher || {};
  const dateKeys = new Set<string>();
  const nonDateKeys = new Set<string>();

  if (source === "combined" || source === "parent") {
    for (const k of Object.keys(parentLogs)) {
      if (YMD_RE.test(k)) dateKeys.add(k);
      else nonDateKeys.add(k);
    }
  }
  if (source === "combined" || source === "teacher") {
    for (const k of Object.keys(teacherLogs)) {
      if (YMD_RE.test(k)) dateKeys.add(k);
      else nonDateKeys.add(k);
    }
  }

  for (const ymd of dateKeys) {
    let found = false;
    let total = 0;
    if (source === "combined" || source === "parent") {
      const pSum = sumPeriodEntryMap(parentLogs[ymd]);
      if (pSum !== null) {
        found = true;
        total += pSum;
      }
    }
    if (source === "combined" || source === "teacher") {
      const tSum = sumPeriodEntryMap(teacherLogs[ymd]);
      if (tSum !== null) {
        found = true;
        total += tSum;
      }
    }
    if (found) {
      dayScores[ymd] = roundLedgerPoints(total);
      hasAnyDayEntry = true;
    }
  }

  for (const pk of nonDateKeys) {
    if (source === "combined" || source === "parent") {
      const pSum = sumPeriodEntryMap(parentLogs[pk]);
      if (pSum !== null) nonDailyScore += pSum;
    }
    if (source === "combined" || source === "teacher") {
      const tSum = sumPeriodEntryMap(teacherLogs[pk]);
      if (tSum !== null) nonDailyScore += tSum;
    }
  }

  // Fallback check: if no periodLogs exist at all on a legacy record, note total as non-daily
  if (
    !hasAnyDayEntry &&
    nonDateKeys.size === 0 &&
    ((source === "combined" && Number(rec.totalScore || 0) > 0) ||
      (source === "parent" && Number(rec.totalParentPoints || 0) > 0) ||
      (source === "teacher" && Number(rec.totalTeacherPoints || 0) > 0))
  ) {
    nonDailyScore +=
      source === "parent"
        ? Number(rec.totalParentPoints || 0)
        : source === "teacher"
        ? Number(rec.totalTeacherPoints || 0)
        : Number(rec.totalScore || 0);
  }

  return {
    dayScores,
    nonDailyScore: roundLedgerPoints(nonDailyScore),
    hasAnyDayEntry,
  };
}

export function sortStudentsByAdmissionNumber(list: LedgerStudentRow[]): LedgerStudentRow[] {
  return [...list].sort((a, b) => {
    const admA = (a.admissionNumber || "").trim();
    const admB = (b.admissionNumber || "").trim();
    const hasA = admA.length > 0;
    const hasB = admB.length > 0;
    if (hasA && hasB) {
      const cmp = admA.localeCompare(admB, undefined, { numeric: true, sensitivity: "base" });
      if (cmp !== 0) return cmp;
    } else if (hasA && !hasB) {
      return -1;
    } else if (!hasA && hasB) {
      return 1;
    }
    return (a.name || "").localeCompare(b.name || "", "ml");
  });
}

function compareClassKeys(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export function getAvailableClassDivisionOptions(
  students: Student[],
  cycle?: Partial<TarbiyahCycle>,
  lockedClassLevel?: string
): Array<{ key: string; classLevel: string; division: string; label: string }> {
  const map = new Map<string, { key: string; classLevel: string; division: string; label: string }>();
  const normalizedLocked = lockedClassLevel ? normalizeTarbiyahClassName(lockedClassLevel) : undefined;

  for (const s of students) {
    if (s.isActive === false) continue;
    const rawCls = (s.classLevel || "").trim();
    if (!rawCls) continue;
    const cls = normalizeTarbiyahClassName(rawCls);
    if (normalizedLocked && cls !== normalizedLocked) continue;
    if (!normalizedLocked && cycle && !isClassApplicableToTarbiyahCycle(cycle, cls)) continue;
    const div = (s.division || "").trim().toUpperCase() || "A";
    const key = `${cls}::${div}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        classLevel: cls,
        division: div,
        label: div ? `${cls} · ഡിവിഷൻ ${div}` : cls,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => compareClassKeys(a.key, b.key));
}

export function computeLedgerClassGroups(
  cycle: Partial<TarbiyahCycle>,
  students: Student[],
  source: LedgerScoreSource,
  classDivFilter: string, // "ALL" or "Class X::A" or "Class X"
  lockedClassLevel?: string
): LedgerClassGroup[] {
  const normalizedLocked = lockedClassLevel ? normalizeTarbiyahClassName(lockedClassLevel) : undefined;

  const groupMap = new Map<
    string,
    {
      key: string;
      classLevel: string;
      division: string;
      displayLabel: string;
      boys: LedgerStudentRow[];
      girls: LedgerStudentRow[];
      hasNonDailyScores: boolean;
    }
  >();

  for (const s of students) {
    if (s.isActive === false) continue;
    const rawCls = (s.classLevel || "").trim();
    if (!rawCls) continue;
    const cls = normalizeTarbiyahClassName(rawCls);
    if (normalizedLocked && cls !== normalizedLocked) continue;
    if (!normalizedLocked && !isClassApplicableToTarbiyahCycle(cycle, cls)) continue;

    const div = (s.division || "").trim().toUpperCase() || "A";
    const key = `${cls}::${div}`;

    if (classDivFilter !== "ALL") {
      if (classDivFilter.includes("::")) {
        const [fCls, fDiv] = classDivFilter.split("::");
        if (cls !== normalizeTarbiyahClassName(fCls) || div !== (fDiv || "A").trim().toUpperCase()) {
          continue;
        }
      } else if (cls !== normalizeTarbiyahClassName(classDivFilter)) {
        continue;
      }
    }

    const rec =
      cycle.records?.[cls]?.[s.id] ||
      cycle.records?.[rawCls]?.[s.id];
    const { dayScores, nonDailyScore, hasAnyDayEntry } = extractStudentDayScores(rec, source);

    const row: LedgerStudentRow = {
      studentId: s.id,
      admissionNumber: (s.admissionNumber || "").trim(),
      name: (s.name || "").trim(),
      gender: s.gender === "Female" ? "Female" : "Male",
      classLevel: cls,
      division: div,
      dayScores,
      nonDailyScore,
      hasAnyDayEntry,
    };

    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        classLevel: cls,
        division: div,
        displayLabel: `${cls} · ഡിവിഷൻ ${div}`,
        boys: [],
        girls: [],
        hasNonDailyScores: false,
      });
    }
    const g = groupMap.get(key)!;
    if (row.nonDailyScore > 0) g.hasNonDailyScores = true;
    if (row.gender === "Female") g.girls.push(row);
    else g.boys.push(row);
  }

  return Array.from(groupMap.values())
    .sort((a, b) => compareClassKeys(a.key, b.key))
    .map((g) => ({
      ...g,
      boys: sortStudentsByAdmissionNumber(g.boys),
      girls: sortStudentsByAdmissionNumber(g.girls),
    }));
}

export function chunkLedgerDates(dates: LedgerDateColumn[], daysPerPage: number): LedgerDateColumn[][] {
  const size = Math.max(1, Math.min(12, Math.floor(daysPerPage) || 6));
  const chunks: LedgerDateColumn[][] = [];
  for (let i = 0; i < dates.length; i += size) {
    chunks.push(dates.slice(i, i + size));
  }
  return chunks;
}

export function computeStudentChunkBreakdown(
  row: LedgerStudentRow,
  allDatesBeforeChunk: LedgerDateColumn[],
  chunkDates: LedgerDateColumn[]
): {
  openingTotal: number;
  openingHasAny: boolean;
  cells: LedgerDayCellValue[];
} {
  let running = 0;
  let runningHasAny = false;

  for (const d of allDatesBeforeChunk) {
    const val = row.dayScores[d.ymd];
    if (typeof val === "number" && Number.isFinite(val)) {
      running = roundLedgerPoints(running + val);
      runningHasAny = true;
    }
  }

  const openingTotal = running;
  const openingHasAny = runningHasAny;

  const cells: LedgerDayCellValue[] = chunkDates.map((d) => {
    const raw = row.dayScores[d.ymd];
    const hasEntry = typeof raw === "number" && Number.isFinite(raw);
    if (hasEntry) {
      running = roundLedgerPoints(running + raw);
      runningHasAny = true;
    }
    return {
      ymd: d.ymd,
      score: hasEntry ? roundLedgerPoints(raw) : null,
      hasEntry,
      runningTotal: running,
      runningTotalHasAny: runningHasAny,
    };
  });

  return { openingTotal, openingHasAny, cells };
}
