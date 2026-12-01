"use client";
import { userFacingError } from "../user-facing-error";

import Link from "next/link";
import { FormEvent, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function CreateAccountPage() {
  const [step, setStep] = useState<"details" | "verification">("details");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email })
      });
      const result = (await response.json()) as { challengeId?: string; message?: string };
      if (!response.ok || !result.challengeId) throw new Error("No se pudo solicitar el código. Inténtalo de nuevo.");
      setChallengeId(result.challengeId);
      setMessage(result.message ?? "Si puedes registrar esta dirección, recibirás un código en tu correo.");
      setStep("verification");
    } catch (caught) {
      setError(userFacingError(caught, "No se pudo solicitar el código."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/accounts/verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password, challengeId, code })
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(Array.isArray(result.message) ? result.message.join(" ") : result.message ?? "El código no es válido o ha caducado.");
      }
      window.location.assign("/cuenta");
    } catch (caught) {
      setError(userFacingError(caught, "No se pudo completar el registro."));
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email })
      });
      const result = (await response.json()) as { challengeId?: string; message?: string };
      if (!response.ok || !result.challengeId) throw new Error("No se pudo solicitar otro código.");
      setChallengeId(result.challengeId);
      setCode("");
      setMessage("Hemos sustituido el código anterior. Revisa el correo para usar el nuevo.");
    } catch (caught) {
      setError(userFacingError(caught, "No se pudo solicitar otro código."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Cuenta del creador</p>
        <h1 id="page-title">{step === "details" ? "Crea tu cuenta" : "Verifica tu correo"}</h1>
        {step === "details" ? (
          <form className="auth-form" onSubmit={requestCode}>
            <label htmlFor="email">Correo electrónico</label>
            <input
              autoComplete="email"
              id="email"
              name="email"
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <label htmlFor="password">Contraseña</label>
            <input
              autoComplete="new-password"
              aria-describedby="password-help"
              id="password"
              minLength={15}
              name="password"
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="field-help" id="password-help">Al menos 15 caracteres, con una letra, un número y un carácter especial. Puedes usar espacios y frases largas.</p>
            <button className="primary-action" aria-disabled={busy} type="submit">
              {busy ? "Enviando…" : "Enviar código"}
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={verifyCode}>
            <p className="success-message" role="status">{message}</p>
            <p className="description">Hemos enviado el código a <strong>{email}</strong>.</p>
            <label htmlFor="code">Código de 8 dígitos</label>
            <input
              autoComplete="one-time-code"
              autoFocus
              id="code"
              inputMode="numeric"
              maxLength={8}
              name="code"
              pattern="[0-9]{8}"
              required
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
            />
            <button className="primary-action" aria-disabled={busy} type="submit">
              {busy ? "Verificando…" : "Verificar y crear cuenta"}
            </button>
            <button className="text-action" aria-disabled={busy} onClick={resendCode} type="button">
              Enviar otro código
            </button>
            <button className="text-action" aria-disabled={busy} onClick={() => { if (!busy) setStep("details"); }} type="button">
              Volver a los datos
            </button>
          </form>
        )}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <p className="auth-switch">¿Ya tienes una cuenta? <Link href="/acceso">Inicia sesión</Link></p>
      </section>
    </main>
  );
}
