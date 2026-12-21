/*
 * What rendering a share card needs, as the Workers runtime loads it: wasm imported as compiled
 * modules (Workers can't compile wasm from bytes at run time) and fonts as binary data. Loaded
 * on the first card request only.
 *
 * Fonts: IBM Plex Sans 400 and 600, Latin, WOFF (satori doesn't read WOFF2), from
 * @fontsource/ibm-plex-sans, under the SIL Open Font License 1.1.
 */
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
// eslint-disable-next-line import/extensions -- a package export, not a file
import satori, { init as initSatori } from 'satori/standalone';
import layoutWasm from 'satori/layout.wasm';
import plex400 from './fonts/plex-sans-400.bin';
import plex600 from './fonts/plex-sans-600.bin';

let ready;

/**
 * @returns {Promise<Object>} { satori, Resvg, fonts }
 */
export default function loadRenderer() {
  ready ??= Promise.all([initSatori(layoutWasm), initWasm(resvgWasm)]).then(() => ({
    satori,
    Resvg,
    fonts: [
      {
        name: 'IBM Plex Sans',
        data: plex400,
        weight: 400,
        style: 'normal',
      },
      {
        name: 'IBM Plex Sans',
        data: plex600,
        weight: 600,
        style: 'normal',
      },
    ],
  }));
  return ready;
}
