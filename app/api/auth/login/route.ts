import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { json } from "@/lib/http";
import { passwordConfigured, verifyPassword } from "@/lib/password";
import { SESSION_COOKIE, sessionCookieOptions, sessionSecret, signSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  await connection();
  const secret = sessionSecret();
  if (!passwordConfigured() || !secret) return json({ error: "Falta configurar la contraseña" }, 500);

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const given = typeof body?.password === "string" ? body.password : "";
  if (!given || !(await verifyPassword(given))) return json({ error: "La contraseña no coincide" }, 401);

  const response = json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await signSession(secret), sessionCookieOptions());
  return response;
}
