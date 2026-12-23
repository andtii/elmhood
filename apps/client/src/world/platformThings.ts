// What stands on a railway platform nobody has furnished by hand, and the fence behind it: shelters, benches with a bin beside them, lamps, a clock (its hands: trains/PlatformClocks.tsx), and signs with the station's name
// and the track's number. Laid out by the platform's own shape, the same way at every station: a likely guess, no survey. It goes into the tiles' own
// data (props, and what their streets have standing in them), worked out as the client is built (tools/scripts/platformLands.ts), since a platform lies over
// several tiles. The safety line and the ribbed strip along the edge are painted by ground/platforms.ts. Pure, tested on both stations.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { inRing } from '@elmhood/protocol';
import type { Sign } from './props/signs.ts';
import type { Thing } from './props/streetThings.ts';
import { freeRuns, NET, type Land } from './worksLand.ts';

/** A platform: its outline, in as many pieces as there are tiles under it, each with its top at every corner. */
export type Platform = { id: string; station: string; pieces: { ring: XZ[]; top: number[] }[]; /** the track right by a place at its edge, with its number where the data has one */ track: (x: number, z: number) => { n?: string } | null; /** nothing of ours stands so near these */ keep: { x: number; z: number; r: number }[]; ours: (x: number, z: number) => boolean };
/** What of it goes with a tile's streets, each with its own height: the platform lies too high over the ground for ground/tops.ts to find it. */
export type OnPlatform = { things: (Thing & { k: 'shelter'; y: number })[]; signs: (Extract<Sign, { names: unknown }> & { y: number })[] };
export type PlatformThings = OnPlatform & { props: GenTile['props']; barriers: Land['barriers'] };

/** Nothing stands nearer a track's edge than this: past the safety line and the strip (m). */
export const CLEAR = 1.45;
/** What there is, from the platform's middle outwards both ways, and how far apart lamps stand (m). */
const LAID: readonly (readonly [kind: 'shelter' | 'bench' | 'sign' | 'clock', at: number])[] = [['clock', 0], ['bench', 7], ['sign', 12], ['shelter', 19], ['bench', 31], ['sign', 42], ['shelter', 55], ['bench', 70], ['bench', 88], ['sign', 96]];
const LAMPS = 20, LAMP = 5.2;
/** How high the plates with the station's name and the track's number are (m). */
const NAME = 0.42, NUMBER = 0.32;
/** Half as long and half as deep as each is, with a little air. */
const SIZE = { shelter: [1.75, 0.8], bench: [1.9, 0.4], sign: [0.2, 0.2], clock: [0.3, 0.3], lamp: [0.25, 0.25] } as const;
/** One is moved along at most so far to find room (m). */
const MOVE = 7;

/** How the platform lies: a point `s` along it and `v` across, and between what it reaches there. */
export function layOf({ pieces }: Pick<Platform, 'pieces'>) {
    let L = 0, a: XZ = [0, 0], b: XZ = [0, 0];
    const all = pieces.flatMap((p) => p.ring);
    for (const p of all) for (const q of all) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > L) { L = d; a = p; b = q; } }
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const at = (s: number, v: number): XZ => [a[0] + ux * s - uz * v, a[1] + uz * s + ux * v];
    /** From where to where across it goes at `s`, and how high its top is at either side; null past its ends. */
    const across = (s: number): { lo: number; hi: number; y: number; yHi: number } | null => {
        let lo = Infinity, hi = -Infinity, y = 0, yHi = 0;
        for (const { ring, top } of pieces) for (let i = 0; i < ring.length; i++) {
            const j = (i + 1) % ring.length, [p, q] = [ring[i]!, ring[j]!], sp = (p[0] - a[0]) * ux + (p[1] - a[1]) * uz - s, sq = (q[0] - a[0]) * ux + (q[1] - a[1]) * uz - s;
            if (sp > 0 === sq > 0) continue;
            const k = sp / (sp - sq), v = -(p[0] + (q[0] - p[0]) * k - a[0]) * uz + (p[1] + (q[1] - p[1]) * k - a[1]) * ux;
            const h = top[i]! + (top[j]! - top[i]!) * k;
            if (v < lo) { lo = v; y = h; }
            if (v > hi) { hi = v; yHi = h; }
        }
        return hi > lo ? { lo, hi, y, yHi } : null;
    };
    return { L, ux, uz, at, across };
}

