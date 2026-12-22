import { useState } from "react";
import { useNavigate } from "react-router";
import { importFile } from "~/components/CvSource";
import FilePicker from "~/components/FilePicker";
import { ErrorNote, PageHeader, Spinner } from "~/components/ui";
import { emptyCv, newExperience } from "~/lib/cv";
import { errorMessage } from "~/lib/errors";
import { saveCv } from "~/lib/storage";
import { generateUUID } from "~/lib/utils";

export const meta = () => [{ title: "Build a CV | Resumind" }];

export default function Builder() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"" | "import" | "blank">("");
  const [error, setError] = useState("");

  const start = async (from: File | null) => {
    setBusy(from ? "import" : "blank");
    setError("");
    try {
      const data = from ? await importFile(from) : { ...emptyCv(), experience: [newExperience()] };
      const id = generateUUID();
      const now = Date.now();
      await saveCv({ id, name: from ? from.name.replace(/\.\w+$/, "") : "Untitled CV", createdAt: now, updatedAt: now, data, job: null });
      navigate(`/builder/${id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy("");
    }
  };

  return (
    <>
      <PageHeader title="Build a CV">Every CV here uses one plain, single-column layout with standard headings, so an ATS can read it.</PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="panel p-6">
          <h2 className="text-xl font-bold">Start from an old CV</h2>
          <p className="mt-1 mb-5 text-muted">We move your details into the right sections, whatever the old design looked like.</p>
          <FilePicker file={file} onChange={setFile} />
          <button className="btn btn-primary mt-4" disabled={!file || !!busy} onClick={() => start(file)}>
            {busy === "import" && <Spinner />} {busy === "import" ? "Importing, about 30 seconds..." : "Import and edit"}
          </button>
        </section>
        <section className="panel p-6">
          <h2 className="text-xl font-bold">Start from a blank page</h2>
          <p className="mt-1 mb-5 text-muted">Fill in each section yourself, and ask the AI to turn rough notes into bullet points.</p>
          <button className="btn btn-secondary" disabled={!!busy} onClick={() => start(null)}>{busy === "blank" && <Spinner />} Start blank</button>
        </section>
      </div>
    </>
  );
}
