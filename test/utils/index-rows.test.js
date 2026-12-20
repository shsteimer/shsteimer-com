import { describe, it, expect } from 'vitest';
import { indexTags, byDateDesc } from '../../scripts/utils.js';

describe('indexTags', () => {
  it('returns an array as is (Source Bus index)', () => {
    expect(indexTags({ tags: ['ai', 'code'] })).toEqual(['ai', 'code']);
  });

  it('parses a JSON string (spreadsheet index)', () => {
    expect(indexTags({ tags: '["ai","code"]' })).toEqual(['ai', 'code']);
  });

  it('returns [] for missing, empty or invalid tags', () => {
    expect(indexTags({})).toEqual([]);
    expect(indexTags({ tags: '' })).toEqual([]);
    expect(indexTags({ tags: 'not json' })).toEqual([]);
    expect(indexTags({ tags: '{"a":1}' })).toEqual([]);
  });
});

describe('byDateDesc', () => {
  it('sorts numeric and string dates newest first, undated last', () => {
    const rows = [
      { path: 'old', date: 1390435200 },
      { path: 'none', date: '' },
      { path: 'new', date: '1758153600' },
      { path: 'mid', date: 1591920000 },
    ];
    expect(rows.sort(byDateDesc).map((r) => r.path)).toEqual(['new', 'mid', 'old', 'none']);
  });
});
