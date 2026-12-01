import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as sharpModule from "sharp";
import { AuthService } from "../auth/auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";

const maximumBytes = 5 * 1024 * 1024;
const maximumPixels = 40_000_000;
const maximumDimension = 2048;
const sharp = sharpModule as unknown as typeof import("sharp").default;
function storageDirectory(): string {
  return resolve(__dirname, "../../../../", process.env.PHOTO_STORAGE_PATH ?? ".data/photos");
}
const formats = {
  jpeg: { mimeType: "image/jpeg", extension: "jpg" },
  png: { mimeType: "image/png", extension: "png" },
  webp: { mimeType: "image/webp", extension: "webp" }
} as const;

export type PhotoMetadata = {
  id: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
};

type ProcessedPhoto = { bytes: Buffer; mimeType: string; width: number; height: number };

@Injectable()
export class PhotoStorageService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly auth: AuthService) {}

  async authorizeUpload(token: string | null, cardId: string): Promise<void> {
    const account = await this.auth.getSession(token);
    await this.assertCanEdit(account.id, cardId);
  }

  async currentForCard(cardId: string): Promise<PhotoMetadata | null> {
    const result = await this.database.pool.query<PhotoMetadata>(
      `SELECT p.id, p.mime_type AS "mimeType", p.size_bytes AS "sizeBytes", p.width, p.height
       FROM card_photos cp JOIN photos p ON p.id = cp.photo_id
       WHERE cp.card_id = $1`,
      [cardId]
    );
    return result.rows[0] ?? null;
  }

  async uploadForCard(token: string | null, cardId: string, input: Buffer): Promise<PhotoMetadata & { revision: number }> {
    const account = await this.auth.getSession(token);
    await this.assertCanEdit(account.id, cardId);
    const processed = await this.process(input);
    const photoId = randomUUID();
    const encrypted = this.encryption.encryptBytes(processed.bytes, `photos:${photoId}:image`);
    const path = this.filePath(photoId);
    const temporaryPath = resolve(storageDirectory(), `.upload-${randomUUID()}.tmp`);
    await mkdir(storageDirectory(), { recursive: true, mode: 0o700 });
    await chmod(storageDirectory(), 0o700).catch(() => {});
    await writeFile(temporaryPath, encrypted, { flag: "wx", mode: 0o600 });
    await rename(temporaryPath, path);

    const client = await this.database.pool.connect();
    let previousPhotoId: string | null = null;
    let revision = 0;
    try {
      await client.query("BEGIN");
      await this.lockEditableCard(client, account.id, cardId);
      const current = await client.query<{ photo_id: string }>(
        "SELECT photo_id FROM card_photos WHERE card_id = $1 FOR UPDATE",
        [cardId]
      );
      previousPhotoId = current.rows[0]?.photo_id ?? null;
      await client.query(
        `INSERT INTO photos (id, card_id, mime_type, size_bytes, width, height)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [photoId, cardId, processed.mimeType, processed.bytes.length, processed.width, processed.height]
      );
      await client.query(
        `INSERT INTO card_photos (card_id, photo_id, updated_at) VALUES ($1, $2, now())
         ON CONFLICT (card_id) DO UPDATE SET photo_id = EXCLUDED.photo_id, updated_at = now()`,
        [cardId, photoId]
      );
      const updated = await client.query<{ revision: number }>("UPDATE cards SET revision = revision + 1, updated_at = now() WHERE id = $1 RETURNING revision", [cardId]);
      revision = updated.rows[0].revision;
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      await rm(path, { force: true }).catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    await rm(temporaryPath, { force: true }).catch(() => {});

    if (previousPhotoId) await this.removeIfUnshared(previousPhotoId);
    return {
      id: photoId,
      mimeType: processed.mimeType,
      sizeBytes: processed.bytes.length,
      width: processed.width,
      height: processed.height,
      revision
    };
  }

  async removeFromCard(token: string | null, cardId: string): Promise<{ removed: true; revision: number }> {
    const account = await this.auth.getSession(token);
    const client = await this.database.pool.connect();
    let photoId: string | null = null;
    let revision = 0;
    try {
      await client.query("BEGIN");
      await this.lockEditableCard(client, account.id, cardId);
      const current = await client.query<{ photo_id: string }>(
        "DELETE FROM card_photos WHERE card_id = $1 RETURNING photo_id",
        [cardId]
      );
      photoId = current.rows[0]?.photo_id ?? null;
      if (photoId) {
        const updated = await client.query<{ revision: number }>("UPDATE cards SET revision = revision + 1, updated_at = now() WHERE id = $1 RETURNING revision", [cardId]);
        revision = updated.rows[0].revision;
      } else {
        const current = await client.query<{ revision: number }>("SELECT revision FROM cards WHERE id = $1", [cardId]);
        revision = current.rows[0].revision;
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    if (photoId) await this.removeIfUnshared(photoId);
    return { removed: true, revision };
  }

  async readForCard(token: string | null, cardId: string, photoId: string): Promise<{ metadata: PhotoMetadata; bytes: Buffer }> {
    const account = await this.auth.getSession(token);
    const result = await this.database.pool.query<PhotoMetadata>(
      `SELECT p.id, p.mime_type AS "mimeType", p.size_bytes AS "sizeBytes", p.width, p.height
       FROM cards c JOIN card_photos cp ON cp.card_id = c.id
       JOIN photos p ON p.id = cp.photo_id AND p.card_id = c.id
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $3
       WHERE c.id = $1 AND p.id = $2 AND c.archived_at IS NULL
         AND (c.owner_id = $3 OR cc.account_id = $3)`,
      [cardId, photoId, account.id]
    );
    const metadata = result.rows[0];
    if (!metadata) throw new NotFoundException("No se ha encontrado esta foto.");
    return { metadata, bytes: await this.readStored(metadata) };
  }

  async readOwnedForExport(token: string | null, cardId: string): Promise<{ metadata: PhotoMetadata; bytes: Buffer } | null> {
    const account = await this.auth.getSession(token);
    const result = await this.database.pool.query<PhotoMetadata>(
      `SELECT p.id, p.mime_type AS "mimeType", p.size_bytes AS "sizeBytes", p.width, p.height
       FROM cards c LEFT JOIN card_photos cp ON cp.card_id = c.id
       LEFT JOIN photos p ON p.id = cp.photo_id AND p.card_id = c.id
       WHERE c.id = $1 AND c.owner_id = $2`,
      [cardId, account.id]
    );
    if (!result.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
    const metadata = result.rows[0];
    return metadata.id ? { metadata, bytes: await this.readStored(metadata) } : null;
  }

  async readForInvitation(photoId: string): Promise<{ metadata: PhotoMetadata; bytes: Buffer }> {
    const result = await this.database.pool.query<PhotoMetadata>(
      `SELECT id, mime_type AS "mimeType", size_bytes AS "sizeBytes", width, height
       FROM photos WHERE id = $1`,
      [photoId]
    );
    const metadata = result.rows[0];
    if (!metadata) throw new NotFoundException("No se ha encontrado esta foto.");
    return { metadata, bytes: await this.readStored(metadata) };
  }

  async removeStoredFiles(photoIds: string[]): Promise<string[]> {
    const results = await Promise.all(photoIds.map(async (photoId) => {
      try { await rm(this.filePath(photoId), { force: true }); return null; }
      catch { return photoId; }
    }));
    return results.filter((photoId): photoId is string => photoId !== null);
  }

  private async readStored(metadata: PhotoMetadata): Promise<Buffer> {
    try {
      const encrypted = await readFile(this.filePath(metadata.id));
      const bytes = this.encryption.decryptBytes(encrypted, `photos:${metadata.id}:image`);
      if (bytes.length !== metadata.sizeBytes) throw new Error("integrity");
      return bytes;
    } catch {
      throw new InternalServerErrorException("No se ha podido leer la foto.");
    }
  }

  private async process(input: Buffer): Promise<ProcessedPhoto> {
    if (!Buffer.isBuffer(input) || input.length < 1 || input.length > maximumBytes) {
      throw new BadRequestException("La foto debe pesar como máximo 5 MB.");
    }
    try {
      const image = sharp(input, { failOn: "error", limitInputPixels: maximumPixels });
      const metadata = await image.metadata();
      if (!metadata.format || !(metadata.format in formats) || !metadata.width || !metadata.height) {
        throw new Error("unsupported");
      }
      const format = metadata.format as keyof typeof formats;
      let pipeline = sharp(input, { failOn: "error", limitInputPixels: maximumPixels })
        .rotate()
        .resize({ width: maximumDimension, height: maximumDimension, fit: "inside", withoutEnlargement: true });
      if (format === "jpeg") pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true });
      else if (format === "png") pipeline = pipeline.png({ compressionLevel: 9 });
      else pipeline = pipeline.webp({ quality: 80 });
      const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
      if (data.length > maximumBytes) throw new Error("too-large");
      return { bytes: data, mimeType: formats[format].mimeType, width: info.width, height: info.height };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      if (error instanceof Error && error.message === "too-large") {
        throw new BadRequestException("La foto procesada supera el límite de 5 MB.");
      }
      throw new BadRequestException("Elige una foto JPEG, PNG o WebP válida.");
    }
  }

  private async assertCanEdit(accountId: string, cardId: string): Promise<void> {
    const result = await this.database.pool.query<{ owner_id: string; permission: string | null }>(
      `SELECT c.owner_id, cc.permission FROM cards c
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $2
       WHERE c.id = $1 AND c.archived_at IS NULL`,
      [cardId, accountId]
    );
    const card = result.rows[0];
    if (!card || (card.owner_id !== accountId && !card.permission)) throw new NotFoundException("No se ha encontrado esta ficha.");
    if (card.owner_id !== accountId && card.permission !== "edit") {
      throw new ForbiddenException("Tienes permiso para consultar, pero no para modificar esta ficha.");
    }
  }

  private async lockEditableCard(client: import("pg").PoolClient, accountId: string, cardId: string): Promise<void> {
    const result = await client.query<{ owner_id: string; permission: string | null }>(
      `SELECT c.owner_id, cc.permission FROM cards c
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $2
       WHERE c.id = $1 AND c.archived_at IS NULL FOR UPDATE OF c`,
      [cardId, accountId]
    );
    const card = result.rows[0];
    if (!card || (card.owner_id !== accountId && !card.permission)) throw new NotFoundException("No se ha encontrado esta ficha.");
    if (card.owner_id !== accountId && card.permission !== "edit") {
      throw new ForbiddenException("Tienes permiso para consultar, pero no para modificar esta ficha.");
    }
  }

  private async removeIfUnshared(photoId: string): Promise<void> {
    const result = await this.database.pool.query<{ removed: boolean }>(
      `DELETE FROM photos p WHERE p.id = $1
       AND NOT EXISTS (SELECT 1 FROM invitation_version_photos ivp WHERE ivp.photo_id = p.id)
       RETURNING true AS removed`,
      [photoId]
    );
    if (result.rowCount) await rm(this.filePath(photoId), { force: true }).catch(() => {});
  }

  private filePath(photoId: string): string {
    return resolve(storageDirectory(), `${photoId}.enc`);
  }
}
