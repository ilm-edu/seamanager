import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getAuth,
  browserLocalPersistence,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  type Auth,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  doc,
  getDocFromServer,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import {
  isFirestoreQuotaError,
  tripFirestoreQuotaCircuitBreaker,
} from "./utils/firestoreQuotaGuard";

// Configure Firestore SDK log level to prevent connection retry warnings from spamming the console
try {
  setLogLevel("error");
} catch {}

// Ignore transient background IndexedDB/offline notices and guard against daily free-tier write quota retry loops
if (typeof window !== "undefined") {
  const isTransientFirestoreOfflineNotice = (text: string): boolean =>
    text.includes("Could not reach Cloud Firestore backend") ||
    text.includes("client will operate in offline mode") ||
    (text.includes("@firebase/firestore") && text.includes("code=unavailable"));

  const isFirestoreQuotaOrBackoffNotice = (text: string): boolean =>
    isFirestoreQuotaError(text) ||
    (text.includes("@firebase/firestore") &&
      text.includes("Using maximum backoff delay to prevent overloading the backend"));

  let loggedQuotaWarnOnce = false;
  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const joined = args
      .map((a) => (typeof a === "string" ? a : a instanceof Error ? a.message : ""))
      .join(" ");
    if (isFirestoreQuotaOrBackoffNotice(joined)) {
      tripFirestoreQuotaCircuitBreaker(joined);
      if (!loggedQuotaWarnOnce) {
        loggedQuotaWarnOnce = true;
        console.warn("Firestore free-tier write quota reached; cloud writes paused until reset:", joined);
      }
      return;
    }
    if (isTransientFirestoreOfflineNotice(joined)) {
      console.warn("Handled transient Firestore offline/reconnect notice:", joined);
      return;
    }
    origConsoleError(...args);
  };

  window.addEventListener("unhandledrejection", (event) => {
    const reasonStr = event?.reason?.message || event?.reason?.toString?.() || "";
    if (isFirestoreQuotaOrBackoffNotice(reasonStr)) {
      event.preventDefault();
      tripFirestoreQuotaCircuitBreaker(reasonStr);
      return;
    }
    if (
      reasonStr.includes("Database is closing/hidden") ||
      reasonStr.includes("IndexedDB") ||
      reasonStr.includes("Could not reach Cloud Firestore backend") ||
      reasonStr.includes("code=unavailable") ||
      reasonStr.includes("client will operate in offline mode") ||
      reasonStr.includes("The operation could not be completed")
    ) {
      event.preventDefault();
      console.warn("Handled background IndexedDB/Offline Firestore notice:", reasonStr);
    }
  });

  window.addEventListener("error", (event) => {
    const errorMsg = event?.message || "";
    if (isFirestoreQuotaOrBackoffNotice(errorMsg)) {
      event.preventDefault();
      tripFirestoreQuotaCircuitBreaker(errorMsg);
      return;
    }
    if (
      errorMsg.includes("Database is closing/hidden") ||
      errorMsg.includes("Could not reach Cloud Firestore backend") ||
      errorMsg.includes("code=unavailable") ||
      errorMsg.includes("client will operate in offline mode") ||
      errorMsg.includes("The operation could not be completed")
    ) {
      event.preventDefault();
      console.warn("Handled global offline Firestore warning:", errorMsg);
    }
  });
}

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth without IndexedDBLocalPersistence (prevents "Database is closing/hidden" in preview iframes)
let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: [browserLocalPersistence, inMemoryPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
} catch {
  auth = getAuth(app);
}

export { auth };

let dbInstance: any;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = dbInstance;

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return;
  }
  try {
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("fs_conn_checked_v1") === "1") {
      return;
    }
  } catch {}
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    try {
      if (typeof sessionStorage !== "undefined") sessionStorage.setItem("fs_conn_checked_v1", "1");
    } catch {}
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      // Retry once after connection settles to avoid false positives during initial iframe / proxy handshake
      try {
        await new Promise((res) => setTimeout(res, 1500));
        if (typeof navigator !== "undefined" && navigator.onLine === false) return;
        await getDocFromServer(doc(db, "test", "connection"));
        try {
          if (typeof sessionStorage !== "undefined") sessionStorage.setItem("fs_conn_checked_v1", "1");
        } catch {}
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes("the client is offline") &&
          navigator.onLine !== false
        ) {
          console.error("Please check your Firebase configuration.");
        }
      }
    }
  }
}

if (typeof window !== "undefined") {
  setTimeout(() => {
    void testConnection();
  }, 1000);
}

export default app;
