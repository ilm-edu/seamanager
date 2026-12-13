import { auth } from "../firebase";

export const DEVICE_SESSION_TOKEN_KEY = "madrasa_device_session_token";
export const DEVICE_SESSION_ID_KEY = "madrasa_local_device_id";
export const DEVICE_REVOKED_EVENT = "madrasa-device-revoked";

export function getStoredDeviceSessionToken(): string {
  try {
    return (typeof window !== "undefined" && localStorage.getItem(DEVICE_SESSION_TOKEN_KEY)) || "";
  } catch {
    return "";
  }
}

export function getStoredLocalDeviceId(): string {
  try {
    return (typeof window !== "undefined" && localStorage.getItem(DEVICE_SESSION_ID_KEY)) || "";
  } catch {
    return "";
  }
}

export function saveStoredDeviceSessionCredentials(token: string, deviceId?: string): void {
  try {
    if (typeof window === "undefined") return;
    if (token) localStorage.setItem(DEVICE_SESSION_TOKEN_KEY, token);
    if (deviceId) localStorage.setItem(DEVICE_SESSION_ID_KEY, deviceId);
  } catch {}
}

export function saveStoredLocalDeviceId(deviceId: string): void {
  try {
    if (typeof window !== "undefined" && deviceId) {
      localStorage.setItem(DEVICE_SESSION_ID_KEY, deviceId);
    }
  } catch {}
}

export function clearStoredDeviceSessionCredentials(): void {
  try {
    if (typeof window === "undefined") return;
    localStorage.removeItem(DEVICE_SESSION_TOKEN_KEY);
    localStorage.removeItem(DEVICE_SESSION_ID_KEY);
  } catch {}
}

export function dispatchDeviceRevokedSignal(): void {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(DEVICE_REVOKED_EVENT));
    }
  } catch {}
}

export async function withAsyncTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = "Request timed out",
  timeoutCode = "timeout"
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timerId = setTimeout(() => {
      const err: any = new Error(timeoutMessage);
      err.code = timeoutCode;
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}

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

export async function getFirebaseAuthHeaders(
  includeContentType = true
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers["Content-Type"] = "application/json";
  }

  const localDeviceId = getStoredLocalDeviceId();
  if (localDeviceId) {
    headers["x-device-id"] = localDeviceId;
  }

  try {
    const user = auth?.currentUser;
    if (user) {
      const token = await withAsyncTimeout(user.getIdToken(), 6_000, "Auth token timeout", "auth-timeout");
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      if (user.email) {
        headers["x-admin-email"] = user.email.toLowerCase();
      }
      return headers;
    }
  } catch (err) {
    console.warn("Could not retrieve Firebase ID token:", err);
  }

  // Fallback for QR-linked devices authenticated via server-verified Device Session Token
  const deviceToken = getStoredDeviceSessionToken();
  if (deviceToken) {
    headers["x-device-session"] = deviceToken;
    headers["Authorization"] = `Bearer ${deviceToken}`;
  }

  return headers;
}

/**
 * Returns HTTP headers with ONLY the currently signed-in Firebase user's ID Token
 * for strict server-side SuperAdmin / Accounts verification (never device token).
 */
export async function getSuperAdminAuthHeaders(
  includeContentType = true
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const user = auth?.currentUser;
    if (user) {
      const token = await withAsyncTimeout(user.getIdToken(), 6_000, "Auth token timeout", "auth-timeout");
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      if (user.email) {
        headers["x-admin-email"] = user.email.toLowerCase();
      }
    }
  } catch (err) {
    console.warn("Could not retrieve SuperAdmin Firebase ID token:", err);
  }

  return headers;
}
