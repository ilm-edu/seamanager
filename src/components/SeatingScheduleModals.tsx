import React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertTriangle,
  Shuffle,
  Calendar,
  X,
  Sparkles,
  CalendarDays,
  Info,
} from "lucide-react";
import { ExamHall, SeatingResult, Student } from "../types";
import { runSeatingAllocation } from "../seatingAlgorithm";
import {
  Language,
  formatClassLabel,
  formatShiftLabel,
} from "../translations";

export interface SeatingScheduleModalsProps {
  lang: Language;
  activeShift: string;
  showShuffleWarningModal: boolean;
  setShowShuffleWarningModal: React.Dispatch<React.SetStateAction<boolean>>;
  seatingStrategy: "full_dispersion" | "standard_paired";
  setSeatingStrategy: React.Dispatch<
    React.SetStateAction<"full_dispersion" | "standard_paired">
  >;
  autoLockAfterShuffle: boolean;
  setAutoLockAfterShuffle: React.Dispatch<React.SetStateAction<boolean>>;
  triggerAllocation: (explicitShuffle?: boolean) => void;
  showDailyShufflingModal: boolean;
  setShowDailyShufflingModal: React.Dispatch<React.SetStateAction<boolean>>;
  selectedDailyExamDay: number;
  setSelectedDailyExamDay: React.Dispatch<React.SetStateAction<number>>;
  dailyAllocationStrategy: "dispersion" | "standard";
  setDailyAllocationStrategy: React.Dispatch<
    React.SetStateAction<"dispersion" | "standard">
  >;
  getFilteredStudentsForDay: (dayNum: number) => Student[];
  halls: ExamHall[];
  variationSeed: number;
  setSeatingResult: React.Dispatch<React.SetStateAction<SeatingResult | null>>;
  setBatchResults: React.Dispatch<
    React.SetStateAction<Record<number, SeatingResult>>
  >;
  setSeatingMode: React.Dispatch<
    React.SetStateAction<"fixed" | "daily_shuffle">
  >;
  setDailyShufflingResult: React.Dispatch<
    React.SetStateAction<{
      dayNum: number;
      result: SeatingResult;
      activeClasses: string[];
      studentCount: number;
    } | null>
  >;
  showToast: (
    message: string,
    type?: "success" | "info" | "warning" | "error",
    title?: string
  ) => void;
  showBatchModal: boolean;
  setShowBatchModal: React.Dispatch<React.SetStateAction<boolean>>;
  batchStrategy: "dispersion" | "standard";
  setBatchStrategy: React.Dispatch<
    React.SetStateAction<"dispersion" | "standard">
  >;
  handleBatchGenerateAllDays: () => void;
}

