// The shape of a tile's ground: its roads, kerbs, pavements, paths, markings, bridges, underpasses
// and platforms as geometry, and what is solid of it. Pure: the materials and the terrain's picture
// are in ../ground.ts and materials.ts.
import { DRIVEWAY } from './asphalt.ts';
import type { BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { SurfaceBuilder, tint } from './builder.ts';
import { buildRoads, ribbon, type Kerb } from './roads.ts';
import { CLEARED, isCleared, lying } from './plough.ts';
import { buildPlatforms } from './platforms.ts';
import { SURF, cutDist, type Cut } from './surf.ts';
import { buildDecks } from './deck.ts';
import { buildGraded, type GradedRoad } from './graded.ts';
import { buildUnderpass } from './underpass.ts';
import { paintPitches } from '../pitches.ts';
import type { StreetData } from './streetPaint.ts';
import type { Trimesh } from '../packed.ts';
import type { Strip } from '../gardens/plan.ts';
import { drawFloor, type CellarDrive } from './cellarDrive.ts';

export type GroundShape = { surface: BufferGeometry | null; structures: BufferGeometry | null; marks: BufferGeometry | null; colliders: Trimesh[]; cuts: Cut[]; /** the streets' kerbs, where they aren't lowered */ kerbs: Kerb[]; /** this many of `marks`' indices come first that are painted on the streets on the ground (the others: in trenches and on bridges) */ onStreets: number };

const BLOCKS = tint('#8d8b86'), SLABS = tint('#9c978d'), GRAVEL = tint('#938b7c'), ASPHALT = tint(DRIVEWAY);
const PAVING = {
    path: [[SLABS, SURF.slabs], [SLABS, SURF.slabs], [GRAVEL, SURF.gravel]],
    drive: [[GRAVEL, SURF.gravel], [ASPHALT, SURF.asphalt], [SLABS, SURF.slabs], [GRAVEL, SURF.gravel]],
} as const;

/** What a strip is laid with, as seen (looks.ts). */
const SEEN = { slabs: [SLABS, SURF.slabs], asphalt: [ASPHALT, SURF.asphalt], gravel: [GRAVEL, SURF.gravel], blocks: [BLOCKS, SURF.slabs] } as const;

/** Road / pavement / kerb / path / marking / bridge / underpass / platform geometry for one tile. */
export function shapeGround(t: GenTile, streets?: StreetData, strips: readonly Strip[] = [], down: readonly CellarDrive[] = []): GroundShape {
    const surface = new SurfaceBuilder(), marks = new SurfaceBuilder(), struct = new SurfaceBuilder();
    // the gardens' paths and drives
    const gardens = [SLABS, ASPHALT, GRAVEL, BLOCKS].map((look) => {
        const b = new SurfaceBuilder();
        for (const s of strips) {
            if (s.down) continue;
            const [c, type] = s.paving ? SEEN[s.paving] : PAVING[s.kind][Math.floor(s.v * PAVING[s.kind].length)];
            if (c === look) ribbon(b, t.terrain[0], [s.a, s.b], s.w, 0.025, c, type, undefined, s.worn ? [false, true] : undefined, s.over, isCleared(s.v) && !s.worn ? lying(CLEARED) : undefined);
        }
        return b;
    });
    const kerbs: Kerb[] = [];
    buildRoads(t, surface, marks, streets, gardens, strips.filter((s) => s.kind === 'drive'), kerbs);
    for (const d of down) { const [c, type] = SEEN[d.paving]; drawFloor(surface, d, c, type); }
    const onStreets = marks.idx.length;
    paintPitches(t, surface, marks);
    buildPlatforms(t, struct);
    const graded = (t.roads as GradedRoad[]).filter((r) => r.h && r.h.length === r.pts.length && r.pts.length > 1);
    const cuts = [...buildGraded(t, graded, struct, marks), ...buildUnderpass(t, struct)];
    buildDecks(t, struct, marks);
    const colliders = [surface, struct].flatMap((b) => b.trimesh() ?? []);
    return { surface: surface.geometry(), structures: struct.geometry(), marks: marks.geometry(), colliders, cuts, kerbs, onStreets };
}

/** How far (x, z) is from the nearest cut's edge (m; less than 0: in it). */
function toCuts(cuts: readonly Cut[], x: number, z: number): number {
    let d = Infinity;
    for (const c of cuts) d = Math.min(d, cutDist(c, x, z));
    return d;
}

/** The terrain's triangles with those a cut may reach last, and how many indices come before them:
 *  only the last ones need the shader that cuts (materials.ts), which costs every pixel it draws. */
export function cutLast(pos: Float32Array, idx: readonly number[], cuts: readonly Cut[]): { index: number[]; clear: number } {
    if (!cuts.length) return { index: [...idx], clear: idx.length };
    const index: number[] = [], near: number[] = [];
    for (let k = 0; k < idx.length; k += 3) {
        const t = [idx[k], idx[k + 1], idx[k + 2]];
        const x = t.reduce((s, v) => s + pos[v * 3], 0) / 3, z = t.reduce((s, v) => s + pos[v * 3 + 2], 0) / 3;
        const r = Math.max(...t.map((v) => Math.hypot(pos[v * 3] - x, pos[v * 3 + 2] - z)));
        (toCuts(cuts, x, z) > r + 0.01 ? index : near).push(...t);
    }
    const clear = index.length;
    for (const v of near) index.push(v);
    return { index, clear };
}

/** The terrain's collider with the trenches and passages (`cuts`) cut out of it: its triangles (metres
 *  wide) are split along a cut until each piece is clear of it or inside it, so the ground beside a
 *  passage, and before its mouth, stays solid. */
export function cutTerrainCollider(pos: Float32Array, idx: number[], cuts: Cut[]): Trimesh {
    const vertices = Array.from(pos), indices: number[] = [];
    const dist = (x: number, z: number) => toCuts(cuts, x, z) + WALL;
    const mid = (a: number, b: number) => vertices.push((vertices[a * 3] + vertices[b * 3]) / 2, (vertices[a * 3 + 1] + vertices[b * 3 + 1]) / 2, (vertices[a * 3 + 2] + vertices[b * 3 + 2]) / 2) / 3 - 1;
    const put = (a: number, b: number, c: number) => {
        const x = (vertices[a * 3] + vertices[b * 3] + vertices[c * 3]) / 3, z = (vertices[a * 3 + 2] + vertices[b * 3 + 2] + vertices[c * 3 + 2]) / 3;
        const r = Math.max(...[a, b, c].map((v) => Math.hypot(vertices[v * 3] - x, vertices[v * 3 + 2] - z))), d = dist(x, z);
        if (d >= r || (r < FINE && d > 0)) { indices.push(a, b, c); return; }
        if (d <= -r || r < FINE) return;
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        put(a, ab, ca); put(ab, b, bc); put(ca, bc, c); put(ab, bc, ca);
    };
    if (!cuts.length) return { vertices: pos.slice(), indices: Uint32Array.from(idx) };
    // most triangles are farther from every cut's box than they are wide: those are kept as they are, and nothing more is asked of them
    const boxes = cuts.map(({ a, b, hw }) => [Math.min(a[0], b[0]) - hw, Math.max(a[0], b[0]) + hw, Math.min(a[1], b[1]) - hw, Math.max(a[1], b[1]) + hw] as const);
    const far = (a: number, b: number, c: number) => {
        const x0 = Math.min(pos[a * 3], pos[b * 3], pos[c * 3]), x1 = Math.max(pos[a * 3], pos[b * 3], pos[c * 3]), z0 = Math.min(pos[a * 3 + 2], pos[b * 3 + 2], pos[c * 3 + 2]), z1 = Math.max(pos[a * 3 + 2], pos[b * 3 + 2], pos[c * 3 + 2]);
        const wide = x1 - x0 + z1 - z0;
        for (const [ax, bx, az, bz] of boxes) if (ax - x1 < wide && x0 - bx < wide && az - z1 < wide && z0 - bz < wide) return false;
        return true;
    };
    for (let k = 0; k < idx.length; k += 3) {
        if (far(idx[k], idx[k + 1], idx[k + 2])) indices.push(idx[k], idx[k + 1], idx[k + 2]);
        else put(idx[k], idx[k + 1], idx[k + 2]);
    }
    return { vertices: Float32Array.from(vertices), indices: Uint32Array.from(indices) };
}
const WALL = 0.2;   // the ground's collider reaches this far into a trench's wall
const FINE = 0.25;  // and is split this small along it
