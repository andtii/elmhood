// The waterfall in the mountain behind the course, its pool, and the spray that hangs over it.
import { BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, ShaderMaterial, Vector3 } from 'three';
import { FALL, groundAt, rnd2 } from '../land.ts';
import { BUMP, patch, shared } from './mats.ts';
import { makePuffs } from './steam.ts';

export function makeFalls(haze: string, density: number) {
    const root = new Group(), rows = 40, cols = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [], level = FALL.foot - 0.7;
    // the sheet of water stands just clear of the cliff all the way down
    let front = -200;
    for (let j = 0; j <= rows; j++) {
        const y = FALL.top - 1.6 - (FALL.top - 1.6 - level) * (j / rows); let z = FALL.z + 14; while (z > FALL.z - 16 && Math.max(groundAt(FALL.x, z), groundAt(FALL.x - 2.5, z), groundAt(FALL.x + 2.5, z)) < y) z -= 0.25;
        front = Math.max(front, z + 0.5 + 1.1 * Math.sqrt(j / rows));
        for (let i = 0; i <= cols; i++) { const u = i / cols; pos.push(FALL.x + (u - 0.5) * FALL.width * (0.86 + 0.34 * (j / rows)), y, front - 1.1 * (u - 0.5) ** 2 * 4); uv.push(u, j / rows); }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
    const sheet = new Mesh(g, new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...shared },
        vertexShader: 'varying vec2 vU; varying vec3 vP; void main() { vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vP; uniform float uTime; uniform sampler2D uNoise;
            void main() { float y = pow(vU.y, 0.62), t = uTime * 0.42; float a = texture2D(uNoise, vec2(vU.x * 0.55, y * 0.42 - t * 0.5)).r, b = texture2D(uNoise, vec2(vU.x * 1.7 + 0.3, y * 0.7 - t)).a, c = texture2D(uNoise, vec2(vU.x * 4.0, y * 0.9 - t * 1.5)).a;
                float n = a * 0.45 + b * 0.35 + c * 0.2, e = min(vU.x, 1.0 - vU.x), side = smoothstep(0.0, 0.20, e + (n - 0.5) * 0.35); vec3 col = mix(vec3(0.42, 0.66, 0.76), vec3(1.04, 1.06, 1.06), smoothstep(0.34, 0.60, n + vU.y * 0.10));
                col = mix(col, vec3(${haze}), 1.0 - exp(-pow(length(vP - cameraPosition) * ${density.toFixed(6)}, 2.0)));
                gl_FragColor = vec4(col, side * mix(0.80, 1.0, smoothstep(0.35, 0.55, n)) * smoothstep(0.0, 0.02, vU.y));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
    }));
    sheet.renderOrder = 7;
    const pool = new Mesh(new CircleGeometry(13, 48), patch(new MeshStandardMaterial({ color: '#1c7f86', roughness: 0.08, metalness: 0 }), 'sommar-pool', {
        pars: `float pH = 0.0; ${BUMP}`, colour: `pH = texture2D(uNoise, vWorld.xz * 0.10 + uTime * 0.02).r + 0.5 * texture2D(uNoise, vWorld.xz * 0.31 - uTime * 0.03).g; float fd = length(vWorld.xz - vec2(${FALL.x.toFixed(1)}, ${front.toFixed(1)})); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95), smoothstep(8.0, 2.5, fd + (pH - 0.7) * 9.0));`, normal: 'normal = bumped(normal, -vViewPosition, pH * 0.25, 1.0);' }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(FALL.x, level, FALL.z + 13); root.add(sheet, pool);
    const mist = makePuffs(70, 5, 1.6, 7.5, 0.9, 0.34), at = new Vector3(); root.add(mist.mesh); let due = 0, k = 0;
    return { root, update(dt: number) { due += dt * 13; while (due > 1) { due -= 1; k++; at.set(FALL.x + (rnd2(k, 1) - 0.5) * FALL.width, level + 0.4, front + rnd2(k, 2) * 2); mist.puff(at, (rnd2(k, 3) - 0.5) * 2, 1 + rnd2(k, 4), 1.5 + rnd2(k, 5), rnd2(k, 6)); } } };
}
