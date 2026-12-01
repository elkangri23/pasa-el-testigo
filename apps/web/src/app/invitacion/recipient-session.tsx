"use client";

import { useEffect, useRef, useState } from "react";
import { RecipientInvitation } from "./recipient-invitation";
import { RecipientVerification } from "./recipient-verification";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export function RecipientSession() {
  const [state, setState] = useState<"checking" | "active" | "unverified">("checking");
  const [invitationToken, setInvitationToken] = useState("");
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const fragmentToken = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (fragmentToken) {
      window.history.replaceState(window.history.state, "", "/invitacion");
      setInvitationToken(fragmentToken);
      setState("unverified");
      return;
    }
    fetch(`${apiBase}/invitation/session`, {
      credentials: "include", cache: "no-store", referrerPolicy: "no-referrer"
    })
      .then((response) => setState(response.ok ? "active" : "unverified"))
      .catch(() => setState("unverified"));
  }, []);

  if (state === "checking") return <main className="workspace-page"><p className="field-help" role="status">Comprobando tu sesión…</p></main>;
  return state === "active" ? <RecipientInvitation /> : <RecipientVerification token={invitationToken || undefined} />;
}
