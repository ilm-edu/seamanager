import React, { useMemo, useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Printer,
  PenLine,
} from "lucide-react";
import {
  ExamResultSettings,
  ExamTermType,
  Student,
  StudentResultEntry,
} from "../types";
import {
  calculateStudentOverallResult,
  evaluateSubjectScore,
} from "../utils/resultUtils";

interface ProgressCardHelperProps {
  madrasaName: string;
  madrasaPlace?: string;
  academicYear?: string;
  assignedClass: string;
  assignedDiv: string;
  usthadName: string;
  students: Student[];
  classSubjects: string[];
  examSettings: ExamResultSettings;
  activeExamTerm: ExamTermType;
  sadarActiveTerm: ExamTermType;
  resultsByTerm?: Partial<Record<ExamTermType, { classes?: Record<string, StudentResultEntry[]> }>>;
  fallbackResultsClasses?: Record<string, StudentResultEntry[]>;
  marksDraftMap: Record<string, any>;
  defaultWorkingDays: number;
}

const TERMS: { id: ExamTermType; label: string; shortLabel: string; isQuarterly: boolean }[] = [
  { id: "quarterly", label: "പാദവാർഷിക പരീക്ഷ പ്രോഗ്രസ് റിപ്പോർട്ട്", shortLabel: "പാദവാർഷികം", isQuarterly: true },
  { id: "half_yearly", label: "അർദ്ധവാർഷിക പരീക്ഷ പ്രോഗ്രസ് റിപ്പോർട്ട്", shortLabel: "അർദ്ധവാർഷികം", isQuarterly: false },
  { id: "annual", label: "വാർഷിക പരീക്ഷ പ്രോഗ്രസ് റിപ്പോർട്ട്", shortLabel: "വാർഷികം", isQuarterly: false },
  { id: "model", label: "മോഡൽ പരീക്ഷ പ്രോഗ്രസ് റിപ്പോർട്ട്", shortLabel: "മോഡൽ", isQuarterly: false },
];

const TEMPLATE_SUBJECTS_PAGE_39 = [
  { ar: "الْقُرْآنُ الْكَرِيمُ", ml: "ഖുർആൻ" },
  { ar: "الْحِفْظُ", ml: "ഹിഫ്ള്" },
  { ar: "الْفِقْهُ", ml: "ഫിഖ്ഹ്" },
  { ar: "الْعَقِيدَةُ", ml: "അഖീദ" },
  { ar: "التَّارِيخُ", ml: "താരീഖ്" },
  { ar: "التَّجْوِيدُ", ml: "തജ്വീദ്" },
  { ar: "لِسَانُ الْقُرْآنِ", ml: "ലിസാനുൽ ഖുർആൻ" },
  { ar: "الْأَخْلَاقُ", ml: "അഖ്ലാഖ്" },
  { ar: "دُرُوسُ الْإِحْسَانِ", ml: "ദുറൂസുൽ ഇഹ്സാൻ" },
  { ar: "تَفْسِيرُ الْقُرْآنِ", ml: "തഫ്സീർ" },
  { ar: "قِرَاءَةٌ (تَفْهِيمُ التِّلَاوَةِ)", ml: "ഖിറാഅത്ത്" },
  { ar: "كِتَابَةٌ (تَفْهِيمُ التِّلَاوَةِ)", ml: "കിതാബത്ത്" },
  { ar: "الْبِينِيَّاتُ وَالْأَخْلَاقُ", ml: "അൽ ബീനിയ്യാത്തു വൽ അഖ്ലാഖ്" },
  { ar: "الْإِمْلَاءُ", ml: "ഇംലാഅ്" },
  { ar: "التَّطْبِيقُ فِي الْفِقْهِ", ml: "അത്തത്ബീഖ് ഫിൽ ഫിഖ്ഹ്" },
];

