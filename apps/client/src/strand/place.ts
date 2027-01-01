// The secret portal in the wood and the beach on Menorca behind it (docs/agents/87-strand.md): where they are, who gets
// to see the portal, the beach's ground, and how far one may go there. Pure, tested; the light worker reads it too.
import { onStrip } from '../airplane/field.ts';
import { placeOf } from '../portalgame/place.ts';
import type { Clearing } from '../world/nature/clearings.ts';

type XZ = { x: number; z: number };

// ---------- the portal in the wood ----------
/** In tile -5_-18, in a glade beside the brook, a few steps in from the kommun's border; its face to the north. */
export const WOOD = { x: -1004.5, z: 4420, yaw: 0, half: 1.1 } as const;
export const wood = placeOf(WOOD);
/** How much of its light one sees `d` metres off, 0..1: it comes up as one walks nearer, never all at once. */
export const shine = (d: number) => ease((HIDE - 4 - d) / 26);
/** Where one is who left the page on the beach, and where the map has who is there: before it, and going away from it. */
export const WOOD_BACK = { ...wood.before(5), yaw: WOOD.yaw };
/** The glade it stands in, so that no tree hides it, and two gaps in the wood that one sees it through: north, the way its face looks, and
 *  towards the southern lookout tower, where who has seen the light in the sky comes from. */
export const GLADE: Clearing[] = [
    { pts: [[WOOD.x, WOOD.z]], r: 14 }, { pts: [[WOOD.x, WOOD.z], [WOOD.x, WOOD.z - 48]], r: 5 }, { pts: [[WOOD.x, WOOD.z], [WOOD.x + 26, WOOD.z + 40]], r: 5 },
];

/** Who comes in along the ground over RING m from it sees it from SHOW m, until they are HIDE m off (m). */
export const RING = 60, SHOW = 56, HIDE = 66;
/** Farther than this between two looks (a fifth of a second) nobody walks: a jump. */
export const LEAP = 12;
/** Who jumped or flew in has walked here all the same once they have gone so far on the ground within the ring (m). */
export const ON_FOOT = 25;

/** Has one come here along the ground? A jump or a flight that ends within the ring shows nothing until they have walked: ON_FOOT within it, or out of it and in again. */
export class Walked {
    private was: XZ | null = null;
    private came: boolean;
    /** how far they have gone on the ground since they jumped or flew in (m) */
    private foot = 0;
    shown = false;
    /** `kept`: they had walked here when the page was last open. */
    constructor(kept = false) { this.came = kept; }
    /** They have walked here, and are still within the ring. */
    get here() { return this.came; }
    /** `ground`: on it now, not in the air. */
    look(x: number, z: number, ground: boolean): boolean {
        const d = Math.hypot(x - WOOD.x, z - WOOD.z), was = this.was;
        const gone = was ? Math.hypot(x - was.x, z - was.z) : 0;
        if (d > RING) this.came = true;
        else if (!ground || gone > LEAP) { this.came = false; this.foot = 0; }
        else if (!this.came && (this.foot += gone) >= ON_FOOT) this.came = true;
        this.was = { x, z };
        return this.shown = this.came && d < (this.shown ? HIDE : SHOW);
    }
    /** Worth remembering over a reload: walked in, and within the ring. */
    keep(): boolean { return this.came && !!this.was && Math.hypot(this.was.x - WOOD.x, this.was.z - WOOD.z) <= RING; }
}

// ---------- the beach ----------
/** Its square: a tile that is nobody else's, far south of the kommun (and near enough for a float's millimetres). */
export const TILE = { tx: 0, ty: -96 } as const, SIZE = 250;
export const MID = { x: 125, z: 23875 } as const;
/** The sea's level (m). */
export const SEA = 100;
/** The samples of its ground, as a tile's: so far apart, so many a side. */
export const STEP = 2.5, N = SIZE / STEP + 1;

/** Is (x, z) on the beach's square? */
export const onStrand = (x: number, z: number) => Math.abs(x - MID.x) <= SIZE / 2 && Math.abs(z - MID.z) <= SIZE / 2;

