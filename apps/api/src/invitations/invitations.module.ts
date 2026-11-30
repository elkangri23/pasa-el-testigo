import { Module } from "@nestjs/common";
import { InvitationMailer } from "../handoffs/invitation-mailer";
import { InvitationsController } from "./invitations.controller";
import { InvitationsService } from "./invitations.service";
import { PhotosModule } from "../photos/photos.module";
import { InvitationReminderDispatcher } from "./invitation-reminder-dispatcher";

@Module({ imports: [PhotosModule], controllers: [InvitationsController], providers: [InvitationsService, InvitationMailer, InvitationReminderDispatcher] })
export class InvitationsModule {}
