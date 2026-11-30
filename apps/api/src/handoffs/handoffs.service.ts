import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthService } from "../auth/auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";

export type HandoffInput = {
  cardIds: unknown;
  startLocal: unknown;
  endLocal: unknown;
  timeZone: unknown;
  note: unknown;
  recipients: unknown;
};
export type HandoffUpdate = HandoffInput & { revision: unknown };

type Recipient = { name: string; email: string };
type Handoff = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  note: string;
  cardIds: string[];
  recipients: Recipient[];
  revision: number;
  updatedAt: Date;
};

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const localDateTimePattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hourMs = 60 * 60 * 1000;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function shortText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new BadRequestException(`${label} debe ser texto.`);
  const normalized = value.trim();
  if (normalized.length > max) throw new BadRequestException(`${label} es demasiado largo.`);
  return normalized;
}

function normalizeIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
    throw new BadRequestException("Elige entre 1 y 20 fichas para este relevo.");
  }
  if (value.some((id) => typeof id !== "string" || !idPattern.test(id))) {
    throw new BadRequestException("Una de las fichas seleccionadas no es válida.");
  }
  const ids = value as string[];
  if (new Set(ids).size !== ids.length) throw new BadRequestException("No repitas una ficha en la selección.");
  return ids;
}

function normalizeRecipients(value: unknown): Recipient[] {
  if (!Array.isArray(value) || value.length > 2) {
    throw new BadRequestException("Puedes añadir hasta dos destinatarios.");
  }
  const recipients = value.map((entry, index) => {
    const source = record(entry);
    if (!source) throw new BadRequestException(`El destinatario ${index + 1} no es válido.`);
    const name = shortText(source.name, `El nombre del destinatario ${index + 1}`, 120);
    const email = shortText(source.email, `El correo del destinatario ${index + 1}`, 254).toLowerCase();
    if (!name) throw new BadRequestException(`Escribe el nombre del destinatario ${index + 1}.`);
    if (!emailPattern.test(email)) throw new BadRequestException(`El correo del destinatario ${index + 1} no es válido.`);
    return { name, email };
  });
  if (new Set(recipients.map((recipient) => recipient.email)).size !== recipients.length) {
    throw new BadRequestException("Cada destinatario necesita un correo diferente.");
  }
  return recipients;
}

function formatter(timeZone: string): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      calendar: "iso8601",
      numberingSystem: "latn",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    throw new BadRequestException("Elige una zona horaria IANA válida, como Europe/Madrid.");
  }
}

