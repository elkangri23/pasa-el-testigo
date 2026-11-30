import type { Metadata } from "next";
import { RecipientSession } from "./recipient-session";

export const metadata: Metadata = {
  title: "Invitación · Pasa el Testigo",
  robots: { index: false, follow: false }
};

export default function InvitationSessionPage() {
  return <RecipientSession />;
}
