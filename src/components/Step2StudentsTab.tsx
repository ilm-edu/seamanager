import React, { useState } from "react";
import { EnterprisePageHeader, EnterpriseStepFooter } from "./EnterpriseUI";
import {
  Users,
  User,
  FileText,
  FileSpreadsheet,
  Download,
  Database,
  Printer,
  CheckCircle2,
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  Search,
  Edit,
  Zap,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Save,
  KeyRound,
  AlertTriangle,
  X,
} from "lucide-react";
import { Student } from "../types";
import { ClassDivisionEntry, downloadMasterStudentExcel } from "../utils/centralHubSync";
import { parseBatchStudentLine } from "../arabicConverter";
import { formatClassLabel, formatShiftLabel } from "../translations";

export type StudentSortField =
  | "rollNo"
  | "admissionNumber"
  | "id"
  | "name"
  | "classLevel"
  | "division"
  | "gender"
  | "shift";

export interface Step2StudentsTabProps {
  lang: "en" | "ml";
  t: (key: any) => string;
  madrasaName: string;
  students: Student[];
  sortedStudents: Student[];
  filteredStudents: Student[];
  totalStudents: number;
  boysCount: number;
  girlsCount: number;
  shiftsCount: 1 | 2 | 3;
  shift1Count: number;
  shift2Count: number;
  shift3Count: number;

  studentEntryMode: "name" | "csv";
  setStudentEntryMode: (mode: "name" | "csv") => void;
  onOpenSamasthaModal: () => void;
  onOpenCentralHub: () => void;
  onOpenVerificationPrint: () => void;
  onOpenAutoRollModal: () => void;

  countGenSuccessMsg: string | null;
  onViewSeatingFromMsg: () => void;

  // Batch Names Entry
  batchClass: string;
  setBatchClass: (cl: string) => void;
  batchGender: "Male" | "Female";
  setBatchGender: (g: "Male" | "Female") => void;
  batchDivision: string;
  setBatchDivision: (div: string) => void;
  batchNamesText: string;
  setBatchNamesText: (txt: string) => void;
  batchStartAdm: string;
  batchSuccessMsg: string | null;
  replacePlaceholderMode: boolean;
  setReplacePlaceholderMode: (v: boolean) => void;
  matchingCohortPlaceholders: Student[];
  classDivisionsMap: Record<string, ClassDivisionEntry[]>;
  setClassDivisionsMap: React.Dispatch<
    React.SetStateAction<Record<string, ClassDivisionEntry[]>>
  >;
  onRemoveDivisionWithStudents?: (
    classLevel: string,
    division: string,
    action: "delete_students" | "move_to_a",
    targetDivision?: string
  ) => void;
  onSaveBatchStudents: (e: React.FormEvent) => void;
  onLoadCohortNames: () => void;
  onRemovePlaceholderIds: (ids: Set<string>) => void;

  // Single Add Form
  newStudent: Partial<Student>;
  setNewStudent: React.Dispatch<React.SetStateAction<Partial<Student>>>;
  onAddStudent: (e: React.FormEvent) => void;

  // Bulk Edit
  isBulkEditing: boolean;
  bulkStudents: Student[];
  onStartBulkEdit: () => void;
  onSaveBulkEdit: () => void;
  onCancelBulkEdit: () => void;
  onAddBulkRow: () => void;
  onUpdateBulkField: (index: number, field: keyof Student, value: any) => void;
  onDeleteBulkRow: (index: number) => void;
  onClearAllStudents: () => void;

  // Filters & Sorting
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filterClass: string;
  setFilterClass: (c: string) => void;
  filterDivision: string;
  setFilterDivision: (d: string) => void;
  filterShift: string;
  setFilterShift: (s: string) => void;
  filterGender: string;
  setFilterGender: (g: string) => void;
  availableClassLevels: string[];
  allUniqueDivisions: string[];
  defaultClasses: string[];
  defaultDivisions: string[];
  studentSortField: StudentSortField;
  studentSortDirection: "asc" | "desc";
  onStudentSort: (field: StudentSortField) => void;

  // Inline Quick Add Row
  quickAddRollNo: string;
  setQuickAddRollNo: (v: string) => void;
  quickAddAdmNo: string;
  setQuickAddAdmNo: (v: string) => void;
  quickAddSamasthaId: string;
  setQuickAddSamasthaId: (v: string) => void;
  quickAddName: string;
  setQuickAddName: (v: string) => void;
  quickAddGender: "Male" | "Female";
  setQuickAddGender: (g: "Male" | "Female") => void;
  quickAddClass: string;
  setQuickAddClass: (cl: string) => void;
  quickAddDiv: string;
  setQuickAddDiv: (d: string) => void;
  quickAddShift: string;
  setQuickAddShift: (s: string) => void;
  quickAddPhone: string;
  setQuickAddPhone: (p: string) => void;
  quickAddCustomPin: string;
  setQuickAddCustomPin: (p: string) => void;
  computeNextRoll: (cl: string, gen: "Male" | "Female") => string;
  onInlineQuickAddStudent: (e?: React.FormEvent) => void;

  // Row Actions
  isPlaceholderStudent: (s: Student) => boolean;
  onUpdateStudentRollInline: (studentId: string, newRoll: string) => void;
  onEditStudent: (s: Student) => void;
  onDeleteStudent: (studentId: string) => void;

  // Toast & Navigation
  onShowToast: (
    message: string,
    type?: "success" | "info" | "warning" | "error",
    title?: string
  ) => void;
  onBackToStep1: () => void;
  onProceedToStep3: () => void;
}

