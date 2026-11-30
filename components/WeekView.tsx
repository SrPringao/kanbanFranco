"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { addDays, capitalize, dayNumber, formatRange, isoWeekNumber, mondayOf, weekdayName, workWeek } from "@/lib/dates";
import { projectStyle } from "@/lib/projects";
import type { Board, Task } from "@/lib/types";
import { byRank } from "@/lib/views";
import { BoardProvider, useBoard } from "./BoardContext";
import { FilterBar } from "./FilterBar";
import { AppShell } from "./AppShell";
import { AvatarMenu } from "./Header";
import { TaskDrawer } from "./TaskDrawer";
import { ChecklistBadge } from "./Checklist";
import { CompleteButton, dueLabel } from "./TaskRow";
import { ThemeToggle } from "./ThemeToggle";

const NO_DAY = "sin-dia";

export function WeekView({ board, weekStart }: { board: Board; weekStart: string }) {
  return (
    <BoardProvider board={board}>
      <WeekBody weekStart={weekStart} />
      <TaskDrawer />
    </BoardProvider>
  );
}

function CompactRow({ task, overlay = false }: { task: Task; overlay?: boolean }) {
  const { projectsById, today, setDone, openTask } = useBoard();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled: overlay });
  const project = projectsById.get(task.projectId);
  const done = task.status === "done";
  const due = task.scheduledFor ? null : dueLabel(task, today);

  return (
    <li
      ref={overlay ? undefined : setNodeRef}
      {...(overlay ? {} : attributes)}
      {...(overlay ? {} : listeners)}
      style={projectStyle(project)}
      className={`touch-drag relative flex touch-pan-y items-start gap-2.5 rounded-[14px] bg-surface p-2.5 ${
        isDragging ? "opacity-40" : ""
      } ${overlay ? "shadow-float ring-1 ring-line" : "hover:bg-surface-hover"}`}
    >
      <CompleteButton task={task} done={done} onToggle={() => setDone(task.id, !done)} size={22} />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => openTask(task.id)}
          className={`block text-left text-[14px] font-medium leading-snug after:absolute after:inset-0 after:rounded-[14px] after:content-[''] ${
            done ? "text-ink-done line-through" : ""
          }`}
        >
          {task.title}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-3">
          {project ? <span className="pill !h-5 !text-[11px]">{project.name}</span> : null}
          <ChecklistBadge items={task.checklist} />
          {task.isFixed ? <span>Acordado</span> : null}
          {due && !done ? <span className="font-medium text-warn">{due.text}</span> : null}
        </div>
      </div>
    </li>
  );
}

