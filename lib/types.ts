export type TaskStatus = "inbox" | "todo" | "done";
export type TaskSource = "manual" | "grokbot" | "meeting" | "message";

export type Project = {
  id: number;
  slug: string;
  name: string;
  groupSlug: string;
  color: string;
  colorDark: string;
  sort: number;
  archived: boolean;
};

export type Suggestion = {
  scheduled_for?: string | null;
  due_before?: string | null;
  label: string;
};

export type ChecklistItem = { id: string; text: string; done: boolean };

export type Task = {
  id: string;
  title: string;
  note: string | null;
  checklist: ChecklistItem[];
  projectId: number;
  status: TaskStatus;
  scheduledFor: string | null;
  dueBefore: string | null;
  isFixed: boolean;
  rank: number;
  source: TaskSource;
  sourceNote: string | null;
  suggestedWhen: Suggestion | null;
  batchId: string | null;
  batchLabel: string | null;
  createdAt: string;
  /** Día (zona de la app) en que se completó. */
  completedOn: string | null;
};

/** Filtro de la barra: todo, un grupo o un proyecto. */
export type Filter = { kind: "all" } | { kind: "group"; slug: string } | { kind: "project"; slug: string };

export type Board = {
  today: string;
  projects: Project[];
  tasks: Task[];
};
