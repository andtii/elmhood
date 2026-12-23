// The material of the tall grass on the fields (meadow.ts): solid blades, a triangle each, lit at their corners.
//
// It costs next to nothing a pixel, for the grass fills the picture of whoever stands in it: no picture to look up, nothing thrown away
// (`discard`), and the sun, its shadow, the sky's light, wet and frost are worked out at a blade's corners and drawn between them. So a
// graphics card shades each pixel once, and the ground behind a blade not at all. Only the lamps and the flashlight, at night, are each
// pixel's own. The light is that of the crowns (materials.ts), so grass and trees go together.
import { DoubleSide, MeshLambertMaterial, Vector3 } from 'three';
import { ground } from '../../sky/worldShading.ts';
import { AMBIENT_SKY, plantLight, windSway } from '../../sky/materials.ts';
import { seeThrough } from '../seeThrough.ts';

/** (more than the crowns have: blades are thin and light comes through them, and under a grey sky they went black) */
const AMBIENT = 0.8;

/** Grass that stands from `from` (0: from right here) to `to` m off, growing out of the ground within `soft` m of either. A corner's uv is the way out to its
 *  blade's edge: a blade is about as wide in the picture wherever it stands, a centimetre at one's feet. (All of them share one shader.) */
export function grassMaterial(from: number, to: number, soft: number) {
    const m = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true });
    m.onBeforeCompile = (s) => {
        s.uniforms.uAmbient = { value: AMBIENT_SKY.clone().multiplyScalar(AMBIENT) };
        s.uniforms.uPlantLight = plantLight;
        s.uniforms.uSway = windSway;
        s.uniforms.uStands = { value: new Vector3(from, to, soft) };
        s.uniforms.uGround = { value: ground };
        seeThrough(s, 'sink');
        s.vertexShader = s.vertexShader
            .replace('#include <shadowmap_pars_vertex>', `#include <lights_pars_begin>
                #include <shadowmap_pars_vertex>
                #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
                    uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
                #endif
                uniform vec3 uAmbient, uPlantLight, uGround;
                uniform vec2 uSway;
                uniform vec3 uStands;
                varying vec3 vLit;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                #ifdef USE_INSTANCING
                    vec3 foot = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
                    float off = length( foot - cameraPosition ), grown = 1.0 - smoothstep( uStands.y - uStands.z, uStands.y, off );
                    if ( uStands.x > 0.0 ) grown *= smoothstep( uStands.x, uStands.x + uStands.z, off );
                    transformed.xz += uv * clamp( 0.003 * off, 0.006, 0.05 );
                    // it lies down where it would hide the player, and right before the camera; its tips stir in the wind
                    transformed.y *= grown * ( 1.0 - seeSunk( foot ) );
                    transformed.xz += uSway.y * 0.12 * position.y * sin( uSway.x * vec2( 3.1, 2.7 ) + position.zx * 2.3 + instanceMatrix[ 3 ].xz * 0.4 );
                    if ( grown <= 0.0 ) transformed = vec3( 0.0 );
                #endif`)
            .replace('#include <fog_vertex>', `#include <fog_vertex>
                {
                    vec3 n = normalize( transformedNormal );
                    float up = inverseTransformDirection( n, viewMatrix ).y;
                    vLit = ambientLightColor * RECIPROCAL_PI + uAmbient * uPlantLight * ( 0.55 + 0.45 * up );
                    #if NUM_HEMI_LIGHTS > 0
                        vLit += getHemisphereLightIrradiance( hemisphereLights[ 0 ], n ) * RECIPROCAL_PI;
                    #endif
                    #if NUM_DIR_LIGHTS > 0
                        vec3 sun = directionalLights[ 0 ].color;
                        float back = max( dot( normalize( mvPosition.xyz ), directionalLights[ 0 ].direction ), 0.0 );
                        vLit += sun * back * back * back * 0.3;
                        float shade = 1.0;
                        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
                            // (the map's own four looks, softly between them, are enough for a corner)
                            // (never textureLod: Direct3D has none for a shadow map in a vertex shader, and Windows lost the whole picture)
                            vec3 at = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
                            #ifdef USE_REVERSED_DEPTH_BUFFER
                                at.z -= directionalLightShadows[ 0 ].shadowBias;
                            #else
                                at.z += directionalLightShadows[ 0 ].shadowBias;
                            #endif
                            if ( receiveShadow && all( greaterThanEqual( at.xy, vec2( 0.0 ) ) ) && all( lessThanEqual( at, vec3( 1.0 ) ) ) )
                                shade = mix( 1.0, texture( directionalShadowMap[ 0 ], at ), directionalLightShadows[ 0 ].shadowIntensity );
                        #endif
                        vLit += sun * max( dot( n, directionalLights[ 0 ].direction ), 0.0 ) * shade * RECIPROCAL_PI;
                    #endif
                    // wet, and white with frost, as the ground is under it (sky/worldShading.ts)
                    vLit *= 1.0 - uGround.y * ( 0.12 + 0.2 * up );
                    vColor.rgb = mix( vColor.rgb, vec3( 0.97, 0.9, 0.68 ), 0.29 * uGround.z * smoothstep( 0.3, 0.8, up ) );
                }`);
        s.fragmentShader = `#define LAMBERT
            varying vec3 vViewPosition, vLit;
            #include <common>
            #include <dithering_pars_fragment>
            #include <color_pars_fragment>
            #include <fog_pars_fragment>
            void main() {
                vec4 diffuseColor = vec4( vColor.rgb, 1.0 );
                vec3 normal = viewMatrix[ 1 ].xyz;   // (for the lamps: up)
                ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
                #include <lights_fragment_end>
                vec3 outgoingLight = diffuseColor.rgb * vLit + reflectedLight.indirectDiffuse;
                #include <opaque_fragment>
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                #include <fog_fragment>
                #include <dithering_fragment>
            }`;
    };
    m.customProgramCacheKey = () => 'grass1';
    return m;
}
