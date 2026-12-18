import type { ReactNode } from 'react';
import '@fontsource-variable/outfit';
import { brandStyleText } from '@web/brand';
import { LanguageProvider } from '@web/i18n/provider';
import { AdminShell } from '../src/components/AdminShell';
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
          <AdminShell role={typeof staff === 'string' ? staff : staff.role}>{children}</AdminShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
