import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthService } from "../auth/auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";

type Meal = {
  food: string;
  quantity: number | null;
  unit: string;
  time: string;
  preparation: string;
  storageLocation: string;
};

type Walk = { time: string; durationMinutes: number | null; notes: string };
type Vet = { name: string; phone: string; address: string; hours: string };
export type PetCardPayload = {
  name: string;
  feeding: Meal[];
  walks: Walk[];
  leashLocation: string;
  veterinarians: { trusted: Vet; nearby: Vet };
  access: { entryInstructions: string; code: string; alarmCode: string; keyLocation: string };
};

export type PetCardInput = { subtype: unknown; payload: unknown };
export type PetCardUpdate = { revision: unknown; payload: unknown };

const maxRows = 12;
const units = new Set(["g", "kg", "ml", "l", "porción", "unidad", "cucharadita", "cucharada"]);
const times = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown, label: string, maximum: number): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new BadRequestException(`${label} debe ser texto.`);
  const normalized = value.trim();
  if (normalized.length > maximum) throw new BadRequestException(`${label} es demasiado largo.`);
  return normalized;
}

function time(value: unknown, label: string): string {
  const normalized = text(value, label, 5);
  if (normalized && !times.test(normalized)) {
    throw new BadRequestException(`${label} debe usar el formato HH:MM.`);
  }
  return normalized;
}

function quantity(value: unknown, label: string, maximum: number): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > maximum) {
    throw new BadRequestException(`${label} debe ser un número positivo válido.`);
  }
  return value;
}

function rows(value: unknown, label: string): unknown[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > maxRows) {
    throw new BadRequestException(`${label} admite hasta ${maxRows} filas.`);
  }
  return value;
}

function normalizeVet(value: unknown, label: string): Vet {
  const source = object(value) ?? {};
  return {
    name: text(source.name, `${label}: nombre`, 120),
    phone: text(source.phone, `${label}: teléfono`, 40),
    address: text(source.address, `${label}: dirección`, 240),
    hours: text(source.hours, `${label}: horario`, 160)
  };
}

function normalizePayload(value: unknown): PetCardPayload {
  const source = object(value);
  if (!source) throw new BadRequestException("La ficha no tiene un formato válido.");
  const name = text(source.name, "El nombre", 100);
  if (!name) throw new BadRequestException("Escribe un nombre para la ficha.");

  const feeding = rows(source.feeding, "La alimentación").map((row, index): Meal => {
    const item = object(row);
    if (!item) throw new BadRequestException(`La toma ${index + 1} no es válida.`);
    const unit = text(item.unit ?? "g", `La unidad de la toma ${index + 1}`, 24) || "g";
    if (!units.has(unit)) throw new BadRequestException(`La unidad de la toma ${index + 1} no está admitida.`);
    return {
      food: text(item.food, `La comida de la toma ${index + 1}`, 120),
      quantity: quantity(item.quantity, `La cantidad de la toma ${index + 1}`, 10000),
      unit,
      time: time(item.time, `La hora de la toma ${index + 1}`),
      preparation: text(item.preparation, `La preparación de la toma ${index + 1}`, 500),
      storageLocation: text(item.storageLocation, `Dónde se guarda la toma ${index + 1}`, 160)
    };
  });

  const walks = rows(source.walks, "Los paseos").map((row, index): Walk => {
    const item = object(row);
    if (!item) throw new BadRequestException(`El paseo ${index + 1} no es válido.`);
    const duration = item.durationMinutes;
    let durationMinutes: number | null = null;
    if (duration !== undefined && duration !== null && duration !== "") {
      if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1440) {
        throw new BadRequestException(`La duración del paseo ${index + 1} debe estar entre 1 y 1440 minutos.`);
      }
      durationMinutes = duration;
    }
    return {
      time: time(item.time, `La hora del paseo ${index + 1}`),
      durationMinutes,
      notes: text(item.notes, `Las indicaciones del paseo ${index + 1}`, 500)
    };
  });

  const vets = object(source.veterinarians) ?? {};
  const access = object(source.access) ?? {};
  return {
    name,
    feeding,
    walks,
    leashLocation: text(source.leashLocation, "La ubicación de la correa", 160),
    veterinarians: {
      trusted: normalizeVet(vets.trusted, "Veterinario habitual"),
      nearby: normalizeVet(vets.nearby, "Veterinario alternativo")
    },
    access: {
      entryInstructions: text(access.entryInstructions, "Las instrucciones de entrada", 500),
      code: text(access.code, "El código de entrada", 120),
      alarmCode: text(access.alarmCode, "El código de alarma", 120),
      keyLocation: text(access.keyLocation, "La ubicación de las llaves", 160)
    }
  };
}

