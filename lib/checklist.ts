import type { ChecklistItem } from "./types";

export const CHECKLIST_MAX_ITEMS = 50;
export const CHECKLIST_MAX_TEXT = 300;

function shortId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function checklistItem(text: string, done = false): ChecklistItem {
  return { id: shortId(), text: text.trim().slice(0, CHECKLIST_MAX_TEXT), done };
}

/** Limpia lo que llega del cliente o del MCP: textos vacíos fuera, límites de tamaño. */
export function sanitizeChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  const items: ChecklistItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<ChecklistItem>;
    const text = typeof item.text === "string" ? item.text.trim().slice(0, CHECKLIST_MAX_TEXT) : "";
    if (!text) continue;
    const id = typeof item.id === "string" && /^[\w-]{1,40}$/.test(item.id) ? item.id : shortId();
    items.push({ id, text, done: item.done === true });
    if (items.length >= CHECKLIST_MAX_ITEMS) break;
  }
  return items;
}

export function checklistProgress(items: ChecklistItem[]) {
  return { done: items.filter((i) => i.done).length, total: items.length };
}
