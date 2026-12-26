// A balloon's cloth: thin, so the sun shines through it and the burner lights it from inside; sewn of gores that bulge between their
// tapes, with creases drawn in at the seams. Its pattern is worked out from where on the balloon a pixel is, so it is as sharp near by
// as far off, and one material draws the balloon people ride and those that go with it (`many`: each its own place and colours).
import { Color, DoubleSide, FrontSide, MeshStandardMaterial, Vector3 } from 'three';
import { FLAME } from './model.ts';

/** What the balloon people ride burns with now (0..1), how dark it is, s (wrapped), and the eye in its frame. */
export const burner = { fire: { value: 0 }, dark: { value: 0 }, time: { value: 0 }, eye: { value: new Vector3(0, -100, 0) } };
const V = (v: readonly number[]) => `vec3( ${v.map((n) => n.toFixed(3)).join(', ')} )`;
/** What a flame's light is, on cloth, wicker and grass alike. */
export const FIRELIGHT = 'vec3( 1.0, 0.56, 0.22 )';

const VERT = /* glsl */`
attribute vec3 cloth;                   // which gore (0..20), how high up (0..1), and what: 0 the cloth; under it 1 wicker, 2 leather, 3 steel, 4 a coat, 5 a face
varying vec3 vCloth, vFrom, vAcross;
varying float vFire;
#ifdef MANY
    attribute vec4 iAt;                 // where, and how large
    attribute vec3 iHow;                // cos and sin of its turn, its burner
    attribute vec4 iA;                  // colours; the first one's w is the pattern
    attribute vec3 iB, iC;
    varying vec4 vA;
    varying vec3 vB, vC;
    vec3 turned( vec3 p ) { return vec3( p.x * iHow.x + p.z * iHow.y, p.y, p.z * iHow.x - p.x * iHow.y ); }
#else
    uniform float uFire;
#endif
`;
const FRAG = /* glsl */`
uniform float uDark, uTime;
uniform vec3 uEye;
varying vec3 vCloth, vFrom, vAcross;
varying float vFire;
#ifdef MANY
    varying vec4 vA;
    varying vec3 vB, vC;
#endif
/** The pattern: gore 0..20 and height 0..1. */
vec3 patternAt( vec2 p ) {
    float g = floor( p.x ), u = p.y;
    #ifndef MANY
        // the one people ride: red and gold, a band of cream and blue
        float odd = mod( g, 2.0 );
        return u > 0.46 && u < 0.72 ? ( odd > 0.5 ? vec3( 0.896, 0.823, 0.644 ) : vec3( 0.028, 0.114, 0.254 ) ) : ( mod( g, 4.0 ) > 1.5 ? vec3( 0.578, 0.059, 0.028 ) : vec3( 0.815, 0.456, 0.072 ) );
    #else
        float kind = floor( vA.w + 0.5 ), k = 0.0;
        if ( kind < 0.5 ) k = mod( g, 4.0 ) > 1.5 ? 0.0 : 1.0;                                              // stripes
        else if ( kind < 1.5 ) k = floor( mod( g + floor( u * 22.0 ), 6.0 ) * 0.5 );                          // a spiral
        else if ( kind < 2.5 ) k = mod( floor( u * 9.0 ), 3.0 );                                             // rings
        else if ( kind < 3.5 ) k = mod( floor( u * 11.0 + abs( mod( p.x, 4.0 ) - 2.0 ) * 0.8 ), 3.0 );         // zigzag
        else if ( kind < 4.5 ) k = mod( floor( g * 0.5 ) + floor( u * 13.0 ), 2.0 );                          // checks
        else if ( kind < 5.5 ) k = abs( fract( p.x * 0.25 ) - 0.5 ) + abs( fract( u * 5.0 ) - 0.5 ) < 0.42 ? 1.0 : 0.0;   // diamonds
        else if ( kind < 6.5 ) k = u > 0.5 + 0.26 * abs( mod( p.x, 4.0 ) * 0.5 - 1.0 ) ? 1.0 : ( u < 0.24 ? 2.0 : 0.0 );   // a crown of rays
        else if ( kind < 7.5 ) k = mod( floor( u * 8.0 + 0.55 * sin( p.x * 0.9425 ) ), 3.0 );                  // waves
        else k = u > 0.44 && u < 0.7 ? 1.0 + mod( g, 2.0 ) : 0.0;                                           // a band
        return k < 0.5 ? vA.rgb : k < 1.5 ? vB : vC;
    #endif
}
`;
/** The colour: the pattern (four looks, so that its edges are soft), the tapes, the vent at the top, the mouth. */
const COLOUR = /* glsl */`
vec2 at = vCloth.xy;
float onCloth = 1.0 - step( 0.5, vCloth.z );
#ifndef MANY
    // hot air over the flame: what one sees through it swims
    vec3 look = vFrom - uEye;
    float nearest = clamp( - dot( uEye.xz, look.xz ) / max( dot( look.xz, look.xz ), 1e-4 ), 0.0, 1.0 );
    vec3 past = uEye + look * nearest;
    float hot = vFire * exp( - dot( past.xz, past.xz ) * 0.9 ) * smoothstep( ${(FLAME[1] - 0.3).toFixed(2)}, ${(FLAME[1] + 1).toFixed(2)}, past.y );
    at += hot * vec2( 0.11, 0.009 ) * smoothstep( 0.0, 0.25, at.y ) * vec2( sin( vFrom.y * 2.1 - uTime * 13.0 + vFrom.x * 1.7 ) + 0.6 * sin( vFrom.y * 4.7 - uTime * 21.0 ), sin( vFrom.x * 2.3 + vFrom.z * 1.9 - uTime * 16.0 ) );
#endif
vec2 ax = dFdx( at ) * 0.25, ay = dFdy( at ) * 0.25;
vec3 sewn = 0.25 * ( patternAt( at + ax + ay * 0.5 ) + patternAt( at - ax - ay * 0.5 ) + patternAt( at + ay - ax * 0.5 ) + patternAt( at - ay + ax * 0.5 ) );
float inGore = fract( at.x ) - 0.5, wideG = fwidth( vCloth.x ), wideU = fwidth( at.y * 26.0 );
float fine = clamp( 1.3 - wideG * 3.0, 0.0, 1.0 );
float tape = fine * smoothstep( 0.022 + wideG, 0.0, 0.5 - abs( inGore ) );
float seam = fine * clamp( 1.2 - wideU * 2.5, 0.0, 1.0 ) * smoothstep( 0.03 + wideU, 0.0, 0.5 - abs( fract( at.y * 26.0 ) - 0.5 ) );
sewn *= 1.0 - 0.42 * tape - 0.16 * seam;
sewn = mix( sewn, sewn * 0.55, smoothstep( 0.006 + fwidth( at.y ), 0.0, abs( at.y - 0.955 ) ) * fine );       // round the vent
sewn = mix( sewn, vec3( 0.03, 0.028, 0.03 ), smoothstep( 0.035, 0.03, at.y ) );                               // fireproof at the mouth
vec3 under = vec3( 0.36, 0.2, 0.085 );
#ifdef MANY
    if ( vCloth.z < 1.5 ) {
        vec2 cane = vec2( vFrom.x + vFrom.z, vFrom.y ) / vec2( 0.15, 0.07 );
        under *= 1.0 - 0.45 * clamp( 1.2 - 1.6 * max( fwidth( cane.x ), fwidth( cane.y ) ), 0.0, 1.0 ) * step( 0.5, fract( cane.x * 0.5 + 0.5 * floor( cane.y ) ) );
    } else under = vCloth.z < 2.5 ? vec3( 0.105, 0.043, 0.016 ) : vCloth.z < 3.5 ? vec3( 0.48, 0.52, 0.55 ) : vCloth.z < 4.5 ? vC : vec3( 0.6, 0.36, 0.25 );
#endif
diffuseColor.rgb = mix( under, sewn, onCloth );
`;
/** Each gore's bulge, and the creases at its tapes, small ones between. */
const NORMAL = /* glsl */`
{
    vec3 across = normalize( vAcross - dot( vAcross, normal ) * normal ), along = cross( normal, across );
    float edge = abs( inGore ) * 2.0, pull = edge * edge * edge;
    float crease = sin( at.y * 210.0 + sin( floor( at.x ) * 7.3 ) * 9.0 ) * pull + 0.35 * sin( at.y * 74.0 + at.x * 5.1 );
    // (seen along the cloth a crease would turn away from the eye, and glitter)
    float seen = onCloth * fine * smoothstep( 0.02, 0.35, dot( normal, normalize( vViewPosition ) ) );
    normal = normalize( normal + seen * ( across * faceDirection * ( inGore * 0.95 + 0.05 * crease ) + along * 0.17 * crease ) );
}
`;
/** The sun through the cloth, and the burner's light in it. */
const GLOW = /* glsl */`
{
    vec3 out1 = normal * faceDirection, rich = diffuseColor.rgb * mix( vec3( 1.0 ), diffuseColor.rgb, 0.35 );
    float inside = 0.5 - 0.5 * faceDirection;
    #if NUM_DIR_LIGHTS > 0
        float to = dot( out1, directionalLights[ 0 ].direction );
        // from inside one sees the side the sun is on alight; from outside, what came in there and shines through the shaded side
        float through = mix( 0.05 + 0.17 * smoothstep( 0.3, -0.7, to ), 0.09 + 0.6 * smoothstep( -0.15, 0.9, to ), inside );
        totalEmissiveRadiance += onCloth * rich * directionalLights[ 0 ].color * through * 0.32;
    #endif
    vec3 way = vFrom - ${V(FLAME)};
    float far2 = dot( way, way ), lit = 0.2 + 1.7 * 22.0 / ( 22.0 + far2 );
    vec3 fire = ${FIRELIGHT} * vFire * ( 0.34 + 1.75 * uDark );
    #ifdef MANY
        fire *= 1.0 + 0.9 * uDark;      // small, and the only light there
    #endif
    totalEmissiveRadiance += fire * mix( diffuseColor.rgb * 0.7, rich * lit * ( 1.0 + 0.5 * inside ), onCloth );
    // a pilot light, and the sky's last light in the cloth: never quite black against the night
    totalEmissiveRadiance += onCloth * diffuseColor.rgb * uDark * 0.012;
}
`;

