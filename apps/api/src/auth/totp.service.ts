import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { createSmtpTransport } from "../mail/smtp-transport";

type SessionContext = { accountId: string; sessionId: string; email: string; reauthenticatedAt: Date | null };
type FactorRow = { secret_ciphertext: string; pending_expires_at: Date | null; enabled_at: Date | null; last_counter: string; failed_attempts: number; locked_until: Date | null };
type MfaChallengeRow = { id: string; account_id: string; attempts: number; expires_at: Date; consumed_at: Date | null };
const stepMs = 30_000;
const factorContext = (id: string) => `account_totp_factors:${id}:secret`;

// Este es un token aleatorio de 256 bits y solo vive cinco minutos; SHA-256 evita guardar el bearer en claro.
// No es una contraseña humana de baja entropía que requiera un KDF costoso como Argon2id.
function tokenHash(token: string): string { return createHash("sha256").update(token, "utf8").digest("hex"); }
function normalizedCode(value: unknown): string { return typeof value === "string" ? value.replace(/[\s-]/g, "").toUpperCase() : ""; }

function encodeBase32(bytes: Buffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { output += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}

function decodeBase32(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of input.replace(/=+$/g, "").toUpperCase()) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw new Error("Invalid TOTP secret.");
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) { output.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(output);
}

