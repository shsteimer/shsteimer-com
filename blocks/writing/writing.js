import { toClassName } from '../../scripts/aem.js';
import ffetch from '../../scripts/ffetch.js';
import { renderPostList } from '../../scripts/post-list.js';
import {
  indexTags,
  postsOf,
  rowDate,
  tagHref,
} from '../../scripts/utils.js';

/*
 * All writing: every post, newest first, grouped by year (style guide: Post lists). It replaces
 * the old archive, whose category links (/blog/archives#sub-group-controller-categories-aem)
 * redirect here with their hash; those go on to the matching tag page.
 */

const CATEGORY_HASH = '#sub-group-controller-categories-';

/**
 * @param {Object[]} posts posts, newest first
 * @returns {Map<number, Object[]>} the posts by year, newest year first
 */
export function groupByYear(posts) {
  const years = new Map();
  posts.forEach((post) => {
    const year = rowDate(post).getUTCFullYear();
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(post);
  });
  return years;
}

/**
 * @param {string} hash location.hash
 * @param {Object[]} posts the posts
 * @returns {string|undefined} the tag an old category link stands for, if a post has it
 */
export function tagForCategoryHash(hash, posts) {
  if (!hash.startsWith(CATEGORY_HASH)) return undefined;
  const category = hash.slice(CATEGORY_HASH.length);
  return posts.flatMap(indexTags).find((tag) => toClassName(tag) === category);
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default async function decorate(block) {
  const posts = postsOf(await ffetch('/query-index.json').all());

  const tag = tagForCategoryHash(window.location.hash, posts);
  if (tag) {
    window.location.replace(tagHref(tag));
    return;
  }

  const groups = [];
  groupByYear(posts).forEach((yearPosts, year) => {
    const heading = document.createElement('h2');
    heading.textContent = year;
    groups.push(heading, renderPostList(yearPosts, { heading: 'h3', summaries: false }));
  });
  block.replaceChildren(...groups);
}
