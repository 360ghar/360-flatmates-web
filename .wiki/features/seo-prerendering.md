# SEO and prerendering

Active contributors: Saksham

## Production build

The React app ships HTML for each public URL. Browsers and crawlers receive the same documents. Vite builds the shell after type checking and icon generation. `scripts/generate-static-html.ts` then injects route metadata, visible headings, answers and ordinary anchor links. React replaces the fallback on mount and takes over the route metadata. Source the guide and article text from `resources.ts` and `evergreen.ts`. The home, city and area pages use the same question lists in static markup and React.

An anonymous inventory snapshot feeds the HTML, room links and XML. A failure stops a production build. Run `npm run check:seo` after building to check the XML, metadata, structured data syntax and reachability of every URL within three links of home. Check the rendered browser separately. `llms.txt` is a convenience file.

## Prerender internals (`scripts/prerender.ts`, manual alternative)

The build does not run this script; the production HTML generator replaces it. `scripts/prerender.ts` is kept as a headless-Chromium alternative that renders the real app. It needs a built `dist/` and `npx playwright install chromium`. The whole step is in four phases: start the preview server, capture every route into memory, stop the browser, flush the captured HTML to disk.

### Phase 1, start the preview server

The script spawns `npx vite preview --port 4178 --host 127.0.0.1 --strictPort` against the built `dist/` directory and polls the URL until the server responds. The preview server is what serves the clean Vite-built shell to Chromium on every navigation, so React Router can mount the correct route on each `page.goto`. If the server does not come up within 30 seconds, the build fails loudly (an infrastructure failure, not a per-route failure).

### Phase 2, capture every route into memory

The script launches headless Chromium (imported from `@playwright/test`, which is already a devDependency and whose browser is installed by the Netlify build command and the e2e workflow). For each route it:

1. Opens a new page with a custom user agent (`360FlatmatesPrerender/1.0 (+https://360ghar.com) HeadlessChromium (prerendering for SEO/GEO)`).
2. Navigates to `http://127.0.0.1:4178<route>` with `waitUntil: "domcontentloaded"`.
3. Waits for `networkidle` so lazy-loaded route chunks land.
4. Waits for `react-helmet-async` to flush the route-specific head using a route-aware predicate (`waitForHelmetFlush`).
5. Settles for an extra 500ms so Helmet's effect-flushed DOM mutations land.
6. Captures `page.content()` into memory and closes the page.

The route-aware predicate is the most subtle part. A naive "any meta exists" check returns immediately because the home shell in `dist/index.html` already bakes a home `<title>`, a description meta, and three ld+json blocks. So `waitForHelmetFlush` requires route-specific evidence:

- For the home route `/`: a non-Vite title, a description meta, and at least three ld+json blocks (Organization, WebSite, WebApplication).
- For every other route: a canonical `<link>` whose href contains the route's path segment, a `<title>` that differs from the home fallback title, and a non-empty `<main>` or `<h1>`. The canonical check is the strongest single signal because every public route sets `canonicalUrl` to `SITE_URL` plus its own path.

If the predicate never passes within 20 seconds, the route is flagged `stale`, the best-effort HTML is still captured, and a warning is logged. Stale is not fatal.

### Phase 3, stop the browser

Chromium and the preview server are stopped after the capture loop completes. Disk writes happen next, so the pristine shell is served for the entire capture phase.

### Phase 4, flush captured HTML to disk

This ordering is critical. The captured HTML for every route is held in memory and written to disk only after the capture loop completes. If the home route were written on iteration 0, it would poison the SPA fallback served by `vite preview`, and every subsequent `page.goto` would load the home-rendered shell instead of the clean `<div id="root">` shell. The original "every route renders as a duplicate of the home page" bug was exactly this. `writeCapturedRoutes` sorts the home route `/` to the end so `dist/index.html` is overwritten as the final step.

### Concurrency and failure handling

Listing pages are the volume driver (one page per discoverable listing). Routes are captured with bounded concurrency via `mapWithConcurrency` so hundreds of listing pages do not render strictly serially. There are two knobs:

| Env var | Default | Effect |
| --- | --- | --- |
| `PRERENDER_CONCURRENCY` | `20` | Max simultaneous Chromium tabs while capturing. Netlify sets this to `20` in `netlify.toml`. |
| `PRERENDER_LISTINGS` | unset (on) | The manual Chromium alternative can skip listing capture. Production static builds always require complete inventory. |
| `PRERENDER_PORT` | `4178` | Override the preview server port if it conflicts. |

Failure handling is split into two tiers:

- **Infrastructure failures** (no `dist/`, preview server will not start, Chromium cannot launch) throw and fail the build. A misconfigured CI with no browser binary must not be masked as "0 routes rendered".
- **Per-route failures** (a single page times out, throws, or never proves route-specific render) log a warning and continue. The build never fails because one flaky route is flaky. Captured HTML is still written for stale routes so the route has something, even if it may contain home or placeholder content.

A single run logs a summary like `[prerender] done: 87/88 succeeded, 1 failed, 2 stale.` with the failed and stale routes listed for investigation.

