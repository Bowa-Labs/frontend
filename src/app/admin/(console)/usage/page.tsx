import { redirect } from 'next/navigation';

/** Usage and cost became Money; old bookmarks keep working. */
export default function UsageRedirect() {
  redirect('/admin/money');
}
