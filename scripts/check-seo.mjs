import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const origin = 'https://flatmates.360ghar.com';
const read = name => readFileSync('dist/' + name, 'utf8');
const xml = new JSDOM(read('sitemap.xml'), { contentType: 'text/xml' });
const urls = [...xml.window.document.querySelectorAll('url > loc')].map(
  element => element.textContent
);
xml.window.close();
assert(urls.includes(origin + '/'), 'Missing home URL');
assert.equal(urls.length, new Set(urls).size, 'Duplicate sitemap entry');
assert(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
const graph = new Map();
const titles = new Set();
for (const url of urls) {
  const { pathname } = new URL(url);
  assert.equal(url, origin + pathname);
  const page = new JSDOM(read((pathname === '/' ? 'index' : pathname.slice(1)) + '.html'), { url });
  const doc = page.window.document;
  function one(selector, attr) {
    const matches = doc.querySelectorAll(selector);
    assert.equal(matches.length, 1, url + ' needs exactly one ' + selector);
    const value = attr ? matches[0].getAttribute(attr) : matches[0].textContent;
    assert(value?.trim(), url + ' empty ' + selector);
    return value;
  }
  const title = one('title');
  if (!/^\/discover\/\d+$/.test(pathname)) {
    assert(!titles.has(title), 'Duplicate title ' + title);
    titles.add(title);
  }
  one('h1');
  one('meta[name="description"]', 'content');
  assert.equal(one('link[rel="canonical"]', 'href'), url);
  assert.equal(one('meta[property="og:url"]', 'content'), url);
  for (const meta of doc.querySelectorAll('meta[name="robots"]'))
    assert(!/noindex/i.test(meta.content), url);
  const schemas = doc.querySelectorAll('script[type="application/ld+json"]');
  assert(schemas.length, url + ' missing structured data');
  for (const schema of schemas) assert(JSON.parse(schema.textContent)['@context'], url);
  graph.set(
    url,
    [...doc.querySelectorAll('a[href]')].map(a => a.href.split('#')[0])
  );
  page.window.close();
}
const reached = new Set([origin + '/']);
for (let depth = 0; depth < 3; depth++) {
  for (const page of [...reached]) {
    for (const link of graph.get(page)) if (graph.has(link)) reached.add(link);
  }
}
assert.deepEqual(
  urls.filter(url => !reached.has(url)),
  [],
  'Beyond three links from home'
);
console.log(urls.length + ' sitemap pages passed metadata, JSON-LD and internal link checks.');
