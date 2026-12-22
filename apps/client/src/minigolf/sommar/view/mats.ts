// What the island's materials share: the clock and the wind, a picture of noise, and a standard material that
// takes its colour, roughness, metal and glow from the corners (models.ts oneMesh).
import { DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, RGBADepthPacking, type WebGLProgramParametersWithUniforms } from 'three';
import { rnd2 } from '../land.ts';

export const shared = { uTime: { value: 0 }, uNoise: { value: null as DataTexture | null }, uBall: { value: [0, -99, 0] } };

/** Noise without a seam, 256 × 256: r and g two smooth ones, b fine grain, a mixed. */
export function noiseMap(): DataTexture {
    const n = 256, d = new Uint8Array(n * n * 4);
    const loop = (x: number, y: number, f: number, s: number) => { const u = (x / n) * f, v = (y / n) * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), R = (k: number, l: number) => rnd2((k % f) + s, (l % f) + s * 7); return (R(i, j) * (1 - p) + R(i + 1, j) * p) * (1 - q) + (R(i, j + 1) * (1 - p) + R(i + 1, j + 1) * p) * q; };
    const many = (x: number, y: number, f: number, s: number) => (loop(x, y, f, s) * 8 + loop(x, y, f * 2, s + 50) * 4 + loop(x, y, f * 4, s + 90) * 2 + loop(x, y, f * 8, s + 130)) / 15;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([many(x, y, 6, 11) * 255, many(x, y, 8, 401) * 255, rnd2(x + 900, y) * 255, many(x, y, 24, 801) * 255], (y * n + x) * 4);
    const t = new DataTexture(d, n, n, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    shared.uNoise.value = t;
    return t;
}

type Extra = { head?: string; begin?: string; pars?: string; colour?: string; rough?: string; metal?: string; normal?: string; emissive?: string; uniforms?: Record<string, { value: unknown }> };
/** Puts lines of our own into a material's shaders: `head`/`begin` where the corner is moved (`transformed`), the rest where the colour is worked out. */
export function patch<M extends MeshStandardMaterial | MeshLambertMaterial | MeshDepthMaterial>(m: M, key: string, e: Extra): M {
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
        Object.assign(s.uniforms, shared, e.uniforms ?? {});
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; varying vec3 vWorld;\n${e.head ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${e.begin ?? ''}`)
            .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWorld = (modelMatrix * wq).xyz; }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform sampler2D uNoise; varying vec3 vWorld;\n${e.pars ?? ''}`)
            .replace('#include <color_fragment>', `#include <color_fragment>\n${e.colour ?? ''}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${e.rough ?? ''}`)
            .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${e.metal ?? ''}`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${e.normal ?? ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${e.emissive ?? ''}`);
    };
    m.customProgramCacheKey = () => key;
    return m;
}

/** A bump out of a height `h(p)` in the fragment: the normal leaned by how it changes across the screen. */
export const BUMP = /* glsl */ `
vec3 bumped(vec3 n, vec3 p, float h, float k) { vec3 dx = dFdx(p), dy = dFdy(p); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * n - k * g); }
`;

const FINISH = { head: 'attribute vec3 finish; varying vec3 vFinish;', begin: 'vFinish = finish;', pars: 'varying vec3 vFinish;' };
/** For whole models (models.ts oneMesh); one of its `own` may `move` by the clock and by its `uniforms`. */
export function modelMat(own = '', move = '', uniforms: Extra['uniforms'] = {}): MeshStandardMaterial {
    return patch(new MeshStandardMaterial({ vertexColors: true, side: FrontSide }), `sommar-model${own}`, {
        head: FINISH.head + Object.keys(uniforms).map((k) => ` uniform float ${k};`).join(''), begin: FINISH.begin + move, pars: FINISH.pars, uniforms, rough: 'roughnessFactor = clamp(vFinish.x + (texture2D(uNoise, vWorld.xz * 0.9 + vWorld.y).a - 0.5) * 0.12, 0.04, 1.0);',
        emissive: 'totalEmissiveRadiance += vFinish.z * diffuseColor.rgb * vec3(1.7, 1.1, 0.7);', metal: 'metalnessFactor = vFinish.y;',
    });
}

const SWAY = (stiff: string) => `{ vec3 at = vec3(0.0);\n#ifdef USE_INSTANCING\nat = instanceMatrix[3].xyz;\n#endif\nfloat a = uTime * 1.1 + at.x * 0.21 + at.z * 0.17, k = ${stiff}; float out1 = length(transformed.xz);
    transformed.x += k * (sin(a) * 0.6 + sin(a * 2.3 + 1.0) * 0.25); transformed.z += k * (cos(a * 0.8) * 0.4); transformed.y += k * out1 * 0.35 * sin(a * 1.7 + transformed.x * 1.6 + transformed.z * 1.9); }`;
/** For leaves, seen from both sides, with the light coming through them; `sway` m at a metre up (it grows with the height). */
export function leafMat(sway: number, name: string, plain = false): { mat: MeshStandardMaterial | MeshLambertMaterial; depth: MeshDepthMaterial } {
    const k = SWAY(`${sway.toFixed(4)} * transformed.y * transformed.y / (1.0 + transformed.y * 0.35)`);
    // `plain`: without a shine, for what stands far off or high up; the sky's light is then a steady share
    const mat = patch<MeshStandardMaterial | MeshLambertMaterial>(plain ? new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }) : new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, envMapIntensity: 0.85 }), `sommar-leaf-${name}`, {
        ...FINISH, begin: `vFinish = finish; ${k}`, rough: 'roughnessFactor = vFinish.x;', colour: `float tone = texture2D(uNoise, vWorld.xz * 0.05).r; diffuseColor.rgb *= mix(vec3(0.78, 0.86, 0.8), vec3(1.25, 1.18, 0.9), tone);`,
        emissive: `${plain ? 'totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.14, 0.17, 0.12), vec3(0.36, 0.45, 0.54), 0.5 + 0.5 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));' : ''} { vec3 toSun = normalize((viewMatrix * vec4(SUN_DIR, 0.0)).xyz); float back = max(0.0, dot(normal, -toSun)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, 1.7, 0.5) * back * 0.55 * step(diffuseColor.r, diffuseColor.g * 1.2); }`,
        pars: `varying vec3 vFinish;\n#define SUN_DIR vec3(${SUN.map((v) => v.toFixed(4)).join(', ')})`,
    });
    const depth = patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }), `sommar-leaf-d-${name}`, { begin: k });
    return { mat, depth };
}
/** Towards the sun: high, behind one's left shoulder at the first tee. */
export const SUN: [number, number, number] = (() => { const v = [-0.52, 0.74, 0.30], l = Math.hypot(...v); return v.map((q) => q / l) as [number, number, number]; })();
