import React, { useState } from 'react';

interface PwaUpdateBannerProps {
  visible: boolean;
  onUpdate: () => Promise<void> | void;
  onDismiss: () => void;
}

export const PwaUpdateBanner: React.FC<PwaUpdateBannerProps> = ({
  visible,
  onUpdate,
  onDismiss,
}) => {
  const [isUpdating, setIsUpdating] = useState(false);

  if (!visible) return null;

  const handleRefreshClick = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      await onUpdate();
    } catch {
      setIsUpdating(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-[9999] print:hidden pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-emerald-700/40 bg-emerald-950/95 px-4 py-3 text-white shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
          <p className="text-xs sm:text-sm font-medium leading-snug text-emerald-50">
            പുതിയ അപ്ഡേറ്റ് ലഭ്യമാണ്, പുതുക്കുക
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRefreshClick}
            disabled={isUpdating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-emerald-950 shadow-sm hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60 transition cursor-pointer"
          >
            <svg
              className={`h-3.5 w-3.5 ${isUpdating ? 'animate-spin' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            {isUpdating ? 'പുതുക്കുന്നു...' : 'പുതുക്കുക'}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            disabled={isUpdating}
            aria-label="അടയ്ക്കുക"
            title="പിന്നീട്"
            className="rounded-lg p-1.5 text-emerald-300 hover:bg-emerald-900/70 hover:text-white disabled:opacity-50 transition cursor-pointer"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
