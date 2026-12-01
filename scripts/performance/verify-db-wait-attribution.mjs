import { createRequire } from "node:module";
import { resolve } from "node:path";

if (process.env.DB_QUERY_ATTRIBUTION !== "1") {
  throw new Error("El sondeo requiere DB_QUERY_ATTRIBUTION=1.");
}

const connectionUrl = new URL(process.env.DATABASE_URL ?? "");
if (!["db", "localhost", "127.0.0.1", "::1"].includes(connectionUrl.hostname)) {
  throw new Error("El sondeo controlado solo se permite contra una base local o el servicio Compose db.");
}

const require = createRequire(resolve(process.cwd(), "apps/api/scripts/verify-registration.mjs"));
const { Pool } = require("pg");
const { DatabaseService } = require(resolve(process.cwd(), "apps/api/dist/database.service.js"));
const { databaseQueryContext } = require(resolve(process.cwd(), "apps/api/dist/database-query-context.js"));

const operation = "T32WaitProbe.run@controlled";
const database = new DatabaseService();
const monitor = new Pool({ connectionString: process.env.DATABASE_URL, application_name: "t32-wait-probe" });
const observations = new Map();
let sampleCount = 0;

async function sampleWait() {
  const { rows } = await monitor.query(
    "SELECT substring(query FROM '/\\*t32:([A-Za-z0-9_.@-]+)\\*/') AS operation, wait_event_type, wait_event FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() AND state = 'active' AND wait_event_type IS NOT NULL AND query LIKE '/*t32:%'"
  );
  for (const row of rows) {
    sampleCount++;
    const key = `${row.operation ?? "sin_atribucion"}|${row.wait_event_type}|${row.wait_event}`;
    observations.set(key, (observations.get(key) ?? 0) + 1);
  }
}

const timer = setInterval(() => { void sampleWait().catch(() => {}); }, 50);
try {
  await databaseQueryContext.run({ operation }, () => database.pool.query("SELECT pg_sleep(2)"));
} finally {
  clearInterval(timer);
  await sampleWait();
  await monitor.end();
  await database.onApplicationShutdown();
}

const waitEvents = [...observations.entries()].map(([key, samples]) => {
  const [observedOperation, waitEventType, waitEvent] = key.split("|");
  return { operation: observedOperation, waitEventType, waitEvent, samples };
});
const result = { kind: "database-wait-attribution-probe", wait: "Timeout/PgSleep", sampleIntervalMs: 50, sampleCount, waitEvents };
process.stdout.write(`${JSON.stringify(result)}\n`);

if (!waitEvents.some((event) => event.operation === operation && event.waitEventType === "Timeout" && event.waitEvent === "PgSleep")) {
  process.exitCode = 1;
}
