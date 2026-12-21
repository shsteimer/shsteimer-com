import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { getOrigin } from '../../scripts/utils.js';
import { renderBlock } from '../../scripts/faintly.js';
import { label } from '../../scripts/placeholders.js';

const THEME_KEY = 'theme';

// icons drawn for the site: 24px grid, stroked in currentColor (style guide: Icons)
const ICONS = {
  search: [['circle', { cx: 10.5, cy: 10.5, r: 6.5 }], ['path', { d: 'M15.5 15.5 20 20' }]],
  moon: [['path', { d: 'M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z' }]],
  sun: [['circle', { cx: 12, cy: 12, r: 4 }], ['path', { d: 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4' }]],
};

/**
 * @param {string} name an ICONS key
 * @returns {SVGElement} the icon, hidden from assistive tech (its button carries the name)
 */
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  Object.entries({
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.75,
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
    class: `icon-${name}`,
  }).forEach(([key, value]) => svg.setAttribute(key, value));
  ICONS[name].forEach(([tag, attrs]) => {
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    svg.append(el);
  });
  return svg;
}

/**
 * Dark mode is opt-in: a toggle, remembered in localStorage. head.html applies a saved choice
 * before the first paint, so this only keeps the button in step and saves changes.
 * @param {Element} button the toggle
 */
function setupThemeToggle(button) {
  const root = document.documentElement;
  button.append(icon('moon'), icon('sun'));
  const sync = () => button.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  sync();
  button.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    try {
      if (dark) localStorage.setItem(THEME_KEY, 'dark');
      else localStorage.removeItem(THEME_KEY);
    } catch (e) {
      // no storage: the choice lasts for this page view
    }
    sync();
  });
}

let tId;
function debounce(method, delay) {
  clearTimeout(tId);
  tId = setTimeout(() => {
    method();
  }, delay);
}

/**
 * The search field opens under the header from its icon button. It filters the posts list on
 * pages that have one (the posts block adds .with-search to the header).
 * @param {Element} block the header block
 */
function setupSearch(block) {
  const toggle = block.querySelector('.nav-search-toggle');
  const form = block.querySelector('.search-form');
  if (!toggle || !form) return;
  toggle.append(icon('search'));
  const input = form.querySelector('input');

  toggle.addEventListener('click', () => {
    const open = form.hidden;
    form.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      form.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  input.addEventListener('input', () => {
    debounce(() => window.postMessage({ executeSearch: true, q: input.value }, getOrigin()), 300);
  });
}

/**
 * Marks the link to the current page, or to the section it's in.
 * @param {Element} block the header block
 */
function markCurrent(block) {
  const here = window.location.pathname;
  block.querySelectorAll('.nav-list a').forEach((link) => {
    const path = new URL(link.href, window.location.href).pathname.replace(/\/$/, '');
    if (path && (here === path || here.startsWith(`${path}/`))) link.setAttribute('aria-current', 'page');
  });
}

/**
 * decorates the header: wordmark, links, then search and the theme toggle
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location.href).pathname : '/fragments/nav';
  const fragment = await loadFragment(navPath);

  const brand = fragment.firstElementChild;
  const items = [...(brand.nextElementSibling?.querySelectorAll('li') ?? [])];
  const isSearch = (li) => !!li.querySelector('.icon-search');

  await renderBlock(block, {
    labels: {
      search: await label('search', 'Search'),
      darkMode: await label('dark-mode', '[label: dark mode]'),
    },
    brandLinks: () => brand.querySelectorAll('a'),
    navItems: () => items.filter((li) => !isSearch(li)),
    hasSearch: () => items.some(isSearch),
  });

  setupThemeToggle(block.querySelector('.theme-toggle'));
  setupSearch(block);
  markCurrent(block);
}
