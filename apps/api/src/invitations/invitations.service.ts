import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException
} from "@nestjs/common";
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { InvitationMailer } from "../handoffs/invitation-mailer";

const invalidChallengeMessage = "El código no es válido o ha caducado. Solicita uno nuevo.";
const genericChallengeMessage = "Si el enlace es válido, enviaremos un código al buzón asociado. Revisa también la carpeta de correo no deseado.";
const sevenDays = 7 * 24 * 60 * 60 * 1000;
const invitationTokenPattern = /^[A-Za-z0-9_-]{40,64}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function tokenDigest(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

@Injectable()
export class InvitationsService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly mailer: InvitationMailer) {}

  async requestChallenge(tokenInput: unknown): Promise<{ challengeId: string; message: string }> {
    const challengeId = randomUUID();
    if (typeof tokenInput !== "string" || !invitationTokenPattern.test(tokenInput)) {
      return { challengeId, message: genericChallengeMessage };
    }

    const client = await this.database.pool.connect();
    let email = "";
    let code = "";
    try {
      await client.query("BEGIN");
      const invitationResult = await client.query<{
        id: string; email_ciphertext: string; recipient_id: string; handoff_id: string;
      }>(
        `SELECT i.id, r.email_ciphertext, r.id AS recipient_id, i.handoff_id
         FROM invitations i
         JOIN handoff_recipients r ON r.id = i.recipient_id
         JOIN handoffs h ON h.id = i.handoff_id
         WHERE i.token_hash = $1 AND i.revoked_at IS NULL
           AND h.status = 'published' AND h.ends_at > now()
         FOR UPDATE OF i`,
        [tokenDigest(tokenInput)]
      );
      const invitation = invitationResult.rows[0];
      if (!invitation) {
        await client.query("ROLLBACK");
        return { challengeId, message: genericChallengeMessage };
      }

      const previous = await client.query<{ sent_at: Date }>(
        "SELECT sent_at FROM invitation_challenges WHERE invitation_id = $1 FOR UPDATE",
        [invitation.id]
      );
      if (previous.rowCount && Date.now() - previous.rows[0].sent_at.getTime() < 60_000) {
        await client.query("ROLLBACK");
        throw new HttpException("Espera un minuto antes de solicitar otro código.", 429);
      }
      const failed = await client.query<{ failed_verification_attempts: number }>(
        "SELECT failed_verification_attempts FROM invitations WHERE id = $1",
        [invitation.id]
      );
      if (failed.rows[0].failed_verification_attempts >= 10) {
        await client.query("ROLLBACK");
        throw new HttpException("Se alcanzó el límite de intentos. Solicita al remitente una invitación nueva.", 429);
      }

      email = this.encryption.decrypt(
        invitation.email_ciphertext,
        `handoffs:${invitation.handoff_id}:recipients:${invitation.recipient_id}:email`
      );
      const emailDigest = this.encryption.keyedDigest(email, "invitation-challenge-email");
      await client.query(
        "DELETE FROM invitation_challenge_email_limits WHERE window_started_at <= now() - interval '24 hours'"
      );
      const emailLimit = await client.query(
        `INSERT INTO invitation_challenge_email_limits (email_digest, window_started_at, send_count)
         VALUES ($1, now(), 1)
         ON CONFLICT (email_digest) DO UPDATE SET
           window_started_at = CASE
             WHEN invitation_challenge_email_limits.window_started_at <= now() - interval '24 hours' THEN now()
             ELSE invitation_challenge_email_limits.window_started_at END,
           send_count = CASE
             WHEN invitation_challenge_email_limits.window_started_at <= now() - interval '24 hours' THEN 1
             ELSE invitation_challenge_email_limits.send_count + 1 END,
           updated_at = now()
         WHERE invitation_challenge_email_limits.window_started_at <= now() - interval '24 hours'
            OR invitation_challenge_email_limits.send_count < 5
         RETURNING email_digest`,
        [emailDigest]
      );
      if (!emailLimit.rowCount) {
        await client.query("ROLLBACK");
        throw new HttpException("Se alcanzó el límite diario de códigos para este buzón.", 429);
      }

      code = randomInt(0, 100_000_000).toString().padStart(8, "0");
      const keyId = this.encryption.activeKeyId;
      const codeDigest = this.encryption.keyedDigest(challengeId + ":" + code, "invitation-code", keyId);
      await client.query(
        `INSERT INTO invitation_challenges (id, invitation_id, code_digest, key_id, attempts, sent_at, expires_at, used_at)
         VALUES ($1, $2, $3, $4, 0, now(), now() + interval '10 minutes', NULL)
         ON CONFLICT (invitation_id) DO UPDATE SET
           id = EXCLUDED.id, code_digest = EXCLUDED.code_digest, key_id = EXCLUDED.key_id,
           attempts = 0, sent_at = now(), expires_at = EXCLUDED.expires_at, used_at = NULL`,
        [challengeId, invitation.id, codeDigest, keyId]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido solicitar el código de verificación.");
    } finally {
      client.release();
    }

    try {
      await this.mailer.sendVerificationCode(email, code);
    } catch {
      await this.database.pool.query(
        "UPDATE invitation_challenges SET used_at = now() WHERE id = $1",
        [challengeId]
      ).catch(() => {});
      process.stderr.write("Invitation verification email delivery failed.\n");
    }
    return { challengeId, message: genericChallengeMessage };
  }

  async verify(input: { token: unknown; challengeId: unknown; code: unknown }): Promise<{ token: string }> {
    if (
      typeof input.token !== "string" || !invitationTokenPattern.test(input.token) ||
      typeof input.challengeId !== "string" || !uuidPattern.test(input.challengeId) ||
      typeof input.code !== "string" || !/^\d{8}$/.test(input.code)
    ) throw new BadRequestException(invalidChallengeMessage);

    const client = await this.database.pool.connect();
    let newSessionToken: string | null = null;
    let invalidCode = false;
    try {
      await client.query("BEGIN");
      const invitationResult = await client.query<{ id: string }>(
        `SELECT i.id FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
         WHERE i.token_hash = $1 AND i.revoked_at IS NULL
           AND h.status = 'published' AND h.ends_at > now()
         FOR UPDATE OF i`,
        [tokenDigest(input.token)]
      );
      const invitation = invitationResult.rows[0];
      if (!invitation) throw new BadRequestException(invalidChallengeMessage);

      const challengeResult = await client.query<{
        id: string; code_digest: string; key_id: string; attempts: number; active: boolean;
      }>(
        `SELECT id, code_digest, key_id, attempts,
                (used_at IS NULL AND expires_at > now()) AS active
         FROM invitation_challenges WHERE id = $1 AND invitation_id = $2 FOR UPDATE`,
        [input.challengeId, invitation.id]
      );
      const challenge = challengeResult.rows[0];
      const invitationAttempts = await client.query<{ failed_verification_attempts: number }>(
        "SELECT failed_verification_attempts FROM invitations WHERE id = $1",
        [invitation.id]
      );
      if (!challenge || !challenge.active || challenge.attempts >= 5 || invitationAttempts.rows[0].failed_verification_attempts >= 10) {
        throw new BadRequestException(invalidChallengeMessage);
      }

      const actual = Buffer.from(
        this.encryption.keyedDigest(input.challengeId + ":" + input.code, "invitation-code", challenge.key_id),
        "hex"
      );
      const expected = Buffer.from(challenge.code_digest.trim(), "hex");
      const matches = actual.length === expected.length && timingSafeEqual(actual, expected);
      if (!matches) {
        await client.query("UPDATE invitation_challenges SET attempts = attempts + 1 WHERE id = $1", [challenge.id]);
        await client.query("UPDATE invitations SET failed_verification_attempts = failed_verification_attempts + 1 WHERE id = $1", [invitation.id]);
        invalidCode = true;
        await client.query("COMMIT");
      } else {
        newSessionToken = randomBytes(32).toString("base64url");
        const sessionHash = tokenDigest(newSessionToken);
        await client.query("UPDATE invitation_challenges SET used_at = now() WHERE id = $1", [challenge.id]);
        await client.query(
          `INSERT INTO invitation_sessions (invitation_id, token_hash, expires_at)
           VALUES ($1, $2, now() + interval '7 days')`,
          [invitation.id, sessionHash]
        );
        await client.query("COMMIT");
      }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido verificar el código.");
    } finally {
      client.release();
    }
    if (invalidCode) throw new BadRequestException(invalidChallengeMessage);
    if (!newSessionToken) throw new InternalServerErrorException("No se ha podido crear la sesión de la invitación.");
    return { token: newSessionToken };
  }

  async getSession(token: string | null): Promise<{ invitationId: string; expiresAt: Date }> {
    if (!token) throw new UnauthorizedException("Verifica el correo para continuar.");
    const result = await this.database.pool.query<{ invitation_id: string; expires_at: Date }>(
      `UPDATE invitation_sessions s
       SET last_seen_at = now(), expires_at = now() + interval '7 days'
       FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
       WHERE s.token_hash = $1 AND s.invitation_id = i.id AND s.revoked_at IS NULL
         AND s.expires_at > now() AND s.last_seen_at > now() - interval '7 days'
         AND i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > now()
       RETURNING s.invitation_id, s.expires_at`,
      [tokenDigest(token)]
    );
    const session = result.rows[0];
    if (!session) throw new UnauthorizedException("La sesión ha caducado. Vuelve a verificar el correo.");
    return { invitationId: session.invitation_id, expiresAt: session.expires_at };
  }

  async revokeSession(token: string | null): Promise<void> {
    if (!token) return;
    await this.database.pool.query(
      "UPDATE invitation_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [tokenDigest(token)]
    );
  }
}
