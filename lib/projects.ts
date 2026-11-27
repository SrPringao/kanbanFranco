import type { CSSProperties } from "react";
import { normalizeWords } from "./dates";
import type { Project } from "./types";

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** Acepta slug o nombre, sin importar mayúsculas, acentos ni errores menores ("Qualitech"). */
export function resolveProject(input: string, projects: Project[]): Project | null {
  const key = normalizeWords(input).replace(/^#/, "").replace(/\s+/g, "");
  if (!key) return null;
  const exact = projects.find(
    (p) => p.slug === key || normalizeWords(p.name).replace(/\s+/g, "") === key,
  );
  if (exact) return exact;
  let best: { project: Project; score: number } | null = null;
  for (const project of projects) {
    const score = Math.min(distance(key, project.slug), distance(key, normalizeWords(project.name)));
    if (score <= 2 && (!best || score < best.score)) best = { project, score };
  }
  return best?.project ?? null;
}

const LIGHT_TINTS: Record<string, string> = {
  qualytech: "#ECEFFC",
  ruralia: "#E9F2EF",
  cuantiva: "#F0ECF8",
  beatriz: "#F7EBEE",
};

/** Variables CSS del proyecto; el CSS elige claro u oscuro. */
export function projectStyle(project: Project | undefined): CSSProperties {
  if (!project) return {};
  return {
    "--pc-l": project.color,
    "--pc-d": project.colorDark,
    "--pt-l": LIGHT_TINTS[project.slug] ?? `color-mix(in srgb, ${project.color} 9%, white)`,
    "--pt-d": `color-mix(in srgb, ${project.colorDark} 16%, transparent)`,
  } as CSSProperties;
}
