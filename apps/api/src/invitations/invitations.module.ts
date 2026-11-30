import { Module } from "@nestjs/common";
import { InvitationMailer } from "../handoffs/invitation-mailer";
import { InvitationsController } from "./invitations.controller";
import { InvitationsService } from "./invitations.service";
import { PhotosModule } from "../photos/photos.module";

@Module({ imports: [PhotosModule], controllers: [InvitationsController], providers: [InvitationsService, InvitationMailer] })
export class InvitationsModule {}
