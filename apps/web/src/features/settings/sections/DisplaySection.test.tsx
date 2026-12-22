import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DisplaySection from './DisplaySection';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('display settings (decision 254)', () => {
  it('shows the bar colour hint in the installed app on Android, without the probe line', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID);
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q === '(display-mode: standalone)',
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<DisplaySection />, { wrapper: MemoryRouter });
    await Promise.resolve();
    expect(screen.getByText(/Die Leiste unten am Handy übernimmt die Farbe/)).toBeTruthy();
    expect(screen.queryByText(/Gemeldete Balkenfarbe/)).toBeNull();
    expect(screen.queryByText(/App-Stand/)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
