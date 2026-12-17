import type { ReactNode } from 'react';
import '@fontsource-variable/outfit';
import { brandStyleText } from '@web/brand';
import { LanguageProvider } from '@web/i18n/provider';
import { AdminHeader } from '../src/components/AdminHeader';
import { readStaff } from '../src/staff';
import './globals.css';

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: ReactNode }) {
  const staff = await readStaff();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style>{brandStyleText()}</style>
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <LanguageProvider initialLanguage="en">
          <div className="flex min-h-dvh flex-col">
            {staff === 'signed-out' ? null : <AdminHeader role={staff === 'denied' ? 'denied' : staff.role} />}
            {children}
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
