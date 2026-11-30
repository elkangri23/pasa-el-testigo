"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type Meal = { food: string; quantity: number | null; unit: string; time: string; preparation: string; storageLocation: string };
type Walk = { time: string; durationMinutes: number | null; notes: string };
type Vet = { name: string; phone: string; address: string; hours: string };
type PetPayload = { name: string; feeding: Meal[]; walks: Walk[]; leashLocation: string; veterinarians: { trusted: Vet; nearby: Vet }; access: { entryInstructions: string; code: string; alarmCode: string; keyLocation: string }; photo?: CardPhoto | null };
type CardResult = { payload: PetPayload; revision: number; subtype: string; permission?: "owner" | "read" | "edit" };
type Collaborator = { accountId: string; email: string; permission: "read" | "edit"; createdAt: string };
type CardPhoto = { id: string; mimeType: string; sizeBytes: number; width: number; height: number };

const emptyMeal = (): Meal => ({ food: "", quantity: null, unit: "g", time: "", preparation: "", storageLocation: "" });
const emptyWalk = (): Walk => ({ time: "", durationMinutes: null, notes: "" });
const emptyVet = (): Vet => ({ name: "", phone: "", address: "", hours: "" });

function emptyPayload(): PetPayload {
  return { name: "", feeding: [], walks: [], leashLocation: "", veterinarians: { trusted: emptyVet(), nearby: emptyVet() }, access: { entryInstructions: "", code: "", alarmCode: "", keyLocation: "" } };
}

function readableError(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(" ");
  }
  return fallback;
}

