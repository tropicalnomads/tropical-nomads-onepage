import type { Metadata, MetadataRoute, Viewport } from 'next';
import { palette } from '../../one-pager/src/theme/palette.ts';

const name = 'Tropical Nomads Admin';
const shortName = 'Nomads Admin';
const themeColor = palette.brand.navy;

export const appleTouchIcon = { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' } as const;

export const adminMetadata = {
  title: name,
  applicationName: name,
  appleWebApp: { capable: true, title: shortName, statusBarStyle: 'black' },
  // Next emits the generic mobile-web-app-capable tag; keep the older iOS fallback, too.
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: { icon: '/favicon.ico', apple: appleTouchIcon },
} satisfies Metadata;

export const adminViewport = {
  themeColor,
  colorScheme: 'dark',
  // Keep the viewport inside iOS's safe area, including fixed dialogs and controls.
  viewportFit: 'auto',
} satisfies Viewport;

export const adminManifest = {
  id: '/tropical-nomads-admin',
  name,
  short_name: shortName,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  theme_color: themeColor,
  background_color: themeColor,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
} satisfies MetadataRoute.Manifest;
