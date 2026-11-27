"use client";
import type { CSSProperties } from "react";

import { projectStyle } from "@/lib/projects";
import type { Filter } from "@/lib/types";
import { useBoard } from "./BoardContext";

const GROUP_COLORS = {
  "--pc-l": "#6E4BB8",
  "--pc-d": "#A88CE6",
  "--pt-l": "#F0ECF8",
  "--pt-d": "rgba(168,140,230,.16)",
} as CSSProperties;

function same(a: Filter, b: Filter) {
  if (a.kind !== b.kind) return false;
  return a.kind === "all" || ("slug" in a && "slug" in b && a.slug === b.slug);
}

export function FilterBar() {
  const { projects: allProjects, filter, setFilter } = useBoard();
  const projects = allProjects.filter((p) => !p.archived);
  const groups = [...new Set(projects.map((p) => p.groupSlug))];

  const chip = (target: Filter, label: string, style?: CSSProperties, dot = false) => (
    <button
      key={`${target.kind}-${"slug" in target ? target.slug : ""}`}
      type="button"
      className="chip"
      aria-pressed={same(filter, target)}
      onClick={() => setFilter(target)}
      style={style}
    >
      {dot ? <span className="dot" aria-hidden /> : null}
      {label}
    </button>
  );

  return (
    <nav aria-label="Filtrar por proyecto" className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {chip({ kind: "all" }, "Todo")}
      {groups.map((group, index) => {
        const members = projects.filter((p) => p.groupSlug === group);
        // Separador entre grupos para que no se confundan los proyectos de uno y otro.
        const divider = index > 0 ? <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden /> : null;
        if (members.length === 1) {
          const p = members[0];
          return (
            <span key={group} className="contents">
              {divider}
              {chip({ kind: "project", slug: p.slug }, p.name, projectStyle(p), true)}
            </span>
          );
        }
        return (
          <span key={group} className="contents">
            {divider}
            <span className="ml-1 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{group}</span>
            {chip(
              { kind: "group", slug: group },
              `Todo ${capital(group)}`,
              group === "cuantiva" ? GROUP_COLORS : projectStyle(members[0]),
              true,
            )}
            {members.map((p) => chip({ kind: "project", slug: p.slug }, p.name, projectStyle(p), true))}
          </span>
        );
      })}
    </nav>
  );
}

function capital(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
