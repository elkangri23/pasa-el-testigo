import { BadRequestException } from "@nestjs/common";

export type RecurrenceRule =
  | { frequency: "daily" }
  | { frequency: "selected_days"; weekdays: number[] }
  | { frequency: "weekly" }
  | { frequency: "biweekly" };

export function normalizeRecurrence(value: unknown): RecurrenceRule {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException("La pauta de repetición no es válida.");
  }
  const input = value as Record<string, unknown>;
  if (input.frequency === "daily" || input.frequency === "weekly" || input.frequency === "biweekly") {
    return { frequency: input.frequency };
  }
  if (input.frequency === "selected_days" && Array.isArray(input.weekdays)) {
    const weekdays = input.weekdays;
    if (weekdays.length < 1 || weekdays.length > 7 || weekdays.some((day) => !Number.isInteger(day) || Number(day) < 1 || Number(day) > 7) ||
      new Set(weekdays).size !== weekdays.length) {
      throw new BadRequestException("Elige entre uno y siete días de la semana, sin repetir.");
    }
    return { frequency: "selected_days", weekdays: weekdays as number[] };
  }
  throw new BadRequestException("Elige una pauta de repetición válida.");
}

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDate(value: string): Date {
  const match = datePattern.exec(value);
  if (!match) throw new BadRequestException("La fecha final de repetición debe tener formato AAAA-MM-DD.");
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new BadRequestException("La fecha final de repetición no es válida.");
  }
  return date;
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Expande fechas de calendario civil; no suma múltiplos de 24 horas a instantes UTC. */
export function expandRecurrence(startDate: string, untilDate: string, rule: RecurrenceRule): string[] {
  const start = parseDate(startDate);
  const until = parseDate(untilDate);
  if (until < start) throw new BadRequestException("La repetición debe terminar el día de inicio o después.");
  const maxUntil = new Date(start.getTime());
  maxUntil.setUTCFullYear(maxUntil.getUTCFullYear() + 2);
  if (until > maxUntil) throw new BadRequestException("La repetición no puede superar dos años.");

  const output: string[] = [];
  for (let cursor = new Date(start.getTime()); cursor <= until; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const daysSinceStart = Math.round((cursor.getTime() - start.getTime()) / 86_400_000);
    const weekday = cursor.getUTCDay() || 7;
    const include = rule.frequency === "daily" ||
      (rule.frequency === "selected_days" && rule.weekdays.includes(weekday)) ||
      (rule.frequency === "weekly" && daysSinceStart % 7 === 0) ||
      (rule.frequency === "biweekly" && daysSinceStart % 14 === 0);
    if (include) output.push(isoDate(cursor));
    if (output.length > 400) throw new BadRequestException("La repetición supera el límite de 400 ocurrencias.");
  }
  return output;
}
