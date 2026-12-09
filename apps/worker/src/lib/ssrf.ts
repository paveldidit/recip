/**
 * SSRF guard. The worker must never become an open proxy into private networks.
 * Workers cannot resolve DNS themselves, so hostnames are checked by name; IP
 * literals (v4/v6, incl. mapped/NAT64/6to4 forms) are checked by range. Cloudflare's
 * network additionally refuses to connect to private ranges.
 */

export type UrlCheck = { ok: true; url: URL } | { ok: false; error: 'invalid-url' | 'blocked-host'; message: string };

const ALLOWED_PORTS = new Set(['', '80', '443']);
const BLOCKED_SUFFIXES = ['.local', '.localhost', '.internal', '.intranet', '.lan', '.home', '.corp', '.private', '.localdomain', '.home.arpa', '.onion'];
const BLOCKED_NAMES = new Set(['localhost', 'metadata', 'instance-data']);

export function checkUrl(raw: string | URL): UrlCheck {
  let url: URL;
  try {
    url = typeof raw === 'string' ? new URL(raw.trim()) : raw;
  } catch {
    return { ok: false, error: 'invalid-url', message: 'not a valid URL' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'invalid-url', message: 'only http(s) is allowed' };
  }
  if (url.username || url.password) {
    return { ok: false, error: 'blocked-host', message: 'credentials in URL are not allowed' };
  }
  if (!ALLOWED_PORTS.has(url.port)) {
    return { ok: false, error: 'blocked-host', message: 'port not allowed' };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host) return { ok: false, error: 'invalid-url', message: 'empty host' };

  if (host.startsWith('[')) {
    return isBlockedIPv6(host.slice(1, -1))
      ? { ok: false, error: 'blocked-host', message: 'IPv6 address not allowed' }
      : { ok: true, url };
  }
  if (/^[0-9.]+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    const parts = host.split('.');
    // WHATWG URL normalises valid numeric forms to dotted decimal; anything else is rejected.
    if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
      return { ok: false, error: 'blocked-host', message: 'numeric host not allowed' };
    }
    return isBlockedIPv4(parts.map(Number))
      ? { ok: false, error: 'blocked-host', message: 'IPv4 address not allowed' }
      : { ok: true, url };
  }
  if (BLOCKED_NAMES.has(host) || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, error: 'blocked-host', message: 'host not allowed' };
  }
  if (!host.includes('.')) {
    return { ok: false, error: 'blocked-host', message: 'single-label host not allowed' };
  }
  return { ok: true, url };
}

export function isBlockedIPv4(p: number[]): boolean {
  const [a = 0, b = 0, c = 0] = p;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224 // multicast, reserved, broadcast
  );
}

/** Expands an IPv6 literal into 8 16-bit groups, or undefined when malformed. */
export function parseIPv6(input: string): number[] | undefined {
  let s = input.toLowerCase().split('%')[0] ?? '';
  // embedded IPv4 tail
  const m = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s);
  if (m) {
    const n = m.slice(1, 5).map(Number);
    if (n.some((x) => x > 255)) return undefined;
    s = s.slice(0, m.index) + ((n[0]! << 8) | n[1]!).toString(16) + ':' + ((n[2]! << 8) | n[3]!).toString(16);
  }
  const halves = s.split('::');
  if (halves.length > 2) return undefined;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return undefined;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  const out = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return out.length === 8 && out.every((n) => !Number.isNaN(n)) ? out : undefined;
}

export function isBlockedIPv6(addr: string): boolean {
  const g = parseIPv6(addr);
  if (!g) return true; // unparsable → refuse
  const v4 = (hi: number, lo: number) => [hi >> 8, hi & 255, lo >> 8, lo & 255];
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g as [number, number, number, number, number, number, number, number];
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0) {
    if (g5 === 0xffff) return isBlockedIPv4(v4(g6, g7)); // ::ffff:a.b.c.d
    return true; // ::, ::1, deprecated IPv4-compatible
  }
  if (g0 === 0x64 && g1 === 0xff9b) return isBlockedIPv4(v4(g6, g7)); // NAT64
  if (g0 === 0x2002) return isBlockedIPv4(v4(g1, g2)); // 6to4
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0xdb8)) return true; // Teredo, documentation
  return (g0 & 0xe000) !== 0x2000; // only global unicast 2000::/3 passes
}
