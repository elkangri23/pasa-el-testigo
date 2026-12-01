"use client";
import { userFacingError } from "../user-facing-error";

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
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch(`${apiBase}/accounts/google/availability`, { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { available?: boolean }) => setGoogleAvailable(result.available === true))
      .catch(() => setGoogleAvailable(false));
    const params = new URLSearchParams(window.location.search);
    if (params.has("authError")) setError("No se ha podido completar el acceso con ese método. Vuelve a intentarlo.");
    if (params.get("mfa") === "required") setMfaRequired(true);
    if (params.get("password") === "updated") setNotice("Contraseña actualizada. Inicia sesión y completa el segundo factor si está activo.");
    if (params.has("mfa") || params.has("authError")) window.history.replaceState({}, "", "/acceso");
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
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
      if (response.status === 202) { setMfaRequired(true); setPassword(""); return; }
      window.location.assign("/cuenta");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido iniciar sesión."));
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
      if (verification.status === 202) { setMfaRequired(true); return; }
      window.location.assign("/inicio");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido iniciar sesión con passkey."));
    } finally { setBusy(false); }
  }

  async function verifyMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch(`${apiBase}/accounts/mfa/verify`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: mfaCode })
      });
      if (!response.ok) throw new Error("El código no es válido o ha caducado. Comprueba el código e inténtalo otra vez.");
      window.location.assign("/inicio");
    } catch (caught) { setError(userFacingError(caught, "No se ha podido comprobar el segundo factor.")); }
    finally { setBusy(false); }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Cuenta del creador</p>
        <h1 id="page-title">Inicia sesión</h1>
        {mfaRequired ? <form className="auth-form" onSubmit={(event) => void verifyMfa(event)}>
          <p className="description">Tu cuenta tiene activado el segundo factor. Introduce el código de tu aplicación o uno de tus códigos de recuperación.</p>
          <label htmlFor="mfa-code">Código de verificación</label>
          <input id="mfa-code" autoComplete="one-time-code" autoFocus autoCapitalize="characters" maxLength={32} required value={mfaCode} onChange={(event) => setMfaCode(event.target.value)} />
          <button className="primary-action" aria-disabled={busy} type="submit">{busy ? "Comprobando…" : "Verificar y entrar"}</button>
        </form> : <form className="auth-form" onSubmit={signIn}>
          <label htmlFor="email">Correo electrónico</label>
          <input autoComplete="email" id="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="password">Contraseña</label>
          <input autoComplete="current-password" id="password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <button className="primary-action" aria-disabled={busy} type="submit">{busy ? "Comprobando…" : "Entrar"}</button>
        </form>}
        {!mfaRequired ? <div className="auth-alternatives">
          <button className="secondary-action" disabled={busy} onClick={() => void signInWithPasskey()} type="button">Entrar con passkey</button>
          {googleAvailable ? <a className="secondary-action" href={`${apiBase}/accounts/google/start?intent=login`}>Continuar con Google</a> : null}
        </div> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {notice ? <p className="success-message" role="status">{notice}</p> : null}
        {!mfaRequired ? <p className="auth-switch"><Link href="/recuperar">¿Has olvidado la contraseña?</Link></p> : null}
        <p className="auth-switch">¿Aún no tienes cuenta? <Link href="/crear-cuenta">Crea una cuenta</Link></p>
      </section>
    </main>
  );
}
