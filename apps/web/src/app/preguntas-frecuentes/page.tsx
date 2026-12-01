import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter } from "../public-footer";

export const metadata: Metadata = {
  title: "Preguntas frecuentes · Pasa el Testigo",
  description: "Respuestas sobre invitaciones, instrucciones y datos compartidos.",
  robots: { index: true, follow: true }
};

const questions = [
  ["¿Necesito una cuenta para recibir un relevo?", "No. Abre el enlace recibido y verifica el correo al que se asignó la invitación."],
  ["¿Qué confirma el botón de recepción?", "Registra que recibiste la versión de instrucciones que tienes abierta y su fecha. Si hay una actualización importante, la persona que preparó el relevo puede pedirte que confirmes la nueva versión."],
  ["¿Puedo cambiar el correo de la invitación?", "La persona que creó el relevo debe revisar el cambio de destinatario y enviar una invitación nueva. El acceso anterior se retira."],
  ["¿Por qué todavía no veo las llaves o los códigos?", "Se muestran al comenzar el relevo cuando la persona creadora los incluyó en la información compartida."],
  ["¿Puedo corregir las instrucciones?", "No puedes editar la ficha de otra persona desde la invitación. Usa el contacto incluido para comunicar la corrección."],
  ["¿Qué información verá quien recibe?", "Solo la selección preparada para esa invitación. Cada destinatario puede recibir una selección distinta."],
  ["¿Cómo se tratan los datos de salud o de menores?", "Son datos opcionales y deben añadirse solo cuando sean necesarios para el cuidado. La persona creadora elige expresamente si los comparte con cada destinatario. Consulta la política de privacidad de la instancia."],
  ["¿Puedo usar esta aplicación para una urgencia?", "No. Es una herramienta para organizar instrucciones de un relevo; no es un servicio de emergencias ni sustituye las indicaciones de profesionales."],
  ["¿Qué pasa con mis datos si se borra el servidor?", "La configuración prevista no usa copias de seguridad. Un fallo puede causar una pérdida irreversible. La persona operadora debe valorar este riesgo antes de ofrecer su instancia para datos reales."]
] as const;

export default function FaqPage() {
  return (
    <main className="public-page">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <article className="public-content public-article" id="contenido" tabIndex={-1}>
        <Link className="back-link" href="/">Pasa el Testigo</Link>
        <p className="eyebrow">Respuestas rápidas</p>
        <h1 id="page-title">Preguntas frecuentes</h1>
        <div className="faq-list">
          {questions.map(([question, answer]) => <section key={question} aria-labelledby={`faq-${question}`}>
            <h2 id={`faq-${question}`}>{question}</h2>
            <p>{answer}</p>
          </section>)}
        </div>
        <p>¿No encuentras la respuesta? Visita <Link href="/ayuda">Ayuda</Link> o revisa <Link href="/privacidad">Privacidad</Link>.</p>
      </article>
      <PublicFooter />
    </main>
  );
}
