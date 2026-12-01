import Link from "next/link";
import { PublicFooter } from "./public-footer";

export default function HomePage() {
  return (
    <div className="public-page">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <main className="public-content" id="contenido" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="page-title">
          <p className="eyebrow">Pasa el Testigo · Relevos de cuidado</p>
          <h1 id="page-title">Deja instrucciones claras para quien se hace cargo.</h1>
          <p className="description">
            Prepara lo importante para cuidar de una persona, un animal o una casa. Elige qué compartir
            y quién lo recibe; la otra persona podrá consultarlo sin crear una cuenta.
          </p>
          <div className="landing-actions">
            <Link className="primary-action" href="/crear-cuenta">Preparar mi primer relevo</Link>
            <Link className="secondary-action" href="/invitacion">Abrir un enlace recibido</Link>
          </div>
          <p className="setup-note">Un relevo puede incluir horarios, contactos, rutinas y detalles que hayas elegido compartir.</p>
        </section>

        <section className="landing-how" aria-labelledby="how-title">
          <h2 id="how-title">Un relevo sencillo, paso a paso</h2>
          <ol className="steps-list">
            <li><strong>Prepara una ficha.</strong> Guarda la información útil para el cuidado.</li>
            <li><strong>Elige qué compartir.</strong> Prepara instrucciones para cada persona y ocasión.</li>
            <li><strong>Envía y confirma.</strong> Quien recibe verifica su correo y confirma que recibió las instrucciones.</li>
          </ol>
        </section>

        <section className="landing-example" aria-labelledby="example-title">
          <h2 id="example-title">Por ejemplo</h2>
          <p>Si alguien cuida de Lilo este fin de semana, puedes compartir sus paseos, comida y teléfono del veterinario. Las llaves y los códigos solo aparecen cuando empieza el relevo, si decides incluirlos.</p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
