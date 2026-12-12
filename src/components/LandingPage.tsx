import React, { useState } from "react";
import {
  ArrowRight,
  ShieldCheck,
  Users,
  FileText,
  CheckCircle2,
  MessageCircle,
  Printer,
  Clock,
  BarChart3,
  HeartHandshake,
  Wrench,
  Lock,
  EyeOff,
  X,
  Building2,
  GraduationCap,
  BookOpen,
  Trophy,
  Coins,
  Sparkles,
  Smartphone,
  ChevronRight,
  UserCheck
} from "lucide-react";
import { SystemConfig, defaultAppModulesStatus, AppModuleKey, AppVisibilityStatus } from "../systemConfig";
import PrivacyPolicyModal from "./PrivacyPolicyModal";
import { AppUserSession, SaaSInstitutionProfile } from "../authService";
import { EDUCATIONAL_GUIDES, EDUCATIONAL_FAQS } from "../data/educationalGuides";
import type { PublicPageSlug } from "./PublicInfoPages";
import AdBannerSlot from "./AdBannerSlot";

interface LandingPageProps {
  systemConfig: SystemConfig;
  isAdminLoggedIn?: boolean;
  currentUser?: AppUserSession | null;
  currentInstitution?: SaaSInstitutionProfile | null;
  onEnterWorkspace: () => void;
  onOpenResultPortal: () => void;
  onOpenResultManager: () => void;
  onOpenTarbiyahSuite: () => void;
  onOpenTarbiyahPortal: () => void;
  onOpenParentPortal?: () => void;
  onOpenUsthadPortal?: () => void;
  onOpenFeeManager?: () => void;
  onOpenCentralHub?: () => void;
  onOpenSeatingSuite?: () => void;
  onOpenMeeladSuite?: () => void;
  onOpenMeeladPortal?: () => void;
  studentsCount?: number;
  usthadsCount?: number;
  onOpenSuperAdmin?: () => void;
  onOpenAuthModal?: () => void;
  onOpenPublicPage?: (page: PublicPageSlug, guideSlug?: string) => void;
}

