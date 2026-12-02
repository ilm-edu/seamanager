import { OfficialBoardTimetable } from "../types";

export interface TimetableRowItem {
  dayNum?: number;
  dateStr?: string;
  subject?: string;
  timeStr?: string;
}

export interface NamedTimetableMeta {
  id: string;
  name: string;
  isBlank?: boolean;
  syncedFromBoardId?: string;
  syncedFromBoardName?: string;
  syncedFromBoardUpdatedAt?: string;
  timetable: Record<string, TimetableRowItem[]>;
}

export interface SuperAdminBoardGroup {
  groupId: string;
  boardName: string;
  boardNameMl: string;
  category: "general" | "school";
  categoryMl: string;
  terms: OfficialBoardTimetable[];
  latestTerm: OfficialBoardTimetable;
}

export interface TimetableHealthReport {
  earliestDate: Date | null;
  latestDate: Date | null;
  dateRangeLabel: string;
  dateRangeLabelMl: string;
  isOutdated: boolean;
  daysExpired: number;
  hasAnyDates: boolean;
  totalClassesWithSubjects: number;
  hasNewerSuperAdminUpdate: boolean;
  newerBoardId?: string;
  newerBoardName?: string;
  newerTermLabel?: string;
  newerBoardUpdatedAt?: string;
}

/**
 * Strictly identifies syllabuses/boards created & verified by SuperAdmin.
 * Crowdsourced or unverified entries are excluded.
 */
export function isSuperAdminSyllabus(board: OfficialBoardTimetable | null | undefined): boolean {
  if (!board) return false;
  if (board.source === "superadmin_verified") return true;
  if (board.source === "crowdsourced") return false;
  return board.isVerified === true;
}

/**
 * Strips trailing term suffixes like "(അർദ്ധവാർഷികം)" or "- Quarterly" from legacy board titles
 * so the Parent Board name stays clean without Exam Term mixed in.
 */
export function getCleanBoardBaseName(name?: string): string {
  if (!name) return "";
  return name
    .replace(/\s*\((പാദവാർഷികം|അർദ്ധവാർഷികം|വാർഷികം|പൊതുപരീക്ഷ|മോഡൽ പരീക്ഷ|Quarterly|Half[- ]?Yearly|Annual|Public|Model)\)\s*$/i, "")
    .replace(/\s*[-–]\s*(Quarterly|Half[- ]?Yearly|Annual|Public|Model|പാദവാർഷികം|അർദ്ധവാർഷികം|വാർഷികം)\s*$/i, "")
    .trim();
}

/**
 * Returns a stable Parent Board group ID for 2-level hierarchy (Board -> Exam Terms).
 * Uses explicit boardGroupId if present, otherwise derives a consistent key from normalized name + category.
 */
