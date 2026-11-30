"use client";

import { CalendarDays, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { isISODate, placementFor, shortDay, type WhenKey } from "@/lib/dates";
import { parseQuick } from "@/lib/parse";
import { projectStyle } from "@/lib/projects";
import type { Project } from "@/lib/types";
import { useBoard } from "./BoardContext";
import { Calendar } from "./DatePicker";
import { useKeyboardInset } from "./useKeyboardInset";

const WHEN_CHIPS: { key: WhenKey; label: string }[] = [
  { key: "hoy", label: "Hoy" },
  { key: "manana", label: "Mañana" },
  { key: "esta_semana", label: "Esta semana" },
  { key: "proxima_semana", label: "Próxima semana" },
];

const LAST_PROJECT = "semana:last-project";
const lastProjectEvent = "semana:last-project";

function subscribeLastProject(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(lastProjectEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(lastProjectEvent, callback);
  };
}

function readLastProject() {
  try {
    return localStorage.getItem(LAST_PROJECT);
  } catch {
    return null;
  }
}

function rememberProject(slug: string) {
  try {
    localStorage.setItem(LAST_PROJECT, slug);
  } catch {
    // Sin almacenamiento: solo dura la sesión.
  }
  window.dispatchEvent(new Event(lastProjectEvent));
}

/** "¿Para cuándo es?": un atajo o una fecha (fecha límite; hoy va directo a la lista). */
type WhenState = { kind: "chip"; key: WhenKey } | { kind: "date"; date: string };

function useQuickAdd() {
  const { projects: allProjects, add, today } = useBoard();
  // Los archivados no se ofrecen al agregar.
  const projects = allProjects.filter((p) => !p.archived);
  const stored = useSyncExternalStore(subscribeLastProject, readLastProject, () => null);
  const [text, setText] = useState("");
  const [when, setWhen] = useState<WhenState>({ kind: "chip", key: "hoy" });
  const [parsedSeen, setParsedSeen] = useState<{ project: string | null; when: WhenKey | null }>({
    project: null,
    when: null,
  });

  const projectSlug = projects.some((p) => p.slug === stored) ? stored! : projects[0]?.slug;
  const project = projects.find((p) => p.slug === projectSlug);

  function chooseProject(slug: string) {
    rememberProject(slug);
  }

  function changeText(value: string) {
    setText(value);
    const parsed = parseQuick(value, projects);
    if (parsed.projectSlug && parsed.projectSlug !== parsedSeen.project) chooseProject(parsed.projectSlug);
    if (parsed.when && parsed.when !== parsedSeen.when) setWhen({ kind: "chip", key: parsed.when });
    if (parsed.projectSlug !== parsedSeen.project || parsed.when !== parsedSeen.when) {
      setParsedSeen({ project: parsed.projectSlug, when: parsed.when });
    }
  }

  function submit() {
    const parsed = parseQuick(text, projects);
    const title = parsed.title || text.trim();
    if (!title || !project) return false;
    let scheduledFor: string | null;
    let dueBefore: string | null;
    if (when.kind === "chip") {
      ({ scheduledFor, dueBefore } = placementFor(when.key, today));
    } else {
      scheduledFor = when.date === today ? today : null;
      dueBefore = when.date === today ? null : when.date;
    }
    add({ title, projectId: project.id, scheduledFor, dueBefore, isFixed: false });
    setText("");
    setWhen({ kind: "chip", key: "hoy" });
    setParsedSeen({ project: null, when: null });
    return true;
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
      return;
    }
    // 1-4 eligen proyecto con el campo vacío, o con Alt/Opción en cualquier momento.
    const digit = /^Digit([1-9])$/.exec(event.code);
    if (digit && (event.altKey || text === "") && !event.metaKey && !event.ctrlKey) {
      const target = projects[Number(digit[1]) - 1];
      if (target) {
        event.preventDefault();
        chooseProject(target.slug);
      }
    }
  }

  return {
    projects,
    projectSlug,
    chooseProject,
    text,
    changeText,
    when,
    setWhen,
    submit,
    onKeyDown,
    today,
  };
}

type QuickState = ReturnType<typeof useQuickAdd>;

function ProjectChips({ state }: { state: QuickState }) {
  return (
    <>
      {state.projects.map((p: Project, index) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={state.projectSlug === p.slug}
          onClick={() => state.chooseProject(p.slug)}
          className="chip chip-project"
          style={projectStyle(p)}
          title={`${p.name} (${index + 1})`}
        >
          <span className="dot" aria-hidden />
          {p.name}
        </button>
      ))}
      <Link
        href="/proyectos"
        aria-label="Agregar o editar proyectos"
        title="Agregar o editar proyectos"
        className="chip !w-9 justify-center !px-0"
      >
        <Plus size={15} aria-hidden />
      </Link>
    </>
  );
}

