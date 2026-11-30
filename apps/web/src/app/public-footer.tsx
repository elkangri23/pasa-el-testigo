import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="public-footer" aria-label="Información del servicio">
      <nav aria-label="Ayuda y privacidad">
        <Link href="/ayuda">Ayuda</Link>
        <Link href="/preguntas-frecuentes">Preguntas frecuentes</Link>
        <Link href="/privacidad">Privacidad</Link>
        <Link href="/cookies">Cookies</Link>
      </nav>
      <p>Pasa el Testigo · Instrucciones claras para cada relevo.</p>
    </footer>
  );
}