export function getBoardGroupKey(board: OfficialBoardTimetable): string {
  if (board.boardGroupId && board.boardGroupId.trim()) {
    return board.boardGroupId.trim();
  }
  const cleanEn = getCleanBoardBaseName(board.boardName || board.boardNameMl || board.id)
    .toLowerCase()
    .replace(/[^a-z0-9\u0D00-\u0D7F]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const cat = board.category || "general";
  return `grp_${cleanEn || board.id}_${cat}`;
}

/**
 * Groups strictly SuperAdmin-verified timetables into Parent Boards,
 * each containing its child Exam Terms sorted newest-first.
 */
export function groupSuperAdminBoards(boards: OfficialBoardTimetable[]): SuperAdminBoardGroup[] {
  const map = new Map<string, OfficialBoardTimetable[]>();
  (boards || []).forEach((board) => {
    if (!isSuperAdminSyllabus(board)) return;
    const key = getBoardGroupKey(board);
    const list = map.get(key) || [];
    list.push(board);
    map.set(key, list);
  });

  const groups: SuperAdminBoardGroup[] = [];
  map.forEach((terms, groupId) => {
    const sortedTerms = [...terms].sort((a, b) => {
      const dateA = extractBoardLatestDate(a)?.getTime() || 0;
      const dateB = extractBoardLatestDate(b)?.getTime() || 0;
      if (dateB !== dateA) return dateB - dateA;
      const updA = new Date(a.lastUpdated || a.publishedAt || 0).getTime() || 0;
      const updB = new Date(b.lastUpdated || b.publishedAt || 0).getTime() || 0;
      return updB - updA;
    });
    const latestTerm = sortedTerms[0];
    groups.push({
      groupId,
      boardName: getCleanBoardBaseName(latestTerm.boardName) || latestTerm.boardName,
      boardNameMl: getCleanBoardBaseName(latestTerm.boardNameMl || latestTerm.boardName) || latestTerm.boardNameMl || latestTerm.boardName,
      category: latestTerm.category || "general",
      categoryMl: latestTerm.categoryMl || (latestTerm.category === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ"),
      terms: sortedTerms,
      latestTerm,
    });
  });

  return groups;
}

/**
 * Resolves a stored selection (either a groupId or legacy board.id) to its Parent Board group.
 */
export function findBoardGroupBySelection(
  groups: SuperAdminBoardGroup[],
  selectedId?: string
): SuperAdminBoardGroup | null {
  if (!selectedId) return null;
  const exact = groups.find((g) => g.groupId === selectedId);
  if (exact) return exact;
  return groups.find((g) => g.terms.some((t) => t.id === selectedId)) || null;
}

export function isSkimvbGeneralBoardGroup(
  group: SuperAdminBoardGroup | null | undefined
): boolean {
  if (!group) return false;
  const text = `${group.boardName || ""} ${group.boardNameMl || ""} ${group.groupId || ""}`.toLowerCase();
  return (
    group.category === "general" &&
    /(skimvb|skjmcc|samastha|സമസ്ത)/.test(text)
  );
}

/**
 * Picks the default SuperAdmin SKIMVB General Madrasa board group when the madrasa
 * has not explicitly chosen a different syllabus yet.
 */
export function findDefaultSkimvbGeneralBoardGroup(
  groups: SuperAdminBoardGroup[]
): SuperAdminBoardGroup | null {
  if (!groups || groups.length === 0) return null;
  const exactSkimvbGeneral = groups.find((g) => {
    const text = `${g.boardName || ""} ${g.boardNameMl || ""} ${g.groupId || ""}`.toLowerCase();
    return g.category === "general" && /(skimvb|skjmcc)/.test(text);
  });
  if (exactSkimvbGeneral) return exactSkimvbGeneral;

  const samasthaGeneral = groups.find((g) => isSkimvbGeneralBoardGroup(g));
  if (samasthaGeneral) return samasthaGeneral;

  const anySkimvb = groups.find((g) =>
    /(skimvb|skjmcc|samastha|സമസ്ത)/.test(`${g.boardName || ""} ${g.boardNameMl || ""}`.toLowerCase())
  );
  if (anySkimvb) return anySkimvb;

  const anyGeneral = groups.find((g) => g.category === "general");
  return anyGeneral || groups[0] || null;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/**
 * Parses common timetable date strings (ISO, DD/MM/YYYY, DD-MM-YYYY, "12 Nov 2026 (Thu)", "Jul 18, 2026").
 * Returns null for generic placeholders like "Day 1".
 */
export function parseTimetableDate(raw?: string): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw.replace(/\([^)]*\)/g, "").trim();
  if (!cleaned || /^day\s*\d+$/i.test(cleaned) || /^ദിവസം\s*\d+$/i.test(cleaned)) {
    return null;
  }

  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const dt = new Date(y, m, d);
    return isNaN(dt.getTime()) ? null : dt;
  }

  const dmyMatch = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]) - 1;
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      const dt = new Date(y, m, d);
      return isNaN(dt.getTime()) ? null : dt;
    }
  }

  const dMonY = cleaned.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (dMonY) {
    const d = Number(dMonY[1]);
    const mon = MONTH_MAP[dMonY[2].toLowerCase()];
    const y = Number(dMonY[3]);
    if (mon !== undefined) {
      const dt = new Date(y, mon, d);
      return isNaN(dt.getTime()) ? null : dt;
    }
  }

  const monDY = cleaned.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (monDY) {
    const mon = MONTH_MAP[monDY[1].toLowerCase()];
    const d = Number(monDY[2]);
    const y = Number(monDY[3]);
    if (mon !== undefined) {
      const dt = new Date(y, mon, d);
      return isNaN(dt.getTime()) ? null : dt;
    }
  }

  if (/\b20\d{2}\b/.test(cleaned)) {
    const parsed = new Date(cleaned);
    if (!isNaN(parsed.getTime())) {
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }
  }

  return null;
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatShortDate(dt: Date): string {
  return `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function extractBoardLatestDate(board?: OfficialBoardTimetable | null): Date | null {
  if (!board?.classes) return null;
  let latest: Date | null = null;
  Object.values(board.classes).forEach((rows) => {
    if (!Array.isArray(rows)) return;
    rows.forEach((row) => {
      const parsed = parseTimetableDate(row?.dateStr);
      if (parsed && (!latest || parsed.getTime() > latest.getTime())) {
        latest = parsed;
      }
    });
  });
  return latest;
}

/**
 * Evaluates whether the active timetable is outdated (all dates in the past)
 * or whether any Exam Term under the selected SuperAdmin Board has a newer update available.
 */
export function analyzeTimetableHealth(
  timetable: Record<string, TimetableRowItem[]> | undefined | null,
  activeMeta?: Pick<NamedTimetableMeta, "syncedFromBoardId" | "syncedFromBoardUpdatedAt"> | null,
  selectedBoardTerms?: OfficialBoardTimetable[] | OfficialBoardTimetable | null
): TimetableHealthReport {
  let earliestDate: Date | null = null;
  let latestDate: Date | null = null;
  const classNumsWithSubjects = new Set<string>();

  if (timetable && typeof timetable === "object") {
    Object.entries(timetable).forEach(([key, rows]) => {
      if (!Array.isArray(rows) || rows.length === 0) return;
      const validRows = rows.filter((r) => r && (r.subject || "").trim().length > 0);
      if (validRows.length > 0) {
        const numMatch = key.match(/\d+/);
        classNumsWithSubjects.add(numMatch ? numMatch[0] : key);
      }
      rows.forEach((row) => {
        const parsed = parseTimetableDate(row?.dateStr);
        if (parsed) {
          if (!earliestDate || parsed.getTime() < earliestDate.getTime()) {
            earliestDate = parsed;
          }
          if (!latestDate || parsed.getTime() > latestDate.getTime()) {
            latestDate = parsed;
          }
        }
      });
    });
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  let isOutdated = false;
  let daysExpired = 0;
  if (latestDate) {
    const latestMs = (latestDate as Date).getTime();
    if (latestMs < todayStart) {
      isOutdated = true;
      daysExpired = Math.max(1, Math.floor((todayStart - latestMs) / (1000 * 60 * 60 * 24)));
    }
  }

  const hasAnyDates = Boolean(earliestDate && latestDate);
  const dateRangeLabel = hasAnyDates
    ? earliestDate!.getTime() === latestDate!.getTime()
      ? formatShortDate(earliestDate!)
      : `${formatShortDate(earliestDate!)} – ${formatShortDate(latestDate!)}`
    : "No exam dates set";

  const dateRangeLabelMl = hasAnyDates
    ? earliestDate!.getTime() === latestDate!.getTime()
      ? formatShortDate(earliestDate!)
      : `${formatShortDate(earliestDate!)} – ${formatShortDate(latestDate!)}`
    : "പരീക്ഷാ തീയതി ചേർത്തിട്ടില്ല";

  // Normalize selectedBoardTerms to array
  const candidateTerms: OfficialBoardTimetable[] = Array.isArray(selectedBoardTerms)
    ? selectedBoardTerms.filter((b) => isSuperAdminSyllabus(b))
    : selectedBoardTerms && isSuperAdminSyllabus(selectedBoardTerms)
    ? [selectedBoardTerms]
    : [];

  let hasNewerSuperAdminUpdate = false;
  let newerBoardId: string | undefined;
  let newerBoardName: string | undefined;
  let newerTermLabel: string | undefined;
  let newerBoardUpdatedAt: string | undefined;

  for (const termBoard of candidateTerms) {
    const boardUpdatedStr = termBoard.lastUpdated || termBoard.publishedAt;
    const boardLatestDate = extractBoardLatestDate(termBoard);
    let isCandidateNewer = false;

    if (activeMeta?.syncedFromBoardId === termBoard.id) {
      if (boardUpdatedStr && activeMeta.syncedFromBoardUpdatedAt) {
        const boardTs = new Date(boardUpdatedStr).getTime();
        const syncedTs = new Date(activeMeta.syncedFromBoardUpdatedAt).getTime();
        if (!isNaN(boardTs) && !isNaN(syncedTs) && boardTs > syncedTs) {
          isCandidateNewer = true;
        }
      }
      if (!isCandidateNewer && boardLatestDate && latestDate && boardLatestDate.getTime() > (latestDate as Date).getTime()) {
        isCandidateNewer = true;
      }
    } else if (boardLatestDate) {
      const boardIsUpcoming = boardLatestDate.getTime() >= todayStart;
      const boardIsNewer = !latestDate || boardLatestDate.getTime() > (latestDate as Date).getTime();
      if (boardIsUpcoming && boardIsNewer) {
        isCandidateNewer = true;
      }
    }

    if (isCandidateNewer) {
      hasNewerSuperAdminUpdate = true;
      newerBoardId = termBoard.id;
      newerBoardName = getCleanBoardBaseName(termBoard.boardNameMl || termBoard.boardName);
      newerTermLabel = termBoard.termMl || termBoard.term;
      newerBoardUpdatedAt = boardUpdatedStr;
      break;
    }
  }

  return {
    earliestDate,
    latestDate,
    dateRangeLabel,
    dateRangeLabelMl,
    isOutdated,
    daysExpired,
    hasAnyDates,
    totalClassesWithSubjects: classNumsWithSubjects.size,
    hasNewerSuperAdminUpdate,
    newerBoardId,
    newerBoardName,
    newerTermLabel,
    newerBoardUpdatedAt,
  };
}
