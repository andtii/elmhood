// The one material every car and bus has, moving or parked. It colours a vehicle's paint, turns and
// steers its wheels, sways its body on its springs and lights its lamps, all from what each vehicle
// says of itself (fleet.ts): no draw call, matrix or light of their own for any of it.
import { CanvasTexture, MeshStandardMaterial, ShaderChunk, Vector2, type Texture } from 'three';
import { COAT, COAT_ON, HOW_COATED, SKY_IN_IT, SKY_TO, SKY_UNIFORMS, skyUniforms } from './coat.ts';
import { DIRT, DROPS, LEFT_ON_ROOF, SNOW_ON, SWING, WIPED } from './wear.ts';
import { GLASS, HEAD, LEFT_LAMP, INSIDE, MIRRORS, PAINT, PICTURED, PLATE, RIGHT_LAMP, SALOON, SIGN, TAIL } from './builder.ts';

/** Lamps that are on (the sum). */
export const NIGHT = 1, BRAKING = 2, TO_LEFT = 4, TO_RIGHT = 8, DRIVING = 16;
/** Not a lamp: a bus with a real inside drawn (buses/interior.ts): its painted-in saloon, entrance walls, windscreen and doors' panes are left out. */
export const HOLLOW = 32;
/** Somebody in a car's back seat; a taxi's sign on the roof is out then. */
export const FARE = 64;
/** Somebody beside a car's driver. */
export const BESIDE = 128;
/** Somebody behind a car's driver, on the left. */
export const BEHIND = 256;
/** The body turns on its springs about a point this high (m). */
export const SPRUNG_AT = 0.5;

