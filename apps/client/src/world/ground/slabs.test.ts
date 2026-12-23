import { expect, it } from 'vitest';
import { DETAIL_PERIOD, DETAIL_SIZE, SLAB, detailPixels } from './pixels.ts';

it('the paving is as light as before, goes on over its own edge, and its joints are its darkest', () => {
    const S = DETAIL_SIZE, d = detailPixels(), at = (x: number, y: number) => d[(((y + S) % S) * S + ((x + S) % S)) * 4 + 1]! / 255;
    let all = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) all += at(x, y);
    // (a surface's colour is laid on it as if its mean were a half)
    expect(all / S / S).toBeGreaterThan(0.485);
    expect(all / S / S).toBeLessThan(0.515);
    const row = (y: number) => { let s = 0; for (let x = 0; x < S; x++) s += at(x, y); return s / S; }, a = (S * SLAB) / DETAIL_PERIOD;
    // a joint lies on the picture's own edge, half on either side of it, and every slab has one
    for (let k = 0; k < DETAIL_PERIOD / SLAB; k++) expect(row(Math.round(k * a))).toBeLessThan(row(Math.round((k + 0.5) * a)) - 0.12);
    expect(Math.abs(row(-1) - row(0))).toBeLessThan(0.1);
});
