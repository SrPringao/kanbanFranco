"use client";

import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  addDays,
  capitalize,
  dayNumber,
  isWeekend,
  mondayOf,
  monthName,
  nextBusinessDay,
  nextMonday,
  shortDay,
  monthShort,
  weekdayName,
  weekdayShort,
} from "@/lib/dates";

const WEEK_HEADER = ["L", "M", "M", "J", "V", "S", "D"];

function monthStart(iso: string) {
  return `${iso.slice(0, 8)}01`;
}

function shiftMonth(first: string, delta: number) {
  const [y, m] = first.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return date.toISOString().slice(0, 10);
}

/** Semanas (de lunes) que cubren el mes. */
function monthGrid(first: string) {
  const start = mondayOf(first);
  const nextMonth = shiftMonth(first, 1);
  const days: string[] = [];
  for (let day = start; day < nextMonth || days.length % 7 !== 0; day = addDays(day, 1)) days.push(day);
  return days;
}

/** "vie 27 nov", con año si no es el actual. */
export function formatPickerDate(iso: string, today: string) {
  const base = `${weekdayShort(iso)} ${dayNumber(iso)} ${monthShort(iso)}`;
  return iso.slice(0, 4) === today.slice(0, 4) ? base : `${base} ${iso.slice(0, 4)}`;
}

export type DateMode = "day" | "deadline";

/**
 * Accesos rápidos. La semana se revisa en lunes: "esta semana" como fecha límite es el
 * lunes siguiente; como día de trabajo, "próxima semana" es ese mismo lunes.
 */
export function dateShortcuts(mode: DateMode, today: string) {
  const monday = nextMonday(today);
  const common = [
    { label: "Hoy", date: today },
    { label: "Mañana", date: nextBusinessDay(today) },
  ];
  if (mode === "deadline") {
    return [
      ...common,
      { label: "Esta semana", date: monday },
      { label: "Próxima semana", date: addDays(monday, 7) },
    ];
  }
  return [
    ...common,
    { label: "Próxima semana", date: monday },
    { label: "En 2 semanas", date: addDays(monday, 7) },
  ];
}

type CalendarProps = {
  value: string;
  onSelect: (iso: string) => void;
  today: string;
  min?: string;
  autoFocus?: boolean;
  /** Con modo, muestra los accesos rápidos arriba del mes. */
  mode?: DateMode;
};

