import React, { useMemo, useState } from "react";
import confetti from "canvas-confetti";
import {
  Trophy,
  Sparkles,
  CheckCircle2,
  Award,
  Mic,
  PenLine,
  Printer,
  X,
  Plus,
  Trash2,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { FestProgram, ProgramParticipant } from "../../types/meeladFest";
import { MeeladQrVisual } from "./MeeladQrVisual";
import { buildCertificateQrUrl } from "../../utils/meeladHubBridge";

export const MeeladResultsView: React.FC = () => {
  const {
    programs,
    students,
    teams,
    categories,
    eventInfo,
    institutionUid,
    getTeamScores,
    getGrandChampions,
    getCategoryChampions,
    getTopVocalScorers,
    getTopPenScorers,
    getSmartPublishRecommendations,
    publishProgramResult,
    unpublishProgramResult,
    publishAllEvaluated,
    classAwards,
    addClassAward,
    deleteClassAward,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [activeSubTab, setActiveSubTab] = useState<
    "publisher" | "champions" | "awards"
  >("publisher");
  const [certificatePreview, setCertificatePreview] = useState<{
    program: FestProgram;
    participant: ProgramParticipant;
    studentName: string;
    teamName: string;
    categoryName: string;
  } | null>(null);

  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [awardForm, setAwardForm] = useState({
    awardType: "100% Attendance Proficiency",
    classStandard: "Class 5",
    winner1Name: "",
  });

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const teamScores = getTeamScores();
  const recommendations = getSmartPublishRecommendations();
  const publishedPrograms = useMemo(
    () => programs.filter((p) => p.status === "Published"),
    [programs]
  );
  const grandChampions = getGrandChampions();
  const categoryChampions = getCategoryChampions();
  const vocalScorers = getTopVocalScorers().slice(0, 5);
  const penScorers = getTopPenScorers().slice(0, 5);

  const triggerConfetti = () => {
    try {
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
    } catch {}
  };

  const handlePublishOne = (prog: FestProgram) => {
    publishProgramResult(prog.id);
    triggerConfetti();
    showFestToast(`${prog.name} ഫലം പ്രസിദ്ധീകരിച്ചു!`);
  };

  const handlePublishAll = () => {
    publishAllEvaluated();
    triggerConfetti();
    showFestToast("തയ്യാറായ എല്ലാ പ്രോഗ്രാമുകളും പബ്ലിഷ് ചെയ്തു!");
  };

  const handleSaveClassAward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!awardForm.winner1Name.trim()) return;
    addClassAward({
      awardType: awardForm.awardType,
      classStandard: awardForm.classStandard,
      date: new Date().toISOString().split("T")[0],
      winners: [{ place: 1, studentName: awardForm.winner1Name.trim() }],
    });
    setAwardForm({ ...awardForm, winner1Name: "" });
    setIsAwardModalOpen(false);
    showFestToast("ക്ലാസ് അവാർഡ് ചേർത്തു.");
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header & Tabs */}
      <div
        className={`p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardBg}`}
      >
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>റിസൾട്ടുകളും സ്മാർട്ട് പബ്ലിഷറും</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            പബ്ലിഷ് ചെയ്തവ: {publishedPrograms.length} · പബ്ലിഷ് ചെയ്യാൻ തയ്യാർ:{" "}
            {recommendations.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl text-xs">
          <button
            type="button"
            onClick={() => setActiveSubTab("publisher")}
            className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
              activeSubTab === "publisher"
                ? "bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            സ്മാർട്ട് പബ്ലിഷർ ({recommendations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("champions")}
            className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
              activeSubTab === "champions"
                ? "bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            പ്രതിഭകൾ (Champions)
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("awards")}
            className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
              activeSubTab === "awards"
                ? "bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            ക്ലാസ് അവാർഡുകൾ ({classAwards.length})
          </button>
        </div>
      </div>

      {/* TAB 1: SMART PUBLISHER & PUBLISHED LIST */}
      {activeSubTab === "publisher" && (
        <div className="space-y-5">
          {/* Smart Queue */}
          <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>
                    സ്മാർട്ട് റിസൾട്ട് ക്യൂ (ടീമുകൾ തമ്മിലുള്ള ബാലൻസ് അനുസരിച്ച്)
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  ആവേശം നിലനിർത്താൻ ഏത് ഫലം ആദ്യം പബ്ലിഷ് ചെയ്യണമെന്ന നിർദ്ദേശം.
                </p>
              </div>
              {recommendations.length > 0 && (
                <button
                  type="button"
                  onClick={handlePublishAll}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
                >
                  എല്ലാം പബ്ലിഷ് ചെയ്യുക ({recommendations.length})
                </button>
              )}
            </div>

            {recommendations.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 text-center">
                നിലവിൽ മൂല്യനിർണ്ണയം പൂർത്തിയാക്കി പബ്ലിഷ് ചെയ്യാൻ കാത്തിരിക്കുന്ന ഇനങ്ങൾ ഇല്ല.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recommendations.map((rec) => (
                  <div
                    key={rec.program.id}
                    className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-800">
                          {rec.program.code}
                        </span>
                        <span className="font-extrabold text-sm">
                          {rec.program.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {rec.reason}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePublishOne(rec.program)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      പബ്ലിഷ് ചെയ്യുക
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Published Programs & Certificate Printing (Tier 5 QR) */}
          <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
            <h3 className="font-extrabold text-sm">
              പ്രസിദ്ധീകരിച്ച ഫലങ്ങളും QR സർട്ടിഫിക്കറ്റുകളും ({publishedPrograms.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {publishedPrograms.map((prog) => {
                const winners = prog.participants
                  .filter((pt) => pt.rank === 1 || pt.rank === 2 || pt.rank === 3)
                  .sort((a, b) => (a.rank || 9) - (b.rank || 9));
                const cat = categories.find((c) => c.id === prog.categoryId);

                return (
                  <div
                    key={prog.id}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          {prog.code} · {cat?.name || "ജനറൽ"}
                        </span>
                        <h4 className="font-extrabold text-sm">{prog.name}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => unpublishProgramResult(prog.id)}
                        className="text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        Unpublish
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {winners.map((w) => {
                        const stu = students.find((s) => s.id === w.studentId);
                        const team = teams.find((t) => t.id === w.teamId);
                        return (
                          <div
                            key={w.studentId}
                            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-black mr-1.5">
                                {w.rank === 1
                                  ? "🥇"
                                  : w.rank === 2
                                  ? "🥈"
                                  : "🥉"}
                              </span>
                              <span className="font-bold">
                                #{w.chestNo} {stu?.name}
                              </span>
                              <span
                                className="ml-1.5 text-[11px] font-bold"
                                style={{ color: team?.color }}
                              >
                                ({team?.name}) · {w.grade}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setCertificatePreview({
                                  program: prog,
                                  participant: w,
                                  studentName: stu?.name || `#${w.chestNo}`,
                                  teamName: team?.name || "",
                                  categoryName: cat?.name || "General",
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              <span>QR സർട്ടിഫിക്കറ്റ്</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHAMPIONS & TOP SCORERS */}
      {activeSubTab === "champions" && (
        <div className="space-y-5">
          {/* Team Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {teamScores.map((ts, idx) => (
              <div key={ts.team.id} className={`p-5 rounded-3xl border ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <span className="text-lg">
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"}
                  </span>
                  <span className="font-mono text-2xl font-black text-emerald-600 tabular-nums">
                    {ts.totalPoints} pts
                  </span>
                </div>
                <div className="font-extrabold text-sm mt-2">{ts.team.name}</div>
                <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  1st: {ts.firstCount} · 2nd: {ts.secondCount} · 3rd:{" "}
                  {ts.thirdCount} · A+: {ts.aPlusCount}
                </div>
              </div>
            ))}
          </div>

          {/* Grand Champions Boys & Girls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                title: "കലാപ്രതിഭ (Boys Champion)",
                data: grandChampions.boysChampion,
              },
              {
                title: "കലാതിലകം (Girls Champion)",
                data: grandChampions.girlsChampion,
              },
            ].map((item, i) => (
              <div
                key={i}
                className="p-5 rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-800 text-white space-y-2"
              >
                <div className="text-[11px] font-bold uppercase text-amber-300">
                  {item.title}
                </div>
                {item.data ? (
                  <>
                    <div className="text-xl font-black">
                      #{item.data.student.chestNo} · {item.data.student.name}
                    </div>
                    <div className="text-xs text-emerald-100 tabular-nums">
                      ആകെ പോയിന്റ്: {item.data.totalPoints} · ഒന്നാം സ്ഥാനങ്ങൾ:{" "}
                      {item.data.firstCount}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-emerald-100">
                    ഫലങ്ങൾ പ്രസിദ്ധീകരിക്കുമ്പോൾ പ്രതിഭയെ ഇവിടെ കാണാം.
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Vocal & Pen Top Scorers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <Mic className="w-4 h-4 text-emerald-600" />
                <span>ടോപ് സ്റ്റേജ് സ്‌കോറർമാർ (Vocal)</span>
              </h4>
              {vocalScorers.map((sc, idx) => (
                <div
                  key={sc.student.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <span className="font-bold">
                    {idx + 1}. #{sc.student.chestNo} {sc.student.name}
                  </span>
                  <span className="font-black text-emerald-600 tabular-nums">
                    {sc.stagePoints} pts
                  </span>
                </div>
              ))}
            </div>

            <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <PenLine className="w-4 h-4 text-sky-600" />
                <span>ടോപ് ഓഫ്-സ്റ്റേജ് സ്‌കോറർമാർ (Pen)</span>
              </h4>
              {penScorers.map((sc, idx) => (
                <div
                  key={sc.student.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <span className="font-bold">
                    {idx + 1}. #{sc.student.chestNo} {sc.student.name}
                  </span>
                  <span className="font-black text-sky-600 tabular-nums">
                    {sc.offStagePoints} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Category Champions */}
          <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h4 className="font-extrabold text-sm">
              കാറ്റഗറി ചാമ്പ്യന്മാർ (വിഭാഗം തിരിച്ച്)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categoryChampions.map(({ category, champion }) => (
                <div
                  key={category.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                >
                  <div className="text-[11px] font-bold text-slate-500">
                    {category.name}
                  </div>
                  <div className="font-extrabold text-sm mt-1">
                    {champion
                      ? `#${champion.student.chestNo} ${champion.student.name}`
                      : "-"}
                  </div>
                  {champion && (
                    <div className="text-xs font-bold text-emerald-600 tabular-nums">
                      {champion.totalPoints} pts
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CLASS AWARDS */}
      {activeSubTab === "awards" && (
        <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>പ്രത്യേക ക്ലാസ് അവാർഡുകൾ (ഹാജർ, ഹിഫ്ള്, ടോപ്പർ)</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsAwardModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>അവാർഡ് ചേർക്കുക</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {classAwards.map((aw) => (
              <div
                key={aw.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-[11px] font-bold text-emerald-600">
                    {aw.classStandard} · {aw.date}
                  </div>
                  <div className="font-extrabold text-sm">{aw.awardType}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {aw.winners
                      .map((w) => `#${w.place}: ${w.studentName}`)
                      .join(" · ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirm({
                      title: "അവാർഡ് നീക്കം ചെയ്യണോ?",
                      description: aw.awardType,
                      tone: "rose",
                      onConfirm: () => deleteClassAward(aw.id),
                    })
                  }
                  className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ADD CLASS AWARD MODAL */}
      {isAwardModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsAwardModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">പുതിയ ക്ലാസ് അവാർഡ്</h3>
              <button
                type="button"
                onClick={() => setIsAwardModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveClassAward} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">അവാർഡ് ഇനം</label>
                <input
                  type="text"
                  required
                  value={awardForm.awardType}
                  onChange={(e) =>
                    setAwardForm({ ...awardForm, awardType: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">ക്ലാസ്</label>
                <input
                  type="text"
                  required
                  value={awardForm.classStandard}
                  onChange={(e) =>
                    setAwardForm({
                      ...awardForm,
                      classStandard: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">വിജയിയുടെ പേര് *</label>
                <input
                  type="text"
                  required
                  value={awardForm.winner1Name}
                  onChange={(e) =>
                    setAwardForm({ ...awardForm, winner1Name: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                സേവ് ചെയ്യുക
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TIER 5: PRINTABLE WINNER CERTIFICATE WITH VERIFICATION QR */}
      {certificatePreview && (
        <div
          className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCertificatePreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-xl w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between print:hidden">
              <span className="text-xs font-extrabold text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                QR ആധികാരികതാ സർട്ടിഫിക്കറ്റ്
              </span>
              <button
                type="button"
                onClick={() => setCertificatePreview(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl border-4 border-double border-emerald-800 bg-white text-slate-900 space-y-5 text-center">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-emerald-700">
                  {eventInfo.madrasaName}
                </p>
                <h3 className="text-2xl font-black mt-1">
                  {eventInfo.eventName}
                </h3>
                <p className="text-xs font-bold text-slate-500 mt-1">
                  CERTIFICATE OF ACHIEVEMENT
                </p>
              </div>

              <div className="space-y-2 py-2">
                <p className="text-xs text-slate-600">
                  This certificate is proudly awarded to
                </p>
                <div className="text-2xl font-black text-emerald-800">
                  {certificatePreview.studentName}
                </div>
                <p className="text-xs font-bold text-slate-600">
                  Chest No #{certificatePreview.participant.chestNo} ·{" "}
                  {certificatePreview.teamName} ·{" "}
                  {certificatePreview.categoryName}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 inline-block">
                <span className="text-sm font-black text-emerald-900">
                  {certificatePreview.participant.rank === 1
                    ? "FIRST PRIZE (1st)"
                    : certificatePreview.participant.rank === 2
                    ? "SECOND PRIZE (2nd)"
                    : "THIRD PRIZE (3rd)"}{" "}
                  · Grade {certificatePreview.participant.grade || "A"}
                </span>
                <div className="text-xs font-bold text-emerald-700 mt-0.5">
                  {certificatePreview.program.name} (
                  {certificatePreview.program.code})
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-end justify-between gap-4">
                <div className="text-left text-[11px] text-slate-500">
                  <div>Principal / Coordinator</div>
                  <div className="font-bold text-slate-800 mt-3">
                    {eventInfo.madrasaName}
                  </div>
                </div>
                <MeeladQrVisual
                  value={buildCertificateQrUrl(
                    institutionUid,
                    certificatePreview.participant.chestNo,
                    certificatePreview.program.id
                  )}
                  size={84}
                  caption="Verify Certificate"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer print:hidden"
            >
              <Printer className="w-4 h-4" />
              <span>സർട്ടിഫിക്കറ്റ് പ്രിന്റ് ചെയ്യുക</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
