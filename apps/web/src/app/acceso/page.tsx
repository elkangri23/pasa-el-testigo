"use client";

import Link from "next/link";
import { startAuthentication } from "@simplewebauthn/browser";
import { FormEvent, useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(false);

  useEffect(() => {
    fetch(`${apiBase}/accounts/google/availability`, { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { available?: boolean }) => setGoogleAvailable(result.available === true))
      .catch(() => setGoogleAvailable(false));
    if (new URLSearchParams(window.location.search).has("authError")) setError("No se ha podido completar el acceso con ese método. Vuelve a intentarlo.");
  }, []);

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

  async function signInWithPasskey() {
    setBusy(true); setError("");
    try {
      const optionsResponse = await fetch(`${apiBase}/accounts/passkeys/login/options`, { method: "POST", cache: "no-store" });
      if (!optionsResponse.ok) throw new Error("No se ha podido iniciar el acceso con passkey.");
      const flow = await optionsResponse.json() as { flowId: string; options: Parameters<typeof startAuthentication>[0]["optionsJSON"] };
      const assertion = await startAuthentication({ optionsJSON: flow.options });
      const verification = await fetch(`${apiBase}/accounts/passkeys/login/verify`, {
        method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flowId: flow.flowId, response: assertion })
      });
      if (!verification.ok) throw new Error("No se ha podido iniciar sesión con esa passkey.");
      window.location.assign("/inicio");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se ha podido iniciar sesión con passkey.");
    } finally { setBusy(false); }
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
        <div className="auth-alternatives">
          <button className="secondary-action" disabled={busy} onClick={() => void signInWithPasskey()} type="button">Entrar con passkey</button>
          {googleAvailable ? <a className="secondary-action" href={`${apiBase}/accounts/google/start?intent=login`}>Continuar con Google</a> : null}
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <p className="auth-switch">¿Aún no tienes cuenta? <Link href="/crear-cuenta">Crea una cuenta</Link></p>
      </section>
    </main>
  );
}