function formattedKey(format: Intl.DateTimeFormat, instant: number): string {
  const parts = Object.fromEntries(format.formatToParts(new Date(instant)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function offsetMinutes(format: Intl.DateTimeFormat, instant: number): number {
  const parts = Object.fromEntries(format.formatToParts(new Date(instant)).map((part) => [part.type, Number(part.value)]));
  const localAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return (localAsUtc - Math.floor(instant / 60000) * 60000) / 60000;
}

function resolveLocal(value: unknown, label: string, format: Intl.DateTimeFormat): Date {
  if (typeof value !== "string") throw new BadRequestException(`${label} es obligatorio.`);
  const match = localDateTimePattern.exec(value);
  if (!match) throw new BadRequestException(`${label} debe incluir fecha y hora.`);
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const parts = [yearText, monthText, dayText, hourText, minuteText].map(Number);
  const [year, month, day, hour, minute] = parts;
  if (year < 2000 || year > 2100) throw new BadRequestException(`${label} debe estar entre 2000 y 2100.`);
  const wallTime = Date.UTC(year, month - 1, day, hour, minute);
  if (
    new Date(wallTime).getUTCFullYear() !== year || new Date(wallTime).getUTCMonth() !== month - 1 ||
    new Date(wallTime).getUTCDate() !== day || new Date(wallTime).getUTCHours() !== hour ||
    new Date(wallTime).getUTCMinutes() !== minute
  ) throw new BadRequestException(`${label} no es una fecha válida.`);

  const offsets = new Set<number>();
  for (let delta = -48; delta <= 48; delta += 6) {
    offsets.add(offsetMinutes(format, wallTime + delta * hourMs));
  }
  const matches = [...offsets]
    .map((offset) => wallTime - offset * 60000)
    .filter((candidate) => formattedKey(format, candidate) === value);
  if (matches.length === 0) {
    throw new BadRequestException(`${label} no existe en esa zona por el cambio horario. Elige otra hora.`);
  }
  if (matches.length > 1) {
    throw new BadRequestException(`${label} ocurre dos veces en esa zona por el cambio horario. Elige otra hora.`);
  }
  return new Date(matches[0]);
}

@Injectable()
export class HandoffsService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly auth: AuthService) {}

  async list(token: string | null) {
    const account = await this.auth.getSession(token);
    const result = await this.database.pool.query<{
      id: string; starts_at: Date; ends_at: Date; time_zone: string; revision: number; updated_at: Date;
    }>(
      `SELECT id, starts_at, ends_at, time_zone, revision, updated_at
       FROM handoffs WHERE owner_id = $1 AND status = 'draft'
       ORDER BY updated_at DESC, id`,
      [account.id]
    );
    const drafts = await Promise.all(result.rows.map((row) => this.readDraft(account.id, row.id)));
    return drafts;
  }

  async get(token: string | null, id: string): Promise<Handoff> {
    const account = await this.auth.getSession(token);
    return this.readDraft(account.id, id);
  }

  async create(token: string | null, input: HandoffInput): Promise<Handoff> {
    const account = await this.auth.getSession(token);
    const data = this.normalize(input);
    await this.assertCards(account.id, data.cardIds);
    const id = randomUUID();
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO handoffs (id, owner_id, starts_at, ends_at, time_zone, note_ciphertext)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, account.id, data.startsAt, data.endsAt, data.timeZone, this.encryption.encrypt(data.note, `handoffs:${id}:note`)]
      );
      await this.replaceCards(client, id, data.cardIds);
      await this.replaceRecipients(client, id, data.recipients);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido guardar el borrador.");
    } finally {
      client.release();
    }
    return this.readDraft(account.id, id);
  }

  async update(token: string | null, id: string, input: HandoffUpdate): Promise<Handoff> {
    const account = await this.auth.getSession(token);
    if (!Number.isSafeInteger(input.revision) || Number(input.revision) < 1) {
      throw new BadRequestException("La revisión del borrador no es válida.");
    }
    const data = this.normalize(input);
    await this.assertCards(account.id, data.cardIds);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const updated = await client.query(
        `UPDATE handoffs SET starts_at = $1, ends_at = $2, time_zone = $3,
           note_ciphertext = $4, revision = revision + 1, updated_at = now()
         WHERE id = $5 AND owner_id = $6 AND revision = $7 AND status = 'draft'
         RETURNING id`,
        [data.startsAt, data.endsAt, data.timeZone, this.encryption.encrypt(data.note, `handoffs:${id}:note`), id, account.id, input.revision]
      );
      if (!updated.rowCount) {
        const existing = await client.query(
          "SELECT 1 FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'draft'",
          [id, account.id]
        );
        await client.query("ROLLBACK");
        if (!existing.rowCount) throw new NotFoundException("No se ha encontrado este borrador.");
        throw new ConflictException({ code: "REVISION_CHANGED", message: "El borrador cambió en otra sesión. Recarga para continuar." });
      }
      await this.replaceCards(client, id, data.cardIds);
      await this.replaceRecipients(client, id, data.recipients);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido guardar el borrador.");
    } finally {
      client.release();
    }
    return this.readDraft(account.id, id);
  }

  private normalize(input: HandoffInput) {
    const timeZone = shortText(input.timeZone, "La zona horaria", 80);
    if (!timeZone) throw new BadRequestException("Elige una zona horaria.");
    const format = formatter(timeZone);
    const startsAt = resolveLocal(input.startLocal, "El inicio", format);
    const endsAt = resolveLocal(input.endLocal, "El fin", format);
    if (endsAt.getTime() <= startsAt.getTime()) {
      throw new BadRequestException("El fin debe ser posterior al inicio.");
    }
    return {
      timeZone,
      startsAt,
      endsAt,
      cardIds: normalizeIds(input.cardIds),
      note: shortText(input.note, "La nota del periodo", 2000),
      recipients: normalizeRecipients(input.recipients)
    };
  }

  private async assertCards(ownerId: string, cardIds: string[]): Promise<void> {
    const owned = await this.database.pool.query(
      `SELECT id FROM cards WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND archived_at IS NULL`,
      [cardIds, ownerId]
    );
    if (owned.rowCount !== cardIds.length) throw new NotFoundException("Una ficha seleccionada no está disponible.");
  }

  private async replaceCards(client: import("pg").PoolClient, handoffId: string, cardIds: string[]) {
    await client.query("DELETE FROM handoff_cards WHERE handoff_id = $1", [handoffId]);
    for (const cardId of cardIds) {
      await client.query("INSERT INTO handoff_cards (handoff_id, card_id) VALUES ($1, $2)", [handoffId, cardId]);
    }
  }

  private async replaceRecipients(client: import("pg").PoolClient, handoffId: string, recipients: Recipient[]) {
    await client.query("DELETE FROM handoff_recipients WHERE handoff_id = $1", [handoffId]);
    for (const [index, recipient] of recipients.entries()) {
      const recipientId = randomUUID();
      await client.query(
        `INSERT INTO handoff_recipients (id, handoff_id, position, name_ciphertext, email_ciphertext)
         VALUES ($1, $2, $3, $4, $5)`,
        [recipientId, handoffId, index + 1,
          this.encryption.encrypt(recipient.name, `handoffs:${handoffId}:recipients:${recipientId}:name`),
          this.encryption.encrypt(recipient.email, `handoffs:${handoffId}:recipients:${recipientId}:email`)]
      );
    }
  }

  private async readDraft(ownerId: string, id: string): Promise<Handoff> {
    const result = await this.database.pool.query<{
      id: string; starts_at: Date; ends_at: Date; time_zone: string; note_ciphertext: string; revision: number; updated_at: Date;
    }>(
      `SELECT id, starts_at, ends_at, time_zone, note_ciphertext, revision, updated_at
       FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'draft'`,
      [id, ownerId]
    );
    const row = result.rows[0];
    if (!row) throw new NotFoundException("No se ha encontrado este borrador.");
    const [cards, recipientRows] = await Promise.all([
      this.database.pool.query<{ card_id: string }>("SELECT card_id FROM handoff_cards WHERE handoff_id = $1 ORDER BY card_id", [id]),
      this.database.pool.query<{ id: string; name_ciphertext: string; email_ciphertext: string }>(
        "SELECT id, name_ciphertext, email_ciphertext FROM handoff_recipients WHERE handoff_id = $1 ORDER BY position", [id]
      )
    ]);
    return {
      id: row.id,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      timeZone: row.time_zone,
      note: this.encryption.decrypt(row.note_ciphertext, `handoffs:${id}:note`),
      cardIds: cards.rows.map((card) => card.card_id),
      recipients: recipientRows.rows.map((recipient) => ({
        name: this.encryption.decrypt(recipient.name_ciphertext, `handoffs:${id}:recipients:${recipient.id}:name`),
        email: this.encryption.decrypt(recipient.email_ciphertext, `handoffs:${id}:recipients:${recipient.id}:email`)
      })),
      revision: row.revision,
      updatedAt: row.updated_at
    };
  }
}
