// A town tile's water surface: its lakes' polygons (townWater.ts) triangulated at their level, one mesh in
// the game's one water material. The ground under the water is lowered (townLakes.ts), so it shows.
import { BufferAttribute, BufferGeometry, Mesh, ShapeUtils, Vector2 } from 'three';
import { lakesOfTile } from './townWater.ts';
import { WATER_ORDER, waterMaterial } from './material.ts';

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
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new Mesh(g, waterMaterial());
    m.renderOrder = WATER_ORDER; m.receiveShadow = true; m.name = `water ${id}`;
    return { object: m, dispose() { g.dispose(); } };
}
