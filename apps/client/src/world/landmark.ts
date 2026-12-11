// Landmarks: the few things seen from all over town (a water tower), drawn long before their tile
// is loaded. A tile declares one in town/tiles/<id>/landmark.ts, exporting `landmark`. It is always
// Landmarks.tsx that draws it, near and far, and never the tile: so it can't be there twice, nor
// blink when its tile comes or goes. The tile adds what is solid of it (tile.tsx).
import type { Material, Mesh, Object3D } from 'three';

export type Landmark = {
    /** Where it stands (world), and the height of the ground there: written down, since it is drawn before its tile's ground is known. */
    x: number; y: number; z: number;
    /** Makes it, at its place in the world: of MeshBuilder geometry where it can be, which leaves out far off what is too small to see (lod.ts). */
    build(): { object: Object3D; dispose(): void };
};

/** It is made when the player comes this near (m; the camera sees 1200), and thrown away beyond the other. */
export const SHOW = 1150, HIDE = 1250;

/** On a clear day the haze over a landmark reaches this many times as far as over the rest of the town. */
const THINNER = 3;
/** Where the fog ends (m) in real fog, and on a clear day (sky/light.ts). */
const FOGGY = 250, CLEAR = 900;

const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How far off a landmark is gone in the haze, when the town is gone at `fogFar`: no farther than the town in real fog. */
export const reach = (fogFar: number) => fogFar * (1 + (THINNER - 1) * smooth(fogFar, FOGGY, CLEAR));

/** The fog of the sky, thinner. Its foot (the first metres over `uFoot`) melts into the haze far
 *  off all the same: the ground and the trees round it aren't there. The same rule at any distance,
 *  whatever is loaded, so nothing shows when its tile comes. */
const FOG = /* glsl */`
#ifdef USE_FOG
    float lmReach = fogFar * mix( 1.0, ${THINNER.toFixed(1)}, smoothstep( ${FOGGY.toFixed(1)}, ${CLEAR.toFixed(1)}, fogFar ) );
    float lmFoot = smoothstep( 350.0, 650.0, vFogDepth ) * ( 1.0 - smoothstep( 6.0, 24.0, vLmY - uFoot ) );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, max( smoothstep( fogNear, lmReach, vFogDepth ), lmFoot ) );
#endif
`;

/** A landmark's shader, from a material's of three's own. */
export function clearFog(shader: { vertexShader: string; fragmentShader: string }) {
    shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vLmY;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvLmY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
    shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLmY;\nuniform float uFoot;')
        .replace('#include <fog_fragment>', FOG);
}

/** Gives everything under `root` the thinner fog; its foot is at `y`. Before it is first drawn. */
export function seenFromAfar(root: Object3D, y: number) {
    const done = new Set<Material>();
    root.traverse((o) => {
        const m = (o as Mesh).material as Material | Material[] | undefined;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
            if (done.has(mat)) continue;
            done.add(mat);
            const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
            mat.onBeforeCompile = (shader, gl) => {
                before.call(mat, shader, gl);
                shader.uniforms.uFoot = { value: y };
                clearFog(shader);
            };
            mat.customProgramCacheKey = () => `${key} landmark`;
        }
    });
}
