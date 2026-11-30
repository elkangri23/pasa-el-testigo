import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./styles.css";
import { WorkspaceNavigation } from "./workspace-navigation";

export const metadata: Metadata = {
  title: "Pasa el Testigo",
  description: "Deja instrucciones claras para quien se hace cargo."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body><div className="app-frame"><WorkspaceNavigation />{children}</div></body>
    </html>
  );
}
