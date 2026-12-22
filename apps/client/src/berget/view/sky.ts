// The sky: the same blue as the light and the haze (glsl.ts), the sun, thin high clouds.
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from 'three';
import { LIGHT, shared } from './glsl.ts';

export function makeSky(): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
    const m = new Mesh(g, new ShaderMaterial({
        depthWrite: false, uniforms: shared,
        vertexShader: `varying vec3 vD; void main(){ gl_Position = vec4(position.xy, 1.0, 1.0); vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vD = transpose(mat3(viewMatrix)) * (p.xyz / p.w); }`,
        fragmentShader: LIGHT + /* glsl */ `varying vec3 vD;
            vec3 stars(vec3 d) {
                vec3 q = d * 190.0, i = floor(q); float r = hash12(i.xy + i.z * 17.13), t = hash12(i.yz + i.x * 9.7);
                if (r < 0.978) return vec3(0.0);
                float b = (r - 0.978) / 0.022; b = 0.55 + 5.5 * b * b * b * b;
                return mix(vec3(1.0, 0.82, 0.62), vec3(0.70, 0.84, 1.0), t) * b * (1.0 - smoothstep(0.12, 0.42, length(q - i - 0.5))) * (0.8 + 0.2 * sin(uTime * (1.5 + 3.0 * t) + r * 900.0));
            }
            void main() {
                vec3 d = normalize(vD), c = skyAt(vec3(d.x, max(d.y, 0.0), d.z));
                if (d.y > 0.01) {
                    // cirrus: long, combed by the wind
                    vec2 p = d.xz / (d.y + 0.16);
                    p = mat2(0.86, 0.5, -0.5, 0.86) * p; vec2 q = p * vec2(0.055, 0.20) + uTime * 0.0002;
                    float a = texture(uGrain, q).r, b = texture(uGrain, q * vec2(3.1, 2.3) + a * 0.12).r, e = texture(uGrain, p * 0.021).r;
                    float k = smoothstep(0.50, 0.92, a * 0.62 + b * 0.40 + (e - 0.5) * 0.9) * smoothstep(0.02, 0.22, d.y);
                    float s = max(dot(d, uSun), 0.0);
                    c = mix(c, (vec3(1.55, 1.56, 1.6) + vec3(1.0, 0.8, 0.55) * pow(s, 10.0) * 0.9) * mix(1.0, 0.045, uNight), k * 0.62);
                    if (uNight > 0.5) c += stars(d) * (1.0 - k) * smoothstep(0.01, 0.20, d.y);
                }
                float s1 = dot(d, uSun);
                if (uNight < 0.5) c += vec3(1.0, 0.9, 0.75) * smoothstep(0.99985, 0.99994, s1) * 60.0;
                else if (s1 > 0.9995) { vec3 e = normalize(cross(uSun, vec3(0.0, 1.0, 0.0))); vec2 q = vec2(dot(d, e), dot(d, cross(e, uSun))) * 9.0; c = mix(c, vec3(4.4, 4.5, 4.4) * (0.45 + 0.75 * smoothstep(0.30, 0.62, texture(uGrain, q + 0.31).r)), smoothstep(0.99983, 0.99987, s1)); }
                gl_FragColor = vec4(pressed(c), 1.0);
            }`,
    }));
    m.frustumCulled = false; m.renderOrder = 30; // last of what is solid: only where nothing else is
    m.material.depthTest = true; m.material.depthFunc = 3;
    return m;
}
