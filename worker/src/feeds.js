/*
 * RSS and JSON Feed, built on each request from the site's query index.
 *
 * What is cached is the input, not the feed: the index is fetched through the zone like any
 * page, so it sits in the edge cache, and AEM's push invalidation purges it when a post is
 * published. The next feed request then sees the new post, with no TTL and no Workers Cache.
 * Items carry summaries (the post's description), not full content.
 */

export const FEEDS = {
  '/feed.xml': 'rss',
  '/feed.json': 'json',
};

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const escapeXml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

/**
 * @param {object[]} rows query index rows
 * @returns {{ site: object|undefined, posts: object[] }} the site's home row (feed title and
 * description come from it, so they are the site's own words) and its posts, newest first
 */
export function selectEntries(rows) {
  const site = rows.find((row) => row.path === '/') ?? rows.find((row) => row.path === '/blog/');
  const posts = rows
    .filter((row) => row.template === 'post' && Number(row.date) > 0)
    .sort((a, b) => Number(b.date) - Number(a.date));
  return { site, posts };
}

const toTags = (tags) => (Array.isArray(tags) ? tags : String(tags ?? '').split(','))
  .map((tag) => tag.trim())
  .filter(Boolean);

/**
 * @param {object[]} rows query index rows
 * @param {string} origin e.g. https://www.shsteimer.com
 * @returns {string} RSS 2.0
 */
export function renderRss(rows, origin) {
  const { site, posts } = selectEntries(rows);
  const items = posts.map((post) => {
    const url = new URL(post.path, origin).href;
    return [
      '    <item>',
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${escapeXml(url)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
      `      <pubDate>${new Date(Number(post.date) * 1000).toUTCString()}</pubDate>`,
      post.description ? `      <description>${escapeXml(post.description)}</description>` : '',
      ...toTags(post.tags).map((tag) => `      <category>${escapeXml(tag)}</category>`),
      '    </item>',
    ].filter(Boolean).join('\n');
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(site?.title)}</title>`,
    `    <link>${escapeXml(new URL('/', origin).href)}</link>`,
    `    <description>${escapeXml(site?.description)}</description>`,
    `    <atom:link href="${escapeXml(new URL('/feed.xml', origin).href)}" rel="self" type="application/rss+xml"/>`,
    posts.length ? `    <lastBuildDate>${new Date(Number(posts[0].date) * 1000).toUTCString()}</lastBuildDate>` : '',
    ...items,
    '  </channel>',
    '</rss>',
  ].filter(Boolean).join('\n').concat('\n');
}

/**
 * @param {object[]} rows query index rows
 * @param {string} origin e.g. https://www.shsteimer.com
 * @returns {string} JSON Feed 1.1
 */
export function renderJsonFeed(rows, origin) {
  const { site, posts } = selectEntries(rows);
  return JSON.stringify({
    version: 'https://jsonfeed.org/version/1.1',
    title: site?.title ?? '',
    home_page_url: new URL('/', origin).href,
    feed_url: new URL('/feed.json', origin).href,
    ...(site?.description ? { description: site.description } : {}),
    items: posts.map((post) => {
      const url = new URL(post.path, origin).href;
      const tags = toTags(post.tags);
      return {
        id: url,
        url,
        title: post.title,
        ...(post.description ? { summary: post.description, content_text: post.description } : { content_text: '' }),
        date_published: new Date(Number(post.date) * 1000).toISOString(),
        ...(tags.length ? { tags } : {}),
      };
    }),
  }, null, 2);
}

/**
 * Builds a feed from the index response the origin (or the edge cache) returned.
 * @param {'rss'|'json'} kind which feed
 * @param {Response} indexResponse the query index response
 * @param {Request} request the visitor's request (for its origin and conditional headers)
 * @returns {Promise<Response>} the feed
 */
export async function feedResponse(kind, indexResponse, request) {
  if (!indexResponse.ok) return new Response('Feed unavailable', { status: 502 });
  const { data = [] } = await indexResponse.json();
  const { origin } = new URL(request.url);

  // the feed changes only when the index does: tag it by the newest change and the row count
  const newest = Math.max(0, ...data.map((row) => Number(row.lastModified) || 0));
  const etag = `W/"${kind}-${newest}-${data.length}"`;
  const headers = {
    'content-type': kind === 'rss' ? 'application/rss+xml; charset=utf-8' : 'application/feed+json; charset=utf-8',
    'cache-control': 'public, max-age=300',
    etag,
  };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });

  const body = kind === 'rss' ? renderRss(data, origin) : renderJsonFeed(data, origin);
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
}
