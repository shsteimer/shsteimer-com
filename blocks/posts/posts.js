import { label } from '../../scripts/placeholders.js';
import ffetch from '../../scripts/ffetch.js';
import { renderPostList } from '../../scripts/post-list.js';
import { getOrigin, postsOf } from '../../scripts/utils.js';

/*
 * Recent posts, newest first, filtered by the header's search. Variants: compact (no
 * summaries). An authored number in the block sets how many posts show (default 5).
 */

async function fetchPosts(q, limit) {
  const query = q.trim();
  const regex = query ? new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
  const posts = postsOf(await ffetch('/query-index.json').all())
    .filter((row) => !regex || [row.title, row.description, ...[].concat(row.tags ?? [])]
      .some((value) => regex.test(value ?? '')));
  return query ? posts : posts.slice(0, limit);
}

let transitionView = false;
let lastQ;

async function renderResults(block, q, options) {
  if (lastQ === q.trim()) return;
  lastQ = q.trim();

  const render = async () => {
    const posts = await fetchPosts(q, options.limit);
    const list = renderPostList(posts, { summaries: options.summaries, heading: options.heading });
    if (!posts.length) {
      const empty = document.createElement('li');
      empty.textContent = await label('no-results', 'No Results Found');
      list.append(empty);
    }
    block.replaceChildren(list);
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
  const options = {
    limit: Number.parseInt(block.textContent.trim(), 10) || 5,
    summaries: !block.classList.contains('compact'),
    // titles sit one level below the section's own heading, when it has one
    heading: block.closest('.section')?.querySelector('h2') ? 'h3' : 'h2',
  };
  await renderResults(block, '', options);

  // the header's search filters this list, so the header shows its search button
  document.querySelector('header')?.classList.add('with-search');

  window.addEventListener('message', (msg) => {
    if (msg.origin === getOrigin() && msg.data && msg.data.executeSearch) {
      renderResults(block, msg.data.q, options);
    }
  });
}
