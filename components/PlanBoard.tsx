"use client";

import { daySection } from "@/lib/views";
import { Backlog, BACKLOG_ID } from "./Backlog";
import { useBoard } from "./BoardContext";
import { useDrag } from "./DragLayer";
import { DAY_LIST_ID, TodayList } from "./TodayList";

/** Cuerpo en dos columnas: lista del día y, a la derecha, el backlog. */
export function PlanBoard() {
  const { visibleTasks, today, selectedDay } = useBoard();
  const { activeTask, fromBacklog, overId } = useDrag();
  const dayIds = daySection(visibleTasks, selectedDay, today).pending.map((t) => t.id);
  const overList = overId === DAY_LIST_ID || (overId !== null && dayIds.includes(overId));

  return (
    <div className="flex flex-wrap items-start gap-4 sm:gap-6">
      <TodayList dropActive={fromBacklog && overList} />
      {/* min-w-0: sin él, los títulos truncados le imponen su ancho completo y la card se sale
          de la pantalla en el celular. */}
      <div className="min-w-0 max-w-full" style={{ flex: "1 1 320px" }}>
        <Backlog dropActive={!fromBacklog && activeTask !== null && overId === BACKLOG_ID} />
      </div>
    </div>
  );
}
