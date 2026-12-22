// Snow in the air: thrown up by the edges, by landings and falls, lying in the light behind one; and the
// fine crystals that always drift about on a cold morning.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, ShaderMaterial } from 'three';
import { LIGHT, PRESS, shared } from './glsl.ts';

/** Puffs of snow in the light, `max` at most: fill `at` (x, y, z, how large) and `how` (how thick, its own number, how
 *  turned, how dark it is underneath) and `show` so many. The light is worked out once a puff, not once a point: by the hundred they lie
 *  over one another right before the eye. */
export function makePuffs(max: number) {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const at = new Float32Array(max * 4), how = new Float32Array(max * 4), A = new InstancedBufferAttribute(at, 4), B = new InstancedBufferAttribute(how, 4);
    A.setUsage(DynamicDrawUsage); B.setUsage(DynamicDrawUsage); g.setAttribute('at', A); g.setAttribute('how', B); g.instanceCount = 0;
    // (the lines of the light read where the point is; for a corner that is where the corner is)
    const lit = LIGHT.replaceAll('gl_FragCoord', 'gl_Position');
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: shared,
        vertexShader: lit + /* glsl */ `attribute vec4 at, how; varying vec2 vU; varying vec3 vC; varying vec2 vS;
            void main() { vU = position.xy; vS = how.xy; float c = cos(how.z), s = sin(how.z); vec2 q = mat2(c, s, -s, c) * position.xy * at.w;
                vec4 e = viewMatrix * vec4(at.xyz, 1.0); e.xy += q; vec3 p = at.xyz + vec3(0.0, q.y, 0.0); gl_Position = projectionMatrix * e;
                // one that is right before the eye is not drawn at all
                float far = length(uEye - at.xyz); vS.x *= smoothstep(0.5, 1.8, far); if (vS.x < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                vec3 v = normalize(uEye - p); float b = max(dot(-v, uSun), 0.0);
                float sun = nearSun(at.xyz, vec3(0.0, 1.0, 0.0), texture(uLie, (at.xz + vec2(1281.0, 321.0)) / 2560.0).z);
                // light goes through it: brightest against the sun
                vC = air(vec3(0.93, 0.95, 0.98) * (SUNLIGHT * sun * (0.42 + 0.9 * pow(b, 3.0) + 1.6 * pow(b, 16.0)) + SKYLIGHT * 0.85 + lamplight(p, vec3(0.0, 1.0, 0.0)) * 0.8) * mix(vec3(1.0), vec3(0.42, 0.52, 0.70), how.w * smoothstep(0.7, -0.9, q.y / at.w)), p); }`,
        fragmentShader: PRESS + /* glsl */ `uniform sampler2D uGrain; varying vec2 vU, vS; varying vec3 vC;
            void main() {
                float r = length(vU); if (r > 1.0) discard;
                float t = texture(uGrain, vU * 0.16 + vS.y * 7.0).r, t2 = texture(uGrain, vU * 0.6 + vS.y * 3.0).r;
                float a = (1.0 - smoothstep(0.15, 1.0, r + (t - 0.5) * 1.1)) * mix(0.55, 1.0, smoothstep(0.35, 0.65, t2)) * vS.x;
                if (a < 0.004) discard;
                gl_FragColor = vec4(pressed(vC), a);
            }`,
    });
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 50;
    return { mesh, at, how, show(n: number) { g.instanceCount = n; A.needsUpdate = true; B.needsUpdate = true; }, dispose() { g.dispose(); m.dispose(); } };
}

