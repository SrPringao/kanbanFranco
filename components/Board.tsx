"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import {
  flattenBoard,
  groupBoard,
  moveTicket,
  summaryLabel,
  type BoardResponse,
  type DayColumn as DayColumnData,
  type TicketDTO,
} from "@/lib/board";
import { monthLong, weekdayName } from "@/lib/dates";
import { DayColumn, Tray, WeekendFocus } from "./DayColumn";
import { QuickAdd } from "./QuickAdd";
import type { TicketPatch } from "./TicketCard";

const collision: CollisionDetection = (args) => {
  if (!args.pointerCoordinates) return closestCorners(args);
  const hits = pointerWithin(args);
  if (hits.length > 0) return hits;
  return rectIntersection(args);
};

function resolveTarget(overId: string, tickets: TicketDTO[]) {
  if (overId === "col:none") return { dueOn: null, index: null as number | null };
  if (overId.startsWith("col:")) {
    const rest = overId.slice(4);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rest)) return null;
    return { dueOn: rest, index: null as number | null };
  }
  const id = overId.startsWith("pull:") ? overId.slice(5) : overId;
  const ticket = tickets.find((item) => item.id === id);
  if (!ticket) return null;
  const siblings = tickets
    .filter((item) => item.dueOn === ticket.dueOn)
    .sort((left, right) => left.sortOrder - right.sortOrder);
  return {
    dueOn: ticket.dueOn,
    index: siblings.findIndex((item) => item.id === ticket.id),
  };
}

function Week({
  title,
  week,
  focus,
  today,
  days,
  next = false,
  onPatch,
  onRemove,
}: {
  title: string;
  week: BoardResponse["thisWeek"];
  focus: BoardResponse["todayFocus"];
  today: string;
  days: DayColumnData[];
  next?: boolean;
  onPatch: (id: string, patch: TicketPatch) => void;
  onRemove: (id: string) => void;
}) {
  const columns = week.days.map((day) => (day.isToday ? "1.45fr" : "minmax(0, 1fr)")).join(" ");
  return (
    <section className={next ? "week-block is-next" : "week-block"}>
      <div className="week-head">
        <h2>{title}</h2>
        <p>{week.label}</p>
      </div>
      <div className="week" style={{ "--cols": columns } as CSSProperties}>
        {week.days.map((day) => (
          <DayColumn
            key={day.date}
            day={day}
            focus={focus}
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

export function Board() {
  const router = useRouter();
  const [data, setData] = useState<BoardResponse | null>(null);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const response = await fetch("/api/board");
    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      setError("No se pudo cargar la semana");
      return;
    }
    setData((await response.json()) as BoardResponse);
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const response = await fetch("/api/board");
      if (cancelled) return;
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      if (!response.ok) {
        setError("No se pudo cargar la semana");
        return;
      }
      setData((await response.json()) as BoardResponse);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function patchTicket(id: string, patch: TicketPatch) {
    const response = await fetch(`/api/tickets/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "No se pudo guardar");
      return;
    }
    setError("");
    await reload();
  }

  async function removeTicket(id: string) {
    const response = await fetch(`/api/tickets/${id}`, { method: "DELETE" });
    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      setError("No se pudo quitar");
      return;
    }
    setError("");
    await reload();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    if (!data || !event.over) return;
    const activeKey = String(event.active.id);
    const ticketId = activeKey.startsWith("pull:") ? activeKey.slice(5) : activeKey;
    const flat = flattenBoard(data);
    const target = resolveTarget(String(event.over.id), flat);
    if (!target) return;
    const moved = moveTicket(flat, ticketId, target.dueOn, target.index);
    if (!moved || moved.groups.length === 0) return;
    setData({ ...data, ...groupBoard(moved.tickets, data.today) });
    void fetch("/api/board/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ groups: moved.groups }),
    }).then(async (response) => {
      if (!response.ok) {
        setError("No se pudo mover");
        await reload();
      }
    });
  }

  if (!data) {
    return (
      <main className="desk">
        <p className="summary">Cargando la semana</p>
      </main>
    );
  }

  const days = [...data.thisWeek.days, ...data.nextWeek.days];
  const todayInGrid = data.thisWeek.days.some((day) => day.isToday);
  const otherVisible = data.other.filter((ticket) => !( !todayInGrid && ticket.dueOn === data.today));
  const flat = flattenBoard(data);
  const activeTicket = activeId
    ? flat.find((ticket) => ticket.id === (activeId.startsWith("pull:") ? activeId.slice(5) : activeId))
    : null;

  return (
    <main className="desk">
      <header className="top">
        <div>
          <h1>
            <span className="weekday">{weekdayName(data.today)}</span>{" "}
            <span className="daynum">{Number(data.today.slice(8, 10))}</span>
          </h1>
          <p className="month">{monthLong(data.today)}</p>
          <p className="summary">{summaryLabel(data)}</p>
        </div>
        <button type="button" className="text-button" onClick={() => void logout()}>
          Salir
        </button>
      </header>
      {error ? <p className="alert">{error}</p> : null}
      <QuickAdd
        today={data.today}
        companies={data.companies}
        onCreated={() => void reload()}
        onError={setError}
      />
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={onDragEnd}
      >
        {data.unscheduled.length > 0 || activeId ? (
          <Tray
            id="col:none"
            title="Por acomodar"
            tickets={data.unscheduled}
            sortable
            today={data.today}
            days={days}
            onPatch={(id, patch) => void patchTicket(id, patch)}
            onRemove={(id) => void removeTicket(id)}
          />
        ) : null}
        {data.overdue.length > 0 ? (
          <Tray
            id="col:overdue"
            title="Se pasó"
            tickets={data.overdue}
            today={data.today}
            days={days}
            onPatch={(id, patch) => void patchTicket(id, patch)}
            onRemove={(id) => void removeTicket(id)}
          />
        ) : null}
        {!todayInGrid ? (
          <WeekendFocus
            today={data.today}
            focus={data.todayFocus}
            days={days}
            onPatch={(id, patch) => void patchTicket(id, patch)}
            onRemove={(id) => void removeTicket(id)}
          />
        ) : null}
        <Week
          title="Esta semana"
          week={data.thisWeek}
          focus={data.todayFocus}
          today={data.today}
          days={days}
          onPatch={(id, patch) => void patchTicket(id, patch)}
          onRemove={(id) => void removeTicket(id)}
        />
        <Week
          title="Siguiente semana"
          week={data.nextWeek}
          focus={data.todayFocus}
          today={data.today}
          days={days}
          next
          onPatch={(id, patch) => void patchTicket(id, patch)}
          onRemove={(id) => void removeTicket(id)}
        />
        {otherVisible.length > 0 ? (
          <Tray
            id="col:other"
            title="Otras fechas"
            tickets={otherVisible}
            today={data.today}
            days={days}
            onPatch={(id, patch) => void patchTicket(id, patch)}
            onRemove={(id) => void removeTicket(id)}
          />
        ) : null}
        <DragOverlay>
          {activeTicket ? (
            <article className="card overlay" style={{ borderLeftColor: activeTicket.color }}>
              <p className="who" style={{ color: activeTicket.color }}>
                {activeTicket.projectName ?? activeTicket.companyName}
              </p>
              <p className="overlay-title">{activeTicket.title}</p>
            </article>
          ) : null}
        </DragOverlay>
      </DndContext>
    </main>
  );
}
