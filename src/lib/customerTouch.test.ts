import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { captureLanding, landing, isAuthReturn, hasAttribution, recordSession, clearSessionTouch } from './customerTouch';

describe('campaign attribution', () => {
  it('records the route family without the listing identifier', () => {
    expect(landing(new URL('https://example.org/discover/124'), '').landing).toBe('discover');
    expect(landing(new URL('https://example.org/cities/delhi'), '').landing).toBe('cities');
  });
  it('keeps campaign labels without retaining sensitive parameters or slugs', () => {
    const url = new URL('https://360ghar.com/hi/property/123?utm_source=launch&utm_campaign=delhi&token=secret&ref=9999999999&utm_term=me@example.org');
    expect(landing(url, '')).toEqual({ landing: 'property', source: 'launch', campaign: 'delhi' });
  });

  it('restricts referral signals to known channels', () => {
    const url = new URL('https://360ghar.com/');
    expect(landing(url, 'https://www.google.co.in/?q=private').source).toBe('google.co.in');
    expect(landing(url, 'https://fakegoogle.co.in/').source).toBe('External');
    expect(landing(url, 'https://360ghar.com/account').source).toBe('Unknown');
  });
});

it('recognizes OAuth and token callbacks', () => {
  for (const path of ['/auth/callback', '/?code=abc', '/#access_token=secret']) {
    expect(isAuthReturn(new URL('https://example.org' + path))).toBe(true);
  }
});
it('discards formatted phone numbers', () => {
  expect(landing(new URL('https://example.org/?ref=%2B91-98765-43210'), '')).not.toHaveProperty('referral');
});

it('accepts login landing campaigns and discards free-text search terms', () => {
  const login = new URL('https://example.org/login?utm_source=instagram&utm_term=home+near+work');
  expect(isAuthReturn(login)).toBe(false);
  expect(landing(login, '')).toEqual({ source: 'instagram', landing: 'login' });
});

it('distinguishes a campaign without a source from ordinary internal navigation', () => {
  expect(hasAttribution(landing(new URL('https://example.org/?utm_campaign=winter'), ''))).toBe(true);
  expect(hasAttribution(landing(new URL('https://example.org/search'), ''))).toBe(false);
});

