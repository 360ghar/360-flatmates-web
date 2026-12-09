import {test} from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sitemap = readFileSync('public/sitemap.xml','utf8');
test('sitemap does not advertise build time as a content modification',()=>{
  assert.doesNotMatch(sitemap, /<lastmod>/);
});
test('sitemap contains only unique same-origin public URLs',()=>{
 const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
 assert.ok(urls.length>1);
 assert.equal(new Set(urls.map(u=>u.href)).size,urls.length);
 for (const url of urls) {
   assert.equal(url.origin,'https://flatmates.360ghar.com');
   assert.doesNotMatch(url.pathname,/^\/(?:admin|app|dashboard|auth|listing|profile|chats|matches)(?:\/|$)/);
 }
});
