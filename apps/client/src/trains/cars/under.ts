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
// Something small on a wall at q (m from its middle; a joint: across it): a lid with its two locks, the red box one opens a door with in need, a label, the joint of two
// sheets, a wagon's papers, the wheel of its brake; or a log's sawn end (q: from its middle, 1 at its bark).
vec3 fitted( vec3 c, vec2 q, float what ) {
    float px = max( fwidth( q.x ), 1e-4 );
    if ( what > 6.5 ) {
        float d = length( q ), wheel = min( abs( d - 0.135 ) - 0.014, min( d - 0.03, max( min( abs( q.x ), abs( q.y ) ) - 0.009, d - 0.135 ) ) );
        return mix( mix( c, c * 0.45, lit( length( q + vec2( 0.012, 0.02 ) ) - 0.15 ) * 0.6 ), vec3( 0.62, 0.4, 0.05 ), lit( wheel ) );
    }
    if ( what > 5.5 ) {
        c = mix( c, vec3( 0.1 ), lit( boxed( q, vec2( 0.13, 0.17 ), 0.01 ) ) );
        c = mix( c, vec3( 0.74, 0.72, 0.64 ), lit( boxed( q, vec2( 0.112, 0.15 ), 0.004 ) ) );
        float rows = abs( fract( q.y / 0.034 ) - 0.5 ) * 0.034 - 0.006, half1 = 0.03 + 0.055 * fract( sin( floor( q.y / 0.034 ) * 37.7 ) * 91.3 );
        return mix( c, vec3( 0.07 ), 0.75 * lit( max( rows, max( abs( q.x + 0.09 - half1 ) - half1, abs( q.y ) - 0.12 ) ) ) );
    }
    if ( what > 4.5 ) {
        float d = length( q ), far = smoothstep( 0.05, 0.16, fwidth( d ) ), w = d + 0.03 * sin( atan( q.y, q.x ) * 3.0 + vSpot.y * 40.0 );
        c *= mix( 0.82 + 0.3 * smoothstep( 0.2, 0.5, abs( fract( w * 5.0 ) - 0.5 ) ), 0.95, far ) * ( 1.0 - 0.25 * smoothstep( 0.35, 0.0, d ) );
        return mix( c, vec3( 0.07, 0.042, 0.028 ), lit( 0.84 - d ) );   // (its bark: round, whatever its corners)
    }
    if ( what > 3.5 ) return c * ( 1.0 - 0.55 * lit( abs( q.x ) - 0.004 ) * ( 1.0 - smoothstep( 0.006, 0.02, px ) ) );
    if ( what < 1.5 ) {
        float lid = boxed( q, vec2( 0.19, 0.1 ), 0.02 );
        c *= 1.0 + 0.05 * lit( lid );
        c = mix( c, c * 0.35, lit( abs( lid ) - 0.0035 ) );
        float lock = length( vec2( abs( q.x ) - 0.15, q.y ) );
        return mix( mix( c, c * 0.5, lit( lock - 0.014 ) ), c * 0.15, lit( max( abs( abs( q.x ) - 0.15 ) - 0.002, abs( q.y ) - 0.01 ) ) );
    }
    if ( what < 2.5 ) {
        c = mix( c, vec3( 0.75, 0.74, 0.7 ), lit( boxed( q, vec2( 0.06, 0.08 ), 0.012 ) ) );
        c = mix( c, vec3( 0.55, 0.03, 0.025 ), lit( boxed( q, vec2( 0.05, 0.07 ), 0.008 ) ) );
        return mix( c, vec3( 0.75, 0.74, 0.7 ), lit( min( boxed( q - vec2( 0.0, 0.03 ), vec2( 0.03, 0.007 ), 0.004 ), boxed( q + vec2( 0.0, 0.015 ), vec2( 0.007, 0.04 ), 0.004 ) ) ) );
    }
    c = mix( c, vec3( 0.78, 0.76, 0.7 ), lit( boxed( q, vec2( 0.05, 0.035 ), 0.004 ) ) );
    float rows = abs( fract( q.y / 0.016 ) - 0.5 ) * 0.016 - 0.0035;
    return mix( c, vec3( 0.06 ), 0.8 * lit( max( rows, max( abs( q.x + 0.008 ) - 0.032, abs( q.y ) - 0.024 ) ) ) );
}
// A round lamp at q (0 its middle, 1 its rim): the bowl, the bulb in it, the ring that holds its glass. on: how much of its light comes out there, by day less from the bowl.
vec3 headlamp( vec2 q, float day, out float on ) {
    float d = length( q ), a = atan( q.y, q.x );
    vec3 c = mix( vec3( 0.7, 0.72, 0.74 ), vec3( 0.2, 0.21, 0.23 ), smoothstep( 0.2, 0.7, d ) ) * ( 1.0 + 0.16 * sin( a * 14.0 ) * smoothstep( 0.25, 0.5, d ) );
    c += 0.3 * smoothstep( 0.35, 0.8, q.y ) * step( d, 0.86 );   // (the sky in its glass)
    float ring = lit( 0.87 - d );
    on = ( 1.0 - ring ) * mix( 1.0, 0.16 + 1.1 * ( 1.0 - smoothstep( 0.12, 0.6, d ) ), day );
    return mix( c, vec3( 0.05 ), ring );
}
// ... a red one, of small lights in rows behind its glass: how light it is there.
float tailLamp( vec2 q, out float on ) {
    float d = length( q ), px = fwidth( q.x ) * 3.0, dots = mix( 0.4 + 0.9 * ( 1.0 - smoothstep( 0.2, 0.42, length( fract( q * 3.0 ) - 0.5 ) ) ), 0.8, smoothstep( 0.3, 0.8, px ) ), ring = lit( 0.88 - d );
    on = ( 1.0 - ring ) * dots;
    return mix( 0.7 + dots, 0.15, ring );
}
// Bark: long rough streaks, no two logs alike.
vec3 bark( vec3 c, vec3 p ) {
    float far = smoothstep( 0.01, 0.035, fwidth( p.y ) ), a = p.y * 95.0 + p.z * 60.0 + 1.7 * sin( p.x * 3.1 + p.y * 11.0 ), n = sin( a ) * sin( p.x * 7.0 + p.y * 23.0 + 2.0 * sin( p.x * 2.3 ) );
    return c * ( 1.0 + ( 1.0 - far ) * ( 0.34 * n - 0.1 ) + 0.12 * sin( p.x * 0.9 + p.y * 17.0 ) );
}
// Canvas drawn over hoops: slack between them, in folds that run down.
vec3 canvas( vec3 c, vec3 p ) {
    float f = sin( p.x * 8.3 + 1.5 * sin( p.y * 1.7 + p.x ) ) * sin( p.x * 3.1 + p.y * 0.8 ), fine = sin( p.x * 31.0 + 3.0 * sin( p.y * 2.9 ) ) * ( 1.0 - smoothstep( 0.02, 0.08, fwidth( p.x ) ) );
    return c * ( 1.0 + 0.16 * f + 0.05 * fine );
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
