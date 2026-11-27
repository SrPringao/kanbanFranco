"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import type { CompanyDTO } from "@/lib/board";
import { quickChoices } from "@/lib/dates";

type Props = {
  today: string;
  companies: CompanyDTO[];
  onCreated: () => void;
  onError: (message: string) => void;
};

export function QuickAdd({ today, companies, onCreated, onError }: Props) {
  const router = useRouter();
  const choices = useMemo(() => quickChoices(today), [today]);
  const initial = choices.find((choice) => choice.id === "today") ?? choices[choices.length - 1];
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [companyId, setCompanyId] = useState("qualytech");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [choiceId, setChoiceId] = useState(initial.id);
  const [dueOn, setDueOn] = useState(initial.dueOn);
  const [before, setBefore] = useState(initial.dueKind === "before");
  const [firmness, setFirmness] = useState<"fixed" | "movable">("fixed");
  const [customDate, setCustomDate] = useState("");
  const [saving, setSaving] = useState(false);
  const company = companies.find((item) => item.id === companyId);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      onError("Falta el título");
      return;
    }
    if (companyId === "cuantiva" && !projectId) {
      onError("En Cuantiva elige el proyecto");
      return;
    }
    const date = choiceId === "custom" ? customDate : dueOn;
    if (!date) {
      onError("Elige un día");
      return;
    }
    setSaving(true);
    const response = await fetch("/api/tickets", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: cleanTitle,
        note: note.trim() || null,
        company: companyId,
        project: companyId === "cuantiva" ? projectId : null,
        dueOn: date,
        dueKind: before ? "before" : "on",
        firmness,
        source: "manual",
      }),
    });
    setSaving(false);
    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      onError(body?.error ?? "No se pudo agregar");
      return;
    }
    setTitle("");
    setNote("");
    onError("");
    onCreated();
  }

  return (
    <form className="composer" onSubmit={submit}>
      <div className="title-row">
        <input
          aria-label="Qué hay que hacer"
          placeholder="Qué hay que hacer"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <input
          aria-label="Nota"
          placeholder="Nota o de dónde salió"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <button className="primary" type="submit" disabled={saving}>
          Agregar
        </button>
      </div>
      <div className="row">
        {companies.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === companyId ? "chip is-on" : "chip"}
            onClick={() => {
              setCompanyId(item.id);
              setProjectId(null);
            }}
          >
            <span className="swatch" style={{ background: item.color }} />
            {item.name}
          </button>
        ))}
        {company && company.projects.length > 0
          ? company.projects.map((project) => (
              <button
                key={project.id}
                type="button"
                className={project.id === projectId ? "chip is-on" : "chip"}
                onClick={() => setProjectId(project.id)}
              >
                <span className="swatch" style={{ background: project.color }} />
                {project.name}
              </button>
            ))
          : null}
      </div>
      <div className="row">
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className={choice.id === choiceId ? "chip is-on" : "chip"}
            onClick={() => {
              setChoiceId(choice.id);
              setDueOn(choice.dueOn);
              setBefore(choice.dueKind === "before");
              setCustomDate("");
            }}
          >
            {choice.label}
          </button>
        ))}
        <input
          aria-label="Otro día"
          type="date"
          value={customDate}
          onChange={(event) => {
            setCustomDate(event.target.value);
            setChoiceId("custom");
          }}
        />
      </div>
      <div className="row">
        <button
          type="button"
          className={firmness === "fixed" ? "seg is-on" : "seg"}
          onClick={() => setFirmness("fixed")}
        >
          Pactado
        </button>
        <button
          type="button"
          className={firmness === "movable" ? "seg is-on" : "seg"}
          onClick={() => setFirmness("movable")}
        >
          Movible
        </button>
        <label className="check">
          <input
            type="checkbox"
            checked={before}
            onChange={(event) => setBefore(event.target.checked)}
          />
          Antes de ese día
        </label>
      </div>
    </form>
  );
}
