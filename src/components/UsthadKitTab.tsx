import React, { useState } from "react";
import {
  Printer,
  PenTool,
  BookOpenCheck,
  PenLine,
  ArrowLeft,
  Briefcase,
  Lock,
} from "lucide-react";
import { ExamResultSettings, ExamTermType, Student, StudentResultEntry } from "../types";
import UsthadWhiteboard from "./UsthadWhiteboard";
import NotebookInspectionPrintModal from "./NotebookInspectionPrintModal";
import ProgressCardHelper from "./ProgressCardHelper";

export type KitToolMode = "hub" | "whiteboard" | "progress_card";

interface TarbiyahRowInfo {
  studentId: string;
  totalScore: number;
  maxTotalScore: number;
  percentage: number;
  teacherDone: boolean;
}

interface UsthadKitTabProps {
  madrasaName: string;
  madrasaPlace?: string;
  academicYear?: string;
  assignedClass: string;
  assignedDiv: string;
  usthadName: string;
  students: Student[];
  classRosterAll: Student[];
  classSubjects: string[];
  hasClassHifzSyllabus: boolean;
  canPrintClassReports: boolean;
  onOpenHifzPrint: () => void;
  onShowToast: (text: string, type?: "success" | "error") => void;
  examSettings: ExamResultSettings;
  activeExamTerm: ExamTermType;
  sadarActiveTerm: ExamTermType;
  resultsByTerm?: Partial<Record<ExamTermType, { classes?: Record<string, StudentResultEntry[]> }>>;
  fallbackResultsClasses?: Record<string, StudentResultEntry[]>;
  marksDraftMap: Record<string, any>;
  defaultWorkingDays: number;
  tarbiyahRows?: TarbiyahRowInfo[];
}

