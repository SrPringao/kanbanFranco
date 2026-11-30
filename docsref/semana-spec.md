# Semana: especificación de diseño e implementación

Plataforma personal (un solo usuario) para organizar tareas por **día y prioridad** entre dos trabajos: **Qualytech** y **Cuantiva** (Cuantiva tiene 3 proyectos: Ruralia, Cuantiva y Beatriz). No es un Kanban de columnas por estado: todo gira en torno a **qué hago hoy** (lista de Hoy), **qué tengo pendiente y para cuándo** (Backlog) y **qué me sugirió Grokbot**.


- **Stack:** Next.js (App Router, TypeScript) + PostgreSQL + Tailwind CSS. ORM recomendado: Drizzle (o Prisma).
- **Despliegue:** VPS propio con Docker Compose (app + Postgres).
- **Integración:** servidor MCP dentro de la misma app para que Grokbot agregue y mueva tareas.
- **Idioma de la UI:** español (es-MX). Semana laboral de lunes a viernes, pero la semana se revisa en lunes: lo de "esta semana" vence el lunes siguiente (a veces se trabaja el fin de semana). Zona horaria `America/Mexico_City`.

---

## 1. Conceptos clave (reglas de negocio)

Cada tarea tiene estos ejes, independientes entre sí:

| Concepto | Campo | Significado |
|---|---|---|
| Proyecto | `project_id` | Qualytech, Ruralia, Cuantiva o Beatriz. Ruralia, Cuantiva y Beatriz pertenecen al grupo Cuantiva. |
| Día de trabajo | `scheduled_for` (date, nullable) | El día en que pienso trabajarla. |
| Fecha límite | `due_before` (date, nullable) | "Esto urge para antes del lunes". Puede no tener día de trabajo asignado. |
| Acordado con alguien | `is_fixed` (bool) | Opcional, solo en el panel de edición (o lo marca Grokbot). La app pide confirmación antes de moverla. No se elige al agregar. |
| Prioridad | `rank` (int) | Orden manual dentro del día (1 = lo primero). |
| Estado | `status` | `inbox` (sugerida por Grokbot, sin acomodar), `todo`, `done`. |
| Origen | `source`, `source_note` | De dónde salió: `manual`, `grokbot`, `meeting`, `message`. Nota libre, ej. "Mensaje de ayer", "Reunión del lunes". |

### Al agregar: "¿Para cuándo es?" (un solo chip)

Al agregar solo se contesta para cuándo es (fecha límite). El cuándo la hago (día de trabajo) se decide después, arrastrando del Backlog a Hoy o a un día de "Tu semana". La semana se revisa en lunes.

| Chip | Efecto |
|---|---|
| **Hoy** | `scheduled_for = hoy` (va directo a la lista de Hoy) |
| **Mañana** | `due_before = siguiente día hábil` → Backlog |
| **Esta semana** | `due_before = lunes de la próxima semana` → Backlog |
| **Próxima semana** | `due_before = el lunes después` → Backlog |
| **Fecha** | `due_before = fecha elegida` → Backlog (si es hoy, va a Hoy) |

Lo que está en el Backlog aparece solo en Hoy el día que vence.

### Qué aparece en cada sección

- **Hoy:** `status = todo` y (`scheduled_for <= hoy` **o** `due_before = hoy`). Lo atrasado de días anteriores se arrastra a hoy con una etiqueta "de ayer" o "de hace N días". Se ordena por `rank` y las completadas de hoy se quedan al final, tachadas.
- **Backlog** (antes "Vence pronto"): `status = todo`, sin `scheduled_for` y que todavía no toca hoy. Agrupado por fecha límite: *Esta semana* (vence a más tardar el lunes siguiente), *Próxima semana*, *Más adelante* y *Sin fecha*. Cada tarea dice cuántos días quedan ("Quedan 4 días", "Vence mañana"). Se pasa a Hoy arrastrándola a la lista (en la posición que se suelte) o con el botón "Hoy"; si hay otro día seleccionado, va a ese día. Lo no terminado se arrastra al día siguiente como atrasado. Para regresar una tarea al backlog (quitarle el día de trabajo) se arrastra de la lista al Backlog o se usa el botón de regreso de la fila (en celular, al deslizar). Las que están en Hoy solo por vencer hoy no tienen día que quitar. También se puede arrastrar una tarea (del backlog o de la lista) a una tarjeta de "Tu semana" para darle ese día de trabajo; los días pasados no aceptan tareas y la tarjeta de la semana siguiente las deja en su lunes.
- **De Grokbot · por acomodar:** `status = inbox`. Cada una trae una sugerencia de cuándo (`suggested_when`). Aceptar aplica la sugerencia y pasa a `todo`; Cambiar abre el selector de cuándo; también se puede descartar. **La sección se oculta por completo cuando no hay pendientes** (no deja hueco).
- **Tu semana:** 5 tarjetas (lunes a viernes de la semana actual) más 1 de "Próx. semana". Cada tarjeta lleva el número de tareas y **un punto por tarea con el color de su proyecto**. Los días pasados muestran "N hechas"; hoy muestra "N pendientes"; el futuro muestra "N con fecha límite" o "N programadas". Clic en una tarjeta abre ese día.

