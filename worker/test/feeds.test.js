import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import worker from '../src/index.js';
import { renderJsonFeed, renderRss, selectEntries } from '../src/feeds.js';

const env = { ORIGIN_HOSTNAME: 'main--shsteimer-com-sb--shsteimer.aem.live' };
const ctx = { waitUntil: () => {} };
const ORIGIN = 'https://www.shsteimer.com';

const rows = [
  {
    path: '/blog/',
    title: 'Site & Title',
    description: 'Site description',
    template: 'blog',
    date: '',
    lastModified: 100,
    tags: [],
  },
  {
    path: '/blog/posts/older',
    title: 'Older <post>',
    description: 'Old "summary"',
    template: 'post',
    date: 1390435200,
    lastModified: 200,
    tags: ['osgi', 'development'],
  },
  {
    path: '/blog/posts/newer',
    title: 'Newer post',
    description: '',
    template: 'post',
    date: 1758153600,
    lastModified: 300,
    tags: [],
  },
  {
    path: '/blog/about',
    title: 'About',
    description: 'About',
    template: 'blog',
    date: '',
    lastModified: 400,
    tags: [],
  },
  {
    path: '/blog/posts/undated',
    title: 'Undated',
    description: 'x',
    template: 'post',
    date: '',
    lastModified: 50,
    tags: [],
  },
];

describe('selectEntries', () => {
  it('takes dated posts, newest first, and the home row for the feed itself', () => {
    const { site, posts } = selectEntries(rows);
    expect(site.path).toBe('/blog/');
    expect(posts.map((p) => p.path)).toEqual(['/blog/posts/newer', '/blog/posts/older']);
  });

  it('prefers / over /blog/ once the home page exists', () => {
    const { site } = selectEntries([{ path: '/', title: 'Home' }, ...rows]);
    expect(site.title).toBe('Home');
  });
});

describe('renderRss', () => {
  const rss = renderRss(rows, ORIGIN);

  it('is an RSS 2.0 channel described by the site row, escaped', () => {
    expect(rss).toMatch(/^<\?xml version="1.0" encoding="utf-8"\?>\n<rss version="2.0"/);
    expect(rss).toContain('<title>Site &amp; Title</title>');
    expect(rss).toContain('<atom:link href="https://www.shsteimer.com/feed.xml" rel="self" type="application/rss+xml"/>');
  });

  it('lists posts with absolute links, dates, summaries and tags', () => {
    expect(rss.indexOf('Newer post')).toBeLessThan(rss.indexOf('Older &lt;post&gt;'));
    expect(rss).toContain('<guid isPermaLink="true">https://www.shsteimer.com/blog/posts/older</guid>');
    expect(rss).toContain('<pubDate>Thu, 23 Jan 2014 00:00:00 GMT</pubDate>');
    expect(rss).toContain('<description>Old &quot;summary&quot;</description>');
    expect(rss).toContain('<category>osgi</category>');
    expect(rss).not.toContain('Undated');
    expect(rss).not.toContain('/blog/about');
  });
});

describe('renderJsonFeed', () => {
  const feed = JSON.parse(renderJsonFeed(rows, ORIGIN));

  it('is a JSON Feed 1.1 described by the site row', () => {
    expect(feed.version).toBe('https://jsonfeed.org/version/1.1');
    expect(feed.title).toBe('Site & Title');
    expect(feed.feed_url).toBe('https://www.shsteimer.com/feed.json');
    expect(feed.home_page_url).toBe('https://www.shsteimer.com/');
  });

  it('has every item with an id, a date and content, tags when there are some', () => {
    expect(feed.items.map((i) => i.id)).toEqual([
      'https://www.shsteimer.com/blog/posts/newer',
      'https://www.shsteimer.com/blog/posts/older',
    ]);
    expect(feed.items[1]).toMatchObject({
      summary: 'Old "summary"',
      content_text: 'Old "summary"',
      date_published: '2014-01-23T00:00:00.000Z',
      tags: ['osgi', 'development'],
    });
    expect(feed.items[0].content_text).toBe('');
    expect(feed.items[0].tags).toBeUndefined();
  });
});

const index = (data) => new Response(JSON.stringify({ data }));

describe('feed routes', () => {
  let originFetch;
  beforeEach(() => {
    originFetch = vi.fn().mockImplementation(async () => index(rows));
    vi.stubGlobal('fetch', originFetch);
  });

  const call = (path, init) => worker.fetch(new Request(`${ORIGIN}${path}`, init), env, ctx);

  it('builds /feed.xml from the query index, fetched through the zone cache', async () => {
    const resp = await call('/feed.xml');
    expect(resp.status).toBe(200);
    expect(resp.headers.get('content-type')).toBe('application/rss+xml; charset=utf-8');
    expect(await resp.text()).toContain('<rss version="2.0"');
    const [req, init] = originFetch.mock.calls[0];
    expect(req.url).toBe(`https://${env.ORIGIN_HOSTNAME}/query-index.json`);
    expect(req.headers.get('x-push-invalidation')).toBe('enabled');
    expect(init.cf.cacheEverything).toBe(true);
  });

  it('builds /feed.json', async () => {
    const resp = await call('/feed.json');
    expect(resp.headers.get('content-type')).toBe('application/feed+json; charset=utf-8');
    expect(JSON.parse(await resp.text()).items).toHaveLength(2);
  });

  it('answers a matching If-None-Match with 304, without forwarding it to the origin', async () => {
    const etag = (await call('/feed.xml')).headers.get('etag');
    const resp = await call('/feed.xml', { headers: { 'if-none-match': etag } });
    expect(resp.status).toBe(304);
    expect(originFetch.mock.calls[1][0].headers.get('if-none-match')).toBeNull();
  });

  it('changes the etag when the index changes', async () => {
    const before = (await call('/feed.json')).headers.get('etag');
    originFetch.mockImplementation(async () => index([...rows, { ...rows[1], lastModified: 999 }]));
    expect((await call('/feed.json')).headers.get('etag')).not.toBe(before);
  });

  it('answers 502 when the index is unavailable, and 405 to other methods', async () => {
    originFetch.mockImplementation(async () => new Response('nope', { status: 503 }));
    expect((await call('/feed.xml')).status).toBe(502);
    expect((await call('/feed.xml', { method: 'POST' })).status).toBe(405);
  });
});
