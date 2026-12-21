import {
  formatDate,
  indexTags,
  rowDate,
  tagHref,
} from './utils.js';

/*
 * A post list (style guide: Post lists): rows, not cards. Used by the posts block, related
 * posts, tag pages and all writing, so every list of posts looks the same. Styles: styles.css.
 */

/**
 * @param {Document} doc the document
 * @param {string[]} tags tags, as authored
 * @returns {Element} the tags as comma-separated links
 */
export function tagLinks(doc, tags) {
  const span = doc.createElement('span');
  span.className = 'tag-links';
  tags.forEach((tag, i) => {
    if (i > 0) span.append(', ');
    const a = doc.createElement('a');
    a.href = tagHref(tag);
    a.textContent = tag;
    span.append(a);
  });
  return span;
}

/**
 * @param {Object} row a query index row
 * @param {Object} options see renderPostList
 * @returns {Element} the row
 */
function postItem(row, { heading, summaries, doc }) {
  const li = doc.createElement('li');

  const title = doc.createElement(heading);
  title.className = 'post-list-title';
  const link = doc.createElement('a');
  link.href = row.path;
  link.textContent = row.title;
  title.append(link);
  li.append(title);

  const meta = doc.createElement('p');
  meta.className = 'post-list-meta';
  const date = rowDate(row);
  if (date) {
    const time = doc.createElement('time');
    time.dateTime = date.toISOString().slice(0, 10);
    time.textContent = formatDate(date);
    meta.append(time);
  }
  const tags = indexTags(row);
  if (tags.length) {
    if (date) {
      const separator = doc.createElement('span');
      separator.setAttribute('aria-hidden', 'true');
      separator.className = 'separator';
      separator.textContent = ' · ';
      meta.append(separator);
    }
    meta.append(tagLinks(doc, tags));
  }
  li.append(meta);

  if (summaries && row.description) {
    const summary = doc.createElement('p');
    summary.className = 'post-list-summary';
    summary.textContent = row.description;
    li.append(summary);
  }
  return li;
}

/**
 * @param {Object[]} rows query index rows, in the order to show them
 * @param {Object} [options]
 * @param {string} [options.heading] the element for each title (h2, h3 or p)
 * @param {boolean} [options.summaries] whether to show each post's summary
 * @param {Document} [options.doc] the document
 * @returns {Element} the list
 */
export function renderPostList(rows, { heading = 'h2', summaries = true, doc = document } = {}) {
  const ul = doc.createElement('ul');
  ul.className = summaries ? 'post-list' : 'post-list compact';
  rows.forEach((row) => ul.append(postItem(row, { heading, summaries, doc })));
  return ul;
}
