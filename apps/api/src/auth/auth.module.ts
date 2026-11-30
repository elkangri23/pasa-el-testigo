import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { IdentityService } from "./identity.service";
import { TotpService } from "./totp.service";

@Module({
  controllers: [AuthController],
  providers: [AuthService, IdentityService, TotpService],
  exports: [AuthService, IdentityService, TotpService]
})
export class AuthModule {}
