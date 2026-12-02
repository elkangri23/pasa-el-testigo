"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function ConfirmEmailPage() {
  const [status, setStatus] = useState("Comprobando el enlace…");
  const [error, setError] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const token = new URLSearchParams(url.hash.slice(1)).get("token");
    window.history.replaceState({}, "", "/confirmar-correo");
    if (!token) { setStatus("El enlace no es válido o ha caducado."); setError(true); return; }
    fetch(`${apiBase}/accounts/email/confirm`, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ token }) })
      .then(async (response) => {
        if (!response.ok) { const body = await response.json().catch(() => ({})) as { message?: string }; throw new Error(body.message ?? "El enlace no es válido o ha caducado."); }
        setStatus("Correo actualizado. Por seguridad, se han cerrado todas las sesiones; inicia sesión con la nueva dirección.");
      })
      .catch((caught: unknown) => { setError(true); setStatus(userFacingError(caught, "No se ha podido confirmar el correo.")); });
  }, []);

  return <main className="auth-page"><section className="auth-card" aria-labelledby="page-title">
    <Link className="back-link" href="/acceso">Volver al acceso</Link>
    <p className="eyebrow">Seguridad de la cuenta</p><h1 id="page-title">Confirmar correo</h1>
    <p className={error ? "form-error" : "success-message"} role={error ? "alert" : "status"}>{status}</p>
    <Link className="primary-action" href="/acceso">Ir al acceso</Link>
  </section></main>;
}
