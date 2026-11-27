"use client";

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { createContext, use, useId, useState, type ReactNode } from "react";
import type { Task } from "@/lib/types";
import { daySection } from "@/lib/views";
import { BACKLOG_ID, BACKLOG_PREFIX, BacklogItemPreview } from "./Backlog";
import { useBoard } from "./BoardContext";
import { DAY_LIST_ID } from "./TodayList";

/** Prefijo de las tarjetas de día ("Tu semana"): soltar ahí asigna ese día de trabajo. */
export const DAY_CARD_PREFIX = "day:";

type DragState = {
  /** Tarea que se está arrastrando, venga del backlog o de la lista. */
  activeTask: Task | null;
  fromBacklog: boolean;
  /** Id del destino bajo el puntero. */
  overId: string | null;
};

const DragContext = createContext<DragState>({ activeTask: null, fromBacklog: false, overId: null });

export function useDrag() {
  return use(DragContext);
}

/**
 * Solo cuenta como destino lo que está bajo el puntero: la lista del día, el backlog o
 * una tarjeta de día. Dentro de la lista se usa la fila más cercana para ordenar.
 */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (!hits.some((hit) => hit.id === DAY_LIST_ID)) return hits;
  // Solo las filas de la lista (son "sortable"); nunca el backlog ni la lista misma.
  const rows = args.droppableContainers.filter((container) => Boolean(container.data.current?.sortable));
  const nearest = closestCenter({ ...args, droppableContainers: rows });
  return nearest.length ? nearest : hits;
};

/** Arrastre compartido por toda la página: lista del día, backlog y tarjetas de la semana. */
export function DragLayer({ children }: { children: ReactNode }) {
  const { visibleTasks, today, selectedDay, reorder, planTask, moveToDay } = useBoard();
  const dndId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const dayIds = daySection(visibleTasks, selectedDay, today).pending.map((t) => t.id);
  const fromBacklog = activeId?.startsWith(BACKLOG_PREFIX) ?? false;
  const taskId = activeId ? (fromBacklog ? activeId.slice(BACKLOG_PREFIX.length) : activeId) : null;
  const activeTask = taskId ? (visibleTasks.find((t) => t.id === taskId) ?? null) : null;

  function reset() {
    setActiveId(null);
    setOverId(null);
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragOver(event: DragOverEvent) {
    setOverId(event.over ? String(event.over.id) : null);
  }

  function onDragEnd(event: DragEndEvent) {
    reset();
    const over = event.over ? String(event.over.id) : null;
    if (!over || !activeTask) return;
    const id = activeTask.id;

    // A una tarjeta de día: ese día de trabajo (nunca a un día pasado).
    if (over.startsWith(DAY_CARD_PREFIX)) {
      const day = over.slice(DAY_CARD_PREFIX.length);
      if (day < today || day === activeTask.scheduledFor) return;
      if (fromBacklog) planTask(id, day);
      else moveToDay(activeTask, day);
      return;
    }

    // Del backlog a la lista: en la posición donde se suelta.
    if (fromBacklog) {
      if (over !== DAY_LIST_ID && !dayIds.includes(over)) return;
      const ordered = dayIds.filter((x) => x !== id);
      const index = over === DAY_LIST_ID ? ordered.length : ordered.indexOf(over);
      ordered.splice(index, 0, id);
      planTask(id, selectedDay, ordered);
      return;
    }

    // De la lista al backlog: se le quita el día de trabajo.
    if (over === BACKLOG_ID) {
      if (activeTask.scheduledFor) moveToDay(activeTask, null);
      return;
    }

    // Reordenar dentro de la lista.
    if (id !== over && dayIds.includes(id) && dayIds.includes(over)) {
      reorder(arrayMove(dayIds, dayIds.indexOf(id), dayIds.indexOf(over)));
    }
  }

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={reset}
    >
      <DragContext value={{ activeTask, fromBacklog, overId }}>{children}</DragContext>
      {/* Vista previa que sigue al puntero, venga del backlog o de la lista. */}
      <DragOverlay dropAnimation={null}>{activeTask ? <BacklogItemPreview task={activeTask} /> : null}</DragOverlay>
    </DndContext>
  );
}
