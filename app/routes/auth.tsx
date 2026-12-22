import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ErrorNote, Spinner } from "~/components/ui";
import { useAuth } from "~/lib/puter";

export const meta = () => [{ title: "Sign in | Resumind" }];

export default function Auth() {
  const { status, error, signIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const wanted = params.get("next") ?? "";
  // Only follow paths inside this app.
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : "/dashboard";

  useEffect(() => {
    if (status === "signed-in") navigate(next, { replace: true });
  }, [status, next, navigate]);

  return (
    <main className="grid min-h-dvh place-items-center bg-pen px-5">
      <div className="w-full max-w-md rounded-2xl bg-white p-8">
        <Link to="/" className="text-lg font-bold"><span className="marker">Resumind</span></Link>
        <h1 className="mt-8 text-3xl font-bold tracking-tight">Sign in to continue</h1>
        <p className="mt-2 text-muted">
          Resumind uses a free Puter account to store your CVs and run the AI. Your files stay in your own account.
        </p>
        <div className="mt-6 space-y-3">
          <button
            className="btn btn-primary w-full"
            disabled={status !== "signed-out" || busy}
            onClick={async () => {
              setBusy(true);
              await signIn();
              setBusy(false);
            }}
          >
            {(status === "loading" || busy) && <Spinner />} Continue with Puter
          </button>
          <ErrorNote>
            {status === "unavailable" ? "The sign-in service didn't load. Check your connection or ad blocker, then refresh." : error}
          </ErrorNote>
        </div>
      </div>
    </main>
  );
}
