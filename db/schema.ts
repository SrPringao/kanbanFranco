import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const dueKind = pgEnum("due_kind", ["on", "before"]);
export const firmness = pgEnum("firmness", ["fixed", "movable"]);
export const ticketStatus = pgEnum("ticket_status", ["open", "done"]);
export const ticketSource = pgEnum("ticket_source", ["manual", "bot"]);

export const companies = pgTable("companies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id),
  name: text("name").notNull(),
  color: text("color").notNull(),
});

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey(),
    title: text("title").notNull(),
    note: text("note"),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    projectId: text("project_id").references(() => projects.id),
    dueOn: date("due_on", { mode: "string" }),
    dueKind: dueKind("due_kind").notNull().default("on"),
    firmness: firmness("firmness").notNull().default("fixed"),
    sortOrder: integer("sort_order").notNull().default(0),
    status: ticketStatus("status").notNull().default("open"),
    source: ticketSource("source").notNull().default("manual"),
    sourceLabel: text("source_label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    doneAt: timestamp("done_at", { withTimezone: true }),
  },
  (table) => [index("tickets_status_due_idx").on(table.status, table.dueOn)],
);
