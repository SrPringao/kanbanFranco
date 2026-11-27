// Reglas de qué aparece en cada sección. Funciones puras: las usan el servidor,
// el cliente (para la UI optimista) y las tools del MCP.

import { addDays, diffDays, mondayOf, nextMonday, workWeek } from "./dates";
import type { Filter, Project, Task } from "./types";

export function byRank(a: Task, b: Task) {
  return a.rank - b.rank || a.createdAt.localeCompare(b.createdAt);
}

export function matchesFilter(task: Task, filter: Filter, projects: Map<number, Project>) {
  if (filter.kind === "all") return true;
  const project = projects.get(task.projectId);
  if (!project) return false;
  if (filter.kind === "group") return project.groupSlug === filter.slug;
  return project.slug === filter.slug;
}

/** Pendiente que corresponde a hoy: programada para hoy o antes, o con límite hoy o vencido. */
export function isForToday(task: Task, today: string) {
  if (task.status !== "todo") return false;
  if (task.scheduledFor && task.scheduledFor <= today) return true;
  if (task.dueBefore && task.dueBefore <= today) return true;
  return false;
}

export function todaySection(tasks: Task[], today: string) {
  const pending = tasks.filter((t) => isForToday(t, today)).sort(byRank);
  const done = tasks
    .filter((t) => t.status === "done" && t.completedOn === today)
    .sort(byRank);
  return { pending, done };
}

export function dueSoon(tasks: Task[], today: string) {
  const limit = addDays(today, 7);
  return tasks
    .filter((t) => t.status === "todo" && t.dueBefore && t.dueBefore >= today && t.dueBefore <= limit)
    .sort((a, b) => a.dueBefore!.localeCompare(b.dueBefore!) || byRank(a, b));
}

export function nextWeekRange(today: string) {
  const start = nextMonday(today);
  return { start, end: addDays(start, 4) };
}

export function fixedNextWeek(tasks: Task[], today: string) {
  const { start, end } = nextWeekRange(today);
  return tasks
    .filter(
      (t) =>
        t.status === "todo" &&
        t.isFixed &&
        t.scheduledFor !== null &&
        t.scheduledFor >= start &&
        t.scheduledFor <= end,
    )
    .sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!) || byRank(a, b));
}

export type BacklogGroup = { key: string; label: string; tasks: Task[] };

/**
 * Backlog: pendientes sin día de trabajo que todavía no tocan hoy. Se agrupan por
 * fecha límite; la semana se revisa en lunes.
 */
export function backlogGroups(tasks: Task[], today: string): BacklogGroup[] {
  const monday = nextMonday(today);
  const following = addDays(monday, 7);
  const groups: BacklogGroup[] = [
    { key: "week", label: "Esta semana", tasks: [] },
    { key: "next", label: "Próxima semana", tasks: [] },
    { key: "later", label: "Más adelante", tasks: [] },
    { key: "none", label: "Sin fecha", tasks: [] },
  ];
  for (const task of tasks) {
    if (task.status !== "todo" || task.scheduledFor || isForToday(task, today)) continue;
    const due = task.dueBefore;
    const index = !due ? 3 : due <= monday ? 0 : due <= following ? 1 : 2;
    groups[index].tasks.push(task);
  }
  for (const group of groups) {
    group.tasks.sort((a, b) => (a.dueBefore ?? "").localeCompare(b.dueBefore ?? "") || byRank(a, b));
  }
  return groups.filter((g) => g.tasks.length);
}

export type InboxGroup = { key: string; label: string; tasks: Task[] };

export function inboxGroups(tasks: Task[]): InboxGroup[] {
  const groups = new Map<string, InboxGroup>();
  for (const task of tasks) {
    if (task.status !== "inbox") continue;
    const key = task.batchId ?? task.batchLabel ?? "suelto";
    const group = groups.get(key) ?? { key, label: task.batchLabel ?? "Sugerencias sueltas", tasks: [] };
    group.tasks.push(task);
    groups.set(key, group);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    tasks: g.tasks.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }));
}

export type WeekCard = {
  key: string;
  date: string;
  kind: "past" | "today" | "future" | "next";
  count: number;
  label: string;
  dots: Task[];
};

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function futureLabel(scheduled: number, deadlines: number) {
  if (scheduled === 0 && deadlines === 0) return "Libre";
  const due = plural(deadlines, "vence", "vencen");
  if (scheduled === 0) return due;
  const base = `${scheduled} por hacer`;
  return deadlines ? `${base} · ${due}` : base;
}

