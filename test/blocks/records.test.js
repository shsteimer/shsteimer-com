import { describe, it, expect } from 'vitest';
import decorate from '../../blocks/records/records.js';

function block(html) {
  const el = document.createElement('div');
  el.className = 'records';
  el.innerHTML = html;
  decorate(el);
  return el;
}

describe('records', () => {
  it('turns each row into a dated entry: title, then details', () => {
    const el = block(`
      <div><div>2019–2024</div><div><p>Title one</p><p>Details</p></div></div>
      <div><div>2014</div><div>Lone title</div></div>`);
    const items = el.querySelectorAll('.records-list > li');
    expect(items).toHaveLength(2);
    expect(items[0].querySelector('.records-when').textContent).toBe('2019–2024');
    expect(items[0].querySelector('.records-title').textContent).toBe('Title one');
    expect(items[0].querySelectorAll('.records-entry > p')).toHaveLength(2);
    expect(items[1].querySelector('.records-title').tagName).toBe('P');
    expect(items[1].querySelector('.records-title').textContent).toBe('Lone title');
  });

  it('allows a missing date cell and skips empty rows', () => {
    const el = block(`
      <div><div>Undated entry</div></div>
      <div><div>2020</div><div></div></div>`);
    const items = el.querySelectorAll('.records-list > li');
    expect(items).toHaveLength(1);
    expect(items[0].querySelector('.records-when').textContent).toBe('');
  });
});
