import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  cardPath,
  cardTree,
  handleShareCard,
  hash,
  pagePath,
  pageTitle,
  renderCard,
  titleSize,
} from '../src/share-card.js';
import loadRenderer from './helpers/node-renderer.js';

const page = (title) => new Response(`<html><head><title>x</title><meta property="og:title" content="${title}"></head></html>`);

describe('paths', () => {
  it('maps pages to cards and back, the home page to index', () => {
    expect(cardPath('/blog/posts/aem-and-kotlin')).toBe('/og/blog/posts/aem-and-kotlin.png');
    expect(cardPath('/')).toBe('/og/index.png');
    expect(cardPath('/blog/')).toBe('/og/blog/index.png');
    expect(pagePath('/og/blog/posts/aem-and-kotlin.png')).toBe('/blog/posts/aem-and-kotlin');
    expect(pagePath('/og/index.png')).toBe('/');
    expect(pagePath('/og/blog/index.png')).toBe('/blog/');
    expect(pagePath('/og/x.jpg')).toBeNull();
  });
});

describe('pageTitle', () => {
  it('reads og:title, unescaped, else the title element', () => {
    expect(pageTitle('<meta property="og:title" content="Sean&#x27;s &amp; &quot;AI&quot; &#8217;">')).toBe('Sean\'s & "AI" ’');
    expect(pageTitle('<title>Fallback</title>')).toBe('Fallback');
    expect(pageTitle('<p>none</p>')).toBeNull();
  });
});

describe('card', () => {
  it('sizes titles down as they get longer', () => {
    expect(titleSize('I Don’t Know')).toBe(96);
    expect(titleSize('Using Google Closure Compiler (GCC) Options with AEM Client Libraries')).toBeLessThan(96);
    expect(titleSize('x'.repeat(400))).toBe(44);
  });

  it('has the title and the byline with the bare domain', () => {
    const [title, byline] = cardTree('A title', 'www.shsteimer.com').props.children;
    expect(title.props.children).toBe('A title');
    expect(byline.props.children).toBe('Sean Steimer · shsteimer.com');
  });

  it('renders a 1200 × 630 PNG', async () => {
    const png = await renderCard('AEM and Kotlin', 'www.shsteimer.com', await loadRenderer());
    const view = new DataView(png.buffer, png.byteOffset);
    expect([...png.slice(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('PNG');
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
  });
});

describe('handleShareCard', () => {
  const cacheStub = () => {
    const store = new Map();
    return {
      store,
      match: vi.fn(async (req) => store.get(req.url)?.clone()),
      put: vi.fn(async (req, resp) => { store.set(req.url, resp); }),
    };
  };
  const deps = (title, cache = cacheStub()) => ({
    fetchPage: vi.fn(async () => (title ? page(title) : new Response('', { status: 404 }))),
    loadRenderer,
    cache,
  });
  const get = (path, d) => handleShareCard(new Request(`https://www.shsteimer.com${path}`), d);

  it('renders the card for a page and caches it under the title hash', async () => {
    const d = deps('AEM and Kotlin');
    const resp = await get('/og/blog/posts/aem-and-kotlin.png', d);
    expect(resp.status).toBe(200);
    expect(resp.headers.get('content-type')).toBe('image/png');
    expect(d.fetchPage).toHaveBeenCalledWith('/blog/posts/aem-and-kotlin');
    expect([...d.cache.store.keys()]).toEqual([`https://www.shsteimer.com/og/blog/posts/aem-and-kotlin.png?v=${hash('AEM and Kotlin')}`]);
    await get('/og/blog/posts/aem-and-kotlin.png', d);
    expect(d.cache.put).toHaveBeenCalledTimes(1);
  });

  it('answers 404 for missing pages and drafts, 405 for other methods', async () => {
    expect((await get('/og/nope.png', deps(null))).status).toBe(404);
    expect((await get('/og/drafts/redesign/cv.png', deps('x'))).status).toBe(404);
    const post = await handleShareCard(new Request('https://www.shsteimer.com/og/index.png', { method: 'POST' }), deps('x'));
    expect(post.status).toBe(405);
  });
});

describe('worker routes', () => {
  it('leaves /og/ alone and pages untouched when SHARE_CARDS is disabled', async () => {
    const { default: worker } = await import('../src/index.js');
    const originFetch = vi.fn().mockResolvedValue(new Response('origin'));
    vi.stubGlobal('fetch', originFetch);
    const env = { ORIGIN_HOSTNAME: 'main--shsteimer-com-sb--shsteimer.aem.live', SHARE_CARDS: 'disabled' };
    const resp = await worker.fetch(new Request('https://www.shsteimer.com/og/index.png'), env, { waitUntil: () => {} });
    expect(await resp.text()).toBe('origin');
    expect(originFetch.mock.calls[0][0].url).toBe(`https://${env.ORIGIN_HOSTNAME}/og/index.png`);
    vi.unstubAllGlobals();
  });
});
