"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${apiBase}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password })
      });
      if (!response.ok) throw new Error("No se ha podido iniciar sesión con esos datos.");
      window.location.assign("/cuenta");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se ha podido iniciar sesión.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Cuenta del creador</p>
        <h1 id="page-title">Inicia sesión</h1>
        <form className="auth-form" onSubmit={signIn}>
          <label htmlFor="email">Correo electrónico</label>
          <input autoComplete="email" id="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="password">Contraseña</label>
          <input autoComplete="current-password" id="password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <button className="primary-action" disabled={busy} type="submit">{busy ? "Comprobando…" : "Entrar"}</button>
        </form>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <p className="auth-switch">¿Aún no tienes cuenta? <Link href="/crear-cuenta">Crea una cuenta</Link></p>
      </section>
    </main>
  );
}
