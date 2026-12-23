// The sky over the kommun as the story has it: the evening sun, a great planet with its ring, a little moon, thin clouds.
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from 'three';
import { LIGHT, NOISE, shared } from './glsl.ts';

export function makeSky(): Mesh<BufferGeometry, ShaderMaterial> {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
    const m = new Mesh(g, new ShaderMaterial({
        depthWrite: false, uniforms: shared,
        vertexShader: 'varying vec3 vD; void main() { gl_Position = vec4(position.xy, 1.0, 1.0); vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vD = transpose(mat3(viewMatrix)) * (p.xyz / p.w); }',
        fragmentShader: NOISE + LIGHT + /* glsl */ `varying vec3 vD;
            // a ball in the sky: where on it one looks (x, y) and how far in (z), lit by the same sun
            bool ball(vec3 d, vec3 at, float r, out vec3 n) { vec3 e = normalize(cross(at, vec3(0.0, 1.0, 0.0))), u = cross(e, at); vec2 q = vec2(dot(d, e), dot(d, u)) / r; float l = dot(q, q); if (dot(d, at) < 0.0 || l > 1.0) return false; n = normalize(e * q.x + u * q.y - at * sqrt(1.0 - l)); return true; }
            void main() {
                vec3 d = normalize(vD), c = skyAt(vec3(d.x, max(d.y, 0.0), d.z)), n; float up = smoothstep(-0.01, 0.10, d.y);
                vec2 sq = d.xz / (abs(d.y) + 0.3) * 160.0, si = floor(sq); float st = h12(si); if (st > 0.985) c += vec3(0.8, 0.9, 1.0) * (1.0 - smoothstep(0.05, 0.35, length(sq - si - 0.5))) * smoothstep(0.45, 1.0, d.y) * 0.9;
                // the planet, low in the north-east, and its ring
                const vec3 A = vec3(0.665, 0.335, -0.667); vec3 a = normalize(A); vec3 e = normalize(cross(a, vec3(0.0, 1.0, 0.0))), u = cross(e, a); vec2 q = vec2(dot(d, e), dot(d, u)) / 0.205; float s = dot(d, a);
                vec2 rq = mat2(0.94, -0.34, 0.34, 0.94) * q; rq.y /= 0.24; float rr = length(rq); float ring = s > 0.0 ? smoothstep(1.32, 1.36, rr) * (1.0 - smoothstep(2.16, 2.22, rr)) * (0.35 + 0.65 * vn(vec2(rr * 26.0, 3.0))) * (1.0 - 0.9 * smoothstep(0.012, 0.0, abs(rr - 1.78))) : 0.0;
                if (ball(d, a, 0.205, n)) {
                    float lat = dot(n, normalize(vec3(-0.22, 0.94, 0.25))), b = fbm(vec2(lat * 9.0 + fbm(n.xz * 3.0) * 0.8, 1.0)); vec3 p = mix(vec3(0.95, 0.47, 0.30), vec3(0.98, 0.78, 0.55), smoothstep(0.3, 0.7, b)); p = mix(p, vec3(0.45, 0.30, 0.50), smoothstep(0.55, 0.75, fbm(vec2(lat * 21.0, 4.0))) * 0.6);
                    float k = max(0.0, dot(n, uSun)); c = mix(c, c * 0.62 + p * k * 1.15 + vec3(0.25, 0.6, 0.8) * pow(1.0 - abs(dot(n, a)), 3.0) * 0.35 * k, up);
                    if (rq.y < 0.0) c = mix(c, vec3(1.25, 1.02, 0.80), ring * 0.62 * up);
                } else c = mix(c, vec3(1.25, 1.02, 0.80), ring * 0.55 * up);
                if (ball(d, normalize(vec3(0.20, 0.50, -0.84)), 0.034, n)) c = mix(c, c * 0.7 + vec3(0.75, 0.95, 0.92) * max(0.0, dot(n, uSun)) * (0.7 + 0.5 * fbm(n.xy * 6.0)), up);
                if (d.y > 0.005) { vec2 p = d.xz / (d.y + 0.14), w = mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(0.55, 1.7) + uTime * 0.0016; float k = smoothstep(0.50, 0.86, fbm(w + fbm(w * 2.3) * 0.5)) * smoothstep(0.02, 0.2, d.y), t = max(dot(d, uSun), 0.0); c = mix(c, vec3(1.35, 1.12, 1.08) + vec3(1.2, 0.6, 0.3) * pow(t, 8.0), k * 0.5); }
                c += vec3(1.0, 0.85, 0.62) * smoothstep(0.99955, 0.99975, dot(d, uSun)) * 40.0; gl_FragColor = vec4(c, 1.0);
            }`,
    }));
    m.frustumCulled = false; m.renderOrder = 30; m.material.depthFunc = 3; return m;
}
