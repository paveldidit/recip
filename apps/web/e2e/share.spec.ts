import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
});

/** Submits a multipart POST like Android's share sheet does. */
async function share(page: import('@playwright/test').Page, fields: { text?: string; images?: number }) {
  await page.evaluate(async ({ text, images = 0 }) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = 'share-target';
    form.enctype = 'multipart/form-data';
    if (text) {
      const input = document.createElement('input');
      input.name = 'text';
      input.value = text;
      form.appendChild(input);
    }
    if (images) {
      const canvas = document.createElement('canvas');
      canvas.width = 30;
      canvas.height = 60;
      canvas.getContext('2d')?.fillRect(0, 0, 30, 60);
      const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'));
      const dt = new DataTransfer();
      for (let i = 0; i < images; i++) dt.items.add(new File([blob], `shot-${i}.png`, { type: 'image/png' }));
      const input = document.createElement('input');
      input.type = 'file';
      input.name = 'images';
      input.multiple = true;
      input.files = dt.files;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }, fields);
}

test('sharing images opens the screenshot import with the images', async ({ page }) => {
  await share(page, { images: 2 });
  await page.waitForURL(/#\/import\/screenshot/);
  await expect(page.getByText('Screenshot 2')).toBeVisible();
});

test('sharing a link still opens the URL import', async ({ page }) => {
  await share(page, { text: 'Schau mal https://example.org/rezept/1' });
  await page.waitForURL(/#\/import\/url\?url=/);
});
