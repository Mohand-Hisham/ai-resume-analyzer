import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { resolveSource, type FetchedJob } from "./job-parse";

const MAX_BYTES = 4 * 1024 * 1024;
const TIMEOUT = 12_000;
const MAX_REDIRECTS = 5;

export class JobFetchError extends Error {}

const blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(ip, bits, "ipv4");

/** Only ordinary public addresses may be fetched. */
export function isPublicAddress(ip: string): boolean {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  if (!net.isIPv6(ip)) return false;
  // Global unicast is 2000::/3. Exclude ranges that can wrap an IPv4 address.
  return (
    /^[23][0-9a-f]{3}:/i.test(ip) &&
    !/^2002:/i.test(ip) &&
    !/^2001:(?:0{0,4}|db8):/i.test(ip)
  );
}

export function assertAllowedUrl(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new JobFetchError("Only http and https links are supported.");
  if (url.username || url.password || (url.port && !["80", "443"].includes(url.port)))
    throw new JobFetchError("That link isn't supported.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && !isPublicAddress(host))
    throw new JobFetchError("That address isn't reachable.");
}

// The address is checked at connection time, so DNS cannot change in between.
const safeLookup: net.LookupFunction = (hostname, options, cb) =>
  dns.lookup(hostname, { ...options, all: true }, (err, found) => {
    if (err) return cb(err, "", 4);
    const list = found as dns.LookupAddress[];
    if (!list.length || !list.every((a) => isPublicAddress(a.address)))
      return cb(new JobFetchError("That address isn't reachable."), "", 4);
    if (options.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });

function get(url: URL, signal: AbortSignal) {
  return new Promise<{ status: number; location?: string; body: string }>((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).get(
      url,
      {
        lookup: safeLookup,
        signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; ResumindJobReader/1.0)",
          accept: "text/html,application/xhtml+xml,application/json;q=0.9",
          "accept-language": "en",
          "accept-encoding": "gzip, br, deflate",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ status, location: res.headers.location, body: "" });
        }
        const type = res.headers["content-type"] ?? "";
        if (type && !/html|json|text|xml/i.test(type)) {
          res.destroy();
          return reject(new JobFetchError("That link isn't a web page."));
        }
        const enc = res.headers["content-encoding"];
        const decoder =
          enc === "gzip" ? zlib.createGunzip()
          : enc === "br" ? zlib.createBrotliDecompress()
          : enc === "deflate" ? zlib.createInflate()
          : null;
        const stream = decoder ? res.pipe(decoder) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("error", reject);
        stream.on("error", reject);
        stream.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_BYTES) {
            req.destroy(new JobFetchError("That page is too large to read."));
            return;
          }
          chunks.push(c);
        });
        stream.on("end", () => resolve({ status, body: Buffer.concat(chunks).toString("utf8") }));
      }
    );
    req.on("error", reject);
  });
}

export async function fetchJob(link: string): Promise<FetchedJob> {
  let input: URL;
  try {
    input = new URL(/^[a-z][a-z\d+.-]*:/i.test(link) ? link : `https://${link}`);
  } catch {
    throw new JobFetchError("That doesn't look like a valid link.");
  }
  assertAllowedUrl(input);
  const source = resolveSource(input);
  const signal = AbortSignal.timeout(TIMEOUT);
  let url = new URL(source.url);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    assertAllowedUrl(url);
    const res = await get(url, signal);
    if (res.location) {
      url = new URL(res.location, url);
      continue;
    }
    if (res.status === 404 || res.status === 410)
      throw new JobFetchError("This job posting no longer exists.");
    if (res.status >= 400)
      throw new JobFetchError("This site blocks automated reading. Paste the job description instead.");
    let job: FetchedJob | null = null;
    try {
      job = source.parse(res.body);
    } catch {
      // handled below
    }
    if (!job || job.description.length < 200)
      throw new JobFetchError(
        "The page opened, but the job text wasn't on it. It may need a login. Paste the description instead."
      );
    return { ...job, description: job.description.slice(0, 20_000) };
  }
  throw new JobFetchError("That link redirects too many times.");
}
