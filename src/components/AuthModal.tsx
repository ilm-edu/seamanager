import React, { useState, useEffect, useRef, useCallback } from "react";
import QRCode from "qrcode";
import { BrowserMultiFormatReader } from "@zxing/library";
import {
  User,
  LogOut,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Settings,
  ExternalLink,
  ArrowRight,
  X,
  QrCode,
  Camera,
  Smartphone,
  Laptop,
  Tablet,
  Trash2,
  RefreshCw,
} from "lucide-react";
import {
  SaaSInstitutionProfile,
  AppUserSession,
  LinkedDeviceInfo,
  QrPreviewResponse,
  loginWithGoogle,
  loginWithDirectEmailOrPhone,
  logoutUser,
  isSuperAdminEmail,
  detectClientDeviceInfo,
  registerCurrentDeviceSession,
  fetchLinkedDevicesList,
  revokeLinkedDeviceById,
  revokeAllOtherDevices,
  previewQrLoginChallenge,
  authorizeQrLoginChallenge,
} from "../authService";
import {
  saveStoredDeviceSessionCredentials,
  getStoredLocalDeviceId,
  fetchWithWakeupRetry,
} from "../utils/adminAuthHeaders";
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
  pendingQrApprovalCode?: string | null;
  onClearPendingQrApproval?: () => void;
  workspaceSnapshotBuilder?: () => Record<string, any>;
}

