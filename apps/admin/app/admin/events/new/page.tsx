import { adminActor } from '@web/admin/actions';
import { defaultGuestListFields, emptyEventValues } from '@web/admin/values';
import { loadArtistProfiles } from '@web/artists/load';
import { loadVenues } from '@web/venues/load';
import { AdminEventForm } from '@web/components/AdminEventForm';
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
  const actor = await adminActor();
  if (!actor) {
    return <AdminDenied />;
  }
  return (
    <AdminEventForm
      values={emptyEventValues()}
      artists={await loadArtistProfiles()}
      venues={await loadVenues()}
      sold={{}}
      phase="draft"
      initialGuestLists={defaultGuestListFields()}
    />
  );
}
