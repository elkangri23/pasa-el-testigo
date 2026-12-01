import { Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as sharpModule from "sharp";
import { AuthService } from "../auth/auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { PhotoStorageService } from "../photos/photo-storage.service";
import { projectSnapshot } from "../handoffs/handoff-projection";

const sharp = sharpModule as unknown as typeof import("sharp").default;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safePdfText(value: string): string {
  return [...value].map((character) => {
    const point = character.codePointAt(0) ?? 63;
    if (point === 10 || point === 13) return " ";
    if (point < 32 || (point >= 127 && point <= 159)) return " ";
    if (point <= 255) return character;
    if ([0x2013, 0x2014, 0x2212].includes(point)) return "-";
    if ([0x2018, 0x2019, 0x201c, 0x201d].includes(point)) return "\"";
    if (point === 0x2022 || point === 0x00b7) return "-";
    return "?";
  }).join("");
}

function flatten(value: unknown, path = ""): string[] {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value)) return value.flatMap((item, index) => flatten(item, `${path}[${index + 1}]`));
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== "photo" && key !== "dataUri")
      .flatMap(([key, item]) => flatten(item, path ? `${path} · ${key}` : key));
  }
  const label = path.replaceAll(".", " · ");
  return [`${label}: ${String(value)}`];
}

function wrapText(text: string, font: { widthOfTextAtSize: (text: string, size: number) => number }, size: number, maxWidth: number): string[] {
  const words = safePdfText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) line = candidate;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

