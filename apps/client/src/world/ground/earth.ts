// What drawn earth has in common, wherever it lies (the trails: mtb/dirt.ts, the monster truck track: monster/ground.ts):
// steady noise, a stone in some of its cells, and a relief made from how its height changes over the screen.

/** ledHash, ledNoise and ledStone, for a fragment shader's `common`. */
export const EARTH_NOISE = /* glsl */ `
float ledHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float ledNoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( ledHash( i ), ledHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( ledHash( i + vec2( 0.0, 1.0 ) ), ledHash( i + 1.0 ), f.x ), f.y );
}
// a stone in some of the cells of p: how high it stands there (0: none), its own shade in s
float ledStone( vec2 p, float some, out float s ) {
    vec2 i = floor( p ), f = fract( p ) - 0.5;
    s = ledHash( i + 7.7 );
    float r = 0.14 + 0.24 * ledHash( i + 3.1 );
    vec2 o = ( vec2( ledHash( i + 1.3 ), ledHash( i + 5.9 ) ) - 0.5 ) * ( 0.9 - 2.0 * r );
    float d = length( ( f - o ) * vec2( 1.0, 0.75 + 0.5 * s ) ) / r;
    return s < some ? sqrt( max( 0.0, 1.0 - d * d ) ) : 0.0;
}
`;

/** For `normal_fragment_maps`: the surface leans as the float `high` (m, worked out in color_fragment) changes; `strong` 0..1. */
export const relief = (high: string, strong: string) => /* glsl */ `
    // its relief, from how its height changes over the screen
    vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
    vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx );
    float det = dot( sx, r1 );
    vec3 grad = sign( det ) * ( dFdx( ${high} ) * r1 + dFdy( ${high} ) * r2 );
    normal = normalize( mix( normal, normalize( abs( det ) * normal - grad ), ${strong} ) );`;
