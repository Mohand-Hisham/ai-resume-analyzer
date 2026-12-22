import { AlertCircle, Check, LoaderCircle, Minus, X } from "lucide-react";
import type { ReactNode } from "react";
import type { CheckStatus, MatchStatus } from "~/lib/types";
import { cn } from "~/lib/utils";

export const Spinner = ({ className }: { className?: string }) => (
  <LoaderCircle className={cn("size-4 animate-spin", className)} aria-hidden />
);

export const ErrorNote = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="flex gap-2 rounded-lg bg-bad-soft px-3 py-2.5 text-sm text-bad">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  ) : null;

export const PageHeader = ({
  title,
  children,
  actions,
}: {
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) => (
  <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-3xl font-bold tracking-tight break-words">{title}</h1>
      {children && <p className="mt-2 max-w-2xl text-muted">{children}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
);

const TONE = {
  pass: ["bg-good-soft text-good", Check, "Passed"],
  warn: ["bg-warn-soft text-warn", Minus, "Could improve"],
  fail: ["bg-bad-soft text-bad", X, "Problem"],
} as const;

export function StatusIcon({ status }: { status: CheckStatus | MatchStatus }) {
  const key = status === "met" ? "pass" : status === "partial" ? "warn" : status === "missing" ? "fail" : status;
  const [cls, Icon, label] = TONE[key];
  return (
    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", cls)}>
      <Icon className="size-3.5" strokeWidth={3} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export const scoreTone = (n: number) =>
  n >= 75 ? "text-good" : n >= 50 ? "text-warn" : "text-bad";
const barTone = (n: number) => (n >= 75 ? "bg-good" : n >= 50 ? "bg-[#d98a00]" : "bg-bad");

export const ScoreBar = ({ label, value, hint }: { label: string; value: number; hint?: string }) => (
  <div>
    <div className="flex items-baseline justify-between gap-3">
      <span className="font-semibold">{label}</span>
      <span className={cn("text-lg font-bold tabular-nums", scoreTone(value))}>{value}</span>
    </div>
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#e6e8ed]">
      <div className={cn("h-full rounded-full", barTone(value))} style={{ width: `${value}%` }} />
    </div>
    {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
  </div>
);

export const Steps = ({ steps, current }: { steps: string[]; current: number }) => (
  <ol className="space-y-3" aria-live="polite">
    {steps.map((s, i) => (
      <li key={s} className={cn("flex items-center gap-3", i > current && "text-muted")}>
        {i < current ? (
          <StatusIcon status="pass" />
        ) : i === current ? (
          <span className="grid size-6 place-items-center text-pen"><Spinner className="size-5" /></span>
        ) : (
          <span className="size-6 rounded-full border-2 border-line" />
        )}
        <span className={i === current ? "font-semibold" : ""}>{s}</span>
      </li>
    ))}
  </ol>
);
