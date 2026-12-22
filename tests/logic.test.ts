import { describe, expect, it } from "vitest";
import { atsScore, checkCv, checkDocument, findSections } from "~/lib/ats";
import { applyChanges, diffTailored, toCvData, toPlainText } from "~/lib/cv";
import { isMultiColumn, type Segment } from "~/lib/document";
import { parseJson } from "~/lib/ai";
import { buildReport } from "~/lib/scoring";
import { readAnalysis } from "~/lib/storage";
import { hasTerm, isGrounded } from "~/lib/text";
import { sampleCv } from "./fixtures";

describe("term matching", () => {
  it.each([
    ["Built with C++ and C#", "C++", true],
    ["Built with C++", "C", false],
    ["Expert in JavaScript", "Java", false],
    ["Uses ASP and .NET daily", ".NET", true],
    ["Deployed on K8s.", "Kubernetes", true],
    ["Node, Express", "Node.js", true],
    ["wrote a unit test", "Unit Tests", true],
    ["CI/CD pipelines", "CI/CD pipeline", true],
    ["reactive systems", "React", false],
  ])("%s / %s → %s", (text, term, want) => expect(hasTerm(text, term)).toBe(want));

  it("spots quotes that aren't in the CV", () => {
    const t = toPlainText(sampleCv);
    expect(isGrounded(t, "Reduced page load time by 38%")).toBe(true);
    expect(isGrounded(t, "Managed AWS infrastructure for banks")).toBe(false);
  });
});

describe("ATS checks", () => {
  const doc = { kind: "pdf" as const, text: toPlainText(sampleCv), pages: 1, multiColumn: false, images: 0, tables: 0, scanned: false };
  it("recognises common headings only when on their own line", () => {
    expect(findSections("PROFESSIONAL EXPERIENCE\nE D U C A T I O N\nTechnical Skills:")).toEqual(["Work Experience", "Education", "Skills"]);
    expect(findSections("I have experience and skills")).toEqual([]);
  });
  it("penalises columns, tables and scans", () => {
    const good = atsScore(checkDocument(doc));
    expect(atsScore(checkDocument({ ...doc, multiColumn: true }))).toBeLessThan(good);
    expect(atsScore(checkDocument({ ...doc, scanned: true, images: 1 }))).toBeLessThan(good - 15);
  });
  it("flags leftover placeholders", () => {
    const cv = structuredClone(sampleCv);
    cv.experience[0].bullets.push("Cut costs by [number]%");
    expect(checkCv(cv).find((c) => c.id === "placeholders")?.status).toBe("fail");
  });
  it("tells two columns from right-aligned dates", () => {
    const seg = (x: number, end: number, i: number, text = "some words"): Segment => ({ x, end, y: 800 - i * 14, text });
    const rows = [...Array(20).keys()];
    expect(isMultiColumn(rows.flatMap((i) => [seg(40, 180, i), seg(220, 540, i)]), 595)).toBe(true);
    expect(isMultiColumn(rows.flatMap((i) => (i % 3 ? [seg(50, 540, i)] : [seg(50, 200, i), seg(440, 545, i, "Jan 2020 - Present")])), 595)).toBe(false);
  });
});

describe("report", () => {
  const text = toPlainText(sampleCv);
  const ai = {
    content: { impact: 60, clarity: 70, relevance: 80 },
    requirements: [
      { text: "React", importance: "must", status: "met", evidence: "Built a React design system" },
      { text: "AWS", importance: "must", status: "met", evidence: "Ran AWS clusters in production" },
    ],
    keywords: [{ term: "React", importance: "must" }, { term: "react" }, { term: "GraphQL", importance: "nice" }],
    rewrites: [{ before: "Never written here before", after: "x" }],
  };
  it("downgrades claims without real evidence and checks keywords itself", () => {
    const r = buildReport(ai, text, checkCv(sampleCv), true);
    expect(r.requirements.map((x) => x.status)).toEqual(["met", "partial"]);
    expect(r.keywords.map((k) => k.found)).toEqual([true, false]);
    expect(r.rewrites).toEqual([]);
    expect(r.scores.match).toBe(75);
  });
  it("omits match without a job and survives an empty reply", () => {
    expect(buildReport(ai, text, [], false).scores.match).toBeNull();
    expect(buildReport({}, text, [], true).scores.overall).toBe(0);
  });
  it("caps unreadable files", () => {
    const checks = [{ id: "readable", label: "", status: "fail" as const, detail: "", weight: 1 }];
    expect(buildReport({ content: { impact: 100, clarity: 100, relevance: 100 } }, text, checks, false).scores.overall).toBe(35);
  });
});

describe("tailoring", () => {
  const changes = diffTailored(sampleCv, {
    summary: { text: "React developer who grew revenue 90%", reason: "" },
    experience: [
      { id: "e1", title: "CTO", company: "Fake", bullets: ["Reduced page load time by 38% with React"] },
      { id: "nope", bullets: ["Invented role"] },
    ],
    skills: [{ name: "react" }, { name: "Unit tests" }, { name: "Rust" }],
  });
  it("warns about new figures and unsupported skills", () => {
    const by = (k: string) => changes.find((c) => c.id.startsWith(k))!;
    expect(by("summary").warnings[0]).toContain("90");
    expect(by("experience").warnings).toEqual([]);
    expect(by("skill:Unit").warnings).toEqual([]);
    expect(by("skill:Rust").warnings).toHaveLength(1);
    expect(changes).toHaveLength(4);
  });
  it("never changes titles or employers, and leaves the original alone", () => {
    const next = applyChanges(sampleCv, changes);
    expect(next.experience[0]).toMatchObject({ title: "Frontend Developer", company: "Northwind" });
    expect(next.experience).toHaveLength(2);
    expect(next.skills[0].items).toContain("Rust");
    expect(sampleCv.skills[0].items).not.toContain("Rust");
  });
});

it("reads JSON wrapped in prose", () => {
  expect(parseJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
  expect(() => parseJson("no")).toThrow();
});
it("makes a full CV from partial data", () => {
  expect(toCvData({ skills: [{ items: ["a", null, 3] }], experience: "x" })).toMatchObject({ skills: [{ items: ["a", "3"] }], experience: [], contact: { email: "" } });
});
it("opens reviews saved by the previous version", () => {
  const a = readAnalysis(JSON.stringify({ id: "1", companyName: "Acme", resumePath: "/u/cv.pdf", feedback: { overallScore: 71, ATS: { score: 60, tips: [{ type: "improve", tip: "Fix" }, { type: "good", tip: "Nice" }] } } }));
  expect(a).toMatchObject({ fileName: "cv.pdf", job: { company: "Acme" }, report: { scores: { overall: 71 }, strengths: ["Nice"], findings: [{ title: "Fix" }] } });
  expect(readAnalysis(JSON.stringify({ id: "2", feedback: "" }))?.report).toBeNull();
});
