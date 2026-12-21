import { renderBlock } from '../../scripts/faintly.js';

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
}