/** How far one may go: from the dry-stone wall behind the sand out to where the bay ends, and between the cliffs. */
const ROOM = { side: 62, back: 39, out: 72 };
/** How far past that (x, z) lies (m); 0 within. */
export function offStrand(x: number, z: number): number {
    const u = x - MID.x, v = z - MID.z;
    return Math.hypot(Math.max(0, Math.abs(u) - ROOM.side), Math.max(0, v - ROOM.back, -ROOM.out - v));
}

const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Where the water's edge lies at `u` (metres east of the middle): the bay is a crescent. */
export const edge = (u: number) => 4 - 12 * (u / 50) ** 2 + 0.9 * Math.sin(u * 0.13);
/** How far from the middle the cliff's foot is at `v` (metres south of it), on the side `s` (−1 west, 1 east). */
export const cliffFoot = (v: number, s: number) => 47 + 3.2 * Math.sin(v * 0.085 + s) + 1.6 * Math.sin(v * 0.21 + 2 * s);
/** The headlands' tips: the cliffs end so far out. */
export const TIP = -62;
/** The cliffs' tops over the sea, uneven. */
export const cliffTop = (u: number, v: number) => 6.2 + 0.9 * Math.sin(u * 0.09 + v * 0.05) + 0.5 * Math.sin(v * 0.17 - u * 0.03);

/** The ground's height over the sea at `u` east and `v` south of the middle. */
export function rise(u: number, v: number): number {
    const s = v - edge(u);
    // the sand: up from the water, a low dune, and the slope the pines stand on
    const sand = s > 0 ? 1.5 * ease(s / 26) + 0.012 * s + 2.6 * ease((s - 28) / 26) + 7 * ease((s - 50) / 60) + 0.07 * Math.sin(u * 0.33 + 1.3 * Math.sin(v * 0.21)) * ease(s / 8)
        : -(0.05 * -s + 0.0009 * s * s);
    const side = Math.sign(u) || 1;
    // the cliffs on both sides, behind their drawn face; farther off the land goes down into the sea
    const land = ease((Math.abs(u) - cliffFoot(v, side) - 3) / 2.5) * ease((v - TIP - 3) / 5) * ease((119 - Math.abs(u)) / 16);
    return sand + (Math.max(cliffTop(u, v), sand) - sand) * land;
}

/** Its samples, row by row from the north-west. */
export function heights(): number[] {
    const out: number[] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out.push(SEA + rise(i * STEP - SIZE / 2, j * STEP - SIZE / 2));
    return out;
}

/** Where one comes out: at the back of the sand, the sea ahead. */
export const SHORE_OUT = { x: MID.x - 4, z: MID.z + 27, yaw: 0 } as const;
/** The way home, to the airport: ahead of there and well to the right, by the water, its face to whoever has just come. */
export const SHORE = { x: MID.x + 10, z: MID.z + 10.5, yaw: 2.437, half: 1.1 } as const;
export const shore = placeOf(SHORE);
/** Where one lands: at Möcklanda, Älmhults flygfält, on the grass between the hangars and the strip, the jump plane's stand ahead. The wood
 *  isn't near, so nobody has walked to its portal by coming home. */
export const FIELD_OUT = { ...onStrip(336, -30), yaw: -0.83 };

/** The portal one stands before (`at`) or has walked into (`inside`): the way it leads, '' none. */
export function through(where: 'at' | 'inside', x: number, z: number, shown: boolean): '' | 'there' | 'home' {
    if (onStrand(x, z)) return shore[where](x, z) ? 'home' : '';
    return shown && wood[where](x, z) ? 'there' : '';
}

/** The portal one has gone through between two looks, from `a` to `b`: the way it leads, '' none. */
export function passed(a: XZ, b: XZ, shown: boolean): '' | 'there' | 'home' {
    if (Math.hypot(b.x - a.x, b.z - a.z) > LEAP) return '';
    if (onStrand(b.x, b.z)) return shore.passed(a, b) ? 'home' : '';
    return shown && wood.passed(a, b) ? 'there' : '';
}

// ---------- the waves ----------
/** A wave comes in this often (s). */
export const WAVE = 7.5;
/** How far up the sand the water has run at `t` s, 0..1: fast up, slowly back. */
export function swash(t: number): number {
    const p = ((t % WAVE) + WAVE) % WAVE / WAVE;
    return p < 0.28 ? ease(p / 0.28) : 1 - ease((p - 0.28) / 0.72);
}
