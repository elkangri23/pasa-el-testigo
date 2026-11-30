import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database.service";
import { PhotoStorageService } from "../photos/photo-storage.service";

@Injectable()
export class RetentionService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(private readonly database: DatabaseService, private readonly photos: PhotoStorageService, private readonly auth: AuthService) {}

  onModuleInit(): void {
    void this.run().catch(() => process.stderr.write("Retention job failed.\n"));
    this.timer = setInterval(() => void this.run().catch(() => process.stderr.write("Retention job failed.\n")), 60_000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.auth.dispatchClosureNotifications();
      await this.deleteClosedAccounts();
      await this.deleteOldHandoffs();
      await this.purgeExpiredRecords();
      await this.purgePhotoFiles();
    } finally { this.running = false; }
  }

  private async deleteClosedAccounts(): Promise<void> {
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const due = await client.query<{ id: string }>(
        `SELECT id FROM accounts WHERE closure_requested_at <= clock_timestamp() - interval '30 days'
         ORDER BY closure_requested_at, id LIMIT 10 FOR UPDATE SKIP LOCKED`
      );
      for (const account of due.rows) {
        await client.query(
          `INSERT INTO photo_purge_queue (photo_id)
           SELECT p.id FROM photos p JOIN cards c ON c.id = p.card_id WHERE c.owner_id = $1
           ON CONFLICT (photo_id) DO NOTHING`, [account.id]
        );
        await client.query("DELETE FROM accounts WHERE id = $1", [account.id]);
      }
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  private async deleteOldHandoffs(): Promise<void> {
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `DELETE FROM handoffs WHERE id IN (
           SELECT id FROM handoffs WHERE status IN ('published', 'cancelled')
             AND ends_at <= clock_timestamp() - interval '90 days'
           ORDER BY ends_at, id LIMIT 100 FOR UPDATE SKIP LOCKED
         )`
      );
      await client.query(
        `WITH removed AS (
           DELETE FROM photos p
           WHERE NOT EXISTS (SELECT 1 FROM card_photos cp WHERE cp.photo_id = p.id)
             AND NOT EXISTS (SELECT 1 FROM invitation_version_photos ivp WHERE ivp.photo_id = p.id)
           RETURNING p.id
         )
         INSERT INTO photo_purge_queue (photo_id) SELECT id FROM removed ON CONFLICT (photo_id) DO NOTHING`
      );
      await client.query(
        `DELETE FROM handoff_series s WHERE NOT EXISTS (SELECT 1 FROM handoffs h WHERE h.series_id = s.id)`
      );
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
  }

  private async purgeExpiredRecords(): Promise<void> {
    await this.database.pool.query(`DELETE FROM registration_challenges WHERE id IN (
      SELECT id FROM registration_challenges WHERE expires_at <= clock_timestamp() ORDER BY expires_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_closure_cancellations WHERE account_id IN (
      SELECT account_id FROM account_closure_cancellations WHERE expires_at <= clock_timestamp() ORDER BY expires_at, account_id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_password_resets WHERE account_id IN (
      SELECT account_id FROM account_password_resets WHERE expires_at <= clock_timestamp() OR used_at < clock_timestamp() - interval '90 days' ORDER BY expires_at, account_id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_email_changes WHERE account_id IN (
      SELECT account_id FROM account_email_changes WHERE expires_at <= clock_timestamp() OR used_at < clock_timestamp() - interval '90 days' ORDER BY expires_at, account_id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_auth_flows WHERE id IN (
      SELECT id FROM account_auth_flows WHERE expires_at <= clock_timestamp() OR consumed_at < clock_timestamp() - interval '90 days' ORDER BY expires_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_mfa_challenges WHERE id IN (
      SELECT id FROM account_mfa_challenges WHERE expires_at <= clock_timestamp() OR consumed_at < clock_timestamp() - interval '90 days' ORDER BY expires_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_recovery_codes WHERE id IN (
      SELECT id FROM account_recovery_codes WHERE consumed_at < clock_timestamp() - interval '90 days' ORDER BY consumed_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM account_sessions WHERE id IN (
      SELECT id FROM account_sessions WHERE expires_at <= clock_timestamp() - interval '90 days' OR revoked_at <= clock_timestamp() - interval '90 days' ORDER BY expires_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM invitation_sessions WHERE id IN (
      SELECT id FROM invitation_sessions WHERE expires_at <= clock_timestamp() - interval '90 days' OR revoked_at <= clock_timestamp() - interval '90 days' ORDER BY expires_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM invitation_challenge_email_limits WHERE email_digest IN (
      SELECT email_digest FROM invitation_challenge_email_limits WHERE updated_at <= clock_timestamp() - interval '90 days' ORDER BY updated_at, email_digest LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM abuse_reports WHERE id IN (
      SELECT id FROM abuse_reports WHERE expires_at <= clock_timestamp() ORDER BY expires_at, id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM recipient_sender_blocks WHERE (owner_account_id, recipient_email_digest) IN (
      SELECT owner_account_id, recipient_email_digest FROM recipient_sender_blocks WHERE expires_at <= clock_timestamp() ORDER BY expires_at, owner_account_id LIMIT 500 FOR UPDATE SKIP LOCKED)`);
    await this.database.pool.query(`DELETE FROM abuse_rate_limits WHERE (operation, subject_digest, window_date) IN (
      SELECT operation, subject_digest, window_date FROM abuse_rate_limits WHERE window_date < (clock_timestamp() AT TIME ZONE 'UTC')::date - 90 ORDER BY window_date, operation LIMIT 500 FOR UPDATE SKIP LOCKED)`);
  }

  private async purgePhotoFiles(): Promise<void> {
    const client = await this.database.pool.connect();
    let photoIds: string[] = [];
    try {
      await client.query("BEGIN");
      const due = await client.query<{ photo_id: string }>(
        `WITH jobs AS (
           SELECT photo_id FROM photo_purge_queue WHERE available_at <= clock_timestamp()
           ORDER BY available_at, created_at LIMIT 100 FOR UPDATE SKIP LOCKED
         )
         UPDATE photo_purge_queue q SET attempts = q.attempts + 1, available_at = clock_timestamp() + interval '5 minutes'
         FROM jobs WHERE q.photo_id = jobs.photo_id RETURNING q.photo_id`
      );
      photoIds = due.rows.map((row) => row.photo_id);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
    finally { client.release(); }
    if (!photoIds.length) return;

    const failed = await this.photos.removeStoredFiles(photoIds);
    await this.database.pool.query(
      "DELETE FROM photo_purge_queue WHERE photo_id = ANY($1::uuid[]) AND NOT (photo_id = ANY($2::uuid[]))",
      [photoIds, failed]
    );
  }
}
