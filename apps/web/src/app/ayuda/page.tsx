import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter } from "../public-footer";

export const metadata: Metadata = {
  title: "Ayuda · Pasa el Testigo",
  description: "Cómo obtener ayuda con un relevo de cuidados.",
  robots: { index: true, follow: true }
};

export default function HelpPage() {
  return (
    <main className="public-page">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <article className="public-content public-article" id="contenido" tabIndex={-1}>
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Ayuda</p>
        <h1 id="page-title">¿Necesitas ayuda con un relevo?</h1>
        <p className="description">Estas respuestas cubren los pasos más habituales. Por privacidad, no incluyas datos de salud, contraseñas ni enlaces de invitación en mensajes públicos.</p>

        <h2>Si has recibido una invitación</h2>
        <ul>
          <li>Abre el enlace que te enviaron y verifica el correo al que se asignó la invitación. No necesitas crear una cuenta.</li>
          <li>Si no encuentras el correo con el código, revisa la carpeta de correo no deseado. En la pantalla de verificación puedes solicitar otro código.</li>
          <li>Si el enlace ya no funciona, contacta directamente con quien preparó el relevo para que revise el destinatario o emita otro enlace.</li>
          <li>El botón de recepción registra que has recibido esa versión y la fecha; no sustituye una conversación ni una confirmación de lectura de cada instrucción.</li>
        </ul>

        <h2>Durante el relevo</h2>
        <ul>
          <li>Las llaves, claves y códigos compartidos se muestran al comenzar el relevo.</li>
          <li>Para informar de una corrección o cambio, usa el contacto de la ficha y la herramienta de llamada o correo de tu dispositivo.</li>
          <li>Si una invitación no solicitada te resulta inapropiada, usa las opciones para denunciarla o bloquear futuras invitaciones desde la invitación verificada.</li>
        </ul>

        <h2>Si preparas el relevo</h2>
        <p>Comprueba el correo de cada destinatario y revisa la vista previa antes de enviar. Para cambiar un destinatario o retirar un acceso, abre el relevo desde tu cuenta.</p>
        <p>La información legal y el canal de contacto pertenecen a cada instancia. Si necesitas ejercer un derecho sobre tus datos, consulta la página de <Link href="/privacidad">privacidad</Link> y el canal indicado por la persona responsable de la instancia que estás usando.</p>

        <h2>Accesibilidad</h2>
        <p>Puedes recorrer esta página con Tab y Mayús+Tab. Si una función no se puede usar con teclado o tecnología de apoyo, contacta con quien administra la instancia e indica la página afectada sin enviar información privada.</p>
      </article>
      <PublicFooter />
    </main>
  );
}
