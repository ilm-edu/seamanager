import React, { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import { BrowserMultiFormatReader } from "@zxing/library";
import {
  User, 
  LogOut, 
  ShieldCheck, 
  CheckCircle2,
  AlertCircle,
  Calendar,
  Key,
  Settings,
  ExternalLink,
  ArrowRight,
  X
} from "lucide-react";
import { 
  SaaSInstitutionProfile, 
  AppUserSession, 
  loginWithGoogle,
  loginWithDirectEmailOrPhone,
  logoutUser,
  isSuperAdminEmail
} from "../authService";
import { Language } from "../translations";
import { InlineLoginSpinner } from "./PortalLoadingSkeleton";

export type { SaaSInstitutionProfile };

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUserSession | null;
  currentInstitution: SaaSInstitutionProfile | null;
  onAuthSuccess: (user: AppUserSession, profile: SaaSInstitutionProfile) => void;
  lang: Language;
  saveDataPrompt?: boolean;
  isSuperAdmin?: boolean;
  onOpenSuperAdminTab?: (tab: "madrasas" | "timetables" | "system_settings") => void;
  onOpenQuickLicenseModal?: () => void;
}

export default function AuthModal({
  isOpen,
  onClose,
  currentUser,
  currentInstitution,
  onAuthSuccess,
  lang,
  saveDataPrompt = false,
  isSuperAdmin = false,
  onOpenSuperAdminTab,
  onOpenQuickLicenseModal
}: AuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPopupBlocked, setIsPopupBlocked] = useState(false);

  const [showQRBox, setShowQRBox] = useState(false);
  const [qrCodeStr, setQrCodeStr] = useState<string>("");
  const [shortCodeStr, setShortCodeStr] = useState<string>("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const pollTimerRef = useRef<any>(null);

  // Authorize Desktop States (from phone)
  const [showLinkComputerInput, setShowLinkComputerInput] = useState(false);
  const [linkQrInput, setLinkQrInput] = useState("");
  const [isAuthorizingDesktop, setIsAuthorizingDesktop] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<BrowserMultiFormatReader | null>(null);

  // Preview Iframe & Direct Login Fallbacks
  const [showFallbackEmailInput, setShowFallbackEmailInput] = useState(false);
  const [fallbackEmailVal, setFallbackEmailVal] = useState("");
  const [showDirectInput, setShowDirectInput] = useState(false);
  const [directInputVal, setDirectInputVal] = useState("");

  const startScanning = async () => {
    setShowScanner(true);
    setErrorMsg(null);
    scannerRef.current = new BrowserMultiFormatReader();
    try {
      await scannerRef.current.decodeFromVideoDevice(null, videoRef.current!, (result) => {
        if (result) {
          setLinkQrInput(result.getText());
          stopScanning();
        }
      });
    } catch (e: any) {
      console.warn("Scan error:", e);
      setShowScanner(false);
      setErrorMsg(
        e?.name === "NotAllowedError" || e?.name === "NotFoundError"
          ? (lang === "ml"
              ? "ക്യാമറ അനുമതി നിഷേധിച്ചു. ദയവായി ബ്രൗസർ സെറ്റിംഗ്സിൽ ക്യാമറ അനുമതി നൽകുക അല്ലെങ്കിൽ സ്ക്രീനിലുള്ള കോഡ് ഉപയോഗിക്കുക."
              : "Camera permission was denied. Please allow camera access in browser settings or use the code on screen.")
          : (lang === "ml" ? "ക്യാമറ പ്രവർത്തിപ്പിക്കുന്നതിൽ തടസ്സം." : "Could not initialize camera.")
      );
    }
  };

  const stopScanning = () => {
    if (scannerRef.current) {
      scannerRef.current.reset();
      scannerRef.current = null;
    }
    setShowScanner(false);
  };

  const handleAuthorizeDesktop = async () => {
    if (!linkQrInput.trim() || !currentUser) return;
    setIsAuthorizingDesktop(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/qr-authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: linkQrInput.trim(),
          session: currentUser,
          profile: currentInstitution
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(lang === "ml" ? "✅ ലാപ്‌ടോപ്പിലേക്ക് വിജയകരമായി ലോഗിൻ അനുമതി നൽകി!" : "✅ Successfully authorized computer login!");
        setLinkQrInput("");
        setShowLinkComputerInput(false);
      } else {
        setErrorMsg(data.error || "Failed to authorize computer login");
      }
    } catch (e: any) {
      setErrorMsg(e.message || "Authorization error");
    } finally {
      setIsAuthorizingDesktop(false);
    }
  };

  const initQrSession = async () => {
    try {
      const res = await fetch("/api/auth/qr-session", { method: "POST" });
      const data = await res.json();
      if (data.success && data.code) {
        setQrCodeStr(data.code);
        setShortCodeStr(data.shortCode);
        const url = await QRCode.toDataURL(data.code, {
          width: 250,
          margin: 1.5,
          color: { dark: "#064e3b", light: "#ffffff" }
        });
        setQrDataUrl(url);
      }
    } catch (e) {
      console.warn("QR init error:", e);
    }
  };

  useEffect(() => {
    if (isOpen && !currentUser && showQRBox) {
      initQrSession();
    }
  }, [isOpen, currentUser, showQRBox]);

  // Poll for QR login authorization from computer
  useEffect(() => {
    if (!isOpen || currentUser || !qrCodeStr || !showQRBox) {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      return;
    }

    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/auth/qr-status/${qrCodeStr}`);
        const data = await res.json();
        if (data.success && data.status === "authorized" && data.sessionData) {
          clearInterval(pollTimerRef.current);
          const { session, profile } = data.sessionData;
          localStorage.setItem("melad_saas_user_session", JSON.stringify(session));
          localStorage.setItem("melad_saas_institution_profile", JSON.stringify(profile));
          onAuthSuccess(session, profile);
          setSuccessMsg(lang === "ml" ? "🎉 മൊബൈലിൽ നിന്ന് QR കോഡ് വഴി വിജയകരമായി ലോഗിൻ ചെയ്തു!" : "🎉 Successfully logged in via QR Code!");
          setTimeout(() => onClose(), 600);
        } else if (data.status === "expired") {
          clearInterval(pollTimerRef.current);
          initQrSession();
        }
      } catch (e) {}
    }, 2000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [isOpen, currentUser, qrCodeStr, showQRBox, lang, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async (method: "popup" | "redirect" = "popup") => {
    setLoading(true);
    setErrorMsg(null);
    setIsPopupBlocked(false);
    try {
      const result = await loginWithGoogle(method);
      if (result && result.session && result.profile) {
        onAuthSuccess(result.session, result.profile);
        setSuccessMsg(
          result.profile.role === "superadmin"
            ? (lang === "ml" ? "👑 സൂപ്പർ അഡ്മിൻ ഗൂഗിൾ അക്കൗണ്ട് വിജയകരമായി ലോഗിൻ ചെയ്തു!" : "👑 SuperAdmin Google Account Verified & Logged in!")
            : (lang === "ml" ? "ഗൂഗിൾ അക്കൗണ്ട് വഴി വിജയകരമായി ലോഗിൻ ചെയ്തു!" : "Logged in with Google successfully!")
        );
        setTimeout(() => onClose(), 500);
      }
    } catch (err: any) {
      const code = err?.code || "";
      const msg = err?.message || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setErrorMsg(
          lang === "ml"
            ? "ഗൂഗിൾ ലോഗിൻ വിൻഡോ പൂർത്തിയാകുന്നതിന് മുമ്പ് അടച്ചു. വീണ്ടും ശ്രമിക്കുക."
            : "Sign-in window was closed before completing. Please try again."
        );
      } else if (msg === "POPUP_BLOCKED" || code === "auth/popup-blocked") {
        setIsPopupBlocked(true);
        setErrorMsg(
          lang === "ml"
            ? "ഗൂഗിൾ ലോഗിൻ പോപ്പപ്പ് ബ്രൗസർ തടഞ്ഞു (Popup Blocked). താഴെ കാണുന്ന ബട്ടൺ വഴി ലോഗിൻ ചെയ്യാൻ ശ്രമിക്കുക."
            : "Google login popup was blocked. Please click 'Try Alternative Login' below."
        );
      } else if (code === "auth/network-request-failed") {
        setErrorMsg(
          lang === "ml"
            ? "ഇന്റർനെറ്റ് കണക്ഷനിൽ തടസ്സം നേരിട്ടു. കണക്ഷൻ പരിശോധിക്കുക."
            : "Network error. Please check your internet connection and try again."
        );
      } else if (code === "auth/operation-not-supported-in-this-environment") {
        setErrorMsg(
          lang === "ml"
            ? "ഈ ബ്രൗസർ എൻവയോൺമെന്റിൽ ലോഗിൻ തടസ്സപ്പെട്ടു. ദയവായി താഴെയുള്ള ക്വിക്ക് QR ലോഗിൻ ഉപയോഗിക്കുക."
            : "Redirect login is not supported in this frame. Please use Quick QR Login below."
        );
      } else {
        console.error("Google login error:", err);
        setErrorMsg(err?.message || (lang === "ml" ? "ഗൂഗിൾ ലോഗിൻ ചെയ്യുന്നതിൽ തടസ്സം നേരിട്ടു." : "Google Sign-In failed. Please try again."));
      }
      setLoading(false);
    }
  };

  const handleDirectSignIn = async () => {
    if (!directInputVal.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const draftProfile = {
        name: localStorage.getItem("madrasa_name") || "",
        regNo: localStorage.getItem("madrasa_reg_no") || "",
        place: localStorage.getItem("madrasa_place") || "",
        phone: localStorage.getItem("madrasa_whatsapp") || ""
      };
      const { session, profile } = await loginWithDirectEmailOrPhone(directInputVal, undefined, draftProfile);
      onAuthSuccess(session, profile);
      setSuccessMsg(
        profile.role === "superadmin"
          ? (lang === "ml" ? "👑 സൂപ്പർ അഡ്മിൻ അക്കൗണ്ട് വിജയകരമായി ലോഗിൻ ചെയ്തു!" : "👑 SuperAdmin Account Verified & Logged in!")
          : (lang === "ml" ? "അക്കൗണ്ട് വഴി വിജയകരമായി ലോഗിൻ ചെയ്തു!" : "Logged in successfully!")
      );
      setTimeout(() => {
        onClose();
      }, 500);
    } catch (err: any) {
      console.error("Direct sign-in error:", err);
      setErrorMsg(err.message || (lang === "ml" ? "ലോഗിൻ ചെയ്യുന്നതിൽ തടസ്സം നേരിട്ടു." : "Sign-In failed."));
    } finally {
      setLoading(false);
    }
  };
  const handleSignOut = async () => {
    await logoutUser();
    window.location.reload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#F8FAFC] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden text-slate-900"
      >
        {/* Sticky Clean Enterprise Light Sheet Header */}
        <div className="bg-white border-b border-slate-200 px-5 pt-2.5 sm:pt-5 pb-4 shrink-0">
          <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="inline-block text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                  {saveDataPrompt
                    ? (lang === "ml" ? "ഡാറ്റ സുരക്ഷിതമാക്കാം" : "Save Your Data")
                    : (lang === "ml" ? "യൂസർ അക്കൗണ്ട്" : "User Account")}
                </span>
                <h2 className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 mt-0.5 truncate">
                  {currentUser
                    ? (lang === "ml" ? "സ്ഥാപനത്തിന്റെ അക്കൗണ്ട്" : "Institution Account")
                    : saveDataPrompt
                    ? (lang === "ml" ? "ഡാറ്റ സേവ് ചെയ്യാൻ ലോഗിൻ ചെയ്യുക" : "Login to Save & Sync Data")
                    : (lang === "ml" ? "സ്ഥാപന ലോഗിൻ / രജിസ്ട്രേഷൻ" : "Institution Login & Registration")}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* In-Modal Language Toggle */}
              <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    const next = lang === "ml" ? "en" : "ml";
                    try { localStorage.setItem("madrasa_app_lang", next); window.location.reload(); } catch {}
                  }}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer bg-white text-slate-900 shadow-2xs"
                  title="Switch Language"
                >
                  <span>{lang === "ml" ? "മലയാളം" : "English"}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto pb-safe">
          {saveDataPrompt && !currentUser && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold block text-amber-950">
                  {lang === "ml" ? "തയ്യാറാക്കിയ വിവരങ്ങൾ നഷ്ടപ്പെടാതെ സൂക്ഷിക്കാം" : "Save Your Progress to Cloud"}
                </strong>
                <span className="text-amber-800 text-[11px] leading-relaxed">
                  {lang === "ml"
                    ? "ഇപ്പോൾ ലോഗിൻ ചെയ്താൽ കുട്ടികളുടെ ലിസ്റ്റും സീറ്റിംഗും ഏത് ഫോണിൽ നിന്നും കമ്പ്യൂട്ടറിൽ നിന്നും വീണ്ടും ലഭ്യമാകും."
                    : "Logging in ensures your entered students, halls, and seating arrangements are safely backed up to the cloud."}
                </span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-2 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2 text-xs text-emerald-800 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {currentUser ? (
            /* Logged In State (Clean Enterprise Light) */
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {lang === "ml" ? "സജീവ സ്ഥാപനം" : "Active Institution"}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 truncate mt-0.5">
                      {currentInstitution?.name || (lang === "ml" ? "മദ്റസ" : "Institution")}
                    </h3>
                    {(currentInstitution?.regNo || currentInstitution?.place) && (
                      <p className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                        {[currentInstitution?.regNo, currentInstitution?.place].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold rounded-lg shrink-0">
                    {currentInstitution?.role || (lang === "ml" ? "സജീവം" : "Active")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-500 text-[11px] block">
                      {lang === "ml" ? "ലോഗിൻ ചെയ്ത യൂസർ" : "Logged in User"}
                    </span>
                    <span className="font-bold text-slate-800 font-mono truncate block mt-0.5">
                      {currentInstitution?.role === "superadmin"
                        ? (currentUser.displayName || "Super Admin")
                        : (currentUser.email || currentUser.displayName)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">
                      {lang === "ml" ? "ക്ലൗഡ് സിങ്ക്" : "Cloud Sync"}
                    </span>
                    <span className="font-bold text-emerald-700 flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{lang === "ml" ? "കണക്റ്റഡ്" : "Connected"}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* SUPERADMIN SUITE (CLEAN ENTERPRISE LIGHT - STRICT VERIFIED SESSION ONLY) */}
              {Boolean(
                currentUser &&
                isSuperAdmin &&
                currentUser.email &&
                isSuperAdminEmail(currentUser.email)
              ) && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {lang === "ml" ? "സൂപ്പർ അഡ്മിൻ ടൂളുകൾ" : "Super Admin Controls"}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-500 truncate block">
                          {currentUser.email}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Primary Power Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                            <Calendar className="w-4 h-4" />
                          </div>
                          <h5 className="text-xs font-bold text-slate-900">
                            {lang === "ml" ? "ടൈംടേബിൾ മാനേജ്മെന്റ്" : "Timetables"}
                          </h5>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {lang === "ml"
                            ? "സെൻട്രൽ ബോർഡ് ടൈംടേബിളുകളും വിഷയങ്ങളും നിയന്ത്രിക്കുക."
                            : "Central board exam timetables & subjects."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSuperAdminTab?.("timetables");
                        }}
                        className="w-full min-h-[40px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>{lang === "ml" ? "തുറക്കുക" : "Manage"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                            <Key className="w-4 h-4" />
                          </div>
                          <h5 className="text-xs font-bold text-slate-900">
                            {lang === "ml" ? "മദ്റസ ലൈസൻസ്" : "Licenses"}
                          </h5>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {lang === "ml"
                            ? "മദ്റസകൾക്ക് ലൈസൻസ് ആക്ടിവേറ്റ് ചെയ്യുക."
                            : "Activate licenses & send access keys."}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenQuickLicenseModal?.();
                          }}
                          className="flex-1 min-h-[40px] px-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Key className="w-3.5 h-3.5" />
                          <span>{lang === "ml" ? "ആക്ടിവേറ്റ്" : "Issue"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSuperAdminTab?.("madrasas");
                          }}
                          className="min-h-[40px] px-2.5 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition border border-slate-300 cursor-pointer"
                        >
                          {lang === "ml" ? "ലിസ്റ്റ്" : "List"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Secondary Shortcuts */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSuperAdminTab?.("system_settings");
                      }}
                      className="min-h-[44px] px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl flex items-center justify-center gap-2 text-xs font-bold text-slate-700 transition cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-slate-600 shrink-0" />
                      <span className="truncate">{lang === "ml" ? "സെറ്റിംഗ്സ്" : "Settings"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSuperAdminTab?.("madrasas");
                      }}
                      className="min-h-[44px] px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-800 transition cursor-pointer"
                    >
                      <span className="truncate">{lang === "ml" ? "അഡ്മിൻ പോർട്ടൽ" : "Admin Portal"}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              )}

              {/* LINK COMPUTER VIA QR */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    {lang === "ml" ? "ലാപ്‌ടോപ്പ് / കമ്പ്യൂട്ടർ ലിങ്ക് ചെയ്യാം (QR)" : "Link Computer via QR"}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLinkComputerInput(!showLinkComputerInput)}
                    className="min-h-[36px] px-3 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition cursor-pointer shrink-0"
                  >
                    {showLinkComputerInput ? (lang === "ml" ? "മറയ്ക്കുക" : "Hide") : (lang === "ml" ? "ലിങ്ക് ചെയ്യുക" : "Authorize")}
                  </button>
                </div>
                {showLinkComputerInput && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <p className="text-xs text-slate-600">
                      {lang === "ml"
                        ? "ലാപ്‌ടോപ്പിലെ ലോഗിൻ കോഡ് നൽകുകയോ QR സ്കാൻ ചെയ്യുകയോ ചെയ്യുക:"
                        : "Enter the code shown on your laptop screen or scan the QR code to authorize:"}
                    </p>

                    {showScanner ? (
                      <div className="relative rounded-xl overflow-hidden border-2 border-emerald-500">
                        <video ref={videoRef} className="w-full h-48 object-cover" />
                        <button
                          type="button"
                          onClick={stopScanning}
                          className="absolute top-2 right-2 bg-red-600 text-white min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={startScanning}
                        className="w-full min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer border border-slate-200"
                      >
                        {lang === "ml" ? "ക്യാമറ വഴി QR സ്കാൻ ചെയ്യുക" : "Scan QR Code with Camera"}
                      </button>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder={lang === "ml" ? "QR കോഡ് നൽകുക..." : "Enter QR Code..."}
                        value={linkQrInput}
                        onChange={(e) => setLinkQrInput(e.target.value)}
                        className="flex-1 min-h-[44px] bg-white border border-slate-300 rounded-xl px-3 text-xs font-mono text-slate-900 focus:border-emerald-500 outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAuthorizeDesktop}
                        disabled={isAuthorizingDesktop || !linkQrInput.trim()}
                        className="min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition disabled:opacity-50 cursor-pointer"
                      >
                        {isAuthorizingDesktop ? <InlineLoginSpinner label="..." /> : (lang === "ml" ? "അംഗീകരിക്കുക" : "Approve")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition cursor-pointer"
                >
                  {lang === "ml" ? "തുടരുക" : "Continue"}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[48px] px-4 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold rounded-xl text-xs transition cursor-pointer border border-slate-300 hover:border-rose-200 flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{lang === "ml" ? "ലോഗ് ഔട്ട്" : "Sign Out"}</span>
                </button>
              </div>
            </div>
          ) : (
            /* Logged-Out State (Clean Enterprise Light Mobile Sheet) */
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 p-4 rounded-2xl text-center space-y-1.5">
                <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
                  {lang === "ml"
                    ? "മദ്റസയുടെ വിവരങ്ങൾ ക്ലൗഡിൽ സുരക്ഷിതമായി സൂക്ഷിക്കാനും ഏത് ഫോണിൽ നിന്നും എടുക്കാനും ലോഗിൻ ചെയ്യുക."
                    : "Sign in to securely sync and access your Madrasa exam data across devices."}
                </p>
              </div>

              {/* Google 1-Click Sign-In Primary Button */}
              <button
                type="button"
                onClick={() => handleGoogleSignIn()}
                disabled={loading}
                className="w-full min-h-[52px] px-4 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-900 font-bold border-2 border-slate-300 hover:border-emerald-600 rounded-2xl text-sm transition cursor-pointer flex items-center justify-center gap-3 shadow-xs disabled:opacity-70"
              >
                {loading ? (
                  <InlineLoginSpinner label={lang === "ml" ? "ഗൂഗിൾ ലോഗിൻ ചെയ്യുന്നു..." : "Signing in with Google..."} />
                ) : (
                  <>
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>
                      {lang === "ml" ? "ഗൂഗിൾ അക്കൗണ്ട് വഴി ലോഗിൻ ചെയ്യുക" : "Continue with Google"}
                    </span>
                  </>
                )}
              </button>

              {/* Alternative Login Method (for mobile/popup issues) */}
              {(isPopupBlocked || errorMsg?.includes("Popup Blocked") || errorMsg?.includes("തടഞ്ഞു")) && (
                <button
                  type="button"
                  onClick={() => handleGoogleSignIn("redirect")}
                  disabled={loading}
                  className="w-full min-h-[44px] px-4 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold border border-amber-200 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>{lang === "ml" ? "മറ്റൊരു രീതിയിൽ ലോഗിൻ ചെയ്യാൻ ശ്രമിക്കുക" : "Try Alternative Login Method"}</span>
                </button>
              )}

              {/* QR CODE QUICK CROSS-DEVICE LOGIN SECTION */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block">
                      {lang === "ml" ? "ഫോൺ വഴി ക്വിക്ക് ലോഗിൻ (QR)" : "Quick QR Login"}
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      {lang === "ml" ? "മൊബൈൽ ക്യാമറ ഉപയോഗിച്ച് സ്കാൻ ചെയ്യാം" : "Scan using your logged-in phone"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQRBox(!showQRBox)}
                    className="min-h-[38px] px-3 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition cursor-pointer shrink-0"
                  >
                    {showQRBox ? (lang === "ml" ? "മറയ്ക്കുക" : "Hide QR") : (lang === "ml" ? "QR കാണിക്കുക" : "Show QR")}
                  </button>
                </div>

                {showQRBox && (
                  <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/50 animate-in fade-in duration-150 text-center">
                    <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
                      {lang === "ml"
                        ? "ലോഗിൻ ചെയ്ത മൊബൈലിൽ നിന്ന് ഈ QR കോഡ് സ്കാൻ ചെയ്യുക."
                        : "Scan this QR code from your logged-in mobile phone."}
                    </p>

                    {qrDataUrl ? (
                      <div className="inline-flex flex-col items-center justify-center p-4 bg-white rounded-2xl border border-emerald-200 mx-auto max-w-full">
                        <img src={qrDataUrl} alt="Login QR Code" className="w-44 h-44 mx-auto block object-contain rounded-xl bg-white p-1 border border-slate-100" />
                        <div className="mt-3 text-center">
                          <p className="text-[10px] text-slate-500 font-bold uppercase">{lang === "ml" ? "അല്ലെങ്കിൽ ഈ കോഡ് നൽകുക" : "Or enter short code"}</p>
                          <span className="inline-block mt-1 text-2xl font-bold text-emerald-900 tracking-widest bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200 font-mono tabular-nums">
                            {shortCodeStr}
                          </span>
                        </div>
                        <span className="text-[11px] text-emerald-700 font-semibold mt-2 text-center">
                          {lang === "ml" ? "മൊബൈൽ അനുമതിക്കായി കാത്തിരിക്കുന്നു..." : "Waiting for phone authorization..."}
                        </span>
                      </div>
                    ) : (
                      <div className="py-8 text-xs text-slate-500 font-mono">
                        {lang === "ml" ? "QR കോഡ് തയ്യാറാക്കുന്നു..." : "Generating QR Session..."}
                      </div>
                    )}

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={initQrSession}
                        className="text-xs font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                      >
                        {lang === "ml" ? "QR കോഡ് പുതുക്കുക" : "Refresh QR Code"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed text-[11px] text-emerald-800">
                  {lang === "ml"
                    ? "നിങ്ങളുടെ മദ്റസയിലെ ഡാറ്റ എൻക്രിപ്റ്റ് ചെയ്ത് സുരക്ഷിതമായി ക്ലൗഡിൽ സൂക്ഷിക്കും."
                    : "Your Madrasa data is encrypted and safely backed up to the cloud."}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