export default function Step2StudentsTab({
  lang,
  t,
  madrasaName,
  students,
  sortedStudents,
  filteredStudents,
  totalStudents,
  boysCount,
  girlsCount,
  shiftsCount,
  shift1Count,
  shift2Count,
  shift3Count,
  studentEntryMode,
  setStudentEntryMode,
  onOpenSamasthaModal,
  onOpenCentralHub,
  onOpenVerificationPrint,
  onOpenAutoRollModal,
  countGenSuccessMsg,
  onViewSeatingFromMsg,
  batchClass,
  setBatchClass,
  batchGender,
  setBatchGender,
  batchDivision,
  setBatchDivision,
  batchNamesText,
  setBatchNamesText,
  batchStartAdm,
  batchSuccessMsg,
  replacePlaceholderMode,
  setReplacePlaceholderMode,
  matchingCohortPlaceholders,
  classDivisionsMap,
  setClassDivisionsMap,
  onRemoveDivisionWithStudents,
  onSaveBatchStudents,
  onLoadCohortNames,
  onRemovePlaceholderIds,
  newStudent,
  setNewStudent,
  onAddStudent,
  isBulkEditing,
  bulkStudents,
  onStartBulkEdit,
  onSaveBulkEdit,
  onCancelBulkEdit,
  onAddBulkRow,
  onUpdateBulkField,
  onDeleteBulkRow,
  onClearAllStudents,
  searchQuery,
  setSearchQuery,
  filterClass,
  setFilterClass,
  filterDivision,
  setFilterDivision,
  filterShift,
  setFilterShift,
  filterGender,
  setFilterGender,
  availableClassLevels,
  allUniqueDivisions,
  defaultClasses,
  defaultDivisions,
  studentSortField,
  studentSortDirection,
  onStudentSort,
  quickAddRollNo,
  setQuickAddRollNo,
  quickAddAdmNo,
  setQuickAddAdmNo,
  quickAddSamasthaId,
  setQuickAddSamasthaId,
  quickAddName,
  setQuickAddName,
  quickAddGender,
  setQuickAddGender,
  quickAddClass,
  setQuickAddClass,
  quickAddDiv,
  setQuickAddDiv,
  quickAddShift,
  setQuickAddShift,
  quickAddPhone,
  setQuickAddPhone,
  quickAddCustomPin,
  setQuickAddCustomPin,
  computeNextRoll,
  onInlineQuickAddStudent,
  isPlaceholderStudent,
  onUpdateStudentRollInline,
  onEditStudent,
  onDeleteStudent,
  onShowToast,
  onBackToStep1,
  onProceedToStep3,
}: Step2StudentsTabProps) {
  const [divisionRemovalModal, setDivisionRemovalModal] = useState<{
    cls: string;
    div: string;
    count: number;
    dIdx: number;
  } | null>(null);
  const [confirmClearPlaceholders, setConfirmClearPlaceholders] = useState(false);
  const [showMobileQuickAdd, setShowMobileQuickAdd] = useState(false);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    filterClass !== "All" ||
    filterDivision !== "All" ||
    filterShift !== "All" ||
    filterGender !== "All";

  const activeDivsForBatch =
    classDivisionsMap[batchClass] && classDivisionsMap[batchClass].length > 0
      ? classDivisionsMap[batchClass]
      : [{ id: `c-${batchClass}-A`, division: "A", boys: 0, girls: 0 }];

  const parsedBatchLines = batchNamesText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return (
    <div className="space-y-4 sm:space-y-5 pb-4">
      {/* CLEAN ENTERPRISE LIGHT HEADER */}
      <EnterprisePageHeader
        eyebrow={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 2 / 5 · കുട്ടികളുടെ വിവരങ്ങളും റോൾ നമ്പറും"
            : "Step 2 of 5 · Student Directory & Roll Numbers"
        }
        title={
          lang === "ml"
            ? "കുട്ടികളെ ചേർക്കുകയും ക്രമീകരിക്കുകയും ചെയ്യുക"
            : "Enroll & Manage Exam Students"
        }
        icon={<Users className="w-5 h-5" />}
        meta={
          <>
            <span className="font-semibold text-slate-700">
              {lang === "ml" ? `ആകെ ${totalStudents} കുട്ടികൾ` : `${totalStudents} Total`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{lang === "ml" ? `ആൺ ${boysCount}` : `Boys ${boysCount}`}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === "ml" ? `പെൺ ${girlsCount}` : `Girls ${girlsCount}`}</span>
            {shiftsCount > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  S1: {shift1Count} / S2: {shift2Count}
                  {shiftsCount >= 3 ? ` / S3: ${shift3Count}` : ""}
                </span>
              </>
            )}
          </>
        }
        actions={
          <button
            type="button"
            onClick={onOpenVerificationPrint}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>{lang === "ml" ? "പരിശോധനാ പട്ടിക" : "Verification Register"}</span>
          </button>
        }
      />

      {/* ENTRY MODE SELECTOR CARD */}
      <section className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            {lang === "ml"
              ? "വിദ്യാർത്ഥികളെ ചേർക്കുന്ന രീതി"
              : "Choose Student Entry Method"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {studentEntryMode === "name"
              ? lang === "ml"
                ? "ക്ലാസ്സ്, ജെൻഡർ, ഡിവിഷൻ തിരഞ്ഞെടുത്ത് പേരുകൾ വരിവരിയായി ചേർക്കാം."
                : "Select Class, Gender & Division and type student names line-by-line."
              : lang === "ml"
              ? "സമസ്ത CSV അല്ലെങ്കിൽ 17-ഫീൽഡ് Excel ഫയൽ അപ്‌ലോഡ് ചെയ്ത് ഒറ്റ ക്ലിക്കിൽ ചേർക്കാം."
              : "Upload Samastha CSV or 17-column Master Excel in one click."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1.5 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => {
              setStudentEntryMode("name");
              try {
                localStorage.setItem("madrasa_student_entry_mode", "name");
              } catch {
                // ignore
              }
            }}
            className={`min-h-[44px] px-3 sm:px-4 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              studentEntryMode === "name"
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>{lang === "ml" ? "1. പേരുകൾ ടൈപ്പ് ചെയ്യുക" : "1. Line Names"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStudentEntryMode("csv");
              try {
                localStorage.setItem("madrasa_student_entry_mode", "csv");
              } catch {
                // ignore
              }
              onOpenSamasthaModal();
            }}
            className={`min-h-[44px] px-3 sm:px-4 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              studentEntryMode === "csv"
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>{lang === "ml" ? "2. എക്സൽ / CSV" : "2. CSV / Excel"}</span>
          </button>
        </div>
      </section>

      {/* GENERATED SUCCESS PROMPT */}
      {countGenSuccessMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-950 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{countGenSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={onViewSeatingFromMsg}
            className="min-h-[40px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap self-end sm:self-center"
          >
            {lang === "ml" ? "സീറ്റിംഗ് കാണുക →" : "View Seating →"}
          </button>
        </div>
      )}

      {/* MAIN 12-COL SPLIT: ENTRY + DIRECTORY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: ENTRY PANEL */}
        <div className="lg:col-span-5 space-y-3.5">
          {studentEntryMode === "name" ? (
            <>
              <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-gradient-to-r from-emerald-700 to-teal-800 p-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-200 shrink-0" />
                      <span>{t("fastBatchEntryTitle")}</span>
                    </h3>
                  </div>
                  <p className="text-xs text-emerald-100/90 mt-0.5">
                    {t("fastBatchEntrySubtitle")}
                  </p>
                </div>

                <form
                  onSubmit={onSaveBatchStudents}
                  className="p-4 space-y-3"
                >
                  {/* Class + Gender side-by-side on tablet/laptop */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Class Selector */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("selectClass")} *
                      </label>
                      <select
                        value={batchClass}
                        onChange={(e) => {
                          const newClass = e.target.value;
                          setBatchClass(newClass);
                          const divs = classDivisionsMap[newClass] || [];
                          if (divs.length > 0) {
                            if (!divs.some((d) => d.division === batchDivision)) {
                              setBatchDivision(divs[0].division);
                            }
                          } else {
                            setBatchDivision("A");
                          }
                        }}
                        className="w-full min-h-[44px] px-3 border border-slate-200 focus:border-emerald-600 rounded-2xl bg-slate-50 font-bold text-slate-900 text-sm outline-none"
                      >
                        {defaultClasses.map((cl) => (
                          <option key={cl} value={cl}>
                            {formatClassLabel(cl, lang)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Gender Toggle */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("gender")} *
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setBatchGender("Male")}
                          className={`min-h-[44px] px-2 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
                            batchGender === "Male"
                              ? "bg-blue-600 border-blue-700 text-white shadow-xs"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span>{t("boys")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBatchGender("Female")}
                          className={`min-h-[44px] px-2 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
                            batchGender === "Female"
                              ? "bg-pink-600 border-pink-700 text-white shadow-xs"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span>{t("girls")}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Division Selector */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        {t("division")} *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const nextDivLetters = ["A", "B", "C", "D", "E", "F", "G", "H"];
                          const currentLetters = activeDivsForBatch.map((d) => d.division);
                          const nextLetter =
                            nextDivLetters.find((l) => !currentLetters.includes(l)) ||
                            `Div-${activeDivsForBatch.length + 1}`;
                          const newDivObj = {
                            id: `c-${batchClass}-${nextLetter}-${Date.now()}`,
                            division: nextLetter,
                            boys: 0,
                            girls: 0,
                          };
                          setClassDivisionsMap({
                            ...classDivisionsMap,
                            [batchClass]: [...activeDivsForBatch, newDivObj],
                          });
                          setBatchDivision(nextLetter);
                          onShowToast(
                            lang === "ml"
                              ? `${formatClassLabel(batchClass, lang)}-ലേക്ക് ഡിവിഷൻ ${nextLetter} ചേർത്തു.`
                              : `Added Division ${nextLetter} to ${batchClass}.`,
                            "success"
                          );
                        }}
                        className="min-h-[34px] px-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === "ml" ? "ഡിവിഷൻ ചേർക്കുക" : "Add Division"}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 items-center">
                      {activeDivsForBatch.map((dConfig, dIdx) => {
                        const d = dConfig.division;
                        const normD = (d || "A").trim().toUpperCase();
                        const isSelected = (batchDivision || "A").trim().toUpperCase() === normD;
                        const countInDiv = students.filter(
                          (s) => s.classLevel === batchClass && (s.division || "A").trim().toUpperCase() === normD
                        ).length;
                        const rowKey = `${dConfig.id || d}-${dIdx}`;

                        return (
                          <div
                            key={rowKey}
                            className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-2xl p-1"
                          >
                            <button
                              type="button"
                              onClick={() => setBatchDivision(d)}
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 tabular-nums ${
                                isSelected
                                  ? "bg-slate-900 text-white shadow-2xs"
                                  : "bg-white text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              <span>
                                {lang === "ml" ? `ഡിവിഷൻ ${d}` : `Div ${d}`}
                              </span>
                              {countInDiv > 0 && (
                                <span
                                  className={`text-[11px] ${
                                    isSelected ? "text-emerald-300" : "text-slate-500"
                                  }`}
                                >
                                  · {countInDiv}
                                </span>
                              )}
                            </button>

                            {activeDivsForBatch.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (countInDiv > 0) {
                                    setDivisionRemovalModal({
                                      cls: batchClass,
                                      div: d,
                                      count: countInDiv,
                                      dIdx,
                                    });
                                  } else if (onRemoveDivisionWithStudents) {
                                    onRemoveDivisionWithStudents(batchClass, d, "delete_students");
                                  } else {
                                    const updatedList = activeDivsForBatch.filter(
                                      (_, i) => i !== dIdx
                                    );
                                    setClassDivisionsMap({
                                      ...classDivisionsMap,
                                      [batchClass]: updatedList,
                                    });
                                    if (batchDivision === d) {
                                      setBatchDivision(updatedList[0]?.division || "A");
                                    }
                                    onShowToast(
                                      lang === "ml"
                                        ? `${batchClass} ഡിവിഷൻ ${d} ഒഴിവാക്കി.`
                                        : `Removed Division ${d} from ${batchClass}.`,
                                      "info"
                                    );
                                  }
                                }}
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                                title={
                                  lang === "ml"
                                    ? `ഡിവിഷൻ ${d} നീക്കം ചെയ്യുക`
                                    : `Remove Division ${d}`
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Placeholder Roll Replacement Banner */}
                  {matchingCohortPlaceholders.length > 0 && (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-950 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-amber-900">
                          {lang === "ml"
                            ? `${formatClassLabel(batchClass, lang)} · ഡിവിഷൻ ${batchDivision}: ${matchingCohortPlaceholders.length} ഓട്ടോ റോൾ നമ്പറുകൾ ഉണ്ട്`
                            : `${batchClass} Div ${batchDivision}: ${matchingCohortPlaceholders.length} generated roll numbers exist`}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-900/85 leading-relaxed">
                        {lang === "ml"
                          ? "താഴെ യഥാർത്ഥ പേരുകൾ ടൈപ്പ് ചെയ്ത് സേവ് ചെയ്യുമ്പോൾ നിലവിലുള്ള റോൾ നമ്പറുകളിലേക്ക് ഈ പേരുകൾ തനിയെ ചേർക്കപ്പെടും."
                          : "Entered names replace generated roll numbers automatically without duplicating counts."}
                      </p>

                      <div className="pt-2 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-xs">
                          <input
                            type="checkbox"
                            checked={replacePlaceholderMode}
                            onChange={(e) =>
                              setReplacePlaceholderMode(e.target.checked)
                            }
                            className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                          />
                          <span>
                            {lang === "ml"
                              ? "റോൾ നമ്പറുകളിലേക്ക് പേര് നൽകുക"
                              : "Assign to existing rolls"}
                          </span>
                        </label>

                        {confirmClearPlaceholders ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onRemovePlaceholderIds(
                                  new Set(matchingCohortPlaceholders.map((p) => p.id))
                                );
                                setConfirmClearPlaceholders(false);
                                onShowToast(
                                  lang === "ml"
                                    ? "റോൾ നമ്പറുകൾ ഒഴിവാക്കി."
                                    : "Generated roll numbers removed.",
                                  "info"
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {lang === "ml" ? "മായ്ക്കുക" : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearPlaceholders(false)}
                              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmClearPlaceholders(true)}
                            className="text-[11px] font-bold text-rose-700 hover:bg-rose-100 px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>
                              {lang === "ml"
                                ? "ഓട്ടോ റോൾ മായ്ക്കുക"
                                : "Clear Rolls"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Multiline Student Names Input */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700 tabular-nums">
                        {t("studentNamesList")} ({parsedBatchLines.length}) *
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onLoadCohortNames}
                          className="min-h-[34px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{lang === "ml" ? "പുതുക്കുക" : "Refresh"}</span>
                        </button>
                        {batchNamesText.trim().length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBatchNamesText("")}
                            className="min-h-[34px] px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{lang === "ml" ? "മായ്ക്കുക" : "Clear"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-emerald-800 font-medium">
                      {lang === "ml"
                        ? `${formatClassLabel(batchClass, lang)} · ഡിവിഷൻ ${batchDivision} · ${
                            batchGender === "Male" ? "ആൺ" : "പെൺ"
                          }`
                        : `${batchClass} · Div ${batchDivision} · ${
                            batchGender === "Male" ? "Boys" : "Girls"
                          }`}
                    </p>

                    <textarea
                      required
                      value={batchNamesText}
                      onChange={(e) => setBatchNamesText(e.target.value)}
                      rows={5}
                      placeholder={t("studentNamesListPlaceholder")}
                      className="w-full p-3 border border-slate-200 focus:border-emerald-500 rounded-2xl bg-slate-50 focus:bg-white text-slate-900 font-medium text-xs sm:text-sm leading-relaxed outline-none transition"
                    />

                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        {lang === "ml"
                          ? "ക്ലാസ്സ് / ഡിവിഷൻ / ജെൻഡർ മാറ്റുമ്പോൾ നിലവിലെ പേരുകൾ തനിയെ ലോഡ് ആകും."
                          : "Existing names auto-load when you change class, division, or gender."}
                      </span>
                    </p>
                  </div>

                  {/* Live Parsed Preview */}
                  {parsedBatchLines.length > 0 && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-950 tabular-nums">
                        <span>
                          {lang === "ml" ? "ലിസ്റ്റ് പ്രിവ്യൂ" : "List Preview"}
                        </span>
                        <span>
                          {parsedBatchLines.length}{" "}
                          {lang === "ml" ? "കുട്ടികൾ" : "Students"}
                        </span>
                      </div>
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                        {parsedBatchLines.map((line, idx) => {
                          const parsed = parseBatchStudentLine(
                            line,
                            parseInt(batchStartAdm, 10)
                              ? parseInt(batchStartAdm, 10) + idx
                              : idx + 1
                          );
                          return (
                            <div
                              key={`batch-line-${parsed.admNo || idx}`}
                              className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-emerald-100 text-xs"
                            >
                              <span className="font-mono text-[11px] font-bold text-slate-500 tabular-nums">
                                #{parsed.admNo || idx + 1}
                              </span>
                              <span className="font-semibold text-slate-800 truncate">
                                {parsed.studentName}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {batchSuccessMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{batchSuccessMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!batchNamesText.trim()}
                    className="w-full min-h-[48px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {t("saveStudentsList")} ({formatClassLabel(batchClass, lang)} ·{" "}
                      {batchGender === "Male" ? t("boys") : t("girls")})
                    </span>
                  </button>
                </form>
              </section>

              {/* Collapsible Add Single Student */}
              <details className="group bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                <summary className="p-4 sm:p-5 font-bold text-xs sm:text-sm text-slate-800 hover:text-emerald-700 cursor-pointer flex items-center justify-between select-none">
                  <span className="flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t("addSingleStudent")}</span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform shrink-0" />
                </summary>

                <div className="p-4 sm:p-5 pt-0 border-t border-slate-100">
                  <form onSubmit={onAddStudent} className="space-y-3 pt-4 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">
                          {t("rollAdmNo")}
                        </label>
                        <input
                          type="text"
                          value={newStudent.admissionNumber || ""}
                          onChange={(e) =>
                            setNewStudent({
                              ...newStudent,
                              admissionNumber: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                          placeholder="e.g. 1045"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">
                          {t("gender")} *
                        </label>
                        <select
                          value={newStudent.gender || "Male"}
                          onChange={(e) =>
                            setNewStudent({
                              ...newStudent,
                              gender: e.target.value as any,
                            })
                          }
                          className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none"
                        >
                          <option value="Male">{t("boys")}</option>
                          <option value="Female">{t("girls")}</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">
                        {t("studentName")} *
                      </label>
                      <input
                        type="text"
                        required
                        value={newStudent.name || ""}
                        onChange={(e) =>
                          setNewStudent({ ...newStudent, name: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. Muhammed Shafi"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">
                          {t("selectClass")} *
                        </label>
                        <select
                          value={newStudent.classLevel || "Class 5"}
                          onChange={(e) =>
                            setNewStudent({
                              ...newStudent,
                              classLevel: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-slate-50 font-bold text-slate-800 outline-none"
                        >
                          {defaultClasses.map((cl) => (
                            <option key={cl} value={cl}>
                              {formatClassLabel(cl, lang)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">
                          {t("division")}
                        </label>
                        <select
                          value={newStudent.division || "A"}
                          onChange={(e) =>
                            setNewStudent({
                              ...newStudent,
                              division: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-slate-50 uppercase font-bold text-slate-800 outline-none"
                        >
                          {(classDivisionsMap[newStudent.classLevel || "Class 5"] &&
                          classDivisionsMap[newStudent.classLevel || "Class 5"].length >
                            0
                            ? classDivisionsMap[newStudent.classLevel || "Class 5"]
                            : [{ division: "A" }]
                          ).map((d, dIdx) => (
                            <option key={`${d.division || "div"}-${dIdx}`} value={d.division}>
                              {lang === "ml" ? `ഡിവിഷൻ ${d.division}` : `Division ${d.division}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t("saveStudent")}</span>
                    </button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-gradient-to-r from-teal-700 via-emerald-700 to-teal-900 p-5 text-white space-y-1.5">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-amber-300 shrink-0" />
                  <h3 className="font-bold text-sm sm:text-base">
                    {lang === "ml"
                      ? "സമസ്ത CSV / 17-കോളം എക്സൽ ഫയൽ"
                      : "Samastha CSV & Master Excel Import"}
                  </h3>
                </div>
                <p className="text-xs text-emerald-100/90 leading-relaxed">
                  {lang === "ml"
                    ? "ഫയൽ അപ്‌ലോഡ് ചെയ്താൽ കുട്ടികളുടെ പേര്, അഡ്മിഷൻ നമ്പർ, ക്ലാസ്, ജനനത്തീയതി, ആധാർ എന്നിവ ഒറ്റയടിക്ക് ചേർക്കപ്പെടും."
                    : "Automatically imports student names, admission numbers, classes, DOB, and Aadhaar."}
                </p>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-medium text-slate-500">
                      {lang === "ml" ? "ജനനത്തീയതി (DOB)" : "With DOB"}
                    </div>
                    <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                      {students.filter((s) => Boolean(s.dob)).length} / {students.length}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-medium text-slate-500">
                      {lang === "ml" ? "ആധാർ (Aadhaar)" : "With Aadhaar"}
                    </div>
                    <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                      {students.filter((s) => Boolean(s.aadhaar)).length} / {students.length}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenSamasthaModal}
                  className="w-full min-h-[48px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "സമസ്ത CSV / Excel ഫയൽ അപ്‌ലോഡ് ചെയ്യുക"
                      : "Select & Upload CSV / Excel"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudentEntryMode("name")}
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition cursor-pointer"
                >
                  {lang === "ml"
                    ? "പേരുകൾ നേരിട്ട് ടൈപ്പ് ചെയ്യുന്ന മോഡിലേക്ക് മാറുക →"
                    : "Switch to Manual Names →"}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: ENROLLED STUDENTS DIRECTORY */}
        <div className="lg:col-span-7">
          <section className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            {/* Header & Directory Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                  <span>{t("studentDirectory")}</span>
                  {isBulkEditing && (
                    <span className="text-xs font-semibold text-amber-700">
                      · {lang === "ml" ? "ബാച്ച് എഡിറ്റിംഗ്" : "Bulk Edit"}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {isBulkEditing
                    ? lang === "ml"
                      ? "താഴെ നേരിട്ട് വിവരങ്ങൾ തിരുത്തുകയോ പുതിയ വരികൾ ചേർക്കുകയോ ചെയ്യാം."
                      : "Edit student details directly or add new rows below."
                    : lang === "ml"
                    ? `ആകെ ${students.length} കുട്ടികളിൽ ${filteredStudents.length} പേരെ കാണിക്കുന്നു.`
                    : `Showing ${filteredStudents.length} of ${students.length} enrolled students.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isBulkEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={onSaveBulkEdit}
                      className="min-h-[42px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Save className="w-4 h-4 shrink-0" />
                      <span>
                        {lang === "ml" ? "മാറ്റങ്ങൾ സേവ്" : "Save Changes"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onCancelBulkEdit}
                      className="min-h-[42px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition"
                    >
                      {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onOpenAutoRollModal}
                      className="min-h-[42px] px-3.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                    >
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === "ml" ? "ഓട്ടോ റോൾ നമ്പർ" : "Auto Roll No"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onStartBulkEdit}
                      className="min-h-[42px] px-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                    >
                      <Edit className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === "ml" ? "ബാച്ച് എഡിറ്റ്" : "Bulk Edit"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onClearAllStudents}
                      className="min-h-[42px] px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === "ml" ? "എല്ലാം നീക്കുക" : "Delete All"}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Search & Filters */}
            {!isBulkEditing && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
                  <div className="relative sm:col-span-2 md:col-span-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder={t("searchStudentPlaceholder")}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full min-h-[44px] text-xs pl-9 pr-3 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <select
                    value={filterClass}
                    onChange={(e) => setFilterClass(e.target.value)}
                    className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none"
                  >
                    <option value="All">{t("allClasses")}</option>
                    {availableClassLevels.map((cl) => (
                      <option key={cl} value={cl}>
                        {formatClassLabel(cl, lang)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterDivision}
                    onChange={(e) => setFilterDivision(e.target.value)}
                    className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none"
                  >
                    <option value="All">
                      {lang === "ml" ? "എല്ലാ ഡിവിഷനും" : "All Divisions"}
                    </option>
                    {allUniqueDivisions.map((div) => (
                      <option key={div} value={div}>
                        {lang === "ml" ? `ഡിവിഷൻ ${div}` : `Division ${div}`}
                      </option>
                    ))}
                  </select>

                  {shiftsCount > 1 && (
                    <select
                      value={filterShift}
                      onChange={(e) => setFilterShift(e.target.value)}
                      className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none"
                    >
                      <option value="All">{t("allShifts")}</option>
                      <option value="Shift 1">{formatShiftLabel("Shift 1", lang)}</option>
                      <option value="Shift 2">{formatShiftLabel("Shift 2", lang)}</option>
                      {shiftsCount >= 3 && (
                        <option value="Shift 3">{formatShiftLabel("Shift 3", lang)}</option>
                      )}
                    </select>
                  )}

                  <select
                    value={filterGender}
                    onChange={(e) => setFilterGender(e.target.value)}
                    className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none"
                  >
                    <option value="All">{t("allGenders")}</option>
                    <option value="Male">{t("boys")}</option>
                    <option value="Female">{t("girls")}</option>
                  </select>
                </div>

                {hasActiveFilters && (
                  <div className="flex items-center justify-between bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl text-xs">
                    <span className="text-amber-900 font-semibold">
                      {lang === "ml"
                        ? "ഫിൽട്ടർ സജീവമാണ്"
                        : "Active filters applied"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setFilterClass("All");
                        setFilterDivision("All");
                        setFilterShift("All");
                        setFilterGender("All");
                      }}
                      className="px-3 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{lang === "ml" ? "ഫിൽട്ടർ മാറ്റുക" : "Reset"}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MOBILE-NATIVE CARD LIST (< md) */}
            <div className="md:hidden space-y-3">
              {!isBulkEditing && (
                <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowMobileQuickAdd((prev) => !prev)}
                    className="w-full min-h-[46px] px-4 flex items-center justify-between text-xs font-bold text-emerald-900 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="w-4 h-4 text-emerald-600" />
                      <span>
                        {lang === "ml"
                          ? "ഒരു കുട്ടിയെ പെട്ടെന്ന് ചേർക്കുക"
                          : "Quick Add Single Student"}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        showMobileQuickAdd ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showMobileQuickAdd && (
                    <div className="p-3.5 pt-0 space-y-2.5 border-t border-emerald-200/70">
                      <div className="grid grid-cols-2 gap-2 pt-3">
                        <input
                          type="text"
                          placeholder={lang === "ml" ? "കുട്ടിയുടെ പേര് *" : "Student Name *"}
                          value={quickAddName}
                          onChange={(e) => setQuickAddName(e.target.value)}
                          className="col-span-2 min-h-[44px] px-3 border border-emerald-300 rounded-xl bg-white text-xs font-bold"
                        />
                        <input
                          type="text"
                          placeholder={lang === "ml" ? "റോൾ നമ്പർ" : "Roll"}
                          value={quickAddRollNo}
                          onChange={(e) => setQuickAddRollNo(e.target.value)}
                          className="min-h-[42px] px-3 border border-emerald-300 rounded-xl bg-white text-xs font-mono font-bold"
                        />
                        <input
                          type="text"
                          placeholder={lang === "ml" ? "അഡ്മിഷൻ നമ്പർ" : "Adm No"}
                          value={quickAddAdmNo}
                          onChange={(e) => setQuickAddAdmNo(e.target.value)}
                          className="min-h-[42px] px-3 border border-emerald-300 rounded-xl bg-white text-xs font-mono font-bold"
                        />
                        <select
                          value={quickAddClass}
                          onChange={(e) => {
                            const cl = e.target.value;
                            setQuickAddClass(cl);
                            setQuickAddRollNo(computeNextRoll(cl, quickAddGender));
                          }}
                          className="min-h-[42px] px-2.5 border border-emerald-300 rounded-xl bg-white text-xs font-bold"
                        >
                          {defaultClasses.map((cl) => (
                            <option key={cl} value={cl}>
                              {formatClassLabel(cl, lang)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={quickAddGender}
                          onChange={(e) => {
                            const gen = e.target.value as "Male" | "Female";
                            setQuickAddGender(gen);
                            setQuickAddRollNo(computeNextRoll(quickAddClass, gen));
                          }}
                          className="min-h-[42px] px-2.5 border border-emerald-300 rounded-xl bg-white text-xs font-bold"
                        >
                          <option value="Male">{t("boys")}</option>
                          <option value="Female">{t("girls")}</option>
                        </select>
                        <select
                          value={quickAddDiv}
                          onChange={(e) => setQuickAddDiv(e.target.value)}
                          className="min-h-[42px] px-2.5 border border-emerald-300 rounded-xl bg-white text-xs font-bold uppercase"
                        >
                          {defaultDivisions.map((d) => (
                            <option key={d} value={d}>
                              {lang === "ml" ? `ഡിവിഷൻ ${d}` : `Div ${d}`}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          placeholder={lang === "ml" ? "ഫോൺ നമ്പർ" : "Phone"}
                          value={quickAddPhone}
                          onChange={(e) => setQuickAddPhone(e.target.value)}
                          className="min-h-[42px] px-3 border border-emerald-300 rounded-xl bg-white text-xs font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onInlineQuickAddStudent()}
                        className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{lang === "ml" ? "ലിസ്റ്റിൽ ചേർക്കുക" : "Add Student"}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {isBulkEditing ? (
                bulkStudents.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-slate-200 rounded-2xl">
                    {t("noStudentsFound")}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {bulkStudents.map((s, idx) => (
                      <div
                        key={`${s.id || "bulk-mob"}-${idx}`}
                        className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/30 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-500 tabular-nums">
                            #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteBulkRow(idx)}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={s.name || ""}
                          onChange={(e) => onUpdateBulkField(idx, "name", e.target.value)}
                          placeholder={lang === "ml" ? "കുട്ടിയുടെ പേര്" : "Student Name"}
                          className="w-full min-h-[42px] px-3 border border-slate-300 rounded-xl bg-white text-xs font-bold"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={s.rollNo ?? s.rollNumber ?? ""}
                            onChange={(e) => onUpdateBulkField(idx, "rollNo", e.target.value)}
                            placeholder={lang === "ml" ? "റോൾ" : "Roll"}
                            className="min-h-[40px] px-2.5 border border-slate-300 rounded-xl bg-white text-xs font-mono font-bold text-center"
                          />
                          <input
                            type="text"
                            value={s.admissionNumber || ""}
                            onChange={(e) =>
                              onUpdateBulkField(idx, "admissionNumber", e.target.value)
                            }
                            placeholder={lang === "ml" ? "അഡ്മിഷൻ" : "Adm No"}
                            className="min-h-[40px] px-2.5 border border-slate-300 rounded-xl bg-white text-xs font-mono"
                          />
                          <select
                            value={s.gender || "Male"}
                            onChange={(e) => onUpdateBulkField(idx, "gender", e.target.value)}
                            className="min-h-[40px] px-2 border border-slate-300 rounded-xl bg-white text-xs font-bold"
                          >
                            <option value="Male">{t("boys")}</option>
                            <option value="Female">{t("girls")}</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={s.classLevel || "Class 1"}
                            onChange={(e) => onUpdateBulkField(idx, "classLevel", e.target.value)}
                            className="min-h-[40px] px-2 border border-slate-300 rounded-xl bg-white text-xs font-bold"
                          >
                            {defaultClasses.map((cl) => (
                              <option key={cl} value={cl}>
                                {formatClassLabel(cl, lang)}
                              </option>
                            ))}
                          </select>
                          <select
                            value={s.division || "A"}
                            onChange={(e) => onUpdateBulkField(idx, "division", e.target.value)}
                            className="min-h-[40px] px-2 border border-slate-300 rounded-xl bg-white text-xs font-bold uppercase"
                          >
                            {Array.from(new Set([...defaultDivisions, "E", "F"])).map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={s.customPin || ""}
                            onChange={(e) => onUpdateBulkField(idx, "customPin", e.target.value)}
                            placeholder="PIN"
                            className="min-h-[40px] px-2 border border-indigo-300 rounded-xl bg-indigo-50/40 text-xs font-mono text-center"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : sortedStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 border border-slate-200 rounded-2xl">
                  {t("noStudentsFound")}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedStudents.map((s, sIdx) => (
                    <div
                      key={`${s.id || s.admissionNumber || "st-mob"}-${sIdx}`}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="flex flex-col items-center shrink-0">
                            <input
                              type="text"
                              value={s.rollNo ?? s.rollNumber ?? ""}
                              onChange={(e) =>
                                onUpdateStudentRollInline(s.id, e.target.value)
                              }
                              placeholder="—"
                              className="w-12 min-h-[38px] text-center font-mono font-bold border border-slate-200 focus:border-emerald-500 rounded-xl bg-slate-50 text-emerald-950 text-xs tabular-nums outline-none"
                              title={lang === "ml" ? "റോൾ നമ്പർ തിരുത്താം" : "Edit roll number"}
                            />
                            <span className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                              #{sIdx + 1}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="font-bold text-sm text-slate-900 break-words">
                              {s.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5 tabular-nums">
                              <span>{formatClassLabel(s.classLevel, lang)}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {lang === "ml"
                                  ? `ഡിവിഷൻ ${s.division || "A"}`
                                  : `Div ${s.division || "A"}`}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  s.gender === "Male"
                                    ? "text-blue-700 font-semibold"
                                    : "text-pink-700 font-semibold"
                                }
                              >
                                {s.gender === "Male" ? t("boys") : t("girls")}
                              </span>
                              {shiftsCount > 1 && s.shift && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatShiftLabel(s.shift, lang)}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditStudent(s)}
                            className="min-h-[42px] min-w-[42px] flex items-center justify-center text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl cursor-pointer transition"
                            title={t("edit")}
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStudent(s.id)}
                            className="min-h-[42px] min-w-[42px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer transition"
                            title={t("delete")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 tabular-nums">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {s.admissionNumber && <span>Adm: {s.admissionNumber}</span>}
                          {s.samasthaId && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>ID: {s.samasthaId}</span>
                            </>
                          )}
                          {s.phone && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{s.phone}</span>
                            </>
                          )}
                          {isPlaceholderStudent(s) && (
                            <span className="text-indigo-700 font-semibold">
                              · {lang === "ml" ? "ഓട്ടോ റോൾ" : "Auto Roll"}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onEditStudent(s)}
                          className="text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>{s.customPin ? `PIN ${s.customPin}` : "PIN"}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* DESKTOP TABLE (md+) */}
            <div className="hidden md:block flex-1 overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 select-none text-[11px]">
                    <th className="p-2.5 font-bold w-12 text-center text-slate-500">#</th>
                    <th
                      onClick={() => onStudentSort("rollNo")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1 text-emerald-950 font-bold">
                        <span>{lang === "ml" ? "റോൾ നമ്പർ" : "Roll No"}</span>
                        <span className="text-[10px] text-emerald-600">
                          {studentSortField === "rollNo"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => onStudentSort("admissionNumber")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        <span>{lang === "ml" ? "അഡ്മിഷൻ" : "Adm No"}</span>
                        <span className="text-[10px] text-slate-400">
                          {studentSortField === "admissionNumber"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => onStudentSort("id")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        <span>{lang === "ml" ? "ഐഡി" : "ID"}</span>
                        <span className="text-[10px] text-slate-400">
                          {studentSortField === "id"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => onStudentSort("name")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        <span>{t("studentName")}</span>
                        <span className="text-[10px] text-slate-400">
                          {studentSortField === "name"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => onStudentSort("gender")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        <span>{t("gender")}</span>
                        <span className="text-[10px] text-slate-400">
                          {studentSortField === "gender"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => onStudentSort("classLevel")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        <span>{t("selectClass")}</span>
                        <span className="text-[10px] text-slate-400">
                          {studentSortField === "classLevel"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => onStudentSort("division")}
                      className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        <span>{t("division")}</span>
                        <span className="text-[10px] text-slate-400">
                          {studentSortField === "division"
                            ? studentSortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </div>
                    </th>
                    {shiftsCount > 1 && (
                      <th
                        onClick={() => onStudentSort("shift")}
                        className="p-2.5 font-bold cursor-pointer hover:bg-slate-200/80 transition whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1">
                          <span>{t("shift")}</span>
                          <span className="text-[10px] text-slate-400">
                            {studentSortField === "shift"
                              ? studentSortDirection === "asc"
                                ? "▲"
                                : "▼"
                              : "↕"}
                          </span>
                        </div>
                      </th>
                    )}
                    <th className="p-2.5 font-bold whitespace-nowrap">
                      {lang === "ml" ? "ഫോൺ / രക്ഷിതാവ്" : "Phone / Guardian"}
                    </th>
                    <th className="p-2.5 font-bold whitespace-nowrap">
                      {lang === "ml" ? "കസ്റ്റം PIN" : "Custom PIN"}
                    </th>
                    <th className="p-2.5 font-bold w-20 text-center whitespace-nowrap">
                      {t("actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 tabular-nums">
                  {isBulkEditing ? (
                    bulkStudents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={shiftsCount > 1 ? 12 : 11}
                          className="p-8 text-center text-slate-400"
                        >
                          {t("noStudentsFound")}
                        </td>
                      </tr>
                    ) : (
                      bulkStudents.map((s, idx) => (
                        <tr
                          key={`${s.id || "bulk"}-${idx}`}
                          className="bg-amber-50/20 hover:bg-amber-50/40"
                        >
                          <td className="p-2 text-center font-mono text-slate-400 font-bold">
                            {idx + 1}
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={s.rollNo ?? s.rollNumber ?? ""}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "rollNo", e.target.value)
                              }
                              placeholder={lang === "ml" ? "റോൾ" : "Roll"}
                              className="w-14 p-1.5 border border-slate-300 rounded-lg font-mono font-bold text-xs bg-white text-emerald-950 text-center"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={s.admissionNumber || ""}
                              onChange={(e) =>
                                onUpdateBulkField(
                                  idx,
                                  "admissionNumber",
                                  e.target.value
                                )
                              }
                              className="w-20 p-1.5 border border-slate-300 rounded-lg font-mono font-bold text-xs bg-white text-slate-900"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="text"
                              value={s.samasthaId || ""}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "samasthaId", e.target.value)
                              }
                              placeholder="—"
                              className="w-16 p-1.5 border border-slate-300 rounded-lg font-mono text-xs bg-white text-slate-700 text-center"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={s.name || ""}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "name", e.target.value)
                              }
                              className="w-full p-1.5 border border-slate-300 rounded-lg font-semibold text-xs bg-white text-slate-900 min-w-[130px]"
                              placeholder={lang === "ml" ? "കുട്ടിയുടെ പേര്" : "Student Name"}
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={s.gender || "Male"}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "gender", e.target.value)
                              }
                              className="p-1.5 border border-slate-300 rounded-lg font-semibold text-xs bg-white text-slate-800"
                            >
                              <option value="Male">{t("boys")}</option>
                              <option value="Female">{t("girls")}</option>
                            </select>
                          </td>
                          <td className="p-1.5">
                            <select
                              value={s.classLevel || "Class 1"}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "classLevel", e.target.value)
                              }
                              className="p-1.5 border border-slate-300 rounded-lg font-bold text-xs bg-white text-slate-800"
                            >
                              {defaultClasses.map((cl) => (
                                <option key={cl} value={cl}>
                                  {formatClassLabel(cl, lang)}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5">
                            <select
                              value={s.division || "A"}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "division", e.target.value)
                              }
                              className="p-1.5 border border-slate-300 rounded-lg font-bold text-xs bg-white uppercase text-slate-800"
                            >
                              {Array.from(new Set([...defaultDivisions, "E", "F"])).map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </td>
                          {shiftsCount > 1 && (
                            <td className="p-1.5">
                              <select
                                value={s.shift || "Shift 1"}
                                onChange={(e) =>
                                  onUpdateBulkField(idx, "shift", e.target.value)
                                }
                                className="p-1.5 border border-slate-300 rounded-lg font-semibold text-xs bg-white text-slate-800"
                              >
                                <option value="Shift 1">
                                  {formatShiftLabel("Shift 1", lang)}
                                </option>
                                <option value="Shift 2">
                                  {formatShiftLabel("Shift 2", lang)}
                                </option>
                                {shiftsCount >= 3 && (
                                  <option value="Shift 3">
                                    {formatShiftLabel("Shift 3", lang)}
                                  </option>
                                )}
                              </select>
                            </td>
                          )}
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={s.phone || ""}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "phone", e.target.value)
                              }
                              placeholder="Phone"
                              className="w-24 p-1.5 border border-slate-300 rounded-lg font-mono text-xs bg-white text-slate-900"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={s.customPin || ""}
                              onChange={(e) =>
                                onUpdateBulkField(idx, "customPin", e.target.value)
                              }
                              placeholder="PIN"
                              className="w-16 p-1.5 border border-indigo-300 rounded-lg font-mono font-bold text-xs bg-indigo-50/40 text-indigo-950 text-center"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => onDeleteBulkRow(idx)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Delete Row"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )
                  ) : (
                    <>
                      {/* INLINE QUICK ADD STUDENT ROW */}
                      <tr className="bg-emerald-50/70 border-b border-emerald-200">
                        <td className="p-2 text-center text-[10px] font-bold text-emerald-800 whitespace-nowrap">
                          {lang === "ml" ? "+ പുതിയത്" : "+ NEW"}
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            placeholder={lang === "ml" ? "റോൾ" : "Roll"}
                            value={quickAddRollNo}
                            onChange={(e) => setQuickAddRollNo(e.target.value)}
                            className="w-16 p-1.5 border border-emerald-300 rounded-lg font-mono font-bold text-xs bg-white text-emerald-950 text-center"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            placeholder={lang === "ml" ? "അഡ്മിഷൻ" : "Adm No"}
                            value={quickAddAdmNo}
                            onChange={(e) => setQuickAddAdmNo(e.target.value)}
                            className="w-20 p-1.5 border border-emerald-300 rounded-lg font-mono font-bold text-xs bg-white text-slate-900"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <input
                            type="text"
                            placeholder={lang === "ml" ? "ഐഡി" : "ID"}
                            value={quickAddSamasthaId}
                            onChange={(e) => setQuickAddSamasthaId(e.target.value)}
                            className="w-16 p-1.5 border border-emerald-300 rounded-lg font-mono text-xs bg-white text-slate-700 text-center"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            placeholder={
                              lang === "ml" ? "കുട്ടിയുടെ പേര്..." : "Student Name..."
                            }
                            value={quickAddName}
                            onChange={(e) => setQuickAddName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") onInlineQuickAddStudent();
                            }}
                            className="w-full min-w-[150px] p-1.5 border border-emerald-300 rounded-lg font-bold text-xs bg-white text-slate-900"
                          />
                        </td>
                        <td className="p-1.5">
                          <select
                            value={quickAddGender}
                            onChange={(e) => {
                              const gen = e.target.value as "Male" | "Female";
                              setQuickAddGender(gen);
                              setQuickAddRollNo(computeNextRoll(quickAddClass, gen));
                            }}
                            className="p-1.5 border border-emerald-300 rounded-lg font-bold text-xs bg-white text-slate-800"
                          >
                            <option value="Male">{t("boys")}</option>
                            <option value="Female">{t("girls")}</option>
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={quickAddClass}
                            onChange={(e) => {
                              const cl = e.target.value;
                              setQuickAddClass(cl);
                              setQuickAddRollNo(computeNextRoll(cl, quickAddGender));
                            }}
                            className="p-1.5 border border-emerald-300 rounded-lg font-bold text-xs bg-white text-slate-800"
                          >
                            {defaultClasses.map((cl) => (
                              <option key={cl} value={cl}>
                                {formatClassLabel(cl, lang)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={quickAddDiv}
                            onChange={(e) => setQuickAddDiv(e.target.value)}
                            className="p-1.5 border border-emerald-300 rounded-lg font-bold text-xs bg-white text-slate-800 uppercase"
                          >
                            {defaultDivisions.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </td>
                        {shiftsCount > 1 && (
                          <td className="p-1.5">
                            <select
                              value={quickAddShift}
                              onChange={(e) => setQuickAddShift(e.target.value)}
                              className="p-1.5 border border-emerald-300 rounded-lg font-semibold text-xs bg-white text-slate-800"
                            >
                              <option value="Shift 1">
                                {formatShiftLabel("Shift 1", lang)}
                              </option>
                              <option value="Shift 2">
                                {formatShiftLabel("Shift 2", lang)}
                              </option>
                              {shiftsCount >= 3 && (
                                <option value="Shift 3">
                                  {formatShiftLabel("Shift 3", lang)}
                                </option>
                              )}
                            </select>
                          </td>
                        )}
                        <td className="p-1.5">
                          <input
                            type="tel"
                            placeholder="Phone"
                            value={quickAddPhone}
                            onChange={(e) => setQuickAddPhone(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") onInlineQuickAddStudent();
                            }}
                            className="w-24 p-1.5 border border-emerald-300 rounded-lg font-mono text-xs bg-white text-slate-900"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            placeholder="PIN"
                            value={quickAddCustomPin}
                            onChange={(e) => setQuickAddCustomPin(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") onInlineQuickAddStudent();
                            }}
                            className="w-14 p-1.5 border border-emerald-300 rounded-lg font-mono text-xs bg-white text-indigo-950 text-center"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => onInlineQuickAddStudent()}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            + {lang === "ml" ? "ചേർക്കുക" : "Add"}
                          </button>
                        </td>
                      </tr>

                      {sortedStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={shiftsCount > 1 ? 12 : 11}
                            className="p-8 text-center text-slate-400"
                          >
                            {t("noStudentsFound")}
                          </td>
                        </tr>
                      ) : (
                        sortedStudents.map((s, sIdx) => (
                          <tr
                            key={`${s.id || s.admissionNumber || "st"}-${sIdx}`}
                            className="hover:bg-slate-50/70 transition"
                          >
                            <td className="p-2.5 font-mono text-slate-400 text-center font-bold text-xs">
                              {sIdx + 1}
                            </td>
                            <td className="p-2">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={s.rollNo ?? s.rollNumber ?? ""}
                                  onChange={(e) =>
                                    onUpdateStudentRollInline(s.id, e.target.value)
                                  }
                                  placeholder="—"
                                  className="w-14 p-1 text-center font-mono font-bold border border-slate-200 hover:border-emerald-400 focus:border-emerald-500 rounded-lg bg-white text-emerald-950 text-xs"
                                />
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    s.gender === "Male"
                                      ? "bg-blue-50 text-blue-700"
                                      : "bg-pink-50 text-pink-700"
                                  }`}
                                >
                                  {lang === "ml"
                                    ? s.gender === "Male"
                                      ? "ആ"
                                      : "പെ"
                                    : s.gender === "Male"
                                    ? "B"
                                    : "G"}
                                </span>
                              </div>
                            </td>
                            <td className="p-2.5 font-mono font-bold text-slate-800 text-xs">
                              {s.admissionNumber || "—"}
                            </td>
                            <td className="p-2 text-center font-mono text-xs text-emerald-800">
                              {s.samasthaId || <span className="text-slate-300">—</span>}
                            </td>
                            <td className="p-2.5 font-semibold text-slate-900">
                              <span>{s.name}</span>
                              {isPlaceholderStudent(s) && (
                                <span className="ml-1.5 text-[10px] text-indigo-600 font-semibold">
                                  · {lang === "ml" ? "ഓട്ടോ റോൾ" : "Auto"}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5">
                              <span
                                className={`text-xs font-semibold ${
                                  s.gender === "Male" ? "text-blue-700" : "text-pink-700"
                                }`}
                              >
                                {s.gender === "Male" ? t("boys") : t("girls")}
                              </span>
                            </td>
                            <td className="p-2.5 font-bold text-slate-800 whitespace-nowrap">
                              {formatClassLabel(s.classLevel, lang)}
                            </td>
                            <td className="p-2.5 font-semibold text-slate-700 whitespace-nowrap">
                              {lang === "ml"
                                ? `ഡിവിഷൻ ${s.division || "A"}`
                                : `Div ${s.division || "A"}`}
                            </td>
                            {shiftsCount > 1 && (
                              <td className="p-2.5 font-semibold text-purple-800 whitespace-nowrap">
                                {formatShiftLabel(s.shift || "Shift 1", lang)}
                              </td>
                            )}
                            <td className="p-2.5">
                              {s.phone || s.fatherName ? (
                                <div className="space-y-0.5">
                                  {s.phone && (
                                    <div className="font-mono text-xs font-bold text-slate-800">
                                      {s.phone}
                                    </div>
                                  )}
                                  {s.fatherName && (
                                    <div
                                      className="text-[11px] text-slate-500 truncate max-w-[120px]"
                                      title={s.fatherName}
                                    >
                                      {s.fatherName}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 font-mono text-xs">—</span>
                              )}
                            </td>
                            <td className="p-2.5">
                              {s.customPin ? (
                                <span className="font-mono font-bold text-indigo-700 text-xs">
                                  {s.customPin}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onEditStudent(s)}
                                  className="text-[11px] font-bold text-slate-400 hover:text-indigo-600 underline cursor-pointer"
                                >
                                  {lang === "ml" ? "+ PIN" : "+ PIN"}
                                </button>
                              )}
                            </td>
                            <td className="p-2.5 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditStudent(s)}
                                  className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                                  title={t("edit")}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteStudent(s.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                  title={t("delete")}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {isBulkEditing && (
              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-amber-50/40 p-3.5 rounded-2xl border border-amber-200/70">
                <button
                  type="button"
                  onClick={onAddBulkRow}
                  className="w-full sm:w-auto min-h-[44px] px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-emerald-400" />
                  <span>
                    {lang === "ml" ? "പുതിയ വരി ചേർക്കുക" : "Add New Row"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSaveBulkEdit}
                  className="w-full sm:w-auto min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 tabular-nums"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {lang === "ml"
                      ? `എല്ലാ ${bulkStudents.length} കുട്ടികളെയും സേവ് ചെയ്യുക`
                      : `Save All ${bulkStudents.length} Students`}
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* STEP 2 COMPLETION NAVIGATION */}
      <EnterpriseStepFooter
        title={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 2: കുട്ടികളുടെ വിവരങ്ങൾ തയ്യാറാണ്"
            : "Step 2: Student Directory Ready"
        }
        subtitle={
          lang === "ml"
            ? `${students.length} കുട്ടികളെ ചേർത്തു. ഇനി പരീക്ഷാ ഹാളുകൾ ക്രമീകരിക്കാം.`
            : `${students.length} students enrolled. Next: configure exam halls & benches.`
        }
        backLabel={lang === "ml" ? "പ്രൊഫൈൽ" : "Step 1: Profile"}
        onBack={onBackToStep1}
        nextLabel={lang === "ml" ? "അടുത്തത്: ഹാളുകൾ" : "Next: Exam Halls"}
        onNext={onProceedToStep3}
      />

      {/* DIVISION REMOVAL CHOICE MODAL (PREVENT GHOST STUDENTS) */}
      {divisionRemovalModal && (() => {
        const { cls, div, count, dIdx } = divisionRemovalModal;
        const normDiv = (div || "A").trim().toUpperCase();
        const remainingDivs = activeDivsForBatch.filter((_, i) => i !== dIdx);
        const targetMoveDiv =
          normDiv === "A"
            ? (remainingDivs[0]?.division || "B").trim().toUpperCase()
            : "A";

        return (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
            onClick={() => setDivisionRemovalModal(null)}
          >
            <div
              className="bg-white rounded-3xl max-w-md w-full border border-slate-200 p-6 space-y-4 shadow-2xl text-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-slate-900">
                      {lang === "ml"
                        ? `${formatClassLabel(cls, lang)} - ഡിവിഷൻ ${div} നീക്കം ചെയ്യണോ?`
                        : `Remove ${cls} - Division ${div}?`}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {lang === "ml"
                        ? `ഈ ഡിവിഷനിൽ നിലവിൽ ${count} കുട്ടികൾ ഉണ്ട്.`
                        : `There are currently ${count} student(s) in this division.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDivisionRemovalModal(null)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                {lang === "ml"
                  ? `ഡിവിഷൻ മാത്രം ഒഴിവാക്കിയാൽ പിന്നീട് ഇതേ ഡിവിഷൻ വീണ്ടും ചേർക്കുമ്പോൾ പഴയ കുട്ടികളുടെ പേരുകൾ തിരികെ വരാൻ സാധ്യതയുണ്ട്. അതിനാൽ താഴെയുള്ളതിൽ ഒന്ന് തിരഞ്ഞെടുക്കുക:`
                  : `Deleting only the division label can cause old students to reappear if you re-add this division later. Choose what to do with the ${count} enrolled student(s):`}
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onRemoveDivisionWithStudents) {
                      onRemoveDivisionWithStudents(cls, div, "move_to_a", targetMoveDiv);
                    }
                    setDivisionRemovalModal(null);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? `കുട്ടികളെ ഡിവിഷൻ ${targetMoveDiv}-ലേക്ക് മാറ്റുക (${count} കുട്ടികൾ)`
                      : `Move ${count} Students to Division ${targetMoveDiv}`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onRemoveDivisionWithStudents) {
                      onRemoveDivisionWithStudents(cls, div, "delete_students");
                    }
                    setDivisionRemovalModal(null);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? `ഡിവിഷനും ${count} കുട്ടികളെയും പൂർണ്ണമായി ഡിലീറ്റ് ചെയ്യുക`
                      : `Delete Division & All ${count} Students`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDivisionRemovalModal(null)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
