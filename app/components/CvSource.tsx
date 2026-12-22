import { useEffect, useState } from "react";
import { parseCv } from "~/lib/ai";
import { readDocument } from "~/lib/document";
import { listCvs } from "~/lib/storage";
import type { CvData, CvDoc } from "~/lib/types";
import FilePicker from "./FilePicker";

export interface Picked {
  cvId: string;
  file: File | null;
}

/** Choose a saved CV or upload a file. */
export default function CvSource({ value, onChange }: { value: Picked; onChange: (p: Picked) => void }) {
  const [cvs, setCvs] = useState<CvDoc[]>([]);
  useEffect(() => {
    listCvs().then(setCvs).catch(() => setCvs([]));
  }, []);
  return (
    <div className="space-y-4">
      {cvs.length > 0 && (
        <div>
          <label className="label" htmlFor="saved-cv">Saved CV</label>
          <select id="saved-cv" className="field" value={value.cvId} onChange={(e) => onChange({ cvId: e.target.value, file: null })}>
            <option value="">Upload a file instead</option>
            {cvs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      {!value.cvId && <FilePicker file={value.file} onChange={(file) => onChange({ cvId: "", file })} />}
    </div>
  );
}

export async function importFile(file: File): Promise<CvData> {
  const { info } = await readDocument(file);
  return parseCv(info.text);
}
