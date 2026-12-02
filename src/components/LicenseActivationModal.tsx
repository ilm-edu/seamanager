import React, { useState } from "react";
import { 
  ShieldCheck, 
  Lock, 
  CheckCircle2, 
  AlertCircle,
  ArrowRight,
  X,
  RefreshCw,
  Building2,
  Sparkles,
  Crown
} from "lucide-react";
import { MadrasaLicense } from "../types";
import { requestLicenseActivation } from "../authService";

interface LicenseActivationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  madrasaName: string;
  madrasaRegNo: string;
  madrasaPlace: string;
  madrasaPhone?: string;
  totalStudents: number;
  totalHalls: number;
  currentLicense?: MadrasaLicense | null;
  adminWhatsApp: string;
  onRefreshLicense: () => Promise<boolean>;
  lang?: "en" | "ml";
}

export const LicenseActivationModal: React.FC<LicenseActivationModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  madrasaName,
  madrasaRegNo,
  madrasaPlace,
  madrasaPhone = "",
  totalStudents,
  totalHalls,
  currentLicense,
  adminWhatsApp,
  onRefreshLicense,
  lang = "ml",
}) => {
  const [selectedApp, setSelectedApp] = useState<"seating" | "result" | "tarbiyah" | "vip">("vip");
  const [selectedDuration, setSelectedDuration] = useState<3 | 12>(12);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [livePlans, setLivePlans] = useState({
    seating_3m: 99,
    seating_1y: 199,
    result_3m: 99,
    result_1y: 199,
    tarbiyah_3m: 99,
    tarbiyah_1y: 199,
    vip_1y: 399
  });

  React.useEffect(() => {
    if (!isOpen) return;
    fetch("/api/ads/public")
      .then(r => r.json())
      .then(data => {
        if (data?.success && data?.config?.pricingPlans) {
          setLivePlans(prev => ({ ...prev, ...data.config.pricingPlans }));
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  // Calculate pricing based on live SuperAdmin pricingPlans
  const getPrice = () => {
    if (selectedApp === "vip") return Number(livePlans.vip_1y ?? 399);
    if (selectedApp === "seating") return selectedDuration === 3 ? Number(livePlans.seating_3m ?? 99) : Number(livePlans.seating_1y ?? 199);
    if (selectedApp === "result") return selectedDuration === 3 ? Number(livePlans.result_3m ?? 99) : Number(livePlans.result_1y ?? 199);
    return selectedDuration === 3 ? Number(livePlans.tarbiyah_3m ?? 99) : Number(livePlans.tarbiyah_1y ?? 199);
  };

  const getAppNameMl = () => {
    switch (selectedApp) {
      case "seating": return "സീറ്റ് & ഹാൾടിക്റ്റ് മാേഡ്യൂൾ";
      case "result": return "റിസൾട്ട് മാനേജ്മെന്റ് മാേഡ്യൂൾ";
      case "tarbiyah": return "തർബിയ്യത്ത് മാേഡ്യൂൾ";
      case "vip": return "VIP All-Apps (എല്ലാ ആപ്പുകളും പരസ്യരഹിതം)";
    }
  };

  const handleOpenWhatsAppChat = () => {
    const cleanNumber = adminWhatsApp.replace(/\D/g, "");
    const targetPhone = cleanNumber.startsWith("91") ? cleanNumber : `91${cleanNumber}`;
    
    const price = getPrice();
    const durationText = selectedDuration === 3 ? "3 മാസത്തേക്ക് (Quarterly)" : "1 വർഷത്തേക്ക് (Annual)";
    const appName = getAppNameMl();

    const message = [
      "അസ്സലാമു അലൈകും,",
      `ഞങ്ങളുടെ മദ്റസയ്ക്കായി *${appName}* (${durationText}) ആക്ടിവേറ്റ് ചെയ്യാൻ ആഗ്രഹിക്കുന്നു. (തുക: ₹${price})`,
      "",
      `🏛️ മദ്റസ: ${madrasaName || "—"}`,
      `🔢 രജി. നമ്പർ: ${madrasaRegNo || "—"}`,
      `📍 സ്ഥലം: ${madrasaPlace || "—"}`,
      `📱 ഫോൺ: ${madrasaPhone || "—"}`,
      `👥 ആകെ കുട്ടികൾ: ${totalStudents}`,
      "",
      "(പേയ്മെന്റ് സ്ക്രീൻഷോട്ട് താഴെ അയക്കുന്നു. ദയവായി ലൈസൻസ് ആക്ടിവേറ്റ് ചെയ്തു തരിക.)"
    ].join("\n");

    const whatsappUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`;
    const a = document.createElement("a");
    a.href = whatsappUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCheckStatus = async () => {
    setIsVerifying(true);
    setErrorMessage(null);
    try {
      const isPaid = await onRefreshLicense();
      if (isPaid) {
        setSuccessMessage(lang === "ml" ? "✅ നിങ്ങളുടെ അക്കൗണ്ട് അക്കൗണ്ട്സ് ടീം ആക്ടിവേറ്റ് ചെയ്തിരിക്കുന്നു!" : "✅ Your license has been activated by the Accounts team!");
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setErrorMessage(lang === "ml" ? "ഇതുവരെ ആക്ടിവേറ്റ് ചെയ്തിട്ടില്ല. വാട്സ്ആപ്പിൽ സ്ക്രീൻഷോട്ട് അയച്ച ശേഷം വീണ്ടും ശ്രമിക്കുക." : "Payment not yet activated. Please message on WhatsApp.");
      }
    } catch {
      setErrorMessage("Could not refresh status.");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header Banner */}
        <div className="bg-white border-b border-slate-200 text-slate-900 p-5 sm:p-6 relative">
          <button 
            type="button" 
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-3 pr-10">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <span className="inline-block text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                {lang === "ml" ? "പ്രീമിയം പ്ലാൻ" : "Ad-Free Premium Plan"}
              </span>
              <h2 className="text-lg font-display font-bold text-slate-900 mt-0.5">
                {lang === "ml" ? "പരസ്യരഹിത VIP അനുഭവം & പ്രിന്റിംഗ്" : "Unlock Ad-Free Experience & Printing"}
              </h2>
            </div>
          </div>

          <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
            {lang === "ml" 
              ? "ആപ്പുകൾ പൂർണ്ണമായും പരസ്യരഹിതമായി (Ad-Free) ഉപയോഗിക്കാനും പരിധിയില്ലാതെ പ്രിന്റ് ചെയ്യാനും 3 മാസ അല്ലെങ്കിൽ 1 വർഷ പ്ലാൻ തിരഞ്ഞെടുക്കുക."
              : "Choose an App-Wise or VIP All-Apps plan to enjoy an ad-free experience and unlimited printing."}
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          
          {/* Madrasa Summary Card */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl flex items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-display font-extrabold text-slate-900 dark:text-white text-sm">
                <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{madrasaName || "Madrasa Not Named"}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-mono text-[11px] flex-wrap">
                <span>Reg: {madrasaRegNo || "—"}</span>
                <span>•</span>
                <span>{madrasaPlace || "Kerala"}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="text-center bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] uppercase text-slate-400 block">കുട്ടികൾ</span>
                <strong className="text-xs font-black text-slate-800 dark:text-slate-200 font-mono">{totalStudents}</strong>
              </div>
              <div className="text-center bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] uppercase text-slate-400 block">ഹാളുകൾ</span>
                <strong className="text-xs font-black text-slate-800 dark:text-slate-200 font-mono">{totalHalls}</strong>
              </div>
            </div>
          </div>

          {/* Plan Selection Tabs */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              {lang === "ml" ? "മാേഡ്യൂൾ / പ്ലാൻ തിരഞ്ഞെടുക്കുക:" : "Select Module / Plan:"}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "vip", label: "🌟 VIP All-Apps", desc: "എല്ലാ ആപ്പുകളും (Ad-Free)" },
                { id: "seating", label: "🪑 Exam Seating", desc: "സീറ്റിംഗ് & ഹാൾടിക്റ്റ്" },
                { id: "result", label: "📊 Result Manager", desc: "റിസൾട്ട് & മാർക്ക്‌ലിസ്റ്റ്" },
                { id: "tarbiyah", label: "🌱 Tarbiyah", desc: "തർബിയ്യത്ത് മൂല്യനിർണ്ണയം" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedApp(item.id as any)}
                  className={`p-3 rounded-2xl text-left border transition cursor-pointer flex flex-col justify-between ${
                    selectedApp === item.id
                      ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-950 dark:text-emerald-200 shadow-xs"
                      : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <span className="font-extrabold text-xs">{item.label}</span>
                  <span className="text-[10px] opacity-75">{item.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Duration Selection (3 Months vs 1 Year) */}
          {selectedApp !== "vip" && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {lang === "ml" ? "കാലാവധി (Duration):" : "Duration:"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDuration(3)}
                  className={`p-2.5 rounded-xl text-center border font-bold text-xs transition cursor-pointer ${
                    selectedDuration === 3
                      ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  3 മാസം (₹{selectedApp === "seating" ? livePlans.seating_3m : selectedApp === "result" ? livePlans.result_3m : livePlans.tarbiyah_3m})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDuration(12)}
                  className={`p-2.5 rounded-xl text-center border font-bold text-xs transition cursor-pointer ${
                    selectedDuration === 12
                      ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  1 വർഷം (₹{selectedApp === "seating" ? livePlans.seating_1y : selectedApp === "result" ? livePlans.result_1y : livePlans.tarbiyah_1y})
                </button>
              </div>
            </div>
          )}

          {/* Pricing Summary Box */}
          <div className="p-4 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center justify-between">
            <div>
              തെരഞ്ഞെടുത്ത പ്ലാൻ: <strong className="text-emerald-900 dark:text-emerald-200">{getAppNameMl()}</strong>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {selectedApp === "vip" ? "1 വർഷം പൂർണ്ണ പരസ്യരഹിത ആക്സസ്" : selectedDuration === 3 ? "3 മാസത്തെ ലൈസൻസ്" : "1 വർഷത്തെ ലൈസൻസ്"}
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">ആകെ തുക</span>
              <span className="text-xl font-black text-emerald-800 dark:text-emerald-300 font-mono">₹{getPrice()}</span>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-center gap-2 font-bold animate-bounce">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Primary Action: WhatsApp Activation */}
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleOpenWhatsAppChat}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 active:scale-[0.99] text-white font-display font-black text-sm sm:text-base flex items-center justify-between shadow-lg shadow-emerald-700/25 transition cursor-pointer group"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <span className="text-xl">💬</span>
                </div>
                <div>
                  <span className="block leading-tight">വാട്സ്ആപ്പ് വഴി ആക്ടിവേറ്റ് ചെയ്യുക</span>
                  <span className="text-xs font-normal text-emerald-100 font-sans block mt-0.5">
                    UPI പേയ്മെന്റ് അയച്ച് ഉസ്താദിന് സ്ക്രീൻഷോട്ട് നൽകുക
                  </span>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition text-emerald-200 shrink-0" />
            </button>
          </div>

          {/* Secondary Options */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={isVerifying}
              className="w-full py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? "animate-spin" : ""}`} />
              <span>പണമടച്ച ശേഷം സ്റ്റാറ്റസ് പരിശോധിക്കുക (Check Status)</span>
            </button>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-2xs text-slate-500">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>സുരക്ഷിത ആക്ടിവേഷൻ</span>
          </span>
          <span>സപ്പോർട്ട്: <strong>{adminWhatsApp}</strong></span>
        </div>

      </div>
    </div>
  );
};
