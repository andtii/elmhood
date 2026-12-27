// What every shader of the flying game shares: the light, the haze and the sky's colour, and the land read from its
// textures (its height, what it is, where each forest tree stands), the same on the graphics card as in land.ts.
import { Matrix4, Vector2, Vector3, type IUniform, type Texture } from 'three';

/** Where the sun stands: fixed, so its light and shadows lie painted in the ground (ground.ts). */
export const SUN = new Vector3(-0.62, 0.60, 0.50).normalize();
/** How far towards the sun its picture of what casts a shadow is taken from (m). */
export const CAST_FROM = 60;
/** A forest's trees stand one in each cell of this many metres. */
export const TREE_CELL = 5.5;

export const shared = {
    uTime: { value: 0 }, uEye: { value: new Vector3() }, uSun: { value: SUN },
    tFar: { value: null }, tLand: { value: null }, tSlot: { value: null }, tTownH: { value: null }, tTownL: { value: null },
    /** the region's corner; how far out trees stand by themselves before the ground takes over */
    uMin: { value: [0, 0] }, uStand: { value: 900 },
    /** what the ship or the flyer casts: the sun's own picture of them (world.ts), where it is, how wide and deep it is (m) */
    tCast: { value: null as Texture | null }, uCast: { value: new Matrix4() }, uCastSize: { value: new Vector2(1, 1) },
} satisfies Record<string, IUniform>;

export const NOISE = /* glsl */ `
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 7.1) * 0.27 + vn(p * 4.1 + 3.7) * 0.15 + vn(p * 8.3) * 0.08; }
`;

/** The light, the sky as a colour in any direction, and the haze between the eye and a place. */
export const LIGHT = /* glsl */ `
uniform vec3 uSun, uEye; uniform float uTime;
const vec3 SUNLIGHT = vec3(3.5, 2.95, 2.25), SHADE = vec3(0.50, 0.74, 0.95);
vec3 skyAt(vec3 d) {
    float y = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
    vec3 c = mix(vec3(1.30, 1.02, 0.86), vec3(0.42, 0.92, 1.06), smoothstep(0.0, 0.16, y));
    c = mix(c, vec3(0.13, 0.42, 0.78), smoothstep(0.08, 0.52, y)); c = mix(c, vec3(0.07, 0.13, 0.42), smoothstep(0.42, 1.0, y));
    return c + vec3(1.0, 0.52, 0.30) * (pow(s, 5.0) * 0.30 + pow(s, 42.0) * 0.55);
}
vec3 haze(vec3 c, vec3 p) {
    vec3 v = p - uEye; float l = length(v), y = max(0.0, min(p.y, uEye.y) - 120.0), k = 1.0 - exp(-l * (0.000040 + 0.000075 * exp(-y / 260.0)) - pow(l / 21000.0, 3.0));
    vec3 d = v / max(l, 1e-3); return mix(c, skyAt(normalize(vec3(d.x, max(d.y, 0.0) + 0.035, d.z))), k);
}
`;

/** How much of the sun gets past the ship to a place far under it, 0..1: softer the farther down. */
export const CAST = /* glsl */ `
uniform highp sampler2DShadow tCast; uniform mat4 uCast; uniform vec2 uCastSize;
float castAt(vec3 p) {
    vec3 q = (uCast * vec4(p, 1.0)).xyz; vec2 e = abs(q.xy - 0.5); if (max(e.x, e.y) > 0.5 || q.z < 0.0) return 1.0;
    float r = (0.05 + max(0.0, q.z * uCastSize.y - ${CAST_FROM.toFixed(1)}) * 0.0055) / uCastSize.x, s = textureLod(tCast, vec3(q.xy, 0.9999), 0.0);
    for (int i = 0; i < 8; i++) { float a = float(i) * 2.4 + 0.7; s += textureLod(tCast, vec3(q.xy + vec2(cos(a), sin(a)) * r * sqrt((float(i) + 1.0) / 8.0), 0.9999), 0.0); }
    return s / 9.0;
}
`;

/** The land read from its textures: `landY` its height, `slotOf` which tile of the towns, `kindAt` what it is. */
export const LAND_GLSL = /* glsl */ `
uniform highp usampler2D tFar, tSlot, tTownH, tLand, tTownL; uniform vec2 uMin;
const int ACROSS = __ACROSS__; const float FLOOR_ = __LO__, STEP_ = __K__; const ivec2 FAR_ = ivec2(__FW__, __FH__), LAND_ = ivec2(__LW__, __LH__);
int slotOf(vec2 p) { ivec2 t = ivec2(floor((p - uMin) / 250.0)); if (t.x < 0 || t.y < 0 || t.x >= __SW__ || t.y >= __SH__) return -1; return int(texelFetch(tSlot, t, 0).r) - 1; }
float grid(highp usampler2D s, ivec2 o, ivec2 most, vec2 u) {
    ivec2 i = ivec2(clamp(floor(u), vec2(0.0), vec2(most - 2))); vec2 f = clamp(u - vec2(i), 0.0, 1.0); i += o;
    float a = float(texelFetch(s, i, 0).r), b = float(texelFetch(s, i + ivec2(1, 0), 0).r), c = float(texelFetch(s, i + ivec2(0, 1), 0).r), d = float(texelFetch(s, i + ivec2(1, 1), 0).r);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * STEP_ + FLOOR_;
}
float landY(vec2 p) {
    int s = slotOf(p); vec2 q = p - uMin;
    if (s < 0) return grid(tFar, ivec2(0), FAR_, q / 50.0);
    return grid(tTownH, ivec2(s % ACROSS, s / ACROSS) * 26, ivec2(26), mod(q, 250.0) / 10.0);
}
int kindAt(vec2 p) {
    int s = slotOf(p); vec2 q = p - uMin;
    if (s < 0) return int(texelFetch(tLand, clamp(ivec2(q / 10.0), ivec2(0), LAND_ - 1), 0).r);
    return int(texelFetch(tTownL, ivec2(s % ACROSS, s / ACROSS) * 100 + ivec2(mod(q, 250.0) / 2.5), 0).r);
}
`;

/** One tree of the forest: cell (whole numbers) to where it stands, how wide and high, what it is and its colour. */
export const TREE_GLSL = /* glsl */ `
struct Tree { vec2 at; float r, h, leaf; vec3 col; };
Tree treeOf(vec2 cell) {
    vec2 j = h22(cell), k = h22(cell + 71.7); Tree t; t.at = (cell + 0.5 + (j - 0.5) * 0.72) * ${TREE_CELL.toFixed(1)};
    float wood = vn(t.at * 0.006 + 40.0), birch = step(0.80 - 0.45 * smoothstep(0.52, 0.80, wood), k.x);
    t.leaf = birch; t.h = mix(13.0, 10.5, birch) * (0.68 + 0.62 * k.y) * (0.86 + 0.3 * wood); t.r = mix(2.05, 2.7, birch) * (0.8 + 0.42 * j.x);
    vec3 fir = mix(vec3(0.030, 0.105, 0.072), vec3(0.072, 0.150, 0.052), k.y), green = mix(vec3(0.185, 0.300, 0.045), vec3(0.330, 0.330, 0.050), j.y);
    t.col = mix(fir, green, birch) * (0.82 + 0.4 * j.x); return t;
}
`;
