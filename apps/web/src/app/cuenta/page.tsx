"use client";

import Link from "next/link";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { FormEvent, useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type AuthMethods = {
  password: boolean; google: boolean; reauthenticationRequired: boolean;
  passkeys: Array<{ id: string; name: string; createdAt: string; lastUsedAt: string | null }>;
};

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({})) as { message?: string | string[] };
  return Array.isArray(body.message) ? body.message.join(" ") : body.message ?? fallback;
}

export default function AccountPage() {
  const [email, setEmail] = useState("");
  const [methods, setMethods] = useState<AuthMethods | null>(null);
  const [googleAvailable, setGoogleAvailable] = useState(false);
  const [password, setPassword] = useState("");
  const [passkeyName, setPasskeyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadMethods() {
    const response = await fetch(`${apiBase}/accounts/auth-methods`, { credentials: "include", cache: "no-store" });
    if (response.status === 401) { window.location.replace("/acceso"); return; }
    if (!response.ok) throw new Error("No se han podido consultar los métodos de acceso.");
    setMethods(await response.json() as AuthMethods);
  }

  useEffect(() => {
    Promise.all([
      fetch(`${apiBase}/sessions/current`, { credentials: "include", cache: "no-store" }),
      fetch(`${apiBase}/accounts/google/availability`, { cache: "no-store" }).then((response) => response.json()).catch(() => ({ available: false }))
    ]).then(async ([sessionResponse, google]) => {
      if (!sessionResponse.ok) { window.location.replace("/acceso"); return; }
      const account = await sessionResponse.json() as { email: string };
      setEmail(account.email);
      setGoogleAvailable(google.available === true);
      await loadMethods();
      const params = new URLSearchParams(window.location.search);
      if (params.get("auth") === "updated") setNotice("El método de acceso se ha actualizado.");
      if (params.get("authError")) setError("No se ha podido completar el acceso con Google. Vuelve a intentarlo.");
      if (params.has("auth") || params.has("authError")) window.history.replaceState({}, "", "/cuenta");
    }).catch((caught) => setError(caught instanceof Error ? caught.message : "No se han podido cargar los métodos de acceso."))
      .finally(() => setLoading(false));
  }, []);

  async function signOut() {
    setBusy("signout"); setError("");
    try {
      const response = await fetch(`${apiBase}/sessions/current`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error("No se pudo cerrar la sesión. Inténtalo de nuevo.");
      window.location.assign("/acceso");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo cerrar la sesión."); }
    finally { setBusy(""); }
  }

  async function reauthenticateWithPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("reauth"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/accounts/reauth/password`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password })
      });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido reautenticar la cuenta."));
      setPassword(""); await loadMethods(); setNotice("Cuenta reautenticada. Ya puedes gestionar métodos durante cinco minutos.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido reautenticar la cuenta."); }
    finally { setBusy(""); }
  }

  async function reauthenticateWithPasskey() {
    setBusy("reauth"); setError(""); setNotice("");
    try {
      const optionsResponse = await fetch(`${apiBase}/accounts/passkeys/reauth/options`, { method: "POST", credentials: "include", cache: "no-store" });
      if (!optionsResponse.ok) throw new Error(await errorMessage(optionsResponse, "No se ha podido iniciar la reautenticación."));
      const flow = await optionsResponse.json() as { flowId: string; options: Parameters<typeof startAuthentication>[0]["optionsJSON"] };
      const assertion = await startAuthentication({ optionsJSON: flow.options });
      const response = await fetch(`${apiBase}/accounts/passkeys/reauth/verify`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ flowId: flow.flowId, response: assertion })
      });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido reautenticar la cuenta."));
      await loadMethods(); setNotice("Cuenta reautenticada. Ya puedes gestionar métodos durante cinco minutos.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido reautenticar con passkey."); }
    finally { setBusy(""); }
  }

  async function addPasskey() {
    setBusy("passkey"); setError(""); setNotice("");
    try {
      const optionsResponse = await fetch(`${apiBase}/accounts/passkeys/register/options`, { method: "POST", credentials: "include", cache: "no-store" });
      if (!optionsResponse.ok) throw new Error(await errorMessage(optionsResponse, "Reautentícate antes de añadir una passkey."));
      const flow = await optionsResponse.json() as { flowId: string; options: Parameters<typeof startRegistration>[0]["optionsJSON"] };
      const credential = await startRegistration({ optionsJSON: flow.options });
      const response = await fetch(`${apiBase}/accounts/passkeys/register/verify`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flowId: flow.flowId, response: credential, name: passkeyName })
      });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido guardar la passkey."));
      setPasskeyName(""); await loadMethods(); setNotice("Passkey añadida a tu cuenta.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido añadir la passkey."); }
    finally { setBusy(""); }
  }

  async function removeMethod(path: string, label: string) {
    if (!window.confirm(`¿Quieres retirar ${label} de esta cuenta?`)) return;
    setBusy(path); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}${path}`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido retirar el método."));
      await loadMethods(); setNotice(`${label} retirado.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido retirar el método."); }
    finally { setBusy(""); }
  }

  const methodCount = Number(Boolean(methods?.password)) + Number(Boolean(methods?.google)) + (methods?.passkeys.length ?? 0);

  return (
    <main className="auth-page">
      <section className="auth-card account-card" aria-labelledby="page-title" aria-busy={loading}>
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Tu cuenta</p>
        <h1 id="page-title">{loading ? "Comprobando sesión…" : "Ya puedes empezar"}</h1>
        {!loading ? <p className="description">Sesión iniciada como <strong>{email}</strong>.</p> : null}
        {!loading ? <p className="setup-note">Empieza por una ficha y completa cada indicación cuando la necesites.</p> : null}
        {!loading ? <Link className="primary-action account-action" href="/inicio">Ir a Inicio</Link> : null}

        {!loading && methods ? <section className="account-security" aria-labelledby="security-title">
          <h2 id="security-title">Métodos de acceso</h2>
          <p className="field-help">Mantén al menos un método válido. Para cambiar métodos se requiere reautenticación reciente.</p>
          <ul className="auth-method-list">
            {methods.password ? <li><span>Contraseña</span><span>Configurada</span></li> : null}
            {methods.google ? <li><span>Google</span><span>Vinculado</span><button className="text-action danger-action" disabled={busy !== "" || methodCount <= 1 || methods.reauthenticationRequired} onClick={() => void removeMethod("/accounts/google", "Google")} type="button">Retirar</button></li> : null}
            {methods.passkeys.map((passkey) => <li key={passkey.id}><span>{passkey.name}</span><small>Añadida el {new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" }).format(new Date(passkey.createdAt))}</small><button className="text-action danger-action" disabled={busy !== "" || methodCount <= 1 || methods.reauthenticationRequired} onClick={() => void removeMethod(`/accounts/passkeys/${encodeURIComponent(passkey.id)}`, passkey.name)} type="button">Retirar</button></li>)}
          </ul>
          {methods.reauthenticationRequired ? <div className="reauth-box">
            <h3>Confirma que eres tú</h3>
            {methods.password ? <form className="auth-form" onSubmit={(event) => void reauthenticateWithPassword(event)}>
              <label htmlFor="reauth-password">Contraseña</label><input id="reauth-password" autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
              <button className="secondary-action" disabled={busy !== ""} type="submit">{busy === "reauth" ? "Comprobando…" : "Reautenticar"}</button>
            </form> : null}
            {methods.passkeys.length ? <button className="secondary-action" disabled={busy !== ""} onClick={() => void reauthenticateWithPasskey()} type="button">Reautenticar con passkey</button> : null}
            {methods.google ? <a className="secondary-action" href={`${apiBase}/accounts/google/start?intent=reauth`}>Reautenticar con Google</a> : null}
          </div> : null}
          <div className="actions account-method-actions">
            {methods.passkeys.length < 8 ? <><label className="passkey-name">Nombre de esta passkey<input maxLength={64} value={passkeyName} onChange={(event) => setPasskeyName(event.target.value)} placeholder="Ej. Portátil personal" /></label><button className="secondary-action" disabled={busy !== "" || methods.reauthenticationRequired} onClick={() => void addPasskey()} type="button">{busy === "passkey" ? "Esperando al autenticador…" : "Añadir passkey"}</button></> : null}
            {!methods.google && googleAvailable ? <a className="secondary-action" href={`${apiBase}/accounts/google/start?intent=link`}>Vincular Google</a> : null}
          </div>
          {methods.reauthenticationRequired ? <p className="field-help">{methodCount <= 1 ? "Después de reautenticar, añade otro método antes de retirar el actual." : "Reautentícate para añadir o retirar métodos."}</p> : null}
        </section> : null}

        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {notice ? <p className="success-message" role="status">{notice}</p> : null}
        {!loading ? <button className="secondary-action" disabled={busy !== ""} onClick={() => void signOut()} type="button">{busy === "signout" ? "Cerrando sesión…" : "Cerrar sesión"}</button> : null}
      </section>
    </main>
  );
}
