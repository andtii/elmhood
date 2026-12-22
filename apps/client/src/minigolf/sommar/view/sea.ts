// The lagoon and the sea: turquoise over the sand, dark blue beyond the reef, swells that break white along
// the beach. How deep it is comes from a picture of the island's own ground.
import { DataTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial, HalfFloatType, DataUtils } from 'three';
import { groundAt } from '../land.ts';
import { shared } from './mats.ts';
import { SKY } from './sky.ts';

/** The stretch of coast the picture covers: its middle, its half side (m). */
const AREA = { x: -10, z: -60, r: 260, n: 256 };

export function makeSea(haze: string, density: number) {
    const { n, r } = AREA, d = new Uint16Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = DataUtils.toHalfFloat(groundAt(AREA.x + ((i + 0.5) / n * 2 - 1) * r, AREA.z + ((j + 0.5) / n * 2 - 1) * r));
    const deep = new DataTexture(d, n, n, RedFormat, HalfFloatType); deep.minFilter = deep.magFilter = LinearFilter; deep.needsUpdate = true;
    const mat = new ShaderMaterial({
        transparent: true, uniforms: { ...shared, uDeep: { value: deep } },
        vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
        fragmentShader: /* glsl */ `varying vec3 vP; uniform float uTime; uniform sampler2D uNoise, uDeep; ${SKY}
        float wave(vec2 p) { return texture2D(uNoise, p * 0.045 + uTime * vec2(0.008, 0.003)).r + texture2D(uNoise, p * 0.11 - uTime * vec2(0.006, 0.011)).g * 0.55 + texture2D(uNoise, p * 0.42 + uTime * vec2(0.021, -0.013)).r * 0.20 + texture2D(uNoise, p * 1.3 - uTime * vec2(0.03, 0.02)).g * 0.07; }
        void main() {
            vec2 u = (vP.xz - vec2(${AREA.x.toFixed(1)}, ${AREA.z.toFixed(1)})) / ${(2 * r).toFixed(1)} + 0.5; float in1 = step(0.002, u.x) * step(u.x, 0.998) * step(0.002, u.y) * step(u.y, 0.998);
            float bed = mix(-40.0, texture2D(uDeep, clamp(u, 0.002, 0.998)).r, in1), dep = vP.y - bed, dist = length(vP - cameraPosition);
            vec3 v = normalize(cameraPosition - vP); float e = 0.10 + dist * 0.004, k = 1.0 / (1.0 + dist * 0.012), w0 = wave(vP.xz);
            vec3 nn = normalize(vec3(-(wave(vP.xz + vec2(e, 0.0)) - w0) / e * 0.34 * k, 1.0, -(wave(vP.xz + vec2(0.0, e)) - w0) / e * 0.34 * k));
            // the water's own colour: the sand shines through where it is shallow
            float clear = exp(-max(dep, 0.0) * 0.85); vec3 sand = vec3(0.80, 0.70, 0.50) * 0.95;
            float reef = smoothstep(0.50, 0.68, texture2D(uNoise, vP.xz * 0.013).r) * smoothstep(1.2, 2.4, dep) * smoothstep(7.0, 3.0, dep); sand = mix(sand, vec3(0.10, 0.20, 0.16), reef * 0.8);
            // light dancing over the bottom
            float ca = texture2D(uNoise, vP.xz * 0.35 + uTime * 0.02).r - texture2D(uNoise, vP.xz * 0.31 - uTime * 0.017).g; sand *= 1.0 + 0.45 * smoothstep(0.10, 0.0, abs(ca)) * clear;
            vec3 body = mix(vec3(0.002, 0.10, 0.30), vec3(0.0, 0.50, 0.56), exp(-max(dep, 0.0) * 0.20));
            vec3 col = mix(body, sand * vec3(0.42, 1.0, 0.98), clear * 0.80);
            float f = 0.02 + 0.98 * pow(1.0 - max(dot(nn, v), 0.0), 5.0); vec3 rf = reflect(-v, nn); rf.y = abs(rf.y); col = mix(col, skyAt(rf) * 0.95, clamp(f, 0.0, 0.55));
            vec3 h = normalize(v + SUN); float g = max(dot(nn, h), 0.0); col += vec3(1.0, 0.92, 0.75) * (pow(g, 420.0) * 3.2 + pow(g, 90.0) * 0.16);
            // swells coming in: a white line that runs up the beach and thins out
            float t = uTime * 0.11 + texture2D(uNoise, vP.xz * 0.006).r * 1.4, foam = 0.0, lace = texture2D(uNoise, vP.xz * 0.55 + uTime * 0.01).a * 0.6 + texture2D(uNoise, vP.xz * 1.7).g * 0.4;
            for (int i = 0; i < 3; i++) { float q = fract(t + float(i) / 3.0), at = mix(2.3, 0.02, q); float b = 0.85 * exp(-pow((dep - at) / mix(0.13, 0.05, q), 2.0)); float tail = smoothstep(at, at + 0.7, dep) * smoothstep(at + 1.3, at + 0.2, dep) * 0.55; foam = max(foam, (b * 1.3 + tail * lace) * smoothstep(0.0, 0.25, q) * smoothstep(1.0, 0.8, q)); }
            foam = max(foam, smoothstep(0.16, 0.0, dep) * 0.8); foam *= smoothstep(0.30, 0.62, lace + foam * 0.35) * in1;
            // and on the reef's outer edge
            foam = max(foam, smoothstep(0.55, 0.75, lace) * smoothstep(3.2, 4.2, dep) * smoothstep(9.0, 5.0, dep) * (0.6 + 0.4 * sin(uTime * 0.6 + vP.z * 0.05)) * in1);
            col = mix(col, vec3(0.98, 1.0, 1.0), clamp(foam, 0.0, 0.95));
            float air = 1.0 - exp(-pow(dist * ${density.toFixed(6)}, 2.0)); col = mix(col, vec3(${haze}), air);
            gl_FragColor = vec4(col, max(clamp(smoothstep(0.0, 0.10, dep), 0.0, 1.0), foam));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`,
    });
    const mesh = new Mesh(new PlaneGeometry(9000, 9000), mat); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 6;
    return { mesh, dispose() { deep.dispose(); } };
}
