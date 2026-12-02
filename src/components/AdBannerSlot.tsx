import React, { useEffect, useRef, useState } from "react";

interface AdBannerSlotProps {
  placement?: "all" | "parent_portals" | "admin_usthad" | "print_interstitial";
  moduleKey?: string;
  isAdFree?: boolean;
  allowAdSense?: boolean;
  className?: string;
  variant?: "banner" | "card" | "compact";
  adminWhatsApp?: string;
}

export default function AdBannerSlot({
  isAdFree = false,
  allowAdSense = true,
  className = "",
}: AdBannerSlotProps) {
  if (isAdFree || !allowAdSense) return null;

  const [adBlocked, setAdBlocked] = useState(false);
  const adsensePushedRef = useRef(false);

  useEffect(() => {
    if (!adsensePushedRef.current) {
      adsensePushedRef.current = true;
      try {
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
      } catch {}
    }

    const t = setTimeout(() => {
      const insEl = document.querySelector(".adsbygoogle");
      if (insEl && (insEl.getAttribute("data-ad-status") === "unfilled" || insEl.childElementCount === 0)) {
        if (typeof (window as any).adsbygoogle === "undefined") {
          setAdBlocked(true);
        }
      }
    }, 2500);
    return () => clearTimeout(t);
  }, []);

  if (adBlocked) return null;

  return (
    <div className={`my-2 p-3 bg-white border border-stone-200 rounded-2xl text-center overflow-hidden shadow-2xs ${className}`}>
      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-mono mb-1.5 flex items-center justify-between">
        <span>Advertisement</span>
        <span>Google Ads</span>
      </div>
      <ins
        className="adsbygoogle"
        style={{ display: "block", minHeight: "90px" }}
        data-ad-client="ca-pub-8297291582513022"
        data-ad-format="auto"
        data-full-width-responsive="true"
      ></ins>
    </div>
  );
}
