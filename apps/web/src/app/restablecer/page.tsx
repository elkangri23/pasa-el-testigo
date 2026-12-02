"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    setToken(new URLSearchParams(url.hash.slice(1)).get("token") ?? "");
    window.history.replaceState({}, "", "/restablecer");
  }, []);

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (password !== confirmation) { setError("Las contraseñas no coinciden."); return; }
    if (!token) { setError("El enlace no es válido o ha caducado. Solicita uno nuevo."); return; }
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/accounts/password-reset/complete`, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ token, password }) });
      if (!response.ok) { const body = await response.json().catch(() => ({})) as { message?: string }; throw new Error(body.message ?? "El enlace no es válido o ha caducado."); }
      setToken(""); setPassword(""); setConfirmation(""); setDone(true);
    } catch (caught) { setError(userFacingError(caught, "No se ha podido cambiar la contraseña.")); }
    finally { setBusy(false); }
  }

  return <main className="auth-page"><section className="auth-card" aria-labelledby="page-title">
    <Link className="back-link" href="/acceso">Volver al acceso</Link>
    <p className="eyebrow">Recuperación segura</p><h1 id="page-title">Elige una contraseña nueva</h1>
    {done ? <><p className="success-message" role="status">Contraseña actualizada. El segundo factor se mantiene activo y las sesiones anteriores se han cerrado.</p><Link className="primary-action" href="/acceso?password=updated">Ir al acceso</Link></> : <form className="auth-form" onSubmit={(event) => void reset(event)}>
      <label htmlFor="new-password">Nueva contraseña</label>
      <input id="new-password" autoComplete="new-password" minLength={15} required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
      <label htmlFor="confirm-password">Repite la contraseña</label>
      <input id="confirm-password" autoComplete="new-password" minLength={15} required type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      <button className="primary-action" disabled={busy || !token} type="submit">{busy ? "Actualizando…" : "Cambiar contraseña"}</button>
    </form>}
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {!token && !done ? <p className="field-help">El enlace puede haber caducado o ya haberse usado. <Link href="/recuperar">Solicita otro</Link>.</p> : null}
  </section></main>;
}
