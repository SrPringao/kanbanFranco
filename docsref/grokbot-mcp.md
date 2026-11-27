# Semana: conexión MCP para Grokbot

Semana es la plataforma donde Franco organiza sus tareas de Qualytech y Cuantiva (proyectos Ruralia, Cuantiva y Beatriz). Tú (Grokbot) puedes leer, agregar, sugerir, mover, reordenar y completar tareas por MCP.

## Conexión

| Campo | Valor |
|---|---|
| Transporte | MCP **Streamable HTTP** (sin sesión; cada petición es independiente) |
| URL | `https://kanban.dogix.tech/api/mcp` |
| Header | `Authorization: Bearer <MCP_TOKEN>` |

El token te lo da Franco aparte. Sin él, el servidor responde 401.

Configuración típica de un cliente MCP:

```json
{
  "mcpServers": {
    "semana": {
      "type": "http",
      "url": "https://kanban.dogix.tech/api/mcp",
      "headers": { "Authorization": "Bearer <MCP_TOKEN>" }
    }
  }
}
```

Si el cliente solo soporta servidores locales (stdio), usa el puente `mcp-remote`:

```json
{
  "mcpServers": {
    "semana": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://kanban.dogix.tech/api/mcp", "--header", "Authorization:${AUTH_HEADER}"],
      "env": { "AUTH_HEADER": "Bearer <MCP_TOKEN>" }
    }
  }
}
```

## Cómo funciona Semana (léelo antes de usar las tools)

- **Cada tarea tiene un "para cuándo es"** (fecha límite). Si no tiene día de trabajo, vive en el **Backlog** y aparece sola en **Hoy** el día que vence.
- **"Cuándo la hago"** (día de trabajo) lo decide Franco, normalmente arrastrando del Backlog a Hoy. No lo fijes tú salvo que él lo diga explícitamente ("la hago el miércoles").
- **La semana se revisa en lunes**: "esta semana" vence el **lunes siguiente** (a veces trabaja el fin de semana). "Próxima semana" vence el lunes después de ese.
- **Hoy** va directo a la lista de Hoy.
- **Checklist**: una tarea puede tener pasos. Varias actividades del mismo cliente, módulo o tema van en **una sola tarea** con un paso por actividad, no en una tarea cada una.
- **Acordado con alguien** (`is_fixed`): marca así solo lo que se pactó explícitamente con otra persona. La app pide confirmación antes de moverlo.
- Zona horaria: `America/Mexico_City`. Fechas en ISO (`2026-11-27`) o en palabras.

Palabras que entiende `when` / `suggested_when`: `hoy`, `mañana`, `esta semana`, `antes del lunes`, `proxima semana`, `viernes` (o cualquier día), `antes del jueves`, o una fecha ISO.

Proyectos (por slug o nombre, sin importar mayúsculas ni acentos): `qualytech`, `ruralia`, `cuantiva`, `beatriz`.

## Tools

| Tool | Para qué | Parámetros |
|---|---|---|
| `list_projects` | Ver los proyectos. | — |
| `add_task` | Crear una tarea directo cuando Franco te pide explícitamente "agrega X". | `title`, `project`, `when?` (para cuándo es; sin fechas queda para hoy), `work_day?` (solo si dice cuándo la hará), `is_fixed?`, `note?`, `checklist?` (lista de textos), `source_note?` |
| `suggest_tasks` | Dejar tareas **por acomodar** (Franco las acepta, cambia o descarta). Úsala con transcripts de reuniones o mensajes. | `batch_label` (ej. "Reunión Qualytech · lunes 23"), `source` (`meeting` o `message`), `tasks: [{ title, project, suggested_when, is_fixed?, note?, checklist? }]` |
| `discard_suggestions` | Descartar sugerencias que siguen por acomodar (nunca toca tareas aceptadas). Para rehacer un lote. | `batch_id?`, `batch_label?` o `ids?` (salen en `list_tasks` con `range = inbox`) |
| `add_checklist_items` | Agregar pasos al final del checklist de una tarea. | `id`, `items` (lista de textos) |
| `check_items` | Marcar (o desmarcar con `done = false`) pasos. | `id`, `items` (posiciones empezando en 1, o ids de paso), `done?` |
| `list_tasks` | Consultar tareas con su `id`. | `range`: `hoy`, `semana`, `proxima_semana`, `vencidas` o `inbox`; `project?` |
| `get_day_summary` | Responder "¿qué tengo hoy?". | `date?` (ISO; por defecto hoy) |
| `reschedule_task` | Cambiar para cuándo es (`when`) o el día de trabajo (`work_day`; vacío la regresa al backlog). | `id`, `when?`, `work_day?` |
| `set_priority` | Reordenar dentro de su día (1 = la primera). | `id`, `position` |
| `update_task` | Editar título, proyecto, nota o acordado. | `id`, `title?`, `project?`, `is_fixed?`, `note?` |
| `complete_task` | Marcar como hecha. | `id` |

Para mover, reordenar, editar o completar necesitas el `id`: búscalo antes con `list_tasks`.

Cada tool responde con un texto corto en español (para que se lo repitas a Franco) y el JSON con los datos.

## Reglas de uso

1. **Transcripts y mensajes → `suggest_tasks`**, nunca `add_task`. Franco decide qué entra.
2. **Agrupa.** Una tarea por cliente, módulo o tema, con cada actividad como paso en `checklist`. Solo separa en otra tarea lo que es de otro tema o vence en otra fecha. Lo normal de una reunión son 1 a 3 tareas, no 10.
3. Usa `add_task` solo cuando Franco pide agregar algo directamente.
4. Extrae lo que hay que dejar listo **esta semana** (`suggested_when = "esta semana"`) y lo que se tocará **la próxima** (`suggested_when = "proxima semana"`). Si se mencionó un día concreto, usa ese día o la fecha ISO.
5. Marca `is_fixed = true` solo si se acordó explícitamente con alguien.
6. Títulos cortos y accionables, empezando con verbo ("Validar etiquetas Princel").
7. En `batch_label` pon el origen y la fecha ("Reunión Qualytech · lunes 23", "Mensaje de José Carlos · jue 26").
8. No inventes proyectos. Si no queda claro a cuál pertenece una tarea, pregúntale a Franco.

## Prompt sugerido para la reunión de los lunes

> Del transcript, extrae lo que hay que dejar listo esta semana y lo que se va a tocar la próxima. Agrupa por cliente, módulo o tema: una tarea por grupo, con cada actividad como paso en `checklist`. Usa `suggest_tasks` con `batch_label = "Reunión Qualytech · <día> <fecha>"` y `source = "meeting"`. Marca `is_fixed = true` lo que se acordó explícitamente con alguien. Para lo de esta semana usa `suggested_when = "esta semana"` y para lo de la próxima `suggested_when = "proxima semana"`. Al final, dime cuántas sugerencias dejaste.

## Rehacer un lote de sugerencias

1. `list_tasks` con `range = "inbox"` para ver los `batch_id` y `batch_label`.
2. `discard_suggestions` con ese `batch_id` (o `batch_label`).
3. `suggest_tasks` de nuevo, ya agrupado con checklist.
