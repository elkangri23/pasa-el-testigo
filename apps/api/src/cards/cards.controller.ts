import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { CardPhotoUploadGuard } from "./card-photo-upload.guard";
import type { CardPhotoRequest } from "./card-photo-upload.guard";
import { readSessionCookie } from "../auth/session-cookie";
import { CardsService, PetCardInput, PetCardUpdate } from "./cards.service";
import { PhotoStorageService } from "../photos/photo-storage.service";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function cardId(value: string): string {
  if (!uuidPattern.test(value)) throw new BadRequestException("El identificador de ficha no es válido.");
  return value;
}

@Controller("cards")
export class CardsController {
  constructor(private readonly cards: CardsService, private readonly photos: PhotoStorageService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Headers("cookie") cookieHeader: string | undefined, @Query("includeArchived") includeArchived?: string) {
    return this.cards.list(readSessionCookie(cookieHeader), includeArchived === "true");
  }

  @Post()
  @Header("Cache-Control", "no-store")
  create(@Headers("cookie") cookieHeader: string | undefined, @Body() body: PetCardInput) {
    return this.cards.create(readSessionCookie(cookieHeader), body ?? {} as PetCardInput);
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  get(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.get(readSessionCookie(cookieHeader), cardId(id));
  }

  @Patch(":id")
  @Header("Cache-Control", "no-store")
  update(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: PetCardUpdate
  ) {
    return this.cards.update(readSessionCookie(cookieHeader), cardId(id), body ?? {} as PetCardUpdate);
  }

  @Post(":id/archive")
  @Header("Cache-Control", "no-store")
  archive(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.archive(readSessionCookie(cookieHeader), cardId(id));
  }

  @Post(":id/restore")
  @Header("Cache-Control", "no-store")
  restore(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.restore(readSessionCookie(cookieHeader), cardId(id));
  }

  @Get(":id/deletion-impact")
  @Header("Cache-Control", "no-store")
  deletionImpact(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.deletionImpact(readSessionCookie(cookieHeader), cardId(id));
  }

  @Delete(":id")
  @Header("Cache-Control", "no-store")
  delete(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string, @Body() body: { revision?: unknown; impactToken?: unknown }) {
    return this.cards.delete(readSessionCookie(cookieHeader), cardId(id), body ?? {});
  }

  @Get(":id/collaborators")
  @Header("Cache-Control", "no-store")
  collaborators(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.listCollaborators(readSessionCookie(cookieHeader), cardId(id));
  }

  @Post(":id/collaborators")
  @Header("Cache-Control", "no-store")
  addCollaborator(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { email?: unknown; permission?: unknown }
  ) {
    return this.cards.addCollaborator(readSessionCookie(cookieHeader), cardId(id), body ?? {});
  }

  @Patch(":id/collaborators/:accountId")
  @Header("Cache-Control", "no-store")
  updateCollaborator(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("accountId") accountId: string,
    @Body() body: { permission?: unknown }
  ) {
    return this.cards.updateCollaborator(readSessionCookie(cookieHeader), cardId(id), cardId(accountId), body ?? {});
  }

  @Delete(":id/collaborators/:accountId")
  @Header("Cache-Control", "no-store")
  removeCollaborator(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("accountId") accountId: string
  ) {
    return this.cards.removeCollaborator(readSessionCookie(cookieHeader), cardId(id), cardId(accountId));
  }

  @Post(":id/photo")
  @Header("Cache-Control", "no-store")
  @UseGuards(CardPhotoUploadGuard)
  @UseInterceptors(FileInterceptor("photo", { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 1 } }))
  uploadPhoto(
    @Req() request: CardPhotoRequest,
    @Param("id") id: string,
    @UploadedFile() file?: { buffer: Buffer }
  ) {
    if (!file) throw new BadRequestException("Selecciona una foto para continuar.");
    const accountId = request.photoUploadAccountId;
    if (!accountId) throw new UnauthorizedException("Inicia sesión para continuar.");
    return this.photos.uploadForCard(accountId, cardId(id), file.buffer);
  }

  @Delete(":id/photo")
  @Header("Cache-Control", "no-store")
  async removePhoto(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.photos.removeFromCard(readSessionCookie(cookieHeader), cardId(id));
  }

  @Get(":id/photo/:photoId")
  @Header("Cache-Control", "no-store")
  async getPhoto(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("photoId") photoId: string,
    @Res() response: Response
  ): Promise<void> {
    const { metadata, bytes } = await this.photos.readForCard(readSessionCookie(cookieHeader), cardId(id), cardId(photoId));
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
}
