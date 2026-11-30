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
import { readSessionCookie, sessionCookieName } from "./session-cookie";
import {
  AuthService,
  RegistrationRequest,
  RegistrationVerification,
  SessionRequest
} from "./auth.service";

const cookiePath = "/api/v1";
const sessionDurationMs = 30 * 24 * 60 * 60 * 1000;

function setSessionCookie(response: Response, token: string): void {
  response.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: cookiePath,
    maxAge: sessionDurationMs
  });
}

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("accounts")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  requestRegistration(@Body() body: RegistrationRequest) {
    return this.auth.requestRegistration(body?.email);
  }

  @Post("accounts/verification")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async verifyRegistration(
    @Body() body: RegistrationVerification,
    @Res({ passthrough: true }) response: Response
  ): Promise<void> {
    const { token } = await this.auth.verifyRegistration(body ?? {} as RegistrationVerification);
    setSessionCookie(response, token);
  }

  @Post("sessions")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async createSession(
    @Body() body: SessionRequest,
    @Res({ passthrough: true }) response: Response
  ): Promise<void> {
    const { token } = await this.auth.signIn(body ?? {} as SessionRequest);
    setSessionCookie(response, token);
  }

  @Get("sessions/current")
  @Header("Cache-Control", "no-store")
  getCurrentSession(@Headers("cookie") cookieHeader?: string) {
    return this.auth.getSession(readSessionCookie(cookieHeader));
  }

  @Delete("sessions/current")
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteCurrentSession(
    @Headers("cookie") cookieHeader: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<void> {
    await this.auth.revokeSession(readSessionCookie(cookieHeader));
    response.clearCookie(sessionCookieName, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: cookiePath
    });
  }
}
