import React, { useEffect, useState, useCallback, useRef } from "react";
import { Smartphone, X, Maximize2, RotateCcw, ChevronDown, ChevronUp } from "lucide-react";

const STORAGE_DISMISSED_KEY = "madrasa_mobile_desktop_guard_dismissed_v1";
const STORAGE_AUTO_ZOOM_KEY = "madrasa_mobile_desktop_auto_zoom_v1";
const VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=5.0, viewport-fit=cover";

function ensureMobileViewportMeta() {
  if (typeof document === "undefined") return;
  let meta = document.querySelector('meta[name="viewport"]') as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "viewport";
    document.head.appendChild(meta);
  }
  if (meta.getAttribute("content") !== VIEWPORT_CONTENT) {
    meta.setAttribute("content", VIEWPORT_CONTENT);
  }
}

function detectPhoneInDesktopViewport(appliedZoom: number): {
  isTrapped: boolean;
  rawWidth: number;
} {
  if (typeof window === "undefined") return { isTrapped: false, rawWidth: 0 };

  const hasCoarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches &&
    window.matchMedia("(hover: none)").matches;

  const hasTouch = (navigator.maxTouchPoints || 0) > 0;
  if (!hasCoarsePointer || !hasTouch) {
    return { isTrapped: false, rawWidth: window.innerWidth };
  }

  const rawWidth = Math.round(window.innerWidth * (appliedZoom > 0 ? appliedZoom : 1));
  if (rawWidth < 780) {
    return { isTrapped: false, rawWidth };
  }

  const screenMin = Math.min(window.screen?.width || 0, window.screen?.height || 0);
  const outerW = window.outerWidth || 0;
  const vvScale = window.visualViewport?.scale || 1;
  const dpr = window.devicePixelRatio || 1;

  const smallPhysicalScreen = screenMin > 0 && screenMin < 600;
  const smallOuterWindow = outerW > 0 && outerW < 600;
  const chromeZoomedOutScale = vvScale < 0.85;
  const classicChrome980Fallback = rawWidth >= 940 && rawWidth <= 1020 && dpr >= 2.2;

  return {
    isTrapped: smallPhysicalScreen || smallOuterWindow || chromeZoomedOutScale || classicChrome980Fallback,
    rawWidth,
  };
}