### Environment

Vite inlines `VITE_*` vars from `.env` into the built bundle at `vite build` time, so the served bundle already contains valid Supabase and API config and `validateEnv()` in `src/entry.tsx` passes. No extra env is needed for a local build that has `.env`. In CI, ensure the `VITE_*` vars are present in the build environment. The build needs no browser; only `scripts/prerender.ts` and the e2e tests need `npx playwright install chromium`.

## Route coverage and sitemap generation

`buildStaticRoutes()` supplies the static pages, including public search, city and area pages, guides, comparisons and six evergreen articles. `scripts/generate-sitemap.ts` serializes these and eligible room URLs with optional images and source dates to `dist/sitemap.xml`. Keep private paths, semantic search, previews, share aliases and filters out of the XML.

The public feed runs once per production build (CONTEXT=production or WORKERS_CI_BRANCH=main). Other builds use an empty room list. Only available flatmate rentals pass the filter. A valid zero produces an empty state. A malformed page, failed request or repeated cursor stops publication. Never add authenticated listing detail calls to the build. The inventory refresh workflow requires a configured Cloudflare deploy hook. See `docs/search-growth.md` in the repository.

## JSON-LD structured data

Structured data is built by the schema constructors in `src/lib/seo/schema.ts` and rendered into `<script type="application/ld+json">` blocks by `SeoHelmet` (see next section). Every page gets the organization graph implicitly on the homepage; other pages emit the schemas they pass to `SeoHelmet` via the `jsonLd` prop.

| Builder | Output `@type` | Used on |
| --- | --- | --- |
| `buildOrganizationSchema` | `Organization` | Home (with `knowsAbout` keywords for entity understanding) |
| `buildWebSiteSchema` | `WebSite` (with `SearchAction`) | Home |
| `buildWebApplicationSchema` | `WebApplication` (with free `Offer`) | Home |
| `buildServiceSchema` | `Service` | Optional, service-offering pages |
| `buildBreadcrumbJsonLd` | `BreadcrumbList` | Any page passing `breadcrumb` to `SeoHelmet` |
| `buildArticleSchema` | `BlogPosting` | Blog posts |
| `buildCollectionPageSchema` | `CollectionPage` | City, blog index, discover hubs |
| `buildResidenceSchema` | `Residence` (with rent `Offer`) | Listing detail pages |
| `buildFaqPageSchema` | `FAQPage` | Pages with genuine Q&A (comparison, city) |
| `buildHowToSchema` | `HowTo` | Instructional blog posts |
| `buildSpeakableSchema` | `WebPage` with `SpeakableSpecification` | Pages with important speakable content |

Two correctness rules are baked in:

- **No fabricated ratings.** `buildWebApplicationSchema` and `buildResidenceSchema` deliberately omit `aggregateRating`. Ratings and reviews are only emitted when backed by a real, crawlable review system, which does not exist today.
- **Safe JSON-LD serialization.** `SeoHelmet`'s `safeJsonLd` helper escapes `<`, `>`, U+2028, and U+2029 so a listing title containing the literal `</script>` cannot terminate the script element early. This is a stored-XSS guard, since listing titles and descriptions are user-generated.

The `LOGO_URL` constant points at `${SITE_URL}/logo.webp` (the 512x512 square WebP produced by `scripts/generate-og-image.ts`) because schema.org supports WebP, so a raster logo is used instead of SVG. The OG image (`/og-image.webp`, 1200x630) is used for `og:image`, not for the schema logo.

## Meta and OG tags

`SeoHelmet` (`src/lib/seo/SeoHelmet.tsx`) wraps `react-helmet-async` and is the single component every page uses for head management. It accepts:

- `title`, `description`, `canonicalUrl`, `ogImage`, `ogType`, `noindex`
- `jsonLd` (one schema object or an array)
- `breadcrumb` (auto-builds a `BreadcrumbList`, prepending Home if missing)
- `children` (escape hatch)

It composes the page title as `${title} | 360 Flatmates` (or the tagline default), sets the canonical link, emits Open Graph (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `og:site_name`, `og:locale` set to `en_IN`), and the Twitter card (`summary_large_image`, `twitter:site` and `twitter:creator` set to `@360ghar`). On the homepage it auto-emits the Organization, WebSite, and WebApplication schemas. `noindex` flips the page to `noindex, nofollow`.

The shell in `index.html` carries fallback meta tags. These are the SPA-shell fallback: `SeoHelmet` overrides them per-route at runtime, and the prerender step bakes the overrides into each `dist/<route>.html`. They exist so routes that are not prerendered (and crawlers or unfurlers that read the raw shell) still get a sensible title, description, OG, and Twitter card instead of nothing. The shell also carries the theme-color, font preloads, favicon links, and the flash-prevention theme script that reads the persisted theme from `localStorage` before paint.

### OG image and logo

`scripts/generate-og-image.ts` renders a 1200x630 social preview WebP and a 512x512 brand logo WebP. Chrome (Playwright) renders the page so the Gambarino type and the paper scene match the live site. It runs manually (`npm run generate:og-image`) and the output is committed.