it('retains a failed touch, suppresses concurrent requests and commits only on success', async () => {
  vi.stubEnv('PROD', true);
  const key = 'customer-attribution-v1';
  try {
    sessionStorage.setItem(key, JSON.stringify({tags: {source: 'ads'}, expires: Date.now() + 60000}));
    const send = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    vi.stubGlobal('crypto', { subtle: { digest: async (_name: string, bytes: Uint8Array) => bytes } });
    const first = recordSession('first',send);
    await recordSession('first',send);
    await first;
    expect(send).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(key)).toBeTruthy();
    await recordSession('first',send);
    expect(send).toHaveBeenLastCalledWith({source: 'ads'});
    expect(sessionStorage.getItem(key)).toBeNull();
    await recordSession('first',send);
    expect(send).toHaveBeenCalledTimes(2);
  } finally {
    clearSessionTouch();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

it('recognizes external arrivals without explicit campaign tags', () => {
  const page = new URL('https://example.org/property/123');
  expect(hasAttribution(landing(page, 'https://www.google.com/'))).toBe(true);
  expect(hasAttribution(landing(page, 'https://example.org/search'))).toBe(false);
});

it('drops seven-digit numbers and sentences from campaign labels', () => {
  const url = new URL('https://example.org/?ref=555-1234&utm_campaign=ad5551234&utm_content=Alice+Smith+needs+a+room');
  expect(landing(url, '')).toEqual({landing: 'Home',source: 'Unknown'});
});

it('retains the original campaign across a reload with an external referrer', () => {
  vi.stubEnv('PROD', true);
  const key = 'customer-attribution-v1';
  const pending = JSON.stringify({tags:{source:'ads',campaign:'winter'},expires:Date.now()+60000});
  try {
    sessionStorage.setItem(key,pending);
    vi.stubGlobal('performance', {getEntriesByType: () => [{type:'reload'}]});
    vi.stubGlobal('document', {referrer:'https://www.google.com/'});
    vi.stubGlobal('location', {href:'https://example.org/discover'});
    captureLanding();
    expect(sessionStorage.getItem(key)).toBe(pending);
    sessionStorage.removeItem(key);
    captureLanding();
    expect(JSON.parse(sessionStorage.getItem(key)!).tags).toEqual({landing:'discover',source:'Unknown'});
    vi.stubGlobal('location', {href:'https://example.org/discover?utm_campaign=spring'});
    captureLanding();
    expect(JSON.parse(sessionStorage.getItem(key)!).tags.campaign).toBe('spring');
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    clearSessionTouch();
  }
});

it('expires delivery state without requiring another sign in', async () => {
  vi.useFakeTimers();
  vi.stubEnv('PROD', true);
  vi.stubGlobal('crypto', { subtle: { digest: async (_name: string, bytes: Uint8Array) => bytes } });
  try {
    await recordSession('first', async () => undefined);
    const key = 'customer-attribution-v1';
    expect(sessionStorage.getItem(key+'-scope')).toBeTruthy();
    vi.advanceTimersByTime(1800001);
    for (const suffix of ['-sent','-scope','-campaign']) {
      expect(sessionStorage.getItem(key+suffix)).toBeNull();
    }
  } finally {
    clearSessionTouch();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  }
});

it('normalizes assistant referrals without exposing queries or personal links', () => {
  const page = new URL('https://example.org/guides?utm_source=chatgpt.com');
  expect(landing(page, '')).toEqual({ source: 'ChatGPT', landing: 'guides' });
  page.search = '';
  expect(landing(page, 'https://gemini.google.com/app/private')).toEqual({ source: 'Gemini', landing: 'guides' });
  expect(landing(page, 'https://www.perplexity.ai/search/private')).toEqual({ source: 'Perplexity', landing: 'guides' });
  expect(landing(page, 'https://claude.ai/chat/secret')).toEqual({ source: 'Claude', landing: 'guides' });
  expect(landing(page, 'https://copilot.microsoft.com/')).toEqual({ source: 'Copilot', landing: 'guides' });
  expect(landing(page, 'https://chatgpt.com.example.org/').source).toBe('External');
});

it('keeps a campaign that ends in a real date, as the server does', async () => {
  const campaign = (value: string) =>
    landing(new URL('https://example.org/?utm_campaign=' + encodeURIComponent(value)), '').campaign;
  expect(campaign('diwali-2026-12-24')).toBe('diwali-2026-12-24');
  expect(campaign('diwali-2026-02-30')).toBeUndefined();
  expect(campaign('call-98765-43210')).toBeUndefined();
  const content = new URL('https://example.org/?utm_content=diwali-2026-12-24');
  expect(landing(content, '')).not.toHaveProperty('content');
  await fc.assert(fc.property(
    fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31'), noInvalidDate: true }),
    fc.stringMatching(/^[A-Za-z][A-Za-z_-]{0,20}$/),
    (day, name) => {
      const value = name + day.toISOString().slice(0, 10);
      expect(campaign(value)).toBe(value);
    },
  ));
});

it('keeps no tag that could carry a person, whatever the link says', async () => {
  const personal = fc.constantFrom('98765 43210', '9876543210', 'a@example.org', 'https://example.org/u/1', 'my own words', '%');
  const tag = fc.oneof(fc.string(), personal, fc.constant('constructor'), fc.tuple(fc.string(), personal).map(parts => parts.join('')), fc.stringMatching(/^[a-z]{1,8}[-_]?\d{0,12}$/));
  await fc.assert(fc.property(
    fc.dictionary(fc.constantFrom('utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref', 'token'), tag),
    fc.constantFrom('', 'https://www.google.com/search?q=private', 'https://example.net/me@example.org'),
    (query, referrer) => {
      const tags = landing(new URL('https://example.org/discover/12?' + new URLSearchParams(query)), referrer);
      const allowed = ['landing', 'source', 'medium', 'campaign', 'content', 'referral'];
      for (const [name, value] of Object.entries(tags)) {
        expect(allowed).toContain(name);
        if (name === 'source' && ['Google Ads', 'google.com'].includes(value)) continue;
        expect(value).toMatch(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
        const digits = value.replace(/20\d{2}-\d{2}-\d{2}$/, name === 'campaign' ? '' : '$&').replace(/\D/g, '');
        expect(digits.length).toBeLessThan(7);
      }
    },
  ), { numRuns: 500 });
});

// Ten fixes in a row (2cc7a07 to 62a8106) each lost or repeated a visit in one order of events.
it('delivers each campaign once and never loses the latest one, in any order of visits and sign-ins', async () => {
  vi.stubEnv('PROD', true);
  vi.stubGlobal('crypto', { subtle: { digest: async (_name: string, bytes: Uint8Array) => bytes } });
  const step = fc.oneof(
    fc.record({ visit: fc.constantFrom('', 'alpha', 'beta') }),
    fc.record({ signIn: fc.constantFrom('works', 'fails', 'refused') }),
  );
  try {
    await fc.assert(fc.asyncProperty(fc.array(step, { maxLength: 12 }), async (steps) => {
      clearSessionTouch();
      let waiting = '';
      let delivered: string | undefined;
      for (const next of steps) {
        if ('visit' in next) {
          window.history.replaceState(null, '', '/discover' + (next.visit && '?utm_campaign=' + next.visit));
          captureLanding();
          waiting = next.visit || waiting;
          continue;
        }
        const send = vi.fn(async (_tags: { campaign?: string }) => {
          if (next.signIn === 'fails') throw new Error('offline');
          return { response: new Response(null, { status: next.signIn === 'refused' ? 503 : 200 }) };
        });
        await recordSession('first', send);
        const known = delivered !== undefined && (waiting === '' || waiting === delivered);
        expect(send.mock.calls.map(([tags]) => tags.campaign ?? '')).toEqual(known ? [] : [waiting]);
        if (known || next.signIn === 'works') {
          delivered = known ? delivered : waiting;
          waiting = '';
        }
      }
    }));
  } finally {
    clearSessionTouch();
    window.history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
