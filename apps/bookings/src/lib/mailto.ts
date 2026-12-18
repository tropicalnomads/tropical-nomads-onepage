export const BOOKING_EMAIL = 'bookings@tropical-nomads.com';

export interface BookingRequest {
  name: string;
  email: string;
  event: string;
  city: string;
  date: string;
  artist: string;
  message: string;
}

export function buildBookingMailto(request: BookingRequest): string {
  const subjectParts = ['Booking request'];
  if (request.artist.trim()) {
    subjectParts.push(request.artist.trim());
  }
  if (request.event.trim()) {
    subjectParts.push(request.event.trim());
  }
  const subject = subjectParts.join(' - ');

  const bodyLines = [
    `Name: ${request.name}`,
    `Email: ${request.email}`,
    `Event: ${request.event}`,
    `City / Country: ${request.city}`,
    `Date: ${request.date}`,
    `Artist requested: ${request.artist}`,
    '',
    'Message:',
    request.message,
  ];
  const body = bodyLines.join('\n');

  const params = new URLSearchParams({ subject, body });
  // URLSearchParams encodes spaces as "+", but mail clients expect %20 in mailto bodies.
  const query = params.toString().replace(/\+/g, '%20');
  return `mailto:${BOOKING_EMAIL}?${query}`;
}