### Acciones rápidas por tarea

- Clic en el círculo: completar o descompletar.
- Botón **"Mañana →"**: mueve `scheduled_for` al siguiente día hábil. Si está acordada con alguien, pide confirmación ("La acordaste con alguien, ¿moverla de todos modos?").
- Arrastrar para reordenar (`rank`). En el celular: mantener presionado y arrastrar.
- Clic en el título: panel lateral (drawer) para editar título, nota, proyecto, "Para cuándo es", "Cuándo la hago", "Acordado con alguien", y eliminar.

---

## 2. Modelo de datos (PostgreSQL)

```sql
create type task_status as enum ('inbox', 'todo', 'done');
create type task_source as enum ('manual', 'grokbot', 'meeting', 'message');

create table projects (
  id           serial primary key,
  slug         text unique not null,          -- 'qualytech' | 'ruralia' | 'cuantiva' | 'beatriz'
  name         text not null,
  group_slug   text not null,                 -- 'qualytech' | 'cuantiva'
  color        text not null,                 -- color base (modo claro)
  color_dark   text not null,                 -- color legible sobre fondo oscuro
  sort         int  not null default 0
);

create table tasks (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  note            text,
  project_id      int  not null references projects(id),
  status          task_status not null default 'todo',
  scheduled_for   date,
  due_before      date,
  is_fixed        boolean not null default false,
  rank            int not null default 0,
  source          task_source not null default 'manual',
  source_note     text,                       -- "Reunión Qualytech lunes 23", "Mensaje de José Carlos"
  suggested_when  jsonb,                      -- solo inbox: {"scheduled_for": "...", "due_before": "...", "label": "esta semana"}
  batch_id        uuid,                       -- agrupa tareas que vienen del mismo transcript
  batch_label     text,                       -- "Reunión Qualytech · lunes 23"
  created_at      timestamptz not null default now(),
  completed_at    timestamptz
);

create index on tasks (status, scheduled_for);
create index on tasks (status, due_before);
```

**Seed de proyectos:**

| slug | name | group | color (claro) | color_dark |
|---|---|---|---|---|
| qualytech | Qualytech | qualytech | `#2747C9` | `#8197F5` |
| ruralia | Ruralia | cuantiva | `#3A746B` | `#6DBAA9` |
| cuantiva | Cuantiva | cuantiva | `#5F40A1` | `#A88CE6` |
| beatriz | Beatriz | cuantiva | `#761232` | `#E57C98` |

El grupo Cuantiva usa `#6E4BB8` (claro) y `#A88CE6` (oscuro) solo en el chip de filtro "Todo Cuantiva".

**Ranking:** al crear, `rank = max(rank del día) + 1`. Al reordenar, recalcular los `rank` del día en una transacción.

---

## 3. Pantallas y layout

### 3.1 Escritorio (página principal `/`)

Contenedor centrado con `max-width: 1160px`, padding de 40px arriba y 24px a los lados, y 24px de separación entre secciones. De arriba hacia abajo:

1. **Encabezado**
   - Izquierda: "Jueves · semana 48" (14px, gris), luego "26 de noviembre" (36px, 700, `letter-spacing: -0.02em`) y un resumen "5 pendientes para hoy · 2 vencen antes del lunes" (15px).
   - Derecha: botón píldora "Semana" (ícono de calendario, abre la vista de semana), **botón de tema (sol/luna)** y avatar circular "F" de 44px. El menú del avatar tiene "Salir".
