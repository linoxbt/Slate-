import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "./client.js";

async function main() {
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("migrate: schema is up to date");
  await pool.end();
}

main().catch((err) => {
  console.error("migrate: failed", err);
  process.exit(1);
});
