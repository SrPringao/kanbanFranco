"use client";

import { Check, ListChecks, Plus, X } from "lucide-react";
import { useId, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { CHECKLIST_MAX_ITEMS, checklistItem, checklistProgress } from "@/lib/checklist";
import type { ChecklistItem } from "@/lib/types";
import { AutoTextarea } from "./AutoTextarea";

/**
 * Pasos de una tarea. Cada cambio se guarda al momento (no espera a "Guardar"), así marcar
 * un paso se siente igual que completar una tarea.
 */
export function Checklist({
  items,
  onChange,
}: {
  items: ChecklistItem[];
  /** persist = false mientras se escribe; se guarda al salir del campo. */
  onChange: (items: ChecklistItem[], persist?: boolean) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const { done, total } = checklistProgress(items);

  function add() {
    const text = draft.trim();
    if (!text || items.length >= CHECKLIST_MAX_ITEMS) return;
    onChange([...items, checklistItem(text)]);
    setDraft("");
  }

  /** Pegar varias líneas crea un paso por línea (quita viñetas como "-", "•", "1." o "[ ]"). */
  function onDraftPaste(event: ClipboardEvent<HTMLInputElement>) {
    const lines = event.clipboardData
      .getData("text")
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]?\])\s*/, "").trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    event.preventDefault();
    const room = CHECKLIST_MAX_ITEMS - items.length;
    onChange([...items, ...lines.slice(0, room).map((line) => checklistItem(line))]);
    setDraft("");
  }

  function onDraftKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      add();
    }
  }

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={`${id}-new`} className="text-[12px] font-medium text-ink-3">
          Checklist
        </label>
        {total ? (
          <span className="text-[12px] tabular-nums text-ink-3">
            {done}/{total}
          </span>
        ) : null}
      </div>
      {total ? (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      ) : null}
      <ul className="mt-2 flex flex-col">
        {items.map((item) => (
          <li key={item.id} className="group flex items-start gap-2 rounded-xl py-1 pr-1 hover:bg-surface-hover">
            <button
              type="button"
              onClick={() => onChange(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
              aria-label={item.done ? `Desmarcar «${item.text}»` : `Marcar «${item.text}»`}
              aria-pressed={item.done}
              className="grid size-9 shrink-0 place-items-center"
            >
              <span
                className={`grid size-[18px] place-items-center rounded-[6px] border-2 transition-colors ${
                  item.done ? "border-primary bg-primary text-on-primary" : "border-ink-3"
                }`}
              >
                {item.done ? <Check size={12} strokeWidth={3} aria-hidden /> : null}
              </span>
            </button>
            <AutoTextarea
              value={item.text}
              rows={1}
              aria-label="Texto del paso"
              onChange={(event) =>
                onChange(
                  // Un paso es una sola línea de texto: los saltos se vuelven espacios.
                  items.map((i) => (i.id === item.id ? { ...i, text: event.target.value.replace(/\s*\n\s*/g, " ") } : i)),
                  false,
                )
              }
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
              onBlur={(event) => {
                if (!event.target.value.trim()) onChange(items.filter((i) => i.id !== item.id));
                else onChange(items);
              }}
              className={`block min-h-9 min-w-0 flex-1 resize-none overflow-hidden break-words bg-transparent py-1.5 text-[14px] leading-6 outline-none ${
                item.done ? "text-ink-done line-through" : "text-ink"
              }`}
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((i) => i.id !== item.id))}
              aria-label={`Quitar «${item.text}»`}
              className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 opacity-100 hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
            >
              <X size={15} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-2 pl-3">
        <Plus size={16} className="shrink-0 text-ink-3" aria-hidden />
        <input
          id={`${id}-new`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onDraftKey}
          onPaste={onDraftPaste}
          onBlur={add}
          placeholder="Agregar paso · o pega una lista"
          className="h-11 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3"
        />
      </div>
    </div>
  );
}

/** "2/5" con ícono; nada si la tarea no tiene pasos. */
export function ChecklistBadge({ items, className = "" }: { items: ChecklistItem[]; className?: string }) {
  if (!items.length) return null;
  const { done, total } = checklistProgress(items);
  const complete = done === total;
  return (
    <span
      className={`inline-flex items-center gap-1 tabular-nums ${complete ? "font-medium" : ""} ${className}`}
      aria-label={`${done} de ${total} pasos hechos`}
    >
      <ListChecks size={12} strokeWidth={2.25} aria-hidden />
      {done}/{total}
    </span>
  );
}
