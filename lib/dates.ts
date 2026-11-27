const WEEKDAYS = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const MONTHS_SHORT = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

export type DueKind = "on" | "before";
export type WhenChoice =
  | "today"
  | "tomorrow"
  | "before_friday"
  | "next_week"
  | "unscheduled";

export function todayISO(timeZone: string) {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return formatted.slice(0, 10);
}

export function isISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseISODate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(iso: string, days: number) {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekday(iso: string) {
  return parseISODate(iso).getUTCDay();
}

export function weekdayName(iso: string) {
  return WEEKDAYS[weekday(iso)];
}

export function dayNumber(iso: string) {
  return Number(iso.slice(8, 10));
}

export function monthShort(iso: string) {
  return MONTHS_SHORT[parseISODate(iso).getUTCMonth()];
}

export function monthLong(iso: string) {
  return MONTHS[parseISODate(iso).getUTCMonth()];
}

export function mondayOf(iso: string) {
  const dow = weekday(iso);
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDays(iso, diff);
}

export function workWeekStart(today: string) {
  const monday = mondayOf(today);
  const dow = weekday(today);
  if (dow === 0 || dow === 6) return addDays(monday, 7);
  return monday;
}

export function workWeekDays(startMonday: string) {
  return [0, 1, 2, 3, 4].map((offset) => addDays(startMonday, offset));
}

export function formatRange(start: string, end: string) {
  const startMonth = monthShort(start);
  const endMonth = monthShort(end);
  if (startMonth === endMonth) {
    return `${dayNumber(start)}–${dayNumber(end)} ${startMonth}`;
  }
  return `${dayNumber(start)} ${startMonth} – ${dayNumber(end)} ${endMonth}`;
}

export function resolveDue(
  today: string,
  input: { dueOn?: string | null; dueKind?: DueKind; when?: WhenChoice },
): { dueOn: string | null; dueKind: DueKind } {
  const requestedKind = input.dueKind ?? "on";
  if (input.when === "unscheduled") return { dueOn: null, dueKind: "on" };
  if (input.when === "today") return { dueOn: today, dueKind: requestedKind };
  if (input.when === "tomorrow") {
    return { dueOn: addDays(today, 1), dueKind: requestedKind };
  }
  if (input.when === "before_friday") {
    return { dueOn: addDays(workWeekStart(today), 4), dueKind: "before" };
  }
  if (input.when === "next_week") {
    return {
      dueOn: addDays(workWeekStart(today), 7),
      dueKind: requestedKind === "before" ? "before" : "on",
    };
  }
  if (!input.dueOn) return { dueOn: null, dueKind: "on" };
  return { dueOn: input.dueOn, dueKind: requestedKind };
}

export type QuickChoice = {
  id: string;
  label: string;
  dueOn: string;
  dueKind: DueKind;
};

export function quickChoices(today: string): QuickChoice[] {
  const start = workWeekStart(today);
  const friday = addDays(start, 4);
  const tomorrow = addDays(today, 1);
  const choices: QuickChoice[] = [];
  const dow = weekday(today);

  if (dow >= 1 && dow <= 5) {
    choices.push({ id: "today", label: "Hoy", dueOn: today, dueKind: "on" });
  }

  choices.push({
    id: "tomorrow",
    label: "Mañana",
    dueOn: tomorrow,
    dueKind: "on",
  });

  for (let offset = 0; offset < 5; offset += 1) {
    const date = addDays(start, offset);
    if (date <= tomorrow) continue;
    const name = weekdayName(date);
    choices.push({
      id: date,
      label: name.charAt(0).toUpperCase() + name.slice(1),
      dueOn: date,
      dueKind: "on",
    });
  }

  if (friday >= today) {
    choices.push({
      id: "before_friday",
      label: "Antes del viernes",
      dueOn: friday,
      dueKind: "before",
    });
  }

  choices.push({
    id: "next_week",
    label: "Próxima semana",
    dueOn: addDays(start, 7),
    dueKind: "on",
  });

  return choices;
}
