import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthService } from "../auth/auth.service";
import { FieldEncryption } from "../crypto/field-encryption";
import { DatabaseService } from "../database.service";
import { PhotoStorageService } from "../photos/photo-storage.service";
import { personScaleMeaning, type PersonScaleDimension, type PersonScaleLevel } from "@relevame/contracts";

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
  photo?: { id: string; mimeType: string; sizeBytes: number; width: number; height: number } | null;
};

export type PetCardInput = { category?: unknown; subtype: unknown; payload: unknown };
export type PetCardUpdate = { revision: unknown; payload: unknown };
type CollaboratorPermission = "read" | "edit";
type CollaboratorInput = { email?: unknown; permission?: unknown };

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

type PersonCardPayload = {
  name: string;
  preferredName: string;
  photo?: { id: string; mimeType: string; sizeBytes: number; width: number; height: number } | null;
  profile: {
    routines: Array<{ activity: string; time: string; description: string }>;
    supports: Array<{ need: string; preferredHelp: string; technicalAid: string; location: string }>;
    communication: { preferredMethod: string; instructions: string };
    health: {
      allergies: string;
      instructions: string;
      medications: Array<{ name: string; dose: string; when: string; instructions: string; consult: string }>;
    };
    contact: { name: string; relationship: string; phone: string; email: string; notes: string };
    emergency: { situation: string; action: string; contact: string };
    functioning?: Record<PersonScaleDimension, { level: PersonScaleLevel; meaning: string; note: string }>;
    school: { name: string; location: string; schedule: string; handoffInstructions: string };
    authorizedContacts: Array<{ name: string; relationship: string; purpose: string; phone: string; email: string }>;
  };
};
type CardCategory = "pet" | "person";
type CardPayload = PetCardPayload | PersonCardPayload;

