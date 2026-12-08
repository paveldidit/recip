const LOCAL_DEV = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function isOriginAllowed(origin: string, allowed: string | undefined): boolean {
  if (LOCAL_DEV.test(origin)) return true;
  return (allowed ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
    .includes(origin.replace(/\/+$/, ''));
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, x-recip-key',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}
