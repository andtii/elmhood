// Puffs of steam and spray: each is born somewhere, grows, drifts with the wind and thins out. The graphics
// card moves them; the processor only says where a new one starts.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from 'three';
import { shared, SUN } from './mats.ts';

/** `n` puffs at most, each living `life` s, from r0 to r1 m wide, rising `rise` m/s at first. */
export function makePuffs(n: number, life: number, r0: number, r1: number, rise: number, thick: number) {
    const g = new InstancedBufferGeometry(), p = new PlaneGeometry(2, 2); g.index = p.index; g.setAttribute('position', p.getAttribute('position'));
    const born = new InstancedBufferAttribute(new Float32Array(n * 4).fill(-999), 4), push = new InstancedBufferAttribute(new Float32Array(n * 4), 4); born.setUsage(DynamicDrawUsage); push.setUsage(DynamicDrawUsage);
    g.setAttribute('born', born); g.setAttribute('push', push); g.instanceCount = n;
    const mat = new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...shared },
        vertexShader: /* glsl */ `attribute vec4 born, push; uniform float uTime; varying vec2 vQ; varying float vA, vSeed; varying vec3 vR, vU;
            void main() { float a = uTime - born.w, k = a / ${life.toFixed(2)}; vQ = position.xy; vSeed = push.w; vA = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (k < 0.0 || k > 1.0) return;
                float r = mix(${r0.toFixed(3)}, ${r1.toFixed(3)}, pow(k, 0.6)) * (0.75 + 0.5 * push.w); vec3 c = born.xyz + push.xyz * (1.0 - exp(-a * 1.6)) / 1.6 + vec3(0.30, 0.0, 0.10) * a * k + vec3(0.0, ${rise.toFixed(3)} * (1.0 - exp(-a * 0.9)) / 0.9, 0.0);
                vA = smoothstep(0.0, 0.06, k) * pow(1.0 - k, 1.5); vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
                float t = push.w * 6.28 + a * 0.5, s = sin(t), q = cos(t); vQ = mat2(q, s, -s, q) * position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(c + (vR * position.x + vU * position.y) * r, 1.0); vQ = position.xy; }`,
        fragmentShader: /* glsl */ `varying vec2 vQ; varying float vA, vSeed; varying vec3 vR, vU; uniform sampler2D uNoise; uniform float uTime;
            void main() { float d = length(vQ); if (d > 1.0 || vA <= 0.0) discard; vec2 u = vQ * 0.16 + vSeed * 7.0 + uTime * 0.01; float n = texture2D(uNoise, u).r * 0.65 + texture2D(uNoise, u * 3.1).a * 0.35;
                float a = smoothstep(1.0, 0.25, d + (n - 0.5) * 1.3) * vA * ${thick.toFixed(2)}; vec3 f = cross(vR, vU), nn = normalize(vR * (vQ.x + (n - 0.5)) + vU * vQ.y + f * sqrt(max(0.0, 1.0 - d * d)));
                float l = dot(nn, vec3(${SUN.map((v) => v.toFixed(4)).join(', ')})) * 0.5 + 0.5; gl_FragColor = vec4(mix(vec3(0.52, 0.60, 0.70), vec3(1.10, 1.06, 0.98), l), a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
    });
    const mesh = new Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 9; let at = 0;
    return { mesh, puff(p: Vector3, vx: number, vy: number, vz: number, seed: number) { born.setXYZW(at, p.x, p.y, p.z, shared.uTime.value); push.setXYZW(at, vx, vy, vz, seed); born.needsUpdate = push.needsUpdate = true; at = (at + 1) % n; } };
}
