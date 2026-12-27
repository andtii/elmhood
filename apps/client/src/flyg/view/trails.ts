// What speed looks like: a ribbon of thin cloud after each wing tip, and specks of light in the air that rush by.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { NOISE, shared } from './glsl.ts';

/** `n` ribbons, each through the last `LONG` places its end was at. */
export function makeTrails(n: number) {
    const LONG = 56, g = new BufferGeometry(), at = new Float32Array(n * LONG * 2 * 3), on = new Float32Array(n * LONG * 2 * 3), like = new Float32Array(n * LONG * 2 * 3), ix: number[] = [];
    for (let k = 0; k < n; k++) for (let i = 0; i < LONG; i++) { const a = (k * LONG + i) * 2; if (i < LONG - 1) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const A = new BufferAttribute(at, 3).setUsage(DynamicDrawUsage), B = new BufferAttribute(on, 3).setUsage(DynamicDrawUsage), C = new BufferAttribute(like, 3).setUsage(DynamicDrawUsage); g.setAttribute('position', A); g.setAttribute('next', B); g.setAttribute('like', C); g.setIndex(ix);
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, uniforms: { ...shared, tint: { value: new Vector3(1.7, 1.55, 1.6) }, wide: { value: 0.3 } },
        vertexShader: 'attribute vec3 next, like; uniform vec3 uEye; uniform float wide; varying vec3 vL; void main() { vec3 d = next - position, r = position - uEye, s = cross(d, r); s /= max(length(s), 1e-4); float w = wide * (1.0 + like.x * 3.5) + length(r) * 0.0006; vL = like; vL.z *= smoothstep(6.0, 30.0, length(r)); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (r + s * like.y * w), 1.0); }',
        fragmentShader: 'uniform vec3 tint; varying vec3 vL; void main() { float a = (1.0 - vL.y * vL.y) * (1.0 - vL.x) * smoothstep(0.0, 0.04, vL.x) * vL.z; gl_FragColor = vec4(tint, max(0.0, a) * 0.42); }',
    });
    const root = new Mesh(g, m); root.frustumCulled = false; root.renderOrder = 38; const pts = Array.from({ length: n * LONG }, () => ({ x: 0, y: 0, z: 0, k: 0 })); let last = 0, live = false;
    return {
        root,
        /** as wide as `w` m where they begin, coloured `r`, `g`, `b` */
        look(w: number, r: number, gr: number, b: number) { m.uniforms.wide!.value = w; (m.uniforms.tint!.value as Vector3).set(r, gr, b); },
        cut() { live = false; root.visible = false; },
        /** The ends are at `ends` now, `k` 0..1 how thick; `t` the time. */
        add(ends: readonly Vector3[], k: number, t: number) {
            const all = !live, put = all || t - last > 0.028; if (put) last = t; live = root.visible = true;
            for (let j = 0; j < n; j++) {
                const o = j * LONG, e = ends[j]!; if (all) for (let i = 0; i < LONG; i++) Object.assign(pts[o + i]!, { x: e.x, y: e.y, z: e.z, k: 0 });
                if (put) { const q = pts[o + LONG - 1]!; for (let i = LONG - 1; i > 0; i--) pts[o + i] = pts[o + i - 1]!; pts[o] = q; } Object.assign(pts[o]!, { x: e.x, y: e.y, z: e.z, k });
                for (let i = 0; i < LONG; i++) { const p = pts[o + i]!, q = pts[o + Math.min(LONG - 1, i + 1)]!, b = i === LONG - 1 ? pts[o + i - 1]! : p, u = i / (LONG - 1); for (let s = 0; s < 2; s++) { const c = ((o + i) * 2 + s) * 3; at[c] = p.x; at[c + 1] = p.y; at[c + 2] = p.z; on[c] = p.x + q.x - b.x; on[c + 1] = p.y + q.y - b.y; on[c + 2] = p.z + q.z - b.z; like[c] = u; like[c + 1] = s * 2 - 1; like[c + 2] = p.k; } }
            }
            A.needsUpdate = B.needsUpdate = C.needsUpdate = true;
        },
        dispose() { g.dispose(); m.dispose(); },
    };
}

/** Specks in the air, in a box round the eye that they come back into on its other side; drawn out by the speed. */
export function makeSpecks(n: number) {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, uniforms: { ...shared, way: { value: new Vector3() }, k: { value: 0 }, box: { value: 90 } },
        vertexShader: NOISE + /* glsl */ `uniform vec3 uEye, way; uniform float k, box; varying vec2 vP; varying float vA; void main() {
            float i = float(gl_InstanceID); vec3 h = vec3(h12(vec2(i, 1.7)), h12(vec2(i, 5.1)), h12(vec2(i, 9.3))), r = (fract(h - uEye / box) - 0.5) * box; float l = length(way), d = length(r); vec3 u = way / max(l, 1e-3), s = cross(u, r); s /= max(length(s), 1e-3);
            r += u * position.y * l * 0.022 + s * position.x * (0.018 + d * 0.0007); vP = position.xy; vA = k * smoothstep(box * 0.5, box * 0.25, d) * smoothstep(3.0, 9.0, d); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * r, 1.0); }`,
        fragmentShader: 'varying vec2 vP; varying float vA; void main() { gl_FragColor = vec4(vec3(1.0, 0.88, 0.92) * max(0.0, 1.0 - abs(vP.x)) * max(0.0, sin(vP.y * 3.1416)) * vA, 1.0); }',
    });
    const root = new Mesh(g, m); root.frustumCulled = false; root.renderOrder = 42;
    return { root, set(vx: number, vy: number, vz: number, k: number, box: number) { (m.uniforms.way!.value as Vector3).set(vx, vy, vz); m.uniforms.k!.value = k; m.uniforms.box!.value = box; root.visible = k > 0.01; }, dispose() { g.dispose(); m.dispose(); } };
}
