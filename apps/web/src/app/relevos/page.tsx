"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type Handoff = { id: string; startsAt: string; endsAt: string; timeZone: string; status: "draft" | "published" | "cancelled"; state: "draft" | "upcoming" | "active" | "completed"; cardCount: number; recipientCount: number; pendingReceipts: number };
type Tab = Handoff["state"] | "all";
const tabs: Array<{ id: Tab; label: string }> = [
  { id: "draft", label: "Borradores" }, { id: "upcoming", label: "Próximos" }, { id: "active", label: "Activos" }, { id: "completed", label: "Completados" }, { id: "all", label: "Todos" }
];

function displayDate(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(instant));
}

export default function HandoffsPage() {
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [tab, setTab] = useState<Tab>("draft");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${apiBase}/handoffs/summary`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { window.location.replace("/acceso"); return; }
        if (!response.ok) throw new Error("No se han podido cargar los relevos.");
        setHandoffs(await response.json() as Handoff[]);
      })
      .catch((caught) => setError(userFacingError(caught, "No se han podido cargar los relevos.")))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => tab === "all" ? handoffs : handoffs.filter((handoff) => handoff.state === tab), [handoffs, tab]);
  const count = (state: Handoff["state"]) => handoffs.filter((handoff) => handoff.state === state).length;

  return <main className="workspace-page" id="workspace-main" tabIndex={-1}>
    <header className="workspace-header">
      <p className="eyebrow">Relevos</p><h1>Tus relevos</h1>
      <p className="description">Revisa borradores, próximos cuidados, relevos en curso y los que ya terminaron.</p>
    </header>
    <section className="workspace-content" aria-busy={loading}>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="handoff-tabs" role="group" aria-label="Filtrar relevos">
        {tabs.map((item) => <button key={item.id} type="button" aria-pressed={tab === item.id} className={tab === item.id ? "primary-action" : "secondary-action"} onClick={() => setTab(item.id)}>
          {item.label}{item.id !== "all" ? ` (${count(item.id)})` : ` (${handoffs.length})`}
        </button>)}
      </div>
      {loading ? <p className="field-help" role="status">Cargando relevos…</p> : null}
      {!loading && !visible.length ? <div className="empty-state"><h2>{tab === "draft" ? "No hay borradores" : `No hay relevos ${tab === "all" ? "todavía" : tabs.find((item) => item.id === tab)?.label.toLowerCase()}`}</h2><p className="field-help">Un borrador se puede reabrir y continuar antes de compartirlo.</p></div> : null}
      {visible.length ? <ul className="card-list">{visible.map((handoff) => {
        const title = handoff.state === "draft" ? "Borrador" : handoff.state === "upcoming" ? "Próximo" : handoff.state === "active" ? "En curso" : handoff.status === "cancelled" ? "Cancelado" : "Completado";
        const details = <><span className="card-icon" aria-hidden="true">⇄</span><span><strong>{title}</strong><small>{displayDate(handoff.startsAt, handoff.timeZone)} · {handoff.cardCount} {handoff.cardCount === 1 ? "ficha" : "fichas"} · {handoff.recipientCount} {handoff.recipientCount === 1 ? "destinatario" : "destinatarios"}{handoff.pendingReceipts ? ` · ${handoff.pendingReceipts} confirmación${handoff.pendingReceipts === 1 ? "" : "es"} pendiente${handoff.pendingReceipts === 1 ? "" : "s"}` : ""}</small></span><span className="card-arrow" aria-hidden="true">{handoff.state === "draft" ? "›" : ""}</span></>;
        return <li key={handoff.id}>{handoff.state === "draft" ? <Link className="card-link" href={`/relevos/${handoff.id}`}>{details}</Link> : <div className="card-link handoff-summary-row">{details}</div>}</li>;
      })}</ul> : null}
      <Link className="primary-action" href="/relevos/nuevo">Nuevo relevo puntual</Link>
    </section>
  </main>;
}
