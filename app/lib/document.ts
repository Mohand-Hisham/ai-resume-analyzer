import type { DocumentInfo } from "./types";

export interface Segment {
  x: number;
  end: number;
  y: number;
  text: string;
}

/** Joins the small text runs of a PDF page into lines, split at wide gaps. */
export function toSegments(
  items: { str: string; transform: number[]; width: number }[]
): Segment[] {
  const out: Segment[] = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const x = it.transform[4];
    const y = it.transform[5];
    const size = Math.abs(it.transform[3]) || 10;
    const last = out[out.length - 1];
    const gap = last ? x - last.end : 0;
    if (last && Math.abs(last.y - y) < size * 0.4 && gap > -size && gap < size * 2) {
      const space = gap > size * 0.15 && !last.text.endsWith(" ") && !it.str.startsWith(" ");
      last.text += (space ? " " : "") + it.str;
      last.end = x + it.width;
    } else out.push({ x, end: x + it.width, y, text: it.str });
  }
  return out;
}

const DATE = /\b(?:19|20)\d{2}\b|present/i;

/** Looks for a second block of text that starts at its own left edge. */
export function isMultiColumn(segments: Segment[], pageWidth: number): boolean {
  if (segments.length < 16) return false;
  const buckets = new Map<number, number>();
  for (const s of segments) {
    if (s.x < pageWidth * 0.25 || s.x > pageWidth * 0.8) continue;
    if (DATE.test(s.text) && s.text.length < 30) continue; // right-hand dates
    const b = Math.round(s.x / 4);
    buckets.set(b, (buckets.get(b) ?? 0) + 1);
  }
  const best = [...buckets].sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] < Math.max(6, segments.length * 0.2)) return false;
  const edge = best[0] * 4;
  const left = segments.filter((s) => s.x < edge - 20);
  if (left.length < 5) return false;
  return left.filter((s) => s.end > edge + 5).length / left.length < 0.3;
}

async function loadPdfJs() {
  const [lib, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  return lib;
}

/** A small picture of the page for the report, well under the 1 MB record limit. */
function shrink(page: HTMLCanvasElement): string {
  const small = document.createElement("canvas");
  small.width = 800;
  small.height = Math.min(2400, Math.round((800 * page.height) / page.width));
  const ctx = small.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(page, 0, 0, small.width, small.height);
  const url = small.toDataURL("image/jpeg", 0.75);
  return url.length < 900_000 ? url : "";
}

async function readPdf(file: File): Promise<{ info: DocumentInfo; image: string }> {
  const lib = await loadPdfJs();
  const task = lib.getDocument({ data: await file.arrayBuffer() });
  const pdf = await task.promise;
  try {
    let text = "";
    let images = 0;
    let multiColumn = false;
    let image = "";
    let picture: Blob | null = null;
    for (let n = 1; n <= Math.min(pdf.numPages, 10); n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const segments = toSegments(
        content.items.filter((i): i is Extract<typeof i, { str: string }> => "str" in i)
      );
      let y: number | null = null;
      for (const s of segments) {
        if (y !== null) text += Math.abs(y - s.y) < 3 ? "  " : "\n";
        text += s.text;
        y = s.y;
      }
      text += "\n";
      multiColumn ||= isMultiColumn(segments, page.getViewport({ scale: 1 }).width);
      const ops = await page.getOperatorList();
      images += ops.fnArray.filter(
        (f) => f === lib.OPS.paintImageXObject || f === lib.OPS.paintInlineImageXObject
      ).length;
      if (n === 1) {
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        picture = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
        image = shrink(canvas);
      }
    }
    const scanned = text.replace(/\s/g, "").length < 100;
    if (scanned && picture) {
      const { readImage } = await import("./ocr");
      text = (await readImage(picture)) || text;
    }
    return {
      info: { kind: "pdf", text: text.trim(), pages: pdf.numPages, multiColumn, images, tables: 0, scanned },
      image,
    };
  } finally {
    await task.destroy();
  }
}

async function readDocx(file: File): Promise<{ info: DocumentInfo; image: string }> {
  const { default: mammoth } = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const dom = new DOMParser().parseFromString(html, "text/html");
  const lines = [...dom.body.querySelectorAll("p,li,h1,h2,h3,h4,h5,h6")]
    .filter((el) => !(el.tagName === "P" && el.closest("li")))
    .map((el) => (el.tagName === "LI" ? "- " : "") + (el.textContent ?? "").trim())
    .filter((l) => l.replace("- ", ""));
  return {
    info: {
      kind: "docx",
      text: lines.join("\n"),
      pages: 0,
      multiColumn: false,
      images: dom.images.length,
      tables: dom.querySelectorAll("table").length,
      scanned: false,
    },
    image: "",
  };
}

export async function readDocument(file: File) {
  const word = /\.docx$/i.test(file.name);
  let result;
  try {
    result = await (word ? readDocx(file) : readPdf(file));
  } catch (err) {
    if ((err as Error)?.name === "PasswordException")
      throw new Error("This PDF is password protected. Save a copy without the password and try again.");
    throw new Error("We couldn't read this file. Try exporting it again as PDF or Word.");
  }
  if (result.info.text.length < 50)
    throw new Error("We couldn't find any text in this file.");
  return result;
}
