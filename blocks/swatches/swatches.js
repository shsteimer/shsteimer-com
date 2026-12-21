/**
 * Color swatches for the style guide. Each row: a custom property name (e.g. --color-accent),
 * then what it's for. The chip and the value shown are read live from the page, so they follow
 * the current theme.
 * @param {Element} block the block
 */
export default async function decorate(block) {
  const list = document.createElement('ul');
  const rootStyle = getComputedStyle(document.documentElement);

  [...block.children].forEach((row) => {
    const [nameCell, ruleCell] = row.children;
    const name = nameCell?.textContent.trim();
    if (!name?.startsWith('--')) return;

    const item = document.createElement('li');
    const chip = document.createElement('span');
    chip.className = 'swatches-chip';
    chip.style.backgroundColor = `var(${name})`;

    const label = document.createElement('code');
    label.textContent = name;
    const value = document.createElement('span');
    value.className = 'swatches-value';
    value.textContent = rootStyle.getPropertyValue(name).trim();

    const rule = document.createElement('div');
    rule.className = 'swatches-rule';
    if (ruleCell) rule.append(...ruleCell.childNodes);

    item.append(chip, label, value, rule);
    list.append(item);
  });

  block.replaceChildren(list);
}
