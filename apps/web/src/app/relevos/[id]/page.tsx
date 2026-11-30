import HandoffWizard from "../wizard";

export default async function HandoffDraftPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paso?: string }>;
}) {
  const { id } = await params;
  const { paso } = await searchParams;
  return <HandoffWizard handoffId={id} initialStep={paso === "3" ? 3 : paso === "2" ? 2 : 1} />;
}
