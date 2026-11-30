import type { Metadata } from "next";
import { RecipientVerification } from "./recipient-verification";

export const metadata: Metadata = {
  title: "Invitación · Pasa el Testigo",
  robots: { index: false, follow: false }
};

export default function InvitationSessionPage() {
  return <RecipientVerification />;
}
