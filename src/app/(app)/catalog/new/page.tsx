import { redirect } from 'next/navigation';

// Adding a product is a popup on Products now; old links still land on it.
export default function NewItemPage() {
  redirect('/catalog?new=1');
}
