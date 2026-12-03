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
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  doc,
  getDocFromServer,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Configure Firestore SDK log level to prevent connection retry warnings from spamming the console
try {
  setLogLevel("error");
} catch {}

// Ignore transient background IndexedDB "Database is closing/hidden" and offline fallback warnings in preview iframes
if (typeof window !== "undefined") {
  const isTransientFirestoreOfflineNotice = (text: string): boolean =>
    text.includes("Could not reach Cloud Firestore backend") ||
    text.includes("client will operate in offline mode") ||
    (text.includes("@firebase/firestore") && text.includes("code=unavailable"));

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const joined = args
      .map((a) => (typeof a === "string" ? a : a instanceof Error ? a.message : ""))
      .join(" ");
    if (isTransientFirestoreOfflineNotice(joined)) {
      console.warn("Handled transient Firestore offline/reconnect notice:", joined);
      return;
    }
    origConsoleError(...args);
  };

  window.addEventListener("unhandledrejection", (event) => {
    const reasonStr = event?.reason?.message || event?.reason?.toString?.() || "";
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

// Initialize Firestore with robust local offline cache and auto-detected long polling for reliable iframe & proxy streaming
let firestoreDb;
try {
  firestoreDb = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      experimentalAutoDetectLongPolling: true,
    },
    firebaseConfig.firestoreDatabaseId || undefined
  );
} catch (err) {
  firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId || undefined);
}

export const db = firestoreDb;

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
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

if (typeof window !== "undefined") {
  void testConnection();
}

export default app;
