// What the monster trucks and the things on their track are made of: one material whose every vertex says how rough and
// how metal it is, how muddy, and whether it is a lamp, so that a whole truck, or all that stands on the track, is one
// draw. A truck's also says how far each vertex follows the body on its springs, so the springs and the dampers
// stretch in the vertex shader and nothing is moved part by part.
import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, Vector4, type Texture } from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { macroTexture } from '../world/ground/textures.ts';

export type Finish = {
    c: string; rough?: number; metal?: number;
    /** how muddy, 0..1, at a point (or everywhere) */
    mud?: number | ((x: number, y: number, z: number) => number);
    /** how much of the body's movement on its springs a point has: 0 on the axles, 1 on the body */
    follow?: number | ((y: number) => number);
    /** 1: a white lamp, 2: a red one: both shine as `lamps` says */
    lamp?: 1 | 2;
    /** where in the picture a point has its colour: by default its white corner */
    uv?: (x: number, y: number, z: number, nx: number, ny: number) => readonly [number, number];
    /** faces that meet at less than this (rad) are smooth */
    crease?: number;
};
/** The white corner of every truck's picture. */
export const PLAIN = [0.004, 0.004] as const;

const of = <A extends unknown[]>(v: number | ((...a: A) => number) | undefined, ...a: A) => (typeof v === 'function' ? v(...a) : v ?? 0);

/** `g` with its finish, not indexed. `g` is used up. */
export function finished(g: BufferGeometry, f: Finish): BufferGeometry {
    const o = toCreasedNormals(g, f.crease ?? 0.7);
    if (o !== g) g.dispose();
    const p = o.getAttribute('position'), m = o.getAttribute('normal'), n = p.count, c = new Color(f.c);
    const col = new Float32Array(n * 3), fin = new Float32Array(n * 4), uv = new Float32Array(n * 2), lamp = f.lamp ? 1 + f.lamp : 0;
    for (let i = 0; i < n; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        c.toArray(col, i * 3);
        fin[i * 4] = lamp || (f.rough ?? 0.6); fin[i * 4 + 1] = f.metal ?? 0; fin[i * 4 + 2] = of(f.follow, y); fin[i * 4 + 3] = of(f.mud, x, y, z);
    }
    for (let i = 0; i < n; i += 3) {
        // (a face as a whole goes by the way it faces, or its corners would lie in different parts of the picture)
        const nx = (m.getX(i) + m.getX(i + 1) + m.getX(i + 2)) / 3, ny = (m.getY(i) + m.getY(i + 1) + m.getY(i + 2)) / 3;
        for (let k = i; k < i + 3; k++) uv.set(f.uv ? f.uv(p.getX(k), p.getY(k), p.getZ(k), nx, ny) : PLAIN, k * 2);
    }
    o.setAttribute('color', new Float32BufferAttribute(col, 3));
    o.setAttribute('aFinish', new Float32BufferAttribute(fin, 4));
    o.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    return o;
}
export function together(parts: readonly BufferGeometry[]): BufferGeometry {
    const g = mergeGeometries([...parts])!;
    for (const p of parts) p.dispose();
    return g;
}

export type FinishMaterial = MeshStandardMaterial & { readonly live: {
    /** how far down the body is (m), its lean (rad), its pitch (rad) */
    body: { value: Vector4 }; lamps: { value: number }; /** how willingly snow lies on it */ snow: { value: number };
} };
/** `picture`: painted over the colours. */
export function finishMaterial(picture: Texture | null = null): FinishMaterial {
    const live = { body: { value: new Vector4() }, lamps: { value: 0 }, snow: { value: 0 } };
    const m = new MeshStandardMaterial({ vertexColors: true, map: picture, roughness: 1, metalness: 1 });
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uBody: live.body, uLamps: live.lamps, uLies: live.snow, uMacro: { value: macroTexture() } });
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 aFinish;\nuniform vec4 uBody;\nvarying vec4 vFinish;\nvarying vec3 vOn;')
            .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vFinish = aFinish; vOn = position;
transformed += aFinish.z * vec3( - uBody.y * ( position.y - 1.2 ), uBody.y * position.x - uBody.x - uBody.z * position.z, uBody.z * ( position.y - 1.2 ) );`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec4 vFinish;\nvarying vec3 vOn;\nuniform sampler2D uMacro;\nuniform float uLamps, uLies;\nfloat mud;')
            .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
    float n = texture2D( uMacro, vOn.zy * 0.23 + vOn.x * 0.31 ).r * 0.6 + texture2D( uMacro, vOn.zy * 1.3 + vOn.xx * vec2( 0.9, 0.7 ) ).g * 0.4;
    mud = smoothstep( 0.5, 0.72, vFinish.w * 0.62 + n * 0.55 ) * step( 0.01, vFinish.w );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.13, 0.078, 0.04 ), vec3( 0.27, 0.18, 0.1 ), n ), mud * 0.92 );
    #ifdef WORLD_SHADING
    wxSnow = uLies;
    #endif
}`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( min( vFinish.x, 1.0 ), 0.95, mud );')
            .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y * ( 1.0 - mud );')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif ( vFinish.x > 1.5 ) totalEmissiveRadiance += ( vFinish.x > 2.5 ? vec3( 0.9, 0.02, 0.01 ) : vec3( 1.9, 1.7, 1.25 ) ) * uLamps;');
    };
    m.customProgramCacheKey = () => 'monster-finish-1';
    return Object.assign(m, { live });
}
