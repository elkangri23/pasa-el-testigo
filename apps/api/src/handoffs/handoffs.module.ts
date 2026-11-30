import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PhotosModule } from "../photos/photos.module";
import { HandoffsController } from "./handoffs.controller";
import { InvitationMailer } from "./invitation-mailer";
import { HandoffsService } from "./handoffs.service";

@Module({ imports: [AuthModule, PhotosModule], controllers: [HandoffsController], providers: [HandoffsService, InvitationMailer] })
export class HandoffsModule {}
