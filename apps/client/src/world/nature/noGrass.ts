// Where no tall grass stands because of something laid on the ground while the game runs (a bus stop's strip, buses/StopPlaces.tsx): the masks of
// the fields (meadowPlan.ts) are made in the worker, which knows the roads and the houses and not this. meadow.ts asks, and again when `version` goes up.
import { lineDist } from '@elmhood/protocol';

type Line = { pts: readonly (readonly [number, number])[]; /** from its middle (m) */ off: number };
const lines = new Map<string, Line>();
export const noGrass = {
    version: 0,
    put(key: string, line: Line) { lines.set(key, line); this.version++; },
    drop(key: string) { if (lines.delete(key)) this.version++; },
    /** Is there something laid within `r` m of (x, z)? */
    at(x: number, z: number, r: number): boolean {
        for (const { pts, off } of lines.values()) if (Math.abs(pts[0]![0] - x) < 40 && Math.abs(pts[0]![1] - z) < 40 && lineDist(pts, x, z) < off + r) return true;
        return false;
    },
};
