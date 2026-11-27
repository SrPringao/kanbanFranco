import { and, desc, eq, isNull } from "drizzle-orm";
import { groupBoard, type BoardResponse, type CompanyDTO, type OrderGroup, type TicketDTO } from "@/lib/board";
import { addDays, resolveDue, todayISO, workWeekStart } from "@/lib/dates";
import { placementError, type CreateInput, type PatchInput } from "@/lib/validate";
import { getDb } from "./index";
import { companies, projects, tickets } from "./schema";

type Result<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

function asDate(value: unknown) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function toDTO(row: {
  id: string;
  title: string;
  note: string | null;
  companyId: string;
  companyName: string;
  companyColor: string;
  projectId: string | null;
  projectName: string | null;
  projectColor: string | null;
  dueOn: string | null;
  dueKind: "on" | "before";
  firmness: "fixed" | "movable";
  sortOrder: number;
  source: "manual" | "bot";
  sourceLabel: string | null;
}): TicketDTO {
  return {
    id: row.id,
    title: row.title,
    note: row.note,
    companyId: row.companyId,
    companyName: row.companyName,
    companyColor: row.companyColor,
    projectId: row.projectId,
    projectName: row.projectName,
    projectColor: row.projectColor,
    color: row.projectColor ?? row.companyColor,
    dueOn: asDate(row.dueOn),
    dueKind: row.dueKind,
    firmness: row.firmness,
    sortOrder: row.sortOrder,
    source: row.source,
    sourceLabel: row.sourceLabel,
  };
}

const ticketQuery = () =>
  getDb()
    .select({
      id: tickets.id,
      title: tickets.title,
      note: tickets.note,
      companyId: tickets.companyId,
      companyName: companies.name,
      companyColor: companies.color,
      projectId: tickets.projectId,
      projectName: projects.name,
      projectColor: projects.color,
      dueOn: tickets.dueOn,
      dueKind: tickets.dueKind,
      firmness: tickets.firmness,
      sortOrder: tickets.sortOrder,
      source: tickets.source,
      sourceLabel: tickets.sourceLabel,
    })
    .from(tickets)
    .innerJoin(companies, eq(tickets.companyId, companies.id))
    .leftJoin(projects, eq(tickets.projectId, projects.id));

export async function listCompanies(): Promise<CompanyDTO[]> {
  const companyRows = await getDb().select().from(companies);
  const projectRows = await getDb().select().from(projects);
  const companyOrder = ["qualytech", "cuantiva"];
  const projectOrder = ["ruralia", "cuantiva", "beatriz"];
  return companyRows
    .sort((left, right) => companyOrder.indexOf(left.id) - companyOrder.indexOf(right.id))
    .map((company) => ({
      id: company.id,
      name: company.name,
      color: company.color,
      projects: projectRows
        .filter((project) => project.companyId === company.id)
        .sort((left, right) => projectOrder.indexOf(left.id) - projectOrder.indexOf(right.id))
        .map((project) => ({
          id: project.id,
          name: project.name,
          color: project.color,
        })),
    }));
}

export async function listOpenTickets() {
  const rows = await ticketQuery()
    .where(eq(tickets.status, "open"))
    .orderBy(tickets.sortOrder, tickets.createdAt);
  return rows.map(toDTO);
}

export function appToday() {
  return todayISO(process.env.APP_TIMEZONE || "America/Mexico_City");
}

export async function loadBoard(week?: string | null): Promise<BoardResponse> {
  const timezone = process.env.APP_TIMEZONE || "America/Mexico_City";
  const today = todayISO(timezone);
  const [openTickets, companyList] = await Promise.all([listOpenTickets(), listCompanies()]);
  const thisStart = workWeekStart(today);
  const thisEnd = addDays(thisStart, 4);
  const nextStart = addDays(thisStart, 7);
  const nextEnd = addDays(nextStart, 4);
  const visible = openTickets.filter((ticket) => {
    if (week === "next") {
      return Boolean(ticket.dueOn && ticket.dueOn >= nextStart && ticket.dueOn <= nextEnd);
    }
    if (week === "this") {
      if (!ticket.dueOn || ticket.dueOn < thisStart) return true;
      return ticket.dueOn <= thisEnd;
    }
    return true;
  });
  return { ...groupBoard(visible, today), timezone, companies: companyList };
}

