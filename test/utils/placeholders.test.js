import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

const sheet = (data, status = 200) => new Response(JSON.stringify({ data }), { status });

// the sheet is fetched once per page, so each test loads a fresh module
async function load(response) {
  vi.resetModules();
  const fetch = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetch);
  return { ...(await import('../../scripts/placeholders.js')), fetch };
}

describe('label', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('reads the text for a key from /placeholders.json, once per page', async () => {
    const { label, fetch } = await load(sheet([{ Key: ' min-read ', Text: ' words ' }]));
    expect(await label('min-read', 'fallback')).toBe('words');
    expect(await label('other', 'fallback')).toBe('fallback');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/placeholders.json');
  });

  it('falls back when the key has no text', async () => {
    const { label } = await load(sheet([{ Key: 'copy-code', Text: '' }]));
    expect(await label('copy-code', 'Copy')).toBe('Copy');
  });

  it('falls back when there is no sheet, or it cannot be read', async () => {
    expect(await (await load(new Response('', { status: 404 }))).label('a', 'x')).toBe('x');
    expect(await (await load(new Response('not json'))).label('a', 'y')).toBe('y');
  });
});
