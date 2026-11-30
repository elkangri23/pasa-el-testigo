"use client";

import Link from "next/link";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { FormEvent, useEffect, useState } from "react";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
type AuthMethods = {
  password: boolean; google: boolean; reauthenticationRequired: boolean;
  passkeys: Array<{ id: string; name: string; createdAt: string; lastUsedAt: string | null }>;
};
type TotpStatus = { enabled: boolean; recoveryCodesRemaining: number; reauthenticationRequired: boolean };
type AccountSession = { id: string; createdAt: string; expiresAt: string; current: boolean };

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({})) as { message?: string | string[] };
  return Array.isArray(body.message) ? body.message.join(" ") : body.message ?? fallback;
}

export default function AccountPage() {
  const [email, setEmail] = useState("");
  const [methods, setMethods] = useState<AuthMethods | null>(null);
  const [totp, setTotp] = useState<TotpStatus | null>(null);
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUrl: string; expiresInSeconds: number } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [googleAvailable, setGoogleAvailable] = useState(false);
  const [password, setPassword] = useState("");
  const [passkeyName, setPasskeyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadMethods() {
    const [response, totpResponse] = await Promise.all([
      fetch(`${apiBase}/accounts/auth-methods`, { credentials: "include", cache: "no-store" }),
      fetch(`${apiBase}/accounts/totp`, { credentials: "include", cache: "no-store" })
    ]);
    if (response.status === 401 || totpResponse.status === 401) { window.location.replace("/acceso"); return; }
    if (!response.ok || !totpResponse.ok) throw new Error("No se han podido consultar los métodos de acceso.");
    setMethods(await response.json() as AuthMethods);
    setTotp(await totpResponse.json() as TotpStatus);
  }

  async function loadSessions() {
    const response = await fetch(`${apiBase}/sessions`, { credentials: "include", cache: "no-store" });
    if (response.status === 401) { window.location.replace("/acceso"); return; }
    if (!response.ok) throw new Error("No se han podido consultar las sesiones.");
    setSessions((await response.json() as { sessions: AccountSession[] }).sessions);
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
      await loadSessions();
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

  async function reauthenticateWithTotp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("reauth"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/accounts/reauth/totp`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: totpCode })
      });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido reautenticar con TOTP."));
      setTotpCode(""); await loadMethods(); setNotice("Cuenta reautenticada. Ya puedes gestionar métodos durante cinco minutos.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido reautenticar con TOTP."); }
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

  async function beginTotpSetup() {
    setBusy("totp"); setError(""); setNotice(""); setRecoveryCodes([]);
    try {
      const response = await fetch(`${apiBase}/accounts/totp/setup`, { method: "POST", credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error(await errorMessage(response, "Reautentícate antes de configurar el segundo factor."));
      setTotpSetup(await response.json() as { secret: string; otpauthUrl: string; expiresInSeconds: number });
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido iniciar la configuración TOTP."); }
    finally { setBusy(""); }
  }

  async function enableTotp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("totp"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/accounts/totp/enable`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: totpCode })
      });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido activar el segundo factor."));
      const result = await response.json() as { recoveryCodes: string[] };
      setRecoveryCodes(result.recoveryCodes); setTotpSetup(null); setTotpCode("");
      await loadMethods(); setNotice("Segundo factor activado. Guarda ahora los códigos de recuperación.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido activar el segundo factor."); }
    finally { setBusy(""); }
  }

  async function disableTotp() {
    if (!window.confirm("¿Quieres desactivar el segundo factor? Se eliminarán los códigos de recuperación.")) return;
    setBusy("totp"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/accounts/totp`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido desactivar el segundo factor."));
      setRecoveryCodes([]); await loadMethods(); setNotice("Segundo factor desactivado. Hemos enviado un aviso a tu correo.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido desactivar el segundo factor."); }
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

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("password-change"); setError(""); setNotice("");
    if (newPassword !== confirmPassword) { setError("Las contraseñas no coinciden."); setBusy(""); return; }
    try {
      const response = await fetch(`${apiBase}/accounts/password`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: newPassword }) });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido cambiar la contraseña. Reautentícate e inténtalo de nuevo."));
      setNewPassword(""); setConfirmPassword(""); await loadSessions(); setNotice("Contraseña actualizada. Las demás sesiones se han cerrado.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido cambiar la contraseña."); }
    finally { setBusy(""); }
  }

  async function requestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("email-change"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/accounts/email/change`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newEmail }) });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido solicitar el cambio de correo."));
      setNewEmail(""); setNotice("Si se puede cambiar a esa dirección, recibirás un enlace de confirmación.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido solicitar el cambio de correo."); }
    finally { setBusy(""); }
  }

  async function revokeSession(id: string) {
    setBusy(`session-${id}`); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/sessions/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error(await errorMessage(response, "No se ha podido cerrar esa sesión."));
      await loadSessions(); setNotice("Sesión cerrada.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido cerrar esa sesión."); }
    finally { setBusy(""); }
  }

  async function revokeOtherSessions() {
    if (!window.confirm("Se cerrarán todas las demás sesiones. Esta sesión seguirá activa.")) return;
    setBusy("sessions-others"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/sessions/others`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error(await errorMessage(response, "No se han podido cerrar las demás sesiones. Reautentícate e inténtalo de nuevo."));
      await loadSessions(); setNotice("Las demás sesiones se han cerrado.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se han podido cerrar las demás sesiones."); }
    finally { setBusy(""); }
  }

  async function requestAccountClosure() {
    if (!window.confirm("Se cerrará la cuenta durante 30 días. Ahora se revocarán todas tus sesiones y los enlaces de tus relevos. Puedes cancelar desde el correo; las invitaciones retiradas no se reactivarán.")) return;
    setBusy("account-closure"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/account/closure`, { method: "POST", credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error(await errorMessage(response, "Reautentícate y vuelve a solicitar el cierre."));
      window.location.assign("/acceso?cierre=solicitado");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido solicitar el cierre."); setBusy(""); }
  }

  async function eraseAccountNow() {
    if (!window.confirm("La supresión inmediata es irreversible. Se borrarán la cuenta, fichas, fotos e historial; también se revocarán las invitaciones.")) return;
    if (window.prompt('Escribe ELIMINAR para confirmar la supresión inmediata:') !== "ELIMINAR") return;
    setBusy("account-erasure"); setError(""); setNotice("");
    try {
      const response = await fetch(`${apiBase}/account`, { method: "DELETE", credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error(await errorMessage(response, "Reautentícate y vuelve a intentarlo."));
      window.location.assign("/");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se ha podido suprimir la cuenta."); setBusy(""); }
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
        {!loading ? <a className="secondary-action account-action" href={`${apiBase}/exports/account.json`}>Descargar mis datos (JSON)</a> : null}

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
            {totp?.enabled ? <form className="auth-form" onSubmit={(event) => void reauthenticateWithTotp(event)}>
              <label htmlFor="reauth-totp-code">Código TOTP o de recuperación</label><input id="reauth-totp-code" autoComplete="one-time-code" autoCapitalize="characters" maxLength={32} required value={totpCode} onChange={(event) => setTotpCode(event.target.value)} />
              <button className="secondary-action" disabled={busy !== ""} type="submit">{busy === "reauth" ? "Comprobando…" : "Reautenticar"}</button>
            </form> : <>
            {methods.password ? <form className="auth-form" onSubmit={(event) => void reauthenticateWithPassword(event)}>
              <label htmlFor="reauth-password">Contraseña</label><input id="reauth-password" autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
              <button className="secondary-action" disabled={busy !== ""} type="submit">{busy === "reauth" ? "Comprobando…" : "Reautenticar"}</button>
            </form> : null}
            {methods.passkeys.length ? <button className="secondary-action" disabled={busy !== ""} onClick={() => void reauthenticateWithPasskey()} type="button">Reautenticar con passkey</button> : null}
            {methods.google ? <a className="secondary-action" href={`${apiBase}/accounts/google/start?intent=reauth`}>Reautenticar con Google</a> : null}
            </>}
          </div> : null}
          <div className="actions account-method-actions">
            {methods.passkeys.length < 8 ? <><label className="passkey-name">Nombre de esta passkey<input maxLength={64} value={passkeyName} onChange={(event) => setPasskeyName(event.target.value)} placeholder="Ej. Portátil personal" /></label><button className="secondary-action" disabled={busy !== "" || methods.reauthenticationRequired} onClick={() => void addPasskey()} type="button">{busy === "passkey" ? "Esperando al autenticador…" : "Añadir passkey"}</button></> : null}
            {!methods.google && googleAvailable ? <a className="secondary-action" href={`${apiBase}/accounts/google/start?intent=link`}>Vincular Google</a> : null}
          </div>
          {methods.reauthenticationRequired ? <p className="field-help">{methodCount <= 1 ? "Después de reautenticar, añade otro método antes de retirar el actual." : "Reautentícate para añadir o retirar métodos."}</p> : null}
          {totp ? <section className="totp-panel" aria-labelledby="totp-title">
            <h3 id="totp-title">Segundo factor</h3>
            <p className="field-help">{totp.enabled ? `Activo · ${totp.recoveryCodesRemaining} códigos de recuperación disponibles.` : "Protege el acceso con una aplicación autenticadora."}</p>
            {!totp.enabled ? <button className="secondary-action" disabled={busy !== "" || totp.reauthenticationRequired} onClick={() => void beginTotpSetup()} type="button">Configurar TOTP</button> : <button className="text-action danger-action" disabled={busy !== "" || totp.reauthenticationRequired} onClick={() => void disableTotp()} type="button">Desactivar segundo factor</button>}
            {totp.reauthenticationRequired ? <p className="field-help">Reautentícate para cambiar el segundo factor.</p> : null}
            {totpSetup ? <div className="totp-setup">
              <p>En tu aplicación autenticadora, añade esta cuenta con la clave o con el URI de configuración. La clave caduca en diez minutos.</p>
              <label>Clave de configuración<code className="totp-secret">{totpSetup.secret}</code></label>
              <details><summary>Mostrar URI para importar</summary><code className="totp-uri">{totpSetup.otpauthUrl}</code></details>
              <form className="auth-form" onSubmit={(event) => void enableTotp(event)}>
                <label htmlFor="totp-enable-code">Código de seis dígitos</label>
                <input id="totp-enable-code" autoComplete="one-time-code" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" required value={totpCode} onChange={(event) => setTotpCode(event.target.value)} />
                <button className="secondary-action" disabled={busy !== ""} type="submit">{busy === "totp" ? "Comprobando…" : "Activar y generar códigos"}</button>
              </form>
            </div> : null}
            {recoveryCodes.length ? <div className="recovery-codes" role="status">
              <h4>Guarda estos códigos ahora</h4>
              <p>Se muestran una sola vez. Cada código sirve para un único acceso.</p>
              <ul>{recoveryCodes.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
              <button className="secondary-action" onClick={() => setRecoveryCodes([])} type="button">Ya los he guardado</button>
            </div> : null}
          </section> : null}
          <section className="totp-panel" aria-labelledby="account-changes-title">
            <h3 id="account-changes-title">Correo y contraseña</h3>
            <p className="field-help">Los cambios requieren reautenticación reciente. Cambiar el correo exige confirmar el enlace enviado a la nueva dirección.</p>
            <form className="auth-form" onSubmit={(event) => void requestEmailChange(event)}>
              <label htmlFor="new-account-email">Nuevo correo electrónico</label>
              <input id="new-account-email" autoComplete="email" required type="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} />
              <button className="secondary-action" disabled={busy !== "" || methods.reauthenticationRequired} type="submit">Enviar confirmación</button>
            </form>
            <form className="auth-form" onSubmit={(event) => void changePassword(event)}>
              <label htmlFor="new-account-password">Nueva contraseña</label>
              <input id="new-account-password" autoComplete="new-password" minLength={15} required type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
              <label htmlFor="confirm-account-password">Repite la contraseña</label>
              <input id="confirm-account-password" autoComplete="new-password" minLength={15} required type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
              <button className="secondary-action" disabled={busy !== "" || methods.reauthenticationRequired} type="submit">Cambiar contraseña y cerrar otras sesiones</button>
            </form>
          </section>
          <section className="totp-panel" aria-labelledby="sessions-title">
            <h3 id="sessions-title">Sesiones activas</h3>
            <p className="field-help">Puedes cerrar sesiones que ya no uses. Se requiere reautenticación reciente.</p>
            <ul className="auth-method-list">
              {sessions.map((session) => <li key={session.id}>
                <span>{session.current ? "Esta sesión" : "Otra sesión"}</span>
                <small>Iniciada el {new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(new Date(session.createdAt))} · vence el {new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" }).format(new Date(session.expiresAt))}</small>
                {!session.current ? <button className="text-action danger-action" disabled={busy !== "" || methods.reauthenticationRequired} onClick={() => void revokeSession(session.id)} type="button">Cerrar</button> : null}
              </li>)}
            </ul>
            {sessions.filter((session) => !session.current).length > 0 ? <button className="secondary-action" disabled={busy !== "" || methods.reauthenticationRequired} onClick={() => void revokeOtherSessions()} type="button">Cerrar todas las demás sesiones</button> : null}
          </section>
          <section className="totp-panel" aria-labelledby="account-deletion-title">
            <h3 id="account-deletion-title">Cerrar o suprimir cuenta</h3>
            <p className="field-help">El cierre conserva la cuenta durante 30 días para que puedas cancelarlo desde tu correo. Revoca inmediatamente sesiones, enlaces e invitaciones de colaboración. La supresión inmediata es irreversible y elimina los datos de la cuenta sin periodo de espera. Ambas acciones requieren reautenticación reciente.</p>
            <div className="actions">
              <button className="secondary-action" disabled={busy !== "" || methods.reauthenticationRequired} onClick={() => void requestAccountClosure()} type="button">{busy === "account-closure" ? "Solicitando…" : "Solicitar cierre de cuenta"}</button>
              <button className="text-action danger-action" disabled={busy !== "" || methods.reauthenticationRequired} onClick={() => void eraseAccountNow()} type="button">{busy === "account-erasure" ? "Suprimiendo…" : "Suprimir cuenta ahora"}</button>
            </div>
            {methods.reauthenticationRequired ? <p className="field-help">Reautentícate arriba antes de iniciar el cierre o la supresión.</p> : null}
          </section>
        </section> : null}

        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {notice ? <p className="success-message" role="status">{notice}</p> : null}
        {!loading ? <button className="secondary-action" disabled={busy !== ""} onClick={() => void signOut()} type="button">{busy === "signout" ? "Cerrando sesión…" : "Cerrar sesión"}</button> : null}
      </section>
    </main>
  );
}
