import { contactLine, toBlocks } from "~/lib/cv";
import type { CvData } from "~/lib/types";

/** On-screen version of the exported file. Uses the same blocks as the export. */
export default function CvPreview({ cv }: { cv: CvData }) {
  const blocks = toBlocks(cv);
  return (
    <article
      dir="auto"
      className="min-h-[60rem] bg-white p-[8.4%] text-[13px] leading-[1.4] break-words text-black shadow-[0_1px_3px_rgb(20_23_31/.18),0_12px_32px_rgb(20_23_31/.10)]"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <p className="text-[25px] leading-tight font-bold">{cv.contact.fullName || "Your name"}</p>
      {cv.contact.headline && <p className="text-[15px]">{cv.contact.headline}</p>}
      <p className="text-[12.5px]">{contactLine(cv) || "Location | Phone | Email | LinkedIn"}</p>
      {!blocks.length && <p className="mt-8 text-[#666]">Your sections appear here as you fill them in.</p>}
      {blocks.map((b) => (
        <section key={b.heading} className="mt-4">
          <h2 className="mb-1.5 border-b border-black pb-0.5 text-[14px] font-bold uppercase">{b.heading}</h2>
          {b.entries.map((e, i) => (
            <div key={i} className={e.title ? "mb-2" : ""}>
              {e.title && (
                <div className="flex justify-between gap-4">
                  <strong>{e.title}</strong>
                  <span className="shrink-0">{e.right}</span>
                </div>
              )}
              {e.subtitle && <p>{e.subtitle}</p>}
              {e.text && <p className="whitespace-pre-line">{e.text}</p>}
              {!!e.bullets?.length && (
                <ul className="list-disc ps-5">
                  {e.bullets.map((x, j) => <li key={j}>{x}</li>)}
                </ul>
              )}
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}
