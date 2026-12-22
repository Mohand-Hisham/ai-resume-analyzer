import { FilePenLine, ScanSearch, Target, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ErrorNote, PageHeader, Spinner, scoreTone } from "~/components/ui";
import { errorMessage } from "~/lib/errors";
import { deleteAnalysis, deleteCv, listAnalyses, listCvs } from "~/lib/storage";
import type { Analysis, CvDoc } from "~/lib/types";
import { cn, formatDate } from "~/lib/utils";

export const meta = () => [{ title: "My work | Resumind" }];

const START = [
  ["/analyze", "Check a CV", ScanSearch],
  ["/tailor", "Tailor to a job", Target],
  ["/builder", "Build a CV", FilePenLine],
] as const;

export default function Dashboard() {
  const [cvs, setCvs] = useState<CvDoc[] | null>(null);
  const [reviews, setReviews] = useState<Analysis[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([listCvs(), listAnalyses()])
      .then(([c, a]) => {
        setCvs(c);
        setReviews(a);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const remove = async (label: string, action: () => Promise<unknown>, done: () => void) => {
    if (!confirm(`Delete "${label}"? This can't be undone.`)) return;
    try {
      await action();
      done();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const row = (key: string, to: string, title: string, sub: string, score: number | null, onDelete: () => void) => (
    <li key={key} className="flex items-center border-line not-last:border-b">
      <Link to={to} className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3.5 hover:bg-wash">
        {score !== null && <span className={cn("w-9 text-xl font-bold tabular-nums", scoreTone(score))}>{score}</span>}
        <span className="min-w-0">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block truncate text-sm text-muted">{sub}</span>
        </span>
      </Link>
      <button className="btn text-muted hover:text-bad" onClick={onDelete} aria-label={`Delete ${title}`}><Trash2 className="size-4" /></button>
    </li>
  );

  return (
    <>
      <PageHeader title="My work" />
      <div className="mb-10 grid gap-3 sm:grid-cols-3">
        {START.map(([to, label, Icon]) => (
          <Link key={to} to={to} className="flex min-h-16 items-center gap-3 rounded-xl bg-pen px-5 text-lg font-semibold text-white hover:bg-pen-dark">
            <Icon className="size-5" aria-hidden /> {label}
          </Link>
        ))}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!cvs || !reviews ? (
        !error && <div className="grid place-items-center py-20 text-pen"><Spinner className="size-6" /></div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 text-xl font-bold">CVs</h2>
            {cvs.length ? (
              <ul className="panel overflow-hidden">
                {cvs.map((c) =>
                  row(c.id, `/builder/${c.id}`, c.name, `Edited ${formatDate(c.updatedAt)}`, null, () =>
                    remove(c.name, () => deleteCv(c.id), () => setCvs((x) => x!.filter((y) => y.id !== c.id)))
                  )
                )}
              </ul>
            ) : (
              <p className="panel p-5 text-muted">CVs you build or tailor are saved here.</p>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-xl font-bold">Reviews</h2>
            {reviews.length ? (
              <ul className="panel overflow-hidden">
                {reviews.map((a) => {
                  const title = a.job ? [a.job.title, a.job.company].filter(Boolean).join(" at ") || a.fileName : a.fileName;
                  return row(a.id, `/resume/${a.id}`, title, a.createdAt ? `${a.fileName}, ${formatDate(a.createdAt)}` : a.fileName, a.report!.scores.overall, () =>
                    remove(title, () => deleteAnalysis(a), () => setReviews((x) => x!.filter((y) => y.id !== a.id)))
                  );
                })}
              </ul>
            ) : (
              <p className="panel p-5 text-muted">Check a CV to see its score and fixes here.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
