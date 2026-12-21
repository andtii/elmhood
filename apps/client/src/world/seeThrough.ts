// Seeing the player through what stands in the way: a tree's crown, a hedge, a bench between the
// third-person camera and the player are cut away round the player, softly, with a steady dither (no
// transparency to sort, no ray casts per object). Walls and the ground aren't cut: the camera is pulled
// in front of a wall instead (player/Player.tsx, the physics' own walls), and passes the thin things
// (trunks, lamps, fences: world/ground/groundRay.ts `thinColliders`).
//
// A material opts in with `seeThrough(shader, how)` in its onBeforeCompile (vegetationMaterial's `see`):
//  - 'pixel': each pixel is cut by itself (hedges, benches, fences: their triangles are long);
//  - 'vertex': the share is worked out at the vertices and drawn between them (leaf cards: small, many);
//  - 'fold': no pixel is cut, a whole instance whose crown stands in the way is folded away in the vertex
//    shader (a spruce's solid cones: they were opaque, and a `discard` in an opaque thing costs a phone's or
//    an iPad's graphics card more than its own pixels, AGENTS.md section 29; 0.8 ms a frame in a forest);
//    trunks the same way.
// The ground, buildings, figures and cars never are.
//
// What is cut, at a point p, with the camera at c and the player at t:
//  - in front of the player (nearer the camera than KEEP m short of them), inside a cone from the camera
//    that is RADIUS m wide where the player stands: a round hole in the picture round the player;
//  - whatever is within NEAR m of the camera, wherever it is in the picture (the camera inside a crown).
// `seeCut` and `seeFolds` are the same sums in TypeScript, for the tests: keep them alike.
import { Vector4, type Vector3, type WebGLProgramParametersWithUniforms } from 'three';

/** The hole's radius where the player stands (m): head to feet and a little round. */
export const RADIUS = 1.4;
/** Its soft edge: from this share of the radius in, everything is cut. */
export const INNER = 0.55;
/** What is this near in front of the player stays (m), and is wholly cut from KEEP + KEEP_FADE. */
export const KEEP = 0.6, KEEP_FADE = 1.0;
/** Everything nearer the camera than this is cut (m), wholly from half of it. */
export const NEAR = 2.4;
/** How fast the cut comes and goes when the view changes (1/s). */
const EASE = 6;

/** `?see=off` leaves it out (to compare, and `pnpm perf --query see=off` to price it). */
const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('see') === 'off';

/** x, y, z: the player's middle; w: how much is cut (0: nothing, the shaders skip it all). */
export const see = { value: new Vector4() };

const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
};

type P = { x: number; y: number; z: number };

/** How much of what is at p is cut (0..1), seen from c with the player at t, at strength w. */
export function seeCut(c: P, t: P, p: P, w = 1): number {
    if (w <= 0) return 0;
    const dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z;
    const px = p.x - c.x, py = p.y - c.y, pz = p.z - c.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const near = smooth(NEAR, NEAR * 0.5, Math.sqrt(px * px + py * py + pz * pz));
    let cone = 0;
    if (len > 0.01) {
        const along = (px * dx + py * dy + pz * dz) / len;   // m from the camera towards the player
        if (along > 0) {
            const ox = px - dx * along / len, oy = py - dy * along / len, oz = pz - dz * along / len;
            const off = Math.sqrt(ox * ox + oy * oy + oz * oz) / along, wide = RADIUS / len;   // the angle off the line, and the hole's
            cone = smooth(wide, wide * INNER, off) * smooth(len - KEEP, len - KEEP - KEEP_FADE, along);
        }
    }
    return w * Math.max(near, cone);
}

/** A crown, in its model's units (times the instance's scale): from `from` to `to` up, `r` wide at the foot, a cone. */
export type Crown = { from: number; to: number; r: number };

/** How many points along the way, from the camera to KEEP short of the player, are tried against a crown. */
export const FOLD_STEPS = 6;

/** Whether a tree standing at `b` (scaled sx across, sy up) with this crown is in the way: its crown
 *  reaches the hole at one of FOLD_STEPS points between the camera c and the player t (the camera's
 *  own point with NEAR / 2 to spare). */
export function seeFolds(c: P, t: P, b: P, sx: number, sy: number, k: Crown, w = 1): boolean {
    if (w < 0.5) return false;
    const dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 0.01) return false;
    const lo = k.from * sy, hi = k.to * sy, end = Math.max(0, 1 - KEEP / len);
    // (as the shader: most trees are nowhere near the way, and none nearer is missed by this)
    const hh = dx * dx + dz * dz, qx = b.x - c.x, qz = b.z - c.z, at = Math.min(1, Math.max(0, hh > 1e-4 ? (qx * dx + qz * dz) / hh : 0));
    if (Math.hypot(qx - dx * at, qz - dz * at) >= (k.r + 0.25) * sx + RADIUS * INNER + NEAR * 0.5) return false;
    for (let i = 0; i < FOLD_STEPS; i++) {
        const s = end * i / (FOLD_STEPS - 1);
        const y = c.y + dy * s - b.y;
        const rc = k.r * sx * Math.min(1, Math.max(0, 1 - (y - lo) / (hi - lo))) + 0.25 * sx;
        const spare = RADIUS * INNER * s + NEAR * 0.5 * Math.max(0, 1 - s * len / NEAR);
        if (y > lo - spare && y < hi + spare && Math.hypot(c.x + dx * s - b.x, c.z + dz * s - b.z) < rc + spare) return true;
    }
    return false;
}

