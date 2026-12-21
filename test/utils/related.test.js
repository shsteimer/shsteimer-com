import { describe, it, expect } from 'vitest';
import { relatedPosts, sitePath, postsOf } from '../../scripts/utils.js';

const post = (path, date, tags) => ({
  path,
  date,
  tags,
  template: 'post',
  title: path,
});

const rows = [
  { path: '/blog/', template: 'blog', tags: ['java'] },
  post('/a', 100, ['java', 'kotlin']),
  post('/b', 300, ['java']),
  post('/c', 200, ['java', 'Kotlin', 'code']),
  post('/d', 400, ['design']),
  post('/e', 500, ['java']),
  post('/undated', '', ['java', 'kotlin']),
];

describe('postsOf', () => {
  it('keeps dated posts, newest first', () => {
    expect(postsOf(rows).map((r) => r.path)).toEqual(['/e', '/d', '/b', '/c', '/a']);
  });
});

describe('relatedPosts', () => {
  it('ranks by shared tags (case-insensitive), then newest, and leaves out the post itself', () => {
    expect(relatedPosts(rows, '/a', ['java', 'kotlin']).map((r) => r.path)).toEqual(['/c', '/e', '/b']);
  });

  it('returns nothing when no post shares a tag', () => {
    expect(relatedPosts(rows, '/d', ['design'])).toEqual([]);
    expect(relatedPosts(rows, '/x', [])).toEqual([]);
  });
});

describe('sitePath', () => {
  it('keeps drafts under /drafts/redesign/ linking to drafts', () => {
    expect(sitePath('/tags', '/drafts/redesign/blog/posts/x')).toBe('/drafts/redesign/tags');
    expect(sitePath('/tags', '/blog/posts/x')).toBe('/tags');
    expect(sitePath('/tags', '/drafts/style-guide')).toBe('/tags');
  });
});
