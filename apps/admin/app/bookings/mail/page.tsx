import { loadBookingMail, requireBookingsAdmin } from '../../../src/bookings-actions';
import { MailDesk } from '../../../src/components/MailDesk';

export const dynamic = 'force-dynamic';

export default async function BookingMailPage() {
  await requireBookingsAdmin();
  const sends = await loadBookingMail();
  return <MailDesk sends={sends} />;
}