### llms.txt

The build writes a plain text product brief with public page links to `dist/llms.txt`. Sync the checked-in static version after changing routes.

## robots.txt rules

`public/robots.txt` defines two groups with identical rules.

| Group | User-agents | Access |
| --- | --- | --- |
| Default | `*` | Allow public paths, disallow app/admin/auth/private/UGC routes |
| AI / LLM | GPTBot, ChatGPT-User, OAI-SearchBot, Google-Extended, Anthropic-AI, ClaudeBot, Claude-Web, PerplexityBot, Perplexity-User, CCBot, Applebot, Applebot-Extended, Meta-ExternalAgent, Meta-ExternalFetcher, FacebookBot, cohere-ai, YouBot, Amazonbot, Diffbot, Bytespider, ImagesiftBot, Omgili, Omgilibot, PiplBot, GoogleOther, BraveBot, DuckAssistBot, MistralAI-User | Same allow list as default, explicitly addressed per bot |

The AI/LLM group is listed explicitly because some bots only honor rules addressed to them by name. The policy is permissive on purpose: public marketing and discovery content is fully crawlable for both classic search and AI training and answer-engine citation. OAI-SearchBot (which powers ChatGPT search citations) is allowed. There is no `Crawl-delay` because Google ignores it and it would only throttle LLM discovery.

Disallowed paths cover every authenticated surface: `/search`, `/explore`, `/listing/`, `/profile/`, `/post`, `/manage`, `/dashboard`, `/swipe`, `/likes`, `/matches`, `/chats`, `/visits`, `/onboarding`, `/choose-role`, `/location`, `/verify`, `/help`, `/alerts`, `/saved-searches`, `/notifications`, `/add-phone`, plus the app, admin, and auth shells (`/app/`, `/admin/`, `/auth/`, `/login`, `/signup`, `/forgot-password`) and the system routes (`/maintenance`, `/error`).

The file ends with `Host: https://flatmates.360ghar.com` and `Sitemap: https://flatmates.360ghar.com/sitemap.xml`.

## Edge routing

Assets resolve to clean URLs. Room and share URLs are checked first against the public API using the room ID. Private routes have an HTTP noindex header. Unknown paths return 404 and a backend failure yields 503. Use Wrangler for these checks. Vite preview alone cannot verify edge behaviour.

## Key source files

| File | Purpose |
| --- | --- |
| `scripts/prerender.ts` | The prerender engine: preview server, headless Chromium, per-route capture, concurrency, failure handling |
| `scripts/lib/listings.ts` | Shared build-time listing fetch used by both the sitemap and the prerender step |
| `scripts/generate-sitemap.ts` | Emits `dist/sitemap.xml` with image-sitemap entries |
| `scripts/generate-og-image.ts` | Renders `public/og-image.webp` (1200x630) and `public/logo.webp` (512x512) from inline SVG with embedded fonts |
| `scripts/generate-pwa-icons.ts` | Renders standard and maskable PWA icons from `public/favicon.svg` |
| `scripts/generate-favicon-ico.ts` | Hand-assembles a multi-resolution `public/favicon.ico` from `public/favicon.svg` |
| `src/lib/seo/SeoHelmet.tsx` | The `SeoHelmet` component: title, meta, canonical, OG, Twitter, JSON-LD with safe serialization |
| `src/lib/seo/schema.ts` | JSON-LD builders: Organization, WebSite, WebApplication, Service, BreadcrumbList, Residence, BlogPosting, CollectionPage, FAQPage, HowTo, Speakable |
| `src/lib/seo/config.ts` | `SITE_URL`, `SITE_NAME`, `SITE_TAGLINE`, `DEFAULT_DESCRIPTION`, `DEFAULT_OG_IMAGE`, `TWITTER_HANDLE`, `SUPPORT_EMAIL`, `SUPPORTED_CITIES` |
| `src/lib/seo/neighborhoods.ts` | `CITY_NEIGHBORHOODS` source of truth for `/cities/:slug/:neighborhood` routes |
| `src/lib/seo/index.ts` | Barrel re-exporting the SEO module |
| `scripts/check-seo.mjs` | Inspect the generated pages and link paths |
| `public/robots.txt` | Default and AI/LLM crawler groups, allow and disallow rules, sitemap pointer |
| `public/llms.txt` | LLM-facing product brief following the llms.txt convention |
| `wrangler.jsonc` | Cloudflare Worker assets and dynamic routing |
| `vite.config.ts` | `VitePWA` config and `includeAssets` list (favicon, robots, OG image, logo) |
| `index.html` | SPA shell: fallback meta tags, font links, favicon links, theme flash-prevention script, `<noscript>` fallback |
| `netlify.toml` | Legacy Netlify build settings |

## See also

- [Architecture](../overview/architecture.md), build pipeline section for the canonical seven-step build sequence and the broader system diagram.
- [Deployment](../deployment.md) for the Netlify build command and publish configuration.
- [Patterns and conventions](../how-to-contribute/patterns-and-conventions.md) for the async-state, routing, and accessibility rules every new page must follow.
