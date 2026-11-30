import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryEnvironment = resolve(scriptDirectory, "../../../.env");

if (existsSync(repositoryEnvironment) && process.loadEnvFile) {
  process.loadEnvFile(repositoryEnvironment);
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  process.stderr.write("DATABASE_URL is required to rotate encrypted values.\n");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const { FieldEncryption } = require("../dist/crypto/field-encryption.js");
const cipher = FieldEncryption.fromEnvironment();
const { Pool } = pg;
const pool = new Pool({ connectionString, connectionTimeoutMillis: 2000 });
const batchSize = 100;
const requestedLimit = process.argv.find((argument) => argument.startsWith("--limit="));
const limit = requestedLimit ? Number(requestedLimit.slice("--limit=".length)) : Number.POSITIVE_INFINITY;
let lastId = "00000000-0000-0000-0000-000000000000";
let rotatedCount = 0;
let visitedCount = 0;

if ((!Number.isSafeInteger(limit) && limit !== Number.POSITIVE_INFINITY) || limit <= 0) {
  process.stderr.write("The optional row limit must be a positive integer.\n");
  process.exit(1);
}

try {
  while (visitedCount < limit) {
    const pageSize = Math.min(batchSize, limit - visitedCount);
    const page = await pool.query(
      "SELECT id, field_key, encrypted_value FROM sensitive_values WHERE id > $1 ORDER BY id LIMIT $2",
      [lastId, pageSize]
    );

    if (page.rowCount === 0) {
      break;
    }

    for (const row of page.rows) {
      lastId = row.id;
      visitedCount += 1;
      const context = row.id + ":" + row.field_key;
      const replacement = cipher.rotate(row.encrypted_value, context);

      if (replacement === row.encrypted_value) {
        continue;
      }

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const updated = await client.query(
          "UPDATE sensitive_values SET encrypted_value = $2, updated_at = now() WHERE id = $1 AND encrypted_value = $3",
          [row.id, replacement, row.encrypted_value]
        );
        await client.query("COMMIT");
        rotatedCount += updated.rowCount ?? 0;
      } catch {
        await client.query("ROLLBACK");
        throw new Error("A sensitive value could not be rotated.");
      } finally {
        client.release();
      }
    }
  }

  process.stdout.write(
    "Visited " + visitedCount + " encrypted values and rotated " + rotatedCount + ".\n"
  );
} catch {
  process.stderr.write("Key rotation stopped safely. Rerun it after correcting the issue.\n");
  process.exitCode = 1;
} finally {
  await pool.end();
}
