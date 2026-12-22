import type { Analysis, CvDoc, Finding, Job, Report } from "./types";
import { toCvData } from "./cv";
import { puter } from "./puter";

const parse = (v: unknown): Record<string, any> | null => {
  try {
    const o = typeof v === "string" ? JSON.parse(v) : v;
    return o && typeof o === "object" ? (o as Record<string, any>) : null;
  } catch {
    return null;
  }
};

/** Reviews saved by the first version of the app had a different shape. */
function fromLegacy(f: Record<string, any>): Report {
  const parts: [string, any][] = [
    ["ATS", f.ATS],
    ["Tone and style", f.toneAndStyle],
    ["Content", f.content],
    ["Structure", f.structure],
    ["Skills", f.skills],
  ];
  const tips = parts.flatMap(([section, p]) =>
    (Array.isArray(p?.tips) ? p.tips : []).map((t: any) => ({ section, ...t }))
  );
  return {
    verdict: "",
    scores: {
      overall: Number(f.overallScore) || 0,
      ats: Number(f.ATS?.score) || 0,
      content: Number(f.content?.score) || 0,
      match: null,
    },
    checks: [],
    requirements: [],
    keywords: [],
    strengths: tips.filter((t) => t.type === "good").map((t) => String(t.tip)),
    findings: tips
      .filter((t) => t.type !== "good")
      .map(
        (t): Finding => ({
          severity: "medium",
          section: t.section,
          title: String(t.tip),
          detail: String(t.explanation ?? ""),
        })
      ),
    rewrites: [],
  };
}

export function readAnalysis(v: unknown): Analysis | null {
  const o = parse(v);
  if (!o?.id) return null;
  if (o.report !== undefined) return o as Analysis;
  const job: Job | null =
    o.jobTitle || o.companyName || o.jobDescription
      ? {
          title: o.jobTitle ?? "",
          company: o.companyName ?? "",
          location: "",
          description: o.jobDescription ?? "",
          url: "",
        }
      : null;
  return {
    id: o.id,
    createdAt: 0,
    fileName: String(o.resumePath ?? "CV").split("/").pop()!,
    resumePath: o.resumePath ?? "",
    imagePath: o.imagePath ?? "",
    text: "",
    job,
    report: parse(o.feedback) ? fromLegacy(parse(o.feedback)!) : null,
  };
}

export function readCv(v: unknown): CvDoc | null {
  const o = parse(v);
  if (!o?.id) return null;
  return {
    id: o.id,
    name: o.name || "Untitled CV",
    createdAt: o.createdAt ?? 0,
    updatedAt: o.updatedAt ?? 0,
    data: toCvData(o.data),
    job: o.job ?? null,
  };
}

async function all<T>(prefix: string, read: (v: unknown) => T | null) {
  const items = (await puter().kv.list(`${prefix}*`, true)) ?? [];
  return items.map((i) => read(i.value)).filter((x): x is Awaited<T> & T => x !== null);
}

export const listAnalyses = async () =>
  (await all("resume:", readAnalysis))
    .filter((a) => a.report)
    .sort((a, b) => b.createdAt - a.createdAt);
export const getAnalysis = async (id: string) =>
  readAnalysis(await puter().kv.get(`resume:${id}`));
export const saveAnalysis = (a: Analysis) =>
  puter().kv.set(`resume:${a.id}`, JSON.stringify(a));

const removeFiles = (a: Analysis) =>
  Promise.allSettled(
    [a.resumePath, a.imagePath].filter(Boolean).map((p) => puter().fs.delete(p))
  );
export async function deleteAnalysis(a: Analysis) {
  await removeFiles(a);
  await puter().kv.del(`resume:${a.id}`);
}

export const listCvs = async () =>
  (await all("cv:", readCv)).sort((a, b) => b.updatedAt - a.updatedAt);
export const getCv = async (id: string) => readCv(await puter().kv.get(`cv:${id}`));
export const saveCv = (cv: CvDoc) =>
  puter().kv.set(`cv:${cv.id}`, JSON.stringify(cv));
export const deleteCv = (id: string) => puter().kv.del(`cv:${id}`);

/** Removes only what this app saved: its records and the files they point to. */
export async function deleteEverything() {
  const reviews = await all("resume:", readAnalysis);
  for (const r of reviews) await deleteAnalysis(r);
  for (const c of await all("cv:", readCv)) await deleteCv(c.id);
}
