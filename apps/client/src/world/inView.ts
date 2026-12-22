// A tile's houses are one mesh, so are the things in its gardens, its ground and its streets, and all of a block farther off: one draw call each, but three.js then
// draws all of it as soon as a corner is in the picture, or in the shadow map. So the triangles lie in the index in the
// order of a curve through it (Hilbert's), which seldom goes far off: what is in view is a stretch of it, and
// only that is drawn. Nothing is left out that can be seen.
// Cast no ray at these meshes: three.js' Raycaster goes by what is drawn, so it would miss the rest (the physics has the ground and the houses).
import { N, sortInParts, type Parts } from './parts.ts';
import { Frustum, Matrix4, type BufferGeometry, type Camera, type Mesh } from 'three';

/** Puts a geometry's triangles in order for `drawInView` (parts.ts). `upTo`: only so many of its index; what comes after them is a group of its own, always drawn whole. */
export function inParts<T extends BufferGeometry>(g: T, upTo?: number): T {
    const parts = sortInParts(g.getAttribute('position').array, g.index!.array as Uint16Array | Uint32Array, upTo);
    g.userData = { parts };   // (the whole of it no longer goes by width: lod.ts)
    return g;
}

const frustum = new Frustum(), toClip = new Matrix4();

/** Whether any of part k may be in the frustum (its planes in the mesh's own frame). */
function mayShow({ from, low, high }: Parts, k: number): boolean {
    if (from[k] === from[k + 1]) return false;
    const o = k * 3;
    for (let i = 0; i < 6; i++) {   // (for every mesh in every picture: nothing is made here)
        const { normal: n, constant } = frustum.planes[i]!;
        if (n.x * (n.x > 0 ? high : low)[o]! + n.y * (n.y > 0 ? high : low)[o + 1]! + n.z * (n.z > 0 ? high : low)[o + 2]! + constant < 0) return false;
    }
    return true;
}

/** Has only the stretch of the mesh drawn that is in view, in the picture and in the shadow map alike. Its geometry is from `inParts`. */
export function drawInView(mesh: Mesh) {
    const g = mesh.geometry, parts = g.userData.parts as Parts;
    const end = parts.from[N * N]!;
    const fit = (camera: Camera, group: { start: number } | null) => {
        if (group && group.start >= end) { g.setDrawRange(0, Infinity); return; }
        frustum.setFromProjectionMatrix(toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld), camera.coordinateSystem, camera.reversedDepth);
        let a = 0, b = N * N - 1;
        while (a <= b && !mayShow(parts, a)) a++;
        while (b > a && !mayShow(parts, b)) b--;
        if (a > b) g.setDrawRange(0, 0); else g.setDrawRange(parts.from[a]!, parts.from[b + 1]! - parts.from[a]!);
    };
    mesh.onBeforeRender = (_r, _s, camera, _g, _m, group) => fit(camera, group as unknown as { start: number } | null);
    mesh.onBeforeShadow = (_r, _o, _c, shadowCamera, _g, _m, group) => fit(shadowCamera, group as unknown as { start: number } | null);
}
