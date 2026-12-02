"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

type RecipientCard = {
  payload: Record<string, unknown>;
  includedFields: string[];
  withheld: Array<{ path: string; label: string; availableAt: string }>;
};
type RecipientPhoto = { id: string; mimeType: string; width: number; height: number };

type InvitationView = {
  invitationId: string;
  version: number;
  moment: "before_start" | "during_handoff";
  startsAt: string;
  endsAt: string;
  timeZone: string;
  note: string;
  cards: RecipientCard[];
  changes: Array<{ label: string; important: boolean }>;
  receipt: { status: "pending" | "received"; receivedAt: string | null; requiresConfirmation?: boolean; previousVersion?: number | null; previousReceivedAt?: string | null };
  reminder: { enabled: boolean; sentAt: string | null };
};

const fieldLabels: Record<string, string> = {
  name: "Nombre",
  species: "Especie",
  breed: "Raza",
  "behavior.habits": "Comportamiento · hábitos",
  "behavior.avoid": "Comportamiento · situaciones que conviene evitar",
  "behavior.response": "Comportamiento · cómo actuar",
  things: "Sus cosas y dónde encontrarlas",
  "care.allergies": "Cuidados · alergias",
  "care.instructions": "Cuidados · indicaciones",
  "care.medications": "Cuidados · medicación indicada",
  "care.emergency": "Cuidados · qué hacer ante una urgencia",
  preferredName: "Nombre preferido",
  "profile.routines": "Día a día · rutinas y actividades",
  "profile.supports": "Apoyos · ayuda y ayudas técnicas",
  "profile.communication": "Comunicación · preferencias e indicaciones",
  "profile.health": "Salud · información seleccionada",
  "profile.contact": "Contacto de referencia",
  "profile.emergency": "Qué hacer ante una urgencia",
  "profile.functioning.mobility": "Movilidad · nivel, significado y nota",
  "profile.functioning.vision": "Visión · nivel, significado y nota",
  "profile.functioning.hearing": "Audición · nivel, significado y nota",
  "profile.school": "Colegio y actividades",
  "profile.authorizedContacts": "Contactos autorizados",
  "exchange.belongings": "Intercambio · pertenencias",
  "exchange.note": "Intercambio · nota",
  "location.address": "Dirección",
  "location.arrival": "Indicaciones de llegada",
  "access.entryInstructions": "Acceso · instrucciones de entrada",
  "access.code": "Acceso · código de entrada",
  "access.alarmCode": "Acceso · código de alarma",
  "access.keyLocation": "Acceso · dónde están las llaves",
  plants: "Plantas y cuidados",
  instructions: "Instrucciones generales",
  opening: "Instrucciones para abrir",
  closing: "Instrucciones para cerrar",
  equipment: "Equipos y precauciones",
  incident: "Incidencias y qué hacer",
  contact: "Contacto de referencia",
  "feeding.food": "Alimentación · comida",
  "feeding.quantity": "Alimentación · cantidad",
  "feeding.unit": "Alimentación · unidad",
  "feeding.time": "Alimentación · hora",
  "feeding.preparation": "Alimentación · preparación",
  "feeding.storageLocation": "Alimentación · dónde se guarda",
  "walks.time": "Paseos · hora",
  "walks.durationMinutes": "Paseos · duración",
  "walks.notes": "Paseos · indicaciones",
  leashLocation: "Dónde está la correa",
  "veterinarians.trusted.name": "Veterinario habitual · nombre",
  "veterinarians.trusted.phone": "Veterinario habitual · teléfono",
  "veterinarians.trusted.address": "Veterinario habitual · dirección",
  "veterinarians.trusted.hours": "Veterinario habitual · horario",
  "veterinarians.nearby.name": "Veterinario alternativo · nombre",
  "veterinarians.nearby.phone": "Veterinario alternativo · teléfono",
  "veterinarians.nearby.address": "Veterinario alternativo · dirección",
  "veterinarians.nearby.hours": "Veterinario alternativo · horario"
};

