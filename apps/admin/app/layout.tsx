import type { ReactNode } from 'react';
import '@fontsource-variable/outfit';
import { brandStyleText } from '@web/brand';
import { stripExtensionAttributes } from '@web/browser/strip-extension-attributes';
import { LanguageProvider } from '@web/i18n/provider';
import { AdminShell } from '../src/components/AdminShell';
import { captureInstallPrompt } from '../src/install-prompt';
import { adminMetadata, adminViewport } from '../src/pwa';
import { readStaff } from '../src/staff';
import './globals.css';

export const dynamic = 'force-dynamic';
export const metadata = adminMetadata;
export const viewport = adminViewport;

export default async function RootLayout({ children, postBrief }: { children: ReactNode; postBrief: ReactNode }) {
  const staff = await readStaff();
  const role = typeof staff === 'string' ? staff : staff.role;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: stripExtensionAttributes }} />
        {role === 'admin' ? <script dangerouslySetInnerHTML={{ __html: captureInstallPrompt }} /> : null}
        <style>{brandStyleText()}</style>
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <LanguageProvider initialLanguage="en">
          <AdminShell role={role}>{children}</AdminShell>
          {postBrief}
        </LanguageProvider>
      </body>
    </html>
  );
}
