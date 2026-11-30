"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { personScaleDescriptors, personScaleMeaning, type PersonScaleDimension, type PersonScaleLevel } from "@relevame/contracts";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type Meal = { food: string; quantity: number | null; unit: string; time: string; preparation: string; storageLocation: string };
type Walk = { time: string; durationMinutes: number | null; notes: string };
type Vet = { name: string; phone: string; address: string; hours: string };
type PersonProfile = {
  routines: Array<{ activity: string; time: string; description: string }>;
  supports: Array<{ need: string; preferredHelp: string; technicalAid: string; location: string }>;
  communication: { preferredMethod: string; instructions: string };
  health: { allergies: string; instructions: string; medications: Array<{ name: string; dose: string; when: string; instructions: string; consult: string }> };
  contact: { name: string; relationship: string; phone: string; email: string; notes: string };
  emergency: { situation: string; action: string; contact: string };
  functioning: Record<PersonScaleDimension, { level: PersonScaleLevel; meaning: string; note: string }>;
  school: { name: string; location: string; schedule: string; handoffInstructions: string };
  authorizedContacts: Array<{ name: string; relationship: string; purpose: string; phone: string; email: string }>;
};
type PlantCare = { id: string; action: string; amount: number | null; unit: string; durationMinutes: number | null; day: string; frequency: string; time: string; notes: string };
type Plant = { id: string; name: string; species: string; location: string; light: string; precautions: string; supplies: string; care: PlantCare[] };
type SpaceZone = { id: string; name: string; permission: string; instructions: string; restrictions: string; supplies: string };
type Equipment = { id: string; name: string; location: string; instructions: string; precautions: string };
type Incident = { id: string; situation: string; action: string };
type SpacePayload = { location: { address: string; arrival: string }; access: { entryInstructions: string; code: string; alarmCode: string; keyLocation: string }; plants: Plant[]; zones: SpaceZone[]; instructions: string; opening: string; closing: string; equipment: Equipment[]; incident: Incident[]; contact: { name: string; phone: string; notes: string }; linkedCards: string[] };
type ItemPayload = { vehicleType: string; make: string; model: string; plate: string; description: string; instructions: string; accessories: Array<{ id: string; name: string; location: string }>; custody: { stayLocation: string; restrictions: string; care: string; contact: string }; driving: { instructions: string; fuelOrCharge: string; refueling: string }; documents: { registration: { status: string; location: string }; inspection: { status: string; location: string }; insurance: { status: string; location: string } }; assistance: { owner: string; provider: string }; components: Array<{ id: string; name: string; location: string }>; use: { instructions: string; precautions: string; restrictions: string }; incident: { action: string; contact: string }; list: string[]; day: string; time: string; location: string; precautions: string; contacts: Array<{ id: string; name: string; phone: string; purpose: string }> };
type PetPayload = { name: string; species: string; breed: string; preferredName: string; profile: PersonProfile; feeding: Meal[]; walks: Walk[]; behavior: { habits: string; avoid: string; response: string }; things: Array<{ name: string; location: string }>; care: { allergies: string; instructions: string; medications: Array<{ name: string; dose: string; when: string; notes: string }>; emergency: { situation: string; action: string; contact: string } }; leashLocation: string; veterinarians: { trusted: Vet; nearby: Vet }; access: { entryInstructions: string; code: string; alarmCode: string; keyLocation: string }; photo?: CardPhoto | null } & Record<string, any>;
type CardResult = { category: "pet" | "person" | "space" | "item"; payload: PetPayload; revision: number; subtype: string; permission?: "owner" | "read" | "edit" };
type Collaborator = { accountId: string; email: string; permission: "read" | "edit"; createdAt: string };
type LinkedCardOption = { id: string; category: "pet" | "person" | "space"; name: string; subtype: string };
type CardPhoto = { id: string; mimeType: string; sizeBytes: number; width: number; height: number };

const emptyMeal = (): Meal => ({ food: "", quantity: null, unit: "g", time: "", preparation: "", storageLocation: "" });
const emptyWalk = (): Walk => ({ time: "", durationMinutes: null, notes: "" });
const emptyVet = (): Vet => ({ name: "", phone: "", address: "", hours: "" });
const emptyScale = (dimension: PersonScaleDimension) => ({ level: null as PersonScaleLevel, meaning: "", note: "" });

function emptyPersonProfile(): PersonProfile {
  return {
    routines: [], supports: [], communication: { preferredMethod: "", instructions: "" },
    health: { allergies: "", instructions: "", medications: [] },
    contact: { name: "", relationship: "", phone: "", email: "", notes: "" },
    emergency: { situation: "", action: "", contact: "" },
    school: { name: "", location: "", schedule: "", handoffInstructions: "" },
    authorizedContacts: [],
    functioning: { mobility: emptyScale("mobility"), vision: emptyScale("vision"), hearing: emptyScale("hearing") }
  };
}

function emptySpacePayload(): SpacePayload {
  return {
    location: { address: "", arrival: "" },
    access: { entryInstructions: "", code: "", alarmCode: "", keyLocation: "" },
    plants: [], zones: [], instructions: "", opening: "", closing: "", equipment: [], incident: [],
    contact: { name: "", phone: "", notes: "" }, linkedCards: []
  };
}

