"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type CardSummary = { id: string; category: "pet" | "person" | "space" | "item"; name: string; subtype: string; revision: number; updatedAt: string; permission: "owner" | "read" | "edit" };

export default function CardsPage() {
  const [cards, setCards] = useState<CardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${apiBase}/cards`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.replace("/acceso");
          return;
        }
        if (!response.ok) throw new Error("No se han podido cargar tus fichas.");
        setCards(await response.json() as CardSummary[]);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "No se han podido cargar tus fichas."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="back-link" href="/cuenta">Pasa el Testigo</Link>
        <p className="eyebrow">Tus fichas</p>
        <h1>Personas, animales, espacios y préstamos</h1>
        <p className="description">Guarda aquí indicaciones reutilizables para personas, mascotas, espacios, vehículos y objetos; después eliges qué compartir en cada relevo.</p>
      </header>
      <section className="workspace-content" aria-live="polite" aria-busy={loading}>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {loading ? <p className="field-help">Cargando fichas…</p> : null}
        {!loading && cards.length === 0 ? (
          <div className="empty-state">
            <h2>Aún no tienes fichas</h2>
            <p className="field-help">Empieza con una ficha de mascota o persona. Puedes completar los bloques poco a poco.</p>
            <Link className="primary-action" href="/fichas/nueva">Crear ficha</Link>
          </div>
        ) : null}
        {cards.length > 0 ? (
          <ul className="card-list">
            {cards.map((card) => (
              <li key={card.id}>
                <Link className="card-link" href={`/fichas/${card.id}`}>
                  <span className="card-icon" aria-hidden="true">{card.category === "person" ? "👤" : card.category === "space" ? "🏠" : card.category === "item" ? "📦" : "🐾"}</span>
                  <span><strong>{card.name}</strong><small>{card.category === "person" ? card.subtype === "child" ? "Persona · niño o niña" : card.subtype === "older_adult" ? "Persona · persona mayor" : "Persona · adulta" : card.category === "space" ? `Espacio · ${card.subtype === "plant" ? "plantas y jardín" : card.subtype === "home" ? "vivienda" : "local"}` : card.category === "item" ? `Encargo · ${card.subtype === "vehicle" ? "vehículo" : card.subtype === "object" ? "objeto o equipo" : "otro"}` : `Mascota · ${card.subtype === "dog" ? "perro" : card.subtype === "cat" ? "gato" : "otra mascota"}`} · {card.permission === "owner" ? "Titular" : card.permission === "edit" ? "Puede editar" : "Solo consulta"}</small></span>
                  <span className="card-arrow" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {cards.length > 0 ? <div className="actions">{cards.some((card) => card.permission === "owner") ? <Link className="primary-action" href="/relevos/nuevo">Preparar un relevo</Link> : null}<Link className="secondary-action" href="/fichas/nueva">Crear otra ficha</Link></div> : null}
      </section>
    </main>
  );
}
