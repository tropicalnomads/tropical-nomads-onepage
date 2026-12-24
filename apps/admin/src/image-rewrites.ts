export interface ImageRewrite {
  source: string;
  destination: string;
}

const productionOrigin = 'https://www.tropical-nomads.com';

// Local admin reads flyers and uploaded images itself. `pnpm start:admin` does not
// start the public site, so a rewrite to that site fails every image request.
export function adminImageRewrites(nodeEnv: string | undefined): ImageRewrite[] {
  if (nodeEnv !== 'production') {
    return [];
  }
  return [
    { source: '/catalog-assets/:path*', destination: `${productionOrigin}/catalog-assets/:path*` },
    { source: '/events/media/:path*', destination: `${productionOrigin}/events/media/:path*` },
    { source: '/shop/media/:path*', destination: `${productionOrigin}/shop/media/:path*` },
    { source: '/artists/media/:path*', destination: `${productionOrigin}/artists/media/:path*` },
  ];
}
