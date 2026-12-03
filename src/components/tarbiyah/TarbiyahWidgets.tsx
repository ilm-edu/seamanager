import React from "react";
import { Star, Sparkles } from "lucide-react";
import { TarbiyahMcqOption, TarbiyahQuestion } from "../../types";

export const renderQuestionInputWidget = (
  q: TarbiyahQuestion,
  currentVal: number | undefined,
  onChange: (val: number) => void,
  themeDark: boolean
) => {
  const hasVal = typeof currentVal === "number" && !Number.isNaN(currentVal);
  const numVal = hasVal ? currentVal : 0;

  // 1. STARS (1..10 stars mapped proportionally to maxPoints, 44px touch target)
  if (q.answerType === "stars") {
    const legacyPps = q.pointsPerStar != null ? Math.max(1, Number(q.pointsPerStar) || 1) : null;
    const starCount = Math.min(
      10,
      Math.max(
        1,
        Number(q.starCount) ||
          (legacyPps ? Math.min(Math.max(1, Math.round((Number(q.maxPoints) || 5) / legacyPps)), 10) : 5)
      )
    );
    const effMax =
      legacyPps !== null && !(Number(q.maxPoints) > 0)
        ? starCount * legacyPps
        : Math.max(1, Number(q.maxPoints) || (legacyPps ? starCount * legacyPps : starCount));

    const pointsForStar = (starNum: number): number => {
      if (starNum === starCount) return effMax;
      if (legacyPps !== null && effMax === starCount * legacyPps) {
        return starNum * legacyPps;
      }
      if (effMax < starCount) {
        return Number(((starNum / starCount) * effMax).toFixed(1));
      }
      return Math.round((starNum / starCount) * effMax);
    };

    return (
      <div className="space-y-1.5 pt-1">
        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: starCount }, (_, i) => i + 1).map((starNum) => {
            const starPts = pointsForStar(starNum);
            const active = hasVal && numVal >= starPts;
            return (
              <button
                key={starNum}
                type="button"
                onClick={() => onChange(starPts)}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition cursor-pointer ${
                  active
                    ? themeDark
                      ? "bg-amber-950/50 border-amber-600/60 text-amber-400"
                      : "bg-amber-50 border-amber-300 text-amber-500"
                    : themeDark
                      ? "bg-slate-900 border-slate-800 text-slate-600 hover:text-slate-400"
                      : "bg-white border-slate-200 text-slate-300 hover:text-slate-400"
                }`}
                title={`${starNum} ⭐ (${starPts} pt)`}
              >
                <Star className={`w-5 h-5 ${active ? "fill-current" : ""}`} />
              </button>
            );
          })}
        </div>
        {effMax !== starCount && (
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            ആകെ {starCount} ⭐ · പരമാവധി {effMax} pt
          </div>
        )}
      </div>
    );
  }

  // 2. NAMAZ OPTIONS (ജമാഅത്ത്, അദാഅ്, ഖളാഅ്, ഉപേക്ഷിച്ചു)
  if (q.answerType === "namaz_options") {
    const defaultNamazOptions: TarbiyahMcqOption[] = [
      { label: "jamaath", labelMl: "ജമാഅത്തായി പള്ളിയിൽ", points: 10 },
      { label: "adaa", labelMl: "കൃത്യസമയത്ത് അദാആയി", points: 7 },
      { label: "qaza", labelMl: "ഖളാആയി നിസ്കരിച്ചു", points: 4 },
      { label: "missed", labelMl: "ഉപേക്ഷിച്ചു / നിർവ്വഹിച്ചില്ല", points: 0 },
    ];
    const opts = q.options && q.options.length > 0 ? q.options : defaultNamazOptions;
    const styles = [
      {
        icon: "🕌",
        activeCls: "bg-emerald-600 text-white border-emerald-500",
        idleCls: themeDark
          ? "bg-slate-900 text-emerald-300 border-slate-800 hover:border-emerald-700"
          : "bg-white text-emerald-800 border-slate-200 hover:border-emerald-300",
      },
      {
        icon: "⏰",
        activeCls: "bg-emerald-600 text-white border-emerald-500",
        idleCls: themeDark
          ? "bg-slate-900 text-emerald-300 border-slate-800 hover:border-emerald-700"
          : "bg-white text-emerald-800 border-slate-200 hover:border-emerald-300",
      },
      {
        icon: "⏳",
        activeCls: "bg-amber-600 text-white border-amber-500",
        idleCls: themeDark
          ? "bg-slate-900 text-amber-300 border-slate-800 hover:border-amber-700"
          : "bg-white text-amber-800 border-slate-200 hover:border-amber-300",
      },
      {
        icon: "✕",
        activeCls: "bg-rose-600 text-white border-rose-500",
        idleCls: themeDark
          ? "bg-slate-900 text-rose-300 border-slate-800 hover:border-rose-700"
          : "bg-white text-rose-800 border-slate-200 hover:border-rose-300",
      },
    ];

    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        {opts.map((opt, idx) => {
          const isSelected = hasVal && currentVal === opt.points;
          const st = styles[idx % styles.length];
          return (
            <button
              key={`${opt.label || opt.labelMl}_${idx}`}
              type="button"
              onClick={() => onChange(opt.points)}
              className={`min-h-[48px] px-2.5 py-2 rounded-xl text-xs font-bold transition border cursor-pointer flex flex-col items-center justify-center text-center gap-1 ${
                isSelected ? st.activeCls : st.idleCls
              }`}
            >
              <span className="font-extrabold leading-tight line-clamp-2">
                {st.icon} {opt.labelMl || opt.label}
              </span>
              <span className={`text-[11px] font-mono tabular-nums ${isSelected ? "opacity-95" : "text-slate-500 dark:text-slate-400"}`}>
                {opt.points} pt
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  // 3. MCQ POINTS
  if (q.answerType === "mcq_points" && q.options && q.options.length > 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        {q.options.map((opt, oIdx) => {
          const isSelected = hasVal && currentVal === opt.points;
          return (
            <button
              key={`${opt.label || opt.labelMl}_${oIdx}`}
              type="button"
              onClick={() => onChange(opt.points)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-left transition border cursor-pointer flex items-center justify-between gap-2 ${
                isSelected
                  ? "bg-emerald-600 text-white border-emerald-500"
                  : themeDark
                    ? "bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-700"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="truncate">{opt.labelMl || opt.label}</span>
              <span className={`text-[11px] font-mono font-bold shrink-0 tabular-nums ${isSelected ? "text-emerald-50" : "text-emerald-700 dark:text-emerald-400"}`}>
                {opt.points} pt
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  // 4. EMOJI SLIDER
  if (q.answerType === "slider") {
    const max = q.maxPoints || 10;
    const step = Math.max(1, Number(q.stepSize) || 1);
    const ratio = max > 0 ? numVal / max : 0;
    const defaultTiers = ["ശ്രദ്ധിക്കണം", "ശരാശരി", "നല്ലത്", "വളരെ നല്ലത്", "അത്യുത്തമം"];
    const tiers = Array.isArray(q.tierLabels) && q.tierLabels.length >= 5 ? q.tierLabels : defaultTiers;
    const emoji = ratio >= 0.9 ? "🌟" : ratio >= 0.75 ? "😃" : ratio >= 0.5 ? "🙂" : ratio >= 0.25 ? "😐" : "😟";
    const labelText =
      ratio >= 0.9 ? tiers[4] :
      ratio >= 0.75 ? tiers[3] :
      ratio >= 0.5 ? tiers[2] :
      ratio >= 0.25 ? tiers[1] :
      tiers[0];
    const midSnap = Math.min(max, Math.round((max * 0.5) / step) * step);

    return (
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold">
            <span className="text-base">{emoji}</span>
            <span className={themeDark ? "text-slate-200" : "text-slate-700"}>{labelText}</span>
          </span>
          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {numVal} / {max} pt
          </span>
        </div>
        <input
          type="range"
          min="0"
          max={max}
          step={step}
          value={numVal}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-emerald-600 cursor-pointer h-3 bg-slate-200 dark:bg-slate-800 rounded-lg"
        />
        <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
          <button type="button" onClick={() => onChange(0)} className="min-h-[40px] px-2 hover:text-emerald-600 cursor-pointer">
            0 pt
          </button>
          <button type="button" onClick={() => onChange(midSnap)} className="min-h-[40px] px-2 hover:text-emerald-600 cursor-pointer">
            50% ({midSnap})
          </button>
          <button type="button" onClick={() => onChange(max)} className="min-h-[40px] px-2 hover:text-emerald-600 cursor-pointer">
            100% ({max})
          </button>
        </div>
      </div>
    );
  }

  // 5. YES / NO / PARTIAL
  if (q.answerType === "yes_no") {
    const fullPts = q.maxPoints || 5;
    const halfPts = Math.round(fullPts / 2);
    const defaultYesNo: TarbiyahMcqOption[] = [
      { label: "yes", labelMl: "✓ ഉണ്ട്", points: fullPts },
      { label: "partial", labelMl: "ഭാഗികം", points: halfPts },
      { label: "no", labelMl: "✕ ഇല്ല", points: 0 },
    ];
    const opts = q.options && q.options.length > 0 ? q.options : defaultYesNo;
    return (
      <div className={`grid gap-2 pt-1 ${opts.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {opts.map((opt, idx) => {
          const isSelected = hasVal && currentVal === opt.points;
          const activeColor =
            opt.points === 0
              ? "bg-rose-600 text-white border-rose-500"
              : idx === 0
                ? "bg-emerald-600 text-white border-emerald-500"
                : "bg-amber-600 text-white border-amber-500";
          return (
            <button
              key={`${opt.label || opt.labelMl}_${idx}`}
              type="button"
              onClick={() => onChange(opt.points)}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-bold transition border cursor-pointer text-center tabular-nums ${
                isSelected
                  ? activeColor
                  : themeDark
                    ? "bg-slate-900 text-slate-200 border-slate-800"
                    : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {opt.labelMl || opt.label} ({opt.points})
            </button>
          );
        })}
      </div>
    );
  }

  // 6. GRADE PILLS
  if (q.answerType === "grade_pills") {
    const max = q.maxPoints || 10;
    const defaultGrades: TarbiyahMcqOption[] = [
      { label: "A+", labelMl: "A+", points: max },
      { label: "A", labelMl: "A", points: Math.round(max * 0.8) },
      { label: "B", labelMl: "B", points: Math.round(max * 0.65) },
      { label: "C", labelMl: "C", points: Math.round(max * 0.5) },
      { label: "D", labelMl: "D", points: Math.round(max * 0.35) },
    ];
    const grades = q.options && q.options.length > 0 ? q.options : defaultGrades;
    return (
      <div className="flex items-center gap-1.5 pt-1 flex-wrap">
        {grades.map((g, gIdx) => {
          const isSelected = hasVal && currentVal === g.points;
          return (
            <button
              key={`${g.label || g.labelMl}_${gIdx}`}
              type="button"
              onClick={() => onChange(g.points)}
              className={`flex-1 min-w-[52px] min-h-[44px] px-2 py-1 rounded-xl text-xs font-bold transition border cursor-pointer text-center flex flex-col items-center justify-center ${
                isSelected
                  ? "bg-emerald-600 text-white border-emerald-500"
                  : themeDark
                    ? "bg-slate-900 text-slate-200 border-slate-800"
                    : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              <div className="truncate max-w-full">{g.labelMl || g.label}</div>
              <div className="text-[10px] opacity-80 font-mono tabular-nums">{g.points}p</div>
            </button>
          );
        })}
      </div>
    );
  }

  // 7. NUMERIC STEPPER + QUICK PRESETS
  const max = q.maxPoints || 10;
  const step = Math.max(1, Number(q.stepSize) || 1);
  const presets = Array.isArray(q.quickPresets) && q.quickPresets.length > 0 ? q.quickPresets : [];
  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, numVal - step))}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-sm font-black transition cursor-pointer flex items-center justify-center"
        >
          -{step > 1 ? step : ""}
        </button>
        <input
          type="number"
          inputMode="numeric"
          min="0"
          max={max}
          step={step}
          value={hasVal ? currentVal : ""}
          placeholder="0"
          onChange={(e) => {
            const v = Math.min(max, Math.max(0, parseInt(e.target.value, 10) || 0));
            onChange(v);
          }}
          className={`w-20 min-h-[44px] text-center font-mono font-bold text-sm rounded-xl border tabular-nums ${
            themeDark ? "bg-slate-950 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}
        />
        <button
          type="button"
          onClick={() => onChange(Math.min(max, numVal + step))}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-sm font-black transition cursor-pointer flex items-center justify-center"
        >
          +{step > 1 ? step : ""}
        </button>
        <span className="text-xs text-slate-500 font-mono tabular-nums">/ {max} pt</span>
      </div>
      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((pVal, pIdx) => {
            const clamped = Math.min(max, Math.max(0, pVal));
            return (
              <button
                key={`${clamped}_${pIdx}`}
                type="button"
                onClick={() => onChange(clamped)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-mono font-bold border transition cursor-pointer tabular-nums ${
                  hasVal && currentVal === clamped
                    ? "bg-emerald-600 text-white border-emerald-500"
                    : themeDark
                      ? "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700"
                      : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                }`}
              >
                {clamped} pt
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface TarbiyahBonusToggleProps {
  question: TarbiyahQuestion;
  checked: boolean;
  onToggle: (next: boolean) => void;
  disabled?: boolean;
  themeDark?: boolean;
}

export const TarbiyahBonusToggle: React.FC<TarbiyahBonusToggleProps> = ({
  question,
  checked,
  onToggle,
  disabled,
  themeDark = false,
}) => {
  if (!question.bonusConfig?.enabled || !(Number(question.bonusConfig.points) > 0)) return null;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onToggle(!checked)}
      className={`mt-2 w-full min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-50 ${
        checked
          ? "bg-amber-600 text-white border-amber-500"
          : themeDark
            ? "bg-slate-900/70 text-amber-300 border-slate-800 hover:border-amber-700"
            : "bg-amber-50/70 text-amber-800 border-amber-200 hover:border-amber-300"
      }`}
    >
      <span className="flex items-center gap-1.5 text-left">
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>{question.bonusConfig.labelMl || "ബോണസ് പ്രവർത്തനം"}</span>
      </span>
      <span className="font-mono tabular-nums shrink-0">+{question.bonusConfig.points} pt</span>
    </button>
  );
};
