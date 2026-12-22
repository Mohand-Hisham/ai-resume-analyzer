import { Link2 } from "lucide-react";
import { useId, useState } from "react";
import { cleanJob } from "~/lib/ai";
import type { FetchedJob } from "~/lib/job-parse";
import { errorMessage } from "~/lib/errors";
import type { Job } from "~/lib/types";
import { ErrorNote, Spinner } from "./ui";

export const emptyJob = (): Job => ({ title: "", company: "", location: "", description: "", url: "" });
/** A job is usable once there is something to compare with. */
export const readyJob = (j: Job): Job | null =>
  j.description.trim().length >= 40 ? { ...j, description: j.description.trim() } : null;

export default function JobInput({ job, onChange }: { job: Job; onChange: (j: Job) => void }) {
  const id = useId();
  const [link, setLink] = useState(job.url);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [manual, setManual] = useState(!!job.description);

  const load = async () => {
    setError("");
    setBusy("Opening the link");
    try {
      const res = await fetch("/api/job", { method: "POST", body: new URLSearchParams({ url: link.trim() }) });
      const data = (await res.json()) as { job?: FetchedJob; error?: string };
      if (!data.job) throw new Error(data.error);
      let { raw, ...found } = data.job;
      if (raw) {
        setBusy("Finding the job on the page");
        found = await cleanJob(found);
        if (!found.description)
          throw new Error("We couldn't find a job posting on that page. Paste the description instead.");
      }
      onChange(found);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy("");
      setManual(true);
    }
  };

  const text = (key: "title" | "company", label: string) => (
    <div>
      <label className="label" htmlFor={id + key}>{label}</label>
      <input id={id + key} className="field" value={job[key]} onChange={(e) => onChange({ ...job, [key]: e.target.value })} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor={id + "link"}>Job link</label>
        <div className="flex gap-2 max-sm:flex-col">
          <input
            id={id + "link"}
            className="field"
            inputMode="url"
            placeholder="https://www.linkedin.com/jobs/view/..."
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (link.trim() && !busy) void load();
            }}
          />
          <button type="button" className="btn btn-secondary shrink-0" disabled={!link.trim() || !!busy} onClick={load}>
            {busy ? <Spinner /> : <Link2 className="size-4" aria-hidden />} Read job
          </button>
        </div>
        <p className="mt-1.5 text-sm text-muted" aria-live="polite">
          {busy ? `${busy}...` : "Some sites block this. If yours does, paste the description instead."}
        </p>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {manual ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("title", "Job title")}
            {text("company", "Company")}
          </div>
          <div>
            <label className="label" htmlFor={id + "desc"}>Job description</label>
            <textarea
              id={id + "desc"}
              className="field"
              rows={9}
              placeholder="Paste the full posting, including requirements"
              value={job.description}
              onChange={(e) => onChange({ ...job, description: e.target.value })}
            />
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-quiet btn-sm -ml-3" onClick={() => setManual(true)}>
          Paste the description instead
        </button>
      )}
    </div>
  );
}
