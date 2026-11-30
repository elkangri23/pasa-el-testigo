import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Controller, Get, Injectable, Module, OnApplicationShutdown, Res } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Pool } from "pg";
import type { Response } from "express";
import type { HealthResponse, LivenessResponse, ReadinessResponse } from "@relevame/contracts";

const localEnvironment = resolve(__dirname, "../../../.env");

if (existsSync(localEnvironment)) {
  process.loadEnvFile(localEnvironment);
}

@Injectable()
class DatabaseService implements OnApplicationShutdown {
  private readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 2000
  });

  constructor() {
    this.pool.on("error", () => {
      process.stderr.write("A PostgreSQL connection was lost.\n");
    });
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
  }
}

@Controller()
class AppController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  getStatus(): HealthResponse {
    return {
      service: "pasa-el-testigo-api",
      status: "ready"
    };
  }

  @Get("health/live")
  getLiveness(): LivenessResponse {
    return {
      service: "pasa-el-testigo-api",
      status: "ok"
    };
  }

  @Get("health/ready")
  async getReadiness(@Res() response: Response): Promise<Response> {
    const databaseIsAvailable = await this.database.isAvailable();
    const body: ReadinessResponse = {
      service: "pasa-el-testigo-api",
      status: databaseIsAvailable ? "ready" : "not_ready",
      database: databaseIsAvailable ? "up" : "down"
    };

    return response.status(databaseIsAvailable ? 200 : 503).json(body);
  }
}

@Module({
  controllers: [AppController],
  providers: [DatabaseService]
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api/v1");
  const port = Number(process.env.API_PORT ?? 3001);
  const host = process.env.API_HOST ?? "127.0.0.1";
  await app.listen(port, host);
}

void bootstrap();
