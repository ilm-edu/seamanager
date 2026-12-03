import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Pin,
  Search,
  Unlock,
  UserPlus,
} from "lucide-react";
import {
  Student,
  StudentPinSourceType,
  StudentTarbiyahRecord,
  TarbiyahCycle,
  evaluateParentEntryLockStatus,
  getEffectiveStudentPinInfo,
  hasTarbiyahParentCompleted,
  hasTarbiyahTeacherCompleted,
  hasTarbiyahTeacherProgress,
  isClassApplicableToTarbiyahCycle,
  isTarbiyahTeacherQuestion,
  normalizeTarbiyahClassName,
} from "../../types";
import { TarbiyahBonusToggle, renderQuestionInputWidget } from "./TarbiyahWidgets";
import {
  buildPeriodHistoryTimeline,
  getCadenceShortMl,
  getLocalPeriodKey,
  getQuestionCadence,
  hasPendingQuestionsInActivePeriod,
  mergeSidePeriodSubmission,
  partitionQuestionsByPendingPriority,
  resolveActiveWeeklyPeriodKey,
  sortQuestionsPinnedFirst,
} from "../../utils/tarbiyahCadence";

interface SadarEntryTabProps {
  cycle: TarbiyahCycle;
  students: Student[];
  availableClasses: string[];
  defaultEvaluatorName?: string;
  onUpdateCycle: (updater: (prev: TarbiyahCycle) => TarbiyahCycle) => void;
  onOpenQuickAdd: () => void;
  onOpenCsvImporter: () => void;
  onUpsertStudentPin?: (student: Student, customPin: string) => void;
  themeDark?: boolean;
}

type EntryFilter = "all" | "teacher_pending" | "parent_pending" | "completed";

