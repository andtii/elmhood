// Where the moose are: a few, in the woods and on the fields round the towns, never in a town's
// core. Deterministic per tile like the deer (herds.ts): every client derives the same moose from
// the tile's own data and moves them by the shared clock, so all players see the same ones.
//
// What counts as the core, and why: a moose keeps off built land, which the tiles carry from
// OpenStreetMap (landuse residential, commercial, retail, industrial: the town's housing estates,
// shops and works, also those far from the middle) and off houses; and it never comes within a
// clear radius of a town's middle (town/region.json: Älmhult's station, the villages' centres),
// which holds also where a centre's blocks are mapped as squares and parks without a landuse;
// nor in the 3×3 tiles round it (`inCentre`, the town centre of the street deer and boar).
// Both are read from the tile alone, with its spots kept KEEP_OFF from the tile's edges, so a
// tile never needs its neighbours (which another client may not have loaded) and the built land
// of a neighbouring tile is still at least KEEP_OFF away.
//
// A moose also keeps BIG_ROAD from the big roads and never walks over a primary or secondary road
// or the railway; a smaller road (tertiary and below) it now and then crosses, slowly. Groups are
// a cow with her calf or two, a cow alone or a lone bull with antlers. They move about mostly at
// dawn and dusk; in the middle of the day and at night they stay put for longer.
import { daylightSpan, hashString, inRing, segDist, segSegDist, segsCross, toSwedish } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { rng } from '../world/nature/rand.ts';
import region from '../../../../town/region.json';
import { buildHerd, inCentre, type Herd, type HerdOpts, type XZ } from './herds.ts';
import { greenSpots } from './boars.ts';

/** Built land, from the tiles' landuse. */
export const BUILT = new Set(['residential', 'commercial', 'retail', 'industrial']);
/** metres a moose's spots and walks keep from built land, and from the tile's edges */
export const KEEP_OFF = 60;
/** metres they keep from any house (a farm in the woods) */
export const HOUSE_OFF = 35;
/** metres from a town's middle within which there are never moose (Älmhult's is larger) */
export const CORE_R = { big: 1100, village: 450 };
/** roads a moose keeps away from and never crosses */
export const BIG_ROADS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link']);
/** roads it keeps away from but may cross now and then */
const MID_ROADS = new Set(['tertiary', 'tertiary_link']);
/** metres a spot keeps from those roads */
export const BIG_ROAD = 30;
/** Fields and meadows (and big lawns out of town) they graze on. */
const FIELDS = new Set(['farmland', 'meadow', 'grass', 'heath', 'scrub', 'wetland']);
const MIN_FIELD = 4000;   // m²
const MIN_FOREST = 150;   // forest trees on a tile before one lives there
const CHANCE = 0.16;      // of a tile that may have moose, the share that has a group

export const TOWNS = (region.towns as { name: string; x: number; z: number }[]).map((c, i) => ({ x: c.x, z: c.z, r: i === 0 ? CORE_R.big : CORE_R.village }));

/** Whether (x, z) lies within a town's core radius. */
export const inCore = (x: number, z: number) => TOWNS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);

const OPTS: Omit<HerdOpts, 'allow'> = { clear: 6, spread: [3.5, 3], jitter: [3, 5], tries: 4, period: [150, 90], roam: 70, youngSpread: [2.2, 1.2] };

