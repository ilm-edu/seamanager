import React, { useState } from "react";
import {
  ArrowLeft,
  LayoutDashboard,
  Users2,
  Layers,
  UserCheck,
  BookOpen,
  PenTool,
  Trophy,
  Filter,
  CalendarDays,
  FileDown,
  Settings,
  Monitor,
  Users,
  Scale,
  Menu,
  X,
  CloudUpload,
  QrCode,
  Home,
  Sparkles,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { GenderViewFilter, MeeladNavTab } from "../../types/meeladFest";
import { MeeladDashboardView } from "./MeeladDashboardView";
import { MeeladTeamsCategoriesView } from "./MeeladTeamsCategoriesView";
import { MeeladCategoriesView } from "./MeeladCategoriesView";
import { MeeladStudentsView } from "./MeeladStudentsView";
import { MeeladProgramsView } from "./MeeladProgramsView";
import { MeeladMarkEntryView } from "./MeeladMarkEntryView";
import { MeeladResultsView } from "./MeeladResultsView";
import { MeeladPrelimView } from "./MeeladPrelimView";
import { MeeladScheduleView } from "./MeeladScheduleView";
import { MeeladExportsView } from "./MeeladExportsView";
import { MeeladSettingsFinanceView } from "./MeeladSettingsFinanceView";
import { MeeladLiveDisplayModal } from "./MeeladLiveDisplayModal";
import { MeeladPublicPortalView } from "./MeeladPublicPortalView";
import { MeeladJudgePortalView } from "./MeeladJudgePortalView";
import { MeeladQrScannerModal } from "./MeeladQrScannerModal";

interface MeeladFestSuiteProps {
  onBackToHub: () => void;
  onOpenHubSettings?: (section: "teams" | "meelad") => void;
  initialMode?: "admin" | "public" | "judge";
  initialChestNo?: number;
  initialStageId?: string;
  initialProgramId?: string;
}

export const MeeladFestSuite: React.FC<MeeladFestSuiteProps> = ({
  onBackToHub,
  onOpenHubSettings,
  initialMode = "admin",
  initialChestNo,
  initialStageId,
  initialProgramId,
}) => {
  const {
    eventInfo,
    genderFilter,
    setGenderFilter,
    programs,
    students,
    teams,
    syncFestToCloud,
    isFestCloudSyncing,
    lastFestSyncAt,
    isDark,
  } = useFest();

  const [mode, setMode] = useState<"admin" | "public" | "judge">(initialMode);
  const [activeTab, setActiveTab] = useState<MeeladNavTab>("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isLiveDisplayOpen, setIsLiveDisplayOpen] = useState(false);
  const [isQrCheckInOpen, setIsQrCheckInOpen] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const evaluatedCount = programs.filter(
    (p) => p.status === "Evaluated"
  ).length;
  const prelimsCount = programs.filter((p) => p.hasPrelimRound).length;

  const navItems: {
    id: MeeladNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }[] = [
    { id: "dashboard", label: "ഡാഷ്‌ബോർഡ്", icon: LayoutDashboard },
    { id: "teams", label: "ടീമുകൾ", icon: Users2, badge: teams.length },
    { id: "categories", label: "കാറ്റഗറികൾ", icon: Layers },
    {
      id: "students",
      label: "വിദ്യാർത്ഥികൾ",
      icon: UserCheck,
      badge: students.length,
    },
    {
      id: "programs",
      label: "പ്രോഗ്രാമുകൾ",
      icon: BookOpen,
      badge: programs.length,
    },
    { id: "mark-entry", label: "മാർക്ക് എൻട്രി", icon: PenTool },
    {
      id: "results",
      label: "റിസൾട്ട് & പബ്ലിഷർ",
      icon: Trophy,
      badge: evaluatedCount > 0 ? `${evaluatedCount} Ready` : undefined,
    },
    {
      id: "prelims",
      label: "പ്രിലിംസ് ഹബ്",
      icon: Filter,
      badge: prelimsCount > 0 ? prelimsCount : undefined,
    },
    { id: "schedule", label: "ഷെഡ്യൂൾ & QR ചെക്ക്-ഇൻ", icon: CalendarDays },
    { id: "exports", label: "പ്രിന്റ് & QR കാർഡുകൾ", icon: FileDown },
    { id: "settings", label: "സെറ്റിംഗ്സ് & വരവ്-ചെലവ്", icon: Settings },
  ];

  // PUBLIC PORTAL MODE
  if (mode === "public") {
    return (
      <div
        className={`min-h-screen ${
          isDark ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900"
        }`}
      >
        <MeeladPublicPortalView
          initialChestNo={initialChestNo}
          initialStageId={initialStageId}
          initialProgramId={initialProgramId}
          onBackToApp={() => {
            if (initialMode === "public") {
              onBackToHub();
            } else {
              setMode("admin");
            }
          }}
        />
      </div>
    );
  }

  // DEDICATED JUDGE PORTAL MODE
  if (mode === "judge") {
    return (
      <div
        className={`min-h-screen ${
          isDark ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900"
        }`}
      >
        <MeeladJudgePortalView
          onBackToAdmin={() => {
            if (initialMode === "judge") {
              onBackToHub();
            } else {
              setMode("admin");
            }
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isDark ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900"
      }`}
    >
      {/* Top Navbar */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md print:hidden ${
          isDark
            ? "bg-slate-900/95 border-slate-800"
            : "bg-white/95 border-slate-200"
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHub}
              className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              title="സെൻട്രൽ ഹബ്ബിലേക്ക് മടങ്ങുക"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">സെൻട്രൽ ഹബ്</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSidebarOpen((v) => !v)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
              aria-label="Toggle Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-black text-xs sm:text-sm truncate">
                {eventInfo.eventName}
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {eventInfo.madrasaName}
              </p>
            </div>
          </div>

          {/* Center Gender Switch */}
          <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs shrink-0">
            {(["All", "Male", "Female"] as GenderViewFilter[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenderFilter(g)}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  genderFilter === g
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {g === "All" ? "എല്ലാം" : g === "Male" ? "ആൺ" : "പെൺ"}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Body: Desktop Sidebar + Active Module */}
      <div className="flex-1 flex max-w-7xl mx-auto w-full">
        {isSidebarOpen && (
          <div
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden"
          />
        )}

        <aside
          className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-64 border-r flex flex-col transition-transform duration-200 print:hidden ${
            isDark
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-200"
          } ${
            isSidebarOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between lg:hidden">
            <span className="font-extrabold text-sm">മീലാദ് ഫെസ്റ്റ് മെനു</span>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="p-1.5 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                        active
                          ? "bg-emerald-800 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Module Content */}
        <main className="flex-1 min-w-0 p-3 sm:p-6 pb-24 lg:pb-10">
          {activeTab === "dashboard" && (
            <MeeladDashboardView
              onNavigate={setActiveTab}
              onOpenLiveDisplay={() => setIsLiveDisplayOpen(true)}
              onOpenParentPortal={() => setMode("public")}
              onOpenQrCheckIn={() => setIsQrCheckInOpen(true)}
            />
          )}
          {activeTab === "teams" && (
            <MeeladTeamsCategoriesView
              initialSection="teams"
              onOpenHubSettings={onOpenHubSettings}
            />
          )}
          {activeTab === "categories" && (
            <MeeladCategoriesView onOpenHubSettings={onOpenHubSettings} />
          )}
          {activeTab === "students" && <MeeladStudentsView />}
          {activeTab === "programs" && <MeeladProgramsView />}
          {activeTab === "mark-entry" && <MeeladMarkEntryView />}
          {activeTab === "results" && <MeeladResultsView />}
          {activeTab === "prelims" && <MeeladPrelimView />}
          {activeTab === "schedule" && <MeeladScheduleView />}
          {activeTab === "exports" && <MeeladExportsView />}
          {activeTab === "settings" && (
            <MeeladSettingsFinanceView onOpenHubSettings={onOpenHubSettings} />
          )}
        </main>
      </div>

      {/* UNIFIED FLOATING BOTTOM NAVIGATION BAR & AI ASSISTANT */}
      <div className="print:hidden lg:hidden fixed bottom-3 left-2.5 right-2.5 z-40 flex items-center gap-2 pointer-events-none">
        <nav
          aria-label="മീലാദ് ഫെസ്റ്റ് ടാബുകൾ"
          className={`flex-1 min-w-0 pointer-events-auto backdrop-blur-md border shadow-2xl rounded-2xl px-1.5 py-1 flex items-center justify-between gap-0.5 overflow-x-hidden ${
            isDark
              ? "bg-slate-900/95 border-slate-800 text-slate-300"
              : "bg-white/95 border-slate-200/90 text-slate-600"
          }`}
        >
          <button
            type="button"
            onClick={() => onBackToHub?.()}
            className="flex-1 min-w-0 min-h-[44px] rounded-xl flex items-center justify-center transition cursor-pointer text-slate-600 hover:text-slate-900"
            title="സെൻട്രൽ ഹബ്ബ് / ഹോം"
            aria-label="ഹോം"
          >
            <Home className="w-[18px] h-[18px] shrink-0 text-amber-600" />
          </button>

          {[
            { id: "dashboard" as MeeladNavTab, label: "ഡാഷ്‌ബോർഡ്", icon: LayoutDashboard },
            { id: "programs" as MeeladNavTab, label: "ഇനങ്ങൾ", icon: BookOpen },
            { id: "mark-entry" as MeeladNavTab, label: "മാർക്ക്", icon: PenTool },
            { id: "results" as MeeladNavTab, label: "ഫലം", icon: Trophy },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                aria-label={t.label}
                title={t.label}
                className={`min-h-[44px] rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? "flex-[1.9] min-w-0 px-3 bg-emerald-600 text-white shadow-sm font-extrabold gap-1.5"
                    : isDark
                    ? "flex-1 min-w-0 px-1 text-slate-400 hover:text-white"
                    : "flex-1 min-w-0 px-1 text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {active && (
                  <span className="text-[11px] leading-tight whitespace-nowrap truncate">{t.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* FLOATING GRADIENT AI CHATBOT BUTTON */}
        <button
          type="button"
          onClick={() => {
            setAiNotice("AI അസിസ്റ്റന്റ്: ചോദ്യങ്ങൾ ചോദിച്ചും സജഷനുകൾ നൽകിയും സോഫ്റ്റ്‌വെയർ കോൺഫിഗർ ചെയ്യുന്ന ഫീച്ചർ ഉടൻ...");
            setTimeout(() => setAiNotice(null), 4000);
          }}
          className="pointer-events-auto shrink-0 w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 via-pink-500 to-amber-400 text-white shadow-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition active:scale-95"
          title="AI Assistant"
        >
          <Sparkles className="w-5 h-5" />
        </button>
      </div>

      {aiNotice && (
        <div className="fixed bottom-20 left-4 right-4 z-50 p-3 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-2xl text-center animate-fade-in border border-slate-700">
          {aiNotice}
        </div>
      )}

      {/* Mobile More Sheet */}
      {isMoreOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/70 flex flex-col justify-end"
          onClick={() => setIsMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-t-3xl border-t p-5 space-y-4 max-h-[82vh] overflow-y-auto ${
              isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm">മറ്റ് വിഭാഗങ്ങൾ</span>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  setMode("public");
                }}
                className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 font-bold text-left"
              >
                പബ്ലിക് പോർട്ടൽ
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  setMode("judge");
                }}
                className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 font-bold text-left"
              >
                ജഡ്ജ് പോർട്ടൽ
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsMoreOpen(false);
                    }}
                    className={`p-3 rounded-2xl border text-left text-xs font-bold flex items-center gap-2 ${
                      activeTab === item.id
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Live TV Display Modal */}
      <MeeladLiveDisplayModal
        isOpen={isLiveDisplayOpen}
        onClose={() => setIsLiveDisplayOpen(false)}
      />

      {/* Quick QR Green Room Check-In Scanner */}
      <MeeladQrScannerModal
        isOpen={isQrCheckInOpen}
        onClose={() => setIsQrCheckInOpen(false)}
        mode="checkin"
      />
    </div>
  );
};
