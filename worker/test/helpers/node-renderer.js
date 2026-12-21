// The share card renderer for tests: the same libraries and fonts as share-card-assets.js,
// loaded from disk (Node, unlike Workers, can compile wasm from bytes).
import { readFile } from 'node:fs/promises';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
// eslint-disable-next-line import/extensions -- a package export, not a file
import satori, { init as initSatori } from 'satori/standalone';

const file = (path) => readFile(new URL(path, import.meta.url));
let ready;

export default function loadRenderer() {
  ready ??= (async () => {
    await initSatori(await file('../../node_modules/satori/layout.wasm'));
    await initWasm(await file('../../node_modules/@resvg/resvg-wasm/index_bg.wasm'));
    const [regular, semibold] = await Promise.all([
      file('../../src/fonts/plex-sans-400.bin'),
      file('../../src/fonts/plex-sans-600.bin'),
    ]);
    return {
      satori,
      Resvg,
      fonts: [
        {
          name: 'IBM Plex Sans',
          data: regular,
          weight: 400,
          style: 'normal',
        },
        {
          name: 'IBM Plex Sans',
          data: semibold,
          weight: 600,
          style: 'normal',
        },
      ],
    };
  })();
  return ready;
}
