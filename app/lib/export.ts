import type { CvData } from "./types";
import { contactLine, toBlocks, toPlainText } from "./cv";

// Characters the built-in PDF fonts can draw (Windows-1252).
const PDF_SAFE = /^[\n\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/;
export const pdfSupports = (cv: CvData) => PDF_SAFE.test(toPlainText(cv).normalize("NFC"));

/** Real, selectable text in one column: no tables, images or text boxes. */
export async function toPdf(cv: CvData): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const M = 50;
  const W = doc.internal.pageSize.getWidth() - M * 2;
  const H = doc.internal.pageSize.getHeight();
  let y = M;
  const room = (h: number) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const font = (size: number, bold = false) =>
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
  const para = (text: string, size = 10.5, bold = false, indent = 0, width = W) => {
    font(size, bold);
    const lh = size * 1.35;
    for (const line of doc.splitTextToSize(text.normalize("NFC"), width - indent) as string[]) {
      room(lh);
      doc.text(line, M + indent, y + size);
      y += lh;
    }
  };

  doc.setProperties({ title: `${cv.contact.fullName} CV`.trim(), author: cv.contact.fullName });
  if (cv.contact.fullName) para(cv.contact.fullName, 20, true);
  if (cv.contact.headline) para(cv.contact.headline, 12);
  const contact = contactLine(cv);
  if (contact) para(contact, 10);

  for (const block of toBlocks(cv)) {
    y += 12;
    room(60); // keep a heading with the text below it
    para(block.heading.toUpperCase(), 11.5, true);
    doc.setLineWidth(0.6).line(M, y + 1, M + W, y + 1);
    y += 6;
    for (const e of block.entries) {
      if (e.title) {
        room(45);
        font(10.5);
        const dateWidth = e.right ? doc.getTextWidth(e.right) : 0;
        const top = y;
        para(e.title, 10.5, true, 0, W - dateWidth - 12);
        if (e.right) {
          font(10.5);
          doc.text(e.right, M + W - dateWidth, top + 10.5);
        }
      }
      if (e.subtitle) para(e.subtitle);
      if (e.text) para(e.text);
      for (const b of e.bullets ?? []) {
        room(14.2);
        font(10.5);
        doc.text("•", M + 4, y + 10.5);
        para(b, 10.5, false, 16);
      }
      if (e.title) y += 5;
    }
  }
  return doc.output("blob");
}

export async function toDocx(cv: CvData): Promise<Blob> {
  const d = await import("docx");
  const P = (text: string, o: object = {}, run: object = {}) =>
    new d.Paragraph({ ...o, children: [new d.TextRun({ text, ...run })] });
  const children = [];
  if (cv.contact.fullName) children.push(P(cv.contact.fullName, {}, { bold: true, size: 40 }));
  if (cv.contact.headline) children.push(P(cv.contact.headline, {}, { size: 24 }));
  if (contactLine(cv)) children.push(P(contactLine(cv)));
  for (const block of toBlocks(cv)) {
    children.push(
      P(block.heading, {
        heading: d.HeadingLevel.HEADING_1,
        border: { bottom: { style: d.BorderStyle.SINGLE, size: 6, color: "000000", space: 1 } },
      })
    );
    for (const e of block.entries) {
      if (e.title)
        children.push(
          new d.Paragraph({
            keepNext: true,
            spacing: { before: 100 },
            tabStops: [{ type: d.TabStopType.RIGHT, position: 9900 }],
            children: [
              new d.TextRun({ text: e.title, bold: true }),
              ...(e.right ? [new d.TextRun({ text: `\t${e.right}` })] : []),
            ],
          })
        );
      if (e.subtitle) children.push(P(e.subtitle));
      if (e.text) children.push(P(e.text));
      for (const b of e.bullets ?? []) children.push(P(b, { bullet: { level: 0 } }));
    }
  }
  return d.Packer.toBlob(
    new d.Document({
      creator: cv.contact.fullName,
      title: `${cv.contact.fullName} CV`.trim(),
      styles: {
        default: {
          document: { run: { font: "Arial", size: 21 } },
          heading1: {
            run: { font: "Arial", size: 23, bold: true, allCaps: true, color: "000000" },
            paragraph: { spacing: { before: 220, after: 80 } },
          },
        },
      },
      sections: [
        {
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
          children,
        },
      ],
    })
  );
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
