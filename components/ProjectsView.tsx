"use client";

import { Archive, ArchiveRestore, ArrowLeft, Check, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { createProjectAction, updateProjectAction } from "@/lib/actions";
import { deriveProjectColors, isHexColor, PROJECT_PALETTE } from "@/lib/colors";
import { projectStyle } from "@/lib/projects";
import type { Project } from "@/lib/types";
import { AppShell } from "./AppShell";
import { AvatarMenu } from "./Header";
import { ThemeToggle } from "./ThemeToggle";

function capital(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Proyecto con los colores derivados, para la vista previa. */
function previewProject(name: string, baseColor: string): Project {
  const colors = isHexColor(baseColor) ? deriveProjectColors(baseColor) : { color: "#4B5563", colorDark: "#919CAB" };
  return { id: 0, slug: "", name: name || "Proyecto", groupSlug: "", sort: 0, archived: false, ...colors };
}

/** Chip y fila de ejemplo sobre fondo claro y oscuro, con los colores fijos de cada tema. */
function Preview({ project }: { project: Project }) {
  const panel = (dark: boolean) => (
    <div
      className="flex flex-1 flex-col gap-2 rounded-2xl p-3"
      style={{ background: dark ? "#18181B" : "#FFFFFF", border: `1px solid ${dark ? "#2E2E33" : "#E4E4DF"}` }}
    >
      <span className="text-[11px] font-medium" style={{ color: dark ? "#8E8E97" : "#66666E" }}>
        {dark ? "Oscuro" : "Claro"}
      </span>
      <span
        className="inline-flex h-6 w-fit items-center rounded-full px-2 text-[12px] font-medium"
        style={{
          background: dark ? `color-mix(in srgb, ${project.colorDark} 16%, transparent)` : `color-mix(in srgb, ${project.color} 9%, white)`,
          color: dark ? project.colorDark : project.color,
        }}
      >
        {project.name}
      </span>
      <span className="flex items-center gap-2 text-[13px]" style={{ color: dark ? "#F4F4F5" : "#18181B" }}>
        <span
          className="size-4 rounded-full border-2"
          style={{ borderColor: dark ? project.colorDark : project.color }}
          aria-hidden
        />
        Tarea de ejemplo
      </span>
    </div>
  );
  return (
    <div className="flex gap-2" aria-label="Vista previa en tema claro y oscuro">
      {panel(false)}
      {panel(true)}
    </div>
  );
}

type Draft = { name: string; group: string; newGroup: string; baseColor: string };

function ProjectForm({
  initial,
  groups,
  submitLabel,
  onSubmit,
  onCancel,
  pending,
}: {
  initial: Draft;
  groups: string[];
  submitLabel: string;
  onSubmit: (draft: { name: string; groupSlug: string; baseColor: string }) => void;
  onCancel?: () => void;
  pending: boolean;
}) {
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const groupSlug = draft.group === "__new" ? draft.newGroup.trim() : draft.group;
  const valid = draft.name.trim() !== "" && groupSlug !== "" && isHexColor(draft.baseColor);
  const field = "mt-1 h-11 w-full rounded-xl bg-surface-2 px-3 text-[15px] text-ink";
  const label = "text-[12px] font-medium text-ink-3";

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onSubmit({ name: draft.name.trim(), groupSlug, baseColor: draft.baseColor });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className={label}>
            Nombre
          </label>
          <input
            id={`${id}-name`}
            value={draft.name}
            maxLength={40}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            placeholder="Ej. Agrovisión"
            className={field}
          />
        </div>
        <div>
          <label htmlFor={`${id}-group`} className={label}>
            Grupo
          </label>
          <select
            id={`${id}-group`}
            value={draft.group}
            onChange={(event) => setDraft({ ...draft, group: event.target.value })}
            className={field}
          >
            {groups.map((group) => (
              <option key={group} value={group}>
                {capital(group)}
              </option>
            ))}
            <option value="__new">Nuevo grupo…</option>
          </select>
          {draft.group === "__new" ? (
            <input
              aria-label="Nombre del grupo nuevo"
              value={draft.newGroup}
              maxLength={40}
              onChange={(event) => setDraft({ ...draft, newGroup: event.target.value })}
              placeholder="Ej. Freelance"
              className={field}
            />
          ) : null}
        </div>
      </div>

      <fieldset>
        <legend className={label}>Color</legend>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {PROJECT_PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setDraft({ ...draft, baseColor: color })}
              aria-label={`Color ${color}`}
              aria-pressed={draft.baseColor.toUpperCase() === color}
              className="grid size-9 place-items-center rounded-full ring-offset-2 ring-offset-surface aria-pressed:ring-2 aria-pressed:ring-ink"
              style={{ background: color }}
            >
              {draft.baseColor.toUpperCase() === color ? <Check size={16} className="text-white" aria-hidden /> : null}
            </button>
          ))}
          <label
            className="relative grid size-9 cursor-pointer place-items-center rounded-full border-2 border-dashed border-line-dashed text-ink-3 hover:text-ink"
            title="Otro color"
          >
            <Plus size={16} aria-hidden />
            <span className="sr-only">Otro color</span>
            <input
              type="color"
              value={isHexColor(draft.baseColor) ? draft.baseColor : "#4B5563"}
              onChange={(event) => setDraft({ ...draft, baseColor: event.target.value.toUpperCase() })}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          <input
            aria-label="Código de color"
            value={draft.baseColor}
            onChange={(event) => setDraft({ ...draft, baseColor: event.target.value.trim() })}
            maxLength={7}
            className="h-9 w-24 rounded-full bg-surface-2 px-3 font-mono text-[13px] uppercase text-ink"
          />
        </div>
        <p className="mt-2 text-[12px] text-ink-3">
          Si un color no se lee bien sobre blanco o sobre el modo oscuro, se ajusta solo. Así se va a ver:
        </p>
        <div className="mt-2">
          <Preview project={previewProject(draft.name, draft.baseColor)} />
        </div>
      </fieldset>

      <div className="flex justify-end gap-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-full border border-line px-4 text-sm font-medium text-ink-2 hover:text-ink"
          >
            Cancelar
          </button>
        ) : null}
        <button
          type="submit"
          disabled={!valid || pending}
          className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary disabled:opacity-40"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export function ProjectsView({ projects, openCounts }: { projects: Project[]; openCounts: Record<number, number> }) {
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = projects.filter((p) => !p.archived);
  const archived = projects.filter((p) => p.archived);
  const groups = [...new Set(projects.map((p) => p.groupSlug))];

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        setEditing(null);
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "No se pudo guardar.");
      }
    });
  }

  const row = (project: Project) => {
    const count = openCounts[project.id] ?? 0;
    if (editing === project.id) {
      return (
        <li key={project.id} className="rounded-2xl bg-surface-2 p-4">
          <ProjectForm
            initial={{ name: project.name, group: project.groupSlug, newGroup: "", baseColor: project.color }}
            groups={groups}
            submitLabel="Guardar"
            pending={pending}
            onCancel={() => setEditing(null)}
            onSubmit={(draft) => run(() => updateProjectAction(project.id, draft))}
          />
        </li>
      );
    }
    return (
      <li key={project.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-surface-hover" style={projectStyle(project)}>
        <span className="size-4 shrink-0 rounded-full bg-pc" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{project.name}</p>
          <p className="text-[12px] text-ink-3">
            {count ? `${count} ${count === 1 ? "pendiente" : "pendientes"}` : "Sin pendientes"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(project.id)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-medium text-ink-2 hover:text-ink"
        >
          <Pencil size={14} aria-hidden />
          Editar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => updateProjectAction(project.id, { archived: !project.archived }))}
          aria-label={project.archived ? `Restaurar ${project.name}` : `Archivar ${project.name}`}
          title={project.archived ? "Restaurar" : "Archivar: deja de salir al agregar y en filtros; sus tareas se conservan"}
          className="grid size-9 place-items-center rounded-full border border-line text-ink-2 hover:text-ink disabled:opacity-40"
        >
          {project.archived ? <ArchiveRestore size={15} aria-hidden /> : <Archive size={15} aria-hidden />}
        </button>
      </li>
    );
  };

  return (
    <AppShell className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Volver"
            className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink-2 hover:text-ink"
          >
            <ArrowLeft size={18} aria-hidden />
          </Link>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">Proyectos</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:block">
            <ThemeToggle />
          </span>
          <AvatarMenu />
        </div>
      </header>

      {error ? (
        <p role="alert" className="rounded-2xl bg-surface-2 px-4 py-3 text-sm font-medium text-warn">
          {error}
        </p>
      ) : null}

      <section className="card rounded-3xl p-5">
        {editing === "new" ? (
          <>
            <h2 className="mb-4 text-base font-semibold">Nuevo proyecto</h2>
            <ProjectForm
              initial={{ name: "", group: groups[0] ?? "__new", newGroup: "", baseColor: PROJECT_PALETTE[4] }}
              groups={groups}
              submitLabel="Crear proyecto"
              pending={pending}
              onCancel={() => setEditing(null)}
              onSubmit={(draft) => run(() => createProjectAction(draft))}
            />
          </>
        ) : (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-on-primary"
          >
            <Plus size={18} aria-hidden />
            Nuevo proyecto
          </button>
        )}
      </section>

      {groups
        .filter((group) => active.some((p) => p.groupSlug === group))
        .map((group) => (
          <section key={group} className="card rounded-3xl p-3">
            <h2 className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{group}</h2>
            <ul className="flex flex-col gap-1">{active.filter((p) => p.groupSlug === group).map(row)}</ul>
          </section>
        ))}

      {archived.length ? (
        <section className="rounded-3xl border border-dashed border-line-dashed p-3">
          <h2 className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Archivados</h2>
          <ul className="flex flex-col gap-1 opacity-70">{archived.map(row)}</ul>
        </section>
      ) : null}
    </AppShell>
  );
}