const VERT = /* glsl */ `
attribute vec4 aSurf;   // what it is, roughness, metalness (255ths)
attribute vec4 aPart;   // a wheel's middle and how it moves (0: part of the body)
attribute vec4 iCar;    // wheels' turn and steering, lamps on, snow
attribute vec4 iBody;   // body: up, pitch, roll; a number of its own (0..1)
attribute vec4 iPaint;   // and how far its doors are open
flat varying vec4 vSurf;
flat varying vec3 vGlow;
flat varying float vSnow, vSeed, vHollow, vFoot, vTurn, vBlink;
varying vec2 vSheet;
flat varying vec3 vPane;
varying vec3 vSpot, vRay;
uniform vec2 uWipe;
vec3 vehicleTurn( vec3 p ) {
    if ( aPart.w < 2.5 ) { float s = -sin( iCar.x ), c = cos( iCar.x ); p = vec3( p.x, p.y * c - p.z * s, p.y * s + p.z * c ); }
    if ( aPart.w > 1.5 && aPart.w < 3.5 ) { float s = sin( iCar.y ), c = cos( iCar.y ); p = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ); }
    return p;
}
`;
const FRAG = /* glsl */ `
flat varying vec4 vSurf;
flat varying vec3 vGlow;
flat varying float vSnow, vSeed, vHollow, vFoot, vTurn, vBlink;
varying vec2 vSheet;
flat varying vec3 vPane;
varying vec3 vSpot, vRay;
uniform sampler2D tLetters;
#ifdef PICTURED
uniform sampler2D tPicture;
#endif
${SKY_UNIFORMS}
float letter( float n, vec2 q ) {   // the n-th letter (LETTERS) at q, 0..1 up and across
    if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 ) return 0.0;
    return textureLod( tLetters, vec2( mod( n, 9.0 ) + q.x, 3.0 - floor( n / 9.0 ) + q.y ) / vec2( 9.0, 4.0 ), 0.0 ).r;
}
// What is seen through a bus's pane at p (in metres of its own) along d: the row of seats by it with
// who sits there, the row on the other side, and out through the windows over there.
float rows( vec3 p, float side, out vec3 col ) {
    float cell = floor( p.z / 0.82 ), z = p.z - ( cell + 0.5 ) * 0.82, h = fract( sin( cell * 12.9898 + side * 78.233 + vSeed * 311.7 ) * 43758.5453 );
    col = vec3( 0.045, 0.1, 0.085 );
    float inside = step( abs( z ), 0.2 ) * step( p.y, vPane.z - 0.04 * smoothstep( 0.1, 0.2, abs( z ) ) );
    if ( h < 0.38 ) {
        vec2 q = vec2( z + 0.16, p.y - vPane.z - 0.13 );
        float k = fract( h * 71.0 );
        if ( length( q * vec2( 1.0, 0.82 ) ) < 0.115 ) { col = q.y > 0.045 - abs( q.x ) * 0.25 ? mix( vec3( 0.05, 0.03, 0.02 ), vec3( 0.4, 0.25, 0.1 ), k * k ) : vec3( 0.5, 0.3, 0.2 ); return 1.0; }
        if ( length( vec2( q.x, ( q.y + 0.42 ) * 0.62 ) ) < 0.19 ) { col = 0.35 * vec3( k, fract( k * 7.3 ), fract( k * 13.7 ) ) + 0.04; return 1.0; }
    }
    return inside;
}
vec3 saloon( vec3 p, vec3 d, vec3 sky ) {
    float side = sign( p.x ), ax = max( -d.x * side, 0.02 );
    vec3 col, q = p + d * ( 0.42 / ax );
    if ( rows( q, side, col ) > 0.5 && q.y > 0.4 ) return col;
    q = p + d * ( 2.0 / ax );
    if ( q.y > vPane.y + 0.2 ) return vec3( 0.16 );   // the ceiling
    if ( rows( q, -side, col ) > 0.5 ) return col * 0.7;
    q = p + d * ( 2.5 / ax );
    if ( q.y > vPane.x && q.y < vPane.y ) return sky * 0.28;
    return vec3( 0.03 );
}
// Is a lump at c, r wide either way, before anything else on the way from p along d?
bool lump( vec3 p, vec3 d, vec3 c, vec3 r, inout float near ) {
    vec3 o = ( p - c ) / r, v = d / r;
    float a = dot( v, v ), b = dot( o, v ), e = b * b - a * ( dot( o, o ) - 1.0 );
    if ( e < 0.0 ) return false;
    float t = ( -b - sqrt( e ) ) / a;
    if ( t < 0.0 || t > near ) return false;
    near = t;
    return true;
}
// Is a cushion at c, r wide either way and rounded at its corners, before anything else on the way from p along d? With apart there are two of
// it, so far to each side of c. How light it is there: its top most, its sides least.
float cushion( vec3 p, vec3 d, vec3 c, vec3 r, float apart, float corner, inout float near ) {
    vec3 o = p - c, w = ( r + vec3( apart, 0.0, 0.0 ) ) * sign( d ), a = ( -w - o ) / d, b = ( w - o ) / d;
    float t = max( max( a.x, a.y ), a.z ), gap = apart - r.x;
    // (in between the two: on to the inner side of the one it is on its way to)
    if ( abs( o.x + d.x * t ) < gap ) a.x = t = ( sign( d.x ) * gap - o.x ) / d.x;
    if ( t < 0.0 || t > near || t > min( min( b.x, b.y ), b.z ) ) return 0.0;
    vec2 q = abs( o.xy + d.xy * t );
    q = max( vec2( abs( q.x - apart ), q.y ) - r.xy + corner, 0.0 );
    if ( dot( q, q ) > corner * corner * 1.02 ) return 0.0;
    near = t;
    return t == a.y ? 1.35 : t == a.z ? 1.0 : 0.6;
}
vec3 clothesOf( float n ) { return 0.42 * vec3( fract( n * 37.7 ), fract( n * 91.3 ), fract( n * 13.1 ) ) + 0.04; }
vec3 skinOf( float n ) { n = fract( n * 61.7 ); return mix( vec3( 0.56, 0.35, 0.24 ), vec3( 0.2, 0.11, 0.07 ), n * n * n ); }
// Somebody who sits there, their head at c: whose clothes, hair and skin go by n; turned so far to the left (radians).
vec3 somebody( vec3 p, vec3 d, vec3 c, float n, float turn, inout float near, vec3 col ) {
    if ( lump( p, d, c + vec3( 0.0, -0.4, 0.0 ), vec3( 0.22, 0.28, 0.15 ), near ) ) col = clothesOf( n );
    if ( lump( p, d, c + vec3( 0.0, 0.0, -0.02 ), vec3( 0.095, 0.13, 0.105 ), near ) ) {
        vec3 q = p + d * near - c;
        vec2 to = vec2( sin( turn ), cos( turn ) );
        q.xz = vec2( q.x * to.y - q.z * to.x, q.x * to.x + q.z * to.y );
        float k = fract( n * 37.7 );
        col = q.y > 0.05 || q.z > 0.02 ? mix( vec3( 0.04, 0.025, 0.015 ), vec3( 0.36, 0.23, 0.1 ), k * k ) : skinOf( n );
        // (the townsfolk's eyes: dark, upright and far apart)
        vec2 eye = vec2( abs( q.x ) - 0.04, q.y - 0.005 ) * vec2( 1.5, 1.0 );
        if ( q.z < -0.05 && dot( eye, eye ) < 0.00036 ) col = vec3( 0.01 );
    }
    return col;
}
// Through a car's window at p: the seats, the dashboard and the wheel, the driver if it is driven, and out on the other side.
vec3 cabin( vec3 p, vec3 d, vec3 sky, float driven ) {
    float near = 9.0, z = vPane.x, y = vPane.y, x = vPane.z, lies = y - 0.4, k;
    vec3 col = p.y + d.y * 1.5 > y - 0.34 ? sky * 0.2 : vec3( 0.02 ), cloth = vec3( 0.036, 0.038, 0.041 );
    // (the backs lean: the way there leans instead)
    vec3 lp = vec3( p.xy, p.z - 0.2 * ( p.y - lies ) ), ld = vec3( d.xy, d.z - 0.2 * d.y );
    float mid = x > 0.5 ? -x : 0.0, apart = x > 0.5 ? 0.0 : x;   // (a bus: only the driver's)
    if ( ( k = cushion( lp, ld, vec3( mid, lies, z + 0.15 ), vec3( 0.23, 0.29, 0.055 ), apart, 0.09, near ) ) > 0.0 ) col = cloth * k;
    if ( ( k = cushion( lp, ld, vec3( mid, y - 0.02, z + 0.14 ), vec3( 0.125, 0.07, 0.04 ), apart, 0.035, near ) ) > 0.0 ) col = cloth * k;
    if ( x < 0.5 ) {
        if ( ( k = cushion( lp, ld, vec3( 0.0, lies - 0.02, z + 1.0 ), vec3( 0.62, 0.29, 0.06 ), 0.0, 0.08, near ) ) > 0.0 ) col = cloth * k;
        if ( ( k = cushion( lp, ld, vec3( 0.0, y - 0.07, z + 1.0 ), vec3( 0.12, 0.06, 0.04 ), x, 0.03, near ) ) > 0.0 ) col = cloth * k;
        if ( ( k = cushion( p, d, vec3( 0.0, y - 0.48, z - 0.82 ), vec3( 0.68, 0.1, 0.2 ), 0.0, 0.04, near ) ) > 0.0 ) col = vec3( 0.022 ) * k;
    }
    // the wheel: a ring that leans, its hub and spokes
    k = dot( vec3( -x, y - 0.36, z - 0.5 ) - p, vec3( 0.0, 0.4, 1.0 ) ) / ( d.z + 0.4 * d.y );
    if ( k > 0.0 && k < near ) {
        vec2 q = vec2( p.x + d.x * k + x, ( p.y + d.y * k - y + 0.36 ) * 1.08 );
        float r = dot( q, q );
        vec2 to = vec2( sin( vTurn * 3.0 ), cos( vTurn * 3.0 ) );
        q.y = q.y * to.y - q.x * to.x;
        if ( r < 0.036 && ( r > 0.025 || r < 0.003 || abs( q.y ) < 0.016 ) ) { near = k; col = vec3( 0.012 ); }
    }
    if ( mod( driven, 4.0 ) > 0.5 ) {
        vec3 sleeve = 0.8 * clothesOf( vSeed );
        col = somebody( p, d, vec3( -x, y, z ), vSeed, vTurn * 1.3, near, col );
        // the arms, out to the wheel
        for ( float s = -1.0; s < 1.5; s += 2.0 )
            if ( lump( p, d, vec3( s * 0.185 - x, y - 0.335 + s * 0.13 * vTurn, z - 0.245 ), vec3( 0.05, 0.055, 0.24 ), near ) ) col = p.z + d.z * near < z - 0.4 ? skinOf( vSeed ) : sleeve;
    }
    if ( mod( driven, 4.0 ) > 1.5 ) col = somebody( p, d, vec3( x, y - 0.02, z + 0.78 ), vSeed + 0.37, 0.0, near, col );   // whoever it drives, behind on the right
    if ( driven > 7.5 ) col = somebody( p, d, vec3( -x, y - 0.02, z + 0.78 ), vSeed + 0.53, 0.0, near, col );   // behind the driver
    if ( mod( driven, 8.0 ) > 3.5 ) col = somebody( p, d, vec3( x, y - 0.03, z + 0.02 ), vSeed + 0.71, vTurn * 0.7 + 0.5 * fract( vSeed * 23.1 ) - 0.1, near, col );   // and somebody beside the driver
    return col;
}
// Behind a lamp's glass at q (builder.ts lens): what is there, and how much of its light comes out there.
// In front two round lamps in a dark housing with a strip of light under them; behind, red over all with
// the lamp that is always lit as a bar, and the white one for backing; blinks: where the indicator is.
vec3 lampAt( vec2 q, float soft, bool front, out float lit, out float blinks ) {
    // (one way out: with a return in the middle Direct3D's compiler warns of what it takes to be unset)
    vec3 seen = vec3( 0.0 );
    lit = blinks = 0.0;
    float edge = smoothstep( 0.0, 0.05 + soft, min( q.y, 1.0 - q.y ) );
    if ( front ) {
        vec2 c = vec2( q.x < 0.52 ? 0.29 : 0.74, 0.58 );
        float d = length( ( q - c ) * vec2( 2.5, 1.0 ) ), lens = 1.0 - smoothstep( 0.33 - soft, 0.33 + soft, d );
        float strip = smoothstep( 0.05, 0.05 + soft, q.y ) * ( 1.0 - smoothstep( 0.17, 0.17 + soft, q.y ) );
        // (the lamp itself small and strong, the bowl round it weaker: at night too one sees what it is)
        lit = lens * ( 0.16 + 1.7 * smoothstep( 0.2, 0.06, d ) ) + strip * 0.8 + 0.03;
        vec3 bowl = mix( vec3( 0.62, 0.66, 0.7 ), vec3( 0.16, 0.18, 0.2 ), smoothstep( 0.05, 0.3, d ) ) + 0.35 * ( 1.0 - smoothstep( 0.0, 0.1, d ) );
        seen = mix( mix( vec3( 0.035, 0.038, 0.042 ), vec3( 0.5, 0.53, 0.56 ), 0.75 * strip ), bowl, lens ) * ( 0.4 + 0.6 * edge );
    } else {
        float bar = smoothstep( 0.2, 0.2 + soft, q.y ) * ( 1.0 - smoothstep( 0.44, 0.44 + soft, q.y ) );
        float white = ( 1.0 - smoothstep( 0.24, 0.24 + soft, q.x ) ) * smoothstep( 0.5, 0.5 + soft, q.y );
        lit = ( 0.55 + 1.1 * bar ) * edge * ( 1.0 - white );
        blinks = step( 1.5, vPane.z ) * smoothstep( 0.27, 0.27 + soft, q.x ) * ( 1.0 - smoothstep( 1.02, 1.02 + soft, q.x ) ) * smoothstep( 0.52, 0.52 + soft, q.y ) * edge;
        lit *= 1.0 - blinks;
        vec3 col = mix( vec3( 0.29, 0.014, 0.011 ) + vec3( 0.2, 0.01, 0.008 ) * bar, vec3( 0.36, 0.09, 0.012 ), blinks );
        seen = mix( col, vec3( 0.55 ), white ) * ( 0.35 + 0.65 * edge );
    }
    return seen;
}
// The indicator round the corner from the headlamp, in the same dark housing: an amber glass over the strip of light.
vec3 sideLampAt( vec2 q, float soft, out float lit ) {
    float glass = smoothstep( 0.34, 0.34 + soft, q.y ) * ( 1.0 - smoothstep( 0.8, 0.8 + soft, q.y ) ), strip = smoothstep( 0.05, 0.05 + soft, q.y ) * ( 1.0 - smoothstep( 0.17, 0.17 + soft, q.y ) );
    lit = glass;
    return mix( mix( vec3( 0.035, 0.038, 0.042 ), vec3( 0.5, 0.53, 0.56 ), 0.75 * strip ), vec3( 0.3, 0.1, 0.02 ) * ( 0.75 + 0.25 * sin( q.x * 160.0 ) ), glass );
}
${SKY_TO}
float pick( float k, float of ) { return floor( fract( sin( vSeed * 917.3 + k * 78.233 ) * 43758.5453 ) * of ); }
`;

