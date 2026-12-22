/** Groups of spellings that recruiters and ATS searches treat as one term. */
const ALIASES: string[][] = [
  ["javascript", "js"],
  ["typescript", "ts"],
  ["node.js", "nodejs", "node"],
  ["react", "react.js", "reactjs"],
  ["next.js", "nextjs"],
  ["vue", "vue.js", "vuejs"],
  ["kubernetes", "k8s"],
  ["postgresql", "postgres"],
  ["amazon web services", "aws"],
  ["google cloud platform", "google cloud", "gcp"],
  ["ci/cd", "cicd", "continuous integration"],
  ["machine learning", "ml"],
  ["artificial intelligence", "ai"],
  ["user experience", "ux"],
  ["user interface", "ui"],
  ["search engine optimization", "seo"],
  ["customer relationship management", "crm"],
  ["quality assurance", "qa"],
  ["human resources", "hr"],
  ["microsoft excel", "ms excel", "excel"],
  ["rest api", "rest apis", "restful api", "restful apis"],
  ["object-oriented programming", "oop"],
  [".net", "dotnet"],
  ["golang", "go language"],
];

export const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const contains = (haystack: string, term: string) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}+#])${escapeRe(term)}(?:s|es)?(?![\\p{L}\\p{N}+#])`,
    "u"
  ).test(haystack);

/** Whole-term search that understands C++ / C# / .NET and common aliases. */
export function hasTerm(text: string, term: string): boolean {
  const hay = normalize(text);
  const t = normalize(term);
  if (!t) return false;
  const variants = ALIASES.find((group) => group.includes(t)) ?? [t];
  if (variants.some((v) => contains(hay, v))) return true;
  // "unit tests" in the posting should match "unit test" in the CV
  return t.length > 4 && t.endsWith("s") && contains(hay, t.slice(0, -1));
}

/** True when a quote the AI gave really comes from the CV. */
export function isGrounded(text: string, quote: string): boolean {
  const words = (s: string) => normalize(s).match(/[\p{L}\p{N}+#]+/gu) ?? [];
  const q = words(quote).filter((w) => w.length > 2);
  if (!q.length) return false;
  const have = new Set(words(text));
  return q.filter((w) => have.has(w)).length / q.length >= 0.75;
}

export const numbersIn = (s: string) =>
  (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,/g, ""));
