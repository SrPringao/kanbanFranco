import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/guard";
import { json } from "@/lib/http";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export async function POST(request: NextRequest) {
  await connection();
  const denied = await requireAuth(request);
  if (denied) return denied;
  const response = json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return response;
}
