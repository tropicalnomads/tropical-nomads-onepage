function allowedRedirect(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
      return undefined;
    }
    if (url.protocol === 'https:' && url.pathname === '/account/callback') {
      return `${url.origin}${url.pathname}`;
    }
    if (url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.pathname === '/account/callback') {
      return `${url.origin}${url.pathname}`;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/** Cognito may return only to these hosts. A www session is not sent to the admin host. */
export function redirectUriForHost(configured: string | undefined, hostHeader: string | null): string | undefined {
  const host = (hostHeader ?? '').split(',')[0]?.trim().toLowerCase() ?? '';
  switch (host) {
    case 'www.tropical-nomads.com':
    case 'www.tropical-nomads.com:443':
      return 'https://www.tropical-nomads.com/account/callback';
    case 'dev.tropical-nomads.com':
    case 'dev.tropical-nomads.com:443':
      return 'https://dev.tropical-nomads.com/account/callback';
    case 'admin.tropical-nomads.com':
    case 'admin.tropical-nomads.com:443':
      return 'https://admin.tropical-nomads.com/account/callback';
    case '127.0.0.1:3100':
    case 'localhost:3100':
      return 'http://127.0.0.1:3100/account/callback';
    case '127.0.0.1:3200':
    case 'localhost:3200':
      return 'http://127.0.0.1:3200/account/callback';
    default:
      return allowedRedirect(configured ?? '');
  }
}
