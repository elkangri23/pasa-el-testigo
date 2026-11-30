import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Res
} from "@nestjs/common";
import type { Response } from "express";
import { invitationSessionCookieName, readInvitationSessionCookie } from "./invitation-session-cookie";
import { InvitationsService } from "./invitations.service";

const sessionCookiePath = "/api/v1/invitation";
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  @Put("invitation/reminder")
  @Header("Cache-Control", "no-store")
  setReminderPreference(@Headers("cookie") cookieHeader: string | undefined, @Body() body: { enabled?: unknown }) {
    return this.invitations.setReminderPreference(readInvitationSessionCookie(cookieHeader), body?.enabled);
  }

  @Post("invitation/abuse/report")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  reportAbuse(@Headers("cookie") cookieHeader: string | undefined, @Body() body: { category?: unknown; details?: unknown }) {
    return this.invitations.reportInvitationAbuse(readInvitationSessionCookie(cookieHeader), body ?? {});
  }

  @Post("invitation/abuse/block")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  blockSender(@Headers("cookie") cookieHeader: string | undefined) {
    return this.invitations.blockInvitationSender(readInvitationSessionCookie(cookieHeader));
  }

  @Get("invitation/photos/:photoId")
  @Header("Cache-Control", "no-store")
  async getInvitationPhoto(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("photoId") photoId: string,
    @Res() response: Response
  ): Promise<void> {
    if (!uuidPattern.test(photoId)) throw new BadRequestException("No se ha encontrado esta foto.");
    const { metadata, bytes } = await this.invitations.getInvitationPhoto(readInvitationSessionCookie(cookieHeader), photoId);
    response.set({
      "Content-Type": metadata.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": `inline; filename="photo.${metadata.mimeType === "image/jpeg" ? "jpg" : metadata.mimeType.slice(6)}"`
    });
    response.send(bytes);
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
