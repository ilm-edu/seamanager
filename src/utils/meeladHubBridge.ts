import { Student as HubStudent } from "../types";
import {
  FestCategory,
  FestStudent,
  FestTeam,
} from "../types/meeladFest";
import {
  evaluateStudentMeeladCategory,
  findTeamForStudent,
  getStoredMadrasaTeams,
  getStoredMeeladRuleConfig,
  getStoredTeamSpiritConfig,
  MadrasaTeam,
  MeeladCategoryRule,
} from "./meeladTeamEngine";

function parseClassNums(classes: string[]): number[] {
  const nums = classes
    .map((c) => parseInt(String(c).replace(/\D/g, ""), 10))
    .filter((n) => !isNaN(n) && n >= 1 && n <= 12);
  return nums.length > 0 ? Array.from(new Set(nums)).sort((a, b) => a - b) : [1];
}

function hubTeamToFestTeam(t: MadrasaTeam): FestTeam {
  return {
    id: t.id,
    name: t.name,
    code: t.shortCode ? `T-${t.shortCode}` : "TEAM",
    color: t.flagColor || "#059669",
    bgGradient: "from-emerald-500 to-teal-600",
    genderScope: t.genderScope || "all",
    description:
      t.genderScope === "male"
        ? "ആൺകുട്ടികളുടെ ടീം"
        : t.genderScope === "female"
        ? "പെൺകുട്ടികളുടെ ടീം"
        : "മദ്റസ ടീം",
  };
}

function hubRuleToFestCategory(
  rule: MeeladCategoryRule,
  index: number,
  existingCategories: FestCategory[]
): FestCategory {
  const existing =
    existingCategories.find((c) => c.id === rule.id) ||
    existingCategories.find(
      (c) =>
        c.gender === (rule.genderScope === "female" ? "Female" : "Male") &&
        c.name.toLowerCase().includes((rule.nameEn || rule.nameMl || "").toLowerCase())
    );

  const start = existing?.chestRange?.start ?? 1000 + index * 100;
  const end = existing?.chestRange?.end ?? start + 89;

  return {
    id: rule.id,
    name: `${rule.nameMl || rule.name}${rule.nameEn ? ` (${rule.nameEn})` : ""}`,
    gender: rule.genderScope === "female" ? "Female" : "Male",
    classes: parseClassNums(rule.classes),
    chestRange: { start, end },
  };
}

/**
 * Maps Central Hub rules, teams, and active students into Meelad Fest structures
 * while preserving existing chest numbers and program registrations.
 */
