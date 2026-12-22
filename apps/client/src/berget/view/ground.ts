// The snow, drawn: a net of squares that follows the eye, fine near it and wider further off, laid on the
// mountain's smooth surface by the graphics card (the same surface as terrain.ts' `surface`, so the
// skis touch what is seen). Its light: grain, wind ripples, corduroy where it is groomed, glitter,
// blue shade, rock where it is too steep for snow, and the tracks.
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, FloatType, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, RedFormat, RepeatWrapping, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector2, type Vector3 } from 'three';
import { GRAIN, type Baked } from '../bake.ts';
import { CELL, N, X0, Z0 } from '../terrain.ts';
import { LIGHT, shared } from './glsl.ts';

const SURFACE = /* glsl */ `
uniform highp sampler2D uHeight;
vec4 w4(float t) { float u = 1.0 - t, t2 = t * t; return vec4(u * u * u, 3.0 * t2 * t - 6.0 * t2 + 4.0, -3.0 * t2 * t + 3.0 * t2 + 3.0 * t + 1.0, t2 * t) / 6.0; }
float snowAt(vec2 p) {
    vec2 u = clamp((p - vec2(${X0}.0, ${Z0}.0)) / ${CELL}.0, vec2(1.0), vec2(${N - 3}.0)); ivec2 i = ivec2(u); vec2 f = u - vec2(i);
    vec4 a = w4(f.x), b = w4(f.y); float y = 0.0;
    for (int q = 0; q < 4; q++) {
        ivec2 r = i + ivec2(-1, q - 1);
        y += b[q] * dot(a, vec4(texelFetch(uHeight, r, 0).r, texelFetch(uHeight, r + ivec2(1, 0), 0).r, texelFetch(uHeight, r + ivec2(2, 0), 0).r, texelFetch(uHeight, r + ivec2(3, 0), 0).r));
    }
    return y;
}`;