export default function CardEditor({ cardId }: { cardId: string }) {
  const [payload, setPayload] = useState<PetPayload>(emptyPayload);
  const [subtype, setSubtype] = useState("dog");
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState<"loading" | "saved" | "saving" | "error">("loading");
  const [error, setError] = useState("");
  const [permission, setPermission] = useState<"owner" | "read" | "edit" | null>(null);
  const [photo, setPhoto] = useState<CardPhoto | null>(null);
  const [photoStatus, setPhotoStatus] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [collaboratorEmail, setCollaboratorEmail] = useState("");
  const [collaboratorPermission, setCollaboratorPermission] = useState<"read" | "edit">("read");
  const [collaboratorError, setCollaboratorError] = useState("");
  const [collaboratorStatus, setCollaboratorStatus] = useState("");
  const latestPayload = useRef(payload);
  const revisionRef = useRef(0);
  const savedSnapshot = useRef("");
  const saving = useRef(false);
  const saveLatest = useRef<() => Promise<void>>(async () => {});
  latestPayload.current = payload;

  useEffect(() => {
    let active = true;
    setPermission(null);
    setPhoto(null);
    setPhotoStatus("");
    setPhotoError("");
    setLoaded(false);
    setSaveState("loading");
    setError("");
    setCollaborators([]);
    setCollaboratorError("");
    setCollaboratorStatus("");
    fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.replace("/acceso");
          return;
        }
        if (!response.ok) throw new Error("No se ha podido abrir esta ficha.");
        const card = await response.json() as CardResult;
        if (!active) return;
        const nextPayload = { ...emptyPayload(), ...card.payload, veterinarians: {
          trusted: { ...emptyVet(), ...card.payload.veterinarians?.trusted },
          nearby: { ...emptyVet(), ...card.payload.veterinarians?.nearby }
        }, access: { ...emptyPayload().access, ...card.payload.access } };
        setPayload(nextPayload);
        latestPayload.current = nextPayload;
        setSubtype(card.subtype);
        setRevision(card.revision);
        revisionRef.current = card.revision;
        setPermission(card.permission ?? "owner");
        setPhoto(card.payload.photo ?? null);
        savedSnapshot.current = JSON.stringify(nextPayload);
        setSaveState("saved");
        setLoaded(true);
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "No se ha podido abrir esta ficha.");
        setSaveState("error");
      });
    return () => { active = false; };
  }, [cardId]);

  useEffect(() => {
    if (permission !== "owner") return;
    let active = true;
    fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}/collaborators`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("No se han podido cargar los colaboradores.");
        const result = await response.json() as Collaborator[];
        if (active) setCollaborators(result);
      })
      .catch((caught) => {
        if (active) setCollaboratorError(caught instanceof Error ? caught.message : "No se han podido cargar los colaboradores.");
      });
    return () => { active = false; };
  }, [cardId, permission]);

  saveLatest.current = async () => {
    if (saving.current || !loaded) return;
    const data = latestPayload.current;
    const snapshot = JSON.stringify(data);
    if (snapshot === savedSnapshot.current) return;
    saving.current = true;
    setSaveState("saving");
    setError("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: revisionRef.current, payload: data })
      });
      if (response.status === 401) {
        window.location.replace("/acceso");
        return;
      }
      const body = await response.json().catch(() => ({})) as Partial<CardResult> & { message?: unknown; code?: string };
      if (!response.ok) throw new Error(readableError(body, "No se ha podido guardar el cambio."));
      if (typeof body.revision !== "number") throw new Error("No se ha podido confirmar el guardado.");
      revisionRef.current = body.revision;
      setRevision(body.revision);
      savedSnapshot.current = snapshot;
      setSaveState("saved");
      if (JSON.stringify(latestPayload.current) !== snapshot) queueMicrotask(() => void saveLatest.current());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se ha podido guardar el cambio.");
      setSaveState("error");
    } finally {
      saving.current = false;
    }
  };

  useEffect(() => {
    if (!loaded || JSON.stringify(payload) === savedSnapshot.current) return;
    const timer = window.setTimeout(() => void saveLatest.current(), 700);
    return () => window.clearTimeout(timer);
  }, [payload, loaded]);

  const setField = useCallback(<K extends keyof PetPayload>(key: K, value: PetPayload[K]) => {
    setPayload((current) => ({ ...current, [key]: value }));
  }, []);

  async function addCollaborator(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCollaboratorError("");
    setCollaboratorStatus("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}/collaborators`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: collaboratorEmail, permission: collaboratorPermission })
      });
      const body = await response.json().catch(() => ({})) as Collaborator & { message?: unknown };
      if (!response.ok) throw new Error(readableError(body, "No se ha podido asignar el permiso."));
      setCollaborators((current) => [...current.filter((item) => item.accountId !== body.accountId), body]);
      setCollaboratorEmail("");
      setCollaboratorStatus("Permiso guardado. La persona puede acceder con su cuenta verificada.");
    } catch (caught) {
      setCollaboratorError(caught instanceof Error ? caught.message : "No se ha podido asignar el permiso.");
    }
  }

  async function changeCollaborator(accountId: string, nextPermission: "read" | "edit") {
    setCollaboratorError("");
    setCollaboratorStatus("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}/collaborators/${encodeURIComponent(accountId)}`, {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permission: nextPermission })
      });
      const body = await response.json().catch(() => ({})) as { message?: unknown };
      if (!response.ok) throw new Error(readableError(body, "No se ha podido cambiar el permiso."));
      setCollaborators((current) => current.map((item) => item.accountId === accountId ? { ...item, permission: nextPermission } : item));
      setCollaboratorStatus("Permiso actualizado.");
    } catch (caught) {
      setCollaboratorError(caught instanceof Error ? caught.message : "No se ha podido cambiar el permiso.");
    }
  }

  async function removeCollaborator(accountId: string) {
    setCollaboratorError("");
    setCollaboratorStatus("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}/collaborators/${encodeURIComponent(accountId)}`, {
        method: "DELETE", credentials: "include"
      });
      const body = await response.json().catch(() => ({})) as { message?: unknown };
      if (!response.ok) throw new Error(readableError(body, "No se ha podido retirar el acceso."));
      setCollaborators((current) => current.filter((item) => item.accountId !== accountId));
      setCollaboratorStatus("Acceso retirado.");
    } catch (caught) {
      setCollaboratorError(caught instanceof Error ? caught.message : "No se ha podido retirar el acceso.");
    }
  }

  function updateMeal(index: number, key: keyof Meal, value: string) {
    setPayload((current) => ({ ...current, feeding: current.feeding.map((meal, row) => row === index ? {
      ...meal,
      [key]: key === "quantity" ? (value === "" ? null : Number(value)) : value
    } : meal) }));
  }

  function updateWalk(index: number, key: keyof Walk, value: string) {
    setPayload((current) => ({ ...current, walks: current.walks.map((walk, row) => row === index ? {
      ...walk,
      [key]: key === "durationMinutes" ? (value === "" ? null : Number(value)) : value
    } : walk) }));
  }

  function updateVet(which: "trusted" | "nearby", key: keyof Vet, value: string) {
    setPayload((current) => ({ ...current, veterinarians: {
      ...current.veterinarians,
      [which]: { ...current.veterinarians[which], [key]: value }
    } }));
  }

  async function uploadPhoto(file?: File) {
    if (!file) return;
    setPhotoError("");
    setPhotoStatus("Subiendo y limpiando la foto…");
    const form = new FormData();
    form.append("photo", file);
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}/photo`, {
        method: "POST", credentials: "include", cache: "no-store", body: form
      });
      const body = await response.json().catch(() => ({})) as CardPhoto & { revision?: number; message?: unknown };
      if (response.status === 401) {
        window.location.replace("/acceso");
        return;
      }
      if (!response.ok || !body.id || typeof body.revision !== "number") throw new Error(readableError(body, "No se ha podido guardar la foto."));
      setPhoto(body);
      revisionRef.current = body.revision;
      setRevision(body.revision);
      setPhotoStatus("Foto guardada. Se han eliminado sus metadatos y ajustado su tamaño.");
    } catch (caught) {
      setPhotoStatus("");
      setPhotoError(caught instanceof Error ? caught.message : "No se ha podido guardar la foto.");
    }
  }

  async function removePhoto() {
    setPhotoError("");
    setPhotoStatus("Retirando la foto…");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}/photo`, {
        method: "DELETE", credentials: "include", cache: "no-store"
      });
      if (response.status === 401) {
        window.location.replace("/acceso");
        return;
      }
      const body = await response.json().catch(() => ({})) as { revision?: number };
      if (!response.ok || typeof body.revision !== "number") throw new Error("No se ha podido retirar la foto.");
      setPhoto(null);
      revisionRef.current = body.revision;
      setRevision(body.revision);
      setPhotoStatus("Foto retirada.");
    } catch (caught) {
      setPhotoStatus("");
      setPhotoError(caught instanceof Error ? caught.message : "No se ha podido retirar la foto.");
    }
  }

  const statusText = saveState === "loading" ? "Cargando ficha…" : saveState === "saving" ? "Guardando…" : saveState === "saved" ? "Todos los cambios están guardados" : "No se pudo guardar";
  const canEdit = permission === "owner" || permission === "edit";

  return (
    <main className="workspace-page">
      <header className="workspace-header card-editor-header">
        <Link className="back-link" href="/fichas">← Tus fichas</Link>
        <p className="eyebrow">Ficha de mascota</p>
        <h1>{payload.name || "Ficha"}</h1>
        {permission === "read" ? <p className="field-help">Tienes permiso de consulta. No puedes editar ni compartir esta ficha.</p> : null}
        {permission === "edit" ? <p className="field-help">Puedes editar esta ficha. Solo su titular puede incluirla en un relevo o invitar a otras personas.</p> : null}
        <p className={`save-indicator ${saveState}`} role="status" aria-live="polite">{statusText}{revision > 0 ? ` · revisión ${revision}` : ""}</p>
      </header>
      {error ? <p className="form-error workspace-error" role="alert">{error}</p> : null}
      {permission === "owner" ? <section className="editor-section collaborator-panel" aria-labelledby="collaborators-title">
        <h2 id="collaborators-title">Colaboradores de esta ficha</h2>
        <p className="field-help">Asigna una cuenta ya verificada. El permiso se aplica solo a esta ficha.</p>
        <form className="collaborator-form" onSubmit={(event) => void addCollaborator(event)}>
          <label htmlFor="collaborator-email">Correo de la cuenta</label>
          <input id="collaborator-email" type="email" autoComplete="off" required maxLength={254} value={collaboratorEmail} onChange={(event) => setCollaboratorEmail(event.target.value)} />
          <label htmlFor="collaborator-permission">Permiso</label>
          <select id="collaborator-permission" value={collaboratorPermission} onChange={(event) => setCollaboratorPermission(event.target.value as "read" | "edit")}>
            <option value="read">Puede consultar</option>
            <option value="edit">Puede editar</option>
          </select>
          <button className="small-action" type="submit">Asignar permiso</button>
        </form>
        {collaborators.length ? <ul className="collaborator-list">{collaborators.map((collaborator) => <li key={collaborator.accountId}>
          <span>{collaborator.email}</span>
          <label>Permiso<select aria-label={`Permiso para ${collaborator.email}`} value={collaborator.permission} onChange={(event) => void changeCollaborator(collaborator.accountId, event.target.value as "read" | "edit")}>
            <option value="read">Puede consultar</option><option value="edit">Puede editar</option>
          </select></label>
          <button className="text-action danger-action" type="button" onClick={() => void removeCollaborator(collaborator.accountId)}>Retirar acceso</button>
        </li>)}</ul> : <p className="empty-inline">Aún no has asignado colaboradores.</p>}
        {collaboratorError ? <p className="form-error" role="alert">{collaboratorError}</p> : null}
        {collaboratorStatus ? <p className="success-message" role="status">{collaboratorStatus}</p> : null}
      </section> : null}
      {loaded ? (
        <form className="card-editor" onSubmit={(event) => event.preventDefault()}>
          <fieldset className="card-editor-fields" disabled={!canEdit}>
          <section className="editor-section" aria-labelledby="identity-title">
            <h2 id="identity-title">Lo básico</h2>
            <label htmlFor="pet-name">Nombre</label>
            <input id="pet-name" maxLength={100} value={payload.name} onChange={(event) => setField("name", event.target.value)} />
            <label htmlFor="pet-type">Tipo de mascota</label>
            <select id="pet-type" value={subtype} disabled aria-describedby="type-help"><option value="dog">Perro</option><option value="cat">Gato</option><option value="other">Otra mascota</option></select>
            <p id="type-help" className="field-help">El tipo de ficha se define al crearla.</p>
            <label htmlFor="pet-photo">Foto de identificación</label>
            <input id="pet-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
            <p className="field-help">JPEG, PNG o WebP; máximo 5 MB. Se procesa en el servidor para quitar metadatos y reducir imágenes grandes.</p>
            {photo ? <div className="card-photo-preview">
              {/* The API rechecks the signed-in account on every image request. */}
              <img src={`${apiBase}/cards/${encodeURIComponent(cardId)}/photo/${encodeURIComponent(photo.id)}`} alt={`Foto de identificación de ${payload.name || "la mascota"}`} />
              <p className="field-help">{photo.width} × {photo.height} px · {Math.ceil(photo.sizeBytes / 1024)} KB</p>
              <button className="text-action danger-action" type="button" onClick={() => void removePhoto()}>Retirar foto</button>
            </div> : null}
            {photoError ? <p className="form-error" role="alert">{photoError}</p> : null}
            {photoStatus ? <p className="success-message" role="status">{photoStatus}</p> : null}
          </section>

          <section className="editor-section" aria-labelledby="feeding-title">
            <div className="section-heading"><div><h2 id="feeding-title">Alimentación</h2><p className="field-help">Añade una fila por cada toma diferente.</p></div>
              <button className="small-action" type="button" onClick={() => setPayload((current) => ({ ...current, feeding: [...current.feeding, emptyMeal()] }))}>Añadir toma</button></div>
            {payload.feeding.map((meal, index) => (
              <fieldset className="repeat-card" key={`meal-${index}`}>
                <legend>Toma {index + 1}</legend>
                <div className="field-grid">
                  <label>Comida<input maxLength={120} value={meal.food} onChange={(event) => updateMeal(index, "food", event.target.value)} /></label>
                  <label>Cantidad<div className="quantity-field"><input inputMode="decimal" min="0.01" max="10000" step="any" type="number" value={meal.quantity ?? ""} onChange={(event) => updateMeal(index, "quantity", event.target.value)} /><select aria-label={`Unidad de la toma ${index + 1}`} value={meal.unit} onChange={(event) => updateMeal(index, "unit", event.target.value)}><option>g</option><option>kg</option><option>ml</option><option>l</option><option>porción</option><option>unidad</option><option>cucharadita</option><option>cucharada</option></select></div></label>
                  <label>Hora<input type="time" value={meal.time} onChange={(event) => updateMeal(index, "time", event.target.value)} /></label>
                  <label>Dónde se guarda<input maxLength={160} value={meal.storageLocation} onChange={(event) => updateMeal(index, "storageLocation", event.target.value)} /></label>
                  <label className="field-wide">Preparación<input maxLength={500} value={meal.preparation} onChange={(event) => updateMeal(index, "preparation", event.target.value)} /></label>
                </div>
                <button className="text-action danger-action" type="button" onClick={() => setPayload((current) => ({ ...current, feeding: current.feeding.filter((_, row) => row !== index) }))}>Quitar toma</button>
              </fieldset>
            ))}
            {payload.feeding.length === 0 ? <p className="empty-inline">Todavía no has añadido tomas.</p> : null}
          </section>

          <section className="editor-section" aria-labelledby="walks-title">
            <div className="section-heading"><div><h2 id="walks-title">Paseos</h2><p className="field-help">Indica horarios, duración o una nota útil.</p></div>
              <button className="small-action" type="button" onClick={() => setPayload((current) => ({ ...current, walks: [...current.walks, emptyWalk()] }))}>Añadir paseo</button></div>
            {payload.walks.map((walk, index) => (
              <fieldset className="repeat-card" key={`walk-${index}`}>
                <legend>Paseo {index + 1}</legend>
                <div className="field-grid">
                  <label>Hora<input type="time" value={walk.time} onChange={(event) => updateWalk(index, "time", event.target.value)} /></label>
                  <label>Duración (minutos)<input min="1" max="1440" step="1" type="number" value={walk.durationMinutes ?? ""} onChange={(event) => updateWalk(index, "durationMinutes", event.target.value)} /></label>
                  <label className="field-wide">Indicaciones<input maxLength={500} value={walk.notes} onChange={(event) => updateWalk(index, "notes", event.target.value)} /></label>
                </div>
                <button className="text-action danger-action" type="button" onClick={() => setPayload((current) => ({ ...current, walks: current.walks.filter((_, row) => row !== index) }))}>Quitar paseo</button>
              </fieldset>
            ))}
            {payload.walks.length === 0 ? <p className="empty-inline">Todavía no has añadido paseos.</p> : null}
            <label htmlFor="leash-location">¿Dónde está la correa?</label>
            <input id="leash-location" maxLength={160} placeholder="Por ejemplo, en el cajón de la entrada" value={payload.leashLocation} onChange={(event) => setField("leashLocation", event.target.value)} />
          </section>

          <section className="editor-section" aria-labelledby="contacts-title">
            <h2 id="contacts-title">Veterinarios (opcional)</h2>
            {(["trusted", "nearby"] as const).map((which) => (
              <fieldset className="repeat-card" key={which}>
                <legend>{which === "trusted" ? "Veterinario habitual" : "Veterinario alternativo"}</legend>
                <div className="field-grid">
                  {(["name", "phone", "address", "hours"] as const).map((key) => {
                    const labels = { name: "Nombre", phone: "Teléfono", address: "Dirección", hours: "Horario" };
                    return <label key={key}>{labels[key]}<input maxLength={key === "address" ? 240 : key === "hours" ? 160 : key === "phone" ? 40 : 120} value={payload.veterinarians[which][key]} onChange={(event) => updateVet(which, key, event.target.value)} /></label>;
                  })}
                </div>
              </fieldset>
            ))}
          </section>

          <section className="editor-section" aria-labelledby="access-title">
            <h2 id="access-title">Acceso al domicilio (opcional)</h2>
            <p className="field-help">Los códigos y la ubicación de las llaves solo se mostrarán al destinatario al comenzar el relevo.</p>
            <label htmlFor="entry-instructions">Instrucciones de entrada</label>
            <input id="entry-instructions" maxLength={500} value={payload.access.entryInstructions} onChange={(event) => setPayload((current) => ({ ...current, access: { ...current.access, entryInstructions: event.target.value } }))} />
            <label htmlFor="entry-code">Código de entrada</label>
            <input id="entry-code" autoComplete="off" maxLength={120} value={payload.access.code} onChange={(event) => setPayload((current) => ({ ...current, access: { ...current.access, code: event.target.value } }))} />
            <label htmlFor="alarm-code">Código de alarma</label>
            <input id="alarm-code" autoComplete="off" maxLength={120} value={payload.access.alarmCode} onChange={(event) => setPayload((current) => ({ ...current, access: { ...current.access, alarmCode: event.target.value } }))} />
            <label htmlFor="key-location">Dónde están las llaves</label>
            <input id="key-location" maxLength={160} value={payload.access.keyLocation} onChange={(event) => setPayload((current) => ({ ...current, access: { ...current.access, keyLocation: event.target.value } }))} />
          </section>
          </fieldset>
        </form>
      ) : error ? <p className="field-help workspace-content">Vuelve a tus fichas o inténtalo de nuevo.</p> : <p className="field-help workspace-content">Cargando ficha…</p>}
    </main>
  );
}
