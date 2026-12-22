// The light on the mountain, in one place: the sun, the blue of the sky, the air between, the shadows.
// Everything drawn uses these lines, so the snow, the trees and the rider stand in the same light.
import { Matrix4, Vector2, Vector3, type Texture } from 'three';
import { SUN } from '../bake.ts';
import { CELL, N, X0, Z0 } from '../terrain.ts';

/** What every shader is told, once a picture. */
export const shared = {
    uSun: { value: new Vector3(...SUN) },
    uEye: { value: new Vector3() },
    uTime: { value: 0 },
    uGrain: { value: null as Texture | null },
    uBumps: { value: null as Texture | null },
    /** the sun's own picture of what is near (depth), and the way into it */
    uShade: { value: null as Texture | null },
    uShadeM: { value: new Matrix4() },
    uShadeMid: { value: new Vector3() },
    uShadeR: { value: 45 },
    /** the mountain's own shade and lean, for things standing on it */
    uLie: { value: null as Texture | null },
    /** the tracks in the snow round the rider: the middle, and how wide the picture is (0: none) */
    uTrack: { value: null as Texture | null },
    uTrackMid: { value: new Vector2() },
    uTrackW: { value: 0 },
    /** day or evening (evening.ts): the sun's or the moon's light, the sky's, 1 in the evening, how bright what is only a number is */
    uSunC: { value: new Vector3(5.9, 5.1625, 4.13) }, uSkyC: { value: new Vector3(0.4026, 0.6832, 1.22) }, uNight: { value: 0 }, uDim: { value: 1 },
    /** how much lamplight falls where, and the lamp on the rider's forehead */
    uLamps: { value: null as Texture | null }, uHead: { value: new Vector3() }, uHeadTo: { value: new Vector3(0, 0, 1) },
    /** above 0 the picture is kept in eight bits (see PRESS; post.ts opens it again) */
    uPress: { value: 0 },
};

/** Lets go of the mountain's pictures when one leaves it: this table lives as long as the page. */
export function forget() { for (const k of ['uGrain', 'uBumps', 'uShade', 'uLie', 'uTrack', 'uLamps'] as const) shared[k].value = null; }

/** The light put into eight bits a colour, as evenly as the eye sees it: snow is fifty times as bright as a
 *  dark jacket, and an edge evened out between them as they are stays a staircase. */
export const PRESS = `uniform float uPress;
vec3 pressed(vec3 c) {
    if (uPress <= 0.0) return c;
    return sqrt(c / (uPress + max(c.r, max(c.g, c.b)))) + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}
`;

