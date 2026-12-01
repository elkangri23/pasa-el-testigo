import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Controller, Get, Module, Res } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NextFunction, Request, Response } from "express";
import type { HealthResponse, LivenessResponse, ReadinessResponse } from "@relevame/contracts";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database.module";
import { DatabaseService } from "./database.service";
import { CardsModule } from "./cards/cards.module";
import { HandoffsModule } from "./handoffs/handoffs.module";
import { InvitationsModule } from "./invitations/invitations.module";
import { ExportsModule } from "./exports/exports.module";
import { RetentionModule } from "./retention/retention.module";
import { DatabaseQueryAttributionInterceptor } from "./database-query-attribution.interceptor";

const localEnvironment = resolve(__dirname, "../../../.env");

if (existsSync(localEnvironment)) {
  process.loadEnvFile(localEnvironment);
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

@Module({ imports: [DatabaseModule, AuthModule, CardsModule, HandoffsModule, InvitationsModule, ExportsModule, RetentionModule], controllers: [AppController] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  if (process.env.DB_QUERY_ATTRIBUTION === "1") {
    app.useGlobalInterceptors(new DatabaseQueryAttributionInterceptor());
  }
  app.setGlobalPrefix("api/v1");
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.disable("x-powered-by");
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    next();
  });
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Idempotency-Key"]
  });
  const port = Number(process.env.API_PORT ?? 3001);
  const host = process.env.API_HOST ?? "127.0.0.1";
  await app.listen(port, host);
}

void bootstrap();
