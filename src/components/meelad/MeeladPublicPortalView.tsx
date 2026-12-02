import React, { useEffect, useMemo, useState } from "react";
import {
  Trophy,
  Search,
  Sparkles,
  Clock,
  MapPin,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Award,
  Mic,
  PenLine,
  QrCode,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { GenderViewFilter } from "../../types/meeladFest";

interface MeeladPublicPortalViewProps {
  initialChestNo?: number;
  initialStageId?: string;
  initialProgramId?: string;
  onBackToApp?: () => void;
}

export const MeeladPublicPortalView: React.FC<MeeladPublicPortalViewProps> = ({
  initialChestNo,
  initialStageId,
  initialProgramId,
  onBackToApp,
}) => {
  const {
    festSettings,
    teams,
    categories,
    students,
    programs,
    stages,
    genderFilter,
    setGenderFilter,
    getTeamScores,
    getStudentScores,
    getCategoryChampions,
    getGrandChampions,
    getTopVocalScorers,
    getTopPenScorers,
    classAwards,
    isFestCloudSyncing,
    showFestToast,
    isDark,
  } = useFest();

  const [activeTab, setActiveTab] = useState<
    | "student-search"
    | "leaderboard"
    | "stage-live"
    | "champions"
    | "results"
    | "awards"
  >(() => {
    if (initialChestNo) return "student-search";
    if (initialStageId) return "stage-live";
    return "leaderboard";
  });

  const [studentQuery, setStudentQuery] = useState<string>(
    initialChestNo ? String(initialChestNo) : ""
  );
  const [selectedStageFilter, setSelectedStageFilter] = useState<string>(
    initialStageId || "All"
  );

  const teamScores = getTeamScores();
  const studentScores = getStudentScores("All");
  const grandChampions = getGrandChampions();
  const categoryChampions = getCategoryChampions();
  const vocalScorers = getTopVocalScorers().slice(0, 5);
  const penScorers = getTopPenScorers().slice(0, 5);

  const publishedPrograms = useMemo(
    () =>
      programs.filter(
        (p) =>
          p.status === "Published" &&
          (genderFilter === "All" ||
            p.gender === genderFilter ||
            p.gender === "Mix")
      ),
    [programs, genderFilter]
  );

  const lookupStudent = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return null;
    const found = students.find(
      (s) => String(s.chestNo) === q || s.name.toLowerCase().includes(q)
    );
    if (!found) return null;

    const stuPrograms = programs
      .filter((p) => p.participants.some((pt) => pt.studentId === found.id))
      .map((p) => {
        const pt = p.participants.find((part) => part.studentId === found.id)!;
        const stg = stages.find((st) => st.id === p.stageId);
        return { program: p, participant: pt, stage: stg };
      });

    const scoreData = studentScores.find((sc) => sc.student.id === found.id);
    const certMatch = initialProgramId
      ? stuPrograms.find(
          (item) =>
            item.program.id === initialProgramId &&
            item.program.status === "Published"
        )
      : undefined;

    return {
      student: found,
      team: teams.find((t) => t.id === found.teamId),
      category: categories.find((c) => c.id === found.categoryId),
      scoreData,
      programs: stuPrograms,
      certMatch,
    };
  }, [
    studentQuery,
    students,
    programs,
    stages,
    teams,
    categories,
    studentScores,
    initialProgramId,
  ]);

  useEffect(() => {
    if (initialChestNo) {
      setStudentQuery(String(initialChestNo));
      setActiveTab("student-search");
    } else if (initialStageId) {
      setSelectedStageFilter(initialStageId);
      setActiveTab("stage-live");
    }
  }, [initialChestNo, initialStageId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentQuery.trim()) return;
    if (!lookupStudent) {
      showFestToast(
        "ഈ ചെസ്റ്റ് നമ്പറിലോ പേരിലോ വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല.",
        "amber"
      );
    }
  };

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800 text-white"
    : "bg-white border-slate-200 text-slate-900";

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6 space-y-5 pb-16">
      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-emerald-800 via-teal-900 to-slate-900 text-white rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase">
                Live Public Portal
              </span>
              {isFestCloudSyncing && (
                <span className="text-[11px] text-emerald-200">
                  വിവരങ്ങൾ പുതുക്കുന്നു...
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-3xl font-black">
              {festSettings.festName}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100">
              {festSettings.madrassaName} · {festSettings.venue}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {onBackToApp && (
              <button
                type="button"
                onClick={onBackToApp}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>തിരികെ</span>
              </button>
            )}
          </div>
        </div>

        {/* Gender Filter Pills */}
        <div className="inline-flex bg-slate-950/50 p-1 rounded-xl gap-1 text-xs">
          {(["All", "Male", "Female"] as GenderViewFilter[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenderFilter(g)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                genderFilter === g
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-200 hover:text-white"
              }`}
            >
              {g === "All" ? "എല്ലാം" : g === "Male" ? "ആൺകുട്ടികൾ" : "പെൺകുട്ടികൾ"}
            </button>
          ))}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[
          { id: "leaderboard", label: "ടീം സ്കോർ ബോർഡ്", icon: Trophy },
          { id: "student-search", label: "ചെസ്റ്റ് നമ്പർ / QR തിരയൽ", icon: QrCode },
          { id: "stage-live", label: "വേദികൾ ലൈവ്", icon: Clock },
          { id: "results", label: "പ്രസിദ്ധീകരിച്ച ഫലങ്ങൾ", icon: CheckCircle2 },
          { id: "champions", label: "കലാപ്രതിഭകൾ", icon: Sparkles },
          { id: "awards", label: "ക്ലാസ് അവാർഡുകൾ", icon: Award },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-2.5 rounded-2xl font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer border transition ${
                active
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : `${cardBg} hover:border-emerald-400`
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: STUDENT QR / CHEST LOOKUP */}
      {activeTab === "student-search" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSearchSubmit}
            className={`p-4 rounded-3xl border flex gap-2 ${cardBg}`}
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="ചെസ്റ്റ് നമ്പർ അല്ലെങ്കിൽ കുട്ടിയുടെ പേര് നൽകുക (ഉദാ: 1001)..."
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-bold"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              തിരയുക
            </button>
          </form>

          {lookupStudent ? (
            <div className={`p-5 sm:p-6 rounded-3xl border space-y-5 ${cardBg}`}>
              {/* Tier 5 Certificate Verification Banner */}
              {lookupStudent.certMatch && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 flex items-start gap-3">
                  <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                  <div className="text-xs">
                    <div className="font-extrabold text-emerald-800 dark:text-emerald-300">
                      ആധികാരിക സർട്ടിഫിക്കറ്റ് സ്ഥിരീകരിച്ചു (Verified Certificate)
                    </div>
                    <p className="text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {lookupStudent.certMatch.program.name} —{" "}
                      {lookupStudent.certMatch.participant.rank
                        ? `Rank #${lookupStudent.certMatch.participant.rank}`
                        : ""}{" "}
                      (Grade {lookupStudent.certMatch.participant.grade})
                    </p>
                  </div>
                </div>
              )}

              {/* Candidate Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white font-mono font-black text-lg flex items-center justify-center shrink-0 tabular-nums">
                    #{lookupStudent.student.chestNo}
                  </div>
                  <div>
                    <h2 className="text-lg font-black">
                      {lookupStudent.student.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      ക്ലാസ് {lookupStudent.student.classNumber} ·{" "}
                      {lookupStudent.category?.name}
                    </p>
                    <div
                      className="text-xs font-extrabold mt-0.5"
                      style={{ color: lookupStudent.team?.color }}
                    >
                      {lookupStudent.team?.name}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center">
                  <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    ആകെ നേടിയ പോയിന്റ്
                  </div>
                  <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {lookupStudent.scoreData?.totalPoints || 0} pts
                  </div>
                </div>
              </div>

              {/* Candidate Programs & Live Status (Privacy Safe: Only published scores shown) */}
              <div className="space-y-2.5">
                <h3 className="font-extrabold text-sm">
                  പങ്കെടുക്കുന്ന പ്രോഗ്രാമുകൾ ({lookupStudent.programs.length})
                </h3>
                {lookupStudent.programs.map(
                  ({ program, participant, stage }) => {
                    const isPublished = program.status === "Published";
                    return (
                      <div
                        key={program.id}
                        className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                              {program.code}
                            </span>
                            <span className="font-extrabold text-sm">
                              {program.name}
                            </span>
                            {participant.checkedInAt && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                ✓ ഗ്രീൻ റൂമിൽ റിപ്പോർട്ട് ചെയ്തു ({participant.checkedInAt})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-3">
                            <span>
                              <MapPin className="w-3 h-3 inline mr-0.5" />
                              {stage?.name || program.location}
                            </span>
                            {program.scheduledTime && (
                              <span>
                                <Clock className="w-3 h-3 inline mr-0.5" />
                                {program.scheduledTime}
                              </span>
                            )}
                            {program.hasPrelimRound &&
                              participant.isPrelimQualified && (
                                <span className="text-emerald-600 font-bold">
                                  🌟 ഫൈനലിലേക്ക് യോഗ്യത നേടി
                                </span>
                              )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isPublished ? (
                            <div className="px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-black text-center">
                              {participant.rank === 1
                                ? "🥇 1st Prize"
                                : participant.rank === 2
                                ? "🥈 2nd Prize"
                                : participant.rank === 3
                                ? "🥉 3rd Prize"
                                : "ഫലം വന്നു"}{" "}
                              {participant.grade && participant.grade !== "None"
                                ? `· Grade ${participant.grade}`
                                : ""}
                            </div>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold inline-block">
                              {program.status === "In Progress"
                                ? "വേദിയിൽ നടക്കുന്നു"
                                : "ഫലം പ്രഖ്യാപിച്ചിട്ടില്ല"}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          ) : (
            <div className={`p-8 rounded-3xl border text-center text-xs ${cardBg}`}>
              ചെസ്റ്റ് കാർഡിലെ QR കോഡ് സ്കാൻ ചെയ്യുകയോ മുകളിൽ ചെസ്റ്റ് നമ്പർ / പേര് നൽകി തിരയുകയോ ചെയ്യുക.
            </div>
          )}
        </div>
      )}

      {/* TAB: LEADERBOARD */}
      {activeTab === "leaderboard" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {teamScores.map((ts, idx) => (
            <div key={ts.team.id} className={`p-5 rounded-3xl border ${cardBg}`}>
              <div className="flex items-center justify-between">
                <span className="text-2xl">
                  {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                </span>
                <span
                  className="text-3xl font-black tabular-nums"
                  style={{ color: ts.team.color }}
                >
                  {ts.totalPoints}
                </span>
              </div>
              <h3 className="font-extrabold text-base mt-2">{ts.team.name}</h3>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                1st: {ts.firstCount} · 2nd: {ts.secondCount} · 3rd:{" "}
                {ts.thirdCount} · A+: {ts.aPlusCount}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* TAB: STAGE LIVE BOARD (TIER 4 QR LANDING) */}
      {activeTab === "stage-live" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <button
              type="button"
              onClick={() => setSelectedStageFilter("All")}
              className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                selectedStageFilter === "All"
                  ? "bg-emerald-600 text-white"
                  : `${cardBg} border`
              }`}
            >
              എല്ലാ വേദികളും
            </button>
            {stages.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStageFilter(st.id)}
                className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedStageFilter === st.id
                    ? "bg-emerald-600 text-white"
                    : `${cardBg} border`
                }`}
              >
                {st.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {programs
              .filter(
                (p) =>
                  selectedStageFilter === "All" ||
                  p.stageId === selectedStageFilter
              )
              .map((prog) => {
                const st = stages.find((s) => s.id === prog.stageId);
                return (
                  <div
                    key={prog.id}
                    className={`p-4 rounded-2xl border space-y-2 ${cardBg}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {prog.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          prog.status === "In Progress"
                            ? "bg-rose-100 text-rose-700"
                            : prog.status === "Published"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {prog.status === "In Progress"
                          ? "🔴 ഇപ്പോൾ വേദിയിൽ"
                          : prog.status === "Published"
                          ? "✅ ഫലം വന്നു"
                          : prog.scheduledTime || "തയ്യാറെടുക്കുന്നു"}
                      </span>
                    </div>
                    <div className="font-extrabold text-sm">{prog.name}</div>
                    <div className="text-xs text-slate-500">
                      {st?.name || prog.location} ·{" "}
                      {prog.scheduledTime || "സമയം നിശ്ചയിച്ചിട്ടില്ല"}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB: PUBLISHED RESULTS */}
      {activeTab === "results" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {publishedPrograms.map((prog) => {
            const winners = prog.participants
              .filter((pt) => pt.rank === 1 || pt.rank === 2 || pt.rank === 3)
              .sort((a, b) => (a.rank || 9) - (b.rank || 9));
            return (
              <div
                key={prog.id}
                className={`p-4 rounded-2xl border space-y-2.5 ${cardBg}`}
              >
                <div className="font-extrabold text-sm">
                  {prog.code} · {prog.name}
                </div>
                <div className="space-y-1.5 text-xs">
                  {winners.map((w) => {
                    const stu = students.find((s) => s.id === w.studentId);
                    const team = teams.find((t) => t.id === w.teamId);
                    return (
                      <div
                        key={w.studentId}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                      >
                        <span className="font-bold">
                          {w.rank === 1 ? "🥇" : w.rank === 2 ? "🥈" : "🥉"} #
                          {w.chestNo} {stu?.name}
                        </span>
                        <span
                          className="font-bold"
                          style={{ color: team?.color }}
                        >
                          {team?.name} · {w.grade}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: CHAMPIONS */}
      {activeTab === "champions" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-emerald-700 text-white">
              <div className="text-xs font-bold text-amber-300">
                കലാപ്രതിഭ (Boys Champion)
              </div>
              <div className="text-xl font-black mt-1">
                {grandChampions.boysChampion
                  ? `#${grandChampions.boysChampion.student.chestNo} ${grandChampions.boysChampion.student.name}`
                  : "-"}
              </div>
              <div className="text-xs text-emerald-100 tabular-nums">
                {grandChampions.boysChampion?.totalPoints || 0} pts
              </div>
            </div>
            <div className="p-5 rounded-3xl bg-teal-700 text-white">
              <div className="text-xs font-bold text-amber-300">
                കലാതിലകം (Girls Champion)
              </div>
              <div className="text-xl font-black mt-1">
                {grandChampions.girlsChampion
                  ? `#${grandChampions.girlsChampion.student.chestNo} ${grandChampions.girlsChampion.student.name}`
                  : "-"}
              </div>
              <div className="text-xs text-teal-100 tabular-nums">
                {grandChampions.girlsChampion?.totalPoints || 0} pts
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`p-5 rounded-3xl border space-y-2 ${cardBg}`}>
              <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-emerald-600" />
                ടോപ് സ്റ്റേജ് സ്‌കോറർമാർ
              </h4>
              {vocalScorers.map((sc, i) => (
                <div
                  key={sc.student.id}
                  className="flex justify-between text-xs py-1"
                >
                  <span className="font-bold">
                    {i + 1}. #{sc.student.chestNo} {sc.student.name}
                  </span>
                  <span className="font-black text-emerald-600 tabular-nums">
                    {sc.stagePoints} pts
                  </span>
                </div>
              ))}
            </div>
            <div className={`p-5 rounded-3xl border space-y-2 ${cardBg}`}>
              <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                <PenLine className="w-4 h-4 text-sky-600" />
                ടോപ് ഓഫ്-സ്റ്റേജ് സ്‌കോറർമാർ
              </h4>
              {penScorers.map((sc, i) => (
                <div
                  key={sc.student.id}
                  className="flex justify-between text-xs py-1"
                >
                  <span className="font-bold">
                    {i + 1}. #{sc.student.chestNo} {sc.student.name}
                  </span>
                  <span className="font-black text-sky-600 tabular-nums">
                    {sc.offStagePoints} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h4 className="font-extrabold text-sm">കാറ്റഗറി ചാമ്പ്യന്മാർ</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {categoryChampions.map(({ category, champion }) => (
                <div
                  key={category.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs flex justify-between"
                >
                  <span className="font-bold">{category.name}</span>
                  <span className="font-extrabold text-emerald-600">
                    {champion
                      ? `#${champion.student.chestNo} ${champion.student.name} (${champion.totalPoints})`
                      : "-"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: CLASS AWARDS */}
      {activeTab === "awards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {classAwards.map((aw) => (
            <div key={aw.id} className={`p-4 rounded-2xl border ${cardBg}`}>
              <div className="text-[11px] font-bold text-emerald-600">
                {aw.classStandard} · {aw.date}
              </div>
              <div className="font-extrabold text-sm mt-0.5">
                {aw.awardType}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {aw.winners
                  .map((w) => `#${w.place}: ${w.studentName}`)
                  .join(" · ")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