const COLOUR = /* glsl */ `
vSurf = vec4( aSurf.x, aSurf.yz / 255.0, mod( iCar.z, 32.0 ) > 15.5 ? ( mod( iCar.z, 128.0 ) > 63.5 ? 2.0 : 1.0 ) + ( mod( iCar.z, 256.0 ) > 127.5 ? 4.0 : 0.0 ) + ( iCar.z > 255.5 ? 8.0 : 0.0 ) : 0.0 );
vHollow = mod( iCar.z, 64.0 ) > 31.5 ? 1.0 : 0.0;
vSnow = aPart.w > 0.5 && aPart.w < 5.5 ? 0.0 : iCar.w;   // (the wipers have some, or they lie on top of it)
vGlow = vec3( 0.0 );
vSeed = iBody.w;
vBlink = mod( floor( iCar.z / 4.0 + 0.01 ), 4.0 );   // 1: to the left, 2: to the right, 3: both
vTurn = clamp( iCar.y, -0.6, 0.6 );
vSheet = aPart.xy;
if ( aSurf.x == ${PAINT}.0 ) vColor.rgb *= iPaint.rgb;
else if ( aSurf.x > ${GLASS}.5 ) {
    bool dark = mod( iCar.z, 2.0 ) > 0.5, brake = mod( iCar.z, 4.0 ) > 1.5, left = mod( iCar.z, 8.0 ) > 3.5, right = mod( iCar.z, 16.0 ) > 7.5, driving = mod( iCar.z, 32.0 ) > 15.5;
    if ( aSurf.x == ${HEAD}.0 ) vGlow = dark ? vec3( 1.9, 1.75, 1.3 ) : driving ? vec3( 0.75 ) : vec3( 0.0 );
    else if ( aSurf.x == ${TAIL}.0 ) vGlow = brake ? vec3( 1.25, 0.035, 0.015 ) : dark ? vec3( 0.5, 0.012, 0.006 ) : vec3( 0.0 );
    else if ( aSurf.x == ${LEFT_LAMP}.0 ) vGlow = left ? vec3( 1.5, 0.5, 0.01 ) : vec3( 0.0 );
    else if ( aSurf.x == ${RIGHT_LAMP}.0 ) vGlow = right ? vec3( 1.5, 0.5, 0.01 ) : vec3( 0.0 );
    else if ( aSurf.x == ${SIGN}.0 ) vGlow = dark && mod( iCar.z, 128.0 ) < 63.5 ? vec3( 0.55, 0.4, 0.1 ) : vec3( 0.0 );
    else if ( aSurf.x == ${SALOON}.0 ) vGlow = dark ? vec3( 0.9, 0.72, 0.45 ) : vec3( 0.0 );
    else if ( aSurf.x == ${INSIDE}.0 ) vGlow = dark ? color.rgb * vec3( 1.0, 0.8, 0.5 ) : vec3( 0.0 );
    // (a car's far off, plain: all of the lamp on that side)
    if ( aSurf.x == ${TAIL}.0 && aPart.z > 0.3 && aPart.z < 0.5 && ( position.x < 0.0 ? left : right ) ) vGlow = vec3( 1.5, 0.5, 0.01 );
}
`;

