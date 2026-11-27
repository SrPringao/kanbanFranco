import "server-only";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  addDays,
  isISODate,
  longDate,
  mondayOf,
  resolveDeadline,
  resolveWhen,
  resolveWorkDay,
  shortDay,
  weekdayName,
} from "./dates";
import { checklistItem, checklistProgress, CHECKLIST_MAX_ITEMS } from "./checklist";
import { resolveProject } from "./projects";
import * as db from "./tasks";
import type { Project, Task } from "./types";
import { byRank, dueSoon, fixedNextWeek, isForToday, nextWeekRange, todaySection } from "./views";

export class InputError extends Error {}

// ---- Resolución de parámetros (compartida con la API REST) ----

async function projectsOrThrow() {
  return db.listProjects();
}

export function pickProject(input: string, allProjects: Project[]) {
  // Los proyectos archivados ya no reciben tareas nuevas.
  const projects = allProjects.filter((p) => !p.archived);
  const project = resolveProject(input, projects);
  if (!project) {
    throw new InputError(
      `No conozco el proyecto «${input}». Usa uno de: ${projects.map((p) => p.slug).join(", ")}.`,
    );
  }
  return project;
}

function when(input: string, today: string) {
  const placement = resolveWhen(input, today);
  if (!placement) {
    throw new InputError(
      `No entendí «${input}». Usa una fecha ISO (2026-11-27) o: hoy, mañana, esta semana, proxima semana, viernes.`,
    );
  }
  return placement;
}

function workDay(input: string, today: string) {
  const date = resolveWorkDay(input, today);
  if (!date) throw new InputError(`No entendí el día de trabajo «${input}». Usa ISO, hoy, mañana o un día de la semana.`);
  return date;
}

function deadline(input: string, today: string) {
  const date = resolveDeadline(input, today);
  if (!date) throw new InputError(`No entendí la fecha límite «${input}».`);
  return date;
}

function describeDay(date: string | null, today: string) {
  if (!date) return "sin día";
  if (date === today) return "hoy";
  if (date === addDays(today, 1)) return "mañana";
  return `el ${weekdayName(date)} ${shortDay(date).split(" ")[1]}`;
}

function toChecklist(items: string[] | undefined) {
  return (items ?? [])
    .map((text) => text.trim())
    .filter(Boolean)
    .slice(0, CHECKLIST_MAX_ITEMS)
    .map((text) => checklistItem(text));
}

export type AddTaskArgs = {
  title: string;
  project: string;
  when?: string;
  work_day?: string;
  due_before?: string;
  is_fixed?: boolean;
  note?: string;
  checklist?: string[];
  source_note?: string;
};

export async function addTaskFromArgs(args: AddTaskArgs, source: "grokbot" | "manual" = "grokbot") {
  const today = db.appToday();
  const projects = await projectsOrThrow();
  const project = pickProject(args.project, projects);
  const title = args.title.trim();
  if (!title) throw new InputError("Falta el título.");
  // Sin ninguna fecha, igual que en la app: para hoy.
  const placement = args.when
    ? when(args.when, today)
    : args.due_before || args.work_day
      ? null
      : when("hoy", today);
  const dueBefore = args.due_before ? deadline(args.due_before, today) : (placement?.dueBefore ?? null);
  const scheduledFor = args.work_day ? workDay(args.work_day, today) : (placement?.scheduledFor ?? null);
  const task = await db.createTask({
    title,
    projectId: project.id,
    scheduledFor,
    dueBefore,
    isFixed: args.is_fixed ?? false,
    note: args.note ?? null,
    checklist: toChecklist(args.checklist),
    source,
    sourceNote: args.source_note ?? null,
  });
  const parts = [`Agregué «${title}» a ${project.name}`];
  if (scheduledFor) parts.push(`para trabajarla ${describeDay(scheduledFor, today)}`);
  if (dueBefore) parts.push(`${scheduledFor ? "y " : ""}para ${describeDay(dueBefore, today)} (queda en el backlog)`);
  if (!scheduledFor && !dueBefore) parts.push("sin fecha (queda en el backlog)");
  return { task, text: `${parts.join(" ")}${args.is_fixed ? ", acordado con alguien" : ""}.` };
}

