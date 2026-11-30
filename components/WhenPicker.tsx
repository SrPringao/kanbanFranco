"use client";

import { X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { isISODate, type WhenKey } from "@/lib/dates";
import { useBoard } from "./BoardContext";
import { DatePicker } from "./DatePicker";

const CHIPS: { key: WhenKey; label: string }[] = [
  { key: "hoy", label: "Hoy" },
  { key: "manana", label: "Mañana" },
  { key: "esta_semana", label: "Esta semana" },
  { key: "proxima_semana", label: "Próxima semana" },
];

/** Para una sugerencia de Grokbot: elegir otro cuándo o descartarla. */
export function WhenPicker() {
  const { pickTaskId, pickTask, tasks, place, accept, remove, today } = useBoard();
  const task = tasks.find((t) => t.id === pickTaskId && t.status === "inbox");
  const id = useId();
  const [date, setDate] = useState("");

  useEffect(() => {
    if (!pickTaskId) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && pickTask(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pickTaskId, pickTask]);

  if (!task) return null;
  const close = () => {
    pickTask(null);
    setDate("");
  };

  return (
    <div className="anim-fade fixed inset-0 z-50 grid items-end bg-black/40 sm:place-items-center sm:p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        data-scrollable
        className="card anim-sheet max-h-[calc(100dvh-env(safe-area-inset-top)-16px)] w-full overflow-y-auto overscroll-contain rounded-t-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:max-w-md sm:rounded-3xl sm:pb-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-ink-3">¿Para cuándo es?</p>
            <h2 id={`${id}-title`} className="mt-0.5 text-base font-semibold">
              {task.title}
            </h2>
            {task.checklist.length ? (
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[13px] text-ink-2">
                {task.checklist.map((item) => (
                  <li key={item.id} className="flex gap-2">
                    <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-ink-3" aria-hidden />
                    {item.text}
                  </li>
                ))}
              </ul>
            ) : null}
            {task.note ? <p className="mt-2 whitespace-pre-line text-[13px] text-ink-3">{task.note}</p> : null}
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-3 hover:text-ink"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        {task.suggestedWhen?.label ? (
          <button
            type="button"
            onClick={() => {
              accept([task.id]);
              close();
            }}
            className="mt-4 h-11 w-full rounded-2xl bg-primary text-[15px] font-semibold text-on-primary"
          >
            Aceptar sugerencia: {task.suggestedWhen.label}
          </button>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {CHIPS.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="chip !h-11"
              onClick={() => {
                place(task.id, { key: chip.key });
                close();
              }}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <form
          className="mt-4 flex flex-wrap items-center gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isISODate(date)) return;
            // Fecha = para cuándo es; si es hoy, va directo a la lista de hoy.
            place(task.id, date === today ? { scheduledFor: today, dueBefore: null } : { scheduledFor: null, dueBefore: date });
            close();
          }}
        >
          <label className="sr-only" htmlFor={`${id}-date`}>
            Fecha
          </label>
          <div className="w-48 [&>div]:mt-0">
            <DatePicker
              id={`${id}-date`}
              value={date}
              onChange={setDate}
              today={today}
              min={today}
              placeholder="Otra fecha"
              clearable={false}
            />
          </div>
          <button
            type="submit"
            disabled={!isISODate(date)}
            className="h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-40"
          >
            Usar fecha
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            remove(task.id);
            close();
          }}
          className="mt-5 h-11 text-sm font-medium text-warn"
        >
          Descartar sugerencia
        </button>
      </div>
    </div>
  );
}