function normalizePersonPayload(value: unknown, subtype: string): PersonCardPayload {
  const source = object(value);
  if (!source) throw new BadRequestException("La ficha no tiene un formato válido.");
  const name = text(source.name, "El nombre", 100);
  if (!name) throw new BadRequestException("Escribe un nombre para la ficha.");
  const profile = object(source.profile) ?? {};
  const normalizeRows = <T>(input: unknown, label: string, convert: (item: Record<string, unknown>, index: number) => T): T[] =>
    rows(input, label).map((entry, index) => {
      const item = object(entry);
      if (!item) throw new BadRequestException(`${label}: la fila ${index + 1} no es válida.`);
      return convert(item, index);
    });
  const routines = normalizeRows(profile.routines, "Las rutinas", (item, index) => ({
    activity: text(item.activity, `La actividad ${index + 1}`, 200),
    time: text(item.time, `El momento de la rutina ${index + 1}`, 100),
    description: text(item.description, `La explicación de la rutina ${index + 1}`, 500)
  }));
  const supports = normalizeRows(profile.supports, "Los apoyos", (item, index) => ({
    need: text(item.need, `La ayuda necesaria ${index + 1}`, 240),
    preferredHelp: text(item.preferredHelp, `Cómo ayudar ${index + 1}`, 500),
    technicalAid: text(item.technicalAid, `La ayuda técnica ${index + 1}`, 160),
    location: text(item.location, `Dónde está la ayuda técnica ${index + 1}`, 200)
  }));
  const communication = object(profile.communication) ?? {};
  const health = object(profile.health) ?? {};
  const medications = normalizeRows(health.medications, "Las pautas de salud", (item, index) => ({
    name: text(item.name, `La pauta ${index + 1}`, 160),
    dose: text(item.dose, `La cantidad indicada de la pauta ${index + 1}`, 120),
    when: text(item.when, `Cuándo seguir la pauta ${index + 1}`, 200),
    instructions: text(item.instructions, `Las indicaciones de la pauta ${index + 1}`, 500),
    consult: text(item.consult, `A quién consultar sobre la pauta ${index + 1}`, 200)
  }));
  const contact = object(profile.contact) ?? {};
  const emergency = object(profile.emergency) ?? {};
  const normalizedProfile: PersonCardPayload["profile"] = {
    routines,
    supports,
    communication: {
      preferredMethod: text(communication.preferredMethod, "La comunicación preferida", 200),
      instructions: text(communication.instructions, "Las indicaciones para comunicarse", 500)
    },
    health: {
      allergies: text(health.allergies, "Las alergias relevantes", 1000),
      instructions: text(health.instructions, "Las indicaciones de salud", 1000),
      medications
    },
    contact: {
      name: text(contact.name, "El contacto de referencia", 120),
      relationship: text(contact.relationship, "La relación del contacto", 100),
      phone: text(contact.phone, "El teléfono de referencia", 40),
      email: text(contact.email, "El correo de referencia", 254),
      notes: text(contact.notes, "Las indicaciones del contacto", 500)
    },
    emergency: {
      situation: text(emergency.situation, "La situación de urgencia", 300),
      action: text(emergency.action, "La acción de urgencia", 700),
      contact: text(emergency.contact, "El contacto ante una urgencia", 200)
    },
    school: { name: "", location: "", schedule: "", handoffInstructions: "" },
    authorizedContacts: []
  };
  if (subtype === "older_adult") {
    const functioning = object(profile.functioning) ?? {};
    const normalizeScale = (dimension: PersonScaleDimension) => {
      const dimensionLabel = { mobility: "movilidad", vision: "visión", hearing: "audición" }[dimension];
      const value = object(functioning[dimension]) ?? {};
      const levelInput = value.level;
      const level: PersonScaleLevel = levelInput === null || levelInput === undefined || levelInput === ""
        ? null
        : levelInput === "unknown" || levelInput === "not_applicable" || levelInput === 1 || levelInput === 2 || levelInput === 3 || levelInput === 4 || levelInput === 5
          ? levelInput
          : (() => { throw new BadRequestException(`El nivel de ${dimensionLabel} debe estar entre 1 y 5, ser desconocido o no aplicar.`); })();
      return { level, meaning: personScaleMeaning(dimension, level), note: text(value.note, `La nota de ${dimensionLabel}`, 500) };
    };
    normalizedProfile.functioning = {
      mobility: normalizeScale("mobility"),
      vision: normalizeScale("vision"),
      hearing: normalizeScale("hearing")
    };
  }
  if (subtype === "child") {
    const school = object(profile.school) ?? {};
    normalizedProfile.school = {
      name: text(school.name, "El centro o actividad", 160),
      location: text(school.location, "La ubicación del centro", 240),
      schedule: text(school.schedule, "El horario del centro", 240),
      handoffInstructions: text(school.handoffInstructions, "Las indicaciones de entrega o recogida", 600)
    };
    normalizedProfile.authorizedContacts = normalizeRows(profile.authorizedContacts, "Los contactos autorizados", (item, index) => ({
      name: text(item.name, `El nombre del contacto ${index + 1}`, 120),
      relationship: text(item.relationship, `La relación del contacto ${index + 1}`, 100),
      purpose: text(item.purpose, `El motivo de contacto ${index + 1}`, 240),
      phone: text(item.phone, `El teléfono del contacto ${index + 1}`, 40),
      email: text(item.email, `El correo del contacto ${index + 1}`, 254)
    }));
  }
  return { name, preferredName: text(source.preferredName, "El nombre preferido", 120), profile: normalizedProfile };
}

function cardCategory(subtype: string): CardCategory {
  return subtype === "adult" || subtype === "older_adult" || subtype === "child" ? "person" : "pet";
}

function normalizeCardPayload(value: unknown, subtype: string): CardPayload {
  return cardCategory(subtype) === "person" ? normalizePersonPayload(value, subtype) : normalizePayload(value);
}

function fromCiphertext(encryption: FieldEncryption, id: string, ciphertext: string, subtype: string): CardPayload {
  try {
    return normalizeCardPayload(JSON.parse(encryption.decrypt(ciphertext, `cards:${id}:payload`)), subtype);
  } catch {
    throw new Error("Stored card payload could not be read.");
  }
}

@Injectable()
export class CardsService {
  private readonly encryption = FieldEncryption.fromEnvironment();

  constructor(private readonly database: DatabaseService, private readonly auth: AuthService, private readonly photos: PhotoStorageService) {}

