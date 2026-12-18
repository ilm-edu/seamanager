import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  Database,
  Download,
  FileWarning,
  GraduationCap,
  HeartHandshake,
  RefreshCcw,
  ShieldAlert,
  Trash2,
  Trophy,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import {
  ALL_APP_DATA_MODULES,
  APP_DATA_MODULES,
  AppDataModuleId,
  applySelectiveBackupRestore,
  CloudResetContext,
  downloadSelectiveBackupJson,
  executeSelectiveFactoryReset,
  inspectBackupFilePayload,
  InspectedBackupFile,
  inspectWorkspaceModulesData,
  SelectiveResetHandlers,
  SelectiveRestoreHandlers,
  WorkspaceBackupSnapshotInput,
} from "../utils/centralDataManager";

export type CentralDataModalMode = "backup" | "restore" | "reset";

interface CentralDataManagementModalProps {
  isOpen: boolean;
  initialMode?: CentralDataModalMode;
  onClose: () => void;
  lang?: "ml" | "en";
  isDark?: boolean;
  snapshotInput: WorkspaceBackupSnapshotInput;
  restoreHandlers: SelectiveRestoreHandlers;
  resetHandlers: SelectiveResetHandlers;
  cloudContext?: CloudResetContext;
  onShowToast?: (
    message: string,
    type?: "success" | "info" | "warning" | "error",
    title?: string
  ) => void;
}

const MODULE_ICONS: Record<AppDataModuleId, React.ComponentType<{ className?: string }>> = {
  hub: Building2,
  seating: GraduationCap,
  results: BarChart3,
  tarbiyah: HeartHandshake,
  meelad: Trophy,
  fees: Wallet,
};

