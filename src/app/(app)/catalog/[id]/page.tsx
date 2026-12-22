import { redirect } from 'next/navigation';

// A product opens in a popup on Products now; old links still land on it.
export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/catalog?item=${encodeURIComponent(id)}`);
}