  async list(token: string | null) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query<{
      id: string; category: CardCategory; subtype: string; payload_ciphertext: string; revision: number; updated_at: Date; owner_id: string; permission: string | null;
    }>(
      `SELECT c.id, c.category, c.subtype, c.payload_ciphertext, c.revision, c.updated_at, c.owner_id, cc.permission
       FROM cards c
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $1
       WHERE c.archived_at IS NULL AND (c.owner_id = $1 OR cc.account_id = $1)
       ORDER BY c.updated_at DESC, c.id`,
      [account.id]
    );
    return result.rows.map((row) => ({
      id: row.id,
      category: row.category,
      subtype: row.subtype,
      name: fromCiphertext(this.encryption, row.id, row.payload_ciphertext, row.subtype).name,
      revision: row.revision,
      updatedAt: row.updated_at,
      permission: row.owner_id === account.id ? "owner" : row.permission
    }));
  }

  async get(token: string | null, id: string) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query<{
      id: string; category: CardCategory; subtype: string; payload_ciphertext: string; revision: number; updated_at: Date; owner_id: string; permission: string | null;
    }>(
      `SELECT c.id, c.category, c.subtype, c.payload_ciphertext, c.revision, c.updated_at, c.owner_id, cc.permission
       FROM cards c
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $2
       WHERE c.id = $1 AND c.archived_at IS NULL AND (c.owner_id = $2 OR cc.account_id = $2)`,
      [id, account.id]
    );
    const card = result.rows[0];
    if (!card) throw new NotFoundException("No se ha encontrado esta ficha.");
    const photo = await this.photos.currentForCard(id);
    return {
      id: card.id,
      category: card.category,
      subtype: card.subtype,
      payload: { ...fromCiphertext(this.encryption, card.id, card.payload_ciphertext, card.subtype), photo },
      revision: card.revision,
      updatedAt: card.updated_at,
      permission: card.owner_id === account.id ? "owner" : card.permission
    };
  }

  async create(token: string | null, input: PetCardInput) {
    const account = await this.requireAccount(token);
    const supportedSubtypes = new Set(["dog", "cat", "other", "adult", "older_adult", "child"]);
    if (typeof input.subtype !== "string" || !supportedSubtypes.has(input.subtype)) {
      throw new BadRequestException("Elige un tipo de ficha válido.");
    }
    const category = cardCategory(input.subtype);
    if (input.category !== undefined && input.category !== category) {
      throw new BadRequestException("La categoría y la plantilla de la ficha no coinciden.");
    }
    const payload = normalizeCardPayload(input.payload, input.subtype);
    const id = randomUUID();
    const encrypted = this.encryption.encrypt(JSON.stringify(payload), `cards:${id}:payload`);
    const result = await this.database.pool.query<{ revision: number; updated_at: Date }>(
      `INSERT INTO cards (id, owner_id, category, subtype, payload_ciphertext)
       VALUES ($1, $2, $3, $4, $5) RETURNING revision, updated_at`,
      [id, account.id, category, input.subtype, encrypted]
    );
    return {
      id, category, subtype: input.subtype, payload,
      revision: result.rows[0].revision, updatedAt: result.rows[0].updated_at
    };
  }

  async update(token: string | null, id: string, input: PetCardUpdate) {
    const account = await this.requireAccount(token);
    if (!Number.isSafeInteger(input.revision) || Number(input.revision) < 1) {
      throw new BadRequestException("La revisión de la ficha no es válida.");
    }
    const accessible = await this.database.pool.query<{ owner_id: string; permission: CollaboratorPermission | null; subtype: string }>(
      `SELECT c.owner_id, c.subtype, cc.permission FROM cards c
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $2
       WHERE c.id = $1 AND c.archived_at IS NULL`,
      [id, account.id]
    );
    const access = accessible.rows[0];
    if (!access || (access.owner_id !== account.id && !access.permission)) throw new NotFoundException("No se ha encontrado esta ficha.");
    if (access.owner_id !== account.id && access.permission !== "edit") throw new ForbiddenException("Tienes permiso de consulta, pero no para editar esta ficha.");
    const payload = normalizeCardPayload(input.payload, access.subtype);
    const encrypted = this.encryption.encrypt(JSON.stringify(payload), `cards:${id}:payload`);
    const updated = await this.database.pool.query<{ revision: number; subtype: string; category: CardCategory; updated_at: Date }>(
      `UPDATE cards AS c
       SET payload_ciphertext = $1, revision = revision + 1, updated_at = now()
       WHERE c.id = $2 AND c.revision = $4 AND c.archived_at IS NULL
         AND (c.owner_id = $3 OR EXISTS (
           SELECT 1 FROM card_collaborators cc
           WHERE cc.card_id = c.id AND cc.account_id = $3 AND cc.permission = 'edit'
         ))
       RETURNING revision, subtype, category, updated_at`,
      [encrypted, id, account.id, input.revision]
    );
    const card = updated.rows[0];
    if (!card) {
      const accessible = await this.database.pool.query<{ owner_id: string; permission: CollaboratorPermission | null }>(
        `SELECT c.owner_id, cc.permission FROM cards c
         LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $2
         WHERE c.id = $1 AND c.archived_at IS NULL`,
        [id, account.id]
      );
      const access = accessible.rows[0];
      if (!access || (access.owner_id !== account.id && !access.permission)) throw new NotFoundException("No se ha encontrado esta ficha.");
      if (access.owner_id !== account.id && access.permission !== "edit") throw new ForbiddenException("Tienes permiso para consultar, pero no para editar esta ficha.");
      throw new ConflictException({
        code: "REVISION_CHANGED",
        message: "La ficha cambió en otra sesión. Recarga para ver la versión guardada."
      });
    }
    const photo = await this.photos.currentForCard(id);
    return {
      id, category: card.category, subtype: card.subtype, payload: { ...payload, photo },
      revision: card.revision, updatedAt: card.updated_at
    };
  }

  async listCollaborators(token: string | null, cardId: string) {
    const account = await this.requireAccount(token);
    const card = await this.database.pool.query(
      "SELECT 1 FROM cards WHERE id = $1 AND owner_id = $2 AND archived_at IS NULL",
      [cardId, account.id]
    );
    if (!card.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
    const result = await this.database.pool.query(
      `SELECT a.id AS "accountId", a.email, cc.permission, cc.created_at AS "createdAt"
       FROM card_collaborators cc JOIN accounts a ON a.id = cc.account_id
       WHERE cc.card_id = $1 ORDER BY a.email`,
      [cardId]
    );
    return result.rows;
  }

  async addCollaborator(token: string | null, cardId: string, input: CollaboratorInput) {
    const account = await this.requireAccount(token);
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new BadRequestException("Escribe un correo electrónico válido.");
    }
    const permission = this.permission(input.permission);
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      const card = await client.query<{ owner_id: string }>(
        "SELECT owner_id FROM cards WHERE id = $1 AND archived_at IS NULL FOR UPDATE",
        [cardId]
      );
      if (!card.rowCount || card.rows[0].owner_id !== account.id) throw new NotFoundException("No se ha encontrado esta ficha.");
      const collaborator = await client.query<{ id: string }>(
        "SELECT id FROM accounts WHERE email = $1 AND verified_at IS NOT NULL",
        [email]
      );
      if (!collaborator.rowCount) throw new NotFoundException("No se ha encontrado una cuenta verificada con ese correo.");
      if (collaborator.rows[0].id === account.id) throw new BadRequestException("Ya eres titular de esta ficha.");
      const result = await client.query(
        `INSERT INTO card_collaborators (card_id, account_id, permission)
         VALUES ($1, $2, $3)
         ON CONFLICT (card_id, account_id) DO UPDATE SET permission = EXCLUDED.permission, updated_at = now()
         RETURNING account_id AS "accountId", permission`,
        [cardId, collaborator.rows[0].id, permission]
      );
      await client.query("COMMIT");
      return { ...result.rows[0], email };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async updateCollaborator(token: string | null, cardId: string, collaboratorId: string, input: { permission?: unknown }) {
    const account = await this.requireAccount(token);
    const permission = this.permission(input.permission);
    const result = await this.database.pool.query(
      `UPDATE card_collaborators cc SET permission = $1, updated_at = now()
       FROM cards c WHERE cc.card_id = c.id AND c.id = $2 AND c.owner_id = $3
         AND c.archived_at IS NULL AND cc.account_id = $4
       RETURNING cc.account_id AS "accountId", cc.permission`,
      [permission, cardId, account.id, collaboratorId]
    );
    if (!result.rowCount) throw new NotFoundException("No se ha encontrado esta colaboración.");
    return result.rows[0];
  }

  async removeCollaborator(token: string | null, cardId: string, collaboratorId: string) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query(
      `DELETE FROM card_collaborators cc USING cards c
       WHERE cc.card_id = c.id AND c.id = $1 AND c.owner_id = $2
         AND c.archived_at IS NULL AND cc.account_id = $3
       RETURNING cc.account_id`,
      [cardId, account.id, collaboratorId]
    );
    if (!result.rowCount) throw new NotFoundException("No se ha encontrado esta colaboración.");
    return { removed: true };
  }

  private permission(value: unknown): CollaboratorPermission {
    if (value !== "read" && value !== "edit") throw new BadRequestException("El permiso debe ser consulta o edición.");
    return value;
  }

  private async requireAccount(token: string | null): Promise<{ id: string; email: string }> {
    return this.auth.getSession(token);
  }
}
