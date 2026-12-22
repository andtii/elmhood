// A tile's houses are one mesh, so are the things in its gardens, and its streets: one draw call each, but three.js then
// draws all of it as soon as a corner is in the picture, or in the shadow map. So the triangles lie in the index in the
// order of a curve through the tile (Hilbert's), which seldom goes far off: what is in view is a stretch of it, and
// only that is drawn. Nothing is left out that can be seen.
// Cast no ray at these meshes: three.js' Raycaster goes by what is drawn, so it would miss the rest (the physics has the ground and the houses).
import { Frustum, Matrix4, type BufferGeometry, type Camera, type Mesh } from 'three';

/** The mesh is cut into so many parts each way. */
const N = 8;

/** Where each part of a mesh begins in its index (and where the last one ends), and the box round each: x, y, z at least and at most. */
export type Parts = { from: Uint32Array; low: Float32Array; high: Float32Array };

/** Which part along the curve the cell at (x, z) of N x N is: ALONG[x * N + z]. */
const ALONG = Uint8Array.from({ length: N * N }, (_, i) => {
    let x = Math.floor(i / N), z = i % N, d = 0;
    for (let s = N / 2; s > 0; s /= 2) {
        const rx = x & s ? 1 : 0, rz = z & s ? 1 : 0;
        d += s * s * ((3 * rx) ^ rz);
        if (!rz) { if (rx) { x = N - 1 - x; z = N - 1 - z; } [x, z] = [z, x]; }
    }
    return d;
});

/** Puts a geometry's triangles in order by the part they lie in, those of a part as they came (a MeshBuilder's widest first), and notes the parts for `drawInView`. Pure. */
export function inParts<T extends BufferGeometry>(g: T): T {
    // (plain loops: tens of thousands of triangles a tile)
    const p = g.getAttribute('position').array, now = g.index!.array, old = now.slice(), n = old.length / 3;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
        const x = p[i]!, z = p[i + 2]!;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const kx = N / (x1 - x0 || 1) / 3, kz = N / (z1 - z0 || 1) / 3;
    const part = new Uint8Array(n), from = new Uint32Array(N * N + 1), low = new Float32Array(N * N * 3).fill(Infinity), high = new Float32Array(N * N * 3).fill(-Infinity);
    for (let t = 0; t < n; t++) {
        const a = old[t * 3]! * 3, b = old[t * 3 + 1]! * 3, c = old[t * 3 + 2]! * 3;
        const x = Math.min(N - 1, Math.floor((p[a]! + p[b]! + p[c]! - 3 * x0) * kx)), z = Math.min(N - 1, Math.floor((p[a + 2]! + p[b + 2]! + p[c + 2]! - 3 * z0) * kz));
        const k = ALONG[x * N + z]!;
        part[t] = k;
        from[k + 1]! += 3;
        for (let i = 0; i < 3; i++) {
            const u = p[a + i]!, v = p[b + i]!, w = p[c + i]!, o = k * 3 + i;
            low[o] = Math.min(low[o]!, u, v, w);
            high[o] = Math.max(high[o]!, u, v, w);
        }
    }
    for (let k = 0; k < N * N; k++) from[k + 1]! += from[k]!;
    const next = from.slice();
    for (let t = 0; t < n; t++) {
        const o = next[part[t]!]!;
        next[part[t]!] = o + 3;
        now[o] = old[t * 3]!; now[o + 1] = old[t * 3 + 1]!; now[o + 2] = old[t * 3 + 2]!;
    }
    g.userData = { parts: { from, low, high } satisfies Parts };   // (the whole of it no longer goes by width: lod.ts)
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
    const fit = (camera: Camera) => {
        frustum.setFromProjectionMatrix(toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld), camera.coordinateSystem, camera.reversedDepth);
        let a = 0, b = N * N - 1;
        while (a <= b && !mayShow(parts, a)) a++;
        while (b > a && !mayShow(parts, b)) b--;
        if (a > b) g.setDrawRange(0, 0); else g.setDrawRange(parts.from[a]!, parts.from[b + 1]! - parts.from[a]!);
    };
    mesh.onBeforeRender = (_r, _s, camera) => fit(camera);
    mesh.onBeforeShadow = (_r, _o, _c, shadowCamera) => fit(shadowCamera);
}
