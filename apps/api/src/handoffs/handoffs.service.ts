import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException
} from "@nestjs/common";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { AuthService } from "../auth/auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { PhotoStorageService } from "../photos/photo-storage.service";
import {
  availableFields,
  cardFields,
  projectSnapshot,
  validateSelectedFields
} from "./handoff-projection";
import { InvitationMailer } from "./invitation-mailer";

export type HandoffInput = {
  cardIds: unknown;
  startLocal: unknown;
  endLocal: unknown;
  timeZone: unknown;
  note: unknown;
  exchange: unknown;
  assetDetails?: unknown;
  recipients: unknown;
};
export type HandoffUpdate = HandoffInput & { revision: unknown };

type Recipient = { name: string; email: string };
type HandoffSelection = {
  recipientId: string;
  cards: Array<{ cardId: string; fields: string[] }>;
};
type AssetDetails = Record<string,
  | { kind: "vehicle"; mode: "" | "custody" | "driving"; pickup: { place: string; time: string; instructions: string }; return: { place: string; time: string; instructions: string }; condition: { note: string; mileage: string }; accessories: Array<{ name: string; location: string }> }
  | { kind: "object"; delivery: { place: string; time: string; condition: string }; return: { place: string; time: string; condition: string } }
>;
type Handoff = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  note: string;
  exchange: Record<string, { note: string; belongings: Array<{ item: string; status: string; location: string }> }>;
  assetDetails: AssetDetails;
  cardIds: string[];
  recipients: Array<Recipient & { id: string }>;
  selections: HandoffSelection[];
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

function photoIdsFromSnapshot(serialized: string): string[] {
  const snapshot = JSON.parse(serialized) as { cards?: Array<{ payload?: unknown; selectedFields?: unknown }> };
  const ids = (snapshot.cards ?? []).flatMap((card) => {
    if (!Array.isArray(card.selectedFields) || !card.selectedFields.includes("photo")) return [];
    const photo = record(record(card.payload)?.photo);
    return typeof photo?.id === "string" && idPattern.test(photo.id) ? [photo.id] : [];
  });
  return [...new Set(ids)];
}

function shortText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new BadRequestException(`${label} debe ser texto.`);
  const normalized = value.trim();
  if (normalized.length > max) throw new BadRequestException(`${label} es demasiado largo.`);
  return normalized;
}