2. **Barra de agregar** (tarjeta blanca, radio 24px, padding 20px)
   - Input grande (52px de alto, radio 16px, fondo gris suave) con ícono "+" y el placeholder `Qué hay que hacer… ej. «validar formulario Beatriz, para mañana»`, más el botón negro "Agregar" (52px, radio 16px).
   - Fila de chips (36px, píldora): proyectos con punto de color · separador · etiqueta "¿Para cuándo?" · Hoy / Mañana / Esta semana / Próxima semana / Fecha · a la derecha, el texto gris "o mándaselo a Grokbot".
   - Chip de proyecto seleccionado: borde y texto del color del proyecto con fondo tinte. Chip de cuándo seleccionado: negro con texto blanco.
   - **Recordar el último proyecto elegido.** Enter = agregar. El campo se limpia y conserva el foco.
   - Parseo ligero opcional del texto: palabras "hoy", "mañana", "antes del lunes", "esta semana", "próxima semana", "urge" y `#ruralia`, `#beatriz`, etc. preseleccionan los chips en vivo.
3. **De Grokbot · por acomodar** (franja a todo lo ancho, fondo `#18181B`, radio 24px, padding 16px). **Solo se muestra si hay tareas en inbox.**
   - Encabezado: ícono de bot en un cuadro de 32px, "De Grokbot · por acomodar", subtítulo gris con el `batch_label` y un botón "Aceptar todo" (contorno).
   - Grid `repeat(auto-fit, minmax(260px, 1fr))` con 8px de separación. Cada tarjeta (`#26262B`, radio 16px) lleva el título, la sugerencia "→ esta semana" y un botón circular blanco de 36px con ✓ para aceptar. Clic en la tarjeta abre el selector para cambiar el cuándo o descartar.
   - Si hay varios lotes, agrupar por `batch_label`.
4. **Filtros** (fila de chips de 36px): Todo · Qualytech · etiqueta pequeña "CUANTIVA" · Todo Cuantiva · Ruralia · Cuantiva · Beatriz. Activo = negro. El filtro afecta Hoy, el Backlog y los puntos de la semana. Se guarda en la URL (`?p=ruralia`).
5. **Cuerpo en 2 columnas** (flex-wrap; en celular se apilan)
   - **Hoy** (`flex: 999 1 560px`, tarjeta blanca, radio 24px, padding 8px). Encabezado "Hoy" y, a la derecha, "ordenado por prioridad". Cada fila (padding 14px 16px, radio 16px, hover con fondo `#FAFAF8`) lleva:
     - número de prioridad gris;
     - círculo de 26px con borde de 2px del color del proyecto (relleno y con ✓ cuando está hecha);
     - título de 15px/500;
     - metadatos de 12px: píldora del proyecto (tinte de fondo y texto del color), "🔒 Acordado" (ícono SVG, no emoji), "⏱ Quedan N días" (naranja con 2 días o menos) `#B4440E` y `source_note` en gris;
     - botón píldora "Mañana →".

     Estado vacío: "Nada de este proyecto para hoy." (con filtro) o "Nada pendiente para hoy." (sin filtro).
   - **Columna derecha** (`flex: 1 1 320px`), 2 tarjetas apiladas:
     - **Backlog:** cada item tiene un bloque de fecha de 48px (radio 14px, fondo gris) con día abreviado y número, el título, "● Proyecto", "Quedan N días" y un botón "← Hoy".
6. **Tu semana:** título y rango "23 – 27 nov". Grid `repeat(auto-fit, minmax(150px, 1fr))` con 12px de separación. Tarjetas con radio 20px, padding 16px y alto mínimo de 120px:
   - días pasados: fondo `#EAEAE6`, texto atenuado;
   - hoy: fondo `#18181B`, texto blanco;
   - días futuros: blanco;
   - próxima semana: blanco con borde punteado `#C9C9C2`;
   - puntos de 10px de color por tarea, abajo.

### 3.2 Celular (< 640px)

