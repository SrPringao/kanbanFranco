"use client";

import { Lock, LockOpen, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { projectStyle } from "@/lib/projects";
import type { Task } from "@/lib/types";
import { useBoard } from "./BoardContext";
import { AutoTextarea } from "./AutoTextarea";
import { Checklist } from "./Checklist";
import { DatePicker } from "./DatePicker";
import { useKeyboardInset } from "./useKeyboardInset";

export function TaskDrawer() {
  const { openTaskId, tasks } = useBoard();
  const task = tasks.find((t) => t.id === openTaskId);
  if (!task) return null;
  // key: el formulario se reinicia al abrir otra tarea.
  return <DrawerForm key={task.id} task={task} />;
}

function DrawerForm({ task }: { task: Task }) {
  const { closeTask, update, remove, confirm, projects, today } = useBoard();
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(task.title);
  const [note, setNote] = useState(task.note ?? "");
  const [projectId, setProjectId] = useState(task.projectId);
  const [scheduledFor, setScheduledFor] = useState(task.scheduledFor ?? "");
  const [dueBefore, setDueBefore] = useState(task.dueBefore ?? "");
  const [isFixed, setFixed] = useState(task.isFixed);
  const [checklist, setChecklist] = useState(task.checklist);
  const keyboard = useKeyboardInset();

  // Marcar, agregar y quitar pasos se guarda al momento; el texto, al salir del campo.
  function changeChecklist(next: typeof checklist, persist = true) {
    setChecklist(next);
    if (persist) update(task.id, { checklist: next });
  }

  useEffect(() => {
    // Con mouse se enfoca el título para editar rápido; en el celular abriría el teclado
    // cada vez que solo quieres ver la tarea.
    if (window.matchMedia("(pointer: fine)").matches) titleRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeTask();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeTask]);

  function save() {
    const changes: Parameters<typeof update>[1] = {};
    if (title.trim() && title.trim() !== task.title) changes.title = title.trim();
    if ((note.trim() || null) !== task.note) changes.note = note.trim() || null;
    if (projectId !== task.projectId) changes.projectId = projectId;
    if ((scheduledFor || null) !== task.scheduledFor) changes.scheduledFor = scheduledFor || null;
    if ((dueBefore || null) !== task.dueBefore) changes.dueBefore = dueBefore || null;
    if (isFixed !== task.isFixed) changes.isFixed = isFixed;
    if (JSON.stringify(checklist) !== JSON.stringify(task.checklist)) changes.checklist = checklist;
    if (Object.keys(changes).length) update(task.id, changes);
    closeTask();
  }

  const label = "text-[12px] font-medium text-ink-3";
  const field = "mt-1 w-full rounded-xl bg-surface-2 px-3 text-[15px] text-ink";

  return (
    <div className="fixed inset-0 z-50">
      <div className="anim-fade absolute inset-0 bg-black/40" onClick={closeTask} />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-heading`}
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        // Con el teclado abierto el panel termina encima de él: el campo y «Guardar» siguen a la vista.
        style={{ bottom: keyboard }}
        className="anim-drawer absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface sm:border-l sm:border-line"
      >
        <header className="flex items-center justify-between px-4 pb-2 pt-[calc(env(safe-area-inset-top)+8px)] sm:px-5 sm:pt-[calc(env(safe-area-inset-top)+20px)]">
          <h2 id={`${id}-heading`} className="text-lg font-semibold">
            {task.status === "inbox" ? "Sugerencia" : "Tarea"}
          </h2>
          <button
            type="button"
            onClick={closeTask}
            aria-label="Cerrar"
            className="grid size-11 place-items-center rounded-full text-ink-3 hover:text-ink"
          >
            <X size={20} aria-hidden />
          </button>
        </header>

        <div data-scrollable className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 pb-6 sm:px-5">
          <div>
            <label htmlFor={`${id}-title`} className={label}>
              Título
            </label>
            <input
              id={`${id}-title`}
              ref={titleRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={`${field} h-11`}
            />
          </div>

          <div>
            <label htmlFor={`${id}-note`} className={label}>
              Nota
            </label>
            <AutoTextarea
              id={`${id}-note`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              className={`${field} block resize-none overflow-hidden py-2.5 leading-6`}
            />
          </div>

          <Checklist items={checklist} onChange={changeChecklist} />

          <fieldset>
            <legend className={label}>Proyecto</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {projects.filter((p) => !p.archived || p.id === task.projectId).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={projectId === p.id}
                  onClick={() => setProjectId(p.id)}
                  className="chip chip-project !h-11"
                  style={projectStyle(p)}
                >
                  <span className="dot" aria-hidden />
                  {p.name}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${id}-due`} className={label}>
                Para cuándo es
              </label>
              <DatePicker
                id={`${id}-due`}
                value={dueBefore}
                onChange={setDueBefore}
                today={today}
                mode="deadline"
              />
            </div>
            <div>
              <label htmlFor={`${id}-day`} className={label}>
                Cuándo la hago
              </label>
              <DatePicker
                id={`${id}-day`}
                value={scheduledFor}
                onChange={setScheduledFor}
                today={today}
                mode="day"
                placeholder="En el backlog"
              />
            </div>
          </div>
          <p className="-mt-3 text-[12px] text-ink-3">
            Sin «cuándo la hago» la tarea espera en el backlog y aparece sola en Hoy el día que vence.
          </p>

          <button
            type="button"
            className="chip !h-11"
            aria-pressed={isFixed}
            onClick={() => setFixed(!isFixed)}
            title="Te pedirá confirmación antes de moverla"
          >
            {isFixed ? <Lock size={15} aria-hidden /> : <LockOpen size={15} aria-hidden />}
            Acordado con alguien
          </button>

          {task.sourceNote ? (
            <p className="text-[13px] text-ink-3">
              Origen: <span className="text-ink-2">{task.sourceNote}</span>
            </p>
          ) : null}
        </div>

        <footer
          className="flex items-center justify-between gap-3 border-t border-line px-4 pt-3 sm:px-5 sm:pt-4"
          style={{ paddingBottom: keyboard ? 12 : "calc(env(safe-area-inset-bottom) + 12px)" }}
        >
          <button
            type="button"
            onClick={() =>
              confirm({
                message: `¿Eliminar «${task.title}»?`,
                confirmLabel: "Eliminar",
                onConfirm: () => remove(task.id),
              })
            }
            className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-warn"
          >
            <Trash2 size={16} aria-hidden />
            Eliminar
          </button>
          <button type="submit" className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary">
            Guardar
          </button>
        </footer>
      </form>
    </div>
  );
}
