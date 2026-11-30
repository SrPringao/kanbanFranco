"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ArrowLeft, GripVertical } from "lucide-react";
import { capitalize, dayNumber, diffDays, remainingLabel, weekdayShort } from "@/lib/dates";
import { projectStyle } from "@/lib/projects";
import type { Task } from "@/lib/types";
import { backlogGroups } from "@/lib/views";
import { useBoard } from "./BoardContext";
import { ChecklistBadge } from "./Checklist";

/** Prefijo de id para que el arrastre distinga tareas del backlog. */
export const BACKLOG_PREFIX = "backlog:";
/** Id del área del backlog; recibe tareas arrastradas desde la lista del día. */
export const BACKLOG_ID = "backlog-list";

function DueBlock({ due }: { due: string | null }) {
  return (
    <div className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-surface-2 text-center leading-none">
      {due ? (
        <span>
          <span className="block text-[11px] font-semibold uppercase text-ink-3">{weekdayShort(due)}</span>
          <span className="mt-1 block text-base font-bold tabular-nums">{dayNumber(due)}</span>
        </span>
      ) : (
        <span className="text-[11px] font-semibold text-ink-3">—</span>
      )}
    </div>
  );
}

export function BacklogItemPreview({ task }: { task: Task }) {
  const { projectsById, today } = useBoard();
  const project = projectsById.get(task.projectId);
  return (
    <div
      className="flex w-72 items-center gap-3 rounded-2xl bg-surface p-2 shadow-float ring-1 ring-line"
      style={projectStyle(project)}
    >
      <DueBlock due={task.dueBefore} />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium">{task.title}</p>
        <p className="text-[12px] text-ink-3">
          {project?.name}
          {task.dueBefore ? ` · ${remainingLabel(today, task.dueBefore).toLowerCase()}` : ""}
        </p>
      </div>
    </div>
  );
}

function BacklogItem({ task }: { task: Task }) {
  const { projectsById, today, openTask, planTask, selectedDay } = useBoard();
  const project = projectsById.get(task.projectId);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `${BACKLOG_PREFIX}${task.id}` });
  const due = task.dueBefore;
  const urgent = due !== null && diffDays(today, due) <= 2;
  const target = selectedDay === today ? "Hoy" : capitalize(weekdayShort(selectedDay));

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={projectStyle(project)}
      className={`touch-drag group relative flex touch-pan-y items-center gap-3 rounded-2xl p-2 hover:bg-surface-hover ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <GripVertical
        size={14}
        className="absolute left-0 top-1/2 hidden -translate-x-1 -translate-y-1/2 text-ink-3 opacity-0 group-hover:opacity-100 sm:block"
        aria-hidden
      />
      <DueBlock due={due} />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => openTask(task.id)}
          className="block max-w-full truncate text-left text-[15px] font-medium after:absolute after:inset-0 after:rounded-2xl after:content-['']"
        >
          {task.title}
        </button>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-ink-3">
          <span className="dot !size-2" aria-hidden />
          {project?.name}
          {task.checklist.length ? (
            <>
              <span aria-hidden>·</span>
              <ChecklistBadge items={task.checklist} />
            </>
          ) : null}
          {task.isFixed ? (
            <>
              <span aria-hidden>·</span>
              <span>Acordado</span>
            </>
          ) : null}
          {due ? (
            <span className={`basis-full ${urgent ? "font-medium text-warn" : "text-ink-2"}`}>
              {remainingLabel(today, due)}
            </span>
          ) : null}
        </p>
      </div>
      <button
        type="button"
        onClick={() => planTask(task.id, selectedDay)}
        aria-label={`Trabajar «${task.title}» ${selectedDay === today ? "hoy" : `el ${weekdayShort(selectedDay)}`}`}
        className="relative z-10 inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-ink-2 hover:text-ink"
      >
        <ArrowLeft size={14} className="hidden sm:block" aria-hidden />
        {target}
      </button>
    </li>
  );
}

export function Backlog({ dropActive = false }: { dropActive?: boolean }) {
  const { visibleTasks, today } = useBoard();
  const groups = backlogGroups(visibleTasks, today);
  const { setNodeRef } = useDroppable({ id: BACKLOG_ID });

  return (
    <section
      ref={setNodeRef}
      aria-labelledby="backlog-title"
      className={`card rounded-3xl p-5 transition-shadow ${dropActive ? "ring-2 ring-primary" : ""}`}
    >
      <header>
        <h2 id="backlog-title" className="text-base font-semibold">
          Backlog
        </h2>
        <p className="mt-0.5 text-[12px] text-ink-3">
          {dropActive
            ? "Suéltala aquí para quitarle el día."
            : "Lo que tienes pendiente, por fecha. Arrastra a Hoy lo que vas a hacer."}
        </p>
      </header>
      {groups.length === 0 ? (
        <p className="mt-3 text-sm text-ink-3">
          Vacío. Anota arriba qué hay que hacer y para cuándo; aquí se acomoda por fecha.
        </p>
      ) : (
        groups.map((group) => (
          <div key={group.key} className="mt-4">
            <h3 className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              {group.label}
              <span className="tabular-nums">{group.tasks.length}</span>
            </h3>
            <ul className="-mx-2 flex flex-col gap-1">
              {group.tasks.map((task) => (
                <BacklogItem key={task.id} task={task} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
