import React, { useState, useEffect } from "react";
import { Printer, Sparkles, ExternalLink, ShieldCheck, ArrowRight, X } from "lucide-react";
import AdBannerSlot from "./AdBannerSlot";

interface PrintSponsorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedToPrint: () => void;
  onOpenUpgradeModal: () => void;
  madrasaName: string;
  adminWhatsApp: string;
}

export default function PrintSponsorModal({
  isOpen,
  onClose,
  onProceedToPrint,
  onOpenUpgradeModal,
  madrasaName,
  adminWhatsApp,
}: PrintSponsorModalProps) {
  const [countdown, setCountdown] = useState(3);
  const [canSkip, setCanSkip] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(3);
      setCanSkip(false);
      return;
    }

    setCountdown(3);
    setCanSkip(false);

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setCanSkip(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        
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
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  സൗജന്യ പതിപ്പ്
                </span>
              </div>
              <h2 className="text-lg font-display font-bold text-slate-900 mt-0.5">
                പ്രിന്റ് പ്രിവ്യൂ തയ്യാറാകുന്നു...
              </h2>
            </div>
          </div>

          <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
            {madrasaName || "മദ്റസ"} • ഈ സൗജന്യ സേവനം നിലനിർത്താൻ സ്പോൺസർമാരെ സഹായിക്കുക.
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-2xl text-xs flex items-center justify-between gap-3">
            <span>പരസ്യരഹിത പ്രിന്റുകൾക്കും PDF-നും **VIP Plan** ആക്ടിവേറ്റ് ചെയ്യാം.</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpgradeModal();
              }}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-xs shrink-0 cursor-pointer"
            >
              VIP ആക്കുക
            </button>
          </div>

          {/* Active Ad Slot */}
          <div className="py-2">
            <AdBannerSlot placement="print_interstitial" adminWhatsApp={adminWhatsApp} />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToPrint();
              }}
              disabled={!canSkip}
              className={`w-full min-h-[48px] px-6 py-3 rounded-2xl font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                canSkip
                  ? "bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
              }`}
            >
              <Printer className="w-5 h-5" />
              <span>
                {canSkip ? "ഇപ്പോൾ പ്രിന്റ് ചെയ്യുക (Print Now) →" : `കാത്തിരിക്കൂ (${countdown}s)...`}
              </span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-2xs text-slate-500">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>സുരക്ഷിത പ്രിന്റിംഗ്</span>
          </span>
          <span>സപ്പോർട്ട്: <strong>{adminWhatsApp}</strong></span>
        </div>

      </div>
    </div>
  );
}
