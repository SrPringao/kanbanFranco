"use client";

import {
  type DraggableAttributes,
  type DraggableSyntheticListeners,
  useDraggable,
} from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, type CSSProperties, type PointerEvent } from "react";
import type { DayColumn, TicketDTO } from "@/lib/board";
import { weekdayName } from "@/lib/dates";

export type TicketPatch = {
  title?: string;
  note?: string | null;
  company?: string;
  project?: string | null;
  dueOn?: string | null;
  dueKind?: "on" | "before";
  firmness?: "fixed" | "movable";
  status?: "done";
};

type DayOption = Pick<DayColumn, "date" | "weekday" | "dayNumber" | "isToday">;

type BodyProps = {
  ticket: TicketDTO;
  today: string;
  days: DayOption[];
  mirror?: boolean;
  setRef?: (node: HTMLElement | null) => void;
  style?: CSSProperties;
  attributes?: DraggableAttributes;
  listeners?: DraggableSyntheticListeners;
  onPatch: (id: string, patch: TicketPatch) => void;
  onRemove: (id: string) => void;
};

function placeValue(ticket: TicketDTO) {
  return ticket.projectId ?? "qualytech";
}

function placePatch(value: string): Pick<TicketPatch, "company" | "project"> {
  if (value === "qualytech") return { company: "qualytech", project: null };
  return { company: "cuantiva", project: value };
}

function stopDrag(event: PointerEvent) {
  event.stopPropagation();
}

export function TicketBody({
  ticket,
  today,
  days,
  mirror = false,
  setRef,
  style,
  attributes,
  listeners,
  onPatch,
  onRemove,
}: BodyProps) {
  const [title, setTitle] = useState(ticket.title);
  const [note, setNote] = useState(ticket.note ?? "");
  const [editingNote, setEditingNote] = useState(Boolean(ticket.note));
  const late = Boolean(ticket.dueOn && ticket.dueOn < today);
  const bits: string[] = [];
  if (ticket.dueKind === "before") bits.push("antes de");
  if (mirror && ticket.dueOn) bits.push(`sigue el ${weekdayName(ticket.dueOn)}`);
  if (late) bits.push("vencido");
  const known = new Set(days.map((day) => day.date));

  return (
    <article
      ref={setRef}
      className={["card", late ? "is-late" : "", mirror ? "is-mirror" : ""].filter(Boolean).join(" ")}
      style={{ ...style, borderLeftColor: ticket.color }}
      {...attributes}
      {...listeners}
    >
      <p className="who" style={{ color: ticket.color }}>
        {ticket.projectName ?? ticket.companyName}
      </p>
      <input
        className="title-input"
        aria-label="Título"
        value={title}
        onPointerDown={stopDrag}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => {
          const next = title.trim();
          if (!next || next === ticket.title) {
            setTitle(ticket.title);
            return;
          }
          onPatch(ticket.id, { title: next });
        }}
      />
      {bits.length > 0 ? <p className={late ? "meta is-late" : "meta"}>{bits.join(", ")}</p> : null}
      {ticket.sourceLabel ? <p className="meta">{ticket.sourceLabel}</p> : null}
      <div onPointerDown={stopDrag}>
        {editingNote ? (
          <input
            className="note-input"
            aria-label="Nota"
            value={note}
            placeholder="Nota"
            onChange={(event) => setNote(event.target.value)}
            onBlur={() => {
              const next = note.trim();
              if (next === (ticket.note ?? "")) {
                if (!next) setEditingNote(false);
                return;
              }
              onPatch(ticket.id, { note: next || null });
            }}
          />
        ) : (
          <button type="button" className="quiet" onClick={() => setEditingNote(true)}>
            Nota
          </button>
        )}
        <div className="actions">
          <select
            aria-label="Empresa o proyecto"
            value={placeValue(ticket)}
            onChange={(event) => onPatch(ticket.id, placePatch(event.target.value))}
          >
            <option value="qualytech">Qualytech</option>
            <option value="ruralia">Ruralia</option>
            <option value="cuantiva">Cuantiva</option>
            <option value="beatriz">Beatriz</option>
          </select>
          <button
            type="button"
            className={ticket.firmness === "fixed" ? "seg is-on" : "seg"}
            onClick={() => onPatch(ticket.id, { firmness: "fixed" })}
          >
            Pactado
          </button>
          <button
            type="button"
            className={ticket.firmness === "movable" ? "seg is-on" : "seg"}
            onClick={() => onPatch(ticket.id, { firmness: "movable" })}
          >
            Movible
          </button>
          {ticket.dueOn ? (
            <>
              <button
                type="button"
                className={ticket.dueKind === "on" ? "seg is-on" : "seg"}
                onClick={() => onPatch(ticket.id, { dueKind: "on" })}
              >
                Ese día
              </button>
              <button
                type="button"
                className={ticket.dueKind === "before" ? "seg is-on" : "seg"}
                onClick={() => onPatch(ticket.id, { dueKind: "before" })}
              >
                Antes de
              </button>
            </>
          ) : null}
          <select
            aria-label="Mover a otro día"
            value={ticket.dueOn ?? ""}
            onChange={(event) => onPatch(ticket.id, { dueOn: event.target.value || null })}
          >
            <option value="">Sin día</option>
            {!known.has(today) ? <option value={today}>Hoy</option> : null}
            {ticket.dueOn && ticket.dueOn !== today && !known.has(ticket.dueOn) ? (
              <option value={ticket.dueOn}>{ticket.dueOn}</option>
            ) : null}
            {days.map((day) => (
              <option key={day.date} value={day.date}>
                {day.isToday ? "Hoy" : `${day.weekday} ${day.dayNumber}`}
              </option>
            ))}
          </select>
          {mirror ? (
            <button type="button" className="quiet" onClick={() => onPatch(ticket.id, { dueOn: today })}>
              Lo hago hoy
            </button>
          ) : null}
          <button type="button" className="quiet" onClick={() => onPatch(ticket.id, { status: "done" })}>
            Listo
          </button>
          <button type="button" className="quiet danger" onClick={() => onRemove(ticket.id)}>
            Quitar
          </button>
        </div>
      </div>
    </article>
  );
}

type CardProps = Omit<BodyProps, "setRef" | "style" | "attributes" | "listeners">;

export function SortableTicket(props: CardProps) {
  const { setNodeRef, transform, transition, attributes, listeners, isDragging } = useSortable({
    id: props.ticket.id,
  });
  return (
    <TicketBody
      {...props}
      setRef={setNodeRef}
      attributes={attributes}
      listeners={listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
    />
  );
}

export function MirrorTicket(props: CardProps) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `pull:${props.ticket.id}`,
  });
  return (
    <TicketBody
      {...props}
      mirror
      setRef={setNodeRef}
      attributes={attributes}
      listeners={listeners}
      style={{ opacity: isDragging ? 0.4 : 1 }}
    />
  );
}

export function LooseTicket(props: CardProps) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: props.ticket.id,
  });
  return (
    <TicketBody
      {...props}
      setRef={setNodeRef}
      attributes={attributes}
      listeners={listeners}
      style={{ opacity: isDragging ? 0.4 : 1 }}
    />
  );
}