@Injectable()
export class ExportsService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly auth: AuthService, private readonly photos: PhotoStorageService) {}

  async accountJson(token: string | null): Promise<Buffer> {
    const account = await this.auth.getSession(token);
    const accountRow = await this.database.pool.query<{ created_at: Date }>("SELECT created_at FROM accounts WHERE id = $1", [account.id]);
    const cardRows = await this.database.pool.query<{
      id: string; category: string; subtype: string; payload_ciphertext: string; revision: number; updated_at: Date; archived_at: Date | null;
    }>("SELECT id, category, subtype, payload_ciphertext, revision, updated_at, archived_at FROM cards WHERE owner_id = $1 ORDER BY updated_at DESC, id", [account.id]);
    const cards = [];
    for (const card of cardRows.rows) {
      const payload = this.decryptJson(card.payload_ciphertext, `cards:${card.id}:payload`);
      const photo = await this.photos.readOwnedForExport(token, card.id);
      cards.push({
        id: card.id, category: card.category, subtype: card.subtype, payload, revision: card.revision,
        updatedAt: card.updated_at, archivedAt: card.archived_at,
        photo: photo ? {
          mimeType: photo.metadata.mimeType, sizeBytes: photo.metadata.sizeBytes, width: photo.metadata.width, height: photo.metadata.height,
          dataUri: `data:${photo.metadata.mimeType};base64,${photo.bytes.toString("base64")}`
        } : null
      });
    }
    const handoffRows = await this.database.pool.query<{ id: string }>("SELECT id FROM handoffs WHERE owner_id = $1 ORDER BY starts_at DESC, id", [account.id]);
    const handoffs = [];
    for (const handoff of handoffRows.rows) handoffs.push(await this.handoffData(account.id, handoff.id));
    return Buffer.from(JSON.stringify({
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      account: { id: account.id, email: account.email, createdAt: accountRow.rows[0]?.created_at ?? null },
      cards,
      handoffs
    }, null, 2), "utf8");
  }

  async cardPdf(token: string | null, id: string): Promise<Buffer> {
    const account = await this.auth.getSession(token);
    const result = await this.database.pool.query<{
      id: string; subtype: string; category: string; payload_ciphertext: string; revision: number; updated_at: Date; archived_at: Date | null; owner_id: string;
    }>(
      `SELECT c.id, c.subtype, c.category, c.payload_ciphertext, c.revision, c.updated_at, c.archived_at, c.owner_id
       FROM cards c LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $2
       WHERE c.id = $1 AND (c.owner_id = $2 OR (c.archived_at IS NULL AND cc.account_id = $2))`, [id, account.id]
    );
    const card = result.rows[0];
    if (!card) throw new NotFoundException("No se ha encontrado esta ficha.");
    const payload = this.decryptJson(card.payload_ciphertext, `cards:${id}:payload`) as Record<string, unknown>;
    let photo: { metadata: { mimeType: string; width: number; height: number }; bytes: Buffer } | null = null;
    if (card.owner_id === account.id) photo = await this.photos.readOwnedForExport(token, id);
    else {
      const metadata = await this.photos.currentForCard(id);
      if (metadata) photo = await this.photos.readForCard(token, id, metadata.id);
    }
    const lines = [
      `Tipo: ${card.category} / ${card.subtype}`,
      `Actualizada: ${new Date(card.updated_at).toLocaleString("es-ES", { timeZone: "UTC" })} UTC`,
      ...(card.archived_at ? [`Archivada: ${new Date(card.archived_at).toLocaleString("es-ES", { timeZone: "UTC" })} UTC`] : []),
      ...flatten(payload)
    ];
    return this.createPdf(`Ficha · ${typeof payload.name === "string" ? payload.name : id}`, lines, photo?.bytes ?? null, photo?.metadata.mimeType);
  }

  async handoffPdf(token: string | null, id: string): Promise<Buffer> {
    const account = await this.auth.getSession(token);
    const data = await this.handoffData(account.id, id);
    const lines = [
      `Estado: ${data.status}`,
      `Inicio: ${new Date(data.startsAt).toLocaleString("es-ES", { timeZone: data.timeZone })} (${data.timeZone})`,
      `Fin: ${new Date(data.endsAt).toLocaleString("es-ES", { timeZone: data.timeZone })} (${data.timeZone})`,
      ...flatten(data.note, "Nota"),
      ...flatten(data.exchange, "Intercambio"),
      ...flatten(data.assetDetails, "Préstamo"),
      ...data.recipients.flatMap((recipient: { name: string; email: string; version: number | null; view: unknown }, index: number) => [
        `Destinatario ${index + 1}: ${recipient.name} <${recipient.email}>${recipient.version ? ` · versión ${recipient.version}` : ""}`,
        ...flatten(recipient.view, "Contenido compartido")
      ])
    ];
    return this.createPdf(`Relevo · ${id}`, lines);
  }

  private async handoffData(ownerId: string, id: string): Promise<any> {
    const result = await this.database.pool.query<{
      id: string; status: string; starts_at: Date; ends_at: Date; time_zone: string; note_ciphertext: string;
      exchange_ciphertext: string; asset_details_ciphertext: string; revision: number;
    }>("SELECT id, status, starts_at, ends_at, time_zone, note_ciphertext, exchange_ciphertext, asset_details_ciphertext, revision FROM handoffs WHERE id = $1 AND owner_id = $2", [id, ownerId]);
    const row = result.rows[0];
    if (!row) throw new NotFoundException("No se ha encontrado este relevo.");
    const [cardRows, recipientRows, selectionRows] = await Promise.all([
      this.database.pool.query<{ card_id: string }>("SELECT card_id FROM handoff_cards WHERE handoff_id = $1 ORDER BY card_id", [id]),
      this.database.pool.query<{ id: string; name_ciphertext: string; email_ciphertext: string }>("SELECT id, name_ciphertext, email_ciphertext FROM handoff_recipients WHERE handoff_id = $1 ORDER BY position", [id]),
      this.database.pool.query<{ recipient_id: string; card_id: string; selected_fields: string[]; important_fields: string[] }>("SELECT recipient_id, card_id, selected_fields, important_fields FROM handoff_recipient_selections WHERE recipient_id IN (SELECT id FROM handoff_recipients WHERE handoff_id = $1) ORDER BY recipient_id, card_id", [id])
    ]);
    const moment = row.starts_at.getTime() > Date.now() ? "before" : "during";
    let recipients: Array<Record<string, unknown>> = [];
    if (row.status === "draft") {
      const previews = await this.database.pool.query<{ recipient_id: string; snapshot_ciphertext: string }>("SELECT recipient_id, snapshot_ciphertext FROM handoff_previews WHERE handoff_id = $1", [id]);
      const byRecipient = new Map(previews.rows.map((preview) => [preview.recipient_id, preview.snapshot_ciphertext]));
      recipients = recipientRows.rows.map((recipient) => {
        const ciphertext = byRecipient.get(recipient.id);
        let view: unknown = null;
        if (ciphertext) {
          const snapshot = this.decryptJson(ciphertext, `handoffs:${id}:recipients:${recipient.id}:preview`);
          view = projectSnapshot(snapshot as Parameters<typeof projectSnapshot>[0], moment);
        }
        return { name: this.decrypt(recipient.name_ciphertext, `handoffs:${id}:recipients:${recipient.id}:name`), email: this.decrypt(recipient.email_ciphertext, `handoffs:${id}:recipients:${recipient.id}:email`), version: null, view };
      });
    } else {
      const invitations = await this.database.pool.query<{
        id: string; version: number; revoked_at: Date | null; recipient_id: string; name_ciphertext: string; email_ciphertext: string; snapshot_ciphertext: string;
      }>(
        `SELECT i.id, i.version, i.revoked_at, r.id AS recipient_id, r.name_ciphertext, r.email_ciphertext, v.snapshot_ciphertext
         FROM invitations i JOIN handoff_recipients r ON r.id = i.recipient_id
         JOIN invitation_versions v ON v.invitation_id = i.id AND v.version = i.version
         WHERE i.handoff_id = $1 ORDER BY r.position`, [id]
      );
      recipients = invitations.rows.map((invitation) => ({
        name: this.decrypt(invitation.name_ciphertext, `handoffs:${id}:recipients:${invitation.recipient_id}:name`),
        email: this.decrypt(invitation.email_ciphertext, `handoffs:${id}:recipients:${invitation.recipient_id}:email`),
        version: invitation.version, access: invitation.revoked_at ? "revoked" : row.ends_at.getTime() <= Date.now() ? "expired" : "active",
        view: projectSnapshot(this.decryptJson(invitation.snapshot_ciphertext, `invitations:${invitation.id}:versions:${invitation.version}:snapshot`) as Parameters<typeof projectSnapshot>[0], moment)
      }));
    }
    return {
      id, status: row.status, startsAt: row.starts_at, endsAt: row.ends_at, timeZone: row.time_zone, revision: row.revision,
      note: this.decrypt(row.note_ciphertext, `handoffs:${id}:note`),
      exchange: this.decryptJson(row.exchange_ciphertext, `handoffs:${id}:exchange`),
      assetDetails: this.decryptJson(row.asset_details_ciphertext, `handoffs:${id}:asset-details`),
      cardIds: cardRows.rows.map((card) => card.card_id),
      selections: selectionRows.rows.map((selection) => ({ recipientId: selection.recipient_id, cardId: selection.card_id, fields: selection.selected_fields, importantFields: selection.important_fields ?? [] })),
      recipients
    };
  }

  private decrypt(ciphertext: string, context: string): string {
    try { return this.encryption.decrypt(ciphertext, context); }
    catch { throw new InternalServerErrorException("No se ha podido preparar la exportación."); }
  }

  private decryptJson(ciphertext: string, context: string): unknown {
    try { return JSON.parse(this.encryption.decrypt(ciphertext, context)); }
    catch { throw new InternalServerErrorException("No se ha podido preparar la exportación."); }
  }

  private async createPdf(title: string, lines: string[], photo: Buffer | null = null, mimeType?: string): Promise<Buffer> {
    const pdf = await PDFDocument.create();
    pdf.setTitle(safePdfText(title));
    pdf.setAuthor("Pasa el Testigo");
    pdf.setCreationDate(new Date());
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const pageSize: [number, number] = [595.28, 841.89];
    let page = pdf.addPage(pageSize);
    let y = pageSize[1] - 48;
    page.drawText(safePdfText(title), { x: 40, y, size: 18, font: bold, color: rgb(0.13, 0.32, 0.27) });
    y -= 26;
    page.drawText(`Generado: ${new Date().toISOString()}`, { x: 40, y, size: 8, font: regular, color: rgb(0.35, 0.4, 0.38) });
    y -= 22;
    for (const rawLine of lines) {
      const isHeading = rawLine.endsWith(":") && rawLine.length < 60;
      const font = isHeading ? bold : regular;
      const size = isHeading ? 11 : 9;
      for (const line of wrapText(rawLine, font, size, pageSize[0] - 80)) {
        if (y < 44) { page = pdf.addPage(pageSize); y = pageSize[1] - 48; }
        page.drawText(line, { x: 40, y, size, font, color: rgb(0.12, 0.16, 0.14), maxWidth: pageSize[0] - 80 });
        y -= isHeading ? 18 : 14;
      }
    }
    if (photo) {
      const isPng = mimeType === "image/png";
      const normalizedImage = isPng
        ? await sharp(photo).png().toBuffer()
        : await sharp(photo).jpeg({ quality: 84 }).toBuffer();
      const imageBytes = new Uint8Array(normalizedImage);
      const image = isPng ? await pdf.embedPng(imageBytes) : await pdf.embedJpg(imageBytes);
      page = pdf.addPage(pageSize);
      page.drawText("Fotografía de la ficha", { x: 40, y: pageSize[1] - 48, size: 14, font: bold, color: rgb(0.13, 0.32, 0.27) });
      const scale = Math.min(500 / image.width, 650 / image.height, 1);
      const width = image.width * scale; const height = image.height * scale;
      page.drawImage(image, { x: (pageSize[0] - width) / 2, y: pageSize[1] - 80 - height, width, height });
    }
    return Buffer.from(await pdf.save());
  }
}
