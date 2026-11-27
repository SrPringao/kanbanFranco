import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { loadBoard } from "@/db/tickets";
import { requireAuth } from "@/lib/guard";
import { json } from "@/lib/http";

export async function GET(request: NextRequest) {
  await connection();
  const denied = await requireAuth(request);
  if (denied) return denied;
  const week = request.nextUrl.searchParams.get("week");
  if (week && week !== "this" && week !== "next") {
    return json({ error: "La semana tiene que ser this o next" }, 400);
  }
  return json(await loadBoard(week));
}
