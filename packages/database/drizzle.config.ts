import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schemas/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading",
  },
  schemaFilter: ["*"],
});
