import React, { useState, useEffect } from "react";
import { Download, Smartphone, Monitor, CheckCircle2, X, Share, PlusSquare, ShieldCheck, Zap, WifiOff, Sparkles } from "lucide-react";
import { Language } from "../translations";

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onNativeInstall?: () => void;
  canNativeInstall: boolean;
  isInstalled: boolean;
}

export default function InstallAppModal({
  isOpen,
  onClose,
  lang,
  onNativeInstall,
  canNativeInstall,
  isInstalled
}: InstallAppModalProps) {
  const [deviceType, setDeviceType] = useState<"android" | "ios" | "desktop">("android");

  useEffect(() => {
    const userAgent = navigator.userAgent || navigator.vendor;
    if (/iPad|iPhone|iPod/.test(userAgent)) {
      setDeviceType("ios");
    } else if (/android/i.test(userAgent)) {
      setDeviceType("android");
    } else {
      setDeviceType("desktop");
    }
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150 no-print overflow-y-auto">
      <div 
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden text-slate-800 my-auto animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 p-5 text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-300 shadow-inner">
              <Download className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 text-[10px] font-black uppercase tracking-wider mb-0.5">
                ⚡ Progressive Web App (PWA)
              </div>
              <h2 className="text-lg font-black leading-tight">
                {lang === "ml" ? "മദ്റസ ആപ്പ് ഫോണിൽ ഇൻസ്റ്റാൾ ചെയ്യാം" : "Install Madrasa App on Phone & PC"}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-4 text-xs">
          {isInstalled ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <h3 className="font-black text-sm">
                {lang === "ml" ? "ആപ്പ് ഇതിനകം ഇൻസ്റ്റാൾ ചെയ്തിട്ടുണ്ട്!" : "Application is already installed!"}
              </h3>
              <p className="text-slate-600">
                {lang === "ml"
                  ? "നിങ്ങളുടെ ഹോം സ്ക്രീനിൽ നിന്നോ ആപ്പ് ലിസ്റ്റിൽ നിന്നോ നേരിട്ട് തുറക്കാവുന്നതാണ്."
                  : "You can launch it directly from your home screen or application menu."}
              </p>
            </div>
          ) : (
            <>
              {/* PWA Benefits Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-emerald-900 text-xs">
                    <Zap className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{lang === "ml" ? "ഫുൾ-സ്ക്രീൻ വേഗത" : "Full-Screen Speed"}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {lang === "ml" ? "ബ്രൗസർ ബാറുകളില്ലാതെ തടസ്സമില്ലാത്ത ഉപയോഗം." : "No browser address bar distractions."}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-teal-50/70 border border-teal-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-teal-900 text-xs">
                    <WifiOff className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{lang === "ml" ? "ഓഫ്‌ലൈൻ പിന്തുണ" : "Offline Ready"}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {lang === "ml" ? "നെറ്റ് കുറവായാലും ഹാൾ & കുട്ടികൾ സേഫ്." : "Access students & halls reliably."}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-purple-900 text-xs">
                    <Smartphone className="w-4 h-4 text-purple-600 shrink-0" />
                    <span>{lang === "ml" ? "1-ടാപ്പ് ഹോം സ്ക്രീൻ" : "Home Screen Icon"}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {lang === "ml" ? "പ്ലേ സ്റ്റോർ ആപ്പ് പോലെ ഐക്കൺ വഴി തുറക്കാം." : "Launch instantly from home screen."}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-amber-900 text-xs">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{lang === "ml" ? "ഓട്ടോ അപ്ഡേറ്റ്" : "Auto Updates"}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {lang === "ml" ? "പുതിയ ഫീച്ചറുകൾ തനിയെ അപ്ഡേറ്റ് ആകും." : "Seamless background updates."}
                  </p>
                </div>
              </div>

              {/* Native Quick Install Button if supported */}
              {canNativeInstall && onNativeInstall && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onNativeInstall();
                      onClose();
                    }}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm rounded-2xl shadow-lg shadow-emerald-900/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 border border-emerald-400/30"
                  >
                    <Download className="w-5 h-5 animate-bounce" />
                    <span>{lang === "ml" ? "ഇപ്പോൾ ഇൻസ്റ്റാൾ ചെയ്യുക (Install App Now)" : "Install App Now"}</span>
                  </button>
                </div>
              )}

              {/* Device Selector Tabs */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl mt-2">
                <button
                  type="button"
                  onClick={() => setDeviceType("android")}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                    deviceType === "android" ? "bg-white text-emerald-900 shadow-2xs" : "text-slate-600"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Android</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceType("ios")}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                    deviceType === "ios" ? "bg-white text-emerald-900 shadow-2xs" : "text-slate-600"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>iPhone / iPad</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceType("desktop")}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                    deviceType === "desktop" ? "bg-white text-emerald-900 shadow-2xs" : "text-slate-600"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Computer / PC</span>
                </button>
              </div>

              {/* Manual Steps Guide */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2 text-slate-700 leading-relaxed">
                {deviceType === "android" && (
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900">
                      {lang === "ml" ? "ആൻഡ്രോയിഡ് ഫോണിൽ ചേർക്കാൻ:" : "Steps for Android Chrome:"}
                    </p>
                    <p>1. {lang === "ml" ? "ബ്രൗസറിന്റെ മുകളിലെ 3 ഡോട്ടുകളിൽ (⋮) ക്ലിക്ക് ചെയ്യുക." : "Tap the 3 dots (⋮) menu in Chrome."}</p>
                    <p>2. <strong>"Install app"</strong> അല്ലെങ്കിൽ <strong>"Add to Home screen"</strong> തിരഞ്ഞെടുക്കുക.</p>
                  </div>
                )}

                {deviceType === "ios" && (
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Share className="w-3.5 h-3.5 text-blue-600" />
                      {lang === "ml" ? "ഐഫോൺ സഫാരിയിൽ ചേർക്കാൻ:" : "Steps for iOS Safari:"}
                    </p>
                    <p>1. {lang === "ml" ? "താഴെയുള്ള Share ബട്ടണിൽ ക്ലിക്ക് ചെയ്യുക." : "Tap the Share button at the bottom of Safari."}</p>
                    <p>2. താഴേക്ക് സ്ക്രോൾ ചെയ്ത് <strong>"Add to Home Screen"</strong> അമർത്തുക.</p>
                  </div>
                )}

                {deviceType === "desktop" && (
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900">
                      {lang === "ml" ? "കമ്പ്യൂട്ടറിൽ (Chrome / Edge):" : "Steps for PC / Mac:"}
                    </p>
                    <p>1. {lang === "ml" ? "അഡ്രസ്സ് ബാറിന്റെ വലതുവശത്തുള്ള Install ഐക്കണിൽ ക്ലിക്ക് ചെയ്യുക." : "Click the Install icon in the browser address bar."}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-medium">
            {lang === "ml" ? "എപ്പോൾ വേണമെങ്കിലും Settings-ൽ നിന്ന് ചെയ്യാം" : "Available anytime in Settings"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition cursor-pointer shadow-md"
          >
            {lang === "ml" ? "ശരി, മനസ്സിലായി (Got It)" : "Got It"}
          </button>
        </div>
      </div>
    </div>
  );
}
