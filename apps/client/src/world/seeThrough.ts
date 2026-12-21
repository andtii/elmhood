// Seeing the player through what stands in the way: a tree's crown, a trunk, a hedge, a bench between
// the third-person camera and the player are cut away round the player, softly, with a steady dither
// (no transparency to sort, no ray casts per object). Walls and the ground aren't cut: the camera is
// pulled in front of a wall instead (player/Player.tsx, the physics' own walls), and passes the thin
// things (trunks, lamps, fences: world/ground/groundRay.ts `thinColliders`), which this cuts.
//
// A material opts in with `seeThrough(shader)` in its onBeforeCompile (vegetationMaterial's `see`):
// only those get the `discard`, which on a phone's or an iPad's graphics card costs more than its own
// pixels (AGENTS.md section 29). The ground, buildings, figures and cars never do.
//
// What is cut, at a point p, with the camera at c and the player at t:
//  - in front of the player (nearer the camera than KEEP m short of them), inside a cone from the camera
//    that is RADIUS m wide where the player stands: a round hole in the picture round the player;
//  - whatever is within NEAR m of the camera, wherever it is in the picture (the camera inside a crown).
// `seeCut` is the same sums in TypeScript, for the tests: keep the two alike.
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

const GLSL = /* glsl */`
if ( uSee.w > 0.0 ) {
    vec3 seeP = - vViewPosition * mat3( viewMatrix );   // from the camera to this point, in the world's axes
    vec3 seeD = uSee.xyz - cameraPosition;
    float seeLen = length( seeD );
    // (smoothstep with its edges the wrong way round is undefined in GLSL: 1 - the other way)
    float seeCut = 1.0 - smoothstep( ${(NEAR * 0.5).toFixed(3)}, ${NEAR.toFixed(3)}, length( seeP ) );
    float seeAlong = dot( seeP, seeD ) / max( seeLen, 0.01 );
    if ( seeAlong > 0.0 && seeLen > 0.01 ) {
        float seeOff = length( seeP - seeD * ( seeAlong / seeLen ) ) / seeAlong, seeWide = ${RADIUS.toFixed(3)} / seeLen;
        seeCut = max( seeCut, ( 1.0 - smoothstep( seeWide * ${INNER.toFixed(3)}, seeWide, seeOff ) )
            * ( 1.0 - smoothstep( seeLen - ${(KEEP + KEEP_FADE).toFixed(3)}, seeLen - ${KEEP.toFixed(3)}, seeAlong ) ) );
    }
    // a steady dither: the same pixels go at the same strength, frame after frame
    if ( uSee.w * seeCut > fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;
}
`;

/** Lets a material's shader be cut round the player (call it in onBeforeCompile; the material needs
 *  `vViewPosition`, as three's lit materials have, and a cache key that says it is cut). */
export function seeThrough(s: WebGLProgramParametersWithUniforms) {
    s.uniforms.uSee = see;
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uSee;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + GLSL);
}

/** Once a frame, after the camera is placed: cut round `target` while `on` (third person, the player drawn). */
export function seeTick(on: boolean, target: Vector3, dt: number) {
    const v = see.value;
    v.x = target.x; v.y = target.y; v.z = target.z;
    on &&= !off;
    v.w = on ? Math.min(1, v.w + dt * EASE) : Math.max(0, v.w - dt * EASE);
    if (v.w < 0.01 && !on) v.w = 0;
}
