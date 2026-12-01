"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type CardSummary = { id: string; category: "pet" | "person" | "space" | "item"; name: string; subtype: string; revision: number; updatedAt: string; permission: "owner" | "read" | "edit"; archivedAt: string | null };
type DeletionImpact = { id: string; revision: number; handoffs: number; activeInvitations: number; hasPhoto: boolean; impactToken: string };
type FocusAfterArchive = { kind: "card"; id: string } | { kind: "type-filter" };

export default function CardsPage() {
  const [cards, setCards] = useState<CardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [pendingDelete, setPendingDelete] = useState<DeletionImpact | null>(null);
  const [busyCard, setBusyCard] = useState("");
  const [focusAfterArchive, setFocusAfterArchive] = useState<FocusAfterArchive | null>(null);

  async function loadCards() {
    const response = await fetch(`${apiBase}/cards?includeArchived=true`, { credentials: "include", cache: "no-store" });
    if (response.status === 401) {
      window.location.replace("/acceso");
      return;
    }
    if (!response.ok) throw new Error("No se han podido cargar tus fichas.");
    setCards(await response.json() as CardSummary[]);
  }

  useEffect(() => {
    loadCards()
      .catch((caught) => setError(userFacingError(caught, "No se han podido cargar tus fichas.")))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!focusAfterArchive) return;
    const target = focusAfterArchive.kind === "type-filter"
      ? document.getElementById("card-type-filter")
      : document.getElementById(`card-row-${focusAfterArchive.id}`)?.querySelector<HTMLElement>("a.card-link, .card-management button");
    (target ?? document.getElementById("card-type-filter"))?.focus();
    setFocusAfterArchive(null);
  }, [cards, focusAfterArchive]);

  async function changeArchiveState(card: CardSummary, restoreFocus: boolean) {
    const index = visibleCards.findIndex((visibleCard) => visibleCard.id === card.id);
    const nextCard = visibleCards[index + 1] ?? visibleCards[index - 1];
    setBusyCard(card.id); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/${card.archivedAt ? "restore" : "archive"}`, { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("No se ha podido actualizar el estado de la ficha.");
      await loadCards();
      setNotice(card.archivedAt ? "Ficha recuperada." : "Ficha archivada. Los relevos ya preparados siguen disponibles.");
      if (restoreFocus) setFocusAfterArchive(nextCard ? { kind: "card", id: nextCard.id } : { kind: "type-filter" });
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido actualizar el estado de la ficha."));
    } finally { setBusyCard(""); }
  }

  async function reviewDeletion(card: CardSummary) {
    setBusyCard(card.id); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/deletion-impact`, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("No se ha podido calcular el impacto del borrado.");
      setPendingDelete(await response.json() as DeletionImpact);
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido calcular el impacto del borrado."));
    } finally { setBusyCard(""); }
  }

  async function confirmDeletion(card: CardSummary) {
    if (!pendingDelete || pendingDelete.id !== card.id) return;
    setBusyCard(card.id); setError("");
    try {
      const response = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}`, {
        method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: pendingDelete.revision, impactToken: pendingDelete.impactToken })
      });
      if (response.status === 409) {
        setPendingDelete(null);
        throw new Error("Los relevos o la ficha cambiaron. Revisa otra vez el impacto antes de confirmar.");
      }
      if (!response.ok) throw new Error("No se ha podido eliminar la ficha.");
      setPendingDelete(null);
      setCards((previous) => previous.filter((item) => item.id !== card.id));
      setNotice("Ficha y fotos eliminadas. Los relevos afectados ya no incluyen esta ficha.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido eliminar la ficha."));
    } finally { setBusyCard(""); }
  }

  const visibleCards = cards.filter((card) => Boolean(card.archivedAt) === showArchived && (typeFilter === "all" || card.category === typeFilter));

  return (
    <main className="workspace-page" id="workspace-main" tabIndex={-1}>
      <header className="workspace-header">
        <Link className="back-link" href="/cuenta">Pasa el Testigo</Link>
        <p className="eyebrow">Tus fichas</p>
        <h1>Personas, animales, espacios y préstamos</h1>
        <p className="description">Guarda aquí indicaciones reutilizables para personas, mascotas, espacios, vehículos y objetos; después eliges qué compartir en cada relevo.</p>
      </header>
      <section className="workspace-content" aria-live="polite" aria-busy={loading}>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {notice ? <p className="success-message" role="status">{notice}</p> : null}
        <div className="actions card-filter-actions">
          <button className={showArchived ? "secondary-action" : "primary-action"} type="button" aria-pressed={!showArchived} onClick={() => { setShowArchived(false); setPendingDelete(null); }}>Fichas activas</button>
          <button className={showArchived ? "primary-action" : "secondary-action"} type="button" aria-pressed={showArchived} onClick={() => { setShowArchived(true); setPendingDelete(null); }}>Archivadas</button>
        </div>
        <label className="card-type-filter">Filtrar por tipo
          <select id="card-type-filter" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">Todos los tipos</option><option value="person">Personas</option><option value="pet">Mascotas</option><option value="space">Espacios</option><option value="item">Encargos y préstamos</option>
          </select>
        </label>
        {loading ? <p className="field-help">Cargando fichas…</p> : null}
        {!loading && visibleCards.length === 0 ? (
          <div className="empty-state">
            <h2>{showArchived ? "No hay fichas archivadas" : typeFilter !== "all" ? `No hay fichas de ${typeFilter === "pet" ? "mascotas" : typeFilter === "person" ? "personas" : typeFilter === "space" ? "espacios" : "encargos y préstamos"}` : cards.length ? "No hay fichas activas" : "Aún no tienes fichas"}</h2>
            <p className="field-help">{showArchived ? "Las fichas que archives aparecerán aquí y podrás recuperarlas." : typeFilter !== "all" ? "Prueba otra categoría o crea una ficha nueva para este tipo." : "Empieza con una ficha de mascota o persona. Puedes completar los bloques poco a poco."}</p>
            {!showArchived ? <Link className="primary-action" href="/fichas/nueva">Crear ficha</Link> : null}
          </div>
        ) : null}
        {visibleCards.length > 0 ? (
          <ul className="card-list">
            {visibleCards.map((card) => (
              <li id={`card-row-${card.id}`} key={card.id} className={card.archivedAt ? "archived-card" : ""}>
                <div className="card-entry">
                  {card.archivedAt ? <div className="card-link" aria-disabled="true">
                    <span className="card-icon" aria-hidden="true">{card.category === "person" ? "👤" : card.category === "space" ? "🏠" : card.category === "item" ? "📦" : "🐾"}</span>
                    <span><strong>{card.name}</strong><small>{card.category === "person" ? card.subtype === "child" ? "Persona · niño o niña" : card.subtype === "older_adult" ? "Persona · persona mayor" : "Persona · adulta" : card.category === "space" ? `Espacio · ${card.subtype === "plant" ? "plantas y jardín" : card.subtype === "home" ? "vivienda" : "local"}` : card.category === "item" ? `Encargo · ${card.subtype === "vehicle" ? "vehículo" : card.subtype === "object" ? "objeto o equipo" : "otro"}` : `Mascota · ${card.subtype === "dog" ? "perro" : card.subtype === "cat" ? "gato" : "otra mascota"}`} · {card.permission === "owner" ? "Titular" : card.permission === "edit" ? "Puede editar" : "Solo consulta"}{card.archivedAt ? " · Archivada" : ""}</small></span>
                    <span className="card-arrow" aria-hidden="true">›</span>
                  </div> : <Link className="card-link" href={`/fichas/${card.id}`}>
                    <span className="card-icon" aria-hidden="true">{card.category === "person" ? "👤" : card.category === "space" ? "🏠" : card.category === "item" ? "📦" : "🐾"}</span>
                    <span><strong>{card.name}</strong><small>{card.category === "person" ? card.subtype === "child" ? "Persona · niño o niña" : card.subtype === "older_adult" ? "Persona · persona mayor" : "Persona · adulta" : card.category === "space" ? `Espacio · ${card.subtype === "plant" ? "plantas y jardín" : card.subtype === "home" ? "vivienda" : "local"}` : card.category === "item" ? `Encargo · ${card.subtype === "vehicle" ? "vehículo" : card.subtype === "object" ? "objeto o equipo" : "otro"}` : `Mascota · ${card.subtype === "dog" ? "perro" : card.subtype === "cat" ? "gato" : "otra mascota"}`} · {card.permission === "owner" ? "Titular" : card.permission === "edit" ? "Puede editar" : "Solo consulta"}</small></span>
                    <span className="card-arrow" aria-hidden="true">›</span>
                  </Link>}
                  {card.permission === "owner" ? <div className="card-management">
                    <button className="text-action" type="button" disabled={busyCard === card.id} onClick={(event) => void changeArchiveState(card, event.currentTarget.matches(":focus-visible"))}>{card.archivedAt ? "Recuperar" : "Archivar"}</button>
                    <button className="text-action danger-action" type="button" disabled={busyCard === card.id} onClick={() => void reviewDeletion(card)}>Eliminar…</button>
                  </div> : null}
                  {pendingDelete?.id === card.id ? <section className="delete-impact" aria-label="Impacto de eliminar la ficha" role="group">
                    <h3>Revisa el impacto antes de eliminar</h3>
                    <ul>
                      <li>{pendingDelete.handoffs} {pendingDelete.handoffs === 1 ? "relevo afectado" : "relevos afectados"}</li>
                      <li>{pendingDelete.activeInvitations} {pendingDelete.activeInvitations === 1 ? "destinatario con acceso vigente" : "destinatarios con acceso vigente"}</li>
                      <li>{pendingDelete.hasPhoto ? "Se eliminará también la foto asociada." : "No hay fotos asociadas."}</li>
                    </ul>
                    <p>Se retirará esta ficha y sus versiones de esos relevos. Las demás fichas compartidas seguirán disponibles. Si era la única, se terminará el acceso al relevo.</p>
                    <div className="actions"><button className="danger-button" type="button" disabled={busyCard === card.id} onClick={() => void confirmDeletion(card)}>Eliminar ficha definitivamente</button><button className="secondary-action" type="button" onClick={() => setPendingDelete(null)}>Cancelar</button></div>
                  </section> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {visibleCards.length > 0 && !showArchived ? <div className="actions">{visibleCards.some((card) => card.permission === "owner") ? <Link className="primary-action" href="/relevos/nuevo">Preparar un relevo</Link> : null}<Link className="secondary-action" href="/fichas/nueva">Crear otra ficha</Link></div> : null}
      </section>
    </main>
  );
}
