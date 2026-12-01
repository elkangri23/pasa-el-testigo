import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PhotosModule } from "../photos/photos.module";
import { CardsController } from "./cards.controller";
import { CardsService } from "./cards.service";
import { CardPhotoUploadGuard } from "./card-photo-upload.guard";

@Module({ imports: [AuthModule, PhotosModule], controllers: [CardsController], providers: [CardsService, CardPhotoUploadGuard] })
export class CardsModule {}