function emptyPayload(): PetPayload {
  return { name: "", species: "", breed: "", preferredName: "", profile: emptyPersonProfile(), feeding: [], walks: [], behavior: { habits: "", avoid: "", response: "" }, things: [], care: { allergies: "", instructions: "", medications: [], emergency: { situation: "", action: "", contact: "" } }, leashLocation: "", veterinarians: { trusted: emptyVet(), nearby: emptyVet() }, ...emptySpacePayload(), vehicleType: "", make: "", model: "", plate: "", description: "", instructions: "", accessories: [], custody: { stayLocation: "", restrictions: "", care: "", contact: "" }, driving: { instructions: "", fuelOrCharge: "", refueling: "" }, documents: { registration: { status: "", location: "" }, inspection: { status: "", location: "" }, insurance: { status: "", location: "" } }, assistance: { owner: "", provider: "" }, components: [], use: { instructions: "", precautions: "", restrictions: "" }, incident: { action: "", contact: "" }, list: [], day: "", time: "", location: "", precautions: "", contacts: [] };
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
  const [category, setCategory] = useState<"pet" | "person" | "space" | "item">("pet");
  const [linkedCardOptions, setLinkedCardOptions] = useState<LinkedCardOption[]>([]);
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
        const nextPayload = { ...emptyPayload(), ...card.payload, profile: {
          ...emptyPersonProfile(), ...card.payload.profile,
          communication: { ...emptyPersonProfile().communication, ...card.payload.profile?.communication },
          health: { ...emptyPersonProfile().health, ...card.payload.profile?.health },
          contact: { ...emptyPersonProfile().contact, ...card.payload.profile?.contact },
          emergency: { ...emptyPersonProfile().emergency, ...card.payload.profile?.emergency },
          school: { ...emptyPersonProfile().school, ...card.payload.profile?.school },
          authorizedContacts: card.payload.profile?.authorizedContacts ?? [],
          functioning: { ...emptyPersonProfile().functioning, ...card.payload.profile?.functioning }
        }, species: card.payload.species ?? "", breed: card.payload.breed ?? "", behavior: { ...emptyPayload().behavior, ...card.payload.behavior },
        things: card.payload.things ?? [], care: { ...emptyPayload().care, ...card.payload.care, emergency: { ...emptyPayload().care.emergency, ...card.payload.care?.emergency }, medications: card.payload.care?.medications ?? [] },
        location: { ...emptySpacePayload().location, ...card.payload.location }, plants: card.payload.plants ?? [], zones: card.payload.zones ?? [],
        instructions: card.payload.instructions ?? "", opening: card.payload.opening ?? "", closing: card.payload.closing ?? "",
        equipment: card.payload.equipment ?? [], incident: card.payload.incident ?? [],
        contact: { ...emptySpacePayload().contact, ...card.payload.contact }, linkedCards: card.payload.linkedCards ?? [], veterinarians: {
          trusted: { ...emptyVet(), ...card.payload.veterinarians?.trusted },
          nearby: { ...emptyVet(), ...card.payload.veterinarians?.nearby }
        }, access: { ...emptyPayload().access, ...card.payload.access } };
        setPayload(nextPayload);
        latestPayload.current = nextPayload;
        setSubtype(card.subtype);
        setCategory(card.category);
        setRevision(card.revision);
        revisionRef.current = card.revision;
        setPermission(card.permission ?? "owner");
        setPhoto(card.payload.photo ?? null);
        savedSnapshot.current = JSON.stringify(nextPayload);
        setSaveState("saved");
        setLoaded(true);
        void fetch(`${apiBase}/cards`, { credentials: "include", cache: "no-store" })
          .then((response) => response.ok ? response.json() as Promise<LinkedCardOption[]> : [])
          .then((cards) => { if (active) setLinkedCardOptions(cards.filter((candidate) => candidate.id !== cardId && (candidate.category === "pet" || candidate.subtype === "plant"))); })
          .catch(() => { if (active) setLinkedCardOptions([]); });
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

  function updateProfile<K extends keyof PersonProfile>(key: K, value: PersonProfile[K]) {
    setPayload((current) => ({ ...current, profile: { ...current.profile, [key]: value } }));
  }

  function updateScale(dimension: PersonScaleDimension, field: "level" | "note", value: PersonScaleLevel | string) {
    setPayload((current) => {
      const nextLevel = field === "level" ? value as PersonScaleLevel : current.profile.functioning[dimension].level;
      const nextNote = field === "note" ? value as string : current.profile.functioning[dimension].note;
      return { ...current, profile: { ...current.profile, functioning: {
        ...current.profile.functioning,
        [dimension]: { level: nextLevel, meaning: personScaleMeaning(dimension, nextLevel), note: nextNote }
      } } };
    });
  }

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
        <p className="eyebrow">Ficha de {category === "person" ? subtype === "child" ? "niño o niña" : subtype === "older_adult" ? "persona mayor" : "persona adulta" : category === "space" ? subtype === "plant" ? "plantas y jardín" : subtype === "home" ? "vivienda" : "local" : category === "item" ? subtype === "vehicle" ? "vehículo" : subtype === "object" ? "objeto o equipo" : "otro encargo" : "mascota"}</p>
        <h1>{payload.name || "Ficha"}</h1>
        {loaded ? <a className="secondary-action" href={`${apiBase}/exports/cards/${encodeURIComponent(cardId)}.pdf`} rel="noreferrer" target="_blank">Descargar ficha (PDF)</a> : null}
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
            {category === "person" ? <>
              <label htmlFor="preferred-name">Nombre por el que prefiere que la llamen</label>
              <input id="preferred-name" maxLength={120} value={payload.preferredName} onChange={(event) => setField("preferredName", event.target.value)} />
            </> : category === "pet" ? <>
              <label htmlFor="pet-type">Tipo de mascota</label>
              <select id="pet-type" value={subtype} disabled aria-describedby="type-help"><option value="dog">Perro</option><option value="cat">Gato</option><option value="other">Otra mascota</option></select>
              <p id="type-help" className="field-help">El tipo de ficha se define al crearla.</p>
              <div className="field-grid"><label>Especie<input maxLength={100} value={payload.species} onChange={(event) => setField("species", event.target.value)} placeholder="Por ejemplo, perro" /></label><label>Raza (opcional)<input maxLength={120} value={payload.breed} onChange={(event) => setField("breed", event.target.value)} /></label></div>
            </> : category === "space" ? <p className="field-help">Plantilla de espacio: {subtype === "plant" ? "plantas y jardín" : subtype === "home" ? "vivienda" : "local"}. El tipo se define al crear la ficha.</p> : category === "item" ? <p className="field-help">Plantilla: {subtype === "vehicle" ? "vehículo" : subtype === "object" ? "objeto o equipo" : "otro encargo"}. El tipo se define al crear la ficha.</p> : null}
            <label htmlFor="pet-photo">Foto de identificación</label>
            <input id="pet-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
            <p className="field-help">JPEG, PNG o WebP; máximo 5 MB. Se procesa en el servidor para quitar metadatos y reducir imágenes grandes.</p>
            {photo ? <div className="card-photo-preview">
              {/* The API rechecks the signed-in account on every image request. */}
              <img src={`${apiBase}/cards/${encodeURIComponent(cardId)}/photo/${encodeURIComponent(photo.id)}`} alt={`Foto de identificación de ${payload.name || "la ficha"}`} />
              <p className="field-help">{photo.width} × {photo.height} px · {Math.ceil(photo.sizeBytes / 1024)} KB</p>
              <button className="text-action danger-action" type="button" onClick={() => void removePhoto()}>Retirar foto</button>
            </div> : null}
            {photoError ? <p className="form-error" role="alert">{photoError}</p> : null}
            {photoStatus ? <p className="success-message" role="status">{photoStatus}</p> : null}
          </section>

          {category === "person" ? <>
          <section className="editor-section" aria-labelledby="routines-title">
            <div className="section-heading"><div><h2 id="routines-title">Día a día</h2><p className="field-help">Añade rutinas y actividades que ayuden a preparar el relevo.</p></div>
              <button className="small-action" disabled={payload.profile.routines.length >= 12} type="button" onClick={() => updateProfile("routines", [...payload.profile.routines, { activity: "", time: "", description: "" }])}>Añadir rutina</button></div>
            {payload.profile.routines.map((routine, index) => <fieldset className="repeat-card" key={`routine-${index}`}>
              <legend>Rutina {index + 1}</legend>
              <div className="field-grid"><label>Actividad<input maxLength={200} value={routine.activity} onChange={(event) => updateProfile("routines", payload.profile.routines.map((row, i) => i === index ? { ...row, activity: event.target.value } : row))} /></label>
                <label>Momento del día<input maxLength={100} placeholder="Por ejemplo, después del desayuno" value={routine.time} onChange={(event) => updateProfile("routines", payload.profile.routines.map((row, i) => i === index ? { ...row, time: event.target.value } : row))} /></label>
                <label className="field-wide">Explicación breve<input maxLength={500} value={routine.description} onChange={(event) => updateProfile("routines", payload.profile.routines.map((row, i) => i === index ? { ...row, description: event.target.value } : row))} /></label></div>
              <button className="text-action danger-action" type="button" onClick={() => updateProfile("routines", payload.profile.routines.filter((_, i) => i !== index))}>Quitar rutina</button>
            </fieldset>)}
            {payload.profile.routines.length === 0 ? <p className="empty-inline">No hay rutinas añadidas.</p> : null}
          </section>
          {subtype === "child" ? <>
            <section className="editor-section" aria-labelledby="school-title">
              <h2 id="school-title">Colegio y actividades</h2>
              <div className="field-grid">
                <label>Centro o actividad<input maxLength={160} value={payload.profile.school.name} onChange={(event) => updateProfile("school", { ...payload.profile.school, name: event.target.value })} /></label>
                <label>Ubicación<input maxLength={240} value={payload.profile.school.location} onChange={(event) => updateProfile("school", { ...payload.profile.school, location: event.target.value })} /></label>
                <label>Horario<input maxLength={240} value={payload.profile.school.schedule} onChange={(event) => updateProfile("school", { ...payload.profile.school, schedule: event.target.value })} /></label>
                <label className="field-wide">Indicaciones de entrega o recogida<textarea maxLength={600} rows={3} value={payload.profile.school.handoffInstructions} onChange={(event) => updateProfile("school", { ...payload.profile.school, handoffInstructions: event.target.value })} /></label>
              </div>
            </section>
            <section className="editor-section" aria-labelledby="authorized-contacts-title">
              <div className="section-heading"><div><h2 id="authorized-contacts-title">Contactos autorizados</h2><p className="field-help">Indica para qué se puede contactar con cada persona.</p></div>
                <button className="small-action" disabled={payload.profile.authorizedContacts.length >= 12} type="button" onClick={() => updateProfile("authorizedContacts", [...payload.profile.authorizedContacts, { name: "", relationship: "", purpose: "", phone: "", email: "" }])}>Añadir contacto</button></div>
              {payload.profile.authorizedContacts.map((contact, index) => <fieldset className="repeat-card" key={`authorized-contact-${index}`}>
                <legend>Contacto {index + 1}</legend><div className="field-grid">
                  <label>Nombre<input maxLength={120} value={contact.name} onChange={(event) => updateProfile("authorizedContacts", payload.profile.authorizedContacts.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></label>
                  <label>Relación<input maxLength={100} value={contact.relationship} onChange={(event) => updateProfile("authorizedContacts", payload.profile.authorizedContacts.map((item, i) => i === index ? { ...item, relationship: event.target.value } : item))} /></label>
                  <label className="field-wide">Para qué se puede contactar<input maxLength={240} value={contact.purpose} onChange={(event) => updateProfile("authorizedContacts", payload.profile.authorizedContacts.map((item, i) => i === index ? { ...item, purpose: event.target.value } : item))} /></label>
                  <label>Teléfono<input maxLength={40} value={contact.phone} onChange={(event) => updateProfile("authorizedContacts", payload.profile.authorizedContacts.map((item, i) => i === index ? { ...item, phone: event.target.value } : item))} /></label>
                  <label>Correo electrónico<input maxLength={254} type="email" value={contact.email} onChange={(event) => updateProfile("authorizedContacts", payload.profile.authorizedContacts.map((item, i) => i === index ? { ...item, email: event.target.value } : item))} /></label>
                </div><button className="text-action danger-action" type="button" onClick={() => updateProfile("authorizedContacts", payload.profile.authorizedContacts.filter((_, i) => i !== index))}>Quitar contacto</button>
              </fieldset>)}
              {payload.profile.authorizedContacts.length === 0 ? <p className="empty-inline">No hay contactos autorizados añadidos.</p> : null}
            </section>
          </> : null}
          <section className="editor-section" aria-labelledby="supports-title">
            <div className="section-heading"><div><h2 id="supports-title">Apoyos</h2><p className="field-help">Describe la ayuda concreta y cómo prefiere recibirla.</p></div>
              <button className="small-action" disabled={payload.profile.supports.length >= 12} type="button" onClick={() => updateProfile("supports", [...payload.profile.supports, { need: "", preferredHelp: "", technicalAid: "", location: "" }])}>Añadir apoyo</button></div>
            {payload.profile.supports.map((support, index) => <fieldset className="repeat-card" key={`support-${index}`}>
              <legend>Apoyo {index + 1}</legend>
              <div className="field-grid"><label>En qué necesita ayuda<input maxLength={240} value={support.need} onChange={(event) => updateProfile("supports", payload.profile.supports.map((row, i) => i === index ? { ...row, need: event.target.value } : row))} /></label>
                <label className="field-wide">Cómo prefiere recibir la ayuda<input maxLength={500} value={support.preferredHelp} onChange={(event) => updateProfile("supports", payload.profile.supports.map((row, i) => i === index ? { ...row, preferredHelp: event.target.value } : row))} /></label>
                <label>Ayuda técnica que utiliza<input maxLength={160} value={support.technicalAid} onChange={(event) => updateProfile("supports", payload.profile.supports.map((row, i) => i === index ? { ...row, technicalAid: event.target.value } : row))} /></label>
                <label>Dónde encontrarla<input maxLength={200} value={support.location} onChange={(event) => updateProfile("supports", payload.profile.supports.map((row, i) => i === index ? { ...row, location: event.target.value } : row))} /></label></div>
              <button className="text-action danger-action" type="button" onClick={() => updateProfile("supports", payload.profile.supports.filter((_, i) => i !== index))}>Quitar apoyo</button>
            </fieldset>)}
            {payload.profile.supports.length === 0 ? <p className="empty-inline">No hay apoyos añadidos.</p> : null}
          </section>
          <section className="editor-section" aria-labelledby="communication-title">
            <h2 id="communication-title">Comunicación</h2>
            <label>Forma preferida de comunicarse<input maxLength={200} value={payload.profile.communication.preferredMethod} onChange={(event) => updateProfile("communication", { ...payload.profile.communication, preferredMethod: event.target.value })} /></label>
            <label>Indicaciones prácticas<textarea maxLength={500} rows={3} value={payload.profile.communication.instructions} onChange={(event) => updateProfile("communication", { ...payload.profile.communication, instructions: event.target.value })} /></label>
          </section>
          <section className="editor-section" aria-labelledby="health-title">
            <h2 id="health-title">Salud (opcional)</h2>
            <p className="field-help">Esta información es privada por defecto. En cada relevo decidirás expresamente si compartirla.</p>
            <label>Alergias relevantes<textarea maxLength={1000} rows={3} value={payload.profile.health.allergies} onChange={(event) => updateProfile("health", { ...payload.profile.health, allergies: event.target.value })} /></label>
            <label>Indicaciones facilitadas por la persona responsable<textarea maxLength={1000} rows={4} value={payload.profile.health.instructions} onChange={(event) => updateProfile("health", { ...payload.profile.health, instructions: event.target.value })} /></label>
            <div className="section-heading"><div><h3>Pautas de medicación indicadas</h3><p className="field-help">La ficha transmite lo que escribes; no recomienda ni calcula tratamientos.</p></div>
              <button className="small-action" disabled={payload.profile.health.medications.length >= 12} type="button" onClick={() => updateProfile("health", { ...payload.profile.health, medications: [...payload.profile.health.medications, { name: "", dose: "", when: "", instructions: "", consult: "" }] })}>Añadir pauta</button></div>
            {payload.profile.health.medications.map((medication, index) => <fieldset className="repeat-card" key={`medication-${index}`}>
              <legend>Pauta {index + 1}</legend><div className="field-grid">
                <label>Nombre<input maxLength={160} value={medication.name} onChange={(event) => updateProfile("health", { ...payload.profile.health, medications: payload.profile.health.medications.map((row, i) => i === index ? { ...row, name: event.target.value } : row) })} /></label>
                <label>Cantidad indicada<input maxLength={120} value={medication.dose} onChange={(event) => updateProfile("health", { ...payload.profile.health, medications: payload.profile.health.medications.map((row, i) => i === index ? { ...row, dose: event.target.value } : row) })} /></label>
                <label>Cuándo seguirla<input maxLength={200} value={medication.when} onChange={(event) => updateProfile("health", { ...payload.profile.health, medications: payload.profile.health.medications.map((row, i) => i === index ? { ...row, when: event.target.value } : row) })} /></label>
                <label>Indicaciones<textarea maxLength={500} rows={2} value={medication.instructions} onChange={(event) => updateProfile("health", { ...payload.profile.health, medications: payload.profile.health.medications.map((row, i) => i === index ? { ...row, instructions: event.target.value } : row) })} /></label>
                <label>A quién consultar<input maxLength={200} value={medication.consult} onChange={(event) => updateProfile("health", { ...payload.profile.health, medications: payload.profile.health.medications.map((row, i) => i === index ? { ...row, consult: event.target.value } : row) })} /></label>
              </div><button className="text-action danger-action" type="button" onClick={() => updateProfile("health", { ...payload.profile.health, medications: payload.profile.health.medications.filter((_, i) => i !== index) })}>Quitar pauta</button>
            </fieldset>)}
          </section>
          {subtype === "older_adult" ? <section className="editor-section" aria-labelledby="functioning-title">
            <h2 id="functioning-title">Cómo se desenvuelve habitualmente</h2>
            <p className="field-help">Valora cada dimensión con las ayudas que ya utiliza. No sumes niveles ni infieras diagnósticos.</p>
            {(["mobility", "vision", "hearing"] as const).map((dimension) => {
              const labels = { mobility: "Movilidad", vision: "Visión", hearing: "Audición" };
              const item = payload.profile.functioning[dimension];
              return <fieldset className="repeat-card" key={dimension}>
                <legend>{labels[dimension]}</legend>
                <label htmlFor={`functioning-${dimension}`}>Nivel (opcional)</label>
                <select id={`functioning-${dimension}`} value={item.level ?? ""} onChange={(event) => updateScale(dimension, "level", event.target.value === "" ? null : ["unknown", "not_applicable"].includes(event.target.value) ? event.target.value as PersonScaleLevel : Number(event.target.value) as PersonScaleLevel)}>
                  <option value="">Sin responder</option>
                  {[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level} · {personScaleDescriptors[dimension][level as 1 | 2 | 3 | 4 | 5]}</option>)}
                  <option value="unknown">No lo sé / no evaluado</option><option value="not_applicable">No aplica</option>
                </select>
                {item.meaning ? <p className="field-help" role="status">{item.meaning}</p> : null}
                <label htmlFor={`functioning-note-${dimension}`}>Nota práctica</label>
                <textarea id={`functioning-note-${dimension}`} maxLength={500} rows={2} value={item.note} onChange={(event) => updateScale(dimension, "note", event.target.value)} />
              </fieldset>;
            })}
          </section> : null}
          <section className="editor-section" aria-labelledby="contact-title">
            <h2 id="contact-title">Contacto de referencia</h2>
            <div className="field-grid"><label>Nombre<input maxLength={120} value={payload.profile.contact.name} onChange={(event) => updateProfile("contact", { ...payload.profile.contact, name: event.target.value })} /></label>
              <label>Relación<input maxLength={100} value={payload.profile.contact.relationship} onChange={(event) => updateProfile("contact", { ...payload.profile.contact, relationship: event.target.value })} /></label>
              <label>Teléfono<input maxLength={40} value={payload.profile.contact.phone} onChange={(event) => updateProfile("contact", { ...payload.profile.contact, phone: event.target.value })} /></label>
              <label>Correo electrónico<input maxLength={254} type="email" value={payload.profile.contact.email} onChange={(event) => updateProfile("contact", { ...payload.profile.contact, email: event.target.value })} /></label>
              <label className="field-wide">Indicaciones para contactar<textarea maxLength={500} rows={2} value={payload.profile.contact.notes} onChange={(event) => updateProfile("contact", { ...payload.profile.contact, notes: event.target.value })} /></label></div>
          </section>
          <section className="editor-section" aria-labelledby="emergency-title">
            <h2 id="emergency-title">Contacto y urgencias</h2>
            <p className="field-help">Anota acciones y contactos indicados por quien prepara la ficha.</p>
            <label>Situación descrita<input maxLength={300} value={payload.profile.emergency.situation} onChange={(event) => updateProfile("emergency", { ...payload.profile.emergency, situation: event.target.value })} /></label>
            <label>Qué hacer<textarea maxLength={700} rows={3} value={payload.profile.emergency.action} onChange={(event) => updateProfile("emergency", { ...payload.profile.emergency, action: event.target.value })} /></label>
            <label>A quién consultar<input maxLength={200} value={payload.profile.emergency.contact} onChange={(event) => updateProfile("emergency", { ...payload.profile.emergency, contact: event.target.value })} /></label>
          </section>
          </> : category === "pet" ? <>
          <section className="editor-section" aria-labelledby="behavior-title">
            <h2 id="behavior-title">Comportamiento (opcional)</h2>
            <label>Hábitos<textarea maxLength={800} rows={3} value={payload.behavior.habits} onChange={(event) => setPayload((current) => ({ ...current, behavior: { ...current.behavior, habits: event.target.value } }))} /></label>
            <label>Situaciones que conviene evitar<textarea maxLength={800} rows={3} value={payload.behavior.avoid} onChange={(event) => setPayload((current) => ({ ...current, behavior: { ...current.behavior, avoid: event.target.value } }))} /></label>
            <label>Cómo actuar según quien la cuida habitualmente<textarea maxLength={800} rows={3} value={payload.behavior.response} onChange={(event) => setPayload((current) => ({ ...current, behavior: { ...current.behavior, response: event.target.value } }))} /></label>
          </section>
          <section className="editor-section" aria-labelledby="things-title">
            <div className="section-heading"><div><h2 id="things-title">Sus cosas</h2><p className="field-help">Anota qué objeto necesita y dónde encontrarlo.</p></div><button className="small-action" disabled={payload.things.length >= 12} type="button" onClick={() => setPayload((current) => ({ ...current, things: [...current.things, { name: "", location: "" }] }))}>Añadir objeto</button></div>
            {payload.things.map((thing, index) => <fieldset className="repeat-card" key={`thing-${index}`}><legend>Objeto {index + 1}</legend><div className="field-grid"><label>Objeto<input maxLength={120} value={thing.name} onChange={(event) => setPayload((current) => ({ ...current, things: current.things.map((item, row) => row === index ? { ...item, name: event.target.value } : item) }))} /></label><label>Dónde está<input maxLength={160} value={thing.location} onChange={(event) => setPayload((current) => ({ ...current, things: current.things.map((item, row) => row === index ? { ...item, location: event.target.value } : item) }))} /></label></div><button className="text-action danger-action" type="button" onClick={() => setPayload((current) => ({ ...current, things: current.things.filter((_, row) => row !== index) }))}>Quitar objeto</button></fieldset>)}
            {!payload.things.length ? <p className="empty-inline">Todavía no has añadido objetos.</p> : null}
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

          <section className="editor-section" aria-labelledby="pet-care-title">
            <h2 id="pet-care-title">Cuidados y salud (opcional)</h2>
            <p className="field-help">La información se comparte de forma expresa con cada destinatario.</p>
            <label>Alergias conocidas<textarea maxLength={1000} rows={3} value={payload.care.allergies} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, allergies: event.target.value } }))} /></label>
            <label>Instrucciones especiales<textarea maxLength={1000} rows={3} value={payload.care.instructions} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, instructions: event.target.value } }))} /></label>
            <div className="section-heading"><div><h3>Medicación indicada</h3><p className="field-help">Anota solo pautas facilitadas por la persona responsable.</p></div><button className="small-action" disabled={payload.care.medications.length >= 12} type="button" onClick={() => setPayload((current) => ({ ...current, care: { ...current.care, medications: [...current.care.medications, { name: "", dose: "", when: "", notes: "" }] } }))}>Añadir pauta</button></div>
            {payload.care.medications.map((medication, index) => <fieldset className="repeat-card" key={`pet-medication-${index}`}><legend>Pauta {index + 1}</legend><div className="field-grid"><label>Medicamento<input maxLength={120} value={medication.name} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, medications: current.care.medications.map((item, row) => row === index ? { ...item, name: event.target.value } : item) } }))} /></label><label>Cantidad indicada<input maxLength={120} value={medication.dose} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, medications: current.care.medications.map((item, row) => row === index ? { ...item, dose: event.target.value } : item) } }))} /></label><label>Cuándo<input maxLength={200} value={medication.when} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, medications: current.care.medications.map((item, row) => row === index ? { ...item, when: event.target.value } : item) } }))} /></label><label>Indicaciones<textarea maxLength={500} rows={2} value={medication.notes} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, medications: current.care.medications.map((item, row) => row === index ? { ...item, notes: event.target.value } : item) } }))} /></label></div><button className="text-action danger-action" type="button" onClick={() => setPayload((current) => ({ ...current, care: { ...current.care, medications: current.care.medications.filter((_, row) => row !== index) } }))}>Quitar pauta</button></fieldset>)}
            <h3>Qué hacer ante una urgencia</h3>
            <label>Situación<input maxLength={300} value={payload.care.emergency.situation} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, emergency: { ...current.care.emergency, situation: event.target.value } } }))} /></label>
            <label>Acción indicada<textarea maxLength={700} rows={3} value={payload.care.emergency.action} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, emergency: { ...current.care.emergency, action: event.target.value } } }))} /></label>
            <label>Contacto de urgencia<input maxLength={200} value={payload.care.emergency.contact} onChange={(event) => setPayload((current) => ({ ...current, care: { ...current.care, emergency: { ...current.care.emergency, contact: event.target.value } } }))} /></label>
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
          </> : category === "space" ? <SpaceCardFields
            subtype={subtype}
            space={payload as unknown as SpacePayload}
            linkedCardOptions={linkedCardOptions}
            onChange={(next) => setPayload((current) => ({ ...current, ...next }))}
          /> : <ItemCardFields subtype={subtype} item={payload as unknown as ItemPayload} onChange={(next) => setPayload((current) => ({ ...current, ...next } as PetPayload))} />}
          </fieldset>
        </form>
      ) : error ? <p className="field-help workspace-content">Vuelve a tus fichas o inténtalo de nuevo.</p> : <p className="field-help workspace-content">Cargando ficha…</p>}
    </main>
  );
}

