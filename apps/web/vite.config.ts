import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { brand, brandCss, manifestVariants, themeBootScript, webManifest } from '@recip/shared/brand';

/**
 * Base path: GitHub Pages serves the app under https://<user>.github.io/<repo>/.
 * The deploy workflow sets BASE_PATH=/<repo>/. Locally it is "/".
 */
const base = process.env.BASE_PATH ?? '/';

/**
 * Injects the design tokens from brand.ts into index.html, plus the script that applies
 * the saved light/dark choice and colour scheme before the first paint (no flash, works offline).
 * Runs after VitePWA has added `<link rel="manifest">`: the script goes right behind that link,
 * so it can point it at the manifest variant of this device (decision 235).
 */
function brandTokens(): Plugin {
  return {
    name: 'recip-brand-tokens',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const head = `<style id="brand-tokens">${brandCss()}</style><script>${themeBootScript()}</script>`;
        const link = /<link rel="manifest"[^>]*>/.exec(html);
        const out = link ? html.replace(link[0], `${link[0]}${head}`) : html.replace('</head>', `${head}</head>`);
        return out
          .replaceAll('%APP_NAME%', brand.name)
          .replaceAll('%APP_DESCRIPTION%', brand.description)
          .replaceAll('%THEME_COLOR%', brand.themeColor);
      },
    },
  };
}

/**
 * Writes one manifest per colour scheme and mode next to the standard one (decision 235). Emitted into the
 * bundle, so the service worker precaches them (`webmanifest` in `workbox.globPatterns`).
 */
function manifestVariantFiles(): Plugin {
  return {
    name: 'recip-manifest-variants',
    apply: 'build',
    generateBundle() {
      for (const v of manifestVariants(base)) {
        this.emitFile({ type: 'asset', fileName: v.fileName, source: JSON.stringify(v.manifest) });
      }
    },
  };
}

export default defineConfig({
  base,
  // shown in the bar colour probe under Settings → Darstellung (decision 246)
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: webManifest(base),
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        navigateFallback: `${base}index.html`,
        importScripts: ['share-target-sw.js'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // OCR language data is cached at runtime when first needed.
        runtimeCaching: [
          {
            urlPattern: /tessdata|tesseract|\.traineddata/i,
            handler: 'CacheFirst',
            options: { cacheName: 'ocr-data', expiration: { maxEntries: 10 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
    // after VitePWA: its post hook adds <link rel="manifest">, the boot script must follow it
    brandTokens(),
    manifestVariantFiles(),
  ],
  build: { target: 'es2022', sourcemap: false },
  server: { port: 5173 },
});