export function makeSpray(max: number, drift: number) {
    const puffs = makePuffs(max), { mesh, at, how } = puffs;
    // crystals: they stay round the eye, going round when they leave it
    const pg = new BufferGeometry(), p = new Float32Array(drift * 3);
    for (let i = 0; i < p.length; i++) p[i] = Math.random();
    pg.setAttribute('position', new BufferAttribute(p, 3));
    const dm = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: 2, uniforms: { ...shared, uPx: { value: 1 } },
        vertexShader: /* glsl */ `uniform vec3 uEye; uniform float uTime, uPx; varying float vA;
            void main() { vec3 b = vec3(26.0, 16.0, 26.0), q = position * b + vec3(uTime * 0.7, -uTime * 0.35, uTime * 0.4) + vec3(sin(uTime * 0.7 + position.y * 40.0), 0.0, cos(uTime * 0.6 + position.x * 40.0)) * 0.4;
                vec3 w = uEye + mod(q - uEye, b) - b * 0.5; vec4 e = viewMatrix * vec4(w, 1.0); float d = -e.z;
                float tw = pow(0.5 + 0.5 * sin(uTime * (2.0 + position.z * 5.0) + position.x * 90.0), 6.0);
                vA = tw * smoothstep(0.6, 2.0, d) * (1.0 - smoothstep(6.0, 13.0, d)); gl_Position = projectionMatrix * e; gl_PointSize = clamp(uPx * 0.012 / max(d, 0.1), 1.0, 5.0); }`,
        fragmentShader: 'uniform float uPress, uDim; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(vec3(3.2, 3.0, 2.7) * sqrt(uDim) * (uPress > 0.0 ? 0.06 : 1.0) * vA * (1.0 - smoothstep(0.1, 0.5, length(q))), 1.0); }',
    });
    const dust = new Points(pg, dm); dust.frustumCulled = false; dust.renderOrder = 51;
    const root = new Group(); root.add(mesh, dust);
    type P = { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; grow: number; life: number; age: number; a: number; rot: number; seed: number; drag: number };
    const all: P[] = [];
    return {
        root,
        /** `n` puffs from a point, thrown along v, spread by `wide` (m/s); s: how large, life: seconds. */
        throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number, wide: number, s: number, life: number, a: number) {
            for (let i = 0; i < n && all.length < max; i++) {
                const k = Math.random(), r = () => (Math.random() - 0.5) * 2 * wide;
                all.push({ x: x + r() * 0.03, y, z: z + r() * 0.03, vx: vx * (0.4 + 0.8 * k) + r(), vy: vy * (0.35 + 0.9 * Math.random()) + r() * 0.5, vz: vz * (0.4 + 0.8 * k) + r(), s: s * (0.5 + Math.random()), grow: s * (1.6 + 2.6 * Math.random()), life: life * (0.6 + 0.8 * Math.random()), age: 0, a: a * (0.6 + 0.4 * Math.random()), rot: Math.random() * 6.28, seed: Math.random(), drag: 1.6 + 2.4 * Math.random() });
            }
        },
        update(dt: number, ground: (x: number, z: number) => number, height: number) {
            let n = 0; dm.uniforms.uPx!.value = height;
            for (let i = 0; i < all.length; i++) {
                const o = all[i]!; o.age += dt;
                if (o.age > o.life) { all[i] = all[all.length - 1]!; all.pop(); i--; continue; }
                const d = Math.exp(-o.drag * dt); o.vx *= d; o.vz *= d; o.vy = o.vy * d - 4.2 * dt;
                o.x += (o.vx + 0.5) * dt; o.y += o.vy * dt; o.z += (o.vz + 0.3) * dt; o.s += o.grow * dt; o.rot += dt * (o.seed - 0.5) * 1.5;
                if ((i & 3) === ((n + 1) & 3)) { const y = ground(o.x, o.z); if (o.y < y + 0.02) { o.y = y + 0.02; o.vy = Math.abs(o.vy) * 0.1; } }
                const t = o.age / o.life, k = n * 4;
                at[k] = o.x; at[k + 1] = o.y; at[k + 2] = o.z; at[k + 3] = o.s;
                how[k] = o.a * Math.min(1, t * 12) * (1 - t) * (1 - t); how[k + 1] = o.seed; how[k + 2] = o.rot; n++;
            }
            puffs.show(n);
        },
        get count() { return all.length; },
        dispose() { puffs.dispose(); pg.dispose(); dm.dispose(); },
    };
}
