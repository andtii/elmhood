// Seeing the player through what stands in the way: a tree's crown, a hedge, a bench between the
// third-person camera and the player are cut away round the player, softly, with a steady dither (no
// transparency to sort, no ray casts per object). Walls and the ground aren't cut: the camera is pulled
// in front of a wall instead (player/Player.tsx, the physics' own walls), and passes the thin things
// (trunks, lamps, fences: world/ground/groundRay.ts `thinColliders`).
//
// A material opts in with `seeThrough(shader, how)` in its onBeforeCompile (vegetationMaterial's `see`):
//  - 'pixel': each pixel is cut by itself (leaf cards, trunks, hedges, benches, fences). Not worked out at the
//    vertices: a spruce's bough is a card some metres long, whose corners all lie outside the hole it covers;
//  - 'sink': nothing is cut; its vertex shader asks `seeSunk` at a place how far to lie down (tall grass);
// The ground, buildings, figures and cars never are.
//
// What is cut, at a point p, with the camera at c and the player at t:
//  - in front of the player (nearer the camera than KEEP m short of them), inside a cone from the camera
//    that is RADIUS m wide where the player stands: an oval opening in the picture round the player;
//  - whatever is within NEAR m of the camera, wherever it is in the picture (the camera inside a crown).
// `seeCut` is the same sums in TypeScript, for the tests: keep them alike.
import { Vector4, type Vector3, type WebGLProgramParametersWithUniforms } from 'three';

/** The hole's radius where the player stands (m): head to feet and a little round. */
export const RADIUS = 2.2;
const ASPECT = 0.62;
/** Its soft edge: from this share of the radius in, everything is cut. */
export const INNER = 0.55;
/** What is this near in front of the player stays (m), and is wholly cut from KEEP + KEEP_FADE. */
export const KEEP = 0.6, KEEP_FADE = 1.0;
/** Everything nearer the camera than this is cut (m), wholly from half of it: the boughs one walks among
 *  fill the picture otherwise. The disc's own camera (`focus`) keeps more of what it flies past, and so does what
 *  lies down ('sink'): a meadow would have a flat patch following the camera. */
export const NEAR = 2.8, SINK_NEAR = 1.1, FOCUS_NEAR = 1.1;
/** How fast the cut comes and goes when the view changes (1/s). */
const EASE = 6;

/** `?see=off` leaves it out (to compare, and `pnpm perf --query see=off` to price it). */
const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('see') === 'off';

/** x, y, z: the player's middle; w: how much is cut (0: nothing, the shaders skip it all). */
export const see = { value: new Vector4(0, 0, 0, 0) };

// A second, smaller opening for a moving focus (the disc in flight).
const focus = { value: new Vector4(0, 0, 0, 0) };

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
            const off = Math.sqrt((ox * ox + oz * oz) / (ASPECT * ASPECT) + oy * oy) / along, wide = RADIUS / len;   // the angle off the line, and the hole's
            cone = smooth(wide, wide * INNER, off) * smooth(len - KEEP, len - KEEP - KEEP_FADE, along);
        }
    }
    return w * Math.max(near, cone);
}

/** The disc's opening: its radius (m), and how far past the disc it is still cut. */
const FOCUS_RADIUS = 0.68, FOCUS_PAST = 0.15;

/** Nothing farther from the camera than the root of this is cut (m²): the shaders ask it before any other sum, as
 *  nearly all of a forest lies beyond. `len`, `focusLen`: how far off the player and the disc are, null when not cut. */
export function seeFar(len: number | null, focusLen: number | null): number {
    const past = (l: number, along: number, radius: number) => along * along * (1 + (radius / Math.max(l, 0.01)) ** 2);
    return Math.max(len === null ? 0 : Math.max(NEAR * NEAR, past(len, len, RADIUS)),
        focusLen === null ? 0 : Math.max(FOCUS_NEAR * FOCUS_NEAR, past(focusLen, focusLen + FOCUS_PAST, FOCUS_RADIUS)));
}
const far2 = { value: 0 };

