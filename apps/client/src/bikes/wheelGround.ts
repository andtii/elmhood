// What is under a wheel: the solid ground as the physics has it (pavement, kerb, bridge, ramp).
import { sim } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { heightAt } from '../world/terrain.ts';
import type { Under } from './pose.ts';

/** Rapier's QueryFilterFlags: only what never moves, and no sensors. */
const FIXED = 2 | 4 | 8;
/** Looks this far above and below the height asked about (m). */
const ABOVE = 1, BELOW = 1.5;
const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: -1, z: 0 } };

export const under: Under = (x, y, z) => {
    if (!sim.world) return null;
    ray.origin.x = x; ray.origin.y = y + ABOVE; ray.origin.z = z;
    const hit = sim.world.castRay(ray as never, ABOVE + BELOW, true, FIXED, GROUND_QUERY_GROUPS);
    return hit ? y + ABOVE - hit.timeOfImpact : null;
};

/** On a street or a path, as high as paths are drawn at the least: they are drawn on the terrain, but not solid. */
export const PATH = 0.03;
export const underOnPath: Under = (x, y, z) => {
    const g = under(x, y, z), t = heightAt(x, z);
    // (a little of the solid ground is cut away round underpasses)
    if (g === null) return t !== null && Math.abs(t - y) < 0.5 ? t : null;
    return t !== null && g < t + PATH && g > t - PATH ? t + PATH : g;
};
