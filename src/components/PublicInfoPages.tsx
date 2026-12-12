import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Info,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Users
} from "lucide-react";
import { EDUCATIONAL_GUIDES, EDUCATIONAL_FAQS } from "../data/educationalGuides";
import { SystemConfig } from "../systemConfig";
import AdBannerSlot from "./AdBannerSlot";

export type PublicPageSlug = "guides" | "about" | "privacy" | "terms" | "contact";

interface PublicInfoPagesProps {
  activePage: PublicPageSlug;
  initialGuideSlug?: string;
  systemConfig: SystemConfig;
  onNavigatePage: (page: PublicPageSlug, guideSlug?: string) => void;
  onBackToHome: () => void;
  onEnterWorkspace: () => void;
  onOpenCentralHub?: () => void;
  onOpenResultPortal: () => void;
}

export default function PublicInfoPages({
  activePage,
  initialGuideSlug,
  systemConfig,
  onNavigatePage,
  onBackToHome,
  onEnterWorkspace,
  onOpenCentralHub,
  onOpenResultPortal
}: PublicInfoPagesProps) {
  const [selectedGuideId, setSelectedGuideId] = useState<string>(
    initialGuideSlug || EDUCATIONAL_GUIDES[0].id
  );

  // Contact form state with validation
  const [contactName, setContactName] = useState("");
  const [contactMadrasa, setContactMadrasa] = useState("");
  const [contactEmailOrPhone, setContactEmailOrPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    if (initialGuideSlug) {
      setSelectedGuideId(initialGuideSlug);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activePage, initialGuideSlug]);

  const activeGuide =
    EDUCATIONAL_GUIDES.find((g) => g.id === selectedGuideId || g.slug === selectedGuideId) ||
    EDUCATIONAL_GUIDES[0];

  const cleanAdminWa = (systemConfig.adminWhatsApp || systemConfig.adminPhone || "").replace(/\D/g, "");
  const formattedWa =
    cleanAdminWa.startsWith("91") && cleanAdminWa.length > 10
      ? cleanAdminWa
      : cleanAdminWa
      ? `91${cleanAdminWa}`
      : "";
  const supportEmail = (systemConfig.supportEmail || "").trim();
  const displayPhone = (systemConfig.adminPhone || systemConfig.adminWhatsApp || "").trim();

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    page: PublicPageSlug,
    guideSlug?: string
  ) => {
    e.preventDefault();
    onNavigatePage(page, guideSlug);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!contactName.trim() || !contactEmailOrPhone.trim() || !contactMessage.trim()) {
      setContactError("ദയവായി പേര്, ഫോൺ/ഇമെയിൽ, സന്ദേശം എന്നിവ കൃത്യമായി നൽകുക.");
      return;
    }
    setContactSubmitted(true);
  };

  const navItems: { slug: PublicPageSlug; label: string; href: string }[] = [
    { slug: "guides", label: "പരീക്ഷാ ഗൈഡുകൾ", href: "/guides" },
    { slug: "about", label: "ഞങ്ങളെക്കുറിച്ച്", href: "/about" },
    { slug: "privacy", label: "സ്വകാര്യതാ നയം", href: "/privacy" },
    { slug: "terms", label: "നിബന്ധനകൾ", href: "/terms" },
    { slug: "contact", label: "ബന്ധപ്പെടുക", href: "/contact" }
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-slate-900 font-sans flex flex-col">
      {/* Clean 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onBackToHome();
            }}
            className="text-lg font-extrabold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            Seat Manager
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            {navItems.map((item) => (
              <a
                key={item.slug}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.slug)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-emerald-700 ${
                  activePage === item.slug
                    ? "text-emerald-800 font-bold underline underline-offset-4"
                    : ""
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCentralHub || onEnterWorkspace}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              സദർ വർക്ക്‌സ്‌പേസ്
            </button>
          </div>
        </div>

        {/* Mobile Sub-Navigation */}
        <div className="md:hidden border-t border-stone-100 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-semibold text-slate-600">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onBackToHome();
            }}
            className="inline-flex items-center gap-1 text-emerald-700 font-bold whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ഹോം</span>
          </a>
          {navItems.map((item) => (
            <a
              key={item.slug}
              href={item.href}
              onClick={(e) => handleLinkClick(e, item.slug)}
              className={`whitespace-nowrap shrink-0 ${
                activePage === item.slug ? "text-emerald-800 font-bold underline underline-offset-4" : ""
              }`}
            >
              {item.label}
            </a>
          ))}
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Back Breadcrumb */}
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 transition cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>പ്രധാന പേജിലേക്ക് മടങ്ങുക (Back to Home)</span>
          </button>

          <div className="text-xs text-slate-500 font-medium hidden sm:block">
            Seat Manager Educational Knowledge Base
          </div>
        </div>

        {/* VIEW 1: EDUCATIONAL GUIDES & ARTICLES */}
        {activePage === "guides" && (
          <div className="space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Sidebar: Guide List (4 Cols) */}
              <aside className="lg:col-span-4 space-y-4">
                <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
                  <div>
                    <p className="text-xs font-bold text-emerald-700">പരീക്ഷാ കൈപ്പുസ്തകം</p>
                    <h2 className="text-lg font-extrabold text-slate-900 mt-1">
                      മദ്റസ പരീക്ഷാ ഗൈഡുകൾ
                    </h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      ഉസ്താദുമാർക്കും സദർ മുഅല്ലിമുമാർക്കും പരീക്ഷാ നടത്തിപ്പ് പിഴവില്ലാതെ ക്രമീകരിക്കാനുള്ള ലേഖനങ്ങൾ.
                    </p>
                  </div>

                  <div className="divide-y divide-stone-100">
                    {EDUCATIONAL_GUIDES.map((guide, index) => {
                      const isActive = guide.id === activeGuide.id;
                      return (
                        <button
                          key={guide.id}
                          type="button"
                          onClick={() => setSelectedGuideId(guide.id)}
                          className={`w-full text-left py-3.5 transition cursor-pointer block ${
                            isActive ? "text-emerald-800" : "text-slate-700 hover:text-slate-900"
                          }`}
                        >
                          <div className="text-[11px] text-slate-500 font-medium">
                            0{index + 1} · {guide.readTime}
                          </div>
                          <div
                            className={`text-sm font-bold mt-0.5 leading-snug ${
                              isActive ? "text-emerald-800 underline underline-offset-4" : ""
                            }`}
                          >
                            {guide.titleMl}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick App Jump */}
                <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    പ്രായോഗിക ടൂളുകൾ
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    ഗൈഡിൽ പറഞ്ഞിട്ടുള്ള സീറ്റിംഗ് അൽഗോരിതവും ഹാൾടിക്കറ്റുകളും നേരിട്ട് തയ്യാറാക്കാൻ വർക്ക്‌സ്‌പേസ് തുറക്കുക.
                  </p>
                  <button
                    type="button"
                    onClick={onEnterWorkspace}
                    className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>സീറ്റിംഗ് വർക്ക്‌സ്‌പേസ്</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </aside>

              {/* Right Column: Long-Form Editorial Article (8 Cols) */}
              <article className="lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-8">
                <header className="space-y-3 border-b border-stone-200 pb-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
                    <span>{activeGuide.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {activeGuide.updatedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeGuide.readTime}</span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug text-balance font-display">
                    {activeGuide.titleMl}
                  </h1>
                  <p className="text-sm font-medium text-slate-500">{activeGuide.titleEn}</p>
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed pt-2 max-w-prose">
                    {activeGuide.summaryMl}
                  </p>
                </header>

                <div className="space-y-8 max-w-prose">
                  {activeGuide.sections.map((section, idx) => (
                    <section key={idx} className="space-y-3.5">
                      <div>
                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                          {section.headingMl}
                        </h2>
                        {section.headingEn && (
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {section.headingEn}
                          </p>
                        )}
                      </div>

                      <div className="space-y-3 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                        {section.paragraphs.map((p, pIdx) => (
                          <p key={pIdx}>{p}</p>
                        ))}
                      </div>

                      {section.checklist && section.checklist.length > 0 && (
                        <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 sm:p-5 space-y-2.5 mt-4">
                          <div className="text-xs font-extrabold text-slate-900">
                            പ്രധാന പരിശോധനാ പോയിന്റുകൾ (Action Checklist)
                          </div>
                          <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                            {section.checklist.map((item, cIdx) => (
                              <li key={cIdx} className="flex items-start gap-2.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  ))}
                </div>

                {/* AdSense Slot strictly inside high-value publisher article page */}
                <div className="pt-6 border-t border-stone-200">
                  <AdBannerSlot
                    placement="all"
                    allowAdSense={true}
                    adminWhatsApp={systemConfig.adminWhatsApp}
                  />
                </div>
              </article>
            </div>

            {/* FAQ Section on Guides Page */}
            <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="max-w-2xl">
                <p className="text-xs font-bold text-emerald-700">സംശയനിവാരണം · FAQ</p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                  പൊതുവായ ചോദ്യങ്ങളും ഉത്തരങ്ങളും
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {EDUCATIONAL_FAQS.map((faq, idx) => (
                  <div key={idx} className="space-y-2 border-t border-stone-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {faq.questionMl}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">{faq.questionEn}</p>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {faq.answerMl}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* VIEW 2: ABOUT US */}
        {activePage === "about" && (
          <article className="max-w-3xl mx-auto bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-8">
            <header className="space-y-2 border-b border-stone-200 pb-6">
              <p className="text-xs font-bold text-emerald-700">ഞങ്ങളെക്കുറിച്ച് · About Us</p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">
                {systemConfig.appName || "Seat Manager"} — മദ്റസ ഡിജിറ്റൽ പരീക്ഷാ സംവിധാനം
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                കേരളത്തിലെ മദ്റസകളിലെ പരീക്ഷാ നടത്തിപ്പ്, സീറ്റിംഗ് അറേഞ്ച്മെന്റ്, ഹാൾടിക്കറ്റ് വിതരണം, റിസൾട്ട് മാനേജ്മെന്റ് എന്നിവ എളുപ്പവും പിഴവറ്റതുമാക്കാൻ നിർമ്മിച്ച സ്വതന്ത്ര വിദ്യാഭ്യാസ പ്ലാറ്റ്‌ഫോം.
              </p>
            </header>

            <section className="space-y-4 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              <h2 className="text-lg font-extrabold text-slate-900">1. ഞങ്ങളുടെ ലക്ഷ്യം (Our Mission)</h2>
              <p>
                ഒരു മദ്റസയിലെ വാർഷിക അല്ലെങ്കിൽ അർദ്ധവാർഷിക പരീക്ഷയ്ക്ക് മുൻപ് സദർ മുഅല്ലിമുമാരും ഉസ്താദുമാരും ദിവസങ്ങളോളം ചിലവഴിക്കുന്ന സീറ്റിംഗ് ലിസ്റ്റ് എഴുതലും, ഡെസ്ക് സ്റ്റിക്കറുകൾ തയ്യാറാക്കലും, ഹാൾടിക്കറ്റിൽ വിഷയങ്ങൾ എഴുതിച്ചേർക്കലും മിനിറ്റുകൾക്കുള്ളിൽ കൃത്യതയോടെ പൂർത്തിയാക്കാൻ സഹായിക്കുക എന്നതാണ് ഞങ്ങളുടെ ലക്ഷ്യം.
              </p>

              <h2 className="text-lg font-extrabold text-slate-900 pt-2">2. പ്രധാന വിദ്യാഭ്യാസ സേവനങ്ങൾ</h2>
              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                  <span><strong>സ്മാർട്ട് സിഗ്-സാഗ് സീറ്റിംഗ് പ്ലാനർ:</strong> Boy/Girl വേർതിരിവോടെയും ക്ലാസുകൾ ഇടകലർത്തിയും ബെഞ്ച് തലത്തിലുള്ള സീറ്റിംഗ് തയ്യാറാക്കൽ.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                  <span><strong>ഹാൾടിക്കറ്റുകളും ടൈംടേബിളും:</strong> സിലബസ് അടിസ്ഥാനത്തിലുള്ള വിഷയങ്ങളും പരീക്ഷാ തീയതികളും ഉൾപ്പെടുന്ന പ്രിന്റബിൾ A4 ഹാൾടിക്കറ്റുകൾ.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                  <span><strong>ഓൺലൈൻ റിസൾട്ട് മാനേജ്മെന്റ്:</strong> ബോർഡ് ഗ്രേഡിംഗ് നിയമങ്ങൾ അനുസരിച്ചുള്ള മാർക്ക് ലിസ്റ്റും രക്ഷിതാക്കൾക്കുള്ള സുരക്ഷിത റിസൾട്ട് പോർട്ടലും.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                  <span><strong>മദ്റസ സെൻട്രൽ ഹബ്:</strong> Excel / CSV ഇമ്പോർട്ടിലൂടെ വിദ്യാർത്ഥികളുടെയും അധ്യാപകരുടെയും ഡാറ്റാബേസ് ഏകോപനം.</span>
                </li>
              </ul>

              <h2 className="text-lg font-extrabold text-slate-900 pt-2">3. സ്വതന്ത്ര പ്ലാറ്റ്‌ഫോം അറിയിപ്പ് (Disclaimer)</h2>
              <p>
                Seat Manager മദ്റസ അധ്യാപകർക്കും മാനേജ്‌മെന്റുകൾക്കും പരീക്ഷാ ജോലികൾ എളുപ്പമാക്കുന്നതിനായി നിർമ്മിച്ച ഒരു സ്വതന്ത്ര സഹായ സോഫ്റ്റ്‌വെയറാണ്. ഇത് SKIMVB, SKJMCC, അല്ലെങ്കിൽ മറ്റേതെങ്കിലും ഔദ്യോഗിക വിദ്യാഭ്യാസ ബോർഡുകളുടെ ഔദ്യോഗിക വെബ്‌സൈറ്റല്ല. ബോർഡ് നൽകുന്ന ഔദ്യോഗിക സിലബസ് മാതൃകകളും ടൈംടേബിളുകളും ഉസ്താദുമാരുടെ സൗകര്യാർത്ഥം എഡിറ്റ് ചെയ്യാവുന്ന ടെംപ്ലേറ്റുകളായി മാത്രമാണ് ഇവിടെ നൽകിയിരിക്കുന്നത്.
              </p>
            </section>

            <div className="pt-4 border-t border-stone-200 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigatePage("guides")}
                className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition cursor-pointer inline-flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                <span>പരീക്ഷാ ഗൈഡുകൾ വായിക്കുക</span>
              </button>
              <button
                type="button"
                onClick={onOpenResultPortal}
                className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                റിസൾട്ട് പോർട്ടൽ തുറക്കുക
              </button>
            </div>
          </article>
        )}

        {/* VIEW 3: PRIVACY POLICY & ADSENSE COOKIES */}
        {activePage === "privacy" && (
          <article className="max-w-3xl mx-auto bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-8">
            <header className="space-y-2 border-b border-stone-200 pb-6">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span>Privacy Policy & Advertising Disclosure</span>
                <span aria-hidden="true">·</span>
                <span>Last Updated: November 2026</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">
                സ്വകാര്യതാ നയവും Google AdSense കുക്കി വിവരങ്ങളും
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Seat Manager വെബ്സൈറ്റ് സന്ദർശിക്കുന്ന ഉപയോക്താക്കളുടെയും മദ്റസകളുടെയും വിവരങ്ങളുടെ സുരക്ഷയും സ്വകാര്യതയും ഞങ്ങൾ അതീവ ഗൗരവത്തോടെയാണ് കാണുന്നത്.
              </p>
            </header>

            <section className="space-y-6 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-slate-900">1. ശേഖരിക്കുന്ന വിവരങ്ങളും ഉപയോഗവും (Information We Collect)</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                  <li>
                    <strong>സ്ഥാപന & അക്കൗണ്ട് വിവരങ്ങൾ:</strong> മദ്റസ അഡ്മിൻമാർ ഗൂഗിൾ വഴി ലോഗിൻ ചെയ്യുമ്പോൾ പേര്, ഇമെയിൽ വിലാസം എന്നിവ ക്ലൗഡ് ഡാറ്റാ സിങ്കിനായി മാത്രമായി ഉപയോഗിക്കുന്നു.
                  </li>
                  <li>
                    <strong>വിദ്യാർത്ഥി വിവരങ്ങൾ:</strong> വിദ്യാർത്ഥികളുടെ പേര്, ക്ലാസ്, അഡ്മിഷൻ നമ്പർ, പരീക്ഷാ മാർക്കുകൾ എന്നിവ അതത് മദ്റസ അധികൃതർ നൽകുന്ന മുറയ്ക്ക് മാത്രം സിസ്റ്റത്തിൽ സൂക്ഷിക്കുന്നു.
                  </li>
                  <li>
                    <strong>സെൻസിറ്റീവ് ഡാറ്റ സംരക്ഷണം:</strong> പൂർണ്ണ ആധാർ നമ്പറുകളോ വ്യക്തിഗത ബാങ്ക് വിവരങ്ങളോ ഈ വെബ്സൈറ്റ് ശേഖരിക്കുകയോ സൂക്ഷിക്കുകയോ ചെയ്യുന്നില്ല.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-slate-900">2. ലോക്കൽ സ്റ്റോറേജും ഓഫ്‌ലൈൻ പ്രവർത്തനവും (Local Storage & Offline Sync)</h2>
                <p>
                  ഉസ്താദുമാർക്ക് ഇന്റർനെറ്റ് തടസ്സമുള്ള സമയത്തും സീറ്റിംഗ് തയ്യാറാക്കാൻ സാധിക്കുന്നതിനായി താൽക്കാലിക ഡാറ്റ ബ്രൗസറിന്റെ സുരക്ഷിതമായ Local Storage-ൽ സൂക്ഷിക്കുന്നു. നിങ്ങളുടെ ഡാറ്റ മൂന്നാം കക്ഷികൾക്ക് വിൽക്കുകയോ പരസ്യ കമ്പനികൾക്ക് കൈമാറുകയോ ചെയ്യുന്നില്ല.
                </p>
              </div>

              <div className="space-y-2 bg-stone-50 border border-stone-200 rounded-xl p-5">
                <h2 className="text-lg font-extrabold text-slate-900">3. Google AdSense & Third-Party Cookies</h2>
                <p>
                  ഈ വെബ്സൈറ്റിലെ വിദ്യാഭ്യാസ ഗൈഡുകളിലും പൊതു പേജുകളിലും പരസ്യങ്ങൾ നൽകുന്നതിനായി Google ഉൾപ്പെടെയുള്ള മൂന്നാം കക്ഷി വെണ്ടർമാർ (Third-Party Vendors) കുക്കികൾ (Cookies) ഉപയോഗിച്ചേക്കാം.
                </p>
                <p>
                  Google-ന്റെ പരസ്യ കുക്കികൾ ഉപയോഗിക്കുന്നതിലൂടെ, ഉപയോക്താക്കൾ ഈ സൈറ്റിലും ഇന്റർനെറ്റിലെ മറ്റ് വെബ്സൈറ്റുകളിലും നടത്തിയ മുൻ സന്ദർശനങ്ങളുടെ അടിസ്ഥാനത്തിൽ പ്രസക്തമായ പരസ്യങ്ങൾ പ്രദർശിപ്പിക്കാൻ Google-നും പങ്കാളികൾക്കും സാധിക്കും.
                </p>
                <p>
                  ഉപയോക്താക്കൾക്ക് തങ്ങളുടെ താല്പര്യങ്ങൾക്കനുസരിച്ചുള്ള വ്യക്തിഗത പരസ്യങ്ങൾ (Personalized Advertising) ഒഴിവാക്കണമെങ്കിൽ{" "}
                  <a
                    href="https://www.google.com/settings/ads"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 font-bold underline"
                  >
                    Google Ads Settings
                  </a>{" "}
                  അല്ലെങ്കിൽ{" "}
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 font-bold underline"
                  >
                    www.aboutads.info
                  </a>{" "}
                  വഴി ക്രമീകരിക്കാവുന്നതാണ്.
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-slate-900">4. ഡാറ്റ നീക്കം ചെയ്യാനുള്ള അവകാശം (Data Deletion & Contact)</h2>
                <p>
                  നിങ്ങളുടെ മദ്റസയുമായി ബന്ധപ്പെട്ട ക്ലൗഡ് ഡാറ്റയോ അക്കൗണ്ടോ പൂർണ്ണമായി നീക്കം ചെയ്യാൻ ആഗ്രഹിക്കുന്നുവെങ്കിൽ{" "}
                  {supportEmail ? (
                    <>
                      <a href={`mailto:${supportEmail}`} className="text-emerald-700 font-bold underline">
                        {supportEmail}
                      </a>{" "}
                      എന്ന ഇമെയിൽ വിലാസത്തിലോ{" "}
                    </>
                  ) : null}
                  ബന്ധപ്പെടാവുന്ന പേജ് വഴിയോ ഞങ്ങളെ അറിയിക്കാവുന്നതാണ്.
                </p>
              </div>
            </section>
          </article>
        )}

        {/* VIEW 4: TERMS OF SERVICE */}
        {activePage === "terms" && (
          <article className="max-w-3xl mx-auto bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-8">
            <header className="space-y-2 border-b border-stone-200 pb-6">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span>Terms of Service</span>
                <span aria-hidden="true">·</span>
                <span>Seat Manager Platform</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">
                സേവന നിബന്ധനകളും വ്യവസ്ഥകളും (Terms of Use)
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Seat Manager പ്ലാറ്റ്‌ഫോമും വിദ്യാഭ്യാസ ഗൈഡുകളും ഉപയോഗിക്കുന്നതിലൂടെ നിങ്ങൾ താഴെ പറയുന്ന നിബന്ധനകൾ അംഗീകരിക്കുന്നു.
              </p>
            </header>

            <section className="space-y-5 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">1. സേവനത്തിന്റെ ഉപയോഗം (Acceptable Use)</h2>
                <p className="mt-1">
                  മദ്റസകളിലെ പരീക്ഷാ സീറ്റിംഗ്, ഹാൾടിക്കറ്റ്, അറ്റൻഡൻസ്, റിസൾട്ട് മാനേജ്മെന്റ് തുടങ്ങിയ നിയമപരമായ വിദ്യാഭ്യാസ ആവശ്യങ്ങൾക്ക് മാത്രമായി ഈ സോഫ്റ്റ്‌വെയർ ഉപയോഗിക്കേണ്ടതാണ്.
                </p>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-slate-900">2. വിവരങ്ങളുടെ കൃത്യത (Data Responsibility)</h2>
                <p className="mt-1">
                  സിസ്റ്റത്തിൽ നൽകുന്ന വിദ്യാർത്ഥികളുടെ പേരുകൾ, രജിസ്റ്റർ നമ്പറുകൾ, പരീക്ഷാ മാർക്കുകൾ, തീയതികൾ എന്നിവയുടെ കൃത്യത ഉറപ്പുവരുത്തേണ്ട ഉത്തരവാദിത്തം അതത് മദ്റസ അധികൃതർക്കാണ്. പ്രിന്റ് എടുക്കുന്നതിന് മുൻപ് പ്രിവ്യൂ പരിശോധിച്ച് ഉറപ്പുവരുത്തുക.
                </p>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-slate-900">3. സൗജന്യ സേവനവും അക്കൗണ്ട് സുരക്ഷയും (Free Service &amp; Security)</h2>
                <p className="mt-1">
                  നിലവിൽ ഈ പ്ലാറ്റ്‌ഫോമിലെ സീറ്റിംഗ്, ഹാൾടിക്കറ്റ്, റിസൾട്ട് മാനേജ്മെന്റ്, തർബിയ്യത്ത്, ഫീസ് കൗണ്ടർ, മീലാദ് ഫെസ്റ്റ്, PDF പ്രിന്റിംഗ് ഉൾപ്പെടെ എല്ലാ സൗകര്യങ്ങളും എല്ലാവർക്കും 100% സൗജന്യമായി നൽകുന്നു. അനധികൃതമായി മറ്റൊരാളുടെ സ്ഥാപന ഡാറ്റയിൽ പ്രവേശിക്കാൻ ശ്രമിക്കുന്നത് കർശനമായി നിരോധിച്ചിരിക്കുന്നു.
                </p>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-slate-900">4. പരസ്യ നയവും മൂന്നാം കക്ഷി ലിങ്കുകളും (Advertising & Links)</h2>
                <p className="mt-1">
                  സൗജന്യ വിദ്യാഭ്യാസ സേവനങ്ങളും ഗൈഡുകളും നിലനിർത്തുന്നതിനായി വെബ്സൈറ്റിലെ അനുയോജ്യമായ വിഭാഗങ്ങളിൽ Google AdSense അടക്കമുള്ള പരസ്യങ്ങൾ പ്രദർശിപ്പിക്കാറുണ്ട്. പരസ്യങ്ങളിൽ കൃത്രിമ ക്ലിക്കുകൾ നടത്തുന്നത് കർശനമായി നിരോധിച്ചിരിക്കുന്നു.
                </p>
              </div>
            </section>
          </article>
        )}

        {/* VIEW 5: CONTACT US */}
        {activePage === "contact" && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 space-y-5">
              <div>
                <p className="text-xs font-bold text-emerald-700">ബന്ധപ്പെടുക · Contact Support</p>
                <h1 className="text-2xl font-extrabold text-slate-900 mt-1 font-display">
                  സഹായത്തിനായി ബന്ധപ്പെടാം
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                  സോഫ്റ്റ്‌വെയർ ഉപയോഗവുമായി ബന്ധപ്പെട്ട സംശയങ്ങൾക്കോ, മദ്റസ രജിസ്ട്രേഷൻ സഹായങ്ങൾക്കോ, സ്വകാര്യതാ നയവുമായി ബന്ധപ്പെട്ട അന്വേഷണങ്ങൾക്കോ താഴെ കാണുന്ന മാർഗ്ഗങ്ങളിലൂടെ ബന്ധപ്പെടാം.
                </p>
              </div>

              <div className="space-y-4 pt-2 border-t border-stone-100 text-xs sm:text-sm">
                {supportEmail && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                    <div>
                      <div className="font-bold text-slate-900">ഇമെയിൽ സപ്പോർട്ട് (Email)</div>
                      <a
                        href={`mailto:${supportEmail}`}
                        className="text-emerald-700 font-semibold hover:underline"
                      >
                        {supportEmail}
                      </a>
                    </div>
                  </div>
                )}

                {displayPhone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                    <div>
                      <div className="font-bold text-slate-900">ഫോൺ &amp; വാട്സ്ആപ്പ് ഹെൽപ്പ്‌ലൈൻ</div>
                      <div className="font-mono text-slate-700 font-semibold tabular-nums">
                        +91 {displayPhone}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {systemConfig.supportHours || "രാവിലെ 9:00 മുതൽ രാത്രി 9:00 വരെ"}
                      </div>
                    </div>
                  </div>
                )}

                {formattedWa && (
                  <div className="pt-2">
                    <a
                      href={`https://wa.me/${formattedWa}?text=${encodeURIComponent(
                        "അസ്സലാമു അലൈക്കും, Seat Manager പ്ലാറ്റ്‌ഫോമിനെക്കുറിച്ച് അന്വേഷിക്കാൻ ആഗ്രഹിക്കുന്നു."
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition inline-flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp വഴി നേരിട്ട് ബന്ധപ്പെടുക</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">സന്ദേശം അയക്കുക (Send Inquiry)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  നിങ്ങളുടെ മദ്റസയുടെ പേരും സംശയങ്ങളും താഴെ നൽകാവുന്നതാണ്.
                </p>
              </div>

              {contactError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-semibold">
                  {contactError}
                </div>
              )}

              {contactSubmitted ? (
                <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 text-xs sm:text-sm text-emerald-950">
                  <div className="flex items-center gap-2 font-extrabold text-emerald-800">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>നിങ്ങളുടെ സന്ദേശം തയ്യാറാണ്!</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    വേഗത്തിലുള്ള മറുപടിക്കായി താഴെ കാണുന്ന ബട്ടൺ ക്ലിക്ക് ചെയ്ത് WhatsApp അല്ലെങ്കിൽ Email വഴി സന്ദേശം അയക്കാം.
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {formattedWa && (
                      <a
                        href={`https://wa.me/${formattedWa}?text=${encodeURIComponent(
                          `പേര്: ${contactName}\nമദ്റസ: ${contactMadrasa || "-"}\nഫോൺ/ഇമെയിൽ: ${contactEmailOrPhone}\nസന്ദേശം: ${contactMessage}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp-ൽ അയക്കുക</span>
                      </a>
                    )}
                    {supportEmail && (
                      <a
                        href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                          `Seat Manager Support: ${contactName}`
                        )}&body=${encodeURIComponent(
                          `Name: ${contactName}\nMadrasa: ${contactMadrasa}\nContact: ${contactEmailOrPhone}\n\n${contactMessage}`
                        )}`}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email അയക്കുക</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setContactSubmitted(false);
                        setContactName("");
                        setContactMadrasa("");
                        setContactEmailOrPhone("");
                        setContactMessage("");
                      }}
                      className="px-3 py-2 text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer"
                    >
                      പുതിയ സന്ദേശം
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        നിങ്ങളുടെ പേര് *
                      </label>
                      <input
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="ഉദാ: അബ്ദുൽ റഹ്മാൻ മുസ്ലിയാർ"
                        className="w-full border border-stone-300 rounded-xl p-2.5 text-slate-900 outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        മദ്റസയുടെ പേര് (ഓപ്ഷണൽ)
                      </label>
                      <input
                        type="text"
                        value={contactMadrasa}
                        onChange={(e) => setContactMadrasa(e.target.value)}
                        placeholder="മദ്റസയുടെ പേരും സ്ഥലവും"
                        className="w-full border border-stone-300 rounded-xl p-2.5 text-slate-900 outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      ഫോൺ നമ്പർ അല്ലെങ്കിൽ ഇമെയിൽ *
                    </label>
                    <input
                      type="text"
                      value={contactEmailOrPhone}
                      onChange={(e) => setContactEmailOrPhone(e.target.value)}
                      placeholder="ഉദാ: 9876543210 അല്ലെങ്കിൽ example@gmail.com"
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      സന്ദേശം / സംശയം *
                    </label>
                    <textarea
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="നിങ്ങളുടെ ആവശ്യമോ സംശയമോ ഇവിടെ എഴുതുക..."
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-slate-900 outline-none focus:border-emerald-600 resize-y"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-3 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>സന്ദേശം തയ്യാറാക്കുക</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-stone-200 bg-white py-8 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="font-bold text-slate-800">
            {systemConfig.appName || "Seat Manager"} · Educational Exam Administration Resource
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-slate-600">
            <a href="/" onClick={(e) => { e.preventDefault(); onBackToHome(); }} className="hover:text-emerald-700">Home</a>
            {navItems.map((item) => (
              <a
                key={item.slug}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.slug)}
                className="hover:text-emerald-700"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
