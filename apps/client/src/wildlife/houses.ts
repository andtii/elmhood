// For the herd tests: how many of a herd's walks (straight lines between any two of its spots)
// cross a building's wall. Each building's bounding box is worked out once, and a walk is only
// tested against the buildings whose box it overlaps.
import type { GenTile } from '@elmhood/town-kit';

type Box = { minX: number; maxX: number; minZ: number; maxZ: number; f: number[][] };

function boxes(t: GenTile): Box[] {
    return t.buildings.map((b) => {
        const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
        return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), f: b.footprint };
    });
}

const side = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const cross = (a: number[], b: number[], c: number[], d: number[]) =>
    (side(c, d, a) > 0) !== (side(c, d, b) > 0) && (side(a, b, c) > 0) !== (side(a, b, d) > 0);

/** Walks between the spots of each herd: how many there are and how many cross a wall. */
export function wallCrossings(t: GenTile, herds: number[][][]): { walks: number; crossings: number } {
    const bs = boxes(t);
    let walks = 0, crossings = 0;
    for (const spots of herds) for (const a of spots) for (const b of spots) {
        if (a === b) continue;
        walks++;
        const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0]), minZ = Math.min(a[1], b[1]), maxZ = Math.max(a[1], b[1]);
        for (const bl of bs) {
            if (bl.maxX < minX || bl.minX > maxX || bl.maxZ < minZ || bl.minZ > maxZ) continue;
            const f = bl.f;
            for (let i = 0, j = f.length - 1; i < f.length; j = i++) if (cross(a, b, f[j], f[i])) crossings++;
        }
    }
    return { walks, crossings };
}
