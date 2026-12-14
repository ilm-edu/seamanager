import React, { useMemo, useState } from "react";
import {
  Award,
  CalendarRange,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Layers,
  Lock,
  Printer,
  Sparkles,
  Trophy,
  Unlock,
} from "lucide-react";
import {
  Student,
  TarbiyahCycle,
  TarbiyahPublishCheckpoint,
  evaluateTarbiyahResultPublished,
  normalizeTarbiyahClassName,
} from "../../types";
import {
  computeBestStudentStandings,
  computeBestStudentStandingsForDateRange,
  computeMasterTermSummary,
  computeQuestionChampions,
  stampTarbiyahClassRanksInCycle,
} from "../../utils/tarbiyahEngine";
import {
  computeStudentPublishBreakdown,
  getIstWallDate,
  getLocalPeriodKey,
} from "../../utils/tarbiyahCadence";
import {
  computeTarbiyahTeamStandings,
  getStoredMadrasaTeams,
  getStoredTeamSpiritConfig,
} from "../../utils/meeladTeamEngine";
import TeamSpiritScoreboard from "../TeamSpiritScoreboard";
import TarbiyahPrintSheetModal from "./TarbiyahPrintSheetModal";

interface SadarRanksPublishTabProps {
  cycle: TarbiyahCycle;
  allCycles: TarbiyahCycle[];
  students: Student[];
  madrasaKey: string;
  madrasaName: string;
  madrasaRegNo?: string;
  madrasaPlace?: string;
  initialViewMode?: "cycle_ranks" | "master_summary";
  onUpdateCycle: (updater: (prev: TarbiyahCycle) => TarbiyahCycle) => void;
  themeDark?: boolean;
}

