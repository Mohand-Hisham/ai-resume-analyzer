import { ChevronDown, Plus, Sparkles, Target, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import CvPreview from "~/components/CvPreview";
import ExportButtons from "~/components/ExportButtons";
import JobInput, { emptyJob, readyJob } from "~/components/JobInput";
import { ErrorNote, PageHeader, Spinner, StatusIcon, scoreTone } from "~/components/ui";
import { jobKeywords, suggestSkills, writeBullets, writeSummary } from "~/lib/ai";
import { atsScore, checkCv } from "~/lib/ats";
import { newExperience, newProject, toPlainText } from "~/lib/cv";
import { errorMessage } from "~/lib/errors";
import { matchKeywords } from "~/lib/scoring";
import { getCv, saveCv } from "~/lib/storage";
import { normalize } from "~/lib/text";
import type { CvData, CvDoc, Job, Keyword } from "~/lib/types";
import { cn, generateUUID } from "~/lib/utils";

export const meta = () => [{ title: "Edit CV | Resumind" }];

export default function EditorRoute() {
  const { id = "" } = useParams();
  const [doc, setDoc] = useState<CvDoc | null | undefined>();
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setDoc(undefined);
    getCv(id)
      .then((d) => live && setDoc(d))
      .catch((e) => {
        if (!live) return;
        setError(errorMessage(e));
        setDoc(null);
      });
    return () => {
      live = false;
    };
  }, [id]);
  if (doc === undefined) return <div className="grid place-items-center py-32 text-pen"><Spinner className="size-7" /></div>;
  if (!doc)
    return (
      <>
        <PageHeader title="CV not found">It may have been deleted.</PageHeader>
        <ErrorNote>{error}</ErrorNote>
        <Link to="/builder" className="btn btn-primary mt-4">Build a CV</Link>
      </>
    );
  return <Editor key={doc.id} initial={doc} />;
}

function useAutosave(doc: CvDoc) {
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const saved = useRef(doc);
  const latest = useRef(doc);
  latest.current = doc;
  useEffect(() => {
    if (doc === saved.current) return;
    setState("saving");
    const t = setTimeout(async () => {
      try {
        await saveCv({ ...doc, updatedAt: Date.now() });
        saved.current = doc;
        if (latest.current === doc) setState("saved");
      } catch {
        setState("error");
      }
    }, 800);
    return () => clearTimeout(t);
  }, [doc]);
  // Leaving the page before the timer fires must not lose the last edit.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current !== saved.current) e.preventDefault();
    };
    addEventListener("beforeunload", warn);
    return () => {
      removeEventListener("beforeunload", warn);
      if (latest.current !== saved.current)
        saveCv({ ...latest.current, updatedAt: Date.now() }).catch(() => {});
    };
  }, []);
  return state;
}

