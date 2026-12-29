import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { selectLocale } from 'tropical-nomads-shared';
import '@fontsource-variable/outfit';
import { brandStyleText } from '@web/brand';
import { stripExtensionAttributes } from '@web/browser/strip-extension-attributes';
import { LanguageProvider } from '@web/i18n/provider';
import { AdminLoading } from '../src/components/AdminPending';
import { AdminRouteError } from '../src/components/AdminRouteError';
import { AdminShell } from '../src/components/AdminShell';
import { captureInstallPrompt } from '../src/install-prompt';
import { adminMetadata, adminViewport } from '../src/pwa';
import { readStaff } from '../src/staff';
import './globals.css';

export const dynamic = 'force-dynamic';
export const metadata = adminMetadata;
export const viewport = adminViewport;

export default async function RootLayout({ children, postBrief }: { children: ReactNode; postBrief: ReactNode }) {
  const initialLanguage = selectLocale(undefined, (await headers()).get('accept-language')?.split(/[,;]/, 1)[0]);
  return (
    <html lang={initialLanguage} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: stripExtensionAttributes }} />
        <style>{brandStyleText()}</style>
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <LanguageProvider initialLanguage={initialLanguage}>
          <Suspense fallback={<AdminLoading />}>
            <AdminFrame postBrief={postBrief}>{children}</AdminFrame>
          </Suspense>
        </LanguageProvider>
      </body>
    </html>
  );
}

async function AdminFrame({ children, postBrief }: { children: ReactNode; postBrief: ReactNode }) {
  let staff: Awaited<ReturnType<typeof readStaff>>;
  try {
    staff = await readStaff();
  } catch (error) {
    unstable_rethrow(error);
    return <AdminRouteError session />;
  }
  const role = typeof staff === 'string' ? staff : staff.role;
  return (
    <>
      {role === 'admin' ? <script dangerouslySetInnerHTML={{ __html: captureInstallPrompt }} /> : null}
      <AdminShell role={role}>{children}</AdminShell>
      {postBrief}
    </>
  );
}
