// The island's ground: fine where one plays, coarse far off, in one mesh; sand, grass, lava rock and jungle
// floor by what land.ts says lies there. And the grass on it: tufts that move in the wind, thick round the lane.
// Where all of it lies is worked out in bake.ts.
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, Mesh, MeshLambertMaterial, MeshStandardMaterial } from 'three';
import type { Sheet, Tufts } from '../bake.ts';
import { rnd2 } from '../land.ts';
import { BUMP, patch } from './mats.ts';

export function makeGround(sheets: Sheet[]): Mesh[] {
    const mat = patch(new MeshStandardMaterial({ roughness: 0.95 }), 'sommar-ground', {
        head: 'attribute vec4 cover; varying vec4 vCover; varying vec3 vUp;', begin: 'vCover = cover; vUp = normal;',
        pars: `varying vec4 vCover; varying vec3 vUp; float gH = 0.0, gK = 0.0, gWet = 0.0; ${BUMP}`,
        colour: /* glsl */ `
            vec2 p = vWorld.xz; float far = length(vWorld - cameraPosition); vec4 a = texture2D(uNoise, p * 0.031), b = texture2D(uNoise, p * 0.23), c = texture2D(uNoise, p * 1.9), e = texture2D(uNoise, p * 7.0);
            vec2 q = vec2(dot(p, vec2(0.8, 0.6)), vWorld.y); vec4 r1 = texture2D(uNoise, q * vec2(0.045, 0.012)), r2 = texture2D(uNoise, q * vec2(0.3, 0.06));
            vec3 sand = mix(vec3(0.66, 0.53, 0.35), vec3(0.80, 0.69, 0.50), a.r) * (0.90 + 0.16 * e.b * smoothstep(14.0, 2.0, far) + 0.10 * b.g);
            gWet = smoothstep(0.42, 0.10, vWorld.y + (a.g - 0.5) * 0.3); sand *= mix(1.0, 0.56, gWet);
            vec3 grass = mix(vec3(0.045, 0.145, 0.018), vec3(0.135, 0.30, 0.035), a.g * 0.6 + b.r * 0.5) * (0.80 + 0.40 * c.a);
            vec3 rock = mix(vec3(0.055, 0.048, 0.044), vec3(0.17, 0.12, 0.085), r1.r) * (0.65 + 0.7 * r2.a); rock = mix(rock, vec3(0.05, 0.13, 0.025), smoothstep(0.45, 0.62, r1.g * 0.6 + r2.r * 0.4) * 0.85);
            float leafy = texture2D(uNoise, p * 0.12 + vWorld.y * 0.03).a; vec3 wood = mix(vec3(0.012, 0.055, 0.010), vec3(0.075, 0.205, 0.030), smoothstep(0.30, 0.72, leafy * 0.7 + b.a * 0.3)) * mix(0.75, 1.25, a.r);
            vec4 m = vCover * (0.7 + 0.6 * vec4(b.r, b.g, b.a, a.a)); m = m * m; m /= dot(m, vec4(1.0));
            diffuseColor.rgb = sand * m.x + grass * m.y + rock * m.z + wood * m.w;
            float near = smoothstep(40.0, 3.0, far); gH = (e.a * 0.010 + c.r * 0.022) * m.x + (e.a * 0.012 + c.a * 0.03) * m.y; gH *= near; gH += (r2.a * 0.9 + r1.r * 2.0) * m.z + leafy * 2.6 * m.w; gK = 1.0;`,
        rough: 'roughnessFactor = mix(0.95, 0.35, gWet * vCover.x);', normal: 'normal = bumped(normal, -vViewPosition, gH, gK);',
    });
    return sheets.map(({ pos, nor, cover, idx }) => {
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('cover', new BufferAttribute(cover, 4)); g.setIndex(new BufferAttribute(idx, 1)); const mesh = new Mesh(g, mat); mesh.receiveShadow = true; return mesh; });
}

/** One tuft: `blades` blades, each bent its own way. */
function tuft(blades: number, tall: number, wide: number) {
    const pos: number[] = [], up: number[] = [], idx: number[] = [];
    for (let b = 0; b < blades; b++) {
        const a = (b / blades) * 6.283 + rnd2(b, 3) * 0.9, r = 0.012 + rnd2(b, 5) * 0.045, h = tall * (0.6 + 0.6 * rnd2(b, 7)), out = h * (0.18 + 0.45 * rnd2(b, 9)), s = a + 1.57 + (rnd2(b, 11) - 0.5), w = wide * (0.7 + 0.5 * rnd2(b, 13)), at = pos.length / 3;
        for (const [k, q] of [[0, 1], [0.55, 0.8]] as const) for (const e of [-1, 1]) { const d = r + out * k * k; pos.push(Math.cos(a) * d + Math.cos(s) * w * q * e, h * k, Math.sin(a) * d + Math.sin(s) * w * q * e); up.push(k); }
        pos.push(Math.cos(a) * (r + out), h, Math.sin(a) * (r + out)); up.push(1);
        idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3, at + 2, at + 3, at + 4);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('up1', new BufferAttribute(new Float32Array(up), 1));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    return g;
}

export function makeGrass(squares: Tufts[]): InstancedMesh[] {
    const mat = patch(new MeshLambertMaterial({ side: DoubleSide }), 'sommar-grass', {
        head: 'attribute float up1; attribute vec3 tint; varying float vUp1; varying vec3 vTint;',
        begin: `vUp1 = up1; vTint = tint; { vec3 at = instanceMatrix[3].xyz; float g = sin(uTime * 1.5 + at.x * 0.55 + at.z * 0.35) * 0.5 + sin(uTime * 3.7 + at.x * 2.1 - at.z * 1.3) * 0.22; transformed.xz += vec2(0.9, 0.35) * g * up1 * up1 * 0.05; }`,
        pars: 'varying float vUp1; varying vec3 vTint;',
        colour: 'diffuseColor.rgb = vTint * mix(vec3(0.30, 0.36, 0.30), vec3(1.25, 1.18, 0.95), vUp1); float lump = texture2D(uNoise, vWorld.xz * 0.23).r; diffuseColor.rgb *= 0.72 + 0.55 * lump;',
        emissive: 'totalEmissiveRadiance += diffuseColor.rgb * (vec3(0.36, 0.46, 0.50) + vec3(0.35, 0.45, 0.10) * vUp1);',
        normal: 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz + normal * 0.25);',
    });
    const g = tuft(6, 0.125, 0.0042);
    return squares.map(({ at, tint }) => {
        const geo = g.clone(), mesh = new InstancedMesh(geo, mat, 0); mesh.instanceMatrix = new InstancedBufferAttribute(at, 16); mesh.count = at.length / 16;
        geo.setAttribute('tint', new InstancedBufferAttribute(tint, 3)); mesh.receiveShadow = true; mesh.computeBoundingSphere(); return mesh;
    });
}
