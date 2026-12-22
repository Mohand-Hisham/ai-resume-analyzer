import { InputError } from "./prompts.server";

/** A failure with a message that is safe to show to the user. */
export class AiError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfter?: number) {
    super(message);
  }
}

/** Finds the JSON object in a reply, even with prose or code fences around it. */
export function parseJson(reply: string): Record<string, unknown> {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON in reply");
  return JSON.parse(reply.slice(start, end + 1));
}

/** Errs on the high side, so requests stay inside the free limit. */
export function estimateTokens(s: string): number {
  const other = s.match(/[^\x00-\x7f]/g)?.length ?? 0;
  return Math.ceil((s.length - other) / 3.7 + other / 1.5);
}

// Any service with an OpenAI-compatible API works; Groq's free plan is the default.
const settings = () => ({
  url: (process.env.AI_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
  key: process.env.AI_API_KEY || "",
  /** Tried in order. Free limits are counted per model, so the second is a spare. */
  models: (process.env.AI_MODELS || "openai/gpt-oss-120b,openai/gpt-oss-20b").split(",").map((m) => m.trim()).filter(Boolean),
  /** Most tokens one request may use, question and answer together. */
  limit: Number(process.env.AI_TOKEN_LIMIT) || 8_000,
});

const MIN_ANSWER = 1_200;

export async function askAi(system: string, prompt: string): Promise<Record<string, unknown>> {
  const { url, key, models, limit } = settings();
  if (!key) throw new AiError("The AI isn't set up on this site yet.", 503);
  const room = limit - estimateTokens(system + prompt) - 100;
  if (room < MIN_ANSWER)
    throw new InputError("This is too long for the free AI. Shorten the CV or the job description and try again.");

  let waits: number[] = [];
  for (const model of models) {
    let res: Response;
    try {
      res = await fetch(`${url}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(90_000),
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
          max_tokens: Math.min(room, 6_000),
          temperature: 0.3,
          response_format: { type: "json_object" },
          ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
        }),
      });
    } catch (err) {
      console.error("AI request failed", model, (err as Error).name);
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      console.error("AI key rejected", res.status);
      throw new AiError("The AI isn't set up correctly on this site.", 503);
    }
    if (!res.ok) {
      const seconds = Number(res.headers.get("retry-after"));
      if (res.status === 429) waits.push(seconds > 0 ? Math.ceil(seconds) : 60);
      // Log the provider's error code only: messages can repeat parts of a CV.
      const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      console.error("AI error", model, res.status, body?.error?.code ?? "");
      continue;
    }
    const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
    try {
      return parseJson(data?.choices?.[0]?.message?.content ?? "");
    } catch {
      console.error("AI reply was not valid JSON", model);
    }
  }
  if (waits.length) {
    const wait = Math.min(...waits);
    throw new AiError(
      wait > 120
        ? "Today's free AI limit has been used up. Please try again later."
        : "The free AI is busy right now. Try again in a minute.",
      429,
      wait
    );
  }
  throw new AiError("The AI didn't give a usable answer. Please try again.", 502);
}
