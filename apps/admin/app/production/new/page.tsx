import { redirect } from 'next/navigation';
import { loadAdminEventList } from '@web/admin/actions';
import { productionFormAction } from '../../../src/production-actions';
import { readStaff } from '../../../src/staff';
import { NativeSelect } from '@web/components/ui/NativeSelect';

export const dynamic = 'force-dynamic';

function venueOf(venue: unknown): { city: string; name: string } {
  if (typeof venue !== 'object' || venue === null || Array.isArray(venue)) {
    return { city: '', name: '' };
  }
  const record = venue as { city?: unknown; name?: unknown };
  return {
    city: typeof record.city === 'string' ? record.city : '',
    name: typeof record.name === 'string' ? record.name : '',
  };
}

export default async function NewProductionPage({ searchParams }: { searchParams: Promise<{ partyId?: string }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role !== 'admin') {
    redirect('/');
  }
  const { partyId } = await searchParams;
  const party = partyId ? (await loadAdminEventList()).find((item) => item.id === partyId && item.event.external !== true) : undefined;
  const venue = venueOf(party?.event.venue);
  const title = party?.event.title ?? '';
  const brand = title.toLowerCase().includes('nomads') ? 'tropical-nomads' : 'tropical-groove';
  return (
    <main className="px-4 py-8">
      <form action={productionFormAction} className="mx-auto grid max-w-lg gap-3">
        <input type="hidden" name="intent" value="create" />
        {party ? <input type="hidden" name="partyId" value={party.id} /> : null}
        <h1 className="font-display text-3xl font-bold text-ozora-cream">Nova festa</h1>
        <input name="title" required defaultValue={title} className="rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-ozora-cream" />
        <input
          name="dateStart"
          type="date"
          required
          defaultValue={party?.event.dateStart.slice(0, 10) ?? ''}
          className="rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-ozora-cream"
        />
        <input name="city" defaultValue={venue.city} className="rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-ozora-cream" />
        <input name="venueName" defaultValue={venue.name} className="rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-ozora-cream" />
        <NativeSelect name="brand" defaultValue={brand} className="rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-ozora-cream">
          <option value="tropical-groove">Tropical Groove</option>
          <option value="tropical-nomads">Tropical Nomads</option>
          <option value="other">Other</option>
        </NativeSelect>
        <NativeSelect name="currency" defaultValue="EUR" className="rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-ozora-cream">
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
        </NativeSelect>
        <button type="submit" className="rounded-full bg-ozora-yellow px-4 py-3 text-sm font-bold text-ozora-ink">
          Abrir produção
        </button>
      </form>
    </main>
  );
}
