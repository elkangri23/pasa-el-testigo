import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { InvitationMailer } from "../handoffs/invitation-mailer";

type ReminderJob = { invitation_id: string; attempts: number };

@Injectable()
export class InvitationReminderDispatcher implements OnModuleInit, OnModuleDestroy {
  private readonly encryption = FieldEncryption.fromEnvironment();
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(private readonly database: DatabaseService, private readonly mailer: InvitationMailer) {}

  onModuleInit(): void {
    void this.dispatchDue().catch(() => {});
    this.timer = setInterval(() => void this.dispatchDue().catch(() => {}), 15_000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async dispatchDue(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const client = await this.database.pool.connect();
      let jobs: ReminderJob[] = [];
      try {
        await client.query("BEGIN");
        const due = await client.query<ReminderJob>(
          `SELECT r.invitation_id, r.attempts
           FROM invitation_reminders r
           JOIN invitations i ON i.id = r.invitation_id
           JOIN handoffs h ON h.id = i.handoff_id
           WHERE r.enabled AND r.sent_at IS NULL AND r.attempts < 5
             AND r.available_at <= clock_timestamp()
             AND (r.processing_started_at IS NULL OR r.processing_started_at < clock_timestamp() - interval '5 minutes')
             AND i.revoked_at IS NULL AND h.status = 'published'
             AND h.starts_at <= clock_timestamp() AND h.ends_at > clock_timestamp()
           ORDER BY h.starts_at, r.invitation_id
           LIMIT 20 FOR UPDATE OF r SKIP LOCKED`
        );
        jobs = due.rows;
        for (const job of jobs) await client.query(
          `UPDATE invitation_reminders SET attempts = attempts + 1, processing_started_at = clock_timestamp(), updated_at = clock_timestamp()
           WHERE invitation_id = $1`, [job.invitation_id]
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }

      for (const job of jobs) await this.send(job).catch(async () => {
        await this.database.pool.query(
          `UPDATE invitation_reminders SET enabled = CASE WHEN attempts >= 5 THEN false ELSE enabled END,
             available_at = clock_timestamp() + make_interval(mins => LEAST(60, attempts * 2)),
             processing_started_at = NULL, error_code = 'SMTP_DELIVERY_FAILED', updated_at = clock_timestamp()
           WHERE invitation_id = $1 AND sent_at IS NULL`, [job.invitation_id]
        ).catch(() => {});
      });
    } finally {
      this.running = false;
    }
  }

  private async send(job: ReminderJob): Promise<void> {
    const current = await this.database.pool.query<{
      token_ciphertext: string; email_ciphertext: string; handoff_id: string; recipient_id: string; invitation_id: string;
    }>(
      `SELECT i.token_ciphertext, r.email_ciphertext, i.handoff_id, i.recipient_id, i.id AS invitation_id
       FROM invitation_reminders reminder
       JOIN invitations i ON i.id = reminder.invitation_id
       JOIN handoff_recipients r ON r.id = i.recipient_id
       JOIN handoffs h ON h.id = i.handoff_id
       WHERE reminder.invitation_id = $1 AND reminder.enabled AND reminder.sent_at IS NULL
         AND i.revoked_at IS NULL AND h.status = 'published'
         AND h.starts_at <= clock_timestamp() AND h.ends_at > clock_timestamp()`, [job.invitation_id]
    );
    const row = current.rows[0];
    if (!row) {
      await this.database.pool.query(
        "UPDATE invitation_reminders SET enabled = false, processing_started_at = NULL, error_code = NULL, updated_at = clock_timestamp() WHERE invitation_id = $1 AND sent_at IS NULL",
        [job.invitation_id]
      );
      return;
    }
    const token = this.encryption.decrypt(row.token_ciphertext, `invitations:${row.invitation_id}:token`);
    const email = this.encryption.decrypt(row.email_ciphertext, `handoffs:${row.handoff_id}:recipients:${row.recipient_id}:email`);
    await this.mailer.sendStartReminder({ email, url: this.mailer.invitationUrl(token) });
    await this.database.pool.query(
      `UPDATE invitation_reminders SET sent_at = clock_timestamp(), processing_started_at = NULL,
         error_code = NULL, updated_at = clock_timestamp()
       WHERE invitation_id = $1 AND enabled AND sent_at IS NULL`, [job.invitation_id]
    );
  }
}
