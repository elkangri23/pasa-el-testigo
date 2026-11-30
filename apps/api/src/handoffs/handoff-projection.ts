import { BadRequestException } from "@nestjs/common";

export type PetFieldDefinition = { path: string; label: string; protectedUntilStart: boolean };

export const importantFieldPaths = new Set([
  "profile.health",
  "profile.emergency",
  "care.allergies",
  "care.instructions",
  "care.medications",
  "care.emergency",
  "profile.contact",
  "access.entryInstructions",
  "access.code",
  "access.alarmCode",
  "access.keyLocation"
]);

export function isImportantField(path: string, marked: string[] = []): boolean {
  return importantFieldPaths.has(path) || path.startsWith("access.") || marked.includes(path);
}

const commonFields: PetFieldDefinition[] = [
  { path: "name", label: "Nombre", protectedUntilStart: false },
  { path: "photo", label: "Identificación · foto", protectedUntilStart: false }
];

const petFields: PetFieldDefinition[] = [
  { path: "species", label: "Identificación · especie", protectedUntilStart: false },
  { path: "breed", label: "Identificación · raza", protectedUntilStart: false },
  { path: "behavior.habits", label: "Comportamiento · hábitos", protectedUntilStart: false },
  { path: "behavior.avoid", label: "Comportamiento · situaciones que evitar", protectedUntilStart: false },
  { path: "behavior.response", label: "Comportamiento · cómo actuar", protectedUntilStart: false },
  { path: "things", label: "Sus cosas y dónde encontrarlas", protectedUntilStart: false },
  { path: "care.allergies", label: "Cuidados · alergias", protectedUntilStart: false },
  { path: "care.instructions", label: "Cuidados · indicaciones", protectedUntilStart: false },
  { path: "care.medications", label: "Cuidados · medicación indicada", protectedUntilStart: false },
  { path: "care.emergency", label: "Cuidados · qué hacer ante una urgencia", protectedUntilStart: false },
  { path: "feeding.food", label: "Alimentación · comida", protectedUntilStart: false },
  { path: "feeding.quantity", label: "Alimentación · cantidad", protectedUntilStart: false },
  { path: "feeding.unit", label: "Alimentación · unidad", protectedUntilStart: false },
  { path: "feeding.time", label: "Alimentación · hora", protectedUntilStart: false },
  { path: "feeding.preparation", label: "Alimentación · preparación", protectedUntilStart: false },
  { path: "feeding.storageLocation", label: "Alimentación · dónde se guarda", protectedUntilStart: false },
  { path: "walks.time", label: "Paseos · hora", protectedUntilStart: false },
  { path: "walks.durationMinutes", label: "Paseos · duración", protectedUntilStart: false },
  { path: "walks.notes", label: "Paseos · indicaciones", protectedUntilStart: false },
  { path: "leashLocation", label: "Dónde está la correa", protectedUntilStart: false },
  { path: "veterinarians.trusted.name", label: "Veterinario habitual · nombre", protectedUntilStart: false },
  { path: "veterinarians.trusted.phone", label: "Veterinario habitual · teléfono", protectedUntilStart: false },
  { path: "veterinarians.trusted.address", label: "Veterinario habitual · dirección", protectedUntilStart: false },
  { path: "veterinarians.trusted.hours", label: "Veterinario habitual · horario", protectedUntilStart: false },
  { path: "veterinarians.nearby.name", label: "Veterinario alternativo · nombre", protectedUntilStart: false },
  { path: "veterinarians.nearby.phone", label: "Veterinario alternativo · teléfono", protectedUntilStart: false },
  { path: "veterinarians.nearby.address", label: "Veterinario alternativo · dirección", protectedUntilStart: false },
  { path: "veterinarians.nearby.hours", label: "Veterinario alternativo · horario", protectedUntilStart: false },
  { path: "access.entryInstructions", label: "Acceso · instrucciones de entrada", protectedUntilStart: false },
  { path: "access.code", label: "Acceso · código de entrada", protectedUntilStart: true },
  { path: "access.alarmCode", label: "Acceso · código de alarma", protectedUntilStart: true },
  { path: "access.keyLocation", label: "Acceso · dónde están las llaves", protectedUntilStart: true }
];

