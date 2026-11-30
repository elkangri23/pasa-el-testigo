import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database.module";
import { PhotosModule } from "../photos/photos.module";
import { ExportsController } from "./exports.controller";
import { ExportsService } from "./exports.service";

@Module({ imports: [AuthModule, DatabaseModule, PhotosModule], controllers: [ExportsController], providers: [ExportsService] })
export class ExportsModule {}
