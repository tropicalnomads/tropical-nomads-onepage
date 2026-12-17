import { NextResponse, type NextRequest } from 'next/server';
import { apexRedirectTarget, isPublicPath, localeFromLangParam } from './src/seo/urls.ts';

export function proxy(request: NextRequest) {
  const destination = apexRedirectTarget(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    request.nextUrl.pathname,
    request.nextUrl.search,
  );
  if (destination) {
    return NextResponse.redirect(destination, 308);
  }
  const headers = new Headers(request.headers);
  headers.delete('x-tn-locale');
  if (isPublicPath(request.nextUrl.pathname)) {
    headers.set('x-tn-locale', localeFromLangParam(request.nextUrl.searchParams.get('lang')));
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
