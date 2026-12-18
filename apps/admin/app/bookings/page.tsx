import { redirect } from 'next/navigation';
import { BookingsHome } from '../../src/components/BookingsHome';
import { readStaff } from '../../src/staff';

export const dynamic = 'force-dynamic';

export default async function BookingsPage() {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  return <BookingsHome />;
}