/** `more` after one of three's own pieces of a shader. */
function put(text: string, at: string, more: string): string {
    const to = text.replace(`#include <${at}>`, `#include <${at}>\n${more}`);
    if (to === text) throw new Error(`no ${at}`);
    return to;
}

export function clothMaterial(many: boolean): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ color: new Color(1, 1, 1), roughness: 0.92, side: DoubleSide });
    m.name = many ? 'balloons-cloth' : 'balloon-cloth';
    m.defines = { NO_WEATHER: '', ...(many ? { MANY: '' } : {}) };
    m.onBeforeCompile = (s) => {
        s.uniforms.uDark = burner.dark; s.uniforms.uFire = burner.fire; s.uniforms.uTime = burner.time; s.uniforms.uEye = burner.eye;
        s.vertexShader = put(put(put(s.vertexShader, 'common', VERT), 'beginnormal_vertex', many ? 'objectNormal = turned( objectNormal );' : ''), 'begin_vertex', /* glsl */`
            vCloth = cloth; vFrom = position;
            vec3 across0 = vec3( position.z, 0.0, - position.x ) + vec3( 1e-5, 0.0, 0.0 );
            #ifdef MANY
                transformed = turned( transformed ) * iAt.w + iAt.xyz; across0 = turned( across0 );
                vFire = iHow.z; vA = iA; vB = iB; vC = iC;
            #else
                vFire = uFire;
            #endif
            vAcross = normalMatrix * normalize( across0 );`);
        s.fragmentShader = put(put(put(put(s.fragmentShader, 'common', FRAG), 'color_fragment', COLOUR), 'normal_fragment_maps', NORMAL), 'emissivemap_fragment', GLOW);
        // high up the sky behind them isn't the haze's colour: never all of it
        if (many) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '{ vec3 clear = gl_FragColor.rgb;\n#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix( clear, gl_FragColor.rgb, 0.72 );\n#endif\n}');
    };
    m.customProgramCacheKey = () => m.name;
    return m;
}

