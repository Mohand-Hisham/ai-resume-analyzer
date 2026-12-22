import { describe, expect, it } from "vitest";
import { assertAllowedUrl, fetchJob, isPublicAddress } from "~/lib/job-fetch.server";
import { htmlToText, parseJsonLd, parsePage, resolveSource } from "~/lib/job-parse";

describe("job links", () => {
  it("uses public APIs for known boards", () => {
    const url = (s: string) => resolveSource(new URL(s)).url;
    expect(url("https://boards.greenhouse.io/acme/jobs/123?gh_src=x")).toBe("https://boards-api.greenhouse.io/v1/boards/acme/jobs/123");
    expect(url("https://job-boards.greenhouse.io/acme/jobs/123")).toContain("/acme/jobs/123");
    expect(url("https://jobs.lever.co/acme/ab-12/apply")).toBe("https://api.lever.co/v0/postings/acme/ab-12");
    expect(url("https://www.linkedin.com/jobs/search/?currentJobId=99&x=1")).toBe("https://www.linkedin.com/jobs/view/99");
    expect(url("https://eg.linkedin.com/jobs/view/dev-at-acme-4012")).toBe("https://www.linkedin.com/jobs/view/4012");
    expect(url("https://evilgreenhouse.io/acme/jobs/1")).toBe("https://evilgreenhouse.io/acme/jobs/1");
  });
  it("reads Greenhouse's encoded HTML", () => {
    const s = resolveSource(new URL("https://boards.greenhouse.io/acme/jobs/1"));
    const job = s.parse(JSON.stringify({ title: "Dev", location: { name: "Cairo" }, content: "&lt;p&gt;Hi &amp;amp; bye&lt;/p&gt;&lt;ul&gt;&lt;li&gt;React&lt;/li&gt;&lt;/ul&gt;" }));
    expect(job).toMatchObject({ company: "acme", location: "Cairo", description: "Hi & bye\n\n- React" });
  });
  it("reads JobPosting data, skipping broken blocks", () => {
    const ld = { "@graph": [{ "@type": "WebSite" }, { "@type": ["JobPosting"], title: "QA &amp; Test", description: "<p>Do</p>", hiringOrganization: { name: "Acme" }, jobLocation: [{ address: { addressLocality: "Giza", addressCountry: { name: "Egypt" } } }] }] };
    const html = `<script type="application/ld+json">{bad</script><script type="application/ld+json">${JSON.stringify(ld)}</script>`;
    expect(parseJsonLd(html, "u")).toEqual({ title: "QA & Test", company: "Acme", location: "Giza, Egypt", description: "Do", url: "u" });
  });
  it("falls back to page text without scripts", () => {
    const j = parsePage("<title>Job</title><body><nav>Menu</nav><script>var x</script><main><h1>Dev</h1><p>Text</p></main>", "u");
    expect(j.description).toBe("Dev\nText");
    expect(htmlToText("&#8226; a<br>b &bogus;")).toBe("• a\nb &bogus;");
  });
});

describe("fetch safety", () => {
  it.each(["127.0.0.1", "10.1.1.1", "169.254.169.254", "192.168.0.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "64:ff9b::7f00:1", "2002:7f00:1::", "2001::1", "2001:db8::1", "junk"])("refuses %s", (ip) => expect(isPublicAddress(ip)).toBe(false));
  it.each(["8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "2001:4860:4860::8888"])("allows %s", (ip) => expect(isPublicAddress(ip)).toBe(true));
  it.each(["file:///etc/passwd", "http://127.1/", "http://2130706433/", "http://[::1]/", "https://a:b@x.com", "http://x.com:8080"])("refuses %s", (u) => expect(() => assertAllowedUrl(new URL(u))).toThrow());
  it("refuses names that resolve to a private address", async () => {
    await expect(fetchJob("http://localhost/")).rejects.toThrow("isn't reachable");
  });
});
