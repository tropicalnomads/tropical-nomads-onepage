import { beginEventAction } from '@web/admin/actions';
import { redirect } from 'next/navigation';
import { readStaff } from '../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function NewProductionPage({ searchParams }: { searchParams: Promise<{ partyId?: string }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role !== 'admin') {
    redirect('/');
  }
  const { partyId } = await searchParams;
  if (partyId && /^[A-Za-z0-9_-]{1,80}$/.test(partyId)) {
    redirect(`/admin/events/${partyId}?part=details`);
  }
  return beginEventAction();
}