export type UpdateTaskArgs = {
  title?: string;
  project?: string;
  is_fixed?: boolean;
  note?: string;
  when?: string;
  work_day?: string;
  due_before?: string;
};

export async function updateTaskFromArgs(id: string, args: UpdateTaskArgs) {
  const today = db.appToday();
  const changes: db.TaskChanges = {};
  if (args.title !== undefined) {
    if (!args.title.trim()) throw new InputError("El título no puede ir vacío.");
    changes.title = args.title.trim();
  }
  if (args.project !== undefined) changes.projectId = pickProject(args.project, await projectsOrThrow()).id;
  if (args.is_fixed !== undefined) changes.isFixed = args.is_fixed;
  if (args.note !== undefined) changes.note = args.note || null;
  if (args.when !== undefined) {
    const placement = when(args.when, today);
    if (placement.scheduledFor) changes.scheduledFor = placement.scheduledFor;
    if (placement.dueBefore) changes.dueBefore = placement.dueBefore;
  }
  // Cadena vacía: sin día de trabajo (regresa al backlog).
  if (args.work_day !== undefined) changes.scheduledFor = args.work_day ? workDay(args.work_day, today) : null;
  if (args.due_before !== undefined) changes.dueBefore = args.due_before ? deadline(args.due_before, today) : null;
  return db.updateTask(id, changes);
}

// ---- Formato de salida ----

function publicTask(task: Task, projects: Map<number, Project>) {
  return {
    id: task.id,
    title: task.title,
    project: projects.get(task.projectId)?.slug ?? null,
    status: task.status,
    scheduled_for: task.scheduledFor,
    due_before: task.dueBefore,
    is_fixed: task.isFixed,
    rank: task.rank,
    note: task.note,
    checklist: task.checklist.map((item, index) => ({ position: index + 1, id: item.id, text: item.text, done: item.done })),
    source_note: task.sourceNote,
    suggested_when: task.suggestedWhen?.label ?? null,
    batch_id: task.batchId,
    batch_label: task.batchLabel,
  };
}

function reply(text: string, data: unknown) {
  return {
    content: [
      { type: "text" as const, text },
      { type: "text" as const, text: JSON.stringify(data, null, 2) },
    ],
  };
}

function fail(error: unknown) {
  const text =
    error instanceof InputError ? error.message : error instanceof Error ? error.message : "No se pudo completar.";
  return { content: [{ type: "text" as const, text }], isError: true };
}

async function safe<T>(run: () => Promise<T>) {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof InputError)) console.error("[mcp]", error);
    return fail(error);
  }
}

async function requireTask(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new InputError("El id no es válido.");
  const task = await db.getTask(id);
  if (!task) throw new InputError("No encontré esa tarea.");
  return task;
}

// ---- Servidor ----

const projectParam = z.string().describe("Slug o nombre del proyecto (ver list_projects), ej. qualytech, ruralia, cuantiva, beatriz.");
const whenParam = z
  .string()
  .describe(
    "Para cuándo es (fecha límite). ISO (2026-11-27) o: hoy, mañana, esta semana (vence el lunes siguiente; la semana se revisa en lunes), proxima semana (el lunes después), viernes. «hoy» la pone directo en la lista de hoy; lo demás la deja en el backlog y aparece sola en Hoy el día que vence.",
  );
const workDayParam = z
  .string()
  .describe(
    "Opcional: día en que se va a trabajar (lo saca del backlog). ISO, hoy, mañana o un día de la semana. Cadena vacía la regresa al backlog. Úsalo solo si el usuario dice cuándo la hará.",
  );
