import { describe, it, expect } from 'vitest';
import { groupByTag, tagFromHash } from '../../blocks/tags/tags.js';
import { groupByYear, tagForCategoryHash } from '../../blocks/writing/writing.js';

const post = (path, date, tags) => ({
  path,
  date,
  tags,
  template: 'post',
});
const posts = [
  post('/c', Date.UTC(2020, 5, 12) / 1000, ['kotlin', 'java']),
  post('/b', Date.UTC(2018, 11, 14) / 1000, ['AEM', 'java']),
  post('/a', Date.UTC(2018, 0, 1) / 1000, ['design']),
];

describe('tags', () => {
  it('groups posts by tag, tags alphabetical', () => {
    const tags = groupByTag(posts);
    expect([...tags.keys()]).toEqual(['AEM', 'design', 'java', 'kotlin']);
    expect(tags.get('java').map((p) => p.path)).toEqual(['/c', '/b']);
  });

  it('finds the tag a hash names, as authored or by class name', () => {
    const tags = groupByTag(posts);
    expect(tagFromHash(tags, '#kotlin')).toBe('kotlin');
    expect(tagFromHash(tags, '#aem')).toBe('AEM');
    expect(tagFromHash(tags, '#nope')).toBeUndefined();
    expect(tagFromHash(tags, '')).toBeUndefined();
  });
});

describe('writing', () => {
  it('groups posts by year, newest first', () => {
    const years = groupByYear(posts);
    expect([...years.keys()]).toEqual([2020, 2018]);
    expect(years.get(2018).map((p) => p.path)).toEqual(['/b', '/a']);
  });

  it('maps an old category link to a tag a post has', () => {
    expect(tagForCategoryHash('#sub-group-controller-categories-aem', posts)).toBe('AEM');
    expect(tagForCategoryHash('#sub-group-controller-categories-osgi', posts)).toBeUndefined();
    expect(tagForCategoryHash('#java', posts)).toBeUndefined();
  });
});