async function nextSort(dueOn: string | null) {
  const rows = await getDb()
    .select({ sortOrder: tickets.sortOrder })
    .from(tickets)
    .where(
      and(
        eq(tickets.status, "open"),
        dueOn ? eq(tickets.dueOn, dueOn) : isNull(tickets.dueOn),
      ),
    )
    .orderBy(desc(tickets.sortOrder))
    .limit(1);
  return (rows[0]?.sortOrder ?? -1) + 1;
}

export async function createTicket(
  input: CreateInput,
  source: "manual" | "bot",
): Promise<Result<TicketDTO>> {
  const today = appToday();
  const resolved = resolveDue(today, input);
  const dueKind = resolved.dueOn ? resolved.dueKind : "on";
  const id = crypto.randomUUID();
  const sortOrder = await nextSort(resolved.dueOn);
  await getDb().insert(tickets).values({
    id,
    title: input.title,
    note: input.note,
    companyId: input.company,
    projectId: input.project,
    dueOn: resolved.dueOn,
    dueKind,
    firmness: input.firmness,
    sortOrder,
    status: "open",
    source: input.source ?? source,
    sourceLabel: input.sourceLabel,
  });
  const created = await ticketQuery().where(eq(tickets.id, id));
  const row = created[0];
  if (!row) return { ok: false, error: "No se pudo crear el ticket", status: 500 };
  return { ok: true, data: toDTO(row) };
}

export async function updateTicket(id: string, patch: PatchInput): Promise<Result<TicketDTO>> {
  const currentRows = await getDb().select().from(tickets).where(eq(tickets.id, id)).limit(1);
  const current = currentRows[0];
  if (!current) return { ok: false, error: "No está ese ticket", status: 404 };

  const companyId = patch.company ?? current.companyId;
  let projectId = patch.project !== undefined ? patch.project : current.projectId;
  if (companyId === "qualytech") projectId = null;
  if (patch.company !== undefined || patch.project !== undefined) {
    const placement = placementError(companyId, projectId);
    if (placement) return { ok: false, error: placement, status: 400 };
  }

  let dueOn = patch.dueOn !== undefined ? patch.dueOn : current.dueOn;
  let dueKind = patch.dueKind ?? current.dueKind;
  if (patch.when) {
    const resolved = resolveDue(appToday(), {
      when: patch.when,
      dueOn,
      dueKind,
    });
    dueOn = resolved.dueOn;
    dueKind = resolved.dueKind;
  }
  if (!dueOn) dueKind = "on";

  const dueChanged = dueOn !== current.dueOn;
  const sortOrder =
    patch.sortOrder !== undefined
      ? patch.sortOrder
      : dueChanged
        ? await nextSort(dueOn)
        : current.sortOrder;

  await getDb()
    .update(tickets)
    .set({
      title: patch.title ?? current.title,
      note: patch.note !== undefined ? patch.note : current.note,
      companyId,
      projectId,
      dueOn,
      dueKind,
      firmness: patch.firmness ?? current.firmness,
      sortOrder,
      status: patch.status ?? current.status,
      doneAt:
        patch.status === "done" ? new Date() : patch.status === "open" ? null : current.doneAt,
    })
    .where(eq(tickets.id, id));

  const updated = await ticketQuery().where(eq(tickets.id, id));
  const row = updated[0];
  if (!row) return { ok: false, error: "No está ese ticket", status: 404 };
  return { ok: true, data: toDTO(row) };
}

export async function removeTicket(id: string): Promise<Result<{ id: string }>> {
  const removed = await getDb().delete(tickets).where(eq(tickets.id, id)).returning({ id: tickets.id });
  if (!removed[0]) return { ok: false, error: "No está ese ticket", status: 404 };
  return { ok: true, data: { id } };
}

export async function orderTickets(groups: OrderGroup[]): Promise<Result<{ ok: true }>> {
  const db = getDb();
  await db.transaction(async (tx) => {
    for (const group of groups) {
      for (let index = 0; index < group.ids.length; index += 1) {
        await tx
          .update(tickets)
          .set({ dueOn: group.dueOn, sortOrder: index })
          .where(and(eq(tickets.id, group.ids[index]), eq(tickets.status, "open")));
      }
    }
  });
  return { ok: true, data: { ok: true } };
}
