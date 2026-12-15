// Level crossings in a town tile: where one of its roads (one without heights of its own: no bridge, no
// underpass) meets a track at the rails' height. The pipeline grades the ground there to the rail's top
// (tools/pipeline/src/rail.ts), and the road lies ROAD_LIFT over it, so the rails were under the asphalt;
// here the ground is set as the light ground's crossings have it (light/crossings.ts: the road 4 cm under
// the rails' top), and the tile's track gets the panels between the rails and the signs at the road.

import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { crossingGround, crossingsOf, panelMesh, signMesh, signsOf, type CrossLine, type Crossing, type SignOut } from '../light/crossings.ts';
import type { RailData } from './railData.ts';

/** Where the line stands more than this over or under the ground (m), a road meeting it isn't at its level. */
const LEVEL = 2;
/** The panels over the ground (m: over the road's own ROAD_LIFT). */

/** The tracks of `data` within `margin` m of the tile, as segments x, y, z, x, y, z… */
function railSegs(t: GenTile, data: RailData, margin = 60): number[] {
    const { minX, maxX, minZ, maxZ } = t.bounds, out: number[] = [];
    for (const e of data.edges) for (let k = 0; k + 1 < e.pts.length; k++) {
        const a = e.pts[k]!, b = e.pts[k + 1]!;
        if (Math.max(a[0], b[0]) < minX - margin || Math.min(a[0], b[0]) > maxX + margin
            || Math.max(a[2], b[2]) < minZ - margin || Math.min(a[2], b[2]) > maxZ + margin) continue;
        out.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
    return out;
}

/** The level crossings in and round tile `t` (its roads, `data`'s tracks), its ground as it is in `t`. */
export function tileCrossings(t: GenTile, data: RailData): Crossing[] {
    // a light cell's track (light/: it has no roads of a tile and lays its own crossings) has none here
    if (!Array.isArray(t.roads) || !t.roads.length || !t.terrain?.length) return [];
    const segs = railSegs(t, data);
    if (!segs.length) return [];
    const g = t.terrain[0]!;
    const lines: CrossLine[] = [];
    for (const r of t.roads as (GenTile['roads'][0] & { h?: number[]; oneway?: boolean })[]) {
        if (r.h || r.pts.length < 2) continue;
        lines.push({ pts: r.pts as [number, number][], w: r.width, kind: r.kind, oneway: !!r.oneway });
    }
    const { minX, minZ } = t.bounds;
    return crossingsOf(lines, segs, (x, z, top) => Math.abs(top - sampleGrid(g, x, z)) <= LEVEL, minX, minZ, t.bounds.maxX - minX, 20);
}

/** Tile `t` with its ground set at its level crossings (a copy of the heights; `t` as it is without any). */
export function withCrossings(t: GenTile, data: RailData | null | undefined): GenTile {
    if (!data) return t;
    const cs = tileCrossings(t, data);
    if (!cs.length) return t;
    const g = t.terrain[0]!, [x0, z0] = g.origin as [number, number], heights = Float32Array.from(g.heights as ArrayLike<number>);
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
        const k = j * g.n + i;
        heights[k] = crossingGround(cs, x0 + i * g.step, z0 + j * g.step, heights[k]!);
    }
    return { ...t, terrain: [{ ...g, heights: heights as unknown as number[] }, ...t.terrain.slice(1)] };
}

const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
/** The panels and signs of tile `t`'s level crossings, one mesh, or null: a panel is drawn by the tile its track's
 *  crossing point is in, a sign by the tile it stands in. */
export function crossingMesh(t: GenTile, data: RailData): Mesh | null {
    const cs = tileCrossings(t, data);
    if (!cs.length) return null;
    const g = t.terrain[0]!, { minX, maxX, minZ, maxZ } = t.bounds;
    const inTile = (x: number, z: number) => x >= minX && x < maxX && z > minZ && z <= maxZ;
    const o: SignOut = { pos: [], nrm: [], col: [], tuv: [], srf: [], idx: [] };
    for (const c of cs) {
        panelMesh(o, c, (k) => inTile(c.tracks[k]!.x, c.tracks[k]!.z));
        for (const s of signsOf(c)) if (inTile(s.x, s.z)) signMesh(o, s, sampleGrid(g, s.x, s.z));
    }
    if (!o.idx.length) return null;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(o.pos, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(o.nrm, 3));
    geo.setAttribute('color', new Float32BufferAttribute(o.col, 3));
    geo.setIndex(o.idx);
    geo.computeBoundingSphere();
    const m = new Mesh(geo, material);
    m.name = 'level-crossings'; m.castShadow = true; m.receiveShadow = true;
    return m;
}
