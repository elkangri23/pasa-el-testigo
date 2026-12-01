import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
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
  species: string;
  breed: string;
  feeding: Meal[];
  walks: Walk[];
  behavior: { habits: string; avoid: string; response: string };
  things: Array<{ name: string; location: string }>;
  care: { allergies: string; instructions: string; medications: Array<{ name: string; dose: string; when: string; notes: string }>; emergency: { situation: string; action: string; contact: string } };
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
  const behavior = object(source.behavior) ?? {};
  const care = object(source.care) ?? {};
  const emergency = object(care.emergency) ?? {};
  const things = rows(source.things, "Las cosas de la mascota").map((row, index) => {
    const item = object(row);
    if (!item) throw new BadRequestException(`La cosa ${index + 1} no es válida.`);
    return { name: text(item.name, `El objeto de la mascota ${index + 1}`, 120), location: text(item.location, `La ubicación del objeto ${index + 1}`, 160) };
  });
  const medications = rows(care.medications, "Las pautas de cuidado").map((row, index) => {
    const item = object(row);
    if (!item) throw new BadRequestException(`La pauta de cuidado ${index + 1} no es válida.`);
    return {
      name: text(item.name, `El nombre de la pauta ${index + 1}`, 120), dose: text(item.dose, `La cantidad de la pauta ${index + 1}`, 120),
      when: text(item.when, `El momento de la pauta ${index + 1}`, 200), notes: text(item.notes, `Las indicaciones de la pauta ${index + 1}`, 500)
    };
  });
  return {
    name,
    species: text(source.species, "La especie", 100),
    breed: text(source.breed, "La raza", 120),
    feeding,
    walks,
    behavior: {
      habits: text(behavior.habits, "Los hábitos de comportamiento", 800),
      avoid: text(behavior.avoid, "Las situaciones que conviene evitar", 800),
      response: text(behavior.response, "La forma habitual de actuar", 800)
    },
    things,
    care: {
      allergies: text(care.allergies, "Las alergias de la mascota", 1000),
      instructions: text(care.instructions, "Los cuidados de la mascota", 1000),
      medications,
      emergency: {
        situation: text(emergency.situation, "La situación de urgencia de la mascota", 300),
        action: text(emergency.action, "La acción ante una urgencia de la mascota", 700),
        contact: text(emergency.contact, "El contacto ante una urgencia de la mascota", 200)
      }
    },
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
type SpaceCardPayload = {
  name: string;
  location: { address: string; arrival: string };
  access: { entryInstructions: string; code: string; alarmCode: string; keyLocation: string };
  photo?: { id: string; mimeType: string; sizeBytes: number; width: number; height: number } | null;
  plants: Array<{ id: string; name: string; species: string; location: string; light: string; precautions: string; supplies: string; care: Array<{ id: string; action: string; amount: number | null; unit: string; durationMinutes: number | null; day: string; frequency: string; time: string; notes: string }> }>;
  zones: Array<{ id: string; name: string; permission: string; instructions: string; restrictions: string; supplies: string }>;
  instructions: string;
  opening: string;
  closing: string;
  equipment: Array<{ id: string; name: string; location: string; instructions: string; precautions: string }>;
  incident: Array<{ id: string; situation: string; action: string }>;
  contact: { name: string; phone: string; notes: string };
  linkedCards: string[];
};
type ItemCardPayload = {
  name: string;
  photo?: { id: string; mimeType: string; sizeBytes: number; width: number; height: number } | null;
  vehicleType: string;
  make: string;
  model: string;
  plate: string;
  description: string;
  instructions: string;
  accessories: Array<{ id: string; name: string; location: string }>;
  custody: { stayLocation: string; restrictions: string; care: string; contact: string };
  driving: { instructions: string; fuelOrCharge: string; refueling: string };
  documents: { registration: { status: string; location: string }; inspection: { status: string; location: string }; insurance: { status: string; location: string } };
  assistance: { owner: string; provider: string };
  components: Array<{ id: string; name: string; location: string }>;
  use: { instructions: string; precautions: string; restrictions: string };
  incident: { action: string; contact: string };
  list: string[];
  day: string;
  time: string;
  location: string;
  precautions: string;
  contacts: Array<{ id: string; name: string; phone: string; purpose: string }>;
};
type CardCategory = "pet" | "person" | "space" | "item";
type CardPayload = PetCardPayload | PersonCardPayload | SpaceCardPayload | ItemCardPayload;

function normalizeItemPayload(value: unknown, subtype: string): ItemCardPayload {
  const source = object(value);
  if (!source) throw new BadRequestException("La ficha no tiene un formato válido.");
  const name = text(source.name, "El nombre o título", 100);
  if (!name) throw new BadRequestException("Escribe un nombre o título para la ficha.");
  const itemRows = <T>(input: unknown, label: string, convert: (item: Record<string, unknown>, index: number) => T): T[] => rows(input, label).map((entry, index) => {
    const item = object(entry);
    if (!item) throw new BadRequestException(`${label}: la fila ${index + 1} no es válida.`);
    return convert(item, index);
  });
  const vehicle = subtype === "vehicle";
  const objectCard = subtype === "object";
  const custody = object(source.custody) ?? {};
  const driving = object(source.driving) ?? {};
  const documents = object(source.documents) ?? {};
  const document = (key: string) => {
    const row = object(documents[key]) ?? {};
    const status = text(row.status, `El estado del documento ${key}`, 20);
    if (status && !["present", "absent", "unknown"].includes(status)) throw new BadRequestException("El estado del documento solo puede ser presente, ausente o desconocido.");
    return { status, location: text(row.location, `La ubicación del documento ${key}`, 240) };
  };
  const use = object(source.use) ?? {};
  const incident = object(source.incident) ?? {};
  return {
    name,
    vehicleType: vehicle ? text(source.vehicleType, "El tipo de vehículo", 80) : "",
    make: vehicle ? text(source.make, "La marca", 100) : "",
    model: vehicle ? text(source.model, "El modelo", 120) : "",
    plate: vehicle ? text(source.plate, "La matrícula", 24) : "",
    description: !vehicle && !objectCard ? text(source.description, "La descripción", 1000) : "",
    instructions: !vehicle && !objectCard ? text(source.instructions, "Las instrucciones del encargo", 1000) : "",
    accessories: vehicle ? itemRows(source.accessories, "Los accesorios", (item, index) => ({ id: spaceId(item.id, `El ID del accesorio ${index + 1}`), name: text(item.name, `El accesorio ${index + 1}`, 160), location: text(item.location, `La ubicación del accesorio ${index + 1}`, 240) })).filter((item) => item.name) : [],
    custody: vehicle ? { stayLocation: text(custody.stayLocation, "Dónde debe permanecer", 300), restrictions: text(custody.restrictions, "Las restricciones de custodia", 500), care: text(custody.care, "Los cuidados del vehículo", 700), contact: text(custody.contact, "El contacto para custodia", 240) } : { stayLocation: "", restrictions: "", care: "", contact: "" },
    driving: vehicle ? { instructions: text(driving.instructions, "Las indicaciones de conducción", 700), fuelOrCharge: text(driving.fuelOrCharge, "El combustible o carga", 160), refueling: text(driving.refueling, "Las instrucciones para repostar o recargar", 500) } : { instructions: "", fuelOrCharge: "", refueling: "" },
    documents: vehicle ? { registration: document("registration"), inspection: document("inspection"), insurance: document("insurance") } : { registration: { status: "", location: "" }, inspection: { status: "", location: "" }, insurance: { status: "", location: "" } },
    assistance: vehicle ? { owner: text(object(source.assistance)?.owner, "El contacto de la persona propietaria", 80), provider: text(object(source.assistance)?.provider, "El teléfono del seguro o asistencia", 80) } : { owner: "", provider: "" },
    components: objectCard ? itemRows(source.components, "Los componentes", (item, index) => ({ id: spaceId(item.id, `El ID del componente ${index + 1}`), name: text(item.name, `El componente ${index + 1}`, 160), location: text(item.location, `La ubicación del componente ${index + 1}`, 240) })).filter((item) => item.name) : [],
    use: objectCard ? { instructions: text(use.instructions, "Las instrucciones de uso", 700), precautions: text(use.precautions, "Las precauciones de uso", 500), restrictions: text(use.restrictions, "Las restricciones de uso", 500) } : { instructions: "", precautions: "", restrictions: "" },
    incident: objectCard ? { action: text(incident.action, "Las instrucciones ante incidencias", 700), contact: text(incident.contact, "El contacto ante incidencias", 240) } : { action: "", contact: "" },
    list: !vehicle && !objectCard ? rows(source.list, "La lista del encargo").map((item, index) => text(item, `El elemento ${index + 1}`, 200)).filter(Boolean) : [],
    day: !vehicle && !objectCard ? text(source.day, "El día", 100) : "",
    time: !vehicle && !objectCard ? text(source.time, "La franja o pauta", 160) : "",
    location: !vehicle && !objectCard ? text(source.location, "La ubicación", 300) : "",
    precautions: !vehicle && !objectCard ? text(source.precautions, "Las precauciones", 500) : "",
    contacts: !vehicle && !objectCard ? itemRows(source.contacts, "Los contactos", (item, index) => ({ id: spaceId(item.id, `El ID del contacto ${index + 1}`), name: text(item.name, `El nombre del contacto ${index + 1}`, 120), phone: text(item.phone, `El teléfono del contacto ${index + 1}`, 40), purpose: text(item.purpose, `El motivo del contacto ${index + 1}`, 200) })).filter((item) => item.name || item.phone || item.purpose) : []
  };
}

function spaceId(value: unknown, label: string): string {
  if (value === undefined || value === null || value === "") return randomUUID();
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException(`${label} no es válido.`);
  }
  return value;
}

