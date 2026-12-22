import { expect, it } from "vitest";
import mammoth from "mammoth";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { checkDocument } from "~/lib/ats";
import { isMultiColumn, toSegments } from "~/lib/document";
import { pdfSupports, toDocx, toPdf } from "~/lib/export";
import { sampleCv } from "./fixtures";

const long = structuredClone(sampleCv);
for (let i = 0; i < 12; i++) long.experience.push({ ...sampleCv.experience[0], id: `x${i}` });

it("exports a PDF that reads back in order, in one column", async () => {
  const pdf = await getDocument({ data: new Uint8Array(await (await toPdf(long)).arrayBuffer()) }).promise;
  expect(pdf.numPages).toBeGreaterThan(1);
  let text = "";
  for (let n = 1; n <= pdf.numPages; n++) {
    const items = (await (await pdf.getPage(n)).getTextContent()).items.filter((i) => "str" in i);
    const segs = toSegments(items as never);
    expect(isMultiColumn(segs, 595)).toBe(false);
    text += segs.map((s) => s.text).join("\n") + "\n";
  }
  for (const s of ["Lina Haddad", "lina@example.com", "Reduced page load time by 38%", "unit tests – and résumé tools", "Jan 2021 - Present", "Arabic (Native)"]) expect(text).toContain(s);
  expect(text.indexOf("WORK EXPERIENCE")).toBeLessThan(text.indexOf("EDUCATION"));
  const checks = checkDocument({ kind: "pdf", text, pages: 2, multiColumn: false, images: 0, tables: 0, scanned: false });
  expect(checks.filter((c) => c.status === "fail")).toEqual([]);
});

it("exports a Word file without tables", async () => {
  const buffer = Buffer.from(await (await toDocx(sampleCv)).arrayBuffer());
  const { value } = await mammoth.convertToHtml({ buffer });
  expect(value).toContain("<h1>Work Experience</h1>");
  expect(value).toContain("<li>Reduced page load time by 38%</li>");
  expect(value).not.toContain("<table");
});

it("knows which scripts the PDF fonts can't draw", () => {
  expect(pdfSupports(sampleCv)).toBe(true);
  expect(pdfSupports({ ...sampleCv, summary: "مطور واجهات" })).toBe(false);
});
