import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryEnv = resolve(scriptDirectory, "../../../.env");

if (existsSync(repositoryEnv)) {
  process.loadEnvFile(repositoryEnv);
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  process.stderr.write("DATABASE_URL is required to run database migrations.\n");
  process.exitCode = 1;
} else {
  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query("SELECT pg_advisory_lock(7331040201)");
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = (await readdir(join(scriptDirectory, "../migrations")))
      .filter((file) => /^\d{4}_[a-z0-9_-]+\.sql$/.test(file))
      .sort();

    for (const file of files) {
      const version = file.slice(0, -4);
      const alreadyApplied = await client.query(
        "SELECT 1 FROM schema_migrations WHERE version = $1",
        [version]
      );

      if (alreadyApplied.rowCount) {
        continue;
      }

      const migration = await readFile(join(scriptDirectory, "../migrations", file), "utf8");

      try {
        await client.query("BEGIN");
        await client.query(migration);
        await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
        await client.query("COMMIT");
      } catch {
        await client.query("ROLLBACK");
        throw new Error("Migration transaction failed.");
      }

      process.stdout.write("Applied migration " + version + ".\n");
    }

    process.stdout.write("Database migrations are up to date.\n");
  } catch {
    process.stderr.write("Database migration failed. Check PostgreSQL availability and migration files.\n");
    process.exitCode = 1;
  } finally {
    await client.query("SELECT pg_advisory_unlock(7331040201)").catch(() => {});
    client.release();
    await pool.end();
  }
}
