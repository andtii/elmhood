// The one material every car and bus has, moving or parked. It colours a vehicle's paint, turns and
// steers its wheels, sways its body on its springs and lights its lamps, all from what each vehicle
// says of itself (fleet.ts): no draw call, matrix or light of their own for any of it.
import { CanvasTexture, Color, MeshStandardMaterial } from 'three';
import { buildingUniforms } from '@elmhood/town-kit';
import { GLASS, HEAD, LEFT_LAMP, PAINT, PLATE, RIGHT_LAMP, SALOON, SIGN, TAIL } from './builder.ts';

/** Lamps that are on (the sum). */
export const NIGHT = 1, BRAKING = 2, TO_LEFT = 4, TO_RIGHT = 8, DRIVING = 16;
/** The body turns on its springs about a point this high (m). */
export const SPRUNG_AT = 0.5;

const VERT = /* glsl */ `
attribute vec4 aSurf;   // what it is, roughness, metalness (255ths)
attribute vec4 aPart;   // a wheel's middle and how it moves (0: part of the body)
attribute vec4 iCar;    // wheels' turn and steering, lamps on, snow
attribute vec4 iBody;   // body: up, pitch, roll; a number of its own (0..1)
attribute vec3 iPaint;
flat varying vec4 vSurf;
flat varying vec3 vGlow;
flat varying float vSnow, vSeed;
varying vec2 vSheet;
vec3 vehicleTurn( vec3 p ) {
    if ( aPart.w < 2.5 ) { float s = -sin( iCar.x ), c = cos( iCar.x ); p = vec3( p.x, p.y * c - p.z * s, p.y * s + p.z * c ); }
    if ( aPart.w > 1.5 && aPart.w < 3.5 ) { float s = sin( iCar.y ), c = cos( iCar.y ); p = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ); }
    return p;
}
`;
const FRAG = /* glsl */ `
flat varying vec4 vSurf;
flat varying vec3 vGlow;
flat varying float vSnow, vSeed;
varying vec2 vSheet;
uniform sampler2D tLetters;
uniform vec3 uSkyZenith, uSkyHorizon, uSkyGround;
uniform float uGlassLight;
float letter( float n, vec2 q ) {   // the n-th letter (LETTERS) at q, 0..1 up and across
    if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 ) return 0.0;
    return textureLod( tLetters, vec2( mod( n, 9.0 ) + q.x, 3.0 - floor( n / 9.0 ) + q.y ) / vec2( 9.0, 4.0 ), 0.0 ).r;
}
float pick( float k, float of ) { return floor( fract( sin( vSeed * 917.3 + k * 78.233 ) * 43758.5453 ) * of ); }
`;

const COLOUR = /* glsl */ `
vSurf = vec4( aSurf.x, aSurf.yzw / 255.0 );
vSnow = aPart.w > 0.5 ? 0.0 : iCar.w;
vGlow = vec3( 0.0 );
vSeed = iBody.w;
vSheet = aPart.xy;
if ( aSurf.x == ${PAINT}.0 ) vColor.rgb *= iPaint;
else if ( aSurf.x > ${GLASS}.5 ) {
    bool dark = mod( iCar.z, 2.0 ) > 0.5, brake = mod( iCar.z, 4.0 ) > 1.5, left = mod( iCar.z, 8.0 ) > 3.5, right = mod( iCar.z, 16.0 ) > 7.5, driving = iCar.z > 15.5;
    if ( aSurf.x == ${HEAD}.0 ) vGlow = dark ? vec3( 1.9, 1.75, 1.3 ) : driving ? vec3( 0.75 ) : vec3( 0.0 );
    else if ( aSurf.x == ${TAIL}.0 ) vGlow = brake ? vec3( 2.4, 0.12, 0.05 ) : dark ? vec3( 0.5, 0.012, 0.006 ) : vec3( 0.0 );
    else if ( aSurf.x == ${LEFT_LAMP}.0 ) vGlow = left ? vec3( 2.4, 0.85, 0.03 ) : vec3( 0.0 );
    else if ( aSurf.x == ${RIGHT_LAMP}.0 ) vGlow = right ? vec3( 2.4, 0.85, 0.03 ) : vec3( 0.0 );
    else if ( aSurf.x == ${SIGN}.0 ) vGlow = dark ? vec3( 0.55, 0.4, 0.1 ) : vec3( 0.0 );
    else if ( aSurf.x == ${SALOON}.0 ) vGlow = dark ? vec3( 0.62, 0.5, 0.28 ) : vec3( 0.0 );
}
`;

