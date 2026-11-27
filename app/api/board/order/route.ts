import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { orderTickets } from "@/db/tickets";
import { requireAuth } from "@/lib/guard";
import { json } from "@/lib/http";
import { isUuid } from "@/lib/ids";
import { parseOrder } from "@/lib/validate";

export async function POST(request: NextRequest) {
  await connection();
  const denied = await requireAuth(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "No se pudo ordenar" }, 400);
  }
  const parsed = parseOrder(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  for (const group of parsed.data.groups) {
    if (group.ids.some((id) => !isUuid(id))) return json({ error: "No se pudo ordenar" }, 400);
  }
  const result = await orderTickets(parsed.data.groups);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(result.data);
}
