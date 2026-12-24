import { isActiveRoom, ROOM_QUERY } from "./src/lib/seo/inventory";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const app =
  /^\/(?:login|signup|forgot-password|auth\/callback|home|swipe|likes|matches|chats(?:\/[^/]+)?|explore|listing\/[^/]+|notifications|profile(?:\/[^/]+)?|complete-profile|settings(?:\/(?:appearance|notifications|blocked-users|report-problem))?|manage|dashboard(?:\/analytics)?|visits(?:\/[^/]+)?|compatibility\/[^/]+|my-listings\/[^/]+(?:\/edit)?|help|alerts|saved-searches|post(?:\/review(?:\/[^/]+)?)?|choose-role|location|onboarding(?:\/[^/]+)?|add-phone|admin(?:\/blog|\/moderation\/(?:listings|reports|prescreen(?:\/[^/]+)?))?|maintenance|error|blog\/preview\/[^/]+|search\/semantic)$/;

async function shell(request: Request, env: Env, index = false, status = 200) {
  const asset = await env.ASSETS.fetch(new Request(new URL("/app-shell", request.url)));
  if (!asset.ok) return new Response("Application temporarily unavailable", { status: 503 });
  const headers = new Headers(asset.headers);
  headers.set("Cache-Control", "no-store");
  headers.delete("X-Robots-Tag");
  if (!index) headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(asset.body, { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    if (url.pathname === "/discover/") {
      url.pathname = path;
      return Response.redirect(url.href, 308);
    }
    const room = /^\/(discover|share)\/([1-9]\d*)$/.exec(path);
    const blog = /^\/blog\/([a-zA-Z0-9_-]+)$/.exec(path);
    if (!room && !blog && !app.test(path)) return shell(request, env, false, 404);
    if (path !== url.pathname) {
      url.pathname = path;
      return Response.redirect(url.href, 308);
    }
    if (!room && !blog) return shell(request, env);

    // Recheck eligibility between builds with the anonymous feed. A detail
    // request increments the view counter, so filter the list by ID instead.
    const api = "https://api.360ghar.com/api/v1/";
    try {
      if (blog) {
        const post = await fetch(api + "blog/posts/" + blog[1], { signal: AbortSignal.timeout(3500) });
        if (post.ok) {
          const data = (await post.json()) as {
            active: boolean;
            status: string;
            title: string;
            meta_title?: string;
            slug: string;
            excerpt?: string;
            meta_description?: string;
            canonical_url?: string;
          };
          if (!data.active || data.status !== "published" || !data.title || !data.slug)
            return shell(request, env, false, 404);
          const page = await shell(request, env, true);
          if (!page.ok) return page;
          const escape = (s: string) =>
            s
              .replaceAll("&", "&amp;")
              .replaceAll("<", "&lt;")
              .replaceAll(">", "&gt;")
              .replaceAll('"', "&quot;");
          const title = escape(data.title);
          const description = escape(data.meta_description || data.excerpt || data.title);
          const canonical = escape(
            data.canonical_url?.startsWith("https://")
              ? data.canonical_url
              : "https://flatmates.360ghar.com/blog/" + encodeURIComponent(data.slug),
          );
          const html = (await page.text())
            .replace(
              "<title data-prerender>360 Flatmates</title>",
              () =>
                "<title data-prerender>" +
                escape(data.meta_title ?? data.title) +
                ' | 360 Flatmates</title><meta data-prerender name="description" content="' +
                description +
                '"><link data-prerender rel="canonical" href="' +
                canonical +
                '">',
            )
            .replace(
              '<div id="root"></div>',
              () =>
                '<div id="root"><main class="noscript-fallback"><h1>' +
                title +
                "</h1><p>" +
                description +
                "</p></main></div>",
            );
          const headers = new Headers(page.headers);
          for (const name of ["content-length", "content-encoding", "etag", "last-modified"])
            headers.delete(name);
          return new Response(html, { headers });
        }
        return shell(request, env, false, [403, 404, 410].includes(post.status) ? 404 : 503);
      }
      if (!room || !Number.isSafeInteger(Number(room[2]))) return shell(request, env, false, 404);
      const query = new URLSearchParams({ ...ROOM_QUERY, ids: room[2], limit: "1" });
      const result = await fetch(api + "properties?" + query, { signal: AbortSignal.timeout(3500) });
      if (!result.ok) return shell(request, env, false, 503);
      const data = (await result.json()) as {
        items: (Parameters<typeof isActiveRoom>[0] & { id: number })[];
      };
      if (!data.items.some((row) => row.id === Number(room[2]) && isActiveRoom(row))) {
        return shell(request, env, false, 404);
      }
      const page = await env.ASSETS.fetch(request);
      if (page.status !== 404) return page;
      // A newly posted room may predate its first static build.
      return shell(request, env);
    } catch {
      return shell(request, env, false, 503);
    }
  },
};
