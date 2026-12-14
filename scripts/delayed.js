// eslint-disable-next-line import/no-cycle
import { loadCSS } from './aem.js';

const highlightCode = async () => {
  const codeEls = [...document.querySelectorAll('code')].filter((code) => {
    const codeBlock = code.closest('.code');
    if (codeBlock && codeBlock.classList.contains('gist')) {
      return false;
    }

    return true;
  });
  if (codeEls.length > 0) {
    const [{ default: hljs }] = await Promise.all([
      import(`${window.hlx.codeBasePath}/vendor/highlight/highlight.js`),
      loadCSS(`${window.hlx.codeBasePath}/vendor/highlight/github-dark.min.css`),
    ]);
    codeEls.forEach((codeEl) => {
      hljs.highlightElement(codeEl);
    });
  }
};

const runDelayed = async () => {
  await highlightCode();
};

// add more delayed functionality here
runDelayed();
