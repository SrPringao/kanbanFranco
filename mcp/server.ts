import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadEnvFile } from "../db/load-env";

loadEnvFile();

const company = z.enum(["qualytech", "cuantiva"]).describe("qualytech o cuantiva");
const project = z
  .enum(["ruralia", "cuantiva", "beatriz"])
  .optional()
  .describe("Obligatorio si company es cuantiva. Qualytech no lleva proyecto.");
const when = z
  .enum(["today", "tomorrow", "before_friday", "next_week", "unscheduled"])
  .optional()
  .describe(
    "today, tomorrow, before_friday (techo el viernes), next_week (lunes siguiente) o unscheduled. Si no hay when ni due_on, el ticket queda en Por acomodar.",
  );
const dueOn = z
  .string()
  .optional()
  .describe("Fecha YYYY-MM-DD. Si también mandas when, when gana.");
const dueKind = z
  .enum(["on", "before"])
  .optional()
  .describe("on = ese día. before = el día es el techo y se puede adelantar.");
const firmness = z
  .enum(["fixed", "movable"])
  .optional()
  .describe("fixed = pactado. movable = se puede empujar a otro día.");

function textResult(data: unknown, isError = false) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
    isError,
  };
}

async function api(path: string, init?: RequestInit) {
  const base = process.env.APP_URL || "http://localhost:3000";
  const token = process.env.API_TOKEN;
  if (!token) throw new Error("Falta API_TOKEN");
  const response = await fetch(new URL(path, base), {
    ...init,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Error ${response.status}`);
  return body;
}

async function call(action: () => Promise<unknown>) {
  try {
    return textResult(await action());
  } catch (error) {
    return textResult(error instanceof Error ? error.message : "No se pudo completar", true);
  }
}

const server = new McpServer({ name: "semana", version: "0.1.0" });

server.registerTool(
  "add_ticket",
  {
    description:
      "Crea un ticket en el tablero de semana. company qualytech no lleva project. company cuantiva exige project ruralia, cuantiva o beatriz. Usa when cuando el día salga de una junta o un mensaje. Si el día no está claro, manda when unscheduled.",
    inputSchema: {
      title: z.string().describe("Qué hay que hacer"),
      company,
      project,
      note: z.string().optional().describe("Pedazo del mensaje o de la junta"),
      source_label: z.string().optional().describe("Por ejemplo: junta Qualytech"),
      when,
      due_on: dueOn,
      due_kind: dueKind,
      firmness,
    },
  },
  async (args) =>
    call(() =>
      api("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          title: args.title,
          company: args.company,
          project: args.project ?? null,
          note: args.note ?? null,
          sourceLabel: args.source_label ?? null,
          when: args.when,
          dueOn: args.due_on ?? null,
          dueKind: args.due_kind,
          firmness: args.firmness,
        }),
      }),
    ),
);

server.registerTool(
  "list_board",
  {
    description:
      "Devuelve los tickets abiertos. week this es esta semana de trabajo, next la siguiente, both las dos. Incluye Por acomodar y lo vencido cuando week es this o both.",
    inputSchema: {
      week: z.enum(["this", "next", "both"]).optional(),
    },
    annotations: { readOnlyHint: true },
  },
  async (args) =>
    call(() => {
      const week = args.week && args.week !== "both" ? `?week=${args.week}` : "";
      return api(`/api/board${week}`);
    }),
);

server.registerTool(
  "move_ticket",
  {
    description:
      "Mueve un ticket de día, o le cambia la firmeza o el tipo de plazo. due_on vacío lo regresa a Por acomodar. when unscheduled hace lo mismo.",
    inputSchema: {
      id: z.string().describe("Id del ticket"),
      due_on: z.string().optional().describe("YYYY-MM-DD. Cadena vacía para dejarlo sin día."),
      when,
      due_kind: dueKind,
      firmness,
    },
  },
  async (args) =>
    call(() =>
      api(`/api/tickets/${args.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          dueOn: args.due_on === "" ? null : args.due_on,
          when: args.when,
          dueKind: args.due_kind,
          firmness: args.firmness,
        }),
      }),
    ),
);

server.registerTool(
  "complete_ticket",
  {
    description: "Marca un ticket como hecho y lo saca del tablero.",
    inputSchema: {
      id: z.string().describe("Id del ticket"),
    },
  },
  async (args) =>
    call(() =>
      api(`/api/tickets/${args.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "done" }),
      }),
    ),
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
