import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { HealthResponse } from "@relevame/contracts";

@Controller()
class AppController {
  @Get()
  getStatus(): HealthResponse {
    return {
      service: "pasa-el-testigo-api",
      status: "ready"
    };
  }
}

@Module({
  controllers: [AppController]
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port, "127.0.0.1");
}

void bootstrap();