/** Calendario en línea, semana de lunes a domingo, navegable con flechas. */
export function Calendar({ value, onSelect, today, min, autoFocus = false, mode }: CalendarProps) {
  const [view, setView] = useState(monthStart(value || today));
  const [focusDay, setFocusDay] = useState(value || today);
  const grid = useRef<HTMLDivElement>(null);
  const keyboard = useRef(autoFocus);

  useEffect(() => {
    if (!keyboard.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focusDay}"]`)?.focus();
  }, [focusDay, view]);

  function moveFocus(day: string) {
    keyboard.current = true;
    setFocusDay(day);
    if (monthStart(day) !== view) setView(monthStart(day));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key in steps) {
      event.preventDefault();
      moveFocus(addDays(focusDay, steps[event.key]));
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      const target = shiftMonth(monthStart(focusDay), event.key === "PageUp" ? -1 : 1);
      moveFocus(addDays(target, Math.min(dayNumber(focusDay), 28) - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      moveFocus(mondayOf(focusDay));
    } else if (event.key === "End") {
      event.preventDefault();
      moveFocus(addDays(mondayOf(focusDay), 6));
    }
  }

  const days = monthGrid(view);
  const navButton = "grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink";

  const shortcuts = mode ? dateShortcuts(mode, today).filter((s) => !min || s.date >= min) : [];

  return (
    <div className="w-[280px] select-none">
      {shortcuts.length ? (
        <div className="mb-3 grid grid-cols-2 gap-1.5 border-b border-line pb-3">
          {shortcuts.map((shortcut) => (
            <button
              key={shortcut.label}
              type="button"
              onClick={() => onSelect(shortcut.date)}
              aria-pressed={shortcut.date === value}
              className="flex h-11 flex-col items-start justify-center rounded-xl bg-surface-2 px-3 text-left hover:bg-surface-hover aria-pressed:bg-primary aria-pressed:text-on-primary"
            >
              <span className="text-[13px] font-semibold leading-tight">{shortcut.label}</span>
              <span className="text-[11px] leading-tight opacity-70">{shortDay(shortcut.date)}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView(shiftMonth(view, -1))}
          aria-label="Mes anterior"
          className={navButton}
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <p className="text-[15px] font-semibold" aria-live="polite">
          {capitalize(monthName(view))} {view.slice(0, 4)}
        </p>
        <button
          type="button"
          onClick={() => setView(shiftMonth(view, 1))}
          aria-label="Mes siguiente"
          className={navButton}
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-ink-3" aria-hidden>
        {WEEK_HEADER.map((label, index) => (
          <span key={index} className="py-1">
            {label}
          </span>
        ))}
      </div>
      <div ref={grid} role="grid" className="grid grid-cols-7 gap-y-1" onKeyDown={onKeyDown}>
        {days.map((day) => {
          const outside = monthStart(day) !== view;
          const selected = day === value;
          const isToday = day === today;
          const disabled = Boolean(min && day < min);
          return (
            <button
              key={day}
              type="button"
              role="gridcell"
              data-date={day}
              tabIndex={day === focusDay ? 0 : -1}
              disabled={disabled}
              aria-selected={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${weekdayName(day)} ${dayNumber(day)} de ${monthName(day)}${isToday ? ", hoy" : ""}`}
              onClick={() => onSelect(day)}
              className={`mx-auto grid size-9 place-items-center rounded-full text-[13px] tabular-nums transition-colors ${
                selected
                  ? "bg-primary font-semibold text-on-primary"
                  : isToday
                    ? "font-semibold text-ink ring-1 ring-ink-3 hover:bg-surface-2"
                    : outside
                      ? "text-ink-done hover:bg-surface-2"
                      : isWeekend(day)
                        ? "text-ink-3 hover:bg-surface-2"
                        : "text-ink hover:bg-surface-2"
              } disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent`}
            >
              {dayNumber(day)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type PickerProps = {
  id: string;
  value: string;
  onChange: (iso: string) => void;
  today: string;
  min?: string;
  placeholder?: string;
  clearable?: boolean;
  mode?: DateMode;
};

/** Campo de fecha con el calendario en una ventana flotante. */
export function DatePicker({
  id,
  value,
  onChange,
  today,
  min,
  placeholder = "Sin fecha",
  clearable = true,
  mode,
}: PickerProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number; maxHeight: number } | null>(null);

  const place = useCallback(() => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const margin = 8;
    const width = 304;
    const viewport = window.innerHeight;
    const maxHeight = viewport - margin * 2;
    // scrollHeight: alto natural aunque ya tenga un maxHeight aplicado.
    const height = Math.min(panel.current?.scrollHeight ?? 480, maxHeight);
    const left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
    const below = rect.bottom + 6;
    const above = rect.top - height - 6;
    let top: number;
    if (below + height <= viewport - margin) top = below;
    else if (above >= margin) top = above;
    // No cabe de ningún lado: se recorre para quedar completo dentro de la pantalla.
    else top = Math.max(margin, viewport - height - margin);
    setPosition({ top, left, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  function choose(day: string) {
    onChange(day);
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="relative mt-1">
      <button
        ref={trigger}
        id={id}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-11 w-full items-center gap-2 rounded-xl bg-surface-2 pl-3 pr-10 text-left text-[15px]"
      >
        <CalendarDays size={16} className="shrink-0 text-ink-3" aria-hidden />
        <span className={`truncate ${value ? "text-ink" : "text-ink-3"}`}>
          {value ? formatPickerDate(value, today) : placeholder}
        </span>
      </button>
      {clearable && value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Quitar fecha"
          className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:text-ink"
        >
          <X size={16} aria-hidden />
        </button>
      ) : null}
      {open
        ? createPortal(
            <div
              ref={panel}
              role="dialog"
              aria-label="Elegir fecha"
              className="card anim-fade fixed z-[70] rounded-2xl p-3"
              style={
                position
                  ? { top: position.top, left: position.left, maxHeight: position.maxHeight, overflowY: "auto" }
                  : { visibility: "hidden" }
              }
            >
              <Calendar value={value} onSelect={choose} today={today} min={min} mode={mode} autoFocus />
              <div className="mt-2 flex justify-between border-t border-line pt-2">
                {clearable ? (
                  <button
                    type="button"
                    onClick={() => choose("")}
                    className="h-9 rounded-full px-3 text-[13px] font-medium text-ink-2 hover:text-ink"
                  >
                    Borrar
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => choose(today)}
                  disabled={Boolean(min && today < min)}
                  className="h-9 rounded-full px-3 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-40"
                >
                  Hoy
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
