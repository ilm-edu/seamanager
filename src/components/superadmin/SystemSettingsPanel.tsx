import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Layers,
  PhoneCall,
  Save,
  Settings,
  Shield,
  Trash2,
  UserMinus,
  UserPlus
} from "lucide-react";
import {
  AppModuleKey,
  AppVisibilityStatus,
  defaultAppModulesStatus,
  getSuperAdminList,
  SuperAdminUser,
  SystemConfig
} from "../../systemConfig";
import { SavingButtonContent } from "../SavingProgressLabel";

interface SystemSettingsPanelProps {
  systemConfig: SystemConfig;
  setSystemConfig: React.Dispatch<React.SetStateAction<SystemConfig>>;
  isSavingSystemConfig: boolean;
  systemConfigFeedback: string | null;
  onSaveSystemConfig: (overrideConfig?: SystemConfig) => void;
  onOpenAdminCleanup?: () => void;
  onOpenAuditModal: () => void;
  superAdminFeedback: string | null;
  newAdminEmail: string;
  setNewAdminEmail: (val: string) => void;
  newAdminName: string;
  setNewAdminName: (val: string) => void;
  isAddingSuperAdmin: boolean;
  onAddSuperAdmin: () => void;
  onRemoveSuperAdmin: (email: string) => void;
}

const MODULE_ORDER: AppModuleKey[] = ["seating", "result", "tarbiyah"];

const STATUS_LABELS: Record<AppVisibilityStatus, string> = {
  active: "സജീവം (Live)",
  coming_soon: "ഉടൻ വരുന്നു (Coming Soon)",
  maintenance: "പരിപാലനം (Maintenance)",
  hidden: "മറച്ചത് (Hidden)"
};

