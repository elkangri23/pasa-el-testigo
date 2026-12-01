import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { readSessionCookie } from "../auth/session-cookie";
import { PhotoStorageService } from "../photos/photo-storage.service";

export type CardPhotoRequest = Request & { params: { id: string }; photoUploadAccountId?: string };

@Injectable()
export class CardPhotoUploadGuard implements CanActivate {
  constructor(private readonly photos: PhotoStorageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CardPhotoRequest>();
    request.photoUploadAccountId = await this.photos.authorizeUpload(
      readSessionCookie(request.headers.cookie),
      request.params.id
    );
    return true;
  }
}
