import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from './SettingsPage';

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

function withRegistration(waiting: boolean) {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: () => Promise.resolve(waiting ? { waiting: {} } : {}) },
  });
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );

describe('app version at the bottom of the settings (decision 254)', () => {
  it('shows build date and time', async () => {
    withRegistration(false);
    renderPage();
    const line = await screen.findByTestId('app-version');
    // build time fixed in vitest.config.ts; shown in the local time of the device
    const expected = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date('2026-12-21T13:03:00.000Z'));
    expect(line.textContent).toBe(`App-Stand ${expected}`);
    expect(expected).toMatch(/^21\.12\.2026, \d{2}:\d{2}$/);
  });

  it('adds "Update wartet" while an update is waiting', async () => {
    withRegistration(true);
    renderPage();
    const line = await screen.findByTestId('app-version');
    await vi.waitFor(() => expect(line.textContent).toMatch(/^App-Stand 21\.12\.2026, \d{2}:\d{2} · Update wartet$/));
  });

  it('is a link to "Neu in reciP" (decision 268)', async () => {
    withRegistration(false);
    renderPage();
    const link = await screen.findByRole('link', { name: /^App-Stand 21\.12\.2026, \d{2}:\d{2}\. Zeigt, was neu in reciP ist$/ });
    expect(link.getAttribute('href')).toBe('/changelog');
    expect(screen.getByTestId('app-version').contains(link)).toBe(true);
  });
});
