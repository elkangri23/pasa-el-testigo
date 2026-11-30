"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function CancelAccountClosurePage() {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    setToken(fragment.get("token") ?? "");
    window.history.replaceState({}, "", "/cancelar-cierre");
  }, []);

  async function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch(`${apiBase}/account/closure/cancel`, {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token })
      });
      if (!response.ok) throw new Error("El enlace no es válido o ha caducado. Inicia sesión para comprobar el estado de tu cuenta.");
      setToken(""); setDone(true);
    } catch (caught) { setError(userFacingError(caught, "No se ha podido cancelar el cierre.")); }
    finally { setBusy(false); }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Seguridad de la cuenta</p>
        <h1 id="page-title">Cancelar cierre de cuenta</h1>
        {done ? <><p className="success-message" role="status">El cierre se ha cancelado. Las sesiones y las invitaciones anteriores siguen revocadas; inicia sesión para crear una sesión nueva.</p><Link className="primary-action" href="/acceso">Iniciar sesión</Link></> : <>
          <p className="description">Este enlace de un solo uso cancela la eliminación programada durante los 30 días posteriores a la solicitud. No reactiva sesiones ni invitaciones anteriores.</p>
          <form className="auth-form" onSubmit={(event) => void cancel(event)}>
            <button className="primary-action" disabled={!token || busy} type="submit">{busy ? "Cancelando…" : "Cancelar el cierre"}</button>
          </form>
          {!token ? <p className="field-help">Falta el enlace de cancelación o ya se ha retirado de la barra de direcciones.</p> : null}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
        </>}
      </section>
    </main>
  );
}