const f = (n: number) => n.toFixed(4);

/** The share cut of what is at p, p from the camera in the world's axes (seeCut). */
const SHARE = /* glsl */`
uniform vec4 uSee;
float seeShare( vec3 p ) {
    vec3 d = uSee.xyz - cameraPosition;
    float len = length( d );
    // (smoothstep with its edges the wrong way round is undefined in GLSL: 1 - the other way)
    float cut = 1.0 - smoothstep( ${f(NEAR * 0.5)}, ${f(NEAR)}, length( p ) );
    float along = dot( p, d ) / max( len, 0.01 );
    if ( along > 0.0 && len > 0.01 ) {
        float off = length( p - d * ( along / len ) ) / along, wide = ${f(RADIUS)} / len;
        cut = max( cut, ( 1.0 - smoothstep( wide * ${f(INNER)}, wide, off ) )
            * ( 1.0 - smoothstep( len - ${f(KEEP + KEEP_FADE)}, len - ${f(KEEP)}, along ) ) );
    }
    return uSee.w * cut;
}
`;
/** A steady dither: the same pixels go at the same strength, frame after frame. */
const DITHER = 'fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) )';

/** seeFolds, in the vertex shader before project_vertex, for an instanced mesh. */
const fold = (k: Crown) => /* glsl */`
#ifdef USE_INSTANCING
if ( uSee.w >= 0.5 ) {
    vec3 b = ( modelMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ) ).xyz;
    float sx = length( instanceMatrix[ 0 ].xyz ), sy = length( instanceMatrix[ 1 ].xyz );
    vec3 d = uSee.xyz - cameraPosition;
    float len = length( d ), lo = ${f(k.from)} * sy, hi = ${f(k.to)} * sy, end = max( 0.0, 1.0 - ${f(KEEP)} / max( len, 0.01 ) );
    bool hit = false;
    // most trees are nowhere near the way: as near as the way comes to the trunk, seen from above, is beyond any crown
    vec2 q = b.xz - cameraPosition.xz;
    float near = length( q - d.xz * clamp( dot( q, d.xz ) / max( dot( d.xz, d.xz ), 1e-4 ), 0.0, 1.0 ) );
    if ( near < ${f(k.r + 0.25)} * sx + ${f(RADIUS * INNER + NEAR * 0.5)} ) for ( int i = 0; i < ${FOLD_STEPS}; i ++ ) {
        float s = end * float( i ) / ${f(FOLD_STEPS - 1)};
        vec3 at = cameraPosition + d * s;
        float y = at.y - b.y;
        float rc = ${f(k.r)} * sx * clamp( 1.0 - ( y - lo ) / ( hi - lo ), 0.0, 1.0 ) + 0.25 * sx;
        float spare = ${f(RADIUS * INNER)} * s + ${f(NEAR * 0.5)} * max( 0.0, 1.0 - s * len / ${f(NEAR)} );
        hit = hit || y > lo - spare && y < hi + spare && length( at.xz - b.xz ) < rc + spare;
    }
    if ( hit && len > 0.01 ) transformed = vec3( 0.0 );
}
#endif
`;

export type SeeHow = 'pixel' | 'vertex' | { fold: Crown };

/** Lets a material's shader be cut round the player (call it in onBeforeCompile, and say `how` in its
 *  cache key; the material needs `vViewPosition`, as three's lit materials have). */
export function seeThrough(s: WebGLProgramParametersWithUniforms, how: SeeHow = 'pixel') {
    s.uniforms.uSee = see;
    if (how === 'pixel') {
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\n' + SHARE)
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            if ( uSee.w > 0.0 && seeShare( - vViewPosition * mat3( viewMatrix ) ) > ${DITHER} ) discard;`);
    } else if (how === 'vertex') {
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\n' + SHARE + 'varying float vSee;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvSee = uSee.w > 0.0 ? seeShare( mvPosition.xyz * mat3( viewMatrix ) ) : 0.0;');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vSee;')
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            if ( vSee > 0.0 && vSee > ${DITHER} ) discard;   // (most pixels are nowhere near the hole: no hash for them)`);
    } else {
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nuniform vec4 uSee;')
            .replace('#include <project_vertex>', fold(how.fold) + '#include <project_vertex>');
    }
}

/** Once a frame, after the camera is placed: cut round `target` while `on` (third person, the player drawn). */
export function seeTick(on: boolean, target: Vector3, dt: number) {
    const v = see.value;
    v.x = target.x; v.y = target.y; v.z = target.z;
    on &&= !off;
    v.w = on ? Math.min(1, v.w + dt * EASE) : Math.max(0, v.w - dt * EASE);
    if (v.w < 0.01 && !on) v.w = 0;
}