/** The letters in the texture, nine to a row. */
const LETTERS = 'ABCDEFGHJKLMNOPRSTUWXYZIQV0123456789';
const LETTER = (c: string) => `${LETTERS.indexOf(c)}.0`;
function letterSheet() {
    const c = document.createElement('canvas');
    c.width = 9 * 48; c.height = 4 * 64;
    const g = c.getContext('2d');
    if (g) {
        g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold 60px "Arial Narrow", Arial, sans-serif';
        [...LETTERS].forEach((l, i) => g.fillText(l, (i % 9) * 48 + 24, Math.floor(i / 9) * 64 + 35, 42));
    }
    return new CanvasTexture(c);
}

// A number plate: the blue band with an S, three letters and three digits. The first letter is one
// that Swedish plates never have (I, Q or V), so it is nobody's.
const COLOUR_OF = /* glsl */ `
if ( vHollow > 0.5 && ( vSurf.x == ${SALOON}.0 || vSurf.x == ${INSIDE}.0 || ( vSurf.x == ${GLASS}.0 && vPane.y != 0.0 ) ) ) discard;
#include <color_fragment>
#ifdef PICTURED
vec3 drawn = texture2D( tPicture, vSheet ).rgb;   // (before the branch: neighbouring pixels may take the other way)
if ( vPane.z == ${PICTURED}.0 && vSurf.x < ${PAINT}.5 ) diffuseColor.rgb *= drawn;
#endif
#ifdef WORLD_SHADING
wxSnow = vSnow;
if ( vSnow > 0.0 && uGround.x > 0.0 && vSurf.x == ${GLASS}.0 && vPane.y > 0.0 ) wxSnow *= slid( vSpot, vPane.y + 0.12 );
#endif
float lampLit = 1.0, dirt = 0.0, blinks = 0.0;
#ifdef COAT
float soft = max( fwidth( vSheet.y ), 0.02 );   // (before the branch: neighbouring pixels may take the other way)
${HOW_COATED}   // farther off the paint and the lamps are plain
if ( coated > 0.0 && vPane.z > 0.5 && ( vSurf.x == ${HEAD}.0 || vSurf.x == ${TAIL}.0 ) ) {
    diffuseColor.rgb = mix( diffuseColor.rgb, lampAt( vSheet, soft, vSurf.x == ${HEAD}.0, lampLit, blinks ), coated );
    lampLit = mix( 1.0, lampLit, coated );
    blinks *= step( 0.5, vSpot.x < 0.0 ? mod( vBlink, 2.0 ) : floor( vBlink * 0.5 ) );
} else if ( coated > 0.0 && vPane.z > 0.5 && ( vSurf.x == ${LEFT_LAMP}.0 || vSurf.x == ${RIGHT_LAMP}.0 ) ) {
    diffuseColor.rgb = mix( diffuseColor.rgb, sideLampAt( vSheet, soft, lampLit ), coated );
    lampLit = mix( 1.0, lampLit, coated );
}
// less of the sky's light the nearer the ground
else if ( vSurf.x < ${GLASS}.0 ) diffuseColor.rgb *= 0.62 + 0.38 * smoothstep( 0.12, 0.75, vSpot.y );
if ( coated > 0.0 && vSurf.x != ${INSIDE}.0 && vSurf.x != ${SIGN}.0 ) {
    dirt = dirtAt( vSpot ) * coated * ( vSurf.x > ${PAINT}.5 ? 0.4 : vSurf.x < ${PAINT}.0 ? 0.55 : 0.9 );
    diffuseColor.rgb = mix( diffuseColor.rgb, dirtColour(), dirt );
}
#endif
if ( vSurf.x == ${PLATE}.0 ) {
    float ink = 0.0, t = ( vSheet.x - 0.14 ) / 0.82 * 6.6, i = floor( t < 3.0 ? t : t - 0.6 );
    bool gap = t > 3.0 && t < 3.6;
    float n = i < 0.5 ? 23.0 + pick( 0.0, 3.0 ) : i < 2.5 ? pick( i, 23.0 ) : 26.0 + pick( i, 10.0 );
    if ( t > 0.0 && t < 6.6 && ! gap ) ink = letter( n, vec2( fract( t < 3.0 ? t : t - 0.6 ), ( vSheet.y - 0.14 ) / 0.72 ) );
    vec2 e = abs( vSheet - 0.5 ) * vec2( 0.52, 0.11 );
    if ( e.x > 0.256 || e.y > 0.051 ) ink = 1.0;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.015 ), ink );
    if ( vSheet.x < 0.1 ) diffuseColor.rgb = mix( vec3( 0.01, 0.06, 0.4 ), vec3( 0.85 ), letter( ${LETTER('S')}, vec2( ( vSheet.x - 0.015 ) / 0.07, ( vSheet.y - 0.08 ) / 0.34 ) ) );
} else if ( vSurf.x == ${SIGN}.0 ) {
    float t = ( vSheet.x - 0.1 ) / 0.8 * 4.0, i = floor( t );
    if ( t > 0.0 && t < 4.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.015 ), letter( i < 0.5 ? ${LETTER('T')} : i < 1.5 ? ${LETTER('A')} : i < 2.5 ? ${LETTER('X')} : ${LETTER('I')}, vec2( fract( t ), ( vSheet.y - 0.15 ) / 0.7 ) ) );
}
`;

