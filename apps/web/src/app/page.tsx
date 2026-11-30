import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page">
      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">Pasa el Testigo</p>
        <h1 id="page-title">Deja instrucciones claras para quien se hace cargo.</h1>
        <p className="description">
          Prepara un relevo sencillo y comparte solo la información que cada persona necesita.
        </p>
        <div className="actions">
          <Link className="primary-action" href="/crear-cuenta">Crear una cuenta</Link>
          <Link className="secondary-action" href="/acceso">Iniciar sesión</Link>
        </div>
      </section>

      <p className="setup-note" id="proximo-paso">
        Recibirás un código por correo para verificar tu cuenta. Los destinatarios podrán consultar
        sus instrucciones sin crear una cuenta.
      </p>
    </main>
  );
}
