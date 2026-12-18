import type { ReactNode } from 'react';
import '../src/styles/globals.css';

export const metadata = {
  title: 'Tropical Nomads Bookings',
  description: 'The Tropical Nomads artist roster.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <header className="border-b border-white/10 px-5 py-4">
          <a href="/" className="text-lg font-black tracking-tight">Tropical Nomads Bookings</a>
          <a href="/artists" className="ml-6 text-sm font-bold text-ozora-yellow">Artists</a>
        </header>
        <div className="min-h-[70vh]">{children}</div>
      </body>
    </html>
  );
}
