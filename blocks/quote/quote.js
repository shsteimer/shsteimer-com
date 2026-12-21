/**
 * The content of a cell as block-level elements: the pipeline unwraps a lone paragraph, so
 * plain text is wrapped back into one.
 * @param {Element} cell a block cell
 * @returns {Element[]} the cell's paragraphs
 */
function paragraphs(cell) {
  if (cell.querySelector(':scope > p')) return [...cell.children];
  const p = document.createElement('p');
  p.append(...cell.childNodes);
  return [p];
}

/**
 * The first row is the quote. An optional second row is the attribution: who said it, or
 * where it's from, often a link.
 * @param {Element} block the block
 */
export default async function decorate(block) {
  const [quoteCell, attributionCell] = [...block.children].map((row) => row.firstElementChild);
  if (!quoteCell) return;

  const blockquote = document.createElement('blockquote');
  blockquote.append(...paragraphs(quoteCell));

  if (!attributionCell?.textContent.trim()) {
    block.replaceChildren(blockquote);
    return;
  }

  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  const [attribution] = paragraphs(attributionCell);
  caption.append(...attribution.childNodes);
  figure.append(blockquote, caption);
  block.replaceChildren(figure);
}
