import { Download } from "lucide-react";
import { useState } from "react";
import { toPlainText } from "~/lib/cv";
import { download, pdfSupports, toDocx, toPdf } from "~/lib/export";
import type { CvDoc } from "~/lib/types";
import { ErrorNote } from "./ui";

export default function ExportButtons({ cv }: { cv: CvDoc }) {
  const [error, setError] = useState("");
  const pdfOk = pdfSupports(cv.data);
  const name = (cv.data.contact.fullName ? `${cv.data.contact.fullName} CV` : cv.name).replace(/[\\/:*?"<>|]+/g, " ").trim();
  const run = (ext: string, make: () => Promise<Blob>) => async () => {
    setError("");
    try {
      download(await make(), `${name}.${ext}`);
    } catch {
      setError("The file couldn't be created. Please try again.");
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary btn-sm" disabled={!pdfOk} onClick={run("pdf", () => toPdf(cv.data))}>
          <Download className="size-4" aria-hidden /> PDF
        </button>
        <button className="btn btn-secondary btn-sm" onClick={run("docx", () => toDocx(cv.data))}>Word</button>
        <button className="btn btn-secondary btn-sm" onClick={run("txt", async () => new Blob([toPlainText(cv.data)], { type: "text/plain" }))}>
          Plain text
        </button>
      </div>
      {!pdfOk && (
        <p className="text-sm text-muted">
          PDF export covers Latin letters only. This CV uses other characters, so download it as Word and save as PDF from there.
        </p>
      )}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
