/*
 * Copyright 2022 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

/*
 * Based on Adobe's recommended production worker:
 * https://github.com/adobe/aem-cloudflare-prod-worker/blob/main/src/index.mjs
 * Site-specific additions: /cache-test.json, logging of error responses, and the RSS and JSON
 * feeds (feeds.js), and share cards (share-card.js).
 */

import { FEEDS, feedResponse } from './feeds.js';
import { handleShareCard, withShareCard } from './share-card.js';

const getExtension = (path) => {
  const basename = path.split('/').pop();
  const pos = basename.lastIndexOf('.');
  return (basename === '' || pos < 1) ? '' : basename.slice(pos + 1);
};

const isMediaRequest = (url) => /\/media_[0-9a-f]{40,}[/a-zA-Z0-9_-]*\.[0-9a-z]+$/.test(url.pathname);
const isRUMRequest = (url) => /\/\.(rum|optel)\/.*/.test(url.pathname);

/**
 * Serves /cache-test.json from the Cloudflare edge cache, to check caching behavior.
 */
async function handleCacheTest(request, env, ctx) {
  const cache = caches.default;
  const cachedResponse = await cache.match(request);
  if (cachedResponse && cachedResponse.ok) {
    const json = await cachedResponse.json();
    const { at } = json;
    const now = new Date().toISOString();
    const age = Math.floor((new Date(now).getTime() - new Date(at).getTime()) / 1000);
    return new Response(JSON.stringify({
      ...json,
      age,
      cache: 'hit',
    }), {
      headers: {
        'Cache-Control': 'public, max-age=300',
        'Content-Type': 'application/json',
      },
    });
  }
  const response = new Response(JSON.stringify({
    message: 'Cache test',
    at: new Date().toISOString(),
    age: 0,
    cache: 'miss',
  }), {
    headers: {
      'Cache-Control': 'public, max-age=300',
      'Content-Type': 'application/json',
    },
  });

  ctx.waitUntil(cache.put(request, response.clone()));
  return response;
}

/**
 * The origin request for a visitor's request: same path and query, sent to ORIGIN_HOSTNAME
 * with the BYO CDN headers. Null when ORIGIN_HOSTNAME isn't a main--*--*.aem.live host.
 */
function toOrigin(url, request, env) {
  const originUrl = new URL(url);
  originUrl.hostname = env.ORIGIN_HOSTNAME;
  if (!originUrl.origin.match(/^https:\/\/main--.*--.*\.aem\.live/)) return null;
  const req = new Request(originUrl, request);
  req.headers.set('x-forwarded-host', req.headers.get('host'));
  req.headers.set('x-byo-cdn-type', 'cloudflare');
  if (env.PUSH_INVALIDATION !== 'disabled') {
    // see https://www.aem.live/docs/setup-byo-cdn-push-invalidation#cloudflare
    req.headers.set('x-push-invalidation', 'enabled');
  }
  if (env.ORIGIN_AUTHENTICATION) {
    // see https://www.aem.live/docs/authentication-setup-site
    req.headers.set('authorization', `token ${env.ORIGIN_AUTHENTICATION}`);
  }
  return req;
}

// through the zone cache, which AEM's push invalidation purges
const fetchOrigin = (req) => fetch(req, {
  cf: {
    // cf doesn't cache html by default: need to override the default behavior
    cacheEverything: true,
  },
});

/**
 * Serves a feed, built from the query index fetched like any other origin file.
 */
async function handleFeed(kind, request, env) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method Not Allowed', { status: 405 });
  }
  const indexUrl = new URL('/query-index.json', request.url);
  const req = toOrigin(indexUrl, new Request(indexUrl, { headers: request.headers }), env);
  if (!req) return new Response('Invalid ORIGIN_HOSTNAME', { status: 500 });
  req.headers.delete('if-none-match');
  req.headers.delete('if-modified-since');
  return feedResponse(kind, await fetchOrigin(req), request);
}

const handleRequest = async (request, env, ctx) => {
  const url = new URL(request.url);

  if (url.pathname === '/cache-test.json') {
    return handleCacheTest(request, env, ctx);
  }

  if (url.port) {
    // Cloudflare opens a couple more ports than 443, so we redirect visitors
    // to the default port to avoid confusion.
    // https://developers.cloudflare.com/fundamentals/reference/network-ports/#network-ports-compatible-with-cloudflares-proxy
    const redirectTo = new URL(request.url);
    redirectTo.port = '';
    return new Response(`Moved permanently to ${redirectTo.href}`, {
      status: 301,
      headers: {
        location: redirectTo.href,
      },
    });
  }

  if (FEEDS[url.pathname]) {
    return handleFeed(FEEDS[url.pathname], request, env);
  }

  if (url.pathname.startsWith('/og/') && env.SHARE_CARDS !== 'disabled') {
    return handleShareCard(request, {
      fetchPage: (path) => {
        const pageUrl = new URL(path, request.url);
        const req = toOrigin(pageUrl, new Request(pageUrl), env);
        return req ? fetchOrigin(req) : new Response('Invalid ORIGIN_HOSTNAME', { status: 500 });
      },
      loadRenderer: async () => (await import('./share-card-assets.js')).default(),
      cache: globalThis.caches?.default,
    });
  }

  if (url.pathname.startsWith('/drafts/')) {
    return new Response('Not Found', { status: 404 });
  }

  if (isRUMRequest(url)) {
    // only allow GET, POST, OPTIONS
    if (!['GET', 'POST', 'OPTIONS'].includes(request.method)) {
      return new Response('Method Not Allowed', { status: 405 });
    }
  }

  const extension = getExtension(url.pathname);

  // remember original search params
  const savedSearch = url.search;

  // sanitize search params
  const { searchParams } = url;
  if (isMediaRequest(url)) {
    [...searchParams.keys()].forEach((key) => {
      if (!['format', 'height', 'optimize', 'width'].includes(key)) {
        searchParams.delete(key);
      }
    });
  } else if (extension === 'json') {
    [...searchParams.keys()].forEach((key) => {
      if (!['limit', 'offset', 'sheet'].includes(key)) {
        searchParams.delete(key);
      }
    });
  } else {
    // neither media nor json request: strip search params
    url.search = '';
  }
  searchParams.sort();

  const req = toOrigin(url, request, env);
  if (!req) return new Response('Invalid ORIGIN_HOSTNAME', { status: 500 });
  let resp = await fetchOrigin(req);

  if (resp.status > 399) {
    // eslint-disable-next-line no-console
    console.log({
      url: req.url,
      status: resp.status,
      cache: resp.headers.get('cf-cache-status'),
      ray: resp.headers.get('cf-ray'),
    });
  }

  resp = new Response(resp.body, resp);
  if (resp.status === 301 && savedSearch) {
    const location = resp.headers.get('location');
    if (location && !location.match(/\?.*$/)) {
      resp.headers.set('location', `${location}${savedSearch}`);
    }
  }
  if (resp.status === 304) {
    // 304 Not Modified: the cached body's CSP nonces won't match a fresh header, so drop it
    resp.headers.delete('Content-Security-Policy');
  }
  resp.headers.delete('age');
  resp.headers.delete('x-robots-tag');
  return env.SHARE_CARDS === 'disabled' ? resp : withShareCard(resp, new URL(request.url));
};

export default {
  fetch: handleRequest,
};
