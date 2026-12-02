import React, { useState } from "react";
import { X, Maximize2, Minimize2 } from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { GenderViewFilter } from "../../types/meeladFest";

interface MeeladLiveDisplayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MeeladLiveDisplayModal: React.FC<MeeladLiveDisplayModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    festSettings,
    programs,
    teams,
    stages,
    genderFilter,
    setGenderFilter,
    getTeamScores,
  } = useFest();

  const [isFullscreen, setIsFullscreen] = useState(false);

  if (!isOpen) return null;

  const teamScores = getTeamScores();
  const publishedPrograms = programs.filter((p) => p.status === "Published");
  const runningPrograms = programs.filter((p) => p.status === "In Progress");

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[140] bg-slate-950 text-white flex flex-col justify-between overflow-y-auto">
      {/* Top Bar */}
      <div className="p-4 sm:p-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xl shrink-0">
            🏆
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black truncate">
              {festSettings.festName}
            </h1>
            <p className="text-xs text-emerald-300 truncate">
              {festSettings.madrassaName} · Official Live Stage Scoreboard
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="bg-slate-800 p-1 rounded-xl flex items-center gap-1 text-xs">
            {(["All", "Male", "Female"] as GenderViewFilter[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenderFilter(g)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  genderFilter === g
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {g === "All" ? "എല്ലാം" : g === "Male" ? "ആൺ" : "പെൺ"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-5 h-5" />
            ) : (
              <Maximize2 className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Leaderboard */}
      <div className="flex-1 p-5 sm:p-8 flex flex-col justify-center max-w-7xl mx-auto w-full space-y-6">
        {runningPrograms.length > 0 && (
          <div className="bg-rose-600/90 border border-rose-400 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-3 h-3 rounded-full bg-white animate-ping shrink-0" />
              <span className="text-xs font-black uppercase text-amber-200 shrink-0">
                LIVE ON STAGE:
              </span>
              <span className="text-base sm:text-xl font-black truncate">
                {runningPrograms[0].code} · {runningPrograms[0].name}
              </span>
            </div>
            <span className="text-xs font-bold text-white/90 hidden sm:block shrink-0">
              {stages.find((s) => s.id === runningPrograms[0].stageId)?.name ||
                "Main Stage"}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {teamScores.map((ts, idx) => (
            <div
              key={ts.team.id}
              className={`rounded-3xl p-6 sm:p-7 border flex flex-col justify-between space-y-5 ${
                idx === 0
                  ? "bg-slate-900 border-amber-400 ring-2 ring-amber-400/20"
                  : "bg-slate-900/70 border-slate-800"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-xl shrink-0"
                    style={{ backgroundColor: ts.team.color }}
                  >
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xl font-black truncate">
                      {ts.team.name}
                    </h3>
                    <p className="text-xs text-slate-400 font-bold">
                      {ts.team.code}
                    </p>
                  </div>
                </div>
                <div
                  className="text-4xl sm:text-5xl font-black tabular-nums"
                  style={{ color: ts.team.color }}
                >
                  {ts.totalPoints}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between text-slate-300 tabular-nums">
                  <span>സ്റ്റേജ് പോയിന്റ്:</span>
                  <strong className="text-white">{ts.stagePoints} pts</strong>
                </div>
                <div className="flex justify-between text-slate-300 tabular-nums">
                  <span>ഓഫ്-സ്റ്റേജ് / മറ്റുള്ളവ:</span>
                  <strong className="text-white">{ts.offStagePoints} pts</strong>
                </div>
                <div className="flex justify-between text-slate-400 tabular-nums">
                  <span>വിജയങ്ങൾ:</span>
                  <span>
                    🥇{ts.firstCount} · 🥈{ts.secondCount} · 🥉{ts.thirdCount}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Ticker */}
      <div className="bg-slate-900 border-t border-slate-800 px-6 py-3 flex items-center gap-4 text-xs overflow-x-auto">
        <span className="px-2.5 py-1 bg-amber-400 text-slate-950 font-black rounded-lg shrink-0">
          ⚡ LATEST RESULTS
        </span>
        <div className="flex items-center gap-6 whitespace-nowrap text-slate-300 font-bold">
          {publishedPrograms.slice(0, 8).map((p) => {
            const r1 = p.participants.find((pt) => pt.rank === 1);
            const t1 = teams.find((t) => t.id === r1?.teamId);
            return (
              <span key={p.id} className="inline-flex items-center gap-1.5">
                <span className="text-white">{p.name}:</span>
                <span className="text-amber-400">
                  🥇 {t1?.name || "Winner"}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
