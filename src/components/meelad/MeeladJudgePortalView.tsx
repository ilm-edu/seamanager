import React, { useMemo, useState } from "react";
import {
  Scale,
  Search,
  CheckCircle2,
  ArrowLeft,
  QrCode,
  Save,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { Grade, ProgramParticipant } from "../../types/meeladFest";
import { MeeladQrScannerModal } from "./MeeladQrScannerModal";

function calcGrade(marks?: number): Grade {
  if (marks === undefined || isNaN(marks)) return "None";
  if (marks >= 90) return "A+";
  if (marks >= 80) return "A";
  if (marks >= 70) return "B+";
  if (marks >= 60) return "B";
  if (marks >= 50) return "C";
  return "D";
}

interface MeeladJudgePortalViewProps {
  onBackToAdmin?: () => void;
}

export const MeeladJudgePortalView: React.FC<MeeladJudgePortalViewProps> = ({
  onBackToAdmin,
}) => {
  const {
    judges,
    programs,
    students,
    updateProgramParticipants,
    showFestToast,
    isDark,
  } = useFest();

  const [selectedJudgeId, setSelectedJudgeId] = useState<string>(
    judges[0]?.id || ""
  );
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    programs[0]?.id || ""
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [highlightedStudentId, setHighlightedStudentId] = useState<string>("");
  const [isQrOpen, setIsQrOpen] = useState(false);

  const selectedProgram = programs.find((p) => p.id === selectedProgramId);
  const [marksState, setMarksState] = useState<
    Record<string, { marks?: number; grade?: Grade; rank?: 1 | 2 | 3 | null }>
  >({});

  const handleSelectProgram = (progId: string) => {
    setSelectedProgramId(progId);
    setHighlightedStudentId("");
    const prog = programs.find((p) => p.id === progId);
    if (prog) {
      const next: typeof marksState = {};
      prog.participants.forEach((pt) => {
        next[pt.studentId] = {
          marks: pt.marks,
          grade: pt.grade || "None",
          rank: pt.rank || null,
        };
      });
      setMarksState(next);
    }
  };

  const handleMarkChange = (studentId: string, raw: string) => {
    const num =
      raw === "" ? undefined : Math.min(100, Math.max(0, Number(raw)));
    const next: Record<
      string,
      { marks?: number; grade?: Grade; rank?: 1 | 2 | 3 | null }
    > = {
      ...marksState,
      [studentId]: {
        ...marksState[studentId],
        marks: num,
        grade: calcGrade(num),
      },
    };
    const sorted = Object.entries(next)
      .map(([id, d]) => ({ id, marks: d.marks || 0 }))
      .sort((a, b) => b.marks - a.marks);

    sorted.forEach((item, idx) => {
      if (item.marks > 0 && idx < 3) {
        next[item.id] = {
          ...next[item.id],
          rank: (idx + 1) as 1 | 2 | 3,
        };
      } else {
        next[item.id] = { ...next[item.id], rank: null };
      }
    });
    setMarksState(next);
  };

  const handleSaveMarks = () => {
    if (!selectedProgram) return;
    const updated: ProgramParticipant[] = selectedProgram.participants.map(
      (pt) => {
        const entry = marksState[pt.studentId];
        const nextJudgeScores = selectedJudgeId
          ? {
              ...(pt.judgesScores || {}),
              ...(entry?.marks !== undefined
                ? { [selectedJudgeId]: entry.marks }
                : {}),
            }
          : pt.judgesScores;
        return {
          ...pt,
          marks: entry?.marks ?? pt.marks,
          grade: entry?.grade ?? pt.grade,
          rank: entry?.rank !== undefined ? entry.rank : pt.rank,
          judgesScores: nextJudgeScores,
        };
      }
    );
    updateProgramParticipants(selectedProgram.id, updated);
    showFestToast("ജഡ്ജ് മാർക്കുകൾ വിജയകരമായി സേവ് ചെയ്തു!");
  };

  const filteredParticipants = useMemo(() => {
    if (!selectedProgram) return [];
    const q = searchQuery.trim().toLowerCase();
    return selectedProgram.participants.filter((pt) => {
      if (!q) return true;
      const stu = students.find((s) => s.id === pt.studentId);
      return (
        String(pt.chestNo).includes(q) ||
        (pt.codeLetter && pt.codeLetter.toLowerCase().includes(q)) ||
        (stu && stu.name.toLowerCase().includes(q))
      );
    });
  }, [selectedProgram, searchQuery, students]);

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800 text-white"
    : "bg-white border-slate-200 text-slate-900";

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-5 pb-16">
      <div className="bg-gradient-to-r from-emerald-700 to-teal-800 text-white p-5 sm:p-6 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
            <Scale className="w-4 h-4" />
            <span>Official Judge Portal</span>
          </div>
          <h1 className="text-xl font-black mt-1">വിധികർത്താക്കളുടെ മാർക്ക് എൻട്രി</h1>
          <p className="text-xs text-emerald-100 mt-0.5">
            കോഡ് ലെറ്റർ അല്ലെങ്കിൽ ചെസ്റ്റ് നമ്പർ സ്കാൻ ചെയ്ത് വേഗത്തിൽ മാർക്ക് രേഖപ്പെടുത്താം.
          </p>
        </div>

        {onBackToAdmin && (
          <button
            type="button"
            onClick={onBackToAdmin}
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>തിരികെ പോവുക</span>
          </button>
        )}
      </div>

      {/* Judge & Program Picker */}
      <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold mb-1">വിധികർത്താവ് (Judge)</label>
            <select
              value={selectedJudgeId}
              onChange={(e) => setSelectedJudgeId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            >
              {judges.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} {j.specialization ? `(${j.specialization})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">പ്രോഗ്രാം</label>
            <select
              value={selectedProgramId}
              onChange={(e) => handleSelectProgram(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            >
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name} ({p.participants.length})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="കോഡ് ലെറ്റർ (A, B..) അല്ലെങ്കിൽ ചെസ്റ്റ് നമ്പർ..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-bold"
            />
          </div>
          {selectedProgram && (
            <button
              type="button"
              onClick={() => setIsQrOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" />
              <span>QR സ്കാൻ വെരിഫൈ</span>
            </button>
          )}
        </div>
      </div>

      {/* Contestant Cards */}
      {selectedProgram && (
        <div className="space-y-2.5">
          {filteredParticipants.map((pt, idx) => {
            const entry = marksState[pt.studentId] || {
              marks: pt.marks,
              grade: pt.grade,
              rank: pt.rank,
            };
            const isHighlighted = highlightedStudentId === pt.studentId;
            return (
              <div
                key={pt.studentId}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${cardBg} ${
                  isHighlighted ? "ring-2 ring-amber-400" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-slate-900 text-amber-300 font-mono font-black text-base flex items-center justify-center shrink-0">
                    {pt.codeLetter || String.fromCharCode(65 + (idx % 26))}
                  </div>
                  <div>
                    <div className="text-xs font-extrabold flex items-center gap-2">
                      <span>Code {pt.codeLetter || "-"}</span>
                      {pt.checkedInAt && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                          <CheckCircle2 className="w-3 h-3" />
                          Reported
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      Chest #{pt.chestNo} · Grade {entry.grade || "-"}{" "}
                      {entry.rank ? `· Rank #${entry.rank}` : ""}
                    </div>
                  </div>
                </div>

                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="0-100"
                  value={entry.marks ?? ""}
                  onChange={(e) =>
                    handleMarkChange(pt.studentId, e.target.value)
                  }
                  className="w-20 px-3 py-2.5 rounded-xl border-2 border-emerald-500/70 bg-transparent text-center font-black text-sm tabular-nums"
                />
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleSaveMarks}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>മാർക്കുകൾ സേവ് ചെയ്യുക</span>
          </button>
        </div>
      )}

      <MeeladQrScannerModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        mode="judge_verify"
        activeProgram={selectedProgram}
        onDetectedStudent={(stu) => setHighlightedStudentId(stu.id)}
      />
    </div>
  );
};
