import { loadEnvFile } from "./load-env";
import { getDb, getPool } from "./index";
import { companies, projects } from "./schema";

loadEnvFile();

const companyRows = [
  { id: "qualytech", name: "Qualytech", color: "#1A3A8A" },
  { id: "cuantiva", name: "Cuantiva", color: "#5F40A1" },
];

const projectRows = [
  { id: "ruralia", companyId: "cuantiva", name: "Ruralia", color: "#3A746B" },
  { id: "cuantiva", companyId: "cuantiva", name: "Cuantiva", color: "#5F40A1" },
  { id: "beatriz", companyId: "cuantiva", name: "Beatriz", color: "#761232" },
];

async function main() {
  const db = getDb();
  for (const company of companyRows) {
    await db.insert(companies).values(company).onConflictDoUpdate({
      target: companies.id,
      set: { name: company.name, color: company.color },
    });
  }
  for (const project of projectRows) {
    await db.insert(projects).values(project).onConflictDoUpdate({
      target: projects.id,
      set: {
        companyId: project.companyId,
        name: project.name,
        color: project.color,
      },
    });
  }
  console.log("Empresas y proyectos listos");
  await getPool().end();
}

main().catch(async (error) => {
  console.error(error);
  try {
    await getPool().end();
  } catch {
    // La conexión no llegó a abrirse.
  }
  process.exit(1);
});
