// The roads, paths and rails as they are painted into the ground's pictures (ground.ts): flat bands seen from straight
// above, with their edges, middle lines and sleepers; and the shadow every house throws. A square kilometre a mesh.
import { BufferAttribute, BufferGeometry, Group, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import type { Ground } from '../land.ts';
import { WAY } from '../landFile.ts';
import { NOISE, SUN } from './glsl.ts';

const CHUNK = 1000;
export function makeWays(g: Ground) {
    const chunks = new Map<string, { pos: number[]; way: number[] }>(), root = new Group();
    const into = (x: number, z: number) => { const k = `${Math.floor(x / CHUNK)}_${Math.floor(z / CHUNK)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = { pos: [], way: [] }); return c; };
    // way: across (-1..1 the band's own width, on past it), half the width, along, kind
    for (const kind of [WAY.path, WAY.street, WAY.main, WAY.rail]) for (const w of g.land.things.ways) {
        if (w.k !== kind) continue;
        const n = w.p.length / 2, half = (kind === WAY.rail ? 3.4 : Math.max(kind === WAY.path ? 1.4 : 3, w.w)) / 2, P = (i: number) => [w.p[i * 2]! / 10, w.p[i * 2 + 1]! / 10] as const; let s = 0;
        const side = (i: number) => { const a = P(Math.max(0, i - 1)), b = P(i), c = P(Math.min(n - 1, i + 1)); let ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz) || 1, lv = Math.hypot(vx, vz) || 1; if (i === 0) { ux = vx / lv; uz = vz / lv; vx = ux; vz = uz; } else if (i === n - 1) { ux /= lu; uz /= lu; vx = ux; vz = uz; } else { ux /= lu; uz /= lu; vx /= lv; vz /= lv; } const mx = ux + vx, mz = uz + vz, l = Math.hypot(mx, mz) || 1, d = Math.max(0.5, (mx * ux + mz * uz) / l); return [-mz / l / d, mx / l / d] as const; };
        for (let i = 0; i + 1 < n; i++) {
            const a = P(i), b = P(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; const na = side(i), nb = side(i + 1), c = into((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
            // (the band's own place, and which way out its edge lies: the shader makes it as wide as the picture needs)
            const v = (p: readonly [number, number], q: readonly [number, number], e: number, t: number) => { c.pos.push(p[0], kind, p[1], q[0] * e, q[1] * e); c.way.push(e, half, t, kind); };
            v(a, na, -1, s); v(b, nb, -1, s + l); v(a, na, 1, s); v(a, na, 1, s); v(b, nb, -1, s + l); v(b, nb, 1, s + l); s += l;
        }
    }
    const mat = new ShaderMaterial({
        transparent: true, depthTest: false, depthWrite: false, side: 2, uniforms: { uTexel: { value: 1 } },
        vertexShader: `attribute vec3 place; attribute vec2 out_; attribute vec4 way; uniform float uTexel; varying vec4 vW; varying vec2 vP; varying float vWide;
            void main() { float w = max(way.y, uTexel * 0.55) + uTexel; vWide = w; vec2 p = place.xz + out_ * w; vP = p; vW = vec4(way.x * w, way.y, way.z, way.w); gl_Position = projectionMatrix * viewMatrix * vec4(p.x, 0.0, p.y, 1.0); }`,
        fragmentShader: NOISE + /* glsl */ `uniform float uTexel; varying vec4 vW; varying vec2 vP; varying float vWide;
            void main() {
                float d = abs(vW.x), half_ = vW.y, k = vW.w, a = clamp((max(half_, uTexel * 0.55) - d) / uTexel + 0.5, 0.0, 1.0) * min(1.0, half_ / (uTexel * 0.55)), n = fbm(vP * 0.7); vec3 c;
                if (k < 0.5) c = vec3(0.33, 0.27, 0.17); else if (k < 1.5) c = vec3(0.115, 0.118, 0.125); else if (k < 2.5) c = vec3(0.090, 0.094, 0.104); else c = vec3(0.150, 0.125, 0.105);
                c *= 0.86 + 0.28 * n;
                if (uTexel < 1.0) {
                    if (k > 1.5 && k < 2.5) { float m = smoothstep(0.22, 0.10, d) * step(fract(vW.z / 12.0), 0.36), e = smoothstep(0.16, 0.06, abs(d - half_ + 0.35)); c = mix(c, vec3(0.62), max(m, e) * 0.85); }
                    if (k > 2.5) { c = mix(c, vec3(0.085, 0.066, 0.052), step(fract(vW.z / 1.2), 0.45) * step(d, 1.25)); c = mix(c, vec3(0.42, 0.40, 0.40), smoothstep(0.26, 0.10, abs(d - 0.74))); }
                }
                // (as bright as the ground's own light has it: ground.ts)
                vec3 l = c * (vec3(3.5, 2.95, 2.25) * ${SUN.y.toFixed(3)} + vec3(0.50, 0.74, 0.95) * 0.8); if (a < 0.01) discard; gl_FragColor = vec4(sqrt(clamp(l * 0.5, 0.0, 1.0)), a);
            }`,
    });
    // alpha stays land: only the colour is mixed
    mat.blending = 5; mat.blendSrc = 204; mat.blendDst = 205; mat.blendSrcAlpha = 201; mat.blendDstAlpha = 201; mat.blendEquationAlpha = 104;
    const geos: BufferGeometry[] = [], sphere = (key: string, h: number) => { const [i, j] = key.split('_').map(Number); return new Sphere(new Vector3((i! + 0.5) * CHUNK, 0, (j! + 0.5) * CHUNK), h); };
    for (const [key, c] of chunks) {
        const q = new BufferGeometry(), n = c.pos.length / 5, p = new Float32Array(n * 3), o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 3] = c.pos[i * 5]!; p[i * 3 + 1] = c.pos[i * 5 + 1]!; p[i * 3 + 2] = c.pos[i * 5 + 2]!; o[i * 2] = c.pos[i * 5 + 3]!; o[i * 2 + 1] = c.pos[i * 5 + 4]!; }
        q.setAttribute('position', new BufferAttribute(p, 3)); q.setAttribute('place', q.getAttribute('position')); q.setAttribute('out_', new BufferAttribute(o, 2)); q.setAttribute('way', new BufferAttribute(new Float32Array(c.way), 4)); q.boundingSphere = sphere(key, 1100); geos.push(q);
        const m = new Mesh(q, mat); m.renderOrder = 2; root.add(m);
    }
    // the houses' shadows: the ring pushed off along the light, by the house's own height
    const dark = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: 2, vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position.x, 0.0, position.z, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.54, 0.62, 0.72, 1.0); }' });
    dark.blending = 5; dark.blendSrc = 200; dark.blendDst = 202; dark.blendSrcAlpha = 200; dark.blendDstAlpha = 201;
    const shades = new Map<string, number[]>(), sx = -SUN.x / SUN.y, sz = -SUN.z / SUN.y;
    for (const h of g.land.things.houses) {
        const key = `${Math.floor(h.o[0] / CHUNK)}_${Math.floor(h.o[1] / CHUNK)}`, a = shades.get(key) ?? shades.set(key, []).get(key)!, y = (h.h + h.b - h.g) / 100, dx = sx * y, dz = sz * y, R: [number, number][] = []; for (let i = 0; i < h.p.length; i += 2) R.push([h.o[0] + h.p[i]! / 100, h.o[1] + h.p[i + 1]! / 100]);
        const hull = around([...R, ...R.map(([x, z]) => [x + dx, z + dz] as [number, number])]); for (let i = 1; i + 1 < hull.length; i++) for (const q of [hull[0]!, hull[i]!, hull[i + 1]!]) a.push(q[0], 0, q[1]);
    }
    for (const [key, a] of shades) { const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(a), 3)); q.boundingSphere = sphere(key, 900); geos.push(q); const m = new Mesh(q, dark); m.renderOrder = 3; root.add(m); }
    return { root, detail(m: number) { mat.uniforms.uTexel!.value = m; }, dispose() { for (const q of geos) q.dispose(); mat.dispose(); dark.dispose(); } };
}
/** The ring that goes round all of the points. */
export function around(p: [number, number][]): [number, number][] {
    const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l: [number, number][]) => { const o: [number, number][] = []; for (const q of l) { while (o.length > 1 && (o[o.length - 1]![0] - o[o.length - 2]![0]) * (q[1] - o[o.length - 2]![1]) - (o[o.length - 1]![1] - o[o.length - 2]![1]) * (q[0] - o[o.length - 2]![0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
    return [...half(s), ...half([...s].reverse())];
}
