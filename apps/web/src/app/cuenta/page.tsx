"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function AccountPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${apiBase}/sessions/current`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          window.location.replace("/acceso");
          return;
        }
        const account = (await response.json()) as { email: string };
        setEmail(account.email);
        setLoading(false);
      })
      .catch(() => window.location.replace("/acceso"));
  }, []);

  async function signOut() {
    setError("");
    try {
      const response = await fetch(`${apiBase}/sessions/current`, {
        method: "DELETE",
        credentials: "include"
      });
      if (!response.ok) throw new Error("No se pudo cerrar la sesión. Inténtalo de nuevo.");
      window.location.assign("/acceso");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo cerrar la sesión.");
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title" aria-busy={loading}>
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Tu cuenta</p>
        <h1 id="page-title">{loading ? "Comprobando sesión…" : "Ya puedes empezar"}</h1>
        {!loading ? <p className="description">Sesión iniciada como <strong>{email}</strong>.</p> : null}
        {!loading ? <p className="setup-note">Empieza por una ficha y completa cada indicación cuando la necesites.</p> : null}
        {!loading ? <Link className="primary-action account-action" href="/fichas">Ir a mis fichas</Link> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {!loading ? <button className="secondary-action" onClick={signOut} type="button">Cerrar sesión</button> : null}
      </section>
    </main>
  );
}
