// The track's earth as it is drawn: dry and sandy with darker, damp patches, stones, the worn way round with old ruts in it, and
// the marks the wheels leave now (ruts.ts), all with a relief of their own. The jumps are of the same earth, packed. Its
// edge crumbles away into the grass. In snow the way round is driven bare, and so is where a truck has just been.
import { DataTexture, LinearFilter, MeshStandardMaterial, RGFormat, UnsignedByteType } from 'three';
import { EARTH_NOISE, relief } from '../world/ground/earth.ts';
import { DETAIL_PERIOD, detailTexture, macroTexture } from '../world/ground/textures.ts';
import { TRACK } from './depot.ts';
import { ruts, RUTS } from './ruts.ts';

/** How far the earth reaches beyond the track's edge (m), and half as wide as the way round lies: down the right side and back on the left. */
export const BEYOND = 1.6;
const LANE = 7.5, MIDDLE = 0.5, STRAIGHT = 20;

export function groundMaterial() {
    const pressed = new DataTexture(ruts.data, RUTS.n, RUTS.m, RGFormat, UnsignedByteType);
    pressed.magFilter = pressed.minFilter = LinearFilter; pressed.unpackAlignment = 1; pressed.needsUpdate = true;
    const m = new MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true });
    const f = (n: number) => n.toFixed(3), s0 = Math.sin(TRACK.yaw), c0 = Math.cos(TRACK.yaw);
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uDetail: { value: detailTexture() }, uMacro: { value: macroTexture() }, uRuts: { value: pressed } });
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aPacked;\nvarying vec2 vAb;\nvarying vec2 vWxz;\nvarying vec2 vLaid;\nvarying float vUp, vPacked;')
            .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vWxz = position.xz; vPacked = aPacked; vUp = normal.y; vLaid = position.xz + position.y * vec2( 0.8, 0.6 );
{ vec2 d = position.xz - vec2( ${f(TRACK.x)}, ${f(TRACK.z)} ); vAb = vec2( dot( d, vec2( ${f(-s0)}, ${f(-c0)} ) ), dot( d, vec2( ${f(-c0)}, ${f(s0)} ) ) ); }`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nvarying vec2 vAb;\nvarying vec2 vWxz;\nvarying vec2 vLaid;\nvarying float vUp, vPacked;\nuniform sampler2D uDetail, uMacro, uRuts;\nfloat high, near, damp;\n${EARTH_NOISE}`)
            .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
    vec4 t1 = texture2D( uDetail, vWxz * ${f(1 / DETAIL_PERIOD)} ), t2 = texture2D( uDetail, vWxz * 0.0613 + vec2( 0.37, 0.71 ) ), far = texture2D( uMacro, vWxz * 0.021 );
    near = 1.0 - smoothstep( 16.0, 42.0, vViewPosition.z );
    vec2 p = vLaid;
    float broad = ledNoise( p * 0.33 ), mid = ledNoise( p * 1.6 + 9.0 ), fine = ledNoise( p * 8.0 );
    // the way round: how far from its middle, and how far along it
    vec2 q = vec2( vAb.x - clamp( vAb.x, ${f(-STRAIGHT)}, ${f(STRAIGHT)} ), vAb.y - ${f(MIDDLE)} );
    float along = vAb.x - q.x + atan( q.x, max( abs( q.y ), 1e-4 ) ) * ${f(LANE)}, line = length( q ) - ${f(LANE)};
    line += ( ledNoise( vec2( along * 0.11, 3.0 ) ) - 0.5 ) * 1.7;
    float worn = exp( - line * line * 0.13 );
    // old ruts in it, two pairs that wander across each other, with the tread's bars
    float other = line + 1.3 * ( ledNoise( vec2( along * 0.07, 11.0 ) ) - 0.35 );
    float l1 = abs( abs( line ) - 1.15 ), l2 = abs( abs( other ) - 1.15 );
    float old = max( smoothstep( 0.46, 0.2, l1 ), 0.75 * smoothstep( 0.44, 0.2, l2 ) ) * ( 0.45 + 0.55 * mid ) * ( 1.0 - vPacked * 0.5 );
    float bank = smoothstep( 0.3, 0.55, l1 ) * smoothstep( 0.95, 0.6, l1 ) * worn;
    float bars = smoothstep( 0.35, 0.5, abs( fract( along * 1.7 + l1 * 1.1 ) - 0.5 ) * 2.0 ) * old * near;
    // and those just made
    vec4 now = texture2D( uRuts, vAb / vec2( ${f((TRACK.half + RUTS.more) * 2)}, ${f((TRACK.wide + RUTS.more) * 2)} ) + 0.5 );
    float rut = max( old * 0.8, now.r ), bar = max( bars * 0.6, now.r * now.g );
    float level = smoothstep( 0.72, 0.9, vUp ), s1, s2, s3;
    float stones = ledStone( p * 3.1, 0.035 * ( 1.0 - worn * 0.7 ), s1 ) * level, small = ledStone( p * 7.0 + 4.0, 0.12 * ( 1.0 - 0.6 * worn ), s2 ) * level, grit = ledStone( p * 17.0, 0.22, s3 ) * level * near;
    stones *= 1.0 - now.r; small *= 1.0 - 0.7 * now.r;
    damp = smoothstep( 0.56, 0.78, broad * 0.75 + far.g * 0.25 + rut * 0.1 ) * ( 1.0 - vPacked );

    vec3 earth = mix( vec3( 0.17, 0.098, 0.05 ), vec3( 0.33, 0.215, 0.12 ), 0.15 + 0.5 * mid + 0.35 * fine );
    earth = mix( earth, vec3( 0.47, 0.345, 0.21 ), smoothstep( 0.42, 0.72, far.r * 0.6 + broad * 0.4 ) * 0.55 );
    earth = mix( earth, vec3( 0.36, 0.225, 0.12 ), vPacked * 0.55 );
    earth *= ( 0.55 * t1.r + 0.25 * t1.b + 0.2 * t2.r ) * 2.0;
    earth = mix( earth, vec3( 0.082, 0.047, 0.026 ), damp * 0.72 );
    earth *= 1.0 - 0.34 * rut - 0.2 * bar + 0.16 * bank;
    earth = mix( earth, mix( vec3( 0.15, 0.125, 0.1 ), vec3( 0.32, 0.28, 0.235 ), fract( s1 * 9.0 ) ), smoothstep( 0.0, 0.3, stones ) );
    earth = mix( earth, mix( vec3( 0.16, 0.115, 0.08 ), vec3( 0.34, 0.27, 0.2 ), fract( s2 * 9.0 ) ), smoothstep( 0.05, 0.35, small ) );
    earth = mix( earth, earth * mix( 0.6, 1.6, fract( s3 * 9.0 ) ), smoothstep( 0.1, 0.4, grit ) );
    diffuseColor.rgb = earth;
    float rim = min( ${f(TRACK.half + BEYOND)} - abs( vAb.x ), ${f(TRACK.wide + BEYOND)} - abs( vAb.y ) );
    diffuseColor.a = max( vPacked, smoothstep( 0.1, 0.75, rim + 1.3 * ( t2.a - 0.5 ) + 0.9 * ( mid - 0.5 ) ) * smoothstep( 0.0, 0.2, rim ) );
    high = 0.07 * mid + 0.02 * fine * near + 0.05 * bank - 0.1 * rut - 0.035 * bar + 0.08 * stones + 0.035 * small + 0.014 * grit;
    #ifdef WORLD_SHADING
    wxSnow = mix( 0.95, 0.12, clamp( max( worn * 0.75 + old * 0.3, now.r * 1.5 ), 0.0, 1.0 ) );
    wxPuddle = ( 1.0 - vPacked ) * level;
    #endif
}`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.97, 0.5, damp );')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{${relief('high', '0.25 + 0.65 * near')}\n}`);
    };
    m.customProgramCacheKey = () => 'monster-ground-1';
    return { material: m, pressed, dispose: () => { m.dispose(); pressed.dispose(); } };
}