export default function SadarEntryTab({
  cycle,
  students,
  availableClasses,
  defaultEvaluatorName = "സദർ ഉസ്താദ്",
  onUpdateCycle,
  onOpenQuickAdd,
  onOpenCsvImporter,
  onUpsertStudentPin,
  themeDark = false,
}: SadarEntryTabProps) {
  const eligibleClasses = useMemo(() => {
    const base = availableClasses.length > 0
      ? availableClasses
      : Array.from(new Set(students.filter((s) => s.isActive !== false).map((s) => normalizeTarbiyahClassName(s.classLevel))));
    const norm = Array.from(new Set(base.map((c) => normalizeTarbiyahClassName(c))));
    const filtered = norm.filter((c) => isClassApplicableToTarbiyahCycle(cycle, c));
    return (filtered.length > 0 ? filtered : norm).sort(
      (a, b) => (parseInt(a.replace(/\D/g, ""), 10) || 999) - (parseInt(b.replace(/\D/g, ""), 10) || 999)
    );
  }, [availableClasses, students, cycle]);

  const [selectedClass, setSelectedClass] = useState<string>(() => eligibleClasses[0] || "Class 1");
  const [selectedDiv, setSelectedDiv] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [entryFilter, setEntryFilter] = useState<EntryFilter>("all");
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [roleViewByStudent, setRoleViewByStudent] = useState<Record<string, "teacher" | "parent">>({});
  const [evaluatorName, setEvaluatorName] = useState<string>(defaultEvaluatorName || "സദർ ഉസ്താദ്");
  const [pinEditStudent, setPinEditStudent] = useState<Student | null>(null);
  const [pinDraftValue, setPinDraftValue] = useState("");

  const effectiveClass = eligibleClasses.includes(selectedClass)
    ? selectedClass
    : eligibleClasses[0] || selectedClass;

  const divisions = useMemo(() => {
    const set = new Set<string>();
    students
      .filter((s) => s.isActive !== false && normalizeTarbiyahClassName(s.classLevel) === effectiveClass)
      .forEach((s) => set.add(String(s.division || "A").toUpperCase()));
    return ["ALL", ...Array.from(set).sort()];
  }, [students, effectiveClass]);

  const classStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (!s || s.isActive === false) return false;
        if (normalizeTarbiyahClassName(s.classLevel) !== effectiveClass) return false;
        if (selectedDiv !== "ALL" && String(s.division || "A").toUpperCase() !== selectedDiv) return false;
        if (q) {
          const matchName = s.name.toLowerCase().includes(q);
          const matchAdm = String(s.admissionNumber || "").toLowerCase().includes(q);
          const matchRoll = String(s.rollNo ?? s.rollNumber ?? "").toLowerCase().includes(q);
          if (!matchName && !matchAdm && !matchRoll) return false;
        }
        const rec = cycle.records?.[effectiveClass]?.[s.id];
        const tPeriod = hasPendingQuestionsInActivePeriod(cycle.questions, rec, "teacher", cycle);
        const pPeriod = hasPendingQuestionsInActivePeriod(cycle.questions, rec, "parent", cycle);
        const tDone = tPeriod.openQuestionCount > 0 ? !tPeriod.hasPending : hasTarbiyahTeacherCompleted(rec, cycle.questions);
        const pDone = pPeriod.openQuestionCount > 0 ? !pPeriod.hasPending : hasTarbiyahParentCompleted(rec);

        if (entryFilter === "teacher_pending") {
          return !tDone;
        }
        if (entryFilter === "parent_pending") {
          return !pDone;
        }
        if (entryFilter === "completed") {
          return tDone && pDone;
        }
        return true;
      })
      .sort((a, b) => Number(a.rollNo ?? a.rollNumber ?? 999) - Number(b.rollNo ?? b.rollNumber ?? 999));
  }, [students, effectiveClass, selectedDiv, searchQuery, entryFilter, cycle]);

  const parentQs = useMemo(
    () =>
      sortQuestionsPinnedFirst(
        (cycle.questions || []).filter((q) => q && q.enabled !== false && (q.target === "parent" || q.target === "both"))
      ),
    [cycle.questions]
  );

  const classLockEval = evaluateParentEntryLockStatus(cycle, effectiveClass);
  const todayKey = getLocalPeriodKey("daily");
  const weekKey = resolveActiveWeeklyPeriodKey(cycle, "teacher");

  const getDraftScoreForPeriod = (rec: StudentTarbiyahRecord | undefined, qId: string, cadence: "daily" | "weekly" | "term") => {
    if (!rec) return undefined;
    if (cadence === "daily") return rec.periodLogs?.teacher?.[todayKey]?.[qId]?.score;
    if (cadence === "weekly") return rec.periodLogs?.teacher?.[weekKey]?.[qId]?.score;
    return rec.teacherScores?.[qId];
  };

  const getBonusCheckedForPeriod = (rec: StudentTarbiyahRecord | undefined, qId: string, cadence: "daily" | "weekly" | "term") => {
    if (!rec) return false;
    if (cadence === "daily") return (rec.periodLogs?.teacher?.[todayKey]?.[qId]?.bonusScore || 0) > 0;
    if (cadence === "weekly") return (rec.periodLogs?.teacher?.[weekKey]?.[qId]?.bonusScore || 0) > 0;
    return (rec.teacherBonusScores?.[qId] || 0) > 0;
  };

  const handleTeacherChange = (
    student: Student,
    qId: string,
    val: number,
    isBonusToggle?: boolean,
    bonusChecked?: boolean
  ) => {
    onUpdateCycle((prev) => {
      const cls = normalizeTarbiyahClassName(student.classLevel);
      const existingRec = prev.records?.[cls]?.[student.id];
      const baseMap: Record<string, number> = {};
      const bonusMap: Record<string, boolean> = {};

      (prev.questions || []).filter(isTarbiyahTeacherQuestion).forEach((q) => {
        const cad = getQuestionCadence(q);
        const cur = getDraftScoreForPeriod(existingRec, q.id, cad);
        if (typeof cur === "number") baseMap[q.id] = cur;
        bonusMap[q.id] = getBonusCheckedForPeriod(existingRec, q.id, cad);
      });

      if (isBonusToggle) {
        bonusMap[qId] = Boolean(bonusChecked);
      } else {
        baseMap[qId] = val;
      }

      const merged = mergeSidePeriodSubmission({
        questions: prev.questions || [],
        existingRec,
        side: "teacher",
        periodBaseScores: baseMap,
        periodBonusChecked: bonusMap,
        skippedDates: prev.cadenceSchedules?.daily?.skippedDates,
        skippedWeeks: prev.cadenceSchedules?.weekly?.skippedWeeks,
        cycle: prev,
        studentMeta: {
          studentId: student.id,
          studentName: student.name,
          classLevel: cls,
          division: String(student.division || "A").toUpperCase(),
          rollNo: String(student.rollNo ?? student.rollNumber ?? ""),
          admissionNumber: student.admissionNumber,
        },
        evaluatorName: evaluatorName.trim() || "സദർ ഉസ്താദ്",
      });

      return {
        ...prev,
        records: {
          ...(prev.records || {}),
          [cls]: {
            ...(prev.records?.[cls] || {}),
            [student.id]: merged,
          },
        },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleRemarksChange = (student: Student, remarks: string) => {
    onUpdateCycle((prev) => {
      const cls = normalizeTarbiyahClassName(student.classLevel);
      const existingRec = prev.records?.[cls]?.[student.id];
      const base: StudentTarbiyahRecord = existingRec || {
        studentId: student.id,
        studentName: student.name,
        classLevel: cls,
        division: String(student.division || "A").toUpperCase(),
        rollNo: String(student.rollNo ?? student.rollNumber ?? ""),
        admissionNumber: student.admissionNumber,
        parentScores: {},
        parentVerified: false,
        teacherScores: {},
        totalParentPoints: 0,
        maxParentPoints: 0,
        totalTeacherPoints: 0,
        maxTeacherPoints: 0,
        totalScore: 0,
        maxTotalScore: 0,
        percentage: 0,
      };
      return {
        ...prev,
        records: {
          ...(prev.records || {}),
          [cls]: {
            ...(prev.records?.[cls] || {}),
            [student.id]: { ...base, remarks },
          },
        },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleToggleClassParentOverride = () => {
    onUpdateCycle((prev) => {
      const current = prev.classParentOverrides?.[effectiveClass];
      const nextOpen = current ? !current.isOpen : classLockEval.isLocked;
      return {
        ...prev,
        classParentOverrides: {
          ...(prev.classParentOverrides || {}),
          [effectiveClass]: {
            isOpen: nextOpen,
            unlockedAt: new Date().toISOString(),
            unlockedById: "sadar",
            unlockedByName: "സദർ ഉസ്താദ്",
          },
        },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleToggleStudentUnlock = (studentId: string) => {
    onUpdateCycle((prev) => {
      const nextMap = { ...(prev.unlockedParentStudentIds || {}) };
      if (nextMap[studentId]) {
        delete nextMap[studentId];
      } else {
        nextMap[studentId] = {
          unlockedAt: new Date().toISOString(),
          unlockedById: "sadar",
          unlockedByName: "സദർ ഉസ്താദ്",
        };
      }
      return {
        ...prev,
        unlockedParentStudentIds: nextMap,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const surfaceCls = themeDark
    ? "bg-slate-900 border-slate-800 text-white"
    : "bg-white border-slate-200 text-slate-900";
  const inputCls = themeDark
    ? "bg-slate-950 border-slate-800 text-white"
    : "bg-slate-50 border-slate-200 text-slate-900";

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className={`p-4 rounded-2xl border space-y-3 ${surfaceCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={effectiveClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedDiv("ALL");
              }}
              className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold ${inputCls}`}
            >
              {eligibleClasses.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
            <select
              value={selectedDiv}
              onChange={(e) => setSelectedDiv(e.target.value)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold ${inputCls}`}
            >
              {divisions.map((d) => (
                <option key={d} value={d}>{d === "ALL" ? "എല്ലാ ഡിവിഷനും" : `ഡിവിഷൻ ${d}`}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleToggleClassParentOverride}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                classLockEval.isLocked
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300"
              }`}
            >
              {classLockEval.isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              <span>{classLockEval.isLocked ? `${effectiveClass} പാരന്റ് ലോക്ക് (അൺലോക്ക് ചെയ്യുക)` : `${effectiveClass} പാരന്റ് തുറന്നത്`}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={evaluatorName}
              onChange={(e) => setEvaluatorName(e.target.value)}
              placeholder="വിലയിരുത്തുന്ന ആളുടെ പേര്"
              aria-label="വിലയിരുത്തുന്ന ആളുടെ പേര്"
              className={`min-h-[44px] w-44 px-3 rounded-xl border text-xs font-bold ${inputCls}`}
            />
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                themeDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <UserPlus className="w-4 h-4 text-emerald-600" />
              <span>+ കുട്ടി</span>
            </button>
            <button
              type="button"
              onClick={onOpenCsvImporter}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                themeDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>CSV ഇംപോർട്ട്</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="കുട്ടിയുടെ പേര് / റോൾ നമ്പർ / അഡ്മിഷൻ നമ്പർ..."
              className={`w-full min-h-[44px] pl-9 pr-3 rounded-xl border text-sm outline-none ${inputCls}`}
            />
          </div>
          <div className={`flex items-center gap-1 p-1 rounded-xl border overflow-x-auto ${inputCls}`}>
            {(
              [
                { id: "all", label: "എല്ലാവരും" },
                { id: "teacher_pending", label: "ഉസ്താദ് ബാക്കി" },
                { id: "parent_pending", label: "രക്ഷിതാവ് ബാക്കി" },
                { id: "completed", label: "പൂർത്തിയായത്" },
              ] as Array<{ id: EntryFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setEntryFilter(f.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                  entryFilter === f.id ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Students List */}
      {classStudents.length === 0 ? (
        <div className={`p-8 rounded-2xl border text-center text-sm text-slate-500 ${surfaceCls}`}>
          ഈ ക്ലാസിൽ തിരഞ്ഞെടുത്ത ഫിൽറ്റർ അനുസരിച്ച് കുട്ടികളില്ല.
        </div>
      ) : (
        <div className="space-y-3">
          {classStudents.map((st) => {
            const cls = normalizeTarbiyahClassName(st.classLevel);
            const rec = cycle.records?.[cls]?.[st.id];
            const isExpanded = expandedStudentId === st.id;
            const studentRoleView = roleViewByStudent[st.id] || "teacher";
            const pPeriod = hasPendingQuestionsInActivePeriod(cycle.questions, rec, "parent", cycle);
            const tPeriod = hasPendingQuestionsInActivePeriod(cycle.questions, rec, "teacher", cycle);
            const pDone = pPeriod.openQuestionCount > 0 ? !pPeriod.hasPending : hasTarbiyahParentCompleted(rec);
            const tDone =
              tPeriod.openQuestionCount > 0
                ? !tPeriod.hasPending
                : hasTarbiyahTeacherCompleted(rec, cycle.questions) || hasTarbiyahTeacherProgress(rec, cycle.questions);
            const hasStudentUnlock = Boolean(cycle.unlockedParentStudentIds?.[st.id]);
            const pinInfo = getEffectiveStudentPinInfo(
              st,
              (cycle.parentPinSource || "dob") as StudentPinSourceType
            );

            return (
              <div key={st.id} className={`rounded-2xl border overflow-hidden ${surfaceCls}`}>
                <button
                  type="button"
                  onClick={() => setExpandedStudentId(isExpanded ? null : st.id)}
                  className="w-full min-h-[60px] px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-500 tabular-nums">
                        #{st.rollNo ?? st.rollNumber ?? "-"}
                      </span>
                      <span className="text-sm sm:text-base font-extrabold truncate">{st.name}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {cls} {st.division || "A"} ·{" "}
                      <span className={pDone ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-amber-600 dark:text-amber-400"}>
                        രക്ഷിതാവ് {pDone ? "✓" : "ബാക്കി"}
                      </span>{" "}
                      ·{" "}
                      <span className={tDone ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-amber-600 dark:text-amber-400"}>
                        ഉസ്താദ് {tDone ? "✓" : "ബാക്കി"}
                      </span>
                      {pinInfo.pin && (
                        <>
                          {" · "}
                          <span className="font-mono">PIN: {pinInfo.pin}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {rec?.totalScore || 0}/{rec?.maxTotalScore || 0}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">{rec?.percentage || 0}%</div>
                    </div>
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    {/* Role Split + Quick Student Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className={`inline-flex p-1 rounded-xl border ${inputCls}`}>
                        <button
                          type="button"
                          onClick={() => setRoleViewByStudent((prev) => ({ ...prev, [st.id]: "teacher" }))}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                            studentRoleView === "teacher" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          ഉസ്താദ് മൂല്യനിർണ്ണയം {tPeriod.pendingCount > 0 ? `(${tPeriod.pendingCount} ബാക്കി)` : ""}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRoleViewByStudent((prev) => ({ ...prev, [st.id]: "parent" }))}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                            studentRoleView === "parent" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          രക്ഷിതാവ് (കാണാൻ മാത്രം) {pPeriod.pendingCount > 0 ? `(${pPeriod.pendingCount} ബാക്കി)` : ""}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStudentUnlock(st.id)}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                            hasStudentUnlock
                              ? "bg-emerald-600 text-white border-emerald-500"
                              : themeDark
                                ? "border-slate-700 text-slate-300"
                                : "border-slate-200 text-slate-700"
                          }`}
                        >
                          {hasStudentUnlock ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          <span>{hasStudentUnlock ? "പാരന്റ് അൺലോക്ക് സജീവം" : "പാരന്റ് അൺലോക്ക്"}</span>
                        </button>
                        {onUpsertStudentPin && (
                          <button
                            type="button"
                            onClick={() => {
                              setPinEditStudent(st);
                              setPinDraftValue(st.customPin || st.accessPin || "");
                            }}
                            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                              themeDark ? "border-slate-700 text-slate-300" : "border-slate-200 text-slate-700"
                            }`}
                          >
                            <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                            <span>PIN മാറ്റുക</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {studentRoleView === "teacher" ? (
                      (() => {
                        const part = partitionQuestionsByPendingPriority(cycle.questions || [], rec, "teacher", cycle);
                        const orderedActive = [...part.pendingPriority, ...part.completedCurrent];
                        const timeline = buildPeriodHistoryTimeline(rec, "teacher", cycle, 8);
                        return (
                          <div className="space-y-4">
                            {part.pendingPriority.length > 0 && (
                              <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300">
                                ഈ പിരീഡിൽ {part.pendingPriority.length} ചോദ്യങ്ങൾ ചെയ്യാൻ ബാക്കിയുണ്ട് (മുകളിൽ നൽകിയിരിക്കുന്നു)
                              </div>
                            )}

                            {orderedActive.length === 0 && part.lockedOrClosed.length === 0 ? (
                              <p className="text-xs text-slate-500">ഉസ്താദിനുള്ള ചോദ്യങ്ങളൊന്നും സജീവമല്ല.</p>
                            ) : (
                              <>
                                {orderedActive.length > 0 && (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {orderedActive.map(({ q, cad, submittedCurrent }) => {
                                      const currentVal = getDraftScoreForPeriod(rec, q.id, cad);
                                      const bonusChecked = getBonusCheckedForPeriod(rec, q.id, cad);
                                      return (
                                        <div
                                          key={q.id}
                                          className={`p-3 rounded-2xl border ${
                                            !submittedCurrent
                                              ? themeDark
                                                ? "bg-slate-950 border-amber-700/60"
                                                : "bg-amber-50/35 border-amber-200"
                                              : themeDark
                                                ? "bg-slate-950 border-slate-800"
                                                : "bg-slate-50/70 border-slate-200"
                                          }`}
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
                                                {q.pinned && <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                                                <span>{q.titleMl}</span>
                                              </div>
                                              {q.descriptionMl && (
                                                <p className="text-[11px] text-slate-500 mt-0.5">{q.descriptionMl}</p>
                                              )}
                                            </div>
                                            <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
                                              {getCadenceShortMl(cad)} · {q.maxPoints}pt
                                            </span>
                                          </div>
                                          {renderQuestionInputWidget(
                                            q,
                                            currentVal,
                                            (v) => handleTeacherChange(st, q.id, v),
                                            themeDark
                                          )}
                                          <TarbiyahBonusToggle
                                            question={q}
                                            checked={bonusChecked}
                                            onToggle={(checked) => handleTeacherChange(st, q.id, currentVal ?? 0, true, checked)}
                                            themeDark={themeDark}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {part.lockedOrClosed.length > 0 && (
                                  <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 opacity-80">
                                    <div className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>നിലവിൽ തുറന്നിട്ടില്ലാത്ത / ഒഴിവാക്കിയ വിഭാഗങ്ങൾ ({part.lockedOrClosed.length})</span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 space-y-0.5">
                                      {part.lockedOrClosed.map(({ q, avail }) => (
                                        <div key={q.id}>
                                          {q.titleMl} — {avail.reasonMl}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </>
                            )}

                            {timeline.length > 0 && (
                              <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                                <div className="font-bold text-slate-600 dark:text-slate-300">
                                  മുൻ പിരീഡ് രേഖകൾ
                                </div>
                                <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-500 tabular-nums">
                                  {timeline.map((item) => (
                                    <span key={item.periodKey}>
                                      {item.labelMl}: {item.status === "skipped" ? "അവധി" : `${item.earnedPoints} pt`}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Remarks */}
                            <div className="space-y-1">
                              <label className="block text-xs font-bold">ഉസ്താദ് / സദർ കുറിപ്പ്</label>
                              <input
                                type="text"
                                value={rec?.remarks || ""}
                                onChange={(e) => handleRemarksChange(st, e.target.value)}
                                placeholder="കുട്ടിയെക്കുറിച്ചുള്ള അഭിപ്രായം രേഖപ്പെടുത്തുക..."
                                className={`w-full min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                              />
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      /* Separate Parent Read-Only Role Summary View */
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-600 dark:text-slate-400">
                            രക്ഷിതാവിന്റെ വിലയിരുത്തൽ ({rec?.totalParentPoints || 0}/{rec?.maxParentPoints || 0} pt)
                          </span>
                          {rec?.parentEvaluatedAt && (
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{rec.parentEvaluatorName || "രക്ഷിതാവ്"}</span>
                            </span>
                          )}
                        </div>
                        {parentQs.length === 0 ? (
                          <p className="text-xs text-slate-500">രക്ഷിതാക്കൾക്കുള്ള ചോദ്യങ്ങളൊന്നുമില്ല.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {parentQs.map((q) => (
                              <div
                                key={q.id}
                                className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                                  themeDark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                                }`}
                              >
                                <span className="truncate text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                  {q.pinned && <Pin className="w-3 h-3 text-amber-500 shrink-0" />}
                                  <span className="truncate">{q.titleMl}</span>
                                </span>
                                <span className="font-mono font-bold tabular-nums shrink-0">
                                  {rec?.parentScores?.[q.id] ?? "—"}/{q.maxPoints}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Inline Custom PIN Modal */}
      {pinEditStudent && onUpsertStudentPin && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 ${surfaceCls}`}>
            <h4 className="text-base font-black">കസ്റ്റം PIN തിരുത്തുക · {pinEditStudent.name}</h4>
            <input
              type="text"
              value={pinDraftValue}
              onChange={(e) => setPinDraftValue(e.target.value.slice(0, 12))}
              placeholder="പുതിയ 4–6 അക്ക PIN നൽകുക"
              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-mono font-bold ${inputCls}`}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinEditStudent(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpsertStudentPin(pinEditStudent, pinDraftValue.trim());
                  setPinEditStudent(null);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                സേവ് ചെയ്യുക
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