const personFields: PetFieldDefinition[] = [
  { path: "preferredName", label: "Nombre preferido", protectedUntilStart: false },
  { path: "profile.routines", label: "Día a día · rutinas y actividades", protectedUntilStart: false },
  { path: "profile.supports", label: "Apoyos · ayuda y ayudas técnicas", protectedUntilStart: false },
  { path: "profile.communication", label: "Comunicación · preferencias e indicaciones", protectedUntilStart: false },
  { path: "profile.health", label: "Salud · información seleccionada", protectedUntilStart: false },
  { path: "profile.contact", label: "Contacto de referencia", protectedUntilStart: false },
  { path: "profile.emergency", label: "Qué hacer ante una urgencia", protectedUntilStart: false },
  { path: "profile.functioning.mobility", label: "Movilidad · nivel, significado y nota", protectedUntilStart: false },
  { path: "profile.functioning.vision", label: "Visión · nivel, significado y nota", protectedUntilStart: false },
  { path: "profile.functioning.hearing", label: "Audición · nivel, significado y nota", protectedUntilStart: false }
];

const childFields: PetFieldDefinition[] = [
  { path: "profile.school", label: "Colegio y actividades", protectedUntilStart: false },
  { path: "profile.authorizedContacts", label: "Contactos autorizados", protectedUntilStart: false },
  { path: "exchange.belongings", label: "Intercambio · pertenencias", protectedUntilStart: false },
  { path: "exchange.note", label: "Intercambio · nota", protectedUntilStart: false }
];

const spaceCommonFields: PetFieldDefinition[] = [
  { path: "location.address", label: "Dirección", protectedUntilStart: false },
  { path: "location.arrival", label: "Indicaciones de llegada", protectedUntilStart: false },
  { path: "instructions", label: "Instrucciones generales", protectedUntilStart: false },
  { path: "incident", label: "Incidencias y qué hacer", protectedUntilStart: false },
  { path: "contact", label: "Contacto de referencia", protectedUntilStart: false }
];

const plantFields: PetFieldDefinition[] = [
  { path: "plants", label: "Plantas y cuidados", protectedUntilStart: false }
];

const homeFields: PetFieldDefinition[] = [
  ...spaceCommonFields
];

const businessFields: PetFieldDefinition[] = [
  ...spaceCommonFields,
  { path: "opening", label: "Instrucciones para abrir", protectedUntilStart: false },
  { path: "closing", label: "Instrucciones para cerrar", protectedUntilStart: false },
  { path: "equipment", label: "Equipos y precauciones", protectedUntilStart: false }
];

const vehicleFields: PetFieldDefinition[] = [
  { path: "vehicleType", label: "Tipo de vehículo", protectedUntilStart: false },
  { path: "make", label: "Marca", protectedUntilStart: false },
  { path: "model", label: "Modelo", protectedUntilStart: false },
  { path: "plate", label: "Matrícula", protectedUntilStart: false },
  { path: "occasion.mode", label: "Uso · conducción o custodia", protectedUntilStart: false },
  { path: "occasion.pickup", label: "Recogida", protectedUntilStart: false },
  { path: "occasion.return", label: "Devolución", protectedUntilStart: false },
  { path: "occasion.condition", label: "Estado y kilometraje", protectedUntilStart: false },
  { path: "occasion.accessories", label: "Accesorios entregados", protectedUntilStart: false },
  { path: "custody", label: "Indicaciones de custodia", protectedUntilStart: false },
  { path: "driving", label: "Indicaciones de conducción", protectedUntilStart: false },
  { path: "documents.registration", label: "Permiso de circulación", protectedUntilStart: false },
  { path: "documents.inspection", label: "Documentación de ITV", protectedUntilStart: false },
  { path: "documents.insurance", label: "Documentación del seguro", protectedUntilStart: false },
  { path: "assistance", label: "Asistencia", protectedUntilStart: false }
];

const objectFields: PetFieldDefinition[] = [
  { path: "components", label: "Componentes y accesorios", protectedUntilStart: false },
  { path: "use", label: "Uso y precauciones", protectedUntilStart: false },
  { path: "incident", label: "Incidencias y contacto", protectedUntilStart: false },
  { path: "occasion.delivery", label: "Condiciones de entrega", protectedUntilStart: false },
  { path: "occasion.return", label: "Condiciones de devolución", protectedUntilStart: false }
];

const customFields: PetFieldDefinition[] = [
  { path: "description", label: "Descripción", protectedUntilStart: false },
  { path: "instructions", label: "Instrucciones del encargo", protectedUntilStart: false },
  { path: "list", label: "Lista informativa", protectedUntilStart: false },
  { path: "day", label: "Día", protectedUntilStart: false },
  { path: "time", label: "Franja o pauta", protectedUntilStart: false },
  { path: "location", label: "Ubicación", protectedUntilStart: false },
  { path: "precautions", label: "Precauciones", protectedUntilStart: false },
  { path: "contacts", label: "Contactos", protectedUntilStart: false }
];

