// The track's earth as it is drawn: dry and sandy with darker, damp patches, stones and the worn way round with old ruts in it,
// read from two pictures painted once (soil.ts), and the marks the wheels leave now (ruts.ts), all with a relief of their own. The
// jumps are of the same earth, packed. Its edge crumbles away into the grass, and only that strip is see-through: what is
// see-through has the grass under it drawn too. In snow the way round is driven bare, and so is where a truck has just been.
import { DataTexture, LinearFilter, MeshStandardMaterial, RGFormat, UnsignedByteType, type WebGLRenderer } from 'three';
import { relief } from '../world/ground/earth.ts';
import { DETAIL_PERIOD } from '../world/ground/textures.ts';
import { TRACK } from './depot.ts';
import { ruts, RUTS } from './ruts.ts';
import { GRAIN_HIGH, HIGH, LANE, LONG, MIDDLE, soil, STRAIGHT, WIDE } from './soil.ts';

/** How far the earth reaches beyond the track's edge (m), and how broad the strip along it is that crumbles away (`earth` in props.ts parts them). */
export const BEYOND = 1.6, CRUMBLES = 0.98;

export function groundMaterial() {
    const pressed = new DataTexture(ruts.data, RUTS.n, RUTS.m, RGFormat, UnsignedByteType), painted = soil();
    pressed.magFilter = pressed.minFilter = LinearFilter; pressed.unpackAlignment = 1; pressed.needsUpdate = true;
    const f = (n: number) => n.toFixed(3), s0 = Math.sin(TRACK.yaw), c0 = Math.cos(TRACK.yaw);
    const make = (edge: boolean) => {
        const m = new MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: edge });
        m.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, { uSoil: { value: painted.track }, uGrain: { value: painted.grain }, uRuts: { value: pressed } });
            s.vertexShader = s.vertexShader
                .replace('#include <common>', '#include <common>\nattribute float aPacked;\nvarying vec4 vOn;\nvarying vec2 vHow;')
                // (vOn: where on the track, 0..1, and in the grain; vHow: how packed, how level)
                .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
{
    vec2 d = position.xz - vec2( ${f(TRACK.x)}, ${f(TRACK.z)} ), ab = vec2( dot( d, vec2( ${f(-s0)}, ${f(-c0)} ) ), dot( d, vec2( ${f(-c0)}, ${f(s0)} ) ) );
    vOn = vec4( ab / vec2( ${f(LONG)}, ${f(WIDE)} ) + 0.5, ( d + position.y * vec2( 0.8, 0.6 ) ) * ${f(1 / DETAIL_PERIOD)} );
    vHow = vec2( aPacked, smoothstep( 0.72, 0.9, normal.y ) );
}`);
            s.fragmentShader = s.fragmentShader
                .replace('#include <common>', '#include <common>\nvarying vec4 vOn;\nvarying vec2 vHow;\nuniform sampler2D uSoil, uGrain, uRuts;\nfloat high, damp;')
                .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
    vec4 lies = texture2D( uSoil, vOn.xy ), grain = texture2D( uGrain, vOn.zw );
    vec2 now = texture2D( uRuts, vOn.xy ).rg;
    float bar = now.r * now.g, small = grain.b * vHow.y * ( 1.0 - 0.7 * now.r );
    vec3 earth = lies.rgb * lies.rgb;
    damp = smoothstep( 0.12, 0.075, earth.g ) * ( 1.0 - vHow.x );
    earth = mix( earth, vec3( 0.33, 0.21, 0.115 ), vHow.x * 0.6 ) * ( grain.r * 2.0 );
    earth *= 1.0 - 0.34 * now.r - 0.2 * bar;
    earth = mix( earth, mix( vec3( 0.16, 0.115, 0.08 ), vec3( 0.34, 0.27, 0.2 ), grain.a ), small );
    diffuseColor.rgb = earth;
    high = lies.a * ${f(HIGH)} + grain.g * ${f(GRAIN_HIGH)} - 0.1 * now.r - 0.035 * bar;
${edge ? /* glsl */ `    vec2 left = vec2( ${f(TRACK.half + BEYOND)}, ${f(TRACK.wide + BEYOND)} ) - abs( vOn.xy - 0.5 ) * vec2( ${f(LONG)}, ${f(WIDE)} );
    float rim = min( left.x, left.y );
    diffuseColor.a = smoothstep( 0.1, 0.6, rim - 0.05 + 2.4 * ( lies.a - 0.5 ) + 0.8 * ( grain.r - 0.5 ) ) * smoothstep( 0.0, 0.2, rim );
    diffuseColor.a = max( diffuseColor.a, smoothstep( ${f(CRUMBLES - 0.3)}, ${f(CRUMBLES)}, rim ) );` : ''}
    #ifdef WORLD_SHADING
    // (the way round is driven bare, with an edge that wanders a little)
    vec2 ab = ( vOn.xy - 0.5 ) * vec2( ${f(LONG)}, ${f(WIDE)} );
    float line = length( vec2( ab.x - clamp( ab.x, ${f(-STRAIGHT)}, ${f(STRAIGHT)} ), ab.y - ${f(MIDDLE)} ) ) - ${f(LANE)} + ( lies.a - 0.5 ) * 3.0;
    wxSnow = mix( 0.95, 0.12, clamp( max( exp( - line * line * 0.13 ) * 0.85, now.r * 1.5 ), 0.0, 1.0 ) );
    wxPuddle = ( 1.0 - vHow.x ) * vHow.y;
    #endif
}`)
                .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.97, 0.5, damp );')
                .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{${relief('high', '0.85')}\n}`);
        };
        m.customProgramCacheKey = () => `monster-ground-2${edge ? '-edge' : ''}`;
        return m;
    };
    /** The earth and its edge, in the order of the groups `earth` makes. */
    const materials = [make(false), make(true)];
    return { materials, pressed, paint: (gl: WebGLRenderer) => painted.paint(gl), forget: painted.forget, dispose: () => { for (const m of materials) m.dispose(); pressed.dispose(); painted.dispose(); } };
}