function fromCiphertext(encryption: FieldEncryption, id: string, ciphertext: string): PetCardPayload {
  try {
    return normalizePayload(JSON.parse(encryption.decrypt(ciphertext, `cards:${id}:payload`)));
  } catch {
    throw new Error("Stored card payload could not be read.");
  }
}

@Injectable()
export class CardsService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly auth: AuthService) {}

  async list(token: string | null) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query<{
      id: string; subtype: string; payload_ciphertext: string; revision: number; updated_at: Date;
    }>(
      `SELECT id, subtype, payload_ciphertext, revision, updated_at
       FROM cards WHERE owner_id = $1 AND archived_at IS NULL
       ORDER BY updated_at DESC, id`,
      [account.id]
    );
    return result.rows.map((row) => ({
      id: row.id,
      category: "pet" as const,
      subtype: row.subtype,
      name: fromCiphertext(this.encryption, row.id, row.payload_ciphertext).name,
      revision: row.revision,
      updatedAt: row.updated_at
    }));
  }

  async get(token: string | null, id: string) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query<{
      id: string; subtype: string; payload_ciphertext: string; revision: number; updated_at: Date;
    }>(
      `SELECT id, subtype, payload_ciphertext, revision, updated_at
       FROM cards WHERE id = $1 AND owner_id = $2 AND archived_at IS NULL`,
      [id, account.id]
    );
    const card = result.rows[0];
    if (!card) throw new NotFoundException("No se ha encontrado esta ficha.");
    return {
      id: card.id,
      category: "pet" as const,
      subtype: card.subtype,
      payload: fromCiphertext(this.encryption, card.id, card.payload_ciphertext),
      revision: card.revision,
      updatedAt: card.updated_at
    };
  }

  async create(token: string | null, input: PetCardInput) {
    const account = await this.requireAccount(token);
    if (input.subtype !== "dog" && input.subtype !== "cat" && input.subtype !== "other") {
      throw new BadRequestException("Elige un tipo de mascota válido.");
    }
    const payload = normalizePayload(input.payload);
    const id = randomUUID();
    const encrypted = this.encryption.encrypt(JSON.stringify(payload), `cards:${id}:payload`);
    const result = await this.database.pool.query<{ revision: number; updated_at: Date }>(
      `INSERT INTO cards (id, owner_id, category, subtype, payload_ciphertext)
       VALUES ($1, $2, 'pet', $3, $4) RETURNING revision, updated_at`,
      [id, account.id, input.subtype, encrypted]
    );
    return {
      id, category: "pet" as const, subtype: input.subtype, payload,
      revision: result.rows[0].revision, updatedAt: result.rows[0].updated_at
    };
  }

  async update(token: string | null, id: string, input: PetCardUpdate) {
    const account = await this.requireAccount(token);
    if (!Number.isSafeInteger(input.revision) || Number(input.revision) < 1) {
      throw new BadRequestException("La revisión de la ficha no es válida.");
    }
    const payload = normalizePayload(input.payload);
    const encrypted = this.encryption.encrypt(JSON.stringify(payload), `cards:${id}:payload`);
    const updated = await this.database.pool.query<{ revision: number; subtype: string; updated_at: Date }>(
      `UPDATE cards
       SET payload_ciphertext = $1, revision = revision + 1, updated_at = now()
       WHERE id = $2 AND owner_id = $3 AND revision = $4 AND archived_at IS NULL
       RETURNING revision, subtype, updated_at`,
      [encrypted, id, account.id, input.revision]
    );
    const card = updated.rows[0];
    if (!card) {
      const owned = await this.database.pool.query(
        "SELECT 1 FROM cards WHERE id = $1 AND owner_id = $2 AND archived_at IS NULL",
        [id, account.id]
      );
      if (!owned.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
      throw new ConflictException({
        code: "REVISION_CHANGED",
        message: "La ficha cambió en otra sesión. Recarga para ver la versión guardada."
      });
    }
    return {
      id, category: "pet" as const, subtype: card.subtype, payload,
      revision: card.revision, updatedAt: card.updated_at
    };
  }

  private async requireAccount(token: string | null): Promise<{ id: string; email: string }> {
    return this.auth.getSession(token);
  }
}
