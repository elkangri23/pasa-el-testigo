import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { HandoffsController } from "./handoffs.controller";
import { HandoffsService } from "./handoffs.service";

@Module({ imports: [AuthModule], controllers: [HandoffsController], providers: [HandoffsService] })
export class HandoffsModule {}