const structuredLabels: Record<string, string> = {
  activity: "Actividad", time: "Momento", description: "Indicaciones", need: "Ayuda necesaria",
  preferredHelp: "Cómo ayudar", technicalAid: "Ayuda técnica", location: "Dónde encontrarla",
  preferredMethod: "Forma preferida", instructions: "Indicaciones", allergies: "Alergias",
  medications: "Pautas", name: "Nombre", dose: "Cantidad indicada", when: "Cuándo",
  consult: "A quién consultar", relationship: "Relación", phone: "Teléfono", email: "Correo",
  notes: "Notas", situation: "Situación", action: "Qué hacer", level: "Nivel", meaning: "Significado",
  note: "Nota", purpose: "Motivo de contacto", handoffInstructions: "Entrega o recogida",
  status: "Qué ocurre", item: "Pertenencia", species: "Especie", care: "Cuidados",
  amount: "Cantidad", unit: "Unidad", durationMinutes: "Duración (minutos)", day: "Día o franja",
  frequency: "Frecuencia", light: "Luz o ubicación especial", precautions: "Precauciones",
  supplies: "Dónde encontrar útiles", permission: "Acceso permitido", restrictions: "Restricciones",
  habits: "Hábitos", avoid: "Situaciones que conviene evitar", response: "Cómo actuar", emergency: "Urgencia",
  address: "Dirección", arrival: "Indicaciones de llegada", vehicleType: "Tipo de vehículo", make: "Marca", model: "Modelo", plate: "Matrícula", mode: "Modo", pickup: "Recogida", return: "Devolución", condition: "Estado", mileage: "Kilometraje", accessories: "Accesorios", place: "Lugar", fuelOrCharge: "Combustible o carga", refueling: "Repostaje o recarga", registration: "Permiso de circulación", inspection: "Documentación de ITV", insurance: "Documentación del seguro", owner: "Persona propietaria", provider: "Seguro o asistencia", stayLocation: "Dónde debe permanecer", components: "Componentes", use: "Uso", list: "Lista", contacts: "Contactos"
};

function formatStructuredValue(value: unknown): string[] {
  if (value === undefined || value === null || value === "") return [];
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(formatStructuredValue);
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const level = (value as Record<string, unknown>).level;
    const meaning = (value as Record<string, unknown>).meaning;
    const duplicateMeaning = level === "unknown" && meaning === "No lo sé / no evaluado" || level === "not_applicable" && meaning === "No aplica";
    return entries.flatMap(([key, item]) => {
      if (key === "status" && typeof item === "string") item = ({ carry: "Va con el niño", return: "Debe volver", stays: "Se queda aquí", forgotten: "Se ha olvidado", present: "Está en el vehículo", absent: "No está a bordo", unknown: "No lo sé" } as Record<string, string>)[item] ?? item;
      if (key === "mode" && typeof item === "string") item = ({ driving: "Conducción", custody: "Custodia" } as Record<string, string>)[item] ?? item;
      if (key === "meaning" && duplicateMeaning) return [];
      if (key === "level" && item === "unknown") item = "No lo sé / no evaluado";
      if (key === "level" && item === "not_applicable") item = "No aplica";
      const values = formatStructuredValue(item);
      return values.length ? [`${structuredLabels[key] ?? key}: ${values.join(", ")}`] : [];
    });
  }
  return [];
}

function valuesAtPath(payload: Record<string, unknown>, path: string): string[] {
  const parts = path.split(".");
  if (path === "occasion.mode") return [({ driving: "Conducción", custody: "Custodia" } as Record<string, string>)[String((payload.occasion as Record<string, unknown> | undefined)?.mode ?? "")] ?? ""].filter(Boolean);
  if (parts.length === 2 && parts[0] === "zones") {
    const zones = Array.isArray(payload.zones) ? payload.zones as Array<Record<string, unknown>> : [];
    return formatStructuredValue(zones.find((zone) => zone.id === parts[1]));
  }
  if (parts[0] === "feeding" || parts[0] === "walks") {
    const rows = Array.isArray(payload[parts[0]]) ? payload[parts[0]] as Array<Record<string, unknown>> : [];
    return rows.flatMap((row) => {
      const value = row[parts[1]];
      return value === undefined || value === null || value === "" ? [] : [String(value)];
    });
  }
  let value: unknown = payload;
  for (const part of parts) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    value = (value as Record<string, unknown>)[part];
  }
  return formatStructuredValue(value);
}

function displayTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(instant));
}

