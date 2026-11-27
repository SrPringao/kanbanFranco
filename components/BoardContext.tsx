"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  startTransition,
  use,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useState,
  type ReactNode,
} from "react";
import {
  acceptAction,
  completeTaskAction,
  createTaskAction,
  deleteTaskAction,
  placeAction,
  planAction,
  reorderAction,
  updateTaskAction,
  type UpdateTaskInput,
} from "@/lib/actions";
import { isISODate, nextBusinessDay, placementFor, type WhenKey } from "@/lib/dates";
import type { Board, Filter, Project, Task } from "@/lib/types";
import { applyOp, matchesFilter, nextRank, type Op } from "@/lib/views";
import { ConfirmDialog } from "./ConfirmDialog";

export type NewTaskInput = {
  title: string;
  projectId: number;
  scheduledFor: string | null;
  dueBefore: string | null;
  isFixed: boolean;
};

export type Placement = { key: WhenKey } | { scheduledFor: string | null; dueBefore: string | null };

type ConfirmRequest = { message: string; confirmLabel: string; onConfirm: () => void };

type BoardContextValue = {
  today: string;
  tasks: Task[];
  visibleTasks: Task[];
  projects: Project[];
  projectsById: Map<number, Project>;
  filter: Filter;
  setFilter: (filter: Filter) => void;
  /** Día que muestra la lista principal (por defecto, hoy). */
  selectedDay: string;
  selectDay: (day: string | null) => void;
  add: (input: NewTaskInput) => void;
  setDone: (id: string, done: boolean) => void;
  update: (id: string, changes: UpdateTaskInput) => void;
  remove: (id: string) => void;
  reorder: (ids: string[]) => void;
  accept: (ids: string[]) => void;
  place: (id: string, placement: Placement) => void;
  moveToDay: (task: Task, day: string | null) => void;
  moveTomorrow: (task: Task) => void;
  /** Del backlog a un día; con orden, queda en esa posición. */
  planTask: (id: string, day: string, orderedIds?: string[]) => void;
  confirm: (request: ConfirmRequest) => void;
  openTask: (id: string) => void;
  closeTask: () => void;
  openTaskId: string | null;
  pickTask: (id: string | null) => void;
  pickTaskId: string | null;
  error: string | null;
  clearError: () => void;
};

const BoardContext = createContext<BoardContextValue | null>(null);

export function useBoard() {
  const value = use(BoardContext);
  if (!value) throw new Error("useBoard fuera de BoardProvider");
  return value;
}

function uuid() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function parseFilter(params: URLSearchParams): Filter {
  const group = params.get("g");
  if (group) return { kind: "group", slug: group };
  const project = params.get("p");
  if (project) return { kind: "project", slug: project };
  return { kind: "all" };
}

