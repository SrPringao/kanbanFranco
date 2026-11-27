import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProjectsView } from "@/components/ProjectsView";
import { BoardSkeleton } from "@/components/Skeleton";
import { requireSession } from "@/lib/auth";
import { listProjects, openCountsByProject } from "@/lib/tasks";

export const metadata: Metadata = { title: "Proyectos · Semana" };

async function ProjectsData() {
  await connection();
  await requireSession();
  const [projects, counts] = await Promise.all([listProjects(), openCountsByProject()]);
  return <ProjectsView projects={projects} openCounts={Object.fromEntries(counts)} />;
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <ProjectsData />
    </Suspense>
  );
}
