// The ground one stands on, as the physics has it, and nothing else: the tiles' terrain and their
// street surfaces and structures (pavements, kerbs, islands, plazas, footways, decks). A bench, a
// bollard, a planter, a garden's or a yard's own colliders are never what something is put down on
// (topAt.ts, standOn.ts). Their handles are kept here by madeTiles.ts while their tile is made.
import { sim } from '../../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../../physics/groups.ts';

/** The colliders that are a tile's ground, by handle. */
export const groundColliders = new Set<number>();

/** The colliders a camera may pass (furniture, fences, rails, trunks: what is neither ground nor a building), by handle. */
export const thinColliders = new Set<number>();

/** Rapier's QueryFilterFlags: only what never moves, and no sensors. */
const FIXED = 2 | 4 | 8;
/** Looks this far above and below the height asked about (m). */
const ABOVE = 1, BELOW = 1.5;
const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: -1, z: 0 } };
const isGround = (c: { handle: number }) => groundColliders.has(c.handle);

/** The height of the ground at (x, z), looking from a little above `y` down; null where there is none (or no physics yet). */
export function groundUnder(x: number, y: number, z: number): number | null {
    if (!sim.world) return null;
    ray.origin.x = x; ray.origin.y = y + ABOVE; ray.origin.z = z;
    const hit = sim.world.castRay(ray as never, ABOVE + BELOW, true, FIXED, GROUND_QUERY_GROUPS, undefined, undefined, isGround as never);
    return hit ? y + ABOVE - hit.timeOfImpact : null;
}

const way = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 1, z: 0 } };
const blocksCamera = (c: { handle: number }) => !thinColliders.has(c.handle);
const blocksAbove = (c: { handle: number }) => !thinColliders.has(c.handle) && !groundColliders.has(c.handle);
type P3 = { x: number; y: number; z: number };

/** How far a camera gets from `from` along the unit direction `d` before a wall (or, unless `overGround`,
 *  the ground) stands there, up to `max` m; Infinity when nothing does. Trunks, lamps and fences it
 *  passes (world/seeThrough.ts cuts them from the picture); so too what moves. */
export function cameraWay(from: P3, d: P3, max: number, overGround = false): number {
    if (!sim.world) return Infinity;
    Object.assign(way.origin, from); Object.assign(way.dir, d);
    const hit = sim.world.castRay(way as never, max, true, FIXED, GROUND_QUERY_GROUPS, undefined, undefined, (overGround ? blocksAbove : blocksCamera) as never);
    return hit ? hit.timeOfImpact : Infinity;
}

const side = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };
/** How far one sees out to a camera `far` m from `from` along `d` from the shoulder that sees least far, each `w` m beside `from`: as
 *  `cameraWay`, over the ground; Infinity when both see all the way. */
export function shoulderWay(from: P3, d: P3, far: number, w: number): number {
    const flat = Math.hypot(d.x, d.z);
    if (flat < 0.1) return Infinity;
    let least = Infinity;
    for (let s = -1; s <= 1; s += 2) {
        side.x = from.x + (s * w * d.z) / flat; side.y = from.y; side.z = from.z - (s * w * d.x) / flat;
        to.x = from.x + d.x * far - side.x; to.y = from.y + d.y * far - side.y; to.z = from.z + d.z * far - side.z;
        const l = Math.hypot(to.x, to.y, to.z);
        to.x /= l; to.y /= l; to.z /= l;
        least = Math.min(least, cameraWay(side, to, l, true));
    }
    return least;
}
