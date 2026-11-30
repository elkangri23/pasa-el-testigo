import { existsSync } from "node:fs";
import { readdir, rm, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../../..");
const localEnvironment = resolve(repositoryRoot, ".env");
if (process.env.DATABASE_URL === undefined && process.loadEnvFile) {
  try { process.loadEnvFile(localEnvironment); } catch { /* Compose supplies environment variables directly. */ }
}
if (!process.env.DATABASE_URL) {
  process.stderr.write("DATABASE_URL is required to prune orphan photos.\n");
  process.exit(1);
}

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2000 });
const directory = resolve(repositoryRoot, process.env.PHOTO_STORAGE_PATH ?? ".data/photos");
const photoName = /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.enc$/i;
let removed = 0;
let missing = 0;

try {
  if (!existsSync(directory)) {
    process.stdout.write("Photo store is empty; removed 0 orphan files.\n");
  } else {
    const rows = await pool.query("SELECT id FROM photos");
    const referenced = new Set(rows.rows.map((row) => row.id.toLowerCase()));
    for (const name of await readdir(directory)) {
      const match = photoName.exec(name);
      if (!match || referenced.has(match[1].toLowerCase())) continue;
      await rm(resolve(directory, name), { force: true });
      removed += 1;
    }
    for (const id of referenced) {
      try { await stat(resolve(directory, id + ".enc")); } catch { missing += 1; }
    }
    process.stdout.write(`Photo store reconciliation complete: removed ${removed} orphan files; ${missing} referenced files missing.\n`);
    if (missing > 0) process.exitCode = 1;
  }
} catch {
  process.stderr.write("Photo store reconciliation failed.\n");
  process.exitCode = 1;
} finally {
  await pool.end();
}
