"use client";

import { Bot, Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { projectStyle } from "@/lib/projects";
import type { Task } from "@/lib/types";
import { inboxGroups } from "@/lib/views";
import { useBoard } from "./BoardContext";
import { ChecklistBadge } from "./Checklist";

function SuggestionCard({ task }: { task: Task }) {
  const { accept, pickTask, projectsById } = useBoard();
  const project = projectsById.get(task.projectId);
  return (
    <li
      className="relative flex items-center gap-3 rounded-2xl bg-grok-card p-3 pl-4 hover:brightness-110"
      style={projectStyle(project)}
    >
      <button
        type="button"
        onClick={() => pickTask(task.id)}
        className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-2xl after:content-['']"
        aria-label={`Cambiar cuándo: ${task.title}`}
      >
        <span className="block text-[15px] font-medium text-[#F4F4F5]">{task.title}</span>
        <span className="mt-1 flex items-center gap-1.5 text-[12px] text-[#A1A1AA]">
          <span className="inline-block size-2 rounded-full" style={{ background: "var(--pc-d)" }} aria-hidden />
          {project?.name}
          {task.suggestedWhen?.label ? <span>→ {task.suggestedWhen.label}</span> : null}
          {task.checklist.length ? <ChecklistBadge items={task.checklist} className="ml-1" /> : null}
        </span>
      </button>
      <button
        type="button"
        onClick={() => accept([task.id])}
        aria-label={`Aceptar sugerencia: ${task.title}`}
        className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full bg-white text-[#18181B] sm:size-9"
      >
        <Check size={18} strokeWidth={2.5} aria-hidden />
      </button>
    </li>
  );
}

export function GrokInbox() {
  const { tasks, accept } = useBoard();
  const groups = inboxGroups(tasks);
  const [expanded, setExpanded] = useState(false);
  const total = groups.reduce((n, g) => n + g.tasks.length, 0);

  // Sin pendientes la sección no existe.
  if (total === 0) return null;

  const allIds = groups.flatMap((g) => g.tasks.map((t) => t.id));
  const subtitle = groups.map((g) => g.label).join(" · ");

  return (
    <section
      aria-labelledby="grok-title"
      className="rounded-3xl border border-grok-line bg-grok p-4 text-[#F4F4F5]"
    >
      <header className="flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-grok-card" aria-hidden>
          <Bot size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="grok-title" className="text-[15px] font-semibold">
            <span className="hidden sm:inline">De Grokbot · por acomodar</span>
            <span className="sm:hidden">
              {total} por acomodar
            </span>
          </h2>
          <p className="truncate text-[12px] text-[#A1A1AA]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => accept(allIds)}
          className={`h-9 shrink-0 rounded-full border border-white/25 px-3.5 text-[13px] font-medium hover:bg-white/10 ${
            expanded ? "" : "hidden sm:inline-block"
          }`}
        >
          Aceptar todo
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls="grok-list"
          aria-label={expanded ? "Ocultar sugerencias" : "Ver sugerencias"}
          className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 sm:hidden"
        >
          <ChevronDown size={20} className={`transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </header>
      <div id="grok-list" className={`${expanded ? "block" : "hidden"} mt-3 sm:block`}>
        {groups.map((group) => (
          <div key={group.key} className="mt-2 first:mt-0">
            {groups.length > 1 ? (
              <h3 className="mb-2 px-1 text-[12px] font-medium text-[#A1A1AA]">{group.label}</h3>
            ) : null}
            <ul className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
              {group.tasks.map((task) => (
                <SuggestionCard key={task.id} task={task} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
