import React from "react";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Users,
  ArrowRight,
  Layers,
  BookOpen,
  Calendar,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { EnterprisePageHeader } from "./EnterpriseUI";
import { TimetableHealthReport } from "../utils/timetableHealth";
import { ExamTermType, getDefaultSignatureLabels } from "../types";

export interface ClassDivisionGroup {
  classLevel: string;
  totalStudents: number;
  divisions: Array<{
    division: string;
    key: string;
    displayName: string;
    studentCount: number;
  }>;
}

export interface Step1ProfileTabProps {
  lang: "en" | "ml";
  madrasaName: string;
  setMadrasaName?: (val: string) => void;
  madrasaRegNo: string;
  setMadrasaRegNo?: (val: string) => void;
  madrasaPlace: string;
  setMadrasaPlace?: (val: string) => void;
  madrasaWhatsapp: string;
  setMadrasaWhatsapp?: (val: string) => void;
  madrasaNameLabel?: string;
  regNoLabel?: string;
  placeLabel?: string;
  whatsappLabel?: string;
  activeMadrasaId?: string;
  selectedSyllabusName?: string;
  activeExamTerm?: ExamTermType;
  onChangeActiveExamTerm?: (term: ExamTermType) => void;
  activeTimetableName?: string;
  timetableHealth?: TimetableHealthReport;
  onOpenTimetableModal?: () => void;
  onLoadNewerSuperAdminTimetable?: () => void;
  studentsCount: number;
  hallsCount: number;
  shiftsCount: 1 | 2 | 3;
  setShiftsCount: (count: 1 | 2 | 3) => void;
  setActiveShift: (shift: string) => void;
  setShowShiftConfigPanel: (open: boolean) => void;
  shift1Count: number;
  shift2Count: number;
  shift3Count: number;
  groupedClassDivisions: ClassDivisionGroup[];
  classShiftMap: Record<string, "Shift 1" | "Shift 2" | "Shift 3">;
  onQuickAddDivision: (classLevel: string) => void;
  onSetClassAllDivisionsShift: (
    classLevel: string,
    shift: "Shift 1" | "Shift 2" | "Shift 3"
  ) => void;
  onSetDivisionShift: (
    cohortKey: string,
    classLevel: string,
    shift: "Shift 1" | "Shift 2" | "Shift 3"
  ) => void;
  isBackupSectionExpanded: boolean;
  setIsBackupSectionExpanded: (open: boolean) => void;
  onExportFullBackup: () => void;
  onImportBackupFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRequestFactoryReset: () => void;
  onOpenCentralDataModal?: (mode: "backup" | "restore" | "reset") => void;
  onProceedToStudents: () => void;
  onOpenCentralHub?: () => void;
  onShowToast?: (
    message: string,
    type?: "success" | "info" | "warning" | "error",
    title?: string
  ) => void;
  classSignatureLabel?: string;
  headSignatureLabel?: string;
  signatureLabelsCustomized?: boolean;
  onClassSignatureChange?: (val: string) => void;
  onHeadSignatureChange?: (val: string) => void;
  onResetSignatureDefaults?: () => void;
}