export default function SystemSettingsPanel({
  systemConfig,
  setSystemConfig,
  isSavingSystemConfig,
  systemConfigFeedback,
  onSaveSystemConfig,
  onOpenAdminCleanup,
  onOpenAuditModal,
  superAdminFeedback,
  newAdminEmail,
  setNewAdminEmail,
  newAdminName,
  setNewAdminName,
  isAddingSuperAdmin,
  onAddSuperAdmin,
  onRemoveSuperAdmin
}: SystemSettingsPanelProps) {
  const modulesMap = systemConfig.appModulesStatus || defaultAppModulesStatus;
  const superAdminsList: SuperAdminUser[] =
    systemConfig.superAdmins && systemConfig.superAdmins.length > 0
      ? systemConfig.superAdmins
      : getSuperAdminList();

  const updateModuleField = <K extends keyof (typeof defaultAppModulesStatus)["seating"]>(
    modKey: AppModuleKey,
    field: K,
    value: (typeof defaultAppModulesStatus)["seating"][K]
  ) => {
    const current = modulesMap[modKey] || defaultAppModulesStatus[modKey];
    setSystemConfig((prev) => ({
      ...prev,
      appModulesStatus: {
        ...defaultAppModulesStatus,
        ...(prev.appModulesStatus || {}),
        [modKey]: {
          ...current,
          [field]: value
        }
      }
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
        {/* TOP HEADER & ACTIONS */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <Settings className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>സിസ്റ്റം, സപ്പോർട്ട് &amp; മൊഡ്യൂൾ ക്രമീകരണങ്ങൾ</span>
            </h3>
            <p className="text-xs text-slate-500 pt-0.5">
              പബ്ലിക് സപ്പോർട്ട് ഇമെയിൽ, വാട്സ്ആപ്പ് നമ്പർ, UPI വിവരങ്ങൾ, ആപ്പ് മൊഡ്യൂളുകൾ എന്നിവ തത്സമയം നിയന്ത്രിക്കാം. (നിലവിൽ എല്ലാ ആപ്പുകളും 100% സൗജന്യ മോഡിലാണ്).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenAdminCleanup && (
              <button
                type="button"
                onClick={onOpenAdminCleanup}
                className="min-h-[42px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>ഡാറ്റാ ക്ലീനപ്പ്</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAuditModal}
              className="min-h-[42px] px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <AlertCircle className="w-4 h-4 text-rose-700" />
              <span>ഡാറ്റാബേസ് പരിശോധിക്കുക</span>
            </button>
            <button
              type="button"
              onClick={() => onSaveSystemConfig()}
              disabled={isSavingSystemConfig}
              className={`min-h-[42px] px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-80 whitespace-nowrap ${
                isSavingSystemConfig ? "btn-saving-active" : ""
              }`}
            >
              <SavingButtonContent
                isSaving={isSavingSystemConfig}
                savingLabel="സേവ് ചെയ്യുന്നു..."
                idleLabel="ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക"
                icon={<Save className="w-4 h-4 shrink-0" />}
              />
            </button>
          </div>
        </div>

        {systemConfigFeedback && (
          <div
            className={`p-3 rounded-xl font-bold text-xs flex items-center gap-2 border ${
              systemConfigFeedback.startsWith("❌")
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : systemConfigFeedback.startsWith("⚠️")
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {systemConfigFeedback.startsWith("❌") || systemConfigFeedback.startsWith("⚠️") ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{systemConfigFeedback}</span>
          </div>
        )}

        {/* GRID: CONTACT IDENTITY & PAYMENT / PRICING */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. CONTACT & PUBLIC SUPPORT IDENTITY */}
          <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <PhoneCall className="w-4 h-4 text-emerald-700" />
              <span>ബ്രാൻഡ് &amp; പബ്ലിക് സപ്പോർട്ട് വിവരങ്ങൾ</span>
            </h4>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Software Name (പബ്ലിക് ബ്രാൻഡ് നാമം):
                </label>
                <input
                  type="text"
                  value={systemConfig.appName}
                  onChange={(e) => setSystemConfig({ ...systemConfig, appName: e.target.value })}
                  placeholder="Seat Manager"
                  className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Public Support Email (പൊതു സപ്പോർട്ട് ഇമെയിൽ):
                </label>
                <input
                  type="email"
                  value={systemConfig.supportEmail || ""}
                  onChange={(e) => setSystemConfig({ ...systemConfig, supportEmail: e.target.value })}
                  placeholder="support@example.com"
                  className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  കോൺടാക്ട് പേജ്, പ്രൈവസി പോളിസി, ഡാറ്റ ഡിലീഷൻ അപേക്ഷകൾ എന്നിവയിൽ ഈ ഇമെയിൽ കാണിക്കും.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Support &amp; Order WhatsApp:
                  </label>
                  <input
                    type="text"
                    value={systemConfig.adminWhatsApp}
                    onChange={(e) => setSystemConfig({ ...systemConfig, adminWhatsApp: e.target.value })}
                    className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-emerald-800 font-mono tabular-nums font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. 9876543210"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Admin Calling Phone:
                  </label>
                  <input
                    type="text"
                    value={systemConfig.adminPhone}
                    onChange={(e) => setSystemConfig({ ...systemConfig, adminPhone: e.target.value })}
                    className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-mono tabular-nums font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Support Hours (സഹായ സമയം):
                </label>
                <input
                  type="text"
                  value={systemConfig.supportHours}
                  onChange={(e) => setSystemConfig({ ...systemConfig, supportHours: e.target.value })}
                  placeholder="രാവിലെ 9:00 മുതൽ രാത്രി 9:00 വരെ"
                  className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* 2. SUPPORT & VOLUNTARY UPI SETTINGS */}
          <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <CreditCard className="w-4 h-4 text-sky-700" />
              <span>GPay / UPI &amp; സൗജന്യ മോഡ് വിവരങ്ങൾ</span>
            </h4>

            <div className="space-y-3 text-xs">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-emerald-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>100% Free Mode സജീവമാണ്</span>
                </div>
                <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                  എല്ലാ ഫീച്ചറുകളും PDF പ്രിന്റുകളും എല്ലാവർക്കും പൂർണ്ണ സൗജന്യമായി നൽകിയിരിക്കുന്നതിനാൽ ലൈസൻസ് നിയന്ത്രണങ്ങളും പ്ലാൻ നിരക്കുകളും നീക്കം ചെയ്തിരിക്കുന്നു.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    GPay / UPI ID:
                  </label>
                  <input
                    type="text"
                    value={systemConfig.gpayUpiId}
                    onChange={(e) => setSystemConfig({ ...systemConfig, gpayUpiId: e.target.value })}
                    placeholder="merchant@okaxis"
                    className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Payee Display Name (പേയീ പേര്):
                  </label>
                  <input
                    type="text"
                    value={systemConfig.payeeName}
                    onChange={(e) => setSystemConfig({ ...systemConfig, payeeName: e.target.value })}
                    placeholder="Seat Manager"
                    className="w-full min-h-[42px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. APP MODULES VISIBILITY CONTROL */}
        <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-700" />
                <span>പബ്ലിക് ആപ്പ് മൊഡ്യൂൾ നിയന്ത്രണം (Module Visibility)</span>
              </h4>
              <p className="text-xs text-slate-500 pt-0.5">
                പ്രധാന സ്യൂട്ടുകൾ പൊതുജനങ്ങൾക്ക് തുറന്നതാണോ, മെയിന്റനൻസിലാണോ, മറച്ചതാണോ എന്ന് നിയന്ത്രിക്കാം.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {MODULE_ORDER.map((modKey) => {
              const mod = modulesMap[modKey] || defaultAppModulesStatus[modKey];
              return (
                <div key={modKey} className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{mod.nameMl}</div>
                      <div className="text-[11px] text-slate-500">{mod.nameEn}</div>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={mod.showToPublic}
                        onChange={(e) => updateModuleField(modKey, "showToPublic", e.target.checked)}
                        className="accent-emerald-600 cursor-pointer"
                      />
                      <span>Show</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">സ്റ്റാറ്റസ്:</label>
                    <select
                      value={mod.status}
                      onChange={(e) => updateModuleField(modKey, "status", e.target.value as AppVisibilityStatus)}
                      className="w-full min-h-[38px] bg-slate-50 border border-slate-200 px-2.5 rounded-lg text-slate-900 font-bold outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                      {(Object.keys(STATUS_LABELS) as AppVisibilityStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">അറിയിപ്പ് കുറിപ്പ്:</label>
                    <input
                      type="text"
                      value={mod.statusNoticeMl || ""}
                      onChange={(e) => updateModuleField(modKey, "statusNoticeMl", e.target.value)}
                      className="w-full min-h-[38px] bg-slate-50 border border-slate-200 px-2.5 rounded-lg text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. SUPER ADMIN MANAGEMENT SECTION */}
        <div className="bg-slate-50 border border-slate-200 p-5 sm:p-6 rounded-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h4 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Shield className="w-4 h-4 text-purple-700" />
                <span>സൂപ്പർ അഡ്മിൻ മാനേജ്മെന്റ് (Super Admin Access)</span>
              </h4>
              <p className="text-xs text-slate-500 pt-0.5">
                മറ്റ് സൂപ്പർ അഡ്മിൻമാരെ ചേർക്കാനും ഒഴിവാക്കാനും ഇവിടെ സാധിക്കും.
              </p>
            </div>
            <span className="text-xs text-slate-600 font-mono tabular-nums">
              {superAdminsList.length} അഡ്മിൻമാർ
            </span>
          </div>

          {superAdminFeedback && (
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-purple-800 font-bold text-xs">
              {superAdminFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2">
            {superAdminsList.map((admin) => {
              const isRoot = admin.isRoot || admin.email.toLowerCase() === "edavachalniyas@gmail.com";
              return (
                <div
                  key={admin.email}
                  className="bg-white border border-slate-200 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                        isRoot
                          ? "bg-amber-50 text-amber-800 border border-amber-300"
                          : "bg-purple-50 text-purple-700 border border-purple-200"
                      }`}
                    >
                      {isRoot ? "ROOT" : "SA"}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 truncate">{admin.name || admin.email}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {isRoot ? "പ്രൈമറി റൂട്ട് അഡ്മിൻ" : "സൂപ്പർ അഡ്മിൻ"}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">{admin.email}</div>
                    </div>
                  </div>

                  <div>
                    {isRoot ? (
                      <span className="text-[11px] text-slate-500 font-semibold">സംരക്ഷിത അക്കൗണ്ട്</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRemoveSuperAdmin(admin.email)}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>ഒഴിവാക്കുക</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
            <h5 className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-purple-700" />
              <span>പുതിയ സൂപ്പർ അഡ്മിനെ ചേർക്കുക</span>
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1 text-[11px]">ഇമെയിൽ വിലാസം *:</label>
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="newadmin@example.com"
                  className="w-full min-h-[40px] bg-slate-50 border border-slate-200 px-3 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1 text-[11px]">പേര്:</label>
                <input
                  type="text"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="അഡ്മിന്റെ പേര്"
                  className="w-full min-h-[40px] bg-slate-50 border border-slate-200 px-3 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onAddSuperAdmin}
                disabled={isAddingSuperAdmin}
                className="min-h-[40px] px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isAddingSuperAdmin ? "ചേർക്കുന്നു..." : "സൂപ്പർ അഡ്മിനായി ചേർക്കുക"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
