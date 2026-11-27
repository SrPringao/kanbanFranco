import "server-only";
import { and, asc, eq, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { projects, tasks } from "@/db/schema";
import { APP_TZ, mondayOf, todayISO, type Placement } from "./dates";
import { byRank, isForToday } from "./views";
import type { Board, ChecklistItem, Project, Suggestion, Task, TaskSource, TaskStatus } from "./types";

export function appToday() {
  return todayISO(process.env.APP_TIMEZONE || APP_TZ);
}

const completedOn = sql<string | null>`to_char(${tasks.completedAt} at time zone ${sql.raw(
  `'${(process.env.APP_TIMEZONE || APP_TZ).replace(/'/g, "")}'`,
)}, 'YYYY-MM-DD')`;

const columns = {
  id: tasks.id,
  title: tasks.title,
  note: tasks.note,
  checklist: tasks.checklist,
  projectId: tasks.projectId,
  status: tasks.status,
  scheduledFor: tasks.scheduledFor,
  dueBefore: tasks.dueBefore,
  isFixed: tasks.isFixed,
  rank: tasks.rank,
  source: tasks.source,
  sourceNote: tasks.sourceNote,
  suggestedWhen: tasks.suggestedWhen,
  batchId: tasks.batchId,
  batchLabel: tasks.batchLabel,
  createdAt: tasks.createdAt,
  completedOn,
};

type Row = Omit<Task, "createdAt" | "suggestedWhen"> & {
  createdAt: Date;
  suggestedWhen: Suggestion | null;
};

function toTask(row: Row): Task {
  return {
    id: row.id,
    title: row.title,
    note: row.note,
    checklist: row.checklist ?? [],
    projectId: row.projectId,
    status: row.status,
    scheduledFor: row.scheduledFor,
    dueBefore: row.dueBefore,
    isFixed: row.isFixed,
    rank: row.rank,
    source: row.source,
    sourceNote: row.sourceNote,
    suggestedWhen: row.suggestedWhen ?? null,
    batchId: row.batchId,
    batchLabel: row.batchLabel,
    createdAt: row.createdAt.toISOString(),
    completedOn: row.completedOn,
  };
}

async function selectTasks(where: SQL | undefined) {
  const rows = await getDb()
    .select(columns)
    .from(tasks)
    .where(where)
    .orderBy(asc(tasks.rank), asc(tasks.createdAt));
  return (rows as unknown as Row[]).map(toTask);
}

export async function listProjects(): Promise<Project[]> {
  return getDb().select().from(projects).orderBy(asc(projects.sort), asc(projects.id));
}

/**
 * Todo lo pendiente y en inbox, más lo hecho en los rangos dados (por día de cierre
 * o día programado). Siempre incluye la semana actual hasta hoy.
 */
export async function loadBoard(extra: { from: string; to: string }[] = []): Promise<Board> {
  const today = appToday();
  const ranges = [{ from: mondayOf(today), to: today }, ...extra];
  const doneIn = ranges.map(({ from, to }) =>
    or(
      and(sql`${completedOn} >= ${from}`, sql`${completedOn} <= ${to}`),
      and(sql`${tasks.scheduledFor} >= ${from}`, sql`${tasks.scheduledFor} <= ${to}`),
    ),
  );
  const [projectRows, taskRows] = await Promise.all([
    listProjects(),
    selectTasks(or(inArray(tasks.status, ["todo", "inbox"]), and(eq(tasks.status, "done"), or(...doneIn)))),
  ]);
  return { today, projects: projectRows, tasks: taskRows };
}

export async function getTask(id: string) {
  const [task] = await selectTasks(eq(tasks.id, id));
  return task ?? null;
}

export async function openTasks() {
  return selectTasks(eq(tasks.status, "todo"));
}

/** Rank al final del día. Para hoy cuenta también lo arrastrado y lo que vence. */
async function rankAtEnd(day: string | null, excludeId?: string) {
  const today = appToday();
  let where: SQL | undefined;
  if (day === null) where = and(eq(tasks.status, "todo"), isNull(tasks.scheduledFor));
  else if (day === today)
    where = and(
      eq(tasks.status, "todo"),
      or(lte(tasks.scheduledFor, day), lte(tasks.dueBefore, day)),
    );
  else where = and(eq(tasks.status, "todo"), eq(tasks.scheduledFor, day));
  if (excludeId) where = and(where, sql`${tasks.id} <> ${excludeId}`);
  const [row] = await getDb()
    .select({ max: sql<number>`coalesce(max(${tasks.rank}), 0)` })
    .from(tasks)
    .where(where);
  return Number(row?.max ?? 0) + 1;
}

export type NewTask = {
  id?: string;
  title: string;
  projectId: number;
  status?: TaskStatus;
  scheduledFor?: string | null;
  dueBefore?: string | null;
  isFixed?: boolean;
  note?: string | null;
  checklist?: ChecklistItem[];
  source?: TaskSource;
  sourceNote?: string | null;
  suggestedWhen?: Suggestion | null;
  batchId?: string | null;
  batchLabel?: string | null;
};

export async function createTask(input: NewTask) {
  const status = input.status ?? "todo";
  const scheduledFor = input.scheduledFor ?? null;
  const rank = status === "inbox" ? 0 : await rankAtEnd(scheduledFor);
  const [row] = await getDb()
    .insert(tasks)
    .values({
      ...(input.id ? { id: input.id } : {}),
      title: input.title,
      projectId: input.projectId,
      status,
      scheduledFor,
      dueBefore: input.dueBefore ?? null,
      isFixed: input.isFixed ?? false,
      note: input.note ?? null,
      checklist: input.checklist ?? [],
      rank,
      source: input.source ?? "manual",
      sourceNote: input.sourceNote ?? null,
      suggestedWhen: input.suggestedWhen ?? null,
      batchId: input.batchId ?? null,
      batchLabel: input.batchLabel ?? null,
    })
    .onConflictDoNothing()
    .returning({ id: tasks.id });
  return row ? getTask(row.id) : input.id ? getTask(input.id) : null;
}

export type TaskChanges = {
  title?: string;
  note?: string | null;
  checklist?: ChecklistItem[];
  projectId?: number;
  scheduledFor?: string | null;
  dueBefore?: string | null;
  isFixed?: boolean;
};

export async function updateTask(id: string, changes: TaskChanges) {
  const current = await getTask(id);
  if (!current) return null;
  const set: Partial<typeof tasks.$inferInsert> = {};
  if (changes.title !== undefined) set.title = changes.title;
  if (changes.note !== undefined) set.note = changes.note;
  if (changes.checklist !== undefined) set.checklist = changes.checklist;
  if (changes.projectId !== undefined) set.projectId = changes.projectId;
  if (changes.isFixed !== undefined) set.isFixed = changes.isFixed;
  if (changes.dueBefore !== undefined) set.dueBefore = changes.dueBefore;
  if (changes.scheduledFor !== undefined && changes.scheduledFor !== current.scheduledFor) {
    set.scheduledFor = changes.scheduledFor;
    set.rank = await rankAtEnd(changes.scheduledFor, id);
  }
  if (Object.keys(set).length) await getDb().update(tasks).set(set).where(eq(tasks.id, id));
  return getTask(id);
}

export async function completeTask(id: string, done: boolean) {
  await getDb()
    .update(tasks)
    .set(done ? { status: "done", completedAt: new Date() } : { status: "todo", completedAt: null })
    .where(eq(tasks.id, id));
  return getTask(id);
}

export async function deleteTask(id: string) {
  const deleted = await getDb().delete(tasks).where(eq(tasks.id, id)).returning({ id: tasks.id });
  return deleted.length > 0;
}

/**
 * Descarta sugerencias (solo las que siguen en "por acomodar"; nunca toca tareas
 * aceptadas). Por ids, por lote o por etiqueta de lote.
 */
export async function discardSuggestions(filter: { ids?: string[]; batchId?: string; batchLabel?: string }) {
  const conditions: SQL[] = [];
  if (filter.ids?.length) conditions.push(inArray(tasks.id, filter.ids));
  if (filter.batchId) conditions.push(eq(tasks.batchId, filter.batchId));
  if (filter.batchLabel) conditions.push(eq(tasks.batchLabel, filter.batchLabel));
  if (!conditions.length) return [];
  return getDb()
    .delete(tasks)
    .where(and(eq(tasks.status, "inbox"), or(...conditions)))
    .returning({ id: tasks.id, title: tasks.title });
}

/** Aplica una sugerencia (la propia o una nueva) y pasa la tarea a todo. */
export async function acceptTask(id: string, placement?: Placement) {
  const current = await getTask(id);
  if (!current || current.status !== "inbox") return current;
  const suggestion = current.suggestedWhen;
  const scheduledFor = placement ? placement.scheduledFor : (suggestion?.scheduled_for ?? null);
  const dueBefore = placement ? placement.dueBefore : (suggestion?.due_before ?? current.dueBefore);
  const rank = await rankAtEnd(scheduledFor);
  await getDb()
    .update(tasks)
    .set({ status: "todo", scheduledFor, dueBefore, rank })
    .where(eq(tasks.id, id));
  return getTask(id);
}

/** Guarda el orden dado (1 = primero) en una transacción. */
export async function reorder(ids: string[]) {
  if (!ids.length) return;
  await getDb().transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx.update(tasks).set({ rank: index + 1 }).where(eq(tasks.id, id));
    }
  });
}

/** Mueve la tarea a la posición dada dentro de su día. */
export async function setPriority(id: string, position: number) {
  const task = await getTask(id);
  if (!task) return null;
  const today = appToday();
  let siblings: Task[];
  if (isForToday(task, today)) {
    siblings = (await openTasks()).filter((t) => isForToday(t, today));
  } else if (task.scheduledFor) {
    siblings = await selectTasks(and(eq(tasks.status, "todo"), eq(tasks.scheduledFor, task.scheduledFor)));
  } else {
    siblings = await selectTasks(and(eq(tasks.status, "todo"), isNull(tasks.scheduledFor)));
  }
  const ordered = siblings.sort(byRank).filter((t) => t.id !== id);
  const index = Math.max(0, Math.min(ordered.length, Math.round(position) - 1));
  ordered.splice(index, 0, task);
  await reorder(ordered.map((t) => t.id));
  return { task: await getTask(id), position: index + 1, total: ordered.length };
}

// ---- Proyectos ----

function slugify(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "proyecto"
  );
}

async function uniqueSlug(base: string) {
  const existing = new Set((await listProjects()).map((p) => p.slug));
  if (!existing.has(base)) return base;
  for (let n = 2; ; n += 1) if (!existing.has(`${base}-${n}`)) return `${base}-${n}`;
}

export async function createProject(input: { name: string; groupSlug: string; color: string; colorDark: string }) {
  const all = await listProjects();
  const sort = all.reduce((max, p) => Math.max(max, p.sort), 0) + 1;
  const [row] = await getDb()
    .insert(projects)
    .values({
      slug: await uniqueSlug(slugify(input.name)),
      name: input.name,
      groupSlug: slugify(input.groupSlug),
      color: input.color,
      colorDark: input.colorDark,
      sort,
    })
    .returning();
  return row;
}

export async function updateProject(
  id: number,
  changes: { name?: string; groupSlug?: string; color?: string; colorDark?: string; archived?: boolean },
) {
  const set: Partial<typeof projects.$inferInsert> = {};
  if (changes.name !== undefined) set.name = changes.name;
  if (changes.groupSlug !== undefined) set.groupSlug = slugify(changes.groupSlug);
  if (changes.color !== undefined) set.color = changes.color;
  if (changes.colorDark !== undefined) set.colorDark = changes.colorDark;
  if (changes.archived !== undefined) set.archived = changes.archived;
  if (!Object.keys(set).length) return null;
  const [row] = await getDb().update(projects).set(set).where(eq(projects.id, id)).returning();
  return row ?? null;
}

/** Pendientes (todo + inbox) por proyecto, para la página de proyectos. */
export async function openCountsByProject() {
  const rows = await getDb()
    .select({ projectId: tasks.projectId, count: sql<number>`count(*)::int` })
    .from(tasks)
    .where(inArray(tasks.status, ["todo", "inbox"]))
    .groupBy(tasks.projectId);
  return new Map(rows.map((r) => [r.projectId, Number(r.count)]));
}
