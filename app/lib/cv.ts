import type { CvData, Experience, Project } from "./types";
import { hasTerm, normalize, numbersIn } from "./text";
import { generateUUID } from "./utils";

export const newExperience = (): Experience => ({
  id: generateUUID(),
  title: "",
  company: "",
  location: "",
  start: "",
  end: "",
  bullets: [""],
});
export const newProject = (): Project => ({
  id: generateUUID(),
  name: "",
  link: "",
  bullets: [""],
});

export const emptyCv = (): CvData => ({
  contact: {
    fullName: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    website: "",
  },
  summary: "",
  experience: [],
  education: [],
  skills: [],
  projects: [],
  certifications: [],
  languages: [],
});

const str = (v: unknown) =>
  typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
const obj = (v: unknown) =>
  (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const strings = (v: unknown) => list(v).map(str).filter(Boolean);

/** Turns whatever the AI or storage returned into a complete, safe CvData. */
export function toCvData(input: unknown): CvData {
  const r = obj(input);
  const c = obj(r.contact);
  const id = (o: Record<string, unknown>) => str(o.id) || generateUUID();
  return {
    contact: {
      fullName: str(c.fullName),
      headline: str(c.headline),
      email: str(c.email),
      phone: str(c.phone),
      location: str(c.location),
      linkedin: str(c.linkedin),
      website: str(c.website),
    },
    summary: str(r.summary),
    experience: list(r.experience).map(obj).map((e) => ({
      id: id(e),
      title: str(e.title),
      company: str(e.company),
      location: str(e.location),
      start: str(e.start),
      end: str(e.end),
      bullets: strings(e.bullets),
    })),
    education: list(r.education).map(obj).map((e) => ({
      id: id(e),
      degree: str(e.degree),
      school: str(e.school),
      location: str(e.location),
      start: str(e.start),
      end: str(e.end),
      details: str(e.details),
    })),
    skills: list(r.skills)
      .map(obj)
      .map((s) => ({
        id: id(s),
        category: str(s.category),
        items: strings(s.items),
      })),
    projects: list(r.projects).map(obj).map((p) => ({
      id: id(p),
      name: str(p.name),
      link: str(p.link),
      bullets: strings(p.bullets),
    })),
    certifications: list(r.certifications).map(obj).map((x) => ({
      id: id(x),
      name: str(x.name),
      issuer: str(x.issuer),
      date: str(x.date),
    })),
    languages: list(r.languages).map(obj).map((x) => ({
      id: id(x),
      name: str(x.name),
      level: str(x.level),
    })),
  };
}

export interface Block {
  heading: string;
  entries: {
    title?: string;
    right?: string;
    subtitle?: string;
    text?: string;
    bullets?: string[];
  }[];
}

const join = (parts: string[], sep: string) => parts.filter(Boolean).join(sep);
const range = (a: string, b: string) => join([a, b], " - ");

export const contactLine = (cv: CvData) => {
  const c = cv.contact;
  return join([c.location, c.phone, c.email, c.linkedin, c.website], " | ");
};

/**
 * The one description of the CV layout. Preview, PDF, Word and plain text all
 * render these blocks, so what you see is what gets exported.
 */
export function toBlocks(cv: CvData): Block[] {
  const clean = (b: string[]) => b.map((x) => x.trim()).filter(Boolean);
  const blocks: Block[] = [
    {
      heading: "Professional Summary",
      entries: cv.summary.trim() ? [{ text: cv.summary.trim() }] : [],
    },
    {
      heading: "Work Experience",
      entries: cv.experience
        .filter((e) => e.title || e.company)
        .map((e) => ({
          title: e.title || e.company,
          right: range(e.start, e.end),
          subtitle: join([e.title ? e.company : "", e.location], ", "),
          bullets: clean(e.bullets),
        })),
    },
    {
      heading: "Projects",
      entries: cv.projects
        .filter((p) => p.name)
        .map((p) => ({
          title: p.name,
          subtitle: p.link,
          bullets: clean(p.bullets),
        })),
    },
    {
      heading: "Skills",
      entries: cv.skills
        .filter((s) => clean(s.items).length)
        .map((s) => ({
          text: join([s.category, clean(s.items).join(", ")], ": "),
        })),
    },
    {
      heading: "Education",
      entries: cv.education
        .filter((e) => e.degree || e.school)
        .map((e) => ({
          title: e.degree || e.school,
          right: range(e.start, e.end),
          subtitle: join([e.degree ? e.school : "", e.location], ", "),
          text: e.details || undefined,
        })),
    },
    {
      heading: "Certifications",
      entries: cv.certifications
        .filter((c) => c.name)
        .map((c) => ({ text: join([c.name, c.issuer, c.date], ", ") })),
    },
    {
      heading: "Languages",
      entries: cv.languages.some((l) => l.name)
        ? [
            {
              text: cv.languages
                .filter((l) => l.name)
                .map((l) => (l.level ? `${l.name} (${l.level})` : l.name))
                .join(", "),
            },
          ]
        : [],
    },
  ];
  return blocks.filter((b) => b.entries.length);
}

export function toPlainText(cv: CvData): string {
  const out = [cv.contact.fullName, cv.contact.headline, contactLine(cv)].filter(
    Boolean
  );
  for (const block of toBlocks(cv)) {
    out.push("", block.heading.toUpperCase());
    for (const e of block.entries) {
      if (e.title) out.push(join([e.title, e.right ?? ""], " | "));
      if (e.subtitle) out.push(e.subtitle);
      if (e.text) out.push(e.text);
      for (const b of e.bullets ?? []) out.push(`- ${b}`);
    }
  }
  return out.join("\n");
}

/* ---------------- Tailoring ---------------- */

export interface Change {
  id: string;
  kind: "summary" | "headline" | "experience" | "project" | "skill";
  /** id of the entry (experience/project) this change belongs to */
  target: string;
  label: string;
  before: string[];
  after: string[];
  reason: string;
  /** Claims we could not trace back to the original CV. */
  warnings: string[];
}

function warningsFor(original: string, after: string[]): string[] {
  const known = new Set(numbersIn(original));
  const fresh = [...new Set(numbersIn(after.join(" ")))].filter(
    (n) => !known.has(n)
  );
  return fresh.length
    ? [`Contains figures that are not in your CV: ${fresh.join(", ")}`]
    : [];
}

const same = (a: string[], b: string[]) =>
  normalize(a.join("\n")) === normalize(b.join("\n"));

/**
 * Compares the AI's proposal with the original. Only wording can change:
 * employers, job titles, dates and education are never taken from the AI.
 */
export function diffTailored(cv: CvData, proposal: unknown): Change[] {
  const p = obj(proposal);
  const source = toPlainText(cv);
  const changes: Change[] = [];
  const add = (c: Omit<Change, "id">) => {
    if (c.after.length && !same(c.before, c.after))
      changes.push({ ...c, id: `${c.kind}:${c.target || c.after[0]}` });
  };

  const headline = obj(p.headline);
  if (str(headline.text))
    add({
      kind: "headline",
      target: "",
      label: "Headline",
      before: cv.contact.headline ? [cv.contact.headline] : [],
      after: [str(headline.text)],
      reason: str(headline.reason),
      warnings: warningsFor(source, [str(headline.text)]),
    });
  const summary = obj(p.summary);
  if (str(summary.text))
    add({
      kind: "summary",
      target: "",
      label: "Professional summary",
      before: cv.summary ? [cv.summary] : [],
      after: [str(summary.text)],
      reason: str(summary.reason),
      warnings: warningsFor(source, [str(summary.text)]),
    });
  for (const raw of list(p.experience).map(obj)) {
    const e = cv.experience.find((x) => x.id === str(raw.id));
    if (!e) continue;
    add({
      kind: "experience",
      target: e.id,
      label: join([e.title, e.company], " at "),
      before: e.bullets.filter(Boolean),
      after: strings(raw.bullets),
      reason: str(raw.reason),
      warnings: warningsFor(source, strings(raw.bullets)),
    });
  }
  for (const raw of list(p.projects).map(obj)) {
    const e = cv.projects.find((x) => x.id === str(raw.id));
    if (!e) continue;
    add({
      kind: "project",
      target: e.id,
      label: e.name,
      before: e.bullets.filter(Boolean),
      after: strings(raw.bullets),
      reason: str(raw.reason),
      warnings: warningsFor(source, strings(raw.bullets)),
    });
  }
  const owned = new Set(cv.skills.flatMap((s) => s.items).map(normalize));
  const seen = new Set<string>();
  for (const raw of list(p.skills).map(obj)) {
    const name = str(raw.name);
    const key = normalize(name);
    if (!name || owned.has(key) || seen.has(key)) continue;
    seen.add(key);
    add({
      kind: "skill",
      target: name,
      label: `Add skill: ${name}`,
      before: [],
      after: [name],
      reason: str(raw.reason),
      warnings: hasTerm(source, name)
        ? []
        : ["Not mentioned in your CV. Accept only if you really have it."],
    });
  }
  return changes;
}

export function applyChanges(cv: CvData, changes: Change[]): CvData {
  const next = structuredClone(cv);
  for (const c of changes) {
    if (c.kind === "headline") next.contact.headline = c.after[0];
    if (c.kind === "summary") next.summary = c.after[0];
    if (c.kind === "experience") {
      const e = next.experience.find((x) => x.id === c.target);
      if (e) e.bullets = c.after;
    }
    if (c.kind === "project") {
      const e = next.projects.find((x) => x.id === c.target);
      if (e) e.bullets = c.after;
    }
    if (c.kind === "skill") {
      if (!next.skills.length)
        next.skills.push({ id: generateUUID(), category: "", items: [] });
      next.skills[0].items.push(c.after[0]);
    }
  }
  return next;
}
