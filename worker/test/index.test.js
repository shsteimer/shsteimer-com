import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import worker from '../src/index.js';

const ORIGIN = 'main--shsteimer-com--shsteimer.aem.live';
const env = { ORIGIN_HOSTNAME: ORIGIN };
const ctx = { waitUntil: () => {} };
const MEDIA = '/media_1234567890abcdef1234567890abcdef12345678.jpeg';

let originFetch;

/** calls the worker and returns the response plus the request it sent to the origin */
async function run(path, { method = 'GET', workerEnv = env, originResponse } = {}) {
  originFetch.mockResolvedValue(originResponse || new Response('ok', { status: 200 }));
  const resp = await worker.fetch(new Request(`https://www.shsteimer.com${path}`, { method }), workerEnv, ctx);
  const [originReq, init] = originFetch.mock.calls[0] || [];
  return { resp, originReq, init };
}

beforeEach(() => {
  originFetch = vi.fn();
  vi.stubGlobal('fetch', originFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('routing', () => {
  it('proxies to ORIGIN_HOSTNAME with BYO CDN headers and caches everything', async () => {
    const { resp, originReq, init } = await run('/blog/');
    expect(resp.status).toBe(200);
    expect(originReq.url).toBe(`https://${ORIGIN}/blog/`);
    expect(originReq.headers.get('x-byo-cdn-type')).toBe('cloudflare');
    expect(originReq.headers.get('x-push-invalidation')).toBe('enabled');
    expect(originReq.headers.get('authorization')).toBeNull();
    expect(init.cf).toEqual({ cacheEverything: true });
  });

  it('redirects non-default ports', async () => {
    const resp = await worker.fetch(new Request('https://www.shsteimer.com:8443/blog/?a=1'), env, ctx);
    expect(resp.status).toBe(301);
    expect(resp.headers.get('location')).toBe('https://www.shsteimer.com/blog/?a=1');
    expect(originFetch).not.toHaveBeenCalled();
  });

  it('hides /drafts/', async () => {
    const { resp } = await run('/drafts/anything');
    expect(resp.status).toBe(404);
    expect(originFetch).not.toHaveBeenCalled();
  });

  it('refuses origins that are not main--*--*.aem.live', async () => {
    const { resp } = await run('/blog/', { workerEnv: { ORIGIN_HOSTNAME: 'example.com' } });
    expect(resp.status).toBe(500);
    expect(originFetch).not.toHaveBeenCalled();
  });
});

describe('query string sanitizing', () => {
  it('strips query strings from pages and other files', async () => {
    expect((await run('/blog/?utm_source=x')).originReq.url).toBe(`https://${ORIGIN}/blog/`);
    originFetch.mockClear();
    expect((await run('/scripts/scripts.js?v=1')).originReq.url).toBe(`https://${ORIGIN}/scripts/scripts.js`);
  });

  it('keeps only image params on media, sorted', async () => {
    const { originReq } = await run(`${MEDIA}?width=750&utm=x&format=webply&b=2&optimize=medium`);
    expect(originReq.url).toBe(`https://${ORIGIN}${MEDIA}?format=webply&optimize=medium&width=750`);
  });

  it('keeps only limit/offset/sheet on json, including after a removed param', async () => {
    const { originReq } = await run('/query-index.json?a=1&offset=500&b=2&limit=10');
    expect(originReq.url).toBe(`https://${ORIGIN}/query-index.json?limit=10&offset=500`);
  });

  it('restores the original query string on origin redirects', async () => {
    const { resp } = await run('/blog?utm_source=x', {
      originResponse: new Response(null, { status: 301, headers: { location: '/blog/' } }),
    });
    expect(resp.headers.get('location')).toBe('/blog/?utm_source=x');
  });
});

describe('RUM requests', () => {
  it('allows GET and POST to /.rum/ and /.optel/', async () => {
    expect((await run('/.rum/100', { method: 'POST' })).resp.status).toBe(200);
    expect((await run('/.optel/100')).resp.status).toBe(200);
  });

  it('rejects other methods', async () => {
    const { resp } = await run('/.rum/100', { method: 'PUT' });
    expect(resp.status).toBe(405);
    expect(originFetch).not.toHaveBeenCalled();
  });
});

describe('response headers', () => {
  it('drops age and x-robots-tag', async () => {
    const { resp } = await run('/blog/', {
      originResponse: new Response('ok', { headers: { age: '10', 'x-robots-tag': 'noindex' } }),
    });
    expect(resp.headers.get('age')).toBeNull();
    expect(resp.headers.get('x-robots-tag')).toBeNull();
  });

  it('drops the CSP header on 304 so cached HTML keeps its own nonces', async () => {
    const csp = "script-src 'nonce-abc'";
    const notModified = await run('/blog/', {
      originResponse: new Response(null, { status: 304, headers: { 'content-security-policy': csp } }),
    });
    expect(notModified.resp.headers.get('content-security-policy')).toBeNull();
    originFetch.mockClear();
    const ok = await run('/blog/', {
      originResponse: new Response('ok', { headers: { 'content-security-policy': csp } }),
    });
    expect(ok.resp.headers.get('content-security-policy')).toBe(csp);
  });
});

describe('options', () => {
  it('can disable push invalidation and send origin authentication', async () => {
    const { originReq } = await run('/blog/', {
      workerEnv: { ...env, PUSH_INVALIDATION: 'disabled', ORIGIN_AUTHENTICATION: 'secret' },
    });
    expect(originReq.headers.get('x-push-invalidation')).toBeNull();
    expect(originReq.headers.get('authorization')).toBe('token secret');
  });
});
