// The power lines the map has (town/power.gen.json, tools/pipeline/src/build-power.ts): what stands where along them, how the wires hang between, and how
// far to their sides the wood is kept down. How high and wide the masts are is a guess, the same for all of a kind; that they stand there isn't. Pure, tested.
import file from '../../../../town/power.gen.json' with { type: 'json' };
import type { Clearing } from '../world/nature/clearings.ts';

/** A steel portal, two wooden poles with a beam across, one pole. */
export type Support = 'mast' | 'frame' | 'pole';
type Line = { id: string; three: boolean; at: [x: number, z: number, y: number, Support][] };
export type Vec = [number, number, number];
/** One of them with the way its beam runs (a unit vector across the line). */
export type Stand = { x: number; z: number; y: number; what: Support; ax: number; az: number };
/** The wires from one to the next, as their ends. */
export type Span = { a: Vec; b: Vec; sag: number };
/** A mast or a pole and the wires on to the next. */
export type Piece = Stand & { spans: Span[]; /** it stands there already, on another line */ again?: true };

/** How high the beam is (m), how far apart the wires hang along it, and how far under it. */
export const SIZE: Record<Support, { beam: number; apart: number; under: number }> = {
    mast: { beam: 19, apart: 7.5, under: 1.7 },
    frame: { beam: 14, apart: 4, under: 1.1 },
    pole: { beam: 9.6, apart: 0.85, under: -0.22 },
};
/** How far from the line the wood is kept down (m). */
const OPEN: Record<Support, number> = { mast: 20, frame: 13, pole: 6 };
/** A wire hangs as a parabola: so many metres down for its length squared; never lower over the ground at its ends than this share of how high it hangs. */
const HANG = 1 / 13000, MOST = 0.33;

/** Farther apart than this (m) there are masts between that the map lacks: no wires hang there, and no wood is opened. */
export const GAP = 850;
/** The poles of a large line that are mostly so far apart (m) stand two and two with a beam: one couldn't carry it. A guess: the map has a point. */
const PAIRS = 110;

const LINES = (file as unknown as { lines: Line[] }).lines;

/** The way across the line at its `i`-th: half way between the spans to its sides. */
function across(at: Line['at'], i: number): [number, number] {
    let dx = 0, dz = 0;
    for (const [p, q] of [[at[i - 1], at[i]], [at[i], at[i + 1]]]) if (p && q) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; dx += (q[0] - p[0]) / l; dz += (q[1] - p[1]) / l; }
    const l = Math.hypot(dx, dz);
    return l > 0.05 ? [-dz / l, dx / l] : [1, 0];
}
/** Where the `k`-th wire (-1, 0, 1) is held. */
export function held(s: Stand, k: number): Vec {
    const { beam, apart, under } = SIZE[s.what];
    return [s.x + s.ax * apart * k, s.y + beam - under, s.z + s.az * apart * k];
}

/** The length of the middle one of its spans. */
const usual = (at: Line['at']) => at.slice(1).map((q, i) => Math.hypot(q[0] - at[i]![0], q[1] - at[i]![1])).sort((p, q) => p - q)[(at.length - 1) >> 1] ?? 0;
export function piecesOf(lines: readonly Line[]): Piece[] {
    const there = new Set<string>();
    return lines.flatMap(({ at, three }) => {
        const pairs = three && usual(at) > PAIRS, stands = at.map(([x, z, y, is], i): Stand => { const [ax, az] = across(at, i), what = is === 'pole' && pairs ? 'frame' : is; return { x, z, y, what, ax, az }; });
        return stands.map((s, i): Piece => {
            // (where two lines meet they share a mast)
            const t = stands[i + 1], key = `${s.x},${s.z}`, again: { again?: true } = there.has(key) ? { again: true } : {};
            there.add(key);
            if (!t || Math.hypot(t.x - s.x, t.z - s.z) > GAP) return { ...s, ...again, spans: [] };
            const long = Math.hypot(t.x - s.x, t.z - s.z), sag = Math.min(long * long * HANG, MOST * Math.min(SIZE[s.what].beam, SIZE[t.what].beam));
            return { ...s, ...again, spans: [-1, 0, 1].map((k) => ({ a: held(s, k), b: held(t, k), sag })) };
        });
    });
}
export const PIECES = piecesOf(LINES);

/** `f` of the way along a wire. */
export const along = ({ a, b, sag }: Span, f: number): Vec => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 4 * sag * f * (1 - f), a[2] + (b[2] - a[2]) * f];

/** Where none of the wood's scattered trees stands: along each span, in short pieces (whoever asks for a tile's goes by where they end). */
export const POWER_CLEARINGS: Clearing[] = PIECES.flatMap((p) => {
    const b = p.spans[1]?.b;
    if (!b) return [];
    const n = Math.ceil(Math.hypot(b[0] - p.x, b[2] - p.z) / 60), at = (i: number): [number, number] => [p.x + ((b[0] - p.x) * i) / n, p.z + ((b[2] - p.z) * i) / n];
    return Array.from({ length: n }, (_, i): Clearing => ({ pts: [at(i), at(i + 1)], r: OPEN[p.what] }));
});
/** Those that reach within `more` m of a box. */
export const powerNear = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, more = 0) => POWER_CLEARINGS.filter(({ pts: [p, q], r }) => {
    const m = r + more;
    return Math.max(p![0], q![0]) > b.minX - m && Math.min(p![0], q![0]) < b.maxX + m && Math.max(p![1], q![1]) > b.minZ - m && Math.min(p![1], q![1]) < b.maxZ + m;
});
