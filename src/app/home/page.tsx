import { redirect } from 'next/navigation';

/** Home became Orders. Installed apps and alerts sent before then still open /home. */
export default function HomeRedirect() {
  redirect('/orders');
}
