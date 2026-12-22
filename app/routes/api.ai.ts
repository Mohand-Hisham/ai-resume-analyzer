import type { Route } from "./+types/api.ai";
import { AiError, askAi } from "~/lib/ai-provider.server";
import { buildPrompt, InputError, isTask, SYSTEM } from "~/lib/prompts.server";
import { overLimit, verifyUser } from "~/lib/session.server";

const fail = (error: string, status: number, retryAfter?: number) =>
  Response.json({ error, retryAfter }, { status });

export async function action({ request }: Route.ActionArgs) {
  const uid = await verifyUser(request);
  if (!uid) return fail("Sign in again to continue.", 401);

  const raw = await request.text();
  if (raw.length > 200_000) return fail("That's too much text for one request.", 413);
  let body: { task?: unknown; input?: unknown } | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    // handled below
  }
  if (!isTask(body?.task) || !body.input || typeof body.input !== "object")
    return fail("That request isn't valid.", 400);

  try {
    const prompt = buildPrompt(body.task, body.input as Record<string, unknown>);
    if (overLimit(uid)) return fail("You've reached the hourly limit for AI requests. Please try again later.", 429);
    return Response.json({ result: await askAi(SYSTEM, prompt) });
  } catch (err) {
    if (err instanceof InputError) return fail(err.message, 422);
    if (err instanceof AiError) return fail(err.message, err.status, err.retryAfter);
    console.error("AI route failed", (err as Error).name);
    return fail("Something went wrong. Please try again.", 500);
  }
}
