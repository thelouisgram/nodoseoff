import type { NextApiRequest } from "next";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function cleanEnvUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^["']+|["']+$/g, "").trim();
  return trimmed || null;
}

/**
 * Prefer JWKS derived from NEON_AUTH_BASE_URL (the exact upstream `/api/auth`
 * proxies to and mints JWTs from), with NEON_AUTH_JWKS_URL as a fallback so a
 * stale or misconfigured NEON_AUTH_JWKS_URL env var cannot break verification.
 */
function getJwksUrls(): string[] {
  const urls: string[] = [];
  const baseUrl = cleanEnvUrl(process.env.NEON_AUTH_BASE_URL);
  if (baseUrl) {
    urls.push(`${baseUrl.replace(/\/$/, "")}/.well-known/jwks.json`);
  }
  const explicitJwks = cleanEnvUrl(process.env.NEON_AUTH_JWKS_URL);
  if (explicitJwks && !urls.includes(explicitJwks)) {
    urls.push(explicitJwks);
  }
  return urls;
}

function getRemoteJwks(url: string) {
  let set = jwksCache.get(url);
  if (!set) {
    set = createRemoteJWKSet(new URL(url), {
      timeoutDuration: 10_000,
    });
    jwksCache.set(url, set);
  }
  return set;
}

export type AuthUser = {
  userId: string;
  email?: string;
  name?: string;
};

function payloadToUser(payload: JWTPayload): AuthUser | null {
  const userId = typeof payload.sub === "string" ? payload.sub : null;
  if (!userId || userId === "anonymous" || payload.role === "anonymous") {
    return null;
  }
  const email =
    typeof payload.email === "string"
      ? payload.email
      : typeof (payload as { user?: { email?: string } }).user?.email === "string"
        ? (payload as { user: { email: string } }).user.email
        : undefined;
  const name =
    typeof payload.name === "string"
      ? payload.name
      : typeof (payload as { user?: { name?: string } }).user?.name === "string"
        ? (payload as { user: { name: string } }).user.name
        : undefined;
  return { userId, email, name };
}

export async function getAuthUserFromBearer(
  authorization: string | null | undefined
): Promise<AuthUser | null> {
  const bearer = authorization?.replace(/^Bearer\s+/i, "").trim();
  if (!bearer) return null;

  const jwksUrls = getJwksUrls();
  if (jwksUrls.length === 0) {
    console.error(
      "[auth] Neither NEON_AUTH_BASE_URL nor NEON_AUTH_JWKS_URL is configured"
    );
    return null;
  }

  let lastError: unknown = null;
  let lastUrl: string | null = null;

  for (const url of jwksUrls) {
    lastUrl = url;
    try {
      const { payload } = await jwtVerify(bearer, getRemoteJwks(url), {
        algorithms: ["EdDSA", "RS256", "ES256"],
      });
      return payloadToUser(payload);
    } catch (err) {
      lastError = err;
    }
  }

  const errInfo =
    lastError instanceof Error
      ? {
          name: lastError.name,
          code: (lastError as { code?: string }).code,
          message: lastError.message,
        }
      : { message: String(lastError) };
  let sanitizedUrl: string | null = null;
  if (lastUrl) {
    try {
      const parsed = new URL(lastUrl);
      sanitizedUrl = `${parsed.origin}${parsed.pathname}`;
    } catch {
      sanitizedUrl = "<invalid-url>";
    }
  }
  console.warn("[auth] JWT verification failed:", {
    ...errInfo,
    jwksCount: jwksUrls.length,
    jwksUrl: sanitizedUrl,
  });

  return null;
}

export async function getAuthUserFromRequest(
  req: NextApiRequest | Request
): Promise<AuthUser | null> {
  const authorization =
    req instanceof Request
      ? req.headers.get("authorization")
      : req.headers.authorization;
  return getAuthUserFromBearer(authorization);
}

export async function getUserIdFromRequest(
  req: NextApiRequest | Request
): Promise<string | null> {
  const user = await getAuthUserFromRequest(req);
  return user?.userId ?? null;
}

export async function requireUserId(
  req: NextApiRequest | Request
): Promise<string> {
  const userId = await getUserIdFromRequest(req);
  if (!userId) {
    throw new Error("UNAUTHORIZED");
  }
  return userId;
}

export async function requireAuthUser(
  req: NextApiRequest | Request
): Promise<AuthUser> {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
