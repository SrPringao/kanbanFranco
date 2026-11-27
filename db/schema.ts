import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const taskStatus = pgEnum("task_status", ["inbox", "todo", "done"]);
export const taskSource = pgEnum("task_source", ["manual", "grokbot", "meeting", "message"]);

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  groupSlug: text("group_slug").notNull(),
  color: text("color").notNull(),
  colorDark: text("color_dark").notNull(),
  sort: integer("sort").notNull().default(0),
  /** Archivado: no sale al agregar ni en filtros, pero sus tareas se conservan. */
  archived: boolean("archived").notNull().default(false),
});

export type SuggestedWhen = {
  scheduled_for?: string | null;
  due_before?: string | null;
  label: string;
};

export type ChecklistItem = { id: string; text: string; done: boolean };

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    note: text("note"),
    /** Pasos dentro de la tarea (ej. cada actividad de una reunión sobre el mismo tema). */
    checklist: jsonb("checklist").$type<ChecklistItem[]>().notNull().default(sql`'[]'::jsonb`),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id),
    status: taskStatus("status").notNull().default("todo"),
    scheduledFor: date("scheduled_for", { mode: "string" }),
    dueBefore: date("due_before", { mode: "string" }),
    isFixed: boolean("is_fixed").notNull().default(false),
    rank: integer("rank").notNull().default(0),
    source: taskSource("source").notNull().default("manual"),
    sourceNote: text("source_note"),
    suggestedWhen: jsonb("suggested_when").$type<SuggestedWhen>(),
    batchId: uuid("batch_id"),
    batchLabel: text("batch_label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("tasks_status_scheduled_idx").on(table.status, table.scheduledFor),
    index("tasks_status_due_idx").on(table.status, table.dueBefore),
  ],
);
