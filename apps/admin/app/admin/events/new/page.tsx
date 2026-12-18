import { adminActor, beginEventAction } from '@web/admin/actions';
import { AdminDenied } from '@web/components/AdminEventList';
import { redirect } from 'next/navigation';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function NewAdminEventPage() {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  if (!(await adminActor())) {
    return <AdminDenied />;
  }
  return beginEventAction();
}