function SpaceCardFields({ subtype, space, linkedCardOptions, onChange }: {
  subtype: string;
  space: SpacePayload;
  linkedCardOptions: LinkedCardOption[];
  onChange: (next: SpacePayload) => void;
}) {
  const setField = <K extends keyof SpacePayload>(key: K, value: SpacePayload[K]) => onChange({ ...space, [key]: value });
  const home = subtype === "home";
  const business = subtype === "business";
  const plant = subtype === "plant";
  const addZone = () => setField("zones", [...space.zones, { id: crypto.randomUUID(), name: "", permission: "", instructions: "", restrictions: "", supplies: "" }]);
  const addIncident = () => setField("incident", [...space.incident, { id: crypto.randomUUID(), situation: "", action: "" }]);
  return <>
    {plant ? <section className="editor-section" aria-labelledby="plant-groups-title">
      <div className="section-heading"><div><h2 id="plant-groups-title">Plantas de este grupo</h2><p className="field-help">Añade cada planta por separado para conservar sus cuidados y precauciones.</p></div>
        <button className="small-action" disabled={space.plants.length >= 12} type="button" onClick={() => setField("plants", [...space.plants, { id: crypto.randomUUID(), name: "", species: "", location: "", light: "", precautions: "", supplies: "", care: [] }])}>Añadir planta</button></div>
      {space.plants.map((entry, index) => <fieldset className="repeat-card" key={entry.id}>
        <legend>Planta {index + 1}</legend><div className="field-grid">
          <label>Nombre<input maxLength={120} value={entry.name} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, name: event.target.value } : row))} /></label>
          <label>Especie (opcional)<input maxLength={160} value={entry.species} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, species: event.target.value } : row))} /></label>
          <label>Ubicación<input maxLength={240} placeholder="Por ejemplo, balcón, maceta izquierda" value={entry.location} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, location: event.target.value } : row))} /></label>
          <label>Luz o ubicación especial<input maxLength={240} value={entry.light} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, light: event.target.value } : row))} /></label>
          <label>Precauciones<textarea maxLength={500} rows={2} value={entry.precautions} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, precautions: event.target.value } : row))} /></label>
          <label>Dónde encontrar útiles<input maxLength={240} value={entry.supplies} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, supplies: event.target.value } : row))} /></label>
        </div>
        <div className="section-heading"><h3>Cuidados</h3><button className="small-action" disabled={entry.care.length >= 12} type="button" onClick={() => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: [...row.care, { id: crypto.randomUUID(), action: "", amount: null, unit: "", durationMinutes: null, day: "", frequency: "", time: "", notes: "" }] } : row))}>Añadir cuidado</button></div>
        {entry.care.map((care, careIndex) => <fieldset className="repeat-card" key={care.id}><legend>Cuidado {careIndex + 1}</legend>
          <div className="field-grid">
            <label>Acción<input maxLength={160} placeholder="Regar, podar, abonar…" value={care.action} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, action: event.target.value } : item) } : row))} /></label>
            <label>Cantidad<input min="0.01" max="100000" step="any" type="number" value={care.amount ?? ""} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, amount: event.target.value ? Number(event.target.value) : null } : item) } : row))} /></label>
            <label>Unidad<input maxLength={32} placeholder="ml, litros…" value={care.unit} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, unit: event.target.value } : item) } : row))} /></label>
            <label>Duración (minutos)<input min="1" max="1440" type="number" value={care.durationMinutes ?? ""} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, durationMinutes: event.target.value ? Number(event.target.value) : null } : item) } : row))} /></label>
            <label>Día o franja<input maxLength={100} value={care.day} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, day: event.target.value } : item) } : row))} /></label>
            <label>Frecuencia<input maxLength={160} placeholder="Cada dos días" value={care.frequency} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, frequency: event.target.value } : item) } : row))} /></label>
            <label>Momento del día<input maxLength={100} value={care.time} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, time: event.target.value } : item) } : row))} /></label>
            <label>Indicaciones<textarea maxLength={500} rows={2} value={care.notes} onChange={(event) => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.map((item) => item.id === care.id ? { ...item, notes: event.target.value } : item) } : row))} /></label>
          </div><button className="text-action danger-action" type="button" onClick={() => setField("plants", space.plants.map((row) => row.id === entry.id ? { ...row, care: row.care.filter((item) => item.id !== care.id) } : row))}>Quitar cuidado</button>
        </fieldset>)}
        <button className="text-action danger-action" type="button" onClick={() => setField("plants", space.plants.filter((row) => row.id !== entry.id))}>Quitar planta</button>
      </fieldset>)}
      {space.plants.length === 0 ? <p className="empty-inline">Aún no hay plantas en este grupo.</p> : null}
    </section> : null}

    {home || business ? <>
      <section className="editor-section" aria-labelledby="space-location-title">
        <h2 id="space-location-title">{home ? "Llegada a la vivienda" : "Identificación y llegada"}</h2>
        <label>Dirección (opcional)<input maxLength={300} value={space.location.address} onChange={(event) => setField("location", { ...space.location, address: event.target.value })} /></label>
        <label>Indicaciones para llegar<textarea maxLength={700} rows={3} value={space.location.arrival} onChange={(event) => setField("location", { ...space.location, arrival: event.target.value })} /></label>
      </section>
      <section className="editor-section" aria-labelledby="space-access-title">
        <h2 id="space-access-title">{home ? "Acceso a la vivienda" : "Llaves y alarma"}</h2>
        <p className="field-help">El código, la alarma y la ubicación de las llaves solo estarán disponibles al comenzar el relevo.</p>
        <label>Instrucciones de entrada<input maxLength={500} value={space.access.entryInstructions} onChange={(event) => setField("access", { ...space.access, entryInstructions: event.target.value })} /></label>
        <label>Código de entrada<input autoComplete="off" maxLength={120} value={space.access.code} onChange={(event) => setField("access", { ...space.access, code: event.target.value })} /></label>
        <label>Código de alarma<input autoComplete="off" maxLength={120} value={space.access.alarmCode} onChange={(event) => setField("access", { ...space.access, alarmCode: event.target.value })} /></label>
        <label>Dónde están las llaves<input maxLength={160} value={space.access.keyLocation} onChange={(event) => setField("access", { ...space.access, keyLocation: event.target.value })} /></label>
      </section>
    </> : null}

    {home ? <>
      <section className="editor-section">
        <h2>Instrucciones de la vivienda</h2>
        <label>Indicaciones generales<textarea maxLength={1000} rows={4} value={space.instructions} onChange={(event) => setField("instructions", event.target.value)} /></label>
      </section>
      <section className="editor-section">
        <div className="section-heading"><div><h2>Zonas de la vivienda</h2><p className="field-help">Cada zona se puede compartir por separado, por ejemplo solo el balcón.</p></div><button className="small-action" disabled={space.zones.length >= 12} type="button" onClick={addZone}>Añadir zona</button></div>
        {space.zones.map((zone, index) => <fieldset className="repeat-card" key={zone.id}><legend>Zona {index + 1}</legend>
          <label>Nombre<input maxLength={120} placeholder="Balcón, cocina…" value={zone.name} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, name: event.target.value } : item))} /></label>
          <label>Instrucciones<textarea maxLength={700} rows={3} value={zone.instructions} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, instructions: event.target.value } : item))} /></label>
          <label>Restricciones<input maxLength={500} value={zone.restrictions} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, restrictions: event.target.value } : item))} /></label>
          <label>Dónde encontrar cosas útiles<input maxLength={300} value={zone.supplies} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, supplies: event.target.value } : item))} /></label>
          <button className="text-action danger-action" type="button" onClick={() => setField("zones", space.zones.filter((item) => item.id !== zone.id))}>Quitar zona</button>
        </fieldset>)}
      </section>
      <section className="editor-section">
        <h2>Fichas relacionadas (opcional)</h2>
        <p className="field-help">Vincular una ficha ayuda a organizarla. No comparte su contenido ni concede acceso; selecciónala por separado al preparar un relevo.</p>
        {linkedCardOptions.map((card) => <label className="field-choice" key={card.id}>
          <input type="checkbox" checked={space.linkedCards.includes(card.id)} onChange={() => setField("linkedCards", space.linkedCards.includes(card.id) ? space.linkedCards.filter((id) => id !== card.id) : [...space.linkedCards, card.id])} />
          <span><strong>{card.name}</strong><small>{card.subtype === "plant" ? "Plantas" : "Mascota"}</small></span>
        </label>)}
        {linkedCardOptions.length === 0 ? <p className="empty-inline">No hay fichas propias de plantas o mascotas para vincular.</p> : null}
      </section>
    </> : null}

    {business ? <>
      <section className="editor-section">
        <h2>Apertura y cierre</h2>
        <label>Para abrir<textarea maxLength={1000} rows={3} value={space.opening} onChange={(event) => setField("opening", event.target.value)} /></label>
        <label>Para cerrar<textarea maxLength={1000} rows={3} value={space.closing} onChange={(event) => setField("closing", event.target.value)} /></label>
      </section>
      <section className="editor-section">
        <div className="section-heading"><div><h2>Zonas y permisos</h2><p className="field-help">Anota en qué zonas se puede entrar y cuáles tienen restricciones.</p></div><button className="small-action" disabled={space.zones.length >= 12} type="button" onClick={addZone}>Añadir zona</button></div>
        {space.zones.map((zone, index) => <fieldset className="repeat-card" key={zone.id}><legend>Zona {index + 1}</legend>
          <label>Nombre<input maxLength={120} value={zone.name} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, name: event.target.value } : item))} /></label>
          <label>Acceso permitido<input maxLength={300} value={zone.permission} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, permission: event.target.value } : item))} /></label>
          <label>Instrucciones<textarea maxLength={700} rows={3} value={zone.instructions} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, instructions: event.target.value } : item))} /></label>
          <label>Restricciones<input maxLength={500} value={zone.restrictions} onChange={(event) => setField("zones", space.zones.map((item) => item.id === zone.id ? { ...item, restrictions: event.target.value } : item))} /></label>
          <button className="text-action danger-action" type="button" onClick={() => setField("zones", space.zones.filter((item) => item.id !== zone.id))}>Quitar zona</button>
        </fieldset>)}
      </section>
      <section className="editor-section">
        <div className="section-heading"><div><h2>Equipos</h2><p className="field-help">Incluye solo las indicaciones necesarias para este encargo.</p></div><button className="small-action" disabled={space.equipment.length >= 12} type="button" onClick={() => setField("equipment", [...space.equipment, { id: crypto.randomUUID(), name: "", location: "", instructions: "", precautions: "" }])}>Añadir equipo</button></div>
        {space.equipment.map((equipment, index) => <fieldset className="repeat-card" key={equipment.id}><legend>Equipo {index + 1}</legend>
          <label>Equipo<input maxLength={160} value={equipment.name} onChange={(event) => setField("equipment", space.equipment.map((item) => item.id === equipment.id ? { ...item, name: event.target.value } : item))} /></label>
          <label>Ubicación<input maxLength={240} value={equipment.location} onChange={(event) => setField("equipment", space.equipment.map((item) => item.id === equipment.id ? { ...item, location: event.target.value } : item))} /></label>
          <label>Indicaciones<textarea maxLength={700} rows={3} value={equipment.instructions} onChange={(event) => setField("equipment", space.equipment.map((item) => item.id === equipment.id ? { ...item, instructions: event.target.value } : item))} /></label>
          <label>Precauciones<textarea maxLength={500} rows={2} value={equipment.precautions} onChange={(event) => setField("equipment", space.equipment.map((item) => item.id === equipment.id ? { ...item, precautions: event.target.value } : item))} /></label>
          <button className="text-action danger-action" type="button" onClick={() => setField("equipment", space.equipment.filter((item) => item.id !== equipment.id))}>Quitar equipo</button>
        </fieldset>)}
      </section>
    </> : null}

    {home || business ? <>
      <section className="editor-section">
        <div className="section-heading"><div><h2>Incidencias</h2><p className="field-help">Describe la situación y la acción indicada.</p></div><button className="small-action" disabled={space.incident.length >= 12} type="button" onClick={addIncident}>Añadir incidencia</button></div>
        {space.incident.map((incident, index) => <fieldset className="repeat-card" key={incident.id}><legend>Incidencia {index + 1}</legend>
          <label>Situación<input maxLength={300} value={incident.situation} onChange={(event) => setField("incident", space.incident.map((item) => item.id === incident.id ? { ...item, situation: event.target.value } : item))} /></label>
          <label>Qué hacer<textarea maxLength={700} rows={3} value={incident.action} onChange={(event) => setField("incident", space.incident.map((item) => item.id === incident.id ? { ...item, action: event.target.value } : item))} /></label>
          <button className="text-action danger-action" type="button" onClick={() => setField("incident", space.incident.filter((item) => item.id !== incident.id))}>Quitar incidencia</button>
        </fieldset>)}
      </section>
      <section className="editor-section">
        <h2>Contacto de referencia</h2>
        <div className="field-grid"><label>Nombre<input maxLength={120} value={space.contact.name} onChange={(event) => setField("contact", { ...space.contact, name: event.target.value })} /></label>
          <label>Teléfono<input maxLength={40} value={space.contact.phone} onChange={(event) => setField("contact", { ...space.contact, phone: event.target.value })} /></label>
          <label className="field-wide">Notas<textarea maxLength={500} rows={2} value={space.contact.notes} onChange={(event) => setField("contact", { ...space.contact, notes: event.target.value })} /></label></div>
      </section>
    </> : null}
  </>;
}

