// Tree trunks as static colliders: closed-top hexagonal prisms, merged into one trimesh per tile
// (world/nature/placement.ts sizes the trunks; tileMeshes.ts adds the trimesh to the tile's
// colliders). Not one primitive per tree: Rapier's world step grows with the number of
// colliders (8 843 capsules on the 3x3 tiles round the densest forest cost ~6 ms a step, the
// trimesh nothing measurable; tileColliders.test.ts, PHYS_BENCH=1). A trimesh's triangles live
// in its own tree, queried only where something is. Fast loose props (balls) use CCD, so they
// don't tunnel into the hollow prisms.

export const SIDES = 6;
/** Triangles per trunk: two per side, and a fan over the top. */
export const TRUNK_TRIANGLES = SIDES * 2 + SIDES - 2;

/** `trunks`: flat [x, yBottom, z, radius, height] per tree. The prism's flat sides touch the
 *  radius (circumscribed); the bottom is open (it is in the ground). */
export function trunkTrimesh(trunks: Float32Array): { vertices: Float32Array; indices: Uint32Array } {
    const n = trunks.length / 5;
    const vertices = new Float32Array(n * SIDES * 2 * 3);
    const indices = new Uint32Array(n * TRUNK_TRIANGLES * 3);
    const k = 1 / Math.cos(Math.PI / SIDES);
    let v = 0, ix = 0;
    for (let t = 0; t < n; t++) {
        const x = trunks[t * 5], y0 = trunks[t * 5 + 1], z = trunks[t * 5 + 2], r = trunks[t * 5 + 3] * k, y1 = y0 + trunks[t * 5 + 4];
        const base = v / 3;
        for (let i = 0; i < SIDES; i++) {
            const a = (i / SIDES) * Math.PI * 2, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
            vertices[v++] = cx; vertices[v++] = y0; vertices[v++] = cz;
            vertices[v++] = cx; vertices[v++] = y1; vertices[v++] = cz;
        }
        for (let i = 0; i < SIDES; i++) { // walls, facing outward
            const b0 = base + i * 2, t0 = b0 + 1, b1 = base + ((i + 1) % SIDES) * 2, t1 = b1 + 1;
            indices[ix++] = b0; indices[ix++] = t1; indices[ix++] = b1;
            indices[ix++] = b0; indices[ix++] = t0; indices[ix++] = t1;
        }
        for (let i = 1; i < SIDES - 1; i++) { // top, facing up
            indices[ix++] = base + 1; indices[ix++] = base + (i + 1) * 2 + 1; indices[ix++] = base + i * 2 + 1;
        }
    }
    return { vertices, indices };
}
