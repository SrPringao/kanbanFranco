import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { removeTicket, updateTicket } from "@/db/tickets";
import { requireAuth } from "@/lib/guard";
import { json } from "@/lib/http";
import { isUuid } from "@/lib/ids";
import { parsePatch } from "@/lib/validate";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  await connection();
  const denied = await requireAuth(request);
  if (denied) return denied;
  const { id } = await context.params;
  if (!isUuid(id)) return json({ error: "No está ese ticket" }, 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Revisa los datos del ticket" }, 400);
  }
  const parsed = parsePatch(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const result = await updateTicket(id, parsed.data);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(result.data);
}

export async function DELETE(request: NextRequest, context: Context) {
  await connection();
  const denied = await requireAuth(request);
  if (denied) return denied;
  const { id } = await context.params;
  if (!isUuid(id)) return json({ error: "No está ese ticket" }, 404);
  const result = await removeTicket(id);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(result.data);
}
