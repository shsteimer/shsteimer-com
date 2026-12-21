import { renderBlock, renderElement } from '../../scripts/faintly.js';
import { label } from '../../scripts/placeholders.js';

/**
 * Where the popover goes: under the marker's line, start-aligned to the marker but kept inside
 * the viewport's gutters. Below 600px it spans the column.
 * @param {Element} popover the popover
 * @param {Element} marker the footnote marker
 */
function positionPopover(popover, marker) {
  // the page gutter, resolved to px: the section frame's own padding (reading --gutter gives
  // back the unresolved clamp(), not a length)
  const frame = marker.closest('.section') ?? document.body;
  const gutter = parseFloat(getComputedStyle(frame).paddingInlineStart) || 20;
  const rect = marker.getBoundingClientRect();
  const lineBottom = marker.parentElement.getBoundingClientRect().bottom > rect.bottom
    ? rect.bottom + rect.height * 0.5
    : rect.bottom;
  const maxLeft = document.documentElement.clientWidth - popover.offsetWidth - gutter;
  popover.style.top = `${Math.round(lineBottom + 6)}px`;
  popover.style.left = `${Math.round(Math.max(gutter, Math.min(rect.left - 12, maxLeft)))}px`;
}

/**
 * Open each note in place, as a popover under its marker. Without popover support the markers
 * stay plain links that jump to the notes list, and each note links back.
 * @param {Element[]} markers the footnote marker links
 */
function enhanceWithPopovers(markers) {
  if (!('popover' in HTMLElement.prototype)) return;

  const popover = document.createElement('div');
  popover.id = 'footnote-popover';
  popover.className = 'footnote-popover';
  popover.setAttribute('popover', 'auto');
  popover.setAttribute('role', 'note');
  document.body.append(popover);

  let current = null;
  let wasOpen = false;
  const close = () => popover.hidePopover();

  popover.addEventListener('toggle', (e) => {
    if (e.newState === 'closed') {
      current?.setAttribute('aria-expanded', 'false');
      window.removeEventListener('scroll', close);
      window.removeEventListener('resize', close);
    }
  });

  markers.forEach((marker) => {
    const note = document.getElementById(marker.hash.slice(1));
    if (!note) return;
    marker.setAttribute('aria-controls', popover.id);
    marker.setAttribute('aria-expanded', 'false');

    // a press on the open marker light-dismisses the popover before the click arrives
    marker.addEventListener('pointerdown', () => {
      wasOpen = current === marker && popover.matches(':popover-open');
    });

    marker.addEventListener('click', (e) => {
      e.preventDefault();
      if (wasOpen || (current === marker && popover.matches(':popover-open'))) {
        wasOpen = false;
        close();
        return;
      }
      const content = note.cloneNode(true);
      content.querySelectorAll('.footnote-back-link').forEach((link) => link.remove());
      popover.replaceChildren(...content.childNodes);

      current = marker;
      popover.showPopover();
      marker.setAttribute('aria-expanded', 'true');
      positionPopover(popover, marker);
      window.addEventListener('scroll', close, { passive: true, once: true });
      window.addEventListener('resize', close, { once: true });
    });
  });
}

/**
 * decorate the block
 * @param {Element} block the block
 */
export default async function decorate(block) {
  const context = {
    footnotes: block.querySelectorAll(':scope > div > div'),
    backLabel: await label('back-to-content', 'Back to Content'),
  };

  await renderBlock(block, context);

  block.querySelectorAll('.footnote-back-link').forEach((link) => {
    if (link.previousElementSibling && link.previousElementSibling.tagName === 'P') {
      link.previousElementSibling.append(link);
    }
  });

  await Promise.all([...document.querySelectorAll('.icon-footnote')].map((icon, i) => renderElement(icon, {
    template: {
      name: 'footnote-link',
      path: context.template.path,
    },
    itemNumber: i + 1,
  })));

  enhanceWithPopovers([...document.querySelectorAll('a.footnote-link')]);
}
