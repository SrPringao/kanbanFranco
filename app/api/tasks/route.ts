import type { NextRequest } from "next/server";
import { json } from "@/lib/http";
import { addTaskFromArgs, InputError, type AddTaskArgs } from "@/lib/mcp-tools";
import { hasValidBearer } from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!(await hasValidBearer(request.headers.get("authorization")))) {
    return json({ error: "No autorizado" }, 401);
  }
  const body = (await request.json().catch(() => null)) as Partial<AddTaskArgs> | null;
  if (!body || typeof body.title !== "string" || typeof body.project !== "string") {
    return json({ error: "Faltan title y project" }, 400);
  }
  try {
    const { task, text } = await addTaskFromArgs(body as AddTaskArgs, "manual");
    return json({ task, message: text }, 201);
  } catch (error) {
    if (error instanceof InputError) return json({ error: error.message }, 400);
    throw error;
  }
}
