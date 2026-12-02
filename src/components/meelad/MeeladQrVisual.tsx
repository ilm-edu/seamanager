import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface MeeladQrVisualProps {
  value: string;
  size?: number;
  className?: string;
  caption?: string;
}

export const MeeladQrVisual: React.FC<MeeladQrVisualProps> = ({
  value,
  size = 96,
  className = "",
  caption,
}) => {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl("");
      return;
    }
    QRCode.toDataURL(value, {
      width: Math.max(160, size * 2),
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <div
        className="bg-white p-1 rounded-lg border border-slate-200 flex items-center justify-center overflow-hidden shrink-0"
        style={{ width: size, height: size }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={caption || "QR Code"}
            className="w-full h-full object-contain block"
          />
        ) : (
          <div className="w-full h-full bg-slate-100 animate-pulse rounded" />
        )}
      </div>
      {caption && (
        <span className="text-[9px] font-bold text-slate-600 mt-1 text-center leading-tight">
          {caption}
        </span>
      )}
    </div>
  );
};
