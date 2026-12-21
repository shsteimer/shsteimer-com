import {
  describe,
  it,
  expect,
  beforeEach,
} from 'vitest';
import { decorateCaptions } from '../../scripts/utils.js';

const image = '<picture><img src="a.png" alt=""></picture>';

describe('decorateCaptions', () => {
  let main;
  beforeEach(() => {
    main = document.createElement('main');
  });

  const render = (html) => {
    main.innerHTML = `<div class="section"><div class="default-content-wrapper">${html}</div></div>`;
    decorateCaptions(main);
    return main.querySelector('.default-content-wrapper');
  };

  it('turns an image and a fully italic paragraph into a figure with a caption', () => {
    const wrapper = render(`<p>${image}</p><p><em>A caption with <a href="/x">a link</a></em></p><p>Body</p>`);
    const figure = wrapper.querySelector('figure');
    expect(figure.querySelector('picture')).not.toBeNull();
    expect(figure.querySelector('figcaption').innerHTML).toBe('A caption with <a href="/x">a link</a>');
    expect(wrapper.children.length).toBe(2);
    expect(wrapper.lastElementChild.textContent).toBe('Body');
  });

  it('leaves an image alone when the next paragraph is only partly italic', () => {
    const wrapper = render(`<p>${image}</p><p><em>Partly</em> italic</p>`);
    expect(wrapper.querySelector('figure')).toBeNull();
    expect(wrapper.children.length).toBe(2);
  });

  it('leaves an image alone when nothing follows it', () => {
    const wrapper = render(`<p>${image}</p>`);
    expect(wrapper.querySelector('figure')).toBeNull();
  });

  it('leaves an image that shares its paragraph with text', () => {
    const wrapper = render(`<p>Text ${image}</p><p><em>Not a caption</em></p>`);
    expect(wrapper.querySelector('figure')).toBeNull();
  });

  it('ignores images inside blocks', () => {
    main.innerHTML = `<div class="section"><div class="cards"><p>${image}</p><p><em>Cell</em></p></div></div>`;
    decorateCaptions(main);
    expect(main.querySelector('figure')).toBeNull();
  });
});
