"use client";

import type { Board } from "@/lib/types";
import { AppShell } from "./AppShell";
import { BoardProvider } from "./BoardContext";
import { DragLayer } from "./DragLayer";
import { FilterBar } from "./FilterBar";
import { GrokInbox } from "./GrokInbox";
import { Header } from "./Header";
import { PlanBoard } from "./PlanBoard";
import { QuickAdd } from "./QuickAdd";
import { TaskDrawer } from "./TaskDrawer";
import { WeekStrip, WeekStripMobile } from "./WeekStrip";
import { WhenPicker } from "./WhenPicker";

export function HomeView({
  board,
  weekStart,
}: {
  board: Board;
  weekStart: string;
}) {
  return (
    <BoardProvider board={board}>
      <DragLayer>
        <AppShell withFab className="mx-auto flex max-w-[1160px] flex-col gap-4 px-4 pb-28 pt-6 sm:gap-6 sm:px-6 sm:pb-16 sm:pt-10">
          <Header />
          <WeekStripMobile weekStart={weekStart} />
          <QuickAdd />
          <GrokInbox />
          <FilterBar />
          <PlanBoard />
          <WeekStrip weekStart={weekStart} />
        </AppShell>
      </DragLayer>
      <TaskDrawer />
      <WhenPicker />
    </BoardProvider>
  );
}
