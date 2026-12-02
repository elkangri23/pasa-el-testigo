"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

function messageFrom(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(" ");
  }
  return fallback;
}

export function RecipientVerification({ token: legacyPathToken }: { token?: string }) {
  const [token, setToken] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sessionActive, setSessionActive] = useState(false);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const fragmentToken = new URLSearchParams(window.location.hash.slice(1)).get("token");
    const invitationToken = fragmentToken || legacyPathToken || "";
    if (fragmentToken || legacyPathToken) {
      window.history.replaceState(window.history.state, "", "/invitacion");
    }
    setToken(invitationToken);
    setInitialized(true);
    if (!invitationToken) {
      fetch(`${apiBase}/invitation/session`, { credentials: "include", cache: "no-store", referrerPolicy: "no-referrer" })
        .then((response) => setSessionActive(response.ok))
        .catch(() => setSessionActive(false));
    }
  }, [legacyPathToken]);

  async function requestCode() {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitations/challenge`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });
      const result = await response.json().catch(() => ({})) as { challengeId?: string; message?: unknown };
      if (response.status === 401) { window.location.assign("/invitacion"); return; }
      if (!response.ok) throw new Error(messageFrom(result, "Espera antes de solicitar otro código."));
      if (typeof result.challengeId !== "string") throw new Error("No se pudo iniciar la verificación.");
      setChallengeId(result.challengeId);
      setCode("");
      setMessage(typeof result.message === "string" ? result.message : "Si el enlace está activo, recibirás un código en el buzón asociado.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido solicitar el código."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !challengeId || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitations/verify`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, challengeId, code })
      });
      if (response.status === 401) { window.location.assign("/invitacion"); return; }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(messageFrom(result, "El código no es válido o ha caducado. Solicita uno nuevo."));
      window.location.replace("/invitacion");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido verificar el código."));
    } finally {
      setBusy(false);
    }
  }

  async function closeSession() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/invitation/session`, {
        method: "DELETE", credentials: "include", cache: "no-store", referrerPolicy: "no-referrer"
      });
      if (!response.ok) throw new Error("No se ha podido cerrar la sesión de la invitación.");
      setSessionActive(false);
      setMessage("La sesión de la invitación se ha cerrado.");
    } catch (caught) {
      setError(userFacingError(caught, "No se ha podido cerrar la sesión de la invitación."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Invitación de cuidado</p>
        {!initialized ? <>
          <h1 id="page-title">Abre tu invitación</h1>
          <p className="description">Preparando el acceso seguro…</p>
        </> : token ? <>
          <h1 id="page-title">Verifica tu correo</h1>
          <p className="description">Enviaremos un código temporal al buzón al que se asignó esta invitación. No necesitas crear una cuenta.</p>
          {challengeId ? <form className="auth-form" onSubmit={verifyCode}>
            <label htmlFor="invitation-code">Código de 8 cifras</label>
            <input autoComplete="one-time-code" autoFocus inputMode="numeric" id="invitation-code" maxLength={8} pattern="[0-9]{8}" required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))} />
            <button className="primary-action" disabled={busy || code.length !== 8} type="submit">{busy ? "Verificando…" : "Verificar correo"}</button>
            <button className="secondary-action" disabled={busy} onClick={() => void requestCode()} type="button">Solicitar otro código</button>
          </form> : <button className="primary-action" disabled={busy} onClick={() => void requestCode()} type="button">{busy ? "Enviando…" : "Enviar código"}</button>}
          <p className="field-help">El código caduca en 10 minutos. Solo sirve para esta invitación.</p>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {message ? <p className="success-message" role="status">{message}</p> : null}
        </> : <>
          <h1 id="page-title">{sessionActive ? "Correo verificado" : "Abre tu invitación"}</h1>
          <p className="description">{sessionActive ? "Esta sesión está protegida y caduca tras siete días sin actividad. Ya puedes continuar con tu invitación." : "Para verificar el correo, vuelve a abrir el enlace original que recibiste."}</p>
          {sessionActive ? <button className="secondary-action" disabled={busy} onClick={() => void closeSession()} type="button">Cerrar esta sesión</button> : null}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {message ? <p className="success-message" role="status">{message}</p> : null}
          <Link className="secondary-action" href="/">Volver al inicio</Link>
        </>}
      </section>
    </main>
  );
}
