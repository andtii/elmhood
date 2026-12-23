import { Color } from 'three';
import { frameBox } from '../hand.ts';
import { stepRails } from '../house-details.ts';
import { type Yard, spot } from '../yard.ts';

type Foot = readonly [x: number, z: number, y?: number];

const STONE = new Color('#a8a59c');

/** Broad stone steps up a bank, `w` wide, from `lo` to `hi` (world x, z, and how high above the sea: the ground's height if left out); `rail`: the colour of an iron railing along both sides. */
export function stepFlight(b: Yard, lo: Foot, hi: Foot, w: number, rail?: Color) {
    // the flight's own frame: across it, and down it from its top
    const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]), f = spot(b, hi[0], hi[1], Math.atan2(lo[1] - hi[1], lo[0] - hi[0]) - Math.PI / 2);
    const at = (p: Foot) => (p[2] ?? b.y(p[0], p[1])) - f.base, low = at(lo) - at(hi), n = Math.max(1, Math.round(-low / 0.16)), y = (i: number) => at(hi) + (low * i) / n + 0.06;
    for (let i = 0; i < n; i++) for (const m of [b.m, b.solid]) frameBox(m, f, -w / 2, w / 2, (L * i) / n, (L * (i + 1)) / n, y(i + 1) - 0.4, y(i), STONE, { under: false });
    if (rail) stepRails(b.m, b.solid, f, [-1, 1].map((d) => [[d * (w / 2 - 0.08), 0.15, y(0)], [d * (w / 2 - 0.08), L, y(n - 1)]] as const), rail);
}
