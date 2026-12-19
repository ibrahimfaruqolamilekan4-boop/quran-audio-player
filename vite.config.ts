import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import dotenv from 'dotenv';
import { execSync } from 'node:child_process';
import signup from './backend/auth/signup';
import login from './backend/auth/login';
import logout from './backend/auth/logout';
import me from './backend/auth/me';
import preferences from './backend/me/preferences';
import premiumStatus from './backend/me/premium-status';
import mePayments from './backend/me/payments';
import reciters from './backend/me/reciters';
import reciterById from './backend/me/reciters/[id]';
import adminOverview from './backend/admin/overview';
import adminReciters from './backend/admin/reciters';
import adminRole from './backend/admin/role';
import adminAmbient from './backend/admin/ambient';
import adminMedia from './backend/admin/media';
import publicMedia from './backend/media/[id]';
import health from './backend/health.mjs';
import publicReciters from './backend/reciters';
import publicAmbient from './backend/ambient';
import publicPlans from './backend/plans';
import adminPlans from './backend/admin/plans';
import adminPayments from './backend/admin/payments';
import paymentsDiagnostics from './backend/admin/payments-diagnostics';
import media from './backend/media';
import verifyFlutterwave from './backend/payments/verify';
import flwWebhook from './backend/payments/webhook';
import createVirtualAccount from './backend/payments/create-virtual-account';
import createHostedCheckout from './backend/payments/create-hosted-checkout';
import checkTransferStatus from './backend/payments/check-transfer-status';
import publicBackgrounds from './backend/backgrounds';
import adminSupabaseBackgrounds from './backend/admin/supabase-backgrounds';
import publicAdhanVoices from './backend/adhan-voices';
import adminAdhanVoices from './backend/admin/adhan-voices';
import referralsHandler from './backend/referrals';
import adminReferralsHandler from './backend/admin/referrals';
import pushHandler from './backend/push';
import diagHandler from './backend/diag';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// A unique, human-readable stamp baked into every production build's index.html so we can
// curl the live site and know EXACTLY which commit/deploy is serving traffic.
function buildId(): string {
  const env = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '';
  let sha = env ? env.slice(0, 7) : '';
  if (!sha) {
    try {
      sha = execSync('git rev-parse --short HEAD').toString().trim();
    } catch {
      sha = 'unknown';
    }
  }
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16) + 'Z';
  return `${sha} @ ${stamp}`;
}

/** Injects the build id into index.html as a meta tag + HTML comment. */
function buildIdPlugin(): Plugin {
  const id = buildId();
  return {
    name: 'build-id',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <!-- build: ${id} -->\n    <meta name="build-id" content="${id}" />`,
      );
    },
  };
}

// The /api handlers read process.env directly (as they do on Vercel),
// so load .env into process.env for local development.
dotenv.config({ path: path.resolve(__dirname, '.env') });

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

const routes: Array<[RegExp, Handler]> = [
  [/^\/api\/auth\/signup$/, signup],
  [/^\/api\/auth\/login$/, login],
  [/^\/api\/auth\/logout$/, logout],
  [/^\/api\/auth\/me$/, me],
  [/^\/api\/me\/preferences$/, preferences],
  [/^\/api\/me\/premium-status$/, premiumStatus],
  [/^\/api\/me\/payments$/, mePayments],
  [/^\/api\/me\/reciters$/, reciters],
  [/^\/api\/me\/reciters\/[^/]+$/, reciterById],
  [/^\/api\/admin\/overview$/, adminOverview],
  [/^\/api\/admin\/reciters$/, adminReciters],
  [/^\/api\/admin\/role$/, adminRole],
  [/^\/api\/admin\/ambient$/, adminAmbient],
  [/^\/api\/admin\/media$/, adminMedia],
  [/^\/api\/media\/[^/]+$/, publicMedia],
  [/^\/api\/health$/, health],
  [/^\/api\/reciters$/, publicReciters],
  [/^\/api\/ambient$/, publicAmbient],
  [/^\/api\/plans$/, publicPlans],
  [/^\/api\/admin\/plans(\/.*)?$/, adminPlans],
  [/^\/api\/admin\/plan-price-logs$/, adminPlans],
  [/^\/api\/admin\/payments\/diagnostics$/, paymentsDiagnostics],
  [/^\/api\/admin\/payments$/, adminPayments],
  [/^\/api\/admin\/reconcile-payments$/, adminPayments],
  [/^\/api\/backgrounds$/, publicBackgrounds],
  [/^\/api\/admin\/supabase-backgrounds$/, adminSupabaseBackgrounds],
  [/^\/api\/adhan-voices$/, publicAdhanVoices],
  [/^\/api\/admin\/adhan-voices$/, adminAdhanVoices],
  [/^\/api\/referrals(\/.*)?$/, referralsHandler],
  [/^\/api\/admin\/referrals(\/.*)?$/, adminReferralsHandler],
  [/^\/api\/push(\/.*)?$/, pushHandler],
  [/^\/api\/diag$/, diagHandler],
  [/^\/api\/payments\/verify-flutterwave$/, verifyFlutterwave],
  [/^\/api\/webhooks\/flutterwave$/, flwWebhook],
  [/^\/api\/payments\/create-virtual-account$/, createVirtualAccount],
  [/^\/api\/payments\/create-hosted-checkout$/, createHostedCheckout],
  [/^\/api\/payments\/check-transfer-status$/, checkTransferStatus],
  [/^\/api\/media(\/.*)?$/, media],
];

/** Serves the /api serverless functions inside `vite dev` so one command runs the whole app. */
function apiDevPlugin(): Plugin {
  return {
    name: 'neon-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith('/api/')) return next();
        const match = routes.find(([pattern]) => pattern.test(url));
        if (!match) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Unknown API route' }));
          return;
        }
        try {
          await match[1](req, res);
        } catch (err) {
          console.error('[api-dev] Unhandled error:', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Internal server error' }));
          }
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      buildIdPlugin(),
      apiDevPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'favicon-64.png', 'apple-touch-icon.png', 'icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'manifest.json', 'push-sw.js'],
        manifest: {
          id: '/',
          name: 'Nooraya - Quran Audio Player',
          short_name: 'Nooraya',
          description: 'Immersive Quran audio player, ambient soundscapes, Qibla compass, and prayer times.',
          theme_color: '#06150F',
          background_color: '#06150F',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          categories: ['lifestyle', 'music', 'education', 'books'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
            },
          ],
        },
        workbox: {
          importScripts: ['/push-sw.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,jpg,jpeg,webp}'],
          globIgnores: ['**/control-audio-test.html', '**/audio/**'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          clientsClaim: true,
          skipWaiting: true,
          cleanupOutdatedCaches: true,
          // Never intercept crawler verification files with cached index.html
          navigateFallbackDenylist: [
            /^\/api\/.*/,
            /^\/robots\.txt$/,
            /^\/sitemap\.xml$/,
            /^\/control-audio-test\.html$/,
            /^\/offline-audio\/.*/,
            /^\/audio\/.*/,
            /\.(?:mp3|mp4|m4a|webm|ogg|wav)$/i,
          ],
          runtimeCaching: [
            {
              urlPattern: /\.(?:png|jpg|jpeg|svg|webp)$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'images-cache',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/api\.quran\.com\/api\/v4\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'quran-api-cache',
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});

