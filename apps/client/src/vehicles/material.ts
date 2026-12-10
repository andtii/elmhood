// The one material every car and bus has, moving or parked. It colours a vehicle's paint, turns and
// steers its wheels, sways its body on its springs and lights its lamps, all from what each vehicle
// says of itself (fleet.ts): no draw call, matrix or light of their own for any of it.
import { Color, MeshStandardMaterial } from 'three';
import { buildingUniforms } from '@elmhood/town-kit';
import { GLASS, HEAD, LEFT_LAMP, PAINT, RIGHT_LAMP, SALOON, TAIL } from './builder.ts';

/** Lamps that are on (the sum). */
export const NIGHT = 1, BRAKING = 2, TO_LEFT = 4, TO_RIGHT = 8;
/** The body turns on its springs about a point this high (m). */
export const SPRUNG_AT = 0.5;

const VERT = /* glsl */ `
attribute vec4 aSurf;   // what it is, roughness, metalness (255ths)
attribute vec4 aPart;   // a wheel's middle and how it moves (0: part of the body)
attribute vec4 iCar;    // wheels' turn and steering, lamps on, snow
attribute vec4 iBody;   // body: up, pitch, roll
attribute vec3 iPaint;
flat varying vec4 vSurf;
flat varying vec3 vGlow;
flat varying float vSnow;
vec3 vehicleTurn( vec3 p ) {
    if ( aPart.w < 2.5 ) { float s = -sin( iCar.x ), c = cos( iCar.x ); p = vec3( p.x, p.y * c - p.z * s, p.y * s + p.z * c ); }
    if ( aPart.w > 1.5 && aPart.w < 3.5 ) { float s = sin( iCar.y ), c = cos( iCar.y ); p = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ); }
    return p;
}
`;
const FRAG = /* glsl */ `
flat varying vec4 vSurf;
flat varying vec3 vGlow;
flat varying float vSnow;
uniform vec3 uSkyZenith, uSkyHorizon, uSkyGround;
uniform float uGlassLight;
`;

const COLOUR = /* glsl */ `
vSurf = vec4( aSurf.x, aSurf.yzw / 255.0 );
vSnow = aPart.w > 0.5 ? 0.0 : iCar.w;
vGlow = vec3( 0.0 );
if ( aSurf.x == ${PAINT}.0 ) vColor.rgb *= iPaint;
else if ( aSurf.x > ${GLASS}.5 ) {
    bool dark = mod( iCar.z, 2.0 ) > 0.5, brake = mod( iCar.z, 4.0 ) > 1.5, left = mod( iCar.z, 8.0 ) > 3.5, right = iCar.z > 7.5;
    if ( aSurf.x == ${HEAD}.0 ) vGlow = dark ? vec3( 1.9, 1.75, 1.3 ) : vec3( 0.0 );
    else if ( aSurf.x == ${TAIL}.0 ) vGlow = brake ? vec3( 2.4, 0.12, 0.05 ) : dark ? vec3( 0.5, 0.012, 0.006 ) : vec3( 0.0 );
    else if ( aSurf.x == ${LEFT_LAMP}.0 ) vGlow = left ? vec3( 2.4, 0.85, 0.03 ) : vec3( 0.0 );
    else if ( aSurf.x == ${RIGHT_LAMP}.0 ) vGlow = right ? vec3( 2.4, 0.85, 0.03 ) : vec3( 0.0 );
    else if ( aSurf.x == ${SALOON}.0 ) vGlow = dark ? vec3( 0.62, 0.5, 0.28 ) : vec3( 0.0 );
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

export const vehicleMaterial = new MeshStandardMaterial({ vertexColors: true });
vehicleMaterial.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
        uSkyZenith: { value: new Color('#7fa6cc') }, uSkyHorizon: { value: new Color('#c4d8e8') }, uSkyGround: { value: new Color('#4a4f48') },
        uGlassLight: buildingUniforms.uGlassLight,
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
        .replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef WORLD_SHADING\nwxSnow = vSnow;\n#endif')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.y;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
        .replace('#include <emissivemap_fragment>', GLOW);
};
vehicleMaterial.customProgramCacheKey = () => 'vehicle-1';
