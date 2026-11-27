import { defineConfig } from "drizzle-kit";
import { loadEnvFile } from "./db/load-env";

loadEnvFile();

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://kanban:kanban@localhost:5432/kanban",
  },
});