- Encabezado compacto: "Jueves" y "26 nov" (28px), más el avatar.
- Tira de 5 días (grid de 5 columnas, radio 14px) con el conteo por día. Hoy en negro.
- Filtros en una fila con scroll horizontal.
- Tarjeta "Hoy" con la misma fila de tarea pero sin el número de prioridad ni el botón "Mañana" (ese queda en swipe a la izquierda o en un menú largo).
- "De Grokbot" se convierte en una tarjeta colapsable arriba de "Hoy": "3 por acomodar", y al tocarla se expande.
- **Barra de agregar flotante** abajo (fija, blanca, radio 20px, sombra `0 10px 30px rgba(24,24,27,.12)`). Al enfocarla se abre una hoja inferior (bottom sheet) con los chips de proyecto y "¿Para cuándo?".
- Todos los objetivos táctiles miden al menos 44px.

### 3.2b Proyectos (`/proyectos`)

Desde el menú del avatar o el botón "+" junto a los chips de proyecto. Permite agregar un proyecto (nombre, grupo existente o nuevo, color de la paleta o propio), editarlo y archivarlo. El color elegido se ajusta solo para tener contraste 4.5:1 sobre blanco (`color`) y sobre la superficie oscura (`color_dark`), con vista previa en ambos temas. Los archivados no salen al agregar, en filtros ni para Grokbot, pero sus tareas se conservan. El seed solo crea los proyectos iniciales si no existen, así que los cambios hechos en la app se respetan en cada deploy.

### 3.3 Vista Semana (`/semana`)

Botón "Semana" del encabezado. 5 columnas de lunes a viernes más "Sin día" (tareas con solo `due_before`). Se pueden arrastrar tareas entre días. Usa el mismo estilo de fila, en versión compacta. Lleva navegación ‹ semana › y la misma barra de filtros.

---

## 4. Sistema visual

### 4.1 Tipografía

- **Inter** (400, 500, 600, 700) vía `next/font/google`. Sin serifas.
- Escala: 36 / 28 (celular) / 18 / 16 / 15 / 14 / 13 / 12 / 11.
- Títulos de sección: 16–18px, peso 600. Cuerpo de tarea: 15px, peso 500.

### 4.2 Forma y espacio

- Radios: tarjetas de sección 24px, filas e items 14–16px, inputs y botones grandes 16px, chips y botones pequeños en píldora (999px), tarjetas de la semana 20px.
- Sombra de tarjeta (solo modo claro): `0 1px 2px rgba(24,24,27,.04), 0 8px 24px rgba(24,24,27,.04)`.
- Separaciones: 24px entre secciones, 12–16px dentro de las tarjetas, 6–8px entre chips.
- Íconos: SVG de trazo de 2px (Lucide va perfecto: `plus`, `lock`, `clock`, `calendar`, `arrow-right`, `check`, `bot`, `sun`, `moon`). **Nunca emojis.**

### 4.3 Tokens de color: claro y oscuro

Implementar como variables CSS en `:root` y `.dark`, y exponerlas en Tailwind (`bg-surface`, `text-muted`, etc.).

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--bg` | `#F4F4F1` | `#0E0E10` | fondo de la página |
| `--surface` | `#FFFFFF` | `#18181B` | tarjetas |
| `--surface-2` | `#F4F4F1` | `#222226` | input, items internos, bloque de fecha |
| `--surface-hover` | `#FAFAF8` | `#1F1F23` | hover de fila |
| `--border` | `#E4E4DF` | `#2E2E33` | bordes de chips y botones secundarios |
| `--border-dashed` | `#C9C9C2` | `#3F3F46` | tarjeta de la próxima semana |
| `--text` | `#18181B` | `#F4F4F5` | texto principal |
| `--text-2` | `#52525B` | `#B4B4BB` | texto secundario |
| `--text-3` | `#66666E` | `#8E8E97` | etiquetas y metadatos (mínimo 4.5:1) |
| `--text-done` | `#8A8A92` | `#6B6B73` | tarea completada (tachada) |
| `--primary` | `#18181B` | `#F4F4F5` | botón Agregar, chip activo, tarjeta de hoy |
| `--on-primary` | `#FFFFFF` | `#18181B` | texto sobre primary |
| `--past-day` | `#EAEAE6` | `#1A1A1D` | tarjetas de días pasados |
| `--warn` | `#B4440E` | `#F0915A` | "Antes del lunes", vencidas |
| `--grok-bg` | `#18181B` | `#1C1B24` | franja de Grokbot |
| `--grok-card` | `#26262B` | `#272533` | tarjetas de Grokbot |
| `--grok-border` | `transparent` | `#353247` | borde de la franja en oscuro |
| `--shadow` | sombra de arriba | `none` | en oscuro, separar con `--border` de 1px |

