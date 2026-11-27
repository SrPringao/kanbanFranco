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
  const { projects, filter, setFilter } = useBoard();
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
      {groups.map((group) => {
        const members = projects.filter((p) => p.groupSlug === group);
        if (members.length === 1) {
          const p = members[0];
          return chip({ kind: "project", slug: p.slug }, p.name, projectStyle(p), true);
        }
        return (
          <span key={group} className="contents">
            <span className="ml-2 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{group}</span>
            {chip({ kind: "group", slug: group }, `Todo ${capital(group)}`, GROUP_COLORS, true)}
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