export default function UsthadKitTab({
  madrasaName,
  madrasaPlace,
  academicYear = "2026-2027",
  assignedClass,
  assignedDiv,
  usthadName,
  students,
  classRosterAll,
  classSubjects,
  hasClassHifzSyllabus,
  canPrintClassReports,
  onOpenHifzPrint,
  onShowToast,
  examSettings,
  activeExamTerm,
  sadarActiveTerm,
  resultsByTerm,
  fallbackResultsClasses,
  marksDraftMap,
  defaultWorkingDays,
  tarbiyahRows = [],
}: UsthadKitTabProps) {
  const [activeTool, setActiveTool] = useState<KitToolMode>("hub");
  const [isNotebookModalOpen, setIsNotebookModalOpen] = useState<boolean>(false);

  return (
    <div className="space-y-4">
      {/* Header / Back Navigation */}
      {activeTool === "hub" ? (
        <div className="print:hidden bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                ഉസ്താദ് കിറ്റ്
              </h2>
              <p className="text-xs text-slate-500">
                {assignedClass}
                {assignedDiv !== "All" ? ` · ഡിവിഷൻ ${assignedDiv}` : ""} · ക്ലാസ് ടൂളുകളും രജിസ്റ്റർ പ്രിന്റുകളും
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="print:hidden flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTool("hub")}
            className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ഉസ്താദ് കിറ്റിലേക്ക് മടങ്ങുക</span>
          </button>
          <span className="text-xs font-bold text-slate-500">
            {activeTool === "whiteboard" ? "ഡിജിറ്റൽ വൈറ്റ്ബോർഡ്" : "പ്രോഗ്രസ് കാർഡ് സഹായി"}
          </span>
        </div>
      )}

      {/* KIT HUB LAUNCHER CARDS */}
      {activeTool === "hub" && (
        <div className="print:hidden grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* 1. HIFZ PRINT (Shown only when class has Hifz syllabus) */}
          {hasClassHifzSyllabus && (
            <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-emerald-300 transition">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Printer className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    ഹിഫ്‌സ് പ്രിന്റ്
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {assignedClass} സിലബസ് പ്രകാരമുള്ള വാർഷിക ഹിഫ്‌സ് രജിസ്റ്റർ ഷീറ്റ് (A4 പ്രിന്റ് / PDF).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!canPrintClassReports) {
                    onShowToast("പ്രിന്റൗട്ട് അനുമതി സദർ ഉസ്താദ് ലോക്ക് ചെയ്തിരിക്കുകയാണ്.", "error");
                    return;
                  }
                  onOpenHifzPrint();
                }}
                className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
              >
                {!canPrintClassReports ? <Lock className="w-4 h-4" /> : <Printer className="w-4 h-4" />}
                <span>ഹിഫ്‌സ് രജിസ്റ്റർ തുറക്കുക</span>
              </button>
            </div>
          )}

          {/* 2. PROGRESS CARD WRITER HELPER */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-blue-300 transition">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <PenLine className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  പ്രോഗ്രസ് കാർഡ് എഴുത്ത് സഹായി
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  ഉസ്താദ് മാനുവലായി കൂട്ടാതെ തന്നെ ടോട്ടൽ, റാങ്ക്, ഗ്രേഡ്, ഹാജർ എന്നിവ പേന കൊണ്ട് എഴുതിയപോലെ കാണാം — കാർഡിലേക്ക് പകർത്തിയാൽ മതി.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTool("progress_card")}
              className="w-full min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <PenLine className="w-4 h-4" />
              <span>പ്രോഗ്രസ് കാർഡ് സഹായി തുറക്കുക</span>
            </button>
          </div>

          {/* 3. NOTEBOOK INSPECTION PRINT (SYLLABUS BASED) */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-amber-300 transition">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <BookOpenCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  നോട്ട്ബുക്ക് പരിശോധന പ്രിന്റ്
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  ക്ലാസ് സിലബസ് വിഷയങ്ങൾ പ്രകാരം കുട്ടികളുടെ നോട്ട്ബുക്ക് പരിശോധിക്കാൻ A4 രജിസ്റ്റർ ഷീറ്റ് പ്രിന്റ് എടുക്കാം.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!canPrintClassReports) {
                  onShowToast("പ്രിന്റൗട്ട് അനുമതി സദർ ഉസ്താദ് ലോക്ക് ചെയ്തിരിക്കുകയാണ്.", "error");
                  return;
                }
                setIsNotebookModalOpen(true);
              }}
              className="w-full min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              {!canPrintClassReports ? <Lock className="w-4 h-4" /> : <BookOpenCheck className="w-4 h-4" />}
              <span>നോട്ട്ബുക്ക് പ്രിന്റ് തുറക്കുക</span>
            </button>
          </div>

          {/* 4. DIGITAL WHITEBOARD */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-slate-400 transition">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <PenTool className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  വൈറ്റ്ബോർഡ് (Whiteboard)
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  അറബി, മലയാളം അക്ഷരങ്ങളും പാഠഭാഗങ്ങളും ക്ലാസിൽ വരച്ചുകാണിക്കാൻ ഡിജിറ്റൽ ടച്ച് ബോർഡ്.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTool("whiteboard")}
              className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <PenTool className="w-4 h-4" />
              <span>വൈറ്റ്ബോർഡ് തുറക്കുക</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE SUB-TOOL: WHITEBOARD */}
      {activeTool === "whiteboard" && (
        <UsthadWhiteboard
          classLabel={`${assignedClass}${assignedDiv !== "All" ? ` · Div ${assignedDiv}` : ""}`}
        />
      )}

      {/* ACTIVE SUB-TOOL: PROGRESS CARD HELPER */}
      {activeTool === "progress_card" && (
        <ProgressCardHelper
          madrasaName={madrasaName}
          madrasaPlace={madrasaPlace}
          academicYear={academicYear}
          assignedClass={assignedClass}
          assignedDiv={assignedDiv}
          usthadName={usthadName}
          students={students}
          classSubjects={classSubjects}
          examSettings={examSettings}
          activeExamTerm={activeExamTerm}
          sadarActiveTerm={sadarActiveTerm}
          resultsByTerm={resultsByTerm}
          fallbackResultsClasses={fallbackResultsClasses}
          marksDraftMap={marksDraftMap}
          defaultWorkingDays={defaultWorkingDays}
        />
      )}

      {/* NOTEBOOK INSPECTION PRINT MODAL */}
      <NotebookInspectionPrintModal
        isOpen={isNotebookModalOpen}
        onClose={() => setIsNotebookModalOpen(false)}
        students={classRosterAll}
        classSubjects={classSubjects}
        madrasaName={madrasaName}
        madrasaPlace={madrasaPlace}
        academicYear={academicYear}
        usthadName={usthadName}
        assignedClass={assignedClass}
        assignedDivision={assignedDiv}
      />
    </div>
  );
}
