// What hangs in the air: the clouds one flies through, and the star spores.
import { AdditiveBlending, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { Spore } from '../spores.ts';
import { LIGHT, NOISE, shared } from './glsl.ts';

const square = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const TURN = 'vec3 rel = c - uEye; gl_Position = projectionMatrix * (vec4(mat3(viewMatrix) * rel, 1.0) + vec4(position.xy * s, 0.0, 0.0));';

/** Clouds in squares of 1500 m round the eye, `n` puffs each, drifting; the same place has always the same cloud. */
export function makeClouds(reach: number, n: number) {
    const g = square(), side = reach * 2 + 1; g.instanceCount = side * side * n;
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...shared },
        vertexShader: NOISE + /* glsl */ `uniform vec3 uEye, uSun; uniform float uTime; varying vec2 vP; varying vec3 vC; varying float vA, vS, vSun;
            void main() {
                int i = gl_InstanceID / ${n}, k = gl_InstanceID % ${n}; vec2 drift = uTime * vec2(-7.0, -3.0), cell = floor((uEye.xz - drift) / 1500.0) + vec2(float(i % ${side}), float(i / ${side})) - ${reach}.0; vec2 h = h22(cell + 13.0), q = h22(cell * 3.0 + float(k)), e = h22(cell + float(k) * 7.7);
                float big = 0.6 + 0.9 * h12(cell + 4.0), s = (75.0 + 95.0 * e.x) * big; vec2 at = (cell + 0.15 + 0.7 * h) * 1500.0 + (q - 0.5) * vec2(620.0, 420.0) * big + drift; vec3 c = vec3(at.x, 520.0 + 380.0 * h.y + (e.y - 0.35) * 90.0 * big, at.y);
                float d = distance(c, uEye); vA = step(0.42, h12(cell + 90.0)) * smoothstep(s * 0.18, s * 1.15, d) * (1.0 - smoothstep(${(reach * 1500 - 900).toFixed(1)}, ${(reach * 1500).toFixed(1)}, d)); vP = position.xy; vC = c; vS = e.x * 40.0 + float(k); vSun = 0.5 + 0.5 * (e.y - 0.35);
                if (vA <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } ${TURN}
            }`,
        fragmentShader: NOISE + LIGHT + /* glsl */ `varying vec2 vP; varying vec3 vC; varying float vA, vS, vSun;
            void main() { float r = length(vP); if (r > 1.0) discard; float n1 = vn(vP * 5.1 + vS), n = vn(vP * 2.3 + vS) * 0.6 + n1 * 0.4, a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.85) * vA * 0.62; if (a < 0.01) discard; 
                // (its round side towards the sun, with the billows' own light and shade: the noise a little nearer the sun)
                vec3 sv = mat3(viewMatrix) * uSun; float n2 = vn((vP + sv.xy * 0.16) * 2.3 + vS) * 0.6 + n1 * 0.4, k = dot(vec3(vP, sqrt(max(0.0, 1.0 - r * r))), sv), up = clamp(0.48 + 0.34 * k + 0.20 * vP.y + (n - n2) * 1.9 + (n - 0.5) * 0.3, 0.0, 1.0);
                vec3 c = mix(vec3(0.62, 0.66, 0.92), vec3(1.75, 1.42, 1.22), up * (0.6 + 0.6 * vSun)); c += vec3(1.2, 0.7, 0.4) * pow(max(0.0, dot(normalize(vC - uEye), uSun)), 6.0) * 0.6; gl_FragColor = vec4(haze(c, vC), a); }`,
    });
    const root = new Mesh(g, m); root.frustumCulled = false; root.renderOrder = 40; return { root, dispose() { g.dispose(); m.dispose(); } };
}

