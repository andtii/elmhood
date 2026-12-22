// The rails, boxes and logs (rails.ts), drawn: half-metre pieces laid end to end along their tops, on legs.
import { InstancedMesh, Matrix4, Vector3, type Mesh, type MeshStandardMaterial } from 'three';
import type { World } from '../features.ts';
import { steepAt, topAt, type Rail } from '../rails.ts';
import { asMade } from './things.ts';

const PIECE = 0.5, LOG = 10, PARTS: Record<Rail['kind'], string[]> = { bar: ['railBar'], box: ['boxTop', 'boxEdge', 'boxSide'], log: ['logBark', 'logEnd'] };

export function makeRailMeshes(w: World, part: (name: string) => Mesh): { meshes: InstancedMesh[]; dispose(): void } {
    const made: { dispose(): void }[] = [], meshes: InstancedMesh[] = [], X = new Vector3(), Y = new Vector3(), Z = new Vector3();
    /** at `s` metres along, as steep as it is there, `long` times as long as made */
    const at = (q: Rail, s: number, m: number, long: number) => {
        X.set(Math.sin(q.yaw), m, Math.cos(q.yaw)).normalize(); Z.set(-Math.cos(q.yaw), 0, Math.sin(q.yaw)); Y.crossVectors(Z, X);
        return new Matrix4().makeBasis(X.clone().multiplyScalar(long), Y, Z).setPosition(q.x + Math.sin(q.yaw) * s, topAt(q, s), q.z + Math.cos(q.yaw) * s);
    };
    const put = (name: string, all: Matrix4[], snow: number) => {
        const m = part(name), t = asMade(m.material as MeshStandardMaterial, { snow }), k = new InstancedMesh(m.geometry, t, all.length);
        all.forEach((a, i) => k.setMatrixAt(i, a)); k.computeBoundingSphere(); meshes.push(k); made.push(t, k);
    };
    for (const kind of ['bar', 'box', 'log'] as const) {
        const l = w.rails.filter((q) => q.kind === kind).flatMap((q) => {
            if (kind === 'log') { const m = steepAt(q, 0); return [at(q, 0, m, (q.len * Math.hypot(1, m)) / LOG)]; }
            const n = Math.round(q.len / PIECE); return Array.from({ length: n }, (_, i) => { const a = (i * q.len) / n, b = ((i + 1) * q.len) / n, m = (topAt(q, b) - topAt(q, a)) / (b - a); return at(q, a, m, ((b - a) * Math.hypot(1, m)) / PIECE); });
        });
        for (const p of PARTS[kind]) put(p, l, kind === 'log' && p === 'logBark' ? 0.5 : 0);
    }
    // (a box hides its legs, and an arched one shows them under its middle)
    put('railLeg', w.rails.filter((q) => q.kind !== 'log').flatMap((q) => { const n = Math.round(q.len / 3); return Array.from({ length: n + 1 }, (_, i) => { const s = 0.3 + ((q.len - 0.6) * i) / n; return new Matrix4().makeRotationY(q.yaw).setPosition(q.x + Math.sin(q.yaw) * s, topAt(q, s) - 0.02, q.z + Math.cos(q.yaw) * s); }); }), 0);
    return { meshes, dispose() { for (const m of made) m.dispose(); } };
}
