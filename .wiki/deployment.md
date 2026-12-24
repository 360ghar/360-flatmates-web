# Deployment

Active contributors: Saksham

360 Flatmates runs on Cloudflare Workers. A production build writes public HTML, XML and an app shell into dist. The edge script handles dynamic routes and missing URLs.

## Cloudflare Worker (production host since 2026-11-08)

The `360-flatmates-web` Worker serves flatmates.360ghar.com using `wrangler.jsonc` and `worker.ts`.

- `assets.directory` is `./dist`. `html_handling: auto-trailing-slash` serves `dist/<route>.html` at `/<route>` with no slash redirect, so the URL matches the canonical.
- Missing assets pass to the Worker. It serves a noindex shell for registered app routes, checks eligibility for room and share requests before serving assets, and returns 404 for missing routes. Temporary upstream failures return 503.
- `routes` attaches the Worker to `flatmates.360ghar.com/*`. The proxied DNS record still points at Netlify, but the route sends every request to the Worker. Roll back to a known good Worker version that rechecks room availability. Keep the route in place because the Netlify fallback cannot enforce withdrawals.
- Security headers are in `public/_headers`, which both Cloudflare and Netlify read.
- Build values (`VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) are Workers Builds build variables on the Worker (Settings > Build > Variables and secrets). Do not commit `.env` files.

Build: `npm run build`. Deploy: `npx wrangler deploy`. For a local production deploy, run `CONTEXT=production npm run build` (with production values in your gitignored `.env`) so the build fetches listings, then `npx wrangler deploy`. Workers Builds runs both on every push to `main` and sets `WORKERS_CI_BRANCH=main`, which turns on the build-time listing fetch (`shouldFetchListingData()` in `scripts/lib/listings.ts`).

The Netlify sections below describe the previous host. They stay until the Netlify site is disconnected.

## Netlify configuration

`netlify.toml` is short and authoritative:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  VITE_API_BASE_URL = "https://api.360ghar.com/api/v1"
```

- **Build command.** `npm run build`. The build needs no browser: the static HTML step is string-based.
- **Publish directory.** `dist`. Vite writes the production bundle here, and the static HTML step writes one `dist/<route>.html` per public route on top.
- **Build environment.** One variable is baked into the build. `VITE_API_BASE_URL` is the production backend URL the bundle is compiled against (Vite inlines `VITE_*` vars at build time, so the served bundle already knows its backend). There is no explicit `PRERENDER_FETCH_DATA` env var: build-time listing fetches gate themselves on Netlify's automatic `CONTEXT` variable (see [SEO and prerendering](features/seo-prerendering.md#route-coverage-and-sitemap-generation) — only `CONTEXT=production` fetches listing data; previews and local builds skip the backend entirely).

## Routing and build order

Cloudflare serves public pages before the script except on room and share paths. The script checks room eligibility before serving HTML. Missing URLs receive a real 404 with a React error page. The previous Netlify configuration still uses a catch-all rewrite.
For /blog/:slug without a static file, the Worker checks the public blog endpoint. Missing posts return 404 and upstream failures return 503.

The build runs type checking, icon generation, Vite, static HTML and sitemap generation, the crawl check and optional IndexNow key preparation. See [SEO and prerendering](features/seo-prerendering.md) for the scope of the inventory check.

## Vite build configuration

`vite.config.ts` configures the production build:

- **Plugins.** `@vitejs/plugin-react` for JSX and Fast Refresh, and `VitePWA` for the service worker and manifest. `VitePWA` runs with `registerType: "autoUpdate"` (silent background updates) and `injectRegister: "auto"` (the plugin injects the registration, so no manual `navigator.serviceWorker.register` call is needed). The `includeAssets` array precaches the favicon set, the OG image, the logo, `robots.txt`, `sitemap.xml`, and `llms.txt`.
- **Build target.** `es2022`. The app uses ESM, native fetch, and modern syntax; `tsconfig.json` targets ES2022 to match.
- **Sourcemaps.** Enabled (`build.sourcemap: true`) for production debugging.
- **Manual chunks.** `vendor` (React, React DOM, React Router), `query` (TanStack), `supabase`, and `map` (Leaflet and React-Leaflet) are split out so route-level code stays small. The JS bundle gzip target is under 200KB (see [Architecture](overview/architecture.md)).
- **Path alias.** `@/` resolves to `src/` via `vite-tsconfig-paths`.
- **Dev proxy.** In dev, `/api` is proxied to the configured backend with a rewrite to `/app/v1`, so the SPA can call relative paths in dev while hitting the real backend.

## Environment variables

Vite only exposes variables prefixed with `VITE_` to the client bundle, and it inlines them at build time. Production builds on Cloudflare Workers Builds read them from the Worker's build variables (Settings > Build > Variables and secrets). The legacy Netlify site read them from its build environment. A local build reads them from the gitignored `.env`. `src/lib/env.ts` validates the required set with a Zod schema on startup:

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | FastAPI backend URL, e.g. `https://api.360ghar.com/api/v1`. Baked into the bundle at build time. |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase anon/publishable key. |
| `VITE_VAPID_PUBLIC_KEY` | Optional | VAPID public key for web push (FCM). |
| `VITE_AUTH_REDIRECT_URL` | Optional | Override for the Google/Apple OAuth callback URL. Defaults to `${window.location.origin}/auth/callback`. |
| `PRERENDER_CONCURRENCY` | Optional | Bounded concurrency for the prerender capture (default 4 in the script, 20 in production via `netlify.toml`). Not a `VITE_` var, so it never reaches the client; it is read by `scripts/prerender.ts` directly. |
| `PRERENDER_LISTINGS` | Optional | Production always requires a complete inventory snapshot. Local builds skip the API. |
| `PRERENDER_PORT` | Optional | Override the preview server port the prerender step uses (default 4178). |

`src/entry.tsx` calls `validateEnv()` before mounting the app. If a required variable is missing or invalid, it renders a configuration-error screen instead of a blank page, so a misconfigured deploy fails loudly rather than silently shipping a broken app. See [Configuration](reference/configuration.md) for the full variable reference and [Security](security.md) for why only `VITE_`-prefixed vars reach the client.

## Service worker registration

The service worker is registered by `VitePWA` via `injectRegister: "auto"`, which injects the registration call into the bundle at build time. There is no manual `navigator.serviceWorker.register` call in app code. The worker precaches the bundle and the `includeAssets` list, so the installed app has the shell and the static assets offline. On a new deploy, `registerType: "autoUpdate"` fetches the new worker in the background and activates on the next navigation, so users always see the latest version without a "new version available" prompt. The push notification path (`src/lib/push/fcm.ts`) waits for `navigator.serviceWorker.ready` before subscribing, so FCM only runs once the worker is active. See [PWA and install](features/pwa-install.md) for the manifest, install banner, and iOS Safari guide.

## Related pages

- [SEO and prerendering](features/seo-prerendering.md) for the prerender engine and route inventory.
- [PWA and install](features/pwa-install.md) for the service worker, manifest, and install flow.
- [Getting started](overview/getting-started.md) for the local build commands and dev server proxy.
- [Configuration](reference/configuration.md) for the full environment variable reference.

## Key source files

| File | Role |
| --- | --- |
| `wrangler.jsonc` | Cloudflare Worker assets, script and route |
| `netlify.toml` | Legacy Netlify host: build command, publish directory, SPA fallback |
| `worker.ts` | Dynamic routes, visibility and response status |
| `vite.config.ts` | Vite + `VitePWA` + `vite-tsconfig-paths` config, manual chunks, dev proxy |
| `package.json` | The `build` script that chains the seven-step pipeline |
| `scripts/prerender.ts` | Post-build prerender step: serve `dist/`, capture routes with Chromium, write `dist/<route>.html` |
| `scripts/generate-pwa-icons.ts` | Standard and maskable PWA icons from `public/favicon.svg` |
| `scripts/generate-og-image.ts` | Social preview card and logo |
| `scripts/generate-favicon-ico.ts` | Legacy multi-resolution `.ico` |
| `scripts/generate-sitemap.ts` | `sitemap.xml` from the route inventory and city/neighborhood catalog |
| `src/entry.tsx` | Validates env before mount, renders the configuration-error screen on failure, mounts `<App />` |
| `src/lib/env.ts` | Zod-validated environment variable accessor (`getEnv`, `validateEnv`) |
