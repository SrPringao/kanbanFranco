import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { json } from "@/lib/http";
import { matchSecret, SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  await connection();
  const password = process.env.APP_PASSWORD;
  const secret = process.env.AUTH_SECRET;
  if (!password || !secret) return json({ error: "Falta configurar la contraseña" }, 500);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "La contraseña no coincide" }, 401);
  }
  const given = typeof body === "object" && body && "password" in body ? String(body.password) : "";
  if (!(await matchSecret(given, password))) {
    return json({ error: "La contraseña no coincide" }, 401);
  }

  const response = json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await signSession(secret), sessionCookieOptions());
  return response;
}
