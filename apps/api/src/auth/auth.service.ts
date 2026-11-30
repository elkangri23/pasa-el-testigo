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
import nodemailer from "nodemailer";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";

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
  private readonly transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "127.0.0.1",
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: false,
    connectionTimeout: 2500,
    greetingTimeout: 2500,
    socketTimeout: 5000
  });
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

  constructor(private readonly database: DatabaseService) {}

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
    account: { id: string; email: string };
    token: string;
    expiresAt: Date;
  }> {
    const email = normalizeEmail(input.email);
    const password = typeof input.password === "string" ? input.password : "";
    if (!email || password.length > 256) throw new UnauthorizedException(invalidSessionMessage);

    const result = await this.database.pool.query<{
      id: string;
      email: string;
      password_hash: string;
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
      const session = await this.createSession(client, account.id);
      await client.query("COMMIT");
      return { account: { id: account.id, email: account.email }, ...session };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async getSession(token: string | null): Promise<{ id: string; email: string }> {
    if (!token) throw new UnauthorizedException("Inicia sesión para continuar.");
    const session = await this.database.pool.query<{ id: string; email: string }>(
      `SELECT a.id, a.email
       FROM account_sessions s JOIN accounts a ON a.id = s.account_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [opaqueTokenHash(token)]
    );
    if (!session.rowCount) throw new UnauthorizedException("La sesión ha caducado. Inicia sesión otra vez.");
    return session.rows[0];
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
      "INSERT INTO account_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [accountId, opaqueTokenHash(token), expiresAt]
    );
    return { token, expiresAt };
  }
}
