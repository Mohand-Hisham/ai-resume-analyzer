import type { AtsCheck, CheckStatus, CvData, DocumentInfo } from "./types";
import { toPlainText } from "./cv";

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(?:\+|\b0|\()?\d[\d\s().-]{7,}\d/;
const YEAR = /\b(?:19|20)\d{2}\b/;
const LINKEDIN = /linkedin\.com\/in\//i;
const PRONOUN = /\b(?:I|I'm|I've|my|me|myself)\b/g;

const SECTIONS: [string, RegExp][] = [
  [
    "Work Experience",
    /^(?:(?:work|professional|relevant)\s+)?(?:experience|history)$|^employment(?: history)?$/i,
  ],
  [
    "Education",
    /^education(?:al background)?(?: (?:and|&) (?:training|certifications?))?$|^academic background$/i,
  ],
  [
    "Skills",
    /^(?:(?:technical|core|key|professional) )?(?:skills|competencies)(?: (?:and|&) \w+)?$/i,
  ],
  [
    "Summary",
    /^(?:(?:professional|career|executive) )?(?:summary|profile|objective)$|^about me$/i,
  ],
];

const headingOf = (line: string) =>
  line
    .replace(/[:|_•\-–—]+\s*$/g, "")
    // letter-spaced headings such as "S K I L L S"
    .replace(/^(?:\p{L} ){3,}\p{L}$/u, (m) => m.replace(/ /g, ""))
    .trim();

export function findSections(text: string): string[] {
  const lines = text.split("\n").map(headingOf);
  return SECTIONS.filter(([, re]) => lines.some((l) => re.test(l))).map(
    ([name]) => name
  );
}

export const VERBS =
  /^(?:achiev|accelerat|administ|advis|analy[sz]|architect|assist|automat|boost|built|build|co-?ordinat|collaborat|conduct|consolidat|creat|cut|deliver|deploy|design|develop|direct|drove|engineer|establish|expand|generat|grew|handl|implement|improv|increas|initiat|integrat|introduc|launch|led|lead|maintain|manag|mentor|migrat|modern|negotiat|operat|optimi[sz]|orchestrat|organi[sz]|overs|own|partner|perform|plann|prepar|present|produc|provid|ran|rebuil|redesign|reduc|refactor|resolv|review|sav|scal|secur|serv|shipp|simplif|sold|spearhead|streamlin|supervis|support|taught|test|train|transform|wrote)/i;

const bulletLines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^[•●▪◦‣·*\-–]\s*\S/.test(l))
    .map((l) => l.replace(/^[•●▪◦‣·*\-–]\s*/, ""));

const check = (
  id: string,
  label: string,
  weight: number,
  status: CheckStatus,
  detail: string
): AtsCheck => ({ id, label, weight, status, detail });

