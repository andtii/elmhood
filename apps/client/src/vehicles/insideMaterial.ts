// What is inside a vehicle, lit by its own lamps as well as by the day: a bus's floor, seats and poles, and whoever sits in a bus or a train.
import { FrontSide, MeshStandardMaterial } from 'three';

/** What a triangle is, for the shader (`aKind`): plain, moquette, a ceiling lamp, a stop button, a screen, and somebody in a train, where it is as light as day in the evening. */
export const PLAIN = 0, MOQUETTE = 1, LAMP = 2, BUTTON = 3, SCREEN = 4, RIDER = 5;

/** How bright a vehicle's own lights are (set each frame by Buses.tsx): 1 at night, a little by day. */
export const cabinLight = { value: 0.2 };

export const insideMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: FrontSide });
insideMaterial.defines = { NO_WEATHER: '' };
insideMaterial.onBeforeCompile = (sh) => {
    sh.uniforms.uCabin = cabinLight;
    sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aKind;\nflat varying float vKind;\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;\nvLocal = position;');
    sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uCabin;\nflat varying float vKind;\nvarying vec3 vLocal;')
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
if ( vKind > 0.5 && vKind < 1.5 ) {   // the moquette: dark blue with green, turquoise and a few orange flecks
    vec2 q = vec2( vLocal.x * 30.0, ( vLocal.y + vLocal.z ) * 30.0 );
    vec2 c = floor( q ), f = fract( q ) - 0.5;
    float h = fract( sin( dot( c, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    float dash = step( abs( f.x + f.y * 0.6 ), 0.16 ) * step( abs( f.y ), 0.38 );
    vec3 fleck = h < 0.25 ? vec3( 0.16, 0.42, 0.12 ) : h < 0.42 ? vec3( 0.05, 0.36, 0.38 ) : h < 0.47 ? vec3( 0.55, 0.22, 0.04 ) : diffuseColor.rgb;
    diffuseColor.rgb = mix( diffuseColor.rgb, fleck, dash );
}`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
if ( vKind > 1.5 && vKind < 2.5 ) totalEmissiveRadiance += vec3( 1.0, 0.95, 0.85 ) * ( 0.3 + 1.6 * uCabin );
else if ( vKind > 2.5 && vKind < 3.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.25;
else if ( vKind > 4.5 ) totalEmissiveRadiance += diffuseColor.rgb * ( 0.12 + 0.5 * uCabin );
else if ( vKind > 3.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.8;
else totalEmissiveRadiance += diffuseColor.rgb * 0.22 * uCabin;   // the lamps' light on everything inside`);
};
insideMaterial.customProgramCacheKey = () => 'bus-inside-2';
