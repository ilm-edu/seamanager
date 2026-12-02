import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { Printer, X, RefreshCw, BookOpen } from "lucide-react";
import { HifzSurahItem, HifzSyllabusData, Student } from "../types";
import {
  buildAyahNumberSequence,
  buildAyahNumberSequenceFromBounds,
  EMPTY_HIFZ_SYLLABUS,
  fetchHifzSyllabus,
  getArabicClassTitle,
  getHifzItemsForClass,
  getLocalHifzSyllabus,
  normalizeHifzClassKey,
} from "../utils/hifzSyllabus";

interface HifzRegisterPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  madrasaName: string;
  madrasaPlace?: string;
  madrasaRegNo?: string;
  academicYear?: string;
  usthadName?: string;
  initialClass?: string;
  initialDivision?: string;
  allowClassSwitch?: boolean;
}

const CLASSES_1_TO_12 = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);

type SheetRowItem =
  | { kind: "student"; indexLabel: string; name: string; subLabel?: string }
  | { kind: "girls_divider" }
  | { kind: "blank"; indexLabel: string };

function chunkArray<T>(items: T[], size: number): T[][] {
  if (size <= 0 || items.length === 0) return [items];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function getStudentNumericRoll(s: Student): number {
  const raw = s.rollNo ?? s.rollNumber ?? "";
  const num = parseInt(String(raw).replace(/\D/g, ""), 10);
  return isNaN(num) ? 999999 : num;
}

function sortRoster(list: Student[]): Student[] {
  return [...list].sort((a, b) => {
    const rA = getStudentNumericRoll(a);
    const rB = getStudentNumericRoll(b);
    if (rA !== rB) return rA - rB;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
}

function formatAyahLine(ayahs: number[]): string {
  if (ayahs.length <= 18) return ayahs.join(" , ");
  if (ayahs.length <= 45) return ayahs.join(", ");
  return ayahs.join(", ");
}

interface SingleLineAyahsProps {
  ayahs: number[];
  bold?: boolean;
  layoutKey: string;
}

function SingleLineAyahs({ ayahs, bold = false, layoutKey }: SingleLineAyahsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const textValue = useMemo(() => formatAyahLine(ayahs), [ayahs]);

  const baseFontSize = ayahs.length <= 10 ? 8.5 : ayahs.length <= 22 ? 7.5 : ayahs.length <= 45 ? 7 : 6.6;

  useLayoutEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    const fit = () => {
      const availWidth = container.clientWidth - 4;
      if (availWidth <= 0) return;

      let fs = baseFontSize;
      textEl.style.fontSize = `${fs}px`;
      textEl.style.transform = "scaleX(1)";

      let needed = textEl.scrollWidth;
      if (needed > availWidth) {
        const minReadableFs = ayahs.length > 40 ? 5.2 : 5.6;
        const scaledFs = Math.max(minReadableFs, fs * (availWidth / needed));
        fs = scaledFs;
        textEl.style.fontSize = `${fs}px`;
        needed = textEl.scrollWidth;
      }

      if (needed > availWidth) {
        const scaleX = Math.max(0.35, availWidth / needed);
        textEl.style.transform = `scaleX(${scaleX})`;
      } else {
        textEl.style.transform = "scaleX(1)";
      }
    };

    fit();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(fit);
      ro.observe(container);
    }
    window.addEventListener("beforeprint", fit);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("beforeprint", fit);
    };
  }, [textValue, baseFontSize, ayahs.length, layoutKey]);

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden flex items-center justify-center min-h-[14px]"
    >
      <span
        ref={textRef}
        style={{ fontSize: `${baseFontSize}px` }}
        className={`inline-block whitespace-nowrap leading-none origin-center tabular-nums tracking-tight ${
          bold ? "font-bold text-slate-950" : "font-medium text-slate-800"
        }`}
      >
        {textValue}
      </span>
    </div>
  );
}

