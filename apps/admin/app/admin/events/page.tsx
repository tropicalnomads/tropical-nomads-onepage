import { AdminHubPage } from '@web/components/AdminHubPage';
import { redirect } from 'next/navigation';
import { readStaff } from '../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function AdminEventsPage() {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  return <AdminHubPage tab="events" />;
}
