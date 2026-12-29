import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, Loader2, PenLine, Printer, Table2, X } from "lucide-react";
import { Student, TarbiyahCycle } from "../../types";
import {
  buildLedgerDates,
  chunkLedgerDates,
  computeLedgerClassGroups,
  computeStudentChunkBreakdown,
  formatLedgerPoint,
  getAvailableClassDivisionOptions,
  getLocalTodayYmd,
  LedgerClassGroup,
  LedgerDateColumn,
  LedgerPrintMode,
  LedgerRowHeight,
  LedgerScoreSource,
  LedgerStudentRow,
  resolveCycleDateBounds,
} from "../../utils/tarbiyahLedger";
import { downloadElementAsPng } from "../../utils/pngExportShare";

interface TarbiyahDailyLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  cycle: Partial<TarbiyahCycle>;
  students: Student[];
  madrasaName: string;
  madrasaPlace?: string;
  madrasaRegNo?: string;
  isSadarView: boolean;
  lockedClassLevel?: string;
  initialClassFilter?: string; // "ALL" | "Class 5" | "Class 5::A"
  initialDivisionFilter?: string; // e.g. "All" | "A"
}

const SOURCE_LABELS_ML: Record<LedgerScoreSource, string> = {
  combined: "ആകെ (രക്ഷിതാവ് + ഉസ്താദ്)",
  parent: "രക്ഷിതാവ് മാത്രം",
  teacher: "ഉസ്താദ് മാത്രം",
};

const SOURCE_SHORT_ML: Record<LedgerScoreSource, string> = {
  combined: "ആകെ",
  parent: "രക്ഷിതാവ്",
  teacher: "ഉസ്താദ്",
};

