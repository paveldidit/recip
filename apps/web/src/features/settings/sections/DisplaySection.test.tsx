import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import DisplaySection from './DisplaySection';
import { readNavBarProbe } from '../../../services/theme';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function setup({ ua, standalone }: { ua: string; standalone: boolean }) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q === '(display-mode: standalone)' ? standalone : false,
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function mockManifest(body: unknown, ok = true) {
  const fetchMock = vi.fn((_url: string) => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  document.head.innerHTML =
    '<link rel="manifest" href="/recip/manifest-cobalt-dark.webmanifest"><meta name="theme-color" content="#121830">';
  localStorage.setItem('recip.colorScheme', 'cobalt');
  localStorage.setItem('recip.theme', 'dark');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('bar colour probe (decision 246)', () => {
  it('shows file, theme_color of that file and build time in the installed app on Android', async () => {
    setup({ ua: ANDROID, standalone: true });
    const fetchMock = mockManifest({ theme_color: '#121830' });
    render(<DisplaySection />);
    const line = await screen.findByTestId('navbar-probe');
    expect(line.textContent).toContain('Gemeldete Balkenfarbe: #121830 (manifest-cobalt-dark.webmanifest)');
    expect(line.textContent).toContain('App-Stand 21.12.2026');
    expect(line.textContent).not.toContain('Statusleiste');
    expect(line.textContent).not.toContain('Update wartet');
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/manifest-cobalt-dark\.webmanifest$/);
  });

  it('names the status bar colour only when it differs', async () => {
    setup({ ua: ANDROID, standalone: true });
    mockManifest({ theme_color: '#F7F9FF' });
    render(<DisplaySection />);
    const line = await screen.findByTestId('navbar-probe');
    expect(line.textContent).toContain('Gemeldete Balkenfarbe: #F7F9FF');
    expect(line.textContent).toContain('Statusleiste: #121830');
  });

  it('says "nicht lesbar" when the manifest cannot be read', async () => {
    setup({ ua: ANDROID, standalone: true });
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
    render(<DisplaySection />);
    const line = await screen.findByTestId('navbar-probe');
    expect(line.textContent).toContain('Gemeldete Balkenfarbe: nicht lesbar (manifest-cobalt-dark.webmanifest)');
  });

  it('is not shown in a browser tab on Android', async () => {
    setup({ ua: ANDROID, standalone: false });
    mockManifest({ theme_color: '#121830' });
    render(<DisplaySection />);
    await Promise.resolve();
    expect(screen.queryByTestId('navbar-probe')).toBeNull();
  });

  it('is not shown in an installed app outside Android', async () => {
    setup({ ua: DESKTOP, standalone: true });
    mockManifest({ theme_color: '#121830' });
    render(<DisplaySection />);
    await Promise.resolve();
    expect(screen.queryByTestId('navbar-probe')).toBeNull();
  });
});

describe('readNavBarProbe', () => {
  it('reports a waiting service worker update', async () => {
    mockManifest({ theme_color: '#121830' });
    vi.stubGlobal('navigator', {
      ...navigator,
      serviceWorker: { getRegistration: () => Promise.resolve({ waiting: {} }) },
    });
    const probe = await readNavBarProbe();
    expect(probe).toEqual({
      manifestFile: 'manifest-cobalt-dark.webmanifest',
      themeColor: '#121830',
      metaColor: '#121830',
      buildTime: '2026-12-21T13:03:00.000Z',
      updateWaiting: true,
    });
  });

  it('leaves values undefined without link, with a 404 or without theme_color', async () => {
    mockManifest({}, false);
    expect((await readNavBarProbe()).themeColor).toBeUndefined();
    mockManifest({ name: 'x' });
    expect((await readNavBarProbe()).themeColor).toBeUndefined();
    document.head.innerHTML = '';
    const probe = await readNavBarProbe();
    expect(probe.manifestFile).toBeUndefined();
    expect(probe.metaColor).toBeUndefined();
    expect(probe.updateWaiting).toBe(false);
  });
});
