import { decorateSections, getMetadata } from '../../scripts/aem.js';
import ffetch from '../../scripts/ffetch.js';
import { label } from '../../scripts/placeholders.js';
import { renderPostList, tagLinks } from '../../scripts/post-list.js';
import { formatDate, relatedPosts, sitePath } from '../../scripts/utils.js';

const WORDS_PER_MINUTE = 230;

/**
 * Publication dates are authored as MM/DD/YYYY. Parsed as UTC so the day can't shift with the
 * visitor's time zone.
 * @param {string} value the authored date
 * @returns {Date|null} the date, or null when missing or not a date
 */
export function parsePublicationDate(value) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value?.trim() ?? '');
  if (!match) return null;
  const [, month, day, year] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date : null;
}

/**
 * @param {string} text the post's text
 * @returns {number} whole minutes to read it, at least 1
 */
export function readingMinutes(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/**
 * @param {Document} doc the document
 * @returns {Element} a separator for a details line, hidden from screen readers
 */
function separator(doc) {
  const span = doc.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.className = 'post-details-separator';
  // real spaces, not margins, so copied text and reader views read 'June 12, 2020 · 5'
  span.textContent = ' · ';
  return span;
}

/**
 * @returns {string[]} the post's tags, as authored
 */
function postTags() {
  return getMetadata('article:tag').split(',').map((tag) => tag.trim()).filter(Boolean);
}

/**
 * The details line under the title (style guide: Post header): date, reading time, tags.
 * @param {Document} doc the document
 * @param {Element} article the post
 * @param {string} minRead the reading time label
 * @returns {Element} the details line
 */
function buildDetails(doc, article, minRead) {
  const details = doc.createElement('p');
  details.className = 'post-details';
  const items = [];

  const date = parsePublicationDate(getMetadata('publication-date'));
  if (date) {
    const time = doc.createElement('time');
    time.dateTime = date.toISOString().slice(0, 10);
    time.textContent = formatDate(date);
    items.push(time);
  }

  const reading = doc.createElement('span');
  reading.textContent = `${readingMinutes(article.textContent)} ${minRead}`;
  items.push(reading);

  const tags = postTags();
  if (tags.length) items.push(tagLinks(doc, tags));

  items.forEach((item, i) => {
    if (i > 0) details.append(separator(doc));
    details.append(item);
  });
  return details;
}

/**
 * The end of the post (style guide: End of post): tags, the author line, related posts. Related
 * posts need the query index, so they're added when it arrives, below everything else; the
 * section is left out when no post shares a tag.
 * @param {Document} doc the document
 * @param {Element} section the empty last section
 */
async function buildPostEnd(doc, section) {
  const wrapper = doc.createElement('div');
  const tags = postTags();
  const [tagged, authorLine, relatedHeading] = await Promise.all([
    label('tagged', '[label: tagged]'),
    label('author-line', '[label: author line, links to About]'),
    label('related-posts', '[label: related posts]'),
  ]);

  if (tags.length) {
    const p = doc.createElement('p');
    p.className = 'post-end-tags';
    p.append(`${tagged} `, tagLinks(doc, tags));
    wrapper.append(p);
  }

  const author = doc.createElement('p');
  author.className = 'post-end-author';
  const about = doc.createElement('a');
  about.href = sitePath('/blog/about');
  about.textContent = authorLine;
  author.append(about);
  wrapper.append(author);
  section.append(wrapper);

  if (!tags.length) return;
  const rows = await ffetch('/query-index.json').all();
  const related = relatedPosts(rows, window.location.pathname, tags);
  if (!related.length) return;
  const heading = doc.createElement('h2');
  heading.textContent = relatedHeading;
  wrapper.append(heading, renderPostList(related, { heading: 'h3', summaries: false, doc }));
}

/**
 * decorate the template
 * @param {Document} doc the document
 */
export default async function decorateTemplate(doc) {
  const main = doc.querySelector('main');
  const article = doc.createElement('article');
  article.className = 'section-container';
  main.querySelectorAll(':scope > div').forEach((section) => article.append(section));
  main.prepend(article);

  // authors can omit the heading: then there is no header to attach the intro and details to
  const h1 = article.querySelector('h1');
  if (h1) {
    h1.after(buildDetails(doc, article, await label('min-read', '[label: min read]')));
    const intro = getMetadata('intro');
    if (intro) {
      const lead = doc.createElement('p');
      lead.className = 'lead post-intro';
      lead.textContent = intro;
      h1.after(lead);
    }
  }

  // a section like the others, so it stays hidden until the sections above it have loaded
  const end = doc.createElement('div');
  article.append(end);
  decorateSections(article);
  end.classList.add('post-end');
  buildPostEnd(doc, end);
}
