// The sky dome: a gradient from the horizon up, the sun's glow and disc, clouds, the moon in its
// phase, stars. One cheap shader (two texture reads), drawn behind everything. Its colours come
// from light.ts; what it draws along the horizon is the fog's colour, so the town fades into it.
import { BackSide, BoxGeometry, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector2, Vector3 } from 'three';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
    vDir = position;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = p.xyww;                      // at the far end, wherever the camera is
}`;

const FRAG = /* glsl */`
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGlow, uFog, uSunDir, uMoonDir, uMoonRight, uMoonUp, uCloudLit, uCloudDark;
uniform float uGlowK, uGrey, uFogK, uStars, uMoonK, uSunK, uCloud;
uniform vec2 uDrift;
uniform sampler2D uNoise;

float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}
void main() {
    vec3 d = normalize(vDir);
    float up = max(d.y, 0.0);
    vec3 col = mix(uHorizon, uZenith, 1.0 - pow(1.0 - min(up * 1.15, 1.0), 2.6));

    // the glow round the sun, wide along the horizon
    float cs = dot(d, uSunDir);
    vec2 flat2 = normalize(d.xz + vec2(1e-5)), sun2 = normalize(uSunDir.xz + vec2(1e-5));
    float along = max(dot(flat2, sun2), 0.0);
    float glow = along * along * exp(-up * 5.5) + 0.55 * pow(max(cs, 0.0), 24.0);
    col = mix(col, uGlow, clamp(glow * uGlowK, 0.0, 1.0));

    if (uStars > 0.01 && up > 0.02) {
        vec3 p = d * 95.0, c = floor(p);
        float h = hash(c);
        if (h > 0.972) {
            float w = length(fwidth(p));
            float r = length(p - c - 0.3 - 0.4 * vec3(fract(h * 91.7), fract(h * 273.1), fract(h * 613.3)));
            float b = (h - 0.972) / 0.028;
            col += vec3(0.85, 0.9, 1.0) * uStars * smoothstep(0.09 + w, 0.0, r) * (0.25 + 0.75 * b * b) * smoothstep(0.02, 0.25, up);
        }
    }

    // the moon, the lit part of it lit by the sun's real direction
    if (uMoonK > 0.01) {
        const float R = 0.021;
        float cm = dot(d, uMoonDir);
        if (cm > 0.99) {
            vec2 q = vec2(dot(d, uMoonRight), dot(d, uMoonUp)) / R;
            float r2 = dot(q, q);
            if (r2 < 1.0) {
                vec3 n = q.x * uMoonRight + q.y * uMoonUp - sqrt(1.0 - r2) * uMoonDir;
                float lit = smoothstep(-0.05, 0.2, dot(n, uSunDir));
                float seas = 0.82 + 0.18 * texture2D(uNoise, q * 0.12 + 0.3).g;
                col = mix(col, vec3(0.93, 0.92, 0.86) * seas, lit * uMoonK * smoothstep(1.0, 0.85, r2));
            }
            col += vec3(0.12, 0.14, 0.2) * uMoonK * exp(-max(sqrt(r2) - 1.0, 0.0) * 0.9);
        }
    }
    col += vec3(1.0, 0.95, 0.85) * uSunK * (smoothstep(0.99985, 0.99995, cs) + 0.35 * pow(max(cs, 0.0), 900.0));

    // clouds: a flat layer seen from below
    if (uCloud > 0.02 && up > 0.0) {
        vec2 uv = d.xz / (d.y + 0.13);
        vec2 a = uv * 0.055 + uDrift, b = uv * 0.19 + uDrift * 1.8;
        float n = texture2D(uNoise, a).r * 0.68 + texture2D(uNoise, b).r * 0.32;
        float edge = mix(0.74, 0.18, uCloud);
        float mask = smoothstep(edge, edge + 0.2, n) * smoothstep(0.0, 0.14, up);
        // brighter where the cloud thins towards the sun
        float n2 = texture2D(uNoise, a + sun2 * 0.018).r * 0.68 + 0.16;
        float lit = clamp(0.62 + (n - n2) * 2.2 - (n - edge) * 0.7, 0.0, 1.0);
        vec3 cloud = mix(uCloudDark, uCloudLit, lit);
        cloud = mix(cloud, uGlow, clamp(pow(max(cs, 0.0), 4.0) * uGlowK * 0.45, 0.0, 1.0));
        // a wholly grey sky keeps just a trace of them
        col = mix(col, cloud, mask * mix(0.9, 0.35, uGrey));
    }

    // into the fog along the horizon; a thick fog hides it all
    float veil = exp(-up * mix(26.0, 2.0, uFogK));
    col = mix(col, uFog, max(veil, uFogK * uFogK));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
}`;

/** Tileable soft noise (four octaves), mean about 0.5 in r; g is a second one. */
function noiseTexture(): DataTexture {
    const N = 256, data = new Uint8Array(N * N * 4);
    const field = (seed: number) => {
        const out = new Float32Array(N * N);
        let amp = 1, total = 0;
        for (let cells = 6; cells <= 48; cells *= 2) {
            const g = new Float32Array(cells * cells);
            let s = seed + cells;
            for (let i = 0; i < g.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; g[i] = s / 4294967296; }
            for (let y = 0; y < N; y++) {
                const fy = (y / N) * cells, y0 = Math.floor(fy), ty = fy - y0, wy = ty * ty * (3 - 2 * ty), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
                for (let x = 0; x < N; x++) {
                    const fx = (x / N) * cells, x0 = Math.floor(fx), tx = fx - x0, wx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
                    const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * wx, b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * wx;
                    out[y * N + x] += amp * (a + (b - a) * wy);
                }
            }
            total += amp;
            amp *= 0.55;
        }
        for (let i = 0; i < out.length; i++) out[i] /= total;
        return out;
    };
    const r = field(7), g = field(91);
    const at = (v: number) => Math.round(255 * Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 1.7)));
    for (let i = 0; i < N * N; i++) { data[i * 4] = at(r[i]); data[i * 4 + 1] = at(g[i]); data[i * 4 + 3] = 255; }
    const t = new DataTexture(data, N, N, RGBAFormat, UnsignedByteType);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
}

export function makeDome() {
    const noise = noiseTexture();
    const u = {
        uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uGlow: { value: new Color() }, uFog: { value: new Color() },
        uSunDir: { value: new Vector3(0, 1, 0) }, uMoonDir: { value: new Vector3(0, 1, 0) }, uMoonRight: { value: new Vector3(1, 0, 0) }, uMoonUp: { value: new Vector3(0, 0, 1) },
        uCloudLit: { value: new Color() }, uCloudDark: { value: new Color() },
        uGlowK: { value: 0 }, uGrey: { value: 0 }, uFogK: { value: 0 }, uStars: { value: 0 }, uMoonK: { value: 0 }, uSunK: { value: 0 }, uCloud: { value: 0 },
        uDrift: { value: new Vector2() }, uNoise: { value: noise },
    };
    const mat = new ShaderMaterial({ name: 'sky-dome', vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: BackSide, depthWrite: false, toneMapped: false });
    const geo = new BoxGeometry(2, 2, 2);
    const mesh = new Mesh(geo, mat);
    mesh.name = 'sky';
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;        // after the town (its pixels are already taken), before the planes
    return { mesh, uniforms: u, geo, mat, dispose() { geo.dispose(); mat.dispose(); noise.dispose(); } };
}
