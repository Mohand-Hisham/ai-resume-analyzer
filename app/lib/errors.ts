const NO_MATCH = "That email and password don't match. If you signed up with Google, use the Google button.";
const FRIENDLY: Record<string, string> = {
  "auth/invalid-credential": NO_MATCH,
  "auth/user-not-found": NO_MATCH,
  "auth/wrong-password": NO_MATCH,
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/email-already-in-use": "There is already an account with this email. Sign in instead, or use Google if that's how you signed up.",
  "auth/weak-password": "Use at least 8 characters for the password.",
  "auth/password-does-not-meet-requirements": "Use a longer password with a mix of characters.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "We couldn't reach the sign-in service. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/unauthorized-domain": "Sign-in isn't set up for this web address yet.",
  "auth/operation-not-allowed": "This way of signing in isn't turned on yet.",
  "permission-denied": "You don't have access to that. Try signing out and in again.",
  "resource-exhausted": "Today's free storage limit was reached. Try again tomorrow.",
  unavailable: "We couldn't reach the storage service. Check your connection and try again.",
};

export function errorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  const e = err as { code?: unknown; message?: unknown } | null;
  if (typeof e?.code === "string") {
    if (FRIENDLY[e.code]) return FRIENDLY[e.code];
    if (e.code.startsWith("auth/")) return "Sign-in didn't work. Please try again.";
  }
  return typeof e?.message === "string" && e.message ? e.message : "Something went wrong. Please try again.";
}