function Column({
  id,
  title,
  subtitle,
  tasks,
  isToday,
  highlighted,
}: {
  id: string;
  title: string;
  subtitle?: string;
  tasks: Task[];
  isToday: boolean;
  highlighted: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const pending = tasks.filter((t) => t.status !== "done").length;

  return (
    <section
      id={`col-${id}`}
      ref={setNodeRef}
      aria-label={title}
      className={`flex min-h-40 flex-col rounded-[20px] p-2 transition-colors ${
        isOver ? "bg-surface-hover ring-2 ring-primary" : isToday ? "bg-surface-2 ring-2 ring-primary" : "bg-surface-2"
      } ${highlighted && !isToday ? "ring-2 ring-line-dashed" : ""}`}
    >
      <header className="flex items-baseline justify-between px-2 pb-2 pt-1">
        <h2 className="text-[15px] font-semibold">
          {title}
          {subtitle ? <span className="ml-1.5 font-normal text-ink-3">{subtitle}</span> : null}
        </h2>
        <span className="text-[12px] tabular-nums text-ink-3">{pending}</span>
      </header>
      <ul className="flex flex-col gap-1.5">
        {tasks.map((task) => (
          <CompactRow key={task.id} task={task} />
        ))}
      </ul>
      {tasks.length === 0 ? <p className="px-2 py-4 text-center text-[13px] text-ink-3">Libre</p> : null}
    </section>
  );
}

function WeekBody({ weekStart }: { weekStart: string }) {
  const { visibleTasks, today, moveToDay } = useBoard();
  const params = useSearchParams();
  const focusDay = params.get("d");
  const [dragging, setDragging] = useState<Task | null>(null);
  // id estable para que el servidor y el cliente generen los mismos atributos de dnd-kit.
  const dndId = useId();
  const days = workWeek(weekStart);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  );

  useEffect(() => {
    if (focusDay) document.getElementById(`col-${focusDay}`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [focusDay]);

  const forDay = (day: string) =>
    visibleTasks.filter((t) => (t.status === "todo" || t.status === "done") && t.scheduledFor === day).sort(
      (a, b) => Number(a.status === "done") - Number(b.status === "done") || byRank(a, b),
    );
  const unscheduled = visibleTasks
    .filter((t) => t.status === "todo" && !t.scheduledFor)
    .sort((a, b) => (a.dueBefore ?? "9999").localeCompare(b.dueBefore ?? "9999") || byRank(a, b));

  function onDragStart(event: DragStartEvent) {
    setDragging(visibleTasks.find((t) => t.id === event.active.id) ?? null);
  }

  function onDragEnd(event: DragEndEvent) {
    setDragging(null);
    const task = visibleTasks.find((t) => t.id === event.active.id);
    if (!task || !event.over) return;
    const target = String(event.over.id);
    moveToDay(task, target === NO_DAY ? null : target);
  }

  const query = (monday: string) => {
    const q = new URLSearchParams();
    for (const key of ["p", "g"]) {
      const value = params.get(key);
      if (value) q.set(key, value);
    }
    q.set("w", monday);
    return `/semana?${q.toString()}`;
  };
  const homeQuery = (() => {
    const q = new URLSearchParams();
    for (const key of ["p", "g"]) {
      const value = params.get(key);
      if (value) q.set(key, value);
    }
    const s = q.toString();
    return s ? `/?${s}` : "/";
  })();

  const navButton = "grid size-11 place-items-center rounded-full border border-line bg-surface text-ink-2 hover:text-ink";

  return (
    <AppShell className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 pb-16 pt-6 sm:gap-6 sm:px-6 sm:pt-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href={homeQuery} aria-label="Volver a hoy" className={navButton}>
            <ArrowLeft size={18} aria-hidden />
          </Link>
          <div>
            <p className="text-sm text-ink-3">Semana {isoWeekNumber(weekStart)}</p>
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">
              {formatRange(weekStart, addDays(weekStart, 4))}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={query(addDays(weekStart, -7))} aria-label="Semana anterior" className={navButton}>
            <ChevronLeft size={18} aria-hidden />
          </Link>
          {weekStart !== mondayOf(today) ? (
            <Link
              href={query(mondayOf(today))}
              className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink-2 hover:text-ink"
            >
              Esta semana
            </Link>
          ) : null}
          <Link href={query(addDays(weekStart, 7))} aria-label="Semana siguiente" className={navButton}>
            <ChevronRight size={18} aria-hidden />
          </Link>
          <span className="hidden sm:block">
            <ThemeToggle />
          </span>
          <AvatarMenu />
        </div>
      </header>

      <FilterBar />

      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {days.map((day) => (
            <Column
              key={day}
              id={day}
              title={capitalize(weekdayName(day))}
              subtitle={String(dayNumber(day))}
              tasks={forDay(day)}
              isToday={day === today}
              highlighted={day === focusDay}
            />
          ))}
          <Column id={NO_DAY} title="Sin día" tasks={unscheduled} isToday={false} highlighted={false} />
        </div>
        <DragOverlay>{dragging ? <ul><CompactRow task={dragging} overlay /></ul> : null}</DragOverlay>
      </DndContext>
    </AppShell>
  );
}