function formatDeviceTimestamp(iso: string | undefined, lang: Language): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) return lang === "ml" ? "ഇപ്പോൾ സജീവം" : "Active now";
    if (diffSec < 3600) {
      const m = Math.floor(diffSec / 60);
      return lang === "ml" ? `${m} മിനിറ്റ് മുമ്പ്` : `${m}m ago`;
    }
    if (diffSec < 86400) {
      const h = Math.floor(diffSec / 3600);
      return lang === "ml" ? `${h} മണിക്കൂർ മുമ്പ്` : `${h}h ago`;
    }
    return d.toLocaleDateString(lang === "ml" ? "ml-IN" : "en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatCountdownMMSS(expiresAt: number): string {
  const rem = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
  pendingQrApprovalCode = null,
  onClearPendingQrApproval,
  workspaceSnapshotBuilder,
}: AuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPopupBlocked, setIsPopupBlocked] = useState(false);

  // Logged-Out QR State (supports Mobile -> Laptop & Laptop -> Mobile)
  const [showQRBox, setShowQRBox] = useState(false);
  const [qrCodeStr, setQrCodeStr] = useState<string>("");
  const [shortCodeStr, setShortCodeStr] = useState<string>("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrExpiresAt, setQrExpiresAt] = useState<number>(0);
  const [qrStatusText, setQrStatusText] = useState<"pending" | "scanned" | "rejected" | "expired">("pending");
  const [countdownLabel, setCountdownLabel] = useState<string>("02:00");
  const pollTimerRef = useRef<any>(null);

  // Logged-In Device Link & Scanner States
  const [showLinkDeviceInput, setShowLinkDeviceInput] = useState(false);
  const [linkQrInput, setLinkQrInput] = useState("");
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isAuthorizingDevice, setIsAuthorizingDevice] = useState(false);
  const [pendingQrPreview, setPendingQrPreview] = useState<QrPreviewResponse | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<BrowserMultiFormatReader | null>(null);

  // Linked Devices State
  const [linkedDevices, setLinkedDevices] = useState<LinkedDeviceInfo[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [isRevokingAllOthers, setIsRevokingAllOthers] = useState(false);

  // Legacy Direct input fallback state
  const [directInputVal] = useState("");

  const stopScanning = useCallback(() => {
    if (scannerRef.current) {
      try {
        scannerRef.current.reset();
      } catch {}
      scannerRef.current = null;
    }
    setShowScanner(false);
  }, []);

  const loadDevices = useCallback(async () => {
    if (!currentUser) return;
    setDevicesLoading(true);
    try {
      await registerCurrentDeviceSession(currentUser, currentInstitution);
      const res = await fetchLinkedDevicesList();
      if (res.success) {
        setLinkedDevices(res.devices);
      }
    } finally {
      setDevicesLoading(false);
    }
  }, [currentUser, currentInstitution]);

  useEffect(() => {
    if (isOpen && currentUser) {
      void loadDevices();
    }
  }, [isOpen, currentUser, loadDevices]);

  // Cleanup camera when modal closes
  useEffect(() => {
    if (!isOpen) {
      stopScanning();
    }
  }, [isOpen, stopScanning]);

  const handleFetchPreview = useCallback(
    async (rawCodeOrUrl: string) => {
      const clean = rawCodeOrUrl.trim();
      if (!clean || !currentUser) return;
      setIsPreviewLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      try {
        const res = await previewQrLoginChallenge(clean);
        if (res.success && res.code) {
          setPendingQrPreview(res);
          setShowLinkDeviceInput(false);
        } else {
          setErrorMsg(
            res.error ||
              (lang === "ml"
                ? "QR കോഡ് സാധുവല്ല അല്ലെങ്കിൽ കാലാവധി കഴിഞ്ഞു. മറ്റേ ഉപകരണത്തിൽ QR പുതുക്കുക."
                : "QR code invalid or expired. Please refresh QR on the other device.")
          );
          if (pendingQrApprovalCode) {
            onClearPendingQrApproval?.();
          }
        }
      } finally {
        setIsPreviewLoading(false);
      }
    },
    [currentUser, lang, pendingQrApprovalCode, onClearPendingQrApproval]
  );

  // Auto-load 1-Tap Device Preview when opened via Camera / Google Lens deep-link (?qrLogin=...)
  useEffect(() => {
    if (isOpen && currentUser && pendingQrApprovalCode && !pendingQrPreview && !isPreviewLoading) {
      void handleFetchPreview(pendingQrApprovalCode);
    }
  }, [isOpen, currentUser, pendingQrApprovalCode, pendingQrPreview, isPreviewLoading, handleFetchPreview]);

  const startScanning = async () => {
    setShowScanner(true);
    setErrorMsg(null);
    scannerRef.current = new BrowserMultiFormatReader();
    try {
      await scannerRef.current.decodeFromVideoDevice(null, videoRef.current!, (result) => {
        if (result) {
          const text = result.getText();
          setLinkQrInput(text);
          stopScanning();
          void handleFetchPreview(text);
        }
      });
    } catch (e: any) {
      console.warn("Scan error:", e);
      setShowScanner(false);
      setErrorMsg(
        e?.name === "NotAllowedError" || e?.name === "NotFoundError"
          ? lang === "ml"
            ? "ക്യാമറ അനുമതി നിഷേധിച്ചു. ഫോൺ ക്യാമറ ഉപയോഗിച്ച് QR സ്കാൻ ചെയ്യുകയോ 6-അക്ക കോഡ് നൽകുകയോ ചെയ്യാം."
            : "Camera access denied. Use your phone's native camera to scan the QR or enter the 6-digit code."
          : lang === "ml"
          ? "ക്യാമറ പ്രവർത്തിപ്പിക്കുന്നതിൽ തടസ്സം."
          : "Could not initialize camera."
      );
    }
  };

  const handleConfirmQrDecision = async (action: "approve" | "reject") => {
    if (!pendingQrPreview?.code || !currentUser) return;
    setIsAuthorizingDevice(true);
    setErrorMsg(null);
    try {
      const workspaceSnapshot =
        action === "approve" && workspaceSnapshotBuilder ? workspaceSnapshotBuilder() : undefined;
      const res = await authorizeQrLoginChallenge({
        code: pendingQrPreview.code,
        action,
        profile: currentInstitution,
        displayName: currentUser.displayName || currentInstitution?.name,
        workspaceSnapshot,
      });
      if (res.success) {
        if (action === "approve") {
          setSuccessMsg(
            lang === "ml"
              ? `✅ "${pendingQrPreview.requesterDevice?.deviceName || "പുതിയ ഉപകരണം"}" വിജയകരമായി ലിങ്ക് ചെയ്തു!`
              : `✅ "${pendingQrPreview.requesterDevice?.deviceName || "New device"}" authorized successfully!`
          );
          await loadDevices();
        } else {
          setSuccessMsg(
            lang === "ml" ? "ലോഗിൻ അഭ്യർത്ഥന നിരസിച്ചു." : "Device login request declined."
          );
        }
        setPendingQrPreview(null);
        setLinkQrInput("");
        onClearPendingQrApproval?.();
      } else {
        setErrorMsg(res.error || (lang === "ml" ? "അംഗീകരിക്കാൻ കഴിഞ്ഞില്ല." : "Failed to process approval."));
      }
    } finally {
      setIsAuthorizingDevice(false);
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    setRevokingDeviceId(deviceId);
    setErrorMsg(null);
    try {
      const res = await revokeLinkedDeviceById(deviceId);
      if (res.success) {
        setLinkedDevices(res.devices || []);
        setSuccessMsg(
          lang === "ml"
            ? "🔒 ഉപകരണത്തിന്റെ ആക്സസ് നീക്കം ചെയ്തു (Revoked)."
            : "🔒 Device session revoked."
        );
      } else {
        setErrorMsg(res.error || (lang === "ml" ? "നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല." : "Failed to revoke device."));
      }
    } finally {
      setRevokingDeviceId(null);
    }
  };

  const handleRevokeAllOthers = async () => {
    setIsRevokingAllOthers(true);
    setErrorMsg(null);
    try {
      const res = await revokeAllOtherDevices();
      if (res.success) {
        setLinkedDevices(res.devices || []);
        setSuccessMsg(
          lang === "ml"
            ? `🔒 മറ്റ് ${res.revokedCount || 0} ഉപകരണങ്ങളുടെയും ആക്സസ് നീക്കം ചെയ്തു.`
            : `🔒 Terminated ${res.revokedCount || 0} other active session(s).`
        );
      } else {
        setErrorMsg(res.error || "Failed to terminate other sessions.");
      }
    } finally {
      setIsRevokingAllOthers(false);
    }
  };

  const initQrSession = useCallback(async () => {
    try {
      setQrStatusText("pending");
      setErrorMsg(null);
      const res = await fetchWithWakeupRetry("/api/auth/qr-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceInfo: detectClientDeviceInfo() }),
      });
      const data = await res.json();
      if (data.success && data.code) {
        setQrCodeStr(data.code);
        setShortCodeStr(data.shortCode);
        setQrExpiresAt(data.expiresAt || Date.now() + 120_000);
        const deepLink = `${window.location.origin}/?qrLogin=${encodeURIComponent(data.code)}`;
        const url = await QRCode.toDataURL(deepLink, {
          width: 260,
          margin: 1.5,
          color: { dark: "#064e3b", light: "#ffffff" },
        });
        setQrDataUrl(url);
      }
    } catch (e) {
      console.warn("QR init error:", e);
    }
  }, []);

  useEffect(() => {
    if (isOpen && !currentUser && showQRBox) {
      void initQrSession();
    }
  }, [isOpen, currentUser, showQRBox, initQrSession]);

  // Countdown ticker for active QR challenge
  useEffect(() => {
    if (!isOpen || currentUser || !showQRBox || !qrExpiresAt) return;
    setCountdownLabel(formatCountdownMMSS(qrExpiresAt));
    const timer = setInterval(() => {
      setCountdownLabel(formatCountdownMMSS(qrExpiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, currentUser, showQRBox, qrExpiresAt]);

  // Poll for QR login authorization from the other device (Mobile <-> Laptop)
  useEffect(() => {
    if (!isOpen || currentUser || !qrCodeStr || !showQRBox) {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      return;
    }

    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/auth/qr-status/${encodeURIComponent(qrCodeStr)}`);
        const data = await res.json();
        if (data.success && data.status === "authorized" && data.sessionData) {
          clearInterval(pollTimerRef.current);
          const { session, profile, deviceSessionToken, deviceId } = data.sessionData;
          if (deviceSessionToken) {
            saveStoredDeviceSessionCredentials(deviceSessionToken, deviceId);
          }
          localStorage.setItem("melad_saas_user_session", JSON.stringify(session));
          localStorage.setItem("melad_saas_institution_profile", JSON.stringify(profile));
          onAuthSuccess(session, profile);
          setSuccessMsg(
            lang === "ml"
              ? "🎉 QR കോഡ് വഴി വിജയകരമായി ലോഗിൻ ചെയ്തു! ഡാറ്റ സിങ്ക് ചെയ്യുന്നു..."
              : "🎉 Successfully logged in via QR Code! Syncing workspace..."
          );
          setTimeout(() => onClose(), 650);
        } else if (data.status === "scanned") {
          setQrStatusText("scanned");
        } else if (data.status === "rejected") {
          setQrStatusText("rejected");
          clearInterval(pollTimerRef.current);
        } else if (data.status === "expired") {
          setQrStatusText("expired");
          clearInterval(pollTimerRef.current);
          void initQrSession();
        }
      } catch {}
    }, 2000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [isOpen, currentUser, qrCodeStr, showQRBox, lang, onClose, onAuthSuccess, initQrSession]);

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
            ? lang === "ml"
              ? "👑 സൂപ്പർ അഡ്മിൻ ഗൂഗിൾ അക്കൗണ്ട് വിജയകരമായി ലോഗിൻ ചെയ്തു!"
              : "👑 SuperAdmin Google Account Verified & Logged in!"
            : lang === "ml"
            ? "ഗൂഗിൾ അക്കൗണ്ട് വഴി വിജയകരമായി ലോഗിൻ ചെയ്തു!"
            : "Logged in with Google successfully!"
        );
        setLoading(false);
        // If user came from a QR deep-link (?qrLogin=...), keep modal open to complete 1-tap approval!
        if (!pendingQrApprovalCode) {
          setTimeout(() => onClose(), 500);
        }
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
        setErrorMsg(
          err?.message ||
            (lang === "ml" ? "ഗൂഗിൾ ലോഗിൻ ചെയ്യുന്നതിൽ തടസ്സം നേരിട്ടു." : "Google Sign-In failed. Please try again.")
        );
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
        phone: localStorage.getItem("madrasa_whatsapp") || "",
      };
      const { session, profile } = await loginWithDirectEmailOrPhone(directInputVal, undefined, draftProfile);
      onAuthSuccess(session, profile);
    } catch (err: any) {
      setErrorMsg(err.message || (lang === "ml" ? "ലോഗിൻ ചെയ്യുന്നതിൽ തടസ്സം നേരിട്ടു." : "Sign-In failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    window.location.reload();
  };

  const localDevId = getStoredLocalDeviceId();
  const otherDevices = linkedDevices.filter((d) => !(d.isCurrent || (localDevId && d.deviceId === localDevId)));
  const isDeviceLinkSession = currentUser?.authType === "device";
  const renderDeviceIcon = (type: "mobile" | "tablet" | "desktop") => {
    if (type === "mobile") return <Smartphone className="w-4 h-4 text-emerald-700" />;
    if (type === "tablet") return <Tablet className="w-4 h-4 text-emerald-700" />;
    return <Laptop className="w-4 h-4 text-emerald-700" />;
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
                    ? lang === "ml"
                      ? "ഡാറ്റ സുരക്ഷിതമാക്കാം"
                      : "Save Your Data"
                    : lang === "ml"
                    ? "യൂസർ അക്കൗണ്ട്"
                    : "User Account"}
                </span>
                <h2 className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 mt-0.5 truncate">
                  {currentUser
                    ? lang === "ml"
                      ? "സ്ഥാപനത്തിന്റെ അക്കൗണ്ട്"
                      : "Institution Account"
                    : saveDataPrompt
                    ? lang === "ml"
                      ? "ഡാറ്റ സേവ് ചെയ്യാൻ ലോഗിൻ ചെയ്യുക"
                      : "Login to Save & Sync Data"
                    : lang === "ml"
                    ? "സ്ഥാപന ലോഗിൻ / രജിസ്ട്രേഷൻ"
                    : "Institution Login & Registration"}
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
                    try {
                      localStorage.setItem("madrasa_app_lang", next);
                      window.location.reload();
                    } catch {}
                  }}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer bg-white text-slate-900 shadow-2xs whitespace-nowrap shrink-0"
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
          {pendingQrApprovalCode && !currentUser && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-950 flex items-start gap-2.5">
              <QrCode className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold block">
                  {lang === "ml"
                    ? "QR വഴി മറ്റൊരു ഉപകരണത്തിന് അനുമതി നൽകാൻ ലോഗിൻ ചെയ്യുക"
                    : "Sign in to approve QR device login"}
                </strong>
                <span className="text-emerald-800 text-[11px] leading-relaxed">
                  {lang === "ml"
                    ? "നിങ്ങളുടെ ഗൂഗിൾ അക്കൗണ്ട് ലോഗിൻ പൂർത്തിയാക്കിയാൽ ഉടൻ 1-ടാപ്പ് അനുമതി കാർഡ് തെളിഞ്ഞുവരും."
                    : "Complete sign-in below and the 1-tap device approval prompt will open automatically."}
                </span>
              </div>
            </div>
          )}

          {saveDataPrompt && !currentUser && !pendingQrApprovalCode && (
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
            <div className="space-y-4">
              {/* 1-TAP QR APPROVAL SHEET (Shown when scanned via In-App Camera, Code, or Phone Camera Deep-Link) */}
              {isPreviewLoading && (
                <div className="bg-white border border-emerald-300 rounded-2xl p-4 flex items-center justify-center gap-2 text-xs font-bold text-emerald-800">
                  <InlineLoginSpinner label={lang === "ml" ? "ഉപകരണ വിവരങ്ങൾ പരിശോധിക്കുന്നു..." : "Loading device details..."} />
                </div>
              )}

              {pendingQrPreview && pendingQrPreview.requesterDevice && (
                <div className="bg-white border-2 border-emerald-500 rounded-2xl p-4 space-y-3.5 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                      {renderDeviceIcon(pendingQrPreview.requesterDevice.deviceType)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-bold text-emerald-700 block">
                        {lang === "ml" ? "പുതിയ ഉപകരണത്തിൽ ലോഗിൻ ചെയ്യണോ?" : "Approve New Device Login?"}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 truncate mt-0.5">
                        {pendingQrPreview.requesterDevice.deviceName}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {[
                          pendingQrPreview.requesterDevice.browser,
                          pendingQrPreview.requesterDevice.os,
                          pendingQrPreview.requesterDevice.ipSummary,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    {lang === "ml"
                      ? "അംഗീകരിച്ചാൽ ഈ ഉപകരണത്തിന് നിങ്ങളുടെ മദ്റസയിലെ മുഴുവൻ ഡാറ്റയും സിങ്ക് ചെയ്യാൻ കഴിയും. പിന്നീട് വേണമെങ്കിൽ Active Devices ലിസ്റ്റിൽ നിന്ന് Revoke ചെയ്യാം."
                      : "Approving grants full Madrasa workspace sync to this device. You can revoke its access anytime from Linked Devices."}
                  </p>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleConfirmQrDecision("approve")}
                      disabled={isAuthorizingDevice}
                      className="flex-1 min-h-[48px] px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {isAuthorizingDevice ? (
                        <InlineLoginSpinner label={lang === "ml" ? "അംഗീകരിക്കുന്നു..." : "Approving..."} />
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{lang === "ml" ? "ലോഗിൻ അംഗീകരിക്കുക" : "Approve Login"}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmQrDecision("reject")}
                      disabled={isAuthorizingDevice}
                      className="min-h-[48px] px-4 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold rounded-xl text-xs border border-slate-300 hover:border-rose-200 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {lang === "ml" ? "നിരസിക്കുക" : "Decline"}
                    </button>
                  </div>
                </div>
              )}

              {/* Active Institution Summary Card */}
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
                  <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold rounded-lg shrink-0 whitespace-nowrap">
                    {isDeviceLinkSession
                      ? lang === "ml"
                        ? "QR ലിങ്ക്ഡ്"
                        : "QR Linked"
                      : currentInstitution?.role || (lang === "ml" ? "സജീവം" : "Active")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-500 text-[11px] block">
                      {lang === "ml" ? "ലോഗിൻ ചെയ്ത യൂസർ" : "Logged in User"}
                    </span>
                    <span className="font-bold text-slate-800 font-mono truncate block mt-0.5">
                      {currentInstitution?.role === "superadmin" && !isDeviceLinkSession
                        ? currentUser.displayName || "Super Admin"
                        : currentUser.email || currentUser.displayName || currentUser.deviceName}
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

              {/* SUPERADMIN SUITE (STRICT VERIFIED GOOGLE SESSION ONLY — NEVER VIA QR DEVICE TOKEN) */}
              {Boolean(
                currentUser &&
                  !isDeviceLinkSession &&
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
                        className="w-full min-h-[44px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>{lang === "ml" ? "തുറക്കുക" : "Manage"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                            <ShieldCheck className="w-4 h-4" />
                          </div>
                          <h5 className="text-xs font-bold text-slate-900">
                            {lang === "ml" ? "മദ്റസ ഡയറക്ടറി" : "Madrasa Directory"}
                          </h5>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {lang === "ml"
                            ? "രജിസ്റ്റർ ചെയ്ത മദ്റസകളുടെ വിവരങ്ങൾ പരിശോധിക്കുക."
                            : "View registered madrasas and institution directory."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSuperAdminTab?.("madrasas");
                        }}
                        className="w-full min-h-[44px] px-3 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition border border-slate-300 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>{lang === "ml" ? "ലിസ്റ്റ് കാണുക" : "Open Directory"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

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

              {/* TELEGRAM-STYLE BIDIRECTIONAL LINKING & ACTIVE LINKED DEVICES LIST */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {lang === "ml" ? "ലിങ്ക് ചെയ്ത ഉപകരണങ്ങൾ (Devices)" : "Linked Devices"}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {lang === "ml"
                        ? "മൊബൈൽ ↔ ലാപ്‌ടോപ്പ് QR വഴി ബന്ധിപ്പിക്കാം"
                        : "Link Mobile ↔ Laptop via Telegram-style QR"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (showLinkDeviceInput) {
                        stopScanning();
                        setShowLinkDeviceInput(false);
                      } else {
                        setShowLinkDeviceInput(true);
                      }
                    }}
                    className="min-h-[44px] px-3.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1.5"
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>
                      {showLinkDeviceInput
                        ? lang === "ml"
                          ? "മറയ്ക്കുക"
                          : "Close"
                        : lang === "ml"
                        ? "ഉപകരണം ലിങ്ക് ചെയ്യുക"
                        : "Link a Device"}
                    </span>
                  </button>
                </div>

                {/* Bidirectional Scanner / Short Code Input Drawer */}
                {showLinkDeviceInput && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {lang === "ml"
                        ? "മറ്റേ ഉപകരണത്തിലെ QR കോഡ് ആപ്പ് ക്യാമറയിലോ ഫോൺ ക്യാമറയിലോ സ്കാൻ ചെയ്യുക, അല്ലെങ്കിൽ 6-അക്ക കോഡ് നൽകുക:"
                        : "Scan the QR code on the other device with the in-app scanner or phone camera, or enter the 6-digit code:"}
                    </p>

                    {showScanner ? (
                      <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-500 bg-slate-950">
                        <video ref={videoRef} className="w-full h-52 object-cover" />
                        <button
                          type="button"
                          onClick={stopScanning}
                          aria-label="Stop Scanner"
                          className="absolute top-2.5 right-2.5 bg-red-600 text-white min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer shadow-md"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={startScanning}
                        className="w-full min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer border border-slate-200 flex items-center justify-center gap-2"
                      >
                        <Camera className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>{lang === "ml" ? "ആപ്പ് ക്യാമറ വഴി QR സ്കാൻ ചെയ്യുക" : "Scan QR with Camera"}</span>
                      </button>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder={lang === "ml" ? "6-അക്ക കോഡ് അല്ലെങ്കിൽ QR ലിങ്ക്..." : "6-digit code or QR link..."}
                        value={linkQrInput}
                        onChange={(e) => setLinkQrInput(e.target.value)}
                        className="flex-1 min-h-[44px] bg-white border border-slate-300 rounded-xl px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-emerald-500 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleFetchPreview(linkQrInput)}
                        disabled={isPreviewLoading || !linkQrInput.trim()}
                        className="min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isPreviewLoading ? <InlineLoginSpinner label="..." /> : lang === "ml" ? "പരിശോധിക്കുക" : "Verify"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Active Devices List */}
                <div className="border-t border-slate-100 pt-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-slate-500">
                      {lang === "ml"
                        ? `സജീവ ഉപകരണങ്ങൾ (${linkedDevices.length})`
                        : `Active Sessions (${linkedDevices.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={loadDevices}
                      disabled={devicesLoading}
                      className="min-h-[32px] px-2 text-[11px] font-semibold text-slate-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${devicesLoading ? "animate-spin" : ""}`} />
                      <span>{lang === "ml" ? "പുതുക്കുക" : "Refresh"}</span>
                    </button>
                  </div>

                  {devicesLoading && linkedDevices.length === 0 ? (
                    <div className="space-y-2 py-2">
                      <div className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                      <div className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                    </div>
                  ) : linkedDevices.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3 text-center">
                      {lang === "ml"
                        ? "സജീവ ഉപകരണങ്ങളുടെ വിവരങ്ങൾ ഉടൻ ദൃശ്യമാകും."
                        : "Active device details will appear here."}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {linkedDevices.map((dev) => {
                        const isSelf = Boolean(dev.isCurrent || (localDevId && dev.deviceId === localDevId));
                        return (
                          <div
                            key={dev.deviceId}
                            className="py-2.5 flex items-center justify-between gap-2.5 min-h-[60px]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                {renderDeviceIcon(dev.deviceType)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-slate-900 truncate">
                                    {dev.deviceName}
                                  </span>
                                  {isSelf && (
                                    <span className="text-[10px] font-bold text-emerald-700 whitespace-nowrap">
                                      · {lang === "ml" ? "ഈ ഉപകരണം" : "This device"}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate mt-0.5">
                                  {[
                                    dev.authMethod === "qr_link" ? "QR Link" : "Google",
                                    dev.ipSummary,
                                    formatDeviceTimestamp(dev.lastActiveAt, lang),
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              </div>
                            </div>

                            {!isSelf ? (
                              <button
                                type="button"
                                onClick={() => handleRevokeDevice(dev.deviceId)}
                                disabled={revokingDeviceId === dev.deviceId}
                                className="min-h-[44px] px-3 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1 disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {revokingDeviceId === dev.deviceId
                                    ? "..."
                                    : lang === "ml"
                                    ? "Revoke"
                                    : "Revoke"}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] font-bold text-emerald-700 px-2 shrink-0 whitespace-nowrap">
                                {lang === "ml" ? "സജീവം" : "Active"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {otherDevices.length > 0 && (
                    <button
                      type="button"
                      onClick={handleRevokeAllOthers}
                      disabled={isRevokingAllOthers}
                      className="mt-2.5 w-full min-h-[44px] px-3 bg-rose-50/70 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isRevokingAllOthers
                          ? lang === "ml"
                            ? "നീക്കം ചെയ്യുന്നു..."
                            : "Terminating..."
                          : lang === "ml"
                          ? `മറ്റെല്ലാ ഉപകരണങ്ങളും ലോഗൗട്ട് ചെയ്യുക (${otherDevices.length})`
                          : `Terminate All Other Sessions (${otherDevices.length})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition cursor-pointer whitespace-nowrap"
                >
                  {lang === "ml" ? "തുടരുക" : "Continue"}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[48px] px-4 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold rounded-xl text-xs transition cursor-pointer border border-slate-300 hover:border-rose-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                    ? "മദ്റസയുടെ വിവരങ്ങൾ ക്ലൗഡിൽ സുരക്ഷിതമായി സൂക്ഷിക്കാനും ഏത് ഫോണിൽ നിന്നും കമ്പ്യൂട്ടറിൽ നിന്നും എടുക്കാനും ലോഗിൻ ചെയ്യുക."
                    : "Sign in to securely sync and access your Madrasa exam data across mobile and desktop devices."}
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

              {directInputVal === "__disabled__" && (
                <button type="button" onClick={handleDirectSignIn} className="hidden" />
              )}

              {/* BIDIRECTIONAL TELEGRAM-STYLE QR QUICK LOGIN (MOBILE <-> LAPTOP) */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block">
                      {lang === "ml" ? "QR കോഡ് വഴി ക്വിക്ക് ലോഗിൻ" : "Quick QR Login (Telegram Style)"}
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      {lang === "ml"
                        ? "മൊബൈലിലും ലാപ്‌ടോപ്പിലും പരസ്പരം സ്കാൻ ചെയ്യാം"
                        : "Scan from your already logged-in phone or laptop"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQRBox(!showQRBox)}
                    className="min-h-[44px] px-3.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {showQRBox ? (lang === "ml" ? "മറയ്ക്കുക" : "Hide QR") : lang === "ml" ? "QR കാണിക്കുക" : "Show QR"}
                  </button>
                </div>

                {showQRBox && (
                  <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/50 animate-in fade-in duration-150 text-center">
                    <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
                      {lang === "ml"
                        ? "ലോഗിൻ ചെയ്ത ഫോണിന്റെ സാധാരണ ക്യാമറയിലോ ആപ്പിലെ സ്കാനറിലോ ഈ QR കോഡ് കാണിക്കുക:"
                        : "Scan this QR using your logged-in device's in-app scanner or phone camera:"}
                    </p>

                    {qrDataUrl ? (
                      <div className="inline-flex flex-col items-center justify-center p-4 bg-white rounded-2xl border border-emerald-200 mx-auto max-w-full">
                        <img
                          src={qrDataUrl}
                          alt="Login QR Code"
                          className="w-44 h-44 mx-auto block object-contain rounded-xl bg-white p-1 border border-slate-100"
                        />
                        <div className="mt-3 text-center">
                          <p className="text-[10px] text-slate-500 font-bold uppercase">
                            {lang === "ml" ? "അല്ലെങ്കിൽ 6-അക്ക കോഡ് നൽകുക" : "Or enter 6-digit code"}
                          </p>
                          <span className="inline-block mt-1 text-2xl font-bold text-emerald-900 tracking-widest bg-emerald-50 px-3.5 py-1 rounded-xl border border-emerald-200 font-mono tabular-nums">
                            {shortCodeStr}
                          </span>
                        </div>
                        <div className="mt-2.5 flex items-center justify-center gap-2 text-[11px] font-semibold">
                          <span
                            className={
                              qrStatusText === "rejected"
                                ? "text-rose-700"
                                : qrStatusText === "scanned"
                                ? "text-amber-700"
                                : "text-emerald-700"
                            }
                          >
                            {qrStatusText === "scanned"
                              ? lang === "ml"
                                ? "📱 സ്കാൻ ചെയ്തു — മറ്റേ ഉപകരണത്തിൽ 'അംഗീകരിക്കുക' അമർത്തുക..."
                                : "📱 Scanned — tap Approve on your other device..."
                              : qrStatusText === "rejected"
                              ? lang === "ml"
                                ? "❌ ലോഗിൻ നിരസിച്ചു. പുതിയ QR തയ്യാറാക്കാം."
                                : "❌ Login request declined."
                              : lang === "ml"
                              ? "അനുമതിക്കായി കാത്തിരിക്കുന്നു..."
                              : "Waiting for 1-tap approval..."}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">· {countdownLabel}</span>
                        </div>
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
                        className="min-h-[44px] px-3 text-xs font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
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