function normalizeSpacePayload(value: unknown, subtype: string): SpaceCardPayload {
  const source = object(value);
  if (!source) throw new BadRequestException("La ficha no tiene un formato válido.");
  const name = text(source.name, "El nombre", 100);
  if (!name) throw new BadRequestException("Escribe un nombre para la ficha.");
  const location = object(source.location) ?? {};
  const access = object(source.access) ?? {};
  const contact = object(source.contact) ?? {};
  const normalizeRows = <T>(input: unknown, label: string, convert: (item: Record<string, unknown>, index: number) => T, keep: (item: Record<string, unknown>) => boolean): T[] => {
    const entries = rows(input, label);
    return entries.filter((entry) => {
      const item = object(entry);
      return !item || keep(item);
    }).map((entry, index) => {
      const item = object(entry);
      if (!item) throw new BadRequestException(`${label}: la fila ${index + 1} no es válida.`);
      return convert(item, index);
    });
  };
  const zones = normalizeRows(source.zones, "Las zonas", (item, index) => ({
    id: spaceId(item.id, `El ID de la zona ${index + 1}`),
    name: text(item.name, `El nombre de la zona ${index + 1}`, 120),
    permission: text(item.permission, `El acceso permitido a la zona ${index + 1}`, 300),
    instructions: text(item.instructions, `Las instrucciones de la zona ${index + 1}`, 700),
    restrictions: text(item.restrictions, `Las restricciones de la zona ${index + 1}`, 500),
    supplies: text(item.supplies, `La ubicación de las cosas de la zona ${index + 1}`, 300)
  }), (item) => typeof item.name !== "string" || item.name.trim().length > 0);
  const plants = normalizeRows(source.plants, "Las plantas", (item, index) => {
    const care = normalizeRows(item.care, `Los cuidados de la planta ${index + 1}`, (row, careIndex) => {
      const duration = row.durationMinutes;
      if (duration !== undefined && duration !== null && duration !== "" &&
          (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1440)) {
        throw new BadRequestException(`La duración del cuidado ${careIndex + 1} debe estar entre 1 y 1440 minutos.`);
      }
      return {
        id: spaceId(row.id, `El ID del cuidado ${careIndex + 1}`),
        action: text(row.action, `La acción del cuidado ${careIndex + 1}`, 160),
        amount: quantity(row.amount, `La cantidad del cuidado ${careIndex + 1}`, 100000),
        unit: text(row.unit, `La unidad del cuidado ${careIndex + 1}`, 32),
        durationMinutes: typeof duration === "number" ? duration : null,
        day: text(row.day, `El día del cuidado ${careIndex + 1}`, 100),
        frequency: text(row.frequency, `La frecuencia del cuidado ${careIndex + 1}`, 160),
        time: text(row.time, `La franja del cuidado ${careIndex + 1}`, 100),
        notes: text(row.notes, `Las indicaciones del cuidado ${careIndex + 1}`, 500)
      };
    }, (row) => typeof row.action !== "string" || row.action.trim().length > 0);
    return {
      id: spaceId(item.id, `El ID de la planta ${index + 1}`),
      name: text(item.name, `El nombre de la planta ${index + 1}`, 120),
      species: text(item.species, `La especie de la planta ${index + 1}`, 160),
      location: text(item.location, `La ubicación de la planta ${index + 1}`, 240),
      light: text(item.light, `La luz de la planta ${index + 1}`, 240),
      precautions: text(item.precautions, `Las precauciones de la planta ${index + 1}`, 500),
      supplies: text(item.supplies, `Los útiles de la planta ${index + 1}`, 240),
      care
    };
  }, (item) => typeof item.name !== "string" || item.name.trim().length > 0);
  const equipment = normalizeRows(source.equipment, "Los equipos", (item, index) => ({
    id: spaceId(item.id, `El ID del equipo ${index + 1}`),
    name: text(item.name, `El nombre del equipo ${index + 1}`, 160),
    location: text(item.location, `La ubicación del equipo ${index + 1}`, 240),
    instructions: text(item.instructions, `Las instrucciones del equipo ${index + 1}`, 700),
    precautions: text(item.precautions, `Las precauciones del equipo ${index + 1}`, 500)
  }), (item) => typeof item.name !== "string" || item.name.trim().length > 0);
  const incidents = normalizeRows(source.incident, "Las incidencias", (item, index) => ({
    id: spaceId(item.id, `El ID de la incidencia ${index + 1}`),
    situation: text(item.situation, `La situación ${index + 1}`, 300),
    action: text(item.action, `Qué hacer ante la situación ${index + 1}`, 700)
  }), (item) => typeof item.situation !== "string" || item.situation.trim().length > 0);
  const linkedCards = subtype === "home" ? rows(source.linkedCards, "Las fichas vinculadas").map((entry, index) => {
    if (typeof entry !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entry)) {
      throw new BadRequestException(`La ficha vinculada ${index + 1} no es válida.`);
    }
    return entry;
  }) : [];
  if (new Set(linkedCards).size !== linkedCards.length) throw new BadRequestException("No repitas una ficha vinculada.");
  return {
    name,
    location: { address: text(location.address, "La dirección", 300), arrival: text(location.arrival, "Las indicaciones de llegada", 700) },
    access: {
      entryInstructions: text(access.entryInstructions, "Las instrucciones de entrada", 500),
      code: text(access.code, "El código de entrada", 120),
      alarmCode: text(access.alarmCode, "El código de alarma", 120),
      keyLocation: text(access.keyLocation, "La ubicación de las llaves", 160)
    },
    plants: subtype === "plant" ? plants : [],
    zones: subtype === "home" || subtype === "business" ? zones : [],
    instructions: text(source.instructions, "Las instrucciones generales", 1000),
    opening: text(source.opening, "Las instrucciones de apertura", 1000),
    closing: text(source.closing, "Las instrucciones de cierre", 1000),
    equipment: subtype === "business" ? equipment : [],
    incident: subtype === "home" || subtype === "business" ? incidents : [],
    contact: { name: text(contact.name, "El contacto de referencia", 120), phone: text(contact.phone, "El teléfono de referencia", 40), notes: text(contact.notes, "Las notas de contacto", 500) },
    linkedCards
  };
}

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
  if (["adult", "older_adult", "child"].includes(subtype)) return "person";
  if (["plant", "home", "business"].includes(subtype)) return "space";
  if (["vehicle", "object", "custom"].includes(subtype)) return "item";
  return "pet";
}

