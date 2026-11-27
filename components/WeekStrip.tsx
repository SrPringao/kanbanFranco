"use client";

import { useDroppable } from "@dnd-kit/core";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import {
  addDays,
  capitalize,
  dayNumber,
  formatRange,
  isoWeekNumber,
  mondayOf,
  shortDay,
  weekdayName,
  weekdayShort,
} from "@/lib/dates";
import { projectStyle } from "@/lib/projects";
import { weekCards, type WeekCard } from "@/lib/views";
import { useBoard } from "./BoardContext";
import { DAY_CARD_PREFIX, useDrag } from "./DragLayer";

const CARD_STYLES: Record<WeekCard["kind"], string> = {
  past: "bg-past text-ink-3",
  today: "bg-primary text-on-primary",
  future: "card text-ink",
  next: "bg-surface text-ink border border-dashed border-line-dashed",
};

/**
 * Selección en dos pasos: el primer clic elige el día y la lista principal lo muestra;
 * el segundo clic sobre el día ya elegido abre el detalle de la semana.
 */
function useWeekNavigation(weekStart: string) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { today, selectedDay, selectDay } = useBoard();
  const [pending, startTransition] = useTransition();

  const keepFilter = () => {
    const query = new URLSearchParams();
    for (const key of ["p", "g"]) {
      const value = params.get(key);
      if (value) query.set(key, value);
    }
    return query;
  };

  function goToWeek(monday: string) {
    const query = keepFilter();
    if (monday !== mondayOf(today)) query.set("w", monday);
    const qs = query.toString();
    startTransition(() =>
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
    );
  }

  function detailHref(day: string) {
    const query = keepFilter();
    query.set("w", mondayOf(day));
    query.set("d", day);
    return `/semana?${query.toString()}`;
  }

  function activate(card: WeekCard) {
    if (card.kind === "next") {
      goToWeek(card.date);
      return;
    }
    if (card.date === selectedDay) router.push(detailHref(card.date));
    else selectDay(card.date);
  }

  return { pending, goToWeek, activate, selectedDay, today, weekStart };
}

/** Las tarjetas de hoy en adelante reciben tareas arrastradas (backlog o lista). */
function useDayDrop(card: WeekCard, today: string) {
  const { activeTask } = useDrag();
  const canDrop = card.date >= today;
  const { setNodeRef, isOver } = useDroppable({
    id: `${DAY_CARD_PREFIX}${card.date}`,
    disabled: !canDrop,
  });
  const dragging = activeTask !== null && canDrop;
  const ring =
    isOver && dragging
      ? "ring-2 ring-primary ring-offset-2 ring-offset-page scale-[1.02]"
      : dragging
        ? "outline-2 outline-dashed outline-offset-2 outline-line-dashed"
        : "";
  return { setNodeRef, over: isOver && dragging, ring };
}

function cardLabel(card: WeekCard, selected: boolean) {
  const name =
    card.kind === "next"
      ? "Semana siguiente"
      : `${weekdayName(card.date)} ${dayNumber(card.date)}`;
  const action =
    card.kind === "next"
      ? "ver esa semana"
      : selected
        ? "abrir el detalle"
        : "ver ese día";
  return `${name}: ${card.label}. ${capitalize(action)}`;
}

export function WeekStrip({ weekStart }: { weekStart: string }) {
  const { visibleTasks } = useBoard();
  const nav = useWeekNavigation(weekStart);
  const cards = weekCards(visibleTasks, nav.today, weekStart);
  const isCurrent = weekStart === mondayOf(nav.today);
  const navButton =
    "grid size-9 place-items-center rounded-full border border-line bg-surface text-ink-2 hover:text-ink";

  return (
    <section aria-labelledby="week-title" className="hidden sm:block">
      <header className="mb-3 flex items-center gap-3">
        <h2 id="week-title" className="text-lg font-semibold">
          {isCurrent ? "Tu semana" : `Semana ${isoWeekNumber(weekStart)}`}
        </h2>
        <span className="text-sm text-ink-3">
          {formatRange(weekStart, addDays(weekStart, 4))}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {!isCurrent ? (
            <button
              type="button"
              onClick={() => nav.goToWeek(mondayOf(nav.today))}
              className="h-9 rounded-full border border-line bg-surface px-3.5 text-[13px] font-medium text-ink-2 hover:text-ink"
            >
              Esta semana
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => nav.goToWeek(addDays(weekStart, -7))}
            aria-label="Semana anterior"
            className={navButton}
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => nav.goToWeek(addDays(weekStart, 7))}
            aria-label="Semana siguiente"
            className={navButton}
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </header>
      <ul
        className={`grid gap-3 transition-opacity ${nav.pending ? "opacity-60" : ""}`}
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}
        aria-busy={nav.pending}
      >
        {cards.map((card) => (
          <DayCard key={card.key} card={card} nav={nav} />
        ))}
      </ul>
    </section>
  );
}