export default function Step1ProfileTab({
  lang,
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  madrasaWhatsapp,
  selectedSyllabusName,
  activeExamTerm = "quarterly",
  onChangeActiveExamTerm,
  activeTimetableName,
  timetableHealth,
  onOpenTimetableModal,
  onLoadNewerSuperAdminTimetable,
  studentsCount,
  hallsCount,
  shiftsCount,
  setShiftsCount,
  setActiveShift,
  setShowShiftConfigPanel,
  shift1Count,
  shift2Count,
  shift3Count,
  groupedClassDivisions,
  classShiftMap,
  onQuickAddDivision,
  onSetClassAllDivisionsShift,
  onSetDivisionShift,
  isBackupSectionExpanded,
  setIsBackupSectionExpanded,
  onExportFullBackup,
  onImportBackupFile,
  onRequestFactoryReset,
  onOpenCentralDataModal,
  onProceedToStudents,
  onOpenCentralHub,
  classSignatureLabel,
  headSignatureLabel,
  signatureLabelsCustomized = false,
  onClassSignatureChange,
  onHeadSignatureChange,
  onResetSignatureDefaults,
}: Step1ProfileTabProps) {
  const isProfileIncomplete = !madrasaName.trim();
  const autoDefaults = getDefaultSignatureLabels(madrasaName);
  const resolvedClassSig = classSignatureLabel ?? autoDefaults.classSignatureLabel;
  const resolvedHeadSig = headSignatureLabel ?? autoDefaults.headSignatureLabel;

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-5 pb-4">
      {/* CLEAN ENTERPRISE LIGHT HEADER */}
      <EnterprisePageHeader
        eyebrow={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 1 / 5 · പരീക്ഷാ ക്രമീകരണവും ഷിഫ്റ്റും"
            : "Step 1 of 5 · Exam Setup & Shifts"
        }
        title={
          madrasaName.trim() ||
          (lang === "ml" ? "മദ്റസ പ്രൊഫൈൽ ചേർക്കുക" : "Setup Madrasa Profile")
        }
        icon={<Building2 className="w-5 h-5" />}
        meta={
          <>
            <span>
              {madrasaRegNo.trim()
                ? `${lang === "ml" ? "രജി. നമ്പർ" : "Reg"} ${madrasaRegNo.trim()}`
                : lang === "ml"
                ? "രജി. നമ്പർ ചേർത്തിട്ടില്ല"
                : "Reg No pending"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {madrasaPlace.trim() ||
                (lang === "ml" ? "സ്ഥലം ചേർത്തിട്ടില്ല" : "Place pending")}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {shiftsCount === 1
                ? lang === "ml"
                  ? "1 ഷിഫ്റ്റ്"
                  : "1 Shift"
                : lang === "ml"
                ? `${shiftsCount} ഷിഫ്റ്റുകൾ`
                : `${shiftsCount} Shifts`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-700">
              {studentsCount} {lang === "ml" ? "കുട്ടികൾ" : "Students"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-700">
              {hallsCount} {lang === "ml" ? "ഹാളുകൾ" : "Halls"}
            </span>
          </>
        }
      />

      {/* CARD 1: READ-ONLY MADRASA & SYLLABUS SUMMARY (SINGLE SOURCE OF TRUTH IN CENTRAL HUB) */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {lang === "ml"
                  ? "മദ്റസ പ്രൊഫൈലും സിലബസും"
                  : "Madrasa Profile & Syllabus"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "ml"
                  ? "സ്ഥാപന വിവരങ്ങളും ബോർഡ് സിലബസും സെൻട്രൽ ഹബ്ബിലാണ് നിയന്ത്രിക്കുന്നത്."
                  : "Institution details and official SuperAdmin syllabus are managed centrally in Central Hub."}
              </p>
            </div>
          </div>

          {onOpenCentralHub && (
            <button
              type="button"
              onClick={onOpenCentralHub}
              className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>
                {lang === "ml"
                  ? "സെൻട്രൽ ഹബ്ബിൽ മാറ്റുക"
                  : "Edit in Central Hub"}
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>

        {/* Read-only details grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              {lang === "ml" ? "മദ്റസയുടെ പേര്" : "Madrasa Name"}
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
              {madrasaName.trim() || (lang === "ml" ? "ചേർത്തിട്ടില്ല" : "Not set")}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              {lang === "ml" ? "രജി. നമ്പർ & സ്ഥലം" : "Reg No & Place"}
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5 truncate tabular-nums">
              {madrasaRegNo.trim() ? `#${madrasaRegNo.trim()}` : "—"}
              {madrasaPlace.trim() ? ` · ${madrasaPlace.trim()}` : ""}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              {lang === "ml" ? "സദർ വാട്സ്ആപ്പ്" : "Sadar WhatsApp"}
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5 truncate font-mono tabular-nums">
              {madrasaWhatsapp.trim() || "—"}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
            <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === "ml" ? "തിരഞ്ഞെടുത്ത സിലബസ്" : "Selected Syllabus"}</span>
            </div>
            <div className="text-sm font-bold text-emerald-950 mt-0.5 truncate">
              {selectedSyllabusName?.trim() ||
                (lang === "ml" ? "സെൻട്രൽ ഹബ്ബിൽ തിരഞ്ഞെടുക്കുക" : "Choose in Central Hub")}
            </div>
          </div>
        </div>

        {/* SIGNATURE LABELS CUSTOMIZATION CARD */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200/70 pb-3">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {lang === "ml"
                  ? "പ്രിന്റ് ഒപ്പ് ലേബലുകൾ (Signature Labels)"
                  : "Print Signature Labels"}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {signatureLabelsCustomized
                  ? lang === "ml"
                    ? "മാനുവൽ ആയി എഡിറ്റ് ചെയ്തത് · ഹാൾ ടിക്കറ്റ്, മാർക്ക്ലിസ്റ്റ്, അറ്റൻഡൻസ് ഷീറ്റ് എന്നിവയിലെല്ലാം ബാധകം."
                    : "Custom edited · Applied across Hall Tickets, Marklists, and Attendance Sheets."
                  : lang === "ml"
                  ? `സ്ഥാപനത്തിന്റെ പേര് അനുസരിച്ച് ഓട്ടോ-സെറ്റ് ചെയ്തത് (${autoDefaults.isSchool ? "School" : "Madrasa"}) · ആവശ്യമെങ്കിൽ താഴെ മാറ്റാം.`
                  : `Auto-detected from institution name (${autoDefaults.isSchool ? "School" : "Madrasa"}) · Edit directly below if needed.`}
              </p>
            </div>
            {signatureLabelsCustomized && onResetSignatureDefaults && (
              <button
                type="button"
                onClick={onResetSignatureDefaults}
                className="self-start sm:self-auto px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{lang === "ml" ? "ഓട്ടോ ഡിഫോൾട്ട് ആക്കുക" : "Reset to Auto"}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === "ml" ? "ക്ലാസ് അധ്യാപകന്റെ ഒപ്പ് ലേബൽ" : "Class Teacher / Usthad Signature Label"}
              </label>
              <input
                type="text"
                value={resolvedClassSig}
                onChange={(e) => onClassSignatureChange?.(e.target.value)}
                placeholder={autoDefaults.classSignatureLabel}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white focus:border-indigo-600 text-xs font-bold text-slate-900 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === "ml" ? "സ്ഥാപന മേധാവിയുടെ ഒപ്പ് ലേബൽ" : "Principal / Headmaster / Sadar Signature Label"}
              </label>
              <input
                type="text"
                value={resolvedHeadSig}
                onChange={(e) => onHeadSignatureChange?.(e.target.value)}
                placeholder={autoDefaults.headSignatureLabel}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white focus:border-indigo-600 text-xs font-bold text-slate-900 outline-none"
              />
            </div>
          </div>
        </div>

        {/* ACTIVE EXAM TERM CONTROL STRIP */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900">
              {lang === "ml" ? "നിലവിലെ സജീവ പരീക്ഷാ ടേം (Active Exam Term)" : "Current Active Exam Term"}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === "ml"
                ? "ക്ലാസ് ഉസ്താദ് പോർട്ടൽ തുറക്കുമ്പോൾ ഡിഫോൾട്ടായി ഈ ടേം ആയിരിക്കും കാണിക്കുക."
                : "Default exam term opened in Class Usthad Portal for mark entry."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["quarterly", "half_yearly", "annual", "model"] as const).map((t) => {
              const isCur = activeExamTerm === t;
              const label =
                lang === "ml"
                  ? t === "quarterly"
                    ? "പാദവാർഷികം"
                    : t === "half_yearly"
                    ? "അർദ്ധവാർഷികം"
                    : t === "annual"
                    ? "വാർഷികം"
                    : "മോഡൽ"
                  : t === "quarterly"
                  ? "Quarterly"
                  : t === "half_yearly"
                  ? "Half Yearly"
                  : t === "annual"
                  ? "Annual"
                  : "Model";
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!onChangeActiveExamTerm}
                  onClick={() => onChangeActiveExamTerm?.(t)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer disabled:cursor-default ${
                    isCur
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white border border-slate-200 text-slate-700 hover:border-emerald-400"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {isProfileIncomplete && onOpenCentralHub && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {lang === "ml"
                  ? "മദ്റസയുടെ പേരും വിവരങ്ങളും സെൻട്രൽ ഹബ്ബിൽ ചേർക്കുക — സ്റ്റിക്കറുകളിലും ഹാൾടിക്കറ്റുകളിലും ഇവ പ്രിന്റ് ചെയ്യും."
                  : "Add Madrasa Name and details in Central Hub so they appear on stickers and hall tickets."}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenCentralHub}
              className="min-h-[36px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0 transition"
            >
              {lang === "ml" ? "ഇപ്പോൾ ചേർക്കുക" : "Add Now"}
            </button>
          </div>
        )}

        {/* ACTIVE TIMETABLE CONTEXT STRIP */}
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            timetableHealth?.isOutdated
              ? "bg-amber-50/80 border-amber-200"
              : timetableHealth?.hasNewerSuperAdminUpdate
              ? "bg-emerald-50/70 border-emerald-200"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                timetableHealth?.isOutdated
                  ? "bg-amber-100 text-amber-700"
                  : "bg-white border border-slate-200 text-emerald-700"
              }`}
            >
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500">
                {lang === "ml" ? "സജീവ പരീക്ഷാ ടൈംടേബിൾ" : "Active Exam Timetable"}
              </div>
              <div className="text-sm font-bold text-slate-900 truncate">
                {activeTimetableName || (lang === "ml" ? "പ്രധാന പരീക്ഷാ ടൈംടേബിൾ" : "Main Exam Schedule")}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 text-xs">
                <span className="text-slate-600 font-medium tabular-nums">
                  {lang === "ml"
                    ? timetableHealth?.dateRangeLabelMl || "പരീക്ഷാ തീയതി ചേർത്തിട്ടില്ല"
                    : timetableHealth?.dateRangeLabel || "No exam dates set"}
                </span>
                {timetableHealth?.isOutdated && (
                  <span className="font-bold text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      {lang === "ml"
                        ? "പഴയ തീയതി — പുതിയ പരീക്ഷയ്ക്ക് മാറ്റുക"
                        : "Past exam dates — update before shuffling"}
                    </span>
                  </span>
                )}
                {timetableHealth?.hasNewerSuperAdminUpdate && (
                  <span className="font-bold text-emerald-700">
                    ·{" "}
                    {lang === "ml"
                      ? "പുതിയ ബോർഡ് അപ്ഡേറ്റ് ലഭ്യം"
                      : "New SuperAdmin update available"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {timetableHealth?.hasNewerSuperAdminUpdate && onLoadNewerSuperAdminTimetable && (
              <button
                type="button"
                onClick={onLoadNewerSuperAdminTimetable}
                className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === "ml" ? "പുതിയത് ലോഡ് ചെയ്യുക" : "Load New Update"}</span>
              </button>
            )}
            {onOpenTimetableModal && (
              <button
                type="button"
                onClick={onOpenTimetableModal}
                className="min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
              >
                <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{lang === "ml" ? "ടൈംടേബിൾ മാറ്റുക" : "Manage Timetable"}</span>
              </button>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {lang === "ml"
              ? "ഷിഫ്റ്റും ടൈംടേബിളും ഉറപ്പാക്കിയ ശേഷം അടുത്ത സ്റ്റെപ്പിലേക്ക് കടക്കാം."
              : "Confirm your shift mode and timetable, then proceed to Step 2: Students."}
          </p>
          <button
            type="button"
            onClick={onProceedToStudents}
            className="w-full sm:w-auto min-h-[48px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {lang === "ml"
                ? "അടുത്തത്: സ്റ്റെപ്പ് 2 (കുട്ടികൾ)"
                : "Next: Step 2 (Students)"}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </section>

      {/* CARD 2: EXAM SHIFT MODE & CLASS/DIVISION MAPPING */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {lang === "ml"
                  ? "പരീക്ഷാ ഷിഫ്റ്റ് ക്രമീകരണം"
                  : "Exam Shift Configuration"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "ml"
                  ? "എല്ലാ ക്ലാസുകളും ഒരേ സമയത്താണോ അതോ ഷിഫ്റ്റുകളായി തിരിച്ചാണോ പരീക്ഷ എഴുതുന്നതെന്ന് തിരഞ്ഞെടുക്കുക."
                  : "Choose single shift or split classes across 2–3 shifts."}
              </p>
            </div>
          </div>

          {shiftsCount > 1 && (
            <div className="text-xs font-semibold text-slate-600 tabular-nums">
              <span>S1: {shift1Count}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>S2: {shift2Count}</span>
              {shiftsCount === 3 && (
                <>
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>S3: {shift3Count}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* 3-option segmented mode picker */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-1.5 rounded-2xl bg-slate-100">
          {[
            {
              count: 1 as const,
              titleMl: "സിംഗിൾ ഷിഫ്റ്റ്",
              titleEn: "Single Shift",
              descMl: "എല്ലാ ക്ലാസുകളും ഒന്നിച്ച്",
              descEn: "All classes together",
              activeBg: "bg-emerald-600 text-white shadow-xs",
            },
            {
              count: 2 as const,
              titleMl: "രണ്ട് ഷിഫ്റ്റുകൾ (S1 / S2)",
              titleEn: "Two Shifts (S1 / S2)",
              descMl: "രാവിലെയും ഉച്ചയ്ക്കും",
              descEn: "Morning & Afternoon",
              activeBg: "bg-purple-600 text-white shadow-xs",
            },
            {
              count: 3 as const,
              titleMl: "മൂന്ന് ഷിഫ്റ്റുകൾ (S1–S3)",
              titleEn: "Three Shifts (S1–S3)",
              descMl: "3 സമയങ്ങളിലായി",
              descEn: "3 separate timings",
              activeBg: "bg-teal-600 text-white shadow-xs",
            },
          ].map((opt) => {
            const isSelected = shiftsCount === opt.count;
            return (
              <button
                key={opt.count}
                type="button"
                onClick={() => {
                  setShiftsCount(opt.count);
                  if (opt.count === 1) {
                    setActiveShift("Shift 1");
                    setShowShiftConfigPanel(false);
                  } else {
                    setShowShiftConfigPanel(true);
                  }
                }}
                className={`min-h-[52px] px-4 py-2.5 rounded-xl text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected
                    ? opt.activeBg
                    : "bg-transparent text-slate-700 hover:bg-white/70"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold truncate">
                    {lang === "ml" ? opt.titleMl : opt.titleEn}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      isSelected ? "text-white/85" : "text-slate-500"
                    }`}
                  >
                    {lang === "ml" ? opt.descMl : opt.descEn}
                  </div>
                </div>
                {isSelected && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {shiftsCount === 1 ? (
          <p className="text-xs text-emerald-700 font-medium flex items-center gap-2 px-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {lang === "ml"
                ? "എല്ലാ ക്ലാസുകളിലെയും വിദ്യാർത്ഥികൾ ഒരേ സമയം (ഷിഫ്റ്റ് 1) പരീക്ഷ എഴുതുന്നു."
                : "All classes take exams together in a single shift."}
            </span>
          </p>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "ക്ലാസ് / ഡിവിഷൻ ഷിഫ്റ്റ് നിശ്ചയിക്കുക"
                      : "Assign Shifts to Classes & Divisions"}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {lang === "ml"
                    ? "ഓരോ ക്ലാസിനും ആവശ്യമായ S1 / S2 / S3 ബട്ടൺ ടാപ്പ് ചെയ്യുക."
                    : "Tap S1, S2, or S3 for each class or division."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 lg:max-h-none overflow-y-auto lg:overflow-visible pr-1 lg:pr-0">
              {groupedClassDivisions.map((clsGroup) => {
                const hasDivisions = clsGroup.divisions.length > 1;
                if (!hasDivisions) {
                  const cohort = clsGroup.divisions[0] || {
                    key: clsGroup.classLevel,
                    displayName: clsGroup.classLevel,
                    studentCount: clsGroup.totalStudents,
                  };
                  const currentShift =
                    classShiftMap[cohort.key] ||
                    classShiftMap[clsGroup.classLevel] ||
                    "Shift 1";
                  return (
                    <div
                      key={clsGroup.classLevel}
                      className="bg-white p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900 truncate">
                            {clsGroup.classLevel}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onQuickAddDivision(clsGroup.classLevel)
                            }
                            className="min-h-[28px] px-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold transition cursor-pointer shrink-0 flex items-center gap-0.5"
                            title={
                              lang === "ml"
                                ? `${clsGroup.classLevel}-ലേക്ക് ഡിവിഷൻ ചേർക്കുക`
                                : `Add Division to ${clsGroup.classLevel}`
                            }
                          >
                            <Plus className="w-3 h-3" />
                            <span>{lang === "ml" ? "ഡിവിഷൻ" : "Div"}</span>
                          </button>
                        </div>
                        {clsGroup.totalStudents > 0 && (
                          <span className="text-[11px] text-slate-500 tabular-nums block mt-0.5">
                            {clsGroup.totalStudents}{" "}
                            {lang === "ml" ? "കുട്ടികൾ" : "students"}
                          </span>
                        )}
                      </div>

                      <div className="flex bg-slate-100 p-1 rounded-xl shrink-0 gap-1">
                        {(["Shift 1", "Shift 2", ...(shiftsCount === 3 ? ["Shift 3"] : [])] as Array<
                          "Shift 1" | "Shift 2" | "Shift 3"
                        >).map((sh) => {
                          const label = sh === "Shift 1" ? "S1" : sh === "Shift 2" ? "S2" : "S3";
                          const activeColor =
                            sh === "Shift 1"
                              ? "bg-amber-500 text-white shadow-2xs"
                              : sh === "Shift 2"
                              ? "bg-purple-600 text-white shadow-2xs"
                              : "bg-teal-600 text-white shadow-2xs";
                          return (
                            <button
                              key={sh}
                              type="button"
                              onClick={() =>
                                onSetClassAllDivisionsShift(
                                  clsGroup.classLevel,
                                  sh
                                )
                              }
                              className={`min-h-[36px] min-w-[36px] px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                                currentShift === sh
                                  ? activeColor
                                  : "text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={clsGroup.classLevel}
                    className="bg-white p-3 rounded-2xl border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-slate-900">
                          {clsGroup.classLevel}
                        </span>
                        <button
                          type="button"
                          onClick={() => onQuickAddDivision(clsGroup.classLevel)}
                          className="min-h-[26px] px-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold transition cursor-pointer flex items-center gap-0.5"
                          title={
                            lang === "ml"
                              ? `${clsGroup.classLevel}-ലേക്ക് ഡിവിഷൻ ചേർക്കുക`
                              : `Add Division to ${clsGroup.classLevel}`
                          }
                        >
                          <Plus className="w-3 h-3" />
                          <span>{lang === "ml" ? "ഡിവിഷൻ" : "Div"}</span>
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {clsGroup.totalStudents}{" "}
                        {lang === "ml" ? "കുട്ടികൾ" : "students"}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {clsGroup.divisions.map((div) => {
                        const currentShift =
                          classShiftMap[div.key] || "Shift 1";
                        return (
                          <div
                            key={div.key}
                            className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-xl"
                          >
                            <span className="text-xs font-semibold text-slate-700 truncate tabular-nums">
                              {div.displayName} ({div.studentCount})
                            </span>
                            <div className="flex gap-1 shrink-0">
                              {(["Shift 1", "Shift 2", ...(shiftsCount === 3 ? ["Shift 3"] : [])] as Array<
                                "Shift 1" | "Shift 2" | "Shift 3"
                              >).map((sh) => {
                                const label = sh === "Shift 1" ? "S1" : sh === "Shift 2" ? "S2" : "S3";
                                const activeColor =
                                  sh === "Shift 1"
                                    ? "bg-amber-500 text-white"
                                    : sh === "Shift 2"
                                    ? "bg-purple-600 text-white"
                                    : "bg-teal-600 text-white";
                                return (
                                  <button
                                    key={sh}
                                    type="button"
                                    onClick={() =>
                                      onSetDivisionShift(
                                        div.key,
                                        clsGroup.classLevel,
                                        sh
                                      )
                                    }
                                    className={`min-h-[34px] min-w-[34px] px-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                      currentShift === sh
                                        ? activeColor
                                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* CARD 3: BACKUP, RESTORE & FACTORY RESET (COLLAPSIBLE) */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div
          onClick={() => setIsBackupSectionExpanded(!isBackupSectionExpanded)}
          className="flex items-center justify-between gap-3 cursor-pointer select-none"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {lang === "ml"
                  ? "ബാക്കപ്പ്, റീസ്റ്റോർ & ഡാറ്റാ റീസെറ്റ് (Central Hub)"
                  : "Backup, Restore & Data Reset (Central Hub)"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "ml"
                  ? "സെൻട്രൽ ഹബിൽ നിന്നുള്ള ഏകീകൃത ഓപ്ഷൻ: ആവശ്യമുള്ള ആപ്പുകൾ ടിക്ക് ചെയ്ത് ബാക്കപ്പ്, റീസ്റ്റോർ അല്ലെങ്കിൽ റീസെറ്റ് ചെയ്യാം."
                  : "Unified Central Hub tool: pick specific apps to export JSON backup, restore, or reset."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsBackupSectionExpanded(!isBackupSectionExpanded);
            }}
            className={`min-h-[44px] px-3.5 rounded-2xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              isBackupSectionExpanded
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            <span>
              {isBackupSectionExpanded
                ? lang === "ml"
                  ? "അടയ്ക്കുക"
                  : "Hide"
                : lang === "ml"
                ? "തുറക്കുക"
                : "Open"}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isBackupSectionExpanded ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {isBackupSectionExpanded && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100">
            <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200/80 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-bold text-xs text-sky-950">
                  <Download className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "സെലക്ടീവ് ബാക്കപ്പ്"
                      : "Selective Backup"}
                  </span>
                </div>
                <p className="text-xs text-sky-900/75 mt-1">
                  {lang === "ml"
                    ? "ആവശ്യമുള്ള ആപ്പുകൾ ടിക്ക് ചെയ്ത് JSON ബാക്കപ്പ് എടുക്കുക."
                    : "Choose apps to export into a Central JSON backup."}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenCentralDataModal
                    ? onOpenCentralDataModal("backup")
                    : onExportFullBackup()
                }
                className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "ml" ? "ബാക്കപ്പ് തുറക്കുക" : "Open Backup"}
                </span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200/80 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-bold text-xs text-purple-950">
                  <Upload className="w-4 h-4 text-purple-700 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "ബാക്കപ്പ് റീസ്റ്റോർ"
                      : "Restore Backup"}
                  </span>
                </div>
                <p className="text-xs text-purple-900/75 mt-1">
                  {lang === "ml"
                    ? "JSON ഫയലിൽ നിന്ന് വേണ്ട ആപ്പുകൾ മാത്രം ലോഡ് ചെയ്യുക."
                    : "Inspect and selectively restore apps from JSON."}
                </p>
              </div>
              {onOpenCentralDataModal ? (
                <button
                  type="button"
                  onClick={() => onOpenCentralDataModal("restore")}
                  className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "ml" ? "റീസ്റ്റോർ തുറക്കുക" : "Open Restore"}
                  </span>
                </button>
              ) : (
                <label className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "ml" ? "JSON അപ്‌ലോഡ്" : "Upload JSON"}
                  </span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={onImportBackupFile}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200/80 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-bold text-xs text-rose-950">
                  <RotateCcw className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>
                    {lang === "ml" ? "ഫാക്ടറി റീസെറ്റ്" : "Factory Reset"}
                  </span>
                </div>
                <p className="text-xs text-rose-900/75 mt-1">
                  {lang === "ml"
                    ? "തിരഞ്ഞെടുത്ത ആപ്പുകളിലെ ഡാറ്റ അപകട മുന്നറിയിപ്പോടെ മായ്ക്കുക."
                    : "Selectively reset specific apps with danger confirmation."}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenCentralDataModal
                    ? onOpenCentralDataModal("reset")
                    : onRequestFactoryReset()
                }
                className="w-full min-h-[44px] rounded-xl bg-white hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "ml" ? "ഫാക്ടറി റീസെറ്റ്" : "Open Reset"}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* QUICK HINT BAR */}
      <div className="flex items-center justify-between gap-3 px-2 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>
            {lang === "ml"
              ? "കുട്ടികളെ ചേർക്കാൻ സ്റ്റെപ്പ് 2 (വിദ്യാർത്ഥികൾ) തുറക്കുക."
              : "Open Step 2 (Students) to add or import student lists."}
          </span>
        </span>
      </div>
    </div>
  );
}
