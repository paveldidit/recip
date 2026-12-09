import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { brand, brandCss, themeBootScript } from '@recip/shared/brand';

/**
 * Base path: GitHub Pages serves the app under https://<user>.github.io/<repo>/.
 * The deploy workflow sets BASE_PATH=/<repo>/. Locally it is "/".
 */
const base = process.env.BASE_PATH ?? '/';

/**
 * Injects the design tokens from brand.ts into index.html, plus the script that applies
 * the saved light/dark choice before the first paint (no flash, works offline).
 */
function brandTokens(): Plugin {
  return {
    name: 'recip-brand-tokens',
    transformIndexHtml(html) {
      return html
        .replace('</head>', `<style id="brand-tokens">${brandCss()}</style><script>${themeBootScript()}</script></head>`)
        .replaceAll('%APP_NAME%', brand.name)
        .replaceAll('%APP_DESCRIPTION%', brand.description)
        .replaceAll('%THEME_COLOR%', brand.themeColor);
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    brandTokens(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: base,
        name: brand.name,
        short_name: brand.name,
        description: brand.description,
        lang: brand.lang,
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: brand.themeColor,
        background_color: brand.backgroundColor,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Android: "Teilen → reciP" for links and images. The POST is answered by the
        // service worker (public/share-target-sw.js), which redirects to ?share-target=1&…
        share_target: {
          action: `${base}share-target`,
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'images', accept: ['image/*'] }] },
        },
      },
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
  ],
  build: { target: 'es2022', sourcemap: false },
  server: { port: 5173 },
});
