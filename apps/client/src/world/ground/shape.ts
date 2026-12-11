// The shape of a tile's ground: its roads, kerbs, pavements, paths, markings, bridges, underpasses
// and platforms as geometry, and what is solid of it. Pure: the materials and the terrain's picture
// are in ../ground.ts and materials.ts.
import type { BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { SurfaceBuilder, tint } from './builder.ts';
import { buildRoads, ribbon } from './roads.ts';
import { buildPlatforms } from './platforms.ts';
import { SURF, type Cut } from './surf.ts';
import { buildDecks } from './deck.ts';
import { buildGraded, type GradedRoad } from './graded.ts';
import type { StreetData } from './streetPaint.ts';
import type { Trimesh } from '../packed.ts';
import type { Strip } from '../gardens/plan.ts';

export type GroundShape = { surface: BufferGeometry | null; structures: BufferGeometry | null; marks: BufferGeometry | null; colliders: Trimesh[]; cuts: Cut[] };

const SLABS = tint('#9c978d'), GRAVEL = tint('#938b7c'), ASPHALT = tint('#5e5f61');
const PAVING = {
    path: [[SLABS, SURF.slabs], [SLABS, SURF.slabs], [GRAVEL, SURF.gravel]],
    drive: [[GRAVEL, SURF.gravel], [ASPHALT, SURF.asphalt], [SLABS, SURF.slabs], [GRAVEL, SURF.gravel]],
} as const;

/** Road / pavement / kerb / path / marking / bridge / underpass / platform geometry for one tile. */
export function shapeGround(t: GenTile, streets?: StreetData, strips: readonly Strip[] = []): GroundShape {
    const surface = new SurfaceBuilder(), marks = new SurfaceBuilder(), struct = new SurfaceBuilder();
    buildRoads(t, surface, marks, streets);
    // the gardens' paths and drives
    for (const s of strips) {
        const [c, type] = PAVING[s.kind][Math.floor(s.v * PAVING[s.kind].length)];
        ribbon(surface, t.terrain[0], [s.a, s.b], s.w, 0.025, c, type);
    }
    buildPlatforms(t, struct);
    const graded = (t.roads as GradedRoad[]).filter((r) => r.h && r.h.length === r.pts.length && r.pts.length > 1);
    const cuts = buildGraded(t, graded, struct, marks);
    buildDecks(t, struct, marks);
    const colliders = [surface, struct].flatMap((b) => b.trimesh() ?? []);
    return { surface: surface.geometry(), structures: struct.geometry(), marks: marks.geometry(), colliders, cuts };
}

/** Drops terrain collider triangles that overlap a trench / underpass corridor. */
export function cutTerrainCollider(pos: Float32Array, idx: number[], cuts: Cut[]): number[] {
    if (!cuts.length) return idx;
    const out: number[] = [];
    const near = (x: number, z: number) => cuts.some((c) => {
        const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], l2 = dx * dx + dz * dz || 1;
        const s = Math.max(0, Math.min(1, ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / l2));
        return Math.hypot(x - c.a[0] - s * dx, z - c.a[1] - s * dz) < c.hw + 1.8;
    });
    for (let k = 0; k < idx.length; k += 3) {
        const [a, b, c] = [idx[k], idx[k + 1], idx[k + 2]];
        const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2], cx = pos[c * 3], cz = pos[c * 3 + 2];
        const pts = [[ax, az], [bx, bz], [cx, cz], [(ax + bx + cx) / 3, (az + bz + cz) / 3], [(ax + bx) / 2, (az + bz) / 2], [(bx + cx) / 2, (bz + cz) / 2], [(ax + cx) / 2, (az + cz) / 2]];
        if (!pts.some(([x, z]) => near(x, z))) out.push(a, b, c);
    }
    return out;
}
