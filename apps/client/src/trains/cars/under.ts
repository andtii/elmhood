// What one sees of a train at the height of one's knees, drawn on the few surfaces there are (material.ts), near by only: the wheels' rims, hubs and
// bolts, round however many sides the wheel has, the turns of the springs, and the lids, handles and gratings of the boxes under the floor. Shader text: no triangle.

/** How near it is: all of this within 20 m, thinning out to 30, and nothing worked out beyond. */
export const NEARBY = 'float worn = 1.0 - smoothstep( 20.0, 30.0, vViewPosition.z );';

/** Reads `vData` (xy: a wheel's middle, whose height is its radius) and `vTurn` (how far it has turned), and `lit`. */
export const UNDER_IT = /* glsl */ `
vec3 wheel( vec3 c ) {
    vec2 q = vSpot.xy - vData.xy;
    float r = vData.y, d = length( q ) / r, px = fwidth( d );
    if ( abs( vSpot.z ) < 0.8 || d > 0.97 ) return c;   // (the axle, the tread)
    vec3 steel = vec3( 0.34, 0.33, 0.31 ), plate = vec3( 0.085, 0.075, 0.068 ), dark = vec3( 0.02 );
    // the plate, dished: darker in towards the hub's foot; the rim worn bright, a groove inside it
    c = plate * ( 0.65 + 0.6 * smoothstep( 0.3, 0.75, d ) );
    c = mix( c, steel, smoothstep( 0.83 - px, 0.83 + px, d ) );
    c = mix( c, dark, lit( abs( d - 0.82 ) - 0.014 ) );
    c = mix( c, steel * 0.6, lit( d - 0.36 ) );
    c = mix( c, dark, lit( abs( d - 0.36 ) - 0.012 ) );
    // eight bolts round the hub, which go round with it
    float a = atan( q.y, q.x ) + vTurn, s = 0.7853982;
    vec2 b = d * vec2( cos( mod( a, s ) - 0.5 * s ), sin( mod( a, s ) - 0.5 * s ) ) - vec2( 0.26, 0.0 );
    c = mix( c, dark, lit( length( b ) - 0.034 ) );
    return mix( c, steel * 0.35, lit( d - 0.14 ) );
}
// A spring's turns, aslant, each round: light above and dark below, and the gap between them.
float coils( vec3 p ) {
    float t = fract( ( p.y + 0.22 * p.x ) / 0.062 );
    return mix( 0.6, 0.12 + 1.15 * smoothstep( 0.28, 0.4, t ) * ( 0.45 + 0.55 * t ), 1.0 - smoothstep( 0.015, 0.035, fwidth( p.y ) ) );
}
vec3 underFloor( vec3 c, vec3 p ) {
    if ( p.y > 0.86 || p.y < 0.2 || max( c.r, c.b ) > 0.12 ) return c;
    // a lid to each 1.24 m: its joint, a handle, and on some a grating
    float u = p.x / 1.24, i = floor( u ), own = fract( sin( i * 12.9 + vData.z ) * 43758.5 );
    vec2 q = vec2( ( fract( u ) - 0.5 ) * 1.24, p.y - 0.62 );
    float lid = max( abs( q.x ) - 0.585, abs( q.y ) - 0.19 );
    c = mix( c, c * 0.25, lit( abs( lid ) - 0.007 ) );
    c *= 1.0 + 0.35 * lit( lid ) * ( own - 0.4 );
    if ( own > 0.6 ) c = mix( c, c * 0.3, lit( max( abs( q.x ) - 0.4, abs( q.y ) - 0.11 ) ) * smoothstep( 0.06, 0.0, fwidth( p.y ) * 0.5 ) * step( 0.5, fract( p.y / 0.045 ) ) );
    else c = mix( c, vec3( 0.3 ), max( lit( max( abs( abs( q.x ) - 0.4 ) - 0.05, abs( q.y - 0.12 ) - 0.012 ) ), 0.0 ) );
    return c;
}
`;