**Colores de proyecto.** En oscuro se usa `color_dark` para texto y puntos, y el tinte de fondo es el color al 16% de opacidad.

| Proyecto | Texto/punto claro | Tinte claro | Texto/punto oscuro | Tinte oscuro |
|---|---|---|---|---|
| Qualytech | `#2747C9` | `#ECEFFC` | `#8197F5` | `rgba(129,151,245,.16)` |
| Ruralia | `#3A746B` | `#E9F2EF` | `#6DBAA9` | `rgba(109,186,169,.16)` |
| Cuantiva | `#5F40A1` | `#F0ECF8` | `#A88CE6` | `rgba(168,140,230,.16)` |
| Beatriz | `#761232` | `#F7EBEE` | `#E57C98` | `rgba(229,124,152,.16)` |

> El vino de Beatriz (`#761232`) y el azul de Qualytech no se leen sobre fondo oscuro. Por eso existe `color_dark`: **nunca usar el color base sobre `--surface` oscuro.**

### 4.4 Reglas del modo oscuro

- Toggle sol/luna en el encabezado con 3 estados: Sistema → Claro → Oscuro. Por defecto, el del sistema (`prefers-color-scheme`).
- Implementar con `next-themes` (`attribute="class"`) y Tailwind `darkMode: 'class'`. Guardar la preferencia (next-themes usa localStorage y script inline, así no hay parpadeo al cargar).
- Elementos "invertidos" del modo claro (botón Agregar, chip activo, tarjeta de hoy en la semana): en oscuro pasan a **claro sobre oscuro**. Usar `--primary` y `--on-primary`, no hex fijos.
- La franja de Grokbot en oscuro **no** debe verse igual que las tarjetas normales. Lleva fondo `--grok-bg` con un ligero tinte violeta y borde `--grok-border` de 1px para que siga destacando como "bandeja de entrada".
- Los círculos de completar llevan borde `color_dark` y, ya completados, relleno `color_dark` con ✓ en `#18181B`.
- Sin sombras en oscuro. La separación entre superficies se logra con el escalón `--bg` → `--surface` → `--surface-2` y bordes sutiles.
- Verificar el contraste de texto en ambos temas: mínimo 4.5:1 en texto normal y 3:1 en texto de 24px o más.

### 4.5 Accesibilidad e interacción

- Botones reales (`<button>`), con `aria-label` en los que solo tienen ícono (completar, aceptar sugerencia, tema).
- Foco visible: `outline: 2px solid var(--text); outline-offset: 2px`.
- Transiciones cortas (150ms) en hover y en el cambio de tema. Al completar una tarea, animar el tachado y bajarla al final de la lista.
- Optimistic UI en completar, mover y reordenar (con Server Actions y `useOptimistic`).
- Atajos de teclado: `N` o `/` enfocan el input de agregar; `1`–`4` eligen proyecto mientras el input está enfocado.

---

## 5. API y MCP para Grokbot

### 5.1 Autenticación

- App web: un solo usuario con contraseña en `.env` (`APP_PASSWORD`, hasheada) y cookie de sesión httpOnly firmada. Middleware que protege todo excepto `/login` y `/api/mcp`.
- MCP y API: header `Authorization: Bearer <MCP_TOKEN>` (variable de entorno).

### 5.2 Servidor MCP

- Endpoint `POST /api/mcp` con transporte **Streamable HTTP**, usando `@modelcontextprotocol/sdk` (o `mcp-handler` de Vercel, que también corre en Node propio).
- Todas las fechas aceptan ISO (`2026-11-27`) **o** palabras: `hoy`, `mañana`, `antes del lunes` / `esta semana` (límite el lunes siguiente), `proxima semana`, `viernes`. El servidor las resuelve con la zona `America/Mexico_City`.
- Los proyectos se aceptan por slug o nombre, sin importar mayúsculas ni acentos (`qualytech`, `Qualitech`, `ruralia`, `beatriz`, `cuantiva`).