function ItemCardFields({ subtype, item, onChange }: { subtype: string; item: ItemPayload; onChange: (next: ItemPayload) => void }) {
  const vehicle = subtype === "vehicle";
  const objectCard = subtype === "object";
  const setField = <K extends keyof ItemPayload>(key: K, value: ItemPayload[K]) => onChange({ ...item, [key]: value });
  const documentField = (key: "registration" | "inspection" | "insurance", label: string) => <fieldset className="repeat-card" key={key}>
    <legend>{label}</legend><div className="field-grid">
      <label>Estado<select value={item.documents[key].status} onChange={(event) => setField("documents", { ...item.documents, [key]: { ...item.documents[key], status: event.target.value } })}>
        <option value="">Sin indicar</option><option value="present">Está en el vehículo</option><option value="absent">No está a bordo</option><option value="unknown">No lo sé</option>
      </select></label>
      <label>Dónde encontrarla<input maxLength={240} value={item.documents[key].location} onChange={(event) => setField("documents", { ...item.documents, [key]: { ...item.documents[key], location: event.target.value } })} /></label>
    </div>
  </fieldset>;
  return <>
    {vehicle ? <>
      <section className="editor-section"><h2>Identificación del vehículo</h2><div className="field-grid">
        <label>Tipo<input maxLength={80} placeholder="Coche, moto…" value={item.vehicleType} onChange={(event) => setField("vehicleType", event.target.value)} /></label>
        <label>Marca<input maxLength={100} value={item.make} onChange={(event) => setField("make", event.target.value)} /></label>
        <label>Modelo<input maxLength={120} value={item.model} onChange={(event) => setField("model", event.target.value)} /></label>
        <label>Matrícula (opcional)<input maxLength={24} autoComplete="off" value={item.plate} onChange={(event) => setField("plate", event.target.value)} /></label>
      </div></section>
      <section className="editor-section"><div className="section-heading"><div><h2>Cuidados habituales</h2><p className="field-help">Estas indicaciones se guardan en la ficha del vehículo.</p></div></div>
        <h3>Custodia</h3><div className="field-grid"><label>Dónde debe permanecer<input maxLength={300} value={item.custody.stayLocation} onChange={(event) => setField("custody", { ...item.custody, stayLocation: event.target.value })} /></label><label>Restricciones<input maxLength={500} value={item.custody.restrictions} onChange={(event) => setField("custody", { ...item.custody, restrictions: event.target.value })} /></label><label className="field-wide">Cuidados necesarios<textarea maxLength={700} rows={2} value={item.custody.care} onChange={(event) => setField("custody", { ...item.custody, care: event.target.value })} /></label><label>Contacto si surge algo<input maxLength={240} value={item.custody.contact} onChange={(event) => setField("custody", { ...item.custody, contact: event.target.value })} /></label></div>
        <h3>Conducción</h3><div className="field-grid"><label>Indicaciones de manejo<textarea maxLength={700} rows={2} value={item.driving.instructions} onChange={(event) => setField("driving", { ...item.driving, instructions: event.target.value })} /></label><label>Combustible o carga<input maxLength={160} value={item.driving.fuelOrCharge} onChange={(event) => setField("driving", { ...item.driving, fuelOrCharge: event.target.value })} /></label><label>Repostar o recargar<input maxLength={500} value={item.driving.refueling} onChange={(event) => setField("driving", { ...item.driving, refueling: event.target.value })} /></label></div>
        <h3>Documentación a bordo</h3><p className="field-help">Elige «No lo sé» si no has comprobado si está en el vehículo.</p>{documentField("registration", "Permiso de circulación")}{documentField("inspection", "Documentación de ITV")}{documentField("insurance", "Documentación del seguro")}
        <h3>Asistencia</h3><div className="field-grid"><label>Contacto de la persona propietaria<input maxLength={80} value={item.assistance.owner} onChange={(event) => setField("assistance", { ...item.assistance, owner: event.target.value })} /></label><label>Seguro o asistencia<input maxLength={80} value={item.assistance.provider} onChange={(event) => setField("assistance", { ...item.assistance, provider: event.target.value })} /></label></div>
      </section>
    </> : null}
    {objectCard ? <>
      <section className="editor-section"><div className="section-heading"><div><h2>Componentes</h2><p className="field-help">La lista pertenece a la ficha y se conserva en préstamos posteriores.</p></div><button className="small-action" disabled={item.components.length >= 12} type="button" onClick={() => setField("components", [...item.components, { id: crypto.randomUUID(), name: "", location: "" }])}>Añadir componente</button></div>
        {item.components.map((part, index) => <fieldset className="repeat-card" key={part.id}><legend>Componente {index + 1}</legend><div className="field-grid"><label>Elemento<input maxLength={160} value={part.name} onChange={(event) => setField("components", item.components.map((row) => row.id === part.id ? { ...row, name: event.target.value } : row))} /></label><label>Dónde está<input maxLength={240} value={part.location} onChange={(event) => setField("components", item.components.map((row) => row.id === part.id ? { ...row, location: event.target.value } : row))} /></label></div><button className="text-action danger-action" type="button" onClick={() => setField("components", item.components.filter((row) => row.id !== part.id))}>Quitar componente</button></fieldset>)}
      </section>
      <section className="editor-section"><h2>Uso e incidencias</h2><label>Instrucciones de uso<textarea maxLength={700} rows={3} value={item.use.instructions} onChange={(event) => setField("use", { ...item.use, instructions: event.target.value })} /></label><div className="field-grid"><label>Precauciones<textarea maxLength={500} rows={2} value={item.use.precautions} onChange={(event) => setField("use", { ...item.use, precautions: event.target.value })} /></label><label>Restricciones<textarea maxLength={500} rows={2} value={item.use.restrictions} onChange={(event) => setField("use", { ...item.use, restrictions: event.target.value })} /></label></div><label>Qué hacer ante una incidencia<textarea maxLength={700} rows={2} value={item.incident.action} onChange={(event) => setField("incident", { ...item.incident, action: event.target.value })} /></label><label>Contacto<textarea maxLength={240} value={item.incident.contact} onChange={(event) => setField("incident", { ...item.incident, contact: event.target.value })} /></label></section>
    </> : null}
    {!vehicle && !objectCard ? <>
      <section className="editor-section"><h2>Descripción y encargo</h2><label>Descripción (opcional)<textarea maxLength={1000} rows={3} value={item.description} onChange={(event) => setField("description", event.target.value)} /></label><label>Instrucciones<textarea maxLength={1000} rows={4} value={item.instructions} onChange={(event) => setField("instructions", event.target.value)} /></label><div className="field-grid"><label>Día<input maxLength={100} value={item.day} onChange={(event) => setField("day", event.target.value)} /></label><label>Franja o pauta<input maxLength={160} value={item.time} onChange={(event) => setField("time", event.target.value)} /></label><label>Ubicación<input maxLength={300} value={item.location} onChange={(event) => setField("location", event.target.value)} /></label><label>Precauciones<input maxLength={500} value={item.precautions} onChange={(event) => setField("precautions", event.target.value)} /></label></div></section>
      <section className="editor-section"><div className="section-heading"><h2>Lista informativa</h2><button className="small-action" disabled={item.list.length >= 12} type="button" onClick={() => setField("list", [...item.list, ""])}>Añadir elemento</button></div>{item.list.map((entry, index) => <div className="field-grid" key={`list-${index}`}><label>Elemento {index + 1}<input maxLength={200} value={entry} onChange={(event) => setField("list", item.list.map((row, i) => i === index ? event.target.value : row))} /></label><button className="text-action danger-action" type="button" onClick={() => setField("list", item.list.filter((_, i) => i !== index))}>Quitar</button></div>)}</section>
      <section className="editor-section"><h2>Contactos del encargo</h2><div className="field-grid"><label>Nombre<input maxLength={120} value={item.contacts[0]?.name ?? ""} onChange={(event) => setField("contacts", [{ id: item.contacts[0]?.id ?? crypto.randomUUID(), name: event.target.value, phone: item.contacts[0]?.phone ?? "", purpose: item.contacts[0]?.purpose ?? "" }])} /></label><label>Teléfono<input maxLength={40} value={item.contacts[0]?.phone ?? ""} onChange={(event) => setField("contacts", [{ id: item.contacts[0]?.id ?? crypto.randomUUID(), name: item.contacts[0]?.name ?? "", phone: event.target.value, purpose: item.contacts[0]?.purpose ?? "" }])} /></label><label>Motivo<input maxLength={200} value={item.contacts[0]?.purpose ?? ""} onChange={(event) => setField("contacts", [{ id: item.contacts[0]?.id ?? crypto.randomUUID(), name: item.contacts[0]?.name ?? "", phone: item.contacts[0]?.phone ?? "", purpose: event.target.value }])} /></label></div></section>
    </> : null}
  </>;
}
