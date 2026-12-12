import React from "react";
import {
  Printer,
  Share2,
  Edit,
  SlidersHorizontal,
  Ruler,
  FileText,
  ClipboardList,
  CheckCircle2,
  X,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { ExamHall } from "../types";
import { LabelMeasurementGuide } from "./LabelMeasurementGuide";
import { EnterprisePageHeader } from "./EnterpriseUI";
import { formatClassLabel } from "../translations";

export type PrintTargetId =
  | "labels"
  | "visualSeatingMap"
  | "studentVerification"
  | "attendance"
  | "hallTickets"
  | "doorNotice"
  | "dailyDistribution"
  | "qpDistribution"
  | "whatsappNotice"
  | "masterList"
  | "benchSummary"
  | "marklist";

export interface Step5PrintControlsProps {
  lang: "en" | "ml";
  t: (key: any) => string;
  madrasaName: string;
  setMadrasaName: React.Dispatch<React.SetStateAction<string>>;
  madrasaRegNo: string;
  setMadrasaRegNo: React.Dispatch<React.SetStateAction<string>>;
  madrasaPlace: string;
  setMadrasaPlace: React.Dispatch<React.SetStateAction<string>>;
  madrasaWhatsapp: string;
  showMadrasaIdentityEdit: boolean;
  setShowMadrasaIdentityEdit: React.Dispatch<React.SetStateAction<boolean>>;
  isSeatingStale?: boolean;
  unallocatedStudentsCount?: number;
  onRefreshSeating?: () => void;
  onPrintDocument: () => void;
  onOpenWhatsAppShareModal: () => void;
  workshopOrderRouting: any | null;
  setWorkshopOrderRouting: React.Dispatch<React.SetStateAction<any | null>>;
  includeOrderCoverPage: boolean;
  setIncludeOrderCoverPage: React.Dispatch<React.SetStateAction<boolean>>;
  selectedPrintTargets: any[];
  setSelectedPrintTargets: React.Dispatch<React.SetStateAction<any[]>>;
  printTarget: string;
  setPrintTarget: React.Dispatch<React.SetStateAction<any>>;
  shiftsCount: 1 | 2 | 3;
  selectedPrintShift: "All" | "Shift 1" | "Shift 2" | "Shift 3";
  setSelectedPrintShift: React.Dispatch<
    React.SetStateAction<"All" | "Shift 1" | "Shift 2" | "Shift 3">
  >;
  setActiveShift: React.Dispatch<
    React.SetStateAction<"Shift 1" | "Shift 2" | "Shift 3">
  >;
  formatShiftLabel: (shift: string, lang: "en" | "ml") => string;
  totalStudents: number;
  shift1Count: number;
  shift2Count: number;
  shift3Count: number;
  selectedPrintClass: string;
  setSelectedPrintClass: React.Dispatch<React.SetStateAction<string>>;
  classesList: string[];
  selectedPrintDivision: string;
  setSelectedPrintDivision: React.Dispatch<React.SetStateAction<string>>;
  defaultDivisions: string[];
  selectedPrintHall: string;
  setSelectedPrintHall: React.Dispatch<React.SetStateAction<string>>;
  halls: ExamHall[];
  showExamTimetableOnLabel: boolean;
  setShowExamTimetableOnLabel: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenTimetableModal: () => void;
  showAdmissionNumberInPrint: boolean;
  setShowAdmissionNumberInPrint: React.Dispatch<React.SetStateAction<boolean>>;
  marklistShowAdmNo: boolean;
  setMarklistShowAdmNo: React.Dispatch<React.SetStateAction<boolean>>;
  // Desk Labels config
  labelPreset: string;
  setLabelPreset: React.Dispatch<React.SetStateAction<any>>;
  labelCols: number;
  setLabelCols: React.Dispatch<React.SetStateAction<number>>;
  labelRows: number;
  setLabelRows: React.Dispatch<React.SetStateAction<number>>;
  labelWidth: number;
  setLabelWidth: React.Dispatch<React.SetStateAction<number>>;
  labelHeight: number;
  setLabelHeight: React.Dispatch<React.SetStateAction<number>>;
  topMargin: number;
  setTopMargin: React.Dispatch<React.SetStateAction<number>>;
  sideMargin: number;
  setSideMargin: React.Dispatch<React.SetStateAction<number>>;
  horizontalPitch: number;
  setHorizontalPitch: React.Dispatch<React.SetStateAction<number>>;
  verticalPitch: number;
  setVerticalPitch: React.Dispatch<React.SetStateAction<number>>;
  pageWidth: number;
  setPageWidth: React.Dispatch<React.SetStateAction<number>>;
  pageHeight: number;
  setPageHeight: React.Dispatch<React.SetStateAction<number>>;
  isLabelPresetsMinimized: boolean;
  setIsLabelPresetsMinimized: React.Dispatch<React.SetStateAction<boolean>>;
  showAdvancedLabelCustomizer: boolean;
  setShowAdvancedLabelCustomizer: React.Dispatch<React.SetStateAction<boolean>>;
  deskLabelMode: "individual" | "bench_master";
  setDeskLabelMode: React.Dispatch<
    React.SetStateAction<"individual" | "bench_master">
  >;
  individualPrintSubMode: "seat_multiday" | "student_per_day";
  setIndividualPrintSubMode: React.Dispatch<
    React.SetStateAction<"seat_multiday" | "student_per_day">
  >;
  stickerBorderStyle: "none" | "dashed" | "solid";
  setStickerBorderStyle: React.Dispatch<
    React.SetStateAction<"none" | "dashed" | "solid">
  >;
  startStickerSlot: number;
  setStartStickerSlot: React.Dispatch<React.SetStateAction<number>>;
  // Hall Tickets config
  hallTicketInstructions: string[];
  onOpenInstructionsModal: (draftText: string) => void;
  hallTicketLayout: "2_per_sheet" | "1_per_sheet";
  setHallTicketLayout: React.Dispatch<
    React.SetStateAction<"2_per_sheet" | "1_per_sheet">
  >;
  // Door Notice config
  doorNotice1PageFit: boolean;
  setDoorNotice1PageFit: React.Dispatch<React.SetStateAction<boolean>>;
  // Attendance config
  attendanceType: "multiDay" | "standard";
  setAttendanceType: React.Dispatch<
    React.SetStateAction<"multiDay" | "standard">
  >;
  attendanceDays: number;
  setAttendanceDays: React.Dispatch<React.SetStateAction<number>>;
  timetableMaxDays: number;
  attendanceGroupBy:
    | "classPageBreak"
    | "classMaster"
    | "classContinuous"
    | "none"
    | "class";
  setAttendanceGroupBy: React.Dispatch<
    React.SetStateAction<
      "classPageBreak" | "classMaster" | "classContinuous" | "none" | "class"
    >
  >;
  onShowToast: (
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

const PRINT_DOCUMENTS: {
  id: PrintTargetId;
  labelEn: string;
  labelMl: string;
  icon: string;
  desc: string;
  descMl: string;
}[] = [
  {
    id: "labels",
    labelEn: "Desk Labels",
    labelMl: "ഡെസ്ക് ലേബൽ",
    icon: "🏷️",
    desc: "A4 Sticker Sheet",
    descMl: "A4 സ്റ്റിക്കർ ഷീറ്റ്",
  },
  {
    id: "visualSeatingMap",
    labelEn: "Visual Desk Map",
    labelMl: "വിഷ്വൽ ഡെസ്ക് മാപ്പ്",
    icon: "🪑",
    desc: "Desk Layout Chart",
    descMl: "ബെഞ്ച് ക്രമീകരണ ചാർട്ട്",
  },
  {
    id: "studentVerification",
    labelEn: "Verification Register",
    labelMl: "വെരിഫിക്കേഷൻ രജിസ്റ്റർ",
    icon: "📑",
    desc: "Class Verification",
    descMl: "ക്ലാസ്സ് പരിശോധനാ ലിസ്റ്റ്",
  },
  {
    id: "attendance",
    labelEn: "Attendance Sheet",
    labelMl: "ഹാജർ പട്ടിക",
    icon: "✍️",
    desc: "Signature Sheet",
    descMl: "ഒപ്പിടാനുള്ള ഹാജർ പട്ടിക",
  },
  {
    id: "hallTickets",
    labelEn: "Hall Tickets",
    labelMl: "ഹാൾ ടിക്കറ്റ്",
    icon: "🎫",
    desc: "Exam Pass",
    descMl: "പരീക്ഷാ പ്രവേശന കാർഡ്",
  },
  {
    id: "doorNotice",
    labelEn: "Door Notice",
    labelMl: "ഡോർ നോട്ടീസ്",
    icon: "🚪",
    desc: "Room Entrance",
    descMl: "ഹാളിന് പുറത്ത് പതിക്കാൻ",
  },
  {
    id: "dailyDistribution",
    labelEn: "Daily Schedule",
    labelMl: "ഡെയ്ലി ഷെഡ്യൂൾ",
    icon: "📅",
    desc: "Exam Timetable",
    descMl: "പരീക്ഷാ ടൈംടേബിൾ",
  },
  {
    id: "qpDistribution",
    labelEn: "QP Kit Summary",
    labelMl: "ചോദ്യപേപ്പർ സംഗ്രഹം",
    icon: "📦",
    desc: "Hall-wise QP Packets",
    descMl: "ഓരോ ഹാളിലെയും ചോദ്യപ്പേപ്പർ എണ്ണം",
  },
  {
    id: "whatsappNotice",
    labelEn: "WhatsApp Slip",
    labelMl: "വാട്സ്ആപ്പ് സ്ലിപ്പ്",
    icon: "📱",
    desc: "Parent Notice",
    descMl: "രക്ഷിതാക്കൾക്ക് അയക്കാൻ",
  },
  {
    id: "masterList",
    labelEn: "Master List",
    labelMl: "മാസ്റ്റർ ലിസ്റ്റ്",
    icon: "📋",
    desc: "Full Register",
    descMl: "മുഴുവൻ കുട്ടികളുടെയും ലിസ്റ്റ്",
  },
  {
    id: "benchSummary",
    labelEn: "Bench Summary",
    labelMl: "ഹാൾ ബെഞ്ചുകൾ",
    icon: "🏛️",
    desc: "Hall Setup Guide",
    descMl: "ഹാളിലെ ബെഞ്ച് ക്രമീകരണം",
  },
  {
    id: "marklist",
    labelEn: "Mark List",
    labelMl: "മാർക്ക് ലിസ്റ്റ്",
    icon: "📊",
    desc: "Class Marklist Report",
    descMl: "ക്ലാസ്സ് മാർക്ക് റിപ്പോർട്ട്",
  },
];

export default function Step5PrintControls({
  lang,
  t,
  madrasaName,
  setMadrasaName,
  madrasaRegNo,
  setMadrasaRegNo,
  madrasaPlace,
  setMadrasaPlace,
  madrasaWhatsapp,
  showMadrasaIdentityEdit,
  setShowMadrasaIdentityEdit,
  isSeatingStale = false,
  unallocatedStudentsCount = 0,
  onRefreshSeating,
  onPrintDocument,
  onOpenWhatsAppShareModal,
  workshopOrderRouting,
  setWorkshopOrderRouting,
  includeOrderCoverPage,
  setIncludeOrderCoverPage,
  selectedPrintTargets,
  setSelectedPrintTargets,
  printTarget,
  setPrintTarget,
  shiftsCount,
  selectedPrintShift,
  setSelectedPrintShift,
  setActiveShift,
  formatShiftLabel,
  totalStudents,
  shift1Count,
  shift2Count,
  shift3Count,
  selectedPrintClass,
  setSelectedPrintClass,
  classesList,
  selectedPrintDivision,
  setSelectedPrintDivision,
  defaultDivisions,
  selectedPrintHall,
  setSelectedPrintHall,
  halls,
  showExamTimetableOnLabel,
  setShowExamTimetableOnLabel,
  onOpenTimetableModal,
  showAdmissionNumberInPrint,
  setShowAdmissionNumberInPrint,
  marklistShowAdmNo,
  setMarklistShowAdmNo,
  labelPreset,
  setLabelPreset,
  labelCols,
  setLabelCols,
  labelRows,
  setLabelRows,
  labelWidth,
  setLabelWidth,
  labelHeight,
  setLabelHeight,
  topMargin,
  setTopMargin,
  sideMargin,
  setSideMargin,
  horizontalPitch,
  setHorizontalPitch,
  verticalPitch,
  setVerticalPitch,
  pageWidth,
  setPageWidth,
  pageHeight,
  setPageHeight,
  isLabelPresetsMinimized,
  setIsLabelPresetsMinimized,
  showAdvancedLabelCustomizer,
  setShowAdvancedLabelCustomizer,
  deskLabelMode,
  setDeskLabelMode,
  individualPrintSubMode,
  setIndividualPrintSubMode,
  stickerBorderStyle,
  setStickerBorderStyle,
  startStickerSlot,
  setStartStickerSlot,
  hallTicketInstructions,
  onOpenInstructionsModal,
  hallTicketLayout,
  setHallTicketLayout,
  doorNotice1PageFit,
  setDoorNotice1PageFit,
  attendanceType,
  setAttendanceType,
  attendanceDays,
  setAttendanceDays,
  timetableMaxDays,
  attendanceGroupBy,
  setAttendanceGroupBy,
  onShowToast,
  classSignatureLabel = "Class Usthad Signature",
  headSignatureLabel = "Sadar Muallim (Seal)",
  signatureLabelsCustomized = false,
  onClassSignatureChange,
  onHeadSignatureChange,
  onResetSignatureDefaults,
}: Step5PrintControlsProps) {
  const uniqueSelectedTargets = Array.from(new Set(selectedPrintTargets));

  return (
    <div className="space-y-4 sm:space-y-5 no-print">
      {/* CLEAN ENTERPRISE LIGHT HEADER */}
      <EnterprisePageHeader
        eyebrow={
          lang === "ml"
            ? "സ്റ്റെപ്പ് 5 / 5 · പ്രിന്റ്, സ്റ്റിക്കർ & ഷെയർ"
            : "Step 5 of 5 · Printing, Stickers & Share Center"
        }
        title={
          lang === "ml"
            ? "പ്രിന്റിംഗ് & ലേബൽ സെന്റർ"
            : "Madrasa Printing & Label Sheets Center"
        }
        icon={<Printer className="w-5 h-5" />}
        meta={
          <>
            <span className="font-semibold text-slate-700">
              {uniqueSelectedTargets.length}{" "}
              {lang === "ml" ? "രേഖകൾ" : "Documents"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalStudents} {lang === "ml" ? "കുട്ടികൾ" : "Students"}</span>
            <span aria-hidden="true">·</span>
            <span>{halls.length} {lang === "ml" ? "ഹാളുകൾ" : "Halls"}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{lang === "ml" ? "എല്ലാ പ്രിന്റുകളും സൗജന്യം" : "Free Unlimited Prints"}</span>
            </span>
          </>
        }
        actions={
          <>
            <button
              type="button"
              id="btn-print-save-pdf"
              onClick={onPrintDocument}
              className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>
                {lang === "ml" ? "പ്രിന്റ് / PDF എടുക്കുക" : "Print / Save PDF"}
              </span>
            </button>

            <button
              type="button"
              id="btn-whatsapp-image-share-hub"
              onClick={onOpenWhatsAppShareModal}
              className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {lang === "ml" ? "വാട്സ്ആപ്പ് ഷെയർ" : "WhatsApp Image Share"}
              </span>
            </button>
          </>
        }
      >
        {/* Compact Read-Only Madrasa Identity Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700">
          <span className="font-bold text-slate-900 truncate">{madrasaName}</span>
          {madrasaRegNo && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono text-slate-600">{madrasaRegNo}</span>
            </>
          )}
          {madrasaPlace && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600">{madrasaPlace}</span>
            </>
          )}
        </div>
      </EnterprisePageHeader>

      {/* CENTRAL WORKSHOP PRINT ORDER ACTIVE BANNER */}
      {workshopOrderRouting && (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-950 via-indigo-950 to-slate-900 border border-purple-500/60 shadow-md text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-600 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-purple-200">
                  JOB #{workshopOrderRouting.id || workshopOrderRouting.orderId}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-xs font-bold text-white">
                  {workshopOrderRouting.madrasaName || madrasaName}
                </span>
                <span className="text-xs text-slate-300 font-mono">
                  ({workshopOrderRouting.phone || madrasaWhatsapp})
                </span>
                <span className="text-[11px] font-bold text-emerald-300">
                  · {workshopOrderRouting.status || "Confirmed"}
                </span>
              </div>
              <p className="text-xs text-purple-200 mt-1">
                1-Click Workshop Print Mode: All client ordered materials loaded
                in sequence with Page 1 Courier Manifest Cover Slip.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="min-h-[42px] flex items-center gap-2 text-xs font-bold text-purple-100 cursor-pointer select-none bg-purple-900/60 px-3 rounded-2xl border border-purple-700/50">
              <input
                type="checkbox"
                checked={includeOrderCoverPage}
                onChange={(e) => setIncludeOrderCoverPage(e.target.checked)}
                className="rounded text-purple-500 focus:ring-0"
              />
              <span>Page 1 Manifest Slip</span>
            </label>

            <button
              type="button"
              onClick={() => setWorkshopOrderRouting(null)}
              className="min-h-[42px] px-3.5 rounded-2xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Order Mode</span>
            </button>

            <button
              type="button"
              onClick={onPrintDocument}
              className="min-h-[42px] px-4 rounded-2xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Complete Package</span>
            </button>
          </div>
        </div>
      )}

      {/* STALE SEATING AUTO-DETECT BANNER IN PRINTING CENTER */}
      {isSeatingStale && onRefreshSeating && (
        <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 border border-amber-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-sm font-bold text-amber-950">
                {lang === "ml"
                  ? unallocatedStudentsCount > 0
                    ? `ശ്രദ്ധിക്കുക: ${unallocatedStudentsCount} കുട്ടികൾ സീറ്റിംഗിലും പ്രിന്റൗട്ടുകളിലും ഉൾപ്പെട്ടിട്ടില്ല!`
                    : "കുട്ടികളുടെ ലിസ്റ്റിൽ മാറ്റം വന്നിട്ടുണ്ട് — പ്രിന്റ് എടുക്കുന്നതിനു മുമ്പ് റീഫ്രഷ് ചെയ്യുക!"
                  : unallocatedStudentsCount > 0
                  ? `Heads Up: ${unallocatedStudentsCount} student(s) are not yet seated and won't appear in printouts!`
                  : "Student list changed — refresh seating before printing!"}
              </h3>
              <p className="text-xs text-amber-900 leading-relaxed">
                {lang === "ml"
                  ? "സ്റ്റുഡന്റ് ലിസ്റ്റിൽ പുതിയ കുട്ടികളെയോ ഡിവിഷനുകളെയോ ചേർത്ത ശേഷം സീറ്റിംഗ് റീഫ്രഷ് ചെയ്യാത്തതിനാലാണ് പ്രിന്റൗട്ടുകളിൽ വരാത്തത്. ഒറ്റ ക്ലിക്കിൽ ശരിയാക്കാൻ 'സീറ്റിംഗ് റീഫ്രഷ് ചെയ്യുക' അമർത്തുക."
                  : "Hall Tickets, Desk Labels, Attendance Sheets, and Door Notices use seated allocations. Click Refresh Seating to include all latest students before printing."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshSeating}
            className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            <span>
              {lang === "ml" ? "സീറ്റിംഗ് റീഫ്രഷ് ചെയ്യുക" : "Refresh Seating"}
            </span>
          </button>
        </div>
      )}

      {/* 1. DOCUMENT MULTI-SELECTOR & CONTEXTUAL FILTERS CARD */}
      <div className="bg-white p-4 sm:p-6 rounded-3xl border border-slate-200 shadow-xs space-y-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-slate-900 font-bold text-xs sm:text-sm uppercase tracking-wider">
              {lang === "ml"
                ? "1. പ്രിന്റ് ചെയ്യേണ്ട രേഖകൾ തിരഞ്ഞെടുക്കുക (ഒന്നിലധികം തിരഞ്ഞെടുക്കാം)"
                : "1. Select Documents to Print (Multi-Select)"}
            </h2>
            <span className="text-xs font-bold text-emerald-700 tabular-nums">
              {uniqueSelectedTargets.length}{" "}
              {lang === "ml" ? "രേഖ തിരഞ്ഞെടുത്തു" : "selected"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {PRINT_DOCUMENTS.map((item) => {
              const isChecked = selectedPrintTargets.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (isChecked) {
                      if (selectedPrintTargets.length > 1) {
                        const updated = selectedPrintTargets.filter(
                          (targetId) => targetId !== item.id
                        );
                        setSelectedPrintTargets(updated);
                        if (printTarget === item.id) {
                          setPrintTarget(updated[0]);
                        }
                      }
                    } else {
                      const updated = [...selectedPrintTargets, item.id];
                      setSelectedPrintTargets(updated);
                      setPrintTarget(item.id);
                    }
                  }}
                  className={`min-h-[84px] p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isChecked
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-sm"
                      : "bg-slate-50/70 hover:bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between w-full">
                    <span className="text-lg">{item.icon}</span>
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center text-[11px] font-bold ${
                        isChecked
                          ? "bg-white text-emerald-700"
                          : "border border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      ✓
                    </div>
                  </div>
                  <div className="mt-1.5 min-w-0">
                    <span
                      className={`font-bold text-xs block truncate ${
                        isChecked ? "text-white" : "text-slate-900"
                      }`}
                    >
                      {lang === "ml" ? item.labelMl : item.labelEn}
                    </span>
                    <span
                      className={`text-[10px] block truncate ${
                        isChecked ? "text-emerald-100" : "text-slate-400"
                      }`}
                    >
                      {lang === "ml" ? item.descMl : item.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contextual Filters Bar */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shiftsCount > 1 && (
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="flex items-center justify-between text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1.5">
                <span>
                  {lang === "ml" ? "പ്രിന്റ് ഷിഫ്റ്റ്" : "Print Shift Scope"}
                </span>
                <span className="text-[11px] text-emerald-700 font-mono">
                  {selectedPrintShift === "All"
                    ? lang === "ml"
                      ? "എല്ലാ ഷിഫ്റ്റുകളും"
                      : "All Shifts"
                    : formatShiftLabel(selectedPrintShift, lang)}
                </span>
              </label>

              <div
                className={`grid gap-1.5 ${
                  shiftsCount >= 3 ? "grid-cols-4" : "grid-cols-3"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedPrintShift("All")}
                  className={`min-h-[44px] p-1.5 rounded-xl text-xs font-bold border transition flex flex-col items-center justify-center cursor-pointer tabular-nums ${
                    selectedPrintShift === "All"
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-[11px] leading-tight">
                    {lang === "ml" ? "എല്ലാം" : "All"}
                  </span>
                  <span
                    className={`text-[10px] font-mono ${
                      selectedPrintShift === "All"
                        ? "text-emerald-100"
                        : "text-slate-500"
                    }`}
                  >
                    {totalStudents}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPrintShift("Shift 1");
                    setActiveShift("Shift 1");
                  }}
                  className={`min-h-[44px] p-1.5 rounded-xl text-xs font-bold border transition flex flex-col items-center justify-center cursor-pointer tabular-nums ${
                    selectedPrintShift === "Shift 1"
                      ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-[11px] leading-tight">
                    {lang === "ml" ? "ഷിഫ്റ്റ് 1" : "Shift 1"}
                  </span>
                  <span
                    className={`text-[10px] font-mono ${
                      selectedPrintShift === "Shift 1"
                        ? "text-amber-100"
                        : "text-slate-500"
                    }`}
                  >
                    {shift1Count}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPrintShift("Shift 2");
                    setActiveShift("Shift 2");
                  }}
                  className={`min-h-[44px] p-1.5 rounded-xl text-xs font-bold border transition flex flex-col items-center justify-center cursor-pointer tabular-nums ${
                    selectedPrintShift === "Shift 2"
                      ? "bg-purple-600 text-white border-purple-600 shadow-2xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-[11px] leading-tight">
                    {lang === "ml" ? "ഷിഫ്റ്റ് 2" : "Shift 2"}
                  </span>
                  <span
                    className={`text-[10px] font-mono ${
                      selectedPrintShift === "Shift 2"
                        ? "text-purple-100"
                        : "text-slate-500"
                    }`}
                  >
                    {shift2Count}
                  </span>
                </button>

                {shiftsCount >= 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPrintShift("Shift 3");
                      setActiveShift("Shift 3");
                    }}
                    className={`min-h-[44px] p-1.5 rounded-xl text-xs font-bold border transition flex flex-col items-center justify-center cursor-pointer tabular-nums ${
                      selectedPrintShift === "Shift 3"
                        ? "bg-teal-600 text-white border-teal-600 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-[11px] leading-tight">
                      {lang === "ml" ? "ഷിഫ്റ്റ് 3" : "Shift 3"}
                    </span>
                    <span
                      className={`text-[10px] font-mono ${
                        selectedPrintShift === "Shift 3"
                          ? "text-teal-100"
                          : "text-slate-500"
                      }`}
                    >
                      {shift3Count}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {selectedPrintTargets.some((targetId) =>
            [
              "labels",
              "hallTickets",
              "whatsappNotice",
              "dailyDistribution",
              "attendance",
              "studentVerification",
              "marklist",
            ].includes(targetId)
          ) && (
            <div>
              <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1.5">
                {lang === "ml"
                  ? "ക്ലാസ്സ് & ഡിവിഷൻ ഫിൽട്ടർ"
                  : "Filter Class & Division"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedPrintClass}
                  onChange={(e) => setSelectedPrintClass(e.target.value)}
                  className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500/30 outline-none"
                >
                  <option value="All">
                    {lang === "ml" ? "എല്ലാ ക്ലാസ്സുകളും" : "All Classes"}
                  </option>
                  {classesList.map((c) => (
                    <option key={c} value={c}>
                      {formatClassLabel(c, lang)}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedPrintDivision}
                  onChange={(e) => setSelectedPrintDivision(e.target.value)}
                  className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500/30 outline-none"
                >
                  <option value="All">
                    {lang === "ml" ? "എല്ലാ ഡിവിഷനുകളും" : "All Divs"}
                  </option>
                  {defaultDivisions.map((d) => (
                    <option key={d} value={d}>
                      {lang === "ml" ? `ഡിവിഷൻ ${d}` : `Div ${d}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {selectedPrintTargets.some(
            (targetId) =>
              targetId !== "whatsappNotice" &&
              targetId !== "studentVerification" &&
              targetId !== "marklist"
          ) && (
            <div>
              <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1.5">
                {selectedPrintTargets.includes("labels")
                  ? lang === "ml"
                    ? "ഹാൾ / റൂം ഫിൽട്ടർ"
                    : "Filter Hall / Seats"
                  : lang === "ml"
                  ? "ഹാൾ ഫിൽട്ടർ"
                  : "Select Hall Filter"}
              </label>
              <select
                value={selectedPrintHall}
                onChange={(e) => setSelectedPrintHall(e.target.value)}
                className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500/30 outline-none"
              >
                <option value="All">
                  {lang === "ml"
                    ? "എല്ലാ ഹാളുകളും"
                    : "All Seats / Halls"}
                </option>
                {halls.map((h, hIdx) => (
                  <option key={`${h.id}-${hIdx}`} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Universal Document Print Formatting Options */}
        {printTarget !== "studentVerification" && (
          <div className="bg-slate-50/90 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {lang === "ml"
                ? "പ്രിന്റിംഗ് പൊതു ക്രമീകരണങ്ങൾ"
                : "Universal Print Formatting"}
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              {printTarget !== "marklist" && (
                <>
                  <label className="min-h-[42px] flex items-center gap-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer hover:bg-slate-50 transition">
                    <input
                      type="checkbox"
                      checked={showExamTimetableOnLabel}
                      onChange={(e) =>
                        setShowExamTimetableOnLabel(e.target.checked)
                      }
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                    <span>
                      {lang === "ml"
                        ? "ടൈംടേബിൾ കാണിക്കുക"
                        : "Show Timetable on Prints"}
                    </span>
                  </label>
                  {showExamTimetableOnLabel && (
                    <button
                      type="button"
                      onClick={onOpenTimetableModal}
                      className="min-h-[42px] px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5 text-amber-700" />
                      <span>{lang === "ml" ? "ടൈംടേബിൾ എഡിറ്റ്" : "Edit Timetable"}</span>
                    </button>
                  )}
                </>
              )}

              <label className="min-h-[42px] flex items-center gap-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer hover:bg-slate-50 transition">
                <input
                  type="checkbox"
                  checked={showAdmissionNumberInPrint && marklistShowAdmNo}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setShowAdmissionNumberInPrint(val);
                    setMarklistShowAdmNo(val);
                  }}
                  className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                />
                <span>
                  {lang === "ml"
                    ? "അഡ്മിഷൻ / റോൾ നമ്പർ"
                    : "Admission / Roll No."}
                </span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* 2. DOCUMENT SPECIFIC SETTINGS CARD */}
      {(selectedPrintTargets.length > 1 ||
        ["labels", "hallTickets", "doorNotice", "attendance", "marklist"].includes(
          printTarget
        )) && (
        <div className="bg-white p-4 sm:p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          {selectedPrintTargets.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
                {lang === "ml" ? "ക്രമീകരണങ്ങൾ:" : "Configure:"}
              </span>
              {uniqueSelectedTargets.map((targetId, tIdx) => {
                const docInfo = PRINT_DOCUMENTS.find((d) => d.id === targetId);
                return (
                  <button
                    key={`${targetId}-${tIdx}`}
                    type="button"
                    onClick={() => setPrintTarget(targetId)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      printTarget === targetId
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {docInfo && <span>{docInfo.icon}</span>}
                    <span>
                      {docInfo
                        ? lang === "ml"
                          ? docInfo.labelMl
                          : docInfo.labelEn
                        : String(targetId)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 1. DESK LABELS PRESETS & MEASUREMENT */}
          {printTarget === "labels" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === "ml"
                      ? "സ്റ്റിക്കർ ഷീറ്റ് ലേഔട്ട് പ്രീസെറ്റുകൾ"
                      : "A4 Desk Label Sheet Presets"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {labelWidth} × {labelHeight} cm · {labelCols}×{labelRows} (
                    {labelCols * labelRows}{" "}
                    {lang === "ml" ? "സ്റ്റിക്കർ / ഷീറ്റ്" : "stickers / sheet"})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setIsLabelPresetsMinimized(!isLabelPresetsMinimized)
                    }
                    className="min-h-[40px] text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 px-3.5 rounded-xl font-bold border border-slate-200 transition cursor-pointer flex items-center gap-1.5"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />
                    <span>
                      {isLabelPresetsMinimized
                        ? lang === "ml"
                          ? "ലേഔട്ട് മാറ്റുക"
                          : "Change Layout"
                        : lang === "ml"
                        ? "ചുരുക്കുക"
                        : "Minimize Presets"}
                    </span>
                  </button>

                  {!isLabelPresetsMinimized && (
                    <button
                      type="button"
                      onClick={() =>
                        setShowAdvancedLabelCustomizer(
                          !showAdvancedLabelCustomizer
                        )
                      }
                      className="min-h-[40px] text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3.5 rounded-xl font-bold border border-emerald-200 transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Ruler className="w-4 h-4 text-emerald-600" />
                      <span>
                        {showAdvancedLabelCustomizer
                          ? lang === "ml"
                            ? "സൈസ് ഗൈഡ് മറയ്ക്കുക"
                            : "Hide Size Guide"
                          : lang === "ml"
                          ? "സൈസ് ചാർട്ട്"
                          : "Size Chart"}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {(selectedPrintClass !== "All" ||
                selectedPrintDivision !== "All") && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-bold text-emerald-950">
                    {lang === "ml" ? "ആക്ടീവ് ഫിൽട്ടർ:" : "Active Filter:"}{" "}
                    <span className="font-mono text-emerald-800">
                      {formatClassLabel(selectedPrintClass, lang)}
                      {selectedPrintDivision !== "All" &&
                        (lang === "ml"
                          ? ` · ഡിവിഷൻ ${selectedPrintDivision}`
                          : ` · Div ${selectedPrintDivision}`)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPrintClass("All");
                      setSelectedPrintDivision("All");
                    }}
                    className="min-h-[36px] text-xs px-3 bg-white hover:bg-emerald-100 text-emerald-800 font-bold rounded-xl border border-emerald-300 transition cursor-pointer"
                  >
                    {lang === "ml" ? "ഫിൽട്ടർ ഒഴിവാക്കുക" : "Clear Filter"}
                  </button>
                </div>
              )}

              {!isLabelPresetsMinimized && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    {
                      id: "12_per_page",
                      name: lang === "ml" ? "12 ലേബൽ / ഷീറ്റ്" : "12 Labels / Sheet",
                      format: lang === "ml" ? "2 × 6 നിരകൾ" : "2 × 6 Grid",
                      size: "9.95 × 4.4 cm",
                      apply: () => {
                        setLabelPreset("12_per_page");
                        setLabelCols(2);
                        setLabelRows(6);
                        setLabelWidth(9.95);
                        setLabelHeight(4.4);
                        setTopMargin(0.9);
                        setSideMargin(0.4);
                        setHorizontalPitch(10.25);
                        setVerticalPitch(4.7);
                        setPageWidth(21.0);
                        setPageHeight(29.7);
                      },
                    },
                    {
                      id: "8_per_page",
                      name: lang === "ml" ? "8 ലേബൽ / ഷീറ്റ്" : "8 Labels / Sheet",
                      format: lang === "ml" ? "2 × 4 നിരകൾ" : "2 × 4 Grid",
                      size: "9.9 × 6.8 cm",
                      apply: () => {
                        setLabelPreset("8_per_page");
                        setLabelCols(2);
                        setLabelRows(4);
                        setLabelWidth(9.91);
                        setLabelHeight(6.77);
                        setTopMargin(1.3);
                        setSideMargin(0.5);
                        setHorizontalPitch(10.1);
                        setVerticalPitch(6.77);
                        setPageWidth(21.0);
                        setPageHeight(29.7);
                      },
                    },
                    {
                      id: "10_per_page",
                      name: lang === "ml" ? "10 ലേബൽ / ഷീറ്റ്" : "10 Labels / Sheet",
                      format: lang === "ml" ? "2 × 5 നിരകൾ" : "2 × 5 Grid",
                      size: "9.9 × 5.7 cm",
                      apply: () => {
                        setLabelPreset("10_per_page");
                        setLabelCols(2);
                        setLabelRows(5);
                        setLabelWidth(9.91);
                        setLabelHeight(5.7);
                        setTopMargin(0.6);
                        setSideMargin(0.5);
                        setHorizontalPitch(10.1);
                        setVerticalPitch(5.7);
                        setPageWidth(21.0);
                        setPageHeight(29.7);
                      },
                    },
                    {
                      id: "14_per_page",
                      name: lang === "ml" ? "14 ലേബൽ / ഷീറ്റ്" : "14 Labels / Sheet",
                      format: lang === "ml" ? "2 × 7 നിരകൾ" : "2 × 7 Grid",
                      size: "9.9 × 3.8 cm",
                      apply: () => {
                        setLabelPreset("14_per_page");
                        setLabelCols(2);
                        setLabelRows(7);
                        setLabelWidth(9.91);
                        setLabelHeight(3.81);
                        setTopMargin(1.5);
                        setSideMargin(0.5);
                        setHorizontalPitch(10.1);
                        setVerticalPitch(3.81);
                        setPageWidth(21.0);
                        setPageHeight(29.7);
                      },
                    },
                    {
                      id: "16_per_page",
                      name: lang === "ml" ? "16 ലേബൽ / ഷീറ്റ്" : "16 Labels / Sheet",
                      format: lang === "ml" ? "2 × 8 നിരകൾ" : "2 × 8 Grid",
                      size: "9.9 × 3.4 cm",
                      apply: () => {
                        setLabelPreset("16_per_page");
                        setLabelCols(2);
                        setLabelRows(8);
                        setLabelWidth(9.91);
                        setLabelHeight(3.4);
                        setTopMargin(1.2);
                        setSideMargin(0.5);
                        setHorizontalPitch(10.1);
                        setVerticalPitch(3.4);
                        setPageWidth(21.0);
                        setPageHeight(29.7);
                      },
                    },
                    {
                      id: "24_per_page",
                      name: lang === "ml" ? "24 ലേബൽ / ഷീറ്റ്" : "24 Labels / Sheet",
                      format: lang === "ml" ? "3 × 8 നിരകൾ" : "3 × 8 Grid",
                      size: "6.6 × 3.4 cm",
                      apply: () => {
                        setLabelPreset("24_per_page");
                        setLabelCols(3);
                        setLabelRows(8);
                        setLabelWidth(6.6);
                        setLabelHeight(3.38);
                        setTopMargin(1.3);
                        setSideMargin(0.6);
                        setHorizontalPitch(6.6);
                        setVerticalPitch(3.38);
                        setPageWidth(21.0);
                        setPageHeight(29.7);
                      },
                    },
                  ].map((preset) => {
                    const isSelected = labelPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={preset.apply}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[78px] ${
                          isSelected
                            ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950"
                            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <span className="font-bold text-xs block text-slate-900 truncate">
                            {preset.name}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            {preset.format}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-700 font-bold mt-1.5 block">
                          {preset.size}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* UNIFIED LABEL CONFIGURATION TOOLBAR */}
              <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3.5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      {lang === "ml" ? "ലേബൽ രീതി:" : "Label Mode:"}
                    </span>
                    <div className="inline-flex items-center p-1 bg-slate-200/80 rounded-xl gap-1">
                      <button
                        type="button"
                        onClick={() => setDeskLabelMode("individual")}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                          deskLabelMode === "individual"
                            ? "bg-white text-emerald-950 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {lang === "ml"
                          ? "വ്യക്തിഗത ലേബലുകൾ"
                          : "Individual Labels"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeskLabelMode("bench_master")}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                          deskLabelMode === "bench_master"
                            ? "bg-white text-emerald-950 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {lang === "ml"
                          ? "ബെഞ്ച് മാസ്റ്റർ (എല്ലാ ഷിഫ്റ്റും)"
                          : "Bench Master"}
                      </button>
                    </div>
                  </div>

                  {deskLabelMode === "individual" && shiftsCount === 1 && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {lang === "ml" ? "ശൈലി:" : "Type:"}
                      </span>
                      <div className="inline-flex items-center p-1 bg-slate-200/80 rounded-xl gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIndividualPrintSubMode("seat_multiday");
                            onShowToast(
                              lang === "ml"
                                ? "സീറ്റ് A / സീറ്റ് B ലേബലുകളിലേക്ക് മാറി."
                                : "Switched to Seat-wise sticker mode.",
                              "success"
                            );
                          }}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                            individualPrintSubMode === "seat_multiday"
                              ? "bg-white text-emerald-950 shadow-2xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {lang === "ml"
                            ? "സീറ്റ് ലേബലുകൾ (A, B)"
                            : "Seat A / B Stickers"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIndividualPrintSubMode("student_per_day");
                            onShowToast(
                              lang === "ml"
                                ? "വിദ്യാർത്ഥികളുടെ ദിവസം തിരിച്ചുള്ള ലേബലുകളിലേക്ക് മാറി."
                                : "Switched to Student-wise per day sticker mode.",
                              "info"
                            );
                          }}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                            individualPrintSubMode === "student_per_day"
                              ? "bg-white text-blue-950 shadow-2xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {lang === "ml"
                            ? "കുട്ടി തിരിച്ചുള്ള ലേബൽ"
                            : "Student Cards (Per Day)"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1">
                      {lang === "ml"
                        ? "ലേബൽ ബോർഡർ ശൈലി"
                        : "Label Border Style"}
                    </label>
                    <select
                      value={stickerBorderStyle}
                      onChange={(e) =>
                        setStickerBorderStyle(e.target.value as any)
                      }
                      className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-white text-xs font-bold text-slate-800 outline-none"
                    >
                      <option value="none">
                        {lang === "ml"
                          ? "ബോർഡർ വേണ്ട (Pre-Cut Sticker പേപ്പർ)"
                          : "None (Pre-Cut Sticker Sheets)"}
                      </option>
                      <option value="dashed">
                        {lang === "ml"
                          ? "ഡോട്ട് വരകൾ (സാധാരണ പേപ്പർ കട്ട് ചെയ്യാൻ)"
                          : "Dashed Cut Guides (Plain A4 Paper)"}
                      </option>
                      <option value="solid">
                        {lang === "ml"
                          ? "സോളിഡ് ബോർഡർ"
                          : "Solid Box Outline"}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1">
                      {lang === "ml"
                        ? "ആദ്യ പേജിൽ പ്രിന്റ് തുടങ്ങേണ്ട സ്ഥാനം"
                        : "Start Printing from Slot #"}
                    </label>
                    <select
                      value={startStickerSlot}
                      onChange={(e) =>
                        setStartStickerSlot(Number(e.target.value))
                      }
                      className="w-full min-h-[44px] px-3 border border-slate-200 rounded-xl bg-white text-xs font-bold text-slate-800 outline-none"
                    >
                      {Array.from(
                        { length: Math.max(1, labelCols * labelRows) },
                        (_, i) => i + 1
                      ).map((num) => (
                        <option key={num} value={num}>
                          {lang === "ml" ? `സ്ഥാനം #${num}` : `Slot #${num}`}{" "}
                          {num === 1
                            ? lang === "ml"
                              ? "(പുതിയ ഷീറ്റ്)"
                              : "(Fresh Sheet)"
                            : lang === "ml"
                            ? `(${num - 1} ഒഴിവാക്കുക)`
                            : `(Skip ${num - 1})`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <LabelMeasurementGuide
                isOpen={showAdvancedLabelCustomizer}
                onToggle={() =>
                  setShowAdvancedLabelCustomizer(!showAdvancedLabelCustomizer)
                }
                lang={lang}
                dimensions={{
                  pageWidth,
                  pageHeight,
                  labelWidth,
                  labelHeight,
                  topMargin,
                  sideMargin,
                  horizontalPitch,
                  verticalPitch,
                  labelCols,
                  labelRows,
                }}
                onChange={(updated) => {
                  setLabelPreset("custom");
                  if (updated.pageWidth !== undefined)
                    setPageWidth(updated.pageWidth);
                  if (updated.pageHeight !== undefined)
                    setPageHeight(updated.pageHeight);
                  if (updated.labelWidth !== undefined)
                    setLabelWidth(updated.labelWidth);
                  if (updated.labelHeight !== undefined)
                    setLabelHeight(updated.labelHeight);
                  if (updated.topMargin !== undefined)
                    setTopMargin(updated.topMargin);
                  if (updated.sideMargin !== undefined)
                    setSideMargin(updated.sideMargin);
                  if (updated.horizontalPitch !== undefined)
                    setHorizontalPitch(updated.horizontalPitch);
                  if (updated.verticalPitch !== undefined)
                    setVerticalPitch(updated.verticalPitch);
                  if (updated.labelCols !== undefined)
                    setLabelCols(updated.labelCols);
                  if (updated.labelRows !== undefined)
                    setLabelRows(updated.labelRows);
                }}
                onResetDefaults={() => {
                  setLabelPreset("12_per_page");
                  setLabelCols(2);
                  setLabelRows(6);
                  setLabelWidth(9.95);
                  setLabelHeight(4.4);
                  setTopMargin(0.9);
                  setSideMargin(0.4);
                  setHorizontalPitch(10.25);
                  setVerticalPitch(4.7);
                  setPageWidth(21.0);
                  setPageHeight(29.7);
                  setStickerBorderStyle("dashed");
                  setStartStickerSlot(1);
                }}
              />
            </div>
          )}

          {/* 2. HALL TICKET OPTIONS */}
          {printTarget === "hallTickets" && (
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {lang === "ml"
                        ? "ഹാൾ ടിക്കറ്റ് കസ്റ്റമൈസേഷൻ & ഷീറ്റ് ലേഔട്ട്"
                        : "Hall Ticket Customization & Sheet Layout"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === "ml"
                        ? "നിർദ്ദേശങ്ങൾ, ടൈംടേബിൾ, ഒരു ഷീറ്റിൽ 2 ടിക്കറ്റുകൾ (50% പേപ്പർ ലാഭം) എന്നിവ ക്രമീകരിക്കാം."
                        : "Customize instructions and sheet layout (2/sheet saves 50% paper)."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenInstructionsModal(hallTicketInstructions.join("\n"))
                  }
                  className="min-h-[42px] text-xs text-emerald-950 font-bold bg-emerald-200 hover:bg-emerald-300 px-4 rounded-xl border border-emerald-300 transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>
                    {lang === "ml"
                      ? "നിർദ്ദേശങ്ങൾ മാറ്റുക"
                      : "Edit Instructions"}
                  </span>
                </button>
              </div>

              <div className="pt-2.5 border-t border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs font-bold text-slate-700">
                  {lang === "ml"
                    ? "പേപ്പർ പ്രിന്റിംഗ് ലേഔട്ട്:"
                    : "Paper Printing Layout:"}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHallTicketLayout("2_per_sheet");
                      localStorage.setItem(
                        "madrasa_hall_ticket_layout",
                        "2_per_sheet"
                      );
                    }}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      hallTicketLayout === "2_per_sheet"
                        ? "bg-emerald-700 text-white border-emerald-700 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {lang === "ml"
                      ? "✂️ ഒരു പേജിൽ 2 ടിക്കറ്റ് (ലാഭകരം)"
                      : "✂️ 2 Tickets / A4 (Landscape)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHallTicketLayout("1_per_sheet");
                      localStorage.setItem(
                        "madrasa_hall_ticket_layout",
                        "1_per_sheet"
                      );
                    }}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      hallTicketLayout === "1_per_sheet"
                        ? "bg-emerald-700 text-white border-emerald-700 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {lang === "ml"
                      ? "📄 ഒരു പേജിൽ 1 ടിക്കറ്റ്"
                      : "📄 1 Ticket / Sheet"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. DOOR NOTICE SETTINGS */}
          {printTarget === "doorNotice" && (
            <div className="p-4 bg-emerald-50/40 rounded-2xl border border-emerald-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === "ml"
                      ? "ഹാൾ ഡോർ നോട്ടീസ് ക്രമീകരണങ്ങൾ"
                      : "Exam Hall Door Notice Print Settings"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === "ml"
                      ? "കുട്ടികൾ കൂടുതലുള്ള ഹാളുകളിൽ വിവരങ്ങൾ ഒരൊറ്റ A4 പേജിൽ ഒതുക്കി പ്രിന്റ് ചെയ്യാം."
                      : "Fit large candidate lists cleanly onto 1 A4 page."}
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700">
                  {doorNotice1PageFit
                    ? lang === "ml"
                      ? "1-പേജ് ഫിറ്റ് സജീവം"
                      : "1-Page Fit Active"
                    : lang === "ml"
                    ? "സ്റ്റാൻഡേർഡ് മോഡ്"
                    : "Standard Multi-page"}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="min-h-[42px] flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={doorNotice1PageFit}
                    onChange={(e) => setDoorNotice1PageFit(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                  />
                  <span>
                    {lang === "ml"
                      ? "ഒറ്റ പേജിൽ ഒതുക്കുക (ശുപാർശ ചെയ്യുന്നത്)"
                      : "1-Page Fit Mode (Recommended)"}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setDoorNotice1PageFit(true)}
                    className={`min-h-[40px] px-3 rounded-xl font-bold transition cursor-pointer border ${
                      doorNotice1PageFit
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {lang === "ml" ? "1-പേജ് ഒതുക്കം" : "Fit 1 Page"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoorNotice1PageFit(false)}
                    className={`min-h-[40px] px-3 rounded-xl font-bold transition cursor-pointer border ${
                      !doorNotice1PageFit
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {lang === "ml" ? "സാധാരണ" : "Standard"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. ATTENDANCE SETTINGS */}
          {printTarget === "attendance" && (
            <div className="p-4 bg-emerald-50/40 rounded-2xl border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-emerald-600" />
                  <span>
                    {lang === "ml"
                      ? "ഹാജർ പട്ടിക ലേഔട്ട് & പേജ് ബ്രേക്ക് ക്രമീകരണങ്ങൾ"
                      : "Attendance Sheet Layout & Page Break Settings"}
                  </span>
                </h3>
                <span className="text-xs font-bold text-emerald-700">
                  {lang === "ml"
                    ? "ക്ലാസ്സ് തിരിച്ചുള്ള പേജ് ബ്രേക്ക് സപ്പോർട്ട്"
                    : "Class-wise Page Break Supported"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1">
                    {lang === "ml"
                      ? "ഹാജർ ലേഔട്ട് മോഡൽ"
                      : "Attendance Layout Model"}
                  </label>
                  <select
                    value={attendanceType}
                    onChange={(e) =>
                      setAttendanceType(e.target.value as any)
                    }
                    className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-white font-bold text-slate-800 outline-none"
                  >
                    <option value="multiDay">
                      {lang === "ml"
                        ? `✨ എല്ലാ ദിവസവും ഒരുമിച്ച് (ദിവസം 1 - ${attendanceDays})`
                        : `✨ Multi-Day Consolidated Grid (Day 1 - Day ${attendanceDays})`}
                    </option>
                    <option value="standard">
                      {lang === "ml"
                        ? "ഒറ്റ ദിവസത്തെ ഹാജർ പട്ടിക"
                        : "Standard One-Day Checklist"}
                    </option>
                  </select>
                </div>

                {attendanceType === "multiDay" && (
                  <div>
                    <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1">
                      {lang === "ml"
                        ? "പരീക്ഷാ ദിവസങ്ങളുടെ എണ്ണം"
                        : "Number of Exam Days"}
                    </label>
                    <select
                      value={attendanceDays}
                      onChange={(e) =>
                        setAttendanceDays(Number(e.target.value))
                      }
                      className="w-full min-h-[44px] text-xs px-3 border border-slate-200 rounded-xl bg-white font-mono font-bold outline-none"
                    >
                      {Array.from(
                        new Set(
                          [timetableMaxDays, 5, 6, 7, 8, 9, 10].filter(
                            (d) => d > 0
                          )
                        )
                      )
                        .sort((a, b) => a - b)
                        .map((d) => (
                          <option key={d} value={d}>
                            {lang === "ml"
                              ? `${d} ദിവസത്തേക്ക്${
                                  d === timetableMaxDays
                                    ? ` (ടൈംടേബിൾ: ${timetableMaxDays} ദിവസം)`
                                    : ""
                                }`
                              : `${d} Days Series${
                                  d === timetableMaxDays
                                    ? ` (Timetable: ${timetableMaxDays} Days)`
                                    : ""
                                }`}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-slate-600 font-bold text-[11px] uppercase tracking-wider mb-1">
                    {lang === "ml"
                      ? "ഗ്രൂപ്പിംഗും പേജ് ബ്രേക്കും"
                      : "Student Grouping & Page Break"}
                  </label>
                  <select
                    value={attendanceGroupBy}
                    onChange={(e) =>
                      setAttendanceGroupBy(e.target.value as any)
                    }
                    className="w-full min-h-[44px] text-xs px-3 border border-emerald-300 rounded-xl bg-white font-bold text-slate-900 outline-none"
                  >
                    <option value="classPageBreak">
                      {lang === "ml"
                        ? "ഓരോ ഹാളിലും ഓരോ ക്ലാസും പ്രത്യേക പേജിൽ (Page Break)"
                        : "Per Hall Class-wise Separate Pages"}
                    </option>
                    <option value="classMaster">
                      {lang === "ml"
                        ? "ഓരോ ക്ലാസ്സിലെയും മുഴുവൻ കുട്ടികളും ഒരുമിച്ച്"
                        : "Consolidated by Class (All Halls Combined)"}
                    </option>
                    <option value="classContinuous">
                      {lang === "ml"
                        ? "ഹാളിലെ എല്ലാ ക്ലാസ്സുകളും ഒറ്റ ഷീറ്റിൽ"
                        : "All Classes Continuous in Single Hall"}
                    </option>
                    <option value="none">
                      {lang === "ml"
                        ? "സീറ്റിംഗ് ഓർഡർ അനുസരിച്ച്"
                        : "Hall Seating Order"}
                    </option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 5. MARKLIST SETTINGS */}
          {printTarget === "marklist" && (
            <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                {lang === "ml"
                  ? "മാർക്ക് ലിസ്റ്റ് പ്രിന്റ് ക്രമീകരണങ്ങൾ"
                  : "Marklist Print Settings"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="min-h-[44px] flex items-center gap-2 cursor-pointer px-3 bg-white rounded-xl border border-slate-200 font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={showAdmissionNumberInPrint && marklistShowAdmNo}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setMarklistShowAdmNo(val);
                      setShowAdmissionNumberInPrint(val);
                    }}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>
                    {lang === "ml"
                      ? "അഡ്മിഷൻ നമ്പർ കോളം ഉൾപ്പെടുത്തുക"
                      : "Include Admission Number Column"}
                  </span>
                </label>
                <p className="text-slate-600 text-xs flex items-center">
                  {lang === "ml"
                    ? "മുകളിലെ ക്ലാസ്സ് & ഡിവിഷൻ ഫിൽട്ടർ ഉപയോഗിച്ച് പ്രത്യേക ക്ലാസ്സോ ഡിവിഷനോ മാത്രം പ്രിന്റ് ചെയ്യാം."
                    : "Use the Class and Division filters above to print a specific class or division report."}
                </p>
              </div>
            </div>
          )}

          {/* 6. SIGNATURE LABELS (HALL TICKET, MARKLIST, ATTENDANCE, VERIFICATION, DOOR NOTICE) */}
          {(onClassSignatureChange || onHeadSignatureChange) &&
            ["hallTickets", "marklist", "attendance", "studentVerification", "doorNotice", "masterList", "visualSeatingMap"].includes(
              printTarget
            ) && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200/80 pb-2.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                      {lang === "ml"
                        ? "ഒപ്പ് ലേബലുകൾ (Signature Labels)"
                        : "Signature & Seal Labels"}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {signatureLabelsCustomized
                        ? lang === "ml"
                          ? "മാനുവൽ ആയി എഡിറ്റ് ചെയ്തത് · ഹാൾ ടിക്കറ്റ്, മാർക്ക്ലിസ്റ്റ്, അറ്റൻഡൻസ് ഷീറ്റ് എന്നിവയിലെല്ലാം ഒരുപോലെ മാറും."
                          : "Custom edited · Applies across Hall Tickets, Marklists & Attendance sheets."
                        : lang === "ml"
                        ? "സ്ഥാപനത്തിന്റെ പേര് അനുസരിച്ച് ഓട്ടോ-സെറ്റ് ചെയ്തത് · ആവശ്യമെങ്കിൽ താഴെ മാനുവലായി മാറ്റാം."
                        : "Auto-detected from institution name · Edit directly below if needed."}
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {lang === "ml" ? "ക്ലാസ് ഒപ്പ് ലേബൽ" : "Class Teacher / Usthad Signature Label"}
                    </label>
                    <input
                      type="text"
                      value={classSignatureLabel}
                      onChange={(e) => onClassSignatureChange?.(e.target.value)}
                      className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {lang === "ml" ? "സ്ഥാപന മേധാവി ഒപ്പ് ലേബൽ" : "Principal / Headmaster / Sadar Label"}
                    </label>
                    <input
                      type="text"
                      value={headSignatureLabel}
                      onChange={(e) => onHeadSignatureChange?.(e.target.value)}
                      className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
