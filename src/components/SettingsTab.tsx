import React from "react";
import {
  Building2,
  ArrowRight,
  Cloud,
  Upload,
  RefreshCw,
  Calendar,
  Layers,
  BookOpen,
  Globe,
  ShieldCheck,
  Lock,
  Trash2,
  Settings as SettingsIcon,
  CheckCircle2,
  AlertTriangle,
  LogIn,
} from "lucide-react";
import { EnterprisePageHeader } from "./EnterpriseUI";

export interface SettingsClassGroup {
  classLevel: string;
  totalStudents: number;
  divisions: Array<{
    key: string;
    divName: string;
    displayName: string;
    studentCount: number;
  }>;
}

interface SettingsTabProps {
  madrasaName: string;
  madrasaRegNo: string;
  madrasaPlace: string;
  lang: "en" | "ml";
  setLang: (lang: "en" | "ml") => void;
  currentUser: any;
  isUserLicenseActive: boolean;
  onOpenLicenseModal: () => void;
  onRefreshFromCloud: () => void;
  onOpenFactoryResetModal: () => void;
  onSaveCloudBackup: () => void;
  onOpenAuthModal: () => void;
  onOpenCentralHubProfile: () => void;
  onOpenCentralHubSection?: (section: "profile" | "divisions" | "security" | "teams" | "meelad") => void;
  onOpenTimetableModal: () => void;
  studentsCount: number;
  hallsCount: number;
  shiftsCount: 1 | 2 | 3;
  setShiftsCount: (count: 1 | 2 | 3) => void;
  setActiveShift: (shift: "Shift 1" | "Shift 2" | "Shift 3") => void;
  setShowShiftConfigPanel: (show: boolean) => void;
  shift1Count: number;
  shift2Count: number;
  shift3Count: number;
  groupedClassDivisions: SettingsClassGroup[];
  classShiftMap: Record<string, "Shift 1" | "Shift 2" | "Shift 3">;
  onSetClassAllDivisionsShift: (
    classLevel: string,
    shift: "Shift 1" | "Shift 2" | "Shift 3"
  ) => void;
  onSetDivisionShift: (
    cohortKey: string,
    classLevel: string,
    shift: "Shift 1" | "Shift 2" | "Shift 3"
  ) => void;
  activeBoardName?: string;
  activeBoardTerm?: string;
  examDaysCount: number;
}

