import CardEditor from "./card-editor";

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CardEditor cardId={id} />;
}
