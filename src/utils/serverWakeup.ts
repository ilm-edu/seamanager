export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15_000
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export interface WakeupRetryOptions {
  maxRetries?: number;
  timeoutMs?: number;
  delaysMs?: number[];
  onStatusChange?: (statusText: string) => void;
}

/**
 * Resilient fetch wrapper that handles Cloud Run cold-start 502/503/504 responses
 * and transient network/timeout errors with exponential backoff.
 */
export async function fetchWithWakeupRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: WakeupRetryOptions = {}
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 4;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const delays = options.delaysMs ?? [1000, 2000, 4000, 6000];
  const onStatusChange = options.onStatusChange;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return fetchWithTimeout(input, init, timeoutMs);
    }
    try {
      if (attempt > 0 && onStatusChange) {
        onStatusChange(`സെർവർ സജീവമാക്കുന്നു (${attempt}/${maxRetries})... കണക്റ്റിംഗ്...`);
      }
      const res = await fetchWithTimeout(input, init, timeoutMs);
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries) {
        if (onStatusChange) {
          onStatusChange("സെർവർ സ്ലീപ്പിലാണ്, ഉണർത്തുന്നു... കണക്റ്റിംഗ്...");
        }
        await new Promise((r) => setTimeout(r, delays[attempt] ?? 4000));
        continue;
      }
      return res;
    } catch (err) {
      if (init.signal?.aborted || attempt >= maxRetries) {
        throw err;
      }
      if (onStatusChange) {
        onStatusChange("നെറ്റ്‌വർക്ക് കണക്ഷൻ പരിശോധിക്കുന്നു... കണക്റ്റിംഗ്...");
      }
      await new Promise((r) => setTimeout(r, delays[attempt] ?? 4000));
    }
  }
  return fetchWithTimeout(input, init, timeoutMs);
}

let inFlightServerWakeup: Promise<boolean> | null = null;
let lastServerWakeupAt = 0;

/**
 * Silent, deduplicated background wake-up ping to /api/health (zero Firestore reads).
 * Throttled once per 60s so PWA/cached launches wake the Cloud Run container immediately.
 */
export function wakeUpServerInBackground(force = false): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.resolve(false);
  }
  if (inFlightServerWakeup) return inFlightServerWakeup;
  const now = Date.now();
  if (!force && now - lastServerWakeupAt < 60_000) {
    return Promise.resolve(true);
  }

  inFlightServerWakeup = (async () => {
    try {
      const res = await fetchWithWakeupRetry(
        "/api/health",
        { method: "GET", cache: "no-store" },
        { maxRetries: 4, timeoutMs: 12_000, delaysMs: [1000, 2000, 4000, 6000] }
      );
      if (res.ok) {
        lastServerWakeupAt = Date.now();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inFlightServerWakeup = null;
    }
  })();

  return inFlightServerWakeup;
}