/** Snow and rock at a point: used for the mountain and for the ranges round about. */
const SNOW = /* glsl */ `
vec3 snowLight(vec3 p, vec3 n0, float sun, float open, float groomed, float loose, vec3 v, float dist, float fine) {
#ifdef TRACKS
    // --- tracks: pressed down, with a raised edge
    float press = 0.0; vec3 dent = vec3(0.0);
    vec2 tq = abs(p.xz - uTrackMid) / (uTrackW * 0.40);
    float tin = 1.0 - smoothstep(0.86, 1.0, max(tq.x, tq.y));
    if (tin > 0.0 && dist < 46.0) {
        vec2 tu = p.xz / uTrackW, e = vec2(1.25 / uTrackPx, 0.0);
        float t0 = texture(uTrack, tu).r, tx = texture(uTrack, tu + e.xy).r - texture(uTrack, tu - e.xy).r, tz = texture(uTrack, tu + e.yx).r - texture(uTrack, tu - e.yx).r;
        press = t0 * tin;
        dent = vec3(tx, 0.0, tz) * 0.95 * tin * (1.0 - smoothstep(18.0, 46.0, dist));
    }
    float ridges = 1.0 - smoothstep(0.0, 0.10, press);
#else
    const float ridges = 1.0;
#endif
    // --- how it lies in the small: soft bumps, ripples across the wind, grain
    vec4 b1 = texture(uBumps, p.xz * 0.043) * 2.0 - 1.0;
    vec2 d = b1.xy * 0.13 * (1.0 - groomed * 0.75);
    float slope = 1.0 - n0.y;
    vec2 wp = mat2(0.83, 0.55, -0.55, 0.83) * p.xz;
    float packed = (1.0 - smoothstep(0.30, 0.62, loose)) * (1.0 - groomed);
    if (fine > 0.5) {
        float f1 = 1.0 - smoothstep(60.0, 260.0, dist), f2 = 1.0 - smoothstep(9.0, 42.0, dist), f3 = 1.0 - smoothstep(2.5, 13.0, dist);
        vec4 b2 = texture(uBumps, wp * vec2(0.13, 0.19)) * 2.0 - 1.0;
        vec2 rip = b2.zw; rip = mat2(0.83, -0.55, 0.55, 0.83) * rip;
        d += rip * (0.05 + 0.30 * packed) * f1 * (1.0 - groomed);
        vec4 b3 = texture(uBumps, p.zx * 0.71) * 2.0 - 1.0;
        d += b3.xy * 0.13 * f2 * (1.0 - 0.45 * groomed);
        vec4 b4 = texture(uBumps, p.xz * 4.3) * 2.0 - 1.0;
        d += b4.xy * 0.20 * f3;
        // corduroy: the groomer's fine ridges, down the piste
        float cord = p.x * 6.2832 / 0.105;
        d.x += cos(cord) * 0.17 * groomed * ridges * (1.0 - smoothstep(4.0, 20.0, dist));
    }
    vec3 n = normalize(n0 + vec3(-d.x, 0.0, -d.y));
#ifdef TRACKS
    n = normalize(n + dent);
#endif
    // --- light
    float nl = dot(n, uSun), nl0 = dot(n0, uSun);
    // snow is not a hard surface: light goes in and comes out a little further on
    float lit = max(0.0, (nl + 0.16) / 1.16) * smoothstep(-0.10, 0.12, nl0) * sun;
    vec3 white = mix(vec3(0.905, 0.925, 0.95), vec3(0.93, 0.945, 0.96), groomed);
    float tone = texture(uGrain, p.xz * 0.0061).r; // old and new snow, very faint
    white *= 0.955 + 0.085 * tone;
    vec3 c = white * (SUNLIGHT * lit + skylight(n, open) + lamplight(p, n));
    // where the light fades it goes through the snow and comes out blue-green
    c += vec3(0.10, 0.23, 0.34) * smoothstep(0.0, 0.25, lit) * (1.0 - smoothstep(0.25, 0.7, lit)) * sun * 0.55 * uDim;
    // a low sheen towards the sun, and crystals
    float up = max(dot(n, v), 0.0);
    c += SUNLIGHT * gloss(n, v, 0.52) * 0.9 * sun * max(nl, 0.0);
#ifdef TRACKS
    c *= 1.0 - 0.20 * press;
#endif
    if (fine > 0.5) c += vec3(1.0, 0.95, 0.88) * crystals(p, v, dist) * mix(15.0, 3.5, uNight) * sun * smoothstep(0.0, 0.15, nl0) * (1.0 - smoothstep(25.0, 80.0, dist));
    return c;
}
vec3 rockLight(vec3 p, vec3 n0, float sun, float open, vec3 v, float dist, float fine) {
    vec3 w = abs(n0); w /= w.x + w.y + w.z;
    vec2 a = p.zy * vec2(0.055, 0.075), b = p.xy * vec2(0.055, 0.075);
    // bent out of line, or the picture's own squares would show
    vec2 bend = vec2(endless(p.xz * 0.21 + p.yy * 0.17), endless(p.zx * 0.19 - p.yy * 0.23)) * 0.075; a += bend; b += bend.yx;
    float s1 = texture(uGrain, a).r * w.x + texture(uGrain, b).r * w.z + texture(uGrain, p.xz * 0.06).r * w.y;
    float s2 = texture(uGrain, a * 5.3).r * w.x + texture(uGrain, b * 5.3).r * w.z + texture(uGrain, p.xz * 0.33).r * w.y;
    vec2 d1 = texture(uBumps, a * 1.7).xy * w.x + texture(uBumps, b * 1.7).xy * w.z + texture(uBumps, p.xz * 0.1).xy * w.y - 0.5;
    vec2 d2 = texture(uBumps, a * 9.0).xy * w.x + texture(uBumps, b * 9.0).xy * w.z + texture(uBumps, p.xz * 0.6).xy * w.y - 0.5;
    vec2 d = d1 * 1.5 + d2 * 1.3 * (1.0 - smoothstep(60.0, 300.0, dist));
    // layers, leaning a little
    float lay = sin((p.y + p.x * 0.18 - p.z * 0.10 + s1 * 9.0) * 1.15);
    vec3 n = normalize(n0 + vec3(d.x * (w.y + w.z), d.y * 0.8 + lay * 0.10, d.x * w.x));
    vec3 c = mix(vec3(0.115, 0.108, 0.105), vec3(0.30, 0.285, 0.27), smoothstep(0.25, 0.75, s1 * 0.6 + s2 * 0.4));
    c = mix(c, vec3(0.235, 0.185, 0.14), smoothstep(0.55, 0.8, s2) * 0.45);
    c *= 0.62 + 0.55 * smoothstep(0.25, 0.65, s2);
    float cr = (1.0 - smoothstep(0.0, 0.035, abs(s1 + (s2 - 0.5) * 0.35 - 0.5))) * 0.9 + 0.35 * (1.0 - smoothstep(0.28, 0.40, s2)); cr *= 1.0 - 0.72 * smoothstep(120.0, 600.0, dist);
    return c * (SUNLIGHT * max(dot(n, uSun), 0.0) * sun + skylight(n, open) + lamplight(p, n)) * (1.0 - 0.5 * cr) + SUNLIGHT * gloss(n, v, 0.6) * 0.25 * sun * max(dot(n, uSun), 0.0);
}`;

