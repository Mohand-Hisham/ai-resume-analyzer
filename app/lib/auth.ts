import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { create } from "zustand";
import { firebase, isConfigured } from "./firebase";

export interface User {
  uid: string;
  email: string;
}

interface AuthStore {
  status: "loading" | "signed-in" | "signed-out" | "unavailable";
  user: User | null;
  init: () => void;
}

export const useAuth = create<AuthStore>((set) => {
  let started = false;
  return {
    status: "loading",
    user: null,
    init: () => {
      if (started) return;
      started = true;
      if (!isConfigured) return set({ status: "unavailable" });
      onAuthStateChanged(
        firebase().auth,
        (u) => set(u ? { status: "signed-in", user: { uid: u.uid, email: u.email ?? "" } } : { status: "signed-out", user: null }),
        () => set({ status: "unavailable" })
      );
    },
  };
});

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(firebase().auth, provider);
  } catch (err) {
    const code = (err as { code?: string }).code ?? "";
    // Closing the Google window is a choice, not an error.
    if (!/popup-closed-by-user|cancelled-popup-request/.test(code)) throw err;
  }
}
export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(firebase().auth, email, password);
export const createAccount = (email: string, password: string) =>
  createUserWithEmailAndPassword(firebase().auth, email, password);
export const resetPassword = async (email: string) => {
  try {
    await sendPasswordResetEmail(firebase().auth, email);
  } catch (err) {
    // Don't reveal which emails have accounts.
    if ((err as { code?: string }).code !== "auth/user-not-found") throw err;
  }
};
export const logOut = () => signOut(firebase().auth);

export async function idToken(): Promise<string> {
  const user = firebase().auth.currentUser;
  if (!user) throw new Error("Sign in again to continue.");
  return user.getIdToken();
}
