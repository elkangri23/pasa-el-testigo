"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
const missingSelectionError = "Elige al menos un campo para cada destinatario.";
type Card = { id: string; category: "pet" | "person" | "space" | "item"; name: string; subtype: string };
type ExchangeRow = { item: string; status: "carry" | "return" | "stays" | "forgotten"; location: string };
type Exchange = Record<string, { note: string; belongings: ExchangeRow[] }>;
type VehicleOccasion = { kind: "vehicle"; mode: "" | "custody" | "driving"; pickup: { place: string; time: string; instructions: string }; return: { place: string; time: string; instructions: string }; condition: { note: string; mileage: string }; accessories: Array<{ name: string; location: string }> };
type ObjectOccasion = { kind: "object"; delivery: { place: string; time: string; condition: string }; return: { place: string; time: string; condition: string } };
type AssetDetails = Record<string, VehicleOccasion | ObjectOccasion>;
type Recipient = { id?: string; name: string; email: string };
type SelectionCard = { cardId: string; fields: string[]; importantFields: string[] };
type FieldOption = { path: string; label: string; protectedUntilStart: boolean };
type FieldCard = { id: string; subtype: string; fields: FieldOption[] };
type PreviewCard = { id: string; payload: Record<string, unknown>; withheld: Array<{ path: string; label: string; availableAt: string }> };
type PreviewProjection = { moment: "before_start" | "during_handoff"; startsAt: string; note: string; cards: PreviewCard[] };
type PreviewResult = { recipientId: string; generatedAt: string; baseCardRevisions: Record<string, number>; stale: boolean; before: PreviewProjection; during: PreviewProjection };
type PublicationResult = {
  handoffId: string; startsAt: string; endsAt: string; timeZone: string;
  published: boolean;
  invitations: Array<{
    id: string; recipientId: string; recipientName: string; recipientEmail: string; url: string | null;
    access: { status: "active" | "revoked" | "expired" };
    shared: Array<{ cardName: string; fields: string[] }>;
    delivery: { status: "queued" | "sending" | "sent" | "failed"; attempts: number; sentAt: string | null };
    receipt: { version: number; status: "pending" | "received"; receivedAt: string | null; previousVersion?: number | null; previousReceivedAt?: string | null; requiresReceipt?: boolean; history?: Array<{ version: number; receivedAt: string }> };
  }>;
};
type ChangeReview = {
  previewHash: string;
  invitations: Array<{ invitationId: string; recipientId: string; recipientName: string; previousVersion: number; requiresReceipt: boolean; changes: Array<{ label: string; important: boolean }> }>;
};
type RecurrenceRule = { frequency: "daily" | "weekly" | "biweekly" } | { frequency: "selected_days"; weekdays: number[] };
type RecurrenceConfig = { rule: RecurrenceRule; untilDate: string } | null;
type SeriesInfo = { seriesId: string; occurrences: Array<{ id: string; date: string; number: number; startsAt: string; endsAt: string; status: "draft" | "published" | "cancelled"; revision: number; timeZone: string }> };
type Draft = {
  id: string; startsAt: string; endsAt: string; timeZone: string; note: string;
  exchange: Exchange;
  assetDetails: AssetDetails;
  cardIds: string[]; recipients: Recipient[]; revision: number;
  selections: Array<{ recipientId: string; cards: SelectionCard[] }>;
  recurrence?: RecurrenceConfig; seriesId?: string | null; occurrenceDate?: string | null; occurrenceNumber?: number | null;
};

function SeriesOccurrenceList({ series }: { series: SeriesInfo }) {
  return <section className="editor-section">
    <h2>Ocurrencias independientes</h2>
    <p className="field-help">Cada fecha tiene su propio borrador, vista previa, enlace y vencimiento. Abre una ocurrencia para revisar o ajustar sus instrucciones sin cambiar las demás.</p>
    <ul className="card-list">{series.occurrences.map((occurrence) => <li key={occurrence.id}>
      <Link className="card-link" href={`/relevos/${occurrence.id}`}>
        <span className="card-icon" aria-hidden="true">{occurrence.status === "published" ? "✓" : "↗"}</span>
        <span><strong>Ocurrencia {occurrence.number} · {occurrence.status === "published" ? "Publicada" : "Borrador"}</strong><small>{displayTime(occurrence.startsAt, occurrence.timeZone)} · {occurrence.timeZone}</small></span>
        <span className="card-arrow" aria-hidden="true">›</span>
      </Link>
    </li>)}</ul>
  </section>;
}

function defaultLocalDate(dayOffset: number, hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, 0, 0, 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function inputForZone(instant: string, timeZone: string): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone, calendar: "iso8601", numberingSystem: "latn", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
  }).formatToParts(new Date(instant)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function weekdayForLocal(value: string): number {
  const day = new Date(`${value.slice(0, 10)}T12:00:00`).getDay();
  return day === 0 ? 7 : day;
}

function messageFrom(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(" ");
  }
  return fallback;
}

function previewValue(payload: Record<string, unknown>, path: string): string {
  const parts = path.split(".");
  if (path === "occasion.mode") return ({ driving: "Conducción", custody: "Custodia" } as Record<string, string>)[String((payload.occasion as Record<string, unknown> | undefined)?.mode ?? "")] ?? "";
  let value: unknown = payload;
  if (parts.length === 2 && parts[0] === "zones") {
    const zones = Array.isArray(payload.zones) ? payload.zones as Array<Record<string, unknown>> : [];
    return formatStructuredValue(zones.find((zone) => zone.id === parts[1]) ?? null);
  }
  if (parts[0] === "feeding" || parts[0] === "walks") {
    const [section, key] = parts;
    const rows = Array.isArray(payload[section]) ? payload[section] as Array<Record<string, unknown>> : [];
    const values = rows.map((row) => row[key]).filter((item) => item !== undefined && item !== null && item !== "");
    return values.map((item) => String(item)).join(" · ");
  }
  for (const part of parts) {
    if (!value || typeof value !== "object") return "";
    value = (value as Record<string, unknown>)[part];
  }
  return formatStructuredValue(value);
}

const structuredLabels: Record<string, string> = {
  activity: "Actividad", time: "Momento", description: "Indicaciones", need: "Ayuda necesaria",
  preferredHelp: "Cómo ayudar", technicalAid: "Ayuda técnica", location: "Dónde encontrarla",
  preferredMethod: "Forma preferida", instructions: "Indicaciones", allergies: "Alergias",
  medications: "Pautas", name: "Nombre", dose: "Cantidad indicada", when: "Cuándo",
  consult: "A quién consultar", relationship: "Relación", phone: "Teléfono", email: "Correo",
  notes: "Notas", situation: "Situación", action: "Qué hacer", level: "Nivel", meaning: "Significado",
  note: "Nota", purpose: "Motivo de contacto", handoffInstructions: "Entrega o recogida",
  status: "Situación", item: "Pertenencia", species: "Especie", care: "Cuidados",
  amount: "Cantidad", unit: "Unidad", durationMinutes: "Duración (minutos)", day: "Día o franja",
  frequency: "Frecuencia", light: "Luz o ubicación especial", precautions: "Precauciones",
  supplies: "Dónde encontrar útiles", permission: "Acceso permitido", restrictions: "Restricciones",
  address: "Dirección", arrival: "Indicaciones de llegada", vehicleType: "Tipo de vehículo", make: "Marca", model: "Modelo", plate: "Matrícula", mode: "Modo", pickup: "Recogida", return: "Devolución", condition: "Estado", mileage: "Kilometraje", accessories: "Accesorios", place: "Lugar", fuelOrCharge: "Combustible o carga", refueling: "Repostaje o recarga", registration: "Permiso de circulación", inspection: "Documentación de ITV", insurance: "Documentación del seguro", owner: "Persona propietaria", provider: "Seguro o asistencia", stayLocation: "Dónde debe permanecer", components: "Componentes", use: "Uso", list: "Lista", contacts: "Contactos"
};

function formatStructuredValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(formatStructuredValue).filter(Boolean).join("; ");
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const level = (value as Record<string, unknown>).level;
    const meaning = (value as Record<string, unknown>).meaning;
    const duplicateMeaning = level === "unknown" && meaning === "No lo sé / no evaluado" || level === "not_applicable" && meaning === "No aplica";
    return entries
    .map(([key, item]) => {
      if (key === "status" && typeof item === "string") item = ({ carry: "Va con el niño", return: "Debe volver", stays: "Se queda aquí", forgotten: "Se ha olvidado", present: "Está en el vehículo", absent: "No está a bordo", unknown: "No lo sé" } as Record<string, string>)[item] ?? item;
      if (key === "mode" && typeof item === "string") item = ({ driving: "Conducción", custody: "Custodia" } as Record<string, string>)[item] ?? item;
      if (key === "meaning" && duplicateMeaning) return "";
      if (key === "level" && item === "unknown") item = "No lo sé / no evaluado";
      if (key === "level" && item === "not_applicable") item = "No aplica";
      const formatted = formatStructuredValue(item);
      return formatted ? `${structuredLabels[key] ?? key}: ${formatted}` : "";
    }).filter(Boolean).join(" · ");
  }
  return "";
}

function displayTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(instant));
}

function criticalField(path: string): boolean {
  return path === "profile.health" || path === "profile.emergency" || path === "profile.contact" || path.startsWith("access.");
}

