import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createClient } from "../index";

export async function runMigrations(databaseUrl: string) {
  const client = await createClient(databaseUrl);
  try {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const schemas = await import("../schemas");
    const db = drizzle(client, { schema: schemas });
    await migrate(db, { migrationsFolder: "./migrations" });
    console.log("Migrations completed successfully");
  } catch (error) {
    console.error("Migration failed:", error);
    throw error;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  const databaseUrl = process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading";
  runMigrations(databaseUrl).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
