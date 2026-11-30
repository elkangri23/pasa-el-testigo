import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Put
} from "@nestjs/common";
import { readSessionCookie } from "../auth/session-cookie";
import { HandoffInput, HandoffUpdate, HandoffsService } from "./handoffs.service";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function handoffId(value: string): string {
  if (!uuidPattern.test(value)) throw new BadRequestException("El identificador del relevo no es válido.");
  return value;
}

@Controller("handoffs")
export class HandoffsController {
  constructor(private readonly handoffs: HandoffsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Headers("cookie") cookieHeader?: string) {
    return this.handoffs.list(readSessionCookie(cookieHeader));
  }

  @Get("summary")
  @Header("Cache-Control", "no-store")
  summary(@Headers("cookie") cookieHeader?: string) {
    return this.handoffs.listSummary(readSessionCookie(cookieHeader));
  }

  @Post()
  @Header("Cache-Control", "no-store")
  create(@Headers("cookie") cookieHeader: string | undefined, @Body() body: HandoffInput) {
    return this.handoffs.create(readSessionCookie(cookieHeader), body ?? {} as HandoffInput);
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  get(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.get(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Get(":id/publication")
  @Header("Cache-Control", "no-store")
  getPublication(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.getPublication(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Post(":id/changes/preview")
  @Header("Cache-Control", "no-store")
  previewChanges(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.previewChanges(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Post(":id/changes/publish")
  @Header("Cache-Control", "no-store")
  publishChanges(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { previewHash: unknown }
  ) {
    return this.handoffs.publishChanges(readSessionCookie(cookieHeader), handoffId(id), body?.previewHash);
  }

  @Post(":id/notifications/retry")
  @Header("Cache-Control", "no-store")
  retryPendingNotifications(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.retryPendingNotifications(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Get(":id/repetitions")
  @Header("Cache-Control", "no-store")
  getRepetitions(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.getRepetitions(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Post(":id/repetitions")
  @Header("Cache-Control", "no-store")
  createRepetitions(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { rule: unknown; untilDate: unknown }
  ) {
    return this.handoffs.createRepetitions(readSessionCookie(cookieHeader), handoffId(id), body ?? {} as { rule: unknown; untilDate: unknown });
  }

  @Post(":id/repetitions/apply-future")
  @Header("Cache-Control", "no-store")
  applyFutureRepetitions(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.applyToFutureRepetitions(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Post(":id/invitations/:invitationId/replace")
  @Header("Cache-Control", "no-store")
  replaceRecipient(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("invitationId") invitationId: string,
    @Body() body: { recipient: unknown }
  ) {
    return this.handoffs.replaceRecipient(
      readSessionCookie(cookieHeader), handoffId(id), handoffId(invitationId), body?.recipient
    );
  }

  @Post(":id/invitations/:invitationId/revoke")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  async revokeInvitation(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("invitationId") invitationId: string
  ): Promise<void> {
    await this.handoffs.revokeInvitation(
      readSessionCookie(cookieHeader), handoffId(id), handoffId(invitationId)
    );
  }

  @Get(":id/fields")
  @Header("Cache-Control", "no-store")
  getFields(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.getFields(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Patch(":id")
  @Header("Cache-Control", "no-store")
  update(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: HandoffUpdate
  ) {
    return this.handoffs.update(readSessionCookie(cookieHeader), handoffId(id), body ?? {} as HandoffUpdate);
  }

  @Put(":id/selections")
  @Header("Cache-Control", "no-store")
  updateSelections(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { revision: unknown; selections: unknown }
  ) {
    return this.handoffs.updateSelections(readSessionCookie(cookieHeader), handoffId(id), body ?? {} as { revision: unknown; selections: unknown });
  }

  @Post(":id/preview")
  @Header("Cache-Control", "no-store")
  preview(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { revision: unknown; recipientId: unknown }
  ) {
    return this.handoffs.preview(readSessionCookie(cookieHeader), handoffId(id), body ?? {} as { revision: unknown; recipientId: unknown });
  }

  @Get(":id/previews/:recipientId")
  @Header("Cache-Control", "no-store")
  getPreview(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("recipientId") recipientId: string
  ) {
    return this.handoffs.getPreview(readSessionCookie(cookieHeader), handoffId(id), handoffId(recipientId));
  }

  @Post(":id/publish")
  @Header("Cache-Control", "no-store")
  publish(
    @Headers("cookie") cookieHeader: string | undefined,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Param("id") id: string,
    @Body() body: { revision: unknown }
  ) {
    return this.handoffs.publish(readSessionCookie(cookieHeader), handoffId(id), body?.revision, idempotencyKey);
  }

  @Post(":id/extend")
  @Header("Cache-Control", "no-store")
  extend(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { endLocal: unknown }
  ) {
    return this.handoffs.extend(readSessionCookie(cookieHeader), handoffId(id), body?.endLocal);
  }
}
