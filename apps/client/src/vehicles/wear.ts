// What a vehicle has on it: road dirt, each its own amount, grey with salt in the winter; drops of rain on paint and glass near by; and
// the snow that lies on it, which hides the shine and what is behind the glass. Shader text for material.ts and the buses' own glass
// (buses/interior.ts): no texture, no triangle, and hardly anything where it is dry and clean.

/** Drops are drawn within this distance (m). */
const DROPS_TO = 11;

/** Needs `vSeed`, and the world's weather (sky/worldShading.ts), so it must stand after three's fog_pars_fragment: before it there is none, and it is always dry. */
export const DIRT = /* glsl */ `
// How dirty it is here (0..1): most vehicles a little, a few a lot, more of it on wet and salted roads; it lies low, in tongues thrown up by the wheels.
float dirtAt( vec3 p ) {
    float own = fract( vSeed * 57.31 );
    #ifdef WORLD_SHADING
    own = own * own * 0.55 + 0.3 * max( max( uGround.x, uGround.z ), 0.6 * uGround.y );
    #endif
    float reach = 0.3 + 0.55 * own + 0.1 * sin( p.z * 3.1 + vSeed * 40.0 ) * sin( p.z * 7.7 + p.y * 2.0 );
    return min( own * 1.1, 0.85 ) * ( 1.0 - smoothstep( 0.35 * reach, reach, p.y ) ) + 0.1 * own;
}
vec3 dirtColour() {
    #ifdef WORLD_SHADING
    return mix( vec3( 0.2, 0.175, 0.145 ), vec3( 0.42, 0.42, 0.41 ), max( uGround.x, uGround.z ) );
    #else
    return vec3( 0.2, 0.175, 0.145 );
    #endif
}
`;

/** Declares `bead` (how much of a drop is here, 0..1) and tilts `normal` as it: for a fragment main where `normal` is ready, at the place `p` (m) on the vehicle. */
export const DROPS = (p: string) => /* glsl */ `
float bead = 0.0;
#ifdef WORLD_SHADING
if ( uRain.y > 0.02 ) {
    vec3 dp = cross( dFdx( ${p} ), dFdy( ${p} ) ), dn = abs( dp );
    float beads = smoothstep( ${DROPS_TO}.0, ${DROPS_TO / 3}, length( vViewPosition ) ) * ( 1.0 - wxLies );
    if ( beads > 0.0 ) {
        // on the face's own plane: seen from the side, from in front or from above; turned, so that they stand in no rows
        vec2 q = ( dn.x > dn.y && dn.x > dn.z ? ${p}.zy : dn.z > dn.y ? ${p}.xy : ${p}.xz ) * mat2( 27.0, 19.0, -19.0, 27.0 ), cell = floor( q );
        vec3 h = fract( sin( vec3( dot( cell, vec2( 127.1, 311.7 ) ), dot( cell, vec2( 269.5, 183.3 ) ), dot( cell, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
        vec2 off = fract( q ) - 0.3 - 0.4 * h.xy;
        float r = 0.1 + 0.2 * h.z * h.z, far = length( off );
        bead = step( h.x, 0.35 + 0.6 * uRain.y ) * smoothstep( r, r * 0.75, far ) * beads;
        // (round, as one looks at it: the light from above in its upper edge)
        normal = normalize( normal + vec3( off / r, 0.0 ) * 0.75 * bead );
    }
}
#endif
`;
