import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import FilePicker from "~/components/FilePicker";
import JobInput, { emptyJob, readyJob } from "~/components/JobInput";
import { ErrorNote, PageHeader, Steps } from "~/components/ui";
import { analyze } from "~/lib/ai";
import { readDocument } from "~/lib/document";
import { errorMessage, puter } from "~/lib/puter";
import { saveAnalysis } from "~/lib/storage";
import { generateUUID } from "~/lib/utils";

export const meta = () => [{ title: "Check a CV | Resumind" }];
const STEPS = ["Reading the file like an ATS", "Comparing content and requirements (about a minute)", "Saving your report"];

export default function Analyze() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState(emptyJob);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return setError("Add your CV first.");
    const target = readyJob(job);
    if (!target && (job.description.trim() || job.title.trim()))
      return setError("The job description is too short to compare. Paste the full posting, or clear the job fields.");
    setError("");
    try {
      setStep(0);
      const { info, image } = await readDocument(file);
      setStep(1);
      const report = await analyze(info, target);
      setStep(2);
      const uploaded = await puter().fs.upload([file]);
      const preview = image ? await puter().fs.upload([image]) : null;
      const id = generateUUID();
      await saveAnalysis({
        id,
        createdAt: Date.now(),
        fileName: file.name,
        resumePath: uploaded.path,
        imagePath: preview?.path ?? "",
        text: info.text.slice(0, 60_000),
        job: target,
        report,
      });
      navigate(`/resume/${id}`);
    } catch (err) {
      setError(errorMessage(err));
      setStep(-1);
    }
  };

  if (step >= 0)
    return (
      <div className="panel mx-auto mt-10 max-w-lg p-8">
        <h1 className="mb-6 text-2xl font-bold">Checking {file?.name}</h1>
        <Steps steps={STEPS} current={step} />
      </div>
    );

  return (
    <>
      <PageHeader title="Check a CV">Add a job to see how well you match it, or leave it out for a general review.</PageHeader>
      <form onSubmit={submit} className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-xl font-bold">Your CV</h2>
            <FilePicker file={file} onChange={setFile} />
          </section>
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-xl font-bold">The job <span className="font-normal text-muted">(optional)</span></h2>
            <JobInput job={job} onChange={setJob} />
          </section>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary px-8 max-sm:w-full">Check my CV</button>
      </form>
    </>
  );
}
