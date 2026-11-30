import type { Metadata } from "next";
import { RecipientVerification } from "../recipient-verification";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Verifica tu invitación · Pasa el Testigo",
  robots: { index: false, follow: false },
  referrer: "no-referrer"
};

export default async function InvitationLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <RecipientVerification token={token} />;
}
