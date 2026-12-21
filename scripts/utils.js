export const PRODUCTION_DOMAINS = ['www.shsteimer.com'];

const domainCheckCache = {};
/**
 * Checks a url to determine if it is a known domain.
 * @param {string | URL} url the url to check
 * @returns {Object} an object with properties indicating the urls domain types.
 */
export function checkDomain(url) {
  const urlToCheck = typeof url === 'string' ? new URL(url) : url;

  let result = domainCheckCache[urlToCheck.hostname];
  if (!result) {
    const isProd = PRODUCTION_DOMAINS.some((host) => urlToCheck.hostname.includes(host));
    const isHlx = ['hlx.page', 'hlx.live', 'aem.page', 'aem.live'].some((host) => urlToCheck.hostname.includes(host));
    const isLocal = urlToCheck.hostname.includes('localhost');
    const isPreview = isLocal || urlToCheck.hostname.includes('hlx.page') || urlToCheck.hostname.includes('aem.page');
    const isKnown = isProd || isHlx || isLocal;
    const isExternal = !isKnown;
    result = {
      isProd,
      isHlx,
      isLocal,
      isKnown,
      isExternal,
      isPreview,
    };

    domainCheckCache[urlToCheck.hostname] = result;
  }

  return result;
}

/**
 * @returns {Object} an object with properties indicating the urls domain types.
 */
export function checkBrowserDomain() {
  return checkDomain(window.location);
}

/**
 * Modifies a link element to be relative if it is a local link.
 * @param {Element} a the anchor (link) element
 * @returns {Element} the modified anchor element
 */
export function rewriteLinkUrl(a) {
  const url = new URL(a.href);
  const domainCheck = checkDomain(url);
  // protect against maito: links or other weirdness
  const isHttp = url.protocol === 'https:' || url.protocol === 'http:';
  if (!isHttp) return a;

  if (domainCheck.isKnown) {
    // local links are rewritten to be relative
    a.href = `${url.pathname}${url.search}${url.hash}`;
  } else if (domainCheck.isExternal) {
    // non local open in a new tab
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }

  return a;
}

/**
 * check if link text is same as the href
 * @param {Element} link the link element
 * @returns {boolean} true or false
 */
export function linkTextIncludesHref(link) {
  const href = link.getAttribute('href');
  const textcontent = link.textContent;

  return textcontent.includes(href);
}

/**
 * Returns the true origin of the current page in the browser.
 * If the page is running in a iframe with srcdoc, the ancestor origin is returned.
 * @returns {String} The true origin
 */
export function getOrigin() {
  return window.location.href === 'about:srcdoc' ? window.parent.location.origin : window.location.origin;
}

/**
 * Checks if an element has a block-level wrapper element inside of it (usually a <p> tag).
 * @param {Element} el the element to check
 * @returns {boolean} true or false
 */
export function hasWrapper(el) {
  return !!el.firstElementChild && window.getComputedStyle(el.firstElementChild).display === 'block';
}

/**
 * Returns a query index row's tags as an array. Indexes built from a spreadsheet store them
 * as a JSON string ('["a","b"]'); Source Bus indexes store a real array.
 * @param {Object} item a query index row
 * @returns {string[]} the tags
 */
export function indexTags(item) {
  const { tags } = item;
  if (Array.isArray(tags)) return tags;
  if (!tags) return [];
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Sort comparator for query index rows, newest `date` first. Handles dates stored as
 * epoch-second strings (spreadsheet indexes) or numbers (Source Bus indexes); rows with
 * no date sort last. Index order is publish order, so callers must sort.
 * @param {Object} a a query index row
 * @param {Object} b a query index row
 * @returns {number} the comparison result
 */
export function byDateDesc(a, b) {
  const da = Number(a.date) || 0;
  const db = Number(b.date) || 0;
  return db - da;
}

/**
 * Captions, in default content: an image alone in its paragraph, followed by a paragraph that
 * is entirely italic, becomes a figure with that paragraph as its caption.
 * @param {Element} main the main element
 */
export function decorateCaptions(main) {
  main.querySelectorAll('.default-content-wrapper > p > picture:only-child').forEach((picture) => {
    const paragraph = picture.parentElement;
    if (paragraph.textContent.trim()) return;
    const next = paragraph.nextElementSibling;
    const em = next?.tagName === 'P' && next.children.length === 1 ? next.firstElementChild : null;
    if (em?.tagName !== 'EM' || em.textContent.trim() !== next.textContent.trim()) return;

    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.append(...em.childNodes);
    figure.append(picture, caption);
    paragraph.replaceWith(figure);
    next.remove();
  });
}

/**
 * Pages built for the redesign are previewed under /drafts/redesign/ until launch. A link the
 * code builds to a site page keeps a visitor inside that draft tree, so the drafts can be
 * clicked through; everywhere else it's the path itself.
 * @param {string} path a site path, such as /tags
 * @param {string} [current] the current page's path
 * @returns {string} the path to link to
 */
export function sitePath(path, current = window.location.pathname) {
  const DRAFTS = '/drafts/redesign';
  return current.startsWith(`${DRAFTS}/`) ? `${DRAFTS}${path}` : path;
}

/**
 * @param {string} tag a tag, as authored
 * @returns {string} the link to its tag page
 */
export function tagHref(tag) {
  return sitePath(`/tags#${encodeURIComponent(tag)}`);
}

/**
 * @param {Date} date a date
 * @returns {string} the date written out, as everywhere on the site (June 12, 2020)
 */
export function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * @param {Object} row a query index row
 * @returns {Date|null} the post's date (stored as epoch seconds), or null without one
 */
export function rowDate(row) {
  const seconds = Number(row.date);
  return seconds > 0 ? new Date(seconds * 1000) : null;
}

/**
 * @param {Object[]} rows query index rows
 * @returns {Object[]} the posts among them, newest first
 */
export function postsOf(rows) {
  return rows
    .filter((row) => row.template?.toLowerCase() === 'post' && rowDate(row))
    .sort(byDateDesc);
}

/**
 * Posts related to one post: those sharing the most tags with it, newest first among ties.
 * Posts sharing no tag are never related.
 * @param {Object[]} rows query index rows
 * @param {string} path the post's path
 * @param {string[]} tags the post's tags
 * @param {number} [max] how many to return
 * @returns {Object[]} the related posts
 */
export function relatedPosts(rows, path, tags, max = 3) {
  const own = new Set(tags.map((tag) => tag.toLowerCase()));
  return postsOf(rows)
    .filter((row) => row.path !== path)
    .map((row) => ({
      row,
      shared: indexTags(row).filter((tag) => own.has(tag.toLowerCase())).length,
    }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared || byDateDesc(a.row, b.row))
    .slice(0, max)
    .map(({ row }) => row);
}
