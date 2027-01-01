// The factory's light and materials: one shader for everything in it. The sun comes in through the windows (a map of its
// shadows, drawn once, since the house never moves, and a small one that follows the rider), the daylight and the tubes
// under the ceiling are worked out from where a point is, and a polished floor mirrors both. What a thing is made of is a
// number at its corners (level.ts: MAT, and more here), so a whole storey is drawn in one go.
import { DataTexture, Matrix4, RGBAFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, ShaderMaterial, UnsignedByteType, Vector3, Vector4, type Texture } from 'three';
import { LIFT, T, WING, X, Z } from '../level.ts';

/** More kinds than the level's own: cloth, skin and other smooth things, a tyre, a picture on a wall. */
export const KIND = { cloth: 10, smooth: 11, tyre: 12, art: 13, face: 14 } as const;
/** Towards the sun: low in the morning, in through the front. */
export const SUN = new Vector3(-0.42, 0.50, -0.76).normalize();
export const shared = {
    uNoise: { value: null as Texture | null }, uAo: { value: null as Texture | null }, uArt: { value: null as Texture | null },
    uSunMap: { value: null as Texture | null }, uSunMat: { value: new Matrix4() }, uMeMap: { value: null as Texture | null }, uMeMat: { value: new Matrix4() },
    uTime: { value: 0 }, /** the rider: where, and how high over the floor */ uMe: { value: new Vector4(0, -99, 0, 0) }, uMeWay: { value: new Vector3(0, 0, 1) }, uSoft: { value: 1 },
};
const f = (n: number) => n.toFixed(3);

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aTint; attribute vec2 aKind; attribute vec2 aUv;
varying vec3 vP, vN, vO; varying vec4 vT; varying vec2 vU; flat varying vec2 vK;
void main() {
    vec3 transformed = position, objectNormal = normal; vO = position;
    #ifdef USE_SKINNING
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    #endif
    #ifdef USE_INSTANCING
    transformed = (instanceMatrix * vec4(transformed, 1.0)).xyz; objectNormal = mat3(instanceMatrix) * objectNormal;
    #endif
    vec4 w = modelMatrix * vec4(transformed, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; vT = vec4(pow(aTint.rgb, vec3(2.2)), aTint.a); vU = aUv; vK = aKind;
    gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const LIGHT = /* glsl */ `
uniform highp sampler2DShadow uSunMap, uMeMap; uniform sampler2D uNoise; uniform mat4 uSunMat, uMeMat; uniform float uTime, uSoft; uniform vec4 uMe; uniform vec3 uMeWay;
const vec3 SUN = vec3(${f(SUN.x)}, ${f(SUN.y)}, ${f(SUN.z)}), SUNCOL = vec3(13.5, 10.2, 6.6), SKY = vec3(0.72, 0.92, 1.16);
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float sunAt(vec3 p, vec3 n) {
    vec4 q = uSunMat * vec4(p + n * 0.07, 1.0); vec2 px = uSoft / vec2(textureSize(uSunMap, 0)); float a = grain(gl_FragCoord.xy) * 6.283, s = 0.0; vec2 d = vec2(cos(a), sin(a)) * px;
    s += texture(uSunMap, vec3(q.xy + d * 0.5, q.z)); s += texture(uSunMap, vec3(q.xy - d, q.z)); s += texture(uSunMap, vec3(q.xy + vec2(-d.y, d.x) * 1.3, q.z)); s += texture(uSunMap, vec3(q.xy - vec2(-d.y, d.x) * 0.8, q.z)); s *= 0.25;
    vec4 m = uMeMat * vec4(p + n * 0.02, 1.0); if (all(greaterThan(m.xyz, vec3(0.0))) && all(lessThan(m.xyz, vec3(1.0)))) { vec2 e = d * vec2(textureSize(uSunMap, 0)) / vec2(textureSize(uMeMap, 0)); s *= 0.5 * (texture(uMeMap, vec3(m.xy + e, m.z)) + texture(uMeMap, vec3(m.xy - e, m.z))); }
    return s;
}
// the tubes' light, a colour for each of the three rows in each storey and in the wing
const vec3 TUBE[15] = vec3[15](
    vec3(1.00, 0.72, 0.42), vec3(1.00, 0.80, 0.55), vec3(0.95, 0.66, 0.36),
    vec3(0.95, 0.92, 0.72), vec3(1.00, 0.86, 0.58), vec3(0.95, 0.90, 0.72),
    vec3(1.05, 0.28, 0.72), vec3(0.72, 0.82, 1.05), vec3(0.14, 0.86, 1.05),
    vec3(0.74, 1.00, 0.82), vec3(0.86, 1.02, 0.90), vec3(0.74, 1.00, 0.84),
    vec3(1.05, 0.74, 0.42), vec3(1.05, 0.80, 0.50), vec3(1.05, 0.70, 0.40));
int placeOf(vec3 p, vec3 n) { return p.z > ${f(Z + 0.5)} ? 4 : clamp(int(floor((p.y + n.y * 0.3 + 0.3) / ${f(T)})), 0, 3); }
/** Whether a tube is lit there: some are dead, one or two flicker. */
float lit(int pl, int row, float along) { float c = floor(along / 6.0), h = fract(sin(c * 12.98 + float(pl * 7 + row * 3) * 4.1) * 43758.5); float on = h < 0.14 ? 0.05 : 1.0; if (h > 0.95) on *= 0.55 + 0.45 * step(0.35, fract(sin(floor(uTime * 11.0) * 7.3) * 91.7)); return on; }
vec3 roomLight(vec3 p, vec3 n, int pl) {
    vec3 E = vec3(0.060, 0.064, 0.074); bool wing = pl == 4; float along = wing ? p.z : p.x, across = wing ? p.x - 27.5 : p.z, y0 = wing ? 7.0 : float(pl) * ${f(T)} + 6.3, na = wing ? n.x : n.z, gap = wing ? 18.5 : 14.0;
    for (int i = 0; i < 3; i++) {
        vec2 d = vec2(y0 - p.y, float(i - 1) * gap - across); float r2 = dot(d, d) + 0.5, c = (n.y * d.x + na * d.y) / sqrt(r2); float u = fract(along / 6.0) - 0.5, k = mix(lit(pl, i, along), 0.5 * (lit(pl, i, along - 6.0) + lit(pl, i, along + 6.0)), smoothstep(0.1, 0.5, abs(u)) * 0.5);
        E += TUBE[pl * 3 + i] * k * (0.22 + 0.78 * max(0.0, c)) * (wing ? 3.4 : 2.5) / (1.0 + r2 * (wing ? 0.045 : 0.085)) * (1.0 - 0.35 * abs(u) * smoothstep(3.0, 0.5, r2));
    }
    if (!wing) {
        float d = p.z + ${f(Z)}, yy = p.y - float(pl) * ${f(T)} - 3.9, g = exp(-yy * yy * 0.05);
        E += SKY * 1.7 * (0.22 + 0.78 * max(0.0, -n.z)) * g / (1.0 + d * d * 0.020);
        float w = ${f(Z)} - p.z; E += SKY * 0.9 * smoothstep(0.0, -8.0, p.x) * (0.22 + 0.78 * max(0.0, n.z)) * g / (1.0 + w * w * 0.03);
        float e = ${f(X)} - abs(p.x); E += SKY * 0.7 * (0.22 + 0.78 * max(0.0, n.x * sign(p.x))) * g / (1.0 + e * e * 0.03);
        // the sunny floor lights up what is over it
        E += vec3(1.25, 0.80, 0.42) * 0.55 * exp(-max(0.0, d - 3.0) * 0.16) * (0.55 - 0.45 * n.y);
    } else E += SKY * (0.45 + 0.35 * n.y) + vec3(1.2, 0.85, 0.5) * 0.16 * (0.6 - 0.4 * n.y);
    return E;
}
/** What little light the rider keeps from the floor. */
float underMe(vec3 p) { vec3 d = p - uMe.xyz; float a = dot(d, uMeWay), s = length(d - uMeWay * clamp(a, -0.45, 0.45)), h = max(0.0, uMe.w); return 1.0 - 0.62 * smoothstep(0.62 + h * 0.5, 0.0, s) / (1.0 + h * 2.2); }
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uAo, uArt; varying vec3 vP, vN, vO; varying vec4 vT; varying vec2 vU; flat varying vec2 vK;
${LIGHT}
vec4 N4(vec2 p) { return texture2D(uNoise, p); }
float line(float x, float w) { float f = abs(fract(x - 0.5) - 0.5), a = fwidth(x); return 1.0 - smoothstep(w, w + a * 1.2, f); }
/** What is outside: a bright morning, the wood on the other side of the lake. */
vec3 outside(vec3 d) { float a = atan(d.x, d.z), h = d.y; vec3 s = mix(vec3(1.9, 2.2, 2.35), vec3(0.75, 1.35, 2.3), smoothstep(0.0, 0.7, h)); s += vec3(3.0, 2.0, 1.0) * pow(max(0.0, dot(d, SUN)), 12.0);
    float t = N4(vec2(a * 1.9, 0.3)).r * 0.10 + N4(vec2(a * 9.0, 0.7)).g * 0.05 + 0.01; s = mix(s, mix(vec3(0.16, 0.25, 0.12), vec3(0.36, 0.46, 0.34), N4(vec2(a * 14.0, h * 9.0)).r), smoothstep(t + 0.012, t - 0.012, h)); s = mix(s, vec3(0.62, 0.66, 0.52), smoothstep(-0.05, -0.16, h)); return s; }
void main() {
    vec3 n = normalize(vN), v = normalize(vP - cameraPosition); if (!gl_FrontFacing) n = -n; int kind = int(vK.x + 0.5), pl = placeOf(vP, n); vec3 alb = vT.rgb; float gloss = 0.08, ao = vT.a, alpha = 1.0, metal = 0.0; vec3 bump = vec3(0.0), glow = vec3(0.0);
    vec2 fl = vP.xz, wl = abs(n.x) > abs(n.z) ? vP.zy : vP.xy; bool up = n.y > 0.7; float low = pl == 4 ? ${f(WING.floor)} : float(pl) * ${f(T)}, hi = vP.y - low;
    if (kind == 9) { gl_FragColor = vec4(outside(v) * (0.80 + 0.30 * N4(wl * 0.11).r) * vT.rgb, 1.0); return; }
    if (kind == 7) { float k = vT.a; if (vK.y > 0.5) k *= lit(pl, int(vK.y) - 1, pl == 4 ? vP.z : vP.x); gl_FragColor = vec4(vT.rgb * 9.0 * k + 0.02, 1.0); return; }
    if (kind <= 1 && up) { // floors
        vec4 a = N4(fl * 0.043), b = N4(fl * 0.31), c = N4(fl * 1.7); float worn = smoothstep(0.35, 0.75, a.r * 0.7 + b.g * 0.3);
        if (pl == 1) { float row = floor(vP.z / 0.24), off = fract(sin(row * 12.99) * 437.5); float plank = floor(vP.x / 3.6 + off * 7.0), id = fract(sin(row * 3.1 + plank * 17.7) * 917.3); vec4 g = N4(vec2(vP.x * 0.12 + id * 9.0, vP.z * 2.1)); alb = mix(vec3(0.20, 0.115, 0.055), vec3(0.42, 0.27, 0.14), id * 0.6 + g.r * 0.5) * (0.75 + 0.45 * g.g); alb = mix(alb, vec3(0.56, 0.42, 0.25), smoothstep(0.60, 0.78, a.g + 0.2 * c.r) * 0.55);
            float j = max(line(vP.z / 0.24, 0.02), line(vP.x / 3.6 + off * 7.0, 0.0018)); alb *= 1.0 - 0.65 * j; gloss = 0.34 * worn * (1.0 - j); bump.xz = (g.rb - 0.5) * 0.10; }
        else if (pl == 3) { vec2 t = fl / 0.5, i = floor(t); float h = fract(sin(dot(i, vec2(12.9, 78.2))) * 43758.5), dk = mod(i.x + i.y, 2.0); alb = mix(vec3(0.30, 0.36, 0.30), vec3(0.055, 0.075, 0.070), dk) * (0.82 + 0.3 * h) * (0.72 + 0.5 * a.r); float j = max(line(t.x, 0.012), line(t.y, 0.012)); alb *= 1.0 - 0.5 * j; alb = mix(alb, vec3(0.20, 0.19, 0.17), smoothstep(0.58, 0.74, b.r + 0.25 * a.g) * 0.6); gloss = mix(0.62, 0.15, smoothstep(0.4, 0.7, b.r)) * (1.0 - j); bump.xz = (N4(fl * 0.9).rg - 0.5) * 0.035; }
        else { alb = mix(vec3(0.27, 0.265, 0.25), vec3(0.42, 0.41, 0.385), a.r * 0.6 + b.r * 0.5) * (0.84 + 0.26 * c.g); float crack = smoothstep(0.006, 0.0, abs(N4(fl * 0.071 + b.rg * 0.02).b - 0.5)) * smoothstep(0.45, 0.6, a.b); alb *= 1.0 - 0.42 * crack; float j = max(line(vP.x / 6.0, 0.003), line(vP.z / 6.0, 0.003)); alb *= 1.0 - 0.5 * j; alb = mix(alb, vec3(0.07), smoothstep(0.66, 0.80, a.b + 0.12 * b.b) * 0.5); gloss = 0.10 + 0.55 * smoothstep(0.50, 0.68, a.g); bump.xz = (c.rg - 0.5) * 0.10 * (1.0 - gloss);
            // the paint shop: what has dripped there for eighty years
            if (pl == 2) { vec3 col[5] = vec3[5](vec3(0.85, 0.06, 0.28), vec3(0.03, 0.48, 0.62), vec3(0.92, 0.55, 0.04), vec3(0.18, 0.55, 0.14), vec3(0.80, 0.80, 0.76)); for (int i = 0; i < 5; i++) { vec2 o = vec2(float(i) * 0.37, float(i) * 0.71); float s = N4(fl * 0.052 + o).r * 0.62 + N4(fl * 0.37 + o).g * 0.38, d = N4(mat2(0.8, 0.6, -0.6, 0.8) * fl * (0.61 + 0.07 * float(i)) + o).b * 0.8 + N4(fl * 0.083 + o.yx).g * 0.2; alb = mix(alb, col[i] * (0.75 + 0.4 * b.r), max(smoothstep(0.640, 0.655, s), smoothstep(0.735, 0.745, d)) * 0.88); } gloss *= 0.8; }
            if (pl == 0) { float e = vP.z - ${f(Z - 1.3)}; if (e > 0.0 && e < 0.9 && vP.x > 8.0) alb = mix(alb, fract((vP.x + vP.z) / 0.9) < 0.5 ? vec3(0.85, 0.60, 0.03) : vec3(0.03), 0.8 * smoothstep(0.75, 0.55, b.r)); } }
        // rubber where everybody rides, and the sand under the windows
        alb *= 1.0 - 0.35 * smoothstep(0.56, 0.72, N4(vec2(vP.x * 0.018, vP.z * 0.11)).r) * (pl == 4 ? 0.8 : 0.5); ao *= texture2D(uAo, vec2((vP.x + 60.0) / 120.0, (pl == 4 ? (vP.z - 21.0) / 124.0 * 0.5 : 0.5 + (float(pl) + (vP.z + 21.0) / 42.0) * 0.125))).r * (0.72 + 0.28 * smoothstep(0.0, 1.2, pl == 4 ? 99.0 : ${f(Z)} - abs(vP.z)));
    } else if (kind == 2 || kind == 6 || kind <= 1) { // plaster
        vec4 a = N4(wl * 0.06), b = N4(wl * 0.45); vec3 base = vec3(0.66, 0.65, 0.60); vec3 dado = pl == 0 ? vec3(0.30, 0.34, 0.30) : pl == 1 ? vec3(0.16, 0.30, 0.22) : pl == 2 ? vec3(0.34, 0.36, 0.40) : pl == 3 ? vec3(0.42, 0.33, 0.14) : vec3(0.28, 0.36, 0.38);
        if (abs(n.y) > 0.7 || kind == 6) { base = vec3(0.47, 0.465, 0.44); float bm = smoothstep(0.42, 0.40, abs(mod(vP.x, 6.0) - 3.0) - 2.2); alb = base * (0.72 + 0.4 * N4(fl * 0.08).r) * mix(0.72, 1.0, bm); gloss = 0.0; }
        else { float e = 1.75 + 0.01 * sin(wl.x * 3.0); alb = mix(dado, base, smoothstep(e - 0.012, e + 0.012, hi)); alb = mix(alb, vec3(0.05), (1.0 - smoothstep(0.02, 0.05, abs(hi - e - 0.07))) * 0.75);
            alb *= 0.74 + 0.36 * a.r + 0.10 * b.g; float drip = smoothstep(0.52, 0.80, N4(vec2(wl.x * 0.42, wl.y * 0.022)).r); alb *= 1.0 - 0.34 * drip * smoothstep(0.2, 4.0, hi); alb = mix(alb, vec3(0.40, 0.17, 0.085) * (0.7 + 0.5 * b.r), smoothstep(0.765, 0.78, a.g * 0.72 + b.b * 0.30)); alb *= 1.0 - 0.45 * exp(-hi * 1.6); gloss = hi < e ? 0.20 : 0.05; bump += vec3(b.r - 0.5, b.g - 0.5, b.b - 0.5) * 0.07; }
        if (vK.y > 0.5 && hi < 1.25 && hi > 0.06) alb = mix(alb, fract((vP.x + vP.z + vP.y) / 0.5) < 0.5 ? vec3(0.80, 0.55, 0.02) : vec3(0.025), 0.9 * smoothstep(0.72, 0.5, b.r)); // (the pillars' stripes)
        ao *= 1.0 - 0.45 * exp(-hi * 2.6); ao *= 1.0 - 0.3 * exp(-max(0.0, ${f(T - 0.6)} - hi) * 1.6) * (pl == 4 ? 0.0 : 1.0);
    } else if (kind == 3) { // plywood, painted and ridden bare again
        vec4 g = N4(vec2(vU.x * 0.9, vU.y * 0.09)), b = N4(vU * 0.16); vec3 wood = mix(vec3(0.34, 0.225, 0.125), vec3(0.54, 0.395, 0.245), g.r * 0.7 + b.r * 0.4); wood *= 0.84 + 0.3 * g.g; float ridden = vK.y > 0.5 ? smoothstep(0.42, 0.66, b.g * 0.6 + N4(vec2(vU.x * 0.35, vU.y * 0.03)).r * 0.5) : 0.25 * smoothstep(0.6, 0.7, b.g); alb = mix(vT.rgb * (0.82 + 0.3 * g.r), wood, ridden); vec2 s = vec2(vU.x / 1.22, vU.y / 2.44); float j = max(line(s.x, 0.005), line(s.y, 0.0028)); alb *= 1.0 - 0.7 * j;
        vec2 q = abs(fract(s * vec2(2.0, 4.0)) - 0.5); float sc = smoothstep(0.013, 0.007, length((0.5 - q) * vec2(0.61, 0.61) - vec2(0.03))); alb *= 1.0 - 0.6 * sc; alb *= 1.0 - 0.26 * smoothstep(0.58, 0.74, N4(vec2(vU.x * 1.6, vU.y * 0.035)).b) * (vK.y > 0.5 ? 1.0 : 0.0); gloss = 0.16 * (1.0 - ridden) + 0.05; bump += (g.rgb - 0.5) * 0.06;
    } else if (kind == 4) { vec4 b = N4(wl * 0.5 + vU * 0.3), c = N4(vec2(vU.x * 0.4, vU.y * 4.0)); float chip = smoothstep(0.62, 0.66, b.r * 0.6 + c.g * 0.42); alb = mix(vT.rgb * (0.8 + 0.3 * b.g), vec3(0.20, 0.12, 0.08), chip * step(vK.y, 0.005)); gloss = mix(0.45, 0.15, chip * step(vK.y, 0.005)) + 0.35 * vK.y; metal = vK.y; }
    else if (kind == 5) { vec4 g = N4(vec2(vU.x * 1.4, vU.y * 0.10)); alb = vT.rgb * (0.62 + 0.62 * g.r); gloss = 0.22; }
    else if (kind == 8) { float ch = step(0.5, fract(vU.y / 1.2 - uTime * 4.1 + abs(vU.x - 2.5) * 0.35)); alb = up ? mix(vec3(0.035), vec3(0.62, 0.42, 0.03), ch * 0.55 * step(0.5, fract(vU.y / 4.8 - uTime * 1.04))) * (0.7 + 0.5 * N4(vU * 0.4).r) : vec3(0.15, 0.26, 0.20); gloss = 0.12; }
    else if (kind == 10) { vec4 w = N4(vO.xy * 9.0 + vO.zz * 3.0), c = N4(vO.zy * 2.1 + vO.x); alb = vT.rgb * (0.72 + 0.40 * w.r + 0.22 * c.g); gloss = 0.0; bump += (w.rgb - 0.5) * 0.22; }
    else if (kind == 11) gloss = vK.y; else if (kind == 12) { float a = vU.x; alb = vec3(0.022) * (0.8 + 0.5 * step(0.5, fract(a * 46.0 + step(0.5, vU.y) * 0.5))); gloss = 0.1; }
    else if (kind == 13) { vec4 t = texture2D(uArt, vU); alpha = t.a * vT.a; if (alpha < 0.03) discard; vec4 b = N4(wl * 0.35); alb = pow(t.rgb / max(t.a, 0.01), vec3(2.2)) * (0.80 + 0.3 * b.r); alpha *= 1.0 - vK.y * 0.8 * smoothstep(0.60, 0.70, b.g * 0.6 + N4(wl * 0.07).r * 0.5); gloss = 0.14; ao = 1.0; }
    n = normalize(n + bump);
    // light
    vec3 E = roomLight(vP, n, pl) * ao * (kind >= 10 && kind <= 12 ? 1.25 : underMe(vP)); float nl = max(0.0, dot(n, SUN)), s = nl > 0.0 && (kind < 10 || kind == 13 || uMe.y > -50.0) ? sunAt(vP, normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0)) : 0.0; E += SUNCOL * nl * s;
    vec3 c = alb * (1.0 - metal * 0.75) * E; float fr = gloss * (0.045 + 0.955 * pow(1.0 - max(0.0, -dot(v, n)), 5.0)) * (1.0 + metal * 9.0); vec3 R = reflect(v, n);
    if (gloss > 0.02) {
        vec3 m = E * (metal > 0.3 ? 0.9 : 0.35); float rough = 0.05 + 0.25 * (1.0 - gloss);
        if (pl < 4 && up) { // the floor mirrors the windows and the tubes
            float to = R.z < 0.0 ? (-${f(Z)} - vP.z) / R.z : 1e5; vec3 h = vP + R * to; float w = rough * (0.3 + to * 0.16), y = h.y - low - 3.9, x = (fract((h.x + 57.0) / 5.7) - 0.5) * 5.7; if (to < 90.0) m = mix(m, outside(R) * 1.5, smoothstep(w, -w, abs(x) - 2.05) * smoothstep(w, -w, abs(y) - 1.6) * (0.75 + 0.25 * smoothstep(0.0, 0.3, abs(abs(x) - 0.68))));
            float tc = (low + 6.3 - vP.y) / max(R.y, 0.02); vec3 q = vP + R * tc; float row = floor(q.z / 14.0 + 0.5), dz = abs(q.z - row * 14.0), wt = 0.10 + rough * tc * 0.12, dx = abs(fract(q.x / 6.0) - 0.5) * 6.0; if (tc < 60.0 && abs(row) < 1.5) m += TUBE[pl * 3 + int(row) + 1] * lit(pl, int(row) + 1, q.x) * 6.0 * smoothstep(wt, 0.0, dz) * smoothstep(1.9 + wt, 1.9 - wt, dx) * 0.10 / (0.04 + wt);
        }
        vec3 H = normalize(SUN - v); m += min(vec3(9.0), SUNCOL * s * pow(max(0.0, dot(n, H)), 30.0 + 250.0 * gloss * gloss) * (1.0 + 8.0 * gloss));
        c += m * fr * (metal > 0.3 ? vT.rgb * 2.0 + 0.2 : vec3(1.0));
    }
    // dust in the air, thicker where the sun is
    float far = length(vP - cameraPosition); vec3 haze = pl == 4 ? vec3(0.42, 0.40, 0.36) : pl == 2 ? vec3(0.30, 0.22, 0.34) : vec3(0.36, 0.33, 0.27); c = mix(c, haze, 1.0 - exp(-far * 0.0048));
    gl_FragColor = vec4(min(c, vec3(4.5)), alpha);
}`;

export function material(o: { clear?: boolean } = {}): ShaderMaterial {
    return new ShaderMaterial({ uniforms: shared as never, vertexShader: VERT, fragmentShader: FRAG, transparent: !!o.clear, depthWrite: !o.clear, ...(o.clear ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) });
}

/** Clouds of chance that repeat, four different ones in a picture: everything's grain comes from it. */
export function noise(): DataTexture {
    const n = 256, d = new Uint8Array(n * n * 4); let seed = 4711; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), out = Array.from({ length: 4 }, () => new Float32Array(n * n));
    for (const a of out) { let amp = 1, sum = 0; for (const cells of [4, 8, 16, 32, 64]) { const g = Float32Array.from({ length: cells * cells }, rnd), k = cells / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x * k, v = y * k, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), q = (p: number, r: number) => g[(r % cells) * cells + (p % cells)]!; a[y * n + x]! += amp * ((q(i, j) * (1 - sx) + q(i + 1, j) * sx) * (1 - sy) + (q(i, j + 1) * (1 - sx) + q(i + 1, j + 1) * sx) * sy); } sum += amp; amp *= 0.55; } const lo = a.reduce((x, y) => Math.min(x, y)), hi = a.reduce((x, y) => Math.max(x, y)); for (let i = 0; i < a.length; i++) a[i] = (a[i]! - lo) / (hi - lo); }
    for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.round(out[k]![i]! * 255);
    const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const liftShaft = LIFT;
