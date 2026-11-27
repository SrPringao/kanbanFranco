import {
  addDays,
  dayNumber,
  formatRange,
  monthShort,
  weekdayName,
  workWeekDays,
  workWeekStart,
  type DueKind,
} from "./dates";

export type Firmness = "fixed" | "movable";
export type TicketSource = "manual" | "bot";

export type TicketDTO = {
  id: string;
  title: string;
  note: string | null;
  companyId: string;
  companyName: string;
  companyColor: string;
  projectId: string | null;
  projectName: string | null;
  projectColor: string | null;
  color: string;
  dueOn: string | null;
  dueKind: DueKind;
  firmness: Firmness;
  sortOrder: number;
  source: TicketSource;
  sourceLabel: string | null;
};

export type CompanyDTO = {
  id: string;
  name: string;
  color: string;
  projects: { id: string; name: string; color: string }[];
};

export type DayColumn = {
  date: string;
  weekday: string;
  dayNumber: number;
  monthShort: string;
  isToday: boolean;
  isPast: boolean;
  tickets: TicketDTO[];
  fixedCount: number;
  movableCount: number;
  full: boolean;
};

export type WeekBlock = {
  start: string;
  end: string;
  label: string;
  days: DayColumn[];
};

export type Board = {
  today: string;
  unscheduled: TicketDTO[];
  overdue: TicketDTO[];
  other: TicketDTO[];
  todayFocus: {
    saleHoy: TicketDTO[];
    puedeEsperar: TicketDTO[];
  };
  thisWeek: WeekBlock;
  nextWeek: WeekBlock;
};

export type BoardResponse = Board & {
  timezone: string;
  companies: CompanyDTO[];
};

export type OrderGroup = {
  dueOn: string | null;
  ids: string[];
};

const FULL_DAY = 4;

function byOrder(left: TicketDTO, right: TicketDTO) {
  return left.sortOrder - right.sortOrder || left.title.localeCompare(right.title, "es");
}

function makeWeek(dates: string[], today: string, byDay: Map<string, TicketDTO[]>): WeekBlock {
  const days = dates.map((date) => {
    const tickets = byDay.get(date) ?? [];
    const fixedCount = tickets.filter((ticket) => ticket.firmness === "fixed").length;
    const movableCount = tickets.filter((ticket) => ticket.firmness === "movable").length;
    const isPast = date < today;
    return {
      date,
      weekday: weekdayName(date),
      dayNumber: dayNumber(date),
      monthShort: monthShort(date),
      isToday: date === today,
      isPast,
      tickets,
      fixedCount,
      movableCount,
      full: !isPast && fixedCount >= FULL_DAY,
    };
  });
  return {
    start: dates[0],
    end: dates[4],
    label: formatRange(dates[0], dates[4]),
    days,
  };
}

export function groupBoard(tickets: TicketDTO[], today: string): Board {
  const thisStart = workWeekStart(today);
  const nextStart = addDays(thisStart, 7);
  const thisDates = workWeekDays(thisStart);
  const nextDates = workWeekDays(nextStart);
  const shown = new Set([...thisDates, ...nextDates]);
  const sorted = [...tickets].sort(byOrder);
  const unscheduled: TicketDTO[] = [];
  const overdue: TicketDTO[] = [];
  const other: TicketDTO[] = [];
  const byDay = new Map<string, TicketDTO[]>();

  for (const ticket of sorted) {
    if (!ticket.dueOn) {
      unscheduled.push(ticket);
      continue;
    }
    if (ticket.dueOn < thisStart) {
      overdue.push(ticket);
      continue;
    }
    if (!shown.has(ticket.dueOn)) {
      other.push(ticket);
      continue;
    }
    const list = byDay.get(ticket.dueOn);
    if (list) list.push(ticket);
    else byDay.set(ticket.dueOn, [ticket]);
  }

  const tomorrow = addDays(today, 1);
  const horizon = addDays(nextStart, 4);
  const saleHoy: TicketDTO[] = [];
  const puedeEsperar: TicketDTO[] = [];

  for (const ticket of sorted) {
    if (!ticket.dueOn) continue;
    const lastChance =
      ticket.dueKind === "before" &&
      ticket.firmness === "fixed" &&
      ticket.dueOn === tomorrow;
    if (ticket.dueOn === today || lastChance) {
      saleHoy.push(ticket);
      continue;
    }
    if (ticket.firmness === "movable" && ticket.dueOn > today && ticket.dueOn <= horizon) {
      puedeEsperar.push(ticket);
    }
  }

  saleHoy.sort((left, right) => {
    if (left.dueOn === today && right.dueOn !== today) return -1;
    if (right.dueOn === today && left.dueOn !== today) return 1;
    return byOrder(left, right);
  });
  puedeEsperar.sort(
    (left, right) => (left.dueOn ?? "").localeCompare(right.dueOn ?? "") || byOrder(left, right),
  );

  return {
    today,
    unscheduled,
    overdue,
    other,
    todayFocus: { saleHoy, puedeEsperar },
    thisWeek: makeWeek(thisDates, today, byDay),
    nextWeek: makeWeek(nextDates, today, byDay),
  };
}