/** The spores: each a violet light that breathes; seen from afar as a point, and bursting when caught. */
export function makeSporeView(all: readonly Spore[]) {
    const g = square(), at = new Float32Array(all.length * 4); all.forEach((s, i) => at.set([s.x, s.y, s.z, -1], i * 4)); const a = new InstancedBufferAttribute(at, 4); g.setAttribute('spore', a); g.instanceCount = all.length;
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...shared },
        vertexShader: NOISE + /* glsl */ `attribute vec4 spore; uniform vec3 uEye; uniform float uTime; varying vec2 vP; varying float vA, vB, vR;
            void main() { vec3 c = spore.xyz; float r = h12(spore.xz), t = uTime * 1.7 + r * 40.0; c.y += sin(t * 0.6) * 2.0; float d = distance(c, uEye), gone = spore.w < 0.0 ? 0.0 : min(1.0, (uTime - spore.w) / 0.7), s = max(4.6, d * 0.0085) * (0.9 + 0.12 * sin(t)) * (1.0 + gone * 4.0); vP = position.xy; vB = gone; vR = r; vA = (1.0 - gone) * (1.0 - smoothstep(4200.0, 6000.0, d)); if (vA <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } ${TURN} }`,
        fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vP; varying float vA, vB, vR;
            void main() { float r = length(vP); if (r > 1.0) discard; float a = atan(vP.y, vP.x), core = smoothstep(0.24, 0.10, r), halo = pow(1.0 - r, 2.6), ray = pow(0.5 + 0.5 * cos(a * 7.0 + uTime * 0.8 + vR * 6.0), 6.0) * smoothstep(0.75, 0.15, r) * 0.55, ring = smoothstep(0.10, 0.0, abs(r - 0.72)) * vB;
                vec3 c = vec3(0.62, 0.20, 1.0) * (halo * 1.5 + ray) + vec3(1.0, 0.82, 1.0) * core * 4.0 * (1.0 - vB) + vec3(0.8, 0.45, 1.0) * ring * 2.5; gl_FragColor = vec4(c * vA, 1.0); }`,
    });
    const root = new Mesh(g, m); root.frustumCulled = false; root.renderOrder = 45;
    return { root, take(i: number) { a.setW(i, shared.uTime.value); a.addUpdateRange(i * 4, 4); a.needsUpdate = true; }, again() { for (let i = 0; i < all.length; i++) a.setW(i, -1); a.clearUpdateRanges(); a.needsUpdate = true; }, dispose() { g.dispose(); m.dispose(); } };
}

/** The portal's surface: a shimmering skin one sees another place through. `k` 0..1 how awake it is. */
export function portalSkin(eye: { value: Vector3 }) {
    return new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, uniforms: { t: { value: 0 }, k: { value: 1 }, uEye: eye },
        vertexShader: 'varying vec2 vP; varying vec3 vW, vX, vN; void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vX = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)); vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)); gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: NOISE + /* glsl */ `uniform float t, k; uniform vec3 uEye; varying vec2 vP; varying vec3 vW, vX, vN;
            void main() {
                vec2 q = vP / vec2(1.48, 2.28); float r = length(q); if (r > 1.0) discard; vec3 d = normalize(vW - uEye); float across = dot(d, vX), deep = abs(dot(d, vN));
                // through it: the other side's sky, planet, hills and lake, moving behind the opening as one walks by
                vec2 u = vec2(across / max(deep, 0.25), d.y / max(deep, 0.25)); u += (vec2(vn(vP * 3.0 + t), vn(vP * 3.0 - t + 9.0)) - 0.5) * 0.05 * (0.4 + r);
                float y = u.y + 0.06; vec3 c = mix(vec3(1.0, 0.72, 0.55), vec3(0.20, 0.72, 0.86), smoothstep(0.0, 0.35, y)); c = mix(c, vec3(0.10, 0.20, 0.55), smoothstep(0.3, 1.1, y));
                vec2 b = (u - vec2(0.30, 0.44)) / 0.26; float l = length(b); if (l < 1.0) c = mix(c, vec3(1.0, 0.62, 0.40) * (0.35 + 0.9 * max(0.0, dot(normalize(vec3(b, 1.0 - l * 0.7)), normalize(vec3(-0.7, 0.4, 0.5))))) * (0.85 + 0.3 * vn(vec2(b.y * 9.0, 1.0))), 0.9); float ring = length(vec2(b.x * 0.94 + b.y * 0.34, (b.y * 0.94 - b.x * 0.34) / 0.24)); c = mix(c, vec3(1.0, 0.86, 0.66), smoothstep(1.35, 1.42, ring) * (1.0 - smoothstep(2.0, 2.1, ring)) * (l < 1.0 && b.y > 0.0 ? 0.0 : 0.7));
                float hill = 0.05 + 0.10 * vn(vec2(u.x * 3.0 + 4.0, 1.0)) + 0.03 * vn(vec2(u.x * 11.0, 2.0)); if (y < hill) c = mix(vec3(0.10, 0.36, 0.24), vec3(0.35, 0.50, 0.15), vn(u * vec2(14.0, 30.0))) * (0.7 + 0.6 * smoothstep(hill - 0.15, hill, y)); if (y < 0.0) c = mix(c, vec3(0.12, 0.55, 0.62) + 0.35 * pow(vn(vec2(u.x * 9.0, y * 60.0 + t * 2.0)), 4.0), 0.75);
                float edge = smoothstep(0.62, 1.0, r + 0.10 * sin(atan(q.y, q.x) * 6.0 + t * 2.2) + 0.08 * vn(q * 6.0 + t)), swirl = 0.5 + 0.5 * sin(r * 26.0 - t * 5.0 + 5.0 * vn(q * 3.0));
                c = c * 1.25 + vec3(0.62, 0.26, 1.0) * edge * edge * (1.4 + swirl * 1.4) + vec3(0.9, 0.8, 1.0) * smoothstep(0.93, 1.0, r) * 1.5; gl_FragColor = vec4(c, (0.94 - 0.10 * swirl * (1.0 - edge)) * k);
                #include <colorspace_fragment>
            }`,
    });
}