export default function ProgressCardHelper({
  assignedClass,
  assignedDiv,
  usthadName,
  students,
  classSubjects,
  examSettings,
  activeExamTerm,
  sadarActiveTerm,
  resultsByTerm,
  fallbackResultsClasses,
  marksDraftMap,
  defaultWorkingDays,
}: ProgressCardHelperProps) {
  const [selectedTerm, setSelectedTerm] = useState<ExamTermType>(activeExamTerm);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || "");
  const [searchTerm, setSearchTerm] = useState<string>("");

  useEffect(() => {
    setSelectedTerm(activeExamTerm);
  }, [activeExamTerm]);

  useEffect(() => {
    if (students.length > 0 && !students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        (s.name || "").toLowerCase().includes(q) ||
        String(s.rollNo || s.rollNumber || "").toLowerCase().includes(q) ||
        String(s.admissionNumber || "").toLowerCase().includes(q)
    );
  }, [students, searchTerm]);

  const computeTermSnapshot = (term: ExamTermType) => {
    const entries: StudentResultEntry[] =
      resultsByTerm?.[term]?.classes?.[assignedClass] ||
      (sadarActiveTerm === term ? fallbackResultsClasses?.[assignedClass] : undefined) ||
      [];
    const entryMap = new Map<string, StudentResultEntry>(entries.map((e) => [e.studentId, e]));

    const perStudent = students.map((st) => {
      const entry = entryMap.get(st.id);
      const useLiveDraft = term === activeExamTerm && Boolean(marksDraftMap[st.id]);
      const draft = useLiveDraft ? marksDraftMap[st.id] : undefined;

      const subjectMarks: Record<string, number | undefined> = {
        ...(entry?.subjectMarks || {}),
        ...(draft?.subjectMarks || {}),
      };
      const absentSubjects: string[] = Array.isArray(draft?.absentSubjects)
        ? draft.absentSubjects
        : Array.isArray(entry?.absentSubjects)
        ? entry.absentSubjects
        : [];

      const scopedMarks: Record<string, number | undefined> = {};
      const allSubs = Array.from(new Set([...classSubjects, ...Object.keys(subjectMarks)]));
      allSubs.forEach((sub) => {
        scopedMarks[sub] = subjectMarks[sub];
      });

      const evalStats = calculateStudentOverallResult(
        scopedMarks,
        examSettings,
        entry?.maxMarks,
        absentSubjects,
        assignedClass,
        term
      );

      const daysPresent =
        draft?.daysPresent !== undefined
          ? draft.daysPresent
          : entry?.daysPresent;
      const totalWorkingDays =
        draft?.totalWorkingDays ||
        entry?.totalWorkingDays ||
        defaultWorkingDays;

      return {
        studentId: st.id,
        entry,
        subjectMarks: scopedMarks,
        absentSubjects,
        evalStats,
        daysPresent,
        totalWorkingDays,
        isWithheld: entry?.status === "withheld",
      };
    });

    const passedSorted = [...perStudent]
      .filter((r) => !r.isWithheld && !r.evalStats.isPending && r.evalStats.overallResult === "passed")
      .sort((a, b) => b.evalStats.totalMarks - a.evalStats.totalMarks);

    const rankMap = new Map<string, number>();
    let currentRank = 1;
    passedSorted.forEach((item, idx) => {
      if (idx > 0 && item.evalStats.totalMarks === passedSorted[idx - 1].evalStats.totalMarks) {
        rankMap.set(item.studentId, rankMap.get(passedSorted[idx - 1].studentId) || currentRank);
      } else {
        currentRank = idx + 1;
        rankMap.set(item.studentId, currentRank);
      }
    });

    return {
      byStudentId: new Map(
        perStudent.map((item) => [
          item.studentId,
          { ...item, computedRank: rankMap.get(item.studentId) },
        ])
      ),
      rankedCount: passedSorted.length,
    };
  };

  const activeTermSnapshot = useMemo(
    () => computeTermSnapshot(selectedTerm),
    [selectedTerm, students, classSubjects, resultsByTerm, fallbackResultsClasses, sadarActiveTerm, activeExamTerm, marksDraftMap, examSettings, assignedClass, defaultWorkingDays]
  );

  const currentIdx = Math.max(
    0,
    filteredStudents.findIndex((s) => s.id === selectedStudentId)
  );
  const currentStudent = filteredStudents[currentIdx] || students[0];

  const currentTermData = currentStudent
    ? activeTermSnapshot.byStudentId.get(currentStudent.id)
    : undefined;

  const goPrevStudent = () => {
    if (filteredStudents.length <= 1) return;
    const prevIdx = (currentIdx - 1 + filteredStudents.length) % filteredStudents.length;
    setSelectedStudentId(filteredStudents[prevIdx].id);
  };

  const goNextStudent = () => {
    if (filteredStudents.length <= 1) return;
    const nextIdx = (currentIdx + 1) % filteredStudents.length;
    setSelectedStudentId(filteredStudents[nextIdx].id);
  };

  if (students.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center text-xs text-slate-500 font-bold">
        ഈ ക്ലാസിൽ വിദ്യാർത്ഥികളൊന്നും ചേർത്തിട്ടില്ല.
      </div>
    );
  }

  const activeTermMeta = TERMS.find((t) => t.id === selectedTerm) || TERMS[0];

  return (
    <div className="space-y-4">
      {/* TOP CONTROL BAR (HIDDEN ON PRINT) */}
      <div className="print:hidden bg-white border border-slate-200 rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <PenLine className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                പ്രോഗ്രസ് കാർഡ് എഴുത്ത് സഹായി (വലുതാക്കിയ കൈയെഴുത്ത് & കൃത്യമായ സെന്ററിംഗ്)
              </h3>
              <p className="text-[11px] text-slate-500">
                കൈയെഴുത്ത് കുറച്ചുകൂടി വലുതാക്കി, എല്ലാ ബോക്സുകളുടെയും കൃത്യം നടുവിലായി (Exact Center) സജ്ജീകരിച്ചിരിക്കുന്നു.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[38px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>പ്രിന്റ് / PDF</span>
            </button>
          </div>
        </div>

        {/* Term Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TERMS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTerm(t.id)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer transition border ${
                selectedTerm === t.id
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {t.shortLabel}
            </button>
          ))}
        </div>

        {/* Student Search & Step Navigator */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-slate-100">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="പേരോ റോൾ നമ്പറോ തിരയുക..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={currentStudent?.id || ""}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 cursor-pointer"
          >
            {filteredStudents.map((st, idx) => (
              <option key={st.id} value={st.id}>
                {String(st.rollNo ?? st.rollNumber ?? idx + 1).padStart(2, "0")} · {st.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={goPrevStudent}
              disabled={filteredStudents.length <= 1}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-extrabold text-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>മുൻപത്തെ</span>
            </button>
            <span className="text-xs font-mono font-bold text-slate-500 px-2 tabular-nums">
              {filteredStudents.length > 0 ? `${currentIdx + 1}/${filteredStudents.length}` : "0/0"}
            </span>
            <button
              type="button"
              onClick={goNextStudent}
              disabled={filteredStudents.length <= 1}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-extrabold text-white flex items-center gap-1 cursor-pointer"
            >
              <span>അടുത്ത കുട്ടി</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 100% RESPONSIVE SVG OVERLAY ON SCANNED FORM BACKGROUND */}
      {currentStudent && currentTermData && (
        <div className="w-full max-w-3xl mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden print:shadow-none print:max-w-none print:rounded-none">
          <svg
            viewBox="0 0 1000 1414"
            className="w-full h-auto block select-none"
            style={{ fontFamily: "var(--font-hand)" }}
          >
            {/* Scanned Background Image */}
            <image
              href="/assets/aistudio/progress_card_bg.jpg"
              x="0"
              y="0"
              width="1000"
              height="1414"
            />

            {/* Student Name (Centered in white banner below CLASS) */}
            <text
              x="300"
              y="202"
              fill="#1d4ed8"
              fontSize="34"
              fontWeight="bold"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {currentStudent.name}
            </text>

            {/* Class Badge Top Left */}
            <text
              x="145"
              y="105"
              fill="#1d4ed8"
              fontSize="28"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {assignedClass}
            </text>

            {/* Subject Rows (15 subjects starting at y = 282, step = 51.8) */}
            {TEMPLATE_SUBJECTS_PAGE_39.map((tpl, tIdx) => {
              const matchedSubKey = classSubjects.find(
                (sub) =>
                  sub.trim().toLowerCase() === tpl.ml.trim().toLowerCase() ||
                  sub.trim().toLowerCase().includes(tpl.ml.trim().toLowerCase()) ||
                  tpl.ml.trim().toLowerCase().includes(sub.trim().toLowerCase())
              );

              const rawMark = matchedSubKey ? currentTermData.subjectMarks[matchedSubKey] : undefined;
              const isExplicitAbs = matchedSubKey ? currentTermData.absentSubjects.includes(matchedSubKey) : false;
              const isNotApplicable = !matchedSubKey;

              const evalSub = matchedSubKey
                ? evaluateSubjectScore(
                    rawMark,
                    matchedSubKey,
                    examSettings,
                    currentTermData.entry?.maxMarks,
                    isExplicitAbs,
                    assignedClass,
                    selectedTerm
                  )
                : null;

              const isMissing = matchedSubKey && !evalSub?.isAbsent && (rawMark === undefined || rawMark === null);
              const isFailed = evalSub && (!evalSub.isPassed || evalSub.grade === "D");

              const rowY = 282 + tIdx * 51.8;

              return (
                <g key={tIdx}>
                  {/* Obtained Mark */}
                  <text
                    x="565"
                    y={rowY}
                    fill={isNotApplicable ? "#64748b" : evalSub?.isAbsent || isFailed ? "#dc2626" : "#1d4ed8"}
                    fontSize={isNotApplicable ? "20" : "36"}
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontFamily="var(--font-hand)"
                  >
                    {isNotApplicable
                      ? "ബാധകമല്ല"
                      : evalSub?.isAbsent
                      ? "Ab"
                      : isMissing
                      ? "—"
                      : String(rawMark)}
                  </text>

                  {/* Grade */}
                  <text
                    x="680"
                    y={rowY}
                    fill={isFailed ? "#dc2626" : "#1d4ed8"}
                    fontSize="36"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontFamily="var(--font-hand)"
                  >
                    {!isNotApplicable && evalSub && !isMissing && !evalSub.isAbsent ? evalSub.grade : "—"}
                  </text>
                </g>
              );
            })}

            {/* Bottom Summary Boxes (y = 1122) */}
            {/* Total Max Marks */}
            <text
              x="155"
              y="1122"
              fill="#1d4ed8"
              fontSize="36"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {currentTermData.evalStats.maxTotalMarks}
            </text>

            {/* Obtained Marks */}
            <text
              x="320"
              y="1122"
              fill="#1d4ed8"
              fontSize="36"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {currentTermData.evalStats.totalMarks}
            </text>

            {/* Rank */}
            <text
              x="478"
              y="1122"
              fill="#1d4ed8"
              fontSize="36"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {currentTermData.computedRank ? `#${currentTermData.computedRank}` : "—"}
            </text>

            {/* Working Days */}
            <text
              x="635"
              y="1122"
              fill="#1d4ed8"
              fontSize="36"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {currentTermData.totalWorkingDays}
            </text>

            {/* Attendance Days */}
            <text
              x="795"
              y="1122"
              fill="#1d4ed8"
              fontSize="36"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {typeof currentTermData.daysPresent === "number" ? currentTermData.daysPresent : "—"}
            </text>

            {/* Signatures Footer (y = 1265) */}
            <text
              x="180"
              y="1265"
              fill="#1d4ed8"
              fontSize="30"
              fontWeight="bold"
              dominantBaseline="central"
              fontFamily="var(--font-hand)"
            >
              {usthadName}
            </text>
          </svg>
        </div>
      )}
    </div>
  );
}