export default function LandingPage({
  systemConfig,
  isAdminLoggedIn = false,
  currentUser = null,
  currentInstitution = null,
  onEnterWorkspace,
  onOpenResultPortal,
  onOpenResultManager,
  onOpenTarbiyahSuite,
  onOpenTarbiyahPortal,
  onOpenParentPortal,
  onOpenUsthadPortal,
  onOpenFeeManager,
  onOpenCentralHub,
  onOpenSeatingSuite,
  onOpenMeeladSuite,
  onOpenMeeladPortal,
  studentsCount = 0,
  usthadsCount = 0,
  onOpenSuperAdmin,
  onOpenAuthModal,
  onOpenPublicPage
}: LandingPageProps) {
  const cleanAdminWa = (systemConfig.adminWhatsApp || systemConfig.adminPhone || "").replace(/\D/g, "");
  const formattedWa = cleanAdminWa.startsWith("91") && cleanAdminWa.length > 10 ? cleanAdminWa : (cleanAdminWa ? `91${cleanAdminWa}` : "");
  const whatsappUrl = formattedWa ? `https://wa.me/${formattedWa}?text=${encodeURIComponent("അസ്സലാമു അലൈക്കും, മദ്റസ അഡ്മിനിസ്ട്രേഷൻ & എക്സാം സ്യൂട്ടിനെക്കുറിച്ച് കൂടുതൽ അറിയാൻ ആഗ്രഹിക്കുന്നു.")}` : "#contact";

  const modules = systemConfig.appModulesStatus || defaultAppModulesStatus;
  const seatingMod = modules.seating || defaultAppModulesStatus.seating;
  const resultMod = modules.result || defaultAppModulesStatus.result;
  const tarbiyahMod = modules.tarbiyah || defaultAppModulesStatus.tarbiyah;

  const isPublicVisible = (mod: { status: AppVisibilityStatus }) => {
    if (isAdminLoggedIn) return true;
    return mod.status === "active";
  };

  const [maintenanceModal, setMaintenanceModal] = useState<{
    appName: string;
    appNameMl: string;
    status: AppVisibilityStatus;
    noticeMl: string;
    onProceedAnyway?: () => void;
  } | null>(null);

  const [privacyModalTab, setPrivacyModalTab] = useState<"privacy" | "terms" | "adsense" | null>(null);

  const handleModuleClick = (
    moduleKey: AppModuleKey,
    defaultAction: () => void
  ) => {
    const mod = modules[moduleKey] || defaultAppModulesStatus[moduleKey];
    if (mod.status === "active" || moduleKey === "seating" || isAdminLoggedIn) {
      defaultAction();
    } else {
      setMaintenanceModal({
        appName: mod.nameEn,
        appNameMl: mod.nameMl,
        status: mod.status,
        noticeMl: mod.statusNoticeMl || "ഈ സൗകര്യം ഉടൻ ലഭ്യമാകും.",
        onProceedAnyway: isAdminLoggedIn ? defaultAction : undefined
      });
    }
  };

  const openPage = (
    e: React.MouseEvent<HTMLAnchorElement> | null,
    page: PublicPageSlug,
    guideSlug?: string
  ) => {
    if (e) e.preventDefault();
    if (onOpenPublicPage) {
      onOpenPublicPage(page, guideSlug);
    } else if (page === "privacy") {
      setPrivacyModalTab("privacy");
    } else if (page === "terms") {
      setPrivacyModalTab("terms");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-emerald-600 selection:text-white">
      {/* MAINTENANCE / ADMIN PREVIEW MODAL */}
      {maintenanceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 text-slate-900 relative">
            <button
              onClick={() => setMaintenanceModal(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-3.5 pr-8">
              <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0 mt-0.5">
                {maintenanceModal.status === "coming_soon" ? (
                  <Clock className="w-5 h-5" />
                ) : (
                  <Wrench className="w-5 h-5 text-amber-600" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5 leading-snug">
                  {maintenanceModal.appNameMl}
                </h3>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 leading-relaxed">
              <p className="font-medium text-slate-900">{maintenanceModal.noticeMl}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMaintenanceModal(null)}
                className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                മടങ്ങിപ്പോവുക
              </button>

              {maintenanceModal.onProceedAnyway && (
                <button
                  type="button"
                  onClick={() => {
                    const proceed = maintenanceModal.onProceedAnyway;
                    setMaintenanceModal(null);
                    proceed?.();
                  }}
                  className="py-2.5 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>അഡ്മിൻ പ്രിവ്യൂ</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ENTERPRISE TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Brand Wordmark */}
          <div className="flex items-center gap-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex items-center gap-2.5 group"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white font-extrabold flex items-center justify-center text-base tracking-tight shadow-xs group-hover:bg-emerald-800 transition">
                M
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight font-display leading-tight">
                  Madrasa Suite ERP
                </span>
                <span className="text-[10px] text-emerald-800 font-bold tracking-wide">
                  സമ്പൂർണ്ണ മദ്റസ അഡ്മിനിസ്ട്രേഷൻ
                </span>
              </div>
            </a>
          </div>

          {/* Quick Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={onOpenCentralHub || onEnterWorkspace}
              className="hover:text-emerald-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
            >
              സദർ വർക്ക്‌സ്‌പേസ്
            </button>
            {onOpenUsthadPortal && (
              <button
                type="button"
                onClick={onOpenUsthadPortal}
                className="hover:text-emerald-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
              >
                ഉസ്താദ് പോർട്ടൽ
              </button>
            )}
            {onOpenParentPortal && (
              <button
                type="button"
                onClick={onOpenParentPortal}
                className="hover:text-emerald-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
              >
                പാരന്റ് പോർട്ടൽ
              </button>
            )}
            <a
              href="/guides"
              onClick={(e) => openPage(e, "guides")}
              className="hover:text-emerald-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              പരീക്ഷാ ഗൈഡുകൾ
            </a>
          </nav>

          {/* Action & Login Zone */}
          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="min-h-[42px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer border border-slate-200 shrink-0 truncate max-w-[130px] sm:max-w-[170px]"
                title={currentUser.email || "User Account"}
              >
                {currentInstitution?.name || currentUser.displayName || currentUser.email?.split("@")[0] || "അക്കൗണ്ട്"}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="min-h-[42px] px-3.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-bold transition cursor-pointer border border-slate-300 shrink-0"
              >
                ലോഗിൻ
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCentralHub || onEnterWorkspace}
              className="min-h-[42px] px-4 bg-emerald-700 hover:bg-emerald-600 active:scale-95 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap shrink-0"
            >
              <span>വർക്ക്‌സ്‌പേസ്</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION — EXECUTIVE MNC LOOK */}
      <section className="relative pt-8 pb-10 sm:pt-14 sm:pb-16 border-b border-slate-200 bg-gradient-to-b from-emerald-50/50 via-white to-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
            {/* Trust Badges */}
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100/80 border border-emerald-200/90 text-emerald-900 text-[11px] font-bold">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                SKIMVB · SKJMCC സിലബസ് അനുയോജ്യം
              </span>
              <span className="text-emerald-400">·</span>
              <span>എല്ലാ ഫീച്ചറുകളും 100% സൗജന്യം</span>
            </div>

            <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.3] sm:leading-[1.2] font-display">
              കേരളത്തിലെ മദ്റസകൾക്കായുള്ള{" "}
              <span className="text-emerald-700">
                സമ്പൂർണ്ണ അഡ്മിനിസ്ട്രേഷൻ & എക്സാം സ്യൂട്ട്
              </span>
            </h1>

            <p className="text-xs sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
              പരീക്ഷാ സീറ്റിംഗ്, ഹാൾടിക്കറ്റുകൾ, ഓൺലൈൻ റിസൾട്ട്, തർബിയ്യത്ത് നിരന്തര മൂല്യനിർണ്ണയം, ഫീസ് മാനേജ്മെന്റ്, മീലാദ് ഫെസ്റ്റ് എന്നിവയെല്ലാം യാതൊരു നിരക്കുകളുമില്ലാതെ എല്ലാവർക്കും പൂർണ്ണ സൗജന്യമായി ലഭ്യമാണ്.
            </p>
          </div>

          {/* ========================================================================= */}
          {/* 3-PILLAR ROLE GATEWAYS WORKFLOW (SADAR, USTHAD, PARENT) */}
          {/* ========================================================================= */}
          <div className="mt-8 sm:mt-12">
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="h-px bg-slate-200 flex-1" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                പ്രധാന പ്രവേശന കവാടങ്ങൾ (Role Portals)
              </span>
              <div className="h-px bg-slate-200 flex-1" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {/* PILLAR 1: SADAR & MANAGEMENT CONSOLE */}
              <div className="bg-white border-2 border-emerald-200 hover:border-emerald-500 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between transition-all group">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shadow-2xs">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[11px] font-bold">
                      01 · സദർ കൺസോൾ
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-emerald-700 transition">
                      സദർ & മാനേജ്മെന്റ് വർക്ക്‌സ്‌പേസ്
                    </h2>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      സെൻട്രൽ ഡാറ്റാ ഹബ്ബ്, സീറ്റിംഗ് മാട്രിക്സ്, എക്സാം റിസൾട്ട് പബ്ലിഷിംഗ്, ഫീസ് കൗണ്ടർ, അഡ്മിൻ പ്രിന്റുകൾ.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600 font-medium">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>സെൻട്രൽ സ്റ്റുഡന്റ് & ഉസ്താദ് ഹബ്ബ്</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>സിഗ്-സാഗ് ആന്റി-ചീറ്റിംഗ് സീറ്റിംഗ് പ്ലാൻ</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>ഫീസ് മാനേജ്മെന്റും അക്കൗണ്ട്സ് കൺട്രോളും</span>
                    </div>
                  </div>
                </div>

                <div className="pt-5 space-y-2">
                  <button
                    type="button"
                    onClick={onOpenCentralHub || onEnterWorkspace}
                    className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold rounded-2xl text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>സെൻട്രൽ ഹബ്ബ് & വർക്ക്‌സ്‌പേസ്</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSeatingSuite || onEnterWorkspace}
                    className="w-full py-2 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition border border-slate-200 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>സീറ്റിംഗ് ആപ്പ് നേരിട്ട് തുറക്കുക</span>
                  </button>
                </div>
              </div>

              {/* PILLAR 2: CLASS USTHAD MOBILE SUITE */}
              <div className="bg-white border-2 border-sky-200 hover:border-sky-500 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between transition-all group">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shadow-2xs">
                      <Smartphone className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-1 bg-sky-100 text-sky-800 rounded-full text-[11px] font-bold">
                      02 · ഉസ്താദ് പോർട്ടൽ
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-sky-700 transition">
                      ക്ലാസ്സ് ഉസ്താദ് മൊബൈൽ പോർട്ടൽ
                    </h2>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      ഓരോ അധ്യാപകനും സ്വന്തം ക്ലാസ്സിലെ മാർക്ക് എൻട്രി, തർബിയ്യത്ത് സ്കോറിംഗ്, കുട്ടികളുടെ പ്രൊഫൈൽ, തത്സമയ സദർ സിങ്ക്.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600 font-medium">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>മൊബൈൽ ഫ്രണ്ട്‌ലി മാർക്ക് എൻട്രി</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>തർബിയ്യത്ത് അധ്യാപക മൂല്യനിർണ്ണയം</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>സദറിന്റെ ഡാറ്റാബേസിലേക്ക് തത്സമയ സിങ്ക്</span>
                    </div>
                  </div>
                </div>

                <div className="pt-5">
                  <button
                    type="button"
                    onClick={onOpenUsthadPortal || onEnterWorkspace}
                    className="w-full py-3 px-4 bg-sky-700 hover:bg-sky-600 text-white font-extrabold rounded-2xl text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>ഉസ്താദ് പോർട്ടൽ തുറക്കുക</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>

              {/* PILLAR 3: UNIFIED PARENT & STUDENT PORTAL */}
              <div className="bg-white border-2 border-teal-200 hover:border-teal-500 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between transition-all group">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shadow-2xs">
                      <Users className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-1 bg-teal-100 text-teal-800 rounded-full text-[11px] font-bold">
                      03 · പാരന്റ് പോർട്ടൽ
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-teal-700 transition">
                      ഏകീകൃത പാരന്റ് & സ്റ്റുഡന്റ് പോർട്ടൽ
                    </h2>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      പരീക്ഷാ ഫലവും മാർക്ക് പത്രികയും, തർബിയ്യത്ത്, മീലാദ് പോയിന്റുകൾ, ഹാജർ — ഒറ്റ PIN ലോഗിനിൽ, സഹോദരങ്ങളെ സ്വിച്ച് ചെയ്യാം.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600 font-medium">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>ഒറ്റ ലോഗിനിൽ മുഴുവൻ കുട്ടികളുടെയും ഫലം</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>രക്ഷിതാവിന്റെ തർബിയ്യത്ത് എൻട്രി സൗകര്യം</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>സഹോദരങ്ങളെ സ്വിച്ച് ചെയ്യാനുള്ള ഫാമിലി പാനൽ</span>
                    </div>
                  </div>
                </div>

                <div className="pt-5 space-y-2">
                  {onOpenParentPortal && (
                    <button
                      type="button"
                      onClick={onOpenParentPortal}
                      className="w-full py-3 px-4 bg-teal-700 hover:bg-teal-600 text-white font-extrabold rounded-2xl text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>പാരന്റ് പോർട്ടൽ തുറക്കുക</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                  {isPublicVisible(resultMod) && (
                    <button
                      type="button"
                      onClick={() => handleModuleClick("result", onOpenResultPortal)}
                      className="w-full py-2 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition border border-slate-200 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span>പരീക്ഷാ ഫലം മാത്രം കാണുക</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* COMPLETE ENTERPRISE SUITE DIRECTORY (ALL APPLICATIONS COVERED) */}
      {/* ========================================================================= */}
      <section className="py-12 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <p className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider">
            ആപ്ലിക്കേഷൻ സ്യൂട്ട് ഡയറക്ടറി
          </p>
          <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
            മദ്റസയുടെ എല്ലാ ആവശ്യങ്ങളും ഒരൊറ്റ പ്ലാറ്റ്‌ഫോമിൽ
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            സീറ്റിംഗ് അറേഞ്ച്മെന്റ് മുതൽ ഫീസ് പിരിവും പരീക്ഷാ ഫലപ്രഖ്യാപനവും വരെ പൂർണ്ണ ഡിജിറ്റൽ സംവിധാനം.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {/* SUITE 1: EXAM SEATING & HALL PLANNER */}
          <div className="bg-white border border-slate-200 hover:border-emerald-500 rounded-3xl p-6 transition shadow-2xs flex flex-col justify-between group">
            <div className="space-y-3.5">
              <div className="w-11 h-11 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center border border-emerald-200">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-emerald-800">01 · Seating Suite</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition mt-0.5">
                  എക്സാം സീറ്റിംഗ് & ഹാൾടിക്കറ്റ്
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  ആൺകുട്ടികൾക്കും പെൺകുട്ടികൾക്കും വെവ്വേറെ ഹാളുകൾ, സിഗ്-സാഗ് സീറ്റിംഗ്, ബെഞ്ച് സ്റ്റിക്കറുകൾ, ഫോട്ടോ പതിച്ച ഹാൾടിക്കറ്റുകൾ, അറ്റൻഡൻസ് ഷീറ്റുകൾ എന്നിവ തയാറാക്കാം.
                </p>
              </div>
            </div>
            <div className="pt-5">
              <button
                type="button"
                onClick={() => handleModuleClick("seating", onOpenSeatingSuite || onEnterWorkspace)}
                className="w-full py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-extrabold rounded-xl text-xs transition border border-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>സീറ്റിംഗ് ആപ്പ് തുറക്കുക</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SUITE 2: EXAM RESULT MANAGER */}
          <div className="bg-white border border-slate-200 hover:border-purple-500 rounded-3xl p-6 transition shadow-2xs flex flex-col justify-between group">
            <div className="space-y-3.5">
              <div className="w-11 h-11 bg-purple-50 text-purple-700 rounded-2xl flex items-center justify-center border border-purple-200">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-purple-800">02 · Result Suite</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-purple-700 transition mt-0.5">
                  പരീക്ഷാ ഫല മാനേജ്മെന്റ്
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  ക്ലാസ് അടിസ്ഥാനത്തിൽ മാർക്ക് എൻട്രി, ബോർഡ് ഗ്രേഡിംഗ് മാനദണ്ഡങ്ങൾ, ഫീസ് കുടിശ്ശികക്കാർക്കുള്ള Withhold സിസ്റ്റം, വാട്സ്ആപ്പ് വഴി റിസൾട്ട് ലിങ്ക് ഷെയറിംഗ്.
                </p>
              </div>
            </div>
            <div className="pt-5">
              <button
                type="button"
                onClick={() => handleModuleClick("result", onOpenResultManager)}
                className="w-full py-2.5 px-4 bg-purple-50 hover:bg-purple-100 text-purple-900 font-extrabold rounded-xl text-xs transition border border-purple-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>റിസൾട്ട് മാനേജർ തുറക്കുക</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SUITE 3: TARBIYAH CONTINUOUS EVALUATION */}
          <div className="bg-white border border-slate-200 hover:border-teal-500 rounded-3xl p-6 transition shadow-2xs flex flex-col justify-between group">
            <div className="space-y-3.5">
              <div className="w-11 h-11 bg-teal-50 text-teal-700 rounded-2xl flex items-center justify-center border border-teal-200">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-teal-800">03 · Tarbiyah Suite</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-teal-700 transition mt-0.5">
                  തർബിയ്യത്ത് നിരന്തര മൂല്യനിർണ്ണയം
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  വുളൂഅ്, നിസ്കാരം, പഠനം, പെരുമാറ്റം എന്നിവയിൽ രക്ഷിതാക്കളും ഉസ്താദുമാരും ചേർന്ന് നടത്തുന്ന സമഗ്ര നിരന്തര മൂല്യനിർണ്ണയവും എഫർട്ട് ചാർട്ടുകളും.
                </p>
              </div>
            </div>
            <div className="pt-5">
              <button
                type="button"
                onClick={() => handleModuleClick("tarbiyah", onOpenTarbiyahSuite)}
                className="w-full py-2.5 px-4 bg-teal-50 hover:bg-teal-100 text-teal-900 font-extrabold rounded-xl text-xs transition border border-teal-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>തർബിയ്യത്ത് ആപ്പ് തുറക്കുക</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SUITE 4: FEE & HADIYA MANAGER */}
          <div className="bg-white border border-slate-200 hover:border-amber-500 rounded-3xl p-6 transition shadow-2xs flex flex-col justify-between group">
            <div className="space-y-3.5">
              <div className="w-11 h-11 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center border border-amber-200">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-amber-800">04 · Finance Suite</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-amber-700 transition mt-0.5">
                  ഫീസ് & ഹദിയ മാനേജ്മെന്റ്
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  പ്രതിമാസ മദ്റസ ഫീസ്, ഹദിയ, സംഭാവനകൾ എന്നിവയുടെ കൃത്യമായ രസീത്, കുടിശ്ശികയുള്ളവരുടെ റിപ്പോർട്ട്, സദർ ക്യാഷ് കൗണ്ടർ മാനേജ്മെന്റ്.
                </p>
              </div>
            </div>
            <div className="pt-5">
              <button
                type="button"
                onClick={onOpenFeeManager || onEnterWorkspace}
                className="w-full py-2.5 px-4 bg-amber-50 hover:bg-amber-100 text-amber-900 font-extrabold rounded-xl text-xs transition border border-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>ഫീസ് കൗണ്ടർ തുറക്കുക</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SUITE 5: MEELAD FEST SUITE */}
          <div className="bg-white border border-slate-200 hover:border-rose-500 rounded-3xl p-6 transition shadow-2xs flex flex-col justify-between group">
            <div className="space-y-3.5">
              <div className="w-11 h-11 bg-rose-50 text-rose-700 rounded-2xl flex items-center justify-center border border-rose-200">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-rose-800">05 · Fest Suite</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-rose-700 transition mt-0.5">
                  മീലാദ് ഫെസ്റ്റ് & ടൂർണമെന്റ്
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  സ്മാർട്ട് QR കോഡ് ചെസ്റ്റ് കാർഡുകൾ, വേദി തിരിച്ചുള്ള പ്രോഗ്രാം മാനേജ്മെന്റ്, ജഡ്ജ് സ്കോറിംഗ്, തത്സമയ പോയിന്റ് ബോർഡ്.
                </p>
              </div>
            </div>
            <div className="pt-5">
              <button
                type="button"
                onClick={onOpenMeeladSuite || onOpenMeeladPortal || onEnterWorkspace}
                className="w-full py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-900 font-extrabold rounded-xl text-xs transition border border-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>ഫെസ്റ്റ് മാനേജർ തുറക്കുക</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SUITE 6: CENTRAL MADRASA HUB */}
          <div className="bg-white border border-slate-200 hover:border-emerald-600 rounded-3xl p-6 transition shadow-2xs flex flex-col justify-between group">
            <div className="space-y-3.5">
              <div className="w-11 h-11 bg-emerald-50 text-emerald-800 rounded-2xl flex items-center justify-center border border-emerald-200">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-emerald-800">06 · Central Hub</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition mt-0.5">
                  സെൻട്രൽ മദ്റസ ഹബ്ബ്
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  വിദ്യാർത്ഥികളുടെയും ഉസ്താദുമാരുടെയും മാസ്റ്റർ വിവരങ്ങൾ, ക്ലാസ് & ഡിവിഷൻ ഏകോപനം, ക്ലൗഡ് സുരക്ഷാ ക്രമീകരണങ്ങൾ.
                </p>
              </div>
            </div>
            <div className="pt-5">
              <button
                type="button"
                onClick={onOpenCentralHub || onEnterWorkspace}
                className="w-full py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-extrabold rounded-xl text-xs transition border border-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>സെൻട്രൽ ഹബ്ബ് തുറക്കുക</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* EDUCATIONAL GUIDES SECTION (PUBLISHER CONTENT) */}
      <section id="guides" className="py-12 sm:py-16 bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider">
                പരീക്ഷാ വിജ്ഞാനകോശം · Educational Guides
              </p>
              <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
                ഉസ്താദുമാർക്കും സദർ മുഅല്ലിമുമാർക്കുമുള്ള പരീക്ഷാ ഗൈഡുകൾ
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                പരീക്ഷാ ഹാൾ ക്രമീകരണം, സിഗ്-സാഗ് സീറ്റിംഗ്, ടൈംടേബിൾ ഏകോപനം, ഗ്രേഡിംഗ് മാനദണ്ഡങ്ങൾ എന്നിവയെക്കുറിച്ചുള്ള വിശദമായ ലേഖനങ്ങൾ വായിക്കാം.
              </p>
            </div>

            <a
              href="/guides"
              onClick={(e) => openPage(e, "guides")}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 hover:text-emerald-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span>എല്ലാ ഗൈഡുകളും വായിക്കുക →</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {EDUCATIONAL_GUIDES.map((guide) => (
              <article
                key={guide.id}
                className="bg-slate-50 border border-slate-200 rounded-3xl p-6 flex flex-col justify-between space-y-4 hover:border-slate-300 transition"
              >
                <div className="space-y-3">
                  <div className="text-[11px] text-slate-500 font-medium">
                    {guide.category} · {guide.readTime}
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {guide.titleMl}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {guide.summaryMl}
                  </p>
                </div>

                <div className="pt-2">
                  <a
                    href={`/guides?article=${guide.slug}`}
                    onClick={(e) => openPage(e, "guides", guide.slug)}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 hover:text-emerald-900 hover:underline underline-offset-4"
                  >
                    <span>മുഴുവൻ ലേഖനം വായിക്കുക</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS (FAQ) SECTION */}
      <section className="py-12 sm:py-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider">
            സംശയനിവാരണം · Frequently Asked Questions
          </p>
          <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900">
            പൊതുവായ സംശയങ്ങളും ഉത്തരങ്ങളും
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {EDUCATIONAL_FAQS.map((faq, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                {faq.questionMl}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {faq.answerMl}
              </p>
            </div>
          ))}
        </div>

        {/* AdSense Slot */}
        <div className="pt-4">
          <AdBannerSlot
            placement="all"
            allowAdSense={true}
            adminWhatsApp={systemConfig.adminWhatsApp}
          />
        </div>
      </section>

      {/* CALL TO ACTION BANNER */}
      <section className="pb-12 sm:pb-16 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="bg-gradient-to-r from-emerald-800 to-teal-800 text-white p-6 sm:p-10 rounded-3xl shadow-lg space-y-5">
          <h2 className="text-xl sm:text-3xl font-extrabold leading-snug text-white">
            നിങ്ങളുടെ മദ്റസയിലെ പ്രവർത്തനങ്ങൾ ഇന്നുതന്നെ ആധുനികമാക്കൂ
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-xl mx-auto leading-relaxed">
            പരീക്ഷാ സീറ്റിംഗ്, ഫീസ് മാനേജ്മെന്റ്, മാർക്ക് ലിസ്റ്റുകൾ, തർബിയ്യത്ത്, അൺലിമിറ്റഡ് PDF പ്രിന്റുകൾ എന്നിവയെല്ലാം എല്ലാവർക്കും പൂർണ്ണ സൗജന്യം.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2 max-w-md sm:max-w-none mx-auto">
            <button
              onClick={onOpenCentralHub || onEnterWorkspace}
              className="px-6 py-3.5 bg-white hover:bg-emerald-50 text-emerald-950 font-extrabold rounded-2xl text-xs sm:text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>വർക്ക്‌സ്‌പേസിലേക്ക് പ്രവേശിക്കുക</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            {onOpenParentPortal && (
              <button
                onClick={onOpenParentPortal}
                className="px-6 py-3.5 bg-emerald-900/60 hover:bg-emerald-900/80 text-white font-extrabold rounded-2xl text-xs sm:text-sm transition border border-emerald-500/40 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>പാരന്റ് പോർട്ടൽ തുറക്കുക</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-8 sm:py-10 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-slate-800">{systemConfig.appName || "Madrasa Suite"}</span>
            <span aria-hidden="true">·</span>
            <span>സമ്പൂർണ്ണ മദ്റസ അഡ്മിനിസ്ട്രേഷൻ സ്യൂട്ട്</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-slate-600">
            <a href="/guides" onClick={(e) => openPage(e, "guides")} className="hover:text-emerald-700 transition font-medium hover:underline">പരീക്ഷാ ഗൈഡുകൾ (Guides)</a>
            <a href="/about" onClick={(e) => openPage(e, "about")} className="hover:text-emerald-700 transition font-medium hover:underline">ഞങ്ങളെക്കുറിച്ച് (About)</a>
            <a href="/privacy" onClick={(e) => openPage(e, "privacy")} className="hover:text-emerald-700 transition font-medium hover:underline">സ്വകാര്യതാ നയം (Privacy)</a>
            <a href="/terms" onClick={(e) => openPage(e, "terms")} className="hover:text-emerald-700 transition font-medium hover:underline">നിബന്ധനകൾ (Terms)</a>
            <a href="/contact" onClick={(e) => openPage(e, "contact")} className="hover:text-emerald-700 transition font-medium hover:underline">ബന്ധപ്പെടുക (Contact)</a>
          </div>

          <div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition shadow-2xs cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>വാട്സാപ്പിൽ ചാറ്റ് ചെയ്യുക</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Fallback modal if onOpenPublicPage is not provided */}
      <PrivacyPolicyModal
        isOpen={Boolean(privacyModalTab)}
        defaultTab={privacyModalTab || "privacy"}
        onClose={() => setPrivacyModalTab(null)}
      />
    </div>
  );
}
