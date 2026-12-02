import { auth } from "../firebase";

export async function getFirebaseAuthHeaders(
  includeContentType = true
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const user = auth?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      if (user.email) {
        headers["x-admin-email"] = user.email.toLowerCase();
      }
    }
  } catch (err) {
    console.warn("Could not retrieve Firebase ID token:", err);
  }

  return headers;
}

/**
 * Returns HTTP headers with the currently signed-in Firebase user's ID Token
 * for server-side SuperAdmin verification.
 */
export async function getSuperAdminAuthHeaders(
  includeContentType = true
): Promise<Record<string, string>> {
  return getFirebaseAuthHeaders(includeContentType);
}
