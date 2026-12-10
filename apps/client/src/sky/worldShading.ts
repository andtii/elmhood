// What the sky does to every lit surface in the town, whatever material it has and whoever made
// it: the light of the street lamps. Patches three's own shader chunks once, at start, so a tile's
// or another lane's material needs no changes (and no real light sources: they would cost every
// pixel of the town, on every phone). It applies only where there is fog, that is, in the town:
// not in the wardrobe's little scene, nor in anything drawn with `fog: false`.
//
// `wxLampLight` (vec3, the lamps' light at this pixel) is there for materials that set their own
// light after lights_fragment_end (kuller/material.ts).
import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, RGBAFormat, ShaderChunk, ShaderLib, Vector4 } from 'three';

/** The lamp map (lamps.ts): texels on a side, and the metres it covers. */
export const LAMP_TEXELS = 256, LAMP_SPAN = 320;

/** r: light on the ground; g, b, a: lamp height, and metres east and south to it, times r. */
export const lampTexture = new DataTexture(new Uint16Array(LAMP_TEXELS * LAMP_TEXELS * 4), LAMP_TEXELS, LAMP_TEXELS, RGBAFormat, HalfFloatType);
lampTexture.minFilter = lampTexture.magFilter = LinearFilter;
lampTexture.wrapS = lampTexture.wrapT = ClampToEdgeWrapping;
lampTexture.needsUpdate = true;
/** x, z of the map's north-west corner; 1 / span; how bright the lamps are (0 by day). */
export const lampMap = new Vector4(0, 0, 1 / LAMP_SPAN, 0);
/** Lamp heights are kept relative to this (half floats). */
export const LAMP_Y0 = 100;

// every material gets a copy of its shader's uniforms: these copies are the one shared object
lampTexture.clone = () => lampTexture;
lampMap.clone = () => lampMap;

const uniforms = { tLamps: { value: lampTexture }, uLampMap: { value: lampMap } };
for (const lib of ['standard', 'physical', 'lambert', 'toon', 'phong'] as const) Object.assign(ShaderLib[lib].uniforms, uniforms);

ShaderChunk.fog_pars_fragment += /* glsl */`
#if defined( USE_FOG ) && ( defined( STANDARD ) || defined( LAMBERT ) || defined( TOON ) || defined( PHONG ) )
    #define WORLD_SHADING
    uniform sampler2D tLamps;
    uniform vec4 uLampMap;
    vec3 wxLampLight = vec3( 0.0 );
#endif
`;

ShaderChunk.lights_fragment_end += /* glsl */`
#ifdef WORLD_SHADING
if ( uLampMap.w > 0.001 ) {
    vec3 wp = cameraPosition - vViewPosition * mat3( viewMatrix );
    vec2 luv = ( wp.xz - uLampMap.xy ) * uLampMap.z;
    vec4 lm = texture2D( tLamps, luv );
    if ( lm.r > 0.003 ) {
        // towards the lamp that lights this spot most
        vec3 to = vec3( lm.b / lm.r, lm.g / lm.r + ${LAMP_Y0}.0 - wp.y, lm.a / lm.r );
        vec3 wn = inverseTransformDirection( normal, viewMatrix );
        float facing = 0.25 + 0.75 * max( dot( wn, normalize( to ) ), 0.0 );
        vec2 e = abs( luv - 0.5 );
        float k = lm.r * facing * smoothstep( -0.4, 0.6, to.y ) * smoothstep( 0.5, 0.42, max( e.x, e.y ) );
        wxLampLight = vec3( 2.6, 1.8, 0.95 ) * k * uLampMap.w;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * wxLampLight;
    }
}
#endif
`;