const GLOW = /* glsl */ `
#include <emissivemap_fragment>
${DROPS('vSpot', '( vFoot > 0.0 && vSurf.w > 0.5 ? wipedAt( vSpot, length( dn.xz ) / max( length( dn ), 1e-12 ), vFoot, ( vPane.z / 0.42 - 0.1 ) * vec2( -0.64, 0.08 ), ( vPane.z / 0.42 - 0.1 ) * 0.58 ) : 0.0 )')}
float lies = 0.0;
#ifdef WORLD_SHADING
lies = wxLies;
// (snow isn't as smooth as what it lies on)
if ( vSnow > 0.0 && lies > 0.05 && vViewPosition.z < 25.0 ) normal = normalize( normal + vec3( lumps( vSpot ) * 0.2 * lies * smoothstep( 25.0, 12.0, vViewPosition.z ), 0.0 ) );
if ( vSurf.w > 0.5 && vSurf.x < ${PAINT}.5 && uGround.x >= 0.3 ) {
    float left = leftOnRoof( inverseTransformDirection( normal, viewMatrix ).y );
    lies = max( lies, left );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.9, 0.89, 0.87 ), left );
    roughnessFactor = mix( roughnessFactor, 0.85, left );
}
#endif
float coat = vSurf.x == ${GLASS}.0 ? 0.12 : 0.0;
bool ownSky = false;
if ( vSurf.x == ${SALOON}.0 ) {
    vec3 in3 = saloon( vSpot, normalize( vRay ), uSkyHorizon * uGlassLight );
    diffuseColor.rgb = mix( vec3( 0.02 ), diffuseColor.rgb, lies );
    totalEmissiveRadiance += ( 1.0 - lies ) * in3 * max( vGlow * 1.6, vec3( 0.55 * uGlassLight ) );
} else if ( vSurf.x == ${GLASS}.0 && vPane.y > 0.0 ) {
    diffuseColor.rgb = mix( vec3( 0.02 ), diffuseColor.rgb, max( lies, dirt * 0.5 ) );
    // (through a drop one sees what is above)
    totalEmissiveRadiance += ( 1.0 - lies ) * cabin( vSpot, normalize( normalize( vRay ) + vec3( 0.0, 0.5 * bead, 0.0 ) ), uSkyHorizon * uGlassLight, vSurf.w ) * ( 0.04 + 0.5 * uGlassLight );
} else totalEmissiveRadiance += vGlow * lampLit + vec3( 1.5, 0.5, 0.01 ) * blinks;
#ifdef COAT
#define SKY_IN ( vSurf.x > 0.5 && vSurf.x < 4.5 || vSurf.x == ${SALOON}.0 )
#else
#define SKY_IN ( vSurf.x == ${GLASS}.0 || vSurf.x == ${SALOON}.0 )
#endif
#ifdef COAT
ownSky = SKY_IN;
#endif
${SKY_IN_IT}
if ( SKY_IN && lies < 0.99 ) {   // the sky in the windows, as in the buildings' (town-kit building-material.ts), in the lamps' glass and the clear coat
    vec3 gv = normalize( vViewPosition );
    float gf = 1.0 - saturate( dot( normal, gv ) );
#ifdef COAT
    if ( vSurf.x == ${PAINT}.0 ) {
        if ( coated > 0.0 ) {
            coated *= ( 1.0 - lies ) * ( 1.0 - dirt );
            ${COAT_ON}
        }
    } else
#endif
    {
        gf = 0.04 + 0.96 * pow( gf, 5.0 );
        totalEmissiveRadiance += skyIn( gv ) * ( vSurf.x == ${GLASS}.0 && vSurf.y < ${MIRRORS + 0.005} ? 0.8 : 0.1 + 0.65 * gf ) * ( vSurf.x == ${HEAD}.0 || vSurf.x == ${TAIL}.0 ? 0.4 : 0.9 ) * uGlassLight * ( 1.0 - lies );
    }
}
`;

