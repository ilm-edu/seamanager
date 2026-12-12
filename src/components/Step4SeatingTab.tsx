import React, { useState } from "react";
import { motion } from "framer-motion";
import { EnterpriseStepFooter } from "./EnterpriseUI";
import {
  UserCheck,
  Calendar,
  Lock,
  ShieldCheck,
  RefreshCw,
  Shuffle,
  ChevronDown,
  CalendarDays,
  MapPin,
  Building2,
  GraduationCap,
  ArrowLeftRight,
  RotateCcw,
  X,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Plus,
  Sparkles,
  Printer,
  ArrowLeft,
} from "lucide-react";
import {
  ExamHall,
  HallAllocation,
  SeatingResult,
  SeatingSeat,
  Student,
} from "../types";
import {
  evaluateBenchDensity,
  evaluateBenchGender,
  evaluateBenchSameClass,
  runSeatingAllocation,
} from "../seatingAlgorithm";
import { ClassDivisionMatrix } from "./ClassDivisionMatrix";
import { TimetableHealthReport } from "../utils/timetableHealth";
import { formatClassLabel, formatShiftLabel } from "../translations";

export interface OvercrowdedBenchItem {
  hallId: string;
  hallName: string;
  benchIdx: number;
  benchNum: number;
  seatedCount: number;
  allSeats: SeatingSeat[];
  overcrowdedSeats: {
    seatIndex: number;
    seatNum: number;
    student: SeatingSeat;
  }[];
  extraBenchesNeededForHall: number;
}

export interface HallBenchSummaryItem {
  hallId: string;
  hallName: string;
  physicalBenches: number;
  boysBenches: number;
  girlsBenches: number;
  boysCount: number;
  girlsCount: number;
  totalStudentsInHall: number;
  seatedCount: number;
  maxDensity: number;
  avgDensity: string;
  isOvercrowded: boolean;
  isTight: boolean;
  isComfortable: boolean;
  isSpacious: boolean;
  classesInHall: string[];
  benchRange: string;
  benchRangeEn: string;
}

export interface DailyShufflingState {
  dayNum: number;
  result: SeatingResult;
  activeClasses: string[];
  studentCount: number;
}

export interface Step4SeatingTabProps {
  lang: "en" | "ml";
  madrasaName: string;
  madrasaRegNo?: string;
  madrasaPlace?: string;
  students: Student[];
  studentsWithMappedShifts: Student[];
  halls: ExamHall[];
  seatingResult: SeatingResult | null;
  setSeatingResult: React.Dispatch<React.SetStateAction<SeatingResult | null>>;
  isSeatingStale?: boolean;
  unallocatedStudentsCount?: number;
  onRefreshSeating?: () => void;
  activeShift: "Shift 1" | "Shift 2" | "Shift 3";
  setActiveShift: React.Dispatch<
    React.SetStateAction<"Shift 1" | "Shift 2" | "Shift 3">
  >;
  shiftsCount: 1 | 2 | 3;
  shiftsMode: "single" | "two" | "three";
  shift1Count: number;
  shift2Count: number;
  shift3Count: number;
  totalStudents: number;
  totalSeatsCapacity: number;
  classShiftMap: Record<string, "Shift 1" | "Shift 2" | "Shift 3">;
  isSeatingLocked: boolean;
  onToggleSeatingLock: () => void;
  isRecalculating: boolean;
  showRecalculateDropdown: boolean;
  setShowRecalculateDropdown: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenTimetableModal: () => void;
  onOpenShuffleWarningModal: () => void;
  onOpenBatchModal: () => void;
  onOpenHallPlannerModal: () => void;
  dailyShufflingResult: DailyShufflingState | null;
  setDailyShufflingResult: React.Dispatch<
    React.SetStateAction<DailyShufflingState | null>
  >;
  batchResults: Record<number, SeatingResult>;
  setBatchResults: React.Dispatch<
    React.SetStateAction<Record<number, SeatingResult>>
  >;
  getFilteredStudentsForDay: (dayNum: number) => Student[];
  variationSeed: number;
  dailyAllocationStrategy: "dispersion" | "standard";
  triggerAllocation: (explicitShuffle?: boolean, targetShift?: string) => void;
  seatingPublished?: boolean;
  onToggleSeatingPublished?: () => void;
  timetablePublished?: boolean;
  onToggleTimetablePublished?: () => void;
  seatingMode?: "fixed" | "daily_shuffle";
  onChangeSeatingMode?: (mode: "fixed" | "daily_shuffle") => void;
  seatingMatrixViewMode: "halls" | "classes";
  setSeatingMatrixViewMode: React.Dispatch<
    React.SetStateAction<"halls" | "classes">
  >;
  matrixZoneViewMode: "zones" | "continuous";
  setMatrixZoneViewMode: React.Dispatch<
    React.SetStateAction<"zones" | "continuous">
  >;
  deskMapNumberingMode: "zone_series" | "continuous";
  setDeskMapNumberingMode: React.Dispatch<
    React.SetStateAction<"zone_series" | "continuous">
  >;
  selectedSwapSeat: {
    hallId: string;
    benchIdx: number;
    seatIdx: number;
    seat: SeatingSeat;
  } | null;
  setSelectedSwapSeat: React.Dispatch<
    React.SetStateAction<{
      hallId: string;
      benchIdx: number;
      seatIdx: number;
      seat: SeatingSeat;
    } | null>
  >;
  swapNotification: {
    msg: string;
    type: "neutral" | "success" | "info" | "warning";
  } | null;
  setSwapNotification: React.Dispatch<
    React.SetStateAction<{
      msg: string;
      type: "neutral" | "success" | "info" | "warning";
    } | null>
  >;
  lastSwapBackup: HallAllocation[] | null;
  onUndoLastSwap: () => void;
  onSeatClickForSwap: (
    hallId: string,
    benchIdx: number,
    seatIdx: number,
    seat: SeatingSeat
  ) => void;
  onUpdateBenchCapacity: (
    hallId: string,
    benchIndex: number,
    newCapacity: number
  ) => void;
  getOvercrowdedBenches: () => OvercrowdedBenchItem[];
  onSolveOvercrowdedHall: (hallId: string, defaultExtra?: number) => void;
  onSolveAllOvercrowdedHalls: () => void;
  getHallBenchSummaryList: () => HallBenchSummaryItem[];
  getClassColor: (cl: string | null | undefined) => any;
  onShowToast: (
    message: string,
    type?: "success" | "info" | "warning" | "error",
    title?: string
  ) => void;
  onNavigateToHalls: () => void;
  onNavigateToPrinting: (opts?: {
    target?: string;
    hallId?: string;
  }) => void;
  activeTimetableName?: string;
  timetableHealth?: TimetableHealthReport;
  onLoadNewerSuperAdminTimetable?: () => void;
}

