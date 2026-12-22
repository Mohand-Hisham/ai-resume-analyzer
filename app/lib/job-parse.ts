import type { Job } from "./types";

export type FetchedJob = Job & { raw?: true };

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–",
  mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bull: "•",
  hellip: "…",
};
export const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });

export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(script|style|noscript|svg|nav|footer|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<br\s*\/?>|<\/(?:p|div|h[1-6]|ul|ol|tr|section|article)\s*>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/- \n+/g, "- ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const text = (v: unknown): string =>
  typeof v === "string" ? decode(v).trim() : "";

type Dict = Record<string, any>;

function findPosting(node: unknown): Dict | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findPosting(n);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const d = node as Dict;
  if ([d["@type"]].flat().includes("JobPosting")) return d;
  return findPosting(d["@graph"]) ?? findPosting(d.mainEntity);
}

function place(v: unknown): string {
  const a = ([v].flat()[0] as Dict | undefined)?.address;
  if (typeof a === "string") return text(a);
  const country =
    typeof a?.addressCountry === "object" ? a.addressCountry?.name : a?.addressCountry;
  return [a?.addressLocality, a?.addressRegion, country].map(text).filter(Boolean).join(", ");
}

const richText = (html: string) => {
  // Descriptions are often HTML that has itself been entity-encoded.
  const once = /&lt;\w/.test(html) ? decode(html) : html;
  return htmlToText(once);
};

/** Reads schema.org JobPosting data, which most job boards publish for Google. */
export function parseJsonLd(html: string, url: string): Job | null {
  const re = /<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    try {
      const p = findPosting(JSON.parse(m[1].trim()));
      if (!p || typeof p.description !== "string") continue;
      const org = p.hiringOrganization;
      return {
        title: text(p.title),
        company: text(typeof org === "string" ? org : org?.name),
        location: place(p.jobLocation) || (p.jobLocationType ? "Remote" : ""),
        description: richText(p.description),
        url,
      };
    } catch {
      // Broken JSON-LD is common; try the next block.
    }
  }
  return null;
}

/** Best effort for pages without job data. `raw` tells the client to clean it up. */
export function parsePage(html: string, url: string): FetchedJob {
  const meta = (name: string) =>
    text(
      html.match(
        new RegExp(`<meta[^>]*(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)`, "i")
      )?.[1]
    );
  const main = html.match(/<main\b[\s\S]*<\/main>/i)?.[0] ?? html.match(/<body\b[\s\S]*/i)?.[0] ?? html;
  return {
    title: meta("og:title") || text(html.match(/<title[^>]*>([^<]*)/i)?.[1]),
    company: meta("og:site_name"),
    location: "",
    description: htmlToText(main),
    url,
    raw: true,
  };
}

export interface Source {
  url: string;
  parse: (body: string) => FetchedJob | null;
}

const json = (body: string): Dict => JSON.parse(body);
const seg = encodeURIComponent;

/** Maps a pasted link to the best public place to read it from. */
export function resolveSource(input: URL): Source {
  const host = input.hostname.replace(/^www\./, "");
  const parts = input.pathname.split("/").filter(Boolean).map(decodeURIComponent);

  if (/(^|\.)greenhouse\.io$/.test(host)) {
    const board = parts[0] === "embed" ? input.searchParams.get("for") : parts[0];
    const id = input.searchParams.get("token") ?? parts[parts.indexOf("jobs") + 1];
    if (board && id && /^\d+$/.test(id))
      return {
        url: `https://boards-api.greenhouse.io/v1/boards/${seg(board)}/jobs/${id}`,
        parse: (b) => {
          const d = json(b);
          return {
            title: text(d.title),
            company: text(d.company_name) || board,
            location: text(d.location?.name),
            description: richText(d.content ?? ""),
            url: input.href,
          };
        },
      };
  }
  if (/^jobs\.(eu\.)?lever\.co$/.test(host) && parts.length >= 2) {
    const api = host.includes(".eu.") ? "api.eu.lever.co" : "api.lever.co";
    return {
      url: `https://${api}/v0/postings/${seg(parts[0])}/${seg(parts[1])}`,
      parse: (b) => {
        const d = json(b);
        const lists = (d.lists ?? []).map((l: Dict) => `${l.text}\n${htmlToText(l.content ?? "")}`);
        return {
          title: text(d.text),
          company: parts[0],
          location: text(d.categories?.location),
          description: [d.descriptionPlain, ...lists, d.additionalPlain].filter(Boolean).join("\n\n"),
          url: input.href,
        };
      },
    };
  }
  if (/(^|\.)linkedin\.com$/.test(host)) {
    // Search pages keep the open job in ?currentJobId=
    const id = input.searchParams.get("currentJobId") ?? input.pathname.match(/\/jobs\/view\/(?:.*-)?(\d+)/)?.[1];
    if (id && /^\d+$/.test(id)) {
      const url = `https://www.linkedin.com/jobs/view/${id}`;
      return { url, parse: (b) => parseJsonLd(b, url) };
    }
  }
  return { url: input.href, parse: (b) => parseJsonLd(b, input.href) ?? parsePage(b, input.href) };
}
