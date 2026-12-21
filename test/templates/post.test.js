import { describe, it, expect } from 'vitest';
import { parsePublicationDate, readingMinutes } from '../../templates/post/post.js';

describe('parsePublicationDate', () => {
  it('reads MM/DD/YYYY as a UTC date', () => {
    expect(parsePublicationDate('06/12/2020').toISOString()).toBe('2020-06-12T00:00:00.000Z');
    expect(parsePublicationDate(' 3/3/2014 ').toISOString()).toBe('2014-03-03T00:00:00.000Z');
  });

  it('returns null for a missing or invalid date', () => {
    expect(parsePublicationDate('')).toBeNull();
    expect(parsePublicationDate(undefined)).toBeNull();
    expect(parsePublicationDate('2020-06-12')).toBeNull();
    expect(parsePublicationDate('02/31/2020')).toBeNull();
  });
});

describe('readingMinutes', () => {
  it('rounds to whole minutes at 230 words a minute', () => {
    expect(readingMinutes('word '.repeat(460))).toBe(2);
    expect(readingMinutes('word '.repeat(1000))).toBe(4);
  });

  it('is at least one minute', () => {
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes('a few words')).toBe(1);
  });
});
