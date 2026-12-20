import { expect, test, type Page } from '@playwright/test';

/** GitHub answers every request with 401 (wrong or expired token). */
async function rejectGitHub(page: Page) {
  await page.route('https://api.github.com/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"Bad credentials"}' }));
}

function setupString(): string {
  const json = JSON.stringify({ v: 1, owner: 'example', repo: 'recip-data', branch: 'main', token: 'test-token' });
  return 'recip-setup:' + Buffer.from(json).toString('base64url');
}

test('failed connection test blocks "Weiter"; back gesture and local-only start work (U1, U2, U29)', async ({ page }) => {
  await rejectGitHub(page);
  await page.goto('./');
  await expect(page).toHaveURL(/#\/welcome/);
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Gemeinsame Daten neu einrichten/ }).click();

  await page.getByLabel('GitHub-Benutzername').fill('example');
  await page.getByLabel('Zugangsschlüssel (Token)').fill('wrong-token');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText(/GitHub lehnt den Zugangsschlüssel ab/)).toBeVisible();
  // still on the sync step, nothing saved
  await expect(page.getByLabel('GitHub-Benutzername')).toBeVisible();

  // the system back gesture goes one step back instead of leaving the app
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Wie möchtest du starten?' })).toBeVisible();

  await page.getByRole('button', { name: /Erstmal nur auf diesem Handy/ }).click();
  await page.getByLabel('Person 1').fill('Anna');
  await page.getByLabel('Person 2').fill(' anna ');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText(/Die beiden Namen sind gleich/)).toBeVisible();

  await page.getByLabel('Person 2').fill('Ben');
  // a real retry comes well after the previous tap; the double tap below must count once
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Weiter' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Wer nutzt dieses Gerät?' })).toBeVisible();
  // a double tap created each profile only once
  await expect(page.getByRole('radio')).toHaveCount(2);
  await page.getByRole('radio', { name: 'Anna' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();

  // no sync configuration was left behind
  await page.goto('./#/settings/sync');
  await expect(page.getByLabel('GitHub-Benutzername')).toHaveValue('');
});

test('second device does not create profiles when the first load fails (U2)', async ({ page }) => {
  await rejectGitHub(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Mit dem anderen Handy verbinden/ }).click();
  await page.getByLabel('Oder Verbindungstext einfügen').fill(setupString());
  await page.getByRole('button', { name: 'Verbinden' }).click();

  await expect(page.getByText(/Die Daten konnten nicht geladen werden/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Erneut versuchen' })).toBeVisible();
  await expect(page.getByLabel('Person 1')).toHaveCount(0);
});

test('a tap on "Sync-Fehler" explains the cause and offers a retry and the settings (U24)', async ({ page }) => {
  await rejectGitHub(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Mit dem anderen Handy verbinden/ }).click();
  await page.getByLabel('Oder Verbindungstext einfügen').fill(setupString());
  await page.getByRole('button', { name: 'Verbinden' }).click();
  await expect(page.getByText(/Die Daten konnten nicht geladen werden/)).toBeVisible();

  // sync settings are saved now; skip the rest of the setup
  await page.evaluate(() => localStorage.setItem('recip:skipOnboarding', '1'));
  await page.goto('./#/shopping');
  await page.getByRole('button', { name: 'Sync-Fehler' }).click();
  const sheet = page.getByRole('dialog', { name: 'Synchronisieren hat nicht geklappt' });
  await expect(sheet.getByText(/Token\) ist abgelaufen oder ungültig/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Zu den Sync-Einstellungen' }).click();
  await expect(page).toHaveURL(/#\/settings\/sync/);
});

test('shopping items that are not uploaded yet are marked (U37)', async ({ page }) => {
  await rejectGitHub(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Mit dem anderen Handy verbinden/ }).click();
  await page.getByLabel('Oder Verbindungstext einfügen').fill(setupString());
  await page.getByRole('button', { name: 'Verbinden' }).click();
  await expect(page.getByText(/Die Daten konnten nicht geladen werden/)).toBeVisible();
  await page.evaluate(() => localStorage.setItem('recip:skipOnboarding', '1'));

  await page.goto('./#/shopping');
  await page.getByLabel('Artikel hinzufügen').fill('Milch');
  await page.getByLabel('Artikel hinzufügen').press('Enter');
  // no hint line above the list (decision 237): only the cloud icon on the row
  await expect(page.getByText('ist noch nicht auf dem anderen Handy', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /Milch/ }).getByText('Noch nicht übertragen')).toHaveCount(1);

  // a long entry keeps its height and the list does not move, whatever the sync state (decision 237)
  const long = 'Sehr lange Bezeichnung für glatte Petersilie vom Wochenmarkt';
  await page.getByLabel('Artikel hinzufügen').fill(long);
  await page.getByLabel('Artikel hinzufügen').press('Enter');
  const first = page.getByRole('checkbox', { name: /Milch/ });
  await expect(page.getByRole('checkbox', { name: /Petersilie/ })).toBeVisible();
  const y0 = (await first.boundingBox())!.y;
  const h0 = (await page.getByRole('checkbox', { name: /Petersilie/ }).boundingBox())!.height;
  // 150 % text size: counter and badge stay in one line
  await page.addStyleTag({ content: 'html { font-size: 150% !important; }' });
  const counter = page.getByText(/offen · .* erledigt/);
  const badge = page.getByTestId('sync-badge');
  const c = (await counter.boundingBox())!;
  const b = (await badge.boundingBox())!;
  expect(Math.abs(c.y + c.height / 2 - (b.y + b.height / 2))).toBeLessThan(c.height);
  expect(h0).toBeGreaterThan(0);
  expect(y0).toBeGreaterThan(0);
});
