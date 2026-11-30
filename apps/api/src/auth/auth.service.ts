import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { randomBytes, randomInt, randomUUID, createHash, timingSafeEqual } from "node:crypto";
import { argon2id, argon2Verify } from "hash-wasm";
import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import * as zxcvbnCommonPackage from "@zxcvbn-ts/language-common";
import * as zxcvbnEnPackage from "@zxcvbn-ts/language-en";
import * as zxcvbnEsPackage from "@zxcvbn-ts/language-es-es";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { createSmtpTransport } from "../mail/smtp-transport";
import { TotpService } from "./totp.service";

export interface RegistrationRequest {
  email: unknown;
}

export interface RegistrationVerification {
  challengeId: unknown;
  code: unknown;
  email: unknown;
  password: unknown;
}

export interface SessionRequest {
  email: unknown;
  password: unknown;
}

const passwordRulesMessage =
  "Usa al menos 15 caracteres, con una letra, un número y un carácter especial.";
const weakPasswordMessage = "Esa contraseña es fácil de adivinar. Prueba una frase menos común.";
const invalidVerificationMessage = "El código no es válido o ha caducado. Solicita uno nuevo.";
const invalidSessionMessage = "No se ha podido iniciar sesión con esos datos.";
const passwordStrength = new ZxcvbnFactory({
  dictionary: {
    ...zxcvbnCommonPackage.dictionary,
    ...zxcvbnEnPackage.dictionary,
    ...zxcvbnEsPackage.dictionary
  },
  graphs: zxcvbnCommonPackage.adjacencyGraphs,
  useLevenshteinDistance: true,
  maxLength: 256
});
const commonPasswords = new Set([
  "password123!",
  "password1234!",
  "contraseña123!",
  "qwerty123456!",
  "1234567890123!",
  "letmein123456!",
  "iloveyou123456!"
]);

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null;
  return normalized;
}

function passwordError(value: unknown): string | null {
  if (typeof value !== "string" || [...value].length > 256) return passwordRulesMessage;
  if (
    [...value].length < 15 ||
    !/\p{L}/u.test(value) ||
    !/\p{N}/u.test(value) ||
    !/[^\p{L}\p{N}\s]/u.test(value)
  ) {
    return passwordRulesMessage;
  }
  if (commonPasswords.has(value.toLowerCase()) || passwordStrength.check(value).score < 3) {
    return weakPasswordMessage;
  }
  return null;
}

