// What a road out in the country looks like: how wide it is (the map hardly ever says), the gravel along the asphalt,
// the lines along its edges, the posts with a reflector (a gravel road's wheel tracks: ground/wheelTracks.ts). Only how it is drawn: the files in town/far and the road graph keep the map's. A guess, but for
// what the map says a road is. Pure: it runs in the light worker (roads.ts).
import { WHITE } from '../../crossings/post.ts';
import { Geo, hex } from '../nature/geo.ts';
import type { FarRoad } from './roads.ts';

type RGB = [number, number, number];
/** A hex colour linear, as three makes it. */
export const lin = (c: string) => [1, 3, 5].map((k) => { const v = parseInt(c.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as RGB;

/** A road of two lanes nobody has measured has 6.5 m in the files. The small ones are narrower (m): of gravel two cars
 *  pass slowly, of asphalt with no line in the middle. Wide enough for the cars and buses in their lanes. */
const GUESSED = 6.5, SMALL_GRAVEL = 5, SMALL_PAVED = 6;
const SMALL = new Set(['unclassified', 'residential']);

/** `roads` as wide as they are drawn; `full` is how wide the file has one that is narrower here. */
export function asDrawn(roads: readonly FarRoad[]): FarRoad[] {
    return roads.map((r) => (r.w === GUESSED && SMALL.has(r.k) ? { ...r, w: r.g ? SMALL_GRAVEL : SMALL_PAVED, full: r.w } : r));
}

/** The grass along it that is kept mown (m out from its edge), and how far out from it the first trees stand, in a wood: the larger the road the farther. */
export const vergeOf = (r: FarRoad): { grass: number; trees: number } => (r.k.startsWith('primary') ? { grass: 6.5, trees: 9 } : r.k.startsWith('secondary') ? { grass: 5, trees: 7 } : r.k.startsWith('tertiary') ? { grass: 3.8, trees: 5.2 } : SMALL.has(r.k) ? { grass: 2, trees: 3.4 } : r.k === 'path' ? { grass: 0, trees: 1.1 } : { grass: 0.8, trees: 2.8 });
/** The gravel along the asphalt (m); none along a road of gravel, or a drive. */
export const shoulderOf = (r: FarRoad) => (r.g || r.k === 'service' || r.k === 'track' ? 0 : r.k === 'primary' || r.k === 'secondary' ? 0.5 : SMALL.has(r.k) ? 0.3 : 0.4);
/** The lines along the edges: so far in (m, to its middle), so wide, painted so long and so far apart. */
export const EDGE = { in: 0.3, w: 0.1, dash: 1, gap: 2 };
export const edgeLined = (r: FarRoad) => !r.g && /^(primary|secondary|tertiary)$/.test(r.k);
/** The posts along the largest: so far apart, so far out from the asphalt (m). */
export const POST = { every: 50, out: 0.8 };
export const hasPosts = (r: FarRoad) => !r.g && (r.k === 'primary' || r.k === 'secondary');

/** The snow stakes of the winter (sky/season.ts stakesOut), in the gravel at the asphalt's edge of every paved public road: as the posts, but midway
 *  between them where the road has those. `first`: so far along the road the first stands (m). A guess. */
export const STAKE = { every: 50, first: 25, out: 0.35 };
export const hasStakes = (r: FarRoad) => shoulderOf(r) > 0;

export const SHOULDER = [lin('#8a8472'), lin('#74764f')] as const;

const stakes: Geo[] = [];
/** A snow stake, 1.5 m of orange plastic with a pale band at its top, three-sided, thicker than a real one so that one sees the next ones along the road, a little askew as the plough leaves them: by `v` (0..1) one of a few. */
export function snowStake(v: number): Geo {
    const LEANS = 4, k = Math.min(LEANS - 1, Math.floor(v * LEANS));
    if (stakes[k]) return stakes[k]!;
    const g = new Geo(), R = 0.037, a = k * 2.4, lean = 0.02 + 0.02 * k, at = (y: number): [number, number, number] => [Math.cos(a) * lean * y, y, Math.sin(a) * lean * y];
    g.tube(at(-0.2), at(1.3), R, R, 3, hex('#ff5a0a')); g.tube(at(1.3), at(1.5), R, R, 3, hex('#f4f1e6'));
    return stakes[k] = g;
}

/** A post by a large road, a metre high, with its black band and the reflector in it; +z looks along the road. */
export function edgePost(): Geo {
    const g = new Geo(), B = hex('#1c1d1f'), shown = (_a: unknown, _b: unknown, n: readonly number[]) => n[1]! >= 0;
    g.box([-0.06, -0.2, -0.03], [0.06, 1, 0.03], WHITE, undefined, shown);
    for (const s of [-1, 1]) {
        g.fan(([[-0.061, 0.72], [0.061, 0.72], [0.061, 0.9], [-0.061, 0.9]] as const).map(([x, y]) => [x * s, y, 0.032 * s] as [number, number, number]), [0, 0, s], B);
        g.fan(([[-0.03, 0.75], [0.03, 0.75], [0.03, 0.87], [-0.03, 0.87]] as const).map(([x, y]) => [x * s, y, 0.034 * s] as [number, number, number]), [0, 0, s], hex('#e9e4d2'));
    }
    return g;
}
