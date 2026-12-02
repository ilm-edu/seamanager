import React from "react";
import { EnterprisePageHeader, EnterpriseStepFooter } from "./EnterpriseUI";
import {
  Building2,
  Plus,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Edit,
  Copy,
  Trash2,
  Check,
  CheckCircle2,
  ShieldCheck,
  Clock,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Zap,
  Users,
  X,
} from "lucide-react";
import { ExamHall, Student } from "../types";
import { ClassDivisionGroup } from "./Step1ProfileTab";
import { formatClassLabel, formatShiftLabel } from "../translations";

export interface Step3HallsTabProps {
  lang: "en" | "ml";
  halls: ExamHall[];
  setHalls: React.Dispatch<React.SetStateAction<ExamHall[]>>;
  students: Student[];
  expandedHallIds: string[];
  isHallExpanded: (hallId: string) => boolean;
  toggleHallExpanded: (hallId: string) => void;
  expandAllHalls: () => void;
  collapseAllHalls: () => void;
  onQuickAddHall: () => void;
  onOpenHallPlannerModal: () => void;
  hallValidationWarnings: { id: string; msg: string; type: "warning" | "info" }[];
  onUpdateHallBenches: (hallId: string, delta: number) => void;
  onAdjustZoneBenches: (
    hallId: string,
    gender: "boys" | "girls",
    delta: number
  ) => void;
  onAutoFitHallBenches: (
    hallId: string,
    bCount?: number,
    gCount?: number
  ) => void;
  onDuplicateHall: (hallId: string) => void;
  onDeleteHall: (id: string) => void;
  onFinishHallConfig: (hallId: string, fallbackName: string) => void;
  onSetHallAllCohorts: (hallId: string) => void;
  onToggleHallClass: (hallId: string, classLevel: string) => void;
  onToggleHallCohort: (hallId: string, cohortKey: string) => void;
  groupedClassDivisions: ClassDivisionGroup[];
  shiftsCount: 1 | 2 | 3;
  shiftsMode: "single" | "two" | "three";
  shift1Count: number;
  shift2Count: number;
  shift3Count: number;
  totalBenches: number;
  totalSeatsMin: number;
  totalSeatsMax: number;
  totalSeatsCapacity: number;
  hasAutoDynamicHalls: boolean;
  totalStudents: number;
  peakExamStudents: number;
  onShowToast: (
    message: string,
    type?: "success" | "info" | "warning" | "error",
    title?: string
  ) => void;
  onBackToStep2: () => void;
  onProceedToStep4: () => void;
}

