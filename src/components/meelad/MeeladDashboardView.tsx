import React, { useState } from "react";
import {
  Users,
  BookOpen,
  Trophy,
  Layers,
  Scale,
  ArrowUpRight,
  BarChart3,
  PieChart,
  Share2,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  QrCode,
  Monitor,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { GenderViewFilter, MeeladNavTab } from "../../types/meeladFest";

interface MeeladDashboardViewProps {
  onNavigate: (tab: MeeladNavTab) => void;
  onOpenLiveDisplay: () => void;
  onOpenParentPortal: () => void;
  onOpenQrCheckIn: () => void;
}

export const MeeladDashboardView: React.FC<MeeladDashboardViewProps> = ({
  onNavigate,
  onOpenLiveDisplay,
  onOpenParentPortal,
  onOpenQrCheckIn,
}) => {
  const {
    students,
    programs,
    teams,
    categories,
    judges,
    genderFilter,
    setGenderFilter,
    getTeamScores,
    getSmartPublishRecommendations,
    hubStudentsCount,
    syncFromCentralHub,
    institutionUid,
    showFestToast,
    isDark,
  } = useFest();

  const [copiedLink, setCopiedLink] = useState(false);

  const filteredStudents = students.filter(
    (s) => genderFilter === "All" || s.gender === genderFilter
  );
  const maleStudents = students.filter((s) => s.gender === "Male").length;
  const femaleStudents = students.filter((s) => s.gender === "Female").length;

  const stagePrograms = programs.filter((p) => p.location === "Stage").length;
  const offStagePrograms = programs.filter((p) => p.location !== "Stage").length;
  const teamScores = getTeamScores();
  const smartRecommendations = getSmartPublishRecommendations();

  const categoryStats = categories
    .map((cat) => ({
      cat,
      count: students.filter((s) => s.categoryId === cat.id).length,
    }))
    .filter((c) => c.count > 0);

  const portalShareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}?view=meelad-portal${
          institutionUid ? `&inst=${encodeURIComponent(institutionUid)}` : ""
        }`
      : "";

  const handleCopyPortalLink = () => {
    if (!portalShareUrl) return;
    navigator.clipboard.writeText(portalShareUrl);
    setCopiedLink(true);
    showFestToast("പബ്ലിക് പോർട്ടൽ ലിങ്ക് കോപ്പി ചെയ്തു!");
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `🏆 *മീലാദ് ഫെസ്റ്റ് ലൈവ് റിസൾട്ട് പോർട്ടൽ*\nലൈവ് പോയിന്റ് പട്ടികയും മത്സരഫലങ്ങളും ചെസ്റ്റ് നമ്പർ പ്രകാരം ഇവിടെ പരിശോധിക്കാം:\n${portalShareUrl}`
    );
    const waUrl = `https://api.whatsapp.com/send?text=${text}`;
    const a = document.createElement("a");
    a.href = waUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const rankMedal = (idx: number) => {
    if (idx === 0)
      return {
        label: "1ST",
        bg: "bg-amber-100 text-amber-800 border-amber-300",
        icon: "🥇",
      };
    if (idx === 1)
      return {
        label: "2ND",
        bg: "bg-slate-100 text-slate-700 border-slate-300",
        icon: "🥈",
      };
    if (idx === 2)
      return {
        label: "3RD",
        bg: "bg-orange-100 text-orange-800 border-orange-300",
        icon: "🥉",
      };
    return {
      label: `#${idx + 1}`,
      bg: "bg-slate-50 text-slate-600 border-slate-200",
      icon: "🏅",
    };
  };

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  return (
    <div className="space-y-5 pb-14">
      {/* Smart Hub Sync & Quick Actions Bar */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardBg}`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              സെൻട്രൽ ഹബ്ബുമായി സിങ്ക് ചെയ്തത്
            </span>
            {hubStudentsCount > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                ഹബ്ബിലെ സജീവ കുട്ടികൾ: {hubStudentsCount}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-extrabold">
            മീലാദ് ഫെസ്റ്റിവൽ കൺട്രോൾ ഡാഷ്‌ബോർഡ്
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            കുട്ടികൾ, ടീമുകൾ, സ്മാർട്ട് QR ചെക്ക്-ഇൻ, മാർക്ക് എൻട്രി, ലൈവ് റിസൾട്ടുകൾ എന്നിവയെല്ലാം ഒരിടത്ത്.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hubStudentsCount > 0 && (
            <button
              type="button"
              onClick={() => syncFromCentralHub(false)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ഹബ്ബ് സിങ്ക്</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenQrCheckIn}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <QrCode className="w-4 h-4" />
            <span>QR ചെക്ക്-ഇൻ</span>
          </button>
          <button
            type="button"
            onClick={onOpenLiveDisplay}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Monitor className="w-4 h-4" />
            <span>ലൈവ് ടിവി</span>
          </button>
        </div>
      </div>

      {/* Smart Publish Alert Banner */}
      {smartRecommendations.length > 0 && (
        <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-base shrink-0">
              ⚡
            </div>
            <div>
              <h3 className="text-sm font-extrabold">
                {smartRecommendations.length} പ്രോഗ്രാമുകൾ പബ്ലിഷ് ചെയ്യാൻ തയ്യാറാണ്!
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                സ്മാർട്ട് റിസൾട്ട് പബ്ലിഷർ ഉപയോഗിച്ച് ടീമുകൾ തമ്മിലുള്ള പോരാട്ടം ആവേശകരമായി നിലനിർത്തി ഫലങ്ങൾ പ്രസിദ്ധീകരിക്കാം.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("results")}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>സ്മാർട്ട് പബ്ലിഷർ തുറക്കുക</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => onNavigate("students")}
          className={`p-4 rounded-2xl border text-left hover:border-emerald-500 transition cursor-pointer ${cardBg}`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-bold mb-1">
            <span>വിദ്യാർത്ഥികൾ</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black tabular-nums">
            {filteredStudents.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            ആൺ: {maleStudents} · പെൺ: {femaleStudents}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("programs")}
          className={`p-4 rounded-2xl border text-left hover:border-emerald-500 transition cursor-pointer ${cardBg}`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-bold mb-1">
            <span>പ്രോഗ്രാമുകൾ</span>
            <BookOpen className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-black tabular-nums">{programs.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            സ്റ്റേജ്: {stagePrograms} · മറ്റുള്ളവ: {offStagePrograms}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("teams")}
          className={`p-4 rounded-2xl border text-left hover:border-emerald-500 transition cursor-pointer ${cardBg}`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-bold mb-1">
            <span>ടീമുകൾ</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black tabular-nums">{teams.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            ഹൗസ് ഡിവിഷനുകൾ
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("categories")}
          className={`p-4 rounded-2xl border text-left hover:border-emerald-500 transition cursor-pointer ${cardBg}`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-bold mb-1">
            <span>കാറ്റഗറികൾ</span>
            <Layers className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-black tabular-nums">
            {categories.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            മത്സര വിഭാഗങ്ങൾ
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("mark-entry")}
          className={`p-4 rounded-2xl border text-left hover:border-emerald-500 transition cursor-pointer col-span-2 md:col-span-1 ${cardBg}`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-bold mb-1">
            <span>വിധികർത്താക്കൾ</span>
            <Scale className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black tabular-nums">{judges.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            ജഡ്ജിംഗ് പാനൽ
          </div>
        </button>
      </div>

      {/* Team & Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold">ടീം അടിസ്ഥാനത്തിൽ കുട്ടികൾ</h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {genderFilter === "All"
                ? "ആകെ"
                : genderFilter === "Male"
                ? "ആൺകുട്ടികൾ"
                : "പെൺകുട്ടികൾ"}
            </span>
          </div>

          <div className="space-y-3">
            {teams.map((team) => {
              const count = filteredStudents.filter(
                (s) => s.teamId === team.id
              ).length;
              const pct =
                filteredStudents.length > 0
                  ? Math.round((count / filteredStudents.length) * 100)
                  : 0;
              return (
                <div key={team.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                      <span>{team.name}</span>
                    </span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-300">
                      {count} കുട്ടികൾ ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: team.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold">വിഭാഗം തിരിച്ചുള്ള എണ്ണം</h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {categoryStats.length} വിഭാഗങ്ങൾ
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {categoryStats.map(({ cat, count }) => (
              <div
                key={cat.id}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{cat.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    ചെസ്റ്റ് #{cat.chestRange.start}-{cat.chestRange.end}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-black tabular-nums shrink-0">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Team Standings Table */}
      <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold">
              ലൈവ് ടീം പോയിന്റ് പട്ടിക (Live Team Standings)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              പ്രസിദ്ധീകരിച്ച ഫലങ്ങളുടെ അടിസ്ഥാനത്തിലുള്ള പോയിന്റ് നിലവാരം.
            </p>
          </div>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto text-xs">
            {(["All", "Male", "Female"] as GenderViewFilter[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenderFilter(g)}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  genderFilter === g
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700"
                }`}
              >
                {g === "All" ? "എല്ലാം" : g === "Male" ? "ആൺ" : "പെൺ"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold">
                <th className="py-2.5 px-3">സ്ഥാനം</th>
                <th className="py-2.5 px-3">ടീം</th>
                <th className="py-2.5 px-3 text-center">1st</th>
                <th className="py-2.5 px-3 text-center">2nd</th>
                <th className="py-2.5 px-3 text-center">3rd</th>
                <th className="py-2.5 px-3 text-center">A+</th>
                <th className="py-2.5 px-3 text-right">ആകെ പോയിന്റ്</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {teamScores.map((score, idx) => {
                const medal = rankMedal(idx);
                return (
                  <tr
                    key={score.team.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold ${medal.bg}`}
                      >
                        <span>{medal.icon}</span>
                        <span>{medal.label}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: score.team.color }}
                        />
                        <span className="font-bold text-sm">{score.team.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold tabular-nums">
                      {score.firstCount}
                    </td>
                    <td className="py-3 px-3 text-center font-bold tabular-nums">
                      {score.secondCount}
                    </td>
                    <td className="py-3 px-3 text-center font-bold tabular-nums">
                      {score.thirdCount}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-amber-600 tabular-nums">
                      {score.aPlusCount}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="text-sm font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg tabular-nums">
                        {score.totalPoints} pts
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Parent Portal & Live Display Share Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
          <div className="flex items-center gap-2 font-extrabold text-sm text-emerald-700 dark:text-emerald-400">
            <Share2 className="w-4 h-4" />
            <span>പബ്ലിക് & രക്ഷിതാക്കൾക്കുള്ള പോർട്ടൽ (QR Ready)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            ചെസ്റ്റ് കാർഡിലെ QR സ്കാൻ ചെയ്യുമ്പോഴോ ലിങ്ക് തുറക്കുമ്പോഴോ കുട്ടിയുടെ പ്രോഗ്രാമുകളും ഫലങ്ങളും ലൈവായി കാണാം.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopyPortalLink}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedLink ? "കോപ്പി ചെയ്തു" : "ലിങ്ക് കോപ്പി"}</span>
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span>WhatsApp ഷെയർ</span>
            </button>
            <button
              type="button"
              onClick={onOpenParentPortal}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span>പോർട്ടൽ തുറക്കുക</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
          <div className="flex items-center gap-2 font-extrabold text-sm text-amber-600 dark:text-amber-400">
            <Trophy className="w-4 h-4" />
            <span>സ്റ്റേജ് ലൈവ് ടിവി / പ്രൊജക്ടർ ഡിസ്പ്ലേ</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            പ്രോഗ്രാം വേദിയിലെ ടിവിയിലോ പ്രൊജക്ടറിലോ ലൈവ് ടീം സ്കോറും ഏറ്റവും പുതിയ വിജയികളെയും പ്രദർശിപ്പിക്കുക.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenLiveDisplay}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Monitor className="w-4 h-4" />
              <span>ലൈവ് ഡിസ്പ്ലേ തുറക്കുക</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("exports")}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-600" />
              <span>QR ചെസ്റ്റ് കാർഡ് പ്രിന്റ്</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
