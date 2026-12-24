import { writeFileSync } from "node:fs";
import { SITE_URL } from "../src/lib/seo/config";
import type { RouteContent } from "./lib/route-content";
import type { DiscoverableListing } from "./lib/listings";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface UrlEntry {
  lastmod?: string;
  loc: string;
  changefreq: string;
  priority: string;
  image?: { loc: string; title?: string };
  /** Additional image entries for image sitemap (listings may have multiple). */
  images?: { loc: string; title?: string }[];
}

function renderUrl(entry: UrlEntry): string {
  const allImages = [
    ...(entry.image ? [entry.image] : []),
    ...(entry.images ?? []),
  ];

  const imageBlock = allImages.length
    ? allImages
        .map(
          (img) => `
    <image:image>
      <image:loc>${escapeXml(img.loc)}</image:loc>${
        img.title
          ? `
      <image:title>${escapeXml(img.title)}</image:title>`
          : ""
      }
    </image:image>`,
        )
        .join("")
    : "";

  return `
  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ""}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>${imageBlock}
  </url>`;
}

// ──────────────────────────────────────────────────────────────────────────
// Generator
// ──────────────────────────────────────────────────────────────────────────

export function writeSitemap(outputPath: string, routes: RouteContent[], listings: DiscoverableListing[]) {
  const entries: UrlEntry[] = routes.map(route => ({
    loc: SITE_URL + route.path, changefreq: "weekly", priority: route.path === "/" ? "1.0" : "0.7",
    image: route.ogImage || route.path === "/" || route.path.startsWith("/cities/") ? { loc: route.ogImage ?? SITE_URL + "/og-image.webp", title: route.title } : undefined,
  }));
  for (const listing of listings) {
    const listingImages = listing.images?.map((url) => ({
      loc: url,
      title: listing.title,
    }));

    // Publish the source date only; never substitute the build timestamp.
    entries.push({
      loc: `${SITE_URL}/discover/${listing.id}`,
      lastmod: listing.lastmod,
      changefreq: "daily",
      priority: "0.7",
      images: listingImages,
    });

  }
  if (new Set(entries.map(e => e.loc)).size !== entries.length) throw new Error("Duplicate sitemap URL");
  const hasImages = entries.some(
    (e) => e.image !== undefined || (e.images && e.images.length > 0),
  );
  const imageNamespace = hasImages
    ? `\n         xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"`
    : "";

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${imageNamespace}>
${entries.map(renderUrl).join("")}
</urlset>
`;

  writeFileSync(outputPath, sitemap, "utf-8");
}
