import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { createTicket } from "@/db/tickets";
import { requireAuth, usesToken } from "@/lib/guard";
import { json } from "@/lib/http";
import { parseCreate } from "@/lib/validate";

export async function POST(request: NextRequest) {
  await connection();
  const denied = await requireAuth(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Revisa los datos del ticket" }, 400);
  }
  const parsed = parseCreate(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const source = (await usesToken(request)) ? "bot" : "manual";
  const result = await createTicket(parsed.data, source);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(result.data, 201);
}
