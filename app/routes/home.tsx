import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { StatusIcon } from "~/components/ui";

export const meta = () => [
  { title: "Resumind | Check, tailor and build an ATS-ready CV" },
  { name: "description", content: "Compare your CV with a real job posting, tailor it honestly, and build a clean CV that applicant tracking systems can read." },
];

const EXAMPLE = [
  ["met", "3+ years with React", "“Built a React design system used by 6 teams”"],
  ["met", "Performance work", "“Reduced page load time by 38%”"],
  ["partial", "Automated testing", "Mentioned once. Name the tools you used."],
  ["missing", "GraphQL", "Not in your CV. Add it only if you have used it."],
] as const;

const TOOLS = [
  ["Check a CV", "Upload a PDF or Word file. See the exact text an ATS reads, what breaks, and which lines are weak.", "/analyze"],
  ["Tailor to a job", "Paste a job link. Get reworded bullets you accept or reject one by one, and a list of real gaps.", "/tailor"],
  ["Build a CV", "Start from an old CV or a blank page, with AI help in each section and a live ATS check.", "/builder"],
];

export default function Home() {
  return (
    <>
      <div className="bg-pen text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <span className="text-xl font-bold"><span className="marker text-ink">Resumind</span></span>
          <Link to="/dashboard" className="btn text-white hover:bg-white/15">My work</Link>
        </header>
        <section className="mx-auto grid max-w-6xl items-end gap-12 px-5 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div className="pb-4 lg:pb-24">
            <h1 className="text-5xl leading-[1.04] font-bold tracking-tight sm:text-6xl">See your CV the way the hiring software does</h1>
            <p className="mt-6 max-w-lg text-lg text-white/85">
              Compare it with a real job posting, fix what's missing, and export a clean file that applicant tracking systems can read.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/analyze" className="btn bg-marker px-6 text-ink hover:bg-white">Check my CV <ArrowRight className="size-4" aria-hidden /></Link>
              <Link to="/builder" className="btn border border-white/50 px-6 hover:bg-white/15">Build one from scratch</Link>
            </div>
          </div>
          <figure className="rounded-t-lg bg-white px-6 pt-8 pb-6 text-ink sm:px-9" aria-label="Example of a CV compared with a job">
            <p className="text-2xl font-bold">Lina Haddad</p>
            <p className="text-sm text-muted">Frontend Developer | Cairo | lina@example.com</p>
            <p className="mt-5 border-b border-ink pb-1 text-sm font-bold">Work experience</p>
            <p className="mt-3 text-[15px] leading-7">
              <span className="marker">Built a React design system</span> used by 6 teams and <span className="marker">reduced page load time by 38%</span> across the booking flow.
            </p>
            <ul className="mt-5 space-y-3 border-t border-line pt-5">
              {EXAMPLE.map(([status, req, note]) => (
                <li key={req} className="flex gap-3">
                  <StatusIcon status={status} />
                  <div><p className="font-semibold">{req}</p><p className="text-sm text-muted">{note}</p></div>
                </li>
              ))}
            </ul>
            <figcaption className="mt-5 text-[13px] text-muted">Example CV, not a real person</figcaption>
          </figure>
        </section>
      </div>
      <section className="mx-auto grid max-w-6xl gap-x-10 gap-y-8 px-5 py-16 md:grid-cols-3">
        {TOOLS.map(([title, body, to]) => (
          <Link key={to} to={to} className="group border-t-2 border-ink pt-5">
            <h2 className="flex items-center justify-between text-2xl font-bold tracking-tight group-hover:text-pen">{title}<ArrowRight className="size-5" aria-hidden /></h2>
            <p className="mt-3 text-muted">{body}</p>
          </Link>
        ))}
      </section>
      <section className="bg-marker">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="max-w-3xl text-3xl font-bold tracking-tight">It won't invent experience for you</h2>
          <p className="mt-3 max-w-2xl text-lg">
            Job titles, employers and dates are never rewritten. New numbers and skills that aren't in your CV are flagged before you accept them.
          </p>
        </div>
      </section>
      <footer className="mx-auto max-w-6xl px-5 py-8 text-sm text-muted">
        Scores are guidance. Every employer sets up its own system, so no tool can promise an interview.
      </footer>
    </>
  );
}