function DateChip({ state }: { state: QuickState }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const active = state.when.kind === "date";
  const date = state.when.kind === "date" ? state.when.date : "";

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        className="chip"
        aria-pressed={active}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((v) => !v)}
      >
        <CalendarDays size={16} aria-hidden />
        {active ? shortDay(date) : "Fecha"}
      </button>
      {open ? (
        <div
          id={`${id}-panel`}
          role="dialog"
          aria-label="Elegir fecha"
          className="card anim-fade absolute left-0 top-11 z-30 rounded-2xl p-3 max-sm:fixed max-sm:left-1/2 max-sm:top-[calc(env(safe-area-inset-top)+16px)] max-sm:-translate-x-1/2"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <Calendar
            value={date}
            today={state.today}
            min={state.today}
            autoFocus
            onSelect={(day) => {
              if (isISODate(day)) state.setWhen({ kind: "date", date: day });
              setOpen(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function WhenChips({ state }: { state: QuickState }) {
  return (
    <>
      {WHEN_CHIPS.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className="chip"
          aria-pressed={state.when.kind === "chip" && state.when.key === chip.key}
          onClick={() => state.setWhen({ kind: "chip", key: chip.key })}
        >
          {chip.label}
        </button>
      ))}
      <DateChip state={state} />
    </>
  );
}

const Separator = () => <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden />;

const PLACEHOLDER = "Qué hay que hacer… ej. «validar formulario Beatriz, para mañana»";

/**
 * iOS solo abre el teclado si el foco ocurre dentro del toque. La hoja todavía no existe en
 * ese momento, así que se enfoca un campo invisible; luego la hoja pasa el foco a su campo
 * y el teclado se queda abierto.
 */
let keyboardPrimer: HTMLInputElement | null = null;

function primeKeyboard() {
  releaseKeyboardPrimer();
  const input = document.createElement("input");
  input.setAttribute("aria-hidden", "true");
  input.tabIndex = -1;
  // 16px: con menos, iOS hace zoom al enfocar.
  input.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0";
  document.body.appendChild(input);
  input.focus();
  keyboardPrimer = input;
}

function releaseKeyboardPrimer() {
  keyboardPrimer?.remove();
  keyboardPrimer = null;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function QuickAdd() {
  const state = useQuickAdd();
  const desktopInput = useRef<HTMLInputElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // N o / enfocan el campo de agregar.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return;
      if (event.key !== "n" && event.key !== "N" && event.key !== "/") return;
      if (document.querySelector("[aria-modal='true']")) return;
      event.preventDefault();
      if (window.matchMedia("(min-width: 640px)").matches) desktopInput.current?.focus();
      else setSheetOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {/* Escritorio */}
      <section aria-label="Agregar tarea" className="card hidden rounded-3xl p-5 sm:block">
        <form
          className="flex gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            state.submit();
            desktopInput.current?.focus();
          }}
        >
          <label className="relative flex-1">
            <span className="sr-only">Nueva tarea</span>
            <Plus
              size={20}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3"
              aria-hidden
            />
            <input
              ref={desktopInput}
              value={state.text}
              onChange={(event) => state.changeText(event.target.value)}
              onKeyDown={state.onKeyDown}
              placeholder={PLACEHOLDER}
              autoComplete="off"
              className="h-[52px] w-full rounded-2xl bg-surface-2 pl-12 pr-4 text-base text-ink placeholder:text-ink-3 focus-visible:outline-2"
            />
          </label>
          <button type="submit" className="h-[52px] rounded-2xl bg-primary px-6 text-[15px] font-semibold text-on-primary">
            Agregar
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 [&_.chip]:px-3">
          <ProjectChips state={state} />
          <Separator />
          <span className="pr-1 text-[13px] font-medium text-ink-3">¿Para cuándo?</span>
          <WhenChips state={state} />
          <span className="ml-auto pl-2 text-[13px] text-ink-3">o mándaselo a Grokbot</span>
        </div>
      </section>

      {/* Celular: barra flotante + hoja inferior */}
      <div className="fixed inset-x-3 bottom-3 z-40 sm:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <button
          type="button"
          onClick={() => {
            primeKeyboard();
            setSheetOpen(true);
          }}
          className="flex h-14 w-full items-center gap-3 rounded-[20px] border border-line bg-surface px-4 text-left text-[15px] text-ink-3 shadow-float"
        >
          <Plus size={20} aria-hidden />
          <span className="truncate">{state.text || "Qué hay que hacer…"}</span>
        </button>
      </div>
      {sheetOpen ? <MobileSheet state={state} onClose={() => setSheetOpen(false)} /> : null}
    </>
  );
}

function MobileSheet({ state, onClose }: { state: QuickState; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const keyboard = useKeyboardInset();

  // Solo al abrir: si se repitiera en cada render, el teclado reaparecería al usar el calendario.
  useEffect(() => {
    input.current?.focus();
    releaseKeyboardPrimer();
  }, []);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 sm:hidden" role="dialog" aria-modal="true" aria-label="Agregar tarea">
      <div className="anim-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <form
        className="anim-sheet absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-line bg-surface p-4"
        // Con el teclado abierto la hoja se sube encima de él; si no, respeta la barra de inicio.
        style={{
          bottom: keyboard,
          paddingBottom: keyboard ? 16 : "calc(env(safe-area-inset-bottom) + 16px)",
        }}
        onSubmit={(event) => {
          event.preventDefault();
          state.submit();
          input.current?.focus();
        }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden />
        <div className="flex gap-2">
          <label className="flex-1">
            <span className="sr-only">Nueva tarea</span>
            <input
              ref={input}
              value={state.text}
              onChange={(event) => state.changeText(event.target.value)}
              onKeyDown={state.onKeyDown}
              placeholder="Qué hay que hacer…"
              autoComplete="off"
              enterKeyHint="done"
              className="h-[52px] w-full rounded-2xl bg-surface-2 px-4 text-base text-ink placeholder:text-ink-3"
            />
          </label>
          <button type="submit" className="h-[52px] rounded-2xl bg-primary px-5 font-semibold text-on-primary">
            Agregar
          </button>
        </div>
        <p className="mt-4 text-xs font-medium text-ink-3">Proyecto</p>
        <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 [&_.chip]:h-11">
          <ProjectChips state={state} />
        </div>
        <p className="mt-4 text-xs font-medium text-ink-3">¿Para cuándo?</p>
        <div className="mt-2 flex flex-wrap gap-2 [&_.chip]:h-11">
          <WhenChips state={state} />
        </div>
      </form>
    </div>
  );
}
