"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/inicio", label: "Inicio", icon: "⌂" },
  { href: "/fichas", label: "Fichas", icon: "▤" },
  { href: "/relevos", label: "Relevos", icon: "⇄" },
  { href: "/cuenta", label: "Cuenta", icon: "●" }
];

export function WorkspaceNavigation() {
  const pathname = usePathname();
  const visible = items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  if (!visible) return null;
  return <>
    <a className="skip-link workspace-skip-link" href="#workspace-main">Saltar al contenido</a>
    <nav className="workspace-nav" aria-label="Navegación principal"><ul>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return <li key={item.href}><Link href={item.href} aria-current={active ? "page" : undefined}>
          <span aria-hidden="true">{item.icon}</span>{item.label}
        </Link></li>;
      })}
    </ul></nav>
  </>;
}