/** A mountain's bare side seen from miles away: beds of stone, gullies down it, snow left on the ledges. */
const FAR_ROCK = /* glsl */ `
vec3 farRock(vec3 p, vec3 n0, vec3 snow, float dist) {
    vec2 w = abs(n0.xz); w /= w.x + w.y + 1e-4;
    float bend = endless(p.xz * 0.0016) * 260.0 + endless(p.zx * 0.0063) * 70.0, y = p.y + bend + p.x * 0.12;
    float near = 1.0 - smoothstep(1800.0, 6000.0, dist);
    float bed = endless(vec2(y * 0.021, 3.7)) * 0.6 + endless(vec2(y * 0.067, 9.1)) * 0.4;
    vec2 a = vec2(p.x + bend * 0.5, p.y * 0.16), b = vec2(p.z + bend * 0.5, p.y * 0.16);
    float gully = (endless(a * 0.012) * 0.6 + endless(a * 0.041) * 0.4) * w.y + (endless(b * 0.012) * 0.6 + endless(b * 0.041) * 0.4) * w.x;
    float grit = mix(0.5, endless(vec2(p.x + p.z, p.y * 0.8) * 0.13), near);
    vec3 n = normalize(n0 + vec3((gully - 0.5) * 1.1 * w.y, (bed - 0.5) * 0.7, (gully - 0.5) * 1.1 * w.x));
    vec3 c = mix(vec3(0.125, 0.122, 0.128), vec3(0.30, 0.285, 0.275), smoothstep(0.25, 0.75, bed * 0.45 + gully * 0.35 + grit * 0.2));
    c *= 0.70 + 0.45 * smoothstep(0.22, 0.6, gully);
    c *= SUNLIGHT * max(dot(n, uSun), 0.0) + skylight(n, 0.92);
    // snow lies where a bed juts out, and fills the gullies
    float ledge = smoothstep(0.54, 0.70, bed * 0.55 + (1.0 - gully) * 0.45 + (grit - 0.5) * 0.10 + (n0.y - 0.45) * 0.45);
    return mix(c, snow, ledge * 0.85);
}`;

/** Squares across each ring of the net. */
const Q = 96;

export type GroundParts = { root: Group; follow(eye: Vector3): void; dispose(): void };

