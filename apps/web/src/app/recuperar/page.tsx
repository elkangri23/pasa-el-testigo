"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { FormEvent, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function RecoverAccountPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function requestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/accounts/password-reset`, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ email }) });
      if (!response.ok) throw new Error("No se ha podido procesar la solicitud. Inténtalo más tarde.");
      setNotice("Si la dirección corresponde a una cuenta, recibirás un enlace para continuar. Revisa también la carpeta de correo no deseado.");
      setEmail("");
    } catch (caught) { setError(userFacingError(caught, "No se ha podido procesar la solicitud.")); }
    finally { setBusy(false); }
  }

  return <main className="auth-page"><section className="auth-card" aria-labelledby="page-title">
    <Link className="back-link" href="/acceso">Volver al acceso</Link>
    <p className="eyebrow">Recuperación segura</p><h1 id="page-title">Restablece tu contraseña</h1>
    <p className="description">Te enviaremos un enlace de un solo uso. La recuperación no desactiva el segundo factor.</p>
    <form className="auth-form" onSubmit={(event) => void requestReset(event)}>
      <label htmlFor="recovery-email">Correo electrónico</label>
      <input id="recovery-email" autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      <button className="primary-action" aria-disabled={busy} type="submit">{busy ? "Enviando…" : "Enviar enlace"}</button>
    </form>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {notice ? <p className="success-message" role="status">{notice}</p> : null}
  </section></main>;
}
