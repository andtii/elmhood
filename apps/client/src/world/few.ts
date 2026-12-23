// What stands about in many places and is drawn as one instanced mesh (a tile's benches, its lamps, the bicycles in its stands): only the ones in
// view are drawn, and only those whose shadow falls in the shadow map throw one. In one list, so in the same draw calls as before.
import { Vector3, type InstancedMesh } from 'three';
import { inView, mayBeInView, mayThrow } from './asSeen.ts';
import { firstThrow } from './nearShadows.ts';

/** To call when all of the mesh's things are in their places, where the world's middle is the mesh's own: has only the ones needed drawn from
 *  now on, those that throw a shadow first, until what it gives is called. Put them anew: call that, fill the mesh, and call this again. */
export function onlySeen(mesh: InstancedMesh): () => void {
    const fit = instanceView(mesh, mayBeInView, mesh.count);
    fit.capture();
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    const all = mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld), { x, y, z } = all.center;
    return inView(() => fit.show(mayBeInView(x, y, z, all.radius), mesh.castShadow && mayThrow(x, y, z, all.radius)));
}

/** Save a set of placements and compact them in place as the view changes. A moving patch
 *  (the lake bed) can refill the same buffers and capture again without allocating. */
export function instanceView(mesh: InstancedMesh, sees: typeof mayBeInView, capacity = mesh.instanceMatrix.count) {
    const matrix = mesh.instanceMatrix, colour = mesh.instanceColor;
    const matrices = new Float32Array(capacity * 16), colours = colour ? new Float32Array(capacity * 3) : null;
    const ball = new Float32Array(capacity * 4), first = new Uint8Array(capacity);
    const g = mesh.geometry, v = new Vector3(), m = mesh.matrixWorld.clone();
    if (!g.boundingSphere) g.computeBoundingSphere();
    let n = 0, to = 0, same = true;
    // which are in the mesh now, those that throw a shadow first
    const now = new Uint16Array(capacity);
    let throwing = 0, count = -1;
    firstThrow(mesh, () => throwing);
    function capture() {
        n = mesh.count;
        count = -1;
        for (let i = 0; i < n * 16; i++) matrices[i] = matrix.array[i]!;
        if (colour && colours) for (let i = 0; i < n * 3; i++) colours[i] = colour.array[i]!;
        for (let i = 0; i < n; i++) {
            m.fromArray(matrices, i * 16);
            v.copy(g.boundingSphere!.center).applyMatrix4(m).toArray(ball, i * 4);
            ball[i * 4 + 3] = g.boundingSphere!.radius * m.getMaxScaleOnAxis();
        }
    }
    function put(i: number) {
        if (now[to] !== i) { now[to] = i; same = false; }
        to++;
    }
    const placements = { start: 0, count: 0 }, tones = { start: 0, count: 0 };
    function upload(a: typeof matrix, range: typeof placements, size: number) {
        range.count = to * size;
        a.clearUpdateRanges();
        a.updateRanges.push(range);
        a.needsUpdate = true;
    }
    function show(any = true, some = false) {
        to = 0; same = count >= 0;
        first.fill(0);
        if (some) for (let i = 0, o = 0; i < n; i++, o += 4) if (mayThrow(ball[o]!, ball[o + 1]!, ball[o + 2]!, ball[o + 3]!)) { first[i] = 1; put(i); }
        throwing = to;
        if (any) for (let i = 0, o = 0; i < n; i++, o += 4) if (!first[i] && sees(ball[o]!, ball[o + 1]!, ball[o + 2]!, ball[o + 3]!)) put(i);
        if (same && to === count) return;
        const had = same ? Math.max(0, count) : 0;   // (fewer of the same, or a few more that were there before: they lie where they lay)
        mesh.count = count = to;
        mesh.visible = to > 0;
        if (same && to <= had) return;
        for (let k = 0; k < to; k++) {
            const i = now[k]!;
            for (let c = 0; c < 16; c++) matrix.array[k * 16 + c] = matrices[i * 16 + c]!;
            if (colour && colours) for (let c = 0; c < 3; c++) colour.array[k * 3 + c] = colours[i * 3 + c]!;
        }
        if (to) {
            upload(matrix, placements, 16);
            if (colour) upload(colour, tones, 3);
        }
    }
    return { capture, show };
}
