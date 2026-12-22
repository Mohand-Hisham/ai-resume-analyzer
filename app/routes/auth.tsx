import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ErrorNote, Spinner } from "~/components/ui";
import { createAccount, resetPassword, signInWithEmail, signInWithGoogle, useAuth } from "~/lib/auth";
import { errorMessage } from "~/lib/errors";

export const meta = () => [{ title: "Sign in | Resumind" }];

const COPY = {
  in: { title: "Sign in to continue", button: "Sign in" },
  up: { title: "Create your account", button: "Create account" },
  reset: { title: "Reset your password", button: "Email me a link" },
} as const;

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export default function Auth() {
  const status = useAuth((s) => s.status);
  const [mode, setMode] = useState<keyof typeof COPY>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"" | "google" | "email">("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const wanted = params.get("next") ?? "";
  // Only follow paths inside this app.
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : "/dashboard";

  useEffect(() => {
    if (status === "signed-in") navigate(next, { replace: true });
  }, [status, next, navigate]);

  const run = async (kind: "google" | "email", action: () => Promise<unknown>) => {
    setBusy(kind);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run("email", async () => {
      if (mode === "in") await signInWithEmail(email.trim(), password);
      else if (mode === "up") await createAccount(email.trim(), password);
      else {
        await resetPassword(email.trim());
        setSent(true);
      }
    });
  };
  const change = (to: keyof typeof COPY) => {
    setMode(to);
    setError("");
    setSent(false);
  };
  const off = status !== "signed-out" || !!busy;
  const link = (to: keyof typeof COPY, label: string) => (
    <button type="button" className="min-h-11 font-semibold text-pen underline-offset-4 hover:underline" onClick={() => change(to)}>{label}</button>
  );

  return (
    <main className="grid min-h-dvh place-items-center bg-pen px-5 py-8">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8">
        <Link to="/" className="text-lg font-bold"><span className="marker">Resumind</span></Link>
        <h1 className="mt-8 text-3xl font-bold tracking-tight">{COPY[mode].title}</h1>
        <p className="mt-2 text-muted">
          {mode === "reset" ? "Enter your email and we'll send you a link to choose a new password." : "A free account keeps your CVs and reports private to you."}
        </p>
        <div className="mt-6 space-y-4">
          {mode !== "reset" && (
            <>
              <button className="btn btn-secondary w-full" disabled={off} onClick={() => run("google", signInWithGoogle)}>
                {busy === "google" ? <Spinner /> : <GoogleLogo />} Continue with Google
              </button>
              <div className="flex items-center gap-3 text-sm text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
            </>
          )}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="field" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "reset" && (
              <div>
                <label className="label" htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  className="field"
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  required
                  minLength={mode === "up" ? 8 : undefined}
                  aria-describedby={mode === "up" ? "password-hint" : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {mode === "up" && <p id="password-hint" className="mt-1.5 text-sm text-muted">At least 8 characters.</p>}
              </div>
            )}
            <ErrorNote>{status === "unavailable" ? "Accounts aren't available right now. Refresh the page or try again later." : error}</ErrorNote>
            {sent && <p role="status" className="rounded-lg bg-good-soft px-3 py-2.5 text-sm text-good">If there's an account for that email, a link is on its way. Check your spam folder too.</p>}
            <button className="btn btn-primary w-full" disabled={off}>
              {(busy === "email" || status === "loading") && <Spinner />} {COPY[mode].button}
            </button>
          </form>
          <div className="flex flex-wrap justify-between gap-x-4 text-[15px]">
            {mode === "in" ? <>{link("up", "Create an account")}{link("reset", "Forgot password?")}</> : link("in", mode === "up" ? "I already have an account" : "Back to sign in")}
          </div>
        </div>
      </div>
    </main>
  );
}
