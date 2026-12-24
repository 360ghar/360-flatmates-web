import { resources } from "../../src/features/places/lib/resources";
import { FAQ_ITEMS } from "../../src/features/landing/lib/landing-data";
import { cityFaq, neighbourhoodFaq } from "../../src/features/places/lib/place-faq";
import { CITY_LEAD, placeMetadata } from "../../src/lib/seo/config";
/**
 * Static HTML content for each public route, used by the build-time static
 * HTML generator to produce crawler-friendly pages without a browser.
 *
 * Each route gets:
 *  - title / description for <title> and <meta name="description">
 *  - h1 for the page heading
 *  - bodyHtml: semantic HTML (headings, paragraphs, lists, links)
 *  - jsonLd: structured data schemas
 *  - ogImage: optional OG image URL
 *
 * The content here mirrors the React components' output but as plain HTML —
 * no React, no Tailwind, no JS. This is what crawlers and no-JS users see.
 */

import { HOME_URL, SITE_URL, SITE_NAME, SUPPORTED_CITIES } from "../../src/lib/seo/config";
import {
  ORG_ID,
  ORG_NAME,
  buildOrganizationSchema,
  buildServiceSchema,
  buildWebApplicationSchema,
  buildWebSiteSchema,
  buildLogoImageObject,
} from "../../src/lib/seo/schema";
import { CITY_NEIGHBORHOODS } from "../../src/lib/seo/neighborhoods";
import { BEST_PAGES, PUBLISHER_LINE, CHECKED_ON, bestPageJsonLd, sourceLabels, type BestPage } from "../../src/features/places/lib/best-pages";
import { BLOG_POSTS, BLOG_POST_SLUGS } from "./blog-content";
import type { BlogPost } from "./blog-content";

// ── Helpers ──────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function breadcrumbSchema(items: { name: string; item?: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      ...(item.item ? { item: item.item } : {}),
    })),
  };
}

function placeAnswers(items: { question: string; answer: string }[]) {
  return items.map(item => "<h2>" + esc(item.question) + "</h2><p>" + esc(item.answer) + "</p>").join("\n");
}