/** Checks on the words themselves. Shared by uploads and the CV builder. */
function contentChecks(text: string, bullets: string[]): AtsCheck[] {
  const out: AtsCheck[] = [];
  const words = text.split(/\s+/).filter(Boolean).length;

  const email = EMAIL.test(text);
  const phone = PHONE.test(text);
  out.push(
    check(
      "contact",
      "Contact details",
      12,
      email && phone ? "pass" : email || phone ? "warn" : "fail",
      email && phone
        ? "Email and phone number were both read."
        : `No ${[!email && "email", !phone && "phone number"].filter(Boolean).join(" or ")} was found in the body text. If it is in a page header, footer or icon, move it into the main text.`
    )
  );
  out.push(
    check(
      "linkedin",
      "LinkedIn profile",
      3,
      LINKEDIN.test(text) ? "pass" : "warn",
      LINKEDIN.test(text)
        ? "Profile URL found."
        : "Add the full URL (linkedin.com/in/your-name) as text."
    )
  );

  const found = findSections(text);
  const missing = ["Work Experience", "Education", "Skills"].filter(
    (s) => !found.includes(s)
  );
  out.push(
    check(
      "sections",
      "Standard section headings",
      15,
      missing.length === 0 ? "pass" : missing.length === 1 ? "warn" : "fail",
      missing.length
        ? `Not recognised: ${missing.join(", ")}. Put these standard names on their own line so the parser can file your content.`
        : "Experience, Education and Skills are all labelled clearly."
    )
  );
  out.push(
    check(
      "dates",
      "Dates",
      8,
      YEAR.test(text) ? "pass" : "fail",
      YEAR.test(text)
        ? "Dates with years were found."
        : "No years were found. Use a format like Jan 2022 - Mar 2024."
    )
  );
  out.push(
    check(
      "length",
      "Length",
      6,
      words >= 250 && words <= 1100 ? "pass" : words < 120 ? "fail" : "warn",
      `${words} words. ${words < 250 ? "That gives the ATS little to match; aim for 300 to 900." : words > 1100 ? "Trim older or less relevant roles." : "A good range for one to two pages."}`
    )
  );

  if (bullets.length >= 3) {
    const measured = bullets.filter((b) => /\d/.test(b)).length;
    const share = measured / bullets.length;
    out.push(
      check(
        "metrics",
        "Measurable results",
        8,
        share >= 0.3 ? "pass" : share > 0 ? "warn" : "fail",
        `${measured} of ${bullets.length} bullet points include a number. Aim for at least a third.`
      )
    );
    const strong = bullets.filter((b) => VERBS.test(b)).length;
    out.push(
      check(
        "verbs",
        "Action verbs",
        6,
        strong / bullets.length >= 0.6 ? "pass" : "warn",
        `${strong} of ${bullets.length} bullet points open with a recognised action verb such as Built, Led or Reduced.`
      )
    );
  } else {
    out.push(
      check(
        "metrics",
        "Bullet points",
        14,
        bullets.length ? "warn" : "fail",
        `${bullets.length} bullet points were recognised. Describe each role with 3 to 6 bullets.`
      )
    );
  }
  const pronouns = text.match(PRONOUN)?.length ?? 0;
  out.push(
    check(
      "pronouns",
      "No first-person wording",
      3,
      pronouns > 2 ? "warn" : "pass",
      pronouns > 2
        ? `Found ${pronouns} uses of I, my or me. Start with the verb instead.`
        : "Written in standard CV style."
    )
  );
  if (/\[[^\]\n]{1,40}\]/.test(text))
    out.push(
      check(
        "placeholders",
        "Unfinished placeholders",
        10,
        "fail",
        "There is still text in [brackets]. Replace it with your real figure or remove it."
      )
    );
  return out;
}

export function checkDocument(doc: DocumentInfo): AtsCheck[] {
  const garbled =
    (doc.text.match(/[\uFFFD\uE000-\uF8FF]/g)?.length ?? 0) /
    Math.max(doc.text.length, 1);
  return [
    check(
      "readable",
      "Selectable text",
      25,
      doc.scanned ? "fail" : "pass",
      doc.scanned
        ? "This file is an image, so most ATS software will read it as blank. Rebuild it as real text."
        : "The file contains real text that software can read."
    ),
    check(
      "columns",
      "Single-column layout",
      12,
      doc.multiColumn ? "fail" : "pass",
      doc.multiColumn
        ? "Two columns were detected. Older parsers read straight across and mix the columns together."
        : "Text runs in one column, in reading order."
    ),
    ...(doc.kind === "docx"
      ? [
          check(
            "tables",
            "No tables",
            8,
            doc.tables ? "fail" : "pass",
            doc.tables
              ? `${doc.tables} table${doc.tables > 1 ? "s" : ""} found. Table content is often skipped or scrambled.`
              : "No tables found."
          ),
        ]
      : []),
    check(
      "images",
      "No images or graphics",
      5,
      doc.images > 0 && !doc.scanned ? "warn" : doc.scanned ? "fail" : "pass",
      doc.images
        ? "Images are ignored by ATS software. Make sure no information exists only in a picture, icon or skill bar."
        : "No embedded images."
    ),
    check(
      "characters",
      "Clean characters",
      6,
      garbled > 0.01 ? "fail" : garbled > 0 ? "warn" : "pass",
      garbled
        ? "Icon fonts or unreadable symbols were found. Replace them with plain text."
        : "No icon fonts or broken symbols."
    ),
    ...(doc.kind === "pdf"
      ? [
          check(
            "pages",
            "Page count",
            4,
            doc.pages <= 2 ? "pass" : "warn",
            `${doc.pages} page${doc.pages > 1 ? "s" : ""}.${doc.pages > 2 ? " Two is the usual maximum outside academia." : ""}`
          ),
        ]
      : []),
    ...contentChecks(doc.text, bulletLines(doc.text)),
  ];
}

/** Live checks for the builder. Layout is safe by design, so only words count. */
export const checkCv = (cv: CvData): AtsCheck[] =>
  contentChecks(
    toPlainText(cv),
    [...cv.experience, ...cv.projects]
      .flatMap((e) => e.bullets)
      .filter((b) => b.trim())
  );

export function atsScore(checks: AtsCheck[]): number {
  const total = checks.reduce((n, c) => n + c.weight, 0);
  const got = checks.reduce(
    (n, c) =>
      n + c.weight * (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0),
    0
  );
  return total ? Math.round((got / total) * 100) : 0;
}
