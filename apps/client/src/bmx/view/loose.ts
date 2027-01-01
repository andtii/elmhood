// The furniture that flies (loose.ts), drawn: one picture for each kind and colour, however many there are, and a soft
// dark spot on the floor under each.
import { BufferAttribute, BufferGeometry, CircleGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, type Material } from 'three';
import type { Level } from '../level.ts';
import { SHAPE, type Furniture, type Piece } from '../loose.ts';
import { Build, type P } from './build.ts';
import { KIND } from './glsl.ts';
import { chair } from './things.ts';

function model(kind: Piece['kind'], tint: string): BufferGeometry {
    const b = new Build(), s = SHAPE[kind].mid, M = new Matrix4(), circle = (r: number, y: number): P[] => Array.from({ length: 21 }, (_, i) => { const t = (i / 20) * Math.PI * 2; return [Math.cos(t) * r, y, Math.sin(t) * r] as const; });
    if (kind === 'chair') { b.add(chair(tint, KIND.smooth, 0.45), M.makeScale(0.76, 0.76, 0.76).setPosition(0, -s, 0)); b.as(KIND.smooth, tint, 0.45); b.pipe(circle(0.185, 0.3 - s), 0.011, 5, false); }
    else if (kind === 'stool') { b.as(KIND.smooth, tint, 0.45); b.pipe([[0, 0.48 - s, 0], [0, 0.52 - s, 0]], 0.18, 18); for (const x of [-1, 1]) for (const z of [-1, 1]) b.pipe([[x * 0.1, 0.48 - s, z * 0.1], [x * 0.18, -s, z * 0.18]], 0.016, 6); b.pipe(circle(0.16, 0.2 - s), 0.01, 5, false); }
    else { b.as(KIND.smooth, tint, 0.5); b.pipe([[0, 0.71 - s, 0], [0, 0.74 - s, 0]], 0.36, 24); b.pipe([[0, 0.3 - s, 0], [0, 0.71 - s, 0]], 0.03, 10); for (const x of [-1, 1]) for (const z of [-1, 1]) b.pipe([[0, 0.42 - s, 0], [x * 0.12, 0.3 - s, z * 0.12], [x * 0.26, -s, z * 0.26]], 0.018, 7); }
    return b.done();
}
/** Soft dark spots on the floor, `n` of them at most, each a matrix's own size (1 m across). */
export function makeSpots(n: number): InstancedMesh<BufferGeometry, ShaderMaterial> {
    const disc = new CircleGeometry(0.5, 14).rotateX(-Math.PI / 2); disc.setAttribute('k', new BufferAttribute(Float32Array.from({ length: disc.getAttribute('position').count }, (_, i) => (i ? 0 : 1)), 1));
    const m = new InstancedMesh<BufferGeometry, ShaderMaterial>(disc, new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float k; varying float v; void main() { v = k; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float v; void main() { gl_FragColor = vec4(0.02, 0.018, 0.02, 0.62 * v * v * (3.0 - 2.0 * v)); }' }), n); m.frustumCulled = false; m.renderOrder = 6; return m;
}
const M = new Matrix4(), Q = new Quaternion(), V = new Vector3(), ONE = new Vector3(1, 1, 1);
export class LooseView {
    readonly root = new Group(); private sets: { mesh: InstancedMesh; of: Piece[] }[] = []; private spots: InstancedMesh<BufferGeometry, ShaderMaterial>;
    constructor(private f: Furniture, private level: Level, mat: Material) {
        const by = new Map<string, Piece[]>(); for (const p of f.pieces) { const k = `${p.kind} ${p.home.tint}`; by.set(k, [...(by.get(k) ?? []), p]); }
        for (const of of by.values()) { const mesh = new InstancedMesh(model(of[0]!.kind, of[0]!.home.tint), mat, of.length); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; this.root.add(mesh); this.sets.push({ mesh, of }); }
        this.spots = makeSpots(f.pieces.length); this.root.add(this.spots); this.update();
    }
    update() {
        if (!this.f.moved) return; this.f.moved = false;
        for (const s of this.sets) { s.of.forEach((p, i) => s.mesh.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.set(...p.q), ONE))); s.mesh.instanceMatrix.needsUpdate = true; }
        this.f.pieces.forEach((p, i) => { const g = this.level.ground(p.x, p.z, p.y, 0.1), up = p.y - g.h, k = g.b ? Math.max(0, 1 - up / 2.4) * SHAPE[p.kind].reach * 3.4 : 0; this.spots.setMatrixAt(i, M.makeScale(k, 1, k).setPosition(p.x, g.h + 0.012, p.z)); }); this.spots.instanceMatrix.needsUpdate = true;
    }
    dispose() { for (const s of this.sets) { s.mesh.geometry.dispose(); s.mesh.dispose(); } this.spots.geometry.dispose(); this.spots.material.dispose(); this.spots.dispose(); }
}