/** The rules of where a moose may be on tile t, read from that tile alone. */
export function mooseGround(t: GenTile) {
    const b = t.bounds;
    const built = t.areas.filter((a) => BUILT.has(a.kind)).map((a) => a.ring as XZ[]);
    const houses = t.buildings.map((h) => h.footprint as XZ[]);
    const big: XZ[][] = [], mid: XZ[][] = [], rails: XZ[][] = t.rails.map((r) => r.pts as XZ[]);
    for (const r of t.roads) {
        if (r.tunnel) continue;
        if (BIG_ROADS.has(r.kind)) big.push(r.pts as XZ[]);
        else if (MID_ROADS.has(r.kind)) mid.push(r.pts as XZ[]);
    }
    const ringDist = (ring: XZ[], x: number, z: number) => {
        if (inRing(ring, x, z)) return 0;
        let d = Infinity;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segDist(x, z, ring[j], ring[i]));
        return d;
    };
    const lineDist = (pts: XZ[], x: number, z: number) => {
        let d = Infinity;
        for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1]));
        return d;
    };
    /** Smallest distance from the walk a-b to a ring's edge (0 if it goes in). */
    const walkRing = (a: XZ, b2: XZ, ring: XZ[]) => {
        if (inRing(ring, a[0], a[1]) || inRing(ring, b2[0], b2[1])) return 0;
        let d = Infinity;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segSegDist(a, b2, ring[j], ring[i]));
        return d;
    };
    const crosses = (a: XZ, b2: XZ, lines: XZ[][]) => lines.some((p) => p.some((q, i) => i > 0 && segsCross(a, b2, p[i - 1], q)));
    /** A spot a moose may stand on. */
    const spot = ([x, z]: XZ) =>
        x >= b.minX + KEEP_OFF && x <= b.maxX - KEEP_OFF && z >= b.minZ + KEEP_OFF && z <= b.maxZ - KEEP_OFF &&
        !inCore(x, z) &&
        built.every((r) => ringDist(r, x, z) >= KEEP_OFF) &&
        houses.every((r) => ringDist(r, x, z) >= HOUSE_OFF) &&
        big.every((p) => lineDist(p, x, z) >= BIG_ROAD) && mid.every((p) => lineDist(p, x, z) >= BIG_ROAD) &&
        rails.every((p) => lineDist(p, x, z) >= BIG_ROAD);
    /** A walk between two allowed spots (the tile's inner box is convex, so it stays inside it). */
    const walk = (a: XZ, b2: XZ) =>
        built.every((r) => walkRing(a, b2, r) >= KEEP_OFF) &&
        houses.every((r) => walkRing(a, b2, r) >= HOUSE_OFF) &&
        !crosses(a, b2, big) && !crosses(a, b2, rails) &&
        // the core's circle: a walk between two points outside it may still cut through it
        TOWNS.every((c) => segDist(c.x, c.z, a, b2) >= c.r);
    return { spot, walk, mid };
}

/** Swedish local minute of a moment on the shared clock (seconds). */
const localOf = (s: number) => toSwedish(s * 1000);

/** Whether the moose are about at this moment: two and a half hours round sunrise and sunset. */
export function active(s: number): boolean {
    const { up, down, now } = daylightSpan(localOf(s));
    return Math.abs(now - up) < 150 || Math.abs(now - down) < 150;
}

/** Resting, a herd keeps one move for this many periods. */
export const REST = 5;

/** The moves of a herd: every period while they are about, one in REST periods otherwise. */
export function rhythm(period: number, shift: number) {
    return (k: number) => (active(k * period - shift) ? k : Math.floor(k / REST) * REST);
}

export function makeMoose(t: GenTile): Herd[] {
    const r = rng(hashString(`moose:${t.id}`));
    // never in the 3×3 tiles round a town's middle, where the street deer and boar are
    if (r() > CHANCE || inCentre(t.tx, t.ty)) return [];
    const ground = mooseGround(t);
    const forest: XZ[] = [];
    for (const [x, z, , hint] of t.trees) if (hint !== undefined && hint[0] === 'f') forest.push([x, z]);
    const fields = greenSpots(t, FIELDS, MIN_FIELD, false);
    const pool = [...(forest.length >= MIN_FOREST ? forest : []), ...fields].filter(ground.spot);
    if (pool.length < 20) return [];
    // homes in the woods if there are any, so a group comes out onto the field from the trees
    const inWoods = new Set(forest);
    const homes = forest.length >= MIN_FOREST ? pool.filter((p) => inWoods.has(p)) : pool;
    // who: a cow and a calf (or two), a cow alone, or a lone bull
    const g = r();
    const [adults, young, bull] = g < 0.5 ? [1, r() < 0.25 ? 2 : 1, false] : g < 0.7 ? [1, 0, false] : [1, 0, true];
    const h = buildHerd(t, r, `${t.id}^0`, pool, homes.length ? homes : pool, adults, young, { ...OPTS, allow: (a, b) => (a === b ? ground.spot(a) : ground.walk(a, b)) }, 0.55);
    if (!h || h.spots.length < 3) return [];
    if (bull) h.members[0].male = true;
    h.moves = rhythm(h.period, h.shift);
    return [h];
}
