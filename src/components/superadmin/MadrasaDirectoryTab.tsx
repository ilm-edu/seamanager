import React from "react";
import {
  Building,
  Copy,
  Download,
  Edit,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { CRMUser } from "../SuperAdminPortal";

interface MadrasaDirectoryTabProps {
  loading: boolean;
  allUnifiedCrmUsers: CRMUser[];
  filteredCrmUsersList: CRMUser[];
  crmSearchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  crmSortBy: "recent" | "students" | "name";
  onChangeSortBy: (s: "recent" | "students" | "name") => void;
  crmFilter: "all" | "today" | "week" | "large";
  onChangeFilter: (f: "all" | "today" | "week" | "large") => void;
  marketingTemplate: "software_launch" | "exam_assistance" | "custom";
  onChangeMarketingTemplate: (t: "software_launch" | "exam_assistance" | "custom") => void;
  customMarketingMessage: string;
  onChangeCustomMarketingMessage: (msg: string) => void;
  getMarketingMessage: (userName: string) => string;
  formatRelativeTime: (isoString?: string) => string;
  hasMoreInstitutions: boolean;
  loadingMoreInstitutions: boolean;
  onLoadMoreInstitutions: () => void;
  onCopyAllPhones: (list: CRMUser[]) => void;
  onExportCrmCsv: (list: CRMUser[]) => void;
  onOpenEditModal: (user: CRMUser) => void;
  onPermanentDeleteUser: (user: CRMUser) => void;
  onImportMadrasaToWorkspace?: (data: any, showConfirm?: boolean) => void;
  onSwitchToUserMode: () => void;
}

const MadrasaDirectoryTab: React.FC<MadrasaDirectoryTabProps> = ({
  loading,
  allUnifiedCrmUsers,
  filteredCrmUsersList,
  crmSearchQuery,
  onChangeSearchQuery,
  crmSortBy,
  onChangeSortBy,
  crmFilter,
  onChangeFilter,
  marketingTemplate,
  onChangeMarketingTemplate,
  customMarketingMessage,
  onChangeCustomMarketingMessage,
  getMarketingMessage,
  formatRelativeTime,
  hasMoreInstitutions,
  loadingMoreInstitutions,
  onLoadMoreInstitutions,
  onCopyAllPhones,
  onExportCrmCsv,
  onOpenEditModal,
  onPermanentDeleteUser,
  onImportMadrasaToWorkspace,
  onSwitchToUserMode,
}) => {
  return (
    <div className="space-y-5">
      {/* DIRECTORY HEADER & TOP ACTIONS */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-bold text-lg text-slate-900 tracking-tight flex items-center gap-2">
            <Building className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>മദ്റസ ഡയറക്ടറി</span>
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">
            രജിസ്റ്റർ ചെയ്ത മദ്റസകളുടെ വിവരങ്ങൾ പരിശോധിക്കാനും WhatsApp സന്ദേശങ്ങൾ അയക്കാനും CSV എക്സ്പോർട്ട് ചെയ്യാനും ഇവിടെ സൗകര്യമുണ്ട്.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCopyAllPhones(filteredCrmUsersList)}
            className="min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            title="WhatsApp നമ്പറുകൾ കോപ്പി ചെയ്യുക"
          >
            <Copy className="w-4 h-4" />
            <span className="tabular-nums">നമ്പറുകൾ കോപ്പി ({filteredCrmUsersList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onExportCrmCsv(filteredCrmUsersList)}
            className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            title="CSV സ്പ്രെഡ്ഷീറ്റായി ഡൗൺലോഡ് ചെയ്യുക"
          >
            <Download className="w-4 h-4" />
            <span>CSV ഡൗൺലോഡ്</span>
          </button>
        </div>
      </div>

      {/* WHATSAPP MESSAGE TEMPLATE SELECTOR */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>WhatsApp സന്ദേശ ടെംപ്ലേറ്റ്</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeMarketingTemplate("software_launch")}
              className={`min-h-[40px] px-3 rounded-xl font-bold transition cursor-pointer border ${
                marketingTemplate === "software_launch"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              സ്വാഗത സന്ദേശം
            </button>
            <button
              type="button"
              onClick={() => onChangeMarketingTemplate("exam_assistance")}
              className={`min-h-[40px] px-3 rounded-xl font-bold transition cursor-pointer border ${
                marketingTemplate === "exam_assistance"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              പരീക്ഷാ സഹായം
            </button>
            <button
              type="button"
              onClick={() => onChangeMarketingTemplate("custom")}
              className={`min-h-[40px] px-3 rounded-xl font-bold transition cursor-pointer border ${
                marketingTemplate === "custom"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              കസ്റ്റം സന്ദേശം
            </button>
          </div>
        </div>
        {marketingTemplate === "custom" && (
          <textarea
            rows={2}
            aria-label="കസ്റ്റം WhatsApp സന്ദേശം"
            value={customMarketingMessage}
            onChange={(e) => onChangeCustomMarketingMessage(e.target.value)}
            placeholder="സന്ദേശം ടൈപ്പ് ചെയ്യുക... ({name} നൽകിയാൽ മദ്റസയുടെ പേര് തനിയെ വരും)"
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        )}
      </div>

      {/* SEARCH, SORT & FILTERS BAR */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <input
              type="text"
              aria-label="മദ്റസ തിരയുക"
              placeholder="പേര്, ഫോൺ, രജി. നമ്പർ അല്ലെങ്കിൽ സ്ഥലം തിരയുക..."
              value={crmSearchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl pl-10 pr-10 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {crmSearchQuery && (
              <button
                type="button"
                aria-label="തിരയൽ മായ്ക്കുക"
                onClick={() => onChangeSearchQuery("")}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="ക്രമീകരണ രീതി"
            value={crmSortBy}
            onChange={(e) => onChangeSortBy(e.target.value as "recent" | "students" | "name")}
            className="min-h-[44px] bg-white border border-slate-200 rounded-xl px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shrink-0"
          >
            <option value="recent">അവസാനം സജീവം</option>
            <option value="students">കൂടുതൽ വിദ്യാർത്ഥികൾ</option>
            <option value="name">പേര് (A–Z)</option>
          </select>
        </div>

        {/* FILTER CHIPS */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          <button
            type="button"
            onClick={() => onChangeFilter("all")}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer border ${
              crmFilter === "all"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
            }`}
          >
            എല്ലാം ({allUnifiedCrmUsers.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeFilter("today")}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer border ${
              crmFilter === "today"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
            }`}
          >
            ഇന്ന് സജീവം
          </button>
          <button
            type="button"
            onClick={() => onChangeFilter("week")}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer border ${
              crmFilter === "week"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
            }`}
          >
            ഈ ആഴ്ച
          </button>
          <button
            type="button"
            onClick={() => onChangeFilter("large")}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer border ${
              crmFilter === "large"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
            }`}
          >
            വലുത് (&gt;50)
          </button>
        </div>
      </div>

      {/* USERS LIST / LOADING SKELETON / EMPTY STATE */}
      {loading && allUnifiedCrmUsers.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-white border border-slate-200 p-5 rounded-2xl space-y-3 animate-pulse">
              <div className="h-4 w-24 bg-slate-200 rounded" />
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-4 w-1/2 bg-slate-100 rounded" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-9 bg-slate-100 rounded-xl" />
                <div className="h-9 bg-slate-100 rounded-xl" />
              </div>
              <div className="h-10 bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredCrmUsersList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-3">
          <Users className="w-12 h-12 text-slate-400 mx-auto" />
          <h4 className="font-bold text-slate-900 text-base">മദ്റസകൾ ഒന്നും കണ്ടെത്തിയില്ല</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {crmSearchQuery
              ? `"${crmSearchQuery}" എന്ന തിരയലിന് ഫലമില്ല. ഫിൽറ്ററുകൾ മാറ്റി ശ്രമിക്കുക.`
              : "മദ്റസകൾ സീറ്റിംഗ് തയ്യാറാക്കുമ്പോഴോ ബാക്കപ്പ് ചെയ്യുമ്പോഴോ ഇവിടെ സ്വയമേവ ചേർക്കപ്പെടും."}
          </p>
          {(crmSearchQuery || crmFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                onChangeSearchQuery("");
                onChangeFilter("all");
              }}
              className="min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              ഫിൽറ്റർ മായ്ക്കുക
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCrmUsersList.map((user) => {
            const cleanPhone = (user.phone || "").replace(/[^0-9]/g, "");
            const hasValidPhone = cleanPhone.length >= 10;
            const waPhone = hasValidPhone
              ? cleanPhone.startsWith("91")
                ? cleanPhone
                : `91${cleanPhone.slice(-10)}`
              : "";
            const marketingMsg = getMarketingMessage(user.name);
            const waUrl = hasValidPhone
              ? `https://wa.me/${waPhone}?text=${encodeURIComponent(marketingMsg)}`
              : "#";

            return (
              <div
                key={user.id}
                className="bg-white border border-slate-200 hover:border-emerald-300 p-5 rounded-2xl space-y-3.5 transition-colors duration-200 group flex flex-col justify-between min-w-0"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-emerald-700 truncate">
                      {user.regNo || "REG-2026"}
                    </span>
                    <span
                      className="font-medium text-slate-500 shrink-0 tabular-nums"
                      title={`Full timestamp: ${user.lastActiveAt || "Unknown"}`}
                    >
                      {formatRelativeTime(user.lastActiveAt)}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-base text-slate-900 leading-snug group-hover:text-emerald-700 transition-colors">
                      {user.name || "Unnamed Madrasa"}
                    </h4>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-slate-500">
                      <span>{user.place || "Kerala"}</span>
                      {user.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-700 font-bold">
                            {user.phone}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-600">വിദ്യാർത്ഥികൾ</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        {user.studentCount || 0}
                      </span>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-600">ഹാളുകൾ</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {user.hallCount || 0}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-2 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                    <span className="truncate">
                      അവസാന പ്രവർത്തനം:{" "}
                      <strong className="text-slate-800">{user.lastAction || "സജീവം"}</strong>
                    </span>
                    <span className="font-mono text-slate-500 shrink-0">
                      {user.source || "Web"}
                    </span>
                  </div>
                </div>

                <div className="pt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200">
                  {onImportMadrasaToWorkspace && (
                    <button
                      type="button"
                      onClick={() => {
                        onImportMadrasaToWorkspace(
                          {
                            ...user,
                            students: Array.isArray((user as any).students)
                              ? (user as any).students
                              : Array.isArray((user as any).studentsData)
                              ? (user as any).studentsData
                              : [],
                          },
                          false
                        );
                        onSwitchToUserMode();
                      }}
                      className="flex-1 min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition cursor-pointer text-center flex items-center justify-center gap-1.5 whitespace-nowrap"
                      title="ഈ മദ്റസയുടെ ഡാറ്റ വർക്ക്സ്പേസിൽ തുറക്കുക"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>തുറക്കുക</span>
                    </button>
                  )}

                  {hasValidPhone ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="WhatsApp ചാറ്റ് തുറക്കുക"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="min-h-[44px] px-3 py-2 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold cursor-not-allowed flex items-center gap-1 whitespace-nowrap"
                      title="ഫോൺ നമ്പർ ഇല്ല"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>നമ്പറില്ല</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenEditModal(user)}
                    aria-label={`${user.name} തിരുത്തുക`}
                    className="min-w-[44px] min-h-[44px] text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl hover:bg-slate-100 transition cursor-pointer flex items-center justify-center"
                    title="വിവരങ്ങൾ തിരുത്തുക"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPermanentDeleteUser(user)}
                    aria-label={`${user.name} സ്ഥിരമായി നീക്കം ചെയ്യുക`}
                    className="min-w-[44px] min-h-[44px] bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center"
                    title="സ്ഥിരമായി നീക്കം ചെയ്യുക"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMoreInstitutions && (
        <div className="flex justify-center pt-4">
          <button
            type="button"
            onClick={onLoadMoreInstitutions}
            disabled={loadingMoreInstitutions}
            className="min-h-[44px] px-5 py-2.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loadingMoreInstitutions ? "animate-spin" : ""}`} />
            <span>
              {loadingMoreInstitutions
                ? "ലോഡ് ചെയ്യുന്നു..."
                : "കൂടുതൽ മദ്റസകൾ ലോഡ് ചെയ്യുക (+50)"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default MadrasaDirectoryTab;