/** Lo que se ve en la lista principal para un día. Hoy usa las reglas de "Hoy". */
export function daySection(tasks: Task[], day: string, today: string) {
  if (day === today) return todaySection(tasks, today);
  const pending = tasks
    .filter((t) => t.status === "todo" && (t.scheduledFor === day || (!t.scheduledFor && t.dueBefore === day)))
    .sort(byRank);
  const done = tasks
    .filter((t) => t.status === "done" && (t.completedOn === day || t.scheduledFor === day))
    .sort(byRank);
  return { pending, done };
}

/** Tarjetas de una semana (lunes dado) más la de la semana siguiente. */
export function weekCards(tasks: Task[], today: string, monday = mondayOf(today)): WeekCard[] {
  const days = workWeek(monday);
  const cards: WeekCard[] = days.map((date) => {
    if (date < today) {
      const done = tasks.filter((t) => t.status === "done" && t.completedOn === date).sort(byRank);
      return { key: date, date, kind: "past", count: done.length, label: plural(done.length, "hecha", "hechas"), dots: done };
    }
    if (date === today) {
      const pending = todaySection(tasks, today).pending;
      return {
        key: date,
        date,
        kind: "today",
        count: pending.length,
        label: plural(pending.length, "pendiente", "pendientes"),
        dots: pending,
      };
    }
    const scheduled = tasks.filter((t) => t.status === "todo" && t.scheduledFor === date).sort(byRank);
    const deadlines = tasks.filter((t) => t.status === "todo" && !t.scheduledFor && t.dueBefore === date);
    return {
      key: date,
      date,
      kind: "future",
      count: scheduled.length + deadlines.length,
      label: futureLabel(scheduled.length, deadlines.length),
      dots: [...scheduled, ...deadlines],
    };
  });

  const start = addDays(monday, 7);
  const end = addDays(start, 4);
  const inNextWeek = (d: string | null) => d !== null && d >= start && d <= end;
  const scheduled = tasks.filter((t) => t.status === "todo" && inNextWeek(t.scheduledFor));
  const deadlines = tasks.filter((t) => t.status === "todo" && !t.scheduledFor && inNextWeek(t.dueBefore));
  cards.push({
    key: "next",
    date: start,
    kind: "next",
    count: scheduled.length + deadlines.length,
    label: futureLabel(scheduled.length, deadlines.length),
    dots: [...scheduled, ...deadlines],
  });
  return cards;
}

export function headerSummary(tasks: Task[], today: string) {
  const pending = todaySection(tasks, today).pending.length;
  const monday = nextMonday(today);
  const beforeMonday = tasks.filter(
    (t) => t.status === "todo" && t.dueBefore && t.dueBefore >= today && t.dueBefore <= monday,
  ).length;
  return { pending, beforeMonday };
}

/** Rank para una tarea nueva al final de ese día. */
export function nextRank(tasks: Task[], day: string | null, today: string) {
  let max = 0;
  for (const t of tasks) {
    if (t.status === "inbox") continue;
    const sameDay =
      day === null
        ? t.scheduledFor === null
        : t.scheduledFor === day || (day === today && isForToday(t, today));
    if (sameDay && t.rank > max) max = t.rank;
  }
  return max + 1;
}

export function overdueDays(task: Task, today: string) {
  if (task.dueBefore && task.dueBefore < today) return diffDays(task.dueBefore, today);
  return 0;
}

// ---- Operaciones para la UI optimista ----

export type Op =
  | { type: "add"; task: Task }
  | { type: "complete"; id: string; done: boolean; today: string }
  | { type: "patch"; id: string; changes: Partial<Task> }
  | { type: "remove"; id: string }
  | { type: "reorder"; ids: string[] };

export function applyOp(tasks: Task[], op: Op): Task[] {
  switch (op.type) {
    case "add":
      return [...tasks.filter((t) => t.id !== op.task.id), op.task];
    case "complete":
      return tasks.map((t) =>
        t.id === op.id
          ? { ...t, status: op.done ? "done" : "todo", completedOn: op.done ? op.today : null }
          : t,
      );
    case "patch":
      return tasks.map((t) => (t.id === op.id ? { ...t, ...op.changes } : t));
    case "remove":
      return tasks.filter((t) => t.id !== op.id);
    case "reorder": {
      const order = new Map(op.ids.map((id, index) => [id, index + 1]));
      return tasks.map((t) => (order.has(t.id) ? { ...t, rank: order.get(t.id)! } : t));
    }
  }
}