export const MobileViewportGuard: React.FC = () => {
  const [isTrapped, setIsTrapped] = useState(false);
  const [rawViewportWidth, setRawViewportWidth] = useState(0);
  const [isZoomActive, setIsZoomActive] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_AUTO_ZOOM_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [showSteps, setShowSteps] = useState(false);

  const activeZoomRef = useRef<number>(1);
  const suspendedForPrintRef = useRef<boolean>(false);

  const clearDocumentZoom = useCallback(() => {
    if (typeof document === "undefined") return;
    (document.documentElement.style as any).zoom = "";
    activeZoomRef.current = 1;
  }, []);

  const applyDocumentZoom = useCallback((rawWidth: number) => {
    if (typeof document === "undefined" || suspendedForPrintRef.current) return;
    const targetZoom = Math.min(2.25, Math.max(1.5, Number((rawWidth / 400).toFixed(2))));
    (document.documentElement.style as any).zoom = String(targetZoom);
    activeZoomRef.current = targetZoom;
  }, []);

  const evaluateViewport = useCallback(() => {
    ensureMobileViewportMeta();
    const { isTrapped: trapped, rawWidth } = detectPhoneInDesktopViewport(activeZoomRef.current);
    setIsTrapped(trapped);
    setRawViewportWidth(rawWidth);

    if (!trapped) {
      if (activeZoomRef.current !== 1) {
        clearDocumentZoom();
      }
      return;
    }

    if (isZoomActive && !suspendedForPrintRef.current) {
      applyDocumentZoom(rawWidth);
    } else if (!isZoomActive && activeZoomRef.current !== 1) {
      clearDocumentZoom();
    }
  }, [applyDocumentZoom, clearDocumentZoom, isZoomActive]);

  useEffect(() => {
    ensureMobileViewportMeta();
    const timer = window.setTimeout(evaluateViewport, 200);
    window.addEventListener("resize", evaluateViewport);
    window.addEventListener("orientationchange", evaluateViewport);

    const handleBeforePrint = () => {
      suspendedForPrintRef.current = true;
      clearDocumentZoom();
    };
    const handleAfterPrint = () => {
      suspendedForPrintRef.current = false;
      evaluateViewport();
    };

    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", evaluateViewport);
      window.removeEventListener("orientationchange", evaluateViewport);
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [clearDocumentZoom, evaluateViewport]);

  const handleToggleMobileZoom = () => {
    const next = !isZoomActive;
    setIsZoomActive(next);
    try {
      if (next) {
        localStorage.setItem(STORAGE_AUTO_ZOOM_KEY, "1");
      } else {
        localStorage.removeItem(STORAGE_AUTO_ZOOM_KEY);
      }
    } catch {}

    if (next && rawViewportWidth >= 780) {
      applyDocumentZoom(rawViewportWidth);
    } else {
      clearDocumentZoom();
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem(STORAGE_DISMISSED_KEY, "1");
    } catch {}
  };

  if (!isTrapped || isDismissed) {
    return null;
  }

  return (
    <div
      className="no-print sticky top-0 z-[9999] w-full bg-amber-50 border-b-2 border-amber-300 text-slate-900 shadow-md px-4 py-3"
      role="region"
      aria-label="Mobile viewport recovery notice"
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className={`font-extrabold text-amber-950 leading-snug ${isZoomActive ? "text-xs sm:text-sm" : "text-lg sm:text-xl"}`}>
                ആപ്പ് ഫോണിൽ Desktop സൈസിലാണ് ({rawViewportWidth}px) തുറന്നിരിക്കുന്നത്
              </p>
              <p className={`text-amber-900/90 mt-0.5 leading-relaxed ${isZoomActive ? "text-[11px]" : "text-sm sm:text-base"}`}>
                Chrome സൈറ്റ് സെറ്റിംഗ്സിൽ Desktop mode സേവ് ആയതിനാലാണ് ചെറുതായി കാണുന്നത്.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close notice"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMobileZoom}
            className={`min-h-[42px] px-4 rounded-xl font-extrabold flex items-center gap-2 transition cursor-pointer shadow-xs ${
              isZoomActive
                ? "bg-slate-800 hover:bg-slate-700 text-white text-xs"
                : "bg-emerald-600 hover:bg-emerald-500 text-white text-sm sm:text-base"
            }`}
          >
            {isZoomActive ? (
              <>
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>സാധാരണ വലിപ്പത്തിലേക്ക് മാറ്റുക</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span>മൊബൈൽ സൈസിലേക്ക് വലുതാക്കുക</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSteps((s) => !s)}
            className={`min-h-[42px] px-3.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-100/70 text-amber-950 font-bold flex items-center gap-1.5 cursor-pointer ${
              isZoomActive ? "text-xs" : "text-sm sm:text-base"
            }`}
          >
            <span>ശാശ്വതമായി ശരിയാക്കാൻ</span>
            {showSteps ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {showSteps && (
          <ol className={`bg-white/95 border border-amber-200 rounded-xl p-3 space-y-1.5 text-slate-800 list-decimal list-inside leading-relaxed ${isZoomActive ? "text-[11px]" : "text-sm sm:text-base"}`}>
            <li>
              <strong>Chrome</strong> തുറന്ന് മുകളിലെ <strong>⋮ (3 Dots) → Settings → Site settings → Desktop site</strong> തുറക്കുക.
            </li>
            <li>
              <strong>Desktop site</strong> ഓഫ് ആക്കുക (അല്ലെങ്കിൽ അവിടെയുള്ള ലിസ്റ്റിൽ നിന്ന് ഈ സൈറ്റ് നീക്കം ചെയ്യുക).
            </li>
            <li>
              ഫോണിൽ ഇൻസ്റ്റാൾ ചെയ്ത പഴയ ആപ്പ് <strong>Uninstall</strong> ചെയ്ത് Chrome വഴി വീണ്ടും <strong>Install App</strong> ചെയ്യുക.
            </li>
          </ol>
        )}
      </div>
    </div>
  );
};
