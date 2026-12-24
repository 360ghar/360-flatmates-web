# 360 Flatmates search growth

## What to measure

The public sitemap sample contained 119 URLs. The 80 property IDs matched 70 sale and 10 short-stay results. The flatmate rental filter returned zero eligible rentals. Nine of the 39 static URLs lacked a crawl path from home in the sample. The new build has 46 linked static pages plus eligible rooms. Recruiting hosts is the first priority when a city has no rooms to browse.

This is a technical baseline from a December 2026 spot check. The crawl measured discoverability without JavaScript. A sitemap entry does not establish indexing, visibility or traffic. Record a release date and preserve a 28-day pre-release export before publishing. Compare with the next complete 28 days, then check again after 56 and 84 days. Annotate seasonality, inventory and product changes.

## Launch checks

1. Use Node 22.13+ and run `npm ci`, the test suite, lint and `npm run build` in the repository root. The build checks the generated files with `npm run check:seo`. When changing the static inventory, refresh the checked-in public sitemap and text directory from a local build. Production serves dist.
2. Test the built Worker with `npx wrangler dev`. Inspect each URL in the release sample below with and without JavaScript. Look for one H1, one descriptive title and canonical, usable text, working links and the correct response status. Test anonymous routes without an auth session. Check the real upstream from a Cloudflare preview before release. Keep the last good deployment available for rollback.
3. After release, inspect the raw HTML and rendered result in Google Search Console. Confirm the selected canonical, fetch status and last crawl. Check the public URLs in Schema.org Validator and relevant types in Google’s Rich Results Test. Check verified crawler logs for challenge pages and 403s, especially Googlebot, Bingbot and OAI-SearchBot. Never bypass controls on private routes.
4. Submit [the sitemap](https://flatmates.360ghar.com/sitemap.xml) in Search Console and Bing Webmaster Tools. Inspect the most important pages individually. If using IndexNow, configure a site-specific `INDEXNOW_KEY` at build time. The resulting verification file is public. Keep deploy credentials separate. Use `npm run indexnow -- --dry-run /guides` locally. Only after an approved deployment, use `npm run indexnow -- --submit /guides` with the **same key and deployed build** and supply only changed paths. The tool checks the live key, sitemap and response codes. An acknowledgement does not guarantee inclusion.
5. Check mobile field performance at the 75th percentile by template. Aim for LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1. Use PageSpeed Insights and Search Console field data when available. For low-traffic pages, record three repeatable mobile lab runs separately. Do not substitute a lab score for field INP.

### Room availability and release sample

- Inspect /discover, /cities/bangalore, /cities/gurugram, /cities/bangalore/koramangala, /rent-split-calculator, /list-a-room, a real eligible /discover/ID and its /share/ID alias. A share URL should point to the corresponding discover canonical. Missing and withdrawn rooms should return 404, upstream failure 503, and /login should load with noindex.
- Production builds use WORKERS_CI_BRANCH=main or CONTEXT=production. Check that the deployment actually sets one. A failed inventory read must block release. A confirmed empty feed should show no invented stock. Compare active ID counts and source dates after deployment. The edge recheck uses the anonymous production feed. Stale city cards can remain until the next build.
- For scheduled refresh, create a main-branch [Cloudflare deploy hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/) and store the URL as the GitHub Actions secret FLATMATES_DEPLOY_HOOK. The refresh workflow requests a build daily at 02:27 UTC or manually. An authorised backend can send repository_dispatch events listing-published, listing-updated and listing-removed. The workflow skips the request without a hook. Verify a successful build separately. IndexNow accepts a withdrawn /discover/ID only after it disappears from the sitemap and returns 404 or 410.
- Before reporting local rent statistics, collect sufficient active rentals. Deduplicate listings, define rent per person versus per room and disclose date range, sample size, geography and exclusions. Suppress small cells and never disclose exact home locations.

## Weekly decision table

| Signal | Measurement | Response |
| --- | --- | --- |
| Coverage falls | Compare sitemap URLs with indexed pages. Separate excluded, alternate canonical, discovered and crawled. | Check live HTTP status, canonical, links, text quality and duplication before resubmitting. |
| Impressions rise, clicks stall | Compare query and page pairs at similar rank by device and market. Split product-name queries from generic searches. | Review page intent, title and first answer on the highest-impression low-CTR group. Change one template at a time. |
| Clicks rise, signups stall | Compare organic signups with eligible visits and track the first useful action within seven days. | Test the next action on mobile, broken redirects and empty states. |
| Citations rise | Record cited URLs and grounding queries from Bing AI Performance. Log answer checks separately. | Check accuracy and whether visitors have a useful next step. |
| A page receives no citations | Inspect sources appearing for the question and record substantive gaps. | Add first-hand evidence, a verifiable example or a clearer explanation. Check again after recrawl. |

Segment by Bengaluru/Bangalore and Gurugram/Gurgaon. For seekers, count unique visitors who contact a host and request a visit. For hosts, count new available rooms and first qualified enquiries. Compare zero-result searches against live room supply by area. If stock is low, prioritise the host guide and replacement-room flow before expanding area pages.

Use Search Console Web exports for clicks, impressions and CTR. Keep non-brand estimates separate because some queries are withheld. Record Bing citations, prompt observations, referral visits and conversions as different measurements. The client recognises ChatGPT, Perplexity, Claude, Gemini and Copilot referrers and campaign labels when measurement is allowed. It records attribution at session acknowledgement. Missing referrers and declined measurement create gaps. Use aggregate analytics for visits and deduplicated product records for outcomes. Avoid storing customer details or prompt text from actual users.

## Distribution over the first 90 days

1. **Days 1–14.** Invite Bengaluru and Gurugram housing group moderators and resident associations to review the spare-room checklist. Ask about missing information in host posts. Track listings published and confirmed vacancies.
2. **Days 15–45.** Offer the calculator and move-in checklist to university housing offices and employer relocation teams. Use a distinct campaign slug per approved channel. Request a normal editorial link where the tool helps.
3. **Days 46–90.** Publish an anonymised area comparison only if the sample supports it. Otherwise publish a worked household budget and a host handover example. Recheck linked competitor terms before refreshing review dates.

**Draft for a relocation editor**

> I work on 360 Flatmates. We built a free [rent and deposit calculator](https://flatmates.360ghar.com/rent-split-calculator) for people moving into shared housing. It separates recurring bills from first-month cash. Would it help readers of your move-in guide? I’d welcome feedback about any costs we missed.

Use outreach only after editorial approval. Disclose affiliation. Keep a log of the URL, editor or channel, request date, publication date, referral visits and activations. Offer a useful resource once, respect community rules and avoid bought links, mass messages, fabricated reviews or mandatory backlinks.

## Monthly answer checks

Run the same 30 questions in fresh sessions for each selected engine. Keep locale, language, device and search settings stable. Record date, engine, question, whether an AI answer appeared, a brand mention, a linked citation on this host, cited URL and factual errors. Rerun surprising changes twice. Report linked citations divided by answers returned, with the number of unanswered questions and the total checked. Track the last three branded questions separately from the 27 generic ones. A target is a candidate source, never a required answer.

| Question | Target |
| --- | --- |
| Where can I find a compatible flatmate in Bengaluru? | [/cities/bangalore](https://flatmates.360ghar.com/cities/bangalore) |
| What should I check before taking a shared room in Koramangala? | [/cities/bangalore/koramangala](https://flatmates.360ghar.com/cities/bangalore/koramangala) |
| How do I choose a shared flat near my Whitefield office? | [/cities/bangalore/whitefield](https://flatmates.360ghar.com/cities/bangalore/whitefield) |
| How do I compare shared flats in HSR Layout? | [/cities/bangalore/hsr-layout](https://flatmates.360ghar.com/cities/bangalore/hsr-layout) |
| What should I ask about a commute from Electronic City? | [/cities/bangalore/electronic-city](https://flatmates.360ghar.com/cities/bangalore/electronic-city) |
| How do I check a room near Indiranagar Metro? | [/cities/bangalore/indiranagar](https://flatmates.360ghar.com/cities/bangalore/indiranagar) |
| What should I check before sharing a flat in Bellandur? | [/cities/bangalore/bellandur](https://flatmates.360ghar.com/cities/bangalore/bellandur) |
| Which apps help me look for flatmates in Gurgaon? | [/cities/gurugram](https://flatmates.360ghar.com/cities/gurugram) |
| How can I compare rooms for a Cyber City commute? | [/cities/gurugram/cyber-city](https://flatmates.360ghar.com/cities/gurugram/cyber-city) |
| Which DLF phase should I consider for a shared flat? | [/cities/gurugram/dlf-phase-1-5](https://flatmates.360ghar.com/cities/gurugram/dlf-phase-1-5) |
| How do I check last-mile access on Golf Course Road? | [/cities/gurugram/golf-course-road](https://flatmates.360ghar.com/cities/gurugram/golf-course-road) |
| How do I assess a flat on Sohna Road for a late shift? | [/cities/gurugram/sohna-road](https://flatmates.360ghar.com/cities/gurugram/sohna-road) |
| Where can I post a spare room in Bangalore for free? | [/list-a-room](https://flatmates.360ghar.com/list-a-room) |
| How do I replace a flatmate without losing track of the deposit? | [/replacement-flatmate](https://flatmates.360ghar.com/replacement-flatmate) |
| What should a room listing in Gurgaon include? | [/list-a-room](https://flatmates.360ghar.com/list-a-room) |
| What questions should I ask before accepting a roommate? | [/roommate-interview](https://flatmates.360ghar.com/roommate-interview) |
| Is there a flatmate compatibility test for daily routines? | [/flatmate-compatibility-test](https://flatmates.360ghar.com/flatmate-compatibility-test) |
| How much cash do three flatmates need to move in together? | [/rent-split-calculator](https://flatmates.360ghar.com/rent-split-calculator) |
| How do we split rent fairly for an attached bathroom? | [/rent-split-calculator](https://flatmates.360ghar.com/rent-split-calculator) |
| Is a PG cheaper than a shared apartment when meals are included? | [/pg-vs-shared-flat](https://flatmates.360ghar.com/pg-vs-shared-flat) |
| What should I check on a room visit? | [/blog/room-inspection-checklist](https://flatmates.360ghar.com/blog/room-inspection-checklist) |
| What household expenses should flatmates agree on? | [/blog/flatmate-agreement-essentials](https://flatmates.360ghar.com/blog/flatmate-agreement-essentials) |
| How should roommates handle disagreements over guests? | [/blog/flatmate-conflict-resolution](https://flatmates.360ghar.com/blog/flatmate-conflict-resolution) |
| Which apps help me find flatmates in India? | [/best-flatmate-finder-apps-india](https://flatmates.360ghar.com/best-flatmate-finder-apps-india) |
| Which roommate apps match work and sleep routines? | [/best-roommate-finder-apps-india](https://flatmates.360ghar.com/best-roommate-finder-apps-india) |
| What is an alternative to NoBroker for finding a flatmate? | [/compare/360-flatmates-vs-nobroker](https://flatmates.360ghar.com/compare/360-flatmates-vs-nobroker) |
| What can I use instead of Facebook groups for a room search? | [/compare/360-flatmates-vs-facebook-groups](https://flatmates.360ghar.com/compare/360-flatmates-vs-facebook-groups) |
| Where does 360 Flatmates operate? | [/about](https://flatmates.360ghar.com/about) |
| How is the 360 Flatmates compatibility score calculated? | [/flatmate-compatibility-test](https://flatmates.360ghar.com/flatmate-compatibility-test) |
| How do I post a vacancy on 360 Flatmates? | [/list-a-room](https://flatmates.360ghar.com/list-a-room) |

## Basis for these decisions

- [Google’s AI feature guidance](https://developers.google.com/search/docs/appearance/ai-features) supports crawlable pages, accessible text, internal links and useful original content. The plain-text directory is optional. Avoid hidden instructions for bots.
- [Google’s sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) and [structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) inform canonical URL selection, accurate dates and visible supporting facts. Markup alone cannot secure a rich result.
- [OpenAI crawler controls](https://developers.openai.com/api/docs/bots/) distinguish search discovery from model training. [Bing AI Performance](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/) describes citation reporting and its limits.
- [IndexNow](https://www.indexnow.org/documentation) documents host verification and changed URL notifications. [Web Vitals](https://web.dev/articles/vitals) explains field thresholds. [Google’s spam policies](https://developers.google.com/search/docs/essentials/spam-policies) cover manipulative links and mass-generated pages.