function totpCounter(secret: string, counter: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", decodeBase32(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24) | ((digest[offset + 1] & 0xff) << 16) | ((digest[offset + 2] & 0xff) << 8) | (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

function matchingCounter(secret: string, submitted: string, minimumCounter: number, currentCounter = Math.floor(Date.now() / stepMs)): number | null {
  if (!/^\d{6}$/.test(submitted)) return null;
  for (const counter of [currentCounter - 1, currentCounter, currentCounter + 1]) {
    if (counter <= minimumCounter) continue;
    const expected = Buffer.from(totpCounter(secret, counter));
    const actual = Buffer.from(submitted);
    if (expected.length === actual.length && timingSafeEqual(expected, actual)) return counter;
  }
  return null;
}

@Injectable()
export class TotpService {
  private readonly encryption = FieldEncryption.fromEnvironment();
  private readonly mailer = createSmtpTransport();

  constructor(private readonly database: DatabaseService) {}

  async hasEnabledFactor(client: import("pg").PoolClient, accountId: string): Promise<boolean> {
    const result = await client.query("SELECT 1 FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL", [accountId]);
    return Boolean(result.rowCount);
  }

  async issueLoginChallenge(client: import("pg").PoolClient, accountId: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    await client.query("DELETE FROM account_mfa_challenges WHERE expires_at <= now() OR consumed_at < now() - interval '1 day'");
    await client.query(
      "INSERT INTO account_mfa_challenges (account_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '5 minutes')",
      [accountId, tokenHash(token)]
    );
    return token;
  }

  async getStatus(session: SessionContext) {
    const [factor, recovery] = await Promise.all([
      this.database.pool.query("SELECT enabled_at FROM account_totp_factors WHERE account_id = $1", [session.accountId]),
      this.database.pool.query("SELECT count(*)::int AS count FROM account_recovery_codes WHERE account_id = $1 AND consumed_at IS NULL", [session.accountId])
    ]);
    return { enabled: Boolean(factor.rows[0]?.enabled_at), recoveryCodesRemaining: recovery.rows[0].count, reauthenticationRequired: !this.isRecentlyAuthenticated(session.reauthenticatedAt) };
  }

  async beginSetup(session: SessionContext) {
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const account = await client.query<{ email: string }>("SELECT email FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      if (!account.rowCount) throw new UnauthorizedException("La sesión ya no está disponible.");
      const current = await client.query<FactorRow>("SELECT * FROM account_totp_factors WHERE account_id = $1 FOR UPDATE", [session.accountId]);
      if (current.rows[0]?.enabled_at) throw new ConflictException("El segundo factor TOTP ya está activo.");
      if (current.rows[0]?.locked_until && new Date(current.rows[0].locked_until).getTime() > Date.now()) throw new ConflictException("Espera antes de volver a configurar el segundo factor.");
      if (current.rows[0]?.pending_expires_at && new Date(current.rows[0].pending_expires_at).getTime() > Date.now()) {
        const pendingSecret = this.encryption.decrypt(current.rows[0].secret_ciphertext, factorContext(session.accountId));
        await client.query("COMMIT");
        return this.setupPayload(pendingSecret, account.rows[0].email);
      }
      const secret = encodeBase32(randomBytes(20));
      await client.query(
        `INSERT INTO account_totp_factors (account_id, secret_ciphertext, pending_expires_at, updated_at)
         VALUES ($1, $2, now() + interval '10 minutes', now())
         ON CONFLICT (account_id) DO UPDATE SET secret_ciphertext = EXCLUDED.secret_ciphertext,
           pending_expires_at = EXCLUDED.pending_expires_at, updated_at = now()` ,
        [session.accountId, this.encryption.encrypt(secret, factorContext(session.accountId))]
      );
      await client.query("COMMIT");
      return this.setupPayload(secret, account.rows[0].email);
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  async enable(session: SessionContext, codeInput: unknown) {
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const client = await this.database.pool.connect();
    let recoveryCodes: string[] = [];
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const result = await client.query<FactorRow>("SELECT * FROM account_totp_factors WHERE account_id = $1 FOR UPDATE", [session.accountId]);
      const factor = result.rows[0];
      if (!factor || factor.enabled_at || !factor.pending_expires_at || new Date(factor.pending_expires_at).getTime() <= Date.now()) {
        throw new ConflictException("La configuración TOTP ha caducado. Iníciala de nuevo.");
      }
      if (factor.locked_until && new Date(factor.locked_until).getTime() > Date.now()) throw new ConflictException("Espera antes de volver a verificar el segundo factor.");
      const secret = this.encryption.decrypt(factor.secret_ciphertext, factorContext(session.accountId));
      const counter = matchingCounter(secret, normalizedCode(codeInput), -1);
      if (counter === null) {
        const attempts = Math.min(Number(factor.failed_attempts) + 1, 5);
        await client.query("UPDATE account_totp_factors SET failed_attempts = $2::smallint, locked_until = CASE WHEN $2::integer >= 5 THEN now() + interval '15 minutes' ELSE locked_until END, updated_at = now() WHERE account_id = $1", [session.accountId, attempts]);
        await client.query("COMMIT");
        throw new UnauthorizedException("El código no es válido o ha caducado.");
      }
      recoveryCodes = Array.from({ length: 10 }, () => formatRecoveryCode(randomBytes(10).toString("hex")));
      await client.query("DELETE FROM account_recovery_codes WHERE account_id = $1", [session.accountId]);
      for (const code of recoveryCodes) {
        await client.query(
          "INSERT INTO account_recovery_codes (account_id, code_digest, key_id) VALUES ($1, $2, $3)",
          [session.accountId, this.encryption.keyedDigest(normalizedCode(code), `account-recovery:${session.accountId}`), this.encryption.activeKeyId]
        );
      }
      await client.query(
        "UPDATE account_totp_factors SET enabled_at = now(), pending_expires_at = NULL, last_counter = $2, failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE account_id = $1",
        [session.accountId, counter]
      );
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    await this.sendSecurityNotice(session.email);
    return { recoveryCodes };
  }

  async disable(session: SessionContext) {
    this.requireRecentAuthentication(session.reauthenticatedAt);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const result = await client.query("DELETE FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL RETURNING account_id", [session.accountId]);
      if (!result.rowCount) throw new ConflictException("El segundo factor TOTP no está activo.");
      await client.query("DELETE FROM account_recovery_codes WHERE account_id = $1", [session.accountId]);
      await client.query("DELETE FROM account_mfa_challenges WHERE account_id = $1", [session.accountId]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    await this.sendSecurityNotice(session.email);
    return { disabled: true };
  }

  async verifyLoginChallenge(token: string | null, codeInput: unknown): Promise<string> {
    if (!token || token.length > 128) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
    const submitted = normalizedCode(codeInput);
    const client = await this.database.pool.connect();
    let accountId: string | null = null;
    let email: string | null = null;
    let usedRecovery = false;
    try {
      await client.query("BEGIN");
      const candidate = await client.query<{ account_id: string }>("SELECT account_id FROM account_mfa_challenges WHERE token_hash = $1", [tokenHash(token)]);
      const candidateAccountId = candidate.rows[0]?.account_id;
      if (!candidateAccountId) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
      const account = await client.query<{ email: string }>("SELECT email FROM accounts WHERE id = $1 AND closure_requested_at IS NULL FOR UPDATE", [candidateAccountId]);
      if (!account.rowCount) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
      const challengeResult = await client.query<MfaChallengeRow>(
        `SELECT * FROM account_mfa_challenges WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > now() AND attempts < 5 FOR UPDATE`, [tokenHash(token)]
      );
      const challenge = challengeResult.rows[0];
      if (!challenge || challenge.account_id !== candidateAccountId) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
      const factorResult = await client.query<FactorRow>("SELECT * FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL FOR UPDATE", [challenge.account_id]);
      const factor = factorResult.rows[0];
      if (!account.rowCount || !factor || (factor.locked_until && new Date(factor.locked_until).getTime() > Date.now())) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");

      const recoveryId = await this.consumeRecoveryCode(client, challenge.account_id, submitted);
      const matchedRecovery = recoveryId !== null;
      usedRecovery = matchedRecovery;
      const secret = this.encryption.decrypt(factor.secret_ciphertext, factorContext(challenge.account_id));
      const counter = matchedRecovery ? null : matchingCounter(secret, submitted, Number(factor.last_counter));
      if (!matchedRecovery && counter === null) {
        const nextAttempts = Number(factor.failed_attempts) + 1;
        await client.query("UPDATE account_mfa_challenges SET attempts = attempts + 1, consumed_at = CASE WHEN attempts + 1 >= 5 THEN now() ELSE consumed_at END WHERE id = $1", [challenge.id]);
        await client.query(
          "UPDATE account_totp_factors SET failed_attempts = $2::smallint, locked_until = CASE WHEN $2::integer >= 5 THEN now() + interval '15 minutes' ELSE locked_until END, updated_at = now() WHERE account_id = $1",
          [challenge.account_id, Math.min(nextAttempts, 5)]
        );
        await client.query("COMMIT");
        throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
      }
      if (matchedRecovery) {
        // consumeRecoveryCode locked and marked the matching row within this transaction.
        await client.query("UPDATE account_totp_factors SET failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE account_id = $1", [challenge.account_id]);
      } else {
        await client.query("UPDATE account_totp_factors SET last_counter = $2, failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE account_id = $1", [challenge.account_id, counter]);
      }
      await client.query("UPDATE account_mfa_challenges SET consumed_at = now() WHERE id = $1", [challenge.id]);
      accountId = challenge.account_id;
      email = account.rows[0].email;
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    if (usedRecovery && email) await this.sendSecurityNotice(email);
    if (!accountId) throw new UnauthorizedException("El segundo factor no es válido o ha caducado.");
    return accountId;
  }

  async verifyReauthentication(session: SessionContext, codeInput: unknown): Promise<void> {
    const submitted = normalizedCode(codeInput);
    const client = await this.database.pool.connect();
    let usedRecovery = false;
    try {
      await client.query("BEGIN");
      const account = await client.query<{ email: string }>("SELECT email FROM accounts WHERE id = $1 FOR UPDATE", [session.accountId]);
      const activeSession = await client.query("SELECT id FROM account_sessions WHERE id = $1 AND account_id = $2 AND revoked_at IS NULL AND expires_at > now() FOR UPDATE", [session.sessionId, session.accountId]);
      const result = await client.query<FactorRow>("SELECT * FROM account_totp_factors WHERE account_id = $1 AND enabled_at IS NOT NULL FOR UPDATE", [session.accountId]);
      const factor = result.rows[0];
      if (!account.rowCount || !activeSession.rowCount || !factor) throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
      if (factor.locked_until && new Date(factor.locked_until).getTime() > Date.now()) throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
      const recoveryId = await this.consumeRecoveryCode(client, session.accountId, submitted);
      usedRecovery = recoveryId !== null;
      const secret = this.encryption.decrypt(factor.secret_ciphertext, factorContext(session.accountId));
      const counter = usedRecovery ? null : matchingCounter(secret, submitted, Number(factor.last_counter));
      if (!usedRecovery && counter === null) {
        const attempts = Math.min(Number(factor.failed_attempts) + 1, 5);
        await client.query("UPDATE account_totp_factors SET failed_attempts = $2::smallint, locked_until = CASE WHEN $2::integer >= 5 THEN now() + interval '15 minutes' ELSE locked_until END, updated_at = now() WHERE account_id = $1", [session.accountId, attempts]);
        await client.query("COMMIT");
        throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
      }
      if (usedRecovery) {
        await client.query("UPDATE account_totp_factors SET failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE account_id = $1", [session.accountId]);
      } else {
        await client.query("UPDATE account_totp_factors SET last_counter = $2, failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE account_id = $1", [session.accountId, counter]);
      }
      const updatedSession = await client.query("UPDATE account_sessions SET reauthenticated_at = now() WHERE id = $1 RETURNING id", [session.sessionId]);
      if (!updatedSession.rowCount) throw new UnauthorizedException("No se ha podido reautenticar la cuenta.");
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    if (usedRecovery) await this.sendSecurityNotice(session.email);
  }

  private async consumeRecoveryCode(client: import("pg").PoolClient, accountId: string, submitted: string): Promise<string | null> {
    const codes = await client.query<{ id: string; code_digest: string; key_id: string }>("SELECT id, code_digest, key_id FROM account_recovery_codes WHERE account_id = $1 AND consumed_at IS NULL FOR UPDATE", [accountId]);
    for (const row of codes.rows) {
      const expected = Buffer.from(row.code_digest.trim());
      const actual = Buffer.from(this.encryption.keyedDigest(submitted, `account-recovery:${accountId}`, row.key_id));
      if (expected.length === actual.length && timingSafeEqual(expected, actual)) {
        const consumed = await client.query("UPDATE account_recovery_codes SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL", [row.id]);
        return consumed.rowCount ? row.id : null;
      }
    }
    return null;
  }

  private isRecentlyAuthenticated(value: Date | null): boolean { return Boolean(value && value.getTime() >= Date.now() - 5 * 60_000); }
  private setupPayload(secret: string, email: string) {
    const issuer = "Pasa el Testigo";
    const label = `${issuer}:${email}`;
    const otpauthUrl = `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
    return { secret, otpauthUrl, expiresInSeconds: 600 };
  }

  private requireRecentAuthentication(value: Date | null) {
    if (!this.isRecentlyAuthenticated(value)) throw new ConflictException({ code: "REAUTHENTICATION_REQUIRED", message: "Reautentícate para continuar con este cambio." });
  }

  private async sendSecurityNotice(email: string) {
    try {
      await this.mailer.sendMail({
        from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>", to: email,
        subject: "Cambio de seguridad en tu cuenta",
        text: "Se ha realizado un cambio de seguridad en tu cuenta de Pasa el Testigo. Si no lo has iniciado, entra en tu cuenta y revisa tus métodos de acceso."
      });
    } catch { process.stderr.write("Account security notification delivery failed.\n"); }
  }
}

function formatRecoveryCode(hex: string): string { return hex.toUpperCase().match(/.{1,5}/g)?.join("-") ?? hex.toUpperCase(); }