export default function SadarRanksPublishTab({
  cycle,
  allCycles,
  students,
  madrasaKey,
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  initialViewMode = "cycle_ranks",
  onUpdateCycle,
  themeDark = false,
}: SadarRanksPublishTabProps) {
  const todayYmd = useMemo(() => getLocalPeriodKey("daily", getIstWallDate()), []);
  const [viewMode, setViewMode] = useState<"cycle_ranks" | "master_summary">(initialViewMode);
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [checkpointLabel, setCheckpointLabel] = useState("");
  const [pubFromDate, setPubFromDate] = useState<string>(
    () => String(cycle.startDate || todayYmd).slice(0, 10)
  );
  const [pubToDate, setPubToDate] = useState<string>(() => {
    const cEnd = String(cycle.endDate || "").slice(0, 10);
    return cEnd && cEnd < todayYmd ? cEnd : todayYmd;
  });
  const [includeTermInRange, setIncludeTermInRange] = useState(false);
  const [rangePreviewMode, setRangePreviewMode] = useState<"full" | "range">("full");
  const [checkpointSavedMsg, setCheckpointSavedMsg] = useState(false);
  const [printSheetOpen, setPrintSheetOpen] = useState(false);

  const classesList = useMemo(() => {
    const set = new Set<string>();
    students
      .filter((s) => s.isActive !== false)
      .forEach((s) => set.add(normalizeTarbiyahClassName(s.classLevel)));
    return Array.from(set).sort(
      (a, b) => (parseInt(a.replace(/\D/g, ""), 10) || 999) - (parseInt(b.replace(/\D/g, ""), 10) || 999)
    );
  }, [students]);

  const pubEval = evaluateTarbiyahResultPublished(cycle);
  const standings = useMemo(
    () =>
      computeBestStudentStandings({
        cycle,
        students,
        madrasaKey,
        classFilter,
      }),
    [cycle, students, madrasaKey, classFilter]
  );

  const rangeStandings = useMemo(
    () =>
      computeBestStudentStandingsForDateRange({
        cycle,
        students,
        fromDate: pubFromDate,
        toDate: pubToDate,
        classFilter,
        includeTermQuestions: includeTermInRange,
      }),
    [cycle, students, pubFromDate, pubToDate, classFilter, includeTermInRange]
  );

  const champions = useMemo(
    () => computeQuestionChampions(cycle, students, classFilter),
    [cycle, students, classFilter]
  );

  const masterRows = useMemo(
    () => computeMasterTermSummary(allCycles, students),
    [allCycles, students]
  );

  const teamConfig = getStoredTeamSpiritConfig();
  const teamStandings = useMemo(() => {
    if (!cycle.teamSpiritEnabled && !teamConfig.enableInTarbiyah) return [];
    const teams = getStoredMadrasaTeams();
    return computeTarbiyahTeamStandings(
      students.filter((s) => s.isActive !== false),
      cycle.records || {},
      teams,
      teamConfig.separateGenderTeams
    );
  }, [cycle, students, teamConfig.enableInTarbiyah, teamConfig.separateGenderTeams]);

  const handleTogglePublish = () => {
    onUpdateCycle((prev) => {
      const nextPub = !prev.isPublishedBySadar;
      const base = {
        ...prev,
        isPublishedBySadar: nextPub,
        updatedAt: new Date().toISOString(),
      };
      return nextPub ? stampTarbiyahClassRanksInCycle(base) : base;
    });
  };

  const handleSaveCheckpoint = () => {
    const normFrom = pubFromDate && pubToDate && pubFromDate <= pubToDate ? pubFromDate : pubToDate || pubFromDate;
    const normTo = pubFromDate && pubToDate && pubFromDate <= pubToDate ? pubToDate : pubFromDate || pubToDate;
    const effectiveFrom = normFrom || String(cycle.startDate || todayYmd).slice(0, 10);
    const effectiveTo = normTo || todayYmd;

    const label =
      checkpointLabel.trim() ||
      `${effectiveFrom} – ${effectiveTo}`;

    const studentTotals: TarbiyahPublishCheckpoint["studentTotals"] = {};
    const periodTotals: NonNullable<TarbiyahPublishCheckpoint["periodTotals"]> = {};
    const rangeMap = new Map<string, (typeof rangeStandings)[number]>(rangeStandings.map((r) => [r.studentId, r]));

    standings.forEach((row) => {
      const cumBonus = row.record?.bonusPointsTotal || 0;
      studentTotals[row.studentId] = {
        parentPoints: row.parentPoints,
        teacherPoints: row.teacherPoints,
        bonusPoints: cumBonus,
        totalScore: row.tarbiyahScore,
        maxTotalScore: row.tarbiyahMaxScore,
      };
      const rRow = rangeMap.get(row.studentId);
      if (rRow) {
        periodTotals[row.studentId] = {
          parentPoints: rRow.parentPoints,
          teacherPoints: rRow.teacherPoints,
          bonusPoints: rRow.bonusPoints,
          totalScore: rRow.tarbiyahScore,
          maxTotalScore: rRow.tarbiyahMaxScore,
        };
      }
    });

    const nowIso = new Date().toISOString();
    const cp: TarbiyahPublishCheckpoint = {
      id: `cp_${Date.now().toString(36)}`,
      classLevel: classFilter === "ALL" ? "ALL" : classFilter,
      label,
      publishedAt: nowIso,
      fromDate: effectiveFrom,
      toDate: effectiveTo,
      isLocked: true,
      studentTotals,
      periodTotals,
    };

    onUpdateCycle((prev) =>
      stampTarbiyahClassRanksInCycle({
        ...prev,
        isPublishedBySadar: true,
        publishHistory: [...(prev.publishHistory || []), cp].slice(-30),
        updatedAt: nowIso,
      })
    );
    setCheckpointLabel("");
    setCheckpointSavedMsg(true);
    setTimeout(() => setCheckpointSavedMsg(false), 3000);
  };

  const handleToggleCheckpointLock = (cpId: string) => {
    onUpdateCycle((prev) => ({
      ...prev,
      publishHistory: (prev.publishHistory || []).map((cp) =>
        cp.id === cpId ? { ...cp, isLocked: cp.isLocked === false ? true : false } : cp
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const surfaceCls = themeDark
    ? "bg-slate-900 border-slate-800 text-white"
    : "bg-white border-slate-200 text-slate-900";
  const inputCls = themeDark
    ? "bg-slate-950 border-slate-800 text-white"
    : "bg-slate-50 border-slate-200 text-slate-900";

  return (
    <div className="space-y-4">
      {/* Publish Controls & Print Bar */}
      <div className={`p-4 sm:p-5 rounded-2xl border space-y-4 print:hidden ${surfaceCls}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-black">
              {pubEval.isPublished ? "ഫലം രക്ഷിതാക്കൾക്കായി പ്രസിദ്ധീകരിച്ചു" : "ഫലം ഇതുവരെ പ്രസിദ്ധീകരിച്ചിട്ടില്ല"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {pubEval.reason === "manual"
                ? "സദർ നേരിട്ട് പബ്ലിഷ് ചെയ്തു"
                : pubEval.reason === "scheduled"
                  ? "ഷെഡ്യൂൾ ചെയ്ത സമയത്ത് പബ്ലിഷ് ആയി"
                  : pubEval.reason === "auto_after_deadline"
                    ? "സമയപരിധിക്ക് ശേഷം സ്വയം പബ്ലിഷ് ആയി"
                    : "പ്രസിദ്ധീകരിക്കുന്നതുവരെ രക്ഷിതാക്കൾക്ക് ഉസ്താദിന്റെ മാർക്കും റാങ്കും കാണില്ല."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePublish}
              className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                cycle.isPublishedBySadar
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {cycle.isPublishedBySadar ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{cycle.isPublishedBySadar ? "ഫലം പിൻവലിക്കുക" : "ഫലം ഇപ്പോൾ പബ്ലിഷ് ചെയ്യുക"}</span>
            </button>
            <button
              type="button"
              onClick={() => setPrintSheetOpen(true)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                themeDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>പ്രിന്റ് / PDF</span>
            </button>
          </div>
        </div>

        {/* Date-Range Result Publish & Lock Bar */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <CalendarRange className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>നിശ്ചിത തീയതികളിലെ റിസൾട്ട് പബ്ലിഷ് &amp; ലോക്ക് (From – To)</span>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTermInRange}
                onChange={(e) => setIncludeTermInRange(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600"
              />
              <span>ടേം ചോദ്യങ്ങൾ കൂടി ഉൾപ്പെടുത്തുക</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 items-end">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-500">From തീയതി</label>
              <input
                type="date"
                value={pubFromDate}
                min={String(cycle.startDate || "").slice(0, 10) || undefined}
                max={String(cycle.endDate || "").slice(0, 10) || undefined}
                onChange={(e) => setPubFromDate(e.target.value)}
                className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-500">To തീയതി</label>
              <input
                type="date"
                value={pubToDate}
                min={String(cycle.startDate || "").slice(0, 10) || undefined}
                max={String(cycle.endDate || "").slice(0, 10) || undefined}
                onChange={(e) => setPubToDate(e.target.value)}
                className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-500">ചെക്ക്പോയിന്റ് പേര്</label>
              <input
                type="text"
                value={checkpointLabel}
                onChange={(e) => setCheckpointLabel(e.target.value)}
                placeholder="ഉദാ: ആഴ്ച 1 / പകുതി ടേം"
                className={`w-full min-h-[42px] px-3 rounded-xl border text-xs outline-none ${inputCls}`}
              />
            </div>
            <button
              type="button"
              onClick={handleSaveCheckpoint}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>ഈ തീയതികൾ പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്യുക</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            തിരഞ്ഞെടുത്ത തീയതികളിലെ ({pubFromDate || "—"} → {pubToDate || "—"}) പോയിന്റുകൾ മാത്രം കണക്കാക്കി പ്രസിദ്ധീകരിക്കുകയും ആ തീയതികളിൽ രക്ഷിതാക്കൾക്കും ക്ലാസ് ഉസ്താദുമാർക്കും മാറ്റം വരുത്താനാകാത്തവിധം ലോക്ക് ചെയ്യുകയും ചെയ്യും. സദറിന് എപ്പോൾ വേണമെങ്കിലും ലോക്ക് തുറക്കാം.
          </p>
        </div>

        {checkpointSavedMsg && (
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
            🔒 തിരഞ്ഞെടുത്ത തീയതികളിലെ റിസൾട്ട് പബ്ലിഷ് ചെയ്ത് ലോക്ക് ചെയ്തു — ക്ലൗഡിലേക്ക് ഉറപ്പിക്കാൻ താഴെയുള്ള &ldquo;ക്ലൗഡിലേക്ക് സേവ് ചെയ്യുക&rdquo; അമർത്തുക.
          </p>
        )}

        {(cycle.publishHistory?.length || 0) > 0 && (
          <div className="pt-2 space-y-2">
            <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
              പ്രസിദ്ധീകരിച്ച ചെക്ക്പോയിന്റുകളും ലോക്ക് നിയന്ത്രണവും:
            </div>
            <div className="space-y-1.5">
              {cycle.publishHistory!.slice().reverse().map((cp) => {
                const isCpLocked = cp.isLocked !== false && Boolean(cp.fromDate && cp.toDate);
                const fromStr = String(cp.fromDate || "").slice(0, 10);
                const toStr = String(cp.toDate || "").slice(0, 10);
                return (
                  <div
                    key={cp.id}
                    className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums ${inputCls}`}
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold flex flex-wrap items-center gap-1.5">
                        <span>{cp.label}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {cp.classLevel === "ALL" ? "എല്ലാ ക്ലാസുകളും" : cp.classLevel}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                            isCpLocked
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          }`}
                        >
                          {isCpLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          <span>{isCpLocked ? "ലോക്കാണ്" : "തുറന്നിരിക്കുന്നു"}</span>
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                        {fromStr && toStr ? `${fromStr} → ${toStr} · ` : ""}
                        പബ്ലിഷ്: {new Date(cp.publishedAt).toLocaleDateString("ml-IN")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCheckpointLock(cp.id)}
                      className={`min-h-[34px] px-3 rounded-xl border text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition ${
                        isCpLocked
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                          : "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {isCpLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>{isCpLocked ? "ലോക്ക് തുറക്കുക" : "വീണ്ടും ലോക്ക് ചെയ്യുക"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Mode Switch & Filters */}
      <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden ${surfaceCls}`}>
        <div className={`inline-flex p-1 rounded-xl border ${inputCls}`}>
          <button
            type="button"
            onClick={() => setViewMode("cycle_ranks")}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
              viewMode === "cycle_ranks" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            ഈ ടേമിലെ റാങ്കുകൾ
          </button>
          <button
            type="button"
            onClick={() => setViewMode("master_summary")}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
              viewMode === "master_summary" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            മാസ്റ്റർ സമ്മറി ({allCycles.filter((c) => !c.isArchived).length} ടേമുകൾ)
          </button>
        </div>

        {viewMode === "cycle_ranks" && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
            >
              <option value="ALL">എല്ലാ ക്ലാസുകളും</option>
              {classesList.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onUpdateCycle((prev) => ({
                  ...prev,
                  includeExamMarksInBestStudent: !prev.includeExamMarksInBestStudent,
                  updatedAt: new Date().toISOString(),
                }))
              }
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition ${
                cycle.includeExamMarksInBestStudent
                  ? "bg-emerald-600 text-white border-emerald-500"
                  : themeDark
                    ? "border-slate-700 text-slate-300"
                    : "border-slate-200 text-slate-700"
              }`}
            >
              {cycle.includeExamMarksInBestStudent ? "✓ പരീക്ഷാ മാർക്ക് + തർബിയ്യത്ത്" : "പരീക്ഷാ മാർക്ക് കൂടി ചേർക്കുക"}
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateCycle((prev) => ({
                  ...prev,
                  teamSpiritEnabled: !prev.teamSpiritEnabled,
                  updatedAt: new Date().toISOString(),
                }))
              }
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                cycle.teamSpiritEnabled
                  ? "bg-amber-600 text-white border-amber-500"
                  : themeDark
                    ? "border-slate-700 text-slate-300"
                    : "border-slate-200 text-slate-700"
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>ടീം സ്പിരിറ്റ്</span>
            </button>
          </div>
        )}
      </div>

      {/* Team Spirit Standings (Opt-in) */}
      {viewMode === "cycle_ranks" && teamStandings.length > 0 && (
        <div className={printSheetOpen ? "print:hidden" : ""}>
          <TeamSpiritScoreboard mode="tarbiyah" standings={teamStandings} isDark={themeDark} />
        </div>
      )}

      {/* Cycle Ranks OR Master Cross-Term Summary */}
      {viewMode === "cycle_ranks" ? (
        <div className={`space-y-4 ${printSheetOpen ? "print:hidden" : ""}`}>
          <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${surfaceCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-base font-black flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>
                  {rangePreviewMode === "range"
                    ? `തിരഞ്ഞെടുത്ത തീയതികളിലെ പട്ടിക (${pubFromDate} → ${pubToDate})`
                    : "മികച്ച വിദ്യാർത്ഥികളുടെ പട്ടിക"}
                </span>
              </h4>
              <div className="flex items-center gap-2">
                <div className={`inline-flex p-0.5 rounded-xl border text-[11px] font-bold ${inputCls}`}>
                  <button
                    type="button"
                    onClick={() => setRangePreviewMode("full")}
                    className={`min-h-[30px] px-2.5 rounded-lg cursor-pointer ${
                      rangePreviewMode === "full" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    ടേം ആകെ
                  </button>
                  <button
                    type="button"
                    onClick={() => setRangePreviewMode("range")}
                    className={`min-h-[30px] px-2.5 rounded-lg cursor-pointer ${
                      rangePreviewMode === "range" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    From–To പ്രിവ്യൂ
                  </button>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {(rangePreviewMode === "range" ? rangeStandings : standings).length} കുട്ടികൾ
                </span>
              </div>
            </div>

            {(rangePreviewMode === "range" ? rangeStandings : standings).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">ഈ ഫിൽറ്ററിൽ കുട്ടികളില്ല.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                      <th className="py-2 pr-3">റാങ്ക്</th>
                      <th className="py-2 pr-3">വിദ്യാർത്ഥി</th>
                      <th className="py-2 pr-3 text-right">രക്ഷിതാവ്</th>
                      <th className="py-2 pr-3 text-right">ഉസ്താദ്</th>
                      {rangePreviewMode === "full" && (cycle.publishHistory?.length || 0) > 0 && (
                        <th className="py-2 pr-3 text-right">ഈ പിരീഡ്</th>
                      )}
                      <th className="py-2 pr-3 text-right">
                        {rangePreviewMode === "range" ? "കാലയളവ് ആകെ" : "ഇതുവരെ ആകെ"}
                      </th>
                      {rangePreviewMode === "full" && cycle.includeExamMarksInBestStudent && (
                        <th className="py-2 pr-3 text-right">പരീക്ഷ %</th>
                      )}
                      <th className="py-2 text-right">സ്കോർ %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {(rangePreviewMode === "range" ? rangeStandings : standings).map((row) => {
                      const pubBk =
                        rangePreviewMode === "full" && (cycle.publishHistory?.length || 0) > 0
                          ? computeStudentPublishBreakdown(
                              cycle.publishHistory,
                              row.classLevel,
                              row.studentId,
                              row.tarbiyahScore,
                              row.tarbiyahMaxScore
                            )
                          : null;
                      return (
                        <tr key={row.studentId}>
                          <td className="py-2.5 pr-3 font-mono font-black text-emerald-600 dark:text-emerald-400">
                            #{row.rank}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold">{row.studentName}</div>
                            <div className="text-[11px] text-slate-500">{row.classLevel} {row.division}</div>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono">
                            {row.parentPoints}/{row.maxParentPoints}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono">
                            {row.teacherPoints}/{row.maxTeacherPoints}
                          </td>
                          {rangePreviewMode === "full" && (cycle.publishHistory?.length || 0) > 0 && (
                            <td className="py-2.5 pr-3 text-right font-mono text-emerald-700 dark:text-emerald-400">
                              {pubBk
                                ? pubBk.unPublishedDeltaScore > 0 || pubBk.unPublishedDeltaMaxScore > 0
                                  ? `${pubBk.unPublishedDeltaScore}/${pubBk.unPublishedDeltaMaxScore}`
                                  : `${pubBk.latestDeltaScore}/${pubBk.latestDeltaMaxScore}`
                                : "—"}
                            </td>
                          )}
                          <td className="py-2.5 pr-3 text-right font-mono font-bold">
                            {row.tarbiyahScore}/{row.tarbiyahMaxScore}
                          </td>
                          {rangePreviewMode === "full" && cycle.includeExamMarksInBestStudent && (
                            <td className="py-2.5 pr-3 text-right font-mono">
                              {row.examPct !== null ? `${row.examPct}%` : "—"}
                            </td>
                          )}
                          <td className="py-2.5 text-right font-mono font-black">
                            {row.compositeScore}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {champions.length > 0 && (
            <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 print:hidden ${surfaceCls}`}>
              <h4 className="text-base font-black flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>ചോദ്യവിഭാഗം ചാമ്പ്യൻമാർ</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {champions.map((ch) => (
                  <div
                    key={ch.questionId}
                    className={`p-3 rounded-2xl border ${
                      themeDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="text-xs font-extrabold">{ch.questionTitleMl}</div>
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono font-bold mt-0.5 tabular-nums">
                      ഉയർന്ന പോയിന്റ്: {ch.highestScore} pt
                    </div>
                    <div className="mt-2 space-y-1 text-xs">
                      {ch.topStudents.map((ts) => (
                        <div key={ts.studentId} className="truncate font-medium">
                          ★ {ts.studentName} ({ts.classLevel})
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${surfaceCls} ${printSheetOpen ? "print:hidden" : ""}`}>
          <div className="flex items-center justify-between">
            <h4 className="text-base font-black flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>എല്ലാ ടേമുകളിലെയും ആകെ പ്രകടനം</span>
            </h4>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{masterRows.length} കുട്ടികൾ</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                  <th className="py-2 pr-3">റാങ്ക്</th>
                  <th className="py-2 pr-3">വിദ്യാർത്ഥി</th>
                  <th className="py-2 pr-3 text-right">ടേമുകൾ</th>
                  <th className="py-2 pr-3 text-right">ആകെ പോയിന്റ്</th>
                  <th className="py-2 text-right">ശതമാനം</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {masterRows.map((row) => (
                  <tr key={row.studentId}>
                    <td className="py-2.5 pr-3 font-mono font-black text-emerald-600 dark:text-emerald-400">
                      #{row.rank}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold">{row.studentName}</div>
                      <div className="text-[11px] text-slate-500">{row.classLevel} {row.division}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">{row.termsParticipated}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold">
                      {row.totalScore}/{row.maxScore}
                    </td>
                    <td className="py-2.5 text-right font-mono font-black">{row.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TarbiyahPrintSheetModal
        isOpen={printSheetOpen}
        onClose={() => setPrintSheetOpen(false)}
        mode={viewMode}
        madrasaName={madrasaName}
        madrasaPlace={madrasaPlace}
        madrasaRegNo={madrasaRegNo}
        cycle={cycle}
        classFilter={classFilter}
        standings={standings}
        masterRows={masterRows}
        allCyclesCount={allCycles.filter((c) => !c.isArchived).length}
      />
    </div>
  );
}