/** x: how far round the wipers' swing is (radians), y: whether they go (vehicles drive in the rain). */
export const uWipe = { value: new Vector2() };

/** What has the sky's picture in it already (GLOW) isn't given three's blurred one too: several looks at a texture and
 *  much reckoning a pixel, for a twenty-fifth of the light. The even light it is lit by stands for it, as on matt things (sky/worldShading.ts `mattSky`). */
const maps = () => ShaderChunk.lights_fragment_maps.replace('if ( material.roughness > 0.999 )', 'if ( material.roughness > 0.999 || ownSky )');

let letters: CanvasTexture | null = null;
export const vehicleMaterial = new MeshStandardMaterial({ vertexColors: true });
vehicleMaterial.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
        ...skyUniforms(), uWipe, tLetters: { value: letters ??= letterSheet() },
    });
    s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${VERT}`)
        .replace('#include <color_vertex>', `#include <color_vertex>\n${COLOUR}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( aPart.w > 0.5 && aPart.w < 4.5 ) objectNormal = vehicleTurn( objectNormal );')
        .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
if ( aPart.w > 5.5 ) {   // a wiper: to and fro in the rain, in a car that is driven
    float a = mod( iCar.z, 32.0 ) > 15.5 && uWipe.y > 0.0 ? ${SWING} * ( 0.5 - 0.5 * cos( uWipe.x + iBody.w * 40.0 ) ) : 0.0;
    vec3 arm = transformed - aPart.xyz;
    transformed = aPart.xyz + arm * cos( a ) + cross( arm, normal ) * sin( a );
} else if ( aPart.w > 4.5 ) transformed += vec3( 0.09 * smoothstep( 0.0, 0.3, iPaint.w ), 0.0, aPart.x * smoothstep( 0.2, 1.0, iPaint.w ) );
if ( aPart.w > 0.5 && aPart.w < 4.5 ) transformed = vehicleTurn( transformed - aPart.xyz ) + aPart.xyz;
else transformed += vec3( -iBody.z * ( position.y - ${SPRUNG_AT.toFixed(2)} ), iBody.x + iBody.z * position.x - iBody.y * position.z, iBody.y * ( position.y - ${SPRUNG_AT.toFixed(2)} ) );
vPane = aPart.xyz;
vFoot = aPart.w < 0.5 ? aPart.w * 10.0 : 0.0;
vSpot = transformed;
#ifdef USE_INSTANCING
vRay = transformed - ( cameraPosition - instanceMatrix[ 3 ].xyz ) * mat3( instanceMatrix );
#endif`);
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${COAT}${FRAG}`)
        // (after the fog's: there the world's weather is declared)
        .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${DIRT}${WIPED}${LEFT_ON_ROOF}${SNOW_ON}`)
        .replace('#include <color_fragment>', COLOUR_OF)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vSurf.y, 0.95, dirt );')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
        .replace('#include <emissivemap_fragment>', GLOW)
        .replace('#include <lights_fragment_maps>', maps())
        // the street lamps in the paint and the panes: the light round the car, as the coat shows it
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if defined( COAT ) && defined( WORLD_SHADING )\nreflectedLight.indirectSpecular += wxLampLight * coat * 0.8;\n#endif');
};
vehicleMaterial.customProgramCacheKey = () => 'vehicle-20';

/** The same for cars with something of their own drawn on them (builder.ts `livery`, `drawnOn`): a shader more, made only when one of them comes. */
export function pictured(picture: Texture | null): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true });
    m.defines = { ...m.defines, PICTURED: '' };
    m.onBeforeCompile = (s, r) => { vehicleMaterial.onBeforeCompile(s, r); s.uniforms.tPicture = { value: picture }; };
    m.customProgramCacheKey = () => `${vehicleMaterial.customProgramCacheKey()} pictured`;
    return m;
}
