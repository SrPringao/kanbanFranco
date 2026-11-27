export const SESSION_COOKIE = "semana";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacHex(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data),
  );
  return hex(signature);
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return hex(digest);
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

export async function signSession(secret: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const body = String(expiresAt);
  const signature = await hmacHex(secret, body);
  return `${body}.${signature}`;
}

export async function readSession(secret: string, token: string | undefined) {
  if (!secret || !token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expiresAt = Number(body);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() / 1000) return false;
  const expected = await hmacHex(secret, body);
  return safeEqual(expected, signature);
}

export async function matchSecret(given: string, expected: string) {
  if (!given || !expected) return false;
  const left = await sha256Hex(given);
  const right = await sha256Hex(expected);
  return safeEqual(left, right);
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE) {
  const secure =
    process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge,
  };
}

/** SESSION_SECRET (o AUTH_SECRET, nombre anterior). */
export function sessionSecret() {
  return process.env.SESSION_SECRET || process.env.AUTH_SECRET || "";
}

/** MCP_TOKEN (o API_TOKEN, nombre anterior). */
export function bearerToken() {
  return process.env.MCP_TOKEN || process.env.API_TOKEN || "";
}

export async function hasValidBearer(header: string | null) {
  const token = bearerToken();
  if (!header?.startsWith("Bearer ") || !token) return false;
  return matchSecret(header.slice("Bearer ".length).trim(), token);
}