export default function CentralDataManagementModal({
  isOpen,
  initialMode = "backup",
  onClose,
  lang = "ml",
  isDark = false,
  snapshotInput,
  restoreHandlers,
  resetHandlers,
  cloudContext,
  onShowToast,
}: CentralDataManagementModalProps) {
  const [mode, setMode] = useState<CentralDataModalMode>(initialMode);
  const [backupSelected, setBackupSelected] = useState<AppDataModuleId[]>([...ALL_APP_DATA_MODULES]);
  const [restoreSelected, setRestoreSelected] = useState<AppDataModuleId[]>([]);
  const [resetSelected, setResetSelected] = useState<AppDataModuleId[]>([]);
  const [inspectedFile, setInspectedFile] = useState<InspectedBackupFile | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");
  const [resetStep, setResetStep] = useState<"select" | "confirm">("select");
  const [confirmInput, setConfirmInput] = useState<string>("");
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setBackupSelected([...ALL_APP_DATA_MODULES]);
      setRestoreSelected([]);
      setResetSelected([]);
      setInspectedFile(null);
      setFileName("");
      setFileError("");
      setResetStep("select");
      setConfirmInput("");
      setIsBusy(false);
    }
  }, [isOpen, initialMode]);

  const workspaceCounts = useMemo(() => {
    if (!isOpen) return null;
    return inspectWorkspaceModulesData(snapshotInput);
  }, [isOpen, snapshotInput]);

  if (!isOpen || !workspaceCounts) return null;

  const isMl = lang === "ml";

  const toggleItem = (
    list: AppDataModuleId[],
    setter: React.Dispatch<React.SetStateAction<AppDataModuleId[]>>,
    id: AppDataModuleId
  ) => {
    setter((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const backupDependsOnHubWarning =
    backupSelected.some((id) => id !== "hub") && !backupSelected.includes("hub");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setFileError("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ""));
        const report = inspectBackupFilePayload(parsed);
        if (!report.isValid) {
          setInspectedFile(null);
          setRestoreSelected([]);
          setFileError(report.errorMsg || "ബാക്കപ്പ് ഫയൽ സാധുവല്ല.");
          return;
        }
        setInspectedFile(report);
        setRestoreSelected([...report.availableModules]);
      } catch {
        setInspectedFile(null);
        setRestoreSelected([]);
        setFileError(
          isMl
            ? "JSON ഫയൽ വായിക്കാൻ സാധിച്ചില്ല. സാധുവായ ബാക്കപ്പ് ഫയൽ തിരഞ്ഞെടുക്കുക."
            : "Could not parse JSON backup file."
        );
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExecuteBackup = () => {
    if (backupSelected.length === 0) return;
    setIsBusy(true);
    try {
      downloadSelectiveBackupJson(backupSelected, snapshotInput);
      onShowToast?.(
        isMl
          ? `${backupSelected.length} ആപ്പുകളുടെ ബാക്കപ്പ് JSON ഫയൽ ഡൗൺലോഡ് ചെയ്തു!`
          : `Downloaded backup JSON for ${backupSelected.length} app(s)!`,
        "success"
      );
    } catch (err: any) {
      onShowToast?.(err?.message || "Backup failed", "error");
    } finally {
      setIsBusy(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!inspectedFile || restoreSelected.length === 0 || isBusy) return;
    setIsBusy(true);
    try {
      const res = await applySelectiveBackupRestore(inspectedFile, restoreSelected, restoreHandlers);
      onShowToast?.(
        isMl
          ? `തിരഞ്ഞെടുത്ത ${res.restoredModules.length} ആപ്പുകളുടെ ഡാറ്റ വിജയകരമായി റീസ്റ്റോർ ചെയ്തു!`
          : `Restored ${res.restoredModules.length} selected app(s) successfully!`,
        "success"
      );
      onClose();
    } catch (err: any) {
      onShowToast?.(err?.message || "Restore failed", "error");
    } finally {
      setIsBusy(false);
    }
  };

  const requiredConfirmWord = "RESET";
  const isResetWordConfirmed = confirmInput.trim().toUpperCase() === requiredConfirmWord;

  const handleExecuteReset = async () => {
    if (!isResetWordConfirmed || resetSelected.length === 0 || isBusy) return;
    setIsBusy(true);
    try {
      const res = await executeSelectiveFactoryReset(resetSelected, resetHandlers, cloudContext);
      onShowToast?.(
        isMl
          ? `തിരഞ്ഞെടുത്ത ${res.resetModules.length} ആപ്പുകളുടെ ഡാറ്റ സുരക്ഷിതമായി റീസെറ്റ് ചെയ്തു.`
          : `Factory reset completed for ${res.resetModules.length} selected app(s).`,
        "info"
      );
      onClose();
    } catch (err: any) {
      onShowToast?.(err?.message || "Factory reset failed", "error");
    } finally {
      setIsBusy(false);
    }
  };

  const surfaceCls = isDark
    ? "bg-slate-900 border-slate-800 text-slate-100"
    : "bg-white border-slate-200 text-slate-900";
  const mutedTextCls = isDark ? "text-slate-400" : "text-slate-500";
  const cardIdleCls = isDark
    ? "bg-slate-950/70 border-slate-800 hover:border-slate-700"
    : "bg-slate-50/70 border-slate-200 hover:border-slate-300";

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 no-print"
      onClick={() => !isBusy && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden ${surfaceCls}`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            mode === "reset"
              ? isDark
                ? "bg-rose-950/60 border-rose-900/70"
                : "bg-rose-50 border-rose-200"
              : isDark
              ? "bg-slate-900 border-slate-800"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                mode === "reset"
                  ? "bg-rose-600 text-white"
                  : mode === "restore"
                  ? "bg-indigo-600 text-white"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {mode === "reset" ? (
                <ShieldAlert className="w-5 h-5" />
              ) : mode === "restore" ? (
                <Upload className="w-5 h-5" />
              ) : (
                <Database className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isMl
                  ? "സെൻട്രൽ ഹബ് ഡാറ്റാ മാനേജ്‌മെന്റ്"
                  : "Central Hub Data Management"}
              </h2>
              <p className={`text-xs truncate ${mutedTextCls}`}>
                {snapshotInput.madrasaName || (isMl ? "നിലവിലെ മദ്റസ" : "Current Madrasa")} ·{" "}
                {isMl
                  ? "ആപ്പുകൾ തിരഞ്ഞെടുത്ത് ബാക്കപ്പ്, റീസ്റ്റോർ, റീസെറ്റ്"
                  : "Per-App Selective Backup, Restore & Reset"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !isBusy && onClose()}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer transition ${
              isDark ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-200/70 text-slate-600"
            }`}
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div
          className={`px-4 sm:px-5 pt-3 pb-2 border-b ${
            isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"
          }`}
        >
          <div
            className={`grid grid-cols-3 gap-1.5 p-1 rounded-2xl ${
              isDark ? "bg-slate-950" : "bg-slate-100"
            }`}
          >
            {(
              [
                {
                  id: "backup",
                  label: isMl ? "ബാക്കപ്പ്" : "Backup",
                  icon: Download,
                  activeCls: "bg-emerald-600 text-white shadow-xs",
                },
                {
                  id: "restore",
                  label: isMl ? "റീസ്റ്റോർ" : "Restore",
                  icon: Upload,
                  activeCls: "bg-indigo-600 text-white shadow-xs",
                },
                {
                  id: "reset",
                  label: isMl ? "ഫാക്ടറി റീസെറ്റ്" : "Factory Reset",
                  icon: Trash2,
                  activeCls: "bg-rose-600 text-white shadow-xs",
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setMode(tab.id);
                    setResetStep("select");
                    setConfirmInput("");
                  }}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isActive
                      ? tab.activeCls
                      : isDark
                      ? "text-slate-300 hover:text-white"
                      : "text-slate-700 hover:bg-white/70"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* ---------------- BACKUP MODE ---------------- */}
          {mode === "backup" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold">
                    {isMl ? "ബാക്കപ്പ് എടുക്കേണ്ട ആപ്പുകൾ തിരഞ്ഞെടുക്കുക" : "Select Apps to Back Up"}
                  </h3>
                  <p className={`text-xs ${mutedTextCls}`}>
                    {isMl
                      ? "ടിക്ക് ചെയ്ത ആപ്പുകളുടെ മാത്രം സുരക്ഷിത JSON ഫയൽ ലഭിക്കും."
                      : "Only ticked apps will be included in the downloaded JSON file."}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBackupSelected([...ALL_APP_DATA_MODULES])}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {isMl ? "എല്ലാം തിരഞ്ഞെടുക്കുക" : "Select All"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackupSelected([])}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {isMl ? "ഒഴിവാക്കുക" : "Clear"}
                  </button>
                </div>
              </div>

              {backupDependsOnHubWarning && (
                <div
                  className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs ${
                    isDark
                      ? "bg-amber-950/40 border-amber-800 text-amber-200"
                      : "bg-amber-50 border-amber-300 text-amber-950"
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="font-semibold leading-relaxed">
                    {isMl
                      ? "ശ്രദ്ധിക്കുക: 'മാസ്റ്റർ ഹബ്' (കുട്ടികൾ/ഉസ്താദുമാർ) ഒഴിവാക്കിയാണ് ബാക്കപ്പ് എടുക്കുന്നത്. മറ്റൊരു ഫോണിൽ പൂർണ്ണമായി റീസ്റ്റോർ ചെയ്യാൻ മാസ്റ്റർ ഹബ് കൂടി ടിക്ക് ചെയ്യുന്നത് നല്ലതാണ്."
                      : "Notice: Master Hub (Students & Usthads) is unchecked. Include Master Hub if restoring onto a brand-new device."}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                {APP_DATA_MODULES.map((mod) => {
                  const Icon = MODULE_ICONS[mod.id];
                  const isChecked = backupSelected.includes(mod.id);
                  const countInfo = workspaceCounts[mod.id];
                  return (
                    <label
                      key={mod.id}
                      className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer transition ${
                        isChecked
                          ? isDark
                            ? "bg-emerald-950/30 border-emerald-700"
                            : "bg-emerald-50/70 border-emerald-300"
                          : cardIdleCls
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleItem(backupSelected, setBackupSelected, mod.id)}
                        className="mt-1 w-4 h-4 accent-emerald-600 shrink-0 cursor-pointer"
                      />
                      <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-extrabold">
                            {isMl ? mod.titleMl : mod.titleEn}
                          </span>
                          <span
                            className={`text-[11px] font-bold tabular-nums ${
                              countInfo.hasData
                                ? "text-emerald-700 dark:text-emerald-300"
                                : mutedTextCls
                            }`}
                          >
                            {isMl ? countInfo.summaryMl : countInfo.summaryEn}
                          </span>
                        </div>
                        <p className={`text-[11px] mt-0.5 leading-snug ${mutedTextCls}`}>
                          {isMl ? mod.descriptionMl : mod.descriptionEn}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          )}

          {/* ---------------- RESTORE MODE ---------------- */}
          {mode === "restore" && (
            <>
              <div
                className={`p-4 rounded-2xl border border-dashed flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isDark ? "bg-slate-950 border-indigo-800/70" : "bg-indigo-50/40 border-indigo-300"
                }`}
              >
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold">
                    {inspectedFile
                      ? fileName || "Selected Backup JSON"
                      : isMl
                      ? "ബാക്കപ്പ് JSON ഫയൽ തിരഞ്ഞെടുക്കുക"
                      : "Choose Backup JSON File"}
                  </h3>
                  <p className={`text-xs mt-0.5 ${mutedTextCls}`}>
                    {inspectedFile
                      ? `${inspectedFile.versionLabel}${
                          inspectedFile.institutionName ? ` · ${inspectedFile.institutionName}` : ""
                        }${
                          inspectedFile.exportedAt
                            ? ` · ${new Date(inspectedFile.exportedAt).toLocaleDateString()}`
                            : ""
                        }`
                      : isMl
                      ? "സെൻട്രൽ ഹബ് (v2.0) അല്ലെങ്കിൽ സീറ്റ് മാനേജർ (v1.0) ബാക്കപ്പ് ഫയലുകൾ പിന്തുണയ്ക്കുന്നു."
                      : "Supports Central Hub (v2.0) and legacy Seat Manager (v1.0) JSON backups."}
                  </p>
                </div>

                <label className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0 transition">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>{inspectedFile ? (isMl ? "മറ്റൊരു ഫയൽ" : "Change File") : isMl ? "JSON അപ്‌ലോഡ്" : "Upload JSON"}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {fileError && (
                <div className="p-3.5 rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{fileError}</span>
                </div>
              )}

              {inspectedFile && (
                <>
                  <div
                    className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs ${
                      isDark
                        ? "bg-rose-950/35 border-rose-800/80 text-rose-200"
                        : "bg-rose-50 border-rose-300 text-rose-950"
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold">
                        {isMl
                          ? "⚠️ ഡാറ്റ തിരുത്തൽ മുന്നറിയിപ്പ് (Overwrite Warning)"
                          : "⚠️ Overwrite Danger Warning"}
                      </p>
                      <p className="leading-relaxed">
                        {isMl
                          ? "താഴെ ടിക്ക് ചെയ്യുന്ന ആപ്പുകളിലെ നിലവിലെ ഡാറ്റയ്ക്ക് പകരം ഈ ബാക്കപ്പ് ഫയലിലെ വിവരങ്ങൾ സേവ് ചെയ്യപ്പെടും. ആവശ്യമുള്ളവ മാത്രം ടിക്ക് ചെയ്യുക."
                          : "Existing data inside the ticked apps will be replaced by the contents of this backup file. Uncheck any app you wish to keep untouched."}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">
                      {isMl ? "ഫയലിൽ ലഭ്യമായ ആപ്പുകൾ:" : "Apps Available in Backup:"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRestoreSelected([...inspectedFile.availableModules])}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {isMl ? "ലഭ്യമായവയെല്ലാം" : "Select Available"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestoreSelected([])}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {isMl ? "ഒഴിവാക്കുക" : "Clear"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {APP_DATA_MODULES.map((mod) => {
                      const isAvailable = inspectedFile.availableModules.includes(mod.id);
                      const isChecked = restoreSelected.includes(mod.id);
                      const Icon = MODULE_ICONS[mod.id];
                      const fileCounts = inspectedFile.countsByModule[mod.id];
                      const currentCounts = workspaceCounts[mod.id];
                      return (
                        <label
                          key={mod.id}
                          className={`p-3.5 rounded-2xl border flex items-start gap-3 transition ${
                            !isAvailable
                              ? isDark
                                ? "bg-slate-950/40 border-slate-800/60 opacity-50 cursor-not-allowed"
                                : "bg-slate-50 border-slate-200/70 opacity-55 cursor-not-allowed"
                              : isChecked
                              ? isDark
                                ? "bg-indigo-950/35 border-indigo-700 cursor-pointer"
                                : "bg-indigo-50/70 border-indigo-300 cursor-pointer"
                              : `${cardIdleCls} cursor-pointer`
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={!isAvailable}
                            checked={isChecked}
                            onChange={() =>
                              isAvailable && toggleItem(restoreSelected, setRestoreSelected, mod.id)
                            }
                            className="mt-1 w-4 h-4 accent-indigo-600 shrink-0"
                          />
                          <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-indigo-600" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm font-extrabold">
                                {isMl ? mod.titleMl : mod.titleEn}
                              </span>
                              <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                                {isAvailable
                                  ? `${isMl ? "ബാക്കപ്പിൽ" : "Backup"}: ${
                                      isMl ? fileCounts.summaryMl : fileCounts.summaryEn
                                    }`
                                  : isMl
                                  ? "ഫയലിൽ ഇല്ല"
                                  : "Not in file"}
                              </span>
                            </div>
                            {isAvailable && (
                              <p className={`text-[11px] tabular-nums ${mutedTextCls}`}>
                                {isMl ? "നിലവിലെ ഡാറ്റ (മാറ്റപ്പെടും)" : "Current (will overwrite)"}:{" "}
                                {isMl ? currentCounts.summaryMl : currentCounts.summaryEn}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* ---------------- FACTORY RESET MODE ---------------- */}
          {mode === "reset" && (
            <>
              {resetStep === "select" ? (
                <>
                  <div
                    className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
                      isDark
                        ? "bg-rose-950/45 border-rose-800 text-rose-200"
                        : "bg-rose-50 border-rose-300 text-rose-950"
                    }`}
                  >
                    <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold text-xs sm:text-sm">
                        {isMl
                          ? "⚠️ അപകട മുന്നറിയിപ്പ്: തിരഞ്ഞെടുത്ത ആപ്പുകളിലെ ഡാറ്റ സ്ഥിരമായി നഷ്ടപ്പെടും!"
                          : "⚠️ Danger Zone: Ticked App Data Will Be Permanently Erased!"}
                      </p>
                      <p className="leading-relaxed">
                        {isMl
                          ? "മായ്ച്ചുകളയേണ്ട ആപ്പുകൾ മാത്രം കൃത്യമായി ടിക്ക് ചെയ്യുക. ഫോണിലെയും ക്ലൗഡിലെയും (Google ലോഗിൻ ഉണ്ടെങ്കിൽ) ബന്ധപ്പെട്ട വിവരങ്ങൾ ശൂന്യമാക്കപ്പെടും. ചെയ്യുന്നതിനു മുമ്പ് ബാക്കപ്പ് എടുക്കാൻ ശുപാർശ ചെയ്യുന്നു."
                          : "Carefully tick ONLY the apps you want to wipe. Associated local and cloud data will be cleared permanently. Consider downloading a backup first."}
                      </p>
                    </div>
                  </div>

                  {resetSelected.includes("hub") && (
                    <div
                      className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs ${
                        isDark
                          ? "bg-red-950/60 border-red-700 text-red-100"
                          : "bg-red-100/80 border-red-400 text-red-950"
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                      <p className="font-extrabold leading-relaxed">
                        {isMl
                          ? "🚨 പ്രധാന മുന്നറിയിപ്പ്: 'മാസ്റ്റർ ഹബ്' റീസെറ്റ് ചെയ്താൽ വിദ്യാർത്ഥികളുടെയും ഉസ്താദുമാരുടെയും പ്രധാന ലിസ്റ്റ് നീക്കം ചെയ്യപ്പെടും. ഇത് സീറ്റിംഗ്, റിസൾട്ട്, തർബിയ്യത്ത്, മീലാദ്, ഫീസ് ആപ്പുകളെയും ബാധിക്കും!"
                          : "🚨 Critical Dependency Warning: Resetting Master Hub erases your student & usthad roster, impacting Seating, Results, Tarbiyah, Meelad & Fees!"}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">
                      {isMl ? "റീസെറ്റ് ചെയ്യേണ്ട ആപ്പുകൾ ടിക്ക് ചെയ്യുക:" : "Select Apps to Factory Reset:"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setResetSelected([...ALL_APP_DATA_MODULES])}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          isDark ? "border-rose-800 text-rose-300 hover:bg-rose-950/40" : "border-rose-300 text-rose-700 hover:bg-rose-50"
                        }`}
                      >
                        {isMl ? "എല്ലാം തിരഞ്ഞെടുക്കുക" : "Select All"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetSelected([])}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {isMl ? "ഒഴിവാക്കുക" : "Clear"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {APP_DATA_MODULES.map((mod) => {
                      const Icon = MODULE_ICONS[mod.id];
                      const isChecked = resetSelected.includes(mod.id);
                      const countInfo = workspaceCounts[mod.id];
                      return (
                        <label
                          key={mod.id}
                          className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer transition ${
                            isChecked
                              ? isDark
                                ? "bg-rose-950/40 border-rose-700"
                                : "bg-rose-50 border-rose-400"
                              : cardIdleCls
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleItem(resetSelected, setResetSelected, mod.id)}
                            className="mt-1 w-4 h-4 accent-rose-600 shrink-0 cursor-pointer"
                          />
                          <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-rose-600" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm font-extrabold">
                                {isMl ? mod.titleMl : mod.titleEn}
                              </span>
                              <span className={`text-[11px] font-bold tabular-nums ${mutedTextCls}`}>
                                {isMl ? countInfo.summaryMl : countInfo.summaryEn}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] leading-snug ${
                                isChecked
                                  ? isDark
                                    ? "text-rose-200 font-semibold"
                                    : "text-rose-800 font-semibold"
                                  : mutedTextCls
                              }`}
                            >
                              {isMl ? mod.resetWarningMl : mod.resetWarningEn}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Step 2: Typed Confirmation */
                <div className="space-y-4">
                  <div
                    className={`p-4 rounded-2xl border text-center space-y-2 ${
                      isDark
                        ? "bg-rose-950/50 border-rose-800 text-rose-100"
                        : "bg-rose-50 border-rose-300 text-rose-950"
                    }`}
                  >
                    <FileWarning className="w-8 h-8 text-rose-600 dark:text-rose-400 mx-auto" />
                    <h3 className="text-sm sm:text-base font-extrabold">
                      {isMl ? "അന്തിമ സ്ഥിരീകരണം ആവശ്യമാണ്" : "Final Confirmation Required"}
                    </h3>
                    <p className="text-xs leading-relaxed">
                      {isMl
                        ? `തിരഞ്ഞെടുത്ത ${resetSelected.length} ആപ്പുകളിലെ വിവരങ്ങൾ സ്ഥിരമായി മായ്ക്കാൻ താഴെ "${requiredConfirmWord}" എന്ന് ടൈപ്പ് ചെയ്യുക:`
                        : `Type "${requiredConfirmWord}" below to permanently erase data from ${resetSelected.length} selected app(s):`}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                      {resetSelected.map((id) => {
                        const meta = APP_DATA_MODULES.find((m) => m.id === id);
                        return (
                          <span
                            key={id}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                          >
                            {meta?.shortTitleMl || id}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${mutedTextCls}`}>
                      {isMl
                        ? `സ്ഥിരീകരിക്കാൻ ${requiredConfirmWord} എന്ന് ടൈപ്പ് ചെയ്യുക:`
                        : `Type ${requiredConfirmWord} to confirm:`}
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={confirmInput}
                      onChange={(e) => setConfirmInput(e.target.value)}
                      placeholder={requiredConfirmWord}
                      className={`w-full min-h-[48px] px-4 rounded-2xl border-2 text-center font-mono font-extrabold text-base tracking-widest outline-none ${
                        isDark
                          ? "bg-slate-950 border-rose-700 text-rose-200 focus:border-rose-500"
                          : "bg-rose-50/40 border-rose-300 text-rose-900 focus:border-rose-600 focus:bg-white"
                      }`}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div
          className={`px-4 sm:px-5 py-3.5 border-t flex items-center justify-between gap-2.5 ${
            isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-slate-50"
          }`}
        >
          {mode === "backup" && (
            <>
              <button
                type="button"
                onClick={onClose}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold cursor-pointer ${
                  isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 bg-white hover:bg-slate-100"
                }`}
              >
                {isMl ? "അടയ്ക്കുക" : "Close"}
              </button>
              <button
                type="button"
                disabled={backupSelected.length === 0 || isBusy}
                onClick={handleExecuteBackup}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer transition tabular-nums"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {isMl
                    ? `തിരഞ്ഞെടുത്തവ ബാക്കപ്പ് എടുക്കുക (${backupSelected.length})`
                    : `Download Backup (${backupSelected.length})`}
                </span>
              </button>
            </>
          )}

          {mode === "restore" && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={onClose}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold cursor-pointer ${
                  isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 bg-white hover:bg-slate-100"
                }`}
              >
                {isMl ? "റദ്ദാക്കുക" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={!inspectedFile || restoreSelected.length === 0 || isBusy}
                onClick={handleExecuteRestore}
                className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer transition tabular-nums"
              >
                {isBusy ? (
                  <RefreshCcw className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {isMl
                    ? `തിരഞ്ഞെടുത്തവ റീസ്റ്റോർ ചെയ്യുക (${restoreSelected.length})`
                    : `Restore Selected (${restoreSelected.length})`}
                </span>
              </button>
            </>
          )}

          {mode === "reset" && resetStep === "select" && (
            <>
              <button
                type="button"
                onClick={onClose}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold cursor-pointer ${
                  isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 bg-white hover:bg-slate-100"
                }`}
              >
                {isMl ? "റദ്ദാക്കുക" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={resetSelected.length === 0}
                onClick={() => setResetStep("confirm")}
                className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer transition tabular-nums"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>
                  {isMl
                    ? `സ്ഥിരീകരണത്തിലേക്ക് (${resetSelected.length} ആപ്പ്)`
                    : `Continue to Confirm (${resetSelected.length})`}
                </span>
              </button>
            </>
          )}

          {mode === "reset" && resetStep === "confirm" && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setResetStep("select");
                  setConfirmInput("");
                }}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold cursor-pointer ${
                  isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-300 bg-white hover:bg-slate-100"
                }`}
              >
                ← {isMl ? "തിരികെ" : "Back"}
              </button>
              <button
                type="button"
                disabled={!isResetWordConfirmed || isBusy}
                onClick={handleExecuteReset}
                className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer transition tabular-nums"
              >
                {isBusy ? (
                  <RefreshCcw className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Check className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {isMl
                    ? `തിരഞ്ഞെടുത്തവ റീസെറ്റ് ചെയ്യുക (${resetSelected.length})`
                    : `Reset Selected (${resetSelected.length})`}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
