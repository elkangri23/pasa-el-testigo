import { Injectable, OnApplicationShutdown } from "@nestjs/common";
import { performance } from "node:perf_hooks";
import { Pool, PoolClient } from "pg";
import { databaseQueryContext } from "./database-query-context";

interface QueryAttribution {
  calls: number;
  errors: number;
  totalMs: number;
  maxMs: number;
}

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly pool: Pool;
  private readonly attributionEnabled = process.env.DB_QUERY_ATTRIBUTION === "1";
  private readonly queryAttribution = new Map<string, QueryAttribution>();

  constructor() {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 2000
    });
    if (this.attributionEnabled) {
      pool.on("connect", (client) => this.instrumentClient(client));
    }
    pool.on("error", () => {
      process.stderr.write("A PostgreSQL connection was lost.\n");
    });
    this.pool = pool;
  }

  private instrumentClient(client: PoolClient): void {
    const originalQuery = client.query;
    client.query = new Proxy(originalQuery, {
      apply: (target, _thisArgument, argumentsList: Parameters<PoolClient["query"]>) => {
        const taggedArguments = this.tagQuery(argumentsList);
        return this.measureQuery(() => Reflect.apply(target, client, taggedArguments));
      }
    });
  }

  private tagQuery(argumentsList: Parameters<PoolClient["query"]>): Parameters<PoolClient["query"]> {
    const operation = databaseQueryContext.getStore()?.operation;
    const [query, ...remainingArguments] = argumentsList;
    if (!operation || typeof query !== "string") return argumentsList;

    // El sondeo de auditoría extrae esta etiqueta fija de controlador/método/fase desde pg_stat_activity.query.
    return [`/*t32:${operation}*/ ${query}`, ...remainingArguments] as Parameters<PoolClient["query"]>;
  }

  private measureQuery<T>(execute: () => T): T {
    const operation = databaseQueryContext.getStore()?.operation ?? "fuera_de_peticion";
    const started = performance.now();
    const record = (error: boolean): void => {
      const current = this.queryAttribution.get(operation) ?? { calls: 0, errors: 0, totalMs: 0, maxMs: 0 };
      const elapsedMs = performance.now() - started;
      current.calls++;
      if (error) current.errors++;
      current.totalMs += elapsedMs;
      current.maxMs = Math.max(current.maxMs, elapsedMs);
      this.queryAttribution.set(operation, current);
    };

    let result: T;
    try {
      result = execute();
    } catch (error) {
      record(true);
      throw error;
    }

    if (result && typeof result === "object" && "then" in result && typeof result.then === "function") {
      return Promise.resolve(result as PromiseLike<unknown>).then(
        (value) => { record(false); return value; },
        (error: unknown) => { record(true); throw error; }
      ) as T;
    }

    record(false);
    return result;
  }

  async isAvailable(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
    if (this.attributionEnabled) {
      const operations = [...this.queryAttribution.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([operation, stats]) => ({
          operation,
          calls: stats.calls,
          errors: stats.errors,
          totalMs: Number(stats.totalMs.toFixed(2)),
          averageMs: Number((stats.totalMs / stats.calls).toFixed(2)),
          maxMs: Number(stats.maxMs.toFixed(2))
        }));
      process.stdout.write(`${JSON.stringify({ kind: "database-query-attribution", operations })}\n`);
    }
  }
}
