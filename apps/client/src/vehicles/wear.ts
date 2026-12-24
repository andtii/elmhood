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

/** How far round a wiper swings (radians), from lying along the windscreen's foot (material.ts turns them by it too). */
export const SWING = 1.75;
export const WIPED = /* glsl */ `
// Whether the wipers sweep here: p on a windscreen whose upright share is steep, the wipers' own ends at the height foot and at x0 and x1, each arm long and lying towards +x.
float wipedAt( vec3 p, float steep, float foot, vec2 xs, float arm ) {
    float up = ( p.y - foot ) / max( steep, 0.2 ), all = 0.0;
    for ( int i = 0; i < 2; i++ ) {
        vec2 q = vec2( p.x - ( i == 0 ? xs.x : xs.y ), up );
        float far = length( q ), round = atan( q.y, q.x );
        all = max( all, smoothstep( arm, arm - 0.02, far ) * smoothstep( 0.12 * arm, 0.12 * arm + 0.02, far ) * smoothstep( - 0.03, 0.03, round ) * smoothstep( ${SWING + 0.03}, ${SWING - 0.03}, round ) );
    }
    return all;
}
`;

/** The snow that is left on the roof of one in three that are driven on a snowy day, on its own places (0..1); `up`: how much the face looks up. Needs `vSpot`, and stands where DIRT does. */
export const LEFT_ON_ROOF = /* glsl */ `
float leftOnRoof( float up ) {
    #ifdef WORLD_SHADING
    float own = fract( vSeed * 23.71 );
    if ( own < 0.66 || uGround.x < 0.3 || vSpot.y < 1.25 || up < 0.8 ) return 0.0;
    float n = 0.5 + 0.3 * sin( vSpot.x * 3.7 + own * 50.0 + 1.3 * sin( vSpot.z * 2.3 ) ) + 0.2 * sin( vSpot.z * 5.1 + 2.0 * sin( vSpot.x * 4.3 ) );
    return smoothstep( 0.25, 0.5, n + 0.9 * ( own - 0.7 ) ) * smoothstep( 0.86, 0.96, up );
    #else
    return 0.0;
    #endif
}
`;

/** The snow on one that has stood in it, near by. `slid`: how much of it is left on a windscreen or a rear window at `p`: it has slid down from the top of most, each its own way, and
 *  left a ragged edge. `lumps`: how its surface leans, sideways and up as one looks at it. Need `vSeed`, and stand where DIRT does. */
export const SNOW_ON = /* glsl */ `
float slid( vec3 p, float top ) {
    float own = fract( vSeed * 43.71 );
    float ragged = sin( p.x * 6.3 + own * 40.0 ) + 0.5 * sin( p.x * 17.0 + own * 90.0 ) + 0.25 * sin( p.x * 41.0 );
    float to = top - 0.32 * max( own - 0.3, 0.0 ) + 0.035 * ragged * step( 0.3, own );
    return 1.0 - smoothstep( to, to + 0.012, p.y );
}
vec2 lumps( vec3 p ) {
    return vec2( sin( p.x * 9.0 + 2.0 * sin( p.z * 5.0 + vSeed * 40.0 ) ), sin( p.z * 8.0 + 2.0 * sin( p.x * 6.0 + vSeed * 70.0 ) ) );
}
`;

/** Declares `bead` (how much of a drop is here, 0..1) and tilts `normal` as it: for a fragment main where `normal` is ready, at the place `p` (m) on the vehicle; `wiped`: how clean the wipers have it there, reads `dn`, which way the face looks (not of length 1).
 *  Where it stands in a branch only some pixels take, a derivative mustn't be asked for: then `dn` is the shader's own. `to`: seen no farther off (m). */
export const DROPS = (p: string, wiped = '0.0', { to = DROPS_TO, dn }: { to?: number; dn?: string } = {}) => /* glsl */ `
float bead = 0.0;
#ifdef WORLD_SHADING
if ( uRain.y > 0.02 ) {
    ${dn ? `vec3 dn = ${dn};` : `vec3 dp = cross( dFdx( ${p} ), dFdy( ${p} ) ), dn = abs( dp );`}
    float beads = smoothstep( ${to}.0, ${to / 3}, length( vViewPosition ) ) * ( 1.0 - wxLies );
    if ( beads > 0.0 ) beads *= 1.0 - ${wiped};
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
