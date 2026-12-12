// Block letters made of rectangles, for the words on the vehicles (POLIS, RÄDDNINGSTJÄNST, 112):
// the shared vehicle material has no texture of words, so they are geometry, a few quads a letter.
import type { V3 } from '@elmhood/town-kit';
import type { Surface, VehicleBuilder } from '../../../apps/client/src/vehicles/builder.ts';

type Rect = [x0: number, y0: number, x1: number, y1: number];

/** Each letter on a grid 4 wide and 6 high (units); the advance is its width + 1. */
const FONT: Record<string, { w: number; r: Rect[] }> = {
    A: { w: 4, r: [[0, 0, 1, 5], [3, 0, 4, 5], [0.6, 5, 3.4, 6], [1, 2.5, 3, 3.5]] },
    Ä: { w: 4, r: [[0, 0, 1, 4.6], [3, 0, 4, 4.6], [0.6, 4.6, 3.4, 5.4], [1, 2.2, 3, 3.1], [0.4, 6.1, 1.4, 7], [2.6, 6.1, 3.6, 7]] },
    D: { w: 4, r: [[0, 0, 1, 6], [1, 0, 3, 1], [1, 5, 3, 6], [3, 0.6, 4, 5.4]] },
    E: { w: 4, r: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 2.5, 3.2, 3.5], [1, 0, 4, 1]] },
    G: { w: 4, r: [[0, 0.6, 1, 5.4], [0.6, 5, 4, 6], [0.6, 0, 3.4, 1], [3, 0.6, 4, 3], [2, 2.4, 4, 3.4]] },
    I: { w: 1, r: [[0, 0, 1, 6]] },
    J: { w: 4, r: [[3, 0.6, 4, 6], [0.6, 0, 3.4, 1], [0, 0.6, 1, 2]] },
    L: { w: 4, r: [[0, 0, 1, 6], [1, 0, 4, 1]] },
    N: { w: 4, r: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 3.6, 1.9, 5.2], [1.8, 2.2, 2.6, 3.8], [2.5, 0.8, 3, 2.4]] },
    O: { w: 4, r: [[0, 0.6, 1, 5.4], [3, 0.6, 4, 5.4], [0.6, 0, 3.4, 1], [0.6, 5, 3.4, 6]] },
    P: { w: 4, r: [[0, 0, 1, 6], [1, 5, 3.4, 6], [3, 3.2, 4, 5.4], [1, 2.6, 3.4, 3.6]] },
    R: { w: 4, r: [[0, 0, 1, 6], [1, 5, 3.4, 6], [3, 3.2, 4, 5.4], [1, 2.6, 3.4, 3.6], [2, 1.4, 3, 2.8], [2.9, 0, 4, 1.5]] },
    S: { w: 4, r: [[0.6, 5, 4, 6], [0, 3, 1, 5.4], [0.6, 2.5, 3.4, 3.5], [3, 0.6, 4, 3], [0, 0, 3.4, 1]] },
    T: { w: 4, r: [[0, 5, 4, 6], [1.5, 0, 2.5, 5]] },
    1: { w: 3, r: [[1.5, 0, 2.5, 6], [0.4, 4.4, 1.5, 5.4], [0.5, 0, 3, 0.8]] },
    2: { w: 4, r: [[0, 5, 3.4, 6], [3, 3, 4, 5.4], [0.6, 2.5, 3.4, 3.5], [0, 0.6, 1, 3], [0, 0, 4, 1]] },
    ' ': { w: 2, r: [] },
};

/** The width of a word `h` high (m). */
export function wordWidth(text: string, h: number) {
    const u = h / 6;
    return [...text].reduce((t, c, i) => t + ((FONT[c]?.w ?? 4) + (i ? 1 : 0)) * u, 0);
}

/**
 * A word `h` high, standing on `origin` (its bottom left as you read it) and running along `along`
 * (a unit vector), with `up` its up and `out` the way it faces.
 */
export function word(b: VehicleBuilder, s: Surface, text: string, origin: V3, along: V3, up: V3, out: V3, h: number) {
    const u = h / 6;
    let x = 0;
    for (const c of text) {
        const g = FONT[c] ?? FONT[' ']!;
        for (const [x0, y0, x1, y1] of g.r) {
            const P = (a: number, y: number): V3 => [
                origin[0] + along[0] * (x + a) * u + up[0] * y * u,
                origin[1] + along[1] * (x + a) * u + up[1] * y * u,
                origin[2] + along[2] * (x + a) * u + up[2] * y * u,
            ];
            b.quad(P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1), s, out);
        }
        x += g.w + 1;
    }
}

/** A word on a vehicle's side (x = side · `x`), centred at z = `zc`, its foot at y, read from outside. */
export function sideWord(b: VehicleBuilder, s: Surface, text: string, side: 1 | -1, x: number, zc: number, y: number, h: number) {
    const w = wordWidth(text, h);
    // seen from the right (+x) the text runs to -z; from the left to +z
    const along: V3 = [0, 0, -side];
    word(b, s, text, [side * x, y, zc + (side * w) / 2], along, [0, 1, 0], [side, 0, 0], h);
}

/** A word across the front (out -z) or the back (out +z) at z, centred on x = 0. */
export function endWord(b: VehicleBuilder, s: Surface, text: string, back: boolean, z: number, y: number, h: number) {
    const w = wordWidth(text, h), dir = back ? 1 : -1;
    // seen from in front (looking +z), the reader's right is -x; from behind, +x
    const along: V3 = [back ? 1 : -1, 0, 0];
    word(b, s, text, [back ? -w / 2 : w / 2, y, z], along, [0, 1, 0], [0, 0, dir], h);
}
