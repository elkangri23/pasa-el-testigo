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
    <div className="public-page">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <main className="public-content public-article" id="contenido" tabIndex={-1}>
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

        <h2>Protección del contenido</h2>
        <p>El contenido de las fichas, las fotos y las versiones preparadas para compartir se cifra en el almacenamiento de la aplicación con AES-256-GCM. El servidor de la instancia descifra los datos autorizados para mostrarlos a las personas correspondientes; esto no es cifrado de extremo a extremo. Algunos metadatos, como identificadores, fechas, categorías y estados, permanecen consultables para que el servicio funcione.</p>

        <h2>Conservación y eliminación</h2>
        <p>Al solicitar el cierre de una cuenta, el software revoca el acceso y permite cancelar la solicitud durante 30 días. Si no se cancela, elimina la cuenta. Los relevos finalizados o cancelados se eliminan 90 días después de su fecha de fin; los informes de abuso vencen a los 180 días y los bloqueos, a los 90 días. Son plazos previstos por el software y pueden verse afectados por la operación y la configuración de la instancia.</p>
        <p>Los registros técnicos no se guardan en la base de datos de la aplicación. La especificación del producto prevé una retención máxima de 90 días y excluir tokens, credenciales, cookies, parámetros de URL y contenido privado; quien opera la instancia debe configurar y verificar los registros del proxy, alojamiento, correo y otros proveedores. El proxy también puede procesar la dirección IP para limitar solicitudes.</p>
        <p>La configuración prevista no realiza copias de seguridad. Un fallo del servidor puede causar la pérdida irreversible de los datos. No confíes en la aplicación como única copia de información necesaria para el cuidado.</p>

        <h2>Tus derechos y contacto</h2>
        <p>Para consultar, corregir, exportar o eliminar datos, o para ejercer otros derechos aplicables, contacta con la persona responsable identificada en la política completa de la instancia. La identidad y el canal de contacto deben mostrarse aquí antes del uso público; el repositorio del software no administra necesariamente la instancia ni puede tramitar solicitudes sobre ella.</p>

        <h2>Más información</h2>
        <p>Consulta <Link href="/cookies">Cookies y almacenamiento local</Link>, las <Link href="/preguntas-frecuentes">preguntas frecuentes</Link> y la página de <Link href="/ayuda">ayuda</Link>. Esta información no certifica por sí misma el cumplimiento legal de una instalación concreta.</p>
      </main>
      <PublicFooter />
    </div>
  );
}
