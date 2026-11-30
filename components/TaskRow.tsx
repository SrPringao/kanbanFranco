"use client";

import { ArrowRight, Check, Clock, Lock, Undo2 } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { carriedLabel, diffDays, remainingLabel, shortDay } from "@/lib/dates";
import { projectStyle } from "@/lib/projects";
import type { Task } from "@/lib/types";
import { useBoard } from "./BoardContext";
import { ChecklistBadge } from "./Checklist";

/** Días que quedan para la fecha límite; urgente con 2 días o menos. */
export function dueLabel(task: Task, today: string) {
  if (!task.dueBefore) return null;
  const diff = diffDays(today, task.dueBefore);
  const text = remainingLabel(today, task.dueBefore);
  return {
    text: diff > 1 ? `${text} · ${shortDay(task.dueBefore)}` : text,
    urgent: diff <= 2,
    overdue: diff < 0,
  };
}

export function CompleteButton({
  task,
  done,
  onToggle,
  size = 26,
}: {
  task: Task;
  done: boolean;
  onToggle: () => void;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={done ? `Marcar «${task.title}» como pendiente` : `Completar «${task.title}»`}
      aria-pressed={done}
      className="relative z-10 grid shrink-0 place-items-center rounded-full border-2 border-pc transition-colors duration-150 data-[done=true]:bg-pc"
      data-done={done}
      style={{ width: size, height: size }}
    >
      {done ? <Check size={size * 0.58} strokeWidth={3} className="text-check-ink" aria-hidden /> : null}
    </button>
  );
}

function TomorrowButton({ task, className = "inline-flex" }: { task: Task; className?: string }) {
  const { moveTomorrow } = useBoard();
  return (
    <button
      type="button"
      onClick={() => moveTomorrow(task)}
      className={`relative z-10 h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-ink-2 hover:text-ink ${className}`}
    >
      Mañana
      <ArrowRight size={14} aria-hidden />
    </button>
  );
}

/** Quita el día de trabajo: la tarea vuelve al backlog. */
function BacklogButton({ task, className = "inline-flex" }: { task: Task; className?: string }) {
  const { moveToDay } = useBoard();
  return (
    <button
      type="button"
      onClick={() => moveToDay(task, null)}
      aria-label={`Regresar «${task.title}» al backlog`}
      title="Regresar al backlog"
      className={`relative z-10 h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-ink-2 hover:text-ink sm:w-9 sm:px-0 ${className}`}
    >
      <Undo2 size={15} aria-hidden />
      <span className="sm:hidden">Backlog</span>
    </button>
  );
}

type RowProps = {
  task: Task;
  position?: number;
  /** Se ve hecha (incluye la animación previa a bajarla). */
  done: boolean;
  onToggle: () => void;
  dragProps?: HTMLAttributes<HTMLDivElement>;
  dragStyle?: CSSProperties;
  dragRef?: (node: HTMLElement | null) => void;
  dragging?: boolean;
  /** Fuera de "Hoy" no aplica "Mañana" ni la etiqueta de atrasado. */
  todayContext?: boolean;
};

