import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTVerifyGetKey } from "jose";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

/** Returns the user id from a Firebase sign-in token, or null if it isn't valid. */
export async function verifyUser(
  request: Request,
  projectId: string = import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "",
  keys: JWTVerifyGetKey = googleKeys
): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token || !projectId) return null;
  try {
    // The local emulator issues unsigned tokens. This is fixed at build time,
    // and only for the "demo-" project names that never exist for real.
    if (import.meta.env.VITE_FIREBASE_EMULATOR && projectId.startsWith("demo-"))
      return decodeJwt(token).sub ?? null;
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ["RS256"],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    });
    return payload.sub || null;
  } catch {
    return null;
  }
}

const HOUR = 3_600_000;
const uses = new Map<string, number[]>();

/**
 * Stops one person using up the shared free quota. Counts live in memory, so
 * each server instance has its own; the provider's limit is the hard stop.
 */
export function overLimit(uid: string, max = 30, now = Date.now()): boolean {
  const recent = (uses.get(uid) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= max) return true;
  uses.set(uid, [...recent, now]);
  if (uses.size > 5_000)
    for (const [id, times] of uses) if (now - times[times.length - 1] > HOUR) uses.delete(id);
  return false;
}
