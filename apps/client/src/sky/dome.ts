// The sky dome: a gradient from the horizon up, the sun's glow and disc, clouds, the moon in its
// phase, stars. One shader (six texture reads where there are clouds), drawn behind everything. Its colours come
// from light.ts; what it draws along the horizon is the fog's colour, so the town fades into it.
import { BackSide, BoxGeometry, Color, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';
import { cloudTexture } from '../world/ground/textures.ts';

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

    // clouds: heaps with flat bottoms, looked through at three heights. A look that meets nothing at the bottom goes on and
    // meets the side higher up, white in the sun: so a cloud shows its grey underside and its bright side
    if (uCloud > 0.02 && up > 0.0) {
        vec2 uv = d.xz / (d.y + 0.11);
        float near = smoothstep(0.02, 0.22, up);   // (far off they are small: fine curls would only be grain there)
        float curl = (texture2D(uNoise, uv * 0.37 + uDrift * 3.0).b - 0.5) * 0.34 + (texture2D(uNoise, uv * 1.3 + uDrift * 9.0).b - 0.5) * 0.16 * near;
        // more of them here, fewer there
        float swell = texture2D(uNoise, uv * 0.031 + uDrift * 0.4).g - 0.5;
        float edge = mix(0.86, 0.12, uCloud) + swell * 0.5 * (1.0 - uGrey);
        float away = 0.5 - 0.5 * dot(flat2, sun2) * (1.0 - uSunDir.y);   // 1: one sees the side the sun is on
        // from the bottom up: a grey sky is all bottom, so there it looks no further (by the sky, not by the pixel: a look that
        // only some of four pixels take is blurred wrongly)
        vec3 cloud = vec3(0.0);
        float mask = 0.0, through = 1.0;
        for (int i = 0; i < 3; i++) {
            float h = float(i);
            float heap = texture2D(uNoise, uv * (1.0 + 0.13 * h) * 0.115 + uDrift).r;
            float n = heap + curl * (0.55 + 0.27 * h) - edge - 0.03 * h * h;
            float m = smoothstep(0.0, 0.05 + 0.05 * near, n);
            if (i == 0) m = max(m, smoothstep(0.85, 0.98, uGrey));   // (no holes in it then)
            // the higher the whiter, more so on the sun's side; the bottom grey where it is thick
            float lit = 0.45 + 0.27 * h + 0.3 * (away - 0.5) + curl * 1.1;
            // (a grey sky is all bottom: rolls of lighter and darker)
            if (i == 0) lit = max(0.75 - 3.0 * n, 0.26 - 0.5 * n) + curl * 1.3 + swell * 0.5;
            lit = mix(lit, 0.38 + (heap - 0.5) * 0.7 + curl * 0.8, uGrey);
            cloud += mix(uCloudDark, uCloudLit, clamp(lit, 0.0, 1.0)) * m * through;
            mask = max(mask, m);
            through *= 1.0 - m;
            if (uGrey > 0.98) break;
        }
        cloud += uCloudDark * through;
        cloud = mix(cloud, uGlow, clamp(pow(max(cs, 0.0), 4.0) * uGlowK * 0.45, 0.0, 1.0));
        col = mix(col, cloud, mask * smoothstep(0.0, 0.1, up) * mix(0.96, 0.75, uGrey));
    }

    // into the fog along the horizon; a thick fog hides it all
    float veil = exp(-up * mix(26.0, 2.0, uFogK));
    col = mix(col, uFog, max(veil, uFogK * uFogK));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
}`;

export function makeDome() {
    const u = {
        uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uGlow: { value: new Color() }, uFog: { value: new Color() },
        uSunDir: { value: new Vector3(0, 1, 0) }, uMoonDir: { value: new Vector3(0, 1, 0) }, uMoonRight: { value: new Vector3(1, 0, 0) }, uMoonUp: { value: new Vector3(0, 0, 1) },
        uCloudLit: { value: new Color() }, uCloudDark: { value: new Color() },
        uGlowK: { value: 0 }, uGrey: { value: 0 }, uFogK: { value: 0 }, uStars: { value: 0 }, uMoonK: { value: 0 }, uSunK: { value: 0 }, uCloud: { value: 0 },
        uDrift: { value: new Vector2() }, uNoise: { value: cloudTexture() },
    };
    const mat = new ShaderMaterial({ name: 'sky-dome', vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: BackSide, depthWrite: false, toneMapped: false });
    const geo = new BoxGeometry(2, 2, 2);
    const mesh = new Mesh(geo, mat);
    mesh.name = 'sky';
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;        // after the town (its pixels are already taken), before the planes
    return { mesh, uniforms: u, geo, mat, dispose() { geo.dispose(); mat.dispose(); } };
}
