import { loadBookingMail, requireBookingsAdmin } from '../../../src/bookings-actions';
import { MailDesk } from '../../../src/components/MailDesk';

export const dynamic = 'force-dynamic';

export default async function BookingMailPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  await requireBookingsAdmin();
  const [sends, query] = await Promise.all([loadBookingMail(), searchParams]);
  return <MailDesk sends={sends} initialTo={query.to} />;
}