export function makeGround(b: Baked, levels: number, cell: number, trackPx: number): GroundParts {
    const height = new DataTexture(b.field.h, N, N, RedFormat, FloatType);
    height.minFilter = height.magFilter = NearestFilter; height.needsUpdate = true;
    const lie = new DataTexture(b.lie, N, N, RGBAFormat, HalfFloatType);
    lie.minFilter = LinearMipmapLinearFilter; lie.magFilter = LinearFilter; lie.wrapS = lie.wrapT = ClampToEdgeWrapping; lie.generateMipmaps = true; lie.anisotropy = 4; lie.needsUpdate = true;
    const kind = new DataTexture(b.kind, N, N, RGBAFormat, UnsignedByteType);
    kind.minFilter = LinearMipmapLinearFilter; kind.magFilter = LinearFilter; kind.generateMipmaps = true; kind.needsUpdate = true;
    const rep = (d: Uint8Array) => { const t = new DataTexture(d, GRAIN, GRAIN, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
    const grain = rep(b.grain), bumps = rep(b.bumps);
    shared.uGrain.value = grain; shared.uBumps.value = bumps; shared.uLie.value = lie;

    const mat = new ShaderMaterial({
        defines: { TRACKS: 1 },
        uniforms: { ...shared, uHeight: { value: height }, uKind: { value: kind }, uAt: { value: new Vector2() }, uCell: { value: 1 }, uTrackPx: { value: trackPx } },
        vertexShader: SURFACE + /* glsl */ `
            uniform vec2 uAt; uniform float uCell; varying vec3 vP;
            void main() {
                // towards a ring's outer edge its odd points slide onto the next ring's, so there is no seam
                vec2 g = position.xz, a = abs(g) / ${Q / 2}.0; float m = clamp((max(a.x, a.y) - 0.74) / 0.18, 0.0, 1.0);
                g -= mod(g, 2.0) * m;
                // (the ranges go on from the edge: folded there, as leaving points out would cost a tablet much)
                vec2 p = clamp(uAt + g * uCell, vec2(-1274.0, -314.0), vec2(1274.0, 2234.0)); vP = vec3(p.x, snowAt(p), p.y);
                gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
            }`,
        fragmentShader: LIGHT + /* glsl */ `
            uniform sampler2D uKind, uTrack; uniform vec2 uTrackMid; uniform float uTrackW, uTrackPx; varying vec3 vP;` + SNOW + /* glsl */ `
            void main() {
                vec2 uv = (vP.xz - vec2(${X0}.0, ${Z0}.0) + ${CELL / 2}.0) / ${N * CELL}.0;
                vec4 l = texture(uLie, uv), k = texture(uKind, uv);
                vec3 n = normalize(vec3(l.x, sqrt(max(0.02, 1.0 - dot(l.xy, l.xy))), l.y)), v = uEye - vP; float dist = length(v); v /= dist;
                float sun = nearSun(vP, n, l.z), g = smoothstep(0.35, 0.65, k.r + (texture(uGrain, vP.xz * 0.21).r - 0.5) * 0.25);
                // rock where it is steep, snow caught on its ledges
                float j = texture(uGrain, vP.xz * 0.031 + vP.y * 0.017).r, j2 = texture(uGrain, vP.xz * 0.19 + vP.yy * 0.11).r;
                float rock = 1.0 - smoothstep(0.665, 0.735, n.y + (j - 0.5) * 0.24 + (j2 - 0.5) * 0.16); rock *= 1.0 - g;
                vec3 c = rock < 0.995 ? snowLight(vP, n, sun, l.w, g, k.g, v, dist, 1.0) : vec3(0.0);
                if (rock > 0.005) c = mix(c, rockLight(vP, n, sun, l.w, v, dist, 1.0), rock);
                gl_FragColor = vec4(pressed(air(c, vP)), 1.0);
            }`,
    });

    // one net of points for every ring; its hole sits in one of four places, as the finer ring steps
    const pos = new Float32Array((Q + 1) * (Q + 1) * 3);
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const k = (j * (Q + 1) + i) * 3; pos[k] = i - Q / 2; pos[k + 2] = j - Q / 2; }
    const at = new BufferAttribute(pos, 3), net = (hx: number, hz: number) => {
        const idx: number[] = [], q = Q / 4;
        for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
            if (hx >= 0 && i >= q + hx && i < 3 * q + hx && j >= q + hz && j < 3 * q + hz) continue;
            const v = j * (Q + 1) + i;
            // the triangles' diagonals turn, square by square, so folding them leaves none inside out
            if ((i + j) % 2) idx.push(v, v + Q + 1, v + 1, v + 1, v + Q + 1, v + Q + 2); else idx.push(v, v + Q + 1, v + Q + 2, v, v + Q + 2, v + 1);
        }
        const g = new BufferGeometry(); g.setAttribute('position', at); g.setIndex(idx); return g;
    };
    const full = net(-1, 0), holes = [net(0, 0), net(1, 0), net(0, 1), net(1, 1)];
    const root = new Group(), rings: { mesh: Mesh; at: Vector2; cell: number }[] = [];
    for (let l = 0; l < levels; l++) {
        const mesh = new Mesh(l ? holes[0]! : full, mat), ring = { mesh, at: new Vector2(), cell: cell * 2 ** l };
        mesh.frustumCulled = false; mesh.renderOrder = 5 + l;
        mesh.onBeforeRender = () => { mat.uniforms.uAt!.value = ring.at; mat.uniforms.uCell!.value = ring.cell; mat.uniformsNeedUpdate = true; };
        rings.push(ring); root.add(mesh);
    }

    // the ranges
    const farGeo = new BufferGeometry();
    farGeo.setAttribute('position', new BufferAttribute(b.far.pos, 3)); farGeo.setAttribute('normal', new BufferAttribute(b.far.nor, 3)); farGeo.setIndex(new BufferAttribute(b.far.idx, 1));
    const farMat = new ShaderMaterial({
        uniforms: shared,
        vertexShader: 'varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: LIGHT + 'varying vec3 vP, vN;' + SNOW + FAR_ROCK + /* glsl */ `
            void main() {
                vec3 v = uEye - vP; float dist = length(v); v /= dist;
                // folds finer than the net
                mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80), r2 = mat2(0.33, 0.944, -0.944, 0.33); float rough = 0.35 + 0.65 * endless(vP.xz * 0.0011);
                vec2 d = (texture(uBumps, vP.xz * 0.00047).xy - 0.5) * 1.1 + ((texture(uBumps, r1 * vP.xz * 0.00133).xy - 0.5) * r1 * 0.8 + (texture(uBumps, r2 * vP.xz * 0.0041).xy - 0.5) * r2 * 0.45 * (1.0 - smoothstep(2500.0, 9000.0, dist))) * rough;
                vec3 n = normalize(normalize(vN) + vec3(-d.x, 0.0, -d.y));
                float j = endless(vP.xz * 0.0045) * 0.6 + endless(vP.xz * 0.017) * 0.4, wood = (1.0 - smoothstep(230.0, 430.0, vP.y + (j - 0.5) * 300.0)) * smoothstep(0.55, 0.75, normalize(vN).y);
                float rock = 1.0 - smoothstep(0.62, 0.76, n.y + (j - 0.5) * 0.35);
                vec3 c = snowLight(vP, n, 1.0, 0.95, 0.0, 1.0, v, dist, 0.0); if (rock > 0.005) c = mix(c, farRock(vP, n, c, dist), rock);
                // woods in large stands with open land between; the single trees only show near by
                float t = endless(r1 * vP.xz * 0.0023) * 0.62 + endless(r2 * vP.xz * 0.0081) * 0.38, fineT = mix(endless(vP.xz * 0.11), endless(vP.xz * 0.11) * 0.45 + endless(r1 * vP.xz * 0.37) * 0.55, 1.0 - smoothstep(500.0, 1600.0, dist)) * (1.0 - smoothstep(1500.0, 4500.0, dist)) + 0.5 * smoothstep(1500.0, 4500.0, dist);
                c = mix(c, vec3(0.05, 0.075, 0.07) * (SUNLIGHT * max(dot(n, uSun), 0.0) + SKYLIGHT) + 0.10 * uDim, wood * smoothstep(0.40, 0.50, t + (fineT - 0.5) * 0.16) * (0.60 + 0.36 * smoothstep(0.25, 0.6, fineT)));
                gl_FragColor = vec4(pressed(air(c, vP)), 1.0);
            }`,
    });
    const far = new Mesh(farGeo, farMat); far.frustumCulled = false; far.renderOrder = 20; root.add(far);

    return {
        root,
        follow(eye) {
            for (let l = 0; l < rings.length; l++) {
                const r = rings[l]!, s = r.cell * 2;
                r.at.set(Math.floor(eye.x / s + 0.5) * s, Math.floor(eye.z / s + 0.5) * s);
                if (l) {
                    const f = rings[l - 1]!, ox = Math.round((f.at.x - r.at.x) / r.cell), oz = Math.round((f.at.y - r.at.y) / r.cell);
                    // the finer ring lies at 0 or one square off to either side: shift this one so the hole fits
                    if (ox < 0) r.at.x -= s; if (oz < 0) r.at.y -= s;
                    const hx = Math.round((f.at.x - r.at.x) / r.cell), hz = Math.round((f.at.y - r.at.y) / r.cell);
                    r.mesh.geometry = holes[(hx ? 1 : 0) + (hz ? 2 : 0)]!;
                }
            }
        },
        dispose() { for (const t of [height, lie, kind, grain, bumps]) t.dispose(); for (const g of [full, ...holes, farGeo]) g.dispose(); mat.dispose(); farMat.dispose(); },
    };
}
