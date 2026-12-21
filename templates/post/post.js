import { label } from '../../scripts/placeholders.js';
import { decorateSections, getMetadata } from '../../scripts/aem.js';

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
 * The details line under the title: date and reading time (tags join it in step 4).
 * @param {Document} doc the document
 * @param {Element} article the post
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
    time.textContent = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(date);
    items.push(time);
  }

  const reading = doc.createElement('span');
  reading.textContent = `${readingMinutes(article.textContent)} ${minRead}`;
  items.push(reading);

  items.forEach((item, i) => {
    if (i > 0) {
      const separator = doc.createElement('span');
      separator.setAttribute('aria-hidden', 'true');
      separator.className = 'post-details-separator';
      // real spaces, not margins, so copied text and reader views read 'June 12, 2020 · 5'
      separator.textContent = ' · ';
      details.append(separator);
    }
    details.append(item);
  });
  return details;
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

  // authors can omit the heading: then there is no header to attach details to
  const h1 = article.querySelector('h1');
  if (h1) h1.after(buildDetails(doc, article, await label('min-read', '[label: min read]')));

  decorateSections(article);
}