function Editor({ initial }: { initial: CvDoc }) {
  const [doc, setDoc] = useState(initial);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const save = useAutosave(doc);
  const cv = doc.data;
  const set = (change: (d: CvData) => Partial<CvData>) =>
    setDoc((d) => ({ ...d, data: { ...d.data, ...change(d.data) } }));

  /** Edit helpers for the lists (experience, education, ...). */
  const rows = <K extends "experience" | "education" | "skills" | "projects" | "certifications" | "languages">(key: K) => {
    type Row = CvData[K][number];
    const update = (fn: (r: Row[]) => Row[]) => set((d) => ({ [key]: fn(d[key] as Row[]) }) as Partial<CvData>);
    return {
      add: (row: Row) => update((r) => [...r, row]),
      edit: (id: string, patch: Partial<Row>) => update((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x))),
      remove: (id: string) => update((r) => r.filter((x) => x.id !== id)),
      up: (id: string) =>
        update((r) => {
          const i = r.findIndex((x) => x.id === id);
          return i < 1 ? r : [...r.slice(0, i - 1), r[i], r[i - 1], ...r.slice(i + 1)];
        }),
    };
  };
  const exp = rows("experience");
  const edu = rows("education");
  const skills = rows("skills");
  const proj = rows("projects");
  const certs = rows("certifications");
  const langs = rows("languages");
  const contact = (key: keyof CvData["contact"], label: string, placeholder = "") => (
    <Text label={label} placeholder={placeholder} value={cv.contact[key]} onChange={(v) => set((d) => ({ contact: { ...d.contact, [key]: v } }))} />
  );

  return (
    <>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <input
            aria-label="CV name"
            className="-ml-2 w-full rounded-lg border border-transparent bg-transparent px-2 text-3xl font-bold tracking-tight hover:border-line focus:border-pen focus:bg-white focus:outline-none"
            value={doc.name}
            onChange={(e) => setDoc((d) => ({ ...d, name: e.target.value }))}
          />
          <p role="status" className={cn("mt-1 text-sm", save === "error" ? "text-bad" : "text-muted")}>
            {save === "saved" ? "Saved. Only you see this name." : save === "saving" ? "Saving..." : "Not saved. Check your connection; your next edit will try again."}
          </p>
        </div>
        <ExportButtons cv={doc} />
      </header>

      <div className="mb-4 grid grid-cols-2 rounded-lg border border-line bg-white p-1 xl:hidden">
        {(["edit", "preview"] as const).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={cn("min-h-10 rounded-md font-semibold capitalize", view === v ? "bg-pen text-white" : "text-muted")}>{v}</button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className={cn("space-y-3", view === "preview" && "max-xl:hidden")}>
          <Checks cv={cv} />
          <JobPanel doc={doc} onJob={(job) => setDoc((d) => ({ ...d, job }))} />

          <Section title="Contact" open>
            <div className="grid gap-4 sm:grid-cols-2">
              {contact("fullName", "Full name")}
              {contact("headline", "Headline", "Frontend Developer")}
              {contact("email", "Email")}
              {contact("phone", "Phone")}
              {contact("location", "Location", "City, country")}
              {contact("linkedin", "LinkedIn", "linkedin.com/in/your-name")}
              {contact("website", "Portfolio or GitHub")}
            </div>
          </Section>

          <Section title="Professional summary">
            <Area label="Summary" rows={5} value={cv.summary} onChange={(v) => set(() => ({ summary: v }))} />
            <Assistant
              label={cv.summary ? "Improve summary" : "Write a summary"}
              run={() => writeSummary(cv, doc.job)}
              render={(options, close) => (
                <ul className="space-y-2">
                  {options.map((o, i) => (
                    <li key={i} className="rounded-lg border border-line bg-white p-3 text-[15px]">
                      <p>{o}</p>
                      <button className="btn btn-quiet btn-sm mt-1 -ml-3" onClick={() => { set(() => ({ summary: o })); close(); }}>Use this one</button>
                    </li>
                  ))}
                </ul>
              )}
            />
          </Section>

          <Section title="Work experience" count={cv.experience.length}>
            {cv.experience.map((e, i) => (
              <Entry key={e.id} name={e.title || "New role"} first={i === 0} onUp={() => exp.up(e.id)} onRemove={() => exp.remove(e.id)}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text label="Job title" value={e.title} onChange={(title) => exp.edit(e.id, { title })} />
                  <Text label="Company" value={e.company} onChange={(company) => exp.edit(e.id, { company })} />
                  <Text label="Start" placeholder="Jan 2022" value={e.start} onChange={(start) => exp.edit(e.id, { start })} />
                  <Text label="End" placeholder="Present" value={e.end} onChange={(end) => exp.edit(e.id, { end })} />
                  <Text label="Location" value={e.location} onChange={(location) => exp.edit(e.id, { location })} />
                </div>
                <Bullets value={e.bullets} onChange={(bullets) => exp.edit(e.id, { bullets })} write={(notes) => writeBullets({ title: e.title, org: e.company, bullets: e.bullets }, notes, doc.job)} ready={!!e.title.trim()} />
              </Entry>
            ))}
            <Add onClick={() => exp.add(newExperience())}>Add role</Add>
          </Section>

          <Section title="Skills" count={cv.skills.reduce((n, s) => n + s.items.length, 0)}>
            {cv.skills.map((s, i) => (
              <Entry key={s.id} name={s.category || "Skill group"} first={i === 0} onUp={() => skills.up(s.id)} onRemove={() => skills.remove(s.id)}>
                <Text label="Group name (optional)" placeholder="Programming" value={s.category} onChange={(category) => skills.edit(s.id, { category })} />
                <SkillItems items={s.items} onChange={(items) => skills.edit(s.id, { items })} />
              </Entry>
            ))}
            <Add onClick={() => skills.add({ id: generateUUID(), category: "", items: [] })}>Add skill group</Add>
            <Assistant
              label="Suggest skills"
              run={() => suggestSkills(cv, doc.job)}
              render={(s) => {
                const owned = new Set(cv.skills.flatMap((g) => g.items).map(normalize));
                const add = (name: string) =>
                  set((d) => {
                    const [first, ...rest] = d.skills.length ? d.skills : [{ id: generateUUID(), category: "", items: [] }];
                    return { skills: [{ ...first, items: [...first.items, name] }, ...rest] };
                  });
                const chips = (names: string[]) => (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {names.filter((n) => !owned.has(normalize(n))).map((n) => (
                      <button key={n} className="inline-flex min-h-9 items-center gap-1 rounded-md border border-line bg-white px-2.5 text-sm font-medium hover:border-pen" onClick={() => add(n)}><Plus className="size-3.5" aria-hidden />{n}</button>
                    ))}
                  </div>
                );
                return (
                  <div className="space-y-4 text-[15px]">
                    {s.shown.length > 0 && <div><p className="font-semibold">Already shown in your CV</p>{chips(s.shown)}</div>}
                    {s.ask.length > 0 && <div><p className="font-semibold">Do you have any of these? Add only the ones you can back up.</p>{chips(s.ask)}</div>}
                  </div>
                );
              }}
            />
          </Section>

          <Section title="Education" count={cv.education.length}>
            {cv.education.map((e, i) => (
              <Entry key={e.id} name={e.degree || "New entry"} first={i === 0} onUp={() => edu.up(e.id)} onRemove={() => edu.remove(e.id)}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text label="Degree" value={e.degree} onChange={(degree) => edu.edit(e.id, { degree })} />
                  <Text label="School" value={e.school} onChange={(school) => edu.edit(e.id, { school })} />
                  <Text label="Start" value={e.start} onChange={(start) => edu.edit(e.id, { start })} />
                  <Text label="End" value={e.end} onChange={(end) => edu.edit(e.id, { end })} />
                  <Text label="Location" value={e.location} onChange={(location) => edu.edit(e.id, { location })} />
                </div>
                <Area label="Details (grade, honours, coursework)" rows={2} value={e.details} onChange={(details) => edu.edit(e.id, { details })} />
              </Entry>
            ))}
            <Add onClick={() => edu.add({ id: generateUUID(), degree: "", school: "", location: "", start: "", end: "", details: "" })}>Add education</Add>
          </Section>

          <Section title="Projects" count={cv.projects.length}>
            {cv.projects.map((p, i) => (
              <Entry key={p.id} name={p.name || "New project"} first={i === 0} onUp={() => proj.up(p.id)} onRemove={() => proj.remove(p.id)}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text label="Project name" value={p.name} onChange={(name) => proj.edit(p.id, { name })} />
                  <Text label="Link" value={p.link} onChange={(link) => proj.edit(p.id, { link })} />
                </div>
                <Bullets value={p.bullets} onChange={(bullets) => proj.edit(p.id, { bullets })} write={(notes) => writeBullets({ title: p.name, org: "", bullets: p.bullets }, notes, doc.job)} ready={!!p.name.trim()} />
              </Entry>
            ))}
            <Add onClick={() => proj.add(newProject())}>Add project</Add>
          </Section>

          <Section title="Certifications" count={cv.certifications.length}>
            {cv.certifications.map((c, i) => (
              <Entry key={c.id} name={c.name || "New certification"} first={i === 0} onUp={() => certs.up(c.id)} onRemove={() => certs.remove(c.id)}>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Text label="Name" value={c.name} onChange={(name) => certs.edit(c.id, { name })} />
                  <Text label="Issuer" value={c.issuer} onChange={(issuer) => certs.edit(c.id, { issuer })} />
                  <Text label="Date" value={c.date} onChange={(date) => certs.edit(c.id, { date })} />
                </div>
              </Entry>
            ))}
            <Add onClick={() => certs.add({ id: generateUUID(), name: "", issuer: "", date: "" })}>Add certification</Add>
          </Section>

          <Section title="Languages" count={cv.languages.length}>
            {cv.languages.map((l, i) => (
              <Entry key={l.id} name={l.name || "New language"} first={i === 0} onUp={() => langs.up(l.id)} onRemove={() => langs.remove(l.id)}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text label="Language" value={l.name} onChange={(name) => langs.edit(l.id, { name })} />
                  <Text label="Level" placeholder="Fluent" value={l.level} onChange={(level) => langs.edit(l.id, { level })} />
                </div>
              </Entry>
            ))}
            <Add onClick={() => langs.add({ id: generateUUID(), name: "", level: "" })}>Add language</Add>
          </Section>
        </div>

        <div className={cn("xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto", view === "edit" && "max-xl:hidden")}>
          <CvPreview cv={cv} />
        </div>
      </div>
    </>
  );
}

