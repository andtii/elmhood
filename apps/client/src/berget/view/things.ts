// The material of everything that stands on the snow or rides it: one shader in the mountain's light
// (glsl.ts), with snow lying on what faces up, and wind in the trees. Works for a single thing, for
// many at once (instanced) and for the rider's clothes (bones).
import { Color, DoubleSide, FrontSide, ShaderMaterial, Vector3, type MeshStandardMaterial } from 'three';
import { LIGHT, PRESS, shared } from './glsl.ts';
import { N, CELL, X0, Z0 } from '../terrain.ts';

export type Look = {
    color?: string | Color; rough?: number; metal?: number;
    /** snow on what faces up: 0 none .. 1 much */
    snow?: number;
    glow?: string;
    /** a light in it that is on only in the evening */
    evening?: string;
    /** 1: needles (let light through, sway); 2: rock (layers); 3: cloth (weave and creases); 4: snow */
    kind?: 0 | 1 | 2 | 3 | 4;
    double?: boolean;
    /** its colours are its corners' */
    painted?: boolean;
};

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uTime; uniform float uKindOf;
varying vec3 vP, vN, vO; varying float vPick;
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
varying vec3 vTint;
#endif
void main() {
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    vTint = color.rgb;
#endif
    vec3 transformed = position, objectNormal = normal; vO = position;
#ifdef USE_SKINNING
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
#endif
    mat4 m = modelMatrix; vPick = 0.5;
#ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
    vPick = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
#endif
    vec4 w = m * vec4(transformed, 1.0);
    if (uKindOf == 1.0) { float s = position.y * position.y * 0.0011; w.x += sin(uTime * 1.1 + w.x * 0.2 + w.z * 0.13) * s; w.z += sin(uTime * 0.83 + w.z * 0.17) * s * 0.7; }
    vP = w.xyz; vN = normalize(mat3(m) * objectNormal);
    gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = LIGHT + /* glsl */ `
varying vec3 vP, vN, vO; varying float vPick;
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
varying vec3 vTint;
#endif
uniform vec3 uColor, uGlow, uLate; uniform float uRough, uMetal, uSnow, uKindOf;
void main() {
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    vec3 v = uEye - vP; float dist = length(v); v /= dist;
    vec4 l = texture(uLie, (vP.xz - vec2(${X0}.0, ${Z0}.0) + ${CELL / 2}.0) / ${N * CELL}.0);
    vec3 c = uColor; float rough = uRough, open = 1.0;
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    c *= vTint; rough = mix(0.12, rough, smoothstep(0.03, 0.09, max(vTint.r, max(vTint.g, vTint.b)))); // dark panes shine
#endif
    float sun = nearSun(vP, n, mix(1.0, l.z, uKindOf == 1.0 ? 0.65 : 1.0));
    if (uKindOf == 1.0) {
        // needles: darker inside the tree, a little different from tree to tree
        c *= 0.72 + 0.62 * vPick; float in_ = clamp(length(vO.xz) * 0.55 + 0.12, 0.0, 1.0); open = 0.30 + 0.70 * in_;
        c *= 0.65 + 0.7 * texture(uGrain, vO.xz * 0.7 + vO.y * 0.31).r;
    } else if (uKindOf == 2.0) {
        vec3 w = abs(n); w /= w.x + w.y + w.z; vec3 q = vP * 0.13;
        float a = texture(uGrain, q.zy).r * w.x + texture(uGrain, q.xy).r * w.z + texture(uGrain, q.xz).r * w.y, b = texture(uGrain, q.zy * 4.7).r * w.x + texture(uGrain, q.xy * 4.7).r * w.z + texture(uGrain, q.xz * 4.7).r * w.y;
        vec2 d = texture(uBumps, q.zy * 3.0).xy * w.x + texture(uBumps, q.xy * 3.0).xy * w.z + texture(uBumps, q.xz * 3.0).xy * w.y - 0.5;
        n = normalize(n + vec3(d.x, d.y, d.x) * 0.95 + vec3(0.0, sin((vP.y + a * 2.0) * 7.0) * 0.07, 0.0));
        c = mix(vec3(0.115, 0.108, 0.105), vec3(0.31, 0.295, 0.28), smoothstep(0.25, 0.75, a * 0.5 + b * 0.5)); c = mix(c, vec3(0.24, 0.19, 0.14), smoothstep(0.55, 0.8, b) * 0.5); c *= 0.6 + 0.6 * smoothstep(0.25, 0.65, b);
        open = 0.62 + 0.38 * n.y;
    } else if (uKindOf == 3.0) {
        vec2 d = texture(uBumps, vO.xy * 2.1 + vO.z).xy - 0.5, d2 = texture(uBumps, vO.yx * vec2(9.0, 13.0) + vO.zz * 7.0).xy - 0.5;
        n = normalize(n + vec3(d.x, d.y, d.x * 0.6) * 0.42 + vec3(d2.x, d2.y, d2.x) * 0.16);
        // cloth is lighter seen from the side
        c += c * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 1.1;
    }
    float white = uKindOf == 4.0 ? 1.0 : 0.0;
    if (white > 0.0) { vec4 b = texture(uBumps, vP.xz * 0.35) * 2.0 - 1.0, e = texture(uBumps, vP.xz * 2.7 + vP.y) * 2.0 - 1.0; n = normalize(n + vec3(b.x, 0.0, b.y) * 0.12 + vec3(e.x, e.y * 0.5, e.y) * 0.16 * (1.0 - smoothstep(4.0, 20.0, dist))); }
    if (uSnow > 0.0) {
        float j = texture(uGrain, vP.xz * 0.37 + vP.y * 0.21).r;
        if (uKindOf == 1.0) white = max(white, smoothstep(90.0, 150.0, dist) * uSnow * smoothstep(0.30, 0.62, j + 0.22 * n.y));
        white = max(white, uSnow * smoothstep(0.62 - 0.42 * uSnow, 0.80 - 0.30 * uSnow, n.y + (j - 0.5) * 0.7));
    }
    c = mix(c, vec3(0.90, 0.925, 0.95), white); rough = mix(rough, 0.75, white);
    float nl = dot(n, uSun), lit = max(0.0, nl) * sun;
    if (uKindOf == 1.0) lit = max(0.0, (nl + 0.35) / 1.35) * sun;
    lit = mix(lit, max(0.0, (nl + 0.16) / 1.16) * sun, white);
    vec3 o = c * (1.0 - uMetal) * (SUNLIGHT * lit + skylight(n, open) + lamplight(vP, n) * (1.0 - 0.6 * smoothstep(0.3, 0.8, n.y)) * open);
    vec3 r = reflect(-v, n); float fr = pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 f0 = mix(vec3(0.04), c, uMetal), sky = r.y > -0.05 ? skyAt(normalize(vec3(r.x, max(r.y, 0.02), r.z))) : vec3(0.80, 0.86, 0.98) * 1.6 * uDim;
    float mirror = (1.0 - rough) * (1.0 - rough) * (1.0 - white);
    o += sky * (f0 + (1.0 - f0) * fr) * mirror * open;
    float sg = gloss(n, v, max(rough, 0.12)); o += SUNLIGHT * sg * mix(1.0, 6.0, uMetal) * f0 * 14.0 * max(nl, 0.0) * sun * (1.0 - white * 0.8) * 0.5;
    if (uKindOf == 1.0) o += c * SUNLIGHT * 0.55 * pow(max(dot(-v, uSun), 0.0), 4.0) * sun; // light through the needles
    o += uGlow * (1.0 + 6.0 * uNight) + uLate * uNight;
    gl_FragColor = vec4(pressed(air(o, vP)), 1.0);
}`;

export function thing(l: Look): ShaderMaterial {
    return new ShaderMaterial({
        side: l.double ? DoubleSide : FrontSide, vertexColors: !!l.painted, vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { ...shared, uColor: { value: new Color(l.color ?? (l.painted ? '#fff' : '#888')) }, uGlow: { value: new Color(l.glow ?? '#000') }, uLate: { value: new Color(l.evening ?? '#000').multiplyScalar(3) }, uRough: { value: l.rough ?? 0.8 }, uMetal: { value: l.metal ?? 0 }, uSnow: { value: l.snow ?? 0 }, uKindOf: { value: l.kind ?? 0 } },
    });
}
/** The same matter for things on their way from one step of detail to the next: between `to - over` and `to` metres off the
 *  one goes (`out`) and the other comes, point by point, so nothing is seen to change. (A matter of its own: leaving points
 *  out costs a tablet's graphics card much, so only the few that are on their way have it.) */
export function melting(m: ShaderMaterial, to: number, over: number, out: boolean): ShaderMaterial {
    return new ShaderMaterial({
        side: m.side, uniforms: { ...m.uniforms, uMelt: { value: new Vector3(to, over, out ? 1 : 0) } },
        vertexShader: m.vertexShader.replace('void main() {', 'varying float vFar; uniform vec3 uEye;\nvoid main() {').replace('vP = w.xyz;', 'vP = w.xyz; vFar = length(m[3].xz - uEye.xz);'),
        fragmentShader: m.fragmentShader.replace('void main() {', 'varying float vFar; uniform vec3 uMelt;\nvoid main() { { float k = clamp((uMelt.x - vFar) / uMelt.y, 0.0, 1.0), h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (uMelt.z > 0.5 ? h >= k : h < k) discard; }'),
    });
}
/** The same, with the colour and the smoothness a model was made with. */
export function asMade(m: MeshStandardMaterial, l: Look = {}): ShaderMaterial {
    const g = l.glow ?? (m.emissive ? `#${m.emissive.getHexString()}` : '#000');
    return thing({ color: m.color, rough: m.roughness, metal: m.metalness, ...l, glow: g });
}
/** A shade of a rider (skuggning.ts): cold light one sees through, brightest at its edges, gone right before the eye. */
export const seeThrough = () => new ShaderMaterial({
    transparent: true, uniforms: { ...shared, uKindOf: { value: 0 }, uHere: { value: 1 } }, vertexShader: VERT,
    fragmentShader: PRESS + `uniform vec3 uEye; uniform float uHere; varying vec3 vP, vN;
        void main() { vec3 v = uEye - vP; float d = length(v), e = 1.0 - abs(dot(normalize(vN), v / d)), a = mix(0.62 + 0.3 * e * e, 0.92, smoothstep(8.0, 30.0, d)) * smoothstep(2.6, 6.5, d) * uHere; if (a < 0.004) discard; gl_FragColor = vec4(pressed(mix(vec3(0.01, 0.13, 0.85), vec3(0.15, 0.9, 2.4), e * e * e * (1.0 - smoothstep(8.0, 30.0, d)))), a); }`,
});
/** What the sun's own picture is drawn with: depth only. */
export const depthOnly = () => new ShaderMaterial({
    side: DoubleSide, uniforms: { uTime: shared.uTime, uKindOf: { value: 0 } },
    vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
});