export default function Step4SeatingTab({
  lang,
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  students,
  studentsWithMappedShifts,
  halls,
  seatingResult,
  setSeatingResult,
  isSeatingStale = false,
  unallocatedStudentsCount = 0,
  onRefreshSeating,
  activeShift,
  setActiveShift,
  shiftsCount,
  shiftsMode,
  shift1Count,
  shift2Count,
  shift3Count,
  totalStudents,
  totalSeatsCapacity,
  classShiftMap,
  isSeatingLocked,
  onToggleSeatingLock,
  isRecalculating,
  showRecalculateDropdown,
  setShowRecalculateDropdown,
  onOpenTimetableModal,
  onOpenShuffleWarningModal,
  onOpenBatchModal,
  onOpenHallPlannerModal,
  dailyShufflingResult,
  setDailyShufflingResult,
  batchResults,
  setBatchResults,
  getFilteredStudentsForDay,
  variationSeed,
  dailyAllocationStrategy,
  triggerAllocation,
  seatingPublished = false,
  onToggleSeatingPublished,
  timetablePublished = false,
  onToggleTimetablePublished,
  seatingMode = "fixed",
  onChangeSeatingMode,
  seatingMatrixViewMode,
  setSeatingMatrixViewMode,
  matrixZoneViewMode,
  setMatrixZoneViewMode,
  deskMapNumberingMode,
  setDeskMapNumberingMode,
  selectedSwapSeat,
  setSelectedSwapSeat,
  swapNotification,
  setSwapNotification,
  lastSwapBackup,
  onUndoLastSwap,
  onSeatClickForSwap,
  onUpdateBenchCapacity,
  getOvercrowdedBenches,
  onSolveOvercrowdedHall,
  onSolveAllOvercrowdedHalls,
  getHallBenchSummaryList,
  getClassColor,
  onShowToast,
  onNavigateToHalls,
  onNavigateToPrinting,
  activeTimetableName,
  timetableHealth,
  onLoadNewerSuperAdminTimetable,
}: Step4SeatingTabProps) {
  const [showShuffleChoiceModal, setShowShuffleChoiceModal] = useState(false);
  const allocatedCountInShift =
    seatingResult?.allocations.reduce((sum, a) => sum + a.totalStudents, 0) ??
    0;
  const shiftStudentsTotal = studentsWithMappedShifts.filter(
    (s) => shiftsMode === "single" || s.shift === activeShift
  ).length;
  const activeShiftLabel =
    lang === "ml"
      ? activeShift === "Shift 1"
        ? "ഷിഫ്റ്റ് 1"
        : activeShift === "Shift 2"
        ? "ഷിഫ്റ്റ് 2"
        : "ഷിഫ്റ്റ് 3"
      : activeShift;

  const ocBenches = getOvercrowdedBenches();
  const benchSummary = getHallBenchSummaryList();
  const totalMadrasaPhysicalBenches = benchSummary.reduce(
    (acc, h) => acc + h.physicalBenches,
    0
  );
  const totalStudentsAllocatedSummary = benchSummary.reduce(
    (acc, h) => acc + h.totalStudentsInHall,
    0
  );
  const hasAnyOvercrowded = benchSummary.some((h) => h.isOvercrowded);

  const hasCapacityOverflowWarning = Boolean(
    seatingResult &&
      seatingResult.warnings.some(
        (w) =>
          w.includes("കപ്പാസിറ്റി മുന്നറിയിപ്പ്") ||
          w.includes("Capacity Warning") ||
          w.includes("അധിക ബെഞ്ചുകൾ") ||
          w.includes("Extra benches") ||
          w.includes("Extra Benches")
      )
  );

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-5 pb-4">
      {/* CLEAN ENTERPRISE LIGHT HEADER */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-emerald-700">
                {lang === "ml"
                  ? "സ്റ്റെപ്പ് 4 / 5 · സീറ്റിംഗ് ക്രമീകരണം"
                  : "Step 4 of 5 · Seating Matrix & Allocations"}
              </p>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-snug">
                {lang === "ml"
                  ? "സീറ്റിംഗ് പട്ടിക"
                  : "Seating Matrix & Allocations"}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                <span className="font-semibold text-slate-700">{activeShiftLabel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {allocatedCountInShift}/{shiftStudentsTotal}{" "}
                  {lang === "ml" ? "കുട്ടികൾക്ക് സീറ്റ്" : "Seated"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {seatingResult?.allocations.length ?? halls.length}{" "}
                  {lang === "ml" ? "ഹാളുകൾ" : "Halls"}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isSeatingLocked ? "text-amber-700 font-semibold" : "text-emerald-700 font-medium"
                  }
                >
                  {isSeatingLocked
                    ? lang === "ml"
                      ? "ലോക്ക്ഡ്"
                      : "Locked"
                    : lang === "ml"
                    ? "മാറ്റം വരുത്താം"
                    : "Editable"}
                </span>
              </div>
            </div>
          </div>

          {/* Primary & Secondary Touch Action Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenTimetableModal}
              className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {lang === "ml" ? "ടൈംടേബിൾ" : "Exam Timetable"}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSeatingLock}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${
                isSeatingLocked
                  ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                  : "bg-white hover:bg-slate-50 text-slate-800 border-slate-300"
              }`}
              title={
                isSeatingLocked
                  ? lang === "ml"
                    ? "അൺലോക്ക് ചെയ്യാൻ ക്ലിക്ക് ചെയ്യുക"
                    : "Click to unlock seating"
                  : lang === "ml"
                  ? "പ്രിന്റുകൾ സുരക്ഷിതമാക്കാൻ ലോക്ക് ചെയ്യുക"
                  : "Click to lock seating"
              }
            >
              {isSeatingLocked ? (
                <>
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {lang === "ml" ? "ലോക്ക്ഡ് ആണ്" : "Seating Locked"}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {lang === "ml" ? "ലോക്ക് ചെയ്യുക" : "Lock Seating"}
                  </span>
                </>
              )}
            </button>

            {/* SINGLE CLEAN RECALCULATE & SHUFFLE BUTTON (OPENS GUIDED CHOICE MODAL) */}
            <button
              type="button"
              onClick={() => {
                if (isSeatingLocked) {
                  onShowToast(
                    lang === "ml"
                      ? "🔒 സീറ്റിംഗ് ഇപ്പോൾ ലോക്ക് ചെയ്തിരിക്കുകയാണ്! പ്രിന്റ് എടുത്തവ പാഴാകാതിരിക്കാൻ ഷഫിൾ തടഞ്ഞിരിക്കുന്നു. റീ-ഷഫിൾ ചെയ്യാൻ ആദ്യം ലോക്ക് ബട്ടൺ ക്ലിക്ക് ചെയ്ത് അൺലോക്ക് ചെയ്യുക."
                      : "🔒 Seating is currently locked to safeguard printed arrangements! Unlock first to re-shuffle.",
                    "warning",
                    lang === "ml"
                      ? "സീറ്റിംഗ് ലോക്ക്ഡ് ആണ്"
                      : "Seating Is Locked"
                  );
                  return;
                }
                setShowShuffleChoiceModal(true);
              }}
              disabled={isRecalculating}
              className={`min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isRecalculating ? "opacity-80 cursor-wait" : ""
              }`}
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${
                  isRecalculating ? "animate-spin" : ""
                }`}
              />
              <Shuffle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isRecalculating
                  ? lang === "ml"
                    ? "ക്രമീകരിക്കുന്നു..."
                    : "Shuffling..."
                  : lang === "ml"
                  ? "വീണ്ടും ക്രമീകരിക്കുക"
                  : "Recalculate & Shuffle"}
              </span>
            </button>
          </div>
        </div>

        {/* ACTIVE TIMETABLE CONTEXT STRIP */}
        <div
          className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            timetableHealth?.isOutdated
              ? "bg-amber-50/90 border-amber-200"
              : timetableHealth?.hasNewerSuperAdminUpdate
              ? "bg-emerald-50/80 border-emerald-200"
              : "bg-slate-50 border-slate-200/90"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Calendar
              className={`w-4 h-4 shrink-0 ${
                timetableHealth?.isOutdated ? "text-amber-600" : "text-emerald-600"
              }`}
            />
            <div className="min-w-0 text-xs">
              <span className="font-bold text-slate-900">
                {activeTimetableName || (lang === "ml" ? "പ്രധാന പരീക്ഷാ ടൈംടേബിൾ" : "Main Exam Schedule")}
              </span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600 tabular-nums">
                {lang === "ml"
                  ? timetableHealth?.dateRangeLabelMl || "പരീക്ഷാ തീയതി ചേർത്തിട്ടില്ല"
                  : timetableHealth?.dateRangeLabel || "No exam dates set"}
              </span>
              {timetableHealth?.isOutdated && (
                <span className="ml-2 font-bold text-amber-800 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{lang === "ml" ? "പഴയ തീയതി — മാറ്റുക" : "Past dates — update"}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {timetableHealth?.hasNewerSuperAdminUpdate && onLoadNewerSuperAdminTimetable && (
              <button
                type="button"
                onClick={onLoadNewerSuperAdminTimetable}
                className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <RefreshCw className="w-3 h-3 shrink-0" />
                <span>{lang === "ml" ? "പുതിയ ബോർഡ് അപ്ഡേറ്റ്" : "Load New Update"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenTimetableModal}
              className="min-h-[34px] px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer transition"
            >
              {lang === "ml" ? "മാറ്റുക" : "Change"}
            </button>
          </div>
        </div>
      </section>

      {/* STALE SEATING AUTO-DETECT BANNER (STUDENT LIST UPDATED AFTER SEATING GENERATION) */}
      {isSeatingStale && onRefreshSeating && (
        <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 border border-amber-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 no-print">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-sm font-bold text-amber-950">
                {lang === "ml"
                  ? unallocatedStudentsCount > 0
                    ? `പുതിയ/മാറ്റിയ ${unallocatedStudentsCount} കുട്ടികൾ നിലവിലെ സീറ്റിംഗിൽ ഉൾപ്പെട്ടിട്ടില്ല!`
                    : "കുട്ടികളുടെ ലിസ്റ്റിൽ മാറ്റം വന്നിട്ടുണ്ട് — സീറ്റിംഗ് റീഫ്രഷ് ചെയ്യുക!"
                  : unallocatedStudentsCount > 0
                  ? `${unallocatedStudentsCount} updated or newly added student(s) are missing from current seating!`
                  : "Student list changed — refresh seating to sync printouts!"}
              </h3>
              <p className="text-xs text-amber-900 leading-relaxed">
                {lang === "ml"
                  ? "ഹാൾടിക്കറ്റ്, ലേബൽ, ഹാജർ പട്ടിക തുടങ്ങിയ പ്രിന്റൗട്ടുകളിൽ ഈ കുട്ടികളുടെ വിവരങ്ങൾ വരാൻ വലതുവശത്തുള്ള ബട്ടൺ ക്ലിക്ക് ചെയ്ത് സീറ്റിംഗ് റീഫ്രഷ് ചെയ്യുക."
                  : "Click Refresh Seating so newly added or updated students appear in seating maps and all Step 5 printouts."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshSeating}
            className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            <span>
              {lang === "ml" ? "സീറ്റിംഗ് റീഫ്രഷ് ചെയ്യുക" : "Refresh Seating"}
            </span>
          </button>
        </div>
      )}

      {/* GUIDED SHUFFLE MODE CHOICE MODAL (WITH SMART PRE-SHUFFLE TIMETABLE GATE) */}
      {showShuffleChoiceModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150 no-print"
          onClick={() => setShowShuffleChoiceModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden text-slate-900 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <Shuffle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === "ml"
                      ? "ഏത് രീതിയിലാണ് സീറ്റിംഗ് വേണ്ടത്?"
                      : "Choose Seating Type"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === "ml"
                      ? "താഴെ കാണുന്ന രണ്ട് രീതികളിൽ ഒന്ന് തിരഞ്ഞെടുക്കുക"
                      : "Choose fixed same seating or timetable-based daily changing seating"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShuffleChoiceModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* SMART PRE-SHUFFLE TIMETABLE HEALTH GATE */}
            {(timetableHealth?.isOutdated || timetableHealth?.hasNewerSuperAdminUpdate) && (
              <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-950 leading-relaxed">
                    <div className="font-bold">
                      {timetableHealth.hasNewerSuperAdminUpdate
                        ? lang === "ml"
                          ? "ബോർഡിന്റെ പുതിയ ടൈംടേബിൾ ലഭ്യമാണ്!"
                          : "Newer Board Timetable Available!"
                        : lang === "ml"
                        ? "ശ്രദ്ധിക്കുക: പഴയ തീയതിയുള്ള ടൈംടേബിൾ!"
                        : "Heads Up: Outdated Exam Timetable!"}
                    </div>
                    <p className="mt-0.5 text-[11px] text-amber-900">
                      {timetableHealth.isOutdated
                        ? lang === "ml"
                          ? `നിലവിലെ ടൈംടേബിൾ (${activeTimetableName || "പരീക്ഷാ ടൈംടേബിൾ"} · ${timetableHealth.dateRangeLabelMl}) കഴിഞ്ഞുപോയ പരീക്ഷയുടേതാണ്. പുതിയ പരീക്ഷയ്ക്ക് ക്രമീകരിക്കുന്നതിന് മുമ്പ് ടൈംടേബിൾ പുതുക്കണോ?`
                          : `Active timetable (${activeTimetableName || "Exam Schedule"} · ${timetableHealth.dateRangeLabel}) has past exam dates. Update it before shuffling?`
                        : lang === "ml"
                        ? `നിങ്ങളുടെ സിലബസിൽ (${timetableHealth.newerBoardName}) ബോർഡ് പുതിയ ടൈംടേബിൾ അപ്ഡേറ്റ് ചെയ്തിട്ടുണ്ട്. പുതിയത് ലോഡ് ചെയ്ത് സീറ്റിംഗ് തയ്യാറാക്കണോ?`
                        : `Board published a newer timetable for ${timetableHealth.newerBoardName}. Load it before shuffling?`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {timetableHealth.hasNewerSuperAdminUpdate && onLoadNewerSuperAdminTimetable && (
                    <button
                      type="button"
                      onClick={() => {
                        onLoadNewerSuperAdminTimetable();
                        setShowShuffleChoiceModal(false);
                      }}
                      className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === "ml" ? "പുതിയ ടൈംടേബിൾ ലോഡ് ചെയ്യുക" : "Load New Timetable"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowShuffleChoiceModal(false);
                      onOpenTimetableModal();
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === "ml" ? "ടൈംടേബിൾ മാറ്റുക" : "Edit Timetable"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* PRE-SHUFFLE HALL PLANNER ADVISORY */}
            <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-950 leading-relaxed">
                  <div className="font-bold">
                    {lang === "ml" ? "ഹാൾ പ്ലാനർ പരിശോധിച്ചോ?" : "Checked Hall Planner?"}
                  </div>
                  <p className="mt-0.5 text-[11px] text-emerald-900">
                    {lang === "ml"
                      ? "കുട്ടികളെയും ഹാളുകളെയും കൃത്യമായി ക്രമീകരിക്കാൻ സീറ്റിംഗ് തയ്യാറാക്കുന്നതിന് മുമ്പ് ഹാൾ പ്ലാനർ പരിശോധിക്കുന്നത് നന്നായിരിക്കും."
                      : "Review hall capacity and daily hall availability in Hall Planner before generating seating."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowShuffleChoiceModal(false);
                  onOpenHallPlannerModal();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === "ml" ? "ഹാൾ പ്ലാനർ തുറക്കുക" : "Open Hall Planner"}</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {/* OPTION 1: FIXED SEAT (SAME SEAT EVERY DAY) */}
              <button
                type="button"
                onClick={() => {
                  setShowShuffleChoiceModal(false);
                  onOpenShuffleWarningModal();
                }}
                className="w-full text-left p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 hover:border-emerald-400 transition flex items-start gap-3.5 cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Shuffle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 leading-snug">
                    {lang === "ml"
                      ? "സ്ഥിര സീറ്റ് (എല്ലാ ദിവസവും ഒരേ സീറ്റ്)"
                      : "Fixed Seat (Same Seat Every Day)"}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700 mt-1 tabular-nums">
                    {lang === "ml"
                      ? "എല്ലാ പരീക്ഷാ ദിവസവും ഒരേ ഹാളും ഒരേ ബെഞ്ചും"
                      : "Same hall and bench across all exam days"}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {lang === "ml"
                      ? "എല്ലാ ക്ലാസ്സുകളെയും ഒന്നിച്ചു ക്രമീകരിക്കുന്നു. പരീക്ഷാ ദിവസങ്ങളിൽ കുട്ടികളുടെ ഇരിപ്പിടം മാറില്ല — എല്ലാ ദിവസവും ഒരേ സീറ്റിൽ തന്നെ ഇരിക്കും."
                      : "Seats all classes together once. Students keep the exact same hall and bench on every exam day."}
                  </p>
                </div>
              </button>

              {/* OPTION 2: TIMETABLE-BASED DAILY CHANGING SEATING (ALL DAYS AT ONCE) */}
              <button
                type="button"
                onClick={() => {
                  setShowShuffleChoiceModal(false);
                  onOpenBatchModal();
                }}
                className="w-full text-left p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/80 hover:border-indigo-400 transition flex items-start gap-3.5 cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-800 leading-snug">
                    {lang === "ml"
                      ? "ടൈംടേബിൾ പ്രകാരം ദിവസേന മാറുന്ന സീറ്റിംഗ് (എല്ലാ ദിവസത്തെയും)"
                      : "Timetable-Based Daily Seating (All Days)"}
                  </div>
                  <div className="text-[11px] font-bold text-indigo-700 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span>
                      {lang === "ml"
                        ? "ദിവസം 1 → ദിവസം 7 · ഇപ്പോൾ ഒറ്റ തവണ ചെയ്താൽ മതി"
                        : "Day 1 → Day 7 · One-time setup now"}
                    </span>
                    {totalStudents > totalSeatsCapacity * 0.9 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700">
                          {lang === "ml" ? "കൂടുതൽ അനുയോജ്യം" : "Recommended"}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {lang === "ml"
                      ? "ടൈംടേബിൾ പ്രകാരം അന്ന് പരീക്ഷയുള്ള കുട്ടികളെ മാത്രമേ ഹാളിൽ ഇരുത്തൂ. ഓരോ ദിവസവും കുട്ടികൾ വേറെ ഹാളുകളിലോ ഒരേ ഹാളിൽ തന്നെ വേറെ സ്ഥലങ്ങളിലോ ആയി മാറി ഇരിക്കും. ഇനി ദിവസവും വന്ന് ഈ ബട്ടൺ അമർത്തേണ്ടതില്ല — ഇപ്പോൾ ഒറ്റ ക്ലിക്ക് ചെയ്താൽ എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് മുൻകൂട്ടി തയ്യാറാകും."
                      : "Uses your timetable so only students with exams that day are seated across different halls or different spots in the same hall each day. Click once now — no need to tap daily."}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PARENT PORTAL PUBLISH CONTROLS FOR SEATING & TIMETABLE */}
      {(onToggleSeatingPublished || onToggleTimetablePublished) && (
        <div className="p-3.5 sm:p-4 bg-white border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print shadow-2xs">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                {lang === "ml"
                  ? "പാരന്റ് & ഉസ്താദ് പോർട്ടൽ പബ്ലിഷിംഗ്"
                  : "Parent & Usthad Portal Publishing"}
              </span>
              <span className="text-[11px] font-bold text-slate-500">
                · {seatingMode === "daily_shuffle" ? "ദിവസേന മാറുന്ന സീറ്റിംഗ്" : "സ്ഥിര സീറ്റ് രീതി"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === "ml"
                ? "പരീക്ഷാ ഹാൾ സീറ്റും ടൈംടേബിളും പബ്ലിഷ് ചെയ്താൽ മാത്രമേ രക്ഷിതാക്കൾക്ക് പോർട്ടലിൽ കാണാൻ കഴിയൂ."
                : "Seating hall/seat and exam timetable appear in Parent Portal only after publishing."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onToggleTimetablePublished && (
              <button
                type="button"
                onClick={onToggleTimetablePublished}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                  timetablePublished
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {timetablePublished
                    ? "✓ ടൈംടേബിൾ പബ്ലിഷ് ചെയ്തു"
                    : "ടൈംടേബിൾ പബ്ലിഷ് ചെയ്യുക"}
                </span>
              </button>
            )}
            {onToggleSeatingPublished && (
              <button
                type="button"
                onClick={onToggleSeatingPublished}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                  seatingPublished
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {seatingPublished
                    ? "✓ സീറ്റിംഗ് പബ്ലിഷ് ചെയ്തു"
                    : "സീറ്റിംഗ് പബ്ലിഷ് ചെയ്യുക"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* DAILY EXAM-DAY SHUFFLING BANNER */}
      {dailyShufflingResult && (
        <div className="p-4 sm:p-5 bg-indigo-50 border border-indigo-200 rounded-3xl flex flex-col gap-3 no-print shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 px-3 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0 tabular-nums whitespace-nowrap">
                {lang === "ml"
                  ? `ദിവസം ${dailyShufflingResult.dayNum}`
                  : `Day ${dailyShufflingResult.dayNum}`}
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-indigo-950 text-sm">
                  {lang === "ml"
                    ? `ടൈംടേബിൾ പ്രകാരം ദിവസേന മാറുന്ന സീറ്റിംഗ് (ദിവസം ${dailyShufflingResult.dayNum})`
                    : `Timetable Daily Seating Active (Day ${dailyShufflingResult.dayNum})`}
                </h2>
                <p className="text-xs text-indigo-800 mt-0.5">
                  {lang === "ml"
                    ? `ഇന്ന് പരീക്ഷയുള്ള ${dailyShufflingResult.studentCount} കുട്ടികൾ (${dailyShufflingResult.activeClasses.map((c) => formatClassLabel(c, lang)).join(", ")}) മാത്രം ഹാളുകളിൽ ക്രമീകരിച്ചിരിക്കുന്നു. താഴെ മറ്റു ദിവസങ്ങളിലെ സീറ്റിംഗ് പരിശോധിക്കാം.`
                    : `Seating active for ${dailyShufflingResult.studentCount} students with exams on Day ${dailyShufflingResult.dayNum}. Select any day below to view.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDailyShufflingResult(null);
                onChangeSeatingMode?.("fixed");
                triggerAllocation();
                onShowToast(
                  lang === "ml"
                    ? "എല്ലാ ദിവസവും ഒരേ സീറ്റ് (സ്ഥിര സീറ്റ് രീതി) സജീവമാക്കി."
                    : "Switched to Fixed All-Class seating view.",
                  "info"
                );
              }}
              className="min-h-[42px] px-4 bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-2xl text-xs font-bold transition shadow-2xs cursor-pointer shrink-0 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === "ml"
                  ? "സ്ഥിര സീറ്റ് രീതിയിലേക്ക് മാറുക"
                  : "Switch to Fixed Seat"}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 pt-2.5 border-t border-indigo-200/80 overflow-x-auto pb-1">
            <span className="text-[11px] font-bold text-indigo-900 shrink-0 mr-1">
              {lang === "ml" ? "ദിവസം മാറ്റുക:" : "Day:"}
            </span>
            {[1, 2, 3, 4, 5, 6, 7].map((dNum) => {
              const filteredStus = getFilteredStudentsForDay(dNum);
              const isCurrent = dailyShufflingResult.dayNum === dNum;
              const hasResult = batchResults[dNum];
              return (
                <button
                  key={dNum}
                  type="button"
                  onClick={() => {
                    if (filteredStus.length === 0) {
                      onShowToast(
                        lang === "ml"
                          ? `⚠️ ദിവസം ${dNum}-ലേക്ക് പരീക്ഷകൾ ഒന്നുമില്ല!`
                          : `⚠️ No exams scheduled for Day ${dNum}!`,
                        "warning"
                      );
                      return;
                    }
                    const res = hasResult
                      ? hasResult
                      : runSeatingAllocation(
                          filteredStus,
                          halls,
                          activeShift,
                          variationSeed + dNum,
                          lang,
                          dailyAllocationStrategy === "standard"
                            ? "standard_paired"
                            : "full_dispersion"
                        );
                    if (!hasResult) {
                      setBatchResults((prev) => ({ ...prev, [dNum]: res }));
                    }
                    onChangeSeatingMode?.("daily_shuffle");
                    setSeatingResult(res);
                    setDailyShufflingResult({
                      dayNum: dNum,
                      result: res,
                      activeClasses: Array.from(
                        new Set(filteredStus.map((s) => s.classLevel))
                      ),
                      studentCount: filteredStus.length,
                    });
                  }}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 tabular-nums whitespace-nowrap ${
                    isCurrent
                      ? "bg-indigo-600 text-white shadow-xs"
                      : filteredStus.length === 0
                      ? "bg-slate-200 text-slate-400 cursor-not-allowed opacity-60"
                      : "bg-white text-indigo-900 hover:bg-indigo-100 border border-indigo-200"
                  }`}
                >
                  <span>{lang === "ml" ? `ദിവസം ${dNum}` : `Day ${dNum}`}</span>
                  <span className="text-[10px] font-mono opacity-85">
                    ({filteredStus.length})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW SWITCHER: SIDE-BY-SIDE SEGMENTED TAB BAR (HALL GRID VS CLASS MATRIX) */}
      <div
        role="tablist"
        aria-label={lang === "ml" ? "കാണേണ്ട രീതി" : "Seating View Mode"}
        className="bg-slate-100 p-1 rounded-2xl border border-slate-200 grid grid-cols-2 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={seatingMatrixViewMode === "halls"}
          onClick={() => setSeatingMatrixViewMode("halls")}
          className={`min-h-[44px] px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 ${
            seatingMatrixViewMode === "halls"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
          }`}
        >
          <Building2
            className={`w-4 h-4 shrink-0 ${
              seatingMatrixViewMode === "halls"
                ? "text-white"
                : "text-slate-500"
            }`}
          />
          <span className="truncate">
            {lang === "ml" ? "ഹാൾ കാഴ്ച" : "Hall Grid View"}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={seatingMatrixViewMode === "classes"}
          onClick={() => setSeatingMatrixViewMode("classes")}
          className={`min-h-[44px] px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 ${
            seatingMatrixViewMode === "classes"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
          }`}
        >
          <GraduationCap
            className={`w-4 h-4 shrink-0 ${
              seatingMatrixViewMode === "classes"
                ? "text-white"
                : "text-slate-500"
            }`}
          />
          <span className="truncate">
            {lang === "ml" ? "ക്ലാസ്സ് പട്ടിക" : "Class Matrix"}
          </span>
        </button>
      </div>

      {seatingMatrixViewMode === "classes" ? (
        <ClassDivisionMatrix
          studentsWithMappedShifts={studentsWithMappedShifts}
          halls={halls}
          seatingResult={seatingResult}
          activeShift={activeShift}
          setActiveShift={setActiveShift}
          shiftsCount={shiftsCount}
          lang={lang}
          madrasaName={madrasaName}
          madrasaRegNo={madrasaRegNo}
          madrasaPlace={madrasaPlace}
          getClassColor={getClassColor}
          onNavigateToHalls={onNavigateToHalls}
        />
      ) : (
        <>
          {/* UNALLOCATED STUDENTS WARNING BANNER */}
          {seatingResult &&
            seatingResult.unallocatedStudents &&
            seatingResult.unallocatedStudents.length > 0 && (
              <div className="bg-rose-50 border border-rose-300 p-4 sm:p-5 rounded-3xl shadow-xs space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-rose-950 text-sm sm:text-base">
                        {lang === "ml"
                          ? `മുന്നറിയിപ്പ്: സീറ്റ് ലഭിക്കാത്ത ${seatingResult.unallocatedStudents.length} കുട്ടികൾ ഉണ്ട്`
                          : `Hazard Warning: ${seatingResult.unallocatedStudents.length} Unallocated Students`}
                      </h3>
                      <button
                        type="button"
                        onClick={onNavigateToHalls}
                        className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>
                          {lang === "ml"
                            ? "ഹാളുകൾ / ബെഞ്ചുകൾ കൂട്ടുക"
                            : "Add Hall / Benches"}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs text-rose-800 mt-1 leading-relaxed">
                      {lang === "ml"
                        ? "ഹാളുകളുടെ ശേഷി തികയാത്തതോ, Step 3-ൽ ഹാളുകൾക്ക് ക്ലാസ്/ഡിവിഷൻ നിയന്ത്രണങ്ങൾ നൽകിയിട്ടുള്ളതോ കാരണം താഴെ പറയുന്ന കുട്ടികൾക്ക് സീറ്റ് അലോക്കേറ്റ് ചെയ്യാൻ കഴിഞ്ഞിട്ടില്ല. അതിനാൽ ഇവർ പ്രിന്റൗട്ടുകളിൽ വരില്ല — ഹാളുകളുടെ ബെഞ്ചുകൾ കൂട്ടുകയോ ഹാൾ ക്ലാസ് നിയന്ത്രണങ്ങൾ പരിശോധിക്കുകയോ ചെയ്യുക."
                        : "Due to insufficient hall capacity or hall class/division restrictions in Step 3, these students could not be seated and will not appear in printouts. Please increase benches or review hall class/division restrictions."}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-rose-200/80">
                      {seatingResult.unallocatedStudents.map((st, sIdx) => (
                        <span
                          key={sIdx}
                          className="bg-white text-rose-950 border border-rose-200 px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1"
                        >
                          <span>{st.name}</span>
                          <span className="text-rose-600 font-mono text-[11px]">
                            ({st.classLevel} {st.division})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

          {/* MULTI-SHIFT SELECTOR (Visible when shiftsCount > 1) */}
          {shiftsCount > 1 && (
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-slate-900">
                    {lang === "ml"
                      ? "ഷിഫ്റ്റ് തിരിച്ചുള്ള സീറ്റിംഗ് വ്യൂ"
                      : "Shift-wise Seating View"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === "ml"
                      ? "ഒരേ ഹാളിൽ ഷിഫ്റ്റ് 1, ഷിഫ്റ്റ് 2 സീറ്റിംഗുകൾ പരിശോധിക്കാൻ താഴെ തിരഞ്ഞെടുക്കുക."
                      : "Switch between shifts to inspect independent seat allocations per shift."}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveShift("Shift 1")}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 tabular-nums ${
                      activeShift === "Shift 1"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-700 hover:bg-white"
                    }`}
                  >
                    <span>{lang === "ml" ? "ഷിഫ്റ്റ് 1" : "Shift 1"}</span>
                    <span
                      className={`text-[11px] font-mono ${
                        activeShift === "Shift 1"
                          ? "text-emerald-100"
                          : "text-slate-500"
                      }`}
                    >
                      ({shift1Count})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveShift("Shift 2")}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 tabular-nums ${
                      activeShift === "Shift 2"
                        ? "bg-purple-600 text-white shadow-xs"
                        : "text-slate-700 hover:bg-white"
                    }`}
                  >
                    <span>{lang === "ml" ? "ഷിഫ്റ്റ് 2" : "Shift 2"}</span>
                    <span
                      className={`text-[11px] font-mono ${
                        activeShift === "Shift 2"
                          ? "text-purple-100"
                          : "text-slate-500"
                      }`}
                    >
                      ({shift2Count})
                    </span>
                  </button>

                  {shiftsCount >= 3 && (
                    <button
                      type="button"
                      onClick={() => setActiveShift("Shift 3")}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 tabular-nums col-span-2 sm:col-span-1 ${
                        activeShift === "Shift 3"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "text-slate-700 hover:bg-white"
                      }`}
                    >
                      <span>{lang === "ml" ? "ഷിഫ്റ്റ് 3" : "Shift 3"}</span>
                      <span
                        className={`text-[11px] font-mono ${
                          activeShift === "Shift 3"
                            ? "text-blue-100"
                            : "text-slate-500"
                        }`}
                      >
                        ({shift3Count})
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SLIM FLOATING BOTTOM SWAP BAR (Thumb-Zone Friendly, Zero Top Viewport Clutter) */}
          {selectedSwapSeat && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="fixed bottom-[68px] md:bottom-5 left-3 right-3 md:left-1/2 md:-translate-x-1/2 md:max-w-2xl z-40 bg-slate-900 text-white px-4 py-3 rounded-2xl border border-slate-700 shadow-xl flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {selectedSwapSeat.seat.studentName}{" "}
                    <span className="text-slate-300 font-normal">
                      ({selectedSwapSeat.seat.studentClass} · #{selectedSwapSeat.seat.studentAdmissionNo})
                    </span>
                  </p>
                  <p className="text-[11px] text-emerald-300 truncate">
                    {lang === "ml"
                      ? "മാറ്റേണ്ട രണ്ടാമത്തെ സീറ്റിൽ തൊടുക"
                      : "Tap another seat to swap"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSwapSeat(null)}
                className="min-h-[40px] px-3.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold cursor-pointer transition shrink-0 whitespace-nowrap"
              >
                {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
              </button>
            </motion.div>
          )}

          {/* SWAP NOTIFICATION TOAST */}
          {swapNotification && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-bold shadow-xs ${
                swapNotification.type === "success"
                  ? "bg-emerald-50 text-emerald-950 border-emerald-200"
                  : swapNotification.type === "warning"
                  ? "bg-rose-50 text-rose-950 border-rose-200"
                  : "bg-indigo-50 text-indigo-950 border-indigo-200"
              }`}
            >
              <span className="leading-relaxed">{swapNotification.msg}</span>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                {lastSwapBackup && (
                  <button
                    type="button"
                    onClick={onUndoLastSwap}
                    className="min-h-[38px] px-3 bg-white hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold border border-slate-300 cursor-pointer flex items-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{lang === "ml" ? "പഴയപടിയാക്കുക" : "Undo Swap"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSwapNotification(null)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-black/5 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* CLASS COLOR CODES LEGEND & STATUS SUMMARY */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>
                    {lang === "ml"
                      ? "ക്ലാസ്സ് കളർ കോഡുകൾ"
                      : "Class Color Codes"}
                  </span>
                </span>
                <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>
                    {lang === "ml"
                      ? "സീറ്റുകൾ മാറ്റാൻ ടാപ്പ് ചെയ്യുക"
                      : "Tap any seat to swap"}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  Array.from(
                    new Set(studentsWithMappedShifts.map((s) => s.classLevel))
                  ) as string[]
                )
                  .sort((a, b) => {
                    const countA = studentsWithMappedShifts.filter(
                      (s) =>
                        s.classLevel === a &&
                        (shiftsMode === "single" || s.shift === activeShift)
                    ).length;
                    const countB = studentsWithMappedShifts.filter(
                      (s) =>
                        s.classLevel === b &&
                        (shiftsMode === "single" || s.shift === activeShift)
                    ).length;
                    if (countA > 0 && countB === 0) return -1;
                    if (countA === 0 && countB > 0) return 1;
                    const numA = parseInt(a.replace(/\D/g, ""), 10) || 0;
                    const numB = parseInt(b.replace(/\D/g, ""), 10) || 0;
                    return numA - numB;
                  })
                  .map((cl) => {
                    const color = getClassColor(cl);
                    const count = studentsWithMappedShifts.filter(
                      (s) =>
                        s.classLevel === cl &&
                        (shiftsMode === "single" || s.shift === activeShift)
                    ).length;
                    const assignedShift =
                      (classShiftMap[cl] as string) || "Shift 1";
                    const isCurrentShift = shiftsMode === "single" || count > 0;
                    return (
                      <div
                        key={cl}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold tabular-nums transition ${
                          isCurrentShift
                            ? color.card
                            : "bg-slate-50 border-slate-200 text-slate-400 opacity-60"
                        }`}
                        title={
                          isCurrentShift
                            ? `${cl}: ${count} ${
                                lang === "ml" ? "കുട്ടികൾ" : "students"
                              } (${activeShift})`
                            : `${cl}: ${assignedShift}`
                        }
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            isCurrentShift ? color.dot : "bg-slate-300"
                          } shrink-0`}
                        />
                        <span>{formatClassLabel(cl, lang)}</span>
                        <span className="font-mono text-[11px] opacity-80">
                          {isCurrentShift ? count : formatShiftLabel(assignedShift, lang)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Allocation Engine Status */}
            {seatingResult && (
              <div className="lg:col-span-5 bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-xs text-slate-800">
                    {lang === "ml"
                      ? "സീറ്റിംഗ് നിലവാരം"
                      : "Allocation Engine Status"}
                  </h3>
                  <span className="text-xs font-bold text-emerald-700 tabular-nums">
                    {activeShiftLabel} · {shiftStudentsTotal}{" "}
                    {lang === "ml" ? "കുട്ടികൾ" : "students"}
                  </span>
                </div>

                {seatingResult.warnings.length === 0 ? (
                  <div className="p-3 bg-emerald-50 text-emerald-900 rounded-2xl border border-emerald-200/80 flex items-center gap-2 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === "ml"
                        ? "എല്ലാ വിദ്യാർത്ഥികൾക്കും കൃത്യമായ മാനദണ്ഡങ്ങളോടെ സീറ്റുകൾ നൽകിയിട്ടുണ്ട്."
                        : "All students allocated cleanly under spacing rules."}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                    {seatingResult.warnings.map((w, i) => (
                      <div
                        key={i}
                        className="p-2.5 bg-amber-50 text-amber-900 rounded-xl border border-amber-200 flex items-start gap-2 text-[11px] leading-relaxed"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CRITICAL STRICT OVERCROWDED WARNING BANNER (> 4 STUDENTS PER BENCH) */}
          {ocBenches.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 sm:p-6 bg-rose-50 border-2 border-rose-400 rounded-3xl shadow-md space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-200 pb-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-rose-950 text-sm sm:text-base">
                      {lang === "ml"
                        ? "അതീവ ശ്രദ്ധയ്ക്ക്: ഒരു ബെഞ്ചിൽ 4-ൽ കൂടുതൽ വിദ്യാർത്ഥികൾ!"
                        : "Strict Warning: More than 4 students seated per bench"}
                    </h3>
                    <p className="text-xs text-rose-900 font-medium mt-1">
                      {lang === "ml"
                        ? `ആകെ ${ocBenches.length} ബെഞ്ചുകളിൽ 4-ൽ കൂടുതൽ കുട്ടികൾ ഇരിക്കുന്നുണ്ട്. ബെഞ്ചുകൾ കൂട്ടി പരിഹരിക്കാം.`
                        : `${ocBenches.length} benches have more than 4 students seated. Add benches to solve overcrowding.`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onSolveAllOvercrowdedHalls}
                  className="shrink-0 min-h-[44px] px-4 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold rounded-2xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-amber-300" />
                  <span>
                    {lang === "ml"
                      ? "എല്ലാം ഉടൻ പരിഹരിക്കുക"
                      : "Auto-Solve All Now"}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {ocBenches.map((ob, idx) => (
                  <div
                    key={idx}
                    className="bg-white p-4 rounded-2xl border border-rose-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-rose-100 pb-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                        <span>{ob.hallName}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-rose-700">
                          {lang === "ml"
                            ? `ബെഞ്ച് #${ob.benchNum}`
                            : `Bench #${ob.benchNum}`}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-rose-600 tabular-nums">
                        {ob.seatedCount}{" "}
                        {lang === "ml" ? "കുട്ടികൾ" : "Students"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {ob.overcrowdedSeats.map((os, osIdx) => (
                        <div
                          key={osIdx}
                          className="bg-amber-50 border border-amber-200 px-2 py-1 rounded-xl text-[11px] flex items-center gap-1.5 text-amber-950 font-semibold"
                        >
                          <span className="font-mono text-[10px] text-amber-800">
                            S{os.seatNum}
                          </span>
                          <span>{os.student.studentName}</span>
                          <span className="text-amber-700 font-mono text-[10px]">
                            ({os.student.studentClass})
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-600">
                        {lang === "ml"
                          ? `+${ob.extraBenchesNeededForHall} ബെഞ്ച് കൂടി ആവശ്യമാണ്`
                          : `Needs +${ob.extraBenchesNeededForHall} benches`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSolveOvercrowdedHall(
                            ob.hallId,
                            ob.extraBenchesNeededForHall
                          )
                        }
                        className="min-h-[40px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {lang === "ml"
                            ? `+${ob.extraBenchesNeededForHall} ബെഞ്ച് ചേർക്കുക`
                            : `Add +${ob.extraBenchesNeededForHall} & Solve`}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 bg-amber-100/80 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  {lang === "ml"
                    ? "ഒരു ബെഞ്ചിൽ പരമാവധി 2 മുതൽ 4 കുട്ടികൾ വരെ ഇരിക്കുന്നതാണ് ഏറ്റവും അനുയോജ്യം. മുകളിലുള്ള ബട്ടൺ ക്ലിക്ക് ചെയ്താൽ സിസ്റ്റം സ്വയം ആവശ്യമായ ബെഞ്ചുകൾ ചേർത്ത് പുനഃക്രമീകരിക്കും."
                    : "A maximum of 2 to 4 students per bench is recommended. Use the solve buttons above to automatically add benches and redistribute students."}
                </p>
              </div>
            </motion.div>
          )}

          {/* CRITICAL CAPACITY OVERFLOW ALERT BANNER */}
          {hasCapacityOverflowWarning && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 sm:p-5 bg-amber-50 rounded-3xl border border-amber-300 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-amber-950 text-sm sm:text-base">
                    {lang === "ml"
                      ? "കപ്പാസിറ്റി മുന്നറിയിപ്പ്: അധിക ബെഞ്ചുകൾ ക്രമീകരിച്ചു"
                      : "Hall Capacity Exceeded & Extra Benches Arranged"}
                  </h4>
                  <p className="text-xs text-amber-900 mt-1 leading-relaxed max-w-2xl">
                    {lang === "ml"
                      ? "ഹാളുകളിൽ നിശ്ചയിച്ചിരുന്ന സീറ്റുകളേക്കാൾ കൂടുതൽ കുട്ടികൾ ഉള്ളതിനാൽ 100% കുട്ടികൾക്കും സീറ്റ് ലഭിക്കുന്നതിനായി അധിക ബെഞ്ചുകൾ ക്രമീകരിച്ചിട്ടുണ്ട്."
                      : "Students exceeded declared hall capacity, so extra benches were automatically arranged to seat 100% of students."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
                <button
                  type="button"
                  onClick={onNavigateToHalls}
                  className="flex-1 md:flex-none min-h-[42px] px-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-2xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>
                    {lang === "ml" ? "ഹാളുകൾ ക്രമീകരിക്കുക" : "Manage Halls"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToPrinting()}
                  className="flex-1 md:flex-none min-h-[42px] px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>
                    {lang === "ml" ? "പ്രിന്റ് ലേബലുകൾ" : "Print Labels"}
                  </span>
                </button>
              </div>
            </motion.div>
          )}

          {/* PHYSICAL BENCHES SUMMARY BY HALL */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm sm:text-base">
                      {lang === "ml"
                        ? "ഹാൾ തിരിച്ചുള്ള ഭൗതിക ബെഞ്ചുകളുടെ കണക്ക്"
                        : "Physical Benches Summary by Hall"}
                    </h3>
                    <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
                      · {totalMadrasaPhysicalBenches}{" "}
                      {lang === "ml" ? "ബെഞ്ചുകൾ" : "Benches"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    {lang === "ml"
                      ? "പരീക്ഷയ്ക്ക് മുൻപ് ഓരോ ഹാളിലും താഴെ കാണിച്ച കൃത്യം എണ്ണം ബെഞ്ചുകൾ നിരത്തിയിട്ടുണ്ടെന്ന് ഉറപ്പുവരുത്തുക."
                      : "Ensure these exact physical bench counts are placed in each hall before exam day."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hasAnyOvercrowded && (
                  <button
                    type="button"
                    onClick={onSolveAllOvercrowdedHalls}
                    className="min-h-[42px] px-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {lang === "ml" ? "ബെഞ്ചുകൾ ശരിയാക്കുക" : "Fix Benches"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToPrinting({ target: "benchSummary" })
                  }
                  className="min-h-[42px] px-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {lang === "ml" ? "ലിസ്റ്റ് പ്രിന്റ് ചെയ്യുക" : "Print Bench List"}
                  </span>
                </button>
              </div>
            </div>

            {/* MOBILE CARD VIEW (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {benchSummary.map((hall, hIdx) => (
                <div
                  key={`${hall.hallId}-${hIdx}`}
                  className="p-4 space-y-3 bg-white"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-slate-900 truncate">
                        {hall.hallName}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {hall.totalStudentsInHall}{" "}
                        {lang === "ml" ? "കുട്ടികൾ" : "students"} (
                        {hall.boysCount}👦 + {hall.girlsCount}👧)
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSolveOvercrowdedHall(hall.hallId)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer border shrink-0 ${
                        hall.isOvercrowded
                          ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                      }`}
                    >
                      {hall.isOvercrowded
                        ? lang === "ml"
                          ? "പരിഹരിക്കുക"
                          : "Fix"
                        : lang === "ml"
                        ? "മാറ്റുക"
                        : "Adjust"}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-emerald-50 border border-emerald-200/70 rounded-xl py-2 px-2">
                      <span className="text-[10px] font-bold text-emerald-700 block">
                        {lang === "ml" ? "ആകെ ബെഞ്ച്" : "Total"}
                      </span>
                      <span className="text-base font-extrabold text-emerald-950 font-mono tabular-nums">
                        {hall.physicalBenches}
                      </span>
                    </div>
                    <div className="bg-blue-50 border border-blue-200/70 rounded-xl py-2 px-2">
                      <span className="text-[10px] font-bold text-blue-700 block">
                        {lang === "ml" ? "ആൺ" : "Boys"}
                      </span>
                      <span className="text-base font-extrabold text-blue-950 font-mono tabular-nums">
                        {hall.boysBenches}
                      </span>
                    </div>
                    <div className="bg-pink-50 border border-pink-200/70 rounded-xl py-2 px-2">
                      <span className="text-[10px] font-bold text-pink-700 block">
                        {lang === "ml" ? "പെൺ" : "Girls"}
                      </span>
                      <span className="text-base font-extrabold text-pink-950 font-mono tabular-nums">
                        {hall.girlsBenches}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <span className="text-slate-500 font-mono tabular-nums">
                      {lang === "ml" ? "ശരാശരി" : "Avg"}: {hall.avgDensity} (
                      {lang === "ml"
                        ? `പരമാവധി ${hall.maxDensity}`
                        : `max ${hall.maxDensity}`}
                      )
                    </span>
                    <span
                      className={`font-bold text-xs ${
                        hall.isOvercrowded
                          ? "text-rose-700"
                          : hall.isTight
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {hall.isOvercrowded
                        ? lang === "ml"
                          ? "അമിതഭാരം"
                          : "Overcrowded"
                        : hall.isTight
                        ? lang === "ml"
                          ? "കഷ്ടിച്ച് (5/ബെഞ്ച്)"
                          : "Compact (5/bench)"
                        : lang === "ml"
                        ? "സുഖകരം"
                        : "Comfortable"}
                    </span>
                  </div>
                </div>
              ))}

              <div className="p-4 bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-900 tabular-nums">
                <span>
                  {lang === "ml"
                    ? "ആകെ മദ്റസ കണക്ക്"
                    : "Total All Halls"}
                </span>
                <span>
                  {totalStudentsAllocatedSummary}{" "}
                  {lang === "ml" ? "കുട്ടികൾ" : "students"} ·{" "}
                  {totalMadrasaPhysicalBenches}{" "}
                  {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                </span>
              </div>
            </div>

            {/* DESKTOP TABLE VIEW (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="py-3 px-4">
                      {lang === "ml" ? "ഹാളിന്റെ പേര്" : "Hall Name"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "വിദ്യാർത്ഥികൾ" : "Students"}
                    </th>
                    <th className="py-3 px-4 text-center">
                      {lang === "ml" ? "ആകെ ബെഞ്ചുകൾ" : "Total Benches"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "ബോയ്സ് സൈഡ്" : "Boys Side"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "ഗേൾസ് സൈഡ്" : "Girls Side"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "ബെഞ്ച് നമ്പറിംഗ്" : "Bench Range"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "ഒരു ബെഞ്ചിൽ" : "Students/Bench"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "അവസ്ഥ" : "Status"}
                    </th>
                    <th className="py-3 px-3 text-center">
                      {lang === "ml" ? "നടപടി" : "Action"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {benchSummary.map((hall, hIdx) => (
                    <tr
                      key={`${hall.hallId}-${hIdx}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 text-sm">
                        {hall.hallName}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                        <div>
                          {hall.totalStudentsInHall}{" "}
                          {lang === "ml" ? "പേർ" : "std"}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          ({hall.boysCount}👦 + {hall.girlsCount}👧)
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 text-white font-mono font-bold text-sm rounded-xl">
                          <span>{hall.physicalBenches}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-900 font-mono font-bold text-xs rounded-xl">
                          <span>{hall.boysBenches}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-pink-50 border border-pink-200 text-pink-900 font-mono font-bold text-xs rounded-xl">
                          <span>{hall.girlsBenches}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[11px] text-slate-500">
                        {lang === "ml" ? hall.benchRange : hall.benchRangeEn}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-xs">
                        <span className="text-slate-800 font-bold">
                          {hall.avgDensity}
                        </span>{" "}
                        <span className="text-slate-400 text-[10px]">
                          (
                          {lang === "ml"
                            ? `പരമാവധി ${hall.maxDensity}`
                            : `max ${hall.maxDensity}`}
                          )
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {hall.isOvercrowded ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-800">
                            {lang === "ml" ? "അമിതഭാരം" : "Overcrowded"}
                          </span>
                        ) : hall.isTight ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-900">
                            {lang === "ml" ? "കഷ്ടിച്ച് (5)" : "Compact (5)"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            {lang === "ml" ? "സുഖകരം" : "Comfortable"}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onSolveOvercrowdedHall(hall.hallId)}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition cursor-pointer border ${
                            hall.isOvercrowded
                              ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600"
                              : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                          }`}
                        >
                          {hall.isOvercrowded
                            ? lang === "ml"
                              ? "പരിഹരിക്കുക"
                              : "Fix"
                            : lang === "ml"
                            ? "മാറ്റുക"
                            : "Adjust"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold border-t border-slate-300 text-slate-900 tabular-nums">
                    <td className="py-3 px-4">
                      {lang === "ml"
                        ? "ആകെ (മദ്റസ മുഴുവൻ)"
                        : "Total (All Halls)"}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-emerald-800">
                      {totalStudentsAllocatedSummary}{" "}
                      {lang === "ml" ? "കുട്ടികൾ" : "students"}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-3 py-1 bg-slate-900 text-white font-mono text-sm rounded-xl">
                        {totalMadrasaPhysicalBenches}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-blue-900">
                      {benchSummary.reduce(
                        (acc, h) => acc + (h.boysBenches || 0),
                        0
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-pink-900">
                      {benchSummary.reduce(
                        (acc, h) => acc + (h.girlsBenches || 0),
                        0
                      )}
                    </td>
                    <td className="py-3 px-3 text-center text-xs font-mono text-slate-500">
                      {benchSummary.length}{" "}
                      {lang === "ml" ? "ഹാളുകൾ" : "halls"}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-xs text-slate-700">
                      {totalMadrasaPhysicalBenches > 0
                        ? (
                            totalStudentsAllocatedSummary /
                            totalMadrasaPhysicalBenches
                          ).toFixed(1)
                        : "0"}{" "}
                      {lang === "ml" ? "ശരാശരി" : "avg"}
                    </td>
                    <td
                      colSpan={2}
                      className="py-3 px-3 text-right text-xs text-slate-500 font-medium"
                    >
                      {lang === "ml"
                        ? "പരീക്ഷയ്ക്ക് മുൻപ് ഉറപ്പാക്കുക"
                        : "Verify before exams"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="p-3.5 bg-amber-50/80 border-t border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                {lang === "ml"
                  ? "പ്രധാന അറിയിപ്പ്: പരീക്ഷയ്ക്ക് മുൻപായി മുകളിൽ കാണിച്ച കൃത്യം എണ്ണം ബെഞ്ചുകൾ അതാത് ഹാളുകളിൽ നിരത്തിയിട്ടുണ്ടെന്ന് ഉറപ്പുവരുത്തുക."
                  : "Important: Ensure the exact number of benches indicated above are physically placed in each hall before applying desk labels."}
              </span>
            </div>
          </div>

          {/* VISUAL GRID LAYOUT PER EXAM HALL */}
          <div className="space-y-6">
            {seatingResult?.allocations.map((alloc, allocIdx) => {
              const hallDetail = halls.find((h) => h.id === alloc.hallId);
              const N = alloc.benches.length;
              const benchOccupancies = alloc.benches.map(
                (row) => row.filter((s) => s.studentId).length
              );
              const maxDensity =
                benchOccupancies.length > 0
                  ? Math.max(...benchOccupancies)
                  : 0;
              const avgDensity =
                N > 0 ? (alloc.totalStudents / N).toFixed(1) : "0.0";
              const emptyBenchesCount = benchOccupancies.filter(
                (count) => count === 0
              ).length;

              let spacingRating =
                lang === "ml" ? "മികച്ച അകലം" : "Perfect spacing";
              let spacingColor =
                "text-emerald-800 bg-emerald-50 border-emerald-200";
              if (maxDensity >= 3) {
                spacingRating =
                  lang === "ml" ? "കുറഞ്ഞ അകലം" : "Moderate spacing";
                spacingColor = "text-amber-800 bg-amber-50 border-amber-200";
              }
              if (maxDensity >= 5) {
                spacingRating =
                  lang === "ml" ? "അകലം വളരെ കുറവ്" : "High Density";
                spacingColor = "text-rose-800 bg-rose-50 border-rose-200";
              }

              const hasBoys = alloc.benches.some((row) =>
                row.some((s) => s.studentGender === "Male")
              );
              const hasGirls = alloc.benches.some((row) =>
                row.some((s) => s.studentGender === "Female")
              );
              let zoneSummary = "";
              if (hasBoys && !hasGirls) {
                zoneSummary =
                  lang === "ml" ? "ആൺകുട്ടികൾ മാത്രം" : "Boys-Only Zone";
              } else if (hasGirls && !hasBoys) {
                zoneSummary =
                  lang === "ml" ? "പെൺകുട്ടികൾ മാത്രം" : "Girls-Only Zone";
              } else if (hasBoys && hasGirls) {
                zoneSummary =
                  lang === "ml"
                    ? "ആൺ & പെൺ (പ്രത്യേക ബെഞ്ചുകൾ)"
                    : "Boys & Girls (Separate Benches)";
              }

              const boysBenchList: {
                row: (typeof alloc.benches)[0];
                bIdx: number;
              }[] = [];
              const girlsBenchList: {
                row: (typeof alloc.benches)[0];
                bIdx: number;
              }[] = [];

              alloc.benches.forEach((row, bIdx) => {
                const rowHasBoys = row.some(
                  (s) =>
                    s.studentId &&
                    (s.studentGender === "Male" ||
                      (s.studentGender as any) === "Boy")
                );
                const rowHasGirls = row.some(
                  (s) =>
                    s.studentId &&
                    (s.studentGender === "Female" ||
                      (s.studentGender as any) === "Girl")
                );
                if (rowHasBoys && !rowHasGirls) {
                  boysBenchList.push({ row, bIdx });
                } else if (rowHasGirls && !rowHasBoys) {
                  girlsBenchList.push({ row, bIdx });
                } else if (rowHasBoys && rowHasGirls) {
                  const bCount = row.filter(
                    (s) => s.studentGender === "Male"
                  ).length;
                  const gCount = row.filter(
                    (s) => s.studentGender === "Female"
                  ).length;
                  if (bCount >= gCount) boysBenchList.push({ row, bIdx });
                  else girlsBenchList.push({ row, bIdx });
                } else {
                  if (boysBenchList.length <= girlsBenchList.length) {
                    boysBenchList.push({ row, bIdx });
                  } else {
                    girlsBenchList.push({ row, bIdx });
                  }
                }
              });

              const renderBenchCard = (
                row: (typeof alloc.benches)[0],
                bIdx: number,
                zoneBenchNum: number,
                zoneType: "boys" | "girls" | "continuous"
              ) => {
                const emptyCount = row.filter((s) => !s.studentId).length;
                const isBenchSpaced = emptyCount > 0 && emptyCount < row.length;
                const seatedStudents = row.filter((s) => s.studentId !== null);
                const isBenchOvercrowded = seatedStudents.length > 4;
                const extraBenchesNeeded = Math.max(
                  1,
                  Math.ceil(alloc.totalStudents / 4) - alloc.benches.length
                );

                const benchGenderAnalysis = evaluateBenchGender(row, students);
                const benchDensity = evaluateBenchDensity(row, row.length);
                const benchAnalysis = evaluateBenchSameClass(row);

                const isZoneSeries = deskMapNumberingMode === "zone_series";
                const benchMainNumber =
                  isZoneSeries && zoneType === "boys"
                    ? `👦 #${zoneBenchNum}`
                    : isZoneSeries && zoneType === "girls"
                    ? `👧 #${zoneBenchNum}`
                    : `#${bIdx + 1}`;
                const benchSubLabel =
                  isZoneSeries &&
                  (zoneType === "boys" || zoneType === "girls")
                    ? `(#B${bIdx + 1})`
                    : lang === "ml"
                    ? "ബെഞ്ച്"
                    : "Bench";

                return (
                  <div
                    key={`bench-${alloc.hallId}-${bIdx}`}
                    className={`p-2.5 sm:p-3.5 rounded-2xl border flex items-center justify-between gap-2 sm:gap-3 transition-all duration-200 ${
                      benchGenderAnalysis.hasGenderConflict
                        ? "bg-rose-50/90 border-2 border-rose-600 shadow-sm"
                        : isBenchOvercrowded
                        ? "bg-red-50/70 border-2 border-red-400 shadow-xs"
                        : benchAnalysis.isAdjacentConflict
                        ? "bg-rose-50/70 border-2 border-rose-500 shadow-xs"
                        : benchAnalysis.isSafeSpaced
                        ? "bg-white border-slate-200"
                        : benchAnalysis.isMildCaution
                        ? "bg-amber-50/60 border-2 border-amber-400/80"
                        : isBenchSpaced
                        ? "bg-white border-dashed border-slate-300"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    {/* Bench Left Rail */}
                    <div className="w-16 sm:w-22 shrink-0 border-r border-slate-200/70 pr-1.5 sm:pr-2 text-center">
                      <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block font-mono">
                        {benchSubLabel}
                      </span>
                      <strong
                        className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                          benchGenderAnalysis.hasGenderConflict
                            ? "text-rose-950"
                            : isBenchOvercrowded
                            ? "text-red-950"
                            : "text-slate-800"
                        }`}
                      >
                        {benchMainNumber}
                      </strong>

                      {/* Bench Capacity Stepper */}
                      <div className="inline-flex items-center justify-center gap-0.5 mt-1 bg-slate-100 px-1 py-0.5 rounded-lg border border-slate-200 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBenchCapacity(
                              alloc.hallId,
                              bIdx,
                              row.length - 1
                            )
                          }
                          disabled={row.length <= 1 || isSeatingLocked}
                          className="min-w-[22px] min-h-[24px] hover:bg-white rounded font-bold disabled:opacity-30 cursor-pointer flex items-center justify-center"
                          title="Decrease capacity"
                        >
                          -
                        </button>
                        <span className="font-mono font-bold text-slate-800 px-0.5 tabular-nums">
                          {row.length}p
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBenchCapacity(
                              alloc.hallId,
                              bIdx,
                              row.length + 1
                            )
                          }
                          disabled={row.length >= 7 || isSeatingLocked}
                          className="min-w-[22px] min-h-[24px] hover:bg-white rounded font-bold disabled:opacity-30 cursor-pointer flex items-center justify-center"
                          title="Increase capacity"
                        >
                          +
                        </button>
                      </div>

                      {/* Bench Status Badge */}
                      {benchGenderAnalysis.hasGenderConflict ? (
                        <div className="space-y-0.5 mt-1">
                          <span className="text-[8px] uppercase bg-rose-700 text-white font-bold px-1 py-0.5 rounded block leading-tight">
                            {lang === "ml" ? "ആൺ/പെൺ കലർന്നു" : "Gender Mix"}
                          </span>
                          <span className="text-[8px] text-rose-800 font-bold block">
                            {benchGenderAnalysis.boysCount}♂ +{" "}
                            {benchGenderAnalysis.girlsCount}♀
                          </span>
                        </div>
                      ) : isBenchOvercrowded ? (
                        <div className="space-y-1 mt-1">
                          <span className="text-[8px] uppercase bg-red-600 text-white font-bold px-1 py-0.5 rounded block leading-tight">
                            {lang === "ml"
                              ? `4+ (${seatedStudents.length})`
                              : `>4 (${seatedStudents.length})`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onSolveOvercrowdedHall(
                                alloc.hallId,
                                extraBenchesNeeded
                              )
                            }
                            className="w-full min-h-[26px] text-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-1 py-0.5 rounded-lg flex items-center justify-center gap-0.5 cursor-pointer"
                            title={
                              lang === "ml"
                                ? "ഈ ഹാളിലേക്ക് അധിക ബെഞ്ച് ചേർത്തു പരിഹരിക്കുക"
                                : "Add extra benches to fix"
                            }
                          >
                            <Zap className="w-2.5 h-2.5 text-amber-300" />
                            <span>
                              {lang === "ml" ? "പരിഹരിക്കുക" : "Fix"}
                            </span>
                          </button>
                        </div>
                      ) : benchAnalysis.isAdjacentConflict ? (
                        <span className="text-[8px] uppercase bg-rose-600 text-white font-bold px-1 py-0.5 rounded block mt-1 leading-tight">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സ്!" : "Adjacent Class"}
                        </span>
                      ) : benchAnalysis.isSafeSpaced ? (
                        <span className="text-[8px] uppercase bg-slate-200 text-slate-700 font-bold px-1 py-0.5 rounded block mt-1 leading-tight">
                          {lang === "ml" ? "അകലം ഉണ്ട്" : "Safe Ends"}
                        </span>
                      ) : benchAnalysis.isMildCaution ? (
                        <span className="text-[8px] uppercase bg-amber-400 text-amber-950 font-bold px-1 py-0.5 rounded block mt-1 leading-tight">
                          {lang === "ml"
                            ? `ഒരേ ക്ലാസ്സ് (${benchAnalysis.conflictingClass})`
                            : `${benchAnalysis.conflictingClass}`}
                        </span>
                      ) : benchDensity.level === "ideal" ? (
                        <span className="text-[8px] uppercase bg-emerald-100 text-emerald-900 font-bold px-1 py-0.5 rounded block mt-1 border border-emerald-200 leading-tight">
                          {lang === "ml" ? "2 പേർ (ഉത്തമം)" : "2 (Ideal)"}
                        </span>
                      ) : benchDensity.level === "safe" ? (
                        <span className="text-[8px] uppercase bg-sky-100 text-sky-900 font-bold px-1 py-0.5 rounded block mt-1 border border-sky-200 leading-tight">
                          {lang === "ml" ? "1 കുട്ടി" : "1 (Spaced)"}
                        </span>
                      ) : benchDensity.level === "moderate" ? (
                        <span className="text-[8px] uppercase bg-indigo-50 text-indigo-900 font-bold px-1 py-0.5 rounded block mt-1 border border-indigo-200 leading-tight">
                          3 {lang === "ml" ? "കുട്ടികൾ" : "Std"}
                        </span>
                      ) : benchDensity.level === "high" ? (
                        <span className="text-[8px] uppercase bg-amber-100 text-amber-950 font-bold px-1 py-0.5 rounded block mt-1 border border-amber-300 leading-tight">
                          4 {lang === "ml" ? "പേർ (പരമാവധി)" : "Max"}
                        </span>
                      ) : isBenchSpaced ? (
                        <span className="text-[8px] uppercase bg-slate-200 text-slate-700 font-bold px-1 py-0.5 rounded block mt-1">
                          {lang === "ml" ? "അകലമുണ്ട്" : "Spaced"}
                        </span>
                      ) : (
                        <span className="text-[8px] uppercase text-slate-400 font-bold block mt-1">
                          {seatedStudents.length > 0
                            ? `${seatedStudents.length} ${
                                lang === "ml" ? "പേർ" : "Seats"
                              }`
                            : lang === "ml"
                            ? "ഒഴിവ്"
                            : "Empty"}
                        </span>
                      )}
                    </div>

                    {/* Interactive Seats Grid */}
                    <div className="flex-1 min-w-0 overflow-x-auto pb-0.5">
                      <div
                        className="grid gap-1.5 sm:gap-2 min-w-0"
                        style={{
                          gridTemplateColumns: `repeat(${row.length}, minmax(${
                            row.length > 4 ? "68px" : "0"
                          }, 1fr))`,
                        }}
                      >
                        {row.map((seat, sIdx) => {
                          const allocated = seat.studentId !== null;
                          const classColor = getClassColor(seat.studentClass);
                          const seatKey = `${alloc.hallId}-${bIdx}-${sIdx}`;
                          const isSelectedForSwap =
                            selectedSwapSeat &&
                            selectedSwapSeat.hallId === alloc.hallId &&
                            selectedSwapSeat.benchIdx === bIdx &&
                            selectedSwapSeat.seatIdx === sIdx;
                          const isSeatOvercrowded = allocated && sIdx >= 4;
                          const isGenderConflictSeat =
                            allocated && benchGenderAnalysis.hasGenderConflict;
                          const isAdjacentConflict =
                            allocated &&
                            benchAnalysis.adjacentPairIndices.includes(sIdx);
                          const isMildCaution =
                            allocated &&
                            benchAnalysis.isMildCaution &&
                            seat.studentClass ===
                              benchAnalysis.conflictingClass;

                          return (
                            <motion.div
                              key={`slot-${alloc.hallId}-${bIdx}-${sIdx}`}
                              layout
                              initial={false}
                              animate={
                                isSelectedForSwap
                                  ? {
                                      scale: [1, 1.04, 1],
                                      boxShadow: [
                                        "0 0 0 2px rgba(79, 70, 229, 0.4)",
                                        "0 0 0 6px rgba(79, 70, 229, 0.75)",
                                        "0 0 0 2px rgba(79, 70, 229, 0.4)",
                                      ],
                                    }
                                  : isGenderConflictSeat
                                  ? {
                                      x: [0, -3, 3, -2, 2, 0],
                                      boxShadow: [
                                        "0 0 0 2px rgba(225, 29, 72, 0.6)",
                                        "0 0 0 5px rgba(225, 29, 72, 0.75)",
                                      ],
                                    }
                                  : isAdjacentConflict
                                  ? {
                                      x: [0, -3, 3, -2, 2, 0],
                                      boxShadow: [
                                        "0 0 0 2px rgba(244, 63, 94, 0.5)",
                                        "0 0 0 4px rgba(244, 63, 94, 0.7)",
                                      ],
                                    }
                                  : {
                                      scale: 1,
                                      rotate: 0,
                                      x: 0,
                                      boxShadow: "0 0 0 0px transparent",
                                    }
                              }
                              transition={{
                                duration: isSelectedForSwap
                                  ? 1.0
                                  : isGenderConflictSeat || isAdjacentConflict
                                  ? 0.5
                                  : 0.2,
                                repeat: isSelectedForSwap ? Infinity : 0,
                                ease: "easeOut",
                              }}
                              onClick={() =>
                                onSeatClickForSwap(
                                  alloc.hallId,
                                  bIdx,
                                  sIdx,
                                  seat
                                )
                              }
                              title={
                                allocated
                                  ? lang === "ml"
                                    ? `${seat.studentName} (${seat.studentClass}) - സീറ്റ് മാറ്റാൻ ടാപ്പ് ചെയ്യുക`
                                    : `${seat.studentName} (${seat.studentClass}) - Tap to swap seat`
                                  : lang === "ml"
                                  ? "ഒഴിവുള്ള സീറ്റ് - കുട്ടിയെ ഇവിടെ ഇരുത്താൻ ടാപ്പ് ചെയ്യുക"
                                  : "Empty seat - Tap to place selected student here"
                              }
                              className={`relative p-1.5 sm:p-2 rounded-xl border text-center transition-all duration-150 flex flex-col justify-center min-h-[78px] sm:min-h-[88px] cursor-pointer select-none group min-w-0 overflow-hidden ${
                                isSelectedForSwap
                                  ? "bg-indigo-50 border-2 border-indigo-600 ring-2 ring-indigo-400 z-20 shadow-lg"
                                  : isGenderConflictSeat
                                  ? "bg-rose-50 border-2 border-rose-600 shadow-sm"
                                  : isAdjacentConflict
                                  ? "bg-rose-50 border-2 border-rose-500 shadow-sm"
                                  : isMildCaution
                                  ? "bg-amber-50 border-amber-400"
                                  : isSeatOvercrowded
                                  ? "bg-amber-50 border-amber-300"
                                  : allocated
                                  ? `${classColor.card} hover:shadow-sm border-slate-300/80`
                                  : "bg-slate-50/70 border-dashed border-slate-300 text-slate-400 hover:border-indigo-400 hover:bg-indigo-50/30"
                              }`}
                            >
                              {isSelectedForSwap && (
                                <span className="absolute -top-1 -right-1 bg-indigo-600 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-bl-lg z-30 flex items-center gap-0.5 pointer-events-none">
                                  <ArrowLeftRight className="w-2.5 h-2.5" />
                                  <span>
                                    {lang === "ml" ? "മാറ്റുക" : "Swap"}
                                  </span>
                                </span>
                              )}

                              <motion.div
                                key={
                                  seat.studentId
                                    ? `student-${seat.studentId}`
                                    : `empty-slot-${seatKey}`
                                }
                                initial={{ scale: 0.9, opacity: 0.7 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.18, ease: "easeOut" }}
                                className="w-full flex flex-col justify-center"
                              >
                                {allocated ? (
                                  <>
                                    <div className="font-mono text-[9px] font-bold flex items-center justify-between text-slate-500 gap-0.5 shrink-0 tabular-nums">
                                      <span className="bg-white/80 px-1 rounded border border-slate-200/70">
                                        S{sIdx + 1}
                                      </span>
                                      <span className="font-bold text-slate-700 truncate">
                                        #{seat.studentAdmissionNo}
                                      </span>
                                    </div>

                                    <div
                                      title={seat.studentName}
                                      className="font-bold text-[11px] sm:text-xs text-slate-900 break-words line-clamp-2 mt-0.5 leading-tight text-center"
                                    >
                                      {seat.studentName}
                                    </div>

                                    <div className="flex items-center justify-center flex-wrap gap-0.5 sm:gap-1 mt-1">
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-mono font-bold text-[8px] sm:text-[10px] ${classColor.pill}`}
                                      >
                                        {seat.studentClass}
                                      </span>
                                      <span className="bg-white/90 text-slate-800 border border-slate-200 px-1 py-0.5 rounded font-bold text-[8px] sm:text-[9px]">
                                        {lang === "ml"
                                          ? `ഡിവി. ${seat.studentDivision}`
                                          : `D-${seat.studentDivision}`}
                                      </span>
                                      <span
                                        className={`text-[9px] px-1 py-0.5 rounded font-bold ${
                                          seat.studentGender === "Female"
                                            ? "bg-pink-100 text-pink-700"
                                            : "bg-blue-100 text-blue-700"
                                        }`}
                                      >
                                        {seat.studentGender === "Female"
                                          ? "♀"
                                          : "♂"}
                                      </span>
                                    </div>

                                    {isGenderConflictSeat && (
                                      <span className="text-[7.5px] uppercase bg-rose-700 text-white font-bold px-1 py-0.5 rounded block mt-0.5 leading-tight">
                                        {lang === "ml"
                                          ? seat.studentGender === "Female"
                                            ? "പെൺ (ആൺ ബെഞ്ച്)"
                                            : "ആൺ (പെൺ ബെഞ്ച്)"
                                          : "Gender Mixed"}
                                      </span>
                                    )}

                                    {isSeatOvercrowded && (
                                      <span className="text-[7.5px] uppercase bg-amber-500 text-amber-950 font-bold px-1 py-0.5 rounded block mt-0.5 leading-tight">
                                        {lang === "ml"
                                          ? `അധികം S${sIdx + 1}`
                                          : `Extra S${sIdx + 1}`}
                                      </span>
                                    )}

                                    {isAdjacentConflict &&
                                      !isGenderConflictSeat && (
                                        <span className="text-[7.5px] uppercase bg-rose-600 text-white font-bold px-1 py-0.5 rounded block mt-0.5 leading-tight">
                                          {lang === "ml"
                                            ? "തൊട്ടടുത്ത് ഒരേ ക്ലാസ്സ്!"
                                            : "Adjacent Same Class!"}
                                        </span>
                                      )}

                                    {isMildCaution &&
                                      !isAdjacentConflict &&
                                      !isGenderConflictSeat && (
                                        <span className="text-[7.5px] uppercase bg-amber-400 text-amber-950 font-bold px-1 py-0.5 rounded block mt-0.5 leading-tight">
                                          {lang === "ml"
                                            ? "ഒരേ ക്ലാസ്സ്"
                                            : "Same Class"}
                                        </span>
                                      )}
                                  </>
                                ) : (
                                  <>
                                    <span className="text-[9px] uppercase tracking-wider font-bold font-mono text-slate-400 block">
                                      {lang === "ml"
                                        ? `സീറ്റ് ${sIdx + 1}`
                                        : `Seat ${sIdx + 1}`}
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-400 block mt-0.5">
                                      {lang === "ml" ? "ഒഴിവ്" : "Empty"}
                                    </span>
                                    {selectedSwapSeat && (
                                      <span className="text-[8px] uppercase bg-indigo-100 text-indigo-800 font-bold px-1 py-0.5 rounded block mt-0.5">
                                        {lang === "ml"
                                          ? "ഇവിടെ മാറ്റുക"
                                          : "Place here"}
                                      </span>
                                    )}
                                  </>
                                )}
                              </motion.div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              };

              return (
                <div
                  key={`${alloc.hallId}-${alloc.shift || ""}-${allocIdx}`}
                  className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Hall Card Header */}
                  <div className="bg-slate-50 px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-base sm:text-lg">
                          {alloc.hallName}
                        </h3>
                        <span className="text-xs font-bold text-emerald-700 tabular-nums">
                          · {alloc.totalStudents}{" "}
                          {lang === "ml" ? "കുട്ടികൾ" : "Allocated"}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          · {activeShiftLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                        {hallDetail && (
                          <span>
                            {hallDetail.benchesCount}{" "}
                            {lang === "ml" ? "ബെഞ്ചുകൾ" : "Benches"} ·{" "}
                            {hallDetail.isAutomaticCapacity ||
                            hallDetail.benchCapacity === 0
                              ? lang === "ml"
                                ? "ഓട്ടോമാറ്റിക് സീറ്റ്"
                                : "Auto Seats"
                              : `${hallDetail.benchCapacity} ${
                                  lang === "ml" ? "സീറ്റ്/ബെഞ്ച്" : "seats/bench"
                                }`}
                          </span>
                        )}
                        {zoneSummary && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700">
                              {zoneSummary}
                            </span>
                          </>
                        )}
                        {(!hallDetail?.reservedShift ||
                          hallDetail.reservedShift === "None") &&
                          shiftsCount > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-indigo-700 font-medium">
                                {lang === "ml"
                                  ? "ഷെയേർഡ് ഹാൾ"
                                  : "Shared Hall"}
                              </span>
                            </>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {shiftsCount > 1 &&
                        (!hallDetail?.reservedShift ||
                          hallDetail.reservedShift === "None") && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveShift(
                                activeShift === "Shift 1"
                                  ? "Shift 2"
                                  : "Shift 1"
                              )
                            }
                            className="min-h-[42px] px-3.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 text-purple-600" />
                            <span>
                              {activeShift === "Shift 1"
                                ? lang === "ml"
                                  ? "ഷിഫ്റ്റ് 2 കാണുക"
                                  : "View Shift 2"
                                : lang === "ml"
                                ? "ഷിഫ്റ്റ് 1 കാണുക"
                                : "View Shift 1"}
                            </span>
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() =>
                          onNavigateToPrinting({
                            target: "visualSeatingMap",
                            hallId: alloc.hallId,
                          })
                        }
                        className="min-h-[42px] px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Printer className="w-4 h-4 text-indigo-100" />
                        <span>
                          {lang === "ml"
                            ? "ഡെസ്ക് മാപ്പ് പ്രിന്റ്"
                            : "Print Desk Map"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Hall Density Metrics Strip */}
                  <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/40 grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs tabular-nums">
                    <div className="bg-white p-3 rounded-2xl border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wide block">
                        {lang === "ml"
                          ? "ബെഞ്ചിൽ പരമാവധി"
                          : "Max / Bench"}
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-lg font-extrabold text-slate-900">
                          {maxDensity}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {lang === "ml" ? "കുട്ടികൾ" : "students"}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-2xl border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wide block">
                        {lang === "ml" ? "ശരാശരി സീറ്റുകൾ" : "Avg / Bench"}
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-lg font-extrabold text-slate-900">
                          {avgDensity}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {lang === "ml" ? "പേർ / ബെഞ്ച്" : "std / bench"}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-2xl border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wide block">
                        {lang === "ml"
                          ? "ഒഴിവുള്ള ബെഞ്ചുകൾ"
                          : "Empty Benches"}
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-lg font-extrabold text-slate-900">
                          {emptyBenchesCount}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          / {N} {lang === "ml" ? "ആകെ" : "total"}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-2xl border border-slate-200/80 flex flex-col justify-center">
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wide block mb-1">
                        {lang === "ml" ? "അകലം നിലവാരം" : "Spacing Rating"}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border text-center ${spacingColor}`}
                      >
                        {spacingRating}
                      </span>
                    </div>
                  </div>

                  {/* Bench Layout Grid & Mode Controls */}
                  <div className="p-3 sm:p-6 space-y-4">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-3 border-b border-dashed border-slate-200 pb-3">
                      <span className="text-[11px] font-bold font-mono tracking-wide text-slate-500 uppercase">
                        {lang === "ml"
                          ? "◀◀ ഹാളിന്റെ മുൻഭാഗം / സൂപ്രണ്ട് ബോർഡ് ◀◀"
                          : "◀◀ FRONT BOARD / SUPERINTENDENT DESK ◀◀"}
                      </span>

                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() => setMatrixZoneViewMode("zones")}
                            className={`min-h-[36px] px-3 rounded-lg transition cursor-pointer ${
                              matrixZoneViewMode === "zones"
                                ? "bg-slate-900 text-white shadow-2xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {lang === "ml" ? "സോൺ വ്യൂ" : "Side-by-Side"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setMatrixZoneViewMode("continuous")}
                            className={`min-h-[36px] px-3 rounded-lg transition cursor-pointer ${
                              matrixZoneViewMode === "continuous"
                                ? "bg-slate-900 text-white shadow-2xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {lang === "ml" ? "ഒറ്റ നിര" : "Continuous"}
                          </button>
                        </div>

                        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() =>
                              setDeskMapNumberingMode("zone_series")
                            }
                            className={`min-h-[36px] px-3 rounded-lg transition cursor-pointer ${
                              deskMapNumberingMode === "zone_series"
                                ? "bg-emerald-600 text-white shadow-2xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {lang === "ml" ? "2 സീരീസ്" : "2 Series"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeskMapNumberingMode("continuous")
                            }
                            className={`min-h-[36px] px-3 rounded-lg transition cursor-pointer ${
                              deskMapNumberingMode === "continuous"
                                ? "bg-emerald-600 text-white shadow-2xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {lang === "ml" ? "1 സീരീസ്" : "1 Series"}
                          </button>
                        </div>
                      </div>
                    </div>

                    {matrixZoneViewMode === "zones" ? (
                      <div
                        className={`grid grid-cols-1 lg:grid-cols-2 gap-4 transition-all duration-300 ${
                          isRecalculating
                            ? "opacity-40 scale-[0.99]"
                            : "opacity-100 scale-100"
                        }`}
                      >
                        {/* Boys Zone */}
                        <div className="space-y-3 bg-blue-50/40 p-3 sm:p-4 rounded-2xl border border-blue-200/80">
                          <div className="flex items-center justify-between border-b border-blue-200/80 pb-2 px-1">
                            <div className="flex items-center gap-2">
                              <span className="text-base">👦</span>
                              <div>
                                <h4 className="font-bold text-xs sm:text-sm text-blue-950 uppercase">
                                  {lang === "ml"
                                    ? "ആൺകുട്ടികളുടെ സോൺ"
                                    : "Boys Zone"}
                                </h4>
                                <span className="text-[11px] text-blue-700 font-semibold tabular-nums">
                                  {boysBenchList.length}{" "}
                                  {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] font-bold text-blue-800">
                              {deskMapNumberingMode === "zone_series"
                                ? lang === "ml"
                                  ? "സീരീസ് 1"
                                  : "Series 1"
                                : lang === "ml"
                                ? "1 സീരീസ്"
                                : "1 Series"}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {boysBenchList.length === 0 ? (
                              <div className="text-center py-8 text-slate-400 text-xs border border-dashed border-blue-200 rounded-2xl bg-white">
                                {lang === "ml"
                                  ? "ഈ ഹാളിൽ ആൺകുട്ടികളുടെ ബെഞ്ചുകളില്ല"
                                  : "No boys benches in this hall"}
                              </div>
                            ) : (
                              boysBenchList.map(({ row, bIdx }, zIdx) =>
                                renderBenchCard(row, bIdx, zIdx + 1, "boys")
                              )
                            )}
                          </div>
                        </div>

                        {/* Girls Zone */}
                        <div className="space-y-3 bg-pink-50/40 p-3 sm:p-4 rounded-2xl border border-pink-200/80">
                          <div className="flex items-center justify-between border-b border-pink-200/80 pb-2 px-1">
                            <div className="flex items-center gap-2">
                              <span className="text-base">👧</span>
                              <div>
                                <h4 className="font-bold text-xs sm:text-sm text-pink-950 uppercase">
                                  {lang === "ml"
                                    ? "പെൺകുട്ടികളുടെ സോൺ"
                                    : "Girls Zone"}
                                </h4>
                                <span className="text-[11px] text-pink-700 font-semibold tabular-nums">
                                  {girlsBenchList.length}{" "}
                                  {lang === "ml" ? "ബെഞ്ചുകൾ" : "benches"}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] font-bold text-pink-800">
                              {deskMapNumberingMode === "zone_series"
                                ? lang === "ml"
                                  ? "സീരീസ് 2"
                                  : "Series 2"
                                : lang === "ml"
                                ? "1 സീരീസ്"
                                : "1 Series"}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {girlsBenchList.length === 0 ? (
                              <div className="text-center py-8 text-slate-400 text-xs border border-dashed border-pink-200 rounded-2xl bg-white">
                                {lang === "ml"
                                  ? "ഈ ഹാളിൽ പെൺകുട്ടികളുടെ ബെഞ്ചുകളില്ല"
                                  : "No girls benches in this hall"}
                              </div>
                            ) : (
                              girlsBenchList.map(({ row, bIdx }, zIdx) =>
                                renderBenchCard(row, bIdx, zIdx + 1, "girls")
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`grid grid-cols-1 lg:grid-cols-2 gap-3 transition-all duration-300 ${
                          isRecalculating
                            ? "opacity-40 scale-[0.99]"
                            : "opacity-100 scale-100"
                        }`}
                      >
                        {alloc.benches.map((row, bIdx) =>
                          renderBenchCard(row, bIdx, bIdx + 1, "continuous")
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* STEP 4 COMPLETION NAVIGATION */}
      <EnterpriseStepFooter
        title={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 4: സീറ്റിംഗ് തയ്യാറാണ്"
            : "Step 4 Complete: Seating Matrix Configured"
        }
        subtitle={
          lang === "ml"
            ? "എല്ലാ കുട്ടികൾക്കും സീറ്റ് ക്രമീകരിച്ചു. ഇനി ലേബലുകളും ഹാൾ ടിക്കറ്റുകളും പ്രിന്റ് ചെയ്യാം."
            : "All students allocated cleanly. Proceed to print Desk Labels, Hall Tickets, and Registers."
        }
        backLabel={lang === "ml" ? "ഹാളുകൾ" : "Back: Halls"}
        onBack={onNavigateToHalls}
        nextLabel={lang === "ml" ? "അടുത്തത്: പ്രിന്റ് & PDF" : "Next: Print & PDF"}
        onNext={() => onNavigateToPrinting()}
        nextIcon={<Printer className="w-4 h-4 shrink-0" />}
      />
    </div>
  );
}