export default function Step3HallsTab({
  lang,
  halls,
  setHalls,
  students,
  expandedHallIds,
  isHallExpanded,
  toggleHallExpanded,
  expandAllHalls,
  collapseAllHalls,
  onQuickAddHall,
  onOpenHallPlannerModal,
  hallValidationWarnings,
  onUpdateHallBenches,
  onAdjustZoneBenches,
  onAutoFitHallBenches,
  onDuplicateHall,
  onDeleteHall,
  onFinishHallConfig,
  onSetHallAllCohorts,
  onToggleHallClass,
  onToggleHallCohort,
  groupedClassDivisions,
  shiftsCount,
  shiftsMode,
  shift1Count,
  shift2Count,
  shift3Count,
  totalBenches,
  totalSeatsMin,
  totalSeatsMax,
  totalSeatsCapacity,
  hasAutoDynamicHalls,
  totalStudents,
  peakExamStudents,
  onShowToast,
  onBackToStep2,
  onProceedToStep4,
}: Step3HallsTabProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-5 pb-4">
      {/* CLEAN ENTERPRISE LIGHT HEADER */}
      <EnterprisePageHeader
        eyebrow={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 3 / 5 · പരീക്ഷാ ഹാളുകളും ബെഞ്ചുകളും"
            : "Step 3 of 5 · Exam Halls & Bench Layouts"
        }
        title={lang === "ml" ? "പരീക്ഷാ ഹാളുകൾ" : "Exam Halls Management"}
        icon={<Building2 className="w-5 h-5" />}
        meta={
          <>
            <span className="font-semibold text-slate-700">
              {halls.length} {lang === "ml" ? "ഹാളുകൾ" : "Halls"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {totalBenches} {lang === "ml" ? "ബെഞ്ചുകൾ" : "Benches"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-emerald-700">
              {hasAutoDynamicHalls
                ? `${totalSeatsMin}–${totalSeatsMax}`
                : totalSeatsCapacity}{" "}
              {lang === "ml" ? "സീറ്റുകൾ" : "Seats"}
            </span>
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={onQuickAddHall}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{lang === "ml" ? "പുതിയ ഹാൾ" : "Add Hall"}</span>
            </button>

            <button
              type="button"
              onClick={onOpenHallPlannerModal}
              className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <CalendarDays className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{lang === "ml" ? "ഹാൾ പ്ലാനർ" : "Hall Planner"}</span>
            </button>
          </>
        }
      />

      {/* SMART DIAGNOSTIC WARNINGS */}
      {hallValidationWarnings.length > 0 && (
        <section className="p-4 bg-amber-50 rounded-3xl border border-amber-200 space-y-2">
          <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {lang === "ml"
                ? "സ്മാർട്ട് ഹാൾ പരിശോധന മുന്നറിയിപ്പ്"
                : "Smart Hall Diagnostics"}
            </span>
          </div>
          <div className="space-y-1">
            {hallValidationWarnings.map((w) => (
              <p key={w.id} className="text-xs text-amber-900/90 leading-relaxed">
                {w.msg}
              </p>
            ))}
          </div>
        </section>
      )}

      {/* HALLS LIST OR EMPTY STATE */}
      {halls.length === 0 ? (
        <section className="text-center py-12 px-5 bg-white rounded-3xl border border-dashed border-slate-300 shadow-xs space-y-3">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            {lang === "ml"
              ? "ഹാളുകളൊന്നും ചേർത്തിട്ടില്ല"
              : "No Exam Halls Configured Yet"}
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            {lang === "ml"
              ? "'പുതിയ ഹാൾ' ബട്ടൺ ക്ലിക്ക് ചെയ്ത് പരീക്ഷാ ഹാളുകളും ബെഞ്ചുകളുടെ എണ്ണവും ചേർക്കുക."
              : "Tap 'Add Hall' to set up your exam rooms and bench capacities."}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onQuickAddHall}
              className="min-h-[46px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === "ml" ? "ആദ്യ ഹാൾ ചേർക്കുക" : "Add First Hall"}</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-3.5">
          {halls.map((hall, hIndex) => {
            const isExpanded = isHallExpanded(hall.id);
            const defaultHallName =
              lang === "ml" ? `ഹാൾ ${hIndex + 1}` : `Hall ${hIndex + 1}`;
            const displayName = hall.name.trim() || defaultHallName;
            const hasExplicitCapacity = Boolean(
              hall.benchCapacity && hall.benchCapacity > 0
            );
            const isReservedForCohorts = Boolean(
              hall.reservedClasses && hall.reservedClasses.length > 0
            );

            return (
              <div
                key={`${hall.id}-${hIndex}`}
                className={`bg-white rounded-3xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? "border-emerald-400 ring-2 ring-emerald-500/15 shadow-md"
                    : "border-slate-200 hover:border-slate-300 shadow-xs"
                }`}
              >
                {!isExpanded ? (
                  /* COLLAPSED MOBILE-NATIVE CARD */
                  <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-800 font-mono font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                        {hIndex + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                          {displayName}
                        </h3>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {hall.benchesCount}{" "}
                          {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                          {" · "}
                          {hasExplicitCapacity ? (
                            <span className="font-semibold text-emerald-700">
                              {hall.benchesCount * hall.benchCapacity}{" "}
                              {lang === "ml" ? "സീറ്റുകൾ" : "seats"} (
                              {hall.benchCapacity} {lang === "ml" ? "പേർ/ബെഞ്ച്" : "/bench"})
                            </span>
                          ) : (
                            <span className="font-semibold text-emerald-700">
                              {lang === "ml"
                                ? "ഓട്ടോ ഡൈനാമിക്"
                                : "Auto Dynamic"}
                            </span>
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span
                            className={
                              hall.reservedGender === "Male"
                                ? "text-blue-700 font-semibold"
                                : hall.reservedGender === "Female"
                                ? "text-pink-700 font-semibold"
                                : "text-slate-600"
                            }
                          >
                            {hall.reservedGender === "Male"
                              ? lang === "ml"
                                ? "ആൺകുട്ടികൾ"
                                : "Boys Only"
                              : hall.reservedGender === "Female"
                              ? lang === "ml"
                                ? "പെൺകുട്ടികൾ"
                                : "Girls Only"
                              : lang === "ml"
                              ? "ആൺ & പെൺ"
                              : "All Genders"}
                          </span>
                          {shiftsCount > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-purple-700 font-semibold">
                                {!hall.reservedShift ||
                                hall.reservedShift === "None"
                                  ? lang === "ml"
                                    ? "എല്ലാ ഷിഫ്റ്റും"
                                    : "Shared Shifts"
                                  : formatShiftLabel(hall.reservedShift, lang)}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>
                            {isReservedForCohorts
                              ? `${hall.reservedClasses?.length} ${
                                  lang === "ml" ? "ക്ലാസ്സുകൾ" : "classes"
                                }`
                              : lang === "ml"
                              ? "എല്ലാ ക്ലാസ്സുകളും"
                              : "All Classes"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleHallExpanded(hall.id)}
                        className="min-h-[42px] px-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>{lang === "ml" ? "എഡിറ്റ്" : "Edit"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateHall(hall.id)}
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                        title={lang === "ml" ? "കോപ്പി ചെയ്യുക" : "Duplicate"}
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteHall(hall.id)}
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                        title={lang === "ml" ? "ഡിലീറ്റ്" : "Delete"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* EXPANDED HALL CONFIGURATION CARD */
                  <div className="p-4 sm:p-6 space-y-5 bg-slate-50/40">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-mono font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                          {hIndex + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === "ml" ? "ഹാളിന്റെ പേര്" : "Hall Name"}
                          </label>
                          <input
                            id={`hall-name-input-${hall.id}`}
                            type="text"
                            value={hall.name || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setHalls((prev) =>
                                prev.map((h) =>
                                  h.id === hall.id ? { ...h, name: val } : h
                                )
                              );
                            }}
                            className="w-full min-h-[44px] px-3.5 font-bold text-slate-900 text-sm sm:text-base bg-white border border-emerald-300 focus:ring-2 focus:ring-emerald-500 rounded-xl outline-none"
                            placeholder={
                              lang === "ml"
                                ? `ഉദാ: Main Hall (Default: ${defaultHallName})`
                                : `Default: ${defaultHallName}`
                            }
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleHallExpanded(hall.id)}
                        className="min-h-[42px] px-3 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">
                          {lang === "ml" ? "ചുരുക്കുക" : "Collapse"}
                        </span>
                      </button>
                    </div>

                    {/* SECTION 1: BENCHES & CAPACITY */}
                    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                        <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {lang === "ml"
                            ? "1. ബെഞ്ചുകളും സീറ്റിംഗ് ശേഷിയും"
                            : "1. Benches & Capacity"}
                        </span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        {/* Total Benches Stepper */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-700">
                              {lang === "ml"
                                ? "ബെഞ്ചുകളുടെ എണ്ണം"
                                : "Total Benches"}
                            </label>
                            {peakExamStudents > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const smartCalc = Math.max(
                                    1,
                                    Math.ceil(peakExamStudents / 3)
                                  );
                                  setHalls((prev) =>
                                    prev.map((h) =>
                                      h.id === hall.id
                                        ? { ...h, benchesCount: smartCalc }
                                        : h
                                    )
                                  );
                                  onShowToast(
                                    lang === "ml"
                                      ? `${smartCalc} ബെഞ്ചുകൾ ക്രമീകരിച്ചു (3 പേർ/ബെഞ്ച്).`
                                      : `Set to ${smartCalc} benches (3/bench).`,
                                    "success"
                                  );
                                }}
                                className="text-[11px] text-emerald-700 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Zap className="w-3 h-3" />
                                <span>
                                  {lang === "ml"
                                    ? "സ്മാർട്ട് പ്രീഫിൽ (3/ബെഞ്ച്)"
                                    : "Smart Prefill (3/bench)"}
                                </span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onUpdateHallBenches(hall.id, -1)}
                              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-bold text-base flex items-center justify-center cursor-pointer shrink-0"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={
                                hall.benchesCount === 0 ||
                                isNaN(hall.benchesCount)
                                  ? ""
                                  : hall.benchesCount
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === "") {
                                  setHalls((prev) =>
                                    prev.map((h) =>
                                      h.id === hall.id
                                        ? { ...h, benchesCount: "" as any }
                                        : h
                                    )
                                  );
                                  return;
                                }
                                const num = parseInt(val, 10);
                                if (!isNaN(num)) {
                                  setHalls((prev) =>
                                    prev.map((h) =>
                                      h.id === hall.id
                                        ? { ...h, benchesCount: num }
                                        : h
                                    )
                                  );
                                }
                              }}
                              onBlur={() => {
                                const num = parseInt(
                                  String(hall.benchesCount),
                                  10
                                );
                                const safeNum =
                                  isNaN(num) || num < 1
                                    ? 1
                                    : Math.min(500, num);
                                setHalls((prev) =>
                                  prev.map((h) =>
                                    h.id === hall.id
                                      ? { ...h, benchesCount: safeNum }
                                      : h
                                  )
                                );
                              }}
                              className="flex-1 min-h-[44px] text-center font-mono font-bold text-base bg-slate-50 border border-slate-200 rounded-xl text-slate-900 tabular-nums min-w-0 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => onUpdateHallBenches(hall.id, 1)}
                              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-bold text-base flex items-center justify-center cursor-pointer shrink-0"
                            >
                              +
                            </button>
                          </div>

                          <p className="text-xs text-slate-600 text-center tabular-nums">
                            {hasExplicitCapacity ? (
                              <>
                                {lang === "ml" ? "ശേഷി: " : "Capacity: "}
                                <strong className="text-emerald-700">
                                  {(hall.benchesCount || 0) * hall.benchCapacity}{" "}
                                  {lang === "ml" ? "സീറ്റുകൾ" : "Seats"}
                                </strong>{" "}
                                ({hall.benchesCount} × {hall.benchCapacity})
                              </>
                            ) : (
                              <>
                                {lang === "ml"
                                  ? "ഡൈനാമിക് ശേഷി: "
                                  : "Dynamic: "}
                                <strong className="text-emerald-700">
                                  {(hall.benchesCount || 0) * 2}–
                                  {(hall.benchesCount || 0) * 4}{" "}
                                  {lang === "ml" ? "സീറ്റുകൾ" : "Seats"}
                                </strong>
                              </>
                            )}
                          </p>
                        </div>

                        {/* Bench Capacity Mode */}
                        <div className="space-y-2">
                          <label className="block text-xs font-semibold text-slate-700">
                            {lang === "ml"
                              ? "ഒരു ബെഞ്ചിലെ സീറ്റുകൾ"
                              : "Seats Per Bench"}
                          </label>
                          <select
                            value={hall.benchCapacity}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setHalls((prev) =>
                                prev.map((h) =>
                                  h.id === hall.id
                                    ? {
                                        ...h,
                                        benchCapacity: val,
                                        isAutomaticCapacity: val === 0,
                                      }
                                    : h
                                )
                              );
                            }}
                            className="w-full min-h-[44px] px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer outline-none"
                          >
                            <option value={0}>
                              {lang === "ml"
                                ? "ഓട്ടോമാറ്റിക് (കുട്ടികൾക്കനുസരിച്ച് 2–6)"
                                : "Auto Dynamic (2–6 / Bench)"}
                            </option>
                            <option value={2}>
                              {lang === "ml"
                                ? "ഒരു ബെഞ്ചിൽ 2 പേർ"
                                : "2 Seater (2 Seats/Bench)"}
                            </option>
                            <option value={3}>
                              {lang === "ml"
                                ? "ഒരു ബെഞ്ചിൽ 3 പേർ"
                                : "3 Seater (3 Seats/Bench)"}
                            </option>
                            <option value={1}>
                              {lang === "ml"
                                ? "ഒരു ബെഞ്ചിൽ 1 കുട്ടി"
                                : "1 Seater (Single/Bench)"}
                            </option>
                            <option value={4}>
                              {lang === "ml"
                                ? "ഒരു ബെഞ്ചിൽ 4 പേർ"
                                : "4 Seater (4 Seats/Bench)"}
                            </option>
                            <option value={5}>
                              {lang === "ml"
                                ? "ഒരു ബെഞ്ചിൽ 5 പേർ"
                                : "5 Seater (5 Seats/Bench)"}
                            </option>
                            <option value={6}>
                              {lang === "ml"
                                ? "ഒരു ബെഞ്ചിൽ 6 പേർ"
                                : "6 Seater (6 Seats/Bench)"}
                            </option>
                          </select>
                          <p className="text-xs text-slate-500">
                            {hall.benchCapacity === 0
                              ? lang === "ml"
                                ? "കുട്ടികളുടെ എണ്ണത്തിനനുസരിച്ച് സ്വയം ക്രമീകരിക്കുന്നു."
                                : "Adapts automatically to student strength."
                              : `${hall.benchCapacity} ${
                                  lang === "ml"
                                    ? "സീറ്റുകൾ വീതം ഒരു ബെഞ്ചിൽ"
                                    : "seats per bench"
                                }`}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* SECTION 2: GENDER & ZONE BENCH DISTRIBUTION */}
                    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                        <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {lang === "ml"
                            ? "2. ലിംഗഭേദവും ബോയ്സ് / ഗേൾസ് സോൺ വിഭജനവും"
                            : "2. Gender Target & Zone Split"}
                        </span>
                      </h4>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setHalls((prev) =>
                              prev.map((h) =>
                                h.id === hall.id
                                  ? { ...h, reservedGender: "None" }
                                  : h
                              )
                            )
                          }
                          className={`min-h-[44px] px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            hall.reservedGender === "None"
                              ? "bg-slate-900 text-white shadow-xs"
                              : "bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {lang === "ml" ? "എല്ലാവരും" : "All"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHalls((prev) =>
                              prev.map((h) =>
                                h.id === hall.id
                                  ? { ...h, reservedGender: "Male" }
                                  : h
                              )
                            )
                          }
                          className={`min-h-[44px] px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            hall.reservedGender === "Male"
                              ? "bg-blue-600 text-white shadow-xs"
                              : "bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100"
                          }`}
                        >
                          {lang === "ml" ? "ആൺകുട്ടികൾ" : "Boys Only"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHalls((prev) =>
                              prev.map((h) =>
                                h.id === hall.id
                                  ? { ...h, reservedGender: "Female" }
                                  : h
                              )
                            )
                          }
                          className={`min-h-[44px] px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            hall.reservedGender === "Female"
                              ? "bg-pink-600 text-white shadow-xs"
                              : "bg-pink-50 border border-pink-200 text-pink-800 hover:bg-pink-100"
                          }`}
                        >
                          {lang === "ml" ? "പെൺകുട്ടികൾ" : "Girls Only"}
                        </button>
                      </div>

                      {hall.reservedGender === "None" && (
                        <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h5 className="text-xs font-bold text-slate-900">
                                {lang === "ml"
                                  ? "ബോയ്സ് & ഗേൾസ് സോൺ ബെഞ്ചുകൾ"
                                  : "Boys & Girls Zone Benches"}
                              </h5>
                              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                {lang === "ml"
                                  ? `ആകെ ${hall.benchesCount} ബെഞ്ചുകൾ ഇരുവിഭാഗത്തിനുമായി തിരിക്കാം.`
                                  : `Split ${hall.benchesCount} total benches between zones.`}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const currentSide =
                                    hall.zoneSideAssignment ||
                                    "BoysLeft_GirlsRight";
                                  const newSide =
                                    currentSide === "BoysLeft_GirlsRight"
                                      ? "BoysRight_GirlsLeft"
                                      : "BoysLeft_GirlsRight";
                                  setHalls((prev) =>
                                    prev.map((h) =>
                                      h.id === hall.id
                                        ? { ...h, zoneSideAssignment: newSide }
                                        : h
                                    )
                                  );
                                  onShowToast(
                                    lang === "ml"
                                      ? newSide === "BoysRight_GirlsLeft"
                                        ? "ഗേൾസ് ഇടതും ബോയ്സ് വലതുമാക്കി മാറ്റി."
                                        : "ബോയ്സ് ഇടതും ഗേൾസ് വലതുമാക്കി മാറ്റി."
                                      : newSide === "BoysRight_GirlsLeft"
                                      ? "Swapped: Girls Left, Boys Right"
                                      : "Swapped: Boys Left, Girls Right",
                                    "success"
                                  );
                                }}
                                className="min-h-[38px] px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                                <span>
                                  {lang === "ml" ? "സോൺ മാറ്റുക" : "Swap Sides"}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const totalBoys = students.filter(
                                    (s) => s.gender === "Male"
                                  ).length;
                                  const totalGirls = students.filter(
                                    (s) => s.gender === "Female"
                                  ).length;
                                  onAutoFitHallBenches(
                                    hall.id,
                                    totalBoys,
                                    totalGirls
                                  );
                                }}
                                className="min-h-[38px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                              >
                                <Zap className="w-3.5 h-3.5" />
                                <span>
                                  {lang === "ml" ? "ഓട്ടോ-ഫിറ്റ്" : "Auto-Fit"}
                                </span>
                              </button>
                            </div>
                          </div>

                          <div className="px-3 py-1.5 bg-white rounded-xl border border-slate-200 text-xs font-semibold text-purple-900 text-center">
                            {hall.zoneSideAssignment === "BoysRight_GirlsLeft"
                              ? lang === "ml"
                                ? "ഗേൾസ് സോൺ (ഇടത്) · ബോയ്സ് സോൺ (വലത്)"
                                : "Girls Zone (Left) · Boys Zone (Right)"
                              : lang === "ml"
                              ? "ബോയ്സ് സോൺ (ഇടത്) · ഗേൾസ് സോൺ (വലത്)"
                              : "Boys Zone (Left) · Girls Zone (Right)"}
                          </div>

                          {(() => {
                            const isSwapped =
                              hall.zoneSideAssignment === "BoysRight_GirlsLeft";
                            const boysCard = (
                              <div
                                key="boys-zone"
                                className="bg-white p-3 rounded-2xl border border-blue-200 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-bold text-blue-900">
                                    {lang === "ml" ? "ബോയ്സ് സോൺ" : "Boys Zone"}
                                  </span>
                                  <span className="text-[11px] text-blue-700 font-semibold">
                                    {isSwapped
                                      ? lang === "ml"
                                        ? "വലത്"
                                        : "Right"
                                      : lang === "ml"
                                      ? "ഇടത്"
                                      : "Left"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAdjustZoneBenches(hall.id, "boys", -1)
                                    }
                                    className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-blue-100 text-slate-800 font-bold flex items-center justify-center cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="font-mono font-bold text-base text-blue-950 tabular-nums">
                                    {typeof hall.boysBenchesCount === "number"
                                      ? hall.boysBenchesCount
                                      : Math.ceil(hall.benchesCount / 2)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAdjustZoneBenches(hall.id, "boys", 1)
                                    }
                                    className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-blue-100 text-slate-800 font-bold flex items-center justify-center cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            );

                            const girlsCard = (
                              <div
                                key="girls-zone"
                                className="bg-white p-3 rounded-2xl border border-pink-200 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-bold text-pink-900">
                                    {lang === "ml"
                                      ? "ഗേൾസ് സോൺ"
                                      : "Girls Zone"}
                                  </span>
                                  <span className="text-[11px] text-pink-700 font-semibold">
                                    {isSwapped
                                      ? lang === "ml"
                                        ? "ഇടത്"
                                        : "Left"
                                      : lang === "ml"
                                      ? "വലത്"
                                      : "Right"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAdjustZoneBenches(hall.id, "girls", -1)
                                    }
                                    className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-pink-100 text-slate-800 font-bold flex items-center justify-center cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="font-mono font-bold text-base text-pink-950 tabular-nums">
                                    {typeof hall.girlsBenchesCount === "number"
                                      ? hall.girlsBenchesCount
                                      : Math.floor(hall.benchesCount / 2)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAdjustZoneBenches(hall.id, "girls", 1)
                                    }
                                    className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-pink-100 text-slate-800 font-bold flex items-center justify-center cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            );

                            return (
                              <div className="grid grid-cols-2 gap-2.5">
                                {isSwapped
                                  ? [girlsCard, boysCard]
                                  : [boysCard, girlsCard]}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {/* SECTION 3: SHIFTS, DAYS & ALLOWED CLASSES */}
                    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                        <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {lang === "ml"
                            ? "3. ഷിഫ്റ്റുകൾ, ദിവസങ്ങൾ & ക്ലാസ്സ് ക്രമീകരണം"
                            : "3. Shifts, Days & Class Restrictions"}
                        </span>
                      </h4>

                      {/* Day Availability Accordion */}
                      <details className="group bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                        <summary className="text-xs font-bold text-slate-800 hover:text-emerald-700 cursor-pointer select-none flex items-center justify-between gap-2">
                          <span>
                            {lang === "ml"
                              ? "ഹാൾ ലഭ്യമായ ദിവസങ്ങൾ"
                              : "Exam Day Availability"}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 tabular-nums">
                            <span>
                              {!hall.availableDayNums ||
                              hall.availableDayNums.length === 0
                                ? lang === "ml"
                                  ? "എല്ലാ ദിവസവും"
                                  : "All Days"
                                : `${hall.availableDayNums.length} ${lang === "ml" ? "ദിവസങ്ങൾ" : "Days"}`}
                            </span>
                            <ChevronDown className="w-4 h-4 group-open:rotate-180 transition-transform" />
                          </span>
                        </summary>

                        <div className="pt-3 mt-2.5 border-t border-slate-200 space-y-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                setHalls((prev) =>
                                  prev.map((h) =>
                                    h.id === hall.id
                                      ? { ...h, availableDayNums: undefined }
                                      : h
                                  )
                                );
                                onShowToast(
                                  lang === "ml"
                                    ? "എല്ലാ ദിവസവും ലഭ്യമാക്കി."
                                    : "Reset to all days.",
                                  "success"
                                );
                              }}
                              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                !hall.availableDayNums ||
                                hall.availableDayNums.length === 0
                                  ? "bg-emerald-600 text-white"
                                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              {lang === "ml" ? "എല്ലാ ദിവസവും" : "All Days"}
                            </button>

                            {[1, 2, 3, 4, 5, 6, 7].map((dNum) => (
                              <button
                                key={dNum}
                                type="button"
                                onClick={() => {
                                  let updated: number[];
                                  const cur =
                                    hall.availableDayNums || [
                                      1, 2, 3, 4, 5, 6, 7,
                                    ];
                                  if (cur.includes(dNum)) {
                                    updated = cur.filter((d) => d !== dNum);
                                  } else {
                                    updated = [...cur, dNum].sort(
                                      (a, b) => a - b
                                    );
                                  }
                                  if (updated.length >= 7) updated = [];
                                  setHalls((prev) =>
                                    prev.map((h) =>
                                      h.id === hall.id
                                        ? { ...h, availableDayNums: updated }
                                        : h
                                    )
                                  );
                                }}
                                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition cursor-pointer tabular-nums ${
                                  (hall.availableDayNums || []).includes(dNum)
                                    ? "bg-purple-700 text-white"
                                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                                }`}
                              >
                                {lang === "ml" ? `ദിവസം ${dNum}` : `Day ${dNum}`}
                              </button>
                            ))}
                          </div>
                        </div>
                      </details>

                      {/* Multi-Shift Hall Availability */}
                      {shiftsCount > 1 && (
                        <div className="bg-purple-50/70 p-3.5 rounded-2xl border border-purple-200 space-y-2.5">
                          <label className="block text-xs font-bold text-purple-950">
                            {lang === "ml"
                              ? "ഈ ഹാൾ ലഭ്യമാകുന്ന ഷിഫ്റ്റ്"
                              : "Hall Shift Availability"}
                          </label>
                          <div className="flex gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() =>
                                setHalls((prev) =>
                                  prev.map((h) =>
                                    h.id === hall.id
                                      ? { ...h, reservedShift: "None" }
                                      : h
                                  )
                                )
                              }
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                !hall.reservedShift ||
                                hall.reservedShift === "None"
                                  ? "bg-purple-700 text-white"
                                  : "bg-white border border-slate-200 text-slate-700"
                              }`}
                            >
                              {lang === "ml"
                                ? shiftsCount >= 3
                                  ? "എല്ലാ ഷിഫ്റ്റിലും (പൊതുവായത്)"
                                  : "രണ്ട് ഷിഫ്റ്റിലും (പൊതുവായത്)"
                                : "All Shifts (Shared)"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setHalls((prev) =>
                                  prev.map((h) =>
                                    h.id === hall.id
                                      ? { ...h, reservedShift: "Shift 1" }
                                      : h
                                  )
                                )
                              }
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                hall.reservedShift === "Shift 1"
                                  ? "bg-amber-500 text-white"
                                  : "bg-white border border-amber-200 text-amber-800"
                              }`}
                            >
                              {lang === "ml" ? "ഷിഫ്റ്റ് 1 മാത്രം" : "Shift 1 Only"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setHalls((prev) =>
                                  prev.map((h) =>
                                    h.id === hall.id
                                      ? { ...h, reservedShift: "Shift 2" }
                                      : h
                                  )
                                )
                              }
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                hall.reservedShift === "Shift 2"
                                  ? "bg-purple-600 text-white"
                                  : "bg-white border border-purple-200 text-purple-800"
                              }`}
                            >
                              {lang === "ml" ? "ഷിഫ്റ്റ് 2 മാത്രം" : "Shift 2 Only"}
                            </button>
                            {shiftsCount >= 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setHalls((prev) =>
                                    prev.map((h) =>
                                      h.id === hall.id
                                        ? { ...h, reservedShift: "Shift 3" }
                                        : h
                                    )
                                  )
                                }
                                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                  hall.reservedShift === "Shift 3"
                                    ? "bg-teal-600 text-white"
                                    : "bg-white border border-teal-200 text-teal-800"
                                }`}
                              >
                                {lang === "ml" ? "ഷിഫ്റ്റ് 3 മാത്രം" : "Shift 3 Only"}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Optional Class & Division Restrictions */}
                      <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h5 className="text-xs font-bold text-slate-900">
                              {lang === "ml"
                                ? "ഹാളിൽ അനുവദിച്ച ക്ലാസ്സുകൾ"
                                : "Allowed Classes in This Hall"}
                            </h5>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {!isReservedForCohorts
                                ? lang === "ml"
                                  ? "ഡിഫോൾട്ട്: എല്ലാ ക്ലാസ്സുകളിലെയും കുട്ടികൾക്ക് പ്രവേശനമുണ്ട്."
                                  : "Default: Open to all classes in this shift."
                                : lang === "ml"
                                ? "തിരഞ്ഞെടുത്ത ക്ലാസ്സുകൾ/ഡിവിഷനുകൾ മാത്രം."
                                : "Restricted to selected classes/divisions only."}
                            </p>
                          </div>
                          {isReservedForCohorts && (
                            <button
                              type="button"
                              onClick={() => onSetHallAllCohorts(hall.id)}
                              className="min-h-[38px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer transition shrink-0"
                            >
                              {lang === "ml"
                                ? "എല്ലാ ക്ലാസ്സുകൾക്കും തുറക്കുക"
                                : "Reset to All Classes"}
                            </button>
                          )}
                        </div>

                        <details
                          className="group pt-1 border-t border-slate-200"
                          open={isReservedForCohorts}
                        >
                          <summary className="text-xs font-semibold text-slate-600 hover:text-emerald-700 cursor-pointer select-none py-1.5 flex items-center justify-between">
                            <span>
                              {isReservedForCohorts
                                ? lang === "ml"
                                  ? "തിരഞ്ഞെടുത്ത ക്ലാസ്സുകൾ മാറ്റുക"
                                  : "Edit Selected Classes"
                                : lang === "ml"
                                ? "ഓപ്ഷണൽ: പ്രത്യേക ക്ലാസ്സുകൾ തിരഞ്ഞെടുക്കണോ?"
                                : "Optional: Restrict to specific classes/divisions"}
                            </span>
                            <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
                          </summary>

                          <div className="p-2.5 bg-white rounded-xl border border-slate-200 max-h-56 overflow-y-auto space-y-2 mt-2">
                            {groupedClassDivisions.map((grp) => {
                              const isClassAllSelected = (
                                hall.reservedClasses || []
                              ).some(
                                (c) =>
                                  c.toLowerCase().trim() ===
                                  grp.classLevel.toLowerCase().trim()
                              );

                              return (
                                <div
                                  key={grp.classLevel}
                                  className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200/80"
                                >
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onToggleHallClass(hall.id, grp.classLevel)
                                      }
                                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 tabular-nums ${
                                        isClassAllSelected
                                          ? "bg-emerald-600 text-white"
                                          : "bg-white border border-slate-200 text-slate-800 hover:bg-slate-100"
                                      }`}
                                    >
                                      <span>{formatClassLabel(grp.classLevel, lang)}</span>
                                      <span className="text-[11px] opacity-80">
                                        {grp.totalStudents > 0
                                          ? grp.totalStudents
                                          : lang === "ml"
                                          ? "എല്ലാം"
                                          : "All"}
                                      </span>
                                    </button>

                                    <div className="flex items-center gap-1 flex-wrap pl-1.5 border-l border-slate-200">
                                      {grp.divisions.map((divCohort) => {
                                        const isDivSelected =
                                          isClassAllSelected ||
                                          (hall.reservedClasses || []).some(
                                            (c) =>
                                              c.toLowerCase().trim() ===
                                              divCohort.key.toLowerCase().trim()
                                          );
                                        return (
                                          <button
                                            key={divCohort.key}
                                            type="button"
                                            onClick={() =>
                                              onToggleHallCohort(
                                                hall.id,
                                                divCohort.key
                                              )
                                            }
                                            className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold transition cursor-pointer tabular-nums ${
                                              isDivSelected
                                                ? "bg-teal-600 text-white"
                                                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                                            }`}
                                          >
                                            {divCohort.division
                                              ? lang === "ml"
                                                ? `ഡിവിഷൻ ${divCohort.division}`
                                                : `Div ${divCohort.division}`
                                              : divCohort.displayName}
                                            {divCohort.studentCount > 0
                                              ? ` (${divCohort.studentCount})`
                                              : ""}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      </div>
                    </div>

                    {/* CARD BOTTOM ACTIONS */}
                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => onDeleteHall(hall.id)}
                          className="flex-1 sm:flex-none min-h-[44px] px-4 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>{lang === "ml" ? "ഡിലീറ്റ്" : "Delete"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateHall(hall.id)}
                          className="flex-1 sm:flex-none min-h-[44px] px-4 text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <Copy className="w-4 h-4" />
                          <span>{lang === "ml" ? "കോപ്പി" : "Duplicate"}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onFinishHallConfig(hall.id, defaultHallName)
                        }
                        className="w-full sm:w-auto min-h-[46px] px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {lang === "ml"
                            ? "ഈ ഹാൾ ക്രമീകരണം പൂർത്തിയായി"
                            : "Save & Collapse Hall"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CAPACITY SUMMARY & VERIFICATION DASHBOARD */}
      {halls.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                {lang === "ml"
                  ? "ഹാൾ കപ്പാസിറ്റി സംഗ്രഹവും പരിശോധനയും"
                  : "Capacity Summary & Verification"}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === "ml"
                  ? "സീറ്റിംഗിന് മുൻപ് ആകെ സീറ്റുകളും വിദ്യാർത്ഥികളും ഒത്തുനോക്കുക."
                  : "Verify total hall seats against enrolled student count."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
              <span className="text-xs font-medium text-slate-500 block">
                {lang === "ml" ? "ആകെ ഹാളുകൾ" : "Total Halls"}
              </span>
              <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">
                {halls.length}
              </span>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
              <span className="text-xs font-medium text-slate-500 block">
                {lang === "ml" ? "ആകെ ബെഞ്ചുകൾ" : "Total Benches"}
              </span>
              <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">
                {totalBenches}
              </span>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
              <span className="text-xs font-medium text-slate-500 block">
                {lang === "ml" ? "ലഭ്യമായ സീറ്റുകൾ" : "Available Seats"}
              </span>
              <span className="text-xl font-extrabold text-emerald-700 mt-0.5 block">
                {hasAutoDynamicHalls
                  ? `${totalSeatsMin}–${totalSeatsMax}`
                  : totalSeatsCapacity}
              </span>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
              <span className="text-xs font-medium text-slate-500 block">
                {lang === "ml" ? "വിദ്യാർത്ഥികൾ" : "Students"}
              </span>
              <span className="text-xl font-extrabold text-blue-700 mt-0.5 block">
                {totalStudents}
              </span>
            </div>
          </div>

          {totalStudents > 0 && (
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3 ${
                totalSeatsCapacity >= peakExamStudents
                  ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                  : "bg-amber-50 border-amber-200 text-amber-950"
              }`}
            >
              {totalSeatsCapacity >= peakExamStudents ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-1">
                <p className="font-bold text-sm">
                  {totalSeatsCapacity >= peakExamStudents
                    ? lang === "ml"
                      ? "ആവശ്യത്തിന് സീറ്റുകൾ ലഭ്യമാണ്"
                      : "Sufficient Seating Capacity Available"
                    : lang === "ml"
                    ? "കൂടുതൽ ബെഞ്ചുകളോ ഹാളുകളോ ആവശ്യമാണ്"
                    : "Additional Benches or Halls Needed"}
                </p>
                <p className="text-slate-700 leading-relaxed tabular-nums">
                  {totalSeatsCapacity >= peakExamStudents
                    ? lang === "ml"
                      ? shiftsMode === "two"
                        ? `ആകെ ${totalStudents} കുട്ടികൾ (ഒരു ഷിഫ്റ്റിൽ പരമാവധി ${peakExamStudents} പേർ). ${totalBenches} ബെഞ്ചുകളിലായി ${totalSeatsMin}–${totalSeatsMax} സീറ്റുകൾ ലഭ്യമാണ്.`
                        : `${totalStudents} വിദ്യാർത്ഥികൾക്കായി ${totalBenches} ബെഞ്ചുകളിലായി ${
                            hasAutoDynamicHalls
                              ? `${totalSeatsMin}–${totalSeatsMax}`
                              : totalSeatsCapacity
                          } സീറ്റുകൾ സജ്ജമാണ്.`
                      : `Configured ${totalBenches} benches cover ${peakExamStudents} peak students.`
                    : lang === "ml"
                    ? `ആകെ ${peakExamStudents} കുട്ടികൾക്ക് കുറഞ്ഞത് ${Math.ceil(
                        peakExamStudents / 3
                      )} ബെഞ്ചുകൾ ആവശ്യമാണ് (നിലവിൽ ${totalBenches}). ${
                        Math.ceil(peakExamStudents / 3) - totalBenches
                      } ബെഞ്ചുകൾ കൂടി ചേർക്കുക.`
                    : `Need at least ${Math.ceil(
                        peakExamStudents / 3
                      )} benches (currently ${totalBenches}).`}
                </p>
              </div>
            </div>
          )}

          {shiftsCount > 1 && (
            <div className="p-3 bg-purple-50/60 rounded-2xl border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="font-bold text-purple-950">
                {lang === "ml"
                  ? "ഷിഫ്റ്റ് തിരിച്ചുള്ള എണ്ണം:"
                  : "Shift Breakdown:"}
              </span>
              <span className="font-semibold text-purple-900">
                {formatShiftLabel("Shift 1", lang)}: {shift1Count} · {formatShiftLabel("Shift 2", lang)}: {shift2Count}
                {shiftsCount >= 3 ? ` · ${formatShiftLabel("Shift 3", lang)}: ${shift3Count}` : ""}
              </span>
            </div>
          )}
        </section>
      )}

      {/* STEP 3 COMPLETION NAVIGATION */}
      <EnterpriseStepFooter
        title={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 3: ഹാളുകൾ ക്രമീകരിച്ചു"
            : "Step 3: Halls Configured"
        }
        subtitle={
          lang === "ml"
            ? `${halls.length} ഹാളുകൾ (${totalSeatsCapacity} സീറ്റുകൾ തയ്യാറാണ്).`
            : `${halls.length} Halls (${totalSeatsCapacity} seats capacity).`
        }
        backLabel={lang === "ml" ? "കുട്ടികൾ" : "Step 2: Students"}
        onBack={onBackToStep2}
        nextLabel={lang === "ml" ? "അടുത്തത്: സീറ്റിംഗ്" : "Next: Seating Matrix"}
        onNext={onProceedToStep4}
      />
    </div>
  );
}
