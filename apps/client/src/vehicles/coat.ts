// The clear coat over a vehicle's paint and the sky in what is shiny on it: the same sums, colours and distance for the cars and buses (material.ts)
// and the trains (trains/cars/material.ts). Shader text, and what it reads.
import { Color } from 'three';
import { buildingUniforms } from '@elmhood/town-kit';

/** The sky's colours in something shiny, and how light it is. */
export const skyUniforms = () => ({ uSkyZenith: { value: new Color('#7fa6cc') }, uSkyHorizon: { value: new Color('#c4d8e8') }, uSkyGround: { value: new Color('#4a4f48') }, uGlassLight: buildingUniforms.uGlassLight });
export const SKY_UNIFORMS = /* glsl */ `uniform vec3 uSkyZenith, uSkyHorizon, uSkyGround;
uniform float uGlassLight;`;
export const SKY_TO = /* glsl */ `// The sky in something shiny, where it turns one's look to a height y (-1..1).
vec3 skyTo( float y ) { return mix( uSkyGround, mix( uSkyHorizon, uSkyZenith, saturate( y * 1.4 ) ), smoothstep( -0.08, 0.06, y ) ); }`;
/** ... seen along `v`, from the pixel to the eye. */
export const SKY_IN_IT = '#define skyIn( v ) skyTo( inverseTransformDirection( reflect( - v, normal ), viewMatrix ).y )';

/** Within this the paint has its coat (m). */
const COATED = 45;
/** ?coat=off: the paint plain, for comparing and pricing. */
export const COAT = typeof location !== 'undefined' && new URLSearchParams(location.search).get('coat') === 'off' ? '' : `#define COAT ${COATED}.0\n`;
/** How much of its coat paint has at this distance (0..1), as `coated`. */
export const HOW_COATED = 'float coated = 1.0 - smoothstep( 0.7 * COAT, COAT, vViewPosition.z );';
/** The coat over the paint: a picture of the sky, stronger the flatter one looks at it, and the paint darker under it. Reads `gf`, how flat, `gv`, the way to the eye, and `coated`; writes `coat`. */
export const COAT_ON = /* glsl */ `coat = ( 0.07 + 0.75 * gf * gf * gf ) * coated;
            diffuseColor.rgb *= 1.0 - 0.75 * coat;
            // (in the dark the plain night sky, faintly)
            totalEmissiveRadiance += uGlassLight > 0.05 ? skyIn( gv ) * coat * 0.85 * max( uGlassLight, 0.34 ) : uSkyZenith * coat * 0.29;`;