function DayCard({
  card,
  nav,
}: {
  card: WeekCard;
  nav: ReturnType<typeof useWeekNavigation>;
}) {
  const { projectsById } = useBoard();
  const {
    setNodeRef: dropRef,
    over: dropOver,
    ring: dropRing,
  } = useDayDrop(card, nav.today);
  const selected = card.kind !== "next" && card.date === nav.selectedDay;
  return (
    <li ref={dropRef} className="transition-transform">
      <button
        type="button"
        onClick={() => nav.activate(card)}
        aria-pressed={card.kind === "next" ? undefined : selected}
        aria-label={cardLabel(card, selected)}
        className={`flex h-full min-h-[120px] w-full flex-col rounded-[20px] p-4 text-left transition-transform ${CARD_STYLES[card.kind]} ${
          dropRing ||
          (selected ? "ring-2 ring-primary ring-offset-2 ring-offset-page" : "")
        }`}
      >
        <span className="text-[13px] font-medium opacity-80">
          {card.kind === "next"
            ? card.date === mondayOf(nav.today)
              ? "Esta semana"
              : card.date === addDays(mondayOf(nav.today), 7)
                ? "Próx. semana"
                : "Semana siguiente"
            : capitalize(weekdayName(card.date))}
        </span>
        <span className="text-2xl font-bold tabular-nums">
          {card.kind === "next" ? shortDay(card.date) : dayNumber(card.date)}
        </span>
        <span className="mt-1 text-[12px] opacity-80">
          {dropOver
            ? card.kind === "next"
              ? "Soltar: lunes"
              : "Soltar aquí"
            : card.label}
        </span>
        <span className="mt-auto flex items-end justify-between gap-2 pt-3">
          <span className="flex flex-wrap gap-1.5" aria-hidden>
            {card.dots.slice(0, 24).map((task) => (
              <span
                key={task.id}
                className="dot"
                style={projectStyle(projectsById.get(task.projectId))}
              />
            ))}
          </span>
          {selected ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold">
              Abrir
              <ArrowRight size={13} aria-hidden />
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

/** Celular: tira de 5 días con el conteo; mismo comportamiento de dos toques. */
export function WeekStripMobile({ weekStart }: { weekStart: string }) {
  const { visibleTasks } = useBoard();
  const nav = useWeekNavigation(weekStart);
  const cards = weekCards(visibleTasks, nav.today, weekStart).filter(
    (c) => c.kind !== "next",
  );
  return (
    <nav
      aria-label="Días de la semana"
      className={`grid grid-cols-5 gap-1.5 transition-opacity sm:hidden ${nav.pending ? "opacity-60" : ""}`}
    >
      {cards.map((card) => (
        <MobileDayCard key={card.key} card={card} nav={nav} />
      ))}
    </nav>
  );
}

function MobileDayCard({
  card,
  nav,
}: {
  card: WeekCard;
  nav: ReturnType<typeof useWeekNavigation>;
}) {
  const { setNodeRef: dropRef, ring: dropRing } = useDayDrop(card, nav.today);
  const selected = card.date === nav.selectedDay;
  return (
    <button
      ref={dropRef}
      type="button"
      onClick={() => nav.activate(card)}
      aria-pressed={selected}
      aria-label={cardLabel(card, selected)}
      className={`flex min-h-14 flex-col items-center justify-center rounded-[14px] py-2 ${CARD_STYLES[card.kind]} ${
        dropRing ||
        (selected ? "ring-2 ring-primary ring-offset-2 ring-offset-page" : "")
      }`}
    >
      <span className="text-[11px] font-medium uppercase opacity-80">
        {weekdayShort(card.date)}
      </span>
      <span className="text-base font-bold tabular-nums">
        {dayNumber(card.date)}
      </span>
      <span className="text-[11px] tabular-nums opacity-80">{card.count}</span>
    </button>
  );
}