/** The letters in the texture, nine to a row. */
const LETTERS = 'ABCDEFGHJKLMNOPRSTUWXYZIQV0123456789';
const LETTER = (c: string) => `${LETTERS.indexOf(c)}.0`;
function letterSheet() {
    const c = document.createElement('canvas');
    c.width = 9 * 48; c.height = 4 * 64;
    const g = c.getContext('2d');
    if (g) {
        g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold 60px "Arial Narrow", Arial, sans-serif';
        [...LETTERS].forEach((l, i) => g.fillText(l, (i % 9) * 48 + 24, Math.floor(i / 9) * 64 + 35, 42));
    }
    return new CanvasTexture(c);
}

// A number plate: the blue band with an S, three letters and three digits. The first letter is one
// that Swedish plates never have (I, Q or V), so it is nobody's.
const COLOUR_OF = /* glsl */ `
#include <color_fragment>
#ifdef WORLD_SHADING
wxSnow = vSnow;
#endif
if ( vSurf.x == ${PLATE}.0 ) {
    float ink = 0.0, t = ( vSheet.x - 0.14 ) / 0.82 * 6.6, i = floor( t < 3.0 ? t : t - 0.6 );
    bool gap = t > 3.0 && t < 3.6;
    float n = i < 0.5 ? 23.0 + pick( 0.0, 3.0 ) : i < 2.5 ? pick( i, 23.0 ) : 26.0 + pick( i, 10.0 );
    if ( t > 0.0 && t < 6.6 && ! gap ) ink = letter( n, vec2( fract( t < 3.0 ? t : t - 0.6 ), ( vSheet.y - 0.14 ) / 0.72 ) );
    vec2 e = abs( vSheet - 0.5 ) * vec2( 0.52, 0.11 );
    if ( e.x > 0.256 || e.y > 0.051 ) ink = 1.0;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.015 ), ink );
    if ( vSheet.x < 0.1 ) diffuseColor.rgb = mix( vec3( 0.01, 0.06, 0.4 ), vec3( 0.85 ), letter( ${LETTER('S')}, vec2( ( vSheet.x - 0.015 ) / 0.07, ( vSheet.y - 0.08 ) / 0.34 ) ) );
} else if ( vSurf.x == ${SIGN}.0 ) {
    float t = ( vSheet.x - 0.1 ) / 0.8 * 4.0, i = floor( t );
    if ( t > 0.0 && t < 4.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.015 ), letter( i < 0.5 ? ${LETTER('T')} : i < 1.5 ? ${LETTER('A')} : i < 2.5 ? ${LETTER('X')} : ${LETTER('I')}, vec2( fract( t ), ( vSheet.y - 0.15 ) / 0.7 ) ) );
}
`;

const GLOW = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += vGlow;
if ( vSurf.x == ${GLASS}.0 || vSurf.x == ${SALOON}.0 ) {   // the sky in the windows, as in the buildings' (town-kit building-material.ts)
    vec3 gv = normalize( vViewPosition );
    vec3 gr = inverseTransformDirection( reflect( -gv, normal ), viewMatrix );
    float gf = 0.04 + 0.96 * pow( 1.0 - saturate( dot( normal, gv ) ), 5.0 );
    vec3 gs = mix( uSkyGround, mix( uSkyHorizon, uSkyZenith, saturate( gr.y * 1.4 ) ), smoothstep( -0.08, 0.06, gr.y ) );
    totalEmissiveRadiance += gs * ( 0.1 + 0.65 * gf ) * 0.9 * uGlassLight;
}
`;

let letters: CanvasTexture | null = null;
export const vehicleMaterial = new MeshStandardMaterial({ vertexColors: true });
vehicleMaterial.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
        uSkyZenith: { value: new Color('#7fa6cc') }, uSkyHorizon: { value: new Color('#c4d8e8') }, uSkyGround: { value: new Color('#4a4f48') },
        uGlassLight: buildingUniforms.uGlassLight, tLetters: { value: letters ??= letterSheet() },
    });
    s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${VERT}`)
        .replace('#include <color_vertex>', `#include <color_vertex>\n${COLOUR}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( aPart.w > 0.5 ) objectNormal = vehicleTurn( objectNormal );')
        .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
if ( aPart.w > 0.5 ) transformed = vehicleTurn( transformed - aPart.xyz ) + aPart.xyz;
else transformed += vec3( -iBody.z * ( position.y - ${SPRUNG_AT.toFixed(2)} ), iBody.x + iBody.z * position.x - iBody.y * position.z, iBody.y * ( position.y - ${SPRUNG_AT.toFixed(2)} ) );`);
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG}`)
        .replace('#include <color_fragment>', COLOUR_OF)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.y;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
        .replace('#include <emissivemap_fragment>', GLOW);
};
vehicleMaterial.customProgramCacheKey = () => 'vehicle-2';
