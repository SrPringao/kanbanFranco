import { AppShell } from "./AppShell";

export function BoardSkeleton() {
  const block = "rounded-3xl bg-surface-2 animate-pulse";
  return (
    <AppShell className="mx-auto flex max-w-[1160px] flex-col gap-6 px-4 pt-6 sm:px-6 sm:pt-10">
      <div aria-busy="true" aria-label="Cargando" className="contents">
      <div className="h-24 w-72 rounded-2xl bg-surface-2 animate-pulse" />
      <div className={`${block} h-32`} />
      <div className="flex flex-wrap gap-6">
        <div className={`${block} h-80`} style={{ flex: "999 1 560px" }} />
        <div className={`${block} h-80`} style={{ flex: "1 1 320px" }} />
      </div>
      </div>
    </AppShell>
  );
}
