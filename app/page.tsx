import { connection } from "next/server";
import { Suspense } from "react";
import { HomeView } from "@/components/HomeView";
import { BoardSkeleton } from "@/components/Skeleton";
import { requireSession } from "@/lib/auth";
import { addDays, isISODate, mondayOf } from "@/lib/dates";
import { appToday, loadBoard } from "@/lib/tasks";

async function HomeData({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection();
  await requireSession();
  const { w } = await searchParams;
  const weekStart = mondayOf(typeof w === "string" && isISODate(w) ? w : appToday());
  // Lo hecho en la semana que se está viendo, para las tarjetas de "Tu semana".
  const board = await loadBoard([{ from: weekStart, to: addDays(weekStart, 4) }]);
  return <HomeView board={board} weekStart={weekStart} />;
}

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <HomeData searchParams={props.searchParams} />
    </Suspense>
  );
}