export default function HandoffWizard({ handoffId, initialStep = 1 }: { handoffId?: string; initialStep?: 1 | 2 | 3 }) {
  const router = useRouter();
  const [cards, setCards] = useState<Card[]>([]);
  const [id, setId] = useState(handoffId ?? "");
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [timeZone, setTimeZone] = useState("Europe/Madrid");
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<"none" | RecurrenceRule["frequency"]>("none");
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<number[]>([]);
  const [recurrenceUntil, setRecurrenceUntil] = useState("");
  const [note, setNote] = useState("");
  const [exchange, setExchange] = useState<Exchange>({});
  const [assetDetails, setAssetDetails] = useState<AssetDetails>({});
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousStepRef = useRef(step);
  const [fieldCards, setFieldCards] = useState<FieldCard[]>([]);
  const [selections, setSelections] = useState<Record<string, SelectionCard[]>>({});
  const [selectedRecipientId, setSelectedRecipientId] = useState("");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [publication, setPublication] = useState<PublicationResult | null>(null);
  const [changeReview, setChangeReview] = useState<ChangeReview | null>(null);
  const [changeReviewConfirmed, setChangeReviewConfirmed] = useState(false);
  const [seriesInfo, setSeriesInfo] = useState<SeriesInfo | null>(null);
  const [applyFutureConfirmed, setApplyFutureConfirmed] = useState(false);
  const [extensionEnd, setExtensionEnd] = useState("");
  const [replacementInvitationId, setReplacementInvitationId] = useState("");
  const [replacementName, setReplacementName] = useState("");
  const [replacementEmail, setReplacementEmail] = useState("");
  const [replacementReviewed, setReplacementReviewed] = useState(false);
  const [revokeInvitationId, setRevokeInvitationId] = useState("");
  const [previewMoment, setPreviewMoment] = useState<"before" | "during">("before");
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const idRef = useRef(handoffId ?? "");
  const revisionRef = useRef(0);
  const savedSnapshot = useRef("");
  const inFlight = useRef<Promise<boolean> | null>(null);
  const recurrence: RecurrenceConfig = recurrenceFrequency === "none" ? null : {
    rule: recurrenceFrequency === "selected_days" ? { frequency: recurrenceFrequency, weekdays: recurrenceWeekdays } : { frequency: recurrenceFrequency },
    untilDate: recurrenceUntil
  };
  const draftPayload = useRef({ cardIds: selectedCards, startLocal, endLocal, timeZone, note, recipients, exchange, assetDetails, recurrence });
  const saveLatest = useRef<() => Promise<boolean>>(async () => false);
  draftPayload.current = { cardIds: selectedCards, startLocal, endLocal, timeZone, note, recipients, exchange, assetDetails, recurrence };
  const currentOccurrenceNumber = seriesInfo?.occurrences.find((occurrence) => occurrence.id === id)?.number ?? 1;

  useEffect(() => {
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;
    stepHeadingRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (publication) setExtensionEnd(inputForZone(publication.endsAt, publication.timeZone));
  }, [publication?.endsAt, publication?.timeZone]);

  useEffect(() => {
    const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Madrid";
    setTimeZone(deviceZone);
    const defaultStart = defaultLocalDate(1, 16);
    setStartLocal(defaultStart);
    setEndLocal(defaultLocalDate(2, 11));
    setRecurrenceWeekdays([weekdayForLocal(defaultStart)]);
    setRecurrenceUntil(defaultLocalDate(31, 12).slice(0, 10));
    const load = async () => {
      try {
        const [cardResponse, draftResponse] = await Promise.all([
          fetch(`${apiBase}/cards`, { credentials: "include", cache: "no-store" }),
          handoffId ? fetch(`${apiBase}/handoffs/${encodeURIComponent(handoffId)}`, { credentials: "include", cache: "no-store" }) : Promise.resolve(null)
        ]);
        if (cardResponse.status === 401 || draftResponse?.status === 401) { window.location.replace("/acceso"); return; }
        if (!cardResponse.ok) throw new Error("No se han podido cargar tus fichas.");
        const available = await cardResponse.json() as Card[];
        setCards(available);
        if (draftResponse) {
          if (draftResponse.status === 404) {
            const publicationResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(handoffId ?? "")}/publication`, { credentials: "include", cache: "no-store" });
            if (!publicationResponse.ok) throw new Error("No se ha podido abrir este relevo.");
            setPublication(await publicationResponse.json() as PublicationResult);
            const seriesResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(handoffId ?? "")}/repetitions`, { credentials: "include", cache: "no-store" });
            if (seriesResponse.ok) {
              const series = await seriesResponse.json() as { seriesId: string | null; occurrences: SeriesInfo["occurrences"] };
              if (series.seriesId) setSeriesInfo({ seriesId: series.seriesId, occurrences: series.occurrences });
            }
            setId(handoffId ?? "");
            idRef.current = handoffId ?? "";
            setStep(3);
          } else {
            if (!draftResponse.ok) throw new Error("No se ha podido abrir este borrador.");
            const draft = await draftResponse.json() as Draft;
            setId(draft.id);
            idRef.current = draft.id;
            revisionRef.current = draft.revision;
            setSelectedCards(draft.cardIds);
            setTimeZone(draft.timeZone);
            setStartLocal(inputForZone(draft.startsAt, draft.timeZone));
            setEndLocal(inputForZone(draft.endsAt, draft.timeZone));
            const savedRecurrence = draft.recurrence ?? null;
            setRecurrenceFrequency(savedRecurrence?.rule.frequency ?? "none");
            setRecurrenceWeekdays(savedRecurrence?.rule.frequency === "selected_days" ? savedRecurrence.rule.weekdays : []);
            setRecurrenceUntil(savedRecurrence?.untilDate ?? defaultLocalDate(31, 12).slice(0, 10));
            setNote(draft.note);
            setExchange(draft.exchange ?? {});
            setAssetDetails(draft.assetDetails ?? {});
            setRecipients(draft.recipients);
            setSelectedRecipientId(draft.recipients[0]?.id ?? "");
            const selectedCardIds = new Set(draft.cardIds);
            setSelections(Object.fromEntries(draft.selections.map((selection) => [
              selection.recipientId,
              selection.cards.filter((card) => selectedCardIds.has(card.cardId))
            ])));
            savedSnapshot.current = JSON.stringify({
              cardIds: draft.cardIds,
              startLocal: inputForZone(draft.startsAt, draft.timeZone),
              endLocal: inputForZone(draft.endsAt, draft.timeZone),
              timeZone: draft.timeZone,
              note: draft.note,
              exchange: draft.exchange ?? {},
              assetDetails: draft.assetDetails ?? {},
              recipients: draft.recipients,
              recurrence: savedRecurrence
            });
            if (draft.seriesId) {
              const seriesResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(draft.id)}/repetitions`, { credentials: "include", cache: "no-store" });
              if (seriesResponse.ok) {
                const series = await seriesResponse.json() as { seriesId: string | null; occurrences: SeriesInfo["occurrences"] };
                if (series.seriesId) setSeriesInfo({ seriesId: series.seriesId, occurrences: series.occurrences });
              }
            }
          }
        }
      } catch (caught) {
        setError(userFacingError(caught, "No se han podido cargar los datos."));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [handoffId]);

  useEffect(() => {
    if (step !== 3 || !id || loading) return;
    let active = true;
    setFieldsLoading(true);
    fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/fields`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { window.location.replace("/acceso"); return []; }
        if (!response.ok) throw new Error("No se han podido cargar los campos para compartir.");
        return await response.json() as FieldCard[];
      })
      .then((result) => { if (active) setFieldCards(result); })
      .catch((caught) => { if (active) setError(userFacingError(caught, "No se han podido cargar los campos.")); })
      .finally(() => { if (active) setFieldsLoading(false); });
    return () => { active = false; };
  }, [step, id, loading]);

  useEffect(() => {
    if (step !== 3 || !id || !selectedRecipientId) return;
    let active = true;
    setPreview(null);
    fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/previews/${encodeURIComponent(selectedRecipientId)}`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { window.location.replace("/acceso"); return null; }
        if (response.status === 404) return null;
        if (!response.ok) throw new Error("No se ha podido cargar la vista previa guardada.");
        return await response.json() as PreviewResult;
      })
      .then((result) => { if (active) setPreview(result); })
      .catch((caught) => { if (active) setError(userFacingError(caught, "No se ha podido cargar la vista previa.")); });
    return () => { active = false; };
  }, [step, id, selectedRecipientId]);

  async function saveDraft(): Promise<boolean> {
    if (inFlight.current) {
      const previousResult = await inFlight.current;
      if (!previousResult) return false;
      if (JSON.stringify(draftPayload.current) !== savedSnapshot.current) return saveDraft();
      return true;
    }
    const current = draftPayload.current;
    const nonEmptyRecipients = current.recipients.filter((recipient) => recipient.name.trim() || recipient.email.trim());
    const data = { ...current, recipients: nonEmptyRecipients };
    const snapshot = JSON.stringify(data);
    if (snapshot === savedSnapshot.current) return true;
    setBusy(true);
    setError("");
    setMessage("");
    const task = (async () => {
      try {
        const currentId = idRef.current;
        const response = await fetch(currentId ? `${apiBase}/handoffs/${encodeURIComponent(currentId)}` : `${apiBase}/handoffs`, {
        method: currentId ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentId ? { ...data, revision: revisionRef.current } : data)
        });
        if (response.status === 401) { window.location.replace("/acceso"); return false; }
        const result = await response.json().catch(() => ({})) as Partial<Draft> & { message?: unknown };
        if (!response.ok) throw new Error(messageFrom(result, "No se ha podido guardar el borrador."));
        if (!result.id || !result.revision) throw new Error("La respuesta no confirmó el guardado.");
        idRef.current = result.id;
        revisionRef.current = result.revision;
        setId(result.id);
        if (Array.isArray(result.recipients)) setRecipients(result.recipients);
        savedSnapshot.current = snapshot;
        setMessage("Borrador guardado. Puedes volver y continuar más tarde.");
        if (!currentId) router.replace(`/relevos/${result.id}?paso=${step === 1 ? 1 : 2}`);
        return true;
      } catch (caught) {
        setError(userFacingError(caught, "No se ha podido guardar el borrador."));
        return false;
      } finally {
        setBusy(false);
      }
    })();
    inFlight.current = task;
    const succeeded = await task;
    inFlight.current = null;
    if (succeeded && JSON.stringify(draftPayload.current) !== savedSnapshot.current) return saveDraft();
    return succeeded;
  }

  saveLatest.current = saveDraft;

  useEffect(() => {
    if (loading || selectedCards.length === 0 || !startLocal || !endLocal) return;
    const hasIncompleteRecipient = recipients.some((recipient) =>
      Boolean(recipient.name.trim() || recipient.email.trim()) && !(recipient.name.trim() && recipient.email.trim())
    );
    if (hasIncompleteRecipient || JSON.stringify(draftPayload.current) === savedSnapshot.current) return;
    const timer = window.setTimeout(() => void saveLatest.current(), 700);
    return () => window.clearTimeout(timer);
  }, [loading, selectedCards, startLocal, endLocal, timeZone, note, recipients, exchange, assetDetails, recurrenceFrequency, recurrenceWeekdays, recurrenceUntil]);

  async function continueToRecipients(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const vehicleWithoutMode = cards.find((card) => {
      const details = assetDetails[card.id];
      return card.subtype === "vehicle" && selectedCards.includes(card.id) && (details?.kind !== "vehicle" || !details.mode);
    });
    if (vehicleWithoutMode) {
      setError(`Elige si la otra persona conducirá o custodiará ${vehicleWithoutMode.name}.`);
      return;
    }
    const succeeded = await saveDraft();
    if (succeeded) {
      setStep(2);
      if (id) router.replace(`/relevos/${id}?paso=2`);
    }
  }

  async function returnToPeriod() {
    const succeeded = await saveDraft();
    if (succeeded) {
      setStep(1);
      if (id) router.replace(`/relevos/${id}?paso=1`);
    }
  }

  async function continueToSelection() {
    if (!recipients.length || recipients.some((recipient) => !recipient.name.trim() || !recipient.email.trim())) {
      setError("Añade al menos una persona y completa su nombre y correo antes de elegir los campos.");
      return;
    }
    const succeeded = await saveDraft();
    if (!succeeded) return;
    const savedId = idRef.current;
    const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(savedId)}`, { credentials: "include", cache: "no-store" });
    if (response.status === 401) { window.location.replace("/acceso"); return; }
    if (!response.ok) {
      setError("No se han podido recuperar los destinatarios guardados.");
      return;
    }
    const saved = await response.json() as Draft;
    revisionRef.current = saved.revision;
    savedSnapshot.current = JSON.stringify({
      cardIds: saved.cardIds,
      startLocal: inputForZone(saved.startsAt, saved.timeZone),
      endLocal: inputForZone(saved.endsAt, saved.timeZone),
      timeZone: saved.timeZone,
      note: saved.note,
      exchange: saved.exchange ?? {},
      assetDetails: saved.assetDetails ?? {},
      recipients: saved.recipients,
      recurrence: saved.recurrence ?? null
    });
    setRecipients(saved.recipients);
    setAssetDetails(saved.assetDetails ?? {});
    setSelectedRecipientId(saved.recipients[0]?.id ?? "");
    const selectedCardIds = new Set(saved.cardIds);
    setSelections(Object.fromEntries(saved.selections.map((selection) => [
      selection.recipientId,
      selection.cards.filter((card) => selectedCardIds.has(card.cardId))
    ])));
    setStep(3);
    router.replace(`/relevos/${savedId}?paso=3`);
  }

  async function returnToRecipients() {
    const succeeded = await saveDraft();
    if (succeeded) {
      setStep(2);
      setPreview(null);
      if (id) router.replace(`/relevos/${id}?paso=2`);
    }
  }

  function toggleField(recipientId: string, cardId: string, field: string) {
    setPreview(null);
    const cardsForRecipient = [...(selections[recipientId] ?? [])];
    const index = cardsForRecipient.findIndex((entry) => entry.cardId === cardId);
    const selectedCard = index >= 0 ? cardsForRecipient[index] : { cardId, fields: [], importantFields: [] };
    const selected = [...selectedCard.fields];
    const fields = selected.includes(field) ? selected.filter((value) => value !== field) : [...selected, field];
    if (fields.length) {
      const importantFields = selectedCard.importantFields.filter((value) => fields.includes(value));
      if (index >= 0) cardsForRecipient[index] = { cardId, fields, importantFields };
      else cardsForRecipient.push({ cardId, fields, importantFields });
    } else if (index >= 0) cardsForRecipient.splice(index, 1);
    const nextSelections = { ...selections, [recipientId]: cardsForRecipient };
    setSelections(nextSelections);
    if (error === missingSelectionError && recipients.every((recipient) => (nextSelections[recipient.id ?? ""] ?? []).length > 0)) {
      setError("");
    }
  }

  function toggleImportantField(recipientId: string, cardId: string, field: string) {
    setPreview(null);
    setSelections((current) => ({
      ...current,
      [recipientId]: (current[recipientId] ?? []).map((card) => card.cardId !== cardId ? card : {
        ...card,
        importantFields: card.importantFields.includes(field)
          ? card.importantFields.filter((value) => value !== field)
          : [...card.importantFields, field]
      })
    }));
  }

  async function generatePreview() {
    if (!id || !selectedRecipientId) return;
    if (recipients.some((recipient) => !(selections[recipient.id ?? ""]?.length))) {
      setError(missingSelectionError);
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const selectionsBody = recipients.map((recipient) => ({
        recipientId: recipient.id,
        cards: selections[recipient.id ?? ""] ?? []
      }));
      const saveResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/selections`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: revisionRef.current, selections: selectionsBody })
      });
      if (saveResponse.status === 401) { window.location.replace("/acceso"); return; }
      const saved = await saveResponse.json().catch(() => ({})) as Partial<Draft> & { message?: unknown };
      if (!saveResponse.ok) throw new Error(messageFrom(saved, "No se ha podido guardar la selección."));
      if (typeof saved.revision !== "number") throw new Error("La selección no se ha confirmado.");
      revisionRef.current = saved.revision;
      const previewResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/preview`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: revisionRef.current, recipientId: selectedRecipientId })
      });
      if (previewResponse.status === 401) { window.location.replace("/acceso"); return; }
      const result = await previewResponse.json().catch(() => ({})) as PreviewResult & { message?: unknown };
      if (!previewResponse.ok) throw new Error(messageFrom(result, "No se ha podido generar la vista previa."));
      setPreview(result);
      setPreviewMoment("before");
      setMessage("Vista previa generada con los campos seleccionados.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido generar la vista previa."));
    } finally {
      setBusy(false);
    }
  }

  async function publishHandoff() {
    if (!idRef.current) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let idempotencyKey = "";
      const storageKey = `relevame:publish:${idRef.current}`;
      try {
        idempotencyKey = window.sessionStorage.getItem(storageKey) ?? "";
        if (!idempotencyKey) {
          idempotencyKey = window.crypto.randomUUID();
          window.sessionStorage.setItem(storageKey, idempotencyKey);
        }
      } catch {
        idempotencyKey = window.crypto.randomUUID();
      }
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(idRef.current)}/publish`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ revision: revisionRef.current })
      });
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      const result = await response.json().catch(() => ({})) as PublicationResult & { message?: unknown };
      if (!response.ok) throw new Error(messageFrom(result, "No se ha podido publicar el relevo."));
      setPublication(result);
      const seriesResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(idRef.current)}/repetitions`, { credentials: "include", cache: "no-store" });
      if (seriesResponse.ok) {
        const series = await seriesResponse.json() as { seriesId: string | null; occurrences: SeriesInfo["occurrences"] };
        if (series.seriesId) setSeriesInfo({ seriesId: series.seriesId, occurrences: series.occurrences });
      }
      setMessage("El relevo está publicado. Puedes copiar o compartir cada enlace individual.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido publicar el relevo."));
    } finally {
      setBusy(false);
    }
  }

  async function prepareSeries() {
    if (!idRef.current || busy || recurrenceFrequency === "none") return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveDraft();
      if (!saved) return;
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(idRef.current)}/repetitions`, {
        method: "POST", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({})
      });
      const result = await response.json().catch(() => ({})) as SeriesInfo & { message?: unknown };
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "No se han podido preparar las ocurrencias."));
      setSeriesInfo(result);
      setMessage(`Se han preparado ${result.occurrences.length} borradores independientes. Cada uno conserva su periodo y vista previa.`);
    } catch (caught) {
      setError(userFacingError(caught, "No se han podido preparar las ocurrencias."));
    } finally {
      setBusy(false);
    }
  }

  async function applyChangesToFuture() {
    if (!idRef.current || busy || !applyFutureConfirmed) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveDraft();
      if (!saved) return;
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(idRef.current)}/repetitions/apply-future`, {
        method: "POST", credentials: "include", cache: "no-store"
      });
      const result = await response.json().catch(() => ({})) as { updated?: number; seriesId?: string; occurrences?: SeriesInfo["occurrences"] } & { message?: unknown };
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "No se han podido aplicar los cambios futuros."));
      if (result.seriesId && result.occurrences) setSeriesInfo({ seriesId: result.seriesId, occurrences: result.occurrences });
      setApplyFutureConfirmed(false);
      setMessage(`Cambios aplicados a ${result.updated ?? 0} ocurrencias futuras. Las anteriores conservan sus instrucciones.`);
    } catch (caught) {
      setError(userFacingError(caught, "No se han podido aplicar los cambios futuros."));
    } finally {
      setBusy(false);
    }
  }

  async function copyInvitation(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Enlace copiado.");
    } catch {
      setError("No se pudo copiar el enlace. Selecciónalo y cópialo manualmente.");
    }
  }

  function beginReplacement(invitation: PublicationResult["invitations"][number]) {
    setReplacementInvitationId(invitation.id);
    setReplacementName(invitation.recipientName);
    setReplacementEmail(invitation.recipientEmail);
    setReplacementReviewed(false);
    setRevokeInvitationId("");
    setError("");
    setMessage("");
  }

  async function replacePublishedRecipient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !replacementInvitationId || !replacementReviewed || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/invitations/${encodeURIComponent(replacementInvitationId)}/replace`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: { name: replacementName, email: replacementEmail } })
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "No se ha podido cambiar el destinatario."));
      const updatedPublication = result as PublicationResult;
      const previousVersion = publication?.invitations.find((item) => item.id === replacementInvitationId)?.receipt.version;
      const updatedVersion = updatedPublication.invitations.find((item) => item.id === replacementInvitationId)?.receipt.version;
      setPublication(updatedPublication);
      setReplacementInvitationId("");
      setMessage(updatedVersion !== undefined && previousVersion !== updatedVersion
        ? "Destinatario actualizado. El enlace anterior y sus sesiones ya no sirven."
        : "Datos del destinatario actualizados.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido cambiar el destinatario."));
    } finally {
      setBusy(false);
    }
  }

  async function revokePublishedInvitation(invitationId: string) {
    if (!id || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/invitations/${encodeURIComponent(invitationId)}/revoke`, {
        method: "POST", credentials: "include", cache: "no-store"
      });
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error("No se ha podido retirar esta invitación.");
      const publicationResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/publication`, {
        credentials: "include", cache: "no-store"
      });
      if (!publicationResponse.ok) throw new Error("Se retiró el acceso, pero no se pudo actualizar la pantalla.");
      setPublication(await publicationResponse.json() as PublicationResult);
      setRevokeInvitationId("");
      setReplacementInvitationId("");
      setMessage("Acceso retirado. Las demás invitaciones siguen igual.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido retirar esta invitación."));
    } finally {
      setBusy(false);
    }
  }

  async function shareInvitation(url: string, recipientName: string) {
    if (!navigator.share) return;
    try {
      await navigator.share({ title: "Invitación de cuidado", text: `Invitación para ${recipientName}`, url });
    } catch (caught) {
      if (caught instanceof Error && caught.name !== "AbortError") setError("No se pudo abrir el menú para compartir.");
    }
  }

  async function refreshPublication() {
    if (!id || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/publication`, {
        credentials: "include", cache: "no-store"
      });
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error("No se ha podido actualizar el estado de las recepciones.");
      setPublication(await response.json() as PublicationResult);
      setMessage("Estado de recepción actualizado.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido actualizar el estado."));
    } finally {
      setBusy(false);
    }
  }

  async function reviewPublishedChanges() {
    if (!id || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    setChangeReview(null);
    setChangeReviewConfirmed(false);
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/changes/preview`, {
        method: "POST", credentials: "include", cache: "no-store"
      });
      const result = await response.json().catch(() => ({})) as ChangeReview & { message?: unknown };
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "No se han podido comparar los cambios."));
      setChangeReview(result);
      setMessage(result.invitations.length ? "Revisa qué personas recibirán una nueva versión." : "No hay cambios en los campos compartidos.");
    } catch (caught) {
      setError(userFacingError(caught, "No se han podido comparar los cambios."));
    } finally {
      setBusy(false);
    }
  }

  async function publishReviewedChanges() {
    if (!id || !changeReview || !changeReviewConfirmed || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/changes/publish`, {
        method: "POST", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previewHash: changeReview.previewHash })
      });
      const result = await response.json().catch(() => ({})) as PublicationResult & { message?: unknown; code?: unknown };
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (response.status === 409 && result.code === "CHANGE_PREVIEW_STALE") {
        setChangeReview(null);
        setChangeReviewConfirmed(false);
        throw new Error("Una ficha cambió mientras revisabas. Vuelve a comparar antes de publicar.");
      }
      if (!response.ok) throw new Error(messageFrom(result, "No se han podido publicar los cambios."));
      setPublication(result);
      setChangeReview(null);
      setChangeReviewConfirmed(false);
      setMessage("Nueva versión publicada. Solo las personas afectadas han recibido el aviso.");
    } catch (caught) {
      setError(userFacingError(caught, "No se han podido publicar los cambios."));
    } finally {
      setBusy(false);
    }
  }

  async function retryPendingNotifications() {
    if (!id || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/notifications/retry`, {
        method: "POST", credentials: "include", cache: "no-store"
      });
      const result = await response.json().catch(() => ({})) as PublicationResult & { message?: unknown };
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "No se han podido reintentar los avisos pendientes."));
      setPublication(result);
      setMessage("Se ha procesado el reintento de los avisos pendientes.");
    } catch (caught) {
      setError(userFacingError(caught, "No se han podido reintentar los avisos pendientes."));
    } finally {
      setBusy(false);
    }
  }

  async function extendPublishedHandoff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !extensionEnd || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/extend`, {
        method: "POST", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endLocal: extensionEnd })
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) { window.location.replace("/acceso"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "No se ha podido ampliar el relevo."));
      const current = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/publication`, {
        credentials: "include", cache: "no-store"
      });
      if (!current.ok) throw new Error("El plazo se amplió, pero no se pudo actualizar el resumen.");
      setPublication(await current.json() as PublicationResult);
      const seriesResponse = await fetch(`${apiBase}/handoffs/${encodeURIComponent(id)}/repetitions`, { credentials: "include", cache: "no-store" });
      if (seriesResponse.ok) {
        const series = await seriesResponse.json() as { seriesId: string | null; occurrences: SeriesInfo["occurrences"] };
        if (series.seriesId) setSeriesInfo({ seriesId: series.seriesId, occurrences: series.occurrences });
      }
      setMessage("Nuevo fin guardado. El acceso se mantendrá hasta ese momento.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido ampliar el relevo."));
    } finally {
      setBusy(false);
    }
  }

  function toggleCard(cardId: string) {
    const removing = selectedCards.includes(cardId);
    setSelectedCards((current) => removing ? current.filter((id) => id !== cardId) : [...current, cardId]);
    if (removing) {
      setSelections((current) => Object.fromEntries(Object.entries(current).map(([recipientId, selected]) => [
        recipientId,
        selected.filter((selection) => selection.cardId !== cardId)
      ])));
      setPreview(null);
      setExchange((current) => { const next = { ...current }; delete next[cardId]; return next; });
      setAssetDetails((current) => { const next = { ...current }; delete next[cardId]; return next; });
    } else {
      const card = cards.find((entry) => entry.id === cardId);
      if (card?.subtype === "vehicle") setAssetDetails((current) => ({ ...current, [cardId]: current[cardId] ?? { kind: "vehicle", mode: "", pickup: { place: "", time: "", instructions: "" }, return: { place: "", time: "", instructions: "" }, condition: { note: "", mileage: "" }, accessories: [] } }));
      if (card?.subtype === "object") setAssetDetails((current) => ({ ...current, [cardId]: current[cardId] ?? { kind: "object", delivery: { place: "", time: "", condition: "" }, return: { place: "", time: "", condition: "" } } }));
    }
  }

  return (
    <main className="workspace-page" id="workspace-main" tabIndex={-1}>
      <header className="workspace-header">
        <Link className="back-link" href={id ? "/relevos" : "/fichas"}>← {id ? "Mis borradores" : "Mis fichas"}</Link>
        <p className="eyebrow">Relevo puntual · Paso {step} de 3</p>
        <h1 ref={stepHeadingRef} tabIndex={-1}>{step === 1 ? "¿Qué hay que cuidar y cuándo?" : step === 2 ? "¿Quién recibirá el relevo?" : "¿Qué verá cada persona?"}</h1>
        <p className="description">{step === 1 ? "Elige fichas, horario del lugar y una nota para esta ocasión." : step === 2 ? "Cada persona tendrá selección e invitación independientes." : "Elige los campos para cada destinatario y comprueba sus dos vistas."}</p>
        {id ? <a className="secondary-action" href={`${apiBase}/exports/handoffs/${encodeURIComponent(id)}.pdf`} rel="noreferrer" target="_blank">Descargar relevo (PDF)</a> : null}
      </header>
      {error ? <p className="form-error workspace-error" role="alert">{error}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}
      {loading ? <p className="field-help">Cargando…</p> : cards.length === 0 && !publication ? (
        <div className="empty-state"><h2>Primero necesitas una ficha</h2><p className="field-help">Crea al menos una ficha y después vuelve a preparar el relevo.</p><Link className="primary-action" href="/fichas/nueva">Crear ficha</Link></div>
      ) : step === 1 ? (
        <form className="card-editor" onSubmit={continueToRecipients}>
          <section className="editor-section">
            <h2>Fichas para este relevo</h2>
            <p className="field-help">Solo se incluirán las fichas que marques.</p>
            <div className="selection-list">{cards.map((card) => <label className="selection-option" key={card.id}>
              <input type="checkbox" checked={selectedCards.includes(card.id)} onChange={() => toggleCard(card.id)} />
              <span><strong>{card.name}</strong><small>{card.category === "person" ? card.subtype === "child" ? "Niño o niña" : card.subtype === "older_adult" ? "Persona mayor" : "Persona adulta" : card.category === "space" ? card.subtype === "plant" ? "Plantas y jardín" : card.subtype === "home" ? "Vivienda" : "Local" : card.category === "item" ? card.subtype === "vehicle" ? "Vehículo" : card.subtype === "object" ? "Objeto o equipo" : "Otro encargo" : "Mascota"}</small></span>
            </label>)}</div>
          </section>
          <section className="editor-section">
            <h2>Periodo y lugar</h2>
            <label htmlFor="time-zone">Zona horaria del lugar</label>
            <input autoComplete="off" id="time-zone" maxLength={80} required value={timeZone} onChange={(event) => setTimeZone(event.target.value)} />
            <p className="field-help">Proponemos la zona de este dispositivo. Puedes cambiarla por una zona IANA, por ejemplo Europe/Madrid.</p>
            <div className="field-grid">
              <label className="datetime-field">Inicio<input required type="datetime-local" value={startLocal} onChange={(event) => setStartLocal(event.target.value)} /></label>
              <label className="datetime-field">Fin<input required type="datetime-local" value={endLocal} onChange={(event) => setEndLocal(event.target.value)} /></label>
            </div>
            <label htmlFor="recurrence-frequency">Repetición</label>
            <select disabled={Boolean(seriesInfo)} id="recurrence-frequency" value={recurrenceFrequency} onChange={(event) => setRecurrenceFrequency(event.target.value as typeof recurrenceFrequency)}>
              <option value="none">Una sola vez</option><option value="daily">Cada día</option><option value="selected_days">Días de la semana elegidos</option><option value="weekly">Cada semana</option><option value="biweekly">Cada dos semanas</option>
            </select>
            {recurrenceFrequency !== "none" ? <>
              {recurrenceFrequency === "selected_days" ? <fieldset className="repeat-card">
                <legend>Días de repetición</legend>
                <div className="selection-list">{[[1, "Lunes"], [2, "Martes"], [3, "Miércoles"], [4, "Jueves"], [5, "Viernes"], [6, "Sábado"], [7, "Domingo"]].map(([value, label]) => <label className="selection-option" key={value}>
                  <input disabled={Boolean(seriesInfo)} type="checkbox" checked={recurrenceWeekdays.includes(Number(value))} onChange={(event) => setRecurrenceWeekdays((current) => event.target.checked ? [...current, Number(value)].sort((a, b) => a - b) : current.filter((day) => day !== Number(value)))} />
                  <span>{label}</span>
                </label>)}</div>
                <p className="field-help">Incluye el día de inicio para que la primera ocurrencia coincida con el periodo.</p>
              </fieldset> : null}
              <label>Repetir hasta<input disabled={Boolean(seriesInfo)} required type="date" min={startLocal.slice(0, 10)} value={recurrenceUntil} onChange={(event) => setRecurrenceUntil(event.target.value)} /></label>
              <p className="field-help">La fecha final es inclusiva. Cada ocurrencia tendrá su propio enlace y periodo. La hora local del lugar se conserva aunque cambie la hora estacional.</p>
            </> : null}
            <label htmlFor="period-note">Nota de esta ocasión (opcional)</label>
            <textarea id="period-note" maxLength={2000} rows={4} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Por ejemplo, la comida está ya medida en recipientes." />
            <p className="field-help">Esta nota pertenece al relevo y no cambia las fichas.</p>
          </section>
          {cards.filter((card) => card.subtype === "child" && selectedCards.includes(card.id)).map((card) => {
            const details = exchange[card.id] ?? { note: "", belongings: [] };
            const updateExchange = (next: typeof details) => setExchange((current) => ({ ...current, [card.id]: next }));
            return <section className="editor-section" key={`exchange-${card.id}`}>
              <h2>Intercambio de {card.name}</h2>
              <p className="field-help">Estas pertenencias solo corresponden a esta entrega. Las rutinas y los datos del colegio permanecen en su ficha.</p>
              <div className="section-heading"><h3>Pertenencias</h3><button className="small-action" disabled={details.belongings.length >= 30} type="button" onClick={() => updateExchange({ ...details, belongings: [...details.belongings, { item: "", status: "carry", location: "" }] })}>Añadir pertenencia</button></div>
              {details.belongings.map((row, index) => <fieldset className="repeat-card" key={`exchange-row-${index}`}>
                <legend>Pertenencia {index + 1}</legend><div className="field-grid">
                  <label>Objeto<input maxLength={160} value={row.item} onChange={(event) => updateExchange({ ...details, belongings: details.belongings.map((item, i) => i === index ? { ...item, item: event.target.value } : item) })} /></label>
                  <label>Qué ocurre<select value={row.status} onChange={(event) => updateExchange({ ...details, belongings: details.belongings.map((item, i) => i === index ? { ...item, status: event.target.value as ExchangeRow["status"] } : item) })}>
                    <option value="carry">Va con el niño</option><option value="return">Debe volver</option><option value="stays">Se queda aquí</option><option value="forgotten">Se ha olvidado</option>
                  </select></label>
                  <label className="field-wide">Dónde se queda, si aplica<input maxLength={200} value={row.location} onChange={(event) => updateExchange({ ...details, belongings: details.belongings.map((item, i) => i === index ? { ...item, location: event.target.value } : item) })} /></label>
                </div><button className="text-action danger-action" type="button" onClick={() => updateExchange({ ...details, belongings: details.belongings.filter((_, i) => i !== index) })}>Quitar pertenencia</button>
              </fieldset>)}
              {details.belongings.length === 0 ? <p className="empty-inline">No has añadido pertenencias para esta ocasión.</p> : null}
              <label>Nota del intercambio<textarea maxLength={1000} rows={3} value={details.note} onChange={(event) => updateExchange({ ...details, note: event.target.value })} placeholder="Por ejemplo, el cuaderno se devuelve el lunes." /></label>
            </section>;
          })}
          {cards.filter((card) => (card.subtype === "vehicle" || card.subtype === "object") && selectedCards.includes(card.id)).map((card) => {
            const details = assetDetails[card.id];
            if (!details) return null;
            const update = (next: VehicleOccasion | ObjectOccasion) => setAssetDetails((current) => ({ ...current, [card.id]: next }));
            if (details.kind === "vehicle") return <section className="editor-section" key={`vehicle-use-${card.id}`}>
              <h2>Uso de {card.name}</h2>
              <p className="field-help">El modo de este préstamo determina si se pueden compartir documentos a bordo.</p>
              <label>¿La persona va a conducir o solo custodiarlo?<select required value={details.mode} onChange={(event) => update({ ...details, mode: event.target.value as VehicleOccasion["mode"] })}><option value="">Elige una opción</option><option value="driving">Va a conducirlo</option><option value="custody">Solo lo custodiará</option></select></label>
              <div className="field-grid">
                <label>Lugar de recogida<input maxLength={300} value={details.pickup.place} onChange={(event) => update({ ...details, pickup: { ...details.pickup, place: event.target.value } })} /></label>
                <label>Momento de recogida<input maxLength={120} value={details.pickup.time} onChange={(event) => update({ ...details, pickup: { ...details.pickup, time: event.target.value } })} /></label>
                <label>Instrucciones para recogerlo<input maxLength={500} value={details.pickup.instructions} onChange={(event) => update({ ...details, pickup: { ...details.pickup, instructions: event.target.value } })} /></label>
                <label>Lugar de devolución<input maxLength={300} value={details.return.place} onChange={(event) => update({ ...details, return: { ...details.return, place: event.target.value } })} /></label>
                <label>Momento de devolución<input maxLength={120} value={details.return.time} onChange={(event) => update({ ...details, return: { ...details.return, time: event.target.value } })} /></label>
                <label>Instrucciones para devolverlo<input maxLength={500} value={details.return.instructions} onChange={(event) => update({ ...details, return: { ...details.return, instructions: event.target.value } })} /></label>
                <label>Estado de entrega<input maxLength={500} value={details.condition.note} onChange={(event) => update({ ...details, condition: { ...details.condition, note: event.target.value } })} /></label>
                <label>Kilometraje<input maxLength={40} value={details.condition.mileage} onChange={(event) => update({ ...details, condition: { ...details.condition, mileage: event.target.value } })} /></label>
              </div>
              <div className="section-heading"><h3>Accesorios entregados</h3><button className="small-action" disabled={details.accessories.length >= 12} type="button" onClick={() => update({ ...details, accessories: [...details.accessories, { name: "", location: "" }] })}>Añadir accesorio</button></div>
              {details.accessories.map((part, index) => <div className="field-grid" key={`vehicle-accessory-${index}`}><label>Accesorio<input maxLength={160} value={part.name} onChange={(event) => update({ ...details, accessories: details.accessories.map((row, i) => i === index ? { ...row, name: event.target.value } : row) })} /></label><label>Dónde está<input maxLength={240} value={part.location} onChange={(event) => update({ ...details, accessories: details.accessories.map((row, i) => i === index ? { ...row, location: event.target.value } : row) })} /></label><button className="text-action danger-action" type="button" onClick={() => update({ ...details, accessories: details.accessories.filter((_, i) => i !== index) })}>Quitar</button></div>)}
            </section>;
            return <section className="editor-section" key={`object-loan-${card.id}`}><h2>Préstamo de {card.name}</h2><p className="field-help">Las condiciones de esta entrega y devolución pertenecen a este relevo. Los componentes se conservan en la ficha.</p><div className="field-grid"><label>Lugar de entrega<input maxLength={300} value={details.delivery.place} onChange={(event) => update({ ...details, delivery: { ...details.delivery, place: event.target.value } })} /></label><label>Momento de entrega<input maxLength={120} value={details.delivery.time} onChange={(event) => update({ ...details, delivery: { ...details.delivery, time: event.target.value } })} /></label><label>Estado al entregar<textarea maxLength={500} rows={2} value={details.delivery.condition} onChange={(event) => update({ ...details, delivery: { ...details.delivery, condition: event.target.value } })} /></label><label>Lugar de devolución<input maxLength={300} value={details.return.place} onChange={(event) => update({ ...details, return: { ...details.return, place: event.target.value } })} /></label><label>Momento de devolución<input maxLength={120} value={details.return.time} onChange={(event) => update({ ...details, return: { ...details.return, time: event.target.value } })} /></label><label>Estado esperado al devolver<textarea maxLength={500} rows={2} value={details.return.condition} onChange={(event) => update({ ...details, return: { ...details.return, condition: event.target.value } })} /></label></div></section>;
          })}
          <div className="wizard-actions"><Link className="secondary-action" href="/fichas">Cancelar</Link><button className="primary-action" disabled={busy || selectedCards.length === 0} type="submit">{busy ? "Guardando…" : "Guardar y continuar"}</button></div>
        </form>
      ) : step === 2 ? (
        <div className="card-editor">
          <section className="editor-section">
            <h2>Destinatarios independientes</h2>
            <p className="field-help">Cada persona se guardará por separado. El acceso y las selecciones se configurarán en un paso posterior.</p>
            {recipients.map((recipient, index) => <fieldset className="repeat-card" key={`recipient-${index}`}>
              <legend>Persona {index + 1}</legend>
              <div className="field-grid">
                <label>Nombre<input autoComplete="name" maxLength={120} value={recipient.name} onChange={(event) => setRecipients((current) => current.map((item, row) => row === index ? { ...item, name: event.target.value } : item))} /></label>
                <label>Correo electrónico<input autoComplete="email" maxLength={254} type="email" value={recipient.email} onChange={(event) => setRecipients((current) => current.map((item, row) => row === index ? { ...item, email: event.target.value } : item))} /></label>
              </div>
              <button className="text-action danger-action" type="button" onClick={() => setRecipients((current) => current.filter((_, row) => row !== index))}>Quitar destinatario</button>
            </fieldset>)}
            {recipients.length < 2 ? <button className="small-action" type="button" onClick={() => setRecipients((current) => [...current, { name: "", email: "" }])}>Añadir otra persona</button> : null}
            {recipients.length === 0 ? <p className="empty-inline">Aún no has añadido destinatarios.</p> : null}
          </section>
          <div className="wizard-actions"><button className="secondary-action" disabled={busy} onClick={() => void returnToPeriod()} type="button">← Volver al periodo</button><button className="secondary-action" disabled={busy} onClick={() => void saveDraft()} type="button">Guardar borrador</button><button className="primary-action" disabled={busy || recipients.length === 0} onClick={() => void continueToSelection()} type="button">Elegir campos</button></div>
        </div>
      ) : publication ? (
        <section className="card-editor publication-result">
          {seriesInfo ? <SeriesOccurrenceList series={seriesInfo} /> : null}
          <section className="editor-section">
            <h2>Periodo del relevo</h2>
            <p className="field-help">Del {displayTime(publication.startsAt, publication.timeZone)} al {displayTime(publication.endsAt, publication.timeZone)} ({publication.timeZone}).</p>
            {publication.invitations.some((invitation) => invitation.access.status === "active") ? <form onSubmit={(event) => void extendPublishedHandoff(event)}>
              <label className="datetime-field">Ampliar hasta<input required type="datetime-local" value={extensionEnd} onChange={(event) => setExtensionEnd(event.target.value)} /></label>
              <p className="field-help">Solo se puede ampliar antes del vencimiento y el nuevo fin debe ser posterior al actual. La hora corresponde al lugar del relevo.</p>
              <button className="secondary-action" disabled={busy || !extensionEnd} type="submit">{busy ? "Guardando…" : "Ampliar plazo"}</button>
            </form> : null}
          </section>
          {publication.invitations.some((invitation) => invitation.access.status === "active") ? <section className="editor-section">
            <h2>Publicar cambios importantes</h2>
            <p className="field-help">Compara las fichas actuales con lo que recibió cada persona. Solo se actualizarán las invitaciones con campos compartidos que hayan cambiado. Los campos de salud, emergencia, acceso y los que marcaste como importantes pedirán una nueva recepción.</p>
            {!changeReview ? <button className="secondary-action" disabled={busy} onClick={() => void reviewPublishedChanges()} type="button">{busy ? "Comparando…" : "Comparar con las fichas actuales"}</button> : <>
              {!changeReview.invitations.length ? <p className="success-message">No hay cambios en los campos compartidos.</p> : <>
                {changeReview.invitations.map((invitation) => <article className="invitation-result" key={invitation.invitationId}>
                  <h3>{invitation.recipientName} · versión {invitation.previousVersion} → {invitation.previousVersion + 1}</h3>
                  <ul>{invitation.changes.map((change) => <li key={change.label}>{change.label}{change.important ? " · requiere nueva recepción" : " · aviso informativo"}</li>)}</ul>
                </article>)}
                <label className="selection-option"><input checked={changeReviewConfirmed} onChange={(event) => setChangeReviewConfirmed(event.target.checked)} type="checkbox" /><span>He revisado los cambios y quiero publicar solo las diferencias compartidas de esta lista.</span></label>
                <div className="wizard-actions"><button className="secondary-action" disabled={busy} onClick={() => { setChangeReview(null); setChangeReviewConfirmed(false); }} type="button">Cancelar</button><button className="primary-action" disabled={busy || !changeReviewConfirmed} onClick={() => void publishReviewedChanges()} type="button">{busy ? "Publicando…" : "Publicar cambios revisados"}</button></div>
              </>}
            </>}
          </section> : null}
          <section className="editor-section">
            <h2>Invitaciones individuales</h2>
            <p className="field-help">Cada enlace corresponde al correo guardado para esa persona. El mensaje no contiene datos de las fichas.</p>
            <button className="small-action" disabled={busy} onClick={() => void refreshPublication()} type="button">{busy ? "Actualizando…" : "Actualizar recepciones"}</button>
            {publication.invitations.map((invitation) => <article className="invitation-result" key={invitation.id}>
              <div><h3>{invitation.recipientName}</h3><p className="field-help">{invitation.recipientEmail} · {invitation.delivery.status === "sent" ? "enviado" : invitation.delivery.status === "sending" ? "enviándose" : invitation.delivery.status === "failed" ? "no se pudo enviar" : "pendiente de envío"}</p><p className="field-help">Acceso: {invitation.access.status === "active" ? "vigente" : invitation.access.status === "revoked" ? "retirado" : "vencido"}. {invitation.receipt.status === "received" && invitation.receipt.receivedAt ? `Recepción de la versión ${invitation.receipt.previousVersion ?? invitation.receipt.version} confirmada el ${new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(new Date(invitation.receipt.receivedAt))}.` : `Recepción de la versión ${invitation.receipt.version} pendiente.`}{invitation.receipt.history?.length ? ` Historial: ${invitation.receipt.history.filter((receipt) => receipt.version < invitation.receipt.version).map((receipt) => `v${receipt.version} · ${new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(new Date(receipt.receivedAt))}`).join("; ")}.` : ""}</p></div>
              <section className="shared-review" aria-label="Fichas y campos compartidos">
                <strong>Fichas y campos incluidos</strong>
                <ul>{invitation.shared.map((card, cardIndex) => <li key={`${card.cardName}-${cardIndex}`}><strong>{card.cardName}</strong>: {card.fields.join(" · ")}</li>)}</ul>
              </section>
              {invitation.url ? <label className="invitation-link-label">Enlace privado<input readOnly value={invitation.url} onFocus={(event) => event.currentTarget.select()} /></label> : <p className="field-help">Este enlace ya no está disponible.</p>}
              {invitation.access.status === "active" && invitation.url ? <>
                <div className="wizard-actions">
                  <button className="secondary-action" type="button" onClick={() => void copyInvitation(invitation.url as string)}>Copiar enlace</button>
                  {typeof navigator !== "undefined" && "share" in navigator ? <button className="secondary-action" type="button" onClick={() => void shareInvitation(invitation.url as string, invitation.recipientName)}>Compartir…</button> : null}
                  <button className="secondary-action" disabled={busy} type="button" onClick={() => beginReplacement(invitation)}>Cambiar destinatario</button>
                  <button className="text-action danger-action" disabled={busy} type="button" onClick={() => { setRevokeInvitationId(invitation.id); setReplacementInvitationId(""); }}>Retirar acceso</button>
                </div>
              </> : null}
              {replacementInvitationId === invitation.id ? <form className="editor-section" onSubmit={(event) => void replacePublishedRecipient(event)}>
                <h4>Cambiar destinatario</h4>
                <p className="field-help">Se revocará el enlace y las sesiones anteriores. La nueva persona recibirá las mismas fichas y campos de la lista; las otras invitaciones no cambian.</p>
                <div className="field-grid">
                  <label>Nombre<input autoComplete="name" maxLength={120} required value={replacementName} onChange={(event) => setReplacementName(event.target.value)} /></label>
                  <label>Correo electrónico<input autoComplete="email" maxLength={254} required type="email" value={replacementEmail} onChange={(event) => setReplacementEmail(event.target.value)} /></label>
                </div>
                <label className="selection-option"><input checked={replacementReviewed} onChange={(event) => setReplacementReviewed(event.target.checked)} type="checkbox" /><span>He revisado las fichas y los campos que se compartirán.</span></label>
                <div className="wizard-actions"><button className="secondary-action" disabled={busy} onClick={() => setReplacementInvitationId("")} type="button">Cancelar</button><button className="primary-action" disabled={busy || !replacementReviewed} type="submit">{busy ? "Actualizando…" : "Confirmar destinatario"}</button></div>
              </form> : null}
              {revokeInvitationId === invitation.id ? <section className="editor-section" aria-live="polite">
                <h4>Retirar este acceso</h4>
                <p className="field-help">La persona dejará de poder abrir la invitación, incluso desde una sesión ya abierta. Las demás invitaciones seguirán vigentes.</p>
                <div className="wizard-actions"><button className="secondary-action" disabled={busy} onClick={() => setRevokeInvitationId("")} type="button">Cancelar</button><button className="text-action danger-action" disabled={busy} onClick={() => void revokePublishedInvitation(invitation.id)} type="button">{busy ? "Retirando…" : "Confirmar retirada"}</button></div>
              </section> : null}
            </article>)}
          </section>
          {publication.invitations.some((invitation) => invitation.access.status === "active" && invitation.delivery.status !== "sent") ? <button className="primary-action" disabled={busy} type="button" onClick={() => void retryPendingNotifications()}>{busy ? "Reintentando…" : "Reintentar avisos pendientes"}</button> : null}
          <div className="wizard-actions"><Link className="secondary-action" href="/relevos">Mis relevos</Link></div>
        </section>
      ) : (
        <section className="card-editor" aria-busy={fieldsLoading}>
          <section className="editor-section">
            <h2>Destinatario</h2>
            <div className="recipient-tabs" role="group" aria-label="Destinatario para configurar">
              {recipients.map((recipient) => <button aria-pressed={selectedRecipientId === recipient.id} className={selectedRecipientId === recipient.id ? "recipient-tab selected" : "recipient-tab"} key={recipient.id} onClick={() => { setSelectedRecipientId(recipient.id ?? ""); setPreview(null); }} type="button">{recipient.name}</button>)}
            </div>
            <p className="field-help">Las casillas marcadas para una persona no se aplican a la otra.</p>
          </section>
          {fieldsLoading ? <p className="field-help">Cargando campos…</p> : null}
          {fieldCards.map((card) => {
            const selection = selections[selectedRecipientId]?.find((entry) => entry.cardId === card.id);
            const selected = new Set(selection?.fields ?? []);
            const important = new Set(selection?.importantFields ?? []);
            return <section className="editor-section" key={card.id}>
              <h2>Ficha: {cards.find((item) => item.id === card.id)?.name ?? "Persona o mascota"}</h2>
              <div className="field-choice-list">{card.fields.map((field) => <div className="field-choice" key={field.path}>
                <label><input type="checkbox" checked={selected.has(field.path)} onChange={() => toggleField(selectedRecipientId, card.id, field.path)} />
                  <span><strong>{field.label}</strong>{field.protectedUntilStart ? <small>Se muestra al comenzar el relevo</small> : null}</span></label>
                {selected.has(field.path) ? <label className="selection-option">
                  <input type="checkbox" checked={criticalField(field.path) || important.has(field.path)} disabled={criticalField(field.path)} onChange={() => toggleImportantField(selectedRecipientId, card.id, field.path)} />
                  <span>{criticalField(field.path) ? "Cambio importante: aviso y nueva recepción" : "Avisar y pedir nueva recepción si este campo cambia"}</span>
                </label> : null}
              </div>)}</div>
            </section>;
          })}
          <section className="editor-section">
            <div className="section-heading"><div><h2>Vista previa</h2><p className="field-help">La vista usa una copia cifrada de las fichas en este momento.</p></div><button className="small-action" disabled={busy || fieldsLoading} onClick={() => void generatePreview()} type="button">{busy ? "Generando…" : "Guardar y generar vista"}</button></div>
            {preview ? <>
              <div className="preview-toggle" role="group" aria-label="Momento de la vista previa">
                <button aria-pressed={previewMoment === "before"} className={previewMoment === "before" ? "selected" : ""} onClick={() => setPreviewMoment("before")} type="button">Antes del inicio</button>
                <button aria-pressed={previewMoment === "during"} className={previewMoment === "during" ? "selected" : ""} onClick={() => setPreviewMoment("during")} type="button">Durante el relevo</button>
              </div>
              <p className="field-help">Generada {displayTime(preview.generatedAt, timeZone)}. Inicio: {displayTime(preview.before.startsAt, timeZone)}.</p>
              {preview.stale ? <p className="form-error" role="alert">La ficha base cambió después de generar esta vista. Regénérala antes de compartir el relevo.</p> : null}
              {previewMoment === "before" ? <p className="preview-note">{preview.before.note}</p> : <p className="preview-note">{preview.during.note}</p>}
              {(previewMoment === "before" ? preview.before : preview.during).cards.map((card) => {
                const fields = fieldCards.find((item) => item.id === card.id)?.fields ?? [];
                const selectedPaths = selections[selectedRecipientId]?.find((item) => item.cardId === card.id)?.fields ?? [];
                const photo = card.payload.photo && typeof card.payload.photo === "object" && "id" in card.payload.photo
                  ? card.payload.photo as { id: string }
                  : null;
                return <article className="preview-card" key={card.id}>
                  <h3>{typeof card.payload.name === "string" ? card.payload.name : "Ficha compartida"}</h3>
                  {selectedPaths.includes("photo") && photo ? <figure className="recipient-photo">
                    <img src={`${apiBase}/cards/${encodeURIComponent(card.id)}/photo/${encodeURIComponent(photo.id)}`} alt={`Foto de identificación de ${typeof card.payload.name === "string" ? card.payload.name : "la ficha"}`} />
                    <figcaption>Foto seleccionada para esta persona</figcaption>
                  </figure> : null}
                  <dl>{selectedPaths.filter((path) => path !== "name" && path !== "photo").map((path) => {
                    const field = fields.find((item) => item.path === path);
                    const value = previewValue(card.payload, path);
                    return value ? <div key={path}><dt>{field?.label ?? path}</dt><dd>{value}</dd></div> : null;
                  })}</dl>
                  {card.withheld.length ? <ul className="withheld-fields">{card.withheld.map((item) => <li key={item.path}>{item.label}: disponible {displayTime(item.availableAt, timeZone)}</li>)}</ul> : null}
                </article>;
              })}
            </> : <p className="empty-inline">Genera la vista de esta persona para revisarla antes de continuar.</p>}
          </section>
          {seriesInfo ? <>
            <SeriesOccurrenceList series={seriesInfo} />
            {seriesInfo.occurrences.some((occurrence) => occurrence.number > currentOccurrenceNumber && occurrence.status === "published") ? <p className="field-help">Hay ocurrencias futuras ya publicadas; la aplicación global de cambios está desactivada.</p> : null}
            {!seriesInfo.occurrences.some((occurrence) => occurrence.number > currentOccurrenceNumber && occurrence.status === "published") && seriesInfo.occurrences.some((occurrence) => occurrence.number > currentOccurrenceNumber && occurrence.status === "draft") ? <section className="editor-section">
              <h2>Aplicar cambios futuros</h2>
              <p className="field-help">«Esta ocurrencia» se guarda con el botón principal. La opción siguiente copia a las ocurrencias futuras las fichas, destinatarios, selecciones y notas de esta ocurrencia, y vuelve a cifrar cada vista previa con su fecha. No modifica el pasado. Si una ocurrencia futura ya está publicada, la operación se rechaza completa.</p>
              <label className="selection-option"><input checked={applyFutureConfirmed} onChange={(event) => setApplyFutureConfirmed(event.target.checked)} type="checkbox" /><span>He revisado esta vista previa y quiero aplicar sus cambios a las ocurrencias futuras.</span></label>
              <button className="secondary-action" disabled={busy || !applyFutureConfirmed} type="button" onClick={() => void applyChangesToFuture()}>{busy ? "Aplicando…" : "Aplicar a esta y las futuras"}</button>
            </section> : null}
          </> : recurrence ? <section className="editor-section">
            <h2>Ocurrencias de la serie</h2>
            <p className="field-help">Primero genera las ocurrencias. Cada una conserva su propia invitación y se puede editar sin modificar las anteriores.</p>
            <button className="secondary-action" disabled={busy || fieldsLoading || recipients.some((recipient) => !(selections[recipient.id ?? ""]?.length))} type="button" onClick={() => void prepareSeries()}>{busy ? "Preparando…" : "Preparar ocurrencias"}</button>
          </section> : null}
          <div className="wizard-actions"><button className="secondary-action" disabled={busy} onClick={() => void returnToRecipients()} type="button">← Volver a destinatarios</button><Link className="secondary-action" href="/relevos">Mis borradores</Link><button className="primary-action" disabled={busy || fieldsLoading || (recurrence !== null && !seriesInfo) || recipients.length === 0 || recipients.some((recipient) => !(selections[recipient.id ?? ""]?.length))} onClick={() => void publishHandoff()} type="button">{busy ? "Publicando…" : recurrence !== null && !seriesInfo ? "Prepara las ocurrencias primero" : "Publicar esta ocurrencia"}</button></div>
        </section>
      )}
    </main>
  );
}
