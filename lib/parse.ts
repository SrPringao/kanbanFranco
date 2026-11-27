import type { WhenKey } from "./dates";
import { resolveProject } from "./projects";
import type { Project } from "./types";

export type ParsedQuick = {
  title: string;
  projectSlug: string | null;
  when: WhenKey | null;
};

const B = "(^|[\\s,.;:¡!¿?])";
const E = "(?=$|[\\s,.;:!?])";

const WHEN_PATTERNS: [WhenKey, RegExp][] = [
  ["proxima_semana", new RegExp(`${B}(la\\s+)?(pr[oó]xima|siguiente)\\s+semana${E}`, "i")],
  ["esta_semana", new RegExp(`${B}(antes\\s+del|para\\s+el)\\s+lunes${E}`, "i")],
  ["esta_semana", new RegExp(`${B}esta\\s+semana${E}`, "i")],
  ["esta_semana", new RegExp(`${B}urge${E}`, "i")],
  ["manana", new RegExp(`${B}ma[nñ]ana${E}`, "i")],
  ["hoy", new RegExp(`${B}hoy${E}`, "i")],
];

/** Frases de "cuándo" al final del texto que se quitan del título. */
const TRAILING = new RegExp(
  `[\\s,;:-]*(para\\s+)?(hoy|ma[nñ]ana|(antes\\s+del|para\\s+el)\\s+lunes|esta\\s+semana|(la\\s+)?(pr[oó]xima|siguiente)\\s+semana|urge)[.!]*\\s*$`,
  "i",
);

/**
 * Parseo ligero del texto de "agregar": hoy, mañana, antes del lunes, esta semana,
 * próxima semana, urge
 * y etiquetas #proyecto.
 */
export function parseQuick(text: string, projects: Project[]): ParsedQuick {
  let title = text;
  let projectSlug: string | null = null;

  title = title.replace(/(^|\s)#([\p{L}\d_-]+)/gu, (match, lead: string, tag: string) => {
    const project = resolveProject(tag, projects);
    if (!project) return match;
    projectSlug = project.slug;
    return lead;
  });

  let when: WhenKey | null = null;
  for (const [key, pattern] of WHEN_PATTERNS) {
    if (pattern.test(title)) {
      when = key;
      break;
    }
  }

  if (when) {
    for (let i = 0; i < 2; i += 1) title = title.replace(TRAILING, "");
  }

  return { title: title.replace(/\s+/g, " ").trim(), projectSlug, when };
}