/** What stands under the flame (basket, ropes, tanks) as three's own material, lit by it; `woven`: wicker. */
export function litMaterial(woven: boolean): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: woven ? 0.8 : 0.5, side: woven ? FrontSide : DoubleSide });
    m.name = woven ? 'balloon-wicker' : 'balloon-fittings';
    m.onBeforeCompile = (s) => {
        s.uniforms.uDark = burner.dark; s.uniforms.uFire = burner.fire;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFrom, vFacing;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrom = position; vFacing = normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark, uFire;\nvarying vec3 vFrom, vFacing;');
        if (woven) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
            vec2 cane = vec2( abs( vFacing.x ) > 0.5 ? vFrom.z : vFrom.x, vFrom.y ) / vec2( 0.075, 0.034 );
            float seen = clamp( 1.25 - 1.6 * max( fwidth( cane.x ), fwidth( cane.y ) ), 0.0, 1.0 ) * step( abs( vFacing.y ), 0.5 );
            float over = cos( 3.14159265 * ( cane.x + mod( floor( cane.y ), 2.0 ) ) ), roll = fract( cane.y ) - 0.5;
            float grain = fract( sin( dot( floor( vec2( cane.x * 0.5 + floor( cane.y ) * 3.7, cane.y ) ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
            diffuseColor.rgb *= mix( 0.82, ( 0.5 + 0.62 * ( 1.0 - 4.0 * roll * roll ) ) * ( 0.78 + 0.22 * over ) * ( 0.84 + 0.32 * grain ), seen );`)
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( normal + seen * roll * 0.9 * viewMatrix[ 1 ].xyz );');
        s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
            {
                vec3 way = ${V(FLAME)} + vec3( 0.0, 0.7, 0.0 ) - vFrom; float d2 = dot( way, way );
                totalEmissiveRadiance += diffuseColor.rgb * ${FIRELIGHT} * uFire * ( 0.25 + 1.6 * uDark ) * ( 0.12 + max( dot( normalize( vFacing ), way ) / sqrt( d2 ), 0.0 ) ) * 3.2 / ( 0.8 + d2 );
            }`);
    };
    m.customProgramCacheKey = () => m.name;
    return m;
}