const dueParam = z.string().describe("Alias de when: fecha límite en ISO o palabras.");
const checklistParam = z
  .array(z.string())
  .max(CHECKLIST_MAX_ITEMS)
  .describe("Pasos de la tarea, uno por actividad. Úsalo para agrupar varias actividades del mismo cliente o módulo en una sola tarea.");

export function buildMcpServer() {
  const server = new McpServer({ name: "semana", version: "1.0.0" });

  server.registerTool(
    "list_projects",
    {
      description: "Lista los proyectos con slug, nombre y grupo (qualytech o cuantiva).",
      annotations: { readOnlyHint: true },
    },
    async () =>
      safe(async () => {
        const projects = (await db.listProjects()).filter((p) => !p.archived);
        const data = { projects: projects.map((p) => ({ slug: p.slug, name: p.name, group: p.groupSlug })) };
        return reply(`Proyectos: ${projects.map((p) => p.name).join(", ")}.`, data);
      }),
  );

  server.registerTool(
    "add_task",
    {
      description:
        "Crea una tarea directo (no pasa por la bandeja). Úsala cuando el usuario pide explícitamente «agrega X para mañana». when = para cuándo es. Sin fechas queda para hoy.",
      inputSchema: {
        title: z.string().describe("Qué hay que hacer"),
        project: projectParam,
        when: whenParam.optional(),
        work_day: workDayParam.optional(),
        due_before: dueParam.optional(),
        is_fixed: z.boolean().optional().describe("true = acordado con alguien (la app pide confirmación antes de moverla)."),
        note: z.string().optional(),
        checklist: checklistParam.optional(),
        source_note: z.string().optional().describe("De dónde salió, ej. «Mensaje de José Carlos»."),
      },
    },
    async (args) =>
      safe(async () => {
        const { task, text } = await addTaskFromArgs(args);
        const projects = new Map((await db.listProjects()).map((p) => [p.id, p]));
        return reply(text, { task: task && publicTask(task, projects) });
      }),
  );

  server.registerTool(
    "suggest_tasks",
    {
      description:
        "Deja tareas en la bandeja «De Grokbot · por acomodar» para que el usuario las acepte. Úsala con transcripts de reuniones o mensajes. AGRUPA: una sola tarea por cliente, módulo o tema, con cada actividad como paso en checklist (no una tarea por actividad). Marca is_fixed lo acordado explícitamente con alguien; para lo de la próxima semana usa suggested_when = «proxima semana».",
      inputSchema: {
        batch_label: z.string().describe("Ej. «Reunión Qualytech · lunes 23»"),
        source: z.enum(["meeting", "message"]),
        tasks: z
          .array(
            z.object({
              title: z.string(),
              project: projectParam,
              suggested_when: z
                .string()
                .describe("Para cuándo es: hoy, mañana, esta semana (vence el lunes siguiente), proxima semana o ISO."),
              due_before: dueParam.optional(),
              is_fixed: z.boolean().optional(),
              note: z.string().optional(),
              checklist: checklistParam.optional(),
            }),
          )
          .min(1),
      },
    },
    async (args) =>
      safe(async () => {
        const today = db.appToday();
        const projects = await db.listProjects();
        const prepared = args.tasks.map((item) => {
          const project = pickProject(item.project, projects);
          const placement = when(item.suggested_when, today);
          const dueBefore = item.due_before ? deadline(item.due_before, today) : placement.dueBefore;
          return { item, project, placement, dueBefore };
        });
        const batchId = randomUUID();
        const created: Task[] = [];
        for (const { item, project, placement, dueBefore } of prepared) {
          const task = await db.createTask({
            title: item.title.trim(),
            projectId: project.id,
            status: "inbox",
            dueBefore,
            isFixed: item.is_fixed ?? false,
            note: item.note ?? null,
            checklist: toChecklist(item.checklist),
            source: args.source,
            sourceNote: args.batch_label,
            suggestedWhen: {
              scheduled_for: placement.scheduledFor,
              due_before: dueBefore,
              label: placement.label,
            },
            batchId,
            batchLabel: args.batch_label,
          });
          if (task) created.push(task);
        }
        const byId = new Map(projects.map((p) => [p.id, p]));
        const n = created.length;
        return reply(
          `Dejé ${n} ${n === 1 ? "sugerencia" : "sugerencias"} de «${args.batch_label}» por acomodar.`,
          { batch_id: batchId, tasks: created.map((t) => publicTask(t, byId)) },
        );
      }),
  );

  server.registerTool(
    "list_tasks",
    {
      description:
        "Lista tareas con id, título, proyecto, fechas, pactado y rank. range: hoy, semana (lunes a viernes actual), proxima_semana, vencidas o inbox.",
      inputSchema: {
        range: z.enum(["hoy", "semana", "proxima_semana", "vencidas", "inbox"]),
        project: projectParam.optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) =>
      safe(async () => {
        const today = db.appToday();
        const board = await db.loadBoard();
        const projects = new Map(board.projects.map((p) => [p.id, p]));
        const project = args.project ? pickProject(args.project, board.projects) : null;
        let list = board.tasks.filter((t) => !project || t.projectId === project.id);
        const inRange = (d: string | null, from: string, to: string) => d !== null && d >= from && d <= to;
        switch (args.range) {
          case "hoy":
            list = list.filter((t) => isForToday(t, today));
            break;
          case "semana": {
            const from = mondayOf(today);
            const to = addDays(from, 4);
            list = list.filter(
              (t) => t.status === "todo" && (inRange(t.scheduledFor, from, to) || inRange(t.dueBefore, from, to)),
            );
            break;
          }
          case "proxima_semana": {
            const { start, end } = nextWeekRange(today);
            list = list.filter(
              (t) => t.status === "todo" && (inRange(t.scheduledFor, start, end) || inRange(t.dueBefore, start, end)),
            );
            break;
          }
          case "vencidas":
            list = list.filter(
              (t) =>
                t.status === "todo" &&
                ((t.scheduledFor !== null && t.scheduledFor < today) || (t.dueBefore !== null && t.dueBefore < today)),
            );
            break;
          case "inbox":
            list = list.filter((t) => t.status === "inbox");
            break;
        }
        list.sort((a, b) => (a.scheduledFor ?? "9999").localeCompare(b.scheduledFor ?? "9999") || byRank(a, b));
        const n = list.length;
        return reply(`${n} ${n === 1 ? "tarea" : "tareas"} en ${args.range}.`, {
          tasks: list.map((t) => publicTask(t, projects)),
        });
      }),
  );

  server.registerTool(
    "reschedule_task",
    {
      description:
        "Cambia para cuándo es una tarea (when o due_before; due_before vacío quita la fecha límite) o el día en que se trabaja (work_day; vacío la regresa al backlog).",
      inputSchema: {
        id: z.string(),
        when: whenParam.optional(),
        work_day: workDayParam.optional(),
        due_before: dueParam.optional(),
      },
    },
    async (args) =>
      safe(async () => {
        await requireTask(args.id);
        if (args.when === undefined && args.due_before === undefined && args.work_day === undefined) {
          throw new InputError("Manda when, work_day o due_before.");
        }
        const task = (await updateTaskFromArgs(args.id, {
          when: args.when,
          work_day: args.work_day,
          due_before: args.due_before,
        }))!;
        const today = db.appToday();
        const projects = new Map((await db.listProjects()).map((p) => [p.id, p]));
        const parts = [`Listo, «${task.title}»`];
        if (args.work_day !== undefined || (args.when !== undefined && task.scheduledFor === today)) {
          parts.push(task.scheduledFor ? `se trabaja ${describeDay(task.scheduledFor, today)}` : "regresó al backlog");
        }
        if (args.due_before !== undefined || (args.when !== undefined && task.dueBefore)) {
          parts.push(task.dueBefore ? `es para ${describeDay(task.dueBefore, today)}` : "ya no tiene fecha límite");
        }
        return reply(`${parts.join(" ")}.`, { task: publicTask(task, projects) });
      }),
  );

  server.registerTool(
    "discard_suggestions",
    {
      description:
        "Descarta sugerencias que siguen «por acomodar» (nunca toca tareas ya aceptadas). Por lote (batch_id o batch_label, como aparecen en list_tasks range=inbox) o por ids. Útil para rehacer un lote agrupado.",
      inputSchema: {
        batch_id: z.string().optional(),
        batch_label: z.string().optional(),
        ids: z.array(z.string()).optional(),
      },
    },
    async (args) =>
      safe(async () => {
        const ids = (args.ids ?? []).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
        const batchId = args.batch_id && /^[0-9a-f-]{36}$/i.test(args.batch_id) ? args.batch_id : undefined;
        if (!ids.length && !batchId && !args.batch_label) {
          throw new InputError("Manda batch_id, batch_label o ids.");
        }
        const removed = await db.discardSuggestions({ ids, batchId, batchLabel: args.batch_label });
        const n = removed.length;
        return reply(
          n ? `Descarté ${n} ${n === 1 ? "sugerencia" : "sugerencias"}.` : "No encontré sugerencias por acomodar con eso.",
          { discarded: removed },
        );
      }),
  );

  server.registerTool(
    "add_checklist_items",
    {
      description: "Agrega pasos al checklist de una tarea (al final).",
      inputSchema: { id: z.string(), items: z.array(z.string()).min(1).max(CHECKLIST_MAX_ITEMS) },
    },
    async (args) =>
      safe(async () => {
        const task = await requireTask(args.id);
        const added = toChecklist(args.items);
        if (task.checklist.length + added.length > CHECKLIST_MAX_ITEMS) {
          throw new InputError(`Una tarea admite hasta ${CHECKLIST_MAX_ITEMS} pasos.`);
        }
        const updated = (await db.updateTask(task.id, { checklist: [...task.checklist, ...added] }))!;
        const projects = new Map((await db.listProjects()).map((p) => [p.id, p]));
        const { done, total } = checklistProgress(updated.checklist);
        return reply(`Agregué ${added.length} ${added.length === 1 ? "paso" : "pasos"} a «${updated.title}» (${done}/${total}).`, {
          task: publicTask(updated, projects),
        });
      }),
  );

  server.registerTool(
    "check_items",
    {
      description:
        "Marca (o desmarca con done=false) pasos del checklist. Identifícalos por posición (1 = el primero) o por id, como vienen en list_tasks.",
      inputSchema: {
        id: z.string(),
        items: z.array(z.union([z.number().int().min(1), z.string()])).min(1),
        done: z.boolean().optional().describe("Por defecto true."),
      },
    },
    async (args) =>
      safe(async () => {
        const task = await requireTask(args.id);
        const done = args.done ?? true;
        const targets = new Set<string>();
        for (const ref of args.items) {
          const item =
            typeof ref === "number" ? task.checklist[ref - 1] : task.checklist.find((i) => i.id === ref);
          if (!item) throw new InputError(`No encontré el paso «${ref}» en «${task.title}».`);
          targets.add(item.id);
        }
        const checklist = task.checklist.map((item) => (targets.has(item.id) ? { ...item, done } : item));
        const updated = (await db.updateTask(task.id, { checklist }))!;
        const projects = new Map((await db.listProjects()).map((p) => [p.id, p]));
        const progress = checklistProgress(updated.checklist);
        return reply(
          `${done ? "Marqué" : "Desmarqué"} ${targets.size} ${targets.size === 1 ? "paso" : "pasos"} de «${updated.title}» (${progress.done}/${progress.total}).`,
          { task: publicTask(updated, projects) },
        );
      }),
  );

  server.registerTool(
    "set_priority",
    {
      description: "Reordena una tarea dentro de su día. position 1 = la primera.",
      inputSchema: { id: z.string(), position: z.number().int().min(1) },
    },
    async (args) =>
      safe(async () => {
        await requireTask(args.id);
        const result = (await db.setPriority(args.id, args.position))!;
        return reply(`«${result.task!.title}» quedó en la posición ${result.position} de ${result.total}.`, {
          id: args.id,
          position: result.position,
          total: result.total,
        });
      }),
  );

  server.registerTool(
    "update_task",
    {
      description: "Edita título, proyecto, pactado o nota de una tarea.",
      inputSchema: {
        id: z.string(),
        title: z.string().optional(),
        project: projectParam.optional(),
        is_fixed: z.boolean().optional(),
        note: z.string().optional(),
      },
    },
    async (args) =>
      safe(async () => {
        await requireTask(args.id);
        const task = (await updateTaskFromArgs(args.id, args))!;
        const projects = new Map((await db.listProjects()).map((p) => [p.id, p]));
        return reply(`Actualicé «${task.title}».`, { task: publicTask(task, projects) });
      }),
  );

  server.registerTool(
    "complete_task",
    {
      description: "Marca una tarea como hecha.",
      inputSchema: { id: z.string() },
    },
    async (args) =>
      safe(async () => {
        await requireTask(args.id);
        const task = (await db.completeTask(args.id, true))!;
        return reply(`Listo, marqué «${task.title}» como hecha.`, { id: task.id, status: task.status });
      }),
  );

  server.registerTool(
    "get_day_summary",
    {
      description: "Resumen corto para responder «¿qué tengo hoy?»: pendientes por proyecto, lo que vence y lo pactado.",
      inputSchema: { date: z.string().optional().describe("ISO. Por defecto, hoy.") },
      annotations: { readOnlyHint: true },
    },
    async (args) =>
      safe(async () => {
        const today = db.appToday();
        const date = args.date ?? today;
        if (!isISODate(date)) throw new InputError("La fecha debe ser ISO, ej. 2026-11-27.");
        const board = await db.loadBoard();
        const projects = new Map(board.projects.map((p) => [p.id, p]));
        const pending =
          date === today
            ? todaySection(board.tasks, today).pending
            : board.tasks.filter((t) => t.status === "todo" && t.scheduledFor === date).sort(byRank);
        const due = dueSoon(board.tasks, date);
        const fixed = fixedNextWeek(board.tasks, today);

        const lines: string[] = [];
        const heading = date === today ? "Hoy" : `${weekdayName(date)} ${longDate(date)}`;
        if (!pending.length) lines.push(`${heading}: nada pendiente.`);
        else {
          lines.push(`${heading}: ${pending.length} ${pending.length === 1 ? "pendiente" : "pendientes"}.`);
          const groups = new Map<string, string[]>();
          for (const t of pending) {
            const name = projects.get(t.projectId)?.name ?? "Sin proyecto";
            const steps = t.checklist.length ? ` [${checklistProgress(t.checklist).done}/${t.checklist.length}]` : "";
            groups.set(name, [...(groups.get(name) ?? []), `${t.title}${steps}${t.isFixed ? " (acordado)" : ""}`]);
          }
          for (const [name, titles] of groups) lines.push(`- ${name}: ${titles.join("; ")}`);
        }
        if (due.length) {
          lines.push(
            `Vence pronto: ${due.map((t) => `${t.title} (${describeDay(t.dueBefore, date)})`).join("; ")}.`,
          );
        }
        if (fixed.length) {
          lines.push(
            `Pactado para la próxima semana: ${fixed.map((t) => `${t.title} (${shortDay(t.scheduledFor!)})`).join("; ")}.`,
          );
        }
        const inbox = board.tasks.filter((t) => t.status === "inbox").length;
        if (inbox) lines.push(`Hay ${inbox} ${inbox === 1 ? "sugerencia" : "sugerencias"} por acomodar.`);
        return reply(lines.join("\n"), {
          date,
          pending: pending.map((t) => publicTask(t, projects)),
          due_soon: due.map((t) => publicTask(t, projects)),
          fixed_next_week: fixed.map((t) => publicTask(t, projects)),
        });
      }),
  );

  return server;
}
