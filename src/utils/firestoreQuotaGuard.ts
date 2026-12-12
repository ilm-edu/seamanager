export const FIRESTORE_QUOTA_PAUSE_KEY = "firestore_write_quota_paused_until_v1";
export const FIRESTORE_QUOTA_EVENT = "firestore-quota-exceeded";

let memoryPausedUntilMs = 0;
let lastDispatchedSessionAt = 0;

/**
 * Computes the next midnight in America/Los_Angeles (Pacific Time),
 * when Firebase Spark-tier daily write unit quotas reset.
 */
export function computeNextPacificMidnightMs(nowMs = Date.now()): number {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = dtf.formatToParts(new Date(nowMs));
    const getNum = (t: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === t)?.value || 0);
    const ptHour = getNum("hour") % 24;
    const ptMin = getNum("minute");
    const ptSec = getNum("second");
    const elapsedTodayMs = ((ptHour * 60 + ptMin) * 60 + ptSec) * 1000;
    const msUntilMidnight = Math.max(60_000, 24 * 60 * 60 * 1000 - elapsedTodayMs);
    return nowMs + msUntilMidnight + 60_000; // +1m safety buffer past midnight PT
  } catch {
    return nowMs + 12 * 60 * 60 * 1000;
  }
}

export function extractErrorMessage(err: unknown): string {
  if (!err) return "";
  if (typeof err === "string") return err;
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return `${code ? String(code) + " " : ""}${err.message || ""}`;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export function isFirestoreQuotaError(err: unknown): boolean {
  const raw = extractErrorMessage(err).toLowerCase();
  if (!raw) return false;
  return (
    raw.includes("resource-exhausted") ||
    raw.includes("quota limit exceeded") ||
    raw.includes("free daily write units") ||
    raw.includes("quota exceeded for quota metric")
  );
}

export function isFirestoreWritesPaused(): boolean {
  const now = Date.now();
  if (memoryPausedUntilMs > now) return true;
  if (typeof window === "undefined") return false;
  try {
    const stored = Number(localStorage.getItem(FIRESTORE_QUOTA_PAUSE_KEY) || "0");
    if (Number.isFinite(stored) && stored > now) {
      memoryPausedUntilMs = stored;
      return true;
    }
    if (stored > 0 && stored <= now) {
      localStorage.removeItem(FIRESTORE_QUOTA_PAUSE_KEY);
    }
  } catch {}
  return false;
}

export function getFirestoreQuotaPauseInfo(): {
  paused: boolean;
  pausedUntilMs: number | null;
  resetTimeLocal: string;
} {
  const paused = isFirestoreWritesPaused();
  const until = paused && memoryPausedUntilMs > Date.now() ? memoryPausedUntilMs : null;
  let resetTimeLocal = "Midnight Pacific Time";
  if (until) {
    try {
      resetTimeLocal = new Date(until).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {}
  }
  return {
    paused,
    pausedUntilMs: until,
    resetTimeLocal,
  };
}

export function clearFirestoreQuotaPause(): void {
  memoryPausedUntilMs = 0;
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(FIRESTORE_QUOTA_PAUSE_KEY);
      window.dispatchEvent(
        new CustomEvent(FIRESTORE_QUOTA_EVENT, {
          detail: { paused: false, pausedUntilMs: null },
        })
      );
    } catch {}
  }
}

export function tripFirestoreQuotaCircuitBreaker(err?: unknown): void {
  const nextMidnight = computeNextPacificMidnightMs();
  memoryPausedUntilMs = Math.max(memoryPausedUntilMs, nextMidnight);

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(FIRESTORE_QUOTA_PAUSE_KEY, String(memoryPausedUntilMs));
    } catch {}

    const now = Date.now();
    if (now - lastDispatchedSessionAt > 5000) {
      lastDispatchedSessionAt = now;
      console.warn(
        "Firestore daily free write quota reached. Background cloud writes paused until Pacific midnight; local and portal server persistence remain active.",
        extractErrorMessage(err)
      );
      try {
        window.dispatchEvent(
          new CustomEvent(FIRESTORE_QUOTA_EVENT, {
            detail: {
              paused: true,
              pausedUntilMs: memoryPausedUntilMs,
            },
          })
        );
      } catch {}
    }
  }
}

/**
 * Fast synchronous dual 32-bit FNV-1a digest for compact localStorage deduplication fingerprints.
 */
export function computeFastDigest(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const len = input.length;
  for (let i = 0; i < len; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i & 0xff) << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${len.toString(36)}_${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
}
