import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException
} from "@nestjs/common";
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { InvitationMailer } from "../handoffs/invitation-mailer";
import { projectSnapshot } from "../handoffs/handoff-projection";
import { PhotoStorageService } from "../photos/photo-storage.service";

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

  constructor(
    private readonly database: DatabaseService,
    private readonly mailer: InvitationMailer,
    private readonly photos: PhotoStorageService
  ) {}

  async requestChallenge(tokenInput: unknown): Promise<{ challengeId: string; message: string }> {
    const cooldownSeconds = positiveInteger("ABUSE_INVITATION_COOLDOWN_SECONDS", 60, 1, 3600);
    const dailyLimit = positiveInteger("ABUSE_INVITATION_EMAIL_DAILY_LIMIT", 5, 1, 100);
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
      if (previous.rowCount && Date.now() - previous.rows[0].sent_at.getTime() < cooldownSeconds * 1000) {
        await client.query("ROLLBACK");
        throw new HttpException(`Espera ${cooldownSeconds} segundos antes de solicitar otro código.`, 429);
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
            OR invitation_challenge_email_limits.send_count < $2
         RETURNING email_digest`,
        [emailDigest, dailyLimit]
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
      if (!challenge || !challenge.active || challenge.attempts >= positiveInteger("ABUSE_INVITATION_CHALLENGE_ATTEMPTS", 5, 1, 20) || invitationAttempts.rows[0].failed_verification_attempts >= positiveInteger("ABUSE_INVITATION_FAILURES_LIMIT", 10, 1, 50)) {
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

  async setReminderPreference(token: string | null, enabledInput: unknown) {
    if (typeof enabledInput !== "boolean") throw new BadRequestException("El recordatorio debe estar activado o desactivado.");
    const session = await this.getSession(token);
    const invitation = await this.database.pool.query<{ starts_at: Date; ends_at: Date; sent_at: Date | null }>(
      `SELECT h.starts_at, h.ends_at, reminder.sent_at
       FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
       LEFT JOIN invitation_reminders reminder ON reminder.invitation_id = i.id
       WHERE i.id = $1 AND i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > clock_timestamp()`,
      [session.invitationId]
    );
    const row = invitation.rows[0];
    if (!row) throw new UnauthorizedException("La invitación ya no está disponible.");
    if (enabledInput) {
      if (row.sent_at) throw new ConflictException({ code: "REMINDER_ALREADY_SENT", message: "El recordatorio de este relevo ya se envió." });
      if (row.starts_at.getTime() <= Date.now()) throw new ConflictException({ code: "REMINDER_TOO_LATE", message: "El recordatorio solo se puede activar antes del inicio." });
      const saved = await this.database.pool.query<{ enabled: boolean; sent_at: Date | null }>(
        `INSERT INTO invitation_reminders (invitation_id, enabled)
         VALUES ($1, true)
         ON CONFLICT (invitation_id) DO UPDATE SET enabled = true, attempts = 0,
           available_at = now(), processing_started_at = NULL, error_code = NULL, updated_at = now()
         WHERE invitation_reminders.sent_at IS NULL
         RETURNING enabled, sent_at`, [session.invitationId]
      );
      if (!saved.rowCount) throw new ConflictException({ code: "REMINDER_ALREADY_SENT", message: "El recordatorio de este relevo ya se envió." });
      return { enabled: saved.rows[0].enabled, sentAt: saved.rows[0].sent_at };
    }
    await this.database.pool.query(
      `UPDATE invitation_reminders SET enabled = false, processing_started_at = NULL, error_code = NULL, updated_at = now()
       WHERE invitation_id = $1 AND sent_at IS NULL`, [session.invitationId]
    );
    const saved = await this.database.pool.query<{ enabled: boolean; sent_at: Date | null }>(
      "SELECT enabled, sent_at FROM invitation_reminders WHERE invitation_id = $1", [session.invitationId]
    );
    return saved.rowCount ? { enabled: saved.rows[0].enabled, sentAt: saved.rows[0].sent_at } : { enabled: false, sentAt: null };
  }

  async getInvitationView(token: string | null) {
    if (!token) throw new UnauthorizedException("Verifica el correo para continuar.");
    const client = await this.database.pool.connect();
    let invitation: {
      invitation_id: string; version: number; snapshot_ciphertext: string; reminder_enabled: boolean | null; reminder_sent_at: Date | null;
      starts_at: Date; ends_at: Date; time_zone: string; server_now: Date; received_at: Date | null;
      received_version: number | null; requires_receipt: boolean; session_id: string;
    };
    try {
      await client.query("BEGIN");
      const result = await client.query<typeof invitation>(
        `SELECT i.id AS invitation_id, i.version, v.snapshot_ciphertext, v.requires_receipt,
                reminder.enabled AS reminder_enabled, reminder.sent_at AS reminder_sent_at,
                h.starts_at, h.ends_at, h.time_zone, r.received_at, r.version AS received_version, s.id AS session_id
         FROM invitation_sessions s
         JOIN invitations i ON i.id = s.invitation_id
         JOIN handoffs h ON h.id = i.handoff_id
         JOIN invitation_versions v ON v.invitation_id = i.id AND v.version = i.version
         LEFT JOIN invitation_reminders reminder ON reminder.invitation_id = i.id
         LEFT JOIN LATERAL (
           SELECT receipt.version, receipt.received_at FROM invitation_receipts receipt
           WHERE receipt.invitation_id = i.id AND receipt.version <= i.version
           ORDER BY receipt.version DESC LIMIT 1
         ) r ON true
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL
           AND s.expires_at > clock_timestamp() AND s.last_seen_at > clock_timestamp() - interval '7 days'
           AND i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > clock_timestamp()
         FOR UPDATE OF s, i, h`,
        [tokenDigest(token)]
      );
      const activeInvitation = result.rows[0];
      if (!activeInvitation) throw new UnauthorizedException("La invitación ya no está disponible.");
      invitation = activeInvitation;
      const clock = await client.query<{ server_now: Date }>("SELECT clock_timestamp() AS server_now");
      invitation.server_now = clock.rows[0].server_now;
      if (invitation.ends_at <= invitation.server_now) throw new UnauthorizedException("Esta invitación ya no está disponible.");
      await client.query(
        "UPDATE invitation_sessions SET last_seen_at = $2::timestamptz, expires_at = $2::timestamptz + interval '7 days' WHERE id = $1",
        [invitation.session_id, invitation.server_now]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido abrir la invitación.");
    } finally {
      client.release();
    }

    let snapshot: {
      startsAt: string;
      note: string;
      cards: Array<{ id: string; revision: number; payload: unknown; selectedFields: string[] }>;
    };
    try {
      snapshot = JSON.parse(this.encryption.decrypt(
        invitation.snapshot_ciphertext,
        `invitations:${invitation.invitation_id}:versions:${invitation.version}:snapshot`
      )) as typeof snapshot;
    } catch {
      throw new InternalServerErrorException("No se ha podido leer la versión de la invitación.");
    }

    const moment = invitation.server_now < invitation.starts_at ? "before" : "during";
    const projection = projectSnapshot(snapshot, moment);
    const changes = await this.database.pool.query<{ field_label: string; important: boolean }>(
      `SELECT field_label, important FROM invitation_version_changes
       WHERE invitation_id = $1 AND version = $2 ORDER BY important DESC, field_label`,
      [invitation.invitation_id, invitation.version]
    );
    return {
      invitationId: invitation.invitation_id,
      version: invitation.version,
      moment: projection.moment,
      startsAt: invitation.starts_at,
      endsAt: invitation.ends_at,
      timeZone: invitation.time_zone,
      note: projection.note,
      cards: projection.cards,
      changes: changes.rows.map((change) => ({ label: change.field_label, important: change.important })),
      receipt: {
        status: invitation.requires_receipt && invitation.received_version !== invitation.version
          ? "pending" : invitation.received_at ? "received" : "pending",
        receivedAt: invitation.requires_receipt && invitation.received_version !== invitation.version ? null : invitation.received_at,
        requiresConfirmation: invitation.requires_receipt,
        previousVersion: invitation.received_version !== null && invitation.received_version !== invitation.version ? invitation.received_version : null,
        previousReceivedAt: invitation.received_version !== null && invitation.received_version !== invitation.version ? invitation.received_at : null
      },
      reminder: { enabled: invitation.reminder_enabled ?? false, sentAt: invitation.reminder_sent_at }
    };
  }

  async getInvitationPhoto(token: string | null, photoId: string) {
    if (!token) throw new UnauthorizedException("Verifica el correo para continuar.");
    const result = await this.database.pool.query<{ id: string }>(
      `UPDATE invitation_sessions s
       SET last_seen_at = clock_timestamp(), expires_at = clock_timestamp() + interval '7 days'
       FROM invitations i
       JOIN handoffs h ON h.id = i.handoff_id
       JOIN invitation_version_photos ivp ON ivp.invitation_id = i.id AND ivp.version = i.version
       JOIN photos p ON p.id = ivp.photo_id
       WHERE s.token_hash = $1 AND s.invitation_id = i.id AND p.id = $2
         AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()
         AND s.last_seen_at > clock_timestamp() - interval '7 days'
         AND i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > clock_timestamp()
       RETURNING p.id`,
      [tokenDigest(token), photoId]
    );
    if (!result.rowCount) throw new UnauthorizedException("Esta foto ya no está disponible.");
    return this.photos.readForInvitation(photoId);
  }

  async confirmReceipt(token: string | null, versionInput: unknown): Promise<{ created: boolean; version: number; receivedAt: Date }> {
    if (!Number.isSafeInteger(versionInput) || Number(versionInput) < 1) {
      throw new BadRequestException("La versión de la invitación no es válida.");
    }
    if (!token) throw new UnauthorizedException("Verifica el correo para continuar.");
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const invitationResult = await client.query<{ id: string; version: number; session_id: string; handoff_id: string }>(
        `SELECT i.id, i.version, i.handoff_id, s.id AS session_id
         FROM invitation_sessions s
         JOIN invitations i ON i.id = s.invitation_id
         JOIN handoffs h ON h.id = i.handoff_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL
           AND s.expires_at > clock_timestamp() AND s.last_seen_at > clock_timestamp() - interval '7 days'
           AND i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > clock_timestamp()
         FOR UPDATE OF s, i, h`,
        [tokenDigest(token)]
      );
      const invitation = invitationResult.rows[0];
      if (!invitation) throw new UnauthorizedException("Esta invitación ya no está disponible.");
      const activeHandoff = await client.query<{ active: boolean }>(
        "SELECT ends_at > clock_timestamp() AS active FROM handoffs WHERE id = $1",
        [invitation.handoff_id]
      );
      if (!activeHandoff.rows[0]?.active) throw new UnauthorizedException("Esta invitación ya no está disponible.");
      await client.query(
        "UPDATE invitation_sessions SET last_seen_at = now(), expires_at = now() + interval '7 days' WHERE id = $1",
        [invitation.session_id]
      );
      if (invitation.version !== Number(versionInput)) {
        throw new ConflictException({
          code: "VERSION_CHANGED",
          message: "Hay una actualización. Revísala antes de confirmar."
        });
      }

      const inserted = await client.query<{ received_at: Date }>(
        `INSERT INTO invitation_receipts (invitation_id, version, received_at)
         VALUES ($1, $2, clock_timestamp())
         ON CONFLICT (invitation_id, version) DO NOTHING
         RETURNING received_at`,
        [invitation.id, invitation.version]
      );
      const receipt = inserted.rows[0] ?? (await client.query<{ received_at: Date }>(
        "SELECT received_at FROM invitation_receipts WHERE invitation_id = $1 AND version = $2",
        [invitation.id, invitation.version]
      )).rows[0];
      if (!receipt) throw new InternalServerErrorException("No se ha podido guardar la recepción.");
      const stillActive = await client.query<{ active: boolean }>(
        "SELECT ends_at > clock_timestamp() AS active FROM handoffs WHERE id = $1",
        [invitation.handoff_id]
      );
      if (!stillActive.rows[0]?.active) throw new UnauthorizedException("Esta invitación ya no está disponible.");
      await client.query("COMMIT");
      return { created: Boolean(inserted.rowCount), version: invitation.version, receivedAt: receipt.received_at };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido confirmar la recepción.");
    } finally {
      client.release();
    }
  }

  async revokeSession(token: string | null): Promise<void> {
    if (!token) return;
    await this.database.pool.query(
      "UPDATE invitation_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [tokenDigest(token)]
    );
  }

  async reportInvitationAbuse(token: string | null, input: { category?: unknown; details?: unknown }) {
    const categories = new Set(["no-solicitada", "contenido-inadecuado", "suplantacion", "otro"]);
    if (typeof input?.category !== "string" || !categories.has(input.category)) {
      throw new BadRequestException("Selecciona un motivo válido para la denuncia.");
    }
    const details = typeof input.details === "string" ? input.details.trim() : "";
    if (details.length > 1000) throw new BadRequestException("La explicación no puede superar los 1000 caracteres.");
    const session = await this.getSession(token);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const invitation = await this.getAbuseContext(client, session.invitationId, token);
      await this.enforceAbuseLimit(client, "abuse_report", invitation.email, positiveInteger("ABUSE_REPORTS_PER_EMAIL_DAILY", 3, 1, 100));
      const reportId = randomUUID();
      await client.query(
        `INSERT INTO abuse_reports (id, invitation_id, category, details_ciphertext)
         VALUES ($1, $2, $3, $4) ON CONFLICT (invitation_id) DO NOTHING`,
        [reportId, invitation.id, input.category, details ? this.encryption.encrypt(details, `abuse_reports:${reportId}:details`) : null]
      );
      await this.revokeReportedInvitation(client, invitation.id);
      await client.query("COMMIT");
      return { message: "Hemos recibido la denuncia y retirado esta invitación." };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido tramitar la denuncia.");
    } finally {
      client.release();
    }
  }

  async blockInvitationSender(token: string | null) {
    const session = await this.getSession(token);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const invitation = await this.getAbuseContext(client, session.invitationId, token, false);
      await this.enforceAbuseLimit(client, "sender_block", invitation.email, positiveInteger("ABUSE_BLOCKS_PER_EMAIL_DAILY", 5, 1, 100));
      await this.lockRecipientContact(client, invitation.owner_id, invitation.email);
      const currentInvitation = await this.getAbuseContext(client, session.invitationId, token);
      const keyId = this.encryption.activeKeyId;
      const emailDigest = this.encryption.keyedDigest(currentInvitation.email.trim().toLowerCase(), "recipient-sender-block", keyId);
      await client.query(
        `INSERT INTO recipient_sender_blocks (owner_account_id, recipient_email_digest, key_id, expires_at)
         VALUES ($1, $2, $3, clock_timestamp() + interval '90 days')
         ON CONFLICT (owner_account_id, recipient_email_digest) DO UPDATE
         SET key_id = EXCLUDED.key_id, created_at = clock_timestamp(), expires_at = clock_timestamp() + interval '90 days'`,
        [currentInvitation.owner_id, emailDigest, keyId]
      );
      const activeInvitations = await client.query<{
        id: string; handoff_id: string; recipient_id: string; email_ciphertext: string;
      }>(
        `SELECT i.id, i.handoff_id, i.recipient_id, r.email_ciphertext
         FROM invitations i JOIN handoffs h ON h.id = i.handoff_id
         JOIN handoff_recipients r ON r.id = i.recipient_id
         WHERE h.owner_id = $1 AND i.revoked_at IS NULL
           AND h.status = 'published' AND h.ends_at > clock_timestamp()
        `, [currentInvitation.owner_id]
      );
      for (const activeInvitation of activeInvitations.rows) {
        const activeEmail = this.encryption.decrypt(
          activeInvitation.email_ciphertext,
          `handoffs:${activeInvitation.handoff_id}:recipients:${activeInvitation.recipient_id}:email`
        );
        if (activeEmail.trim().toLowerCase() === currentInvitation.email.trim().toLowerCase()) {
          await this.revokeReportedInvitation(client, activeInvitation.id);
        }
      }
      await client.query("COMMIT");
      return { message: "Hemos bloqueado futuras invitaciones de este remitente durante 90 días y retirado esta invitación." };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido bloquear al remitente.");
    } finally {
      client.release();
    }
  }

  private async getAbuseContext(client: import("pg").PoolClient, invitationId: string, token: string | null, forUpdate = true) {
    if (!token) throw new UnauthorizedException("Verifica el correo para continuar.");
    const result = await client.query<{
      id: string; handoff_id: string; recipient_id: string; owner_id: string; email_ciphertext: string;
    }>(
      `SELECT i.id, i.handoff_id, i.recipient_id, h.owner_id, r.email_ciphertext
       FROM invitation_sessions s JOIN invitations i ON i.id = s.invitation_id
       JOIN handoffs h ON h.id = i.handoff_id JOIN handoff_recipients r ON r.id = i.recipient_id
       WHERE s.token_hash = $1 AND s.invitation_id = $2 AND s.revoked_at IS NULL
         AND s.expires_at > clock_timestamp() AND s.last_seen_at > clock_timestamp() - interval '7 days'
         AND i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > clock_timestamp()
       ${forUpdate ? "FOR UPDATE OF s, i, h" : ""}`,
      [tokenDigest(token), invitationId]
    );
    const row = result.rows[0];
    if (!row) throw new UnauthorizedException("Esta invitación ya no está disponible.");
    return {
      ...row,
      email: this.encryption.decrypt(row.email_ciphertext, `handoffs:${row.handoff_id}:recipients:${row.recipient_id}:email`)
    };
  }

  private async enforceAbuseLimit(client: import("pg").PoolClient, operation: "abuse_report" | "sender_block", email: string, limit: number) {
    const subject = this.encryption.keyedDigest(email.trim().toLowerCase(), `abuse-rate:${operation}`);
    const result = await client.query(
      `INSERT INTO abuse_rate_limits (operation, subject_digest, window_date, request_count)
       VALUES ($1, $2, (clock_timestamp() AT TIME ZONE 'UTC')::date, 1)
       ON CONFLICT (operation, subject_digest, window_date) DO UPDATE
       SET request_count = abuse_rate_limits.request_count + 1, updated_at = clock_timestamp()
       WHERE abuse_rate_limits.request_count < $3
       RETURNING request_count`,
      [operation, subject, limit]
    );
    if (!result.rowCount) {
      const retry = await client.query<{ seconds: number }>(
        `SELECT GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
           date_trunc('day', clock_timestamp() AT TIME ZONE 'UTC') + interval '1 day'
           - (clock_timestamp() AT TIME ZONE 'UTC')
         )))::int) AS seconds`
      );
      throw new HttpException({
        message: "Has alcanzado el límite temporal. Inténtalo más tarde.",
        retryAfterSeconds: retry.rows[0]?.seconds ?? 86400
      }, 429);
    }
  }

  private async lockRecipientContact(client: import("pg").PoolClient, ownerId: string, email: string) {
    const lockKey = createHash("sha256").update(`${ownerId}:${email.trim().toLowerCase()}`, "utf8").digest("hex");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [lockKey]);
  }

  private async revokeReportedInvitation(client: import("pg").PoolClient, invitationId: string) {
    await client.query("UPDATE invitations SET revoked_at = COALESCE(revoked_at, clock_timestamp()) WHERE id = $1", [invitationId]);
    await client.query("UPDATE invitation_sessions SET revoked_at = clock_timestamp() WHERE invitation_id = $1 AND revoked_at IS NULL", [invitationId]);
    await client.query("UPDATE invitation_challenges SET used_at = clock_timestamp() WHERE invitation_id = $1 AND used_at IS NULL", [invitationId]);
    await client.query(
      `UPDATE invitation_outbox SET status = 'failed', error_code = 'INVITATION_REVOKED', processing_started_at = NULL
       WHERE invitation_id = $1 AND status IN ('queued', 'failed')`, [invitationId]
    );
    await client.query("UPDATE invitation_reminders SET enabled = false, updated_at = clock_timestamp() WHERE invitation_id = $1 AND sent_at IS NULL", [invitationId]);
  }
}

function positiveInteger(name: string, fallback: number, minimum: number, maximum: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return parsed;
}
