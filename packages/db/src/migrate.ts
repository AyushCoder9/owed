import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

// A preview build shares the production database, so it must never change its shape.
if (process.env.VERCEL && process.env.VERCEL_ENV !== "production") process.exit(0);

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL first");
const pool = new pg.Pool({ connectionString: url, max: 1 });
await migrate(drizzle(pool), { migrationsFolder: new URL("../migrations", import.meta.url).pathname });
await pool.end();
console.log("Database is up to date");
