import type { NextRequest } from "next/server";
import { json } from "./http";
import { matchSecret, readSession, SESSION_COOKIE } from "./session";

export async function authorized(request: NextRequest) {
  const header = request.headers.get("authorization");
  const apiToken = process.env.API_TOKEN;
  if (header?.startsWith("Bearer ") && apiToken) {
    const given = header.slice("Bearer ".length).trim();
    if (await matchSecret(given, apiToken)) return true;
  }
  return readSession(
    process.env.AUTH_SECRET ?? "",
    request.cookies.get(SESSION_COOKIE)?.value,
  );
}

export async function requireAuth(request: NextRequest) {
  if (await authorized(request)) return null;
  return json({ error: "No autorizado" }, 401);
}

export async function usesToken(request: NextRequest) {
  const header = request.headers.get("authorization");
  const apiToken = process.env.API_TOKEN;
  if (!header?.startsWith("Bearer ") || !apiToken) return false;
  const given = header.slice("Bearer ".length).trim();
  return matchSecret(given, apiToken);
}
