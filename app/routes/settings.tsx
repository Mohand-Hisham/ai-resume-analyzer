import { useState } from "react";
import { ErrorNote, PageHeader, Spinner } from "~/components/ui";
import { errorMessage, useAuth } from "~/lib/puter";
import { deleteEverything } from "~/lib/storage";

export const meta = () => [{ title: "Settings | Resumind" }];

export default function Settings() {
  const { user, signOut } = useAuth();
  const [state, setState] = useState<"" | "busy" | "done">("");
  const [error, setError] = useState("");
  const wipe = async () => {
    if (!confirm("Delete all CVs, reviews and uploaded files? This can't be undone.")) return;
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
          <div><h2 className="font-semibold">Account</h2><p className="text-muted">Signed in as {user?.username}</p></div>
          <button className="btn btn-secondary" onClick={signOut}>Sign out</button>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div><h2 className="font-semibold">Delete my data</h2><p className="text-muted">Removes every CV, review and uploaded file.</p></div>
          <button className="btn bg-bad text-white hover:bg-[#8f1d17]" onClick={wipe} disabled={state === "busy"}>{state === "busy" && <Spinner />} Delete everything</button>
          {state === "done" && <p role="status" className="w-full text-good">Everything was deleted.</p>}
          <ErrorNote>{error}</ErrorNote>
        </section>
      </div>
    </>
  );
}
