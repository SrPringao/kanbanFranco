"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { capitalize, dayNumber, mondayOf, relativeDay, weekdayName } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { daySection } from "@/lib/views";
import { useBoard } from "./BoardContext";
import { TaskRow } from "./TaskRow";

/** Id del área de la lista; recibe tareas arrastradas desde el backlog. */
export const DAY_LIST_ID = "day-list";

function SortableRow({
  task,
  position,
  done,
  onToggle,
  todayContext,
}: {
  task: Task;
  position: number;
  done: boolean;
  onToggle: () => void;
  todayContext: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  return (
    <TaskRow
      task={task}
      position={position}
      done={done}
      onToggle={onToggle}
      dragRef={setNodeRef}
      dragProps={{ ...attributes, ...listeners }}
      dragStyle={{ transform: CSS.Transform.toString(transform), transition }}
      dragging={isDragging}
      todayContext={todayContext}
    />
  );
}

/**
 * Lista del día elegido (por defecto hoy), ordenada por prioridad. El DndContext lo pone
 * PlanBoard para poder recibir tareas del backlog.
 */
export function TodayList({ dropActive = false }: { dropActive?: boolean }) {
  const { visibleTasks, today, setDone, filter, selectedDay, selectDay } = useBoard();
  const params = useSearchParams();
  const isToday = selectedDay === today;
  const { pending, done } = daySection(visibleTasks, selectedDay, today);
  const { setNodeRef } = useDroppable({ id: DAY_LIST_ID });
  // Tareas recién completadas: se tachan en su lugar y bajan al final después.
  const [settling, setSettling] = useState<Set<string>>(new Set());

  function complete(task: Task) {
    setSettling((s) => new Set(s).add(task.id));
    window.setTimeout(() => {
      setDone(task.id, true);
      setSettling((s) => {
        const next = new Set(s);
        next.delete(task.id);
        return next;
      });
    }, 350);
  }

  const empty = pending.length === 0 && done.length === 0;
  const detailQuery = new URLSearchParams();
  for (const key of ["p", "g"]) {
    const value = params.get(key);
    if (value) detailQuery.set(key, value);
  }
  detailQuery.set("w", mondayOf(selectedDay));
  detailQuery.set("d", selectedDay);
  const smallButton =
    "inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-medium text-ink-2 hover:text-ink";

  return (
    <section
      ref={setNodeRef}
      aria-labelledby="hoy-title"
      className={`card min-w-0 max-w-full rounded-3xl p-2 transition-shadow ${dropActive ? "ring-2 ring-primary" : ""}`}
      style={{ flex: "999 1 560px" }}
    >
      {isToday ? (
        <header className="flex items-baseline justify-between px-4 pb-1 pt-3">
          <h2 id="hoy-title" className="text-lg font-semibold">
            Hoy
          </h2>
          <span className="hidden text-[13px] text-ink-3 sm:inline">ordenado por prioridad</span>
        </header>
      ) : (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-1 pt-2">
          <h2 id="hoy-title" className="text-lg font-semibold">
            {capitalize(weekdayName(selectedDay))} {dayNumber(selectedDay)}
            <span className="ml-2 text-[13px] font-normal text-ink-3">{relativeDay(today, selectedDay)}</span>
          </h2>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={() => selectDay(null)} className={smallButton}>
              Volver a hoy
            </button>
            <Link href={`/semana?${detailQuery.toString()}`} className={smallButton}>
              Abrir
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        </header>
      )}
      {empty ? (
        <p
          className={`mx-2 my-2 rounded-2xl px-4 py-8 text-center text-[15px] text-ink-3 ${
            dropActive ? "bg-surface-hover" : ""
          }`}
        >
          {dropActive
            ? "Suéltala aquí"
            : isToday
              ? filter.kind === "all"
                ? "Nada para hoy. Arrastra aquí del backlog lo que vas a hacer."
                : "Nada de este proyecto para hoy."
              : filter.kind === "all"
                ? "Nada para este día."
                : "Nada de este proyecto para este día."}
        </p>
      ) : (
        <ul className="flex flex-col">
          <SortableContext items={pending.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            {pending.map((task, index) => (
              <SortableRow
                key={task.id}
                task={task}
                position={index + 1}
                done={settling.has(task.id)}
                onToggle={() => (settling.has(task.id) ? undefined : complete(task))}
                todayContext={isToday}
              />
            ))}
          </SortableContext>
          {done.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              position={0}
              done
              onToggle={() => setDone(task.id, false)}
              todayContext={isToday}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
