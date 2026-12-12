import React, { useState } from "react";
import { Shield, FileText, Lock, Mail, Phone, ExternalLink, X, CheckCircle2 } from "lucide-react";
import { getLocalSystemConfig } from "../systemConfig";

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "privacy" | "terms" | "adsense";
}

export default function PrivacyPolicyModal({
  isOpen,
  onClose,
  defaultTab = "privacy",
}: PrivacyPolicyModalProps) {
  const [activeTab, setActiveTab] = useState<"privacy" | "terms" | "adsense">(defaultTab);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-5 sm:p-6 relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center font-black shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-emerald-300 font-mono font-bold">
                Official Compliance & Legal Information
              </span>
              <h2 className="text-lg sm:text-xl font-display font-black text-white">
                സ്വകാര്യതാ നയം & സേവന നിബന്ധനകൾ (Privacy & Terms)
              </h2>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-4 pt-2 border-t border-white/10 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab("privacy")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeTab === "privacy"
                  ? "bg-emerald-500 text-white shadow-xs"
                  : "bg-white/10 text-slate-300 hover:text-white"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>സ്വകാര്യതാ നയം (Privacy Policy)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("adsense")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeTab === "adsense"
                  ? "bg-emerald-500 text-white shadow-xs"
                  : "bg-white/10 text-slate-300 hover:text-white"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>AdSense ഡിസ്‌ക്ലോഷർ (Cookies & Ads)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("terms")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeTab === "terms"
                  ? "bg-emerald-500 text-white shadow-xs"
                  : "bg-white/10 text-slate-300 hover:text-white"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>നിബന്ധനകൾ (Terms of Use)</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
          
          {/* TAB 1: PRIVACY POLICY */}
          {activeTab === "privacy" && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl">
                <h3 className="font-extrabold text-sm text-emerald-900 dark:text-emerald-200 mb-1">
                  വിദ്യാർത്ഥികളുടെയും മദ്റസകളുടെയും വിവര സുരക്ഷ (Data Privacy)
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  ഈ ആപ്ലിക്കേഷൻ മദ്റസകളിലെ പരീക്ഷാ നടത്തിപ്പ്, സീറ്റിംഗ് ക്രമീകരണം, മാർക്ക് രേഖപ്പെടുത്തൽ എന്നിവ എളുപ്പമാക്കുന്നതിനുള്ള സൗജന്യ വിദ്യാഭ്യാസ സേവന പ്ലാറ്റ്‌ഫോമാണ്.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white text-xs">
                  1. വിവര ശേഖരണവും ഉപയോഗവും (Information Collection):
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400">
                  <li>വിദ്യാർത്ഥികളുടെ പേര്, ക്ലാസ്സ്, അഡ്മിഷൻ നമ്പർ, പരീക്ഷാ മാർക്കുകൾ എന്നിവ മദ്റസ അധികൃതർ രേഖപ്പെടുത്തുന്ന മുറയ്ക്ക് മാത്രമാണ് സിസ്റ്റത്തിൽ സൂക്ഷിക്കുന്നത്.</li>
                  <li>പൂർണ്ണ ആധാർ നമ്പറുകൾ ഈ ആപ്പ് ശേഖരിക്കുകയോ സൂക്ഷിക്കുകയോ ചെയ്യുന്നില്ല (പരമാവധി അവസാന 4 അല്ലെങ്കിൽ 6 അക്കങ്ങൾ മാത്രം സുരക്ഷാ പിൻ ആയി ഉപയോഗിക്കുന്നു).</li>
                  <li>ഈ വിവരങ്ങൾ മറ്റ് വാണിജ്യ ആവശ്യങ്ങൾക്കോ മൂന്നാം കക്ഷികൾക്കോ കൈമാറുകയില്ല.</li>
                </ul>

                <h4 className="font-bold text-slate-900 dark:text-white text-xs pt-2">
                  2. ഡാറ്റാ സ്റ്റോറേജ് & ലോക്കൽ കാഷെ (Local Offline Storage):
                </h4>
                <p className="text-slate-600 dark:text-slate-400">
                  ഉസ്താദുമാർക്ക് ഇന്റർനെറ്റ് ഇല്ലാതെയും ഓഫ്‌ലൈനായി സുഗമമായി ജോലി ചെയ്യുന്നതിനായി വിവരങ്ങൾ ബ്രൗസറിന്റെ സുരക്ഷിതമായ ലോക്കൽ സ്റ്റോറേജിലും കാഷെയിലുമാണ് സൂക്ഷിക്കുന്നത്.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: ADSENSE & COOKIES COMPLIANCE (STRICT GOOGLE REQUIREMENT) */}
          {activeTab === "adsense" && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl">
                <h3 className="font-extrabold text-sm text-amber-900 dark:text-amber-200 mb-1">
                  Google AdSense & പരസ്യ നിബന്ധനകൾ (Advertising & Cookie Disclosure)
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Google AdSense പോളിസികൾ കർശനമായി പാലിച്ചുകൊണ്ടാണ് ഈ വെബ്സൈറ്റിൽ പരസ്യങ്ങൾ പ്രദർശിപ്പിക്കുന്നത്.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white text-xs">
                  1. Google AdSense & കുക്കികൾ (Third-Party Cookies):
                </h4>
                <p className="text-slate-600 dark:text-slate-400">
                  Google ഉൾപ്പെടെയുള്ള മൂന്നാം കക്ഷി പരസ്യ ദാതാക്കൾ (Third-party vendors) ഉപയോക്താക്കൾ മുൻപ് സന്ദർശിച്ച വെബ്‌സൈറ്റുകളുടെ അടിസ്ഥാനത്തിൽ പരസ്യങ്ങൾ നൽകാൻ കുക്കികൾ (Cookies) ഉപയോഗിക്കുന്നു.
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  Google-ന്റെ അഡ്വർടൈസിംഗ് കുക്കികൾ വഴി, ഞങ്ങളുടെ ആപ്പിലും ഇന്റർനെറ്റിലെ മറ്റ് സൈറ്റുകളിലുമുള്ള സന്ദർശനങ്ങളുടെ അടിസ്ഥാനത്തിൽ പ്രസക്തമായ പരസ്യങ്ങൾ ഉപയോക്താക്കൾക്ക് ലഭ്യമാക്കാൻ Google-നും പങ്കാളികൾക്കും സാധിക്കുന്നു.
                </p>

                <h4 className="font-bold text-slate-900 dark:text-white text-xs pt-2">
                  2. പരസ്യങ്ങൾ ഒഴിവാക്കലും വ്യക്തിഗത ക്രമീകരണങ്ങളും (Opting Out):
                </h4>
                <p className="text-slate-600 dark:text-slate-400">
                  ഉപയോക്താക്കൾക്ക് അവരുടെ താല്പര്യങ്ങൾക്കനുസരിച്ചുള്ള പേഴ്‌സണലൈസ്ഡ് പരസ്യങ്ങൾ ഒഴിവാക്കാൻ{" "}
                  <a
                    href="https://www.google.com/settings/ads"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-600 underline font-bold"
                  >
                    Google Ads Settings
                  </a>{" "}
                  സന്ദർശിക്കാവുന്നതാണ്.
                </p>

                <h4 className="font-bold text-slate-900 dark:text-white text-xs pt-2">
                  3. കൃത്രിമ ക്ലിക്കുകൾക്കെതിരെയുള്ള കർശന നിബന്ധന (No Invalid Clicks Policy):
                </h4>
                <p className="text-slate-600 dark:text-slate-400">
                  പരസ്യങ്ങളിൽ മനഃപൂർവ്വമോ കൃത്രിമമായോ ക്ലിക്ക് ചെയ്യാൻ ഉപയോക്താക്കളോട് ആവശ്യപ്പെടുകയോ പ്രേരിപ്പിക്കുകയോ ചെയ്യുന്നില്ല. യാതൊരു തെറ്റിദ്ധാരണയും ഉണ്ടാക്കാത്ത രീതിയിൽ വ്യക്തമായ "Sponsored" അല്ലെങ്കിൽ "Ad" ലേബലോടെ മാത്രമാണ് പരസ്യങ്ങൾ കാണിക്കുന്നത്.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: TERMS OF USE */}
          {activeTab === "terms" && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white mb-1">
                  സേവന നിബന്ധനകൾ (Terms of Service)
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  ഈ ആപ്ലിക്കേഷൻ ഉപയോഗിക്കുന്നതിലൂടെ നിങ്ങൾ താഴെ പറയുന്ന നിബന്ധനകൾ അംഗീകരിക്കുന്നു.
                </p>
              </div>

              <div className="space-y-2 text-slate-600 dark:text-slate-400">
                <p>1. മദ്റസകളിലെ പരീക്ഷാ പ്രവർത്തനങ്ങൾ കാര്യക്ഷമമാക്കുക എന്ന ലക്ഷ്യത്തോടെയാണ് ഈ സോഫ്റ്റ്‌വെയർ സൗജന്യമായി നൽകുന്നത്.</p>
                <p>2. കൃത്യമായ വിദ്യാർത്ഥി വിവരങ്ങളും മാർക്കുകളും നൽകേണ്ട ഉത്തരവാദിത്തം അതത് മദ്റസ അധികൃതർക്കാണ്.</p>
                <p>3. മദ്റസകൾക്ക് പരസ്യങ്ങൾ ഒഴിവാക്കാനായി നിശ്ചിത നിരക്കിലുള്ള പെയ്ഡ് പ്ലാനുകൾ (VIP / App Plans) തിരഞ്ഞെടുക്കാനുള്ള അവസരമുണ്ട്.</p>
              </div>
            </div>
          )}

          {/* Contact Support Footer */}
          {(() => {
            const sysCfg = getLocalSystemConfig();
            const supportEmail = (sysCfg.supportEmail || "").trim();
            const supportWa = (sysCfg.adminWhatsApp || sysCfg.adminPhone || "").trim();
            if (!supportEmail && !supportWa) return null;
            return (
              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-slate-500 text-[11px]">
                {supportEmail && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-emerald-600" />
                    <span>സപ്പോർട്ട് ഇമെയിൽ: <strong>{supportEmail}</strong></span>
                  </div>
                )}
                {supportWa && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-emerald-600" />
                    <span>വാട്സ്ആപ്പ്: <strong className="font-mono tabular-nums">{supportWa}</strong></span>
                  </div>
                )}
              </div>
            );
          })()}

        </div>

        {/* Modal Close Action Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-xs"
          >
            മനസ്സിലായി (Close)
          </button>
        </div>

      </div>
    </div>
  );
}