function normalizeCardPayload(value: unknown, subtype: string): CardPayload {
  const category = cardCategory(subtype);
  return category === "person" ? normalizePersonPayload(value, subtype) : category === "space" ? normalizeSpacePayload(value, subtype) : category === "item" ? normalizeItemPayload(value, subtype === "custom" ? "other" : subtype) : normalizePayload(value);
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

  async list(token: string | null, includeArchived = false) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query<{
      id: string; category: CardCategory; subtype: string; payload_ciphertext: string; revision: number; updated_at: Date; owner_id: string; permission: string | null; archived_at: Date | null;
    }>(
      `SELECT c.id, c.category, c.subtype, c.payload_ciphertext, c.revision, c.updated_at, c.owner_id, cc.permission, c.archived_at
       FROM cards c
       LEFT JOIN card_collaborators cc ON cc.card_id = c.id AND cc.account_id = $1
       WHERE (c.archived_at IS NULL AND (c.owner_id = $1 OR cc.account_id = $1))
          OR ($2 AND c.owner_id = $1 AND c.archived_at IS NOT NULL)
       ORDER BY c.updated_at DESC, c.id`,
      [account.id, includeArchived]
    );
    return result.rows.map((row) => ({
      id: row.id,
      category: row.category,
      subtype: row.subtype,
      name: fromCiphertext(this.encryption, row.id, row.payload_ciphertext, row.subtype).name,
      revision: row.revision,
      updatedAt: row.updated_at,
      permission: row.owner_id === account.id ? "owner" : row.permission,
      archivedAt: row.archived_at
    }));
  }

  async archive(token: string | null, id: string) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query(
      `UPDATE cards SET archived_at = clock_timestamp(), updated_at = clock_timestamp()
       WHERE id = $1 AND owner_id = $2 AND archived_at IS NULL RETURNING id`, [id, account.id]
    );
    if (!result.rowCount) {
      const existing = await this.database.pool.query("SELECT 1 FROM cards WHERE id = $1 AND owner_id = $2 AND archived_at IS NOT NULL", [id, account.id]);
      if (!existing.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
    }
    return { id, archived: true };
  }

  async restore(token: string | null, id: string) {
    const account = await this.requireAccount(token);
    const result = await this.database.pool.query(
      `UPDATE cards SET archived_at = NULL, updated_at = clock_timestamp()
       WHERE id = $1 AND owner_id = $2 AND archived_at IS NOT NULL RETURNING id`, [id, account.id]
    );
    if (!result.rowCount) {
      const existing = await this.database.pool.query("SELECT 1 FROM cards WHERE id = $1 AND owner_id = $2 AND archived_at IS NULL", [id, account.id]);
      if (!existing.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
    }
    return { id, archived: false };
  }

  async deletionImpact(token: string | null, id: string) {
    const account = await this.requireAccount(token);
    const card = await this.database.pool.query<{ revision: number }>("SELECT revision FROM cards WHERE id = $1 AND owner_id = $2", [id, account.id]);
    if (!card.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
    const impact = await this.measureDeletionImpact(id);
    const data = { id, revision: card.rows[0].revision, ...impact };
    return { ...data, impactToken: this.encryption.keyedDigest(JSON.stringify(data), "card-deletion-impact") };
  }

  async delete(token: string | null, id: string, input: { revision?: unknown; impactToken?: unknown }) {
    const account = await this.requireAccount(token);
    if (!Number.isSafeInteger(input.revision) || typeof input.impactToken !== "string") {
      throw new BadRequestException("Revisa primero el impacto antes de eliminar la ficha.");
    }
    const client = await this.database.pool.connect();
    let photoIds: string[] = [];
    try {
      await client.query("BEGIN");
      const locked = await client.query<{ revision: number; subtype: string; payload_ciphertext: string }>(
        "SELECT revision, subtype, payload_ciphertext FROM cards WHERE id = $1 AND owner_id = $2 FOR UPDATE", [id, account.id]
      );
      if (!locked.rowCount) throw new NotFoundException("No se ha encontrado esta ficha.");
      if (locked.rows[0].revision !== input.revision) {
        throw new ConflictException({ code: "CARD_DELETE_PREVIEW_STALE", message: "La ficha cambió. Revisa de nuevo el impacto antes de eliminarla." });
      }
      const impact = await this.measureDeletionImpact(id, client);
      const impactData = { id, revision: locked.rows[0].revision, ...impact };
      const expectedToken = this.encryption.keyedDigest(JSON.stringify(impactData), "card-deletion-impact");
      if (expectedToken !== input.impactToken) {
        throw new ConflictException({ code: "CARD_DELETE_PREVIEW_STALE", message: "Los relevos afectados cambiaron. Revisa de nuevo el impacto antes de eliminarla." });
      }

      const linked = await client.query<{ id: string; subtype: string; payload_ciphertext: string }>(
        "SELECT id, subtype, payload_ciphertext FROM cards WHERE owner_id = $1 AND subtype = 'home' AND id <> $2 FOR UPDATE", [account.id, id]
      );
      for (const home of linked.rows) {
        const payload = JSON.parse(this.encryption.decrypt(home.payload_ciphertext, `cards:${home.id}:payload`)) as Record<string, unknown>;
        if (Array.isArray(payload.linkedCards) && payload.linkedCards.includes(id)) {
          payload.linkedCards = payload.linkedCards.filter((linkedId) => linkedId !== id);
          await client.query("UPDATE cards SET payload_ciphertext = $1, revision = revision + 1, updated_at = clock_timestamp() WHERE id = $2",
            [this.encryption.encrypt(JSON.stringify(payload), `cards:${home.id}:payload`), home.id]);
        }
      }

      const invitations = await client.query<{ id: string; version: number; revoked_at: Date | null }>(
        `SELECT i.id, i.version, i.revoked_at
         FROM handoff_cards hc JOIN invitations i ON i.handoff_id = hc.handoff_id
         WHERE hc.card_id = $1 ORDER BY i.id FOR UPDATE OF i`, [id]
      );
      await client.query("DELETE FROM handoff_previews p USING handoff_cards hc WHERE p.handoff_id = hc.handoff_id AND hc.card_id = $1", [id]);
      await client.query(
        `UPDATE handoffs SET revision = revision + 1, updated_at = clock_timestamp()
         WHERE status = 'draft' AND id IN (SELECT handoff_id FROM handoff_cards WHERE card_id = $1)`, [id]
      );
      for (const invitation of invitations.rows) {
        const versions = await client.query<{ version: number; snapshot_ciphertext: string }>(
          "SELECT version, snapshot_ciphertext FROM invitation_versions WHERE invitation_id = $1 ORDER BY version FOR UPDATE", [invitation.id]
        );
        let currentHasCards = false;
        for (const version of versions.rows) {
          const context = `invitations:${invitation.id}:versions:${version.version}:snapshot`;
          const snapshot = JSON.parse(this.encryption.decrypt(version.snapshot_ciphertext, context)) as { cards?: Array<Record<string, unknown>> };
          const cards = Array.isArray(snapshot.cards) ? snapshot.cards.filter((item) => item.id !== id) : [];
          if (version.version === invitation.version) currentHasCards = cards.length > 0;
          if (cards.length === 0) {
            await client.query("DELETE FROM invitation_versions WHERE invitation_id = $1 AND version = $2", [invitation.id, version.version]);
          } else {
            await client.query("UPDATE invitation_versions SET snapshot_ciphertext = $1 WHERE invitation_id = $2 AND version = $3",
              [this.encryption.encrypt(JSON.stringify({ ...snapshot, cards }), context), invitation.id, version.version]);
          }
        }
        await client.query("DELETE FROM invitation_version_changes WHERE invitation_id = $1", [invitation.id]);
        if (!currentHasCards && !invitation.revoked_at) {
          await client.query("UPDATE invitations SET revoked_at = clock_timestamp() WHERE id = $1", [invitation.id]);
          await client.query("UPDATE invitation_sessions SET revoked_at = clock_timestamp() WHERE invitation_id = $1 AND revoked_at IS NULL", [invitation.id]);
          await client.query("UPDATE invitation_challenges SET used_at = clock_timestamp() WHERE invitation_id = $1 AND used_at IS NULL", [invitation.id]);
          await client.query("DELETE FROM invitation_versions WHERE invitation_id = $1", [invitation.id]);
        }
      }
      const photos = await client.query<{ id: string }>("SELECT id FROM photos WHERE card_id = $1", [id]);
      photoIds = photos.rows.map((photo) => photo.id);
      await client.query("DELETE FROM cards WHERE id = $1 AND owner_id = $2", [id, account.id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException("No se ha podido eliminar la ficha.");
    } finally {
      client.release();
    }
    await this.photos.removeStoredFiles(photoIds);
    return { id, deleted: true, removedPhotos: photoIds.length };
  }

  private async measureDeletionImpact(id: string, client: import("pg").Pool | import("pg").PoolClient = this.database.pool): Promise<{ handoffs: number; activeInvitations: number; hasPhoto: boolean }> {
    const result = await client.query<{ handoffs: number; activeInvitations: number; hasPhoto: boolean }>(
      `SELECT count(DISTINCT h.id)::int AS handoffs,
         count(DISTINCT i.id) FILTER (WHERE i.revoked_at IS NULL AND h.status = 'published' AND h.ends_at > clock_timestamp()
           AND EXISTS (SELECT 1 FROM handoff_recipient_selections s JOIN handoff_recipients r ON r.id = s.recipient_id
             WHERE r.handoff_id = h.id AND s.recipient_id = i.recipient_id AND s.card_id = $1))::int AS "activeInvitations",
         EXISTS (SELECT 1 FROM card_photos cp WHERE cp.card_id = $1) AS "hasPhoto"
       FROM handoff_cards hc JOIN handoffs h ON h.id = hc.handoff_id
       LEFT JOIN invitations i ON i.handoff_id = h.id
       WHERE hc.card_id = $1`, [id]
    );
    return result.rows[0];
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
    const supportedSubtypes = new Set(["dog", "cat", "other", "adult", "older_adult", "child", "plant", "home", "business", "vehicle", "object", "custom"]);
    if (typeof input.subtype !== "string" || !supportedSubtypes.has(input.subtype)) {
      throw new BadRequestException("Elige un tipo de ficha válido.");
    }
    const category = cardCategory(input.subtype);
    if (input.category !== undefined && input.category !== category) {
      throw new BadRequestException("La categoría y la plantilla de la ficha no coinciden.");
    }
    const payload = normalizeCardPayload(input.payload, input.subtype);
    await this.assertLinkedCards(account.id, payload, input.subtype);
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
    await this.assertLinkedCards(access.owner_id, payload, access.subtype);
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

  private async assertLinkedCards(ownerId: string, payload: CardPayload, subtype: string): Promise<void> {
    if (subtype !== "home") return;
    const linkedCards = (payload as SpaceCardPayload).linkedCards;
    if (!linkedCards.length) return;
    const linked = await this.database.pool.query<{ id: string; subtype: string }>(
      "SELECT id, subtype FROM cards WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND archived_at IS NULL",
      [linkedCards, ownerId]
    );
    if (linked.rowCount !== linkedCards.length || linked.rows.some((card) => !["plant", "dog", "cat", "other"].includes(card.subtype))) {
      throw new BadRequestException("Vincula solo fichas propias y activas de plantas o mascotas.");
    }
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
    const atIndex = email.indexOf("@");
    const domainDotIndex = email.lastIndexOf(".");
    if (
      email.length > 254
      || /\s/.test(email)
      || atIndex <= 0
      || atIndex !== email.lastIndexOf("@")
      || domainDotIndex <= atIndex + 1
      || domainDotIndex === email.length - 1
    ) {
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
