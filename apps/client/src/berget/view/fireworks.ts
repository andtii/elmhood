// Fireworks over a finish: rockets go up from the snow, one after another, and burst into sparks that fall
// and go out. Every spark's way is worked out by the graphics card from its rocket's place and time, so a
// show costs nothing to keep going, and nothing at all when it is over.
import { AdditiveBlending, BufferAttribute, BufferGeometry, NormalBlending, Points, ShaderMaterial, Vector4 } from 'three';
import { PRESS, shared } from './glsl.ts';

/** how many rockets can be in the air, how many places each spark leaves behind it */
const MANY = 20, TAIL = 5;
export const RISE = 1.05, LIFE = 2.6;
// (strong: they are seen against a bright sky)
const INK = [[4.6, 0.35, 0.18], [4.8, 2.6, 0.25], [0.25, 1.1, 4.8], [0.35, 3.4, 0.9], [4.2, 0.4, 3.2], [4.6, 4.4, 4.0]] as const;

export type Rocket = { x: number; y: number; z: number; /** how high, how wide it bursts (m) */ up: number; wide: number; /** seconds from now */ after: number };

export function makeFireworks(sparks: number, press: number) {
    const n = MANY * sparks * TAIL, dir = new Float32Array(n * 3), who = new Float32Array(n * 3); let k = 0;
    for (let b = 0; b < MANY; b++) for (let i = 0; i < sparks; i++) {
        // even over the ball, each with a speed of its own
        const y = 1 - (2 * (i + 0.5)) / sparks, a = i * 2.39996 + b, r = Math.sqrt(1 - y * y), v = 0.82 + 0.18 * Math.random(), s = Math.random();
        for (let t = 0; t < TAIL; t++, k++) { dir.set([Math.cos(a) * r * v, y * v, Math.sin(a) * r * v], k * 3); who.set([b, t, s], k * 3); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(dir, 3)); g.setAttribute('who', new BufferAttribute(who, 3));
    const at = Array.from({ length: MANY }, () => new Vector4(0, 0, 0, -99)), how = Array.from({ length: MANY }, () => new Vector4(30, 14, 0, 0)), ink = Array.from({ length: MANY * 2 }, () => new Vector4());
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: press > 0 ? NormalBlending : AdditiveBlending, uniforms: { ...shared, uAt: { value: at }, uHow: { value: how }, uInk: { value: ink }, uPx: { value: 1000 } },
        vertexShader: /* glsl */ `uniform vec4 uAt[${MANY}], uHow[${MANY}], uInk[${MANY * 2}]; uniform float uTime, uPx; attribute vec3 who; varying vec4 vC;
            void main() {
                int b = int(who.x + 0.5); vec4 a = uAt[b], h = uHow[b]; float t = uTime - a.w - who.y * 0.045, s = 1.0; vec3 p = a.xyz; vC = vec4(0.0);
                if (t > 0.0 && t < ${RISE.toFixed(2)}) {
                    // on the way up: a few sparks trail behind the rocket
                    float u = max(0.0, t - who.z * 0.16); u /= ${RISE.toFixed(2)}; p += vec3(sin(u * 9.0 + who.x) * 0.25, h.x * (1.0 - (1.0 - u) * (1.0 - u)), 0.0) + position * 0.22 * who.z;
                    vC = vec4(4.2, 2.4, 0.8, step(0.9, fract(who.z * 7.0)) * (1.0 - who.z * 0.7)); s = 0.4;
                } else if (t >= ${RISE.toFixed(2)}) {
                    float q = t - ${RISE.toFixed(2)}, life = ${LIFE.toFixed(2)} * (0.65 + 0.35 * who.z);
                    p += vec3(0.0, h.x, 0.0) + position * h.y * (1.0 - exp(-2.3 * q)) - vec3(0.0, 1.9 * q * q, 0.0);
                    float left = 1.0 - q / life, tw = left < 0.45 ? 0.45 + 0.55 * step(0.45, fract(who.z * 31.0 + q * 9.0)) : 1.0;
                    vec3 c = mix(uInk[b * 2].rgb, uInk[b * 2 + 1].rgb, step(0.62, length(position) * 1.0 - 0.3 * fract(who.z * 5.0)));
                    c = mix(vec3(5.0, 4.8, 4.2), c, smoothstep(0.0, 0.22, q)); vC = vec4(c, step(0.0, left) * min(1.0, left * 2.2) * tw * (1.0 - who.y * ${(1 / (TAIL + 0.5)).toFixed(3)})); s = 0.62 * (1.0 - 0.13 * who.y);
                }
                vec4 e = viewMatrix * vec4(p, 1.0); gl_Position = vC.a > 0.0 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(uPx * s / max(-e.z, 1.0), 2.0, 30.0);
            }`,
        fragmentShader: PRESS + 'varying vec4 vC; void main(){ float r = length(gl_PointCoord - 0.5), a = vC.a * (1.0 - smoothstep(0.18, 0.5, r)); gl_FragColor = vec4(pressed(mix(vC.rgb, vec3(5.0), 0.55 * (1.0 - smoothstep(0.0, 0.2, r)))), a); }',
    });
    const root = new Points(g, m); root.frustumCulled = false; root.renderOrder = 60; root.visible = false; let next = 0, until = -1;
    return {
        root,
        launch(now: number, l: Rocket[]) {
            for (const r of l) {
                const b = next++ % MANY, c = Math.floor(Math.random() * INK.length), d = Math.random() < 0.5 ? c : (c + 1 + Math.floor(Math.random() * (INK.length - 1))) % INK.length;
                at[b]!.set(r.x, r.y, r.z, now + r.after); how[b]!.set(r.up, r.wide, 0, 0); ink[b * 2]!.fromArray([...INK[c]!, 1]); ink[b * 2 + 1]!.fromArray([...INK[d]!, 1]); until = Math.max(until, now + r.after + RISE + LIFE + 0.3);
            }
        },
        update(now: number, height: number) { root.visible = now < until; m.uniforms.uPx!.value = height; },
        dispose() { g.dispose(); m.dispose(); },
    };
}

/** A show of `n` rockets for who comes through a finish at a speed: ahead, to both sides, further on the later they go. Pure but for chance. */
export function show(n: number, q: { x: number; z: number; yaw: number }, v: number, far: number, ground: (x: number, z: number) => number, chance = Math.random): Rocket[] {
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw);
    return Array.from({ length: n }, (_, i) => {
        const after = i < 2 ? 0 : (i - 1) * 0.34 + chance() * 0.18, on = Math.min(far, 72 + v * 0.55 * after + chance() * 24), side = (i % 2 ? 1 : -1) * (6 + chance() * 26), x = q.x + s * on + c * side, z = q.z + c * on - s * side;
        return { x, y: ground(x, z), z, up: 20 + chance() * 15, wide: 12 + chance() * 8, after };
    });
}
