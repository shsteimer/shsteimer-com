/*
 * Share cards (style guide: Share cards): an Open Graph image per page, generated from the
 * page's title. /og/blog/posts/x.png is the card for /blog/posts/x, and /og/index.png is the
 * home page's. Pages whose image is the site default get their card as og:image and
 * twitter:image; a page with its own image keeps it.
 *
 * Rendering takes real CPU, so a card is rendered once per title and data center: the response
 * is kept in the Cache API under a key that includes a hash of the title. A new title is a new
 * key, so nothing ever needs purging. The page itself is fetched through the zone cache.
 */

export const CARD = { width: 1200, height: 630, padding: 80 };

// the light theme's tokens (styles.css), as sRGB: satori doesn't read oklch()
export const COLORS = {
  bg: '#fcf9f5',
  text: '#26201c',
  muted: '#615953',
  accent: '#005e2b',
};

export const BYLINE = 'Sean Steimer';

/**
 * @param {string} value any text
 * @returns {string} a short, stable hash of it (FNV-1a, hex)
 */
export function hash(value) {
  /* eslint-disable no-bitwise -- FNV-1a is defined in 32-bit integer arithmetic */
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
  /* eslint-enable no-bitwise */
}

/**
 * @param {string} pathname a page's path
 * @returns {string} the path of its card
 */
export function cardPath(pathname) {
  const page = pathname.replace(/\/$/, '/index').replace(/\.html$/, '');
  return `/og${page}.png`;
}

/**
 * @param {string} pathname a card's path (/og/...png)
 * @returns {string|null} the path of its page, or null when it isn't a card's path
 */
export function pagePath(pathname) {
  const match = /^\/og(\/.*)\.png$/.exec(pathname);
  if (!match) return null;
  return match[1].replace(/\/index$/, '/');
}

/**
 * The title as large as fits in four lines and in the height above the byline. Plex Sans 600
 * averages about 0.6em a character; lines break at words, so this errs large.
 * @param {string} title the title
 * @returns {number} the font size in px
 */
export function titleSize(title) {
  const lineWidth = CARD.width - 2 * CARD.padding;
  const height = CARD.height - 2 * CARD.padding - 100; // the byline and the space above it
  const sizes = [96, 84, 72, 64, 56, 48];
  return sizes.find((size) => {
    const lines = Math.ceil(title.length / Math.floor(lineWidth / (size * 0.6)));
    return lines <= 4 && lines * size * 1.12 <= height;
  }) ?? 44;
}

/**
 * @param {string} title the page's title
 * @param {string} host the site's host
 * @returns {Object} the card as a satori element tree
 */
export function cardTree(title, host) {
  const text = (value, style) => ({ type: 'div', props: { style, children: value } });
  return {
    type: 'div',
    props: {
      style: {
        width: CARD.width,
        height: CARD.height,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
        padding: CARD.padding,
        backgroundColor: COLORS.bg,
        borderTop: `6px solid ${COLORS.accent}`,
        fontFamily: 'IBM Plex Sans',
      },
      children: [
        text(title, {
          color: COLORS.text,
          fontSize: titleSize(title),
          fontWeight: 600,
          lineHeight: 1.12,
          letterSpacing: '-0.01em',
        }),
        text(`${BYLINE} · ${host.replace(/^www\./, '')}`, {
          color: COLORS.muted,
          fontSize: 32,
          fontWeight: 400,
        }),
      ],
    },
  };
}

/**
 * @param {string} title the page's title
 * @param {string} host the site's host
 * @param {Object} renderer { satori, Resvg, fonts } from share-card-assets.js
 * @returns {Promise<Uint8Array>} the card as PNG
 */
export async function renderCard(title, host, { satori, Resvg, fonts }) {
  const svg = await satori(cardTree(title, host), {
    width: CARD.width,
    height: CARD.height,
    fonts,
  });
  return new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng();
}

const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/**
 * @param {string} html a page
 * @returns {string|null} its og:title (else its title element), unescaped
 */
export function pageTitle(html) {
  const raw = /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/i.exec(html)?.[1]
    ?? /<title>([^<]*)<\/title>/i.exec(html)?.[1];
  if (raw == null) return null;
  return raw.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity, name) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return String.fromCodePoint(code);
    }
    return ENTITIES[name.toLowerCase()] ?? entity;
  }).trim();
}

/**
 * Serves a card.
 * @param {Request} request the visitor's request for /og/...png
 * @param {Object} deps { fetchPage(path), loadRenderer(), cache }
 * @returns {Promise<Response>} the card, or 404 when its page doesn't exist
 */
export async function handleShareCard(request, { fetchPage, loadRenderer, cache }) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method Not Allowed', { status: 405 });
  }
  const url = new URL(request.url);
  const path = pagePath(url.pathname);
  if (!path || path.startsWith('/drafts/')) return new Response('Not Found', { status: 404 });

  const page = await fetchPage(path);
  const title = page.ok ? pageTitle(await page.text()) : null;
  if (!title) return new Response('Not Found', { status: 404 });

  const key = new Request(`${url.origin}${url.pathname}?v=${hash(title)}`);
  const cached = await cache?.match(key);
  if (cached) return cached;

  const png = await renderCard(title, url.host, await loadRenderer());
  const response = new Response(png, {
    headers: {
      'content-type': 'image/png',
      'cache-control': 'public, max-age=86400',
    },
  });
  await cache?.put(key, response.clone());
  return response;
}

/**
 * Points a page's og:image and twitter:image at its card, when they're the site default.
 * The title is read from og:title, which comes first in the head.
 * @param {Response} response the page
 * @param {URL} url the page's URL
 * @returns {Response} the page, rewritten (or as is where HTMLRewriter isn't available)
 */
export function withShareCard(response, url) {
  const type = response.headers.get('content-type') ?? '';
  if (typeof HTMLRewriter === 'undefined' || response.status !== 200 || !type.includes('text/html')) {
    return response;
  }
  let title = null;
  const image = () => `${url.origin}${cardPath(url.pathname)}?v=${hash(title)}`;
  const replaceDefault = {
    element(element) {
      const content = element.getAttribute('content') ?? '';
      if (title && content.includes('/default-meta-image')) element.setAttribute('content', image());
    },
  };
  // eslint-disable-next-line no-undef -- provided by the Workers runtime
  return new HTMLRewriter()
    .on('meta[property="og:title"]', {
      element(element) {
        title = pageTitle(`<meta property="og:title" content="${element.getAttribute('content') ?? ''}">`);
      },
    })
    .on('meta[property="og:image"]', replaceDefault)
    .on('meta[property="og:image:secure_url"]', replaceDefault)
    .on('meta[name="twitter:image"]', replaceDefault)
    .transform(response);
}
