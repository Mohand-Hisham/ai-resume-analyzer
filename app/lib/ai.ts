import type { Task } from "./prompts.server";
import type { CvData, DocumentInfo, Job, Report } from "./types";
import { checkDocument } from "./ats";
import { idToken } from "./auth";
import { diffTailored, list, strings, toCvData, toPlainText } from "./cv";
import { buildReport } from "./scoring";

const pause = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

/** The prompts live on the server, in prompts.server.ts. */
async function ask(task: Task, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  for (let tries = 0; ; tries++) {
    let res: Response;
    try {
      res = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${await idToken()}` },
        body: JSON.stringify({ task, input }),
      });
    } catch (err) {
      if (err instanceof TypeError) throw new Error("We couldn't reach the AI. Check your connection and try again.");
      throw err;
    }
    const data = (await res.json().catch(() => ({}))) as {
      result?: Record<string, unknown>;
      error?: string;
      retryAfter?: number;
    };
    if (res.ok && data.result) return data.result;
    // The free limit is per minute, so a short wait usually clears it.
    if (res.status === 429 && data.retryAfter && data.retryAfter <= 65 && tries < 2) {
      await pause(data.retryAfter + 1);
      continue;
    }
    throw new Error(data.error || "The AI didn't answer. Please try again.");
  }
}

export async function analyze(doc: DocumentInfo, job: Job | null): Promise<Report> {
  const ai = await ask("analyze", { cv: doc.text, job });
  return buildReport(ai, doc.text, checkDocument(doc), !!job);
}

export const parseCv = async (text: string): Promise<CvData> => toCvData(await ask("parseCv", { cv: text }));

export async function tailor(cv: CvData, job: Job) {
  // Empty fields only use up the token limit.
  const compact = JSON.stringify(cv, (_, v) => (v === "" || (Array.isArray(v) && !v.length) ? undefined : v));
  const r = await ask("tailor", { cv: compact, job });
  return { changes: diffTailored(cv, r), gaps: strings(r.gaps) };
}

/** Cleans up a job page that had no structured data. */
export async function cleanJob(job: Job): Promise<Job> {
  const r = await ask("cleanJob", { title: job.title, page: job.description });
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return {
    title: s(r.title),
    company: s(r.company),
    location: s(r.location),
    description: s(r.description),
    url: job.url,
  };
}

export const writeSummary = async (cv: CvData, job: Job | null): Promise<string[]> =>
  strings((await ask("summary", { cv: toPlainText(cv), job })).options);

export async function writeBullets(
  entry: { title: string; org: string; bullets: string[] },
  notes: string,
  job: Job | null
): Promise<string[]> {
  const current = entry.bullets.filter((b) => b.trim()).join("\n");
  return strings((await ask("bullets", { title: entry.title, org: entry.org, current, notes, job })).bullets);
}

export async function suggestSkills(cv: CvData, job: Job | null) {
  const r = await ask("skills", { cv: toPlainText(cv), job });
  return { shown: strings(r.shown), ask: strings(r.ask) };
}

export async function jobKeywords(job: Job) {
  const r = await ask("keywords", { job });
  return list(r.keywords)
    .map((k) => k as { term?: unknown; importance?: unknown })
    .filter((k) => typeof k?.term === "string" && k.term.trim())
    .map((k) => ({
      term: (k.term as string).trim(),
      importance: k.importance === "nice" ? ("nice" as const) : ("must" as const),
    }));
}