function opaqueTokenHash(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

@Injectable()
export class AuthService {
  private readonly encryption = FieldEncryption.fromEnvironment();
  private readonly transport = createSmtpTransport();
  private readonly sessionDurationMs = 30 * 24 * 60 * 60 * 1000;
  private readonly dummyPasswordHash = argon2id({
    password: "dummy-password-for-timing-equalization",
    salt: new Uint8Array(16).fill(41),
    parallelism: 1,
    iterations: 3,
    memorySize: 65536,
    hashLength: 32,
    outputType: "encoded"
  });

  constructor(private readonly database: DatabaseService, private readonly totp: TotpService) {}

  async requestRegistration(emailInput: unknown): Promise<{ challengeId: string; message: string }> {
    const genericMessage = "Si puedes registrar esta dirección, recibirás un código en tu correo.";
    const email = normalizeEmail(emailInput);
    const challengeId = randomUUID();

    if (!email) {
      return { challengeId, message: genericMessage };
    }

    const existingAccount = await this.database.pool.query(
      "SELECT 1 FROM accounts WHERE email = $1",
      [email]
    );

    if (existingAccount.rowCount) {
      return { challengeId, message: genericMessage };
    }

    const code = randomInt(0, 100_000_000).toString().padStart(8, "0");
    const keyId = this.encryption.activeKeyId;
    const codeDigest = this.encryption.keyedDigest(
      challengeId + ":" + code,
      "registration-code",
      keyId
    );

    await this.database.pool.query(
      `INSERT INTO registration_challenges
        (id, email, code_digest, key_id, expires_at, attempts)
       VALUES ($1, $2, $3, $4, now() + interval '10 minutes', 0)
       ON CONFLICT (email)
       DO UPDATE SET id = EXCLUDED.id,
                     code_digest = EXCLUDED.code_digest,
                     key_id = EXCLUDED.key_id,
                     sent_at = now(),
                     expires_at = EXCLUDED.expires_at,
                     attempts = 0`,
      [challengeId, email, codeDigest, keyId]
    );

    try {
      await this.transport.sendMail({
        from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>",
        to: email,
        subject: "Tu código para crear una cuenta",
        text: `Tu código es ${code}. Caduca en 10 minutos. Si no has iniciado este registro, puedes ignorar este correo.`
      });
    } catch {
      await this.database.pool
        .query("DELETE FROM registration_challenges WHERE id = $1", [challengeId])
        .catch(() => {});
      process.stderr.write("Registration email delivery failed.\n");
    }

    return { challengeId, message: genericMessage };
  }

  async verifyRegistration(input: RegistrationVerification): Promise<{
    account: { id: string; email: string };
    token: string;
    expiresAt: Date;
  }> {
    const email = normalizeEmail(input.email);
    const passwordProblem = passwordError(input.password);
    if (passwordProblem) throw new BadRequestException(passwordProblem);
    if (
      typeof input.challengeId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(input.challengeId) ||
      typeof input.code !== "string" ||
      !/^\d{8}$/.test(input.code) ||
      !email
    ) {
      throw new BadRequestException(invalidVerificationMessage);
    }

    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const pending = await client.query<{
        id: string;
        email: string;
        code_digest: string;
        key_id: string;
        expires_at: Date;
        attempts: number;
      }>(
        `SELECT id, email, code_digest, key_id, expires_at, attempts
         FROM registration_challenges WHERE id = $1 FOR UPDATE`,
        [input.challengeId]
      );
      const challenge = pending.rows[0];
      if (
        !challenge ||
        challenge.email !== email ||
        challenge.attempts >= 5 ||
        new Date(challenge.expires_at).getTime() <= Date.now()
      ) {
        await client.query("ROLLBACK");
        throw new BadRequestException(invalidVerificationMessage);
      }

      const submittedDigest = this.encryption.keyedDigest(
        challenge.id + ":" + input.code,
        "registration-code",
        challenge.key_id
      );
      const expected = Buffer.from(challenge.code_digest, "hex");
      const submitted = Buffer.from(submittedDigest, "hex");
      const matches = expected.length === submitted.length && timingSafeEqual(expected, submitted);

      if (!matches) {
        await client.query(
          "UPDATE registration_challenges SET attempts = attempts + 1 WHERE id = $1",
          [challenge.id]
        );
        await client.query("COMMIT");
        throw new BadRequestException(invalidVerificationMessage);
      }

      const passwordHash = await argon2id({
        password: input.password as string,
        salt: randomBytes(16),
        parallelism: 1,
        iterations: 3,
        memorySize: 65536,
        hashLength: 32,
        outputType: "encoded"
      });
      const accountInsert = await client.query<{ id: string; email: string }>(
        `INSERT INTO accounts (email, password_hash, verified_at)
         VALUES ($1, $2, now())
         ON CONFLICT (email) DO NOTHING
         RETURNING id, email`,
        [email, passwordHash]
      );

      if (!accountInsert.rowCount) {
        await client.query("ROLLBACK");
        throw new ConflictException("No se ha podido completar el registro. Solicita un código nuevo.");
      }

      await client.query("DELETE FROM registration_challenges WHERE id = $1", [challenge.id]);
      const session = await this.createSession(client, accountInsert.rows[0].id);
      await client.query("COMMIT");
      return { account: accountInsert.rows[0], ...session };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async signIn(input: SessionRequest): Promise<{
    token?: string;
    expiresAt?: Date;
    mfaChallenge?: string;
  }> {
    const email = normalizeEmail(input.email);
    const password = typeof input.password === "string" ? input.password : "";
    if (!email || password.length > 256) throw new UnauthorizedException(invalidSessionMessage);

    const result = await this.database.pool.query<{
      id: string;
      email: string;
      password_hash: string | null;
      verified_at: Date | null;
    }>("SELECT id, email, password_hash, verified_at FROM accounts WHERE email = $1", [email]);
    const account = result.rows[0];
    const hash = account?.password_hash ?? (await this.dummyPasswordHash);
    const matches = await argon2Verify({ password: password || "invalid-password", hash });

    if (!account || !account.verified_at || !matches) {
      throw new UnauthorizedException(invalidSessionMessage);
    }

    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const currentAccount = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL FOR UPDATE", [account.id]);
      if (!currentAccount.rowCount) throw new UnauthorizedException(invalidSessionMessage);
      const session = await this.createSessionOrMfa(client, account.id);
      await client.query("COMMIT");
      return session;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async getSession(token: string | null): Promise<{ id: string; email: string }> {
    const session = await this.getSessionContext(token);
    return { id: session.accountId, email: session.email };
  }

  async getSessionContext(token: string | null): Promise<{ accountId: string; sessionId: string; email: string; reauthenticatedAt: Date | null }> {
    if (!token) throw new UnauthorizedException("Inicia sesión para continuar.");
    const session = await this.database.pool.query<{ account_id: string; session_id: string; email: string; reauthenticated_at: Date | null }>(
      `SELECT a.id AS account_id, s.id AS session_id, a.email, s.reauthenticated_at
       FROM account_sessions s JOIN accounts a ON a.id = s.account_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [opaqueTokenHash(token)]
    );
    if (!session.rowCount) throw new UnauthorizedException("La sesión ha caducado. Inicia sesión otra vez.");
    const row = session.rows[0];
    return { accountId: row.account_id, sessionId: row.session_id, email: row.email, reauthenticatedAt: row.reauthenticated_at };
  }

  async reauthenticateWithPassword(token: string | null, passwordInput: unknown): Promise<void> {
    const session = await this.getSessionContext(token);
    const password = typeof passwordInput === "string" && passwordInput.length <= 256 ? passwordInput : "";
    const account = await this.database.pool.query<{ password_hash: string | null }>(
      "SELECT password_hash FROM accounts WHERE id = $1", [session.accountId]
    );
    const hash = account.rows[0]?.password_hash ?? await this.dummyPasswordHash;
    const matches = await argon2Verify({ password: password || "invalid-password", hash });
    if (!account.rows[0]?.password_hash || !matches) throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const totp = await client.query("SELECT 1 FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL", [session.accountId]);
      if (totp.rowCount) throw new ConflictException({ code: "TOTP_REAUTH_REQUIRED", message: "Usa un código TOTP o de recuperación para reautenticar esta cuenta." });
      const updated = await client.query("UPDATE account_sessions SET reauthenticated_at = now() WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now() RETURNING id", [session.sessionId, session.accountId]);
      if (!updated.rowCount) throw new UnauthorizedException("La sesión ya no está disponible.");
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  async reauthenticateWithTotp(token: string | null, code: unknown): Promise<void> {
    const session = await this.getSessionContext(token);
    await this.totp.verifyReauthentication(session, code);
  }

  async createExternalSession(accountId: string, googleSubject?: string): Promise<{ token?: string; expiresAt?: Date; mfaChallenge?: string }> {
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const account = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL FOR UPDATE", [accountId]);
      if (!account.rowCount) throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
      if (googleSubject) {
        const identity = await client.query(
          "SELECT 1 FROM account_google_identities WHERE account_id = $1 AND subject = $2 FOR UPDATE",
          [accountId, googleSubject]
        );
        if (!identity.rowCount) throw new UnauthorizedException("No se ha podido iniciar sesión con ese método.");
      }
      const session = await this.createSessionOrMfa(client, accountId);
      await client.query("COMMIT");
      return session;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async completeMfaLogin(challengeToken: string | null, code: unknown): Promise<{ token: string; expiresAt: Date }> {
    const accountId = await this.totp.verifyLoginChallenge(challengeToken, code);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const account = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL FOR UPDATE", [accountId]);
      if (!account.rowCount) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
      const session = await this.createSession(client, accountId);
      await client.query("COMMIT");
      return session;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async revokeSession(token: string | null): Promise<void> {
    if (!token) return;
    await this.database.pool.query(
      "UPDATE account_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [opaqueTokenHash(token)]
    );
  }

  private async createSession(
    client: import("pg").PoolClient,
    accountId: string
  ): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + this.sessionDurationMs);
    await client.query(
      "INSERT INTO account_sessions (account_id, token_hash, expires_at, reauthenticated_at) VALUES ($1, $2, $3, now())",
      [accountId, opaqueTokenHash(token), expiresAt]
    );
    return { token, expiresAt };
  }

  private async createSessionOrMfa(client: import("pg").PoolClient, accountId: string): Promise<{ token?: string; expiresAt?: Date; mfaChallenge?: string }> {
    if (await this.totp.hasEnabledFactor(client, accountId)) {
      return { mfaChallenge: await this.totp.issueLoginChallenge(client, accountId) };
    }
    return this.createSession(client, accountId);
  }
}
