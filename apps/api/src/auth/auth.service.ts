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
const recentAuthenticationMs = 5 * 60 * 1000;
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

async function hashPassword(password: string): Promise<string> {
  return argon2id({ password, salt: randomBytes(16), parallelism: 1, iterations: 3, memorySize: 65536, hashLength: 32, outputType: "encoded" });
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

    const challenge = await this.database.pool.query(
      `INSERT INTO registration_challenges
        (id, email, code_digest, key_id, expires_at, attempts)
       VALUES ($1, $2, $3, $4, now() + interval '10 minutes', 0)
       ON CONFLICT (email)
       DO UPDATE SET id = EXCLUDED.id,
                     code_digest = EXCLUDED.code_digest,
                     key_id = EXCLUDED.key_id,
                     sent_at = now(),
                     expires_at = EXCLUDED.expires_at,
                     attempts = 0
       WHERE registration_challenges.sent_at < now() - interval '60 seconds'
       RETURNING id`,
      [challengeId, email, codeDigest, keyId]
    );

    if (!challenge.rowCount) {
      const currentChallenge = await this.database.pool.query<{ id: string }>(
        "SELECT id FROM registration_challenges WHERE email = $1 AND expires_at > now()",
        [email]
      );
      return {
        challengeId: currentChallenge.rows[0]?.id ?? challengeId,
        message: genericMessage
      };
    }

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
      closure_requested_at: Date | null;
    }>("SELECT id, email, password_hash, verified_at, closure_requested_at FROM accounts WHERE email = $1", [email]);
    const account = result.rows[0];
    const hash = account?.password_hash ?? (await this.dummyPasswordHash);
    const matches = await argon2Verify({ password: password || "invalid-password", hash });

    if (!account || !account.verified_at || account.closure_requested_at || !matches) {
      throw new UnauthorizedException(invalidSessionMessage);
    }

    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const currentAccount = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL AND closure_requested_at IS NULL FOR UPDATE", [account.id]);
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
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND a.closure_requested_at IS NULL`,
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

  async requestPasswordReset(emailInput: unknown): Promise<{ message: string }> {
    const message = "Si la dirección corresponde a una cuenta, recibirás un enlace para continuar.";
    const email = normalizeEmail(emailInput);
    if (!email) return { message };
    const account = await this.database.pool.query<{ id: string }>("SELECT id FROM accounts WHERE email = $1 AND verified_at IS NOT NULL AND closure_requested_at IS NULL", [email]);
    if (!account.rowCount) return { message };
    const token = randomBytes(32).toString("base64url");
    const inserted = await this.database.pool.query<{ account_id: string }>(
      `INSERT INTO account_password_resets (account_id, token_hash, expires_at, last_sent_at)
       VALUES ($1, $2, now() + interval '30 minutes', now())
       ON CONFLICT (account_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, created_at = now(), expires_at = EXCLUDED.expires_at, last_sent_at = now()
       WHERE account_password_resets.last_sent_at < now() - interval '1 minute'
       RETURNING account_id`, [account.rows[0].id, opaqueTokenHash(token)]
    );
    if (inserted.rowCount) {
      const link = `${process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000"}/restablecer?token=${encodeURIComponent(token)}`;
      try { await this.transport.sendMail({ from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>", to: email, subject: "Enlace para recuperar tu cuenta", text: `Abre este enlace para elegir una contraseña nueva. Caduca en 30 minutos y solo se puede usar una vez:\n\n${link}\n\nLa recuperación no desactiva el segundo factor. Si no has solicitado este cambio, ignora el mensaje.` }); }
      catch { process.stderr.write("Password recovery email delivery failed.\n"); }
    }
    return { message };
  }

  async resetPassword(tokenInput: unknown, passwordInput: unknown): Promise<void> {
    const passwordProblem = passwordError(passwordInput);
    if (passwordProblem) throw new BadRequestException(passwordProblem);
    if (typeof tokenInput !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(tokenInput)) throw new BadRequestException("El enlace no es válido o ha caducado.");
    const tokenHash = opaqueTokenHash(tokenInput);
    const available = await this.database.pool.query("SELECT 1 FROM account_password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()", [tokenHash]);
    if (!available.rowCount) throw new BadRequestException("El enlace no es válido o ha caducado.");
    const passwordHash = await hashPassword(passwordInput as string);
    const client = await this.database.pool.connect();
    let email: string | null = null;
    try {
      await client.query("BEGIN");
      const reset = await client.query<{ account_id: string }>("SELECT account_id FROM account_password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() FOR UPDATE", [tokenHash]);
      if (!reset.rowCount) throw new BadRequestException("El enlace no es válido o ha caducado.");
      const account = await client.query<{ email: string }>("SELECT email FROM accounts WHERE id = $1 AND verified_at IS NOT NULL AND closure_requested_at IS NULL FOR UPDATE", [reset.rows[0].account_id]);
      if (!account.rowCount) throw new BadRequestException("El enlace no es válido o ha caducado.");
      email = account.rows[0].email;
      await client.query("UPDATE accounts SET password_hash = $2 WHERE id = $1", [reset.rows[0].account_id, passwordHash]);
      await client.query("UPDATE account_password_resets SET used_at = now() WHERE account_id = $1", [reset.rows[0].account_id]);
      await client.query("UPDATE account_sessions SET revoked_at = now() WHERE account_id = $1 AND revoked_at IS NULL", [reset.rows[0].account_id]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    if (email) await this.sendSecurityNotice(email, "Se ha cambiado la contraseña de tu cuenta. El segundo factor permanece activo si estaba configurado.");
  }

  async listSessions(token: string | null): Promise<{ sessions: Array<{ id: string; createdAt: Date; expiresAt: Date; current: boolean }> }> {
    const session = await this.getSessionContext(token);
    const result = await this.database.pool.query<{ id: string; created_at: Date; expires_at: Date }>(
      "SELECT id, created_at, expires_at FROM account_sessions WHERE account_id = $1 AND revoked_at IS NULL AND expires_at > now() ORDER BY created_at DESC",
      [session.accountId]
    );
    return { sessions: result.rows.map((row) => ({ id: row.id, createdAt: row.created_at, expiresAt: row.expires_at, current: row.id === session.sessionId })) };
  }

  async revokeOtherSessions(token: string | null): Promise<void> {
    const session = await this.getSessionContext(token);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await this.lockRecentSession(client, session.accountId, session.sessionId);
      await client.query("UPDATE account_sessions SET revoked_at = now() WHERE account_id = $1 AND id <> $2 AND revoked_at IS NULL", [session.accountId, session.sessionId]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  async revokeOtherSession(token: string | null, targetId: string): Promise<void> {
    const session = await this.getSessionContext(token);
    if (!/^[0-9a-f-]{36}$/i.test(targetId) || targetId === session.sessionId) throw new BadRequestException("Selecciona otra sesión válida.");
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await this.lockRecentSession(client, session.accountId, session.sessionId);
      await client.query("UPDATE account_sessions SET revoked_at = now() WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL", [targetId, session.accountId]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  async changePassword(token: string | null, passwordInput: unknown): Promise<void> {
    const passwordProblem = passwordError(passwordInput);
    if (passwordProblem) throw new BadRequestException(passwordProblem);
    const session = await this.requireRecentSession(token);
    const passwordHash = await hashPassword(passwordInput as string);
    const client = await this.database.pool.connect();
    let email = "";
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const active = await client.query("SELECT id FROM account_sessions WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now() AND reauthenticated_at > now() - interval '5 minutes' FOR UPDATE", [session.sessionId, session.accountId]);
      if (!active.rowCount) throw new UnauthorizedException("Reautentícate para continuar.");
      const account = await client.query<{ email: string }>("UPDATE accounts SET password_hash = $2 WHERE id = $1 RETURNING email", [session.accountId, passwordHash]);
      email = account.rows[0].email;
      await client.query("UPDATE account_sessions SET revoked_at = now() WHERE account_id = $1 AND id <> $2 AND revoked_at IS NULL", [session.accountId, session.sessionId]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    await this.sendSecurityNotice(email, "Se ha cambiado la contraseña de tu cuenta. Si no has sido tú, recupera el acceso cuanto antes.");
  }

  async requestEmailChange(token: string | null, emailInput: unknown): Promise<{ message: string }> {
    const session = await this.getSessionContext(token);
    const newEmail = normalizeEmail(emailInput);
    if (!newEmail) throw new BadRequestException("Escribe una dirección de correo válida.");
    if (newEmail === session.email) throw new BadRequestException("Esa ya es la dirección actual.");
    const tokenValue = randomBytes(32).toString("base64url");
    const client = await this.database.pool.connect();
    let allowed = false;
    try {
      await client.query("BEGIN");
      await this.lockRecentSession(client, session.accountId, session.sessionId);
      const conflict = await client.query("SELECT 1 FROM accounts WHERE email = $1", [newEmail]);
      if (conflict.rowCount) throw new ConflictException("No se ha podido iniciar el cambio de correo.");
      await client.query("DELETE FROM account_email_changes WHERE used_at IS NOT NULL OR expires_at <= now()");
      const created = await client.query(
        `INSERT INTO account_email_changes (account_id, pending_email, token_hash, expires_at, last_sent_at)
         VALUES ($1, $2, $3, now() + interval '30 minutes', now())
         ON CONFLICT (account_id) DO UPDATE SET pending_email = EXCLUDED.pending_email, token_hash = EXCLUDED.token_hash, created_at = now(), expires_at = EXCLUDED.expires_at, last_sent_at = now()
         WHERE account_email_changes.last_sent_at < now() - interval '1 minute'`,
        [session.accountId, newEmail, opaqueTokenHash(tokenValue)]
      );
      allowed = Boolean(created.rowCount);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    if (!allowed) return { message: "Si se puede cambiar a esa dirección, recibirás un enlace de confirmación." };
    const link = `${process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000"}/confirmar-correo?token=${encodeURIComponent(tokenValue)}`;
    try { await this.transport.sendMail({ from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>", to: newEmail, subject: "Confirma el nuevo correo de tu cuenta", text: `Confirma la nueva dirección desde este enlace. Caduca en 30 minutos y solo se puede usar una vez:\n\n${link}` }); }
    catch { process.stderr.write("Email change delivery failed.\n"); }
    await this.sendSecurityNotice(session.email, "Se ha solicitado cambiar el correo de esta cuenta. Si no has sido tú, revisa las sesiones y métodos de acceso.");
    return { message: "Si se puede cambiar a esa dirección, recibirás un enlace de confirmación." };
  }

  async requestAccountClosure(token: string | null): Promise<{ requestedAt: Date; scheduledDeletionAt: Date }> {
    const session = await this.requireRecentSession(token);
    const cancellationToken = randomBytes(32).toString("base64url");
    const client = await this.database.pool.connect();
    let requestedAt = new Date();
    try {
      await client.query("BEGIN");
      await this.lockRecentSession(client, session.accountId, session.sessionId);
      const account = await client.query<{ closure_requested_at: Date | null }>(
        "SELECT closure_requested_at FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]
      );
      if (!account.rowCount || account.rows[0].closure_requested_at) throw new ConflictException("El cierre de esta cuenta ya está solicitado.");
      const marked = await client.query<{ closure_requested_at: Date }>(
        "UPDATE accounts SET closure_requested_at = clock_timestamp() WHERE id = $1 RETURNING closure_requested_at", [session.accountId]
      );
      requestedAt = marked.rows[0].closure_requested_at;
      await client.query(
        `INSERT INTO account_closure_cancellations (account_id, token_hash, expires_at, token_ciphertext)
         VALUES ($1, $2, $3::timestamptz + interval '30 days', $4)`,
        [session.accountId, opaqueTokenHash(cancellationToken), requestedAt, this.encryption.encrypt(cancellationToken, `account_closure_cancellations:${session.accountId}:token`)]
      );
      await client.query("UPDATE account_sessions SET revoked_at = clock_timestamp() WHERE account_id = $1 AND revoked_at IS NULL", [session.accountId]);
      await client.query("DELETE FROM card_collaborators WHERE account_id = $1", [session.accountId]);
      await client.query("DELETE FROM card_collaborators cc USING cards c WHERE cc.card_id = c.id AND c.owner_id = $1", [session.accountId]);
      await client.query(
        `UPDATE invitations i SET revoked_at = COALESCE(i.revoked_at, clock_timestamp())
         FROM handoffs h WHERE i.handoff_id = h.id AND h.owner_id = $1`, [session.accountId]
      );
      await client.query(
        `UPDATE invitation_sessions s SET revoked_at = COALESCE(s.revoked_at, clock_timestamp())
         FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
         WHERE s.invitation_id = i.id AND h.owner_id = $1 AND s.revoked_at IS NULL`, [session.accountId]
      );
      await client.query(
        `UPDATE invitation_challenges c SET used_at = COALESCE(c.used_at, clock_timestamp())
         FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
         WHERE c.invitation_id = i.id AND h.owner_id = $1 AND c.used_at IS NULL`, [session.accountId]
      );
      await client.query(
        `UPDATE invitation_outbox o SET status = 'failed', error_code = 'INVITATION_REVOKED', processing_started_at = NULL
         FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
         WHERE o.invitation_id = i.id AND h.owner_id = $1 AND o.status IN ('queued', 'failed')`, [session.accountId]
      );
      await client.query("DELETE FROM account_password_resets WHERE account_id = $1", [session.accountId]);
      await client.query("DELETE FROM account_email_changes WHERE account_id = $1", [session.accountId]);
      await client.query("DELETE FROM account_auth_flows WHERE account_id = $1 OR session_id IN (SELECT id FROM account_sessions WHERE account_id = $1)", [session.accountId]);
      await client.query("DELETE FROM account_mfa_challenges WHERE account_id = $1", [session.accountId]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    await this.dispatchClosureNotifications().catch(() => process.stderr.write("Account closure notification dispatch failed.\n"));
    return { requestedAt, scheduledDeletionAt: new Date(requestedAt.getTime() + 30 * 24 * 60 * 60 * 1000) };
  }

  async dispatchClosureNotifications(): Promise<void> {
    const client = await this.database.pool.connect();
    let jobs: Array<{ account_id: string; email: string; token_ciphertext: string; notification_attempts: number }> = [];
    try {
      await client.query("BEGIN");
      const due = await client.query<{ account_id: string; email: string; token_ciphertext: string; notification_attempts: number }>(
        `SELECT c.account_id, a.email, c.token_ciphertext, c.notification_attempts
         FROM account_closure_cancellations c JOIN accounts a ON a.id = c.account_id
         WHERE c.notification_sent_at IS NULL AND c.token_ciphertext IS NOT NULL
           AND c.expires_at > clock_timestamp() AND c.notification_available_at <= clock_timestamp()
         ORDER BY c.notification_available_at, c.created_at LIMIT 20 FOR UPDATE OF c SKIP LOCKED`
      );
      jobs = due.rows;
      if (jobs.length) await client.query(
        `UPDATE account_closure_cancellations SET notification_attempts = notification_attempts + 1,
           notification_available_at = clock_timestamp() + interval '5 minutes'
         WHERE account_id = ANY($1::uuid[])`, [jobs.map((job) => job.account_id)]
      );
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }

    for (const job of jobs) {
      try {
        const token = this.encryption.decrypt(job.token_ciphertext, `account_closure_cancellations:${job.account_id}:token`);
        const link = `${process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000"}/cancelar-cierre#token=${encodeURIComponent(token)}`;
        await this.transport.sendMail({
          from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>", to: job.email,
          subject: "Cierre solicitado para tu cuenta",
          text: `Tu cuenta se eliminará en 30 días. Las sesiones y los enlaces de tus relevos se han revocado. Si no has solicitado este cierre, cancélalo desde este enlace de un solo uso, que caduca en 30 días:\n\n${link}\n\nLa cancelación no reactiva enlaces ni sesiones anteriores.`
        });
        await this.database.pool.query(
          `UPDATE account_closure_cancellations SET notification_sent_at = clock_timestamp(), token_ciphertext = NULL
           WHERE account_id = $1 AND notification_sent_at IS NULL`, [job.account_id]
        );
      } catch {
        await this.database.pool.query(
          `UPDATE account_closure_cancellations SET notification_available_at = clock_timestamp() +
             make_interval(secs => LEAST(3600, GREATEST(60, notification_attempts * 60)))
           WHERE account_id = $1 AND notification_sent_at IS NULL`, [job.account_id]
        ).catch(() => {});
      }
    }
  }

  async cancelAccountClosure(tokenInput: unknown): Promise<void> {
    if (typeof tokenInput !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(tokenInput)) throw new BadRequestException("El enlace no es válido o ha caducado.");
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const cancellation = await client.query<{ account_id: string }>(
        `SELECT c.account_id FROM account_closure_cancellations c JOIN accounts a ON a.id = c.account_id
         WHERE c.token_hash = $1 AND c.expires_at > clock_timestamp() AND a.closure_requested_at > clock_timestamp() - interval '30 days'
         FOR UPDATE OF c, a`, [opaqueTokenHash(tokenInput)]
      );
      if (!cancellation.rowCount) throw new BadRequestException("El enlace no es válido o ha caducado.");
      await client.query("UPDATE accounts SET closure_requested_at = NULL WHERE id = $1", [cancellation.rows[0].account_id]);
      await client.query("DELETE FROM account_closure_cancellations WHERE account_id = $1", [cancellation.rows[0].account_id]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  async eraseAccountNow(token: string | null): Promise<void> {
    const session = await this.requireRecentSession(token);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await this.lockRecentSession(client, session.accountId, session.sessionId);
      await client.query(
        `INSERT INTO photo_purge_queue (photo_id)
         SELECT p.id FROM photos p JOIN cards c ON c.id = p.card_id WHERE c.owner_id = $1
         ON CONFLICT (photo_id) DO NOTHING`, [session.accountId]
      );
      const removed = await client.query("DELETE FROM accounts WHERE id = $1 RETURNING id", [session.accountId]);
      if (!removed.rowCount) throw new UnauthorizedException("La sesión ha caducado. Inicia sesión otra vez.");
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  async confirmEmailChange(tokenInput: unknown): Promise<void> {
    if (typeof tokenInput !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(tokenInput)) throw new BadRequestException("El enlace no es válido o ha caducado.");
    const client = await this.database.pool.connect();
    let oldEmail = ""; let newEmail = "";
    try {
      await client.query("BEGIN");
      const tokenHash = opaqueTokenHash(tokenInput);
      const hint = await client.query<{ account_id: string }>("SELECT account_id FROM account_email_changes WHERE token_hash = $1", [tokenHash]);
      if (!hint.rowCount) throw new BadRequestException("El enlace no es válido o ha caducado.");
      await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [hint.rows[0].account_id]);
      const change = await client.query<{ account_id: string; pending_email: string }>("SELECT account_id, pending_email FROM account_email_changes WHERE token_hash = $1 AND account_id = $2 AND used_at IS NULL AND expires_at > now() FOR UPDATE", [tokenHash, hint.rows[0].account_id]);
      if (!change.rowCount) throw new BadRequestException("El enlace no es válido o ha caducado.");
      const old = await client.query<{ email: string }>("SELECT email FROM accounts WHERE id = $1", [change.rows[0].account_id]);
      oldEmail = old.rows[0].email;
      let updated: import("pg").QueryResult<{ email: string }>;
      try {
        updated = await client.query<{ email: string }>("UPDATE accounts SET email = $2 WHERE id = $1 RETURNING email", [change.rows[0].account_id, change.rows[0].pending_email]);
      } catch (error) {
        if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") throw new ConflictException("No se ha podido confirmar esa dirección de correo.");
        throw error;
      }
      newEmail = updated.rows[0].email;
      await client.query("UPDATE account_email_changes SET used_at = now() WHERE account_id = $1", [change.rows[0].account_id]);
      await client.query("UPDATE account_sessions SET revoked_at = now() WHERE account_id = $1 AND revoked_at IS NULL", [change.rows[0].account_id]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    await this.sendSecurityNotice(oldEmail, "La dirección de correo de tu cuenta se ha actualizado.");
    await this.sendSecurityNotice(newEmail, "Esta dirección se ha asociado a una cuenta de Pasa el Testigo.");
  }

  private async requireRecentSession(token: string | null): Promise<{ accountId: string; sessionId: string; email: string; reauthenticatedAt: Date | null }> {
    const session = await this.getSessionContext(token);
    if (!session.reauthenticatedAt || session.reauthenticatedAt.getTime() < Date.now() - recentAuthenticationMs) throw new UnauthorizedException("Reautentícate para continuar.");
    return session;
  }

  private async lockRecentSession(client: import("pg").PoolClient, accountId: string, sessionId: string): Promise<void> {
    await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [accountId]);
    const active = await client.query(
      "SELECT id FROM account_sessions WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now() AND reauthenticated_at > now() - interval '5 minutes' FOR UPDATE",
      [sessionId, accountId]
    );
    if (!active.rowCount) throw new UnauthorizedException("Reautentícate para continuar.");
  }

  private async sendSecurityNotice(email: string, text: string): Promise<void> {
    try { await this.transport.sendMail({ from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>", to: email, subject: "Aviso de seguridad de tu cuenta", text }); }
    catch { process.stderr.write("Account security notification delivery failed.\n"); }
  }

  async createExternalSession(accountId: string, googleSubject?: string): Promise<{ token?: string; expiresAt?: Date; mfaChallenge?: string }> {
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
        const account = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL AND closure_requested_at IS NULL FOR UPDATE", [accountId]);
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
      const account = await client.query("SELECT id FROM accounts WHERE id = $1 AND verified_at IS NOT NULL AND closure_requested_at IS NULL FOR UPDATE", [accountId]);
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
