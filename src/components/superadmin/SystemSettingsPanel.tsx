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
  isRootAdminEmail,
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
  hasUnsavedChanges?: boolean;
  onConfigDirty?: () => void;
}

const MODULE_ORDER: AppModuleKey[] = ["seating", "result", "tarbiyah", "meelad", "fees"];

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
  onRemoveSuperAdmin,
  hasUnsavedChanges = false,
  onConfigDirty
}: SystemSettingsPanelProps) {
  const modulesMap = systemConfig.appModulesStatus || defaultAppModulesStatus;
  const superAdminsList: SuperAdminUser[] =
    systemConfig.superAdmins && systemConfig.superAdmins.length > 0
      ? systemConfig.superAdmins
      : getSuperAdminList();

  const patchConfig = (next: SystemConfig) => {
    setSystemConfig(next);
    onConfigDirty?.();
  };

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
    onConfigDirty?.();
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
              className={`min-h-[44px] px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-80 whitespace-nowrap ${
                isSavingSystemConfig ? "btn-saving-active" : ""
              } ${hasUnsavedChanges ? "ring-2 ring-amber-400" : ""}`}
            >
              <SavingButtonContent
                isSaving={isSavingSystemConfig}
                savingLabel="സേവ് ചെയ്യുന്നു..."
                idleLabel={hasUnsavedChanges ? "ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക *" : "ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക"}
                icon={<Save className="w-4 h-4 shrink-0" />}
              />
            </button>
          </div>
        </div>

        {hasUnsavedChanges && (
          <div className="p-3 rounded-xl font-semibold text-xs flex items-center gap-2 border bg-amber-50 border-amber-200 text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>സേവ് ചെയ്യാത്ത മാറ്റങ്ങൾ ഉണ്ട് — ക്ലൗഡിൽ സൂക്ഷിക്കാൻ &ldquo;ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക&rdquo; അമർത്തുക.</span>
          </div>
        )}

        {systemConfigFeedback && (
          <div
            role="status"
            aria-live="polite"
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
                <label htmlFor="sys-app-name" className="block text-slate-700 font-bold mb-1">
                  സോഫ്റ്റ്‌വെയർ പേര് (Brand Name):
                </label>
                <input
                  id="sys-app-name"
                  type="text"
                  value={systemConfig.appName}
                  onChange={(e) => patchConfig({ ...systemConfig, appName: e.target.value })}
                  placeholder="Seat Manager"
                  className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="sys-support-email" className="block text-slate-700 font-bold mb-1">
                  പൊതു സപ്പോർട്ട് ഇമെയിൽ:
                </label>
                <input
                  id="sys-support-email"
                  type="email"
                  value={systemConfig.supportEmail || ""}
                  onChange={(e) => patchConfig({ ...systemConfig, supportEmail: e.target.value })}
                  placeholder="support@example.com"
                  className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  കോൺടാക്ട് പേജ്, പ്രൈവസി പോളിസി, ഡാറ്റ ഡിലീഷൻ അപേക്ഷകൾ എന്നിവയിൽ ഈ ഇമെയിൽ കാണിക്കും.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sys-admin-whatsapp" className="block text-slate-700 font-bold mb-1">
                    സപ്പോർട്ട് WhatsApp നമ്പർ:
                  </label>
                  <input
                    id="sys-admin-whatsapp"
                    type="text"
                    value={systemConfig.adminWhatsApp}
                    onChange={(e) => patchConfig({ ...systemConfig, adminWhatsApp: e.target.value })}
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-emerald-800 font-mono tabular-nums font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. 9876543210"
                  />
                </div>

                <div>
                  <label htmlFor="sys-admin-phone" className="block text-slate-700 font-bold mb-1">
                    അഡ്മിൻ കോളിംഗ് ഫോൺ:
                  </label>
                  <input
                    id="sys-admin-phone"
                    type="text"
                    value={systemConfig.adminPhone}
                    onChange={(e) => patchConfig({ ...systemConfig, adminPhone: e.target.value })}
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-mono tabular-nums font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sys-support-hours" className="block text-slate-700 font-bold mb-1">
                  സഹായ സമയം (Support Hours):
                </label>
                <input
                  id="sys-support-hours"
                  type="text"
                  value={systemConfig.supportHours}
                  onChange={(e) => patchConfig({ ...systemConfig, supportHours: e.target.value })}
                  placeholder="രാവിലെ 9:00 മുതൽ രാത്രി 9:00 വരെ"
                  className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* 2. SUPPORT & VOLUNTARY UPI SETTINGS */}
          <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <CreditCard className="w-4 h-4 text-emerald-700" />
              <span>GPay / UPI വിവരങ്ങൾ</span>
            </h4>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 leading-relaxed">
                എല്ലാ ആപ്പുകളും നിലവിൽ സൗജന്യ മോഡിലാണ്. സ്വമേധയായുള്ള സഹായങ്ങൾക്കും പ്രിന്റ് ഓർഡറുകൾക്കുമായി മാത്രം താഴെ UPI വിവരങ്ങൾ ഉപയോഗിക്കുന്നു.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sys-upi-id" className="block text-slate-700 font-bold mb-1">
                    GPay / UPI ID:
                  </label>
                  <input
                    id="sys-upi-id"
                    type="text"
                    value={systemConfig.gpayUpiId}
                    onChange={(e) => patchConfig({ ...systemConfig, gpayUpiId: e.target.value })}
                    placeholder="merchant@okaxis"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label htmlFor="sys-payee-name" className="block text-slate-700 font-bold mb-1">
                    പേയീ പേര് (Payee Name):
                  </label>
                  <input
                    id="sys-payee-name"
                    type="text"
                    value={systemConfig.payeeName}
                    onChange={(e) => patchConfig({ ...systemConfig, payeeName: e.target.value })}
                    placeholder="Seat Manager"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500"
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
                <Layers className="w-4 h-4 text-emerald-700" />
                <span>പബ്ലിക് ആപ്പ് മൊഡ്യൂൾ നിയന്ത്രണം (5 Apps)</span>
              </h4>
              <p className="text-xs text-slate-500 pt-0.5">
                സെൻട്രൽ ഹബിലെ 5 പ്രധാന സ്യൂട്ടുകൾ പൊതുജനങ്ങൾക്ക് തുറന്നതാണോ, മെയിന്റനൻസിലാണോ, മറച്ചതാണോ എന്ന് നിയന്ത്രിക്കാം.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {MODULE_ORDER.map((modKey) => {
              const mod = modulesMap[modKey] || defaultAppModulesStatus[modKey];
              const showId = `mod-show-${modKey}`;
              const statusId = `mod-status-${modKey}`;
              const noticeId = `mod-notice-${modKey}`;
              return (
                <div key={modKey} className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{mod.nameMl}</div>
                      <div className="text-[11px] text-slate-500">{mod.nameEn}</div>
                    </div>
                    <label htmlFor={showId} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer shrink-0 min-h-[36px]">
                      <input
                        id={showId}
                        type="checkbox"
                        checked={mod.showToPublic}
                        onChange={(e) => updateModuleField(modKey, "showToPublic", e.target.checked)}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                      />
                      <span>കാണിക്കുക</span>
                    </label>
                  </div>

                  <div>
                    <label htmlFor={statusId} className="block text-[11px] font-semibold text-slate-600 mb-1">സ്റ്റാറ്റസ്:</label>
                    <select
                      id={statusId}
                      value={mod.status}
                      onChange={(e) => updateModuleField(modKey, "status", e.target.value as AppVisibilityStatus)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-2.5 rounded-lg text-slate-900 font-bold outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      {(Object.keys(STATUS_LABELS) as AppVisibilityStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor={noticeId} className="block text-[11px] font-semibold text-slate-600 mb-1">അറിയിപ്പ് കുറിപ്പ്:</label>
                    <input
                      id={noticeId}
                      type="text"
                      value={mod.statusNoticeMl || ""}
                      onChange={(e) => updateModuleField(modKey, "statusNoticeMl", e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-2.5 rounded-lg text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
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
                <Shield className="w-4 h-4 text-emerald-700" />
                <span>സൂപ്പർ അഡ്മിൻ മാനേജ്മെന്റ്</span>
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
            <div role="status" aria-live="polite" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-bold text-xs">
              {superAdminFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2">
            {superAdminsList.map((admin) => {
              const isRoot = admin.isRoot || isRootAdminEmail(admin.email);
              return (
                <div
                  key={admin.email}
                  className="bg-white border border-slate-200 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                        isRoot
                          ? "bg-amber-50 text-amber-800 border border-amber-300"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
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
                        className="min-h-[44px] px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserMinus className="w-4 h-4" />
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
              <UserPlus className="w-4 h-4 text-emerald-700" />
              <span>പുതിയ സൂപ്പർ അഡ്മിനെ ചേർക്കുക</span>
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label htmlFor="new-superadmin-email" className="block text-slate-600 font-semibold mb-1 text-[11px]">ഇമെയിൽ വിലാസം *:</label>
                <input
                  id="new-superadmin-email"
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="newadmin@example.com"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="new-superadmin-name" className="block text-slate-600 font-semibold mb-1 text-[11px]">പേര്:</label>
                <input
                  id="new-superadmin-name"
                  type="text"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="അഡ്മിന്റെ പേര്"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onAddSuperAdmin}
                disabled={isAddingSuperAdmin}
                className="min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
