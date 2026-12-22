import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import { type Auth, connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, type Firestore, getFirestore } from "firebase/firestore/lite";

// These values identify the project and are public by design.
// Access is controlled by firestore.rules, not by hiding them.
const env = import.meta.env;
const projectId: string = env.VITE_FIREBASE_PROJECT_ID ?? "";
const apiKey: string = env.VITE_FIREBASE_API_KEY ?? "";

export const isConfigured = !!(projectId && apiKey);

let services: { auth: Auth; db: Firestore } | undefined;

/** Browser only. */
export function firebase() {
  if (services) return services;
  if (typeof window === "undefined" || !isConfigured)
    throw new Error("Accounts aren't set up on this site yet.");
  const app: FirebaseApp =
    getApps()[0] ??
    initializeApp({
      apiKey,
      projectId,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    });
  services = { auth: getAuth(app), db: getFirestore(app) };
  if (env.VITE_FIREBASE_EMULATOR) {
    connectAuthEmulator(services.auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(services.db, "127.0.0.1", 8080);
  }
  return services;
}
