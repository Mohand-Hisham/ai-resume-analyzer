import { useState } from "react";
import { ErrorNote, PageHeader, Spinner } from "~/components/ui";
import { logOut, useAuth } from "~/lib/auth";
import { errorMessage } from "~/lib/errors";
import { deleteEverything } from "~/lib/storage";

export const meta = () => [{ title: "Settings | Resumind" }];

export default function Settings() {
  const user = useAuth((s) => s.user);
  const [state, setState] = useState<"" | "busy" | "done">("");
  const [error, setError] = useState("");
  const wipe = async () => {
    if (!confirm("Delete all your CVs and reviews? This can't be undone.")) return;
    setState("busy");
    setError("");
    try {
      await deleteEverything();
      setState("done");
    } catch (e) {
      setError(errorMessage(e));
      setState("");
    }
  };
  return (
    <>
      <PageHeader title="Settings" />
      <div className="panel max-w-2xl divide-y divide-line">
        <section className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div><h2 className="font-semibold">Account</h2><p className="text-muted">Signed in as {user?.email}</p></div>
          <button className="btn btn-secondary" onClick={() => logOut().catch((e) => setError(errorMessage(e)))}>Sign out</button>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div><h2 className="font-semibold">Delete my data</h2><p className="text-muted">Removes every CV and review. Your account stays open.</p></div>
          <button className="btn bg-bad text-white hover:bg-[#8f1d17]" onClick={wipe} disabled={state === "busy"}>{state === "busy" && <Spinner />} Delete everything</button>
          {state === "done" && <p role="status" className="w-full text-good">Everything was deleted.</p>}
          <ErrorNote>{error}</ErrorNote>
        </section>
      </div>
    </>
  );
}
