// The rings one flies through, and the targets on the ground with their columns of light.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, TorusGeometry } from 'three';
import { CIRCLES, HOOP_R, type Hoop, type Target } from '../goals.ts';
import { NOISE, shared } from './glsl.ts';

export function makeHoopView(all: readonly Hoop[]) {
    const t = new TorusGeometry(HOOP_R, 1.5, 7, 56), g = new InstancedBufferGeometry(); g.setIndex(t.getIndex()); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, t.getAttribute(k)); g.instanceCount = all.length;
    const at = new InstancedBufferAttribute(new Float32Array(all.flatMap((h) => [h.x, h.y, h.z, h.yaw])), 4), hit = new InstancedBufferAttribute(new Float32Array(all.length).fill(-1), 1); g.setAttribute('at', at); g.setAttribute('hit', hit);
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...shared },
        vertexShader: 'attribute vec4 at; attribute float hit; uniform vec3 uEye; uniform float uTime; varying float vU, vA, vF, vH; void main() { float k = hit < 0.0 ? 0.0 : min(1.0, (uTime - hit) / 0.9), c = cos(at.w), s = sin(at.w), d = distance(at.xyz, uEye); mat3 R = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); vec3 q = position * (1.0 + k * 0.9) + normal * d * 0.0012, w = at.xyz + R * q; vU = uv.x; vH = k; vA = (1.0 - k) * (1.0 - smoothstep(6000.0, 9000.0, d)); vF = abs(dot(normalize(R * normal), normalize(w - uEye))); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (w - uEye), 1.0); }',
        fragmentShader: 'uniform float uTime; varying float vU, vA, vF, vH; void main() { float run = pow(0.5 + 0.5 * cos((vU * 6.0 - uTime * 1.1) * 6.2832), 3.0); vec3 c = mix(vec3(1.35, 0.42, 0.03), vec3(3.4, 1.9, 0.55), run) + vec3(1.6, 0.7, 0.2) * vH * 3.0; c += vec3(1.2, 0.5, 0.1) * pow(max(0.0, 1.0 - vF), 2.0); gl_FragColor = vec4(c, vA * 0.95); }',
    });
    const root = new Mesh(g, m); root.frustumCulled = false; root.renderOrder = 44; t.dispose();
    const mark = (i: number, v: number) => { hit.setX(i, v); hit.needsUpdate = true; };
    return { root, take(i: number) { mark(i, shared.uTime.value); }, again() { for (let i = 0; i < all.length; i++) mark(i, -1); }, dispose() { g.dispose(); m.dispose(); } };
}

/** `height` the ground's; painted on it, a little over the grass. */
export function makeTargetView(all: readonly Target[], height: (x: number, z: number) => number) {
    const R = CIRCLES[2][0], RINGS = 9, SEG = 48, pos: number[] = [], on: number[] = [], ix: number[] = [];
    for (const t of all) { const o = pos.length / 3; for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SEG; s++) { const a = s / SEG * Math.PI * 2, q = r / RINGS * (R + 1), x = t.x + Math.cos(a) * q, z = t.z + Math.sin(a) * q; pos.push(x, height(x, z) + 0.35, z); on.push(Math.cos(a) * q, Math.sin(a) * q); if (r < RINGS && s < SEG) { const i = o + r * (SEG + 1) + s; ix.push(i, i + 1, i + SEG + 1, i + 1, i + SEG + 2, i + SEG + 1); } } }
    const flat = new BufferGeometry(); flat.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); flat.setAttribute('on', new BufferAttribute(new Float32Array(on), 2)); flat.setIndex(ix);
    const paint = new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { ...shared },
        vertexShader: 'attribute vec2 on; uniform vec3 uEye; varying vec2 vO; varying float vD; void main() { vO = on; vec3 r = position - uEye; vD = length(r); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * r, 1.0); }',
        fragmentShader: NOISE + `uniform float uTime; varying vec2 vO; varying float vD; void main() { float r = length(vO), e = max(fwidth(r), 0.05), wear = 0.72 + 0.28 * vn(vO * 2.3); float a = smoothstep(${(R + 0.5).toFixed(1)} + e, ${(R + 0.5).toFixed(1)}, r); vec3 c = r < ${CIRCLES[0][0].toFixed(1)} ? vec3(1.0, 0.52, 0.06) : r < ${CIRCLES[1][0].toFixed(1)} ? vec3(1.15, 1.08, 0.98) : vec3(0.52, 0.22, 0.95); float line = 0.0; ${CIRCLES.map(([q]) => `line = max(line, smoothstep(0.35 + e, 0.0, abs(r - ${q.toFixed(1)})));`).join(' ')} float pulse = smoothstep(1.4, 0.0, abs(r - mod(-uTime * 7.0, ${R.toFixed(1)}))); gl_FragColor = vec4(c * wear * 1.3 + vec3(1.0, 0.8, 1.0) * (line * 1.6 + pulse * 0.8), a * (0.78 + 0.2 * line) * (1.0 - smoothstep(3000.0, 5000.0, vD))); }`,
    });
    const col = new InstancedBufferGeometry(); col.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); col.setIndex([0, 1, 2, 0, 2, 3]); col.setAttribute('at', new InstancedBufferAttribute(new Float32Array(all.flatMap((t) => [t.x, t.y, t.z])), 3)); col.instanceCount = all.length;
    const light = new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, uniforms: { ...shared },
        vertexShader: 'attribute vec3 at; uniform vec3 uEye; varying vec2 vP; varying float vA; void main() { vec3 r = at - uEye; float d = length(r.xz), w = 7.0 + d * 0.0022; vec3 s = normalize(vec3(-r.z, 0.0, r.x) + 1e-4); vP = position.xy; vA = smoothstep(40.0, 260.0, d) * (1.0 - smoothstep(9000.0, 14000.0, d)); r += s * position.x * w; r.y += position.y * 420.0; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * r, 1.0); }',
        fragmentShader: 'uniform float uTime; varying vec2 vP; varying float vA; void main() { float a = pow(max(0.0, 1.0 - abs(vP.x)), 2.0) * pow(max(0.0, 1.0 - vP.y), 1.6) * (0.8 + 0.2 * sin(vP.y * 60.0 - uTime * 5.0)); gl_FragColor = vec4(vec3(0.72, 0.36, 1.0) * a * vA * 1.1, 1.0); }',
    });
    const root = new Group(), a = new Mesh(flat, paint), b = new Mesh(col, light); a.frustumCulled = b.frustumCulled = false; a.renderOrder = 14; b.renderOrder = 43; root.add(a, b);
    return { root, dispose() { flat.dispose(); col.dispose(); paint.dispose(); light.dispose(); } };
}
