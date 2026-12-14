// Linnés Råshult's plan and heights, shared by its site.ts and building.ts. Plain data and small helpers
// only: site.ts is read by the light worker.

/** The cottage's own frame: u along its length (north-north-east), v across it, +v its front (the yard, east) (OSM w397110423). */
export const COTTAGE = { x: 3936.5, z: -7445.5, angle: -1.198 };
/** Its half length and half width (m), the walls' height and the turf roof's rise (estimates: refs.md). */
export const HALF_L = 7.85, HALF_W = 4.13, WALL = 3.0, RISE = 2.1;
/** The monument (1866), behind the cottage towards the railway, its front to the railway (place gissad: refs.md). */
export const MONUMENT = { x: 3915.3, z: -7458.7 };

const c = Math.cos(COTTAGE.angle), s = Math.sin(COTTAGE.angle);
const W = (u: number, v: number): [number, number] => [Math.round((COTTAGE.x + u * c - v * s) * 100) / 100, Math.round((COTTAGE.z + u * s + v * c) * 100) / 100];
/** The cottage's pad: its outline with 2 m round it; the monument's: 5 m square. */
export const COTTAGE_RING: [number, number][] = [W(-HALF_L - 2, -HALF_W - 2), W(HALF_L + 2, -HALF_W - 2), W(HALF_L + 2, HALF_W + 2), W(-HALF_L - 2, HALF_W + 2)];
export const MONUMENT_RING: [number, number][] = [[MONUMENT.x - 2.5, MONUMENT.z - 2.5], [MONUMENT.x + 2.5, MONUMENT.z - 2.5], [MONUMENT.x + 2.5, MONUMENT.z + 2.5], [MONUMENT.x - 2.5, MONUMENT.z + 2.5]];
