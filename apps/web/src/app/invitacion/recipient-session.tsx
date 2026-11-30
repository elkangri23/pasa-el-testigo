"use client";

import { useEffect, useState } from "react";
import { RecipientInvitation } from "./recipient-invitation";
import { RecipientVerification } from "./recipient-verification";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export function RecipientSession() {
  const [state, setState] = useState<"checking" | "active" | "unverified">("checking");

  useEffect(() => {
    fetch(`${apiBase}/invitation/session`, {
      credentials: "include", cache: "no-store", referrerPolicy: "no-referrer"
    })
      .then((response) => setState(response.ok ? "active" : "unverified"))
      .catch(() => setState("unverified"));
  }, []);

  if (state === "checking") return <main className="workspace-page"><p className="field-help" role="status">Comprobando tu sesión…</p></main>;
  return state === "active" ? <RecipientInvitation /> : <RecipientVerification />;
}
