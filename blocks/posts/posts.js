import { renderBlock } from '../../scripts/faintly.js';
import { label } from '../../scripts/placeholders.js';
import ffetch from '../../scripts/ffetch.js';
import { getOrigin, byDateDesc } from '../../scripts/utils.js';

async function fetchPosts(q) {
  let limit = -1;
  let regex = new RegExp(q.trim(), 'idg');
  if (!q.trim()) {
    limit = 5;
    regex = undefined;
  }

  const results = await ffetch('/query-index.json')
    .filter((page) => {
      const isPost = page.template && page.template.toLowerCase() === 'post';
      if (!isPost) return false;

      if (!regex) return true;

      return regex.test(page.title)
      || regex.test(page.description)
      || regex.test(page.category);
    }).all();

  // index order is publish order, not date order
  results.sort(byDateDesc);
  return limit > 0 ? results.slice(0, limit) : results;
}

const dateOf = (item) => new Date(Number(item.date) * 1000);

/**
 * @returns {string} the post's date written out, as in the post header (June 12, 2020)
 */
export function formatPostDate({ item }) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dateOf(item));
}

/**
 * @returns {string} the post's date for the time element (2020-06-12)
 */
export function isoDate({ item }) {
  return dateOf(item).toISOString().slice(0, 10);
}

let transitionView = false;
let lastQ;
async function renderResults(block, q = '') {
  if (lastQ === q.trim()) return;
  lastQ = q.trim();

  const render = async () => {
    const posts = await fetchPosts(q);

    await renderBlock(block, {
      query: q,
      posts,
      noPosts: posts.length === 0,
      noResults: await label('no-results', 'No Results Found'),
      formatPostDate,
      isoDate,
    });
  };

  if (document.startViewTransition && transitionView) {
    document.startViewTransition(() => render());
  } else {
    transitionView = true;
    await render();
  }
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default async function decorate(block) {
  await renderResults(block);

  // search interaction
  const header = document.querySelector('header');
  if (header) {
    header.classList.add('with-search');
  }

  window.addEventListener('message', (msg) => {
    if (msg.origin === getOrigin() && msg.data && msg.data.executeSearch) {
      const { q } = msg.data;
      renderResults(block, q);
    }
  });
}
