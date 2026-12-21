/*
 * Records (style guide: Records): dated entries such as jobs and talks. Each authored row is a
 * date or period, then the entry: its first paragraph is the title, the rest are details.
 * Authors may leave the date cell empty, or leave it out.
 */

/**
 * @param {Element} cell the entry cell
 * @returns {Element[]} its content as elements (a lone line of text becomes a paragraph)
 */
function entryContent(cell) {
  if (cell.children.length) return [...cell.children];
  const p = document.createElement('p');
  p.append(...cell.childNodes);
  return [p];
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default function decorate(block) {
  const list = document.createElement('ol');
  list.className = 'records-list';

  [...block.children].forEach((row) => {
    const cells = [...row.children];
    const entryCell = cells.at(-1);
    if (!entryCell || !entryCell.textContent.trim()) return;
    const whenCell = cells.length > 1 ? cells[0] : null;

    const li = document.createElement('li');
    const when = document.createElement('p');
    when.className = 'records-when';
    when.textContent = whenCell?.textContent.trim() ?? '';

    const entry = document.createElement('div');
    entry.className = 'records-entry';
    const content = entryContent(entryCell);
    content[0].classList.add('records-title');
    entry.append(...content);

    li.append(when, entry);
    list.append(li);
  });

  block.replaceChildren(list);
}
