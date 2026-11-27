import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BoardSkeleton } from "@/components/Skeleton";
import { WeekView } from "@/components/WeekView";
import { requireSession } from "@/lib/auth";
import { addDays, isISODate, mondayOf } from "@/lib/dates";
import { appToday, loadBoard } from "@/lib/tasks";

export const metadata: Metadata = { title: "Semana · vista de la semana" };

async function WeekData({ searchParams }: { searchParams: PageProps<"/semana">["searchParams"] }) {
  await connection();
  await requireSession();
  const { w } = await searchParams;
  const requested = typeof w === "string" && isISODate(w) ? w : appToday();
  const weekStart = mondayOf(requested);
  const board = await loadBoard([{ from: weekStart, to: addDays(weekStart, 4) }]);
  return <WeekView key={weekStart} board={board} weekStart={weekStart} />;
}

export default function WeekPage(props: PageProps<"/semana">) {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <WeekData searchParams={props.searchParams} />
    </Suspense>
  );
}