export const SeatingScheduleModals: React.FC<SeatingScheduleModalsProps> = ({
  lang,
  activeShift,
  showShuffleWarningModal,
  setShowShuffleWarningModal,
  seatingStrategy,
  setSeatingStrategy,
  autoLockAfterShuffle,
  setAutoLockAfterShuffle,
  triggerAllocation,
  showDailyShufflingModal,
  setShowDailyShufflingModal,
  selectedDailyExamDay,
  setSelectedDailyExamDay,
  dailyAllocationStrategy,
  setDailyAllocationStrategy,
  getFilteredStudentsForDay,
  halls,
  variationSeed,
  setSeatingResult,
  setBatchResults,
  setSeatingMode,
  setDailyShufflingResult,
  showToast,
  showBatchModal,
  setShowBatchModal,
  batchStrategy,
  setBatchStrategy,
  handleBatchGenerateAllDays,
}) => {
  return (
    <>
      {/* SEATING SHUFFLE SAFETY WARNING MODAL (SAFEGUARD PRINTED STICKERS & HALL TICKETS) */}
      <AnimatePresence>
        {showShuffleWarningModal && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-amber-300 shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-xs text-rose-700 font-bold">
                    <span>{lang === "ml" ? "പ്രധാന ശ്രദ്ധയ്ക്ക്" : "Important Notice"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-500">{formatShiftLabel(activeShift, lang)}</span>
                  </div>
                  <h3 className="font-display font-bold text-slate-900 text-lg mt-0.5">
                    {lang === "ml"
                      ? "സ്ഥിര സീറ്റ് (എല്ലാ ദിവസവും ഒരേ സീറ്റ്) ക്രമീകരിക്കണോ?"
                      : "Generate Fixed Seat (Same Seat Every Day)?"}
                  </h3>
                </div>
              </div>

              <div className="p-4 bg-amber-50/90 border border-amber-300/80 rounded-xl space-y-2.5 text-xs text-amber-950 leading-relaxed">
                <p className="font-bold">
                  {lang === "ml"
                    ? "📢 ഇതിൽ എല്ലാ പരീക്ഷാ ദിവസങ്ങളിലും കുട്ടികൾക്ക് ഒരേ ഹാളും ഒരേ ബെഞ്ചും ആയിരിക്കും. നിങ്ങൾ ഇതിനകം സ്റ്റിക്കറുകളോ ഹാൾ ടിക്കറ്റുകളോ പ്രിന്റ് ചെയ്തിട്ടുണ്ടെങ്കിൽ:"
                    : "📢 Students keep the same hall and bench across all exam days. If you already printed desk stickers or hall tickets:"}
                </p>
                <div className="bg-white/80 p-3 rounded-lg border border-amber-200 space-y-1.5 text-[11px] font-medium text-slate-800">
                  <p>
                    {lang === "ml"
                      ? "• വീണ്ടും ക്രമീകരിച്ചാൽ കുട്ടികളുടെ സീറ്റ് സ്ഥാനങ്ങൾ പൂർണ്ണമായും മാറും."
                      : "• Recalculating will reassign student seat positions across benches."}
                  </p>
                  <p className="text-rose-700 font-bold">
                    {lang === "ml"
                      ? "• മുമ്പ് പ്രിന്റ് എടുത്ത സ്റ്റിക്കറുകൾ ഉണ്ടെങ്കിൽ അവ വീണ്ടും പ്രിന്റ് ചെയ്യേണ്ടി വരും."
                      : "• Previously printed stickers will be outdated and must be reprinted."}
                  </p>
                </div>
              </div>

              {/* Seating Arrangement Mode Selector inside Modal */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  {lang === "ml" ? "കുട്ടികളെ ഇരുത്തേണ്ട രീതി:" : "Seating Arrangement Style:"}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                    seatingStrategy === "full_dispersion"
                      ? "bg-emerald-50 border-emerald-400 ring-2 ring-emerald-200"
                      : "bg-white border-slate-200 hover:bg-slate-100"
                  }`}>
                    <input
                      type="radio"
                      name="shuffleStrategy"
                      value="full_dispersion"
                      checked={seatingStrategy === "full_dispersion"}
                      onChange={() => {
                        setSeatingStrategy("full_dispersion");
                        try { localStorage.setItem("madrasa_seating_strategy", "full_dispersion"); } catch (e) {}
                      }}
                      className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {lang === "ml" ? "ഒരേ ക്ലാസ്സുകാർ അടുത്തടുത്ത് ഇരിക്കാത്ത രീതി" : "Max Distance (Anti-Cheat)"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {lang === "ml" ? "കോപ്പിയടി തടയാൻ ഒരേ ക്ലാസ്സിലെ കുട്ടികളെ പരമാവധി അകലത്തിൽ ഇരുത്തുന്നു (ശുപാർശ ചെയ്യുന്നത്)." : "Maximum distance between same-class students."}
                      </div>
                    </div>
                  </label>

                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                    seatingStrategy === "standard_paired"
                      ? "bg-indigo-50 border-indigo-400 ring-2 ring-indigo-200"
                      : "bg-white border-slate-200 hover:bg-slate-100"
                  }`}>
                    <input
                      type="radio"
                      name="shuffleStrategy"
                      value="standard_paired"
                      checked={seatingStrategy === "standard_paired"}
                      onChange={() => {
                        setSeatingStrategy("standard_paired");
                        try { localStorage.setItem("madrasa_seating_strategy", "standard_paired"); } catch (e) {}
                      }}
                      className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {lang === "ml" ? "സാധാരണ ക്രമത്തിലുള്ള രീതി" : "Standard Paired"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {lang === "ml" ? "സാധാരണ ക്രമത്തിൽ ബെഞ്ചുകളിൽ ഇരുത്തുന്നു." : "Standard sequential bench pairing."}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Automatic Safety Lock Toggle Option */}
              <label className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-100/70 transition">
                <input
                  type="checkbox"
                  checked={autoLockAfterShuffle}
                  onChange={(e) => setAutoLockAfterShuffle(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-800 block">
                    {lang === "ml" ? "🔒 തയ്യാറാക്കിയ ശേഷം സീറ്റിംഗ് സ്വയം ലോക്ക് ചെയ്യുക" : "🔒 Automatically lock seating after generating"}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {lang === "ml" ? "പ്രിന്റ് എടുക്കുമ്പോൾ അറിയാതെ സീറ്റുകൾ മാറിപ്പോകാതിരിക്കാൻ സഹായിക്കും" : "Prevents accidental re-shuffles while printing"}
                  </span>
                </div>
              </label>

              {/* Action Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShuffleWarningModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക (പഴയ ക്രമം നിലനിർത്തുക)" : "Cancel (Keep Current Seating)"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowShuffleWarningModal(false);
                    triggerAllocation(true);
                  }}
                  className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-2xl text-xs shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>{lang === "ml" ? "അതെ, സ്ഥിര സീറ്റ് ക്രമീകരിക്കുക" : "Yes, Generate Fixed Seating"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DAILY EXAM-DAY SHUFFLING MODAL */}
      <AnimatePresence>
        {showDailyShufflingModal && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 text-indigo-800 rounded-2xl flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg">
                      {lang === "ml" ? "ഒരു ദിവസത്തെ മാത്രം ടൈംടേബിൾ സീറ്റിംഗ്" : "Single-Day Timetable Seating"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {lang === "ml"
                        ? "തിരഞ്ഞെടുത്ത ദിവസം പരീക്ഷയുള്ള ക്ലാസുകളിലെ കുട്ടികളെ മാത്രം ഹാളുകളിൽ ക്രമീകരിക്കുക."
                        : "Filter students by a day's exam timetable so only active classes are seated."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDailyShufflingModal(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-2xl transition cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Day Selector */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {lang === "ml" ? "പരീക്ഷാ ദിവസം തിരഞ്ഞെടുക്കുക:" : "Select Exam Day:"}
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map(dNum => (
                      <button
                        key={dNum}
                        type="button"
                        onClick={() => setSelectedDailyExamDay(dNum)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer border whitespace-nowrap ${
                          selectedDailyExamDay === dNum
                            ? "bg-indigo-600 text-white border-indigo-700 shadow-sm"
                            : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200"
                        }`}
                      >
                        {lang === "ml" ? `ദിവസം ${dNum}` : `Day ${dNum}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Allocation Strategy Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {lang === "ml" ? "കുട്ടികളെ ഇരുത്തേണ്ട രീതി തിരഞ്ഞെടുക്കുക:" : "Choose Seating Style:"}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      dailyAllocationStrategy === "dispersion" ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="dailyStrategy"
                        value="dispersion"
                        checked={dailyAllocationStrategy === "dispersion"}
                        onChange={() => setDailyAllocationStrategy("dispersion")}
                        className="mt-0.5 text-emerald-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സുകാർ അടുത്തടുത്ത് ഇരിക്കാത്ത രീതി" : "Max Distance (Anti-Cheat)"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സിലെ കുട്ടികൾ അടുത്തടുത്ത് വരാത്ത ഏറ്റവും സുരക്ഷിതമായ രീതി." : "Maximum separation between students of same class."}
                        </div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      dailyAllocationStrategy === "standard" ? "bg-indigo-50 border-indigo-300 ring-2 ring-indigo-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="dailyStrategy"
                        value="standard"
                        checked={dailyAllocationStrategy === "standard"}
                        onChange={() => setDailyAllocationStrategy("standard")}
                        className="mt-0.5 text-indigo-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിലുള്ള രീതി" : "Standard Sequential"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിൽ ബെഞ്ചുകളിൽ ഇരുത്തുന്ന ലളിതമായ രീതി." : "Standard linear sequential sorting order."}
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Summary of Active Classes for Selected Day */}
                {(() => {
                  const filteredStus = getFilteredStudentsForDay(selectedDailyExamDay);
                  const activeClsSet: string[] = Array.from(new Set(filteredStus.map((s: { classLevel: string }) => String(s.classLevel))));
                  return (
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span>
                          {lang === "ml"
                            ? `ദിവസം ${selectedDailyExamDay} · പരീക്ഷയുള്ള ക്ലാസുകളും കുട്ടികളും`
                            : `Day ${selectedDailyExamDay} · Active Exam Classes`}
                        </span>
                        <span className="text-indigo-700 font-bold tabular-nums">{filteredStus.length} {lang === "ml" ? "കുട്ടികൾ" : "Students"}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeClsSet.length > 0 ? (
                          activeClsSet.map((c) => (
                            <span key={c} className="px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-800 font-bold text-xs shadow-2xs">
                              {formatClassLabel(c, lang)}
                            </span>
                          ))
                        ) : (
                          <span className="text-rose-600 font-bold">
                            {lang === "ml" ? "⚠️ ഈ ദിവസത്തേക്ക് ടൈംടേബിളിൽ പരീക്ഷയുള്ള ക്ലാസുകൾ ഇല്ല." : "⚠️ No classes scheduled for exam on this day in timetable."}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowDailyShufflingModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const filteredStus = getFilteredStudentsForDay(selectedDailyExamDay);
                    if (filteredStus.length === 0) {
                      showToast(
                        lang === "ml" ? "⚠️ ഈ ദിവസത്തേക്ക് പരീക്ഷയുള്ള കുട്ടികൾ ലഭ്യമല്ല!" : "⚠️ No students found with exams on this day!",
                        "warning"
                      );
                      return;
                    }
                    try {
                      const strategyMode = dailyAllocationStrategy === "standard" ? "standard_paired" : "full_dispersion";
                      const res = runSeatingAllocation(filteredStus, halls, activeShift, variationSeed, lang, strategyMode);
                      setSeatingResult(res);
                      setBatchResults((prev) => ({ ...prev, [selectedDailyExamDay]: res }));
                      setSeatingMode("daily_shuffle");
                      setDailyShufflingResult({
                        dayNum: selectedDailyExamDay,
                        result: res,
                        activeClasses: Array.from(new Set(filteredStus.map(s => s.classLevel))),
                        studentCount: filteredStus.length
                      });
                      setShowDailyShufflingModal(false);
                      showToast(
                        lang === "ml"
                          ? `✨ ദിവസം ${selectedDailyExamDay}-ലെ പരീക്ഷാ ക്ലാസുകൾക്കുള്ള സീറ്റിംഗ് തയ്യാറാക്കി! (${filteredStus.length} കുട്ടികൾ)`
                          : `✨ Daily seating for Day ${selectedDailyExamDay} successfully generated! (${filteredStus.length} students)`,
                        "success",
                        lang === "ml" ? "സീറ്റിംഗ് തയ്യാറായി" : "Daily Seating Complete"
                      );
                    } catch (err) {
                      console.error("Daily allocation error:", err);
                      showToast(lang === "ml" ? "സീറ്റിംഗ് തയ്യാറാക്കുന്നതിൽ പിഴവ് സംഭവിച്ചു" : "Error generating daily allocation", "error");
                    }
                  }}
                  className="min-h-[44px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{lang === "ml" ? `ദിവസം ${selectedDailyExamDay} സീറ്റിംഗ് തയ്യാറാക്കുക` : `Generate Day ${selectedDailyExamDay} Seating`}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BATCH 7-DAY EXAM SEATING GENERATION MODAL */}
      <AnimatePresence>
        {showBatchModal && (
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 text-indigo-800 rounded-2xl flex items-center justify-center shrink-0">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg">
                      {lang === "ml"
                        ? "ടൈംടേബിൾ പ്രകാരം ദിവസേന മാറുന്ന സീറ്റിംഗ് (എല്ലാ ദിവസത്തെയും)"
                        : "Timetable-Based Daily Seating (All Days at Once)"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === "ml"
                        ? "ഇപ്പോൾ ഒരു തവണ ചെയ്താൽ മതി — 1 മുതൽ 7 വരെയുള്ള എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് ഒന്നിച്ച് തയ്യാറാകും."
                        : "Click once now to schedule rotating daily seats for all exam days (Day 1–7)."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-2xl transition cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {lang === "ml" ? "കുട്ടികളെ ഇരുത്തേണ്ട രീതി തിരഞ്ഞെടുക്കുക:" : "Choose Seating Style:"}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      batchStrategy === "dispersion" ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="batchStrategy"
                        value="dispersion"
                        checked={batchStrategy === "dispersion"}
                        onChange={() => setBatchStrategy("dispersion")}
                        className="mt-0.5 text-emerald-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "ഒരേ ക്ലാസ്സുകാർ അടുത്തടുത്ത് ഇരിക്കാത്ത രീതി" : "Max Distance (Anti-Cheat)"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "കോപ്പിയടി തടയാൻ ഒരേ ക്ലാസ്സിലെ കുട്ടികളെ പരമാവധി അകലത്തിൽ ഇരുത്തുന്നു (ശുപാർശ ചെയ്യുന്നത്)." : "Maximum separation between students of same class."}
                        </div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      batchStrategy === "standard" ? "bg-indigo-50 border-indigo-300 ring-2 ring-indigo-200" : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}>
                      <input
                        type="radio"
                        name="batchStrategy"
                        value="standard"
                        checked={batchStrategy === "standard"}
                        onChange={() => setBatchStrategy("standard")}
                        className="mt-0.5 text-indigo-600"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിലുള്ള രീതി" : "Standard Sequential"}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ml" ? "സാധാരണ ക്രമത്തിൽ ബെഞ്ചുകളിൽ ഇരുത്തുന്ന ലളിതമായ രീതി." : "Standard linear sequential sorting order."}
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-200 text-xs text-indigo-950 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-indigo-700 shrink-0" />
                    <span>{lang === "ml" ? "ഇത് എങ്ങനെയാണ് പ്രവർത്തിക്കുന്നത്?" : "How Does This Work?"}</span>
                  </div>
                  <p className="text-indigo-900 leading-relaxed">
                    {lang === "ml"
                      ? "ടൈംടേബിൾ നോക്കി ഓരോ ദിവസവും പരീക്ഷയുള്ള ക്ലാസുകളെ മാത്രം തിരഞ്ഞെടുക്കുന്നു. ദിവസവും കുട്ടികളുടെ ഇരിപ്പിടം വേറെ ഹാളുകളിലേക്കോ, ഒരേ ഹാളിൽ തന്നെ വേറെ സ്ഥലങ്ങളിലേക്കോ മാറ്റി ക്രമീകരിക്കും. ഇനി ഓരോ ദിവസവും വന്ന് വീണ്ടും അമർത്തേണ്ടതില്ല — ഇപ്പോൾ ഒറ്റ തവണ ചെയ്താൽ 1 മുതൽ 7 വരെയുള്ള എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് ഒന്നിച്ച് റെഡിയാകും."
                      : "The system reads your timetable for every exam day (Day 1–7), seats only students who have exams that day, and rotates halls or bench positions across days. One single click schedules every day in advance — no need to tap daily."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleBatchGenerateAllDays}
                  className="min-h-[44px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{lang === "ml" ? "എല്ലാ ദിവസത്തെയും സീറ്റിംഗ് ഇപ്പോൾ തയ്യാറാക്കുക" : "Schedule All Exam Days Now"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
