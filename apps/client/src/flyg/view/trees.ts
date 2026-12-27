// The forest near the eye, tree by tree: one drawn shape, put up on the graphics card in every cell of the wood
// (treeOf in glsl.ts), so nothing about them is kept or sent. Further off the ground wears their crowns (ground.ts).
import { Box3, BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, type Camera } from 'three';
import type { Ground } from '../land.ts';
import { LAND } from '../landFile.ts';
import { landGlsl } from './ground.ts';
import { CAST, LIGHT, NOISE, shared, TREE_CELL, TREE_GLSL } from './glsl.ts';

/** Trees along a patch's side, and a patch's side (m). */
const N = 16, PATCH = N * TREE_CELL;

/** Rings round an upright axis: position.x the angle, y how far up (0..1), z which ring; the outline is the shader's. */
function rings(around: number, up: number): BufferGeometry {
    const p: number[] = [], ix: number[] = []; for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) p.push((i / around) * Math.PI * 2, j / up, j);
    for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g;
}

export function makeTrees(g: Ground, near: number, reach: number) {
    const glsl = landGlsl(g), root = new Group(), LODS = [{ from: 0, to: near, around: 9, up: 12, max: 260 }, { from: near, to: reach, around: 5, up: 4, max: 1400 }];
    const sets = LODS.map((l, k) => {
        const shape = rings(l.around, l.up), q = new InstancedBufferGeometry(); q.index = shape.index; q.setAttribute('position', shape.getAttribute('position'));
        const at = new InstancedBufferAttribute(new Float32Array(l.max * 2), 2, false, N * N); at.setUsage(DynamicDrawUsage); q.setAttribute('patch0', at);
        const mat = new ShaderMaterial({
            uniforms: { ...shared, uNear: { value: near } }, defines: { UP: l.up.toFixed(1), LOD: k }, side: 2,
            vertexShader: NOISE + glsl + TREE_GLSL + /* glsl */ `
                attribute vec2 patch0; uniform vec3 uEye; uniform float uStand, uNear, uTime; varying vec3 vW, vN, vC; varying float vA;
                void main() {
                    int i = gl_InstanceID % ${N * N}; vec2 cell = patch0 + vec2(float(i % ${N}), float(i / ${N})); Tree t = treeOf(cell); float d = distance(t.at, uEye.xz);
                    bool here = kindAt(t.at) == 3 && d < uStand * 1.02; 
                    #if LOD == 0
                    here = here && d < uNear;
                    #else
                    here = here && d >= uNear;
                    #endif
                    if (!here) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                    float a = position.x, u = position.y, j = position.z, r, y; float s = h12(cell + 5.0) * 6.28;
                    // a fir: skirts of branches, each hanging out over the next; a birch: one round crown on its stem
                    float saw = fract(u * UP * 0.5 + 0.001), f = mix(1.0, 0.62, step(0.4, saw)); r = pow(1.0 - u, 0.85) * f; y = 0.10 + 0.90 * u - (1.0 - f) * -0.02;
                    if (t.leaf > 0.5) { float v = u * 3.14159; r = pow(sin(v), 0.72) * (0.82 + 0.18 * sin(a * 3.0 + s)); y = 0.24 + 0.76 * (0.5 - 0.5 * cos(v)); }
                    r *= 0.88 + 0.26 * vn(vec2(a * 1.6 + s, u * 7.0 + s)); vec2 q = vec2(cos(a + s), sin(a + s)) * r * t.r * 1.12;
                    float sway = sin(uTime * 1.3 + t.at.x * 0.09 + t.at.y * 0.07) * 0.012 * u * u * t.h; vec3 p = vec3(t.at.x + q.x + sway, landY(t.at) + y * t.h, t.at.y + q.y);
                    vN = normalize(vec3(q.x / t.r, t.leaf > 0.5 ? (y - 0.55) * 2.0 : 0.42, q.y / t.r) + 1e-4); vC = t.col * 1.25; vA = mix(0.30, 1.0, smoothstep(0.0, 0.75, u)) * (t.leaf > 0.5 ? 1.0 : mix(0.72, 1.12, step(0.4, saw)));
                    vW = p; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (p - uEye), 1.0);
                }`,
            fragmentShader: NOISE + LIGHT + CAST + /* glsl */ `varying vec3 vW, vN, vC; varying float vA;
                void main() {
                    vec3 n = normalize(vN); float l = distance(vW, uEye), g = 1.0; if (l < 160.0) g = mix(1.0, 0.62 + 0.76 * vn(vec2(atan(n.z, n.x) * 9.0, vW.y * 3.1)), 1.0 - smoothstep(60.0, 160.0, l));
                    float k = max(0.0, dot(n, uSun)), thru = pow(max(0.0, dot(normalize(vW - uEye), uSun)), 4.0) * 0.5;
                    gl_FragColor = vec4(haze(vC * g * (SUNLIGHT * (k + thru) * vA * castAt(vW) + SHADE * (0.42 + 0.42 * n.y) * vA), vW), 1.0);
                }`,
        });
        const mesh = new Mesh(q, mat); mesh.frustumCulled = false; mesh.renderOrder = k ? 4 : 1; root.add(mesh); return { ...l, q, at, mat, mesh, n: 0 };
    });
    // which patches have wood at all: asked once each
    const wood = new Map<number, boolean>(), has = (i: number, j: number) => { const key = i * 100003 + j; let w = wood.get(key); if (w === undefined) { w = false; for (let b = 0; b < 8 && !w; b++) for (let a = 0; a < 8 && !w; a++) w = g.kind((i + (a + 0.5) / 8) * PATCH, (j + (b + 0.5) / 8) * PATCH) === LAND.forest; if (wood.size > 40000) wood.clear(); wood.set(key, w); } return w; };
    const fr = new Frustum(), M = new Matrix4(), box = new Box3();
    return {
        root, get count() { return sets.map((s) => s.n * N * N); },
        update(cam: Camera) {
            const e = cam.position, r = Math.ceil(reach / PATCH), ci = Math.floor(e.x / PATCH), cj = Math.floor(e.z / PATCH); fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const s of sets) s.n = 0;
            const y = g.height(e.x, e.z), low = e.y - y < 6000; if (low) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
                const x = (ci + i) * PATCH, z = (cj + j) * PATCH, dx = Math.max(x - e.x, 0, e.x - x - PATCH), dz = Math.max(z - e.z, 0, e.z - z - PATCH), d0 = Math.hypot(dx, dz), d1 = Math.hypot(Math.max(Math.abs(x - e.x), Math.abs(x + PATCH - e.x)), Math.max(Math.abs(z - e.z), Math.abs(z + PATCH - e.z)));
                if (d0 > reach || !has(ci + i, cj + j)) continue;
                const h = g.height(x + PATCH / 2, z + PATCH / 2); box.min.set(x - 3, h - 12, z - 3); box.max.set(x + PATCH + 3, h + 30, z + PATCH + 3); if (!fr.intersectsBox(box)) continue;
                for (const s of sets) if (d0 < s.to && d1 >= s.from && s.n < s.max) { s.at.setXY(s.n++, (ci + i) * N, (cj + j) * N); }
            }
            for (const s of sets) { s.at.clearUpdateRanges(); s.at.addUpdateRange(0, s.n * 2); s.at.needsUpdate = true; s.q.instanceCount = s.n * N * N; s.mesh.visible = s.n > 0; }
        },
        dispose() { for (const s of sets) { s.q.dispose(); s.mat.dispose(); } },
    };
}
