// A tile's houses are one mesh, so are the things in its gardens, its ground and its streets, and all of a block farther off: one draw call each, but three.js then
// draws all of it as soon as a corner is in the picture, or in the shadow map. So the triangles lie in the index in the
// order of a curve through it (Hilbert's), which seldom goes far off: what is in view is a stretch of it, and
// only that is drawn. Nothing is left out that can be seen.
// Cast no ray at these meshes: three.js' Raycaster goes by what is drawn, so it would miss the rest (the physics has the ground and the houses).
import { N, sortInParts, type Parts } from '../../../../packages/town-kit/src/in-parts.ts';
import { Frustum, Matrix4, type BufferGeometry, type Camera, type Mesh } from 'three';

/** Puts a geometry's triangles in order for `drawInView` (town-kit's in-parts.ts). `upTo`: only so many of its index; what comes after them is a group of its own, always drawn whole. */
export function inParts<T extends BufferGeometry>(g: T, upTo?: number, bands?: readonly number[]): T {
    const parts = sortInParts(g.getAttribute('position').array, g.index!.array as Uint16Array | Uint32Array, upTo, bands);
    g.userData = { parts };   // (the whole of it no longer goes by width: lod.ts)
    return g;
}

const frustum = new Frustum(), toClip = new Matrix4();

/** Whether any of part k may be in the frustum (its planes in the mesh's own frame). */
function mayShow({ low, high }: Parts, k: number): boolean {
    const o = k * 3;
    if (low[o]! > high[o]!) return false;   // (nothing in it)
    for (let i = 0; i < 6; i++) {   // (for every mesh in every picture: nothing is made here)
        const { normal: n, constant } = frustum.planes[i]!;
        if (n.x * (n.x > 0 ? high : low)[o]! + n.y * (n.y > 0 ? high : low)[o + 1]! + n.z * (n.z > 0 ? high : low)[o + 2]! + constant < 0) return false;
    }
    return true;
}

/** The first and the last part of the mesh that may be in view of `camera`; none: the first after the last. */
const seen = { a: 0, b: 0 };
function look(mesh: Mesh, parts: Parts, camera: Camera) {
    frustum.setFromProjectionMatrix(toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld), camera.coordinateSystem, camera.reversedDepth);
    let a = 0, b = N * N - 1;
    while (a <= b && !mayShow(parts, a)) a++;
    while (b > a && !mayShow(parts, b)) b--;
    seen.a = a; seen.b = b;
}

/** Has only the stretch of the mesh drawn that is in view, in the picture and in the shadow map alike. Its geometry is from `inParts`. */
export function drawInView(mesh: Mesh, coarse?: () => boolean) {
    const g = mesh.geometry, parts = g.userData.parts as Parts;
    const end = parts.from[N * N]!;
    const fit = (camera: Camera, group: { start: number } | null) => {
        if (group && group.start >= end) { g.setDrawRange(0, Infinity); return; }
        look(mesh, parts, camera);
        const { a, b } = seen;
        // An optional second band shares bounds but has its own indices.
        const first = coarse?.() ? N * N : 0;
        if (a > b) g.setDrawRange(0, 0); else g.setDrawRange(parts.from[first + a]!, parts.from[first + b + 1]! - parts.from[first + a]!);
    };
    mesh.onBeforeRender = (_r, _s, camera, _g, _m, group) => fit(camera, group as unknown as { start: number } | null);
    mesh.onBeforeShadow = (_r, _o, _c, shadowCamera, _g, _m, group) => fit(shadowCamera, group as unknown as { start: number } | null);
}

/** The same for a mesh of a MeshBuilder's, which is in bands by width and drawn from the widest down to what `drawRange.count` says (lod.ts):
 *  what lies out of view at the beginning of the first band and at the end of the last one drawn is left out. Of its shadow no more than the
 *  first `shadow` indices. The range is put back after each drawing: rays go by it (the walls of shops, places/Shops.tsx). */
export function drawBandsInView(mesh: Mesh, shadow: number) {
    const g = mesh.geometry, range = g.drawRange, { from } = g.userData.parts as Parts, parts = g.userData.parts as Parts, own = mesh.onBeforeRender;
    let whole = Infinity;
    const fit = (camera: Camera, most: number) => {
        whole = range.count;
        const upTo = Math.min(whole, most, from[from.length - 1]!);
        look(mesh, parts, camera);
        const { a, b } = seen;
        let last = from.length - 1 - N * N;
        while (last > 0 && from[last]! >= upTo) last -= N * N;
        range.start = from[a]!;
        range.count = a > b ? 0 : Math.max(0, Math.min(upTo, from[last + b + 1]!) - range.start);
    };
    const back = () => { range.start = 0; range.count = whole; };
    mesh.onBeforeRender = function (...a) { own.apply(this, a); fit(a[2], Infinity); };
    mesh.onAfterRender = back;
    mesh.onBeforeShadow = (_r, _o, _c, shadowCamera) => fit(shadowCamera, shadow);
    mesh.onAfterShadow = back;
}
