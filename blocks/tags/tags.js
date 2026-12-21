import { toClassName } from '../../scripts/aem.js';
import ffetch from '../../scripts/ffetch.js';
import { label } from '../../scripts/placeholders.js';
import { renderPostList } from '../../scripts/post-list.js';
import { indexTags, postsOf } from '../../scripts/utils.js';

/*
 * The tags page (style guide: Tags). Without a hash it's the tag index: every tag with its post
 * count, alphabetical. With one (/tags#kotlin) it's that tag's page: its posts, newest first.
 * A hash rather than a path per tag, so tag pages need no authored page each and work the same
 * on previews, which don't run the CDN worker.
 */

/**
 * @param {Object[]} posts query index rows of posts
 * @returns {Map<string, Object[]>} each tag, alphabetical, with its posts
 */
export function groupByTag(posts) {
  const tags = new Map();
  posts.forEach((post) => indexTags(post).forEach((tag) => {
    if (!tags.has(tag)) tags.set(tag, []);
    tags.get(tag).push(post);
  }));
  return new Map([...tags].sort(([a], [b]) => a.localeCompare(b)));
}

function tagIndex(tags) {
  const ul = document.createElement('ul');
  ul.className = 'tag-index';
  tags.forEach((posts, tag) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `#${encodeURIComponent(tag)}`;
    a.textContent = tag;
    const count = document.createElement('span');
    count.className = 'tag-count';
    count.textContent = posts.length;
    li.append(a, ' ', count);
    ul.append(li);
  });
  return ul;
}

async function tagPage(tag, posts) {
  const heading = document.createElement('h2');
  heading.textContent = tag;
  const back = document.createElement('p');
  back.className = 'tag-back';
  const link = document.createElement('a');
  link.href = window.location.pathname;
  link.textContent = await label('all-tags', '[label: link to all tags]');
  back.append(link);
  return [heading, renderPostList(posts, { heading: 'h3', summaries: true }), back];
}

/**
 * The tag a hash names, matched as authored or by its class name (so #AEM and #aem both work).
 * @param {Map<string, Object[]>} tags the tags
 * @param {string} hash location.hash
 * @returns {string|undefined} the tag
 */
export function tagFromHash(tags, hash) {
  const wanted = decodeURIComponent(hash.replace(/^#/, ''));
  if (!wanted) return undefined;
  return [...tags.keys()].find((tag) => tag === wanted)
    ?? [...tags.keys()].find((tag) => toClassName(tag) === toClassName(wanted));
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default async function decorate(block) {
  const tags = groupByTag(postsOf(await ffetch('/query-index.json').all()));
  const { title } = document;

  const render = async () => {
    const tag = tagFromHash(tags, window.location.hash);
    if (tag) {
      block.replaceChildren(...await tagPage(tag, tags.get(tag)));
      document.title = `${tag} · ${title}`;
    } else {
      block.replaceChildren(tagIndex(tags));
      document.title = title;
    }
  };

  await render();
  window.addEventListener('hashchange', async () => {
    await render();
    block.querySelector('h2, a')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  });
}
