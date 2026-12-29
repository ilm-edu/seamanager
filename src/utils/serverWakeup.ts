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
        onStatusChange(`കണക്ഷൻ വീണ്ടും ശ്രമിക്കുന്നു (${attempt}/${maxRetries})...`);
      }
      const res = await fetchWithTimeout(input, init, timeoutMs);
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries) {
        if (onStatusChange) {
          onStatusChange("കണക്ഷൻ വീണ്ടും ശ്രമിക്കുന്നു...");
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

/**
 * Zero-server mode no-op retained for backward import compatibility.
 */
export function wakeUpServerInBackground(_force = false): Promise<boolean> {
  return Promise.resolve(false);
}