export function buildMeeladSyncFromCentralHub(
  hubStudents: HubStudent[],
  existingStudents: FestStudent[],
  existingCategories: FestCategory[]
): {
  teams: FestTeam[];
  categories: FestCategory[];
  students: FestStudent[];
  addedCount: number;
  updatedCount: number;
} {
  const ruleConfig = getStoredMeeladRuleConfig();
  const hubTeams = getStoredMadrasaTeams();
  const spiritConfig = getStoredTeamSpiritConfig();

  const relevantHubTeams = spiritConfig.separateGenderTeams
    ? hubTeams.filter((t) => t.genderScope === "male" || t.genderScope === "female")
    : hubTeams.filter((t) => !t.genderScope || t.genderScope === "all");

  const teams: FestTeam[] = (relevantHubTeams.length > 0 ? relevantHubTeams : hubTeams).map(
    hubTeamToFestTeam
  );

  const sortedRules = [...ruleConfig.rules].sort((a, b) => {
    if (a.genderScope !== b.genderScope) return a.genderScope === "male" ? -1 : 1;
    return a.order - b.order;
  });

  const categories: FestCategory[] = sortedRules.map((rule, idx) =>
    hubRuleToFestCategory(rule, idx, existingCategories)
  );

  const activeHubStudents = hubStudents.filter((s) => s.isActive !== false);
  const usedChests = new Set<number>();
  const highestByCategory: Record<string, number> = {};

  categories.forEach((c) => {
    highestByCategory[c.id] = c.chestRange.start - 1;
  });

  // Pre-seed existing matches
  existingStudents.forEach((es) => {
    usedChests.add(es.chestNo);
    if (
      highestByCategory[es.categoryId] === undefined ||
      es.chestNo > highestByCategory[es.categoryId]
    ) {
      highestByCategory[es.categoryId] = es.chestNo;
    }
  });

  let addedCount = 0;
  let updatedCount = 0;

  const syncedStudents: FestStudent[] = activeHubStudents.map((hs, idx) => {
    const classNumber =
      parseInt(String(hs.classLevel || "1").replace(/\D/g, ""), 10) || 1;
    const gender: "Male" | "Female" = hs.gender === "Female" ? "Female" : "Male";

    // Match existing fest student by hubStudentId, id, or normalized name + class
    const prev =
      existingStudents.find(
        (es) => es.hubStudentId === hs.id || es.id === hs.id
      ) ||
      existingStudents.find(
        (es) =>
          es.name.trim().toLowerCase() === (hs.name || "").trim().toLowerCase() &&
          es.classNumber === classNumber &&
          es.gender === gender
      );

    // Resolve Meelad Category
    const evalRes = evaluateStudentMeeladCategory(hs, ruleConfig);
    const targetCatName = (hs.festivalCategory || evalRes.resolvedCategory || "").toLowerCase();

    const matchedCat =
      categories.find(
        (c) =>
          c.gender === gender &&
          (c.name.toLowerCase() === targetCatName ||
            c.name.toLowerCase().includes(targetCatName) ||
            targetCatName.includes(c.name.toLowerCase().split(" (")[0]))
      ) ||
      categories.find((c) => c.gender === gender && c.classes.includes(classNumber)) ||
      categories.find((c) => c.gender === gender) ||
      categories[0];

    const categoryId = matchedCat?.id || "general";

    // Resolve Team
    const matchedHubTeam = findTeamForStudent(hs, hubTeams);
    const fallbackTeam =
      teams.find(
        (t) =>
          t.genderScope === "all" ||
          !t.genderScope ||
          (gender === "Female" ? t.genderScope === "female" : t.genderScope === "male")
      ) || teams[idx % Math.max(1, teams.length)];
    const teamId = matchedHubTeam?.id || fallbackTeam?.id || "team_1";

    let chestNo = prev?.chestNo;
    if (!chestNo) {
      let candidate = (highestByCategory[categoryId] ?? 999) + 1;
      while (usedChests.has(candidate)) {
        candidate += 1;
      }
      chestNo = candidate;
      usedChests.add(chestNo);
      highestByCategory[categoryId] = chestNo;
      addedCount += 1;
    } else {
      updatedCount += 1;
    }

    return {
      id: prev?.id || `hub_${hs.id}`,
      hubStudentId: hs.id,
      chestNo,
      name: hs.name,
      gender,
      categoryId,
      classNumber,
      teamId,
      phone: hs.phone || undefined,
      parentName: hs.fatherName || undefined,
      assignedProgramIds: prev?.assignedProgramIds || [],
    };
  });

  // Preserve manual fest-only students if they don't correspond to any deleted hub student
  const syncedHubIds = new Set(syncedStudents.map((s) => s.hubStudentId).filter(Boolean));
  const manualExtras = existingStudents.filter(
    (es) => !es.hubStudentId && !syncedHubIds.has(es.id)
  );

  return {
    teams,
    categories,
    students: [...syncedStudents, ...manualExtras].sort((a, b) => a.chestNo - b.chestNo),
    addedCount,
    updatedCount,
  };
}

export function getPublicAppOrigin(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildCandidateQrUrl(
  instUid: string | undefined,
  chestNo: number
): string {
  const base = getPublicAppOrigin();
  const instParam = instUid ? `&inst=${encodeURIComponent(instUid)}` : "";
  return `${base}?view=meelad-portal${instParam}&chest=${chestNo}`;
}

export function buildStageQrUrl(
  instUid: string | undefined,
  stageId: string
): string {
  const base = getPublicAppOrigin();
  const instParam = instUid ? `&inst=${encodeURIComponent(instUid)}` : "";
  return `${base}?view=meelad-portal${instParam}&stage=${encodeURIComponent(stageId)}`;
}

export function buildCertificateQrUrl(
  instUid: string | undefined,
  chestNo: number,
  programId: string
): string {
  const base = getPublicAppOrigin();
  const instParam = instUid ? `&inst=${encodeURIComponent(instUid)}` : "";
  return `${base}?view=meelad-portal${instParam}&chest=${chestNo}&prog=${encodeURIComponent(programId)}`;
}

export interface ParsedMeeladQr {
  type: "candidate" | "stage" | "certificate" | "unknown";
  chestNo?: number;
  stageId?: string;
  programId?: string;
  instUid?: string;
}

export function parseMeeladQrPayload(raw: string): ParsedMeeladQr {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { type: "unknown" };

  // Pure numeric chest number scan (e.g. "1004")
  if (/^\d{2,6}$/.test(trimmed)) {
    return { type: "candidate", chestNo: parseInt(trimmed, 10) };
  }

  try {
    const url = new URL(trimmed, window.location.origin);
    const chestStr = url.searchParams.get("chest");
    const stageStr = url.searchParams.get("stage");
    const progStr = url.searchParams.get("prog");
    const instStr = url.searchParams.get("inst") || undefined;

    if (chestStr && /^\d+$/.test(chestStr)) {
      return {
        type: progStr ? "certificate" : "candidate",
        chestNo: parseInt(chestStr, 10),
        programId: progStr || undefined,
        instUid: instStr,
      };
    }
    if (stageStr) {
      return {
        type: "stage",
        stageId: stageStr,
        instUid: instStr,
      };
    }
  } catch {
    // Fallback regex extraction
    const chestMatch = trimmed.match(/chest=(\d+)/i);
    if (chestMatch) {
      return { type: "candidate", chestNo: parseInt(chestMatch[1], 10) };
    }
  }

  return { type: "unknown" };
}
