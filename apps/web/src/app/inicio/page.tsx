"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type CardSummary = { id: string; category: string; name: string; permission: string };
type HandoffSummary = { id: string; startsAt: string; endsAt: string; timeZone: string; state: "draft" | "upcoming" | "active" | "completed"; cardCount: number; recipientCount: number; pendingReceipts: number };

function displayDate(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(instant));
}

export default function DashboardPage() {
  const [cards, setCards] = useState<CardSummary[]>([]);
  const [handoffs, setHandoffs] = useState<HandoffSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${apiBase}/sessions/current`, { credentials: "include", cache: "no-store" }),
      fetch(`${apiBase}/cards`, { credentials: "include", cache: "no-store" }),
      fetch(`${apiBase}/handoffs/summary`, { credentials: "include", cache: "no-store" })
    ]).then(async ([session, cardResponse, handoffResponse]) => {
      if (session.status === 401) { window.location.replace("/acceso"); return; }
      if (!session.ok || !cardResponse.ok || !handoffResponse.ok) throw new Error("No se ha podido cargar el resumen.");
      const [nextCards, nextHandoffs] = await Promise.all([cardResponse.json(), handoffResponse.json()]) as [CardSummary[], HandoffSummary[]];
      if (active) { setCards(nextCards); setHandoffs(nextHandoffs); }
    }).catch((caught) => { if (active) setError(userFacingError(caught, "No se ha podido cargar el resumen.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const relevantHandoffs = handoffs.filter((item) => item.state === "upcoming" || item.state === "active").slice(0, 4);
  const pending = handoffs.filter((item) => item.pendingReceipts > 0 && item.state !== "completed");
  const cardCountByCategory = cards.reduce<Record<string, number>>((counts, card) => ({ ...counts, [card.category]: (counts[card.category] ?? 0) + 1 }), {});

  return <main className="workspace-page" id="workspace-main" tabIndex={-1}>
    <header className="workspace-header"><p className="eyebrow">Inicio</p><h1>Tu resumen</h1><p className="description">Próximos relevos, confirmaciones y acceso rápido a tus fichas.</p></header>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {loading ? <p className="field-help" role="status">Cargando resumen…</p> : null}
    {!loading && pending.length ? <section className="dashboard-section" aria-labelledby="pending-title"><h2 id="pending-title">Confirmaciones pendientes</h2><ul className="dashboard-list">{pending.map((handoff) => <li key={handoff.id}><div><strong>{handoff.pendingReceipts} {handoff.pendingReceipts === 1 ? "recepción pendiente" : "recepciones pendientes"}</strong><span>Relevo del {displayDate(handoff.startsAt, handoff.timeZone)}</span></div></li>)}</ul></section> : null}
    {!loading && relevantHandoffs.length ? <section className="dashboard-section" aria-labelledby="upcoming-title"><h2 id="upcoming-title">Próximos relevos</h2><ul className="dashboard-list">{relevantHandoffs.map((handoff) => <li key={handoff.id}><div><strong>{handoff.state === "active" ? "En curso" : "Próximo"}</strong><span>{displayDate(handoff.startsAt, handoff.timeZone)} · {handoff.cardCount} {handoff.cardCount === 1 ? "ficha" : "fichas"} · {handoff.recipientCount} {handoff.recipientCount === 1 ? "destinatario" : "destinatarios"}</span></div></li>)}</ul></section> : null}
    {!loading && !cards.length && !handoffs.length ? <section className="empty-state"><h2>Empieza con una ficha</h2><p className="field-help">Añade las indicaciones que después compartirás para un relevo.</p><Link className="primary-action" href="/fichas/nueva">Crear ficha</Link></section> : null}
    {!loading && cards.length ? <section className="dashboard-section" aria-labelledby="cards-title"><h2 id="cards-title">Tus fichas</h2><p>{cards.length} {cards.length === 1 ? "ficha" : "fichas"} · {cardCountByCategory.pet ?? 0} mascotas · {cardCountByCategory.person ?? 0} personas · {cardCountByCategory.space ?? 0} espacios · {cardCountByCategory.item ?? 0} encargos</p><Link className="secondary-action" href="/fichas">Ver fichas</Link></section> : null}
    <div className="actions"><Link className="primary-action" href="/relevos/nuevo">Preparar un relevo</Link><Link className="secondary-action" href="/relevos">Ver todos los relevos</Link></div>
  </main>;
}
