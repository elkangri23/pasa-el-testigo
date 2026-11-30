"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type Draft = { id: string; startsAt: string; endsAt: string; timeZone: string; revision: number; cardIds: string[]; recipients: { name: string; email: string }[] };

function displayDate(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(instant));
}

export default function HandoffsPage() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${apiBase}/handoffs`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { window.location.replace("/acceso"); return; }
        if (!response.ok) throw new Error("No se han podido cargar los borradores.");
        setDrafts(await response.json() as Draft[]);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "No se han podido cargar los borradores."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="back-link" href="/fichas">← Mis fichas</Link>
        <p className="eyebrow">Relevos</p>
        <h1>Prepara un relevo</h1>
        <p className="description">Elige qué fichas necesita la otra persona y cuándo estará vigente el relevo.</p>
      </header>
      <section className="workspace-content" aria-busy={loading}>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {loading ? <p className="field-help">Cargando borradores…</p> : null}
        {!loading && drafts.length === 0 ? <div className="empty-state"><h2>No hay borradores</h2><p className="field-help">Un borrador se puede reabrir y seguir completando antes de compartirlo.</p></div> : null}
        {drafts.length ? <ul className="card-list">{drafts.map((draft) => (
          <li key={draft.id}><Link className="card-link" href={`/relevos/${draft.id}`}>
            <span className="card-icon" aria-hidden="true">↗</span>
            <span><strong>{draft.recipients.length ? draft.recipients.map((recipient) => recipient.name).join(" y ") : "Borrador sin destinatarios"}</strong><small>{displayDate(draft.startsAt, draft.timeZone)} · {draft.cardIds.length} {draft.cardIds.length === 1 ? "ficha" : "fichas"}</small></span>
            <span className="card-arrow" aria-hidden="true">›</span>
          </Link></li>
        ))}</ul> : null}
        <Link className="primary-action" href="/relevos/nuevo">Nuevo relevo puntual</Link>
      </section>
    </main>
  );
}
