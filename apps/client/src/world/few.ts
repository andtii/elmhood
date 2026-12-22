// What stands about in many places and is drawn as one instanced mesh (a tile's benches, its lamps, the bicycles in its stands): only the ones in
// view are drawn, and only those whose shadow falls in the shadow map throw one. In one list, so in the same draw calls as before.
import { Vector3, type InstancedMesh } from 'three';
import { inView, mayBeInView, mayThrow } from './asSeen.ts';
import { firstThrow } from './nearShadows.ts';

/** To call when all of the mesh's things are in their places, where the world's middle is the mesh's own: has only the ones needed drawn from
 *  now on, those that throw a shadow first, until what it gives is called. Put them anew: call that, fill the mesh, and call this again. */
export function onlySeen(mesh: InstancedMesh): () => void {
    const n = mesh.count, matrix = mesh.instanceMatrix, colour = mesh.instanceColor, throws = mesh.castShadow;
    const matrices = matrix.array.slice(0, n * 16), colours = colour?.array.slice(0, n * 3), ball = new Float32Array(n * 4), first = new Uint8Array(n);
    const g = mesh.geometry, v = new Vector3();
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();   // (round all of them)
    const m = mesh.matrixWorld.clone();
    for (let i = 0; i < n; i++) {
        m.fromArray(matrices, i * 16);
        v.copy(g.boundingSphere!.center).applyMatrix4(m).toArray(ball, i * 4);
        ball[i * 4 + 3] = g.boundingSphere!.radius * m.getMaxScaleOnAxis();
    }
    const all = mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld), { x, y, z } = all.center;
    // which are in the mesh now, those that throw a shadow first
    const now = new Uint16Array(n);
    let throwing = 0, count = -1;
    firstThrow(mesh, () => throwing);
    return inView(() => {
        let to = 0, same = true;
        const put = (i: number) => { if (now[to] !== i) { now[to] = i; same = false; } to++; };
        // (most tiles are neither in view nor near enough: nothing in them is looked at)
        const some = throws && mayThrow(x, y, z, all.radius), any = mayBeInView(x, y, z, all.radius);
        first.fill(0);
        if (some) for (let i = 0, o = 0; i < n; i++, o += 4) if (mayThrow(ball[o]!, ball[o + 1]!, ball[o + 2]!, ball[o + 3]!)) { first[i] = 1; put(i); }
        throwing = to;
        if (any) for (let i = 0, o = 0; i < n; i++, o += 4) if (!first[i] && mayBeInView(ball[o]!, ball[o + 1]!, ball[o + 2]!, ball[o + 3]!)) put(i);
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
        for (const [a, size] of colour ? [[matrix, 16], [colour, 3]] as const : [[matrix, 16]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, to * size); a.needsUpdate = to > 0; }
    });
}