export function flattenBoard(board: Board) {
  const map = new Map<string, TicketDTO>();
  const add = (ticket: TicketDTO) => map.set(ticket.id, ticket);
  board.unscheduled.forEach(add);
  board.overdue.forEach(add);
  board.other.forEach(add);
  for (const day of [...board.thisWeek.days, ...board.nextWeek.days]) {
    day.tickets.forEach(add);
  }
  return [...map.values()];
}

function arrayMove<T>(list: T[], from: number, to: number) {
  const next = list.slice();
  const start = Math.max(0, Math.min(from, next.length - 1));
  const [item] = next.splice(start, 1);
  const end = Math.max(0, Math.min(to, next.length));
  next.splice(end, 0, item);
  return next;
}

function keyOf(dueOn: string | null) {
  return dueOn ?? "";
}

export function moveTicket(
  tickets: TicketDTO[],
  ticketId: string,
  targetDue: string | null,
  targetIndex: number | null,
): { tickets: TicketDTO[]; groups: OrderGroup[] } | null {
  const current = tickets.find((ticket) => ticket.id === ticketId);
  if (!current) return null;

  const buckets = new Map<string, string[]>();
  for (const ticket of [...tickets].sort(byOrder)) {
    const key = keyOf(ticket.dueOn);
    const list = buckets.get(key);
    if (list) list.push(ticket.id);
    else buckets.set(key, [ticket.id]);
  }

  const fromKey = keyOf(current.dueOn);
  const toKey = keyOf(targetDue);
  const from = buckets.get(fromKey) ?? [];
  const fromIndex = from.indexOf(ticketId);
  if (fromIndex < 0) return null;

  if (fromKey === toKey) {
    const overIndex = targetIndex == null ? from.length - 1 : targetIndex;
    if (overIndex === fromIndex) return { tickets, groups: [] };
    buckets.set(toKey, arrayMove(from, fromIndex, overIndex));
    return applyBuckets(tickets, buckets, [toKey]);
  }

  from.splice(fromIndex, 1);
  buckets.set(fromKey, from);
  const to = buckets.get(toKey) ?? [];
  const index = targetIndex == null ? to.length : Math.max(0, Math.min(targetIndex, to.length));
  to.splice(index, 0, ticketId);
  buckets.set(toKey, to);
  return applyBuckets(tickets, buckets, [fromKey, toKey]);
}

function applyBuckets(tickets: TicketDTO[], buckets: Map<string, string[]>, keys: string[]) {
  const placement = new Map<string, { dueOn: string | null; sortOrder: number }>();
  const groups: OrderGroup[] = [];
  for (const key of keys) {
    const ids = buckets.get(key) ?? [];
    const dueOn = key === "" ? null : key;
    ids.forEach((id, index) => placement.set(id, { dueOn, sortOrder: index }));
    groups.push({ dueOn, ids });
  }
  return {
    tickets: tickets.map((ticket) => {
      const change = placement.get(ticket.id);
      if (!change) return ticket;
      return { ...ticket, dueOn: change.dueOn, sortOrder: change.sortOrder };
    }),
    groups,
  };
}

export function capacityLabel(day: DayColumn) {
  if (day.fixedCount === 0 && day.movableCount === 0) return "libre";
  const parts: string[] = [];
  if (day.fixedCount > 0) {
    parts.push(`${day.fixedCount} ${day.fixedCount === 1 ? "pactado" : "pactados"}`);
  }
  if (day.movableCount > 0) {
    parts.push(`${day.movableCount} ${day.movableCount === 1 ? "movible" : "movibles"}`);
  }
  if (day.full) parts.push("lleno");
  return parts.join(", ");
}

export function summaryLabel(board: Board) {
  const sale = board.todayFocus.saleHoy.length;
  const wait = board.todayFocus.puedeEsperar.length;
  const late =
    board.overdue.length +
    board.thisWeek.days.filter((day) => day.isPast).reduce((sum, day) => sum + day.tickets.length, 0);
  const parts = [sale === 0 ? "Nada para hoy" : sale === 1 ? "1 para hoy" : `${sale} para hoy`];
  if (wait > 0) parts.push(wait === 1 ? "1 puede esperar" : `${wait} pueden esperar`);
  if (late > 0) parts.push(late === 1 ? "1 se pasó" : `${late} se pasaron`);
  return `${parts.join(". ")}.`;
}