/** Everything on platform `p`. */
export function platformThings(p: Platform): PlatformThings {
    const { L, ux, uz, at, across } = layOf(p), out: PlatformThings = { props: [], things: [], signs: [], barriers: [] }, taken = [...p.keep];
    /** A place `s` along it for something of that size: where, how high, and the way to the track it faces. */
    const place = (s: number, [hl, hw]: readonly [number, number], turn: number) => {
        const lie = [-hl, 0, hl].map((d) => across(s + d));
        if (lie.some((q) => !q)) return null;
        const lo = Math.max(...lie.map((q) => q!.lo)), hi = Math.min(...lie.map((q) => q!.hi)), left = p.track(...at(s, lo)), right = p.track(...at(s, hi));
        if (!left && !right) return null;
        // (between two tracks in the middle; with one track, by the far edge)
        const v0 = lo + (left ? CLEAR : 0.25) + hw, v1 = hi - (right ? CLEAR : 0.25) - hw;
        if (v1 < v0) return null;
        const v = left && right ? (v0 + v1) / 2 : left ? v1 : v0, to = left && right ? turn : left ? -1 : 1, [x, z] = at(s, v), r = Math.hypot(hl, hw), m = lie[1]!;
        if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r) || ![-hl, 0, hl].every((d) => p.ours(...at(s + d, v)))) return null;
        return { x, z, y: m.y + ((m.yHi - m.y) * (v - m.lo)) / (m.hi - m.lo), r, a: Math.atan2(-uz * to, ux * to), n: [left?.n, right?.n].flatMap((k) => k ?? []) };
    };
    const near = (s: number, size: readonly [number, number], turn: number) => { for (let k = 0; k <= MOVE; k++) for (const d of k ? [k, -k] : [0]) { const q = place(s + d, size, turn); if (q) return q; } return null; };
    const mid = L / 2, two = (v: number) => Math.round(v * 100) / 100, id = (n: number) => `platform:${p.id}:${n}`;
    let n = 0;
    for (const [i, [kind, d]] of LAID.entries()) for (const side of d ? [-1, 1] : [1]) {
        if (d > mid - 6) continue;
        const q = near(mid + side * d, SIZE[kind], (i + (side > 0 ? 1 : 0)) % 2 ? 1 : -1);
        if (!q) continue;
        // (no post right beside the clock's)
        taken.push(kind === 'clock' ? { ...q, r: 3 } : q);
        const pt: XZ = [two(q.x), two(q.z)], y = two(q.y), a = two(q.a);
        if (kind === 'shelter') out.things.push({ k: 'shelter', p: pt, a, y });
        else if (kind === 'sign') out.signs.push({ p: pt, y, names: [{ n: p.station, a, h: NAME }, ...(q.n.length ? [{ n: `Spår ${[...new Set(q.n)].sort((x, y) => +x - +y).join(' · ')}`, a: two(a + Math.PI / 2), h: NUMBER }] : [])] });
        // (its two faces look along the platform)
        else if (kind === 'clock') out.props.push({ id: id(n++), kind, p: pt, a: two(a + Math.PI / 2), y });
        else {
            out.props.push({ id: id(n++), kind: 'bench', p: [two(q.x - ux * 0.6), two(q.z - uz * 0.6)], a, y }, { id: id(n++), kind: 'waste_basket', p: [two(q.x + ux * 1.1), two(q.z + uz * 1.1)], a, y });
        }
    }
    for (let k = 0, s = (L % LAMPS) / 2; s < L; s += LAMPS, k++) {
        const q = near(s, SIZE.lamp, k % 2 ? 1 : -1);
        if (q) { taken.push({ ...q, r: 0.3 }); out.props.push({ id: id(n++), kind: 'lamp', p: [two(q.x), two(q.z)], a: two(q.a), h: LAMP, y: two(q.y) }); }
    }
    return out;
}

/** The asphalt goes on so far out behind a platform (ground/platforms.ts, m). */
export const APRON = 5;
/** So far behind a platform its fence stands, just past the asphalt, as high as this; where what lies so far behind it is a wood (m). */
const BACK = APRON + 0.2, FENCE = 1.5, WOOD = 9;
/** The fence behind a platform where its back is to a wood: of wire netting, open where a path comes in. A guess, as the rest. `land`: the ring's sides with no track along them; its short ends have none. */
export function platformFences({ id, ring, land = [] }: { id: string; ring: readonly XZ[]; land?: readonly boolean[] }, wood: (x: number, z: number) => boolean, onWay: (x: number, z: number) => boolean): Land['barriers'] {
    return ring.flatMap((p, i) => {
        const q = ring[(i + 1) % ring.length]!, L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
        if (!land[i] || L < 6) return [];
        const out = inRing(ring, (p[0] + q[0]) / 2 - uz * 0.5, (p[1] + q[1]) / 2 + ux * 0.5) ? -1 : 1, spot = (a: number, o: number): XZ => [p[0] + ux * a - uz * out * o, p[1] + uz * a + ux * out * o];
        return freeRuns(0, L, (a) => wood(...spot(a, WOOD)) && !onWay(...spot(a, BACK))).map(([from, to, j]) => ({ id: `platform:${id}:fence:${i}:${j}`, pts: [spot(from, BACK), spot(to, BACK)].map(([x, z]): XZ => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]), ...NET, h: FENCE }));
    });
}

/** A tile's land (worksLand.ts) with what stands on its platforms. */
export const withPlatform = (l: Land | undefined, p: PlatformThings | undefined): Land | undefined => (p ? { areas: [], bays: [], ...l, barriers: [...(l?.barriers ?? []), ...p.barriers], props: [...(l?.props ?? []), ...p.props], on: { things: p.things, signs: p.signs } } : l);
/** Is this one of ours? */
export const onPlatform = (p: { id: string }) => p.id.startsWith('platform:');

/** A platform's clock: how high its dials are, how large, and how far out from its middle (m). */
export const CLOCK = { y: 3, r: 0.36, out: 0.08 };

/** How far round the hour's and the minute's hands are at `hour` (0..24), of a turn. */
export const turns = (hour: number): [number, number] => { const m = Math.floor(hour * 60 + 1e-6); return [(m / 720) % 1, (m / 60) % 1]; };
