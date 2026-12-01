import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter } from "../public-footer";

export const metadata: Metadata = {
  title: "Privacidad · Pasa el Testigo",
  description: "Resumen de los datos que se usan para preparar y recibir relevos.",
  robots: { index: true, follow: true }
};

export default function PrivacyPage() {
  return (
    <main className="public-page">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <article className="public-content public-article" id="contenido" tabIndex={-1}>
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Primera capa de privacidad</p>
        <h1 id="page-title">Tu información en Pasa el Testigo</h1>
        <p className="description">La aplicación ayuda a organizar instrucciones para un relevo de cuidados. Este resumen describe el funcionamiento previsto del software; la identidad legal, los proveedores y el contacto deben corresponder a la instancia concreta que estás usando.</p>

        <aside className="notice" aria-labelledby="instance-notice-title">
          <h2 id="instance-notice-title">Información de esta instancia</h2>
          <p>Antes de publicar una instancia para uso real, quien la opere debe completar y revisar la identidad y los datos de contacto de la persona responsable, la ubicación del alojamiento y los proveedores de correo y almacenamiento que haya configurado. Si esta información no aparece en el sitio que estás usando, solicítala a quien te compartió su dirección antes de introducir datos sensibles.</p>
        </aside>

        <h2>Qué datos se usan y para qué</h2>
        <ul>
          <li><strong>Cuenta:</strong> correo, credenciales protegidas y métodos de acceso para identificar al creador, verificar el buzón y proteger la cuenta.</li>
          <li><strong>Fichas y relevos:</strong> nombres, horarios, rutinas, contactos, notas y fotos que el creador introduce para coordinar el cuidado. Los datos de salud son opcionales; los datos de menores pueden incluirse en fichas. Deben limitarse a lo necesario.</li>
          <li><strong>Invitaciones:</strong> correo de la persona destinataria, selección de información compartida, confirmación de recepción, cambios, revocaciones y fechas de acceso.</li>
          <li><strong>Seguridad y abuso:</strong> sesiones, cambios relevantes y datos mínimos para prevenir o investigar el uso indebido. Las denuncias pueden incluir una explicación opcional cifrada.</li>
        </ul>

        <h2>Quién recibe la información</h2>
        <p>Quienes crean un relevo eligen qué ficha y campos comparte con cada destinatario. La persona destinataria ve la selección de su invitación, que puede contener datos personales o de salud si fueron incluidos. La aplicación envía correos operativos para verificación, invitación, cambios y avisos. La persona operadora y los proveedores técnicos que haya contratado pueden tratar datos para alojar el servicio, guardar información o entregar correos; sus nombres y condiciones dependen de la instancia.</p>

        <h2>Conservación y eliminación</h2>
        <p>Los plazos dependen del tipo de dato y de la configuración. En el software, los informes de abuso se conservan hasta 180 días y los bloqueos hasta que vencen a los 90 días. La cuenta y los datos que contiene siguen el proceso de cierre y retención definido por la instancia. Consulta a su operador para los plazos aplicables a tu información.</p>
        <p>La configuración prevista no realiza copias de seguridad. Un fallo del servidor puede causar la pérdida irreversible de los datos. No confíes en la aplicación como única copia de información necesaria para el cuidado.</p>

        <h2>Tus derechos y contacto</h2>
        <p>Para consultar, corregir, exportar o eliminar datos, o para ejercer otros derechos aplicables, contacta con la persona responsable identificada en la política completa de la instancia. La identidad y el canal de contacto deben mostrarse aquí antes del uso público; el repositorio del software no administra necesariamente la instancia ni puede tramitar solicitudes sobre ella.</p>

        <h2>Más información</h2>
        <p>Consulta <Link href="/cookies">Cookies y almacenamiento local</Link>, las <Link href="/preguntas-frecuentes">preguntas frecuentes</Link> y la página de <Link href="/ayuda">ayuda</Link>. Esta información no certifica por sí misma el cumplimiento legal de una instalación concreta.</p>
      </article>
      <PublicFooter />
    </main>
  );
}
