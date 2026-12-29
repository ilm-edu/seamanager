import React, { useEffect, useState } from "react";
import { 
  AlertTriangle, 
  Trash2, 
  Sparkles, 
  RotateCcw, 
  Upload, 
  HelpCircle,
  X
} from "lucide-react";
import { Language } from "../translations";

export type ConfirmModalType = "danger" | "warning" | "info" | "success";

export interface ConfirmDialogOptions {
  title: string;
  titleEn?: string;
  message: string;
  messageEn?: string;
  subMessage?: string;
  subMessageEn?: string;
  confirmText?: string;
  confirmTextEn?: string;
  cancelText?: string;
  cancelTextEn?: string;
  type?: ConfirmModalType;
  icon?: "trash" | "sparkles" | "warning" | "restore" | "upload" | "help";
  requireConfirmText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

interface ConfirmModalProps {
  isOpen: boolean;
  options: ConfirmDialogOptions | null;
  onClose: () => void;
  lang: Language;
}

export default function ConfirmModal({
  isOpen,
  options,
  onClose,
  lang
}: ConfirmModalProps) {
  const [typedText, setTypedText] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setTypedText("");
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !options) return null;

  const {
    title,
    titleEn,
    message,
    messageEn,
    subMessage,
    subMessageEn,
    confirmText,
    confirmTextEn,
    cancelText,
    cancelTextEn,
    type = "warning",
    icon = "warning",
    requireConfirmText,
    onConfirm
  } = options;

  const displayTitle = lang === "ml" ? title : (titleEn || title);
  const displayMessage = lang === "ml" ? message : (messageEn || message);
  const displaySubMessage = lang === "ml" ? subMessage : (subMessageEn || subMessage);
  const displayConfirmText = lang === "ml" 
    ? (confirmText || "അതെ, തുടരുക") 
    : (confirmTextEn || confirmText || "Yes, Proceed");
  const displayCancelText = lang === "ml" 
    ? (cancelText || "റദ്ദാക്കുക") 
    : (cancelTextEn || cancelText || "Cancel");

  const isConfirmBlocked = Boolean(requireConfirmText && typedText.trim() !== requireConfirmText);

  const getThemeStyles = () => {
    switch (type) {
      case "danger":
        return {
          iconBg: "bg-rose-50 text-rose-600 border-rose-200",
          confirmBtn: "bg-rose-600 hover:bg-rose-700 text-white shadow-sm focus:ring-rose-300",
          border: "border-rose-200"
        };
      case "info":
      case "success":
        return {
          iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200",
          confirmBtn: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm focus:ring-emerald-300",
          border: "border-emerald-200"
        };
      case "warning":
      default:
        return {
          iconBg: "bg-amber-50 text-amber-600 border-amber-200",
          confirmBtn: "bg-amber-600 hover:bg-amber-700 text-white shadow-sm focus:ring-amber-300",
          border: "border-amber-200"
        };
    }
  };

  const theme = getThemeStyles();

  const renderIcon = () => {
    switch (icon) {
      case "trash":
        return <Trash2 className="w-6 h-6 text-rose-600" />;
      case "sparkles":
        return <Sparkles className="w-6 h-6 text-emerald-600" />;
      case "restore":
        return <RotateCcw className="w-6 h-6 text-amber-600" />;
      case "upload":
        return <Upload className="w-6 h-6 text-slate-700" />;
      case "help":
        return <HelpCircle className="w-6 h-6 text-sky-600" />;
      case "warning":
      default:
        return <AlertTriangle className="w-6 h-6 text-amber-600" />;
    }
  };

  const handleConfirmClick = () => {
    if (isConfirmBlocked) return;
    onConfirm();
    setTypedText("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in no-print"
      onClick={onClose}
    >
      <div 
        className={`bg-white rounded-3xl shadow-2xl border ${theme.border} max-w-md w-full max-h-[92vh] overflow-y-auto text-slate-800 animate-in zoom-in-95`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border shrink-0 ${theme.iconBg}`}>
              {renderIcon()}
            </div>
            <h3 id="confirm-modal-title" className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
              {displayTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition cursor-pointer shrink-0"
            aria-label={lang === "ml" ? "അടയ്ക്കുക" : "Close"}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-3 space-y-3">
          <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
            {displayMessage}
          </p>

          {displaySubMessage && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 font-medium">
              {displaySubMessage}
            </div>
          )}

          {requireConfirmText && (
            <div className="space-y-1.5 pt-1">
              <label htmlFor="confirm-modal-typed-input" className="block text-xs font-bold text-slate-700">
                {lang === "ml"
                  ? <>സ്ഥിരീകരിക്കാൻ <span className="font-mono text-rose-700">{requireConfirmText}</span> എന്ന് ടൈപ്പ് ചെയ്യുക:</>
                  : <>Type <span className="font-mono text-rose-700">{requireConfirmText}</span> to confirm:</>}
              </label>
              <input
                id="confirm-modal-typed-input"
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder={requireConfirmText}
                autoComplete="off"
                className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-sm text-slate-900 outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-5 pt-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm rounded-xl border border-slate-300 transition cursor-pointer"
          >
            {displayCancelText}
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={isConfirmBlocked}
            className={`min-h-[44px] px-5 py-2 font-bold text-xs sm:text-sm rounded-xl transition cursor-pointer focus:ring-2 outline-none disabled:opacity-45 disabled:cursor-not-allowed ${theme.confirmBtn}`}
          >
            {displayConfirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

