import { loadEnvFile } from "./load-env";
import { getDb, getPool } from "./index";
import { projects } from "./schema";

loadEnvFile();

const rows = [
  { slug: "qualytech", name: "Qualytech", groupSlug: "qualytech", color: "#2747C9", colorDark: "#8197F5", sort: 1 },
  { slug: "ruralia", name: "Ruralia", groupSlug: "cuantiva", color: "#3A746B", colorDark: "#6DBAA9", sort: 2 },
  { slug: "cuantiva", name: "Cuantiva", groupSlug: "cuantiva", color: "#5F40A1", colorDark: "#A88CE6", sort: 3 },
  { slug: "beatriz", name: "Beatriz", groupSlug: "cuantiva", color: "#761232", colorDark: "#E57C98", sort: 4 },
];

async function main() {
  const db = getDb();
  for (const row of rows) {
    await db
      .insert(projects)
      .values(row)
      .onConflictDoUpdate({
        target: projects.slug,
        set: {
          name: row.name,
          groupSlug: row.groupSlug,
          color: row.color,
          colorDark: row.colorDark,
          sort: row.sort,
        },
      });
  }
  console.log("Proyectos listos");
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
