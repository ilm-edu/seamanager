import React, { useMemo, useState } from "react";
import {
  PenTool,
  Scale,
  Plus,
  Trash2,
  QrCode,
  CheckCircle2,
  Shuffle,
  Save,
  Sparkles,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { FestStudent, Grade, ProgramParticipant } from "../../types/meeladFest";
import { MeeladQrScannerModal, MeeladScannerMode } from "./MeeladQrScannerModal";

function computeAutoGrade(marks?: number): Grade {
  if (marks === undefined || isNaN(marks)) return "None";
  if (marks >= 90) return "A+";
  if (marks >= 80) return "A";
  if (marks >= 70) return "B+";
  if (marks >= 60) return "B";
  if (marks >= 50) return "C";
  return "D";
}

export const MeeladMarkEntryView: React.FC = () => {
  const {
    programs,
    students,
    teams,
    judges,
    addJudge,
    deleteJudge,
    updateProgramParticipants,
    publishProgramResult,
    genderFilter,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [selectedProgId, setSelectedProgId] = useState<string>(
    programs[0]?.id || ""
  );
  const [hideIdentity, setHideIdentity] = useState<boolean>(true);
  const [highlightedStudentId, setHighlightedStudentId] = useState<string>("");

  // Judges Panel Modal
  const [isJudgeModalOpen, setIsJudgeModalOpen] = useState(false);
  const [judgeForm, setJudgeForm] = useState({
    name: "",
    phone: "",
    specialization: "",
  });

  // QR Scanner Modal (checkin or judge_verify)
  const [scannerMode, setScannerMode] = useState<MeeladScannerMode | null>(
    null
  );

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const filteredPrograms = useMemo(() => {
    return programs.filter(
      (p) =>
        genderFilter === "All" ||
        p.gender === genderFilter ||
        p.gender === "Mix"
    );
  }, [programs, genderFilter]);

  const activeProgram =
    filteredPrograms.find((p) => p.id === selectedProgId) ||
    filteredPrograms[0];

  const [draftParticipants, setDraftParticipants] = useState<
    Record<string, ProgramParticipant[]>
  >({});

  const currentParticipants: ProgramParticipant[] = useMemo(() => {
    if (!activeProgram) return [];
    return draftParticipants[activeProgram.id] || activeProgram.participants;
  }, [activeProgram, draftParticipants]);

  const setCurrentParticipants = (next: ProgramParticipant[]) => {
    if (!activeProgram) return;
    setDraftParticipants((prev) => ({
      ...prev,
      [activeProgram.id]: next,
    }));
  };

  const recalcRanksAndGrades = (list: ProgramParticipant[]) => {
    const withGrades = list.map((pt) => {
      const judgeVals = Object.values(pt.judgesScores || {}).filter(
        (v) => typeof v === "number" && !isNaN(v)
      );
      const finalMark =
        judgeVals.length > 0
          ? Math.round(
              judgeVals.reduce((s, v) => s + v, 0) / judgeVals.length
            )
          : pt.marks;
      return {
        ...pt,
        marks: finalMark,
        grade: finalMark !== undefined ? computeAutoGrade(finalMark) : "None",
      };
    });

    const sorted = [...withGrades]
      .filter((pt) => pt.marks !== undefined && pt.marks > 0)
      .sort((a, b) => (b.marks || 0) - (a.marks || 0));

    const rankMap: Record<string, 1 | 2 | 3 | null> = {};
    let currentRank = 1;
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i].marks === sorted[i - 1].marks) {
        rankMap[sorted[i].studentId] = rankMap[sorted[i - 1].studentId];
      } else {
        rankMap[sorted[i].studentId] =
          currentRank <= 3 ? (currentRank as 1 | 2 | 3) : null;
      }
      currentRank = i + 2;
    }

    return withGrades.map((pt) => ({
      ...pt,
      rank: rankMap[pt.studentId] ?? null,
    }));
  };

  const handleDirectMarkChange = (studentId: string, raw: string) => {
    const val =
      raw === "" ? undefined : Math.min(100, Math.max(0, Number(raw)));
    const updated = currentParticipants.map((pt) =>
      pt.studentId === studentId
        ? { ...pt, marks: val, judgesScores: undefined }
        : pt
    );
    setCurrentParticipants(recalcRanksAndGrades(updated));
  };

  const handleJudgeScoreChange = (
    studentId: string,
    judgeId: string,
    raw: string
  ) => {
    const val =
      raw === "" ? undefined : Math.min(100, Math.max(0, Number(raw)));
    const updated = currentParticipants.map((pt) => {
      if (pt.studentId !== studentId) return pt;
      const nextScores = { ...(pt.judgesScores || {}) };
      if (val === undefined) delete nextScores[judgeId];
      else nextScores[judgeId] = val;
      return { ...pt, judgesScores: nextScores };
    });
    setCurrentParticipants(recalcRanksAndGrades(updated));
  };

  const handleShuffleCodes = () => {
    if (!activeProgram) return;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const codes = currentParticipants.map(
      (_, i) => alphabet[i % alphabet.length]
    );
    for (let i = codes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [codes[i], codes[j]] = [codes[j], codes[i]];
    }
    setCurrentParticipants(
      currentParticipants.map((pt, idx) => ({
        ...pt,
        codeLetter: codes[idx],
      }))
    );
    showFestToast("രഹസ്യ കോഡ് ലെറ്ററുകൾ ക്രമരഹിതമായി നൽകി!");
  };

  const handleSaveMarks = (alsoPublish = false) => {
    if (!activeProgram) return;
    const finalList = recalcRanksAndGrades(currentParticipants);
    updateProgramParticipants(activeProgram.id, finalList);
    if (alsoPublish) {
      publishProgramResult(activeProgram.id);
      showFestToast(`${activeProgram.name} മാർക്കുകൾ സേവ് ചെയ്ത് പബ്ലിഷ് ചെയ്തു!`);
    } else {
      showFestToast(`${activeProgram.name} മാർക്കുകൾ സേവ് ചെയ്തു!`);
    }
    setDraftParticipants((prev) => {
      const copy = { ...prev };
      delete copy[activeProgram.id];
      return copy;
    });
  };

  const handleAddJudge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judgeForm.name.trim()) return;
    addJudge({
      name: judgeForm.name.trim(),
      phone: judgeForm.phone.trim(),
      specialization: judgeForm.specialization.trim(),
    });
    setJudgeForm({ name: "", phone: "", specialization: "" });
    showFestToast("പുതിയ ജഡ്ജിയെ ചേർത്തു.");
  };

  const activeJudges = judges.slice(0, 3);

  return (
    <div className="space-y-5 pb-14">
      {/* Header Bar */}
      <div
        className={`p-5 rounded-3xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardBg}`}
      >
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <PenTool className="w-5 h-5 text-emerald-600" />
            <span>മാർക്ക് എൻട്രിയും ജഡ്ജിംഗ് പാനലും</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            കോഡ് ലെറ്റർ സുരക്ഷ, മൾട്ടി-ജഡ്ജ് സ്കോറിംഗ്, QR വെരിഫിക്കേഷൻ & ഓട്ടോ റാങ്ക്/ഗ്രേഡ്.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsJudgeModalOpen(true)}
            className="min-h-[38px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Scale className="w-4 h-4 text-emerald-600" />
            <span>ജഡ്ജിമാർ ({judges.length})</span>
          </button>

          {activeProgram && (
            <>
              <button
                type="button"
                onClick={() => setScannerMode("checkin")}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>QR ചെക്ക്-ഇൻ</span>
              </button>
              <button
                type="button"
                onClick={() => setScannerMode("judge_verify")}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>QR കോഡ് വെരിഫൈ</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Program Selector & Toolbar */}
      <div className={`p-4 rounded-3xl border space-y-3 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              പ്രോഗ്രാം തിരഞ്ഞെടുക്കുക
            </label>
            <select
              value={activeProgram?.id || ""}
              onChange={(e) => {
                setSelectedProgId(e.target.value);
                setHighlightedStudentId("");
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-extrabold"
            >
              {filteredPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name} ({p.participants.length} പേർ) — {p.status}
                </option>
              ))}
            </select>
          </div>

          {activeProgram && (
            <div className="flex flex-wrap items-center gap-2 pt-4 sm:pt-0">
              <button
                type="button"
                onClick={() => setHideIdentity((v) => !v)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {hideIdentity ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {hideIdentity ? "പേര് കാണിക്കുക" : "രഹസ്യ കോഡ് മോഡ്"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleShuffleCodes}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-emerald-600" />
                <span>കോഡ് ഷഫിൾ</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mark Entry Table */}
      {activeProgram ? (
        <div className={`rounded-3xl border overflow-hidden ${cardBg}`}>
          {currentParticipants.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              ഈ പ്രോഗ്രാമിൽ മത്സരാർത്ഥികളെ ചേർത്തിട്ടില്ല. "പ്രോഗ്രാമുകൾ" വിഭാഗത്തിൽ നിന്ന് കുട്ടികളെ ചേർക്കുക.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold">
                      <th className="py-3 px-3">കോഡ്</th>
                      <th className="py-3 px-3">മത്സരാർത്ഥി</th>
                      <th className="py-3 px-3">ഗ്രീൻ റൂം</th>
                      {activeJudges.map((j, idx) => (
                        <th key={j.id} className="py-3 px-2 text-center">
                          J{idx + 1}: {j.name.split(" ")[0]}
                        </th>
                      ))}
                      <th className="py-3 px-3 text-center">ആകെ / ശരാശരി</th>
                      <th className="py-3 px-3 text-center">ഗ്രേഡ്</th>
                      <th className="py-3 px-3 text-center">റാങ്ക്</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {currentParticipants.map((pt, idx) => {
                      const stu = students.find((s) => s.id === pt.studentId);
                      const team = teams.find((t) => t.id === pt.teamId);
                      const isHighlighted =
                        highlightedStudentId === pt.studentId;
                      return (
                        <tr
                          key={pt.studentId}
                          className={
                            isHighlighted
                              ? "bg-amber-50 dark:bg-amber-950/40 ring-2 ring-inset ring-amber-400"
                              : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                          }
                        >
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-900 text-amber-300 font-mono font-black text-sm">
                              {pt.codeLetter ||
                                String.fromCharCode(65 + (idx % 26))}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {hideIdentity ? (
                              <span className="text-slate-400 font-mono font-bold">
                                Confidential (#{pt.chestNo})
                              </span>
                            ) : (
                              <div>
                                <div className="font-extrabold">
                                  #{pt.chestNo} · {stu?.name}
                                </div>
                                <div
                                  className="text-[11px] font-bold"
                                  style={{ color: team?.color }}
                                >
                                  {team?.name}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {pt.checkedInAt ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold tabular-nums">
                                <CheckCircle2 className="w-3 h-3" />
                                {pt.checkedInAt}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                കാത്തിരിക്കുന്നു
                              </span>
                            )}
                          </td>
                          {activeJudges.map((j) => (
                            <td key={j.id} className="py-3 px-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="-"
                                value={pt.judgesScores?.[j.id] ?? ""}
                                onChange={(e) =>
                                  handleJudgeScoreChange(
                                    pt.studentId,
                                    j.id,
                                    e.target.value
                                  )
                                }
                                className="w-14 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-center font-bold tabular-nums"
                              />
                            </td>
                          ))}
                          <td className="py-3 px-3 text-center">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="0-100"
                              value={pt.marks ?? ""}
                              onChange={(e) =>
                                handleDirectMarkChange(
                                  pt.studentId,
                                  e.target.value
                                )
                              }
                              className="w-16 px-2 py-1.5 rounded-lg border-2 border-emerald-400/70 bg-transparent text-center font-black tabular-nums"
                            />
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-extrabold">
                              {pt.grade || "-"}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center font-black">
                            {pt.rank === 1
                              ? "🥇 1st"
                              : pt.rank === 2
                              ? "🥈 2nd"
                              : pt.rank === 3
                              ? "🥉 3rd"
                              : "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveMarks(false)}
                  className="px-4 py-2.5 rounded-xl border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>മാർക്ക് സേവ് ചെയ്യുക</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveMarks(true)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>സേവ് & പബ്ലിഷ്</span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* JUDGES DIRECTORY MODAL */}
      {isJudgeModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsJudgeModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">ജഡ്ജിംഗ് പാനൽ</h3>
              <button
                type="button"
                onClick={() => setIsJudgeModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {judges.map((j) => (
                <div
                  key={j.id}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold">{j.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {j.specialization || "General"} {j.phone ? `· ${j.phone}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: `${j.name}-നെ ഒഴിവാക്കണോ?`,
                        description: "ഈ ജഡ്ജിയെ പാനലിൽ നിന്ന് നീക്കം ചെയ്യും.",
                        tone: "rose",
                        onConfirm: () => deleteJudge(j.id),
                      })
                    }
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddJudge}
              className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs"
            >
              <input
                type="text"
                required
                placeholder="ജഡ്ജിയുടെ പേര് *"
                value={judgeForm.name}
                onChange={(e) =>
                  setJudgeForm({ ...judgeForm, name: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="വിഷയം / സ്‌പെഷ്യലൈസേഷൻ"
                  value={judgeForm.specialization}
                  onChange={(e) =>
                    setJudgeForm({
                      ...judgeForm,
                      specialization: e.target.value,
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
                <input
                  type="text"
                  placeholder="ഫോൺ"
                  value={judgeForm.phone}
                  onChange={(e) =>
                    setJudgeForm({ ...judgeForm, phone: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ജഡ്ജിയെ ചേർക്കുക</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* QR SCANNER MODAL (CHECK-IN OR JUDGE VERIFY) */}
      <MeeladQrScannerModal
        isOpen={scannerMode !== null}
        onClose={() => setScannerMode(null)}
        mode={scannerMode || "judge_verify"}
        activeProgram={activeProgram}
        onDetectedStudent={(stu: FestStudent) => {
          setHighlightedStudentId(stu.id);
        }}
      />
    </div>
  );
};
