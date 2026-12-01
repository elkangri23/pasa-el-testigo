import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter } from "../public-footer";
import { KeyboardScrollRegion } from "./keyboard-scroll-region";

export const metadata: Metadata = {
  title: "Cookies · Pasa el Testigo",
  description: "Cookies necesarias y almacenamiento usados por Pasa el Testigo.",
  robots: { index: true, follow: true }
};

export default function CookiesPage() {
  return (
    <main className="public-page">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <article className="public-content public-article" id="contenido" tabIndex={-1}>
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Cookies y almacenamiento</p>
        <h1 id="page-title">Solo usamos almacenamiento necesario</h1>
        <p className="description">El código actual no integra analítica, publicidad ni cookies opcionales. Por eso no mostramos un panel para aceptar cookies innecesarias: no hay categorías opcionales que configurar.</p>

        <KeyboardScrollRegion label="Inventario de cookies necesarias">
          <table>
            <caption>Cookies emitidas por la API cuando se usa la función correspondiente</caption>
            <thead><tr><th scope="col">Nombre</th><th scope="col">Finalidad</th><th scope="col">Duración</th><th scope="col">Alcance</th></tr></thead>
            <tbody>
              <tr><th scope="row"><code>pasa_sesion</code></th><td>Mantener la sesión autenticada de una cuenta.</td><td>Hasta 30 días.</td><td><code>/api/v1</code></td></tr>
              <tr><th scope="row"><code>pasa_mfa</code></th><td>Continuar el paso temporal de verificación multifactor.</td><td>Hasta 5 minutos.</td><td><code>/api/v1</code></td></tr>
              <tr><th scope="row"><code>pasa_invitacion</code></th><td>Mantener la sesión verificada de una invitación.</td><td>Hasta 7 días.</td><td><code>/api/v1/invitation</code></td></tr>
            </tbody>
          </table>
        </KeyboardScrollRegion>

        <h2>Protección y control</h2>
        <p>Las tres cookies son <code>HttpOnly</code> y usan <code>SameSite=Lax</code>, por lo que JavaScript de la página no puede leerlas. En producción se marcan <code>Secure</code> para que el navegador solo las envíe mediante HTTPS. La API las elimina al cerrar la sesión correspondiente. Su ámbito se limita al host de la instancia y a las rutas indicadas; cada operador debe evitar alojar instancias distintas bajo el mismo host y ámbito de cookie.</p>
        <p>La aplicación guarda además una clave de idempotencia en <code>sessionStorage</code> durante la pestaña para evitar duplicar una operación de creación si se reintenta. No es una cookie; el navegador la elimina al cerrar esa pestaña y no se usa para seguimiento.</p>
        <p>Si la instancia incorpora en el futuro cookies no esenciales o tecnologías de seguimiento, esta página y los controles deberán actualizarse para permitir una elección clara antes de activarlas.</p>
        <p>Lee también la <Link href="/privacidad">política de privacidad</Link> o visita <Link href="/ayuda">Ayuda</Link>.</p>
      </article>
      <PublicFooter />
    </main>
  );
}
