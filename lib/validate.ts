import { z } from "zod";
import { isISODate, type DueKind, type WhenChoice } from "./dates";

const companySchema = z.enum(["qualytech", "cuantiva"]);
const projectSchema = z.enum(["ruralia", "cuantiva", "beatriz"]);
const whenSchema = z.enum([
  "today",
  "tomorrow",
  "before_friday",
  "next_week",
  "unscheduled",
]);

export type CompanyId = z.infer<typeof companySchema>;
export type ProjectId = z.infer<typeof projectSchema>;

export function placementError(company: string, project: string | null | undefined) {
  if (company === "qualytech") {
    if (project) return "Qualytech no lleva proyecto";
    return null;
  }
  if (company === "cuantiva") {
    if (!project || !projectSchema.safeParse(project).success) {
      return "En Cuantiva elige Ruralia, Cuantiva o Beatriz";
    }
    return null;
  }
  return "Esa empresa no existe";
}

const createSchema = z.object({
  title: z.string(),
  note: z.string().nullable().optional(),
  company: companySchema,
  project: projectSchema.nullable().optional(),
  dueOn: z.string().nullable().optional(),
  dueKind: z.enum(["on", "before"]).optional(),
  firmness: z.enum(["fixed", "movable"]).optional(),
  when: whenSchema.optional(),
  source: z.enum(["manual", "bot"]).optional(),
  sourceLabel: z.string().nullable().optional(),
});

const patchSchema = z.object({
  title: z.string().optional(),
  note: z.string().nullable().optional(),
  company: companySchema.optional(),
  project: projectSchema.nullable().optional(),
  dueOn: z.string().nullable().optional(),
  dueKind: z.enum(["on", "before"]).optional(),
  firmness: z.enum(["fixed", "movable"]).optional(),
  status: z.enum(["open", "done"]).optional(),
  sortOrder: z.number().int().optional(),
  when: whenSchema.optional(),
});

const orderSchema = z.object({
  groups: z
    .array(
      z.object({
        dueOn: z.string().nullable(),
        ids: z.array(z.string()),
      }),
    )
    .min(1)
    .max(20),
});

function cleanText(value: string | null | undefined, max: number) {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) return { error: `El texto pasa de ${max} caracteres` };
  return trimmed;
}

export type CreateInput = {
  title: string;
  note: string | null;
  company: CompanyId;
  project: ProjectId | null;
  dueOn: string | null;
  dueKind: DueKind;
  firmness: "fixed" | "movable";
  when?: WhenChoice;
  source?: "manual" | "bot";
  sourceLabel: string | null;
};

export function parseCreate(body: unknown): { ok: true; data: CreateInput } | { ok: false; error: string } {
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: "Revisa los datos del ticket" };
  const title = parsed.data.title.trim();
  if (!title) return { ok: false, error: "Falta el título" };
  if (title.length > 200) return { ok: false, error: "El título pasa de 200 caracteres" };
  const note = cleanText(parsed.data.note, 2000);
  if (note && typeof note === "object") return { ok: false, error: note.error };
  const sourceLabel = cleanText(parsed.data.sourceLabel, 120);
  if (sourceLabel && typeof sourceLabel === "object") return { ok: false, error: sourceLabel.error };
  if (parsed.data.dueOn && !isISODate(parsed.data.dueOn)) {
    return { ok: false, error: "La fecha no es válida" };
  }
  const project = parsed.data.project ?? null;
  const placement = placementError(parsed.data.company, project);
  if (placement) return { ok: false, error: placement };
  return {
    ok: true,
    data: {
      title,
      note,
      company: parsed.data.company,
      project,
      dueOn: parsed.data.dueOn ?? null,
      dueKind: parsed.data.dueKind ?? "on",
      firmness: parsed.data.firmness ?? "fixed",
      when: parsed.data.when,
      source: parsed.data.source,
      sourceLabel,
    },
  };
}

export type PatchInput = {
  title?: string;
  note?: string | null;
  company?: CompanyId;
  project?: ProjectId | null;
  dueOn?: string | null;
  dueKind?: DueKind;
  firmness?: "fixed" | "movable";
  status?: "open" | "done";
  sortOrder?: number;
  when?: WhenChoice;
};

export function parsePatch(body: unknown): { ok: true; data: PatchInput } | { ok: false; error: string } {
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: "Revisa los datos del ticket" };
  const data: PatchInput = {};
  if (parsed.data.title !== undefined) {
    const title = parsed.data.title.trim();
    if (!title) return { ok: false, error: "Falta el título" };
    if (title.length > 200) return { ok: false, error: "El título pasa de 200 caracteres" };
    data.title = title;
  }
  if (parsed.data.note !== undefined) {
    const note = cleanText(parsed.data.note, 2000);
    if (note && typeof note === "object") return { ok: false, error: note.error };
    data.note = note;
  }
  if (parsed.data.company !== undefined) data.company = parsed.data.company;
  if (parsed.data.project !== undefined) data.project = parsed.data.project;
  if (parsed.data.dueOn !== undefined) {
    if (parsed.data.dueOn && !isISODate(parsed.data.dueOn)) {
      return { ok: false, error: "La fecha no es válida" };
    }
    data.dueOn = parsed.data.dueOn;
  }
  if (parsed.data.dueKind !== undefined) data.dueKind = parsed.data.dueKind;
  if (parsed.data.firmness !== undefined) data.firmness = parsed.data.firmness;
  if (parsed.data.status !== undefined) data.status = parsed.data.status;
  if (parsed.data.sortOrder !== undefined) data.sortOrder = parsed.data.sortOrder;
  if (parsed.data.when !== undefined) data.when = parsed.data.when;
  if (Object.keys(data).length === 0) return { ok: false, error: "No hay cambios" };
  return { ok: true, data };
}

export function parseOrder(body: unknown) {
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) return { ok: false as const, error: "No se pudo ordenar" };
  for (const group of parsed.data.groups) {
    if (group.dueOn && !isISODate(group.dueOn)) {
      return { ok: false as const, error: "La fecha no es válida" };
    }
    if (group.ids.length > 200) return { ok: false as const, error: "Demasiados tickets" };
  }
  return { ok: true as const, data: parsed.data };
}
