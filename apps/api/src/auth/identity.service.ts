import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { randomBytes, randomUUID, createHash, timingSafeEqual } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON
} from "@simplewebauthn/server";
import { AuthService } from "./auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";

type GooglePurpose = "google_login" | "google_link" | "google_reauth";
type PasskeyPurpose = "passkey_login" | "passkey_register" | "passkey_reauth";
type AuthFlow = {
  id: string; purpose: GooglePurpose | PasskeyPurpose; state_hash: string | null; challenge_hash: string | null;
  nonce_hash: string | null; pkce_ciphertext: string | null; account_id: string | null;
  session_id: string | null; expires_at: Date; consumed_at: Date | null;
};
type PasskeyRow = {
  id: string; account_id: string; credential_id: string; public_key: Buffer;
  sign_count: string; transports: string[]; device_type: "singleDevice" | "multiDevice";
};

const maxFlowAgeMs = 5 * 60 * 1000;
const recentAuthenticationMs = 5 * 60 * 1000;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function digest(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function digestMatches(expected: string, value: string): boolean {
  const left = Buffer.from(expected, "hex");
  const right = Buffer.from(digest(value), "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

function normalizedEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

@Injectable()
export class IdentityService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly auth: AuthService) {}

  googleAvailable(): { available: boolean } {
    return { available: this.googleClient() !== null };
  }

  private googleClient(): OAuth2Client | null {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    if (!clientId || !clientSecret || !redirectUri || clientId.endsWith(".example.test") || clientSecret.includes("FICTICIO")) return null;
    return new OAuth2Client(clientId, clientSecret, redirectUri);
  }

  private getWebAuthnConfig() {
    const origin = process.env.WEBAUTHN_ORIGIN ?? process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000";
    let parsed: URL;
    try { parsed = new URL(origin); } catch { throw new Error("WebAuthn origin is not a valid URL."); }
    const rpId = process.env.WEBAUTHN_RP_ID ?? parsed.hostname;
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname))) {
      throw new Error("WebAuthn requires HTTPS outside local development.");
    }
    if (parsed.hostname !== rpId && !parsed.hostname.endsWith(`.${rpId}`)) throw new Error("WebAuthn RP ID does not match the configured origin.");
    return { origin: parsed.origin, rpId, rpName: process.env.WEBAUTHN_RP_NAME ?? "Pasa el Testigo" };
  }

  async beginGoogle(intent: unknown, token: string | null): Promise<string> {
    const client = this.googleClient();
    if (!client) throw new BadRequestException("El acceso con Google no está configurado en esta instancia.");
    if (intent !== "login" && intent !== "link" && intent !== "reauth") throw new BadRequestException("El flujo de Google no es válido.");
    let accountId: string | null = null;
    let sessionId: string | null = null;
    if (intent !== "login") {
      const session = await this.auth.getSessionContext(token);
      accountId = session.accountId;
      sessionId = session.sessionId;
      if (intent === "link") this.requireRecentAuthentication(session.reauthenticatedAt);
      if (intent === "reauth") {
        const linked = await this.database.pool.query("SELECT 1 FROM account_google_identities WHERE account_id = $1", [accountId]);
        if (!linked.rowCount) throw new ConflictException("Esta cuenta no tiene una identidad Google vinculada.");
      }
    }
    await this.pruneAuthFlows();
    const flowId = randomUUID();
    const state = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
    await this.database.pool.query(
      `INSERT INTO account_auth_flows
       (id, purpose, state_hash, nonce_hash, pkce_ciphertext, account_id, session_id, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now() + interval '5 minutes')`,
      [flowId, `google_${intent}`, digest(state), digest(nonce), this.encryption.encrypt(codeVerifier, `account_auth_flows:${flowId}:pkce`), accountId, sessionId]
    );
    return client.generateAuthUrl({
      access_type: "online", include_granted_scopes: false, response_type: "code", scope: ["openid", "email"],
      state, nonce, code_challenge: codeChallenge, code_challenge_method: CodeChallengeMethod.S256, prompt: "select_account"
    });
  }

  async completeGoogle(codeInput: unknown, stateInput: unknown, sessionToken: string | null): Promise<{ token?: string; mfaChallenge?: string }> {
    const client = this.googleClient();
    if (!client) throw new UnauthorizedException("No se ha podido completar el acceso con Google.");
    if (typeof codeInput !== "string" || codeInput.length > 4096 || typeof stateInput !== "string" || stateInput.length > 256) {
      throw new UnauthorizedException("No se ha podido completar el acceso con Google.");
    }
    const flow = await this.consumeGoogleFlow(stateInput);
    if (!flow.pkce_ciphertext || !flow.nonce_hash) throw new UnauthorizedException("No se ha podido completar el acceso con Google.");
    let identity: { subject: string; email: string };
    try {
      const codeVerifier = this.encryption.decrypt(flow.pkce_ciphertext, `account_auth_flows:${flow.id}:pkce`);
      const { tokens } = await client.getToken({ code: codeInput, codeVerifier, redirect_uri: process.env.GOOGLE_REDIRECT_URI });
      if (!tokens.id_token) throw new Error("missing_id_token");
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
      const payload = ticket.getPayload();
      const email = normalizedEmail(payload?.email);
      if (!payload || !email || payload.email_verified !== true || typeof payload.sub !== "string" || payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com" || typeof payload.nonce !== "string" || !digestMatches(flow.nonce_hash, payload.nonce)) {
        throw new Error("invalid_identity_claims");
      }
      identity = { subject: payload.sub, email };
    } catch {
      throw new UnauthorizedException("No se ha podido completar el acceso con Google.");
    }

    if (flow.purpose === "google_login") return this.loginWithGoogle(identity);
    const session = await this.requireFlowSession(flow, sessionToken);
    if (flow.purpose === "google_reauth") {
      const client = await this.database.pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
        const totp = await client.query("SELECT 1 FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL", [session.accountId]);
        if (totp.rowCount) throw new ConflictException("Usa un código TOTP o de recuperación para reautenticar esta cuenta.");
        const linked = await client.query("SELECT 1 FROM account_google_identities WHERE account_id = $1 AND subject = $2 FOR UPDATE", [session.accountId, identity.subject]);
        if (!linked.rowCount) throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
        const updated = await client.query("UPDATE account_sessions SET reauthenticated_at = now() WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now() RETURNING id", [session.sessionId, session.accountId]);
        if (!updated.rowCount) throw new UnauthorizedException("La sesión ya no está disponible.");
        await client.query("COMMIT");
        return {};
      } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
      finally { client.release(); }
    }
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const clientDb = await this.database.pool.connect();
    try {
      await clientDb.query("BEGIN");
      await clientDb.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const existing = await clientDb.query<{ account_id: string }>("SELECT account_id FROM account_google_identities WHERE subject = $1 FOR UPDATE", [identity.subject]);
      if (existing.rowCount && existing.rows[0].account_id !== session.accountId) throw new ConflictException("Esta identidad Google ya está vinculada a otra cuenta.");
      if (!existing.rowCount) {
        const alreadyLinked = await clientDb.query("SELECT 1 FROM account_google_identities WHERE account_id = $1", [session.accountId]);
        if (alreadyLinked.rowCount) throw new ConflictException("Esta cuenta ya tiene un método Google vinculado.");
        await clientDb.query("INSERT INTO account_google_identities (account_id, subject, email_at_link) VALUES ($1, $2, $3)", [session.accountId, identity.subject, identity.email]);
      }
      await clientDb.query("COMMIT");
      return {};
    } catch (error) {
      await clientDb.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      clientDb.release();
    }
  }

  private async loginWithGoogle(identity: { subject: string; email: string }): Promise<{ token?: string; mfaChallenge?: string }> {
    const linked = await this.database.pool.query<{ account_id: string }>("SELECT account_id FROM account_google_identities WHERE subject = $1", [identity.subject]);
    let accountId = linked.rows[0]?.account_id;
    if (!accountId) {
      const emailOwner = await this.database.pool.query("SELECT 1 FROM accounts WHERE email = $1", [identity.email]);
      if (emailOwner.rowCount) throw new ConflictException({ code: "GOOGLE_ACCOUNT_EXISTS", message: "Inicia sesión con el método que ya tienes y vincula Google desde Cuenta." });
      const client = await this.database.pool.connect();
      try {
        await client.query("BEGIN");
        const account = await client.query<{ id: string }>(
          "INSERT INTO accounts (email, password_hash, verified_at) VALUES ($1, NULL, now()) RETURNING id", [identity.email]
        );
        accountId = account.rows[0].id;
        await client.query("INSERT INTO account_google_identities (account_id, subject, email_at_link) VALUES ($1, $2, $3)", [accountId, identity.subject, identity.email]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        if (isUniqueViolation(error)) throw new ConflictException("No se ha podido crear la cuenta. Inicia sesión con el método que ya tienes y vincula Google desde Cuenta.");
        throw error;
      } finally { client.release(); }
    }
    const session = await this.auth.createExternalSession(accountId, identity.subject);
    return session;
  }

  private async consumeGoogleFlow(state: string): Promise<AuthFlow> {
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<AuthFlow>(
        `SELECT * FROM account_auth_flows WHERE state_hash = $1 AND purpose LIKE 'google_%'
         AND consumed_at IS NULL AND expires_at > now() FOR UPDATE`, [digest(state)]
      );
      const flow = result.rows[0];
      if (!flow) { await client.query("ROLLBACK"); throw new UnauthorizedException("No se ha podido completar el acceso con Google."); }
      await client.query("UPDATE account_auth_flows SET consumed_at = now() WHERE id = $1", [flow.id]);
      await client.query("COMMIT");
      return flow;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async beginPasskeyLogin() {
    const config = this.getWebAuthnConfig();
    await this.pruneAuthFlows();
    const options = await generateAuthenticationOptions({ rpID: config.rpId, timeout: 60_000, userVerification: "required" });
    const flowId = await this.createPasskeyFlow("passkey_login", options.challenge, null, null);
    return { flowId, options };
  }

  async beginPasskeyRegistration(token: string | null) {
    const session = await this.auth.getSessionContext(token);
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const config = this.getWebAuthnConfig();
    const current = await this.database.pool.query<{ credential_id: string; transports: string[] }>(
      "SELECT credential_id, transports FROM account_passkeys WHERE account_id = $1", [session.accountId]
    );
    const options = await generateRegistrationOptions({
      rpName: config.rpName, rpID: config.rpId, userName: session.email,
      userID: Buffer.from(session.accountId.replaceAll("-", ""), "hex"), timeout: 60_000, attestationType: "none",
      excludeCredentials: current.rows.map((row) => ({ id: row.credential_id, transports: row.transports })),
      authenticatorSelection: { residentKey: "required", userVerification: "required" }, supportedAlgorithmIDs: [-7, -257]
    });
    const flowId = await this.createPasskeyFlow("passkey_register", options.challenge, session.accountId, session.sessionId);
    return { flowId, options };
  }

  async beginPasskeyReauthentication(token: string | null) {
    const session = await this.auth.getSessionContext(token);
    const existing = await this.database.pool.query("SELECT 1 FROM account_passkeys WHERE account_id = $1", [session.accountId]);
    if (!existing.rowCount) throw new ConflictException("Esta cuenta no tiene una passkey para reautenticarse.");
    const config = this.getWebAuthnConfig();
    const options = await generateAuthenticationOptions({ rpID: config.rpId, timeout: 60_000, userVerification: "required" });
    const flowId = await this.createPasskeyFlow("passkey_reauth", options.challenge, session.accountId, session.sessionId);
    return { flowId, options };
  }

  async verifyPasskeyRegistration(token: string | null, flowIdInput: unknown, responseInput: unknown, nameInput: unknown) {
    const session = await this.auth.getSessionContext(token);
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const flow = await this.consumePasskeyFlow(flowIdInput, "passkey_register", session.accountId, session.sessionId);
    const response = record(responseInput) as unknown as RegistrationResponseJSON | null;
    if (!flow.challenge_hash || !response || typeof response.id !== "string") throw new BadRequestException("No se ha podido verificar la passkey.");
    const config = this.getWebAuthnConfig();
    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response, expectedChallenge: (challenge) => digestMatches(flow.challenge_hash as string, challenge),
        expectedOrigin: config.origin, expectedRPID: config.rpId, requireUserVerification: true, supportedAlgorithmIDs: [-7, -257]
      });
    } catch { throw new BadRequestException("No se ha podido verificar la passkey."); }
    if (!verification.verified) throw new BadRequestException("No se ha podido verificar la passkey.");
    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 64) : "";
    const transports = Array.isArray(response.response.transports) ? response.response.transports.filter((item): item is string => typeof item === "string" && item.length <= 40) : [];
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const activeSession = await client.query(
        `SELECT id FROM account_sessions WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now()
         AND reauthenticated_at > now() - interval '5 minutes'`, [session.sessionId, session.accountId]
      );
      if (!activeSession.rowCount) throw new UnauthorizedException("Reautentícate para añadir una passkey.");
      await client.query(
        `INSERT INTO account_passkeys (account_id, credential_id, public_key, sign_count, transports, device_type, backed_up, name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [session.accountId, credential.id, Buffer.from(credential.publicKey), credential.counter, transports, credentialDeviceType, credentialBackedUp, name || "Passkey"]
      );
      await client.query("COMMIT");
      return { id: credential.id };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (isUniqueViolation(error)) throw new ConflictException("Esta passkey ya está asociada a una cuenta.");
      throw error;
    } finally { client.release(); }
  }

  async verifyPasskeyAuthentication(flowIdInput: unknown, responseInput: unknown, token: string | null): Promise<{ token?: string; expiresAt?: Date; mfaChallenge?: string }> {
    if (typeof flowIdInput !== "string" || !/^[0-9a-f-]{36}$/i.test(flowIdInput)) throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
    const flowPurpose = await this.database.pool.query<{ purpose: PasskeyPurpose; account_id: string | null; session_id: string | null }>(
      "SELECT purpose, account_id, session_id FROM account_auth_flows WHERE id = $1 AND purpose IN ('passkey_login','passkey_reauth')", [flowIdInput]
    );
    const summary = flowPurpose.rows[0];
    if (!summary) throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
    const session = summary.purpose === "passkey_reauth" ? await this.auth.getSessionContext(token) : null;
    const flow = await this.consumePasskeyFlow(flowIdInput, summary.purpose, session?.accountId ?? null, session?.sessionId ?? null);
    const response = record(responseInput) as unknown as AuthenticationResponseJSON | null;
    if (!response || typeof response.id !== "string") throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
    const credentialResult = await this.database.pool.query<PasskeyRow>(
      `SELECT p.id, p.account_id, p.credential_id, p.public_key, p.sign_count::text, p.transports, p.device_type
       FROM account_passkeys p WHERE p.credential_id = $1`, [response.id]
    );
    const passkey = credentialResult.rows[0];
    if (!passkey || !flow.challenge_hash) throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
    const config = this.getWebAuthnConfig();
    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response, expectedChallenge: (challenge) => digestMatches(flow.challenge_hash as string, challenge),
        expectedOrigin: config.origin, expectedRPID: config.rpId,
        credential: { id: passkey.credential_id, publicKey: new Uint8Array(passkey.public_key), counter: Number(passkey.sign_count), transports: passkey.transports },
        requireUserVerification: true
      });
    } catch { throw new UnauthorizedException("No se ha podido iniciar sesión con ese método."); }
    const expectedUserHandle = Buffer.from(passkey.account_id.replaceAll("-", ""), "hex").toString("base64url");
    if (!verification.verified || !response.response.userHandle || !constantTimeTextEqual(expectedUserHandle, response.response.userHandle)) {
      throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
    }
    if (summary.purpose === "passkey_reauth" && passkey.account_id !== session?.accountId) throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const account = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL FOR UPDATE", [passkey.account_id]);
      const activePasskey = await client.query(
        "SELECT id FROM account_passkeys WHERE id = $1 AND account_id = $2 AND credential_id = $3 FOR UPDATE",
        [passkey.id, passkey.account_id, passkey.credential_id]
      );
      if (!account.rowCount || !activePasskey.rowCount) throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
      await client.query("UPDATE account_passkeys SET sign_count = GREATEST(sign_count, $2), last_used_at = now() WHERE id = $1 AND account_id = $3", [passkey.id, verification.authenticationInfo.newCounter, passkey.account_id]);
      if (summary.purpose === "passkey_reauth" && session) {
        const totp = await client.query("SELECT 1 FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL", [session.accountId]);
        if (totp.rowCount) throw new ConflictException("Usa un código TOTP o de recuperación para reautenticar esta cuenta.");
        const updated = await client.query(
          `UPDATE account_sessions SET reauthenticated_at = now() WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now() RETURNING id`,
          [session.sessionId, session.accountId]
        );
        if (!updated.rowCount) throw new UnauthorizedException("La sesión ya no está disponible.");
        await client.query("COMMIT");
        return {};
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    const externalSession = await this.auth.createExternalSession(passkey.account_id);
    return { token: externalSession.token };
  }

  async getMethods(token: string | null) {
    const session = await this.auth.getSessionContext(token);
    const [account, passkeys, google] = await Promise.all([
      this.database.pool.query<{ password_hash: string | null }>("SELECT password_hash FROM accounts WHERE id = $1", [session.accountId]),
      this.database.pool.query<{ id: string; name: string; created_at: Date; last_used_at: Date | null }>("SELECT id, name, created_at, last_used_at FROM account_passkeys WHERE account_id = $1 ORDER BY created_at", [session.accountId]),
      this.database.pool.query("SELECT 1 FROM account_google_identities WHERE account_id = $1", [session.accountId])
    ]);
    return {
      password: Boolean(account.rows[0]?.password_hash), google: Boolean(google.rowCount),
      passkeys: passkeys.rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at, lastUsedAt: row.last_used_at })),
      reauthenticationRequired: !session.reauthenticatedAt || session.reauthenticatedAt.getTime() < Date.now() - recentAuthenticationMs
    };
  }

  async removePasskey(token: string | null, id: string) {
    const session = await this.auth.getSessionContext(token);
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const account = await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      if (!account.rowCount) throw new NotFoundException();
      const target = await client.query("SELECT id FROM account_passkeys WHERE id = $1 AND account_id = $2", [id, session.accountId]);
      if (!target.rowCount) throw new NotFoundException();
      const methods = await this.countMethods(client, session.accountId);
      if (methods <= 1) throw new ConflictException({ code: "LAST_AUTH_METHOD", message: "Añade otro método de acceso antes de retirar este." });
      await client.query("DELETE FROM account_passkeys WHERE id = $1", [id]);
      await client.query("COMMIT");
      return { removed: true };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async removeGoogle(token: string | null) {
    const session = await this.auth.getSessionContext(token);
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const account = await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      if (!account.rowCount) throw new NotFoundException();
      const target = await client.query("SELECT id FROM account_google_identities WHERE account_id = $1", [session.accountId]);
      if (!target.rowCount) throw new NotFoundException();
      const methods = await this.countMethods(client, session.accountId);
      if (methods <= 1) throw new ConflictException({ code: "LAST_AUTH_METHOD", message: "Añade otro método de acceso antes de retirar Google." });
      await client.query("DELETE FROM account_google_identities WHERE account_id = $1", [session.accountId]);
      await client.query("COMMIT");
      return { removed: true };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  private async countMethods(client: import("pg").PoolClient, accountId: string): Promise<number> {
    const result = await client.query<{ count: number }>(
      `SELECT ((SELECT count(*) FROM accounts WHERE id = $1 AND password_hash IS NOT NULL)
       + (SELECT count(*) FROM account_google_identities WHERE account_id = $1)
       + (SELECT count(*) FROM account_passkeys WHERE account_id = $1))::int AS count`, [accountId]
    );
    return result.rows[0].count;
  }

  private async createPasskeyFlow(purpose: PasskeyPurpose, challenge: string, accountId: string | null, sessionId: string | null): Promise<string> {
    const id = randomUUID();
    await this.database.pool.query(
      `INSERT INTO account_auth_flows (id, purpose, challenge_hash, account_id, session_id, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + interval '5 minutes')`, [id, purpose, digest(challenge), accountId, sessionId]
    );
    return id;
  }

  private async consumePasskeyFlow(idInput: unknown, purpose: PasskeyPurpose, accountId: string | null, sessionId: string | null): Promise<AuthFlow> {
    if (typeof idInput !== "string" || !/^[0-9a-f-]{36}$/i.test(idInput)) throw new UnauthorizedException("El desafío de passkey ha caducado. Inténtalo otra vez.");
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<AuthFlow>(
        `SELECT * FROM account_auth_flows WHERE id = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > now() FOR UPDATE`, [idInput, purpose]
      );
      const flow = result.rows[0];
      if (!flow || flow.account_id !== accountId || flow.session_id !== sessionId) {
        await client.query("ROLLBACK");
        throw new UnauthorizedException("El desafío de passkey ha caducado. Inténtalo otra vez.");
      }
      await client.query("UPDATE account_auth_flows SET consumed_at = now() WHERE id = $1", [flow.id]);
      await client.query("COMMIT");
      return flow;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  private async requireFlowSession(flow: AuthFlow, token: string | null) {
    if (!flow.account_id || !flow.session_id) throw new UnauthorizedException("La sesión no se ha podido verificar.");
    const session = await this.auth.getSessionContext(token);
    if (session.accountId !== flow.account_id || session.sessionId !== flow.session_id) throw new UnauthorizedException("La sesión no se ha podido verificar.");
    return session;
  }

  private requireRecentAuthentication(authenticatedAt: Date | null) {
    if (!authenticatedAt || authenticatedAt.getTime() < Date.now() - recentAuthenticationMs) {
      throw new ConflictException({ code: "REAUTHENTICATION_REQUIRED", message: "Reautentícate para continuar con este cambio." });
    }
  }

  private async pruneAuthFlows() {
    await this.database.pool.query("DELETE FROM account_auth_flows WHERE expires_at <= now() OR consumed_at < now() - interval '1 day'");
  }
}

function isUniqueViolation(error: unknown): boolean {
  return record(error)?.code === "23505";
}

function constantTimeTextEqual(expected: string, value: string): boolean {
  const left = Buffer.from(expected, "utf8");
  const right = Buffer.from(value, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
