import { label } from '../../scripts/placeholders.js';
import { loadCSS } from '../../scripts/aem.js';
import { renderBlock } from '../../scripts/faintly.js';

// variants that aren't languages, and variant names that highlight.js knows by another name
const NOT_LANGUAGES = ['wide', 'gist'];
const ALIASES = { plain: 'plaintext' };

const pageLoaded = new Promise((resolve) => {
  if (document.readyState === 'complete') resolve();
  else window.addEventListener('load', resolve, { once: true });
});

/**
 * @param {Element} block the block
 * @returns {string|undefined} the language its variant names (code kotlin), if any
 */
function languageOf(block) {
  const variant = [...block.classList]
    .find((name) => !['code', 'block', ...NOT_LANGUAGES].includes(name));
  return ALIASES[variant] ?? variant;
}

/**
 * Highlight once the page has loaded, so highlighting never competes with the first render.
 * Only a block that names its language is highlighted: without one it stays plain code, never
 * a guess.
 * @param {Element} code the code element
 * @param {string} language the block's language
 */
async function highlight(code, language) {
  await pageLoaded;
  const [{ default: hljs }] = await Promise.all([
    import(`${window.hlx.codeBasePath}/vendor/highlight/highlight.js`),
    loadCSS(`${window.hlx.codeBasePath}/styles/syntax.css`),
  ]);
  if (!hljs.getLanguage(language)) return;
  // one task per block, so highlighting never blocks the main thread for long
  await new Promise((resolve) => { setTimeout(resolve, 0); });
  code.classList.add(`language-${language}`);
  hljs.highlightElement(code);
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default async function decorate(block) {
  await renderBlock(block, { copyLabel: await label('copy-code', 'Copy') });

  block.querySelector('.copy-code').addEventListener('click', () => {
    // the code only: the block's own text now includes the button label
    navigator.clipboard.writeText(block.querySelector('pre').textContent);
  });

  const code = block.querySelector('pre code');
  const language = languageOf(block);
  if (code && language && !block.classList.contains('gist')) highlight(code, language);
}
