import { BadRequestException } from "@nestjs/common";

export type PetFieldDefinition = { path: string; label: string; protectedUntilStart: boolean };

export const petFields: PetFieldDefinition[] = [
  { path: "name", label: "Nombre", protectedUntilStart: false },
  { path: "photo", label: "Identificación · foto", protectedUntilStart: false },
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

const fieldsByPath = new Map(petFields.map((field) => [field.path, field]));

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function hasValue(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  return value !== undefined && value !== null;
}

function fieldValues(payload: unknown, path: string): unknown[] {
  const source = object(payload);
  if (!source) return [];
  if (path.startsWith("feeding.") || path.startsWith("walks.")) {
    const [section, field] = path.split(".");
    const rows = Array.isArray(source[section]) ? source[section] as unknown[] : [];
    return rows.map((row) => object(row)?.[field]).filter(hasValue);
  }
  const parts = path.split(".");
  let current: unknown = source;
  for (const part of parts) current = object(current)?.[part];
  return hasValue(current) ? [current] : [];
}

export function availablePetFields(payload: unknown): PetFieldDefinition[] {
  return petFields.filter((field) => fieldValues(payload, field.path).length > 0);
}

export function validateSelectedFields(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > petFields.length) {
    throw new BadRequestException("La selección de campos no es válida.");
  }
  if (value.some((path) => typeof path !== "string" || !fieldsByPath.has(path))) {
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
  const leaf = parts.pop() as string;
  const section = parts[0];
  if (section === "feeding" || section === "walks") {
    const rows = Array.isArray(source[section]) ? source[section] as unknown[] : [];
    const targetRows = Array.isArray(target[section]) ? target[section] as Array<Record<string, unknown>> : [];
    target[section] = rows.map((row, index) => {
      const existing = targetRows[index] ?? {};
      const value = object(row)?.[leaf];
      return hasValue(value) ? { ...existing, [leaf]: value } : existing;
    });
    return;
  }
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
    const definition = fieldsByPath.get(path);
    if (!definition || fieldValues(source, path).length === 0) continue;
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
