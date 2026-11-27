import type { NextRequest } from "next/server";
import { json } from "@/lib/http";
import { isUuid } from "@/lib/ids";
import { InputError, updateTaskFromArgs, type UpdateTaskArgs } from "@/lib/mcp-tools";
import { hasValidBearer } from "@/lib/session";
import { completeTask, getTask } from "@/lib/tasks";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  if (!(await hasValidBearer(request.headers.get("authorization")))) {
    return json({ error: "No autorizado" }, 401);
  }
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await getTask(id))) return json({ error: "No encontré esa tarea" }, 404);
  const body = (await request.json().catch(() => null)) as (UpdateTaskArgs & { done?: boolean }) | null;
  if (!body || typeof body !== "object") return json({ error: "Cuerpo inválido" }, 400);
  try {
    let task = await updateTaskFromArgs(id, body);
    if (typeof body.done === "boolean") task = await completeTask(id, body.done);
    return json({ task });
  } catch (error) {
    if (error instanceof InputError) return json({ error: error.message }, 400);
    throw error;
  }
}
