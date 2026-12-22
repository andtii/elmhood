// The sky over the island: blue, a warm sun, fair-weather clouds drifting in from the sea. The same picture,
// blurred, lights what stands under it.
import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, type WebGLRenderer } from 'three';
import { shared, SUN } from './mats.ts';

export const SKY = /* glsl */ `
const vec3 SUN = vec3(${SUN.map((v) => v.toFixed(5)).join(', ')});
vec3 skyAt(vec3 d) {
    float h = max(d.y, 0.0), s = max(dot(d, SUN), 0.0);
    vec3 c = mix(vec3(0.26, 0.62, 1.00), vec3(0.020, 0.19, 0.70), 1.0 - exp(-h * 3.1));
    c = mix(c, vec3(0.66, 0.88, 1.02), exp(-h * 14.0) * 0.55);
    return c + vec3(1.0, 0.82, 0.55) * (pow(s, 6.0) * 0.12 + pow(s, 60.0) * 0.35);
}`;

export function makeSky(gl: WebGLRenderer) {
    const mat = new ShaderMaterial({
        side: BackSide, depthWrite: false, fog: false, uniforms: { ...shared, uPlain: { value: 0 } },
        vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: /* glsl */ `varying vec3 vD; uniform float uTime, uPlain; uniform sampler2D uNoise; ${SKY}
        float puff(vec2 p) { vec4 a = texture2D(uNoise, p * 0.9), b = texture2D(uNoise, p * 3.1 + 0.3), c = texture2D(uNoise, p * 9.0 + 0.7); return a.r * 0.66 + b.g * 0.24 + c.a * 0.10; }
        void main() {
            vec3 d = normalize(vD); vec3 c = skyAt(d);
            if (d.y > 0.015) {
                // two decks: heaps low over the horizon, wisps high up
                vec2 q = d.xz / (d.y + 0.16) * 0.16 + uTime * vec2(0.00055, 0.0002);
                float n = puff(q), up = puff(q + SUN.xz * 0.018), cover = smoothstep(0.57, 0.72, n) * smoothstep(0.015, 0.09, d.y);
                float lit = clamp(0.62 + (n - up) * 5.5 - smoothstep(0.60, 0.86, n) * 0.30, 0.0, 1.0);
                vec3 white = mix(vec3(0.56, 0.66, 0.78), vec3(1.30, 1.24, 1.14), lit) + vec3(1.0, 0.85, 0.6) * pow(max(dot(d, SUN), 0.0), 12.0) * 0.4;
                c = mix(c, white, cover * 0.94);
                float w = texture2D(uNoise, d.xz / (d.y + 0.35) * vec2(0.22, 0.75) + 0.13).a; c = mix(c, vec3(1.02), smoothstep(0.52, 0.85, w) * 0.28 * smoothstep(0.10, 0.45, d.y) * (1.0 - cover));
            }
            float s = max(dot(d, SUN), 0.0); if (uPlain < 0.5) c += vec3(1.0, 0.92, 0.75) * (smoothstep(0.99955, 0.99985, s) * 9.0 + pow(s, 900.0) * 1.6);
            // below the horizon: what the green ground and the sand throw back
            if (d.y < 0.0) c = mix(c, vec3(0.20, 0.25, 0.15), smoothstep(0.0, -0.25, d.y) * uPlain);
            gl_FragColor = vec4(c * 1.05, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`,
    });
    const mesh = new Mesh(new SphereGeometry(1, 48, 32), mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
    // its light, blurred once
    const room = new Scene(), pm = new PMREMGenerator(gl); room.add(mesh); mat.uniforms.uPlain!.value = 1;
    mat.toneMapped = false; const env = pm.fromScene(room, 0.02, 0.1, 10); pm.dispose(); mat.toneMapped = true; mat.uniforms.uPlain!.value = 0;
    return { mesh, env: env.texture, dispose() { env.dispose(); } };
}