function faqSchema(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

function collectionPageSchema(params: { name: string; description: string; url: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: params.name,
    description: params.description,
    url: params.url,
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
}

function articleSchema(post: BlogPost, url: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: post.image,
    datePublished: post.publishDate,
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: {
      "@type": "Organization",
      "@id": ORG_ID,
      name: ORG_NAME,
      logo: buildLogoImageObject(),
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
}

// ── Route Content ────────────────────────────────────────────────────────

export interface RouteContent {
  path: string;
  title: string;
  description: string;
  h1: string;
  bodyHtml: string;
  jsonLd: object[];
  ogImage?: string;
  headExtra?: string;
  canonicalUrl?: string;
}

// ── Blog post content to HTML ────────────────────────────────────────────

function blogPostToHtml(post: BlogPost): string {
  const lines = post.content.split("\n").filter(Boolean);
  let html = "";
  for (const line of lines) {
    if (line.startsWith("## ")) {
      html += `<h2>${esc(line.replace("## ", ""))}</h2>\n`;
    } else if (line.startsWith("### ")) {
      html += `<h3>${esc(line.replace("### ", ""))}</h3>\n`;
    } else if (line.startsWith("- **")) {
      const m = line.match(/- \*\*(.+?)\*\*:?\s+(.+)/);
      if (m) {
        html += `<li><strong>${esc(m[1])}</strong>: ${esc(m[2])}</li>\n`;
      }
    } else if (line.startsWith("- ")) {
      html += `<li>${esc(line.replace("- ", ""))}</li>\n`;
    } else if (line.match(/^\d+\.\s\*\*/)) {
      const m = line.match(/\d+\.\s\*\*(.+?)\*\*:?\s+(.+)/);
      if (m) {
        html += `<li><strong>${esc(m[1])}</strong>: ${esc(m[2])}</li>\n`;
      }
    } else {
      html += `<p>${esc(line)}</p>\n`;
    }
  }
  return html;
}

// ── Comparison data ──────────────────────────────────────────────────────

function bestPageToHtml(page: BestPage): string {
  const rows = page.products
    .map(
      (p, i) =>
        `<tr><td>${i + 1}</td><th scope="row">${esc(p.name)}</th><td>${esc(p.details)}</td><td>${sourceLabels(p.sources)
          .map((label, j) => `<a href="${esc(p.sources[j])}">${esc(label)}</a>`)
          .join("<br>")}</td></tr>`,
    )
    .join("\n");
  const criteria = page.criteria.map((c) => `<li>${esc(c)}</li>`).join("\n");
  const faqs = page.faqs.map((f) => `<h3>${esc(f.question)}</h3>\n<p>${esc(f.answer)}</p>`).join("\n");

  return `
    <p>${esc(page.answer.join(" "))}</p>
    <p>${esc(PUBLISHER_LINE)}</p>
    <p>Checked on <time datetime="${CHECKED_ON}">${CHECKED_ON}</time>. Each fact links to the product's own website.</p>
    <h2>Product comparison</h2>
    <table>
      <thead><tr><th>No.</th><th>Product</th><th>Facts</th><th>Sources</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
    <h2>What to check</h2>
    <p>Check whether each of the following statements holds for the service you are considering.</p>
    <ol>
${criteria}
    </ol>
    <p>${esc(page.rankRule)}</p>
    <h2>Questions</h2>
${faqs}
  `;
}

// ── Build all routes ─────────────────────────────────────────────────────

export function buildStaticRoutes(): RouteContent[] {
  const routes: RouteContent[] = [];

  routes.push({
    path: "/",
    title: "Find Flatmates and Rooms in Bangalore and Gurugram",
    description: "Find flatmates in Bengaluru and Gurugram, compare daily routines and post a spare room for free.",
    h1: "Find your flatmate, not a nightmare.",
    bodyHtml: [
      "<p>360 Flatmates helps people in Bengaluru and Gurugram compare household routines, chat and arrange room visits.</p>",
      ...SUPPORTED_CITIES.map(c => '<a href="/cities/' + c.slug + '">' + esc(c.name) + ' rooms and flatmates</a> '),
      '<p><a href="/list-a-room">Post a room</a> · <a href="/flatmate-compatibility-test">Try matching</a></p>',
      ...BEST_PAGES.map(p => '<p><a href="/' + p.slug + '">' + esc(p.title) + '</a></p>'),
      ...FAQ_ITEMS.map(f => "<h2>" + esc(f.question) + "</h2><p>" + esc(f.answer) + "</p>")
    ].join(""),
    jsonLd: [buildOrganizationSchema(), buildWebSiteSchema(), buildWebApplicationSchema(), buildServiceSchema(), faqSchema(FAQ_ITEMS)]
  });

  // ── Discover ───────────────────────────────────────────────────────────
  routes.push({
    path: "/discover",
    title: "Discover Rooms & Flatmates",
    description: "Browse room and flatmate listings in Bengaluru and Gurugram with compatibility scores, society vibe tags, and visit scheduling.",
    h1: "Discover Rooms & Flatmates",
    bodyHtml: `
      <p>Browse room and flatmate listings in Bengaluru and Gurugram. Confirm rent and dates directly with the poster.</p>
      <h2>Browse by City</h2>
      <ul>
        <li><a href="/cities/bangalore">Rooms and flatmates in Bangalore</a></li>
        <li><a href="/cities/gurugram">Rooms and flatmates in Gurugram</a></li>
      </ul>
      <p><a href="/discover">Browse all listings →</a></p>
    `,
    jsonLd: [
      collectionPageSchema({
        name: "Discover Rooms & Flatmates",
        description: "Browse room and flatmate listings in Bengaluru and Gurugram.",
        url: `${SITE_URL}/discover`,
      }),
      breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: "Discover" }]),
    ],
  });

  // ── Search ─────────────────────────────────────────────────────────────
  routes.push({
    path: "/search",
    title: "Search Rooms & Compatible Flatmates",
    description: "Search rooms, flatmates, budgets, amenities, move-in timelines, and lifestyle preferences across 360 Flatmates.",
    h1: "Search Rooms & Compatible Flatmates",
    bodyHtml: `
      <p>Use advanced search to narrow listings and compatible flatmates by city, locality, budget, room type, furnishing, amenities, gender preference, move-in timeline, and society vibe.</p>
      <h2>Popular Search Filters</h2>
      <ul>
        <li>City and neighborhood</li>
        <li>Monthly rent range and deposit</li>
        <li>Private room, shared room, and flat configuration</li>
        <li>Furnishing, amenities, and society type</li>
        <li>Move-in timeline and lifestyle compatibility</li>
      </ul>
      <p><a href="/search">Open advanced search</a> · <a href="/discover">Browse listings</a></p>
    `,
    jsonLd: [
      collectionPageSchema({
        name: "Search Rooms & Compatible Flatmates",
        description: "Search rooms and compatible flatmates across 360 Flatmates.",
        url: `${SITE_URL}/search`,
      }),
      breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: "Search" }]),
    ],
  });

  // ── About ──────────────────────────────────────────────────────────────
  routes.push({
    path: "/about",
    title: "About 360 Flatmates",
    description: "360 Flatmates is an India-first platform for finding compatible flatmates and rental rooms. Learn about our mission and values.",
    h1: "About 360 Flatmates",
    bodyHtml: `
      <p>360 Flatmates is an India-first platform that matches flatmates on lifestyle compatibility, not just budget and location. We believe a compatible flatmate can make your living experience enjoyable, while an incompatible one can turn your home into a source of daily stress.</p>
      <h2>Our Values</h2>
      <ul>
        <li><strong>Compatibility over convenience</strong> — a cheap room with the wrong flatmate costs more than rent.</li>
        <li><strong>Check before moving</strong> — confirm the costs and visit before committing.</li>
        <li><strong>Safety as default</strong> — in-app chat, scheduled visits, and reporting tools. Your phone number stays private.</li>
        <li><strong>Context-rich decisions</strong> — compatibility scores, society vibe tags, and visit scheduling built into the flow.</li>
      </ul>
      <h2>The Team</h2>
      <p>We're a small team based in India, building the platform we wish existed when we were looking for flatmates.</p>
      <p><a href="/discover">Browse listings</a> · <a href="/blog">Read our guides</a></p>
    `,
    jsonLd: [
      buildOrganizationSchema(),
      breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: "About" }]),
    ],
  });

  // ── Terms ──────────────────────────────────────────────────────────────
  routes.push({
    path: "/terms",
    title: "Terms of Service",
    description: "360 Flatmates terms of service. Read our terms governing use of the platform.",
    h1: "Terms of Service",
    bodyHtml: `<p>Please read these terms carefully before using the 360 Flatmates platform. By accessing or using our service, you agree to be bound by these terms.</p><p>For the full terms of service, please visit <a href="/terms">360ghar.com/terms</a> with JavaScript enabled.</p>`,
    jsonLd: [breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: "Terms" }])],
  });

  // ── Privacy ────────────────────────────────────────────────────────────
  routes.push({
    path: "/privacy",
    title: "Privacy Policy",
    description: "360 Flatmates privacy policy. Learn how we collect, use, and protect your personal information.",
    h1: "Privacy Policy",
    bodyHtml: `<p>Your privacy is important to us. This policy describes how 360 Flatmates collects, uses, and protects your personal information.</p><p>For the full privacy policy, please visit <a href="/privacy">360ghar.com/privacy</a> with JavaScript enabled.</p>`,
    jsonLd: [breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: "Privacy" }])],
  });

  // ── Blog index ─────────────────────────────────────────────────────────
  const blogListHtml = BLOG_POST_SLUGS.map((slug) => {
    const post = BLOG_POSTS[slug];
    return `<li><a href="/blog/${esc(slug)}">${esc(post.title)}</a> — ${esc(post.excerpt)} <small>(${esc(post.readTime)})</small></li>`;
  }).join("\n");

  routes.push({
    path: "/blog",
    title: "Blog — Guides for Better Flatmate Living",
    description: "Guides, tips, and market insights for finding and living with flatmates. From compatibility scoring to rental market guides.",
    h1: "Blog — Guides for Better Flatmate Living",
    bodyHtml: `<p>Guides, tips, and market insights for finding and living with flatmates.</p><ul>${blogListHtml}</ul>`,
    jsonLd: [
      collectionPageSchema({
        name: "360 Flatmates Blog",
        description: "Guides, tips, and market insights for flatmate living.",
        url: `${SITE_URL}/blog`,
      }),
    ],
  });

  // ── Blog posts ─────────────────────────────────────────────────────────
  for (const slug of BLOG_POST_SLUGS) {
    const post = BLOG_POSTS[slug];
    const url = `${SITE_URL}/blog/${slug}`;
    routes.push({
      path: `/blog/${slug}`,
      title: post.title,
      description: post.excerpt,
      h1: post.title,
      bodyHtml: blogPostToHtml(post),
      jsonLd: [
        articleSchema(post, url),
        breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: "Blog", item: `${SITE_URL}/blog` }, { name: post.title }]),
      ],
      ogImage: post.image,
    });
  }

  for (const page of resources) {
    const path = "/" + page.slug;
    routes.push({
      path, title: page.title, description: page.answer, h1: page.title,
      bodyHtml: "<p>" + esc(page.answer) + "</p>" +
        page.sections.map(([heading, body]) => "<h2>" + esc(heading) + "</h2><p>" + esc(body) + "</p>").join("") +
        (page.comparison ? "<table><caption>Comparison checklist</caption><tbody>" + page.comparison.map(item => "<tr><th scope='row'>" + esc(item.question) + "</th><td>" + esc(item.answer) + "</td></tr>").join("") + "</tbody></table>" : "") +
        (page.source ? '<a href="' + esc(page.source) + '">Check current offers on ' + esc(new URL(page.source).hostname) + '</a>' : "") +
        '<ul>' + resources.filter(other => other !== page).map(other => '<li><a href="/' + other.slug + '">' + esc(other.title) + '</a></li>').join("") + '</ul>',
      jsonLd: [...(page.comparison ? [faqSchema(page.comparison)] : []), breadcrumbSchema([{ name: "Home", item: HOME_URL }, ...(path === "/guides" ? [] : [{name: "Guides", item: SITE_URL + "/guides"}]), { name: page.title }])]
    });
  }

  // ── City pages ─────────────────────────────────────────────────────────
  for (const city of SUPPORTED_CITIES) {
    const cityUrl = `${SITE_URL}/cities/${city.slug}`;
    const neighborhoods = CITY_NEIGHBORHOODS.find((c) => c.citySlug === city.slug)?.neighborhoods ?? [];
    const cityQuestions = cityFaq(city.name, neighborhoods);
    const hoodListHtml = neighborhoods.map((n) => `<li><a href="/cities/${city.slug}/${n.slug}">${esc(n.name)}</a> — ${esc(n.blurb)}</li>`).join("\n");

    routes.push({
      path: `/cities/${city.slug}`,
      ...placeMetadata(city.name),
      h1: `Flats & Flatmates in ${city.name}`,
      bodyHtml: `
        <p>${esc(CITY_LEAD[city.slug] ?? "Compare rooms and flatmates in " + city.name)}</p>
        ${placeAnswers(cityQuestions)}
        <h2>Popular Neighborhoods</h2>
        <ul>${hoodListHtml}</ul>
        <p><a href="/discover">Browse all ${esc(city.name)} listings →</a></p>
      `,
      jsonLd: [
        collectionPageSchema({
          name: `Flats & Flatmates in ${city.name}`,
          description: `Rooms and compatible flatmates in ${city.name}.`,
          url: cityUrl,
        }),
        faqSchema(cityQuestions),
        breadcrumbSchema([{ name: "Home", item: HOME_URL }, { name: city.name }]),
      ],
    });

    // ── Neighborhood pages ───────────────────────────────────────────────
    for (const hood of neighborhoods) {
      const areaQuestions = neighbourhoodFaq(city.name, hood, neighborhoods.filter(n => n.slug !== hood.slug));
      const hoodUrl = `${SITE_URL}/cities/${city.slug}/${hood.slug}`;
      routes.push({
        path: `/cities/${city.slug}/${hood.slug}`,
        ...placeMetadata(city.name, hood.name),
        h1: `Flats & Flatmates in ${hood.name}`,
        bodyHtml: `
          ${placeAnswers(areaQuestions)}
          <p>Find rooms and compatible flatmates in ${esc(hood.name)}, ${esc(city.name)}. Browse listings with compatibility scores and visit scheduling.</p>
          <p><a href="/cities/${city.slug}">← Back to ${esc(city.name)}</a> · <a href="/discover">Browse all listings</a></p>
        `,
        jsonLd: [
          collectionPageSchema({
            name: `Flats & Flatmates in ${hood.name}, ${city.name}`,
            description: hood.blurb,
            url: hoodUrl,
          }),
          faqSchema(areaQuestions),
          breadcrumbSchema([
            { name: "Home", item: HOME_URL },
            { name: city.name, item: cityUrl },
            { name: hood.name },
          ]),
        ],
      });
    }
  }

  // ── Best-of pages (one data file, shared with the React route) ─────────
  for (const page of BEST_PAGES) {
    routes.push({
      path: `/${page.slug}`,
      title: page.title,
      description: page.description,
      h1: page.title,
      bodyHtml: bestPageToHtml(page),
      jsonLd: bestPageJsonLd(page),
    });
  }

  return routes;
}