export const cardFields = [...commonFields, ...petFields, ...personFields, ...childFields, ...spaceCommonFields, ...plantFields, ...businessFields, ...vehicleFields, ...objectFields, ...customFields];
const fieldsByPath = new Map(cardFields.map((field) => [field.path, field]));
const petPathSet = new Set([...commonFields, ...petFields].map((field) => field.path));
const adultPathSet = new Set([...commonFields, ...personFields.filter((field) => !field.path.startsWith("profile.functioning."))].map((field) => field.path));
const olderAdultPathSet = new Set([...commonFields, ...personFields].map((field) => field.path));
const childPathSet = new Set([...commonFields, ...personFields.filter((field) => !field.path.startsWith("profile.functioning.")), ...childFields].map((field) => field.path));
const plantPathSet = new Set([...commonFields, ...plantFields].map((field) => field.path));
const accessFields = petFields.filter((field) => field.path.startsWith("access."));
const homePathSet = new Set([...commonFields, ...accessFields, ...homeFields].map((field) => field.path));
const businessPathSet = new Set([...commonFields, ...accessFields, ...businessFields].map((field) => field.path));
const vehiclePathSet = new Set([...commonFields, ...vehicleFields].map((field) => field.path));
const objectPathSet = new Set([...commonFields, ...objectFields].map((field) => field.path));
const customPathSet = new Set([...commonFields, ...customFields].map((field) => field.path));
const dynamicZonePattern = /^zones\.[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function hasValue(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.some(hasValue);
  if (object(value)) return Object.values(value as Record<string, unknown>).some(hasValue);
  return value !== undefined && value !== null;
}

function fieldValues(payload: unknown, path: string): unknown[] {
  const source = object(payload);
  if (!source) return [];
  const parts = path.split(".");
  if (parts.length === 2 && parts[0] === "zones" && dynamicZonePattern.test(path)) {
    const zones = Array.isArray(source.zones) ? source.zones as unknown[] : [];
    return zones.filter((zone) => object(zone)?.id === parts[1] && hasValue(zone));
  }
  if (parts.length > 1 && ["feeding", "walks", "plants", "equipment", "incident"].includes(parts[0])) {
    const rows = Array.isArray(source[parts[0]]) ? source[parts[0]] as unknown[] : [];
    return rows.map((row) => object(row)?.[parts[1]]).filter(hasValue);
  }
  let current: unknown = source;
  for (const part of parts) current = object(current)?.[part];
  return hasValue(current) ? [current] : [];
}

export function availableFields(payload: unknown, subtype: string): PetFieldDefinition[] {
  const source = object(payload);
  const permitted = subtype === "adult" ? adultPathSet : subtype === "older_adult" ? olderAdultPathSet : subtype === "child" ? childPathSet : subtype === "plant" ? plantPathSet : subtype === "home" ? homePathSet : subtype === "business" ? businessPathSet : subtype === "vehicle" ? vehiclePathSet : subtype === "object" ? objectPathSet : subtype === "custom" ? customPathSet : petPathSet;
  const fields = cardFields.filter((field) => permitted.has(field.path) && fieldValues(payload, field.path).length > 0);
  const occasion = object(source?.occasion);
  if (subtype === "vehicle") {
    if (occasion?.mode === "driving") return fields.filter((field) => field.path !== "custody");
    return fields.filter((field) => !field.path.startsWith("documents.") && field.path !== "driving");
  }
  if ((subtype === "home" || subtype === "business") && Array.isArray(source?.zones)) {
    for (const entry of source.zones) {
      const zone = object(entry);
      if (typeof zone?.id !== "string" || !hasValue(zone)) continue;
      fields.push({ path: `zones.${zone.id}`, label: `Zona · ${typeof zone.name === "string" ? zone.name : "sin nombre"}`, protectedUntilStart: false });
    }
  }
  return fields;
}

export function validateSelectedFields(value: unknown, subtype?: string): string[] {
  const permitted = subtype === "adult" ? adultPathSet : subtype === "older_adult" ? olderAdultPathSet : subtype === "child" ? childPathSet : subtype === "plant" ? plantPathSet : subtype === "home" ? homePathSet : subtype === "business" ? businessPathSet : subtype === "vehicle" ? vehiclePathSet : subtype === "object" ? objectPathSet : subtype === "custom" ? customPathSet : subtype ? petPathSet : new Set(fieldsByPath.keys());
  if (!Array.isArray(value) || value.length > permitted.size + 12) {
    throw new BadRequestException("La selección de campos no es válida.");
  }
  if (value.some((path) => typeof path !== "string" || (
    !permitted.has(path) && !((subtype === "home" || subtype === "business") && dynamicZonePattern.test(path))
  ))) {
    throw new BadRequestException("La selección contiene un campo no permitido.");
  }
  const selected = value as string[];
  if (new Set(selected).size !== selected.length) {
    throw new BadRequestException("No repitas un campo en la selección.");
  }
  return selected;
}

function assignPath(target: Record<string, unknown>, source: Record<string, unknown>, path: string) {
  const parts = path.split(".");
  if (parts.length === 2 && parts[0] === "zones" && dynamicZonePattern.test(path)) {
    const zones = Array.isArray(source.zones) ? source.zones as unknown[] : [];
    const zone = zones.find((entry) => object(entry)?.id === parts[1]);
    if (zone) {
      const existing = Array.isArray(target.zones) ? target.zones as unknown[] : [];
      target.zones = [...existing.filter((entry) => object(entry)?.id !== parts[1]), zone];
    }
    return;
  }
  if (parts.length > 1 && (parts[0] === "feeding" || parts[0] === "walks")) {
    const [section, field] = parts;
    const rows = Array.isArray(source[section]) ? source[section] as unknown[] : [];
    const targetRows = Array.isArray(target[section]) ? target[section] as Array<Record<string, unknown>> : [];
    target[section] = rows.map((row, index) => {
      const existing = targetRows[index] ?? {};
      const value = object(row)?.[field];
      return hasValue(value) ? { ...existing, [field]: value } : existing;
    });
    return;
  }
  const leaf = parts.pop() as string;
  let targetParent = target;
  let sourceParent: unknown = source;
  for (const part of parts) {
    sourceParent = object(sourceParent)?.[part];
    const child = object(targetParent[part]);
    if (!child) targetParent[part] = {};
    targetParent = targetParent[part] as Record<string, unknown>;
  }
  const value = object(sourceParent)?.[leaf];
  if (hasValue(value)) targetParent[leaf] = value;
}

export function projectPetCard(payload: unknown, selectedPaths: string[], startsAt: string, moment: "before" | "during") {
  const source = object(payload);
  if (!source) throw new BadRequestException("La ficha no se puede previsualizar.");
  const projected: Record<string, unknown> = {};
  const withheld: Array<{ path: string; label: string; availableAt: string }> = [];
  const included: string[] = [];
  for (const path of selectedPaths) {
    const definition = fieldsByPath.get(path) ?? (dynamicZonePattern.test(path)
      ? (() => {
          const zone = (Array.isArray(source.zones) ? source.zones : []).map(object).find((entry) => entry?.id === path.split(".")[1]);
          return zone ? { path, label: `Zona · ${typeof zone.name === "string" ? zone.name : "sin nombre"}`, protectedUntilStart: false } : undefined;
        })()
      : undefined);
    if (!definition || fieldValues(source, path).length === 0) continue;
    const occasion = object(source.occasion);
    if (source.subtype === "vehicle" && path.startsWith("documents.") && occasion?.mode !== "driving") continue;
    if (source.subtype === "vehicle" && path === "driving" && occasion?.mode !== "driving") continue;
    if (source.subtype === "vehicle" && path === "custody" && occasion?.mode === "driving") continue;
    if (moment === "before" && definition.protectedUntilStart) {
      withheld.push({ path, label: definition.label, availableAt: startsAt });
      continue;
    }
    assignPath(projected, source, path);
    included.push(path);
  }
  return { payload: projected, includedFields: included, withheld };
}

export function projectSnapshot(snapshot: {
  cards: Array<{ id: string; revision: number; payload: unknown; selectedFields: string[] }>;
  startsAt: string;
  note: string;
}, moment: "before" | "during") {
  return {
    moment: moment === "before" ? "before_start" : "during_handoff",
    startsAt: snapshot.startsAt,
    note: snapshot.note,
    cards: snapshot.cards.map((card) => ({
      id: card.id,
      revision: card.revision,
      ...projectPetCard(card.payload, card.selectedFields, snapshot.startsAt, moment)
    }))
  };
}