/* ---------------- Panels ---------------- */

function Checks({ cv }: { cv: CvData }) {
  const checks = useMemo(() => checkCv(cv), [cv]);
  const score = atsScore(checks);
  const todo = checks.filter((c) => c.status !== "pass");
  return (
    <details className="panel group">
      <summary className="flex list-none items-center gap-4 p-4 [&::-webkit-details-marker]:hidden">
        <span className={cn("text-3xl font-bold tabular-nums", scoreTone(score))}>{score}</span>
        <span className="flex-1"><span className="block font-semibold">ATS check</span><span className="block text-sm text-muted">{todo.length ? `${todo.length} thing${todo.length > 1 ? "s" : ""} to improve` : "Everything passes"}</span></span>
        <ChevronDown className="size-5 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="space-y-3 border-t border-line p-4">
        {[...todo, ...checks.filter((c) => c.status === "pass")].map((c) => (
          <li key={c.id} className="flex gap-3 text-[15px]"><StatusIcon status={c.status} /><div><p className="font-semibold">{c.label}</p>{c.status !== "pass" && <p className="text-muted">{c.detail}</p>}</div></li>
        ))}
      </ul>
    </details>
  );
}

function JobPanel({ doc, onJob }: { doc: CvDoc; onJob: (j: Job | null) => void }) {
  const [draft, setDraft] = useState<Job>(doc.job ?? emptyJob());
  const [keywords, setKeywords] = useState<Pick<Keyword, "term" | "importance">[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matched = useMemo(() => matchKeywords(toPlainText(doc.data), keywords), [doc.data, keywords]);
  const found = matched.filter((k) => k.found).length;

  const compare = async () => {
    const job = readyJob(draft);
    if (!job) return setError("Add a job link or paste the full description.");
    setBusy(true);
    setError("");
    try {
      onJob(job);
      setKeywords(await jobKeywords(job));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Target job" note={doc.job ? doc.job.title || "Added" : "Optional. Guides every AI suggestion"}>
      <JobInput job={draft} onChange={setDraft} />
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary btn-sm" onClick={compare} disabled={busy}>{busy && <Spinner />} Use this job</button>
        {doc.job && <Link to={`/tailor?cv=${doc.id}`} className="btn btn-secondary btn-sm"><Target className="size-4" aria-hidden /> Tailor whole CV</Link>}
        {doc.job && <button className="btn btn-quiet btn-sm" onClick={() => { onJob(null); setKeywords([]); }}>Stop using it</button>}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {matched.length > 0 && (
        <div>
          <p className="mb-2 font-semibold">{found} of {matched.length} keywords in your CV</p>
          <ul className="flex flex-wrap gap-2">
            {[...matched].sort((a, b) => Number(a.found) - Number(b.found)).map((k) => (
              <li key={k.term} className={cn("rounded-md px-2.5 py-1 text-sm font-medium", k.found ? "bg-good-soft text-good" : "bg-bad-soft text-bad")}>{k.term}<span className="sr-only">{k.found ? " (found)" : " (missing)"}</span></li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

/** Runs an AI request and shows its suggestions. Nothing changes until accepted. */
function Assistant<T>({ label, run, render, disabled }: { label: string; run: () => Promise<T>; render: (r: T, close: () => void) => ReactNode; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<T | null>(null);
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await run());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const close = () => setResult(null);
  return (
    <div className="space-y-3">
      <button className="btn btn-sm bg-pen-soft text-pen hover:bg-[#d8e0ff]" onClick={go} disabled={busy || disabled}>
        {busy ? <Spinner /> : <Sparkles className="size-4" aria-hidden />} {busy ? "Writing..." : label}
      </button>
      <ErrorNote>{error}</ErrorNote>
      {result && (
        <div className="rounded-lg bg-pen-soft p-3">
          {render(result, close)}
          <button className="btn btn-quiet btn-sm mt-2 -ml-1" onClick={close}>Close suggestions</button>
        </div>
      )}
    </div>
  );
}

function Bullets({ value, onChange, write, ready }: { value: string[]; onChange: (b: string[]) => void; write: (notes: string) => Promise<string[]>; ready: boolean }) {
  const [notes, setNotes] = useState("");
  const has = value.some((b) => b.trim());
  return (
    <div className="space-y-4">
      <Area label="Bullet points (one per line)" rows={Math.max(4, value.length + 1)} value={value.join("\n")} onChange={(v) => onChange(v.split("\n"))} />
      <Text label="Rough notes for the AI (optional)" placeholder="moved the shop to React, faster checkout, trained 2 juniors" value={notes} onChange={setNotes} />
      <Assistant
        label={has ? "Strengthen bullets" : "Write bullets"}
        disabled={!ready}
        run={() => write(notes)}
        render={(bullets, close) => (
          <>
            <ul className="list-disc space-y-1.5 ps-5 text-[15px]">{bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
            {bullets.some((b) => /\[.+?\]/.test(b)) && <p className="mt-3 text-sm text-muted">Replace the [brackets] with your real figures before you send it.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" onClick={() => { onChange(bullets); close(); }}>{has ? "Replace mine" : "Use these"}</button>
              {has && <button className="btn btn-secondary btn-sm" onClick={() => { onChange([...value.filter((b) => b.trim()), ...bullets]); close(); }}>Add below mine</button>}
            </div>
          </>
        )}
      />
      {!ready && <p className="text-sm text-muted">Add a title first so the AI knows what to write about.</p>}
    </div>
  );
}

/** Keeps the typed text as is, so commas and spaces don't jump while typing. */
function SkillItems({ items, onChange }: { items: string[]; onChange: (i: string[]) => void }) {
  const parse = (t: string) => t.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  const [text, setText] = useState(items.join(", "));
  const shown = parse(text).join() === items.join() ? text : items.join(", ");
  return <Area label="Skills, separated by commas" rows={3} value={shown} onChange={(v) => { setText(v); onChange(parse(v)); }} />;
}

/* ---------------- Form parts ---------------- */

const Section = ({ title, count, note, open, children }: { title: string; count?: number; note?: string; open?: boolean; children: ReactNode }) => (
  <details className="panel group" open={open}>
    <summary className="flex min-h-14 list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
      <h2 className="shrink-0 text-lg font-bold">{title}</h2>
      <span className="min-w-0 flex-1 truncate text-sm text-muted">{note ?? (count || "")}</span>
      <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
    </summary>
    <div className="space-y-5 border-t border-line p-4">{children}</div>
  </details>
);

const Entry = ({ name, first, onUp, onRemove, children }: { name: string; first: boolean; onUp: () => void; onRemove: () => void; children: ReactNode }) => (
  <fieldset className="min-w-0 space-y-4 border-b border-line pb-5">
    <div className="flex items-center gap-1">
      <legend className="min-w-0 flex-1 truncate font-semibold">{name}</legend>
      {!first && <button className="btn btn-quiet btn-sm" onClick={onUp}>Move up</button>}
      <button className="btn btn-sm text-muted hover:text-bad" aria-label={`Remove ${name}`} onClick={() => confirm(`Remove "${name}"?`) && onRemove()}><Trash2 className="size-4" /></button>
    </div>
    {children}
  </fieldset>
);

const Add = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button className="btn btn-secondary btn-sm" onClick={onClick}><Plus className="size-4" aria-hidden /> {children}</button>
);

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}
function Text({ label, value, onChange, placeholder }: FieldProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} dir="auto" className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function Area({ label, value, onChange, rows }: FieldProps & { rows: number }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <textarea id={id} dir="auto" className="field" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
