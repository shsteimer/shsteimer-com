import { describe, it, expect } from 'vitest';
import { renderPostList } from '../../scripts/post-list.js';

const rows = [
  {
    path: '/blog/posts/a',
    title: 'A post',
    description: 'Summary',
    date: 1591920000,
    tags: ['java', 'kotlin'],
  },
  {
    path: '/blog/posts/b',
    title: 'B post',
    description: '',
    date: 1390435200,
    tags: [],
  },
];

describe('renderPostList', () => {
  it('renders a row per post: title link, date, tag links, summary', () => {
    const list = renderPostList(rows);
    const [first, second] = list.querySelectorAll('li');
    expect(first.querySelector('h2 a').getAttribute('href')).toBe('/blog/posts/a');
    expect(first.querySelector('time').dateTime).toBe('2020-06-12');
    expect(first.querySelector('time').textContent).toBe('June 12, 2020');
    expect([...first.querySelectorAll('.tag-links a')].map((a) => a.getAttribute('href')))
      .toEqual(['/tags#java', '/tags#kotlin']);
    expect(first.querySelector('.post-list-meta').textContent).toBe('June 12, 2020 · java, kotlin');
    expect(first.querySelector('.post-list-summary').textContent).toBe('Summary');
    expect(second.querySelector('.post-list-meta').textContent).toBe('January 23, 2014');
    expect(second.querySelector('.post-list-summary')).toBeNull();
  });

  it('can use another heading level and leave out summaries', () => {
    const list = renderPostList(rows, { heading: 'h3', summaries: false });
    expect(list.querySelectorAll('h3')).toHaveLength(2);
    expect(list.querySelector('.post-list-summary')).toBeNull();
  });
});
