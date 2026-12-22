import { FileText, Upload, X } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { cn, formatSize } from "~/lib/utils";

const MAX = 15 * 1024 * 1024;

export default function FilePicker({
  file,
  onChange,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
}) {
  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    onDropAccepted: (files) => onChange(files[0]),
    multiple: false,
    maxSize: MAX,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    },
  });

  if (file)
    return (
      <div className="flex items-center gap-3 rounded-xl border border-pen bg-pen-soft p-4">
        <FileText className="size-6 shrink-0 text-pen" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{file.name}</p>
          <p className="text-sm text-muted">{formatSize(file.size)}</p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={() => onChange(null)} aria-label="Remove file">
          <X className="size-5" />
        </button>
      </div>
    );

  return (
    <div>
      <div
        {...getRootProps({ role: "button", "aria-label": "Upload your CV" })}
        className={cn(
          "grid cursor-pointer place-items-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors",
          isDragActive ? "border-pen bg-pen-soft" : "border-[#c5cad5] bg-wash hover:border-pen"
        )}
      >
        <input {...getInputProps()} data-testid="cv-file" />
        <Upload className="mb-3 size-7 text-pen" aria-hidden />
        <p className="font-semibold">Drop your CV here, or click to choose</p>
        <p className="mt-1 text-sm text-muted">PDF or Word (.docx), up to 15 MB</p>
      </div>
      {fileRejections.length > 0 && (
        <p role="alert" className="mt-2 text-sm text-bad">
          Choose one PDF or .docx file under 15 MB.
        </p>
      )}
    </div>
  );
}