export function RecipientInvitation() {
  const [view, setView] = useState<InvitationView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reportCategory, setReportCategory] = useState("no-solicitada");
  const [reportDetails, setReportDetails] = useState("");

  const loadView = useCallback(async () => {
    const response = await fetch(`${apiBase}/invitation/view`, {
      credentials: "include", cache: "no-store", referrerPolicy: "no-referrer"
    });
    if (response.status === 401) {
      window.location.replace("/invitacion");
      return;
    }
    if (!response.ok) throw new Error("No se ha podido abrir la invitación. Inténtalo de nuevo.");
    setView(await response.json() as InvitationView);
  }, []);

  useEffect(() => {
    void loadView()
      .catch((caught) => setError(userFacingError(caught, "No se ha podido abrir la invitación.")))
      .finally(() => setLoading(false));
  }, [loadView]);

  async function confirmReceipt() {
    if (!view || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitation/receipts`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: view.version })
      });
      const result = await response.json().catch(() => ({})) as { receivedAt?: string; message?: string };
      if (response.status === 401) {
        window.location.replace("/invitacion");
        return;
      }
      if (response.status === 409) {
        await loadView();
        setMessage(result.message ?? "La invitación se ha actualizado. Revisa la nueva versión antes de confirmar.");
        return;
      }
      if (!response.ok || !result.receivedAt) throw new Error(result.message ?? "No se ha podido guardar la recepción. Puedes reintentarlo.");
      setView((current) => current ? {
        ...current,
        receipt: { status: "received", receivedAt: result.receivedAt ?? null }
      } : current);
      setMessage("Recepción confirmada.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido guardar la recepción. Puedes reintentarlo."));
    } finally {
      setBusy(false);
    }
  }

  async function setReminder(enabled: boolean) {
    if (!view || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitation/reminder`, {
        method: "PUT", credentials: "include", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled })
      });
      const result = await response.json().catch(() => ({})) as { enabled?: boolean; sentAt?: string | null; message?: string };
      if (response.status === 401) { window.location.replace("/invitacion"); return; }
      if (!response.ok || typeof result.enabled !== "boolean") throw new Error(result.message ?? "No se ha podido cambiar el recordatorio.");
      setView((current) => current ? { ...current, reminder: { enabled: result.enabled as boolean, sentAt: result.sentAt ?? null } } : current);
      setMessage(enabled ? "Te enviaremos un correo cuando empiece el relevo." : "Recordatorio desactivado.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido cambiar el recordatorio."));
    } finally { setBusy(false); }
  }

  async function closeSession() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitation/session`, {
        method: "DELETE", credentials: "include", cache: "no-store", referrerPolicy: "no-referrer"
      });
      if (!response.ok) throw new Error("No se ha podido cerrar la sesión de la invitación.");
      setView(null);
      setMessage("La sesión de la invitación se ha cerrado.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido cerrar la sesión de la invitación."));
    } finally {
      setBusy(false);
    }
  }

  async function submitAbuseAction(path: "report" | "block", body?: Record<string, string>) {
    if (busy) return;
    if (path === "block" && !window.confirm("Se retirará esta invitación y se bloquearán durante 90 días las futuras invitaciones de este remitente a tu correo verificado. ¿Continuar?")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitation/abuse/${path}`, {
        method: "POST", credentials: "include", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {})
      });
      const result = await response.json().catch(() => ({})) as { message?: string; retryAfterSeconds?: number };
      if (response.status === 401) { window.location.replace("/invitacion"); return; }
      if (response.status === 429) throw new Error(result.message ?? "Has alcanzado el límite temporal. Inténtalo más tarde.");
      if (!response.ok) throw new Error(result.message ?? "No se ha podido tramitar la solicitud.");
      setMessage(result.message ?? "Solicitud recibida.");
      setView(null);
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido tramitar la solicitud."));
    } finally { setBusy(false); }
  }

  if (loading) return <main className="workspace-page"><p className="field-help" role="status">Cargando la invitación…</p></main>;
  if (!view) return <main className="workspace-page">
    {message
      ? <p className="success-message" role="status">{message}</p>
      : <p className="form-error" role="alert">{error || "No se ha podido abrir la invitación."}</p>}
    <Link className="secondary-action" href="/invitacion">Volver a verificar</Link>
  </main>;

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Invitación de cuidado · Versión {view.version}</p>
        <h1>{view.moment === "before_start" ? "Preparativos del relevo" : "Instrucciones del relevo"}</h1>
        <p className="description">Del {displayTime(view.startsAt, view.timeZone)} al {displayTime(view.endsAt, view.timeZone)}.</p>
      </header>
      {error ? <p className="form-error workspace-error" role="alert">{error}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}
      {view.note ? <section className="editor-section"><h2>Nota para este relevo</h2><p className="preview-note">{view.note}</p></section> : null}
      {view.changes.length ? <section className="editor-section" aria-live="polite">
        <h2>Actualización · versión {view.version}</h2>
        <p className="field-help">Estos son los campos compartidos que han cambiado:</p>
        <ul>{view.changes.map((change) => <li key={change.label}>{change.label}{change.important ? " · confirma esta nueva versión" : ""}</li>)}</ul>
      </section> : null}
      {view.cards.map((card, index) => (
        <article className="preview-card" key={`${index}-${card.payload.name ?? "ficha"}`}>
          <h2>{typeof card.payload.name === "string" ? card.payload.name : "Ficha compartida"}</h2>
          {card.includedFields.includes("photo") && card.payload.photo && typeof card.payload.photo === "object" && "id" in card.payload.photo
            ? <figure className="recipient-photo">
              <img src={`${apiBase}/invitation/photos/${encodeURIComponent((card.payload.photo as RecipientPhoto).id)}`} alt={`Foto de identificación de ${typeof card.payload.name === "string" ? card.payload.name : "la ficha"}`} />
              <figcaption>Foto de identificación compartida</figcaption>
            </figure>
            : null}
          <dl>
            {card.includedFields.filter((path) => path !== "name").map((path) => {
              const values = valuesAtPath(card.payload, path);
              if (!values.length) return null;
              const zoneId = path.startsWith("zones.") ? path.slice("zones.".length) : "";
              const zones = Array.isArray(card.payload.zones) ? card.payload.zones as Array<Record<string, unknown>> : [];
              const zone = zones.find((entry) => entry.id === zoneId);
              const label = fieldLabels[path] ?? (zone ? `Zona · ${typeof zone.name === "string" ? zone.name : "sin nombre"}` : path);
              return <div key={path}><dt>{label}</dt><dd>{values.map((value, valueIndex) => {
                const isPhone = path.endsWith(".phone");
                const isEmail = path.endsWith(".email");
                const content = isPhone
                  ? <a href={`tel:${value.replace(/[^\d+]/g, "")}`}>{value} · Llamar</a>
                  : isEmail ? <a href={`mailto:${encodeURIComponent(value)}`}>{value} · Escribir</a> : value;
                return <span key={valueIndex}>{valueIndex ? " · " : ""}{content}</span>;
              })}</dd></div>;
            })}
          </dl>
          {card.withheld.length ? <ul className="withheld-fields">{card.withheld.map((item) => <li key={item.path}>{item.label}: disponible {displayTime(item.availableAt, view.timeZone)}</li>)}</ul> : null}
        </article>
      ))}
      <section className="editor-section" aria-live="polite">
        <h2>Recepción</h2>
        {view.receipt.status === "received" && view.receipt.receivedAt
          ? <p className="success-message">{view.receipt.requiresConfirmation === false ? "No hace falta confirmar esta actualización. " : ""}La versión {view.receipt.previousVersion ?? view.version} se recibió el {displayTime(view.receipt.receivedAt, view.timeZone)}.</p>
          : <><p className="field-help">{view.receipt.previousVersion && view.receipt.previousReceivedAt ? `La versión ${view.receipt.previousVersion} se recibió el ${displayTime(view.receipt.previousReceivedAt, view.timeZone)}. Confirma ahora la versión ${view.version}. ` : "La recepción solo se registra cuando pulsas el botón. "}No significa que hayas completado las instrucciones.</p><button className="primary-action" disabled={busy} onClick={() => void confirmReceipt()} type="button">{busy ? "Guardando…" : "Confirmo que he recibido esta versión"}</button></>}
      </section>
      {view.moment === "before_start" ? <section className="editor-section reminder-section" aria-labelledby="reminder-title">
        <h2 id="reminder-title">Recordatorio</h2>
        {view.reminder.sentAt
          ? <p className="field-help">El recordatorio ya se envió al comenzar el relevo.</p>
          : <><p className="field-help">Opcional y desactivado inicialmente. Recibirás un correo en la hora de inicio. El mensaje no incluye datos de las instrucciones.</p>
            <label className="reminder-control"><input type="checkbox" checked={view.reminder.enabled} disabled={busy} onChange={(event) => void setReminder(event.target.checked)} /> Enviarme un recordatorio por correo</label>
            {view.reminder.enabled ? <button className="text-action" disabled={busy} onClick={() => void setReminder(false)} type="button">Dejar de recibir recordatorios</button> : null}</>}
      </section> : null}
      <section className="editor-section" aria-labelledby="safety-title">
        <h2 id="safety-title">Seguridad y ayuda</h2>
        <p className="field-help">Si no esperabas esta invitación o te preocupa su contenido, puedes denunciarla y retirarla. También puedes bloquear durante 90 días futuras invitaciones de este remitente a tu correo verificado.</p>
        <label htmlFor="report-category">Motivo de la denuncia</label>
        <select id="report-category" value={reportCategory} disabled={busy} onChange={(event) => setReportCategory(event.target.value)}>
          <option value="no-solicitada">No esperaba esta invitación</option>
          <option value="contenido-inadecuado">Contenido inadecuado</option>
          <option value="suplantacion">Suplantación</option>
          <option value="otro">Otro motivo</option>
        </select>
        <label htmlFor="report-details">Explicación opcional (máximo 1000 caracteres)</label>
        <textarea id="report-details" maxLength={1000} value={reportDetails} disabled={busy} onChange={(event) => setReportDetails(event.target.value)} />
        <button className="secondary-action" disabled={busy} onClick={() => void submitAbuseAction("report", { category: reportCategory, details: reportDetails })} type="button">Denunciar y retirar esta invitación</button>
        <button className="text-action" disabled={busy} onClick={() => void submitAbuseAction("block")} type="button">Bloquear futuras invitaciones de este remitente</button>
      </section>
      <button className="secondary-action" disabled={busy} onClick={() => void closeSession()} type="button">Cerrar esta sesión</button>
    </main>
  );
}
