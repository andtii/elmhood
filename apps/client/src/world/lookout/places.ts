// The lookout towers beside the railway, where one stands and watches the trains: where each is, and how large they are (one tower, drawn by
// tower.ts). Players' wishes: nothing like them stands there. Each is a site of its own (town/sites/<name>/: `lookoutSite`, `lookoutBuild`).
// How far they keep from the overhead line, the power lines and the kommun's border: lookout.test.ts. Pure, nothing Vite's: the light worker reads it.
import type { BoardWords } from '../../trains/passBoard.ts';
import type { Site } from '../light/sites.ts';

type XZ = [number, number];
/** The deck: half its side, how high over the ground its floor is, its railing, and where the eaves are over the floor. */
export const HALF = 2.7, FLOOR = 6, RAIL = 1.1, EAVES = 4.3;
/** The top of its weather vane over the ground. */
export const TOP = FLOOR + EAVES + 2.7 + 1.6;
/** The stairs on the side away from the track: two flights of `n` steps side by side with a landing between. `v0`..`v1`: the
 *  outer one, from the ground at u `lo` to `hi`; `v2`..`v3`: the inner one back up to the deck. */
export const STAIR = { n: 15, lo: -1.0, hi: 3.5, end: 4.95, v0: -5.45, v1: -4.15, v2: -4.05, v3: -HALF };
/** The way from the stairs onto the deck: this much of that side is open, from its corner (u). */
export const OPEN: XZ = [-HALF, STAIR.lo];
/** The board of the trains: so wide, its middle here on the deck and so high over it. It hangs from the eaves on the right of who looks
 *  at the track, from the post at the back and forward, over the heads, facing in and leaning to who looks up: never before the trains. */
export const BOARD = { width: 2.6, u: -HALF + 0.22, v: -HALF + 1.6, y: 3.05, lean: 0.12 };

/** `track`: the place on the line it looks at and tells the times for (between the tracks where there are two); `along`: a unit
 *  vector along the line, the tower on the left of who looks that way; `back`: how far from `track` its middle is (m). Its own
 *  frame: u that way, v towards the track. */
export type Lookout = { name: string; track: XZ; along: XZ; back: number; words?: BoardWords };

/** From the middle of a double track with an overhead line: the wires and their masts are farther off than the tower is high. */
const WIRED = 22;
export const LOOKOUTS = {
    /** the main line where the kommun ends in the south, some 4.7 km from Älmhult */
    utkikstorn: { name: 'Södra utkikstornet', track: [-836.7, 4654.5], along: [0.2691, -0.9631], back: WIRED },
    /** the main line where the kommun ends in the north, towards Alvesta */
    'utkikstorn-norr': { name: 'Norra utkikstornet', track: [14549.0, -19670.8], along: [0.632, -0.775], back: WIRED },
    /** the branch to Olofström where it leaves the kommun; a single track without wires, its few trains made up */
    'utkikstorn-olofstrom': {
        name: 'Utkikstornet mot Olofström', track: [3529.1, 6097.3], along: [0.569, 0.822], back: 16,
        words: {
            warn: 'påhittade tåg', none: 'Inget tåg på väg hit just nu',
            foot: ['Godstågen på banan mot Olofström är påhittade, och deras tider med.', 'Ett tåg syns här några minuter innan det kommer.'],
        },
    },
} satisfies Record<string, Lookout>;

const at = (o: XZ, [ux, uz]: XZ, u: number, v: number): XZ => [o[0] + ux * u - uz * v, o[1] + uz * u + ux * v];
/** The tower's middle, and any place in its frame. */
export const towerAt = (l: Lookout): XZ => at(l.track, l.along, 0, -l.back);
export const inTower = (l: Lookout, u: number, v: number): XZ => at(towerAt(l), l.along, u, v);
/** Where one comes to it: on the ground before the stairs' lowest step, facing up them. */
export const stairFoot = (l: Lookout) => { const [x, z] = inTower(l, STAIR.lo - 1.6, (STAIR.v0 + STAIR.v1) / 2); return { x, z, yaw: Math.atan2(-l.along[0], -l.along[1]) }; };
/** Does one stand up there: on its deck, or on the upper part of the stairs' last flight and the landing it ends at? `up`: how high one's feet
 *  are over the ground it stands on. */
export function upThere(l: Lookout, x: number, z: number, up: number): boolean {
    const [ox, oz] = towerAt(l), [ux, uz] = l.along, dx = x - ox, dz = z - oz, u = dx * ux + dz * uz, v = dz * ux - dx * uz;
    if (up > FLOOR + EAVES || u < -HALF || v > HALF) return false;
    return v > -HALF ? u < HALF && up > FLOOR - 0.5 : v > STAIR.v2 && u < STAIR.hi && up > FLOOR / 2 + 1;
}

/** Its site: it stands on posts on the land as it is (level at all of them), with the trees gone round it and before its view of the line both ways. */
export const lookoutSite = (l: Lookout): Site => ({
    where: towerAt(l), pads: [],
    clear: [([[-60, l.back - 5], [-9, -9], [9, -9], [60, l.back - 5]] as const).map(([u, v]) => inTower(l, u, v))],
});
