import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarOff,
  CheckCircle2,
  Pin,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  Student,
  StudentPinSourceType,
  TarbiyahAnswerType,
  TarbiyahCycle,
  TarbiyahMcqOption,
  TarbiyahQuestion,
  TarbiyahQuestionCadence,
  TarbiyahQuestionTarget,
  buildDefaultClasses1To12,
  normalizeTarbiyahClassName,
} from "../../types";
import {
  DEFAULT_TARBIYAH_QUESTIONS,
  cloneTarbiyahQuestions,
  createBlankTarbiyahCycle,
  createQuestionDefaultsForType,
} from "../../utils/tarbiyahEngine";
import {
  enumerateProgramWeeks,
  formatPeriodKeyMl,
  getCadenceShortMl,
} from "../../utils/tarbiyahCadence";
import DateTimeDeadlineInput from "../DateTimeDeadlineInput";

interface TermWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  madrasaId: string;
  madrasaName: string;
  academicYear: string;
  availableClasses: string[];
  students?: Student[];
  existingCycles: TarbiyahCycle[];
  initialCloneSource?: TarbiyahCycle | null;
  initialEditDraft?: TarbiyahCycle | null;
  defaultPinSource?: StudentPinSourceType;
  onCreateCycle: (cycle: TarbiyahCycle, options?: { openWorkspace?: boolean; replaceId?: string }) => void;
  themeDark?: boolean;
}

interface BuilderDraftPayload {
  title: string;
  allClassesMode: boolean;
  selectedClasses: string[];
  questions: TarbiyahQuestion[];
  startDate: string;
  endDate: string;
  parentDeadline: string;
  teacherDeadline: string;
  dailyEnabled: boolean;
  dailyStartTime: string;
  dailyEndTime: string;
  dailyStartDate: string;
  dailyEndDate: string;
  skippedDates: string[];
  weeklyEnabled: boolean;
  weeklyStartDay: number;
  weeklyEndDay: number;
  weeklyStartDate: string;
  weeklyEndDate: string;
  skippedWeeks: string[];
  termEnabled: boolean;
  portalMode: "immediate" | "scheduled" | "hidden";
  visibleFrom: string;
  visibleUntil: string;
  resultMode: "manual" | "scheduled" | "auto_after_deadline";
  resultScheduledAt: string;
  updatedAt: string;
}

const WEEKDAYS = [
  { val: 0, label: "ഞായർ" },
  { val: 1, label: "തിങ്കൾ" },
  { val: 2, label: "ചൊവ്വ" },
  { val: 3, label: "ബുധൻ" },
  { val: 4, label: "വ്യാഴം" },
  { val: 5, label: "വെള്ളി" },
  { val: 6, label: "ശനി" },
];