export function BoardProvider({ board, children }: { board: Board; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tasks, addOptimistic] = useOptimistic(board.tasks, applyOp);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [pickTaskId, setPickTaskId] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { today, projects } = board;

  const projectsById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const filter = parseFilter(searchParams);
  const dayParam = searchParams.get("d");
  const selectedDay = dayParam && isISODate(dayParam) ? dayParam : today;
  const visibleTasks = tasks.filter((t) => matchesFilter(t, filter, projectsById));

  // Al volver a la pestaña (o pasar la medianoche) se piden datos frescos.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  const run = useCallback(
    (op: Op | Op[], action: () => Promise<void>) => {
      startTransition(async () => {
        for (const item of Array.isArray(op) ? op : [op]) addOptimistic(item);
        try {
          await action();
        } catch (e) {
          setError(e instanceof Error && e.message ? e.message : "No se pudo guardar. Intenta de nuevo.");
          router.refresh();
        }
      });
    },
    [addOptimistic, router],
  );

  const setFilter = useCallback(
    (next: Filter) => {
      const params = new URLSearchParams(searchParams);
      params.delete("p");
      params.delete("g");
      if (next.kind === "project") params.set("p", next.slug);
      if (next.kind === "group") params.set("g", next.slug);
      const query = params.toString();
      window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const selectDay = useCallback(
    (day: string | null) => {
      const params = new URLSearchParams(searchParams);
      if (day && day !== today) params.set("d", day);
      else params.delete("d");
      const query = params.toString();
      window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams, today],
  );

  const add = useCallback(
    (input: NewTaskInput) => {
      const id = uuid();
      const task: Task = {
        id,
        title: input.title,
        note: null,
        checklist: [],
        projectId: input.projectId,
        status: "todo",
        scheduledFor: input.scheduledFor,
        dueBefore: input.dueBefore,
        isFixed: input.isFixed,
        rank: nextRank(tasks, input.scheduledFor, today),
        source: "manual",
        sourceNote: null,
        suggestedWhen: null,
        batchId: null,
        batchLabel: null,
        createdAt: new Date().toISOString(),
        completedOn: null,
      };
      run({ type: "add", task }, () => createTaskAction({ id, ...input }));
    },
    [run, tasks, today],
  );

  const setDone = useCallback(
    (id: string, done: boolean) => run({ type: "complete", id, done, today }, () => completeTaskAction(id, done)),
    [run, today],
  );

  const update = useCallback(
    (id: string, changes: UpdateTaskInput) => {
      const patch: Partial<Task> = { ...changes };
      if (changes.scheduledFor !== undefined) patch.rank = nextRank(tasks, changes.scheduledFor, today);
      run({ type: "patch", id, changes: patch }, () => updateTaskAction(id, changes));
    },
    [run, tasks, today],
  );

  const remove = useCallback(
    (id: string) => {
      setOpenTaskId((current) => (current === id ? null : current));
      run({ type: "remove", id }, () => deleteTaskAction(id));
    },
    [run],
  );

  const reorder = useCallback((ids: string[]) => run({ type: "reorder", ids }, () => reorderAction(ids)), [run]);

  const accept = useCallback(
    (ids: string[]) => {
      const ops: Op[] = [];
      let rankBase = 0;
      for (const id of ids) {
        const task = tasks.find((t) => t.id === id);
        if (!task) continue;
        const s = task.suggestedWhen;
        rankBase += 1;
        ops.push({
          type: "patch",
          id,
          changes: {
            status: "todo",
            scheduledFor: s?.scheduled_for ?? null,
            dueBefore: s?.due_before ?? task.dueBefore,
            rank: nextRank(tasks, s?.scheduled_for ?? null, today) + rankBase,
          },
        });
      }
      run(ops, () => acceptAction(ids));
    },
    [run, tasks, today],
  );

  const place = useCallback(
    (id: string, placement: Placement) => {
      const resolved = "key" in placement ? placementFor(placement.key, today) : placement;
      run(
        {
          type: "patch",
          id,
          changes: {
            status: "todo",
            scheduledFor: resolved.scheduledFor,
            dueBefore: resolved.dueBefore,
            rank: nextRank(tasks, resolved.scheduledFor, today),
          },
        },
        () => placeAction(id, placement),
      );
    },
    [run, tasks, today],
  );

  const confirm = useCallback((request: ConfirmRequest) => setConfirmRequest(request), []);
  const closeTask = useCallback(() => setOpenTaskId(null), []);
  const clearError = useCallback(() => setError(null), []);

  const moveToDay = useCallback(
    (task: Task, day: string | null) => {
      if (task.scheduledFor === day) return;
      const go = () => update(task.id, { scheduledFor: day });
      if (task.isFixed) {
        confirm({ message: "La acordaste con alguien, ¿moverla de todos modos?", confirmLabel: "Moverla", onConfirm: go });
      } else go();
    },
    [confirm, update],
  );

  const planTask = useCallback(
    (id: string, day: string, orderedIds?: string[]) => {
      const ops: Op[] = [{ type: "patch", id, changes: { scheduledFor: day, rank: nextRank(tasks, day, today) } }];
      if (orderedIds?.length) ops.push({ type: "reorder", ids: orderedIds });
      run(ops, () => planAction(id, day, orderedIds));
    },
    [run, tasks, today],
  );

  const moveTomorrow = useCallback(
    (task: Task) => moveToDay(task, nextBusinessDay(today)),
    [moveToDay, today],
  );

  const value: BoardContextValue = {
    today,
    tasks,
    visibleTasks,
    projects,
    projectsById,
    filter,
    setFilter,
    selectedDay,
    selectDay,
    add,
    setDone,
    update,
    remove,
    reorder,
    accept,
    place,
    moveToDay,
    moveTomorrow,
    planTask,
    confirm,
    openTask: setOpenTaskId,
    closeTask,
    openTaskId,
    pickTask: setPickTaskId,
    pickTaskId,
    error,
    clearError,
  };

  return (
    <BoardContext value={value}>
      {children}
      {confirmRequest ? (
        <ConfirmDialog
          message={confirmRequest.message}
          confirmLabel={confirmRequest.confirmLabel}
          onCancel={() => setConfirmRequest(null)}
          onConfirm={() => {
            confirmRequest.onConfirm();
            setConfirmRequest(null);
          }}
        />
      ) : null}
      {error ? (
        <div
          role="alert"
          className="anim-fade fixed inset-x-4 bottom-28 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3 text-sm text-on-primary sm:bottom-6"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-semibold underline">
            Cerrar
          </button>
        </div>
      ) : null}
    </BoardContext>
  );
}
