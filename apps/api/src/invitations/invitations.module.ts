import { Module } from "@nestjs/common";
import { InvitationMailer } from "../handoffs/invitation-mailer";
import { InvitationsController } from "./invitations.controller";
import { InvitationsService } from "./invitations.service";

@Module({ controllers: [InvitationsController], providers: [InvitationsService, InvitationMailer] })
export class InvitationsModule {}
