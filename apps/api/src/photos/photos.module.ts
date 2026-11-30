import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PhotoStorageService } from "./photo-storage.service";

@Module({ imports: [AuthModule], providers: [PhotoStorageService], exports: [PhotoStorageService] })
export class PhotosModule {}