| Tool | Parámetros | Hace |
|---|---|---|
| `list_projects` | — | Devuelve los proyectos con slug, nombre y grupo. |
| `add_task` | `title`, `project`, `when?`, `due_before?`, `is_fixed?`, `note?`, `source_note?` | Crea la tarea directo en `todo` (para cuando yo le digo "agrega X para mañana"). |
| `suggest_tasks` | `batch_label`, `source` (`meeting` o `message`), `tasks: [{title, project, suggested_when, due_before?, is_fixed?, note?}]` | Crea las tareas en **inbox** (franja "De Grokbot"). Es para transcripts, como la reunión de Qualytech de los lunes. |
| `list_tasks` | `range` (`hoy`, `semana`, `proxima_semana`, `vencidas`, `inbox`), `project?` | Lista las tareas con id, título, proyecto, fechas, pactado y rank. |
| `reschedule_task` | `id`, `when?`, `due_before?` | Mueve la tarea de día o cambia su fecha límite. |
| `set_priority` | `id`, `position` (1 = primera del día) | Reordena dentro de su día. |
| `update_task` | `id`, `title?`, `project?`, `is_fixed?`, `note?` | Edita campos. |
| `complete_task` | `id` | Marca como hecha. |
| `get_day_summary` | `date?` | Texto corto para responder "¿qué tengo hoy?": pendientes por proyecto, lo que vence y lo pactado. |

Cada tool regresa JSON más un texto corto en español confirmando lo hecho (ej. "Agregué «Validar etiquetas Princel» a Qualytech para mañana, pactado").

**Prompt sugerido para Grokbot (transcripts de los lunes):**
> Del transcript, extrae lo que hay que dejar listo esta semana y lo que se va a tocar la próxima. Usa `suggest_tasks` con `batch_label = "Reunión Qualytech · <día> <fecha>"`. Marca `is_fixed = true` lo que se acordó explícitamente. Para lo de "la próxima semana" usa `suggested_when = "proxima semana"`.

### 5.3 REST (opcional, para atajos de iOS)

`POST /api/tasks` y `PATCH /api/tasks/:id` con el mismo esquema que `add_task` y `update_task`, protegidos con Bearer.

---

## 6. Estructura sugerida

```
app/
  layout.tsx            # Inter, ThemeProvider (next-themes), tokens
  page.tsx              # vista Hoy (server component + server actions)
  semana/page.tsx
  login/page.tsx
  api/mcp/route.ts      # servidor MCP
  api/tasks/route.ts
components/
  QuickAdd.tsx  GrokInbox.tsx  FilterBar.tsx  TodayList.tsx  TaskRow.tsx
  DueSoon.tsx  FixedNextWeek.tsx  WeekStrip.tsx  ThemeToggle.tsx  TaskDrawer.tsx
lib/
  db.ts  schema.ts  dates.ts (resolver "hoy/mañana/viernes", días hábiles, TZ)
  queries.ts  actions.ts  mcp-tools.ts
drizzle/                # migraciones + seed de proyectos
docker-compose.yml      # app + postgres:16, volumen persistente
```

**Variables de entorno:** `DATABASE_URL`, `APP_PASSWORD_HASH`, `SESSION_SECRET`, `MCP_TOKEN`, `TZ=America/Mexico_City`.

---

## 7. Criterios de aceptación

- [ ] Agregar una tarea con título, proyecto y cuándo toma un input + Enter, y aparece al instante en la sección correcta.
- [ ] "Esta semana" deja la tarea en el Backlog con su fecha límite y aparece sola en "Hoy" el día que vence.
- [ ] Lo no terminado ayer aparece hoy, marcado como atrasado.
- [ ] El botón "Mañana" mueve la tarea al siguiente día hábil y pide confirmación si está acordada con alguien.
- [ ] Reordenar por arrastre persiste el `rank`.
- [ ] Los filtros por proyecto y por "Todo Cuantiva" afectan todas las secciones.
- [ ] La franja de Grokbot solo existe si hay inbox. Aceptar y "Aceptar todo" aplican la sugerencia.
- [ ] Grokbot puede crear, sugerir, listar, mover, reordenar y completar tareas por MCP con Bearer token.
- [ ] El modo oscuro cubre todas las pantallas, sin parpadeo al cargar, y los colores de proyecto son legibles (usa `color_dark`).
- [ ] En celular funciona con la barra de agregar flotante y sin scroll horizontal (salvo la fila de filtros).
