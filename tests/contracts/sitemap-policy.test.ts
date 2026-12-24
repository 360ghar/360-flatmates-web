import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceDate } from '../../scripts/lib/listings';

const origin = 'https://flatmates.360ghar.com';
const staticPaths = new Set(`/
/discover
/guides
/list-a-room
/replacement-flatmate
/pg-vs-shared-flat
/rent-split-calculator
/flatmate-compatibility-test
/roommate-interview
/search
/about
/terms
/privacy
/blog
/best-flatmate-finder-apps-india
/best-roommate-finder-apps-india
/best-pg-finder-apps-gurgaon
/cities/bangalore
/cities/gurugram
/blog/how-to-find-compatible-flatmates
/blog/flatmate-agreement-essentials
/blog/bangalore-rental-market-guide
/blog/moving-in-with-strangers
/blog/room-inspection-checklist
/blog/flatmate-conflict-resolution
/compare/360-flatmates-vs-nobroker
/compare/360-flatmates-vs-facebook-groups
/compare/360-flatmates-vs-housing
/compare/360-flatmates-vs-magicbricks
/compare/360-flatmates-vs-flatmate-india
/cities/bangalore/koramangala
/cities/bangalore/indiranagar
/cities/bangalore/whitefield
/cities/bangalore/electronic-city
/cities/bangalore/hsr-layout
/cities/bangalore/jayanagar
/cities/bangalore/btm-layout
/cities/bangalore/marathahalli
/cities/bangalore/bellandur
/cities/bangalore/hebbal
/cities/gurugram/dlf-phase-1-5
/cities/gurugram/golf-course-road
/cities/gurugram/sector-29
/cities/gurugram/mg-road
/cities/gurugram/sohna-road
/cities/gurugram/cyber-city`.split('\n'));
const sitemap = readFileSync('public/sitemap.xml', 'utf8');
function check(xml: string) {
  const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9';
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  assert.equal(doc.getElementsByTagName('parsererror').length, 0, 'invalid XML');
  const root = doc.documentElement;
  assert.equal(root.namespaceURI, ns);
  assert.equal(root.localName, 'urlset');
  const seen = new Set<string>();
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.COMMENT_NODE) continue;
    if (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()) continue;
    assert.ok(node instanceof Element, 'unexpected urlset content');
    assert.equal(node.namespaceURI, ns);
    assert.equal(node.localName, 'url');
    const values = (name: string) => Array.from(node.children)
      .filter(child => child.namespaceURI === ns && child.localName === name)
      .map(child => child.textContent ?? '');
    const locs = values('loc');
    assert.equal(locs.length, 1);
    const loc = locs[0];
    const { pathname } = new URL(loc);
    assert.equal(loc, origin + pathname);
    assert.ok(!seen.has(pathname), 'duplicate URL');
    seen.add(pathname);
    const dates = values('lastmod');
    if (staticPaths.has(pathname)) assert.equal(dates.length, 0, 'synthetic static date');
    else {
      assert.match(pathname, /^\/discover\/[1-9]\d*$/);
      assert.ok(dates.length <= 1);
      if (dates.length) assert.ok(sourceDate(dates[0]), 'invalid listing date');
    }
  }
  for (const path of staticPaths) assert.ok(seen.has(path), 'missing ' + path);
}

const append = (path: string, date = '') => sitemap.replace('</urlset>',
  `<url><loc>${origin}${path}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url></urlset>`);
test('complete static inventory, with or without dated or undated discoverable listings', () => {
  check(sitemap);
  check(append('/discover/123', '2025-05-03T14:31:10+05:30'));
  check(append('/discover/123'));
});
test('missing, private, duplicate, malformed and incorrectly dated entries are rejected', () => {
  for (const xml of [sitemap.replace(/<url>[\s\S]*?<\/url>/, ''), append('/dashboard'),
    append('/discover/abc'), append('/discover/1?draft=true'), append('/about'),
    append('/discover/123', '2025-02-30'), sitemap.replace('</loc>', '</loc><lastmod>2026-01-01</lastmod>')]) {
    assert.throws(() => check(xml));
  }
});


test('malformed envelopes and unrecognized root content cannot hide outside parsed URL rows', () => {
  for (const xml of [
    sitemap.replace('</urlset>', ''),
    sitemap + '<urlset/>',
    sitemap.replace('</urlset>', '<bogus/></urlset>'),
    sitemap.replace('</urlset>', 'unexpected text</urlset>'),
    sitemap.replace('</urlset>', '<url xmlns="urn:wrong"><loc>bad</loc></url></urlset>'),
  ]) assert.throws(() => check(xml));
  check(sitemap.replace('</urlset>', '<!-- valid XML comment --></urlset>'));
});