function optionalText(value: unknown, label: string, max: number): string {
  return shortText(value ?? "", label, max);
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

function normalizeExchange(value: unknown): Handoff["exchange"] {
  if (value === undefined || value === null) return {};
  const source = record(value);
  if (!source) throw new BadRequestException("El intercambio debe tener un formato válido.");
  const output: Handoff["exchange"] = {};
  for (const [cardId, entry] of Object.entries(source)) {
    if (!idPattern.test(cardId)) throw new BadRequestException("El intercambio contiene una ficha no válida.");
    const item = record(entry);
    if (!item || !Array.isArray(item.belongings) || item.belongings.length > 30) {
      throw new BadRequestException("La lista del intercambio admite hasta 30 pertenencias.");
    }
    const statuses = new Set(["carry", "return", "stays", "forgotten"]);
    const pendingRows = item.belongings.filter((entry) => {
      const row = record(entry);
      return !row || typeof row.item !== "string" || row.item.trim().length > 0;
    });
    const belongings = pendingRows.map((entry, index) => {
      const row = record(entry);
      if (!row) throw new BadRequestException(`La pertenencia ${index + 1} no es válida.`);
      const status = shortText(row.status, `La situación de la pertenencia ${index + 1}`, 20);
      if (!statuses.has(status)) throw new BadRequestException(`La situación de la pertenencia ${index + 1} no está admitida.`);
      const name = shortText(row.item, `La pertenencia ${index + 1}`, 160);
      if (!name) throw new BadRequestException(`Escribe el nombre de la pertenencia ${index + 1}.`);
      return { item: name, status, location: shortText(row.location, `Dónde se queda la pertenencia ${index + 1}`, 200) };
    });
    output[cardId] = { note: shortText(item.note, "La nota del intercambio", 1000), belongings };
  }
  return output;
}

function normalizeAssetDetails(value: unknown): AssetDetails {
  if (value === undefined || value === null) return {};
  const source = record(value);
  if (!source || Object.keys(source).length > 20) throw new BadRequestException("Los detalles del préstamo no tienen un formato válido.");
  const output: AssetDetails = {};
  for (const [cardId, entry] of Object.entries(source)) {
    const item = record(entry);
    if (!idPattern.test(cardId) || !item || (item.kind !== "vehicle" && item.kind !== "object")) throw new BadRequestException("Los detalles del préstamo incluyen una ficha no válida.");
    const group = (key: string) => record(item[key]) ?? {};
    if (item.kind === "vehicle") {
      const mode = item.mode === undefined || item.mode === null ? "" : shortText(item.mode, "El uso del vehículo", 20);
      if (!["", "custody", "driving"].includes(mode)) throw new BadRequestException("Elige conducción o custodia para el vehículo.");
      const pickup = group("pickup"); const returned = group("return"); const condition = group("condition");
      const accessories = item.accessories === undefined ? [] : item.accessories;
      if (!Array.isArray(accessories) || accessories.length > 12) throw new BadRequestException("El relevo admite hasta 12 accesorios del vehículo.");
      output[cardId] = {
        kind: "vehicle", mode: mode as "" | "custody" | "driving",
        pickup: { place: optionalText(pickup.place, "El lugar de recogida", 300), time: optionalText(pickup.time, "El momento de recogida", 120), instructions: optionalText(pickup.instructions, "Las instrucciones de recogida", 500) },
        return: { place: optionalText(returned.place, "El lugar de devolución", 300), time: optionalText(returned.time, "El momento de devolución", 120), instructions: optionalText(returned.instructions, "Las instrucciones de devolución", 500) },
        condition: { note: optionalText(condition.note, "El estado de entrega", 500), mileage: optionalText(condition.mileage, "El kilometraje", 40) },
        accessories: accessories.map((row, index) => { const part = record(row); if (!part) throw new BadRequestException(`El accesorio ${index + 1} no es válido.`); return { name: optionalText(part.name, `El accesorio ${index + 1}`, 160), location: optionalText(part.location, `La ubicación del accesorio ${index + 1}`, 240) }; }).filter((part) => part.name)
      };
    } else {
      const delivery = group("delivery"); const returned = group("return");
      output[cardId] = {
        kind: "object",
        delivery: { place: optionalText(delivery.place, "El lugar de entrega", 300), time: optionalText(delivery.time, "El momento de entrega", 120), condition: optionalText(delivery.condition, "El estado al entregar", 500) },
        return: { place: optionalText(returned.place, "El lugar de devolución", 300), time: optionalText(returned.time, "El momento de devolución", 120), condition: optionalText(returned.condition, "El estado esperado al devolver", 500) }
      };
    }
  }
  return output;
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

  constructor(
    private readonly database: DatabaseService,
    private readonly auth: AuthService,
    private readonly invitationMailer: InvitationMailer,
    private readonly photos: PhotoStorageService
  ) {}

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

  async getPublication(token: string | null, id: string) {
    const account = await this.auth.getSession(token);
    return this.readPublication(account.id, id);
  }

  async create(token: string | null, input: HandoffInput): Promise<Handoff> {
    const account = await this.auth.getSession(token);
    const data = this.normalize(input);
    await this.assertCards(account.id, data.cardIds);
    await this.assertChildExchanges(account.id, data.cardIds, data.exchange);
    await this.assertAssetDetails(account.id, data.cardIds, data.assetDetails);
    const id = randomUUID();
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO handoffs (id, owner_id, starts_at, ends_at, time_zone, note_ciphertext, exchange_ciphertext, asset_details_ciphertext)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, account.id, data.startsAt, data.endsAt, data.timeZone,
          this.encryption.encrypt(data.note, `handoffs:${id}:note`),
          this.encryption.encrypt(JSON.stringify(data.exchange), `handoffs:${id}:exchange`),
          this.encryption.encrypt(JSON.stringify(data.assetDetails), `handoffs:${id}:asset-details`)]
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
    await this.assertChildExchanges(account.id, data.cardIds, data.exchange);
    await this.assertAssetDetails(account.id, data.cardIds, data.assetDetails);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const updated = await client.query(
        `UPDATE handoffs SET starts_at = $1, ends_at = $2, time_zone = $3,
           note_ciphertext = $4, exchange_ciphertext = $5, asset_details_ciphertext = $6,
           revision = revision + 1, updated_at = now()
         WHERE id = $7 AND owner_id = $8 AND revision = $9 AND status = 'draft'
         RETURNING id`,
        [data.startsAt, data.endsAt, data.timeZone, this.encryption.encrypt(data.note, `handoffs:${id}:note`),
          this.encryption.encrypt(JSON.stringify(data.exchange), `handoffs:${id}:exchange`),
          this.encryption.encrypt(JSON.stringify(data.assetDetails), `handoffs:${id}:asset-details`), id, account.id, input.revision]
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
      await client.query("DELETE FROM handoff_previews WHERE handoff_id = $1", [id]);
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

  async getFields(token: string | null, id: string) {
    const account = await this.auth.getSession(token);
    const draft = await this.readDraft(account.id, id);
    const exchangeCiphertext = await this.database.pool.query<{ exchange_ciphertext: string; asset_details_ciphertext: string }>(
      "SELECT exchange_ciphertext, asset_details_ciphertext FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'draft'", [id, account.id]
    );
    const exchanges = this.decryptExchange(id, exchangeCiphertext.rows[0]?.exchange_ciphertext);
    const assetDetails = this.decryptAssetDetails(id, exchangeCiphertext.rows[0]?.asset_details_ciphertext);
    const result = await this.database.pool.query<{
      id: string; subtype: string; payload_ciphertext: string; revision: number;
    }>(
      `SELECT c.id, c.subtype, c.payload_ciphertext, c.revision
       FROM handoff_cards hc JOIN cards c ON c.id = hc.card_id
       WHERE hc.handoff_id = $1 AND c.owner_id = $2 AND c.archived_at IS NULL
       ORDER BY c.id`,
      [id, account.id]
    );
    return Promise.all(result.rows.map(async (card) => {
      const payload = record(this.readCardPayload(card.id, card.payload_ciphertext)) ?? {};
      payload.photo = await this.photos.currentForCard(card.id);
      if (card.subtype === "child") payload.exchange = exchanges[card.id] ?? { note: "", belongings: [] };
      if (assetDetails[card.id]) payload.occasion = assetDetails[card.id];
      return {
        id: card.id,
        subtype: card.subtype,
        fields: availableFields(payload, card.subtype)
      };
    })).then((cards) => cards.map((card) => ({ ...card, selectedByRecipient: draft.selections.map((selection) => ({
      recipientId: selection.recipientId,
      fields: selection.cards.find((selected) => selected.cardId === card.id)?.fields ?? []
    })) })));
  }

  async updateSelections(token: string | null, id: string, input: { revision: unknown; selections: unknown }): Promise<Handoff> {
    const account = await this.auth.getSession(token);
    if (!Number.isSafeInteger(input.revision) || Number(input.revision) < 1) {
      throw new BadRequestException("La revisión del borrador no es válida.");
    }
    if (!Array.isArray(input.selections) || input.selections.length > 2) {
      throw new BadRequestException("La selección de destinatarios no es válida.");
    }
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const handoff = await client.query<{ revision: number; asset_details_ciphertext: string }>(
        "SELECT revision, asset_details_ciphertext FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'draft' FOR UPDATE",
        [id, account.id]
      );
      if (!handoff.rowCount) throw new NotFoundException("No se ha encontrado este borrador.");
      if (handoff.rows[0].revision !== input.revision) {
        throw new ConflictException({ code: "REVISION_CHANGED", message: "El borrador cambió en otra sesión. Recarga para continuar." });
      }
      const recipientRows = await client.query<{ id: string }>(
        "SELECT id FROM handoff_recipients WHERE handoff_id = $1 ORDER BY position FOR UPDATE",
        [id]
      );
      const recipientIds = recipientRows.rows.map((row) => row.id);
      const linkedCards = await client.query<{ card_id: string; subtype: string }>(
        `SELECT c.id AS card_id, c.subtype FROM handoff_cards hc JOIN cards c ON c.id = hc.card_id
         WHERE hc.handoff_id = $1 ORDER BY c.id`,
        [id]
      );
      const cardIds = new Set(linkedCards.rows.map((row) => row.card_id));
      const subtypesByCardId = new Map(linkedCards.rows.map((row) => [row.card_id, row.subtype]));
      const assetDetails = this.decryptAssetDetails(id, handoff.rows[0].asset_details_ciphertext);
      const selections = this.normalizeSelections(input.selections, recipientIds, cardIds, subtypesByCardId, assetDetails);
      const existingSelections = await client.query<{ recipient_id: string; card_id: string; selected_fields: string[] }>(
        `SELECT recipient_id, card_id, selected_fields FROM handoff_recipient_selections
         WHERE recipient_id = ANY($1::uuid[]) ORDER BY recipient_id, card_id`,
        [recipientIds]
      );
      const canonicalize = (rows: Array<{ recipientId: string; cards: Array<{ cardId: string; fields: string[] }> }>) =>
        JSON.stringify(rows.map((selection) => ({
          recipientId: selection.recipientId,
          cards: selection.cards.map((card) => ({ cardId: card.cardId, fields: [...card.fields].sort() })).sort((a, b) => a.cardId.localeCompare(b.cardId))
        })).sort((a, b) => a.recipientId.localeCompare(b.recipientId)));
      const existingByRecipient = new Map<string, Array<{ cardId: string; fields: string[] }>>();
      for (const row of existingSelections.rows) {
        const cards = existingByRecipient.get(row.recipient_id) ?? [];
        cards.push({ cardId: row.card_id, fields: row.selected_fields });
        existingByRecipient.set(row.recipient_id, cards);
      }
      const currentSelections = recipientIds.map((recipientId) => ({
        recipientId,
        cards: existingByRecipient.get(recipientId) ?? []
      }));
      if (canonicalize(currentSelections) === canonicalize(selections)) {
        await client.query("COMMIT");
        return this.readDraft(account.id, id);
      }
      await client.query(
        "DELETE FROM handoff_recipient_selections WHERE recipient_id = ANY($1::uuid[])",
        [recipientIds]
      );
      for (const selection of selections) {
        for (const card of selection.cards) {
          await client.query(
            `INSERT INTO handoff_recipient_selections (recipient_id, card_id, selected_fields)
             VALUES ($1, $2, $3)`,
            [selection.recipientId, card.cardId, card.fields]
          );
        }
      }
      await client.query("DELETE FROM handoff_previews WHERE handoff_id = $1", [id]);
      await client.query("UPDATE handoffs SET revision = revision + 1, updated_at = now() WHERE id = $1", [id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido guardar la selección.");
    } finally {
      client.release();
    }
    return this.readDraft(account.id, id);
  }

  async preview(token: string | null, id: string, input: { revision: unknown; recipientId: unknown }) {
    const account = await this.auth.getSession(token);
    if (
      !Number.isSafeInteger(input.revision) || Number(input.revision) < 1 ||
      typeof input.recipientId !== "string" || !idPattern.test(input.recipientId)
    ) throw new BadRequestException("La solicitud de vista previa no es válida.");

    const client = await this.database.pool.connect();
    let preview: { recipientId: string; snapshot: string; generatedAt: Date; baseCardRevisions: Record<string, number> };
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
      const handoff = await client.query<{ revision: number; starts_at: Date; note_ciphertext: string; exchange_ciphertext: string; asset_details_ciphertext: string }>(
        "SELECT revision, starts_at, note_ciphertext, exchange_ciphertext, asset_details_ciphertext FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'draft' FOR UPDATE",
        [id, account.id]
      );
      const row = handoff.rows[0];
      if (!row) throw new NotFoundException("No se ha encontrado este borrador.");
      if (row.revision !== input.revision) {
        throw new ConflictException({ code: "REVISION_CHANGED", message: "El borrador cambió en otra sesión. Recarga antes de previsualizar." });
      }
      const exchanges = this.decryptExchange(id, row.exchange_ciphertext);
      const assetDetails = this.decryptAssetDetails(id, row.asset_details_ciphertext);
      const recipient = await client.query<{ id: string }>(
        "SELECT id FROM handoff_recipients WHERE id = $1 AND handoff_id = $2 FOR UPDATE",
        [input.recipientId, id]
      );
      if (!recipient.rowCount) throw new NotFoundException("No se ha encontrado este destinatario.");
      const selections = await client.query<{ card_id: string; selected_fields: string[] }>(
        `SELECT s.card_id, s.selected_fields
         FROM handoff_recipient_selections s
         JOIN handoff_cards hc ON hc.handoff_id = $2 AND hc.card_id = s.card_id
         WHERE s.recipient_id = $1 ORDER BY s.card_id`,
        [input.recipientId, id]
      );
      if (!selections.rowCount) throw new BadRequestException("Selecciona al menos un campo antes de generar la vista previa.");

      const cards = [] as Array<{ id: string; revision: number; payload: unknown; selectedFields: string[] }>;
      const baseCardRevisions: Record<string, number> = {};
      for (const selection of selections.rows) {
        const cardRow = await client.query<{ id: string; subtype: string; revision: number; payload_ciphertext: string }>(
          `SELECT c.id, c.subtype, c.revision, c.payload_ciphertext
           FROM cards c JOIN handoff_cards hc ON hc.card_id = c.id AND hc.handoff_id = $2
           WHERE c.id = $1 AND c.owner_id = $3 AND c.archived_at IS NULL FOR SHARE OF c`,
          [selection.card_id, id, account.id]
        );
        const card = cardRow.rows[0];
        if (!card) throw new NotFoundException("Una ficha seleccionada no está disponible.");
        const payload = record(this.readCardPayload(card.id, card.payload_ciphertext)) ?? {};
        payload.subtype = card.subtype;
        payload.photo = await this.photos.currentForCard(card.id);
        if (card.subtype === "child") {
          payload.exchange = exchanges[card.id] ?? { note: "", belongings: [] };
        }
        if (assetDetails[card.id]) payload.occasion = assetDetails[card.id];
        cards.push({
          id: card.id,
          revision: card.revision,
          payload,
          selectedFields: selection.selected_fields
        });
        baseCardRevisions[card.id] = card.revision;
      }
      const canonicalSelection = selections.rows.map((selection) => ({
        cardId: selection.card_id,
        fields: [...selection.selected_fields].sort()
      }));
      const selectionFingerprint = createHash("sha256").update(JSON.stringify(canonicalSelection), "utf8").digest("hex");
      const generatedAt = new Date();
      const snapshot = JSON.stringify({
        startsAt: row.starts_at.toISOString(),
        note: this.encryption.decrypt(row.note_ciphertext, `handoffs:${id}:note`),
        exchange: this.decryptExchange(id, row.exchange_ciphertext),
        assetDetails,
        cards
      });
      const encrypted = this.encryption.encrypt(snapshot, `handoffs:${id}:recipients:${input.recipientId}:preview`);
      await client.query(
        `INSERT INTO handoff_previews
          (recipient_id, handoff_id, handoff_revision, base_card_revisions, selection_fingerprint, snapshot_ciphertext, generated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (recipient_id) DO UPDATE SET
          handoff_id = EXCLUDED.handoff_id, handoff_revision = EXCLUDED.handoff_revision,
          base_card_revisions = EXCLUDED.base_card_revisions, selection_fingerprint = EXCLUDED.selection_fingerprint,
          snapshot_ciphertext = EXCLUDED.snapshot_ciphertext, generated_at = EXCLUDED.generated_at`,
        [input.recipientId, id, row.revision, JSON.stringify(baseCardRevisions), selectionFingerprint, encrypted, generatedAt]
      );
      await client.query("COMMIT");
      preview = { recipientId: input.recipientId, snapshot, generatedAt, baseCardRevisions };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido generar la vista previa.");
    } finally {
      client.release();
    }
    return this.renderPreview(preview, false);
  }

  async getPreview(token: string | null, id: string, recipientId: string) {
    const account = await this.auth.getSession(token);
    const result = await this.database.pool.query<{
      snapshot_ciphertext: string; generated_at: Date; base_card_revisions: Record<string, number>;
    }>(
      `SELECT p.snapshot_ciphertext, p.generated_at, p.base_card_revisions
       FROM handoff_previews p
       JOIN handoff_recipients r ON r.id = p.recipient_id AND r.handoff_id = p.handoff_id
       JOIN handoffs h ON h.id = p.handoff_id
       WHERE p.handoff_id = $1 AND p.recipient_id = $2 AND h.owner_id = $3 AND h.status = 'draft'`,
      [id, recipientId, account.id]
    );
    const row = result.rows[0];
    if (!row) throw new NotFoundException("Todavía no hay una vista previa para este destinatario.");
    const snapshot = this.encryption.decrypt(
      row.snapshot_ciphertext,
      `handoffs:${id}:recipients:${recipientId}:preview`
    );
    const baseIds = Object.keys(row.base_card_revisions);
    const current = await this.database.pool.query<{ id: string; revision: number }>(
      "SELECT id, revision FROM cards WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND archived_at IS NULL",
      [baseIds, account.id]
    );
    const currentRevisions = Object.fromEntries(current.rows.map((card) => [card.id, card.revision]));
    const stale = baseIds.some((cardId) => currentRevisions[cardId] !== row.base_card_revisions[cardId]);
    return this.renderPreview({ recipientId, snapshot, generatedAt: row.generated_at, baseCardRevisions: row.base_card_revisions }, stale);
  }

  async publish(token: string | null, id: string, revision: unknown, idempotencyKey: string | undefined) {
    const account = await this.auth.getSession(token);
    if (!Number.isSafeInteger(revision) || Number(revision) < 1) {
      throw new BadRequestException("La revisión del borrador no es válida.");
    }
    if (!idempotencyKey || !/^[a-zA-Z0-9._:-]{16,128}$/.test(idempotencyKey)) {
      throw new BadRequestException("Falta una clave de idempotencia válida para publicar.");
    }

    const expectedRevision = Number(revision);
    const publicationFingerprint = createHash("sha256")
      .update(`${id}:${expectedRevision}`, "utf8")
      .digest("hex");
    const client = await this.database.pool.connect();
    let invitationIds: string[] = [];
    try {
      await client.query("BEGIN");
      const handoffResult = await client.query<{
        status: string; revision: number; publication_key: string | null; publication_fingerprint: string | null;
      }>(
        `SELECT status, revision, publication_key, publication_fingerprint
         FROM handoffs WHERE id = $1 AND owner_id = $2 FOR UPDATE`,
        [id, account.id]
      );
      const handoff = handoffResult.rows[0];
      if (!handoff) throw new NotFoundException("No se ha encontrado este relevo.");

      if (handoff.status === "published") {
        if (handoff.publication_key !== idempotencyKey || handoff.publication_fingerprint?.trim() !== publicationFingerprint) {
          throw new ConflictException({ code: "ALREADY_PUBLISHED", message: "Este relevo ya se publicó con otra solicitud." });
        }
        const existing = await client.query<{ id: string }>(
          "SELECT id FROM invitations WHERE handoff_id = $1 ORDER BY created_at, id",
          [id]
        );
        invitationIds = existing.rows.map((row) => row.id);
        await client.query(
          `UPDATE invitation_outbox SET available_at = now()
           WHERE invitation_id = ANY($1::uuid[]) AND status IN ('queued', 'failed') AND attempts < 5`,
          [invitationIds]
        );
        await client.query("COMMIT");
      } else {
        if (handoff.status !== "draft") throw new ConflictException({ code: "HANDOFF_NOT_PUBLISHABLE", message: "Este relevo ya no se puede publicar." });
        if (handoff.revision !== expectedRevision) {
          throw new ConflictException({ code: "REVISION_CHANGED", message: "El relevo cambió. Recarga y revisa la vista previa antes de publicar." });
        }

        const previews = await client.query<{
          invitation_recipient_id: string;
          preview_revision: number; base_card_revisions: Record<string, number>;
          snapshot_ciphertext: string; selection_fingerprint: string;
        }>(
          `SELECT r.id AS invitation_recipient_id,
                  p.handoff_revision AS preview_revision, p.base_card_revisions,
                  p.snapshot_ciphertext, p.selection_fingerprint
           FROM handoff_recipients r
           LEFT JOIN handoff_previews p ON p.recipient_id = r.id AND p.handoff_id = r.handoff_id
           WHERE r.handoff_id = $1 ORDER BY r.position FOR UPDATE OF r`,
          [id]
        );
        if (!previews.rowCount) throw new BadRequestException("Añade al menos un destinatario antes de publicar.");
        if (previews.rows.some((row) => row.preview_revision !== expectedRevision || !row.snapshot_ciphertext)) {
          throw new ConflictException({ code: "PREVIEW_REQUIRED", message: "Genera una vista previa actualizada para cada destinatario antes de publicar." });
        }
        const baseCardIds = [...new Set(previews.rows.flatMap((row) => Object.keys(row.base_card_revisions ?? {})))];
        const currentCards = await client.query<{ id: string; revision: number }>(
          `SELECT id, revision FROM cards
           WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND archived_at IS NULL FOR SHARE`,
          [baseCardIds, account.id]
        );
        const revisions = Object.fromEntries(currentCards.rows.map((row) => [row.id, row.revision]));
        const hasStalePreview = previews.rows.some((preview) =>
          Object.entries(preview.base_card_revisions ?? {}).some(([cardId, baseRevision]) => revisions[cardId] !== baseRevision)
        );
        if (hasStalePreview) {
          throw new ConflictException({ code: "PREVIEW_STALE", message: "Una ficha cambió. Regenera todas las vistas previas antes de publicar." });
        }

        for (const preview of previews.rows) {
          const recipientId = preview.invitation_recipient_id;
          const invitationId = randomUUID();
          const invitationToken = randomBytes(32).toString("base64url");
          const tokenHash = createHash("sha256").update(invitationToken, "utf8").digest("hex");
          const previewSnapshot = this.encryption.decrypt(
            preview.snapshot_ciphertext,
            `handoffs:${id}:recipients:${recipientId}:preview`
          );
          const publishedSnapshot = this.encryption.encrypt(
            previewSnapshot,
            `invitations:${invitationId}:versions:1:snapshot`
          );
          await client.query(
            `INSERT INTO invitations (id, handoff_id, recipient_id, version, token_hash, token_ciphertext)
             VALUES ($1, $2, $3, 1, $4, $5)`,
            [invitationId, id, recipientId, tokenHash, this.encryption.encrypt(invitationToken, `invitations:${invitationId}:token`)]
          );
          await client.query(
            `INSERT INTO invitation_versions (invitation_id, version, snapshot_ciphertext)
             VALUES ($1, 1, $2)`,
            [invitationId, publishedSnapshot]
          );
          for (const photoId of photoIdsFromSnapshot(previewSnapshot)) {
            await client.query(
              "INSERT INTO invitation_version_photos (invitation_id, version, photo_id) VALUES ($1, 1, $2)",
              [invitationId, photoId]
            );
          }
          await client.query(
            `INSERT INTO invitation_outbox (invitation_id, version) VALUES ($1, 1)`,
            [invitationId]
          );
          invitationIds.push(invitationId);
        }

        await client.query(
          `UPDATE handoffs SET status = 'published', publication_key = $1,
             publication_fingerprint = $2, published_at = now(), revision = revision + 1, updated_at = now()
           WHERE id = $3`,
          [idempotencyKey, publicationFingerprint, id]
        );
        await client.query("COMMIT");
      }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido publicar el relevo.");
    } finally {
      client.release();
    }

    await Promise.all(invitationIds.map((invitationId) => this.dispatchInvitation(invitationId)));
    return this.readPublication(account.id, id);
  }

  async replaceRecipient(token: string | null, handoffId: string, invitationId: string, input: unknown) {
    const account = await this.auth.getSession(token);
    const replacement = normalizeRecipients([input])[0];
    const client = await this.database.pool.connect();
    let retryCurrentDelivery = false;
    try {
      await client.query("BEGIN");
      const handoffResult = await client.query<{ status: string; ends_at: Date }>(
        "SELECT status, ends_at FROM handoffs WHERE id = $1 AND owner_id = $2 FOR UPDATE",
        [handoffId, account.id]
      );
      const handoff = handoffResult.rows[0];
      if (!handoff || handoff.status !== "published") throw new NotFoundException("No se ha encontrado esta publicación.");
      const timeCheck = await client.query<{ active: boolean }>(
        "SELECT $1::timestamptz > clock_timestamp() AS active",
        [handoff.ends_at]
      );
      if (!timeCheck.rows[0]?.active) {
        throw new ConflictException({ code: "HANDOFF_EXPIRED", message: "El relevo ya ha terminado y no admite cambios de destinatario." });
      }

      const invitationResult = await client.query<{
        id: string; recipient_id: string; version: number; revoked_at: Date | null;
        name_ciphertext: string; email_ciphertext: string; snapshot_ciphertext: string;
      }>(
        `SELECT i.id, i.recipient_id, i.version, i.revoked_at,
                r.name_ciphertext, r.email_ciphertext, v.snapshot_ciphertext
         FROM invitations i
         JOIN handoff_recipients r ON r.id = i.recipient_id
         JOIN invitation_versions v ON v.invitation_id = i.id AND v.version = i.version
         WHERE i.id = $1 AND i.handoff_id = $2
         FOR UPDATE OF i, r`,
        [invitationId, handoffId]
      );
      const invitation = invitationResult.rows[0];
      if (!invitation) throw new NotFoundException("No se ha encontrado esta invitación.");
      if (invitation.revoked_at) {
        throw new ConflictException({ code: "INVITATION_REVOKED", message: "La invitación ya está retirada." });
      }

      const currentEmail = this.encryption.decrypt(
        invitation.email_ciphertext,
        `handoffs:${handoffId}:recipients:${invitation.recipient_id}:email`
      );
      const currentName = this.encryption.decrypt(
        invitation.name_ciphertext,
        `handoffs:${handoffId}:recipients:${invitation.recipient_id}:name`
      );
      const otherRecipients = await client.query<{ id: string; email_ciphertext: string }>(
        `SELECT r.id, r.email_ciphertext FROM handoff_recipients r
         JOIN invitations i ON i.recipient_id = r.id
         WHERE i.handoff_id = $1 AND i.id <> $2 AND i.revoked_at IS NULL
         FOR UPDATE OF i, r`,
        [handoffId, invitationId]
      );
      const emailAlreadyAssigned = otherRecipients.rows.some((recipient) =>
        this.encryption.decrypt(
          recipient.email_ciphertext,
          `handoffs:${handoffId}:recipients:${recipient.id}:email`
        ) === replacement.email
      );
      if (emailAlreadyAssigned) throw new BadRequestException("Ese correo ya pertenece a otro destinatario de este relevo.");

      const nameCiphertext = this.encryption.encrypt(
        replacement.name,
        `handoffs:${handoffId}:recipients:${invitation.recipient_id}:name`
      );
      if (currentEmail === replacement.email) {
        if (currentName !== replacement.name) {
          await client.query(
            "UPDATE handoff_recipients SET name_ciphertext = $1 WHERE id = $2",
            [nameCiphertext, invitation.recipient_id]
          );
        }
        await client.query(
          `UPDATE invitation_outbox SET available_at = now()
           WHERE invitation_id = $1 AND version = $2 AND status IN ('queued', 'failed') AND attempts < 5`,
          [invitationId, invitation.version]
        );
        retryCurrentDelivery = true;
      } else {
        let snapshot: string;
        try {
          snapshot = this.encryption.decrypt(
            invitation.snapshot_ciphertext,
            `invitations:${invitationId}:versions:${invitation.version}:snapshot`
          );
        } catch {
          throw new InternalServerErrorException("No se ha podido preparar la nueva versión de la invitación.");
        }
        const nextVersion = invitation.version + 1;
        const newToken = randomBytes(32).toString("base64url");
        const snapshotCiphertext = this.encryption.encrypt(
          snapshot,
          `invitations:${invitationId}:versions:${nextVersion}:snapshot`
        );
        await client.query(
          `INSERT INTO invitation_versions (invitation_id, version, snapshot_ciphertext)
           VALUES ($1, $2, $3)`,
          [invitationId, nextVersion, snapshotCiphertext]
        );
        for (const photoId of photoIdsFromSnapshot(snapshot)) {
          await client.query(
            "INSERT INTO invitation_version_photos (invitation_id, version, photo_id) VALUES ($1, $2, $3)",
            [invitationId, nextVersion, photoId]
          );
        }
        await client.query(
          `UPDATE handoff_recipients SET name_ciphertext = $1, email_ciphertext = $2 WHERE id = $3`,
          [nameCiphertext, this.encryption.encrypt(
            replacement.email,
            `handoffs:${handoffId}:recipients:${invitation.recipient_id}:email`
          ), invitation.recipient_id]
        );
        await client.query(
          `UPDATE invitations SET version = $1, token_hash = $2, token_ciphertext = $3,
             failed_verification_attempts = 0
           WHERE id = $4 AND revoked_at IS NULL`,
          [nextVersion, createHash("sha256").update(newToken, "utf8").digest("hex"),
            this.encryption.encrypt(newToken, `invitations:${invitationId}:token`), invitationId]
        );
        await client.query(
          "UPDATE invitation_sessions SET revoked_at = clock_timestamp() WHERE invitation_id = $1 AND revoked_at IS NULL",
          [invitationId]
        );
        await client.query(
          "UPDATE invitation_challenges SET used_at = clock_timestamp() WHERE invitation_id = $1 AND used_at IS NULL",
          [invitationId]
        );
        await client.query(
          `INSERT INTO invitation_outbox (invitation_id, version)
           VALUES ($1, $2) ON CONFLICT (invitation_id, version) DO NOTHING`,
          [invitationId, nextVersion]
        );
        retryCurrentDelivery = true;
      }
      const stillActive = await client.query<{ active: boolean }>(
        "SELECT ends_at > clock_timestamp() AS active FROM handoffs WHERE id = $1",
        [handoffId]
      );
      if (!stillActive.rows[0]?.active) {
        throw new ConflictException({ code: "HANDOFF_EXPIRED", message: "El relevo ya ha terminado y no admite cambios de destinatario." });
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido cambiar el destinatario.");
    } finally {
      client.release();
    }

    if (retryCurrentDelivery) await this.dispatchInvitation(invitationId);
    return this.readPublication(account.id, handoffId);
  }

  async revokeInvitation(token: string | null, handoffId: string, invitationId: string): Promise<void> {
    const account = await this.auth.getSession(token);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const handoff = await client.query(
        "SELECT id FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'published' FOR UPDATE",
        [handoffId, account.id]
      );
      if (!handoff.rowCount) throw new NotFoundException("No se ha encontrado esta publicación.");
      const invitation = await client.query<{ revoked_at: Date | null }>(
        "SELECT revoked_at FROM invitations WHERE id = $1 AND handoff_id = $2 FOR UPDATE",
        [invitationId, handoffId]
      );
      if (!invitation.rowCount) throw new NotFoundException("No se ha encontrado esta invitación.");
      if (!invitation.rows[0].revoked_at) {
        await client.query("UPDATE invitations SET revoked_at = clock_timestamp() WHERE id = $1", [invitationId]);
        await client.query(
          "UPDATE invitation_sessions SET revoked_at = clock_timestamp() WHERE invitation_id = $1 AND revoked_at IS NULL",
          [invitationId]
        );
        await client.query(
          "UPDATE invitation_challenges SET used_at = clock_timestamp() WHERE invitation_id = $1 AND used_at IS NULL",
          [invitationId]
        );
        await client.query(
          `UPDATE invitation_outbox SET status = 'failed', error_code = 'INVITATION_REVOKED', processing_started_at = NULL
           WHERE invitation_id = $1 AND status IN ('queued', 'failed')`,
          [invitationId]
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido retirar la invitación.");
    } finally {
      client.release();
    }
  }

  private async dispatchInvitation(invitationId: string): Promise<void> {
    const client = await this.database.pool.connect();
    let job: { id: string; invitation_id: string } | undefined;
    try {
      await client.query("BEGIN");
      const claimed = await client.query<{ id: string; invitation_id: string }>(
        `WITH candidate AS (
           SELECT id FROM invitation_outbox
           WHERE invitation_id = $1 AND attempts < 5 AND (
             (status IN ('queued', 'failed') AND available_at <= now()) OR
             (status = 'sending' AND processing_started_at < now() - interval '2 minutes')
           ) AND EXISTS (
             SELECT 1 FROM invitations i WHERE i.id = invitation_outbox.invitation_id AND i.revoked_at IS NULL
           )
           ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
         )
         UPDATE invitation_outbox o
         SET status = 'sending', attempts = attempts + 1, processing_started_at = now(), error_code = NULL
         FROM candidate c WHERE o.id = c.id
         RETURNING o.id, o.invitation_id`,
        [invitationId]
      );
      job = claimed.rows[0];
      await client.query("COMMIT");
    } catch {
      await client.query("ROLLBACK").catch(() => {});
      return;
    } finally {
      client.release();
    }
    if (!job) return;

    try {
      const message = await this.database.pool.query<{
        token_ciphertext: string; recipient_id: string; handoff_id: string; email_ciphertext: string;
      }>(
        `SELECT i.token_ciphertext, i.recipient_id, i.handoff_id, r.email_ciphertext
         FROM invitations i JOIN handoff_recipients r ON r.id = i.recipient_id
         WHERE i.id = $1 AND i.revoked_at IS NULL`,
        [invitationId]
      );
      const row = message.rows[0];
      if (!row) {
        await this.database.pool.query(
          "UPDATE invitation_outbox SET status = 'failed', error_code = 'INVITATION_UNAVAILABLE', processing_started_at = NULL WHERE id = $1",
          [job.id]
        );
        return;
      }
      const invitationToken = this.encryption.decrypt(row.token_ciphertext, `invitations:${invitationId}:token`);
      const email = this.encryption.decrypt(row.email_ciphertext, `handoffs:${row.handoff_id}:recipients:${row.recipient_id}:email`);
      await this.invitationMailer.sendInvitation({ email, url: this.invitationMailer.invitationUrl(invitationToken) });
      await this.database.pool.query(
        `UPDATE invitation_outbox SET status = 'sent', sent_at = now(), processing_started_at = NULL, error_code = NULL
         WHERE id = $1`,
        [job.id]
      );
    } catch {
      await this.database.pool.query(
        `UPDATE invitation_outbox SET status = CASE WHEN attempts >= 5 THEN 'failed' ELSE 'queued' END,
           available_at = now() + make_interval(mins => LEAST(60, attempts * 2)),
           processing_started_at = NULL, error_code = 'SMTP_DELIVERY_FAILED'
         WHERE id = $1`,
        [job.id]
      ).catch(() => {});
    }
  }

  private async readPublication(ownerId: string, handoffId: string) {
    const result = await this.database.pool.query<{
      invitation_id: string; token_ciphertext: string; recipient_id: string; name_ciphertext: string;
      email_ciphertext: string; handoff_id: string; status: string; attempts: number; sent_at: Date | null;
      version: number; received_at: Date | null;
      snapshot_ciphertext: string; revoked_at: Date | null; ends_at: Date; access_status: "active" | "revoked" | "expired";
    }>(
      `SELECT i.id AS invitation_id, i.token_ciphertext, i.version, receipt.received_at,
              i.revoked_at, h.ends_at,
              CASE WHEN i.revoked_at IS NOT NULL THEN 'revoked'
                   WHEN h.ends_at <= now() THEN 'expired' ELSE 'active' END AS access_status,
              v.snapshot_ciphertext, r.id AS recipient_id,
              r.name_ciphertext, r.email_ciphertext, i.handoff_id, o.status, o.attempts, o.sent_at
       FROM invitations i
       JOIN handoffs h ON h.id = i.handoff_id AND h.owner_id = $2 AND h.status = 'published'
       JOIN handoff_recipients r ON r.id = i.recipient_id
       JOIN invitation_versions v ON v.invitation_id = i.id AND v.version = i.version
       JOIN invitation_outbox o ON o.invitation_id = i.id AND o.version = i.version
       LEFT JOIN invitation_receipts receipt ON receipt.invitation_id = i.id AND receipt.version = i.version
       WHERE i.handoff_id = $1 ORDER BY r.position`,
      [handoffId, ownerId]
    );
    if (!result.rowCount) throw new NotFoundException("No se ha encontrado la publicación.");
    return {
      handoffId,
      published: true,
      invitations: result.rows.map((row) => {
        const invitationToken = row.access_status === "active"
          ? this.encryption.decrypt(row.token_ciphertext, `invitations:${row.invitation_id}:token`)
          : null;
        let snapshot: { cards?: Array<{ payload?: Record<string, unknown>; selectedFields?: string[] }> };
        try {
          snapshot = JSON.parse(this.encryption.decrypt(
            row.snapshot_ciphertext,
            `invitations:${row.invitation_id}:versions:${row.version}:snapshot`
          )) as typeof snapshot;
        } catch {
          throw new InternalServerErrorException("No se ha podido leer el resumen de la invitación.");
        }
        const labels = new Map(cardFields.map((field) => [field.path, field.label]));
        return {
          id: row.invitation_id,
          recipientId: row.recipient_id,
          recipientName: this.encryption.decrypt(row.name_ciphertext, `handoffs:${handoffId}:recipients:${row.recipient_id}:name`),
          recipientEmail: this.encryption.decrypt(row.email_ciphertext, `handoffs:${handoffId}:recipients:${row.recipient_id}:email`),
          url: invitationToken ? this.invitationMailer.invitationUrl(invitationToken) : null,
          access: { status: row.access_status },
          shared: (snapshot.cards ?? []).map((card) => ({
            cardName: typeof card.payload?.name === "string" ? card.payload.name : "Ficha compartida",
            fields: (card.selectedFields ?? []).map((path) => labels.get(path) ?? path)
          })),
          delivery: { status: row.status, attempts: row.attempts, sentAt: row.sent_at },
          receipt: {
            version: row.version,
            status: row.received_at ? "received" : "pending",
            receivedAt: row.received_at
          }
        };
      })
    };
  }

  private normalizeSelections(value: unknown, recipientIds: string[], cardIds: Set<string>, subtypesByCardId: Map<string, string>, assetDetails: AssetDetails): HandoffSelection[] {
    const source = value as Array<Record<string, unknown>>;
    const seenRecipients = new Set<string>();
    const selections = source.map((entry) => {
      if (!record(entry) || typeof entry.recipientId !== "string" || !recipientIds.includes(entry.recipientId) || seenRecipients.has(entry.recipientId)) {
        throw new BadRequestException("La selección contiene un destinatario no válido.");
      }
      seenRecipients.add(entry.recipientId);
      if (!Array.isArray(entry.cards) || entry.cards.length > cardIds.size) {
        throw new BadRequestException("La selección de fichas no es válida.");
      }
      const seenCards = new Set<string>();
      const cards = entry.cards.map((item) => {
        const selectedCard = record(item);
        if (!selectedCard || typeof selectedCard.cardId !== "string" || !cardIds.has(selectedCard.cardId) || seenCards.has(selectedCard.cardId)) {
          throw new BadRequestException("La selección incluye una ficha no disponible.");
        }
        seenCards.add(selectedCard.cardId);
        const fields = validateSelectedFields(selectedCard.fields, subtypesByCardId.get(selectedCard.cardId));
        if (!fields.length) throw new BadRequestException("Cada ficha seleccionada necesita al menos un campo.");
        if (subtypesByCardId.get(selectedCard.cardId) === "vehicle") {
          const use = assetDetails[selectedCard.cardId];
          if (!use || use.kind !== "vehicle" || !use.mode) throw new BadRequestException("Indica si este relevo es para conducir o custodiar el vehículo.");
          if (use.mode === "custody" && fields.some((field) => field.startsWith("documents.") || field === "driving")) {
            throw new BadRequestException("La documentación y las indicaciones de conducción solo se comparten si la persona va a conducir.");
          }
        }
        return { cardId: selectedCard.cardId, fields };
      });
      return { recipientId: entry.recipientId as string, cards };
    });
    if (seenRecipients.size !== recipientIds.length) {
      throw new BadRequestException("Guarda una selección independiente para cada destinatario.");
    }
    return selections;
  }

  private renderPreview(
    preview: { recipientId: string; snapshot: string; generatedAt: Date; baseCardRevisions: Record<string, number> },
    stale: boolean
  ) {
    let parsed: { startsAt: string; note: string; cards: Array<{ id: string; revision: number; payload: unknown; selectedFields: string[] }> };
    try {
      parsed = JSON.parse(preview.snapshot) as typeof parsed;
    } catch {
      throw new InternalServerErrorException("La vista previa guardada no tiene un formato válido.");
    }
    return {
      recipientId: preview.recipientId,
      generatedAt: preview.generatedAt,
      baseCardRevisions: preview.baseCardRevisions,
      stale,
      before: projectSnapshot(parsed, "before"),
      during: projectSnapshot(parsed, "during")
    };
  }

  private readCardPayload(id: string, ciphertext: string): unknown {
    try {
      return JSON.parse(this.encryption.decrypt(ciphertext, `cards:${id}:payload`));
    } catch {
      throw new InternalServerErrorException("No se ha podido leer la ficha seleccionada.");
    }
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
      exchange: normalizeExchange(input.exchange),
      assetDetails: normalizeAssetDetails(input.assetDetails),
      recipients: normalizeRecipients(input.recipients)
    };
  }

  private async assertChildExchanges(ownerId: string, cardIds: string[], exchange: Handoff["exchange"]): Promise<void> {
    const ids = Object.keys(exchange);
    if (ids.some((id) => !cardIds.includes(id))) throw new BadRequestException("El intercambio solo puede referirse a fichas de este relevo.");
    if (!ids.length) return;
    const result = await this.database.pool.query<{ id: string; subtype: string }>(
      "SELECT id, subtype FROM cards WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND archived_at IS NULL",
      [ids, ownerId]
    );
    if (result.rowCount !== ids.length || result.rows.some((card) => card.subtype !== "child")) {
      throw new BadRequestException("Las pertenencias del intercambio solo se admiten en fichas de niño o niña seleccionadas.");
    }
  }

  private async assertAssetDetails(ownerId: string, cardIds: string[], details: AssetDetails): Promise<void> {
    const ids = Object.keys(details);
    if (ids.some((id) => !cardIds.includes(id))) throw new BadRequestException("Los detalles del préstamo solo pueden referirse a fichas de este relevo.");
    if (!ids.length) return;
    const result = await this.database.pool.query<{ id: string; subtype: string }>(
      "SELECT id, subtype FROM cards WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND archived_at IS NULL",
      [ids, ownerId]
    );
    if (result.rowCount !== ids.length || result.rows.some((card) => details[card.id]?.kind !== card.subtype)) {
      throw new BadRequestException("Los detalles deben corresponder a una ficha de vehículo u objeto seleccionada.");
    }
  }

  private decryptExchange(id: string, ciphertext?: string): Handoff["exchange"] {
    if (!ciphertext) return {};
    try {
      return normalizeExchange(JSON.parse(this.encryption.decrypt(ciphertext, `handoffs:${id}:exchange`)));
    } catch {
      throw new InternalServerErrorException("No se ha podido leer el intercambio guardado.");
    }
  }

  private decryptAssetDetails(id: string, ciphertext?: string): AssetDetails {
    if (!ciphertext) return {};
    try {
      return normalizeAssetDetails(JSON.parse(this.encryption.decrypt(ciphertext, `handoffs:${id}:asset-details`)));
    } catch {
      throw new InternalServerErrorException("No se han podido leer los detalles del préstamo guardados.");
    }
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
    const existing = await client.query<{ id: string; position: number; email_ciphertext: string }>(
      "SELECT id, position, email_ciphertext FROM handoff_recipients WHERE handoff_id = $1 ORDER BY position FOR UPDATE",
      [handoffId]
    );
    const byPosition = new Map(existing.rows.map((row) => [row.position, row]));
    const retained = new Set<string>();
    for (const [index, recipient] of recipients.entries()) {
      const position = index + 1;
      const old = byPosition.get(position);
      const samePerson = old && this.encryption.decrypt(
        old.email_ciphertext,
        `handoffs:${handoffId}:recipients:${old.id}:email`
      ) === recipient.email;
      const recipientId = samePerson ? old.id : randomUUID();
      if (samePerson) retained.add(old.id);
      else if (old) await client.query("DELETE FROM handoff_recipients WHERE id = $1", [old.id]);
      await client.query(
        `INSERT INTO handoff_recipients (id, handoff_id, position, name_ciphertext, email_ciphertext)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (handoff_id, position) DO UPDATE SET
          id = EXCLUDED.id, name_ciphertext = EXCLUDED.name_ciphertext, email_ciphertext = EXCLUDED.email_ciphertext`,
        [recipientId, handoffId, index + 1,
          this.encryption.encrypt(recipient.name, `handoffs:${handoffId}:recipients:${recipientId}:name`),
          this.encryption.encrypt(recipient.email, `handoffs:${handoffId}:recipients:${recipientId}:email`)]
      );
    }
    const keepIds = new Set(recipients.map((_, index) => {
      const old = byPosition.get(index + 1);
      if (old && retained.has(old.id)) return old.id;
      return undefined;
    }).filter((value): value is string => Boolean(value)));
    for (const old of existing.rows) {
      if (!keepIds.has(old.id) && old.position > recipients.length) {
        await client.query("DELETE FROM handoff_recipients WHERE id = $1", [old.id]);
      }
    }
  }

  private async readDraft(ownerId: string, id: string): Promise<Handoff> {
    const result = await this.database.pool.query<{
      id: string; starts_at: Date; ends_at: Date; time_zone: string; note_ciphertext: string; exchange_ciphertext: string; asset_details_ciphertext: string; revision: number; updated_at: Date;
    }>(
      `SELECT id, starts_at, ends_at, time_zone, note_ciphertext, exchange_ciphertext, asset_details_ciphertext, revision, updated_at
       FROM handoffs WHERE id = $1 AND owner_id = $2 AND status = 'draft'`,
      [id, ownerId]
    );
    const row = result.rows[0];
    if (!row) throw new NotFoundException("No se ha encontrado este borrador.");
    const [cards, recipientRows, selectionRows] = await Promise.all([
      this.database.pool.query<{ card_id: string }>("SELECT card_id FROM handoff_cards WHERE handoff_id = $1 ORDER BY card_id", [id]),
      this.database.pool.query<{ id: string; name_ciphertext: string; email_ciphertext: string }>(
        "SELECT id, name_ciphertext, email_ciphertext FROM handoff_recipients WHERE handoff_id = $1 ORDER BY position", [id]
      ),
      this.database.pool.query<{ recipient_id: string; card_id: string; selected_fields: string[] }>(
        `SELECT s.recipient_id, s.card_id, s.selected_fields
         FROM handoff_recipient_selections s JOIN handoff_recipients r ON r.id = s.recipient_id
         WHERE r.handoff_id = $1 ORDER BY r.position, s.card_id`, [id]
      )
    ]);
    return {
      id: row.id,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      timeZone: row.time_zone,
      note: this.encryption.decrypt(row.note_ciphertext, `handoffs:${id}:note`),
      exchange: this.decryptExchange(id, row.exchange_ciphertext),
      assetDetails: this.decryptAssetDetails(id, row.asset_details_ciphertext),
      cardIds: cards.rows.map((card) => card.card_id),
      recipients: recipientRows.rows.map((recipient) => ({
        id: recipient.id,
        name: this.encryption.decrypt(recipient.name_ciphertext, `handoffs:${id}:recipients:${recipient.id}:name`),
        email: this.encryption.decrypt(recipient.email_ciphertext, `handoffs:${id}:recipients:${recipient.id}:email`)
      })),
      selections: recipientRows.rows.map((recipient) => ({
        recipientId: recipient.id,
        cards: selectionRows.rows.filter((selection) => selection.recipient_id === recipient.id).map((selection) => ({
          cardId: selection.card_id,
          fields: selection.selected_fields
        }))
      })),
      revision: row.revision,
      updatedAt: row.updated_at
    };
  }
}
