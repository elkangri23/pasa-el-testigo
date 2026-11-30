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
          <a className="primary-action" href="#proximo-paso">Preparar mi primer relevo</a>
          <a className="secondary-action" href="#proximo-paso">Abrir un enlace recibido</a>
        </div>
      </section>

      <p className="setup-note" id="proximo-paso">
        La estructura del proyecto está lista. La siguiente entrega incorpora el acceso a la API
        y la persistencia local.
      </p>
    </main>
  );
}
