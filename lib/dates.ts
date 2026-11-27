// Fechas como cadenas ISO "YYYY-MM-DD", sin hora. Todo se calcula en UTC
// para evitar saltos por horario de verano; "hoy" se resuelve con la zona de la app.

export const APP_TZ = "America/Mexico_City";

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;
const WEEKDAYS_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] as const;
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"] as const;

export function dateInZone(instant: Date, timeZone = APP_TZ) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(instant)
    .slice(0, 10);
}

export function todayISO(timeZone = APP_TZ) {
  return dateInZone(new Date(), timeZone);
}

export function isISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, days: number) {
  const date = parse(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string) {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
}

/** 0 = domingo ... 6 = sábado */
export function weekday(iso: string) {
  return parse(iso).getUTCDay();
}

export function isWeekend(iso: string) {
  const d = weekday(iso);
  return d === 0 || d === 6;
}

export function mondayOf(iso: string) {
  const d = weekday(iso);
  return addDays(iso, d === 0 ? -6 : 1 - d);
}

export function workWeek(monday: string) {
  return [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset));
}

export function nextBusinessDay(iso: string) {
  let next = addDays(iso, 1);
  while (isWeekend(next)) next = addDays(next, 1);
  return next;
}

/**
 * Lunes de la semana siguiente. La semana se revisa en lunes, así que es la fecha
 * límite de "esta semana" (incluye el fin de semana).
 */
export function nextMonday(today: string) {
  return addDays(mondayOf(today), 7);
}

export function isoWeekNumber(iso: string) {
  const date = parse(iso);
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.ceil(((date.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

export function weekdayName(iso: string) {
  return WEEKDAYS[weekday(iso)];
}

export function weekdayShort(iso: string) {
  return WEEKDAYS_SHORT[weekday(iso)];
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function dayNumber(iso: string) {
  return Number(iso.slice(8, 10));
}

export function monthName(iso: string) {
  return MONTHS[parse(iso).getUTCMonth()];
}

export function monthShort(iso: string) {
  return MONTHS_SHORT[parse(iso).getUTCMonth()];
}

/** "26 de noviembre" */
export function longDate(iso: string) {
  return `${dayNumber(iso)} de ${monthName(iso)}`;
}

/** "lun 30" */
export function shortDay(iso: string) {
  return `${weekdayShort(iso)} ${dayNumber(iso)}`;
}

/** "23 – 27 nov" o "30 nov – 4 dic" */
export function formatRange(start: string, end: string) {
  if (monthShort(start) === monthShort(end)) {
    return `${dayNumber(start)} – ${dayNumber(end)} ${monthShort(end)}`;
  }
  return `${dayNumber(start)} ${monthShort(start)} – ${dayNumber(end)} ${monthShort(end)}`;
}

/** "hoy", "mañana", "en 3 días", "hace 2 días" */
export function relativeDay(today: string, iso: string) {
  const diff = diffDays(today, iso);
  if (diff === 0) return "hoy";
  if (diff === 1) return "mañana";
  if (diff === -1) return "ayer";
  if (diff > 1) return `en ${diff} días`;
  return `hace ${-diff} días`;
}

/** "Vence hoy", "Vence mañana", "Quedan 4 días", "Venció hace 2 días". */
export function remainingLabel(today: string, due: string) {
  const diff = diffDays(today, due);
  if (diff < -1) return `Venció hace ${-diff} días`;
  if (diff === -1) return "Venció ayer";
  if (diff === 0) return "Vence hoy";
  if (diff === 1) return "Vence mañana";
  return `Quedan ${diff} días`;
}

/** Etiqueta de arrastre para lo atrasado. */
export function carriedLabel(today: string, scheduled: string) {
  const diff = diffDays(scheduled, today);
  if (diff <= 0) return null;
  if (diff === 1) return "de ayer";
  return `de hace ${diff} días`;
}

// ---- Resolución de "cuándo" ----
//
// Modelo: al agregar solo se contesta "¿para cuándo es?" (fecha límite) y la tarea va al
// backlog. "Hoy" es la excepción: va directo a la lista de hoy. El "cuándo la hago" (día
// de trabajo) se decide después, arrastrando.

export type WhenKey = "hoy" | "manana" | "esta_semana" | "proxima_semana";

export type Placement = {
  scheduledFor: string | null;
  dueBefore: string | null;
  label: string;
};

export function placementFor(key: WhenKey, today: string): Placement {
  switch (key) {
    case "hoy":
      return { scheduledFor: today, dueBefore: null, label: "hoy" };
    case "manana":
      return { scheduledFor: null, dueBefore: nextBusinessDay(today), label: "mañana" };
    case "esta_semana":
      // La semana se revisa en lunes: lo de esta semana vence el lunes siguiente.
      return { scheduledFor: null, dueBefore: nextMonday(today), label: "esta semana" };
    case "proxima_semana":
      return { scheduledFor: null, dueBefore: addDays(nextMonday(today), 7), label: "próxima semana" };
  }
}

export function normalizeWords(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const WEEKDAY_WORDS: Record<string, number> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
};

/**
 * "¿Para cuándo es?": fecha ISO o palabras ("hoy", "mañana", "esta semana", "antes del
 * lunes", "proxima semana", "viernes", "antes del jueves"...). Todo es fecha límite salvo
 * "hoy", que va directo a la lista de hoy. Devuelve null si no la entiende.
 */
export function resolveWhen(input: string, today: string): Placement | null {
  const raw = input.trim();
  if (isISODate(raw)) {
    if (raw === today) return placementFor("hoy", today);
    return { scheduledFor: null, dueBefore: raw, label: shortDay(raw) };
  }
  const words = normalizeWords(raw).replace(/^(para|el|la)\s+/, "").replace(/^(el|la)\s+/, "");
  if (!words) return null;
  if (words === "hoy") return placementFor("hoy", today);
  if (words === "manana") return placementFor("manana", today);
  if (words === "esta semana" || /^(antes del?|para el) lunes$/.test(words) || words === "urge") {
    return placementFor("esta_semana", today);
  }
  if (/^(la )?(proxima|siguiente) semana$/.test(words)) return placementFor("proxima_semana", today);
  const beforeMatch = words.match(/^(?:antes del? )?(martes|miercoles|jueves|viernes)$/);
  if (beforeMatch) {
    const day = upcomingWeekday(today, WEEKDAY_WORDS[beforeMatch[1]]);
    return { scheduledFor: null, dueBefore: day, label: weekdayName(day) };
  }
  return null;
}

/** Día de trabajo explícito: ISO, "hoy", "mañana" o un día de la semana. */
export function resolveWorkDay(input: string, today: string): string | null {
  const raw = input.trim();
  if (isISODate(raw)) return raw;
  const words = normalizeWords(raw).replace(/^(para|el|la)\s+/, "");
  if (words === "hoy") return today;
  if (words === "manana") return nextBusinessDay(today);
  if (/^(la )?(proxima|siguiente) semana$/.test(words)) return nextMonday(today);
  if (words in WEEKDAY_WORDS) return upcomingWeekday(today, WEEKDAY_WORDS[words]);
  return null;
}

/** Resuelve una fecha límite: ISO o palabras. Siempre regresa una fecha. */
export function resolveDeadline(input: string, today: string): string | null {
  const placement = resolveWhen(input, today);
  if (!placement) return null;
  return placement.dueBefore ?? placement.scheduledFor;
}

/** Próximo día con ese número de semana, contando hoy. */
function upcomingWeekday(today: string, target: number) {
  const diff = (target - weekday(today) + 7) % 7;
  return addDays(today, diff);
}
