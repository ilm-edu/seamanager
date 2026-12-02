import React, { useMemo, useState } from "react";
import { Filter, Sparkles, CheckCircle2 } from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";

export const MeeladPrelimView: React.FC = () => {
  const {
    programs,
    students,
    teams,
    categories,
    togglePrelimQualification,
    updateProgram,
    showFestToast,
    isDark,
  } = useFest();

  const prelimPrograms = useMemo(
    () => programs.filter((p) => p.hasPrelimRound),
    [programs]
  );

  const [selectedProgId, setSelectedProgId] = useState<string>(
    prelimPrograms[0]?.id || ""
  );
  const [cutoff, setCutoff] = useState<number>(3);

  const activeProgram =
    prelimPrograms.find((p) => p.id === selectedProgId) || prelimPrograms[0];

  const sortedParticipants = useMemo(() => {
    if (!activeProgram) return [];
    return [...activeProgram.participants].sort(
      (a, b) => (b.prelimScore || 0) - (a.prelimScore || 0)
    );
  }, [activeProgram]);

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const handleAutoShortlist = () => {
    if (!activeProgram) return;
    const ranked = [...activeProgram.participants].sort(
      (a, b) => (b.prelimScore || 0) - (a.prelimScore || 0)
    );
    const qualifiedIds = new Set(
      ranked.slice(0, cutoff).map((pt) => pt.studentId)
    );
    updateProgram({
      ...activeProgram,
      prelimCompleted: true,
      participants: activeProgram.participants.map((pt) => ({
        ...pt,
        isPrelimQualified: qualifiedIds.has(pt.studentId),
      })),
    });
    showFestToast(
      `മികച്ച ${cutoff} ഫൈനലിസ്റ്റുകളെ തിരഞ്ഞെടുത്തു!`
    );
  };

  return (
    <div className="space-y-5 pb-14">
      <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Filter className="w-5 h-5 text-amber-500" />
            <span>പ്രിലിമിനറി സ്ക്രീനിംഗ് ഹബ് (Prelim Screening)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            കൂടുതൽ മത്സരാർത്ഥികളുള്ള ഇനങ്ങളിൽ പ്രിലിംസ് മാർക്ക് നൽകി ഫൈനലിസ്റ്റുകളെ തിരഞ്ഞെടുക്കുക.
          </p>
        </div>

        {prelimPrograms.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-center text-xs text-slate-500">
            നിലവിൽ പ്രിലിമിനറി റൗണ്ട് ഓൺ ചെയ്ത പ്രോഗ്രാമുകളില്ല. "പ്രോഗ്രാമുകൾ" വിഭാഗത്തിൽ പ്രിലിംസ് ഓപ്ഷൻ ഓൺ ചെയ്യാം.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {prelimPrograms.map((prog) => {
              const isSelected = activeProgram?.id === prog.id;
              const qualifiedCount = prog.participants.filter(
                (pt) => pt.isPrelimQualified
              ).length;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => setSelectedProgId(prog.id)}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer space-y-2 ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {prog.code}
                    </span>
                    {prog.prelimCompleted && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        പൂർത്തിയായി
                      </span>
                    )}
                  </div>
                  <div className="font-extrabold text-xs">{prog.name}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{prog.participants.length} മത്സരാർത്ഥികൾ</span>
                    {qualifiedCount > 0 && (
                      <span className="font-bold text-emerald-600">
                        🌟 {qualifiedCount} ഫൈനലിസ്റ്റുകൾ
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeProgram && (
        <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-base">
                {activeProgram.code} · {activeProgram.name}
              </h3>
              <p className="text-xs text-slate-500">
                {categories.find((c) => c.id === activeProgram.categoryId)?.name}{" "}
                · ആകെ {activeProgram.participants.length} പേർ
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={cutoff}
                onChange={(e) => setCutoff(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
              >
                {[2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    Top {n} ഫൈനലിസ്റ്റുകൾ
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAutoShortlist}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>ഓട്ടോ ഷോർട്ട്‌ലിസ്റ്റ്</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
                  <th className="py-2.5 px-3">ചെസ്റ്റ് #</th>
                  <th className="py-2.5 px-3">പേര്</th>
                  <th className="py-2.5 px-3">ടീം</th>
                  <th className="py-2.5 px-3 text-center">പ്രിലിംസ് മാർക്ക്</th>
                  <th className="py-2.5 px-3 text-center">സ്റ്റാറ്റസ്</th>
                  <th className="py-2.5 px-3 text-right">നടപടി</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedParticipants.map((pt) => {
                  const stu = students.find((s) => s.id === pt.studentId);
                  const team = teams.find((t) => t.id === pt.teamId);
                  const qualified = Boolean(pt.isPrelimQualified);
                  return (
                    <tr
                      key={pt.studentId}
                      className={
                        qualified ? "bg-emerald-50/40 dark:bg-emerald-950/20" : ""
                      }
                    >
                      <td className="py-3 px-3 font-mono font-bold tabular-nums">
                        #{pt.chestNo}
                      </td>
                      <td className="py-3 px-3 font-bold">{stu?.name}</td>
                      <td
                        className="py-3 px-3 font-bold"
                        style={{ color: team?.color }}
                      >
                        {team?.name}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={pt.prelimScore ?? ""}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value);
                            togglePrelimQualification(
                              activeProgram.id,
                              pt.studentId,
                              qualified,
                              val
                            );
                          }}
                          className="w-16 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-center font-bold tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        {qualified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Finalist</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Pool</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            togglePrelimQualification(
                              activeProgram.id,
                              pt.studentId,
                              !qualified
                            )
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                            qualified
                              ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {qualified ? "ഒഴിവാക്കുക" : "തിരഞ്ഞെടുക്കുക"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
