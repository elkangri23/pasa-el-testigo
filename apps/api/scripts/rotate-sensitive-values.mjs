import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../../..");
const repositoryEnvironment = resolve(repositoryRoot, ".env");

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
const photoDirectory = resolve(repositoryRoot, process.env.PHOTO_STORAGE_PATH ?? ".data/photos");
const requestedLimit = process.argv.find((argument) => argument.startsWith("--limit="));
const limit = requestedLimit ? Number(requestedLimit.slice("--limit=".length)) : Number.POSITIVE_INFINITY;
let lastId = "00000000-0000-0000-0000-000000000000";
let rotatedCount = 0;
let visitedCount = 0;
let rotatedPhotos = 0;
let rotatedExchanges = 0;

if ((!Number.isSafeInteger(limit) && limit !== Number.POSITIVE_INFINITY) || limit <= 0) {
  process.stderr.write("The optional row limit must be a positive integer.\n");
  process.exit(1);
}

try {
  while (true) {
    const page = await pool.query(
      "SELECT id, field_key, encrypted_value FROM sensitive_values WHERE id > $1 ORDER BY id LIMIT $2",
      [lastId, batchSize]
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
      if (rotatedCount >= limit) break;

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
    if (page.rowCount < batchSize || rotatedCount >= limit) break;
  }

  const exchanges = await pool.query("SELECT id, exchange_ciphertext FROM handoffs WHERE exchange_ciphertext <> '' ORDER BY id");
  for (const row of exchanges.rows) {
    if (rotatedCount + rotatedExchanges >= limit) break;
    visitedCount += 1;
    const replacement = cipher.rotate(row.exchange_ciphertext, "handoffs:" + row.id + ":exchange");
    if (replacement === row.exchange_ciphertext) continue;
    const updated = await pool.query(
      "UPDATE handoffs SET exchange_ciphertext = $2 WHERE id = $1 AND exchange_ciphertext = $3",
      [row.id, replacement, row.exchange_ciphertext]
    );
    rotatedExchanges += updated.rowCount ?? 0;
  }

  const assetDetails = await pool.query("SELECT id, asset_details_ciphertext FROM handoffs WHERE asset_details_ciphertext <> '' ORDER BY id");
  let rotatedAssetDetails = 0;
  for (const row of assetDetails.rows) {
    if (rotatedCount + rotatedExchanges + rotatedAssetDetails >= limit) break;
    visitedCount += 1;
    const replacement = cipher.rotate(row.asset_details_ciphertext, "handoffs:" + row.id + ":asset-details");
    if (replacement === row.asset_details_ciphertext) continue;
    const updated = await pool.query(
      "UPDATE handoffs SET asset_details_ciphertext = $2 WHERE id = $1 AND asset_details_ciphertext = $3",
      [row.id, replacement, row.asset_details_ciphertext]
    );
    rotatedAssetDetails += updated.rowCount ?? 0;
  }

  const photos = await pool.query("SELECT id FROM photos ORDER BY id");
  for (const photo of photos.rows) {
    if (rotatedCount + rotatedExchanges + rotatedAssetDetails + rotatedPhotos >= limit) break;
    visitedCount += 1;
    const path = resolve(photoDirectory, photo.id + ".enc");
    const encrypted = await readFile(path);
    const replacement = cipher.rotateBytes(encrypted, "photos:" + photo.id + ":image");
    if (replacement.equals(encrypted)) continue;
    const temporaryPath = resolve(photoDirectory, ".rotation-" + randomUUID() + ".tmp");
    try {
      await writeFile(temporaryPath, replacement, { flag: "wx", mode: 0o600 });
      await rename(temporaryPath, path);
      rotatedPhotos += 1;
    } finally {
      await rm(temporaryPath, { force: true }).catch(() => {});
    }
  }

  process.stdout.write(
    "Visited " + visitedCount + " encrypted values, exchanges, asset details and photos; rotated " + rotatedCount + " values, " + rotatedExchanges + " exchanges, " + rotatedAssetDetails + " asset details and " + rotatedPhotos + " photos.\n"
  );
} catch {
  process.stderr.write("Key rotation stopped safely. Rerun it after correcting the issue.\n");
  process.exitCode = 1;
} finally {
  await pool.end();
}
