import {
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
  Query,
  Res
} from "@nestjs/common";
import type { Response } from "express";
import { mfaChallengeCookieName, readMfaChallengeCookie, readSessionCookie, sessionCookieName } from "./session-cookie";
import {
  AuthService,
  RegistrationRequest,
  RegistrationVerification,
  SessionRequest
} from "./auth.service";
import { IdentityService } from "./identity.service";
import { TotpService } from "./totp.service";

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

function clearSessionCookie(response: Response): void {
  response.clearCookie(sessionCookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: cookiePath
  });
}

function setMfaChallengeCookie(response: Response, token: string): void {
  response.cookie(mfaChallengeCookieName, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: cookiePath, maxAge: 5 * 60 * 1000
  });
}

function clearMfaChallengeCookie(response: Response): void {
  response.clearCookie(mfaChallengeCookieName, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: cookiePath
  });
}

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly identities: IdentityService, private readonly totp: TotpService) {}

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
  ) {
    const result = await this.auth.signIn(body ?? {} as SessionRequest);
    if (result.mfaChallenge) {
      setMfaChallengeCookie(response, result.mfaChallenge);
      response.status(HttpStatus.ACCEPTED);
      return { mfaRequired: true };
    }
    if (result.token) setSessionCookie(response, result.token);
  }

  @Post("accounts/mfa/verify")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async verifyMfa(@Body() body: { code?: unknown }, @Headers("cookie") cookieHeader: string | undefined, @Res({ passthrough: true }) response: Response) {
    const { token } = await this.auth.completeMfaLogin(readMfaChallengeCookie(cookieHeader), body?.code);
    clearMfaChallengeCookie(response);
    setSessionCookie(response, token);
  }

  @Get("accounts/totp")
  @Header("Cache-Control", "no-store")
  async getTotpStatus(@Headers("cookie") cookieHeader?: string) {
    return this.totp.getStatus(await this.auth.getSessionContext(readSessionCookie(cookieHeader)));
  }

  @Post("accounts/totp/setup")
  @Header("Cache-Control", "no-store")
  async beginTotpSetup(@Headers("cookie") cookieHeader?: string) {
    return this.totp.beginSetup(await this.auth.getSessionContext(readSessionCookie(cookieHeader)));
  }

  @Post("accounts/totp/enable")
  @Header("Cache-Control", "no-store")
  async enableTotp(@Body() body: { code?: unknown }, @Headers("cookie") cookieHeader?: string) {
    return this.totp.enable(await this.auth.getSessionContext(readSessionCookie(cookieHeader)), body?.code);
  }

  @Delete("accounts/totp")
  @Header("Cache-Control", "no-store")
  async disableTotp(@Headers("cookie") cookieHeader?: string) {
    return this.totp.disable(await this.auth.getSessionContext(readSessionCookie(cookieHeader)));
  }

  @Post("accounts/reauth/password")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async reauthenticateWithPassword(@Body() body: { password?: unknown }, @Headers("cookie") cookieHeader?: string): Promise<void> {
    await this.auth.reauthenticateWithPassword(readSessionCookie(cookieHeader), body?.password);
  }

  @Post("accounts/reauth/totp")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async reauthenticateWithTotp(@Body() body: { code?: unknown }, @Headers("cookie") cookieHeader?: string): Promise<void> {
    await this.auth.reauthenticateWithTotp(readSessionCookie(cookieHeader), body?.code);
  }

  @Get("accounts/auth-methods")
  @Header("Cache-Control", "no-store")
  getAuthMethods(@Headers("cookie") cookieHeader?: string) {
    return this.identities.getMethods(readSessionCookie(cookieHeader));
  }

  @Get("accounts/google/availability")
  @Header("Cache-Control", "no-store")
  getGoogleAvailability() {
    return this.identities.googleAvailable();
  }

  @Get("accounts/google/start")
  @Header("Cache-Control", "no-store")
  @Header("Referrer-Policy", "no-referrer")
  async startGoogle(@Query("intent") intent: string, @Headers("cookie") cookieHeader: string | undefined, @Res() response: Response) {
    try {
      return response.redirect(302, await this.identities.beginGoogle(intent, readSessionCookie(cookieHeader)));
    } catch {
      const destination = intent === "link" || intent === "reauth" ? "/cuenta?authError=google" : "/acceso?authError=google";
      return response.redirect(303, `${process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000"}${destination}`);
    }
  }

  @Get("accounts/google/callback")
  @Header("Cache-Control", "no-store")
  @Header("Referrer-Policy", "no-referrer")
  async completeGoogle(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Headers("cookie") cookieHeader: string | undefined,
    @Res() response: Response
  ) {
    try {
      const result = await this.identities.completeGoogle(code, state, readSessionCookie(cookieHeader));
      if (result.token) setSessionCookie(response, result.token);
      if (result.mfaChallenge) setMfaChallengeCookie(response, result.mfaChallenge);
      return response.redirect(303, `${process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000"}${result.mfaChallenge ? "/acceso?mfa=required" : result.token ? "/inicio?auth=google" : "/cuenta?auth=updated"}`);
    } catch {
      const destination = readSessionCookie(cookieHeader) ? "/cuenta?authError=google" : "/acceso?authError=google";
      return response.redirect(303, `${process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000"}${destination}`);
    }
  }

  @Post("accounts/passkeys/login/options")
  @Header("Cache-Control", "no-store")
  beginPasskeyLogin() {
    return this.identities.beginPasskeyLogin();
  }

  @Post("accounts/passkeys/login/verify")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async verifyPasskeyLogin(@Body() body: { flowId?: unknown; response?: unknown }, @Res({ passthrough: true }) response: Response, @Headers("cookie") cookieHeader?: string) {
    const result = await this.identities.verifyPasskeyAuthentication(body?.flowId, body?.response, readSessionCookie(cookieHeader));
    if (result.mfaChallenge) { setMfaChallengeCookie(response, result.mfaChallenge); response.status(HttpStatus.ACCEPTED); return { mfaRequired: true }; }
    if (result.token) setSessionCookie(response, result.token);
    return { authenticated: true };
  }

  @Post("accounts/passkeys/register/options")
  @Header("Cache-Control", "no-store")
  beginPasskeyRegistration(@Headers("cookie") cookieHeader?: string) {
    return this.identities.beginPasskeyRegistration(readSessionCookie(cookieHeader));
  }

  @Post("accounts/passkeys/register/verify")
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  verifyPasskeyRegistration(@Body() body: { flowId?: unknown; response?: unknown; name?: unknown }, @Headers("cookie") cookieHeader?: string) {
    return this.identities.verifyPasskeyRegistration(readSessionCookie(cookieHeader), body?.flowId, body?.response, body?.name);
  }

  @Post("accounts/passkeys/reauth/options")
  @Header("Cache-Control", "no-store")
  beginPasskeyReauthentication(@Headers("cookie") cookieHeader?: string) {
    return this.identities.beginPasskeyReauthentication(readSessionCookie(cookieHeader));
  }

  @Post("accounts/passkeys/reauth/verify")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async verifyPasskeyReauthentication(@Body() body: { flowId?: unknown; response?: unknown }, @Headers("cookie") cookieHeader?: string) {
    await this.identities.verifyPasskeyAuthentication(body?.flowId, body?.response, readSessionCookie(cookieHeader));
  }

  @Delete("accounts/passkeys/:id")
  @Header("Cache-Control", "no-store")
  removePasskey(@Param("id") id: string, @Headers("cookie") cookieHeader?: string) {
    return this.identities.removePasskey(readSessionCookie(cookieHeader), id);
  }

  @Delete("accounts/google")
  @Header("Cache-Control", "no-store")
  removeGoogle(@Headers("cookie") cookieHeader?: string) {
    return this.identities.removeGoogle(readSessionCookie(cookieHeader));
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
    clearMfaChallengeCookie(response);
  }

  @Post("accounts/password-reset")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  requestPasswordReset(@Body() body: { email?: unknown }) {
    return this.auth.requestPasswordReset(body?.email);
  }

  @Post("accounts/password-reset/complete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async completePasswordReset(@Body() body: { token?: unknown; password?: unknown }, @Res({ passthrough: true }) response: Response): Promise<void> {
    await this.auth.resetPassword(body?.token, body?.password);
    response.clearCookie(sessionCookieName, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: cookiePath });
  }

  @Get("sessions")
  @Header("Cache-Control", "no-store")
  listSessions(@Headers("cookie") cookieHeader?: string) {
    return this.auth.listSessions(readSessionCookie(cookieHeader));
  }

  @Delete("sessions/others")
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeOtherSessions(@Headers("cookie") cookieHeader?: string): Promise<void> {
    await this.auth.revokeOtherSessions(readSessionCookie(cookieHeader));
  }

  @Delete("sessions/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeOtherSession(@Param("id") id: string, @Headers("cookie") cookieHeader?: string): Promise<void> {
    await this.auth.revokeOtherSession(readSessionCookie(cookieHeader), id);
  }

  @Post("accounts/password")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async changePassword(@Body() body: { password?: unknown }, @Headers("cookie") cookieHeader?: string): Promise<void> {
    await this.auth.changePassword(readSessionCookie(cookieHeader), body?.password);
  }

  @Post("accounts/email/change")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  requestEmailChange(@Body() body: { email?: unknown }, @Headers("cookie") cookieHeader?: string) {
    return this.auth.requestEmailChange(readSessionCookie(cookieHeader), body?.email);
  }

  @Post("accounts/email/confirm")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  confirmEmailChange(@Body() body: { token?: unknown }): Promise<void> {
    return this.auth.confirmEmailChange(body?.token);
  }

  @Post("account/closure")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  async requestAccountClosure(@Headers("cookie") cookieHeader: string | undefined, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.requestAccountClosure(readSessionCookie(cookieHeader));
    clearSessionCookie(response);
    return result;
  }

  @Post("account/closure/cancel")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  cancelAccountClosure(@Body() body: { token?: unknown }): Promise<void> {
    return this.auth.cancelAccountClosure(body?.token);
  }

  @Delete("account")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async eraseAccountNow(@Headers("cookie") cookieHeader: string | undefined, @Res({ passthrough: true }) response: Response): Promise<void> {
    await this.auth.eraseAccountNow(readSessionCookie(cookieHeader));
    clearSessionCookie(response);
  }
}
