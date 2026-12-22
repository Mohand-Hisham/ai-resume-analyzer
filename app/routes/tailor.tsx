import { AlertTriangle } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import CvSource, { importFile, type Picked } from "~/components/CvSource";
import JobInput, { emptyJob, readyJob } from "~/components/JobInput";
import { ErrorNote, PageHeader, Steps } from "~/components/ui";
import { parseCv, tailor } from "~/lib/ai";
import { applyChanges, type Change } from "~/lib/cv";
import { errorMessage } from "~/lib/errors";
import { getAnalysis, getCv, saveCv } from "~/lib/storage";
import type { Analysis, CvData, Job } from "~/lib/types";
import { cn, generateUUID } from "~/lib/utils";

export const meta = () => [{ title: "Tailor to a job | Resumind" }];

interface Result {
  cv: CvData;
  name: string;
  job: Job;
  changes: Change[];
  gaps: string[];
}

export default function Tailor() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [source, setSource] = useState<Picked>({ cvId: params.get("cv") ?? "", file: null });
  const [review, setReview] = useState<Analysis | null>(null);
  const [job, setJob] = useState(emptyJob);
  const [jobKey, setJobKey] = useState(0);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  // Carry over the job when coming from a report or from the builder.
  useEffect(() => {
    const useJob = (j: Job | null | undefined) => {
      if (!j) return;
      setJob(j);
      setJobKey((k) => k + 1);
    };
    const fail = (e: unknown) => setError(errorMessage(e));
    const r = params.get("review");
    const c = params.get("cv");
    if (r)
      getAnalysis(r).then((a) => {
        if (a?.text) setReview(a);
        useJob(a?.job);
      }).catch(fail);
    else if (c) getCv(c).then((d) => useJob(d?.job)).catch(fail);
  }, [params]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const target = readyJob(job);
    if (!review && !source.cvId && !source.file) return setError("Choose a CV first.");
    if (!target) return setError("Add a job link or paste the full job description.");
    setError("");
    try {
      setStep(0);
      let cv: CvData;
      let name: string;
      if (review) {
        cv = await parseCv(review.text);
        name = review.fileName;
      } else if (source.cvId) {
        const doc = await getCv(source.cvId);
        if (!doc) throw new Error("That CV no longer exists.");
        cv = doc.data;
        name = doc.name;
      } else {
        cv = await importFile(source.file!);
        name = source.file!.name;
      }
      setStep(1);
      const { changes, gaps } = await tailor(cv, target);
      setResult({ cv, name: name.replace(/\.(pdf|docx)$/i, ""), job: target, changes, gaps });
      // Anything we could not trace to the CV starts unticked.
      setAccepted(new Set(changes.filter((c) => !c.warnings.length).map((c) => c.id)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setStep(-1);
    }
  };

  const save = async () => {
    if (!result) return;
    setSaving(true);
    setError("");
    try {
      const id = generateUUID();
      const now = Date.now();
      await saveCv({
        id,
        name: `${result.name} - ${result.job.company || result.job.title || "tailored"}`,
        createdAt: now,
        updatedAt: now,
        data: applyChanges(result.cv, result.changes.filter((c) => accepted.has(c.id))),
        job: result.job,
      });
      navigate(`/builder/${id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  if (step >= 0)
    return (
      <div className="panel mx-auto mt-10 max-w-lg p-8">
        <h1 className="mb-6 text-2xl font-bold">Tailoring your CV</h1>
        <Steps steps={["Reading your CV", "Matching it to the job (about a minute)"]} current={step} />
      </div>
    );

  if (result)
    return (
      <>
        <PageHeader
          title="Review the changes"
          actions={
            <>
              <button className="btn btn-secondary" onClick={() => setResult(null)}>Back</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>Save as a new CV ({accepted.size} {accepted.size === 1 ? "change" : "changes"})</button>
            </>
          }
        >
          Untick anything that isn't accurate. Your original CV stays as it is.
        </PageHeader>
        <ErrorNote>{error}</ErrorNote>
        <div className="mt-4 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <ul className="space-y-4">
            {result.changes.map((c) => {
              const on = accepted.has(c.id);
              return (
                <li key={c.id} className={cn("panel p-5", on && "border-pen")}>
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-5 accent-pen"
                      checked={on}
                      onChange={() =>
                        setAccepted((s) => {
                          const n = new Set(s);
                          if (!n.delete(c.id)) n.add(c.id);
                          return n;
                        })
                      }
                    />
                    <span><span className="block font-semibold">{c.label}</span>{c.reason && <span className="block text-sm text-muted">{c.reason}</span>}</span>
                  </label>
                  {c.warnings.map((w) => (
                    <p key={w} className="mt-3 flex gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{w}</p>
                  ))}
                  {c.kind !== "skill" && (
                    <div className="mt-4 grid gap-4 text-[15px] md:grid-cols-2">
                      <div><p className="mb-1 text-sm font-semibold text-muted">Before</p><Lines items={c.before} muted /></div>
                      <div><p className="mb-1 text-sm font-semibold text-pen">After</p><Lines items={c.after} /></div>
                    </div>
                  )}
                </li>
              );
            })}
            {!result.changes.length && <li className="panel p-5 text-muted">Your CV already covers this job as well as its content allows. No rewording was suggested.</li>}
          </ul>
          <aside className="rounded-xl bg-marker p-5 lg:sticky lg:top-8">
            <h2 className="text-lg font-bold">Gaps wording can't fix</h2>
            {result.gaps.length ? (
              <ul className="mt-3 list-disc space-y-2 ps-5 text-[15px]">{result.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            ) : (
              <p className="mt-2 text-[15px]">None found for this job.</p>
            )}
          </aside>
        </div>
      </>
    );

  return (
    <>
      <PageHeader title="Tailor to a job">We reword what's already true so it matches the posting. You approve every change.</PageHeader>
      <form onSubmit={submit} className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-xl font-bold">Your CV</h2>
            {review ? (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-pen-soft p-4">
                <span className="min-w-0 truncate font-semibold">{review.fileName}</span>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setReview(null)}>Change</button>
              </div>
            ) : (
              <CvSource value={source} onChange={setSource} />
            )}
          </section>
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-xl font-bold">The job</h2>
            <JobInput key={jobKey} job={job} onChange={setJob} />
          </section>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary px-8 max-sm:w-full">Tailor my CV</button>
      </form>
    </>
  );
}

const Lines = ({ items, muted }: { items: string[]; muted?: boolean }) =>
  items.length > 1 ? (
    <ul className={cn("list-disc space-y-1 ps-5", muted && "text-muted")}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
  ) : (
    <p className={cn(muted && "text-muted")}>{items[0] ?? "Empty"}</p>
  );
