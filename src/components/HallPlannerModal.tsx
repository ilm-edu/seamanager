import React, { useState } from "react";
import { X, Check } from "lucide-react";
import { ExamHall } from "../types";

interface HallPlannerModalProps {
  lang?: "en" | "ml";
  halls: ExamHall[];
  hallDayMapping: Record<number, string[]>;
  setHallDayMapping: (mapping: Record<number, string[]>) => void;
  maxDays: number;
  onClose: () => void;
}

export default function HallPlannerModal({
  lang = "ml",
  halls,
  hallDayMapping,
  setHallDayMapping,
  maxDays,
  onClose
}: HallPlannerModalProps) {
  const [mapping, setMapping] = useState<Record<number, string[]>>(() => {
    const initialMapping = { ...hallDayMapping };
    for (let day = 1; day <= maxDays; day++) {
      if (!initialMapping[day]) {
        initialMapping[day] = halls.map(h => h.id);
      }
    }
    return initialMapping;
  });

  const toggleHall = (day: number, hallId: string) => {
    const currentHalls = mapping[day] || [];
    const newHalls = currentHalls.includes(hallId)
      ? currentHalls.filter(id => id !== hallId)
      : [...currentHalls, hallId];
    setMapping(prev => ({ ...prev, [day]: newHalls }));
  };

  const save = () => {
    setHallDayMapping(mapping);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 no-print">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-xl flex flex-col">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex justify-between items-start gap-3 bg-slate-50">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {lang === "ml" ? "ദിവസം തിരിച്ചുള്ള ഹാൾ പ്ലാനർ" : "Hall Planner"}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {lang === "ml"
                ? "ഓരോ പരീക്ഷാ ദിവസവും ഉപയോഗിക്കേണ്ട ഹാളുകൾ തിരഞ്ഞെടുക്കുക."
                : "Select which exam halls should be used on each exam day."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "ml" ? "അടയ്ക്കുക" : "Close"}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-slate-200 text-slate-600 rounded-xl transition cursor-pointer shrink-0"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 items-center">
            {Array.from({ length: maxDays }).map((_, idx) => {
              const day = idx + 1;
              return (
                <React.Fragment key={day}>
                  <div className="font-bold text-xs sm:text-sm text-slate-800 py-2 whitespace-nowrap tabular-nums">
                    {lang === "ml" ? `ദിവസം ${day}` : `Day ${day}`}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {halls.map(hall => {
                      const isSelected = (mapping[day] || []).includes(hall.id);
                      return (
                        <button
                          key={hall.id}
                          type="button"
                          onClick={() => toggleHall(day, hall.id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? "bg-emerald-600 text-white border-emerald-700"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          {hall.name}
                        </button>
                      );
                    })}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>
        <div className="p-4 sm:p-5 border-t border-slate-200 flex justify-end gap-2.5 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 text-xs sm:text-sm font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition cursor-pointer"
          >
            {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={save}
            className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-2 transition cursor-pointer"
          >
            <Check size={18} />
            <span>{lang === "ml" ? "പ്ലാൻ സേവ് ചെയ്യുക" : "Save Plan"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
