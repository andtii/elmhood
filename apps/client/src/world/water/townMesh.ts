// A town tile's water surface: its lakes' polygons (townWater.ts) triangulated at their level, one mesh in
// the game's one water material. The ground under the water is lowered (townLakes.ts), so it shows.
import { BufferAttribute, BufferGeometry, Mesh, ShapeUtils, Vector2 } from 'three';
import { lakesOfTile } from './townWater.ts';
import { setLakeRoom, WATER_ORDER, waterMaterial } from './material.ts';

export function buildTownWater(id: string): { object: Mesh; dispose(): void } | null {
    const lakes = lakesOfTile(id);
    if (!lakes?.length) return null;
    const pos: number[] = [], idx: number[] = [];
    for (const l of lakes) {
        const ring = l.ring.map(([x, z]) => new Vector2(x, z)), holes = l.holes.map((h) => h.map(([x, z]) => new Vector2(x, z)));
        const tris = ShapeUtils.triangulateShape(ring, holes), all = [...ring, ...holes.flat()], base = pos.length / 3;
        for (const p of all) pos.push(p.x, l.level, p.y);
        // facing up (+y): triangulateShape winds them in the plane x, z; turn them over if they face down
        for (const [a, b, c] of tris) {
            const A = all[a]!, B = all[b]!, C = all[c]!, up = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) < 0;
            if (up) idx.push(base + a, base + b, base + c); else idx.push(base + a, base + c, base + b);
        }
    }
    if (!idx.length) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3));
    g.setIndex(idx);
    g.computeVertexNormals(); g.computeBoundingSphere(); setLakeRoom(g);
    const m = new Mesh(g, waterMaterial());
    m.renderOrder = WATER_ORDER; m.receiveShadow = true; m.name = `water ${id}`;
    return { object: m, dispose() { g.dispose(); } };
}

/** The shore band (water/lake.ts setShore) of each vertex of a tile's ground mesh, from its grid's (`shore`): the
 *  grid vertex nearest each (the mesh's are the grid's, and a few more where it is cut). */
export function shoreAt(pos: ArrayLike<number>, g: { n: number; step: number; origin: [number, number] }, shore: Float32Array): Float32Array {
    const out = new Float32Array((pos.length / 3) * 2);
    for (let v = 0; v < pos.length / 3; v++) {
        const i = Math.max(0, Math.min(g.n - 1, Math.round((pos[v * 3]! - g.origin[0]) / g.step)));
        const j = Math.max(0, Math.min(g.n - 1, Math.round((pos[v * 3 + 2]! - g.origin[1]) / g.step)));
        out[v * 2] = shore[(j * g.n + i) * 2]!; out[v * 2 + 1] = shore[(j * g.n + i) * 2 + 1]!;
    }
    return out;
}
