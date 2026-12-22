import type { AtsCheck, Keyword, Report, Requirement } from "./types";
import { atsScore } from "./ats";
import { list, strings } from "./cv";
import { hasTerm, isGrounded, normalize } from "./text";

const clamp = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0;
};
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const rows = (v: unknown) =>
  list(v).filter((x) => x && typeof x === "object") as Record<string, unknown>[];
const weight = (i: string) => (i === "must" ? 3 : 1);

export function matchKeywords(
  text: string,
  keywords: Pick<Keyword, "term" | "importance">[]
): Keyword[] {
  return keywords.map((k) => ({ ...k, found: hasTerm(text, k.term) }));
}

export function matchScore(reqs: Requirement[], keywords: Keyword[]): number {
  const ratio = <T extends { importance: string }>(
    items: T[],
    value: (t: T) => number
  ) => {
    const total = items.reduce((n, i) => n + weight(i.importance), 0);
    return total
      ? items.reduce((n, i) => n + weight(i.importance) * value(i), 0) / total
      : null;
  };
  const r = ratio(reqs, (x) =>
    x.status === "met" ? 1 : x.status === "partial" ? 0.5 : 0
  );
  const k = ratio(keywords, (x) => (x.found ? 1 : 0));
  if (r === null && k === null) return 0;
  if (r === null) return Math.round(k! * 100);
  if (k === null) return Math.round(r * 100);
  return Math.round((r * 0.65 + k * 0.35) * 100);
}

/**
 * Builds the final report. The AI judges the writing and maps requirements to
 * quotes; scores are computed here, so the same evidence gives the same score.
 */
export function buildReport(
  ai: Record<string, unknown>,
  text: string,
  checks: AtsCheck[],
  hasJob: boolean
): Report {
  const requirements: Requirement[] = !hasJob
    ? []
    : rows(ai.requirements)
        .filter((r) => s(r.text))
        .map((r) => {
          const evidence = s(r.evidence);
          let status: Requirement["status"] =
            r.status === "met" || r.status === "partial" ? r.status : "missing";
          let advice = s(r.advice);
          if (status !== "missing" && !isGrounded(text, evidence)) {
            status = status === "met" ? "partial" : "missing";
            advice =
              advice || "Your CV does not state this clearly. Spell it out.";
          }
          return {
            text: s(r.text),
            importance: r.importance === "nice" ? "nice" : "must",
            status,
            evidence: status === "missing" ? "" : evidence,
            advice,
          };
        });

  const seen = new Set<string>();
  const keywords = !hasJob
    ? []
    : matchKeywords(
        text,
        rows(ai.keywords)
          .map((k) => ({
            term: s(k.term),
            importance: k.importance === "nice" ? ("nice" as const) : ("must" as const),
          }))
          .filter((k) => {
            const key = normalize(k.term);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          })
      );

  const c = (ai.content ?? {}) as Record<string, unknown>;
  const content = Math.round(
    clamp(c.impact) * 0.4 + clamp(c.clarity) * 0.3 + clamp(c.relevance) * 0.3
  );
  const ats = atsScore(checks);
  const match = hasJob ? matchScore(requirements, keywords) : null;
  let overall =
    match === null
      ? ats * 0.45 + content * 0.55
      : match * 0.45 + ats * 0.25 + content * 0.3;
  // An unreadable file never reaches a recruiter, however good the content is.
  if (checks.some((x) => x.id === "readable" && x.status === "fail"))
    overall = Math.min(overall, 35);

  const order = { high: 0, medium: 1, low: 2 };
  return {
    verdict: s(ai.verdict),
    scores: { overall: Math.round(overall), ats, content, match },
    checks,
    requirements,
    keywords,
    strengths: strings(ai.strengths),
    findings: rows(ai.findings)
      .filter((f) => s(f.title))
      .map((f) => ({
        severity: (f.severity === "high" || f.severity === "low"
          ? f.severity
          : "medium") as "high" | "medium" | "low",
        section: s(f.section),
        title: s(f.title),
        detail: s(f.detail),
      }))
      .sort((a, b) => order[a.severity] - order[b.severity]),
    rewrites: rows(ai.rewrites)
      .filter((r) => s(r.after) && isGrounded(text, s(r.before)))
      .map((r) => ({ before: s(r.before), after: s(r.after), why: s(r.why) })),
  };
}
