import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Printer, X, Plus, BookOpenCheck } from "lucide-react";
import { Student } from "../types";

interface NotebookInspectionPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  classSubjects: string[];
  madrasaName: string;
  madrasaPlace?: string;
  academicYear?: string;
  usthadName?: string;
  assignedClass: string;
  assignedDivision?: string;
}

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

export default function NotebookInspectionPrintModal({
  isOpen,
  onClose,
  students,
  classSubjects,
  madrasaName,
  madrasaPlace,
  academicYear = "2026-2027",
  usthadName,
  assignedClass,
  assignedDivision = "All",
}: NotebookInspectionPrintModalProps) {
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [sheetTitle, setSheetTitle] = useState<string>("നോട്ട്ബുക്ക് പരിശോധന രജിസ്റ്റർ");
  const [monthSubtitle, setMonthSubtitle] = useState<string>("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [customSubjectInput, setCustomSubjectInput] = useState<string>("");
  const [separateGirlsSection, setSeparateGirlsSection] = useState<boolean>(true);
  const [extraBlankRows, setExtraBlankRows] = useState<number>(2);
  const [includeSignColumn, setIncludeSignColumn] = useState<boolean>(true);

  useEffect(() => {
    if (isOpen) {
      setSelectedSubjects(classSubjects.length > 0 ? [...classSubjects] : ["ഖുർആൻ", "ഫിഖ്ഹ്", "അഖീദ", "താരീഖ്", "ലിസാൻ"]);
    }
  }, [isOpen, classSubjects]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add("printing-hifz-sheet");
    if (orientation === "landscape") {
      document.body.classList.add("print-landscape");
    } else {
      document.body.classList.remove("print-landscape");
    }

    let dynStyle = document.getElementById("nb-print-page-rule") as HTMLStyleElement | null;
    if (!dynStyle) {
      dynStyle = document.createElement("style");
      dynStyle.id = "nb-print-page-rule";
      document.head.appendChild(dynStyle);
    }
    dynStyle.textContent = `@media print { @page { size: A4 ${orientation}; margin: 4mm; } }`;

    return () => {
      document.body.classList.remove("printing-hifz-sheet");
      document.body.classList.remove("print-landscape");
      const el = document.getElementById("nb-print-page-rule");
      if (el) el.remove();
    };
  }, [isOpen, orientation]);

  const allAvailableSubjects = useMemo(() => {
    const merged = new Set<string>([...classSubjects, ...selectedSubjects]);
    return Array.from(merged);
  }, [classSubjects, selectedSubjects]);

  const toggleSubject = (sub: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleAddCustomSubject = () => {
    const clean = customSubjectInput.trim();
    if (!clean) return;
    if (!selectedSubjects.includes(clean)) {
      setSelectedSubjects((prev) => [...prev, clean]);
    }
    setCustomSubjectInput("");
  };

  const displayColumns = useMemo(() => {
    const cols = [...selectedSubjects];
    if (includeSignColumn) cols.push("തീയതി / ഒപ്പ്");
    return cols;
  }, [selectedSubjects, includeSignColumn]);

  const sheetRows = useMemo<SheetRowItem[]>(() => {
    const rows: SheetRowItem[] = [];

    if (separateGirlsSection) {
      const boys = sortRoster(students.filter((s) => s.gender !== "Female"));
      const girls = sortRoster(students.filter((s) => s.gender === "Female"));

      boys.forEach((s, idx) => {
        rows.push({
          kind: "student",
          indexLabel: `${idx + 1}.`,
          name: s.name || "Student",
          subLabel:
            assignedDivision === "All" && s.division && s.division !== "All"
              ? `Div ${s.division}`
              : undefined,
        });
      });

      if (girls.length > 0) {
        rows.push({ kind: "girls_divider" });
        girls.forEach((s, idx) => {
          rows.push({
            kind: "student",
            indexLabel: `${idx + 1}.`,
            name: s.name || "Student",
            subLabel:
              assignedDivision === "All" && s.division && s.division !== "All"
                ? `Div ${s.division}`
                : undefined,
          });
        });
      }
    } else {
      sortRoster(students).forEach((s, idx) => {
        rows.push({
          kind: "student",
          indexLabel: `${idx + 1}.`,
          name: s.name || "Student",
          subLabel:
            assignedDivision === "All" && s.division && s.division !== "All"
              ? `Div ${s.division}`
              : undefined,
        });
      });
    }

    const startIdx = students.length;
    for (let i = 0; i < extraBlankRows; i++) {
      rows.push({ kind: "blank", indexLabel: `${startIdx + i + 1}.` });
    }

    if (rows.length === 0) {
      for (let i = 0; i < 15; i++) {
        rows.push({ kind: "blank", indexLabel: `${i + 1}.` });
      }
    }
    return rows;
  }, [students, separateGirlsSection, assignedDivision, extraBlankRows]);

  const rowsPerPage = orientation === "landscape" ? 24 : 34;
  const rowPages = useMemo(() => chunkArray(sheetRows, rowsPerPage), [sheetRows, rowsPerPage]);

  if (!isOpen) return null;

  return createPortal(
    <div className="hifz-print-portal-root fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-xs flex flex-col overflow-hidden print:static print:inset-auto print:bg-white print:overflow-visible">
      {/* SCREEN CONTROLS */}
      <div className="no-print bg-white border-b border-slate-200 px-3 sm:px-5 py-3 shadow-md shrink-0 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                നോട്ട്ബുക്ക് പരിശോധന രജിസ്റ്റർ പ്രിന്റ്
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {assignedClass}
                {assignedDivision !== "All" ? ` · Div ${assignedDivision}` : ""} · സിലബസ് പ്രകാരമുള്ള പ്രിന്റ് ഷീറ്റ്
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={displayColumns.length === 0}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>പ്രിന്റ് / PDF എടുക്കുക</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] min-w-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Options Row */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setOrientation("landscape")}
              className={`min-h-[34px] px-3 rounded-lg font-bold cursor-pointer ${
                orientation === "landscape" ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              A4 ലാൻഡ്‌സ്‌കേപ്പ്
            </button>
            <button
              type="button"
              onClick={() => setOrientation("portrait")}
              className={`min-h-[34px] px-3 rounded-lg font-bold cursor-pointer ${
                orientation === "portrait" ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              A4 പോർട്രെയ്റ്റ്
            </button>
          </div>

          <input
            type="text"
            value={sheetTitle}
            onChange={(e) => setSheetTitle(e.target.value)}
            placeholder="ഷീറ്റ് ശീർഷകം"
            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 text-xs w-48 outline-none focus:border-emerald-500"
          />

          <input
            type="text"
            value={monthSubtitle}
            onChange={(e) => setMonthSubtitle(e.target.value)}
            placeholder="മാസം / ടേം (ഉദാ: ജൂൺ)"
            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 text-xs w-40 outline-none focus:border-emerald-500"
          />

          <label className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={separateGirlsSection}
              onChange={(e) => setSeparateGirlsSection(e.target.checked)}
              className="accent-emerald-600 w-3.5 h-3.5"
            />
            <span>ആൺ / GIRLS വേർതിരിച്ച്</span>
          </label>

          <label className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSignColumn}
              onChange={(e) => setIncludeSignColumn(e.target.checked)}
              className="accent-emerald-600 w-3.5 h-3.5"
            />
            <span>ഒപ്പ് കോളം</span>
          </label>

          <select
            value={extraBlankRows}
            onChange={(e) => setExtraBlankRows(Number(e.target.value))}
            className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 text-xs outline-none cursor-pointer"
          >
            <option value={0}>ബ്ലാങ്ക് വരികൾ: 0</option>
            <option value={2}>ബ്ലാങ്ക് വരികൾ: 2</option>
            <option value={4}>ബ്ലാങ്ക് വരികൾ: 4</option>
            <option value={6}>ബ്ലാങ്ക് വരികൾ: 6</option>
          </select>
        </div>

        {/* Syllabus Subject Toggles */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
          <span className="font-bold text-slate-500 mr-1">സിലബസ് വിഷയങ്ങൾ:</span>
          {allAvailableSubjects.map((sub) => {
            const active = selectedSubjects.includes(sub);
            return (
              <button
                key={sub}
                type="button"
                onClick={() => toggleSubject(sub)}
                className={`min-h-[32px] px-2.5 rounded-lg border font-bold cursor-pointer transition flex items-center gap-1 ${
                  active
                    ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                    : "bg-slate-50 border-slate-200 text-slate-400 line-through"
                }`}
              >
                <span>{sub}</span>
              </button>
            );
          })}

          <div className="flex items-center gap-1 ml-1">
            <input
              type="text"
              value={customSubjectInput}
              onChange={(e) => setCustomSubjectInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddCustomSubject()}
              placeholder="+ വിഷയം / കോളം"
              className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs w-32 outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleAddCustomSubject}
              className="min-h-[32px] px-2.5 rounded-lg bg-slate-900 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* PRINTABLE PREVIEW */}
      <div className="flex-1 overflow-auto p-3 sm:p-6 space-y-6 bg-slate-800/40 print:p-0 print:bg-white print:overflow-visible">
        {rowPages.map((pageRows, pageIdx) => (
          <div
            key={`nb_page_${pageIdx}`}
            className={`hifz-print-sheet-page mx-auto bg-white text-slate-950 shadow-2xl print:shadow-none box-border ${
              orientation === "landscape"
                ? "w-[285mm] min-h-[195mm] p-[6mm]"
                : "w-[198mm] min-h-[282mm] p-[6mm]"
            }`}
          >
            {/* Header */}
            <div className="text-center border-b-2 border-slate-900 pb-2 mb-2.5 space-y-0.5">
              <div className="text-[11px] font-bold text-slate-600">
                {madrasaName}
                {madrasaPlace ? ` · ${madrasaPlace}` : ""}
              </div>
              <h1 className="text-[17px] font-black tracking-tight text-slate-950">
                {sheetTitle || "നോട്ട്ബുക്ക് പരിശോധന രജിസ്റ്റർ"}
              </h1>
              <div className="text-[11px] font-bold text-slate-700 flex items-center justify-center gap-3">
                <span>
                  {assignedClass}
                  {assignedDivision !== "All" ? ` · Div ${assignedDivision}` : ""}
                </span>
                <span>·</span>
                <span>{academicYear}</span>
                {monthSubtitle.trim() && (
                  <>
                    <span>·</span>
                    <span>{monthSubtitle.trim()}</span>
                  </>
                )}
                {rowPages.length > 1 && (
                  <>
                    <span>·</span>
                    <span>പേജ് {pageIdx + 1}/{rowPages.length}</span>
                  </>
                )}
              </div>
            </div>

            {/* Table */}
            <table className="w-full border-collapse border border-slate-900 table-fixed">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-900 px-2 py-1.5 text-left text-[11px] font-black w-[26%]">
                    വിദ്യാർത്ഥിയുടെ പേര്
                  </th>
                  {displayColumns.map((col, cIdx) => (
                    <th
                      key={`col_${cIdx}`}
                      className="border border-slate-900 px-1.5 py-1.5 text-center text-[10.5px] font-black leading-tight break-words"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, rIdx) => {
                  if (row.kind === "girls_divider") {
                    return (
                      <tr key={`div_${rIdx}`} className="bg-slate-100/90">
                        <td
                          colSpan={1 + displayColumns.length}
                          className="border border-slate-900 px-2 py-1 text-center text-[10px] font-black tracking-widest uppercase"
                        >
                          GIRLS
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={`row_${rIdx}`}>
                      <td className="border border-slate-900 px-2 py-1.5 text-[10.5px] font-bold text-slate-900 truncate whitespace-nowrap">
                        <span className="font-mono tabular-nums mr-1.5 text-slate-600">
                          {row.indexLabel}
                        </span>
                        <span>{row.kind === "student" ? row.name : ""}</span>
                        {row.kind === "student" && row.subLabel && (
                          <span className="text-[8.5px] text-slate-500 ml-1">({row.subLabel})</span>
                        )}
                      </td>
                      {displayColumns.map((col, cIdx) => (
                        <td
                          key={`cell_${rIdx}_${cIdx}`}
                          className="border border-slate-900 px-1 py-1.5 text-center align-middle"
                        >
                          {col === "തീയതി / ഒപ്പ്" ? (
                            <span className="text-[9px] text-slate-300 font-mono">/ /</span>
                          ) : (
                            <div className="flex items-center justify-center gap-1.5 text-[9px] text-slate-400">
                              <span className="inline-block w-3 h-3 border border-slate-400 rounded-[2px]" />
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Footer */}
            <div className="mt-2.5 flex items-center justify-between text-[9.5px] font-bold text-slate-700 px-1">
              <span>{usthadName ? `Usthad: ${usthadName}` : ""}</span>
              <span>✓ പരിശോധിച്ചു · ✗ അപൂർണ്ണം · Ab ഹാജരില്ല</span>
              <span>ആകെ കുട്ടികൾ: {students.length}</span>
            </div>
          </div>
        ))}
      </div>
    </div>,
    document.body
  );
}