export default function HifzRegisterPrintModal({
  isOpen,
  onClose,
  students,
  madrasaName,
  madrasaPlace,
  madrasaRegNo,
  academicYear,
  usthadName,
  initialClass = "Class 2",
  initialDivision = "All",
  allowClassSwitch = false,
}: HifzRegisterPrintModalProps) {
  const [syllabus, setSyllabus] = useState<HifzSyllabusData>(() => getLocalHifzSyllabus());
  const [isLoadingSyllabus, setIsLoadingSyllabus] = useState<boolean>(false);

  const [selectedClass, setSelectedClass] = useState<string>(() =>
    normalizeHifzClassKey(initialClass)
  );
  const [selectedDivision, setSelectedDivision] = useState<string>(initialDivision || "All");
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [groupByGender, setGroupByGender] = useState<boolean>(true);
  const [includeRevisionCols, setIncludeRevisionCols] = useState<boolean>(false);
  const [showMalayalamSub, setShowMalayalamSub] = useState<boolean>(false);
  const [showMadrasaHeader, setShowMadrasaHeader] = useState<boolean>(false);
  const [showSyllabusRow, setShowSyllabusRow] = useState<boolean>(true);
  const [extraBlankRows, setExtraBlankRows] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedClass(normalizeHifzClassKey(initialClass));
    setSelectedDivision(initialDivision || "All");
  }, [isOpen, initialClass, initialDivision]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoadingSyllabus(true);
    fetchHifzSyllabus(true)
      .then((data) => {
        if (active) setSyllabus(data || EMPTY_HIFZ_SYLLABUS);
      })
      .finally(() => {
        if (active) setIsLoadingSyllabus(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add("printing-hifz-sheet");
    if (orientation === "landscape") {
      document.body.classList.add("print-landscape");
    } else {
      document.body.classList.remove("print-landscape");
    }
    return () => {
      document.body.classList.remove("printing-hifz-sheet");
      document.body.classList.remove("print-landscape");
    };
  }, [isOpen, orientation]);

  const activeStudents = useMemo(
    () => students.filter((s) => s.isActive !== false && !s.isPlaceholder),
    [students]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    Object.keys(syllabus.classes || {}).forEach((k) => {
      const norm = normalizeHifzClassKey(k);
      if (getHifzItemsForClass(syllabus, norm, includeRevisionCols).length > 0) {
        set.add(norm);
      }
    });
    CLASSES_1_TO_12.forEach((cls) => {
      if (getHifzItemsForClass(syllabus, cls, includeRevisionCols).length > 0) {
        set.add(cls);
      }
    });
    return Array.from(set).sort((a, b) => {
      const nA = parseInt(a.replace(/\D/g, ""), 10) || 99;
      const nB = parseInt(b.replace(/\D/g, ""), 10) || 99;
      return nA - nB;
    });
  }, [syllabus, includeRevisionCols]);

  useEffect(() => {
    if (!isOpen || !allowClassSwitch) return;
    if (selectedClass === "__ALL_HIFZ__") return;
    if (
      availableClasses.length > 0 &&
      getHifzItemsForClass(syllabus, selectedClass, includeRevisionCols).length === 0
    ) {
      setSelectedClass(availableClasses[0]);
      setSelectedDivision("All");
    }
  }, [isOpen, allowClassSwitch, selectedClass, availableClasses, syllabus, includeRevisionCols]);

  const divisionsForSelectedClass = useMemo(() => {
    if (selectedClass === "__ALL_HIFZ__") return [];
    const set = new Set<string>();
    activeStudents.forEach((s) => {
      if (normalizeHifzClassKey(s.classLevel) === selectedClass && s.division) {
        set.add(String(s.division).trim().toUpperCase());
      }
    });
    return Array.from(set).sort();
  }, [activeStudents, selectedClass]);

  const classBatchList = useMemo(() => {
    if (selectedClass !== "__ALL_HIFZ__") {
      return [selectedClass];
    }
    return availableClasses.filter((cls) => {
      const hasSurahs = getHifzItemsForClass(syllabus, cls, includeRevisionCols).length > 0;
      const hasKids = activeStudents.some((s) => normalizeHifzClassKey(s.classLevel) === cls);
      return hasSurahs && hasKids;
    });
  }, [selectedClass, availableClasses, syllabus, includeRevisionCols, activeStudents]);

  const sheetPages = useMemo(() => {
    const colsPerPage = orientation === "landscape" ? 11 : 7;

    const pages: {
      pageKey: string;
      classKey: string;
      arabicClass: string;
      divisionLabel: string;
      rows: SheetRowItem[];
      columns: HifzSurahItem[];
      colGroupIdx: number;
      totalColGroups: number;
      rowGroupIdx: number;
      totalRowGroups: number;
      totalStudentsCount: number;
    }[] = [];

    classBatchList.forEach((clsKey) => {
      const classSurahs = getHifzItemsForClass(syllabus, clsKey, includeRevisionCols);
      if (classSurahs.length === 0) return;

      const divFilter = selectedClass === "__ALL_HIFZ__" ? "All" : selectedDivision;
      const scoped = activeStudents.filter((s) => {
        if (normalizeHifzClassKey(s.classLevel) !== clsKey) return false;
        if (divFilter && divFilter !== "All") {
          return String(s.division || "").trim().toUpperCase() === divFilter.toUpperCase();
        }
        return true;
      });

      const builtRows: SheetRowItem[] = [];
      if (scoped.length === 0) {
        const blankTemplateRows = Math.max(15, extraBlankRows);
        for (let i = 1; i <= blankTemplateRows; i++) {
          builtRows.push({ kind: "blank", indexLabel: `${i}.` });
        }
      } else if (groupByGender) {
        const boys = sortRoster(scoped.filter((s) => s.gender === "Male"));
        const girls = sortRoster(scoped.filter((s) => s.gender === "Female"));

        boys.forEach((st, idx) => {
          builtRows.push({
            kind: "student",
            indexLabel: `${idx + 1}.`,
            name: st.name,
            subLabel: divFilter === "All" && st.division ? st.division : undefined,
          });
        });

        if (girls.length > 0) {
          if (boys.length > 0) {
            builtRows.push({ kind: "girls_divider" });
          }
          girls.forEach((st, idx) => {
            builtRows.push({
              kind: "student",
              indexLabel: `${idx + 1}.`,
              name: st.name,
              subLabel: divFilter === "All" && st.division ? st.division : undefined,
            });
          });
        }
      } else {
        const sortedAll = sortRoster(scoped);
        sortedAll.forEach((st, idx) => {
          const roll = st.rollNo || st.rollNumber;
          builtRows.push({
            kind: "student",
            indexLabel: roll ? `${roll}.` : `${idx + 1}.`,
            name: st.name,
            subLabel: divFilter === "All" && st.division ? st.division : undefined,
          });
        });
      }

      if (scoped.length > 0 && extraBlankRows > 0) {
        const baseIdx = builtRows.filter((r) => r.kind !== "girls_divider").length;
        for (let i = 1; i <= extraBlankRows; i++) {
          builtRows.push({ kind: "blank", indexLabel: `${baseIdx + i}.` });
        }
      }

      const hasMultiMonthBottom = classSurahs.some(
        (col) => Array.isArray(col.monthlyTargets) && col.monthlyTargets.length > 0
      );

      // Because every student row is guaranteed 1 single line, we fit full A4 density cleanly!
      const rowsPerPage =
        orientation === "landscape"
          ? hasMultiMonthBottom
            ? 24
            : 27
          : hasMultiMonthBottom
          ? 34
          : 38;

      const colChunks = chunkArray(classSurahs, colsPerPage);
      const rowChunks = chunkArray(builtRows, rowsPerPage);

      rowChunks.forEach((rChunk, rIdx) => {
        colChunks.forEach((cChunk, cIdx) => {
          pages.push({
            pageKey: `${clsKey}_r${rIdx}_c${cIdx}`,
            classKey: clsKey,
            arabicClass: getArabicClassTitle(clsKey),
            divisionLabel: divFilter !== "All" ? `Div ${divFilter}` : "",
            rows: rChunk,
            columns: cChunk,
            colGroupIdx: cIdx,
            totalColGroups: colChunks.length,
            rowGroupIdx: rIdx,
            totalRowGroups: rowChunks.length,
            totalStudentsCount: scoped.length,
          });
        });
      });
    });

    return pages;
  }, [
    classBatchList,
    selectedClass,
    selectedDivision,
    activeStudents,
    syllabus,
    includeRevisionCols,
    orientation,
    groupByGender,
    extraBlankRows,
  ]);

  const shortFooterLabel = useMemo(() => {
    const clean = (madrasaName || "").trim();
    if (!clean) return "Madrasa";
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return words
        .slice(0, 4)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("");
    }
    return clean;
  }, [madrasaName]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="hifz-print-portal-root fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Hifz Register Print Studio"
    >
      <style>{`
        @media print {
          @page {
            size: A4 ${orientation};
            margin: 6mm;
          }
        }
      `}</style>

      {/* SCREEN-ONLY TOOLBAR */}
      <div className="print:hidden no-print sticky top-0 z-40 bg-white border-b border-slate-200 px-3 sm:px-6 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-700 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  ഹിഫ്‌സ് വാർഷിക രജിസ്റ്റർ പ്രിന്റ് സ്റ്റുഡിയോ
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {selectedClass === "__ALL_HIFZ__"
                  ? `എല്ലാ ഹിഫ്‌സ് ക്ലാസ്സുകളും · ${sheetPages.length} A4 പേജുകൾ`
                  : `${selectedClass}${selectedDivision !== "All" ? ` · Div ${selectedDivision}` : ""} · ${sheetPages.length} A4 പേജ്`}
                {syllabus.academicCode ? ` · സിലബസ് ${syllabus.academicCode}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsLoadingSyllabus(true);
                  fetchHifzSyllabus(true)
                    .then((d) => setSyllabus(d || EMPTY_HIFZ_SYLLABUS))
                    .finally(() => setIsLoadingSyllabus(false));
                }}
                disabled={isLoadingSyllabus}
                className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="സിലബസ് പുതുക്കുക"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingSyllabus ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">പുതുക്കുക</span>
              </button>

              {sheetPages.length > 0 && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  <span>പ്രിന്റ് / PDF എടുക്കുക</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                aria-label="അടയ്ക്കുക"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Filter & Layout Options Bar */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {allowClassSwitch && availableClasses.length > 0 && (
              <>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setSelectedDivision("All");
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900 outline-none focus:border-emerald-500"
                >
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls} ({getHifzItemsForClass(syllabus, cls, includeRevisionCols).length} സൂറത്ത്)
                    </option>
                  ))}
                  <option value="__ALL_HIFZ__">എല്ലാ ഹിഫ്‌സ് ക്ലാസ്സുകളും (Batch)</option>
                </select>

                {selectedClass !== "__ALL_HIFZ__" && divisionsForSelectedClass.length > 0 && (
                  <select
                    value={selectedDivision}
                    onChange={(e) => setSelectedDivision(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900 outline-none focus:border-emerald-500"
                  >
                    <option value="All">എല്ലാ ഡിവിഷനും</option>
                    {divisionsForSelectedClass.map((d) => (
                      <option key={d} value={d}>
                        ഡിവിഷൻ {d}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}

            {/* Orientation Switcher */}
            <div className="flex items-center p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setOrientation("landscape")}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  orientation === "landscape"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                A4 ലാൻഡ്‌സ്കേപ്പ്
              </button>
              <button
                type="button"
                onClick={() => setOrientation("portrait")}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  orientation === "portrait"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                A4 പോർട്രെയ്റ്റ്
              </button>
            </div>

            <select
              value={extraBlankRows}
              onChange={(e) => setExtraBlankRows(Number(e.target.value) || 0)}
              className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-700 outline-none"
              title="പുതിയ കുട്ടികൾക്കായി ഒഴിഞ്ഞ വരികൾ"
            >
              <option value={0}>ബ്ലാങ്ക് വരികൾ: 0</option>
              <option value={3}>+3 ബ്ലാങ്ക് വരികൾ</option>
              <option value={5}>+5 ബ്ലാങ്ക് വരികൾ</option>
              <option value={10}>+10 ബ്ലാങ്ക് വരികൾ</option>
            </select>

            <label className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={groupByGender}
                onChange={(e) => setGroupByGender(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>ആൺ / GIRLS വേർതിരിച്ച്</span>
            </label>

            <label className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showMalayalamSub}
                onChange={(e) => setShowMalayalamSub(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>മലയാളം പേര്</span>
            </label>

            <label className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showMadrasaHeader}
                onChange={(e) => setShowMadrasaHeader(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>മദ്റസ പേര്</span>
            </label>

            <label className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={includeRevisionCols}
                onChange={(e) => setIncludeRevisionCols(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>റിവിഷൻ കോളം</span>
            </label>

            <label className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showSyllabusRow}
                onChange={(e) => setShowSyllabusRow(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>Syllabus വരി</span>
            </label>
          </div>
        </div>
      </div>

      {/* PRINTABLE PAPER PREVIEW SHEETS (True A4 width with horizontal pan on small mobile viewports) */}
      <div
        id="real-print-content"
        className="printable-paper-sheet py-6 px-3 sm:px-6 space-y-8 overflow-x-auto print:overflow-visible print:py-0 print:px-0 print:space-y-0"
      >
        {sheetPages.length === 0 ? (
          <div className="print:hidden max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-3 shadow-lg">
            <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
            <h4 className="text-base font-extrabold text-slate-900">
              ഈ ക്ലാസ്സിലേക്ക് ഹിഫ്‌സ് സിലബസ് ചേർത്തിട്ടില്ല
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              സൂപ്പർ അഡ്മിൻ പോർട്ടലിൽ ഹിഫ്‌സ് സൂറത്തുകൾ ചേർത്ത ക്ലാസ്സുകൾക്ക് മാത്രമാണ് ഹിഫ്‌സ് രജിസ്റ്റർ പ്രിന്റൗട്ട് ലഭിക്കുക.
            </p>
          </div>
        ) : (
          sheetPages.map((pg) => {
            const sheetWidthClass =
              orientation === "landscape"
                ? "w-[285mm] min-w-[285mm] print:w-full print:min-w-0"
                : "w-[198mm] min-w-[198mm] print:w-full print:min-w-0";

            const nameColWidthClass = pg.columns.length <= 3 ? "w-[130px]" : "w-[135px]";
            const layoutKey = `${pg.pageKey}_${orientation}_${pg.columns.length}`;

            return (
              <div
                key={pg.pageKey}
                className={`hifz-print-sheet-page mx-auto bg-white text-slate-900 shadow-2xl border border-slate-300 p-5 print:p-1.5 print:border-none print:shadow-none ${sheetWidthClass}`}
              >
                {/* Sheet Title Block Matching Sample PDF */}
                <div className="text-center space-y-0.5 pb-2.5">
                  {showMadrasaHeader && (
                    <p className="text-xs font-extrabold text-slate-700">
                      {madrasaName}
                      {madrasaPlace ? ` · ${madrasaPlace}` : ""}
                      {madrasaRegNo ? ` (Reg: ${madrasaRegNo})` : ""}
                    </p>
                  )}
                  <h2 className="text-xl font-black tracking-tight text-slate-950 leading-tight">
                    {syllabus.syllabusTitle || "Memorize quran"}
                  </h2>
                  <p className="text-sm font-extrabold text-slate-900" dir="rtl">
                    {pg.arabicClass}
                  </p>
                  {(pg.divisionLabel || pg.totalColGroups > 1 || pg.totalRowGroups > 1) && (
                    <p className="text-[10px] font-bold text-slate-600 tabular-nums">
                      {pg.classKey}
                      {pg.divisionLabel ? ` · ${pg.divisionLabel}` : ""}
                      {academicYear ? ` · ${academicYear}` : ""}
                      {pg.totalColGroups > 1
                        ? ` · ഭാഗം ${pg.colGroupIdx + 1}/${pg.totalColGroups}`
                        : ""}
                      {pg.totalRowGroups > 1
                        ? ` · പേജ് ${pg.rowGroupIdx + 1}/${pg.totalRowGroups}`
                        : ""}
                    </p>
                  )}
                </div>

                {/* Register Matrix Table */}
                <table className="w-full border-collapse border-[1.5px] border-slate-900 text-slate-900 table-fixed">
                  <thead>
                    <tr className="bg-white border-b-[1.5px] border-slate-900">
                      <th
                        className={`border border-slate-800 px-2 py-1.5 text-center text-[11px] font-extrabold ${nameColWidthClass}`}
                      >
                        Name
                      </th>
                      {pg.columns.map((col) => (
                        <th
                          key={col.id}
                          className="border border-slate-800 px-1 py-1.5 text-center align-middle"
                        >
                          <div className="text-[12px] font-black leading-tight" dir="rtl">
                            {col.nameAr}
                          </div>
                          {showMalayalamSub && col.nameMl && (
                            <div className="text-[8.5px] font-semibold text-slate-600 leading-tight mt-0.5 truncate">
                              {col.nameMl}
                            </div>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {pg.rows.map((row, rIdx) => {
                      if (row.kind === "girls_divider") {
                        return (
                          <tr key={`girls_${rIdx}`} className="bg-slate-50">
                            <td
                              colSpan={pg.columns.length + 1}
                              className="border border-slate-800 py-0.5 text-center text-[9px] font-black tracking-[0.22em] text-slate-900 uppercase"
                            >
                              GIRLS
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={`row_${rIdx}`}>
                          <td className="border border-slate-800 px-2 py-[3px] text-[10px] font-bold text-slate-900 truncate whitespace-nowrap">
                            <span className="font-mono tabular-nums mr-1">{row.indexLabel}</span>
                            <span>{row.kind === "student" ? row.name : ""}</span>
                            {row.kind === "student" && row.subLabel && (
                              <span className="text-[8px] text-slate-500 ml-1">({row.subLabel})</span>
                            )}
                          </td>

                          {pg.columns.map((col) => {
                            const ayahs = buildAyahNumberSequence(col);

                            return (
                              <td
                                key={`${rIdx}_${col.id}`}
                                className="border border-slate-800 px-1 py-[3px] text-center align-middle"
                              >
                                {col.itemType === "ayah_range" && ayahs.length > 0 ? (
                                  <SingleLineAyahs
                                    ayahs={ayahs}
                                    layoutKey={layoutKey}
                                  />
                                ) : (
                                  <div className="h-3.5 flex items-center justify-center text-[9px] text-slate-400 font-mono">
                                    ☐
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}

                    {/* Bottom Syllabus Reference Row (Compact inline flow for multi-month, single-line for regular) */}
                    {showSyllabusRow && (
                      <tr className="border-t-[1.5px] border-slate-900 bg-slate-50/70">
                        <td className="border border-slate-800 px-2 py-1 text-[10px] font-black text-slate-950 align-middle">
                          Syllabus
                        </td>
                        {pg.columns.map((col) => {
                          const ayahs = buildAyahNumberSequence(col);
                          const hasMonthly =
                            Array.isArray(col.monthlyTargets) && col.monthlyTargets.length > 0;

                          return (
                            <td
                              key={`syl_${col.id}`}
                              className="border border-slate-800 px-1.5 py-1 text-center align-middle"
                            >
                              {col.itemType === "ayah_range" && hasMonthly ? (
                                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[7px] leading-[1.25] tabular-nums">
                                  {col.monthlyTargets!.map((seg, sIdx) => {
                                    const segAyahs = buildAyahNumberSequenceFromBounds(
                                      seg.startAyah,
                                      seg.endAyah
                                    );
                                    return (
                                      <span
                                        key={`${col.id}_seg_${sIdx}`}
                                        className="inline-flex flex-wrap items-baseline justify-center gap-0.5"
                                      >
                                        {sIdx > 0 && (
                                          <span className="text-slate-400 mr-1 select-none">|</span>
                                        )}
                                        <span
                                          className="font-black text-slate-900"
                                          dir="rtl"
                                        >
                                          {seg.monthLabel}:
                                        </span>
                                        <span className="font-bold text-slate-800">
                                          {segAyahs.join(", ")}
                                        </span>
                                      </span>
                                    );
                                  })}
                                </div>
                              ) : col.itemType === "ayah_range" && ayahs.length > 0 ? (
                                <SingleLineAyahs
                                  ayahs={ayahs}
                                  bold
                                  layoutKey={`${layoutKey}_syl`}
                                />
                              ) : (
                                <span className="text-[8.5px] font-bold text-slate-700">✓</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Subtle Footer */}
                <div className="mt-2 flex items-center justify-between text-[9px] font-bold text-slate-600 px-1">
                  <span>{usthadName ? `Usthad: ${usthadName}` : ""}</span>
                  <span className="font-black tracking-wider text-slate-900">
                    {shortFooterLabel}
                  </span>
                  <span>
                    {pg.totalStudentsCount > 0 ? `Students: ${pg.totalStudentsCount}` : ""}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>,
    document.body
  );
}
