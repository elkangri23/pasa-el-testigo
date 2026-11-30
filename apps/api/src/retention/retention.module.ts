import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PhotosModule } from "../photos/photos.module";
import { RetentionService } from "./retention.service";

@Module({ imports: [AuthModule, PhotosModule], providers: [RetentionService] })
export class RetentionModule {}