const f = (n: number) => n.toFixed(4);

/** The share cut of what is at p, p from the camera in the world's axes (seeCut). */
const share = (near: number) => /* glsl */`
uniform vec4 uSee, uFocus;
uniform float uSeeFar;
float seeCone( vec3 p, vec3 target, bool small ) {
    vec3 d = target - cameraPosition;
    float len = length( d );
    // (smoothstep with its edges the wrong way round is undefined in GLSL: 1 - the other way)
    float cut = 0.0;
    float along = dot( p, d ) / max( len, 0.01 );
    if ( along > 0.0 && len > 0.01 ) {
        vec3 delta = p - d * ( along / len );
        if ( !small ) delta.xz /= ${f(ASPECT)};
        float off = length( delta ) / along, wide = small ? ${f(FOCUS_RADIUS)} / len : ${f(RADIUS)} / len;
        // The small focus can fly into a crown. Clear all the way to it.
        float depth = small ? smoothstep( ${f(-FOCUS_PAST)}, 0.0, len - along )
                            : smoothstep( ${f(KEEP)}, ${f(KEEP + KEEP_FADE)}, len - along );
        cut = ( 1.0 - smoothstep( wide * ${f(INNER)}, wide, off ) ) * depth;
    }
    return cut;
}
float seeShare( vec3 p ) {
    float far = length( p );
    float cut = max( uSee.w * ( 1.0 - smoothstep( ${f(near * 0.5)}, ${f(near)}, far ) ), uFocus.w * ( 1.0 - smoothstep( ${f(FOCUS_NEAR * 0.5)}, ${f(FOCUS_NEAR)}, far ) ) );
    if ( uSee.w > 0.0 ) cut = max( cut, uSee.w * seeCone( p, uSee.xyz, false ) );
    if ( uFocus.w > 0.0 ) cut = max( cut, uFocus.w * seeCone( p, uFocus.xyz, true ) );
    return cut;
}
`;
/** A steady dither: the same pixels go at the same strength, frame after frame. */
const DITHER = 'fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) )';

export type SeeHow = 'pixel' | 'sink';

/** Lets a material's shader be cut round the player (call it in onBeforeCompile, and say `how` in its
 *  cache key; the material needs `vViewPosition`, as three's lit materials have). */
export function seeThrough(s: WebGLProgramParametersWithUniforms, how: SeeHow = 'pixel') {
    s.uniforms.uSee = see;
    s.uniforms.uFocus = focus;
    s.uniforms.uSeeFar = far2;
    if (how === 'pixel') {
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\n' + share(NEAR))
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            float cut = dot( vViewPosition, vViewPosition ) < uSeeFar ? seeShare( - vViewPosition * mat3( viewMatrix ) ) : 0.0;
            if ( cut > 0.0 && cut > ${DITHER} ) discard;`);
    } else {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + share(SINK_NEAR) + 'float seeSunk( vec3 p ) { vec3 q = p - cameraPosition; return dot( q, q ) < uSeeFar ? seeShare( q ) : 0.0; }');
    }
}

/** Once a frame, after the camera is placed (at `eye`): cut round `target` while `on` (third person, the player drawn). */
export function seeTick(on: boolean, eye: Vector3, target: Vector3, dt: number, extra?: Vector3) {
    fade(see.value, on && !off, dt, target);
    fade(focus.value, !!extra && !off, dt, extra);
    const to = (v: Vector4) => v.w > 0 ? Math.hypot(v.x - eye.x, v.y - eye.y, v.z - eye.z) : null;
    far2.value = seeFar(to(see.value), to(focus.value));
}

function fade(v: Vector4, on: boolean, dt: number, target?: Vector3) {
    if (target) v.set(target.x, target.y, target.z, v.w);
    v.w = on ? Math.min(1, v.w + dt * EASE) : Math.max(0, v.w - dt * EASE);
    if (v.w < 0.01 && !on) v.w = 0;
}
