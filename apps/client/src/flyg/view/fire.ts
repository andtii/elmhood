// A jet's fire: a plume that flickers and thins out, bright knots standing in it where the gas meets itself, and the
// light round its mouth. Down along -y from its own middle, for the ship's engines and the flyer's legs alike.
import { AdditiveBlending, CylinderGeometry, Group, Mesh, PlaneGeometry, ShaderMaterial, type BufferGeometry } from 'three';
import { NOISE } from './glsl.ts';

const mat = (frag: string, vert: string) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: vert, fragmentShader: NOISE + frag });
export type Fire = { add(r: number, l: number): Group; set(push: number, t: number): void; dispose(): void };
export function makeFire(): Fire {
    const plume = mat(/* glsl */ `uniform float t, k; varying vec2 vUv; varying vec3 vN, vV; void main() {
            float a = clamp(1.0 - vUv.y, 0.0, 1.0), face = clamp(abs(dot(vN, vV)) / max(length(vN) * length(vV), 1e-4), 0.0, 1.0), n = vn(vec2(vUv.x * 14.0, vUv.y * 6.0 - t * 15.0)) * 0.6 + vn(vec2(vUv.x * 30.0, vUv.y * 13.0 - t * 27.0)) * 0.4;
            float soft = pow(face, 1.7), knots = pow(0.5 + 0.5 * cos(vUv.y * 40.0 / (0.7 + 0.5 * k) - 0.4), 5.0) * pow(face, 7.0) * smoothstep(0.75, 0.1, vUv.y);
            vec3 c = mix(vec3(0.36, 0.10, 1.0), vec3(0.85, 0.62, 1.0), smoothstep(0.45, 1.0, a)) * a * a * soft * (0.55 + 0.75 * n) * 3.4 + vec3(1.0, 0.86, 1.0) * (knots * 5.0 + pow(a, 9.0) * pow(face, 3.0) * 6.0); gl_FragColor = vec4(c * k, 1.0); }`,
        'uniform float t, k; varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = vec2(uv.x, 1.0 - uv.y); vec3 q = position; float u = vUv.y; q.xz *= pow(max(0.0, 1.0 - u), 0.55) * (1.0 + 0.22 * sin(min(1.0, u * 5.0) * 3.1416)) * (1.0 + 0.05 * sin(u * 30.0 - t * 40.0)); vec4 p = modelViewMatrix * vec4(q, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }');
    const mouth = mat('uniform float t, k; varying vec2 vP; void main() { float r = length(vP), a = max(0.0, 1.0 - r); gl_FragColor = vec4((vec3(0.42, 0.16, 1.0) * pow(a, 2.4) * 1.5 + vec3(1.0, 0.85, 1.0) * pow(a, 9.0) * 2.0) * k * (0.92 + 0.08 * sin(t * 61.0)), 1.0); }',
        'varying vec2 vP; void main() { vP = position.xy; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * length(modelMatrix[0].xyz) * uv.x; gl_Position = projectionMatrix * p; }');
    const geos: BufferGeometry[] = [], all: Mesh[] = [];
    return {
        add(r, l) {
            const g = new Group(), c = new CylinderGeometry(r, r, l, 28, 18, true); c.translate(0, -l / 2, 0); const s = new PlaneGeometry(2, 2), u = s.getAttribute('uv'); for (let i = 0; i < u.count; i++) u.setX(i, r * 3.1);
            const body = new Mesh(c, plume), glow = new Mesh(s, mouth); body.renderOrder = 16; glow.renderOrder = 17; glow.frustumCulled = false; body.frustumCulled = false; geos.push(c, s); all.push(body); g.add(body, glow); return g;
        },
        set(push, t) { for (const m of [plume, mouth]) { m.uniforms.t!.value = t; m.uniforms.k!.value = push; } for (const m of all) { m.scale.y = 0.3 + push * 1.0; m.visible = push > 0.01; } },
        dispose() { plume.dispose(); mouth.dispose(); for (const g of geos) g.dispose(); },
    };
}
