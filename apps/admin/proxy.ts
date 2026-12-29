import { NextResponse, type NextRequest } from 'next/server';

const sessionCookieName = 'tn:account:v1';

export function proxy(request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  if (path.startsWith('/account')) {
    return NextResponse.next();
  }
  const token = request.cookies.get(sessionCookieName)?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = '/account/sign-in';
    url.search = '';
    if (/^\/social\/reminder\/[a-f0-9-]{36}$/.test(path)) url.searchParams.set('next', path);
    const response = NextResponse.redirect(url);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|branding|icons|artist-portraits|favicon.ico|.*\\..*).*)'],
};
