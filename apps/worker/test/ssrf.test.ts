import { describe, expect, it } from 'vitest';
import { checkUrl } from '../src/lib/ssrf';

const blocked = [
  'http://localhost/', 'http://LOCALHOST:80/', 'http://foo.localhost/', 'http://printer.local/', 'http://db.internal/',
  'http://metadata.google.internal/computeMetadata/v1/', 'http://intranet/', 'http://router.lan/',
  'http://127.0.0.1/', 'http://127.1/', 'http://2130706433/', 'http://0x7f000001/', 'http://0177.0.0.1/',
  'http://0.0.0.0/', 'http://10.0.0.5/', 'http://10.255.255.255/', 'http://172.16.0.1/', 'http://172.31.255.1/',
  'http://192.168.1.1/', 'http://169.254.169.254/latest/meta-data/', 'http://169.254.0.1/', 'http://100.64.0.1/',
  'http://100.127.255.255/', 'http://192.0.2.1/', 'http://198.18.0.1/', 'http://224.0.0.1/', 'http://255.255.255.255/',
  'http://[::1]/', 'http://[::]/', 'http://[fe80::1]/', 'http://[fc00::1]/', 'http://[fd12:3456::1]/',
  'http://[::ffff:127.0.0.1]/', 'http://[::ffff:10.0.0.1]/', 'http://[::ffff:a9fe:a9fe]/', 'http://[64:ff9b::7f00:1]/',
  'http://[2002:7f00:1::]/', 'http://[2001:db8::1]/', 'http://[ff02::1]/',
  'http://example.com:8080/', 'https://example.com:22/', 'http://user:pw@example.com/',
];
const allowed = [
  'https://www.chefkoch.de/rezepte/1', 'http://example.com/', 'https://1.1.1.1/', 'https://172.15.0.1/',
  'https://172.32.0.1/', 'https://100.63.0.1/', 'https://[2606:4700:4700::1111]/', 'https://example.com:443/x',
  'https://sub.domain.example.org/a?b=c',
];

describe('SSRF guard', () => {
  it.each(blocked)('blocks %s', (u) => {
    const r = checkUrl(u);
    expect(r.ok).toBe(false);
  });
  it.each(allowed)('allows %s', (u) => {
    expect(checkUrl(u).ok).toBe(true);
  });
  it.each(['ftp://example.com/', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,hi', 'not a url', ''])(
    'rejects non-http(s) / invalid %s',
    (u) => {
      const r = checkUrl(u);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe('invalid-url');
    },
  );
  it('reports blocked-host for private targets', () => {
    const r = checkUrl('http://10.0.0.1/');
    expect(r.ok === false && r.error).toBe('blocked-host');
  });
});
