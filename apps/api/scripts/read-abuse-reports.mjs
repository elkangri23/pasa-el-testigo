import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../../..");
const require = createRequire(import.meta.url);
if (process.env.DATABASE_URL === undefined && process.loadEnvFile) {
  process.loadEnvFile(resolve(repositoryRoot, ".env"));
}

const args = process.argv.slice(2).filter((arg) => arg !== "--");
const limitArg = args.find((arg) => arg.startsWith("--limit="))?.slice("--limit=".length) ?? "20";
const limit = Number(limitArg);
if (args.some((arg) => !arg.startsWith("--limit=")) || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
  process.stderr.write("Uso: pnpm abuse:reports [--limit=1..100]\n");
  process.exitCode = 2;
} else {
  const { Pool } = require("pg");
  const { FieldEncryption } = await import("../dist/crypto/field-encryption.js");
  const encryption = FieldEncryption.fromEnvironment();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
  try {
    const result = await pool.query(
      `SELECT id, invitation_id, category, details_ciphertext, created_at
       FROM abuse_reports WHERE expires_at > clock_timestamp()
       ORDER BY created_at, id LIMIT $1`, [limit]
    );
    const reports = result.rows.map((row) => ({
      id: row.id,
      invitationId: row.invitation_id,
      category: row.category,
      details: row.details_ciphertext ? encryption.decrypt(row.details_ciphertext, `abuse_reports:${row.id}:details`) : null,
      createdAt: row.created_at.toISOString()
    }));
    process.stdout.write(JSON.stringify(reports, null, 2) + "\n");
  } catch {
    process.stderr.write("No se han podido consultar las denuncias. Revisa las credenciales y claves en un terminal autorizado.\n");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
