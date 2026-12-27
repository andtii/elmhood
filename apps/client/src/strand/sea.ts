// The sea off the beach (docs/agents/87-strand.md): clear over the sand, turquoise farther out and blue to the horizon, with
// small waves that run up the beach (place.ts swash) and leave foam. The town's lakes are dark and opaque: water/material.ts.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial } from 'three';
import { SEA, SIZE, N, STEP, swash } from './place.ts';

/** The swash lifts the water's edge so much (m). */
const LIFT = 0.13;
export const seaTime = { value: 0 }, seaLift = { value: 0 };
/** Every frame: `t` the waves' clock (s). */
export function tickSea(t: number) { seaTime.value = t % 3600; seaLift.value = LIFT * swash(t); }

/** Lines `STEP` apart over the beach's square, ever farther apart out to the horizon. */
function lines(reach: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < N; i++) out.push(i * STEP - SIZE / 2);
    for (let d = STEP * 2, at = SIZE / 2; at < reach; d *= 1.6) { at += d; out.push(at); out.unshift(-at); }
    return out;
}

/** The ripples' slope, and the light net they cast on the bed (sea and sand share it). */
export const NET = `
float seaNet(vec2 p, float t) {
    vec2 q = p + .35 * vec2(sin(p.y * 1.3 + t * .7), sin(p.x * 1.1 - t * .6));
    float a = abs(sin(q.x * 2.1 + 1.4 * sin(q.y * 1.7 + t * .8))), b = abs(sin(q.y * 2.3 + 1.3 * sin(q.x * 1.9 - t * .9)));
    return pow(1. - min(a, b), 4.);
}`;

/** `ground`: the beach's height at (u, v) from its middle; `x`, `z`: that middle. */
export function makeSea(x: number, z: number, ground: (u: number, v: number) => number, reach: number) {
    const at = lines(reach), n = at.length, pos = new Float32Array(n * n * 3), deep = new Float32Array(n * n), index: number[] = [];
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
        const u = at[i]!, v = at[j]!;
        pos[k * 3] = u; pos[k * 3 + 2] = v;
        deep[k] = Math.abs(u) < SIZE / 2 && Math.abs(v) < SIZE / 2 ? SEA - ground(u, v) : 24;
    }
    // (the same split as the ground's, so that the water's edge is where the two meet; no water where all is dry)
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        if (Math.max(deep[a]!, deep[b]!, deep[c]!, deep[d]!) < -0.4) continue;
        index.push(a, c, d, a, d, b);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(n * n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setAttribute('aDeep', new BufferAttribute(deep, 1));
    geo.setIndex(index);
    const mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.09, metalness: 0, transparent: true, depthWrite: false, side: DoubleSide, envMapIntensity: 0.9 });
    mat.defines = { ...mat.defines, NO_WEATHER: '' };
    mat.name = 'sea';
    mat.customProgramCacheKey = () => 'elmhood-sea';
    mat.onBeforeCompile = (s) => {
        s.uniforms.uSea = seaTime; s.uniforms.uLift = seaLift;
        s.vertexShader = `attribute float aDeep; uniform float uLift; varying float vDeep; varying vec2 vSea;\n${s.vertexShader}`
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                float lift = uLift * (1. - smoothstep(.3, 2.2, aDeep));
                transformed.y += lift; vDeep = aDeep + lift; vSea = position.xz;`);
        s.fragmentShader = `uniform float uSea; varying float vDeep; varying vec2 vSea;${NET}\n${s.fragmentShader}`
            .replace('#include <color_fragment>', `#include <color_fragment>
                if (vDeep < 0.) discard;
                float far = length(vSea);
                vec3 sea = mix(vec3(.36, .83, .74), vec3(.035, .50, .55), smoothstep(.15, 2.6, vDeep));
                sea = mix(sea, vec3(.008, .20, .40), smoothstep(2.6, 8.5, vDeep));
                sea = mix(sea, vec3(.006, .10, .27), smoothstep(8., 24., vDeep));
                float clear = 1. - exp(-vDeep * .62);
                // foam: lace at the water's edge, and the crest that comes in over the shallows
                float lace = .5 + .5 * sin(vSea.x * 5.1 + 2.2 * sin(vSea.y * 3.7 + uSea * .5)) * sin(vSea.y * 6.3 + 2. * sin(vSea.x * 4.3 - uSea * .4));
                float edge = 1. - smoothstep(.0, .07 + .07 * lace, vDeep);
                float phase = fract(uSea / ${(7.5).toFixed(1)}), front = 1.05 * (1. - phase) + .06 * sin(vSea.x * .55 + 2. * sin(vSea.x * .13));
                float crest = smoothstep(.14, .0, abs(vDeep - front)) * smoothstep(.25, .7, phase) * smoothstep(.15, .6, lace);
                float foam = clamp(edge * (.45 + .55 * lace) + .8 * crest, 0., 1.);
                diffuseColor.rgb = mix(sea, vec3(.96, .98, .97), foam);
                diffuseColor.a = max(clear, foam * .92);`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
                {
                    float near = 1. / (1. + far * .012), w = uSea;
                    vec2 q = vSea;
                    vec2 g = .030 / (1. + far * .004) * vec2(cos(q.x * .55 + q.y * .9 + w * 1.1), cos(q.y * .8 - q.x * .35 + w * 1.25));
                    g += near * .035 * vec2(cos(q.x * 2.3 + 1.6 * sin(q.y * 1.7 + w)), cos(q.y * 2.9 + 1.5 * sin(q.x * 1.9 - w * 1.2)));
                    g += near * near * .03 * vec2(cos(q.x * 7.1 + 2. * sin(q.y * 5.3 + w * 1.9)), cos(q.y * 8.3 + 2. * sin(q.x * 6.1 - w * 2.1)));
                    normal = normalize(normal + (gl_FrontFacing ? 1. : -1.) * (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz);
                }`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .8, foam) + .12 * smoothstep(60., 600., far);');
    };
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, SEA, z);
    mesh.renderOrder = 1;
    mesh.frustumCulled = false;
    return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}