export default function SettingsTab({
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  lang,
  setLang,
  currentUser,
  isUserLicenseActive,
  onOpenLicenseModal,
  onRefreshFromCloud,
  onOpenFactoryResetModal,
  onSaveCloudBackup,
  onOpenAuthModal,
  onOpenCentralHubProfile,
  onOpenCentralHubSection,
  onOpenTimetableModal,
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
  onSetClassAllDivisionsShift,
  onSetDivisionShift,
  activeBoardName,
  activeBoardTerm,
  examDaysCount,
}: SettingsTabProps) {
  const isSignedIn = Boolean(
    currentUser && !String(currentUser.uid || "").startsWith("demo_")
  );

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-6 px-3 sm:px-6 space-y-5 pb-24 sm:pb-10">
      {/* Clean Enterprise Light Header */}
      <EnterprisePageHeader
        eyebrow={
          lang === "ml"
            ? "സെറ്റിംഗ്സ് · പരീക്ഷാ നിയന്ത്രണം"
            : "Settings · Exam Controls"
        }
        title={lang === "ml" ? "മദ്റസ ക്രമീകരണങ്ങൾ" : "Madrasa Settings"}
        subtitle={
          lang === "ml"
            ? "പരീക്ഷാ ഷിഫ്റ്റുകൾ, ടൈംടേബിൾ, ഗൂഗിൾ ക്ലൗഡ് സിങ്ക്, ഭാഷ, പ്രിന്റ് ലൈസൻസ് എന്നിവ ഇവിടെ നിന്ന് നിയന്ത്രിക്കാം."
            : "Manage exam shifts, timetable, Google Cloud sync, language, and print licensing."
        }
        icon={<SettingsIcon className="w-5 h-5" />}
        meta={
          <>
            <span className="tabular-nums">
              {studentsCount} {lang === "ml" ? "കുട്ടികൾ" : "Students"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {hallsCount} {lang === "ml" ? "ഹാളുകൾ" : "Halls"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {shiftsCount} {lang === "ml" ? "ഷിഫ്റ്റ്" : shiftsCount === 1 ? "Shift" : "Shifts"}
            </span>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="space-y-5">
          {/* 1. MADRASA PROFILE SUMMARY CARD (Single Source of Truth in Central Hub) */}
          <section className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-700 shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                    {lang === "ml" ? "മദ്റസ പ്രൊഫൈൽ" : "Institution Profile"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === "ml"
                      ? "സെൻട്രൽ ഹബ്ബിൽ നിന്ന് എല്ലാ പോർട്ടലുകളിലേക്കും സിങ്ക് ചെയ്യുന്നു"
                      : "Synced across all suites from Central Hub"}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">
                  {lang === "ml" ? "മദ്റസയുടെ പേര്" : "Madrasa Name"}
                </span>
                <span className="font-bold text-slate-900 text-right truncate">
                  {madrasaName || (lang === "ml" ? "നൽകിയിട്ടില്ല" : "Not set")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">
                  {lang === "ml" ? "രജിസ്ട്രേഷൻ നമ്പർ" : "Registration No"}
                </span>
                <span className="font-semibold text-slate-800 font-mono tabular-nums text-right">
                  {madrasaRegNo || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-slate-500 font-medium">
                  {lang === "ml" ? "സ്ഥലം" : "Place"}
                </span>
                <span className="font-semibold text-slate-800 text-right truncate">
                  {madrasaPlace || "—"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCentralHubProfile}
              className="w-full min-h-[44px] px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {lang === "ml"
                  ? "സെൻട്രൽ ഹബ്ബിൽ മാറ്റുക"
                  : "Edit in Central Hub"}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            {onOpenCentralHubSection && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-bold text-slate-500">
                  {lang === "ml"
                    ? "അധിക ഹബ്ബ് ക്രമീകരണങ്ങൾ (നേരിട്ട് തുറക്കുക)"
                    : "Additional Central Hub Settings"}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { sec: "divisions" as const, ml: "02. ക്ലാസ് & ഡിവിഷൻ", en: "02. Divisions" },
                    { sec: "security" as const, ml: "03. പാരന്റ് PIN സുരക്ഷ", en: "03. PIN Security" },
                    { sec: "teams" as const, ml: "04. ടീം സ്റ്റുഡിയോ", en: "04. Team Studio" },
                    { sec: "meelad" as const, ml: "05. മീലാദ് റൂളുകൾ", en: "05. Meelad Rules" },
                  ].map((item) => (
                    <button
                      key={item.sec}
                      type="button"
                      onClick={() => onOpenCentralHubSection(item.sec)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-900 text-[11px] font-bold text-left transition cursor-pointer truncate"
                    >
                      {lang === "ml" ? item.ml : item.en}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 2. EXAM SHIFT SETTINGS + S1/S2/S3 CLASS ASSIGNMENT */}
          <section className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-700 shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                    {lang === "ml"
                      ? "പരീക്ഷാ ഷിഫ്റ്റ് ക്രമീകരണങ്ങൾ"
                      : "Exam Shift Settings"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === "ml"
                      ? "സിംഗിൾ അല്ലെങ്കിൽ മൾട്ടി-ഷിഫ്റ്റ് പരീക്ഷാ മോഡ്"
                      : "Single shift or multi-shift exam schedule"}
                  </p>
                </div>
              </div>

              {shiftsCount > 1 && (
                <div className="text-[11px] font-semibold text-slate-600 tabular-nums shrink-0 pt-1">
                  <span>S1: {shift1Count}</span>
                  <span className="mx-1 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>S2: {shift2Count}</span>
                  {shiftsCount === 3 && (
                    <>
                      <span className="mx-1 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span>S3: {shift3Count}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === "ml"
                  ? "ഷിഫ്റ്റ് മോഡ് തിരഞ്ഞെടുക്കുക"
                  : "Select Shift Mode"}
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl">
                {[
                  {
                    count: 1 as const,
                    labelMl: "സിംഗിൾ",
                    labelEn: "Single",
                  },
                  {
                    count: 2 as const,
                    labelMl: "2 ഷിഫ്റ്റ്",
                    labelEn: "2 Shifts",
                  },
                  {
                    count: 3 as const,
                    labelMl: "3 ഷിഫ്റ്റ്",
                    labelEn: "3 Shifts",
                  },
                ].map((s) => {
                  const isActive = shiftsCount === s.count;
                  return (
                    <button
                      key={s.count}
                      type="button"
                      onClick={() => {
                        setShiftsCount(s.count);
                        if (s.count === 1) {
                          setActiveShift("Shift 1");
                          setShowShiftConfigPanel(false);
                        } else {
                          setShowShiftConfigPanel(true);
                        }
                      }}
                      className={`min-h-[44px] px-2.5 py-2 rounded-lg text-center transition cursor-pointer font-bold text-xs flex items-center justify-center gap-1 ${
                        isActive
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-transparent text-slate-700 hover:bg-white/80"
                      }`}
                    >
                      <span>{lang === "ml" ? s.labelMl : s.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              {shiftsCount === 1 ? (
                <p className="text-xs text-slate-600 flex items-center gap-2 pt-0.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "എല്ലാ ക്ലാസുകളും ഒരേ സമയം (Shift 1) പരീക്ഷ എഴുതുന്നു."
                      : "All classes write exams simultaneously in a single shift."}
                  </span>
                </p>
              ) : (
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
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

                  {groupedClassDivisions.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      {lang === "ml"
                        ? "വിദ്യാർത്ഥികളെ ചേർത്തതിന് ശേഷം ഓരോ ക്ലാസിനും ഷിഫ്റ്റ് നിശ്ചയിക്കാം."
                        : "Add students first to assign classes to specific shifts."}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                      {groupedClassDivisions.map((clsGroup) => {
                        const hasMultipleDivisions =
                          clsGroup.divisions.length > 1;
                        const shiftOptions: Array<
                          "Shift 1" | "Shift 2" | "Shift 3"
                        > =
                          shiftsCount === 3
                            ? ["Shift 1", "Shift 2", "Shift 3"]
                            : ["Shift 1", "Shift 2"];

                        if (!hasMultipleDivisions) {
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
                              className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {clsGroup.classLevel}
                                </div>
                                {clsGroup.totalStudents > 0 && (
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    {clsGroup.totalStudents}{" "}
                                    {lang === "ml" ? "കുട്ടികൾ" : "students"}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {shiftOptions.map((sh, idx) => {
                                  const active = currentShift === sh;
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
                                      className={`min-h-[38px] min-w-[40px] px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                        active
                                          ? "bg-emerald-600 text-white shadow-2xs"
                                          : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                                      }`}
                                    >
                                      S{idx + 1}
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
                            className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {clsGroup.classLevel}
                              </span>
                              <span className="text-[11px] text-slate-500 tabular-nums">
                                {clsGroup.totalStudents}{" "}
                                {lang === "ml" ? "കുട്ടികൾ" : "students"}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {clsGroup.divisions.map((div) => {
                                const currentShift =
                                  classShiftMap[div.key] ||
                                  classShiftMap[clsGroup.classLevel] ||
                                  "Shift 1";
                                return (
                                  <div
                                    key={div.key}
                                    className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <span className="text-xs font-semibold text-slate-800 truncate block">
                                        {div.displayName}
                                      </span>
                                      <span className="text-[10px] text-slate-500 tabular-nums">
                                        {div.studentCount}{" "}
                                        {lang === "ml" ? "കുട്ടികൾ" : "students"}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {shiftOptions.map((sh, idx) => {
                                        const active = currentShift === sh;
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
                                            className={`min-h-[36px] min-w-[38px] px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                                              active
                                                ? "bg-emerald-600 text-white"
                                                : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                                            }`}
                                          >
                                            S{idx + 1}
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
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 3. EXAM TIMETABLE & SUBJECTS MANAGER */}
          <section className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/70 flex items-center justify-center text-sky-700 shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  {lang === "ml"
                    ? "പരീക്ഷാ ടൈംടേബിൾ & വിഷയങ്ങൾ"
                    : "Exam Timetable & Subjects"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "ml"
                    ? "ബോർഡ് ടൈംടേബിൾ, പരീക്ഷാ ദിവസങ്ങൾ, വിഷയങ്ങൾ എന്നിവ ക്രമീകരിക്കുക"
                    : "Configure board timetable, exam days, and class subjects"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>
                {lang === "ml" ? "ബോർഡ്:" : "Board:"}{" "}
                <strong className="text-slate-900">
                  {activeBoardName || (lang === "ml" ? "പൊതു ടൈംടേബിൾ" : "Default Board")}
                </strong>
              </span>
              {activeBoardTerm && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span>{activeBoardTerm}</span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="tabular-nums font-semibold text-slate-800">
                {examDaysCount}{" "}
                {lang === "ml" ? "പരീക്ഷാ ദിവസങ്ങൾ" : "Exam Days"}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenTimetableModal}
              className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                {lang === "ml"
                  ? "ടൈംടേബിൾ & വിഷയങ്ങൾ ക്രമീകരിക്കുക"
                  : "Manage Timetable & Subjects"}
              </span>
            </button>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">
          {/* 4. GOOGLE ACCOUNT CLOUD SYNC (No Phone Restore) */}
          <section className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/70 flex items-center justify-center text-teal-700 shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  {lang === "ml"
                    ? "ഗൂഗിൾ ക്ലൗഡ് സിങ്ക്"
                    : "Google Cloud Sync"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "ml"
                    ? "ഗൂഗിൾ അക്കൗണ്ട് വഴി എല്ലാ ഡാറ്റയും സുരക്ഷിതമായി ക്ലൗഡിൽ സൂക്ഷിക്കും"
                    : "Automatically sync and restore data via your Google Account"}
                </p>
              </div>
            </div>

            {isSignedIn ? (
              <>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 font-medium">
                      {lang === "ml"
                        ? "കണക്ട് ചെയ്ത ഗൂഗിൾ അക്കൗണ്ട്"
                        : "Connected Google Account"}
                    </div>
                    <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                      {currentUser.email}
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onSaveCloudBackup}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition flex items-center justify-center gap-2 text-xs cursor-pointer"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === "ml"
                        ? "ക്ലൗഡിലേക്ക് സേവ് ചെയ്യുക"
                        : "Sync to Cloud"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onRefreshFromCloud}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-xl border border-slate-300 transition flex items-center justify-center gap-2 text-xs cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === "ml"
                        ? "ക്ലൗഡിൽ നിന്ന് പുതുക്കുക"
                        : "Refresh from Cloud"}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === "ml"
                    ? "നിങ്ങൾ ഇപ്പോൾ ഗസ്റ്റ് മോഡിലാണ്. ഏത് ഫോണിൽ നിന്നും ഡാറ്റ ലഭിക്കാനും ക്ലൗഡിൽ സുരക്ഷിതമായി സൂക്ഷിക്കാനും ഗൂഗിൾ അക്കൗണ്ട് വഴി ലോഗിൻ ചെയ്യുക."
                    : "You are currently in Guest Preview. Sign in with Google to back up and sync your Madrasa data across devices."}
                </p>
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "ഗൂഗിൾ അക്കൗണ്ട് ലോഗിൻ ചെയ്യുക"
                      : "Sign in with Google"}
                  </span>
                </button>
              </div>
            )}
          </section>

          {/* 5. LANGUAGE & PRINT LICENSING */}
          <section className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  {lang === "ml"
                    ? "ഭാഷയും പ്രിന്റ് ലൈസൻസും"
                    : "Language & Print License"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "ml"
                    ? "ആപ്പ് ഭാഷയും പ്രിന്റിംഗ് അനുമതിയും"
                    : "Display language and print unlock status"}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-xs sm:text-sm font-semibold text-slate-800">
                {lang === "ml" ? "ആപ്പ് ഭാഷ" : "App Language"}
              </span>
              <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setLang("ml")}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    lang === "ml"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  മലയാളം
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    lang === "en"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <div className="pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                {isUserLicenseActive ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    {isUserLicenseActive
                      ? lang === "ml"
                        ? "പ്രിന്റ് ലൈസൻസ് സജീവമാണ്"
                        : "Print License Active"
                      : lang === "ml"
                      ? "ഫ്രീ പ്രിവ്യൂ മോഡ്"
                      : "Free Preview Mode"}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {isUserLicenseActive
                      ? lang === "ml"
                        ? "എല്ലാ PDF, മാർക്ക്‌ലിസ്റ്റ് പ്രിന്റുകളും അൺലോക്ക് ആണ്"
                        : "All PDF sheets and marklists are unlocked"
                      : lang === "ml"
                      ? "പ്രിന്റുകളിൽ വാട്ടർമാർക്ക് ഉണ്ടാകും"
                      : "Prints include a preview watermark"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenLicenseModal}
                className="min-h-[42px] px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
              >
                {lang === "ml" ? "ലൈസൻസ് പരിശോധിക്കുക" : "View License"}
              </button>
            </div>
          </section>

          {/* 6. DANGER ZONE (Factory Reset) */}
          <section className="bg-rose-50/50 rounded-2xl p-5 border border-rose-200 space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-rose-950 leading-tight">
                  {lang === "ml"
                    ? "ഡാറ്റ റീസെറ്റ് (Danger Zone)"
                    : "Data Reset (Danger Zone)"}
                </h2>
                <p className="text-xs text-rose-800/80 mt-0.5 leading-relaxed">
                  {lang === "ml"
                    ? "പുതിയ അധ്യയന വർഷത്തിനായി ഈ മദ്റസയിലെ കുട്ടികളുടെയും ഹാളുകളുടെയും വിവരങ്ങൾ പൂർണ്ണമായി മായ്ക്കാം."
                    : "Permanently clear workspace students, halls, and seating data for a fresh academic year."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenFactoryResetModal}
              className="w-full min-h-[44px] px-4 py-2.5 bg-white hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 hover:border-rose-600 text-xs sm:text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>
                {lang === "ml" ? "ഫാക്ടറി റീസെറ്റ്" : "Factory Reset"}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