export const LIGHT = /* glsl */ `
precision highp sampler2DShadow;
uniform vec3 uSun, uEye, uShadeMid; uniform float uTime, uShadeR;
${PRESS}
uniform sampler2D uGrain, uBumps, uLie; uniform sampler2DShadow uShade; uniform mat4 uShadeM;
uniform vec3 uSunC, uSkyC, uHead, uHeadTo; uniform float uNight, uDim; uniform sampler2D uLamps;
#define SUNLIGHT uSunC
#define SKYLIGHT uSkyC

// the sky towards d (above the horizon; below it, the haze)
vec3 skyAt(vec3 d) {
    float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
    if (uNight > 0.5) return mix(vec3(0.030, 0.060, 0.135), vec3(0.0045, 0.0095, 0.032), 1.0 - exp(-h * 3.0)) + vec3(0.55, 0.72, 1.0) * (pow(s, 6.0) * 0.025 + pow(s, 60.0) * 0.07 + pow(s, 900.0) * 0.5);
    vec3 zenith = vec3(0.045, 0.185, 0.62), low = vec3(0.50, 0.76, 1.12);
    vec3 c = mix(low, zenith, 1.0 - exp(-h * 3.4));
    c = mix(c, vec3(1.02, 1.0, 0.98), exp(-h * 13.0) * 0.55);
    // round the sun it is whiter and warmer
    c += vec3(1.0, 0.80, 0.55) * (pow(s, 5.0) * 0.22 + pow(s, 48.0) * 0.55 + pow(s, 700.0) * 2.2);
    return c * 1.55;
}
// what the air between does to a colour: far things go blue, and pale towards the sun
vec3 air(vec3 c, vec3 p) {
    vec3 v = p - uEye; float d = length(v); v /= max(d, 1e-3);
    float y0 = uEye.y, y1 = p.y;
    // thinner higher up: the mean of the way
    float hz = 620.0, dy = y1 - y0, a = exp(-(y0 - 100.0) / hz), k = abs(dy) < 1.0 ? a : a * (1.0 - exp(-dy / hz)) * hz / dy;
    float n = d * (0.35 + k);
    vec3 t = exp(-n * vec3(0.62, 0.86, 1.25) * 1.9e-4);
    vec3 dir = normalize(vec3(v.x, max(v.y, 0.0) * 0.4 + 0.045, v.z));
    return c * t + skyAt(dir) * 0.80 * (1.0 - t);
}
// sun or shade: the near picture's, and further off the mountain's own
float nearSun(vec3 p, vec3 n, float far) {
    float e = max(length(p.xz - uShadeMid.xz) / uShadeR, 0.0);
    if (e > 1.0) return far;
    vec3 q = (uShadeM * vec4(p + n * 0.045, 1.0)).xyz;
    vec2 o = vec2(0.85 / 2048.0);
    float r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
    vec2 a = vec2(cos(r), sin(r)) * o, b = vec2(-a.y, a.x);
    float s = texture(uShade, vec3(q.xy + a * 1.6, q.z)) + texture(uShade, vec3(q.xy - a * 1.6, q.z)) + texture(uShade, vec3(q.xy + b * 1.6, q.z)) + texture(uShade, vec3(q.xy - b * 1.6, q.z));
    return mix(s * 0.25, far, smoothstep(0.78, 1.0, e));
}
vec3 skylight(vec3 n, float open) {
    // from above blue, from below what the snow throws back
    float u = n.y * 0.5 + 0.5;
    return (SKYLIGHT * (0.30 + 0.70 * u) + vec3(0.62, 0.60, 0.60) * (1.0 - u) * 0.75 * uDim) * open;
}
// what lamps throw on a spot in the evening: those that stand (one picture of them all), and the rider's own
vec3 lamplight(vec3 p, vec3 n) {
    if (uNight < 0.5) return vec3(0.0);
    vec3 c = vec3(1.0, 0.66, 0.34) * 2.9 * texture(uLamps, (p.xz - vec2(${X0}.0, ${Z0}.0) + ${CELL / 2}.0) / ${N * CELL}.0).r;
    vec3 h = p - uHead; float d = length(h); h /= max(d, 0.01);
    return c + vec3(1.0, 0.93, 0.80) * 1.5 * smoothstep(0.80, 0.985, dot(h, uHeadTo)) * smoothstep(1.0, 3.5, d) * (1.0 - smoothstep(18.0, 62.0, d)) / (1.0 + d * d * 0.004) * (0.35 + 0.65 * max(0.0, -dot(n, h)));
}
float gloss(vec3 n, vec3 v, float rough) {
    vec3 h = normalize(v + uSun); float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.0), d = nh * nh * (a2 - 1.0) + 1.0;
    float f = 0.04 + 0.96 * pow(1.0 - max(dot(v, h), 0.0), 5.0);
    return a2 / (3.1416 * d * d) * f * 0.25 / max(0.12, dot(n, v));
}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// noise without end (no picture to see repeated), for what is far away
float endless(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// crystals: small mirrors lying every way, a few of which throw the sun into one's eye
float crystals(vec3 p, vec3 v, float dist) {
    float l = log2(max(dist, 1.5) * 0.55), f = fract(l), s = 0.0; vec3 h = normalize(v + uSun);
    for (int i = 0; i < 2; i++) {
        float size = 0.0085 * exp2(floor(l) + float(i));
        vec2 g = p.xz / size, id = floor(g), r = hash22(id), c = fract(g) - 0.5 - (r - 0.5) * 0.5;
        vec2 t = hash22(id + 71.7) * 2.0 - 1.0; vec3 m = normalize(vec3(t.x, 1.1, t.y));
        float on = smoothstep(0.985, 0.9985, dot(m, h)) * (1.0 - smoothstep(0.08, 0.34, length(c)));
        s += on * (i == 0 ? 1.0 - f : f);
    }
    return s;
}
`;
