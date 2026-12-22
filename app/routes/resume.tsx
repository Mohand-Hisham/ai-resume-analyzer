import { FilePenLine, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ErrorNote, PageHeader, ScoreBar, Spinner, StatusIcon, scoreTone } from "~/components/ui";
import { parseCv } from "~/lib/ai";
import { errorMessage, puter } from "~/lib/puter";
import { getAnalysis, saveCv } from "~/lib/storage";
import type { Analysis } from "~/lib/types";
import { cn, generateUUID } from "~/lib/utils";

export const meta = () => [{ title: "CV report | Resumind" }];

const SEVERITY = {
  high: ["Fix first", "bg-bad-soft text-bad"],
  medium: ["Improve", "bg-warn-soft text-warn"],
  low: ["Polish", "bg-wash text-muted"],
} as const;

export default function ResumeReport() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [a, setA] = useState<Analysis | null | undefined>();
  const [image, setImage] = useState("");
  const [tab, setTab] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let url = "";
    let live = true;
    setA(undefined);
    setImage("");
    getAnalysis(id)
      .then(async (found) => {
        if (!live) return;
        setA(found);
        if (!found?.imagePath) return;
        const blob = await puter().fs.read(found.imagePath).catch(() => null);
        if (!live || !blob) return;
        url = URL.createObjectURL(blob);
        setImage(url);
      })
      .catch((e) => {
        if (!live) return;
        setA(null);
        setError(errorMessage(e));
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  if (a === undefined) return <div className="grid place-items-center py-32 text-pen"><Spinner className="size-7" /></div>;
  if (!a?.report)
    return (
      <>
        <PageHeader title="Report not found">This review doesn't exist or never finished.</PageHeader>
        <ErrorNote>{error}</ErrorNote>
        <Link to="/analyze" className="btn btn-primary mt-4">Check a CV</Link>
      </>
    );

  const r = a.report;
  const met = r.requirements.filter((x) => x.status === "met").length;
  const tabs = [
    r.requirements.length + r.keywords.length ? ["match", "Job match"] : null,
    ["fixes", "What to fix"],
    r.checks.length ? ["ats", "ATS checks"] : null,
    a.text ? ["text", "What the ATS sees"] : null,
  ].filter((t): t is [string, string] => !!t);
  const active = tab || tabs[0][0];

  const openInBuilder = async () => {
    setBusy(true);
    setError("");
    try {
      const data = await parseCv(a.text);
      const cvId = generateUUID();
      const now = Date.now();
      await saveCv({ id: cvId, name: a.fileName.replace(/\.\w+$/, ""), createdAt: now, updatedAt: now, data, job: a.job });
      navigate(`/builder/${cvId}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={a.job ? [a.job.title, a.job.company].filter(Boolean).join(" at ") || a.fileName : a.fileName}
        actions={
          a.text && (
            <>
              <button className="btn btn-secondary" onClick={openInBuilder} disabled={busy}>
                {busy ? <Spinner /> : <FilePenLine className="size-4" aria-hidden />} {busy ? "Importing..." : "Edit in builder"}
              </button>
              <Link to={`/tailor?review=${a.id}`} className="btn btn-primary"><Target className="size-4" aria-hidden /> Tailor this CV</Link>
            </>
          )
        }
      >
        {a.job ? a.fileName : "General review, without a job to compare"}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>

      <section className="panel mt-4 grid gap-8 p-6 md:grid-cols-[auto_minmax(0,1fr)] md:p-8">
        <div className="md:w-60">
          <p className={cn("text-7xl leading-none font-bold tracking-tight tabular-nums", scoreTone(r.scores.overall))}>
            {r.scores.overall}<span className="text-2xl text-muted">/100</span>
          </p>
          {r.verdict && <p className="mt-4">{r.verdict}</p>}
        </div>
        <div className="grid content-center gap-5">
          {r.scores.match !== null && (
            <ScoreBar label="Job match" value={r.scores.match} hint={`${met} of ${r.requirements.length} requirements shown, ${r.keywords.filter((k) => k.found).length} of ${r.keywords.length} keywords found`} />
          )}
          <ScoreBar label="ATS readability" value={r.scores.ats} hint="Can software read and file the document?" />
          <ScoreBar label="Writing" value={r.scores.content} hint="Results, clarity and relevance" />
        </div>
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={active === key}
                onClick={() => setTab(key)}
                className={cn("-mb-px min-h-11 shrink-0 border-b-2 px-3 font-semibold", active === key ? "border-pen text-pen" : "border-transparent text-muted hover:text-ink")}
              >
                {label}
              </button>
            ))}
          </div>

          {active === "match" && (
            <div className="space-y-6" role="tabpanel">
              <ul className="panel divide-y divide-line">
                {r.requirements.map((q, i) => (
                  <li key={i} className="flex gap-3 p-4">
                    <StatusIcon status={q.status} />
                    <div className="min-w-0">
                      <p className="font-semibold">{q.text}{q.importance === "nice" && <span className="ml-2 text-sm font-normal text-muted">nice to have</span>}</p>
                      {q.evidence && <p className="mt-1 text-[15px]"><span className="marker">{q.evidence}</span></p>}
                      {q.status !== "met" && q.advice && <p className="mt-1 text-[15px] text-muted">{q.advice}</p>}
                    </div>
                  </li>
                ))}
              </ul>
              {r.keywords.length > 0 && (
                <div className="panel space-y-4 p-5">
                  {([["Missing keywords", false, "bg-bad-soft text-bad"], ["Found in your CV", true, "bg-good-soft text-good"]] as const).map(([label, found, cls]) => {
                    const words = r.keywords.filter((k) => k.found === found);
                    return words.length ? (
                      <div key={label}>
                        <h3 className="mb-2 font-semibold">{label}</h3>
                        <ul className="flex flex-wrap gap-2">{words.map((k) => <li key={k.term} className={cn("rounded-md px-2.5 py-1 text-sm font-medium", cls)}>{k.term}</li>)}</ul>
                      </div>
                    ) : null;
                  })}
                  <p className="text-sm text-muted">Add a missing keyword only where it's true, ideally inside a bullet point that proves it.</p>
                </div>
              )}
            </div>
          )}

          {active === "fixes" && (
            <div className="space-y-6" role="tabpanel">
              <ul className="panel divide-y divide-line">
                {r.findings.map((f, i) => (
                  <li key={i} className="p-4">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className={cn("rounded-md px-2 py-0.5 text-sm font-semibold", SEVERITY[f.severity][1])}>{SEVERITY[f.severity][0]}</span>
                      <span className="font-semibold">{f.title}</span>
                      {f.section && <span className="text-sm text-muted">{f.section}</span>}
                    </p>
                    <p className="mt-2 text-[15px] text-muted">{f.detail}</p>
                  </li>
                ))}
                {!r.findings.length && <li className="p-4 text-muted">No problems found.</li>}
              </ul>
              {r.rewrites.length > 0 && (
                <section>
                  <h2 className="mb-3 text-xl font-bold">Stronger wording</h2>
                  <ul className="space-y-3">
                    {r.rewrites.map((w, i) => (
                      <li key={i} className="panel p-4">
                        <p className="text-muted line-through decoration-bad/60">{w.before}</p>
                        <p className="mt-2 font-medium">{w.after}</p>
                        {w.why && <p className="mt-2 text-sm text-muted">{w.why}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {r.strengths.length > 0 && (
                <section>
                  <h2 className="mb-3 text-xl font-bold">What already works</h2>
                  <ul className="panel space-y-3 p-4">{r.strengths.map((s, i) => <li key={i} className="flex gap-3"><StatusIcon status="pass" />{s}</li>)}</ul>
                </section>
              )}
            </div>
          )}

          {active === "ats" && (
            <ul className="panel divide-y divide-line" role="tabpanel">
              {[...r.checks]
                .sort((x, y) => "fwp".indexOf(x.status[0]) - "fwp".indexOf(y.status[0]) || y.weight - x.weight)
                .map((c) => (
                  <li key={c.id} className="flex gap-3 p-4">
                    <StatusIcon status={c.status} />
                    <div><p className="font-semibold">{c.label}</p><p className="mt-0.5 text-[15px] text-muted">{c.detail}</p></div>
                  </li>
                ))}
            </ul>
          )}

          {active === "text" && (
            <div role="tabpanel">
              <p className="mb-3 text-muted">This is the text we read from your file. If it's out of order or missing something, an ATS may have the same problem.</p>
              <pre dir="auto" className="panel max-h-[40rem] overflow-auto p-5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap">{a.text}</pre>
            </div>
          )}
        </div>
        {image && <img src={image} alt="First page of your CV" className="w-full rounded border border-line bg-white max-lg:hidden" />}
      </div>
    </>
  );
}
