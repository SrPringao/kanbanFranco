"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { capacityLabel, type Board, type DayColumn as DayColumnData } from "@/lib/board";
import { LooseTicket, MirrorTicket, SortableTicket, type TicketPatch } from "./TicketCard";

type Shared = {
  today: string;
  days: DayColumnData[];
  onPatch: (id: string, patch: TicketPatch) => void;
  onRemove: (id: string) => void;
};

export function DayColumn({
  day,
  focus,
  today,
  days,
  onPatch,
  onRemove,
}: Shared & { day: DayColumnData; focus: Board["todayFocus"] }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${day.date}` });
  const canonical = day.isToday
    ? focus.saleHoy.filter((ticket) => ticket.dueOn === day.date)
    : day.tickets;
  const urgentMirrors = day.isToday
    ? focus.saleHoy.filter((ticket) => ticket.dueOn !== day.date)
    : [];
  const later = day.isToday ? focus.puedeEsperar : [];
  const className = ["day", day.isToday ? "is-today" : "", day.isPast ? "is-past" : "", isOver ? "is-over" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <section ref={setNodeRef} className={className}>
      <header className="day-head">
        <p className="day-name">{day.isToday ? "hoy" : day.weekday}</p>
        <p className="day-num">{day.dayNumber}</p>
        {day.isToday ? <p className="day-sub">{day.weekday}</p> : null}
        <p className="day-count">{capacityLabel(day)}</p>
      </header>
      <SortableContext items={canonical.map((ticket) => ticket.id)} strategy={verticalListSortingStrategy}>
        <div className="stack">
          {day.isToday ? <h3 className="group-title">Sale hoy</h3> : null}
          {day.isToday && canonical.length === 0 ? (
            <p className="empty">Nada con fecha de hoy</p>
          ) : null}
          {canonical.map((ticket) => (
            <SortableTicket
              key={ticket.id}
              ticket={ticket}
              today={today}
              days={days}
              onPatch={onPatch}
              onRemove={onRemove}
            />
          ))}
        </div>
      </SortableContext>
      {urgentMirrors.length > 0 ? (
        <div className="stack">
          {urgentMirrors.map((ticket) => (
            <MirrorTicket
              key={`pull-${ticket.id}`}
              ticket={ticket}
              today={today}
              days={days}
              onPatch={onPatch}
              onRemove={onRemove}
            />
          ))}
        </div>
      ) : null}
      {later.length > 0 ? (
        <div className="stack">
          <h3 className="group-title">Puede esperar</h3>
          {later.map((ticket) => (
            <MirrorTicket
              key={`wait-${ticket.id}`}
              ticket={ticket}
              today={today}
              days={days}
              onPatch={onPatch}
              onRemove={onRemove}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function WeekendFocus({
  today,
  focus,
  days,
  onPatch,
  onRemove,
}: Shared & { focus: Board["todayFocus"] }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${today}` });
  return (
    <section ref={setNodeRef} className={isOver ? "day is-today outside is-over" : "day is-today outside"}>
      <header className="day-head">
        <p className="day-name">hoy</p>
        <p className="day-num">{Number(today.slice(8, 10))}</p>
      </header>
      <div className="stack">
        <h3 className="group-title">Sale hoy</h3>
        {focus.saleHoy.length === 0 ? <p className="empty">Nada con fecha de hoy</p> : null}
        {focus.saleHoy.map((ticket) =>
          ticket.dueOn === today ? (
            <LooseTicket
              key={ticket.id}
              ticket={ticket}
              today={today}
              days={days}
              onPatch={onPatch}
              onRemove={onRemove}
            />
          ) : (
            <MirrorTicket
              key={`pull-${ticket.id}`}
              ticket={ticket}
              today={today}
              days={days}
              onPatch={onPatch}
              onRemove={onRemove}
            />
          ),
        )}
        {focus.puedeEsperar.length > 0 ? <h3 className="group-title">Puede esperar</h3> : null}
        {focus.puedeEsperar.map((ticket) => (
          <MirrorTicket
            key={`wait-${ticket.id}`}
            ticket={ticket}
            today={today}
            days={days}
            onPatch={onPatch}
            onRemove={onRemove}
          />
        ))}
      </div>
    </section>
  );
}

export function Tray({
  id,
  title,
  tickets,
  sortable = false,
  today,
  days,
  onPatch,
  onRemove,
}: Shared & {
  id: string;
  title: string;
  tickets: Board["unscheduled"];
  sortable?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const cards = tickets.map((ticket) =>
    sortable ? (
      <SortableTicket
        key={ticket.id}
        ticket={ticket}
        today={today}
        days={days}
        onPatch={onPatch}
        onRemove={onRemove}
      />
    ) : (
      <LooseTicket
        key={ticket.id}
        ticket={ticket}
        today={today}
        days={days}
        onPatch={onPatch}
        onRemove={onRemove}
      />
    ),
  );

  return (
    <section ref={setNodeRef} className={isOver ? "tray is-over" : "tray"}>
      <h2>{title}</h2>
      {sortable ? (
        <SortableContext items={tickets.map((ticket) => ticket.id)} strategy={verticalListSortingStrategy}>
          <div className="tray-row">{cards}</div>
        </SortableContext>
      ) : (
        <div className="tray-row">{cards}</div>
      )}
    </section>
  );
}