function addDaysYmd(baseYmd: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(baseYmd);
  const dt = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

export default function TermWizardModal({
  isOpen,
  onClose,
  madrasaId,
  madrasaName,
  academicYear,
  availableClasses,
  students = [],
  existingCycles,
  initialCloneSource = null,
  initialEditDraft = null,
  defaultPinSource = "dob",
  onCreateCycle,
  themeDark = false,
}: TermWizardModalProps) {
  const draftStorageKey = `madrasa_tarbiyah_builder_draft_${madrasaId || "default"}`;
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const plus90Str = useMemo(() => addDaysYmd(todayStr, 90), [todayStr]);

  const seedSource = initialEditDraft || initialCloneSource;

  const initialDraft = useMemo<BuilderDraftPayload | null>(() => {
    if (seedSource || typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as BuilderDraftPayload;
      if (parsed && typeof parsed === "object") return parsed;
    } catch {}
    return null;
  }, [draftStorageKey, seedSource]);

  // Section 1: Name & Classes
  const [title, setTitle] = useState<string>(() => {
    if (initialEditDraft) return initialEditDraft.title || "";
    if (initialCloneSource) return `${initialCloneSource.title} (പകർപ്പ്)`;
    return initialDraft?.title || "";
  });
  const [allClassesMode, setAllClassesMode] = useState<boolean>(() => {
    if (seedSource) {
      return !seedSource.applicableClasses || seedSource.applicableClasses === "ALL";
    }
    return initialDraft ? initialDraft.allClassesMode : true;
  });
  const [selectedClasses, setSelectedClasses] = useState<string[]>(() => {
    if (seedSource && Array.isArray(seedSource.applicableClasses)) {
      return seedSource.applicableClasses.map((c) => normalizeTarbiyahClassName(c));
    }
    return initialDraft?.selectedClasses || [];
  });

  // Section 2: Direct Question Creator + Pinned Questions
  const [questions, setQuestions] = useState<TarbiyahQuestion[]>(() => {
    if (seedSource?.questions) return cloneTarbiyahQuestions(seedSource.questions);
    if (initialDraft?.questions) return cloneTarbiyahQuestions(initialDraft.questions);
    return [];
  });

  // Inline Question Creator state
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [qTitleMl, setQTitleMl] = useState("");
  const [qDescMl, setQDescMl] = useState("");
  const [qTarget, setQTarget] = useState<TarbiyahQuestionTarget>("parent");
  const [qCadence, setQCadence] = useState<TarbiyahQuestionCadence>("daily");
  const [qCategory, setQCategory] = useState<"worship" | "habits" | "discipline" | "academics">("worship");
  const [qAnswerType, setQAnswerType] = useState<TarbiyahAnswerType>("stars");
  const [qMaxPoints, setQMaxPoints] = useState(5);
  const [qStarCount, setQStarCount] = useState(5);
  const [qPointsPerStar, setQPointsPerStar] = useState(1);
  const [qOptions, setQOptions] = useState<TarbiyahMcqOption[]>([]);
  const [qBonusEnabled, setQBonusEnabled] = useState(false);
  const [qBonusLabelMl, setQBonusLabelMl] = useState("");
  const [qBonusPoints, setQBonusPoints] = useState(2);
  const [qPinned, setQPinned] = useState(false);

  // Section 3: Program Duration, Category Schedules, Skips & Visibility/Publishing
  const [startDate, setStartDate] = useState<string>(
    seedSource?.startDate || initialDraft?.startDate || todayStr
  );
  const [endDate, setEndDate] = useState<string>(
    seedSource?.endDate || initialDraft?.endDate || plus90Str
  );
  const [parentDeadline, setParentDeadline] = useState<string>(
    seedSource?.parentDeadline || initialDraft?.parentDeadline || plus90Str
  );
  const [teacherDeadline, setTeacherDeadline] = useState<string>(
    seedSource?.teacherDeadline || initialDraft?.teacherDeadline || plus90Str
  );

  // Daily Category Schedule
  const [dailyEnabled, setDailyEnabled] = useState<boolean>(
    seedSource?.cadenceSchedules?.daily?.enabled ?? initialDraft?.dailyEnabled ?? true
  );
  const [dailyStartTime, setDailyStartTime] = useState<string>(
    seedSource?.cadenceSchedules?.daily?.dailyStartTime || initialDraft?.dailyStartTime || ""
  );
  const [dailyEndTime, setDailyEndTime] = useState<string>(
    seedSource?.cadenceSchedules?.daily?.dailyEndTime || initialDraft?.dailyEndTime || ""
  );
  const [dailyStartDate, setDailyStartDate] = useState<string>(
    seedSource?.cadenceSchedules?.daily?.startDate || initialDraft?.dailyStartDate || ""
  );
  const [dailyEndDate, setDailyEndDate] = useState<string>(
    seedSource?.cadenceSchedules?.daily?.endDate || initialDraft?.dailyEndDate || ""
  );
  const [skippedDates, setSkippedDates] = useState<string[]>(
    seedSource?.cadenceSchedules?.daily?.skippedDates || initialDraft?.skippedDates || []
  );
  const [skipDateInput, setSkipDateInput] = useState<string>("");

  // Weekly Category Schedule
  const [weeklyEnabled, setWeeklyEnabled] = useState<boolean>(
    seedSource?.cadenceSchedules?.weekly?.enabled ?? initialDraft?.weeklyEnabled ?? true
  );
  const [weeklyStartDay, setWeeklyStartDay] = useState<number>(
    seedSource?.cadenceSchedules?.weekly?.weeklyStartDay ?? initialDraft?.weeklyStartDay ?? 4
  );
  const [weeklyEndDay, setWeeklyEndDay] = useState<number>(
    seedSource?.cadenceSchedules?.weekly?.weeklyEndDay ?? initialDraft?.weeklyEndDay ?? 5
  );
  const [weeklyStartDate, setWeeklyStartDate] = useState<string>(
    seedSource?.cadenceSchedules?.weekly?.startDate || initialDraft?.weeklyStartDate || ""
  );
  const [weeklyEndDate, setWeeklyEndDate] = useState<string>(
    seedSource?.cadenceSchedules?.weekly?.endDate || initialDraft?.weeklyEndDate || ""
  );
  const [skippedWeeks, setSkippedWeeks] = useState<string[]>(
    seedSource?.cadenceSchedules?.weekly?.skippedWeeks || initialDraft?.skippedWeeks || []
  );

  // Term Category Toggle
  const [termEnabled, setTermEnabled] = useState<boolean>(
    seedSource?.cadenceSchedules?.term?.enabled ?? initialDraft?.termEnabled ?? true
  );

  // Portal Visibility & Result Publishing
  const [portalMode, setPortalMode] = useState<"immediate" | "scheduled" | "hidden">(
    seedSource?.portalVisibility?.mode || initialDraft?.portalMode || "immediate"
  );
  const [visibleFrom, setVisibleFrom] = useState<string>(
    seedSource?.portalVisibility?.visibleFrom || initialDraft?.visibleFrom || ""
  );
  const [visibleUntil, setVisibleUntil] = useState<string>(
    seedSource?.portalVisibility?.visibleUntil || initialDraft?.visibleUntil || ""
  );
  const [resultMode, setResultMode] = useState<"manual" | "scheduled" | "auto_after_deadline">(
    seedSource?.resultPublishConfig?.mode || initialDraft?.resultMode || "manual"
  );
  const [resultScheduledAt, setResultScheduledAt] = useState<string>(
    seedSource?.resultPublishConfig?.scheduledAt || initialDraft?.resultScheduledAt || ""
  );

  const [autoSavedLabel, setAutoSavedLabel] = useState<string>(
    initialDraft ? "മുൻപ് നിർത്തിയ ഡ്രാഫ്റ്റ് പുനഃസ്ഥാപിച്ചു" : ""
  );
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  const classes1To12 = useMemo(
    () => buildDefaultClasses1To12(availableClasses),
    [availableClasses]
  );

  const eligibleStudentsCount = useMemo(() => {
    const active = students.filter((s) => s && s.isActive !== false);
    if (allClassesMode || selectedClasses.length === 0) return active.length;
    const set = new Set(selectedClasses.map((c) => normalizeTarbiyahClassName(c)));
    return active.filter((s) => set.has(normalizeTarbiyahClassName(s.classLevel))).length;
  }, [students, allClassesMode, selectedClasses]);

  const programWeeks = useMemo(
    () => enumerateProgramWeeks(weeklyStartDate || startDate, weeklyEndDate || endDate),
    [weeklyStartDate, startDate, weeklyEndDate, endDate]
  );

  // Auto-save builder progress silently when editing fresh
  useEffect(() => {
    if (!isOpen || seedSource || typeof window === "undefined") return;
    const payload: BuilderDraftPayload = {
      title,
      allClassesMode,
      selectedClasses,
      questions,
      startDate,
      endDate,
      parentDeadline,
      teacherDeadline,
      dailyEnabled,
      dailyStartTime,
      dailyEndTime,
      dailyStartDate,
      dailyEndDate,
      skippedDates,
      weeklyEnabled,
      weeklyStartDay,
      weeklyEndDay,
      weeklyStartDate,
      weeklyEndDate,
      skippedWeeks,
      termEnabled,
      portalMode,
      visibleFrom,
      visibleUntil,
      resultMode,
      resultScheduledAt,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(payload));
      setAutoSavedLabel("ഡ്രാഫ്റ്റ് സ്വയം സേവ് ആയി");
    } catch {}
  }, [
    isOpen,
    seedSource,
    draftStorageKey,
    title,
    allClassesMode,
    selectedClasses,
    questions,
    startDate,
    endDate,
    parentDeadline,
    teacherDeadline,
    dailyEnabled,
    dailyStartTime,
    dailyEndTime,
    dailyStartDate,
    dailyEndDate,
    skippedDates,
    weeklyEnabled,
    weeklyStartDay,
    weeklyEndDay,
    weeklyStartDate,
    weeklyEndDate,
    skippedWeeks,
    termEnabled,
    portalMode,
    visibleFrom,
    visibleUntil,
    resultMode,
    resultScheduledAt,
  ]);

  if (!isOpen) return null;

  const clearLocalDraft = () => {
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {}
  };

  const handleResetFresh = () => {
    clearLocalDraft();
    setTitle("");
    setAllClassesMode(true);
    setSelectedClasses([]);
    setQuestions([]);
    setStartDate(todayStr);
    setEndDate(plus90Str);
    setParentDeadline(plus90Str);
    setTeacherDeadline(plus90Str);
    setSkippedDates([]);
    setSkippedWeeks([]);
    setAutoSavedLabel("പുതിയ ഫോം തുടങ്ങി");
  };

  const toggleClass = (cls: string) => {
    setSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((x) => x !== cls) : [...prev, cls]
    );
  };

  const applyDurationPreset = (days: number) => {
    const base = (startDate || todayStr).split("T")[0];
    const nextEnd = addDaysYmd(base, days);
    setEndDate(nextEnd);
    setParentDeadline(nextEnd);
    setTeacherDeadline(nextEnd);
  };

  const resetQuestionCreator = () => {
    setEditingQId(null);
    setQTitleMl("");
    setQDescMl("");
    setQTarget("parent");
    setQCadence("daily");
    setQCategory("worship");
    setQAnswerType("stars");
    setQMaxPoints(5);
    setQStarCount(5);
    setQPointsPerStar(1);
    setQOptions([]);
    setQBonusEnabled(false);
    setQBonusLabelMl("");
    setQBonusPoints(2);
    setQPinned(false);
  };

  const handleQTypeChange = (nextType: TarbiyahAnswerType) => {
    setQAnswerType(nextType);
    const defs = createQuestionDefaultsForType(nextType);
    if (defs.cadence) setQCadence(defs.cadence);
    if (defs.maxPoints !== undefined) setQMaxPoints(defs.maxPoints);
    if (defs.starCount !== undefined) setQStarCount(defs.starCount);
    if (defs.pointsPerStar !== undefined) setQPointsPerStar(defs.pointsPerStar);
    setQOptions(defs.options ? defs.options.map((o) => ({ ...o })) : []);
  };

  const handleAddOrUpdateQuestion = () => {
    if (!qTitleMl.trim()) {
      setValidationMsg("ചോദ്യത്തിന്റെ പേര് നൽകുക.");
      return;
    }
    setValidationMsg(null);
    const computedMax =
      qAnswerType === "stars"
        ? qStarCount * qPointsPerStar
        : qOptions.length > 0 &&
            (qAnswerType === "namaz_options" ||
              qAnswerType === "mcq_points" ||
              qAnswerType === "grade_pills" ||
              qAnswerType === "yes_no")
          ? Math.max(...qOptions.map((o) => Number(o.points) || 0), 1)
          : Math.max(1, Number(qMaxPoints) || 5);

    const nextQ: TarbiyahQuestion = {
      id: editingQId || `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: qTitleMl.trim(),
      titleMl: qTitleMl.trim(),
      descriptionMl: qDescMl.trim() || undefined,
      target: qTarget,
      cadence: qCadence,
      category: qCategory,
      answerType: qAnswerType,
      maxPoints: computedMax,
      pinned: qPinned,
      ...(qAnswerType === "stars" ? { starCount: qStarCount, pointsPerStar: qPointsPerStar } : {}),
      ...(qOptions.length > 0 ? { options: qOptions } : {}),
      ...(qBonusEnabled && qBonusPoints > 0
        ? {
            bonusConfig: {
              enabled: true,
              labelMl: qBonusLabelMl.trim() || "ബോണസ് പ്രവർത്തനം",
              points: Math.max(1, Number(qBonusPoints) || 2),
            },
          }
        : {}),
      order: editingQId
        ? questions.find((x) => x.id === editingQId)?.order || questions.length + 1
        : questions.length + 1,
      enabled: true,
    };

    setQuestions((prev) => {
      const updated = editingQId
        ? prev.map((x) => (x.id === editingQId ? nextQ : x))
        : [...prev, nextQ];
      return updated.map((q, i) => ({ ...q, order: i + 1 }));
    });
    resetQuestionCreator();
  };

  const editQuestion = (q: TarbiyahQuestion) => {
    setEditingQId(q.id);
    setQTitleMl(q.titleMl || "");
    setQDescMl(q.descriptionMl || "");
    setQTarget(q.target);
    setQCadence(q.cadence || (q.answerType === "namaz_options" ? "daily" : "term"));
    setQCategory(q.category || "worship");
    setQAnswerType(q.answerType);
    setQMaxPoints(q.maxPoints || 5);
    setQStarCount(q.starCount || 5);
    setQPointsPerStar(q.pointsPerStar || 1);
    setQOptions(q.options ? q.options.map((o) => ({ ...o })) : []);
    setQBonusEnabled(Boolean(q.bonusConfig?.enabled));
    setQBonusLabelMl(q.bonusConfig?.labelMl || "");
    setQBonusPoints(q.bonusConfig?.points || 2);
    setQPinned(Boolean(q.pinned));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    setQuestions((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((q, i) => ({ ...q, order: i + 1 }));
    });
  };

  const addSkippedDate = () => {
    const clean = skipDateInput.trim();
    if (!clean || skippedDates.includes(clean)) return;
    setSkippedDates((prev) => [...prev, clean].sort());
    setSkipDateInput("");
  };

  const toggleSkippedWeek = (weekKey: string) => {
    setSkippedWeeks((prev) =>
      prev.includes(weekKey) ? prev.filter((w) => w !== weekKey) : [...prev, weekKey]
    );
  };

  const buildCycleObject = (asDraft: boolean): TarbiyahCycle | null => {
    const cleanTitle = title.trim();
    if (!asDraft && !cleanTitle) {
      setValidationMsg("പ്രോഗ്രാമിന്റെ പേര് നൽകുക.");
      return null;
    }
    if (!asDraft && questions.filter((q) => q.enabled !== false).length === 0) {
      setValidationMsg("ചുരുങ്ങിയത് ഒരു ചോദ്യമെങ്കിലും നിർമ്മിക്കുക.");
      return null;
    }
    setValidationMsg(null);

    const applicable: string[] | "ALL" =
      allClassesMode || selectedClasses.length === 0 ? "ALL" : selectedClasses;

    const finalQuestions =
      questions.length > 0 ? questions : asDraft ? [] : cloneTarbiyahQuestions(DEFAULT_TARBIYAH_QUESTIONS);

    const created = createBlankTarbiyahCycle({
      madrasaId,
      madrasaName,
      academicYear,
      title: cleanTitle || "ഡ്രാഫ്റ്റ് തർബിയ്യത്ത്",
      frequency: "term_based",
      startDate,
      endDate,
      teacherStartDate: startDate,
      parentStartDate: startDate,
      teacherDeadline: teacherDeadline || endDate,
      parentDeadline: parentDeadline || endDate,
      applicableClasses: applicable,
      portalVisibilityMode: portalMode,
      visibleFrom: portalMode === "scheduled" ? visibleFrom || undefined : undefined,
      visibleUntil: portalMode === "scheduled" ? visibleUntil || undefined : undefined,
      parentPinSource: initialEditDraft?.parentPinSource || defaultPinSource,
      parentSecurityEnabled: (initialEditDraft?.parentPinSource || defaultPinSource) !== "open_access",
      questions: [],
      sortOrder: existingCycles.length + 1,
      status: asDraft
        ? "draft"
        : portalMode === "scheduled" && visibleFrom
          ? "scheduled"
          : "active",
    });

    if (initialEditDraft) {
      created.id = initialEditDraft.id;
      created.records = initialEditDraft.records || {};
      created.publishHistory = initialEditDraft.publishHistory || [];
      created.classParentOverrides = initialEditDraft.classParentOverrides || {};
      created.unlockedParentStudentIds = initialEditDraft.unlockedParentStudentIds || {};
    }

    created.questions = cloneTarbiyahQuestions(finalQuestions);
    created.cadenceSchedules = {
      daily: {
        enabled: dailyEnabled,
        ...(dailyStartTime ? { dailyStartTime } : {}),
        ...(dailyEndTime ? { dailyEndTime } : {}),
        ...(dailyStartDate ? { startDate: dailyStartDate } : {}),
        ...(dailyEndDate ? { endDate: dailyEndDate } : {}),
        ...(skippedDates.length > 0 ? { skippedDates } : {}),
      },
      weekly: {
        enabled: weeklyEnabled,
        weeklyStartDay,
        weeklyEndDay,
        ...(weeklyStartDate ? { startDate: weeklyStartDate } : {}),
        ...(weeklyEndDate ? { endDate: weeklyEndDate } : {}),
        ...(skippedWeeks.length > 0 ? { skippedWeeks } : {}),
      },
      term: {
        enabled: termEnabled,
        startDate,
        endDate: parentDeadline || endDate,
      },
    };
    if (dailyStartTime && dailyEndTime) {
      created.dailyTimeWindow = { enabled: true, startTime: dailyStartTime, endTime: dailyEndTime };
    }
    created.resultPublishConfig = {
      ...(created.resultPublishConfig || {}),
      mode: resultMode,
      ...(resultMode === "scheduled" && resultScheduledAt ? { scheduledAt: resultScheduledAt } : {}),
    };

    return created;
  };

  const handleSaveAsDraftCycle = () => {
    const obj = buildCycleObject(true);
    if (!obj) return;
    clearLocalDraft();
    onCreateCycle(obj, { openWorkspace: false, replaceId: initialEditDraft?.id });
    onClose();
  };

  const handlePublishAndOpen = () => {
    const obj = buildCycleObject(false);
    if (!obj) return;
    clearLocalDraft();
    onCreateCycle(obj, { openWorkspace: true, replaceId: initialEditDraft?.id });
    onClose();
  };

  const modalBg = themeDark
    ? "bg-slate-900 border-slate-800 text-white"
    : "bg-white border-slate-200 text-slate-900";
  const sectionBg = themeDark
    ? "bg-slate-950/60 border-slate-800"
    : "bg-slate-50/80 border-slate-200";
  const inputCls = themeDark
    ? "bg-slate-950 border-slate-800 text-white focus:border-teal-500"
    : "bg-white border-slate-200 text-slate-900 focus:border-teal-600";

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className={`w-full sm:max-w-3xl max-h-[94vh] rounded-t-3xl sm:rounded-3xl border flex flex-col overflow-hidden ${modalBg}`}>
        {/* Compact Sticky Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-black flex items-center gap-2 truncate">
              <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
              <span>
                {initialEditDraft
                  ? "ഡ്രാഫ്റ്റ് തർബിയ്യത്ത് തുടരുക"
                  : initialCloneSource
                    ? "തർബിയ്യത്ത് ഡ്യൂപ്ലിക്കേറ്റ് ചെയ്യുക"
                    : "പുതിയ തർബിയ്യത്ത് നിർമ്മിക്കുക"}
              </span>
            </h3>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2 tabular-nums">
              <span>{autoSavedLabel || "പേരും ചോദ്യങ്ങളും സമയക്രമവും താഴെ നൽകുക"}</span>
              {!seedSource && (title || questions.length > 0) && (
                <button
                  type="button"
                  onClick={handleResetFresh}
                  className="text-rose-600 dark:text-rose-400 font-bold underline cursor-pointer"
                >
                  പുതിയത് തുടങ്ങുക
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="അടയ്ക്കുക"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single Scrolling Progressive Page */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* SECTION 01: പേരും ക്ലാസുകളും */}
          <section className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${sectionBg}`}>
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm sm:text-base font-black">
                01 · പ്രോഗ്രാം പേരും ക്ലാസുകളും
              </h4>
              <span className="text-xs font-mono text-teal-600 dark:text-teal-400 font-bold tabular-nums">
                {allClassesMode
                  ? `ക്ലാസ് 1–12 (${eligibleStudentsCount} കുട്ടികൾ)`
                  : `${selectedClasses.length} ക്ലാസ് · ${eligibleStudentsCount} കുട്ടികൾ`}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold">തർബിയ്യത്ത് പ്രോഗ്രാമിന്റെ പേര് *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ഉദാ: 3 മാസ തർബിയ്യത്ത് പ്രോഗ്രാം (ടേം 1)"
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-bold outline-none ${inputCls}`}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold">ഏതൊക്കെ ക്ലാസ്സുകൾക്കാണ് ബാധകം? (Class 1–12)</label>
                <button
                  type="button"
                  onClick={() => setAllClassesMode(!allClassesMode)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition ${
                    allClassesMode
                      ? "bg-teal-600 text-white border-teal-500"
                      : themeDark
                        ? "border-slate-700 text-slate-200 bg-slate-900"
                        : "border-slate-300 text-slate-700 bg-white"
                  }`}
                >
                  {allClassesMode ? "✓ എല്ലാ ക്ലാസുകളും (1–12)" : "തിരഞ്ഞെടുത്ത ക്ലാസുകൾ മാത്രം"}
                </button>
              </div>

              {!allClassesMode && (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {classes1To12.map((cls) => {
                    const active = selectedClasses.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => toggleClass(cls)}
                        className={`min-h-[44px] px-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          active
                            ? "bg-teal-600 text-white border-teal-500"
                            : inputCls
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {allClassesMode
                  ? `എല്ലാ ക്ലാസുകളിലെയും (${classes1To12.length} ക്ലാസുകൾ) ${eligibleStudentsCount} സജീവ കുട്ടികൾക്ക് ഈ പ്രോഗ്രാം ലഭിക്കും.`
                  : selectedClasses.length > 0
                    ? `തിരഞ്ഞെടുത്തത്: ${selectedClasses.join(", ")} · ${eligibleStudentsCount} കുട്ടികൾക്ക് പോർട്ടലിലും ഉസ്താദ് ലിസ്റ്റിലും ലഭ്യമാകും.`
                    : "കുറഞ്ഞത് ഒരു ക്ലാസ് തിരഞ്ഞെടുക്കുക അല്ലെങ്കിൽ 'എല്ലാ ക്ലാസുകളും' ഓൺ ആക്കുക."}
              </p>
            </div>
          </section>

          {/* SECTION 02: ചോദ്യങ്ങൾ നിർമ്മിക്കുക */}
          <section className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${sectionBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-black">
                  02 · ചോദ്യങ്ങൾ നിർമ്മിക്കുക ({questions.filter((q) => q.enabled !== false).length})
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  പ്രധാനപ്പെട്ട ചോദ്യങ്ങൾ പിൻ (Pin) ചെയ്താൽ പോർട്ടലിൽ ഏറ്റവും മുകളിൽ കാണിക്കും.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {questions.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setQuestions(cloneTarbiyahQuestions(DEFAULT_TARBIYAH_QUESTIONS))}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${inputCls}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-teal-600" />
                    <span>സ്റ്റാൻഡേർഡ് മാതൃക ചേർക്കുക</span>
                  </button>
                )}
              </div>
            </div>

            {/* Direct Question Creator Form */}
            <div className={`p-4 rounded-2xl border space-y-3 ${themeDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-teal-700 dark:text-teal-400">
                  {editingQId ? "ചോദ്യം തിരുത്തുക" : "+ പുതിയ ചോദ്യം നിർമ്മിക്കുക"}
                </span>
                <button
                  type="button"
                  onClick={() => setQPinned((p) => !p)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    qPinned
                      ? "bg-amber-500 text-white border-amber-400"
                      : inputCls
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{qPinned ? "പിൻ ചെയ്തു" : "പിൻ ചെയ്യുക"}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">ചോദ്യം (മലയാളത്തിൽ) *</label>
                  <input
                    type="text"
                    value={qTitleMl}
                    onChange={(e) => setQTitleMl(e.target.value)}
                    placeholder="ഉദാ: 5 വക്ത് നിസ്കാരം / നഖം മുറിക്കൽ"
                    className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-bold outline-none ${inputCls}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">ചെറിയ വിവരണം (ഓപ്ഷണൽ)</label>
                  <input
                    type="text"
                    value={qDescMl}
                    onChange={(e) => setQDescMl(e.target.value)}
                    placeholder="രക്ഷിതാവിനോ ഉസ്താദിനോ ഉള്ള നിർദ്ദേശം"
                    className={`w-full min-h-[44px] px-3 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">ആർക്കാണ്?</label>
                  <select
                    value={qTarget}
                    onChange={(e) => setQTarget(e.target.value as TarbiyahQuestionTarget)}
                    className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                  >
                    <option value="parent">രക്ഷിതാവ്</option>
                    <option value="teacher">ഉസ്താദ്</option>
                    <option value="both">ഇരുവരും</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">സമയ വിഭാഗം</label>
                  <select
                    value={qCadence}
                    onChange={(e) => setQCadence(e.target.value as TarbiyahQuestionCadence)}
                    className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                  >
                    <option value="daily">Daily (പ്രതിദിനം)</option>
                    <option value="weekly">Weekly (ആഴ്ചയിൽ)</option>
                    <option value="term">Term (ടേം ഒരിക്കൽ)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">വിഭാഗം</label>
                  <select
                    value={qCategory}
                    onChange={(e) => setQCategory(e.target.value as "worship" | "habits" | "discipline" | "academics")}
                    className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                  >
                    <option value="worship">ഇബാദത്ത്</option>
                    <option value="habits">ശീലങ്ങൾ</option>
                    <option value="discipline">അച്ചടക്കം</option>
                    <option value="academics">പഠനം</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">ഉത്തര രീതി</label>
                  <select
                    value={qAnswerType}
                    onChange={(e) => handleQTypeChange(e.target.value as TarbiyahAnswerType)}
                    className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                  >
                    <option value="stars">നക്ഷത്രങ്ങൾ (Stars)</option>
                    <option value="namaz_options">നിസ്കാര ഓപ്ഷനുകൾ</option>
                    <option value="yes_no">ഉണ്ട് / ഭാഗികം / ഇല്ല</option>
                    <option value="mcq_points">ഓപ്ഷനുകൾ (MCQ)</option>
                    <option value="grade_pills">ഗ്രേഡുകൾ (A+ to D)</option>
                    <option value="slider">സ്ലൈഡർ</option>
                    <option value="numeric">നമ്പർ</option>
                  </select>
                </div>
              </div>

              {qAnswerType === "stars" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold">എത്ര നക്ഷത്രം (1–10)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={qStarCount}
                      onChange={(e) => setQStarCount(Math.min(10, Math.max(1, Number(e.target.value) || 5)))}
                      className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold">1 നക്ഷത്രത്തിന് പോയിന്റ്</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={qPointsPerStar}
                      onChange={(e) => setQPointsPerStar(Math.max(1, Number(e.target.value) || 1))}
                      className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
                    />
                  </div>
                </div>
              )}

              {(qAnswerType === "slider" || qAnswerType === "numeric") && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold">പരമാവധി പോയിന്റ്</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={qMaxPoints}
                    onChange={(e) => setQMaxPoints(Math.max(1, Number(e.target.value) || 10))}
                    className={`w-40 min-h-[44px] px-3 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
                  />
                </div>
              )}

              {qOptions.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold">ഓപ്ഷനുകൾ & പോയിന്റ്</label>
                    <button
                      type="button"
                      onClick={() =>
                        setQOptions((prev) => [
                          ...prev,
                          { label: `opt_${prev.length + 1}`, labelMl: "പുതിയ ഓപ്ഷൻ", points: 5 },
                        ])
                      }
                      className="text-xs font-bold text-teal-600 cursor-pointer"
                    >
                      + ഓപ്ഷൻ
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {qOptions.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt.labelMl}
                          onChange={(e) =>
                            setQOptions((prev) =>
                              prev.map((o, i) => (i === oIdx ? { ...o, labelMl: e.target.value } : o))
                            )
                          }
                          className={`flex-1 min-h-[40px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
                        />
                        <input
                          type="number"
                          min={0}
                          max={200}
                          value={opt.points}
                          onChange={(e) =>
                            setQOptions((prev) =>
                              prev.map((o, i) => (i === oIdx ? { ...o, points: Number(e.target.value) || 0 } : o))
                            )
                          }
                          className={`w-20 min-h-[40px] px-2 rounded-xl border text-xs font-mono font-bold text-center ${inputCls}`}
                        />
                        {qOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setQOptions((prev) => prev.filter((_, i) => i !== oIdx))}
                            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-rose-500 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qBonusEnabled}
                    onChange={(e) => setQBonusEnabled(e.target.checked)}
                    className="w-4 h-4 accent-teal-600"
                  />
                  <span>ബോണസ് പോയിന്റ് ചേർക്കുക</span>
                </label>

                <div className="flex items-center gap-2">
                  {editingQId && (
                    <button
                      type="button"
                      onClick={resetQuestionCreator}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      റദ്ദാക്കുക
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddOrUpdateQuestion}
                    className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{editingQId ? "ചോദ്യം അപ്ഡേറ്റ് ചെയ്യുക" : "ചോദ്യം ലിസ്റ്റിലേക്ക് ചേർക്കുക"}</span>
                  </button>
                </div>
              </div>

              {qBonusEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={qBonusLabelMl}
                    onChange={(e) => setQBonusLabelMl(e.target.value)}
                    placeholder="ബോണസ് പേര് (ഉദാ: തഹിയ്യത്തുൽ മസ്ജിദ്)"
                    className={`sm:col-span-2 min-h-[40px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
                  />
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={qBonusPoints}
                    onChange={(e) => setQBonusPoints(Math.max(1, Number(e.target.value) || 2))}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
                  />
                </div>
              )}
            </div>

            {/* Created Questions List */}
            {questions.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">
                മുകളിലെ ഫോം വഴി നിങ്ങളുടെ സ്വന്തം ചോദ്യങ്ങൾ നിർമ്മിക്കുകയോ സ്റ്റാൻഡേർഡ് മാതൃക ചേർക്കുകയോ ചെയ്യുക.
              </div>
            ) : (
              <div className="space-y-2">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      themeDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {q.pinned && <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        <span className="text-xs sm:text-sm font-extrabold truncate">
                          {idx + 1}. {q.titleMl}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {q.target === "parent" ? "രക്ഷിതാവ്" : q.target === "teacher" ? "ഉസ്താദ്" : "ഇരുവരും"} ·{" "}
                        {getCadenceShortMl(q.cadence || "term")} · {q.maxPoints} pt
                        {q.bonusConfig?.enabled ? ` (+${q.bonusConfig.points} ബോണസ്)` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id ? { ...item, pinned: !item.pinned } : item
                            )
                          )
                        }
                        title={q.pinned ? "പിൻ ഒഴിവാക്കുക" : "മുകളിൽ പിൻ ചെയ്യുക"}
                        className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center cursor-pointer ${
                          q.pinned
                            ? "bg-amber-500 text-white border-amber-400"
                            : "border-slate-200 dark:border-slate-700 text-slate-500"
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => editQuestion(q)}
                        className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        തിരുത്തുക
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveQuestion(idx, -1)}
                        className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === questions.length - 1}
                        onClick={() => moveQuestion(idx, 1)}
                        className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) =>
                            prev.filter((item) => item.id !== q.id).map((item, i) => ({ ...item, order: i + 1 }))
                          )
                        }
                        className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-rose-500 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 03: പ്രോഗ്രാം കാലയളവും വിഭാഗം തിരിച്ചുള്ള സമയക്രമവും */}
          <section className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${sectionBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-black">
                  03 · പ്രോഗ്രാം കാലയളവും വിഭാഗം തിരിച്ചുള്ള സമയക്രമവും
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Daily / Weekly ചോദ്യങ്ങളുടെ സമയം, അവധി ദിവസങ്ങൾ, ഒഴിവാക്കേണ്ട ആഴ്ചകൾ എന്നിവ ഇവിടെ ഒരുമിച്ച് ക്രമീകരിക്കാം.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { label: "1 മാസം", days: 30 },
                  { label: "3 മാസം", days: 90 },
                  { label: "6 മാസം", days: 180 },
                ].map((preset) => (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => applyDurationPreset(preset.days)}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${inputCls}`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DateTimeDeadlineInput
                label="പ്രോഗ്രാം ആരംഭ തീയതി"
                value={startDate}
                onChange={setStartDate}
                defaultTime="00:00"
                isDark={themeDark}
              />
              <DateTimeDeadlineInput
                label="പ്രോഗ്രാം അവസാന തീയതി"
                value={endDate}
                onChange={(v) => {
                  setEndDate(v);
                  setParentDeadline(v);
                  setTeacherDeadline(v);
                }}
                defaultTime="23:59"
                isDark={themeDark}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DateTimeDeadlineInput
                label="രക്ഷിതാക്കളുടെ അവസാന സമയം"
                value={parentDeadline}
                onChange={setParentDeadline}
                defaultTime="23:59"
                isDark={themeDark}
              />
              <DateTimeDeadlineInput
                label="ഉസ്താദുമാരുടെ അവസാന സമയം"
                value={teacherDeadline}
                onChange={setTeacherDeadline}
                defaultTime="23:59"
                isDark={themeDark}
              />
            </div>

            {/* Daily Category Schedule & Holiday Skip */}
            <div className={`p-3.5 rounded-2xl border space-y-3 ${themeDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">Daily (പ്രതിദിന ചോദ്യങ്ങൾ · സമയവും അവധിയും)</span>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dailyEnabled}
                    onChange={(e) => setDailyEnabled(e.target.checked)}
                    className="w-4 h-4 accent-teal-600"
                  />
                  <span>സജീവം</span>
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-bold mb-1">ദിവസം തുടക്കം</label>
                  <input
                    type="time"
                    value={dailyStartTime}
                    onChange={(e) => setDailyStartTime(e.target.value)}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">ദിവസം അവസാനം</label>
                  <input
                    type="time"
                    value={dailyEndTime}
                    onChange={(e) => setDailyEndTime(e.target.value)}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-mono font-bold ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">ആരംഭ തീയതി</label>
                  <input
                    type="date"
                    value={dailyStartDate.split("T")[0]}
                    onChange={(e) => setDailyStartDate(e.target.value)}
                    className={`w-full min-h-[40px] px-2 rounded-xl border text-xs font-mono ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">അവസാന തീയതി</label>
                  <input
                    type="date"
                    value={dailyEndDate.split("T")[0]}
                    onChange={(e) => setDailyEndDate(e.target.value)}
                    className={`w-full min-h-[40px] px-2 rounded-xl border text-xs font-mono ${inputCls}`}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="block text-[11px] font-bold">അവധി / ഒഴിവാക്കേണ്ട ദിവസങ്ങൾ (Skipped Dates)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={skipDateInput}
                    onChange={(e) => setSkipDateInput(e.target.value)}
                    className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-mono ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={addSkippedDate}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CalendarOff className="w-3.5 h-3.5 text-amber-600" />
                    <span>അവധി ചേർക്കുക</span>
                  </button>
                </div>
                {skippedDates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {skippedDates.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSkippedDates((prev) => prev.filter((x) => x !== d))}
                        className="min-h-[34px] px-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-[11px] font-mono font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1 cursor-pointer"
                      >
                        <span>{formatPeriodKeyMl(d)}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Weekly Category Schedule & Week Skip Matrix */}
            <div className={`p-3.5 rounded-2xl border space-y-3 ${themeDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">Weekly (ആഴ്ചതോറുമുള്ള ചോദ്യങ്ങൾ · ആഴ്ച സ്കിപ്പ്)</span>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={weeklyEnabled}
                    onChange={(e) => setWeeklyEnabled(e.target.checked)}
                    className="w-4 h-4 accent-teal-600"
                  />
                  <span>സജീവം</span>
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-bold mb-1">തുടങ്ങുന്ന ദിവസം</label>
                  <select
                    value={weeklyStartDay}
                    onChange={(e) => setWeeklyStartDay(Number(e.target.value))}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d.val} value={d.val}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">അവസാനിക്കുന്ന ദിവസം</label>
                  <select
                    value={weeklyEndDay}
                    onChange={(e) => setWeeklyEndDay(Number(e.target.value))}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d.val} value={d.val}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">ആരംഭ തീയതി</label>
                  <input
                    type="date"
                    value={weeklyStartDate.split("T")[0]}
                    onChange={(e) => setWeeklyStartDate(e.target.value)}
                    className={`w-full min-h-[40px] px-2 rounded-xl border text-xs font-mono ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">അവസാന തീയതി</label>
                  <input
                    type="date"
                    value={weeklyEndDate.split("T")[0]}
                    onChange={(e) => setWeeklyEndDate(e.target.value)}
                    className={`w-full min-h-[40px] px-2 rounded-xl border text-xs font-mono ${inputCls}`}
                  />
                </div>
              </div>

              {programWeeks.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <label className="block text-[11px] font-bold">
                    ഒഴിവാക്കേണ്ട ആഴ്ചകൾ (ടാപ്പ് ചെയ്ത് Skip ചെയ്യാം · {programWeeks.length} ആഴ്ചകൾ)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {programWeeks.map((wk) => {
                      const isSkipped = skippedWeeks.includes(wk.weekKey);
                      return (
                        <button
                          key={wk.weekKey}
                          type="button"
                          onClick={() => toggleSkippedWeek(wk.weekKey)}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                            isSkipped
                              ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
                              : inputCls
                          }`}
                        >
                          <div className="text-[11px] font-black flex items-center justify-between gap-1">
                            <span>{wk.labelMl}</span>
                            <span>{isSkipped ? "Skip" : "✓"}</span>
                          </div>
                          <div className="text-[10px] opacity-75 truncate">{wk.rangeLabel}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Term Category + Portal Visibility + Result Publish Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold">പോർട്ടൽ ദൃശ്യത (Portal Visibility)</label>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termEnabled}
                      onChange={(e) => setTermEnabled(e.target.checked)}
                      className="w-3.5 h-3.5 accent-teal-600"
                    />
                    <span>Term ചോദ്യങ്ങൾ സജീവം</span>
                  </label>
                </div>
                <select
                  value={portalMode}
                  onChange={(e) => setPortalMode(e.target.value as "immediate" | "scheduled" | "hidden")}
                  className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
                >
                  <option value="immediate">ഉടൻ തുറക്കുക</option>
                  <option value="scheduled">നിശ്ചിത സമയത്ത് തുറക്കുക (Scheduled)</option>
                  <option value="hidden">താൽക്കാലികമായി മറയ്ക്കുക</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">ഫലം പ്രസിദ്ധീകരിക്കുന്ന രീതി</label>
                <select
                  value={resultMode}
                  onChange={(e) => setResultMode(e.target.value as "manual" | "scheduled" | "auto_after_deadline")}
                  className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
                >
                  <option value="manual">സദർ നേരിട്ട് പബ്ലിഷ് ചെയ്യുക (Manual)</option>
                  <option value="auto_after_deadline">സമയപരിധിക്ക് ശേഷം സ്വയം</option>
                  <option value="scheduled">നിശ്ചിത തീയതിയിൽ (Scheduled)</option>
                </select>
              </div>
            </div>

            {portalMode === "scheduled" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DateTimeDeadlineInput
                  label="പോർട്ടലിൽ ദൃശ്യമാകുന്നത് മുതൽ"
                  value={visibleFrom}
                  onChange={setVisibleFrom}
                  defaultTime="00:00"
                  isDark={themeDark}
                  allowClear
                />
                <DateTimeDeadlineInput
                  label="പോർട്ടലിൽ ദൃശ്യമാകുന്നത് വരെ"
                  value={visibleUntil}
                  onChange={setVisibleUntil}
                  defaultTime="23:59"
                  isDark={themeDark}
                  allowClear
                />
              </div>
            )}

            {resultMode === "scheduled" && (
              <DateTimeDeadlineInput
                label="ഫലം പബ്ലിഷ് ആകുന്ന സമയം"
                value={resultScheduledAt}
                onChange={setResultScheduledAt}
                defaultTime="10:00"
                isDark={themeDark}
                allowClear
              />
            )}
          </section>

          {validationMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
              {validationMsg}
            </div>
          )}
        </div>

        {/* Sticky Compact Action Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold cursor-pointer ${
              themeDark ? "border-slate-700 text-slate-300" : "border-slate-200 text-slate-700"
            }`}
          >
            റദ്ദാക്കുക
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAsDraftCycle}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                themeDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-300 text-slate-800 hover:bg-slate-50"
              }`}
            >
              <Save className="w-4 h-4" />
              <span>ഡ്രാഫ്റ്റായി സേവ് ചെയ്യുക</span>
            </button>
            <button
              type="button"
              onClick={handlePublishAndOpen}
              className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>പ്രസിദ്ധീകരിച്ച് തുറക്കുക</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
