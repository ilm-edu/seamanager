import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { formatDeadlineDisplayMl, getRemainingCountdownParts } from "../utils/deadlineTime";

interface LiveCountdownTimerProps {
  target?: string | null;
  targetTime?: string | null;
  label?: string;
  expiredLabel?: string;
  variant?: "compact" | "cards";
  tone?: "emerald" | "teal" | "indigo" | "amber";
  showFormattedTarget?: boolean;
  onExpire?: () => void;
  className?: string;
}

export default function LiveCountdownTimer({
  target,
  targetTime,
  label,
  expiredLabel = "സമയം അവസാനിച്ചു",
  variant = "compact",
  tone = "teal",
  showFormattedTarget = false,
  onExpire,
  className = "",
}: LiveCountdownTimerProps) {
  const effectiveTarget = target ?? targetTime ?? null;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const parts = getRemainingCountdownParts(effectiveTarget, nowMs);

  useEffect(() => {
    if (!effectiveTarget) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [effectiveTarget]);

  useEffect(() => {
    if (parts?.expired && onExpire) {
      onExpire();
    }
  }, [parts?.expired, onExpire]);

  if (!parts) return null;

  const isCritical = !parts.expired && parts.totalMs <= 2 * 60 * 60 * 1000;
  const isUrgent = !parts.expired && !isCritical && parts.totalMs <= 24 * 60 * 60 * 1000;

  if (parts.expired) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold ${className}`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0 text-rose-600" />
        <span>{expiredLabel}</span>
      </div>
    );
  }

  const toneStyles = isCritical
    ? {
        wrap: "bg-rose-50 border-rose-200 text-rose-950",
        box: "bg-white border-rose-200 text-rose-700",
        accent: "text-rose-700",
      }
    : isUrgent
    ? {
        wrap: "bg-amber-50 border-amber-200 text-amber-950",
        box: "bg-white border-amber-200 text-amber-700",
        accent: "text-amber-700",
      }
    : tone === "emerald"
    ? {
        wrap: "bg-emerald-50/90 border-emerald-200 text-emerald-950",
        box: "bg-white border-emerald-200 text-emerald-700",
        accent: "text-emerald-700",
      }
    : tone === "indigo"
    ? {
        wrap: "bg-indigo-50/90 border-indigo-200 text-indigo-950",
        box: "bg-white border-indigo-200 text-indigo-700",
        accent: "text-indigo-700",
      }
    : tone === "amber"
    ? {
        wrap: "bg-amber-50/90 border-amber-200 text-amber-950",
        box: "bg-white border-amber-200 text-amber-700",
        accent: "text-amber-700",
      }
    : {
        wrap: "bg-teal-50/90 border-teal-200 text-teal-950",
        box: "bg-white border-teal-200 text-teal-700",
        accent: "text-teal-700",
      };

  const dd = String(parts.days).padStart(2, "0");
  const hh = String(parts.hours).padStart(2, "0");
  const mm = String(parts.minutes).padStart(2, "0");
  const ss = String(parts.seconds).padStart(2, "0");

  if (variant === "cards") {
    return (
      <div className={`rounded-2xl border p-3 space-y-2 ${toneStyles.wrap} ${className}`}>
        {(label || showFormattedTarget) && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold">
            {label && (
              <span className={`inline-flex items-center gap-1 ${toneStyles.accent}`}>
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </span>
            )}
            {showFormattedTarget && effectiveTarget && (
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {formatDeadlineDisplayMl(effectiveTarget)}
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-4 gap-1.5 text-center tabular-nums">
          <div className={`rounded-xl border py-1.5 px-1 ${toneStyles.box}`}>
            <div className="text-sm sm:text-base font-black font-mono leading-tight">{dd}</div>
            <div className="text-[10px] font-bold opacity-80">ദിവസം</div>
          </div>
          <div className={`rounded-xl border py-1.5 px-1 ${toneStyles.box}`}>
            <div className="text-sm sm:text-base font-black font-mono leading-tight">{hh}</div>
            <div className="text-[10px] font-bold opacity-80">മണിക്കൂർ</div>
          </div>
          <div className={`rounded-xl border py-1.5 px-1 ${toneStyles.box}`}>
            <div className="text-sm sm:text-base font-black font-mono leading-tight">{mm}</div>
            <div className="text-[10px] font-bold opacity-80">മിനിറ്റ്</div>
          </div>
          <div className={`rounded-xl border py-1.5 px-1 ${toneStyles.box}`}>
            <div className="text-sm sm:text-base font-black font-mono leading-tight">{ss}</div>
            <div className="text-[10px] font-bold opacity-80">സെക്കൻഡ്</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${toneStyles.wrap} ${className}`}
    >
      <Clock className={`w-3.5 h-3.5 shrink-0 ${toneStyles.accent}`} />
      {label && <span>{label}:</span>}
      <span className={`font-mono font-black tracking-tight tabular-nums ${toneStyles.accent}`}>
        {parts.days > 0 ? `${parts.days}ദി ` : ""}
        {hh}:{mm}:{ss}
      </span>
      {showFormattedTarget && effectiveTarget && (
        <span className="text-[10px] opacity-75 font-mono tabular-nums">
          ({formatDeadlineDisplayMl(effectiveTarget)})
        </span>
      )}
    </div>
  );
}
