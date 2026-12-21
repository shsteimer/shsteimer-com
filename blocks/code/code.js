import { loadCSS } from '../../scripts/aem.js';
import { renderBlock } from '../../scripts/faintly.js';

// variants that aren't languages, and variant names that highlight.js knows by another name
const NOT_LANGUAGES = ['wide', 'gist'];
const ALIASES = { plain: 'plaintext' };

// a block without a language is guessed among these only: the languages the posts use. Guessing
// tries every candidate, so a short list is faster and guesses wrong less often.
const GUESS_AMONG = ['java', 'kotlin', 'javascript', 'xml', 'json', 'css', 'bash', 'properties', 'yaml'];

const pageLoaded = new Promise((resolve) => {
  if (document.readyState === 'complete') resolve();
  else window.addEventListener('load', resolve, { once: true });
});

/**
 * Highlight once the page has loaded, so highlighting never competes with the first render.
 * The language comes from the block's variant (code kotlin); without one, highlight.js guesses
 * among GUESS_AMONG.
 * @param {Element} block the block
 * @param {Element} code the code element
 */
async function highlight(block, code) {
  await pageLoaded;
  const [{ default: hljs }] = await Promise.all([
    import(`${window.hlx.codeBasePath}/vendor/highlight/highlight.js`),
    loadCSS(`${window.hlx.codeBasePath}/styles/syntax.css`),
  ]);
  hljs.configure({ languages: GUESS_AMONG });
  // one task per block, so highlighting never blocks the main thread for long
  await new Promise((resolve) => { setTimeout(resolve, 0); });
  const variant = [...block.classList]
    .find((name) => !['code', 'block', ...NOT_LANGUAGES].includes(name));
  const language = ALIASES[variant] ?? variant;
  if (language && hljs.getLanguage(language)) code.classList.add(`language-${language}`);
  hljs.highlightElement(code);
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default async function decorate(block) {
  await renderBlock(block);

  block.querySelector('.copy-code').addEventListener('click', () => {
    // the code only: the block's own text now includes the button label
    navigator.clipboard.writeText(block.querySelector('pre').textContent);
  });

  const code = block.querySelector('pre code');
  if (code && !block.classList.contains('gist')) highlight(block, code);
}
