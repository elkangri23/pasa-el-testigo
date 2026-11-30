import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Res
} from "@nestjs/common";
import type { Response } from "express";
import { invitationSessionCookieName, readInvitationSessionCookie } from "./invitation-session-cookie";
import { InvitationsService } from "./invitations.service";

const sessionCookiePath = "/api/v1/invitation";
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;

function setInvitationCookie(response: Response, token: string): void {
  response.cookie(invitationSessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: sessionCookiePath,
    maxAge: sessionDurationMs
  });
}

@Controller()
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post("invitations/challenge")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  requestChallenge(@Body() body: { token: unknown }) {
    return this.invitations.requestChallenge(body?.token);
  }

  @Post("invitations/verify")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async verify(
    @Body() body: { token: unknown; challengeId: unknown; code: unknown },
    @Res({ passthrough: true }) response: Response
  ): Promise<void> {
    const { token } = await this.invitations.verify(body ?? {} as { token: unknown; challengeId: unknown; code: unknown });
    setInvitationCookie(response, token);
  }

  @Get("invitation/session")
  @Header("Cache-Control", "no-store")
  getCurrentSession(@Headers("cookie") cookieHeader?: string) {
    return this.invitations.getSession(readInvitationSessionCookie(cookieHeader));
  }

  @Get("invitation/view")
  @Header("Cache-Control", "no-store")
  getInvitationView(@Headers("cookie") cookieHeader?: string) {
    return this.invitations.getInvitationView(readInvitationSessionCookie(cookieHeader));
  }

  @Post("invitation/receipts")
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  async confirmReceipt(
    @Headers("cookie") cookieHeader: string | undefined,
    @Body() body: { version: unknown },
    @Res({ passthrough: true }) response: Response
  ) {
    const receipt = await this.invitations.confirmReceipt(readInvitationSessionCookie(cookieHeader), body?.version);
    response.status(receipt.created ? HttpStatus.CREATED : HttpStatus.OK);
    return { version: receipt.version, receivedAt: receipt.receivedAt };
  }

  @Delete("invitation/session")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async deleteCurrentSession(
    @Headers("cookie") cookieHeader: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<void> {
    await this.invitations.revokeSession(readInvitationSessionCookie(cookieHeader));
    response.clearCookie(invitationSessionCookieName, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: sessionCookiePath
    });
  }
}
