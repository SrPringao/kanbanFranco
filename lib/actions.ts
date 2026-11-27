"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { isISODate, placementFor, type WhenKey } from "./dates";
import { sanitizeChecklist } from "./checklist";
import { deriveProjectColors, isHexColor } from "./colors";
import { isUuid } from "./ids";
import type { ChecklistItem } from "./types";
import { readSession, SESSION_COOKIE, sessionSecret } from "./session";
import * as db from "./tasks";

async function guard() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await readSession(sessionSecret(), token))) throw new Error("No autorizado");
}

function cleanDate(value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (!isISODate(value)) throw new Error("Fecha inválida");
  return value;
}

function cleanId(id: string) {
  if (!isUuid(id)) throw new Error("Id inválido");
  return id;
}

export type CreateTaskInput = {
  id: string;
  title: string;
  projectId: number;
  scheduledFor: string | null;
  dueBefore: string | null;
  isFixed: boolean;
};

export async function createTaskAction(input: CreateTaskInput) {
  await guard();
  const title = input.title.trim();
  if (!title) throw new Error("Falta el título");
  await db.createTask({
    id: cleanId(input.id),
    title: title.slice(0, 500),
    projectId: Number(input.projectId),
    scheduledFor: cleanDate(input.scheduledFor) ?? null,
    dueBefore: cleanDate(input.dueBefore) ?? null,
    isFixed: Boolean(input.isFixed),
  });
  refresh();
}

export async function completeTaskAction(id: string, done: boolean) {
  await guard();
  await db.completeTask(cleanId(id), done);
  refresh();
}

export type UpdateTaskInput = {
  title?: string;
  note?: string | null;
  checklist?: ChecklistItem[];
  projectId?: number;
  scheduledFor?: string | null;
  dueBefore?: string | null;
  isFixed?: boolean;
};

export async function updateTaskAction(id: string, changes: UpdateTaskInput) {
  await guard();
  const title = changes.title?.trim();
  if (changes.title !== undefined && !title) throw new Error("Falta el título");
  await db.updateTask(cleanId(id), {
    title: title?.slice(0, 500),
    note: changes.note === undefined ? undefined : changes.note?.trim() || null,
    checklist: changes.checklist === undefined ? undefined : sanitizeChecklist(changes.checklist),
    projectId: changes.projectId === undefined ? undefined : Number(changes.projectId),
    scheduledFor: cleanDate(changes.scheduledFor),
    dueBefore: cleanDate(changes.dueBefore),
    isFixed: changes.isFixed,
  });
  refresh();
}

export async function deleteTaskAction(id: string) {
  await guard();
  await db.deleteTask(cleanId(id));
  refresh();
}

export async function reorderAction(ids: string[]) {
  await guard();
  await db.reorder(ids.map(cleanId));
  refresh();
}

export async function acceptAction(ids: string[]) {
  await guard();
  for (const id of ids) await db.acceptTask(cleanId(id));
  refresh();
}

/** Acepta una sugerencia con otro "cuándo": un atajo o una fecha. */
export async function placeAction(
  id: string,
  when: { key: WhenKey } | { scheduledFor: string | null; dueBefore: string | null },
) {
  await guard();
  const today = db.appToday();
  const placement =
    "key" in when
      ? placementFor(when.key, today)
      : {
          scheduledFor: cleanDate(when.scheduledFor) ?? null,
          dueBefore: cleanDate(when.dueBefore) ?? null,
          label: "",
        };
  await db.acceptTask(cleanId(id), placement);
  refresh();
}

/** Asigna día de trabajo y, si viene, guarda el orden resultante de ese día. */
export async function planAction(id: string, day: string, orderedIds?: string[]) {
  await guard();
  const date = cleanDate(day);
  if (!date) throw new Error("Fecha inválida");
  await db.updateTask(cleanId(id), { scheduledFor: date });
  if (orderedIds?.length) await db.reorder(orderedIds.map(cleanId));
  refresh();
}

// ---- Proyectos ----

export type ProjectInput = { name: string; groupSlug: string; baseColor: string };

function cleanProject(input: Partial<ProjectInput>) {
  const name = input.name?.trim().slice(0, 40);
  const groupSlug = input.groupSlug?.trim().slice(0, 40);
  if (input.name !== undefined && !name) throw new Error("Falta el nombre");
  if (input.groupSlug !== undefined && !groupSlug) throw new Error("Falta el grupo");
  if (input.baseColor !== undefined && !isHexColor(input.baseColor)) throw new Error("Color inválido");
  return {
    name,
    groupSlug,
    ...(input.baseColor ? deriveProjectColors(input.baseColor) : {}),
  };
}

export async function createProjectAction(input: ProjectInput) {
  await guard();
  const clean = cleanProject(input);
  await db.createProject({
    name: clean.name!,
    groupSlug: clean.groupSlug!,
    color: clean.color!,
    colorDark: clean.colorDark!,
  });
  refresh();
}

export async function updateProjectAction(id: number, input: Partial<ProjectInput> & { archived?: boolean }) {
  await guard();
  if (!Number.isInteger(id)) throw new Error("Proyecto inválido");
  await db.updateProject(id, { ...cleanProject(input), archived: input.archived });
  refresh();
}
