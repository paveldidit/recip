// Renders the PWA icons from brandIconSvg() in packages/shared/config/brand.ts.
// Usage: pnpm icons   (needs Playwright's Chromium)
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tsImport } from './ts-import.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { brandIconSvg } = await tsImport('../packages/shared/config/brand.ts');
const out = new URL('../apps/web/public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('icon.svg', out), brandIconSvg());

const browser = await chromium.launch();
const page = await browser.newPage();
const targets = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
];
for (const [name, size, maskable] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0}</style>${brandIconSvg({ size, maskable })}`);
  writeFileSync(new URL(name, out), await page.screenshot({ omitBackground: !maskable }));
}
await browser.close();
console.log('icons written to apps/web/public/icons');