export default function TarbiyahDailyLedgerModal({
  isOpen,
  onClose,
  cycle,
  students,
  madrasaName,
  madrasaPlace,
  madrasaRegNo,
  isSadarView,
  lockedClassLevel,
  initialClassFilter = "ALL",
  initialDivisionFilter,
}: TarbiyahDailyLedgerModalProps) {
  const bounds = useMemo(() => resolveCycleDateBounds(cycle), [cycle]);

  const classDivOptions = useMemo(
    () => getAvailableClassDivisionOptions(students, cycle, lockedClassLevel),
    [students, cycle, lockedClassLevel]
  );

  const [printMode, setPrintMode] = useState<LedgerPrintMode>("report");
  const [fillPoints, setFillPoints] = useState<boolean>(true);
  const [scoreSource, setScoreSource] = useState<LedgerScoreSource>("combined");
  const [rangePreset, setRangePreset] = useState<"full" | "till_today" | "custom">("full");
  const [customFrom, setCustomFrom] = useState<string>(bounds.startYmd);
  const [customTo, setCustomTo] = useState<string>(bounds.endYmd);
  const [daysPerPage, setDaysPerPage] = useState<number>(6);
  const [rowHeight, setRowHeight] = useState<LedgerRowHeight>("normal");
  const [extraBlankRows, setExtraBlankRows] = useState<number>(0);
  const [skipHolidays, setSkipHolidays] = useState<boolean>(true);
  const [blankDateHeader, setBlankDateHeader] = useState<boolean>(false);
  const [classDivFilter, setClassDivFilter] = useState<string>("ALL");
  const [pngBusy, setPngBusy] = useState<boolean>(false);
  const [pngNotice, setPngNotice] = useState<string | null>(null);

  // Sync defaults cleanly when modal opens or cycle changes
  useEffect(() => {
    if (!isOpen) return;
    setCustomFrom(bounds.startYmd);
    setCustomTo(bounds.endYmd);

    if (!isSadarView && lockedClassLevel) {
      if (initialDivisionFilter && initialDivisionFilter !== "All") {
        setClassDivFilter(`${lockedClassLevel}::${initialDivisionFilter}`);
      } else {
        setClassDivFilter("ALL");
      }
    } else if (initialClassFilter && initialClassFilter !== "ALL") {
      setClassDivFilter(initialClassFilter);
    } else {
      setClassDivFilter("ALL");
    }
  }, [isOpen, bounds.startYmd, bounds.endYmd, isSadarView, lockedClassLevel, initialClassFilter, initialDivisionFilter]);

  // Manage isolated landscape printing class on document.body
  useEffect(() => {
    if (!isOpen) {
      document.body.classList.remove("printing-tarbiyah-ledger", "print-landscape");
      return;
    }
    document.body.classList.add("printing-tarbiyah-ledger", "print-landscape");
    return () => {
      document.body.classList.remove("printing-tarbiyah-ledger", "print-landscape");
    };
  }, [isOpen]);

  const handleSelectMode = (nextMode: LedgerPrintMode) => {
    setPrintMode(nextMode);
    if (nextMode === "pen") {
      setDaysPerPage(5);
      setRowHeight("pen");
      setExtraBlankRows((prev) => (prev === 0 ? 2 : prev));
    } else {
      setDaysPerPage(6);
      setRowHeight("normal");
      setExtraBlankRows(0);
      setBlankDateHeader(false);
    }
  };

  const effectiveDates = useMemo(() => {
    const todayYmd = getLocalTodayYmd();
    let fromYmd = bounds.startYmd;
    let toYmd = bounds.endYmd;
    if (rangePreset === "till_today") {
      toYmd = todayYmd < bounds.startYmd ? bounds.startYmd : todayYmd > bounds.endYmd ? bounds.endYmd : todayYmd;
    } else if (rangePreset === "custom") {
      fromYmd = customFrom || bounds.startYmd;
      toYmd = customTo || bounds.endYmd;
    }
    return buildLedgerDates(
      fromYmd,
      toYmd,
      cycle.cadenceSchedules?.daily?.skippedDates,
      skipHolidays
    );
  }, [bounds.startYmd, bounds.endYmd, rangePreset, customFrom, customTo, cycle.cadenceSchedules?.daily?.skippedDates, skipHolidays]);

  const dateChunks = useMemo(
    () => chunkLedgerDates(effectiveDates, daysPerPage),
    [effectiveDates, daysPerPage]
  );

  const classGroups = useMemo(
    () => computeLedgerClassGroups(cycle, students, scoreSource, classDivFilter, lockedClassLevel),
    [cycle, students, scoreSource, classDivFilter, lockedClassLevel]
  );

  const skippedCount = Array.isArray(cycle.cadenceSchedules?.daily?.skippedDates)
    ? cycle.cadenceSchedules!.daily!.skippedDates!.length
    : 0;

  if (!isOpen) return null;

  const isPenMode = printMode === "pen";
  const printedDate = new Date().toLocaleDateString("ml-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const cellHeightCls =
    rowHeight === "pen"
      ? "h-8 py-1.5"
      : rowHeight === "compact"
      ? "py-0.5 leading-tight"
      : "py-1.5";

  const borderCls = isPenMode ? "border-slate-700" : "border-slate-300";
  const outerBorderCls = isPenMode ? "border-slate-900" : "border-slate-500";
  const headerBgCls = isPenMode ? "bg-white" : "bg-slate-100";
  const totalColBgCls = isPenMode ? "bg-white font-black" : "bg-emerald-50/70 font-black text-emerald-950";

  const showPngFeedback = (msg: string) => {
    setPngNotice(msg);
    window.setTimeout(() => {
      setPngNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  const handleDownloadFirstSheetPng = async () => {
    const firstSheet = document.querySelector(".tarbiyah-ledger-sheet-page") as HTMLElement | null;
    if (!firstSheet || pngBusy) return;
    setPngBusy(true);
    try {
      const mSlug = (madrasaName || "Madrasa").trim().replace(/\s+/g, "_");
      const cSlug = classDivFilter === "ALL" ? (lockedClassLevel || "All_Classes") : classDivFilter.replace(/[:\s]+/g, "_");
      await downloadElementAsPng(firstSheet, `${mSlug}_Tarbiyah_Ledger_${cSlug}_P1.png`);
      showPngFeedback("ആദ്യ A4 ഷീറ്റ് PNG ചിത്രമായി ഡൗൺലോഡ് ചെയ്തു!");
    } catch {
      showPngFeedback("PNG തയ്യാറാക്കുന്നതിൽ തടസ്സമുണ്ടായി.");
    } finally {
      setPngBusy(false);
    }
  };

  const renderSectionTable = (
    titleMl: string,
    rows: LedgerStudentRow[],
    chunkDates: LedgerDateColumn[],
    allDatesBeforeChunk: LedgerDateColumn[],
    chunkIndex: number
  ) => {
    if (rows.length === 0 && extraBlankRows === 0) return null;
    const showOpeningCol = chunkIndex > 0;
    // Build column plan: Day 1, Day 2, Total, Day 3, Total, ...
    const colEntries: Array<
      | { kind: "day"; date: LedgerDateColumn; dayPos: number }
      | { kind: "total"; date: LedgerDateColumn; dayPos: number }
    > = [];
    chunkDates.forEach((date, idx) => {
      colEntries.push({ kind: "day", date, dayPos: idx });
      if (idx >= 1 || chunkIndex > 0) {
        colEntries.push({ kind: "total", date, dayPos: idx });
      }
    });

    const blankRowIndices = Array.from({ length: extraBlankRows }, (_, i) => i);

    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-black text-slate-900">
          <span>
            {titleMl} ({rows.length} കുട്ടികൾ)
          </span>
          {fillPoints && !isPenMode && (
            <span className="text-[10px] font-bold text-slate-600">
              {SOURCE_LABELS_ML[scoreSource]}
            </span>
          )}
        </div>
        <table className={`w-full border-collapse text-[11px] border ${outerBorderCls} table-fixed`}>
          <thead>
            <tr className={`${headerBgCls} text-slate-950 font-black border-b ${outerBorderCls}`}>
              <th className={`border ${borderCls} px-1 py-1 text-center w-8`}>No</th>
              <th className={`border ${borderCls} px-1.5 py-1 text-center w-16`}>Adm No</th>
              <th className={`border ${borderCls} px-2 py-1 text-left w-44`}>പേര്</th>
              {showOpeningCol && (
                <th className={`border ${borderCls} px-1 py-1 text-center ${totalColBgCls} w-12 leading-tight`}>
                  മുൻ
                  <br />
                  ആകെ
                </th>
              )}
              {colEntries.map((col) =>
                col.kind === "day" ? (
                  <th
                    key={`h_d_${col.date.ymd}`}
                    className={`border ${borderCls} px-1 py-1 text-center leading-tight`}
                  >
                    <div>Day {col.date.dayNumber}</div>
                    {blankDateHeader ? (
                      <div className="text-[9px] font-semibold text-slate-600 mt-0.5">__/__</div>
                    ) : (
                      <div className="text-[9px] font-semibold text-slate-600 mt-0.5">
                        {col.date.shortDateLabel} · {col.date.weekdayMl}
                      </div>
                    )}
                  </th>
                ) : (
                  <th
                    key={`h_t_${col.date.ymd}`}
                    className={`border ${borderCls} px-1 py-1 text-center leading-tight ${totalColBgCls}`}
                  >
                    <div>ആകെ</div>
                    <div className="text-[8px] font-bold text-slate-600">
                      (D{col.date.dayNumber})
                    </div>
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="tabular-nums font-mono">
            {rows.map((student, rIdx) => {
              const bd = computeStudentChunkBreakdown(student, allDatesBeforeChunk, chunkDates);
              return (
                <tr key={student.studentId} className="page-break-avoid">
                  <td className={`border ${borderCls} px-1 ${cellHeightCls} text-center font-bold text-slate-700`}>
                    {rIdx + 1}
                  </td>
                  <td className={`border ${borderCls} px-1.5 ${cellHeightCls} text-center text-slate-800 truncate`}>
                    {student.admissionNumber || "—"}
                  </td>
                  <td
                    className={`border ${borderCls} px-2 ${cellHeightCls} text-left font-sans font-bold text-slate-950 truncate`}
                    title={student.name}
                  >
                    {student.name}
                  </td>
                  {showOpeningCol && (
                    <td className={`border ${borderCls} px-1 ${cellHeightCls} text-center ${totalColBgCls}`}>
                      {fillPoints && bd.openingHasAny ? formatLedgerPoint(bd.openingTotal) : ""}
                    </td>
                  )}
                  {colEntries.map((col) => {
                    const cell = bd.cells[col.dayPos];
                    if (col.kind === "day") {
                      const showVal = fillPoints && cell.hasEntry;
                      return (
                        <td
                          key={`c_d_${student.studentId}_${col.date.ymd}`}
                          className={`border ${borderCls} px-1 ${cellHeightCls} text-center text-slate-900 font-bold`}
                        >
                          {showVal ? formatLedgerPoint(cell.score) : ""}
                        </td>
                      );
                    }
                    // Running total cell:
                    // - If fillPoints is OFF -> blank
                    // - In Pen mode (hybrid): show running total only if THIS day has an entry (leave future/unrecorded boxes blank for pen!)
                    // - In Report mode: show running total if any entry exists up to this day
                    const showRunningTotal = fillPoints
                      ? isPenMode
                        ? cell.hasEntry && cell.runningTotalHasAny
                        : cell.runningTotalHasAny
                      : false;
                    return (
                      <td
                        key={`c_t_${student.studentId}_${col.date.ymd}`}
                        className={`border ${borderCls} px-1 ${cellHeightCls} text-center ${totalColBgCls}`}
                      >
                        {showRunningTotal ? formatLedgerPoint(cell.runningTotal) : ""}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {blankRowIndices.map((bIdx) => (
              <tr key={`blank_${titleMl}_${bIdx}`} className="page-break-avoid">
                <td className={`border ${borderCls} px-1 ${rowHeight === "compact" ? "h-6" : "h-8"} text-center text-slate-400`}>
                  {rows.length + bIdx + 1}
                </td>
                <td className={`border ${borderCls} px-1.5`} />
                <td className={`border ${borderCls} px-2`} />
                {showOpeningCol && <td className={`border ${borderCls} px-1 ${totalColBgCls}`} />}
                {colEntries.map((col) => (
                  <td
                    key={`blank_c_${col.kind}_${col.date.ymd}_${bIdx}`}
                    className={`border ${borderCls} px-1 ${col.kind === "total" ? totalColBgCls : ""}`}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  // Flatten all A4 sheets: Class/Division -> Date Chunks
  const sheets: Array<{
    key: string;
    group: LedgerClassGroup;
    chunkDates: LedgerDateColumn[];
    allDatesBeforeChunk: LedgerDateColumn[];
    chunkIndex: number;
    totalChunksForClass: number;
  }> = [];

  for (const group of classGroups) {
    if (dateChunks.length === 0) continue;
    dateChunks.forEach((chunkDates, chunkIndex) => {
      const startOffset = chunkIndex * Math.max(1, Math.min(12, Math.floor(daysPerPage) || 6));
      sheets.push({
        key: `${group.key}::chunk_${chunkIndex}`,
        group,
        chunkDates,
        allDatesBeforeChunk: effectiveDates.slice(0, startOffset),
        chunkIndex,
        totalChunksForClass: dateChunks.length,
      });
    });
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ഡേ-വൈസ് തർബിയ്യത്ത് പോയിന്റ് ലെഡ്ജർ"
      className="tarbiyah-ledger-portal-root fixed inset-0 z-[140] bg-slate-950/80 backdrop-blur-sm overflow-y-auto p-3 sm:p-5 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
    >
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 6mm;
          }
          body.printing-tarbiyah-ledger #root {
            display: none !important;
            visibility: hidden !important;
          }
          body.printing-tarbiyah-ledger .tarbiyah-ledger-portal-root {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          body.printing-tarbiyah-ledger .tarbiyah-ledger-sheet-page {
            width: 100% !important;
            max-width: none !important;
            margin: 0 auto !important;
            padding: 4mm !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: white !important;
            page-break-after: always !important;
            break-after: page !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body.printing-tarbiyah-ledger .tarbiyah-ledger-sheet-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>

      {/* Screen-Only Controls Toolbar */}
      <div className="no-print max-w-[297mm] mx-auto mb-4 bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-xl space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
              <Table2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>ഡേ-വൈസ് തർബിയ്യത്ത് പോയിന്റ് ലെഡ്ജർ (A4 PDF)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ആൺ-പെൺ വെവ്വേറെ പട്ടിക · Day 1, Day 2, ആകെ, Day 3, ആകെ... · {sheets.length} A4 പേജ്
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pngBusy || sheets.length === 0}
              onClick={handleDownloadFirstSheetPng}
              className="min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition"
            >
              {pngBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>PNG (പേജ് 1)</span>
            </button>
            <button
              type="button"
              disabled={sheets.length === 0}
              onClick={() => window.print()}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer transition shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>പ്രിന്റ് / PDF സേവ്</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="അടയ്ക്കുക"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {pngNotice && (
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            {pngNotice}
          </div>
        )}

        {/* Row 1: Print Mode Switcher + Fill Points + Source */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-100 text-xs">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => handleSelectMode("report")}
              className={`min-h-[32px] px-3 rounded-lg font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                printMode === "report"
                  ? "bg-emerald-600 text-white shadow-2xs"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>ഫിൽ ചെയ്ത റിപ്പോർട്ട്</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectMode("pen")}
              className={`min-h-[32px] px-3 rounded-lg font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                printMode === "pen"
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>പേന കൊണ്ട് എഴുതാനുള്ള രജിസ്റ്റർ</span>
            </button>
          </div>

          <label className="min-h-[36px] px-3 rounded-xl border border-emerald-300 bg-emerald-50/70 text-emerald-950 font-extrabold flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={fillPoints}
              onChange={(e) => setFillPoints(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
            <span>ഇതുവരെയുള്ള പോയിന്റുകൾ ഫിൽ ചെയ്യുക</span>
          </label>

          {fillPoints && (
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
              {(["combined", "parent", "teacher"] as LedgerScoreSource[]).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setScoreSource(src)}
                  className={`min-h-[30px] px-2.5 rounded-lg font-bold cursor-pointer transition ${
                    scoreSource === src
                      ? "bg-white text-emerald-800 shadow-2xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {SOURCE_SHORT_ML[src]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row 2: Class/Div, Date Range, Days/Page, Pen Options */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Class/Division Picker */}
          {(isSadarView || classDivOptions.length > 1) && (
            <select
              value={classDivFilter}
              onChange={(e) => setClassDivFilter(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 outline-none focus:border-emerald-600"
            >
              <option value="ALL">
                {isSadarView ? "എല്ലാ ക്ലാസുകളും (പേജ് തിരിച്ച്)" : `${lockedClassLevel} · എല്ലാ ഡിവിഷനും`}
              </option>
              {classDivOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          {/* Date Range Preset */}
          <select
            value={rangePreset}
            onChange={(e) => setRangePreset(e.target.value as "full" | "till_today" | "custom")}
            className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 outline-none focus:border-emerald-600"
          >
            <option value="full">മുഴുവൻ പ്രോഗ്രാം ({bounds.startYmd} → {bounds.endYmd})</option>
            <option value="till_today">ഇതുവരെ മാത്രം</option>
            <option value="custom">തീയതി തിരഞ്ഞെടുക്കാം</option>
          </select>

          {rangePreset === "custom" && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-[36px] px-2 rounded-xl border border-slate-200 bg-white font-mono text-[11px]"
              />
              <span className="font-bold text-slate-400">→</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-[36px] px-2 rounded-xl border border-slate-200 bg-white font-mono text-[11px]"
              />
            </div>
          )}

          {/* Days per A4 page */}
          <label className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700">
            <span>പേജിൽ:</span>
            <select
              value={daysPerPage}
              onChange={(e) => setDaysPerPage(Number(e.target.value))}
              className="bg-transparent font-black text-slate-900 outline-none cursor-pointer"
            >
              {[4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} ദിവസം
                </option>
              ))}
            </select>
          </label>

          {/* Row height */}
          <label className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700">
            <span>വരി:</span>
            <select
              value={rowHeight}
              onChange={(e) => setRowHeight(e.target.value as LedgerRowHeight)}
              className="bg-transparent font-black text-slate-900 outline-none cursor-pointer"
            >
              <option value="compact">കോംപാക്റ്റ്</option>
              <option value="normal">സാധാരണം</option>
              <option value="pen">വലുത് (പേന)</option>
            </select>
          </label>

          {/* Blank rows for handwritten student additions */}
          <label className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700">
            <span>ഒഴിഞ്ഞ വരികൾ:</span>
            <select
              value={extraBlankRows}
              onChange={(e) => setExtraBlankRows(Number(e.target.value))}
              className="bg-transparent font-black text-slate-900 outline-none cursor-pointer"
            >
              {[0, 2, 4, 6].map((n) => (
                <option key={n} value={n}>
                  +{n}
                </option>
              ))}
            </select>
          </label>

          {skippedCount > 0 && (
            <button
              type="button"
              onClick={() => setSkipHolidays((v) => !v)}
              className={`min-h-[36px] px-2.5 rounded-xl border font-bold flex items-center gap-1 cursor-pointer transition ${
                skipHolidays
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              {skipHolidays && <Check className="w-3.5 h-3.5" />}
              <span>അവധി ഒഴിവാക്കുക ({skippedCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setBlankDateHeader((v) => !v)}
            className={`min-h-[36px] px-2.5 rounded-xl border font-bold flex items-center gap-1 cursor-pointer transition ${
              blankDateHeader
                ? "bg-slate-900 border-slate-900 text-white"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {blankDateHeader && <Check className="w-3.5 h-3.5" />}
            <span>തീയതി ഒഴിച്ചിടുക (__/__ )</span>
          </button>
        </div>

        {isPenMode && fillPoints && (
          <p className="text-[11px] font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
            ഹൈബ്രിഡ് പേന മോഡ്: ഇതിനകം രേഖപ്പെടുത്തിയ ദിവസങ്ങളിലെ പോയിന്റുകളും ആകെയും ഫിൽ ചെയ്തിരിക്കും; രേഖപ്പെടുത്താത്ത/വരാനിരിക്കുന്ന ദിവസങ്ങളുടെ കള്ളികൾ പേന കൊണ്ട് എഴുതാൻ ഒഴിഞ്ഞിരിക്കും. മുഴുവൻ ഒഴിഞ്ഞ ഷീറ്റ് വേണമെങ്കിൽ മുകളിലെ &ldquo;ഫിൽ ചെയ്യുക&rdquo; അൺടിക്ക് ചെയ്യുക.
          </p>
        )}
      </div>

      {/* Printable A4 Landscape Pages */}
      {sheets.length === 0 ? (
        <div className="max-w-[297mm] mx-auto bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-black text-slate-800">ഈ ഫിൽറ്ററിൽ പ്രിന്റ് ചെയ്യാൻ ഡാറ്റ ലഭ്യമല്ല.</p>
          <p className="text-xs text-slate-500">
            മറ്റൊരു ക്ലാസ്-ഡിവിഷനോ തീയതി റേഞ്ചോ തിരഞ്ഞെടുത്ത് നോക്കുക.
          </p>
        </div>
      ) : (
        <div className="space-y-6 print:space-y-0">
          {sheets.map((sheet, globalSheetIdx) => {
            const { group, chunkDates, allDatesBeforeChunk, chunkIndex, totalChunksForClass } = sheet;
            const firstDay = chunkDates[0];
            const lastDay = chunkDates[chunkDates.length - 1];
            return (
              <section
                key={sheet.key}
                className={`tarbiyah-ledger-sheet-page mx-auto w-full max-w-[297mm] bg-white text-slate-900 border ${
                  isPenMode ? "border-slate-700" : "border-slate-300"
                } rounded-2xl shadow-2xl p-4 sm:p-6 space-y-3`}
              >
                {/* Official Madrasa Ledger Header */}
                <header className={`border-b-2 ${isPenMode ? "border-slate-950" : "border-slate-800"} pb-2 flex flex-wrap items-end justify-between gap-2`}>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-black tracking-wide ${isPenMode ? "text-slate-900" : "text-emerald-800"}`}>
                      {isPenMode
                        ? "തർബിയ്യത്ത് പോയിന്റ് രജിസ്റ്റർ (മാനുവൽ / പേന ഷീറ്റ്)"
                        : "തർബിയ്യത്ത് ഡേ-വൈസ് പോയിന്റ് ലെഡ്ജർ"}
                    </p>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 leading-tight">
                      {madrasaName}
                    </h2>
                    <p className="text-[11px] font-bold text-slate-700">
                      {madrasaPlace ? `${madrasaPlace} • ` : ""}
                      {madrasaRegNo ? `Reg: ${madrasaRegNo} • ` : ""}
                      {cycle.title || "തർബിയ്യത്ത് ടേം"}
                      {cycle.academicYear ? ` • ${cycle.academicYear}` : ""}
                    </p>
                  </div>

                  <div className="text-right text-[11px] font-extrabold text-slate-800 tabular-nums space-y-0.5">
                    <div>
                      ക്ലാസ്: <span className="text-slate-950 font-black">{group.displayLabel}</span>
                    </div>
                    <div>
                      Day {firstDay.dayNumber} – Day {lastDay.dayNumber}
                      {!blankDateHeader ? ` (${firstDay.shortDateLabel} – ${lastDay.shortDateLabel})` : ""}
                      {totalChunksForClass > 1 ? ` • ഷീറ്റ് ${chunkIndex + 1}/${totalChunksForClass}` : ""}
                    </div>
                    <div className="text-[10px] font-bold text-slate-600">
                      {fillPoints ? `മാർക്ക്: ${SOURCE_SHORT_ML[scoreSource]} • ` : "ഒഴിഞ്ഞ രജിസ്റ്റർ • "}
                      പേജ് {globalSheetIdx + 1}/{sheets.length} • {printedDate}
                    </div>
                  </div>
                </header>

                {/* Boys Section */}
                {renderSectionTable(
                  "ആൺകുട്ടികൾ (Boys)",
                  group.boys,
                  chunkDates,
                  allDatesBeforeChunk,
                  chunkIndex
                )}

                {/* Girls Section */}
                {renderSectionTable(
                  "പെൺകുട്ടികൾ (Girls)",
                  group.girls,
                  chunkDates,
                  allDatesBeforeChunk,
                  chunkIndex
                )}

                {group.hasNonDailyScores && fillPoints && (
                  <p className="text-[10px] font-semibold text-slate-600 italic">
                    * കുറിപ്പ്: ഈ ക്ലാസിൽ ദിവസേനയുള്ള തീയതിക്ക് പുറമെയുള്ള (ആഴ്ച/മാസ/ടേം) പോയിന്റുകൾ ഉണ്ട് — അവ റാങ്ക് ഷീറ്റിലാണ് ഉൾപ്പെടുത്തിയിരിക്കുന്നത്.
                  </p>
                )}

                {/* Signature Footer */}
                <footer className="pt-4 grid grid-cols-2 gap-10 text-[11px] text-slate-900 page-break-avoid">
                  <div className="pt-5 text-center">
                    <div className={`border-t-2 ${isPenMode ? "border-slate-900" : "border-slate-700"} pt-1 font-bold`}>
                      ക്ലാസ് ഉസ്താദ് (ഒപ്പും പേരും)
                    </div>
                  </div>
                  <div className="pt-5 text-center">
                    <div className={`border-t-2 ${isPenMode ? "border-slate-900" : "border-slate-700"} pt-1 font-bold`}>
                      സദർ മുഅല്ലിം (ഒപ്പും സീലും)
                    </div>
                  </div>
                </footer>
              </section>
            );
          })}
        </div>
      )}
    </div>,
    document.body
  );
}
