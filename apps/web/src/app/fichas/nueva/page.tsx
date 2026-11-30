"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function NewCardPage() {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<"pet" | "person" | "space">("pet");
  const [subtype, setSubtype] = useState("dog");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function createCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${apiBase}/cards`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          subtype,
          payload: category === "pet"
            ? { name, feeding: [], walks: [], leashLocation: "", veterinarians: {} }
            : category === "person" ? { name, preferredName: "", profile: {} }
              : { name, location: {}, access: {}, plants: [], zones: [], instructions: "", opening: "", closing: "", equipment: [], incident: [], contact: {}, linkedCards: [] }
        })
      });
      if (response.status === 401) {
        window.location.replace("/acceso");
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { message?: string };
        throw new Error(body.message ?? "No se ha podido crear la ficha.");
      }
      const card = await response.json() as { id: string };
      window.location.assign(`/fichas/${card.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se ha podido crear la ficha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <Link className="back-link" href="/fichas">← Tus fichas</Link>
        <p className="eyebrow">Nueva ficha</p>
        <h1 id="page-title">¿De quién nos ocupamos?</h1>
        <p className="field-help">Elige una plantilla. Solo el nombre es obligatorio; podrás completar el resto poco a poco.</p>
        <form className="auth-form" onSubmit={createCard}>
          <label htmlFor="name">Nombre</label>
          <input autoComplete="off" autoFocus id="name" maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} />
          <label htmlFor="category">Tipo de ficha</label>
          <select id="category" value={category} onChange={(event) => {
            const nextCategory = event.target.value as "pet" | "person" | "space";
            setCategory(nextCategory);
            setSubtype(nextCategory === "pet" ? "dog" : nextCategory === "person" ? "adult" : "plant");
          }}>
            <option value="pet">Mascota</option>
            <option value="person">Persona</option>
            <option value="space">Espacio</option>
          </select>
          <label htmlFor="subtype">Plantilla</label>
          <select id="subtype" value={subtype} onChange={(event) => setSubtype(event.target.value)}>
            {category === "pet" ? <>
              <option value="dog">Perro</option>
              <option value="cat">Gato</option>
              <option value="other">Otra mascota</option>
            </> : category === "person" ? <>
              <option value="adult">Persona adulta</option>
              <option value="older_adult">Persona mayor</option>
              <option value="child">Niño o niña</option>
            </> : <>
              <option value="plant">Plantas y jardín</option>
              <option value="home">Vivienda</option>
              <option value="business">Local</option>
            </>}
          </select>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <button className="primary-action" disabled={busy} type="submit">{busy ? "Creando…" : "Crear ficha"}</button>
        </form>
      </section>
    </main>
  );
}