export function TaskRow({
  task,
  position,
  done,
  onToggle,
  dragProps,
  dragStyle,
  dragRef,
  dragging,
  todayContext = true,
}: RowProps) {
  const { projectsById, today, openTask } = useBoard();
  const project = projectsById.get(task.projectId);
  const due = dueLabel(task, today);
  const carried = todayContext && !done && task.scheduledFor ? carriedLabel(today, task.scheduledFor) : null;
  const canMove = todayContext && !done;
  // Solo lo que tiene día de trabajo puede regresar al backlog.
  const canUnschedule = !done && task.scheduledFor !== null;
  const swipe = useSwipe(canMove || canUnschedule, canMove && canUnschedule ? -216 : -112);

  // Al soltar un arrastre el navegador dispara un clic: no debe abrir el panel.
  const justDragged = useRef(false);
  useEffect(() => {
    if (dragging) {
      justDragged.current = true;
      return;
    }
    const id = window.setTimeout(() => (justDragged.current = false), 150);
    return () => window.clearTimeout(id);
  }, [dragging]);

  function onClickCapture(event: MouseEvent) {
    if (justDragged.current || swipe.consumeClick()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return (
    <li
      ref={dragRef}
      style={{ ...projectStyle(project), ...dragStyle }}
      className={`relative overflow-hidden rounded-2xl ${dragging ? "opacity-40" : ""}`}
    >
      {/* Acción revelada al deslizar (celular) */}
      {canMove || canUnschedule ? (
        // z-0: contexto de apilamiento propio. Sin él, el z-10 de los botones los pintaba
        // encima de la fila (se veían «Backlog» y «Mañana» sobre el texto).
        <div
          className="absolute inset-y-0 right-0 z-0 flex items-center gap-2 pr-3 sm:hidden"
          aria-hidden={!swipe.revealed}
          inert={!swipe.revealed}
        >
          {canUnschedule ? <BacklogButton task={task} /> : null}
          {canMove ? <TomorrowButton task={task} /> : null}
        </div>
      ) : null}
      <div
        {...dragProps}
        {...swipe.handlers}
        onClickCapture={onClickCapture}
        style={{ transform: `translateX(${swipe.offset}px)`, transition: swipe.active ? "none" : "transform 150ms" }}
        className={`touch-drag relative z-[1] flex items-center gap-3 rounded-2xl bg-surface px-3 py-3 hover:bg-surface-hover sm:px-4 sm:py-3.5 ${
          dragging ? "bg-surface-hover" : ""
        } touch-pan-y`}
      >
        {position !== undefined ? (
          <span className="hidden w-4 shrink-0 text-right text-[13px] font-medium tabular-nums text-ink-3 sm:block">
            {done ? "" : position}
          </span>
        ) : null}
        <CompleteButton task={task} done={done} onToggle={onToggle} />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => openTask(task.id)}
            className="block max-w-full text-left text-[15px] font-medium leading-snug after:absolute after:inset-0 after:rounded-2xl after:content-['']"
          >
            <span className={`strike ${done ? "text-ink-done" : "text-ink"}`} data-done={done}>
              {task.title}
            </span>
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-3">
            {project ? <span className="pill">{project.name}</span> : null}
            <ChecklistBadge items={task.checklist} className="text-ink-2" />
            {task.isFixed ? (
              <span className="inline-flex items-center gap-1 font-medium text-ink-2">
                <Lock size={12} strokeWidth={2.25} aria-hidden />
                Acordado
              </span>
            ) : null}
            {due && !done ? (
              <span className={`inline-flex items-center gap-1 font-medium ${due.urgent ? "text-warn" : "text-ink-2"}`}>
                <Clock size={12} strokeWidth={2.25} aria-hidden />
                {due.text}
              </span>
            ) : null}
            {carried ? <span className="font-medium text-warn">{carried}</span> : null}
            {task.sourceNote ? <span className="truncate">{task.sourceNote}</span> : null}
          </div>
        </div>
        {canUnschedule ? <BacklogButton task={task} className="hidden sm:inline-flex" /> : null}
        {canMove ? <TomorrowButton task={task} className="hidden sm:inline-flex" /> : null}
      </div>
    </li>
  );
}

/** Deslizar a la izquierda en el celular revela "Mañana". */
function useSwipe(enabled: boolean, reveal: number) {
  const start = useRef<{ x: number; y: number; base: number } | null>(null);
  const moved = useRef(false);
  const [offset, setOffset] = useState(0);
  const [active, setActive] = useState(false);
  const REVEAL = reveal;

  if (!enabled && offset !== 0) setOffset(0);

  const handlers = enabled
    ? {
        onPointerDown(event: PointerEvent<HTMLDivElement>) {
          if (event.pointerType !== "touch") return;
          start.current = { x: event.clientX, y: event.clientY, base: offset };
          moved.current = false;
        },
        onPointerMove(event: PointerEvent<HTMLDivElement>) {
          const s = start.current;
          if (!s) return;
          const dx = event.clientX - s.x;
          const dy = event.clientY - s.y;
          if (!active && Math.abs(dy) > Math.abs(dx)) {
            start.current = null;
            return;
          }
          if (Math.abs(dx) > 8) {
            moved.current = true;
            setActive(true);
          }
          setOffset(Math.max(REVEAL - 20, Math.min(0, s.base + dx)));
        },
        onPointerUp() {
          if (!start.current) return;
          start.current = null;
          setActive(false);
          setOffset((value) => (value < REVEAL / 2 ? REVEAL : 0));
        },
        onPointerCancel() {
          start.current = null;
          setActive(false);
          setOffset(0);
        },
      }
    : {};

  /** true si el clic viene de deslizar o sirve para cerrar la acción revelada. */
  function consumeClick() {
    if (moved.current) {
      moved.current = false;
      return true;
    }
    if (offset !== 0) {
      setOffset(0);
      return true;
    }
    return false;
  }

  return { offset, active, revealed: offset !== 0, handlers, consumeClick };
}
