// Which machine a player can play from where they stand: in front of it, near, facing it
// (pure, tested).
import type { Machine, MachineKind } from './types.ts';

/** How far the front of each kind of machine is from its middle, and where the player stands. */
export const FRONT: Record<MachineKind, number> = { upright: 0.42, quad: 0.5, table: 1.05, pinball: 0.72, racer: 0.95, lane: 1.6, dart: 1.85 };
const STAND = 0.55, REACH = 0.9;

/** The spot in front of a machine a player plays it from. */
export function standOf(m: Machine): [number, number] {
    const d = FRONT[m.kind] + STAND;
    return [m.x + m.fx * d, m.z + m.fz * d];
}

/**
 * The machine to play from (x, y, z) facing yaw (forward (−sin, −cos)): the nearest whose
 * standing spot is within reach, at its floor, and which the player doesn't have their back to.
 */
export function machineInReach(ms: readonly Machine[], x: number, y: number, z: number, yaw: number): Machine | null {
    let best: Machine | null = null, bd = REACH;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (const m of ms) {
        if (Math.abs(y - m.y) > 1.2) continue;
        const [sx, sz] = standOf(m), d = Math.hypot(x - sx, z - sz);
        if (d >= bd) continue;
        // facing it: the machine's middle no more than about 80° off ahead
        const tx = m.x - x, tz = m.z - z, l = Math.hypot(tx, tz) || 1;
        if ((tx * fx + tz * fz) / l < 0.17) continue;
        best = m; bd = d;
    }
    return best;
}
