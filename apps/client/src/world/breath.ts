// Breath in the cold: a small cloud before the mouth of people and animals each time they breathe out, quicker
// the harder they work. Whoever draws somebody breathes for them every frame (`breathe`); a puff stays in the
// air where it came out. Breath.tsx says how cold it is and draws them, all in one draw (puffs.ts).
import type { BufferGeometry, Object3D } from 'three';

/** From this cold (°C) breath is seen, and in full from that. */
const FROM = 7, FULL = -4;
/** How dense breath is in air of `t` °C (0..1). */
export const breathAt = (t: number) => Math.min(1, Math.max(0, (FROM - t) / (FROM - FULL)));
/** Within this far (m) from the player one sees it. */
export const BREATH_SEEN = 24;
/** Breaths a second, standing and at a run (m/s). */
const CALM = 0.3, RUN = 0.8, FAST = 5;
/** Of each breath so much goes out, in so many puffs. */
const OUT = 0.32, EACH = 5;
/** How long a puff lasts (s), how far it is blown and how high it rises in that (m). */
export const LASTS = 1.7;
const FAR = 0.62, UP = 0.18;
/** It is seen from so far (m) before the mouth on: clear of the face. */
const BEFORE = 0.16;
/** So long (s) it goes on at its owner's speed, all in all. */
const CARRIED = 0.6;

/** One's own breath, seen from behind, comes out beside one's own head, before what one looks at: a little smaller, fainter and shorter than
 *  others', lower and to one side. (With one's own eyes one sees none of it: Player.tsx.) */
const MINE = { big: 0.75, dense: 0.75, lasts: 0.8, down: 0.2, aside: 0.45 };
/** What is so near the camera (m) isn't seen, and in full from so far: a puff before the lens is a grey ball over all the picture. */
const LENS = 0.5, CLEAR = 1.3;
/** How much is left of a puff `d` m from the camera (0..1). */
export const pastLens = (d: number) => { const t = Math.min(1, Math.max(0, (d - LENS) / (CLEAR - LENS))); return t * t * (3 - 2 * t); };

/** How far into a breath somebody is (0..1), and how many puffs of it are out. */
export type Lungs = { at: number; out: number };
export const newLungs = (seed = 0): Lungs => ({ at: seed % 1, out: EACH });

/** Somebody's breathing `dt` s on, going at `speed` m/s: whether a puff comes out now, and its number in the breath (−1: none). */
export function breatheOn(l: Lungs, dt: number, speed: number): number {
    l.at += dt * (CALM + (RUN - CALM) * Math.min(1, Math.abs(speed) / FAST));
    if (l.at >= 1) { l.at -= Math.floor(l.at); l.out = 0; }
    if (l.out >= EACH || l.at < (l.out / EACH) * OUT) return -1;
    return l.out++;
}

/** Where an animal's breath comes out, on its head's model (facing −z): its foremost point; and how large its puffs are to a person's. */
export function muzzleOf(head: BufferGeometry): { y: number; z: number; big: number } {
    const p = head.getAttribute('position');
    let y = 0, z = Infinity, wide = 0;
    for (let i = 0; i < p.count; i++) { wide = Math.max(wide, p.getX(i)); if (p.getZ(i) < z) { z = p.getZ(i); y = p.getY(i); } }
    return { y, z, big: Math.min(1, wide * 5) };   // (no larger: a cow's ears stand far out)
}

type Puff = { born: number; lasts: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; /** how far it goes in all (m) */ far: number; big: number; dense: number };
const MOST = 160;

/** Where a puff is at `age` s, how big and how dense: written into `o`. */
export function puffAt(p: Readonly<Puff>, age: number, o: { x: number; y: number; z: number; big: number; dense: number }) {
    const u = Math.min(1, Math.max(0, age / p.lasts)), gone = 1 - (1 - u) ** 3;   // blown out, and soon slowed by the air
    o.x = p.x + p.dx * p.far * gone; o.y = p.y + p.dy * FAR * gone + UP * u * u; o.z = p.z + p.dz * p.far * gone;
    o.big = p.big * (0.3 + 0.95 * gone);
    o.dense = p.dense * Math.min(1, u * 9) * (1 - u) ** 1.2;
}

export class Breath {
    /** how dense breath is now (0: none is seen, and nobody need breathe) */
    now = 0;
    /** whether a place is indoors, or somebody hidden or in another scene: no breath there (Breath.tsx) */
    hidden: (x: number, y: number, z: number, whose: Object3D | null) => boolean = () => false;
    /** the player's own figure (Player.tsx) */
    mine: Object3D | null = null;
    private readonly puffs: Puff[] = [];
    private next = 0;
    private t = 0;
    /** `l` breathes at (x, y, z), its mouth, facing (dx, dz), going at `speed` m/s; `big`: 1 a grown person. */
    breathe(l: Lungs, dt: number, speed: number, x: number, y: number, z: number, dx: number, dz: number, big: number, whose: Object3D | null = null) {
        const i = breatheOn(l, dt, speed);
        if (i < 0 || this.now <= 0 || this.hidden(x, y, z, whose)) return;
        const p = this.puffs[this.next] ??= { born: 0, lasts: LASTS, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, far: 0, big: 0, dense: 0 }, own = whose !== null && whose === this.mine, side = own ? MINE.aside : (i % 2 ? 1 : -1) * 0.12;
        this.next = (this.next + 1) % MOST;
        p.born = this.t; p.x = x + dx * BEFORE * big; p.y = y; p.z = z + dz * BEFORE * big;
        p.dx = dx - dz * side; p.dz = dz + dx * side; p.dy = -0.12 + 0.05 * i - (own ? MINE.down : 0);
        p.far = FAR + CARRIED * Math.abs(speed);   // (it goes on a little with whoever walks into it)
        p.big = 0.68 * big * (own ? MINE.big : 1); p.dense = this.now * (1.15 - 0.1 * i) * (own ? MINE.dense : 1);
        p.lasts = LASTS * (own ? MINE.lasts : 1);
    }
    /** `dt` s on; each puff in the air is `put`. */
    flush(dt: number, put: (x: number, y: number, z: number, big: number, dense: number) => void) {
        this.t += dt;
        for (const p of this.puffs) {
            const age = this.t - p.born;
            if (age >= p.lasts) continue;
            puffAt(p, age, at);
            put(at.x, at.y, at.z, at.big, at.dense);
        }
    }
}
const at = { x: 0, y: 0, z: 0, big: 0, dense: 0 };
/** Everybody's. */
export const breath = new Breath();
