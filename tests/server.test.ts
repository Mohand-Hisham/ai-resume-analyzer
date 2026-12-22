import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askAi, estimateTokens } from "~/lib/ai-provider.server";
import { buildPrompt, InputError, isTask } from "~/lib/prompts.server";
import { overLimit, verifyUser } from "~/lib/session.server";

const PROJECT = "resumind-test";
const request = (token?: string) =>
  new Request("http://x/api/ai", { headers: token ? { authorization: `Bearer ${token}` } : {} });

describe("sign-in tokens", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: "k", alg: "RS256" }] });
  const sign = (o: { aud?: string; iss?: string; exp?: string; key?: CryptoKey } = {}) =>
    new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: "k" })
      .setSubject("user-1")
      .setAudience(o.aud ?? PROJECT)
      .setIssuer(o.iss ?? `https://securetoken.google.com/${PROJECT}`)
      .setExpirationTime(o.exp ?? "1h")
      .sign(o.key ?? privateKey);
  const check = async (token?: string) => verifyUser(request(token), PROJECT, keys);

  it("accepts a valid token", async () => expect(await check(await sign())).toBe("user-1"));
  it("rejects missing, foreign, expired and forged tokens", async () => {
    expect(await check()).toBeNull();
    expect(await check("junk")).toBeNull();
    expect(await check(await sign({ aud: "someone-else" }))).toBeNull();
    expect(await check(await sign({ iss: "https://evil.example" }))).toBeNull();
    expect(await check(await sign({ exp: "-1h" }))).toBeNull();
    expect(await check(await sign({ key: other.privateKey }))).toBeNull();
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    expect(await check(`${b64({ alg: "none" })}.${b64({ sub: "user-1", aud: PROJECT })}.`)).toBeNull();
  });
  it("limits each person separately", () => {
    expect([1, 2, 3].map(() => overLimit("a", 2, 0))).toEqual([false, false, true]);
    expect(overLimit("b", 2, 0)).toBe(false);
    expect(overLimit("a", 2, 3_600_001)).toBe(false);
  });
});

describe("AI provider", () => {
  const calls: { model: string; max_tokens: number }[] = [];
  const reply = (content: string) => Response.json({ choices: [{ message: { content } }] });
  const respond = (...answers: Response[]) =>
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      calls.push(JSON.parse(init.body as string));
      return answers.shift()!;
    });
  beforeEach(() => {
    calls.length = 0;
    vi.stubEnv("AI_API_KEY", "k");
    vi.stubEnv("AI_MODELS", "one,two");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("moves to the next model when one is busy or answers badly", async () => {
    respond(new Response("{}", { status: 429 }), reply('{"ok":1}'));
    expect(await askAi("s", "p")).toEqual({ ok: 1 });
    respond(reply("sorry"), reply('{"ok":2}'));
    expect(await askAi("s", "p")).toEqual({ ok: 2 });
    expect(calls.map((c) => c.model)).toEqual(["one", "two", "one", "two"]);
  });
  it("reports the shortest wait when every model is busy", async () => {
    const busy = (s: string) => new Response("{}", { status: 429, headers: { "retry-after": s } });
    respond(busy("40"), busy("12.3"));
    await expect(askAi("s", "p")).rejects.toMatchObject({ status: 429, retryAfter: 13 });
    respond(busy("4000"), busy("9000"));
    await expect(askAi("s", "p")).rejects.toThrow(/Today's/);
  });
  it("needs a key and never sends more than the limit", async () => {
    await expect(askAi("s", "x".repeat(40_000))).rejects.toBeInstanceOf(InputError);
    vi.stubEnv("AI_API_KEY", "");
    await expect(askAi("s", "p")).rejects.toMatchObject({ status: 503 });
    expect(calls).toEqual([]);
  });
  it("leaves room for a full answer with the longest CV and job", async () => {
    respond(reply("{}"));
    const long = "Led a team of engineers. ".repeat(2_000);
    await askAi("s".repeat(1_300), buildPrompt("analyze", { cv: long, job: { description: long } }));
    expect(calls[0].max_tokens).toBeGreaterThan(2_000);
  });
  it("counts non-English text as heavier", () => expect(estimateTokens("سيرة ذاتية")).toBeGreaterThan(estimateTokens("curriculum")));
});

describe("prompts", () => {
  it("only knows its own tasks", () => {
    expect(isTask("analyze")).toBe(true);
    for (const t of ["constructor", "toString", "", 1, null]) expect(isTask(t)).toBe(false);
  });
  it("refuses to cut a CV it is converting, and needs a job to tailor to", () => {
    expect(() => buildPrompt("parseCv", { cv: "x".repeat(20_000) })).toThrow(InputError);
    expect(() => buildPrompt("tailor", { cv: "{}" })).toThrow(InputError);
    expect(() => buildPrompt("summary", { cv: 5 })).toThrow(InputError);
  });
});
