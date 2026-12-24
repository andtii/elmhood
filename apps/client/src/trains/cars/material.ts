// The one material every railway car has: the figures' two-tone toon light (kuller/material.ts),
// and, from what each car says of itself (fleet.ts), its doors, bogies and wheels moved, its lamps,
// windows and display lit and its marks drawn: no draw call or matrix of their own for any of it.
import { Color, MeshToonMaterial } from 'three';
import { SHADE, figureMaterial } from '../../kuller/material.ts';
import { figureLight } from '../../sky/materials.ts';
import { ground } from '../../sky/worldShading.ts';
import { COAT, COAT_ON, HOW_COATED, SKY_IN_IT, SKY_TO, SKY_UNIFORMS, skyUniforms } from '../../vehicles/coat.ts';
import { ROW, SNALL_RED, SNALL_WHITE, atlas } from './atlas.ts';
import { ARROWS, ATLAS, DOTS, FOLDS, FROST, LAMP, RINGS, SEAMS, SIGN as NEXT, SLANTS, WOOD } from '../inside/textures.ts';
import { BARK, BOGIE, BOX, FITTING, HEAD, INSIDE, KROSATAG, LEAF, MARK, MATT, NUMBER, PAGATAG, PAINT, PANE, RIBS, ROOM, SIGN, SJBLACK, SNALL, STRIPES, TAIL, WHEELS, WORD, X2000, X55 } from './build.ts';
import { NEARBY, UNDER_IT } from './under.ts';
import { DROPS } from '../../vehicles/wear.ts';
import { ENDWAYS, PANE_DROPS, SNOWED, WORN } from './wear.ts';

/** Lamps that are on (the sum): white ahead, red behind, the light inside. HOLLOW: its real inside is drawn too (inside/), so one looks in through its windows and doorways. */
export const WHITE = 1, RED = 2, LIT = 4, HOLLOW = 8;

/** Inside a rounded box where it is below 0; and a pane's glass, within its rubber. */
export const BOXED = 'float boxed( vec2 q, vec2 h, float r ) { vec2 e = abs( q ) - h + r; return length( max( e, 0.0 ) ) + min( max( e.x, e.y ), 0.0 ) - r; }';
export const IN_PANE = 'boxed( vData.xy, vData.zw, min( 0.1, vData.z * 0.45 ) ) < -0.035';

const glsl = (c: string) => { const { r, g, b } = new Color(c); return `vec3( ${[r, g, b].map((v) => v.toFixed(5)).join(', ')} )`; };

const VERT = /* glsl */ `
uniform vec3 uGround;
attribute vec4 aKind;    // what it is, how it moves, whose paint (a leaf: which way it slides + 1, and 4 x whose paint), how far a leaf slides (cm)
attribute vec4 aData;    // a pane: place in it and half its size (a cab's: less than 0 wide); a mark: its place in the atlas; a wheel: middle, its bogie's pivot, how fast it turns
attribute vec4 iMove;    // wheels' turn, doors open on the right and on the left, lamps
attribute vec4 iTrain;   // bogies' turn (front, rear), its row in the atlas, a number of its own
flat varying vec4 vWhat; // kind, paint, lamps, row
varying vec4 vData;
varying vec3 vSpot, vRay;
flat varying float vTurn, vOn;   // how far the wheel has turned; 1 on a wheel, 0.5 on what else is on a bogie
vec3 bogieTurn( vec3 p, bool point ) {
    float at = point ? aData.z : 0.0;
    if ( aKind.y > ${WHEELS}.0 - 0.5 ) {
        vec2 m = point ? aData.xy : vec2( 0.0 );
        float s = sin( iMove.x * aData.w ), c = cos( iMove.x * aData.w );
        vec2 q = p.xy - m;
        p.xy = m + vec2( q.x * c + q.y * s, q.y * c - q.x * s );
    }
    float a = mod( aKind.y, 2.0 ) > 0.5 ? iTrain.y : iTrain.x, s = sin( a ), c = cos( a );
    float x = p.x - at;
    return vec3( at + x * c + p.z * s, p.y, p.z * c - x * s );
}
`;

const FRAG = /* glsl */ `
flat varying vec4 vWhat;
flat varying float vTurn, vOn;
varying vec4 vData;
varying vec3 vSpot, vRay;
uniform sampler2D tAtlas;
${SKY_UNIFORMS}
${SKY_TO}
float lit( float d ) { return clamp( 0.5 - d / max( fwidth( d ), 1e-4 ), 0.0, 1.0 ); }   // inside a shape whose edge is at 0, smooth at any distance
${BOXED}
vec3 shine = vec3( 0.0 );
float glassy = 0.0;

// What is seen through a pane at p along d: the seats by it, those across the aisle, the windows over there.
vec3 saloon( vec3 p, vec3 d, float light, vec3 sky ) {
    float side = sign( p.z ), az = max( -d.z * side, 0.05 );
    vec3 air = mix( vec3( 0.05, 0.055, 0.065 ), vec3( 0.78, 0.66, 0.48 ), light ), cloth = mix( vec3( 0.02, 0.022, 0.035 ), vec3( 0.16, 0.13, 0.2 ), light );
    for ( int i = 0; i < 2; i++ ) {
        vec3 q = p + d * ( ( i == 0 ? 0.35 : 2.1 ) / az );
        if ( q.y > vData.w + p.y - vData.y + 0.25 ) return air * 1.25;
        float s = abs( fract( q.x / 0.95 ) - 0.5 ) * 0.95, top = p.y - vData.y - vData.w + 0.42;
        if ( q.y < top && s < 0.17 + 0.05 * step( q.y, top - 0.22 ) ) return i == 0 ? cloth : mix( cloth, air, 0.35 );
    }
    return mix( sky * 0.15, air * 0.55, light );
}

// Pågatåg: darker over the windscreen and the cab's roof, a paler band from under the headlamps up
// and along the side, and rows of arrows towards the nearer end of the train, as far as the end car's door.
vec3 pagatag( vec3 p, vec3 base ) {
    float z = abs( p.z ), y = p.y, nose = vData.z;
    vec3 c = base, pale = vec3( 0.44, 0.39, 0.83 ), deep = vec3( 0.045, 0.022, 0.2 );
    float d = nose > 0.5 ? nose - p.x : 99.0;
    // (how far a pixel reaches is the place's, not the pattern's: that jumps from one arrow to the next)
    float px = max( fwidth( p.x ) + fwidth( y ), 1e-4 );
    if ( d > 13.9 && y < 2.94 ) {
        float row = floor( ( y - 0.39 ) / 0.85 ), v = abs( y - 0.39 - ( row + 0.5 ) * 0.85 );
        float u = p.x * ( nose > 0.5 || nose > -1.5 ? 1.0 : -1.0 ) + row * 0.62 + 40.0;
        u = fract( u / 1.65 ) * 1.65;
        float arrow = max( max( 0.05 - u, u - 0.95 ), v - 0.215 ), head = max( 0.93 - u, v - ( 1.6 - u ) * 0.6 );
        float ink = clamp( 0.5 - min( arrow, head ) / px, 0.0, 1.0 );
        c = mix( c, pale, ink * 0.42 * smoothstep( 13.9, 14.8, d ) * ( 1.0 - smoothstep( 0.3, 1.2, px ) ) );
    }
    if ( d < 12.0 ) {
        // the band along the side, which falls towards the headlamps
        float k = max( 2.35 - d, 0.0 ), mid = 3.27 - 0.36 * k * k, slope = 0.72 * k;
        float band = abs( y - mid ) / sqrt( 1.0 + slope * slope ) - 0.125 - 0.015 * k;
        float front = smoothstep( 0.15, 0.55, d );
        c = mix( c, pale, lit( band ) * front * ( 1.0 - 0.85 * smoothstep( 7.0, 11.0, d ) ) );
        if ( d < 4.3 ) {
            float half1 = y < 2.1 ? 0.93 - 0.42 * pow( clamp( ( 2.1 - y ) / 0.52, 0.0, 1.0 ), 2.6 ) : 0.93 + 0.12 * ( y - 2.1 );
            float mask = max( z - half1, 1.57 + 0.03 * z * z - y );
            // under the chin the band goes round from lamp to lamp
            float chin = boxed( vec2( z, y - 2.3 ), vec2( 1.12, 1.02 ), 0.75 );
            if ( y < 2.0 && d < 0.9 ) c = mix( c, pale, lit( abs( chin ) - 0.1 ) );
            if ( y > 3.84 ) mask = min( mask, 3.86 - y );
            c = mix( c, deep, lit( mask ) );
            // the windscreen
            float w = 0.79 + 0.11 * ( y - 2.1 ), pane = boxed( vec2( z, y - 2.79 ), vec2( w, 0.7 + 0.04 * ( 1.0 - z * z ) ), 0.16 );
            float g = lit( pane );
            c = mix( c, vec3( 0.012, 0.014, 0.02 ), g );
            glassy = max( glassy, lit( pane + 0.04 ) );
            // three lamps over it
            for ( float i = -1.0; i < 1.5; i += 1.0 ) {
                float l = length( vec2( p.z - i * 0.3, ( y - 3.76 ) * 1.15 ) );
                c = mix( c, vec3( 0.55, 0.57, 0.62 ), lit( l - 0.125 ) );
                if ( mod( vWhat.z, 2.0 ) > 0.5 && abs( i ) < 0.5 ) shine += vec3( 1.5, 1.4, 1.1 ) * lit( l - 0.1 );
            }
            // the headlamps' slanted glasses, a white and a red lamp in each
            vec2 q = vec2( z - 1.2, y - 1.7 ) * mat2( 0.74, 0.67, -0.67, 0.74 );
            float lens = max( abs( q.x ) - 0.36, abs( q.y ) - 0.135 * sqrt( max( 1.0 - q.x * q.x / 0.16, 0.0 ) ) );
            if ( d < 1.1 ) {
                c = mix( c, vec3( 0.02, 0.022, 0.03 ), lit( lens ) );
                float a = length( q - vec2( 0.09, 0.0 ) ), b = length( q - vec2( -0.12, -0.01 ) );
                c = mix( c, vec3( 0.75 ), lit( a - 0.085 ) ); c = mix( c, vec3( 0.3, 0.02, 0.02 ), lit( b - 0.055 ) );
                if ( mod( vWhat.z, 2.0 ) > 0.5 ) shine += vec3( 1.7, 1.55, 1.2 ) * lit( a - 0.085 );
                if ( mod( vWhat.z, 4.0 ) > 1.5 ) shine += vec3( 1.3, 0.05, 0.03 ) * lit( b - 0.065 );
                // the opening the coupler comes out of
                c = mix( c, vec3( 0.01 ), lit( boxed( vec2( z, y - 1.0 ), vec2( 0.62, 0.22 ), 0.06 ) ) );
            }
        }
    }
    return c;
}

// X2000: bright ribs under the windows and over them, a power car's all the way up; two windscreens,
// a pair of lamps under each and one at each side below, gratings between those.
vec3 x2000( vec3 p, vec3 base ) {
    float z = abs( p.z ), y = p.y, nose = vData.z, d = nose > 0.5 ? nose - p.x : 99.0;
    vec3 c = base;
    float ends = nose < 0.0 ? abs( p.x ) - 10.5 : nose < 9.5 ? max( 4.98 - d, d - 16.9 ) : max( 4.98 - d, -9.15 - p.x );
    float ribbed = max( ends, max( 1.02 - y, y - 3.24 ) );
    if ( nose < 0.0 || nose > 9.5 ) ribbed = max( ribbed, min( y - 1.86, 2.8 - y ) );
    if ( ribbed < 0.02 ) {
        float step = fwidth( y ) / 0.0765, r = abs( fract( ( y - 1.02 ) / 0.0765 ) - 0.5 );
        vec3 bright = mix( mix( base * 0.62, vec3( 0.42, 0.44, 0.46 ), smoothstep( 0.26, 0.26 + max( step, 0.1 ), r ) ), base * 0.5 + vec3( 0.12 ), smoothstep( 0.18, 0.5, step ) );
        c = mix( c, bright, lit( ribbed ) );
    }
    if ( d < 3.2 && y > 1.2 && z < 1.3 ) {
        float frame = boxed( vec2( z - 0.6, y - 2.9 ), vec2( 0.49, 0.33 ), 0.14 );
        c = mix( c, base * 1.25, lit( abs( frame ) - 0.012 ) );
        float pane = boxed( vec2( z - 0.6, y - 2.9 ), vec2( 0.42, 0.27 ), 0.1 );
        c = mix( c, vec3( 0.012, 0.013, 0.016 ), lit( pane ) );
        glassy = max( glassy, lit( pane + 0.03 ) );
        float box = min( boxed( vec2( z - 0.36, y - 2.44 ), vec2( 0.2, 0.085 ), 0.03 ), boxed( vec2( z - 0.9, y - 1.74 + 0.08 * ( z - 0.9 ) ), vec2( 0.26, 0.135 ), 0.03 ) );
        c = mix( c, vec3( 0.014, 0.015, 0.018 ), lit( box ) );
        float white = min( length( vec2( z - 0.29, ( y - 2.44 ) * 1.3 ) ) - 0.06, length( vec2( z - 0.86, ( y - 1.74 ) * 1.1 ) ) - 0.095 ), red = length( vec2( z - 1.05, ( y - 1.73 ) * 1.1 ) ) - 0.05;
        c = mix( c, vec3( 0.7 ), lit( white ) ); c = mix( c, vec3( 0.3, 0.02, 0.02 ), lit( red ) );
        if ( mod( vWhat.z, 2.0 ) > 0.5 ) shine += vec3( 1.7, 1.55, 1.2 ) * lit( white );
        if ( mod( vWhat.z, 4.0 ) > 1.5 ) shine += vec3( 1.3, 0.05, 0.03 ) * lit( red - 0.015 );
        float grate = boxed( vec2( z - 0.43, y - 1.74 ), vec2( 0.13, 0.085 ), 0.01 );
        c = mix( c, base * 0.3, lit( grate ) * step( 0.4, fract( y * 28.0 ) ) );
        c = mix( c, base * 0.45, lit( abs( y - 1.5 ) - 0.008 ) );   // the lid over the coupler
    }
    return c;
}

// SJ 3000: the windscreen in the flat middle of the front, narrower downwards, three lamps in a glass
// over it; beside the panel under it, lamps behind dark glasses that go round the corner, cut off aslant.
vec3 x55( vec3 p, vec3 base ) {
    float z = abs( p.z ), y = p.y, d = vData.z > 0.5 ? vData.z - p.x : 99.0;
    // (bare steel: what is under the windows mirrors the ground)
    base *= mix( 0.84, 1.06, smoothstep( 1.0, 2.2, y ) );
    vec3 c = base, black = vec3( 0.012, 0.013, 0.016 );
    if ( d < 4.2 ) c = mix( c, base * 0.4, lit( abs( d - 3.88 ) - 0.011 ) );
    if ( d < 2.6 && z < 1.56 ) {
        float edge = y < 2.1 ? 0.87 + 0.1 * ( y - 1.25 ) : 0.955 + 0.15 * ( y - 2.1 );
        c = mix( c, base * 0.5, lit( max( max( abs( z - edge ) - 0.008, 1.25 - y ), y - 3.7 ) ) );
        c = mix( c, base * 0.5, lit( max( abs( y - 1.25 ) - 0.008, z - 1.4 ) ) );
        c = mix( c, base * 0.5, lit( abs( boxed( vec2( p.z - 0.56, y - 1.5 ), vec2( 0.11, 0.14 ), 0.01 ) ) - 0.006 ) );
        float pane = max( z - edge + 0.025, max( 2.1 - y, y - 3.3 ) );
        c = mix( c, black, lit( pane ) );
        glassy = max( glassy, lit( pane + 0.05 ) );
        float over = boxed( vec2( z, y - 3.47 ), vec2( 0.25, 0.075 ), 0.07 ), glass = max( max( edge + 0.02 - z, y - 2.07 ), max( 1.42 - y, ( z - 1.17 - 0.36 * ( y - 1.42 ) ) * 0.94 ) );
        c = mix( c, black, max( lit( over ), lit( glass ) ) );
        float white = min( length( vec2( min( z, abs( z - 0.15 ) ), y - 3.47 ) ) - 0.052, min( length( vec2( z - 1.06, y - 1.52 ) ) - 0.072, length( vec2( z - 1.09, y - 1.7 ) ) - 0.068 ) );
        float red = length( vec2( z - 1.14, y - 1.91 ) ) - 0.07;
        c = mix( c, vec3( 0.5, 0.52, 0.54 ), lit( white ) ); c = mix( c, vec3( 0.3, 0.02, 0.02 ), lit( red ) );
        if ( mod( vWhat.z, 2.0 ) > 0.5 ) shine += vec3( 1.7, 1.55, 1.2 ) * lit( white );
        if ( mod( vWhat.z, 4.0 ) > 1.5 ) shine += vec3( 1.3, 0.05, 0.03 ) * lit( red );
        // the mouth the coupler comes out of
        c = mix( c, black, lit( max( z - 0.84, y - 1.2 ) ) );
    }
    return c;
}

// SJ's black trains: ribs along the sides, and white round a coach's doors; on the loco two
// windscreens and a window in the cab's side, all in light frames, round windows and a door.
// vData.z: the loco's front, or 0 a seat coach, -1 a sleeper, -2 a couchette (a door at one end only), -3 with a lift.
vec3 sjBlack( vec3 p, vec3 base ) {
    float z = abs( p.z ), y = p.y, ax = abs( p.x ), u = p.x * ( p.z > 0.0 ? -1.0 : 1.0 ), look = vData.z;
    float px = max( fwidth( y ) + fwidth( p.x ) + fwidth( z ), 1e-4 );
    vec3 c = base, frame = vec3( 0.52, 0.53, 0.53 ), glass = vec3( 0.012, 0.013, 0.016 );
    bool loco = look > 0.5;
    float ribbed, pitch = loco ? 0.055 : 0.062;
    if ( loco ) {
        ribbed = max( ax - 5.04, max( 1.68 - y, y - 3.6 ) );
        ribbed = max( ribbed, max( 0.07 - abs( y - 2.63 ), 0.52 - abs( u - 2.725 ) ) );
    } else {
        ribbed = max( ax - 11.34, max( 1.31 - y, y - 3.42 ) );
        ribbed = max( ribbed, look < -0.5 && look > -1.5 ? min( y - 2.03, 3.03 - y ) : 0.025 - abs( y - 2.05 ) );
        if ( look < -2.5 ) ribbed = max( ribbed, 0.5 - abs( p.x - 9.1 ) );
    }
    if ( ribbed < 0.02 ) {
        float step = fwidth( y ) / pitch, r = abs( fract( ( y - 1.31 ) / pitch ) - 0.5 );
        vec3 near = mix( base * 0.5, base * 1.7 + 0.018, smoothstep( 0.24, 0.24 + max( step, 0.12 ), r ) );
        c = mix( c, mix( near, base * 1.15 + 0.008, smoothstep( 0.18, 0.5, step ) ), lit( ribbed ) );
    }
    if ( loco ) {
        // (every distance is one without jumps: at a jump a pixel would get a share of the colour)
        c = mix( c, vec3( 0.34 ), lit( max( abs( y - 2.63 ) - 0.012, max( ax - 5.04, 0.52 - abs( u - 2.725 ) ) ) ) );
        // the machines' door, the round windows, the driver's door in the cab behind
        c = mix( c, base * 0.3, lit( abs( boxed( vec2( u - 2.725, y - 2.7 ), vec2( 0.46, 0.86 ), 0.08 ) ) - 0.014 ) );
        c = mix( c, base * 0.3, lit( max( abs( boxed( vec2( u + 5.58, y - 2.55 ), vec2( 0.3, 0.86 ), 0.05 ) ) - 0.012, 1.3 - z ) ) );
        float o = length( vec2( min( abs( ax - 1.35 ), abs( ax - 3.85 ) ), y - 3.15 ) );
        c = mix( c, vec3( 0.02 ), lit( o - 0.3 ) );
        // the cab's window in this side (shorter beside the driver's door), the windscreens
        float q = min( boxed( vec2( u - 6.08, y - 3.1 ), vec2( 0.56, 0.36 ), 0.1 ), boxed( vec2( u + 6.34, y - 3.1 ), vec2( 0.3, 0.36 ), 0.1 ) );
        q = min( max( q, 1.3 - z ), max( boxed( vec2( z - 0.67, y - 3.08 ), vec2( 0.56, 0.365 ), 0.1 ), 6.3 - ax ) );
        c = mix( c, frame, lit( q - 0.04 ) );
        c = mix( c, glass, lit( q ) );
        glassy = max( glassy, max( lit( o - 0.245 ), lit( q + 0.015 ) ) );
    } else {
        float white = abs( boxed( vec2( ax - 12.0, y - 1.88 ), vec2( 0.5, 1.22 ), 0.03 ) ) - 0.05;
        if ( look > -0.5 || look < -2.5 || p.x > 0.0 ) c = mix( c, vec3( 0.72, 0.73, 0.72 ), lit( white ) );
        if ( look < -2.5 ) c = mix( c, base * 0.35, lit( abs( boxed( vec2( p.x - 9.1, y - 2.15 ), vec2( 0.45, 0.82 ), 0.06 ) ) - 0.012 ) );
        // the roof's ribs
        if ( y > 3.6 && ax < 12.6 ) c *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.04, 0.12, fwidth( z ) ) ) * smoothstep( 0.3, 0.45, abs( fract( z / 0.17 ) - 0.5 ) );
    }
    return c;
}

// Snälltåget's Vectron: the two windscreens in one dark frame with a display over them, white
// grilles on a lid and the lamps at its corners; a door with a window in each side of each cab.
vec3 vectron( vec3 p, vec3 base ) {
    float z = abs( p.z ), y = p.y, ax = abs( p.x ), d = vData.z - ax;
    vec3 c = base, black = vec3( 0.012, 0.013, 0.016 );
    if ( d < 1.5 && z < 1.499 ) {
        float lid = boxed( vec2( z, y - 1.97 ), vec2( 1.1, 0.5 ), 0.03 );
        c = mix( c, base * 0.25, lit( abs( lid ) - 0.011 ) );
        // three slats a side, cut off aslant towards the S
        float top = 2.03 + 0.1 * z, slats = max( max( y - top, 1.55 - y ), max( z - 1.07, 0.2 + 0.3 * ( y - 1.55 ) - z ) );
        c = mix( c, black, lit( slats - 0.016 ) );
        c = mix( c, vec3( 0.78, 0.79, 0.79 ), lit( max( slats, ( abs( fract( ( y - 1.55 ) / ( top - 1.55 ) * 3.0 ) - 0.5 ) - 0.44 ) * 0.18 ) ) );
        // the lamps: a white one over a red one under one glass
        vec2 q = vec2( z - 1.3, y - 1.86 - 0.22 * ( z - 1.3 ) );
        float unit = boxed( q, vec2( 0.18, 0.35 ), 0.05 );
        c = mix( c, black, lit( unit ) );
        c = mix( c, vec3( 0.3, 0.31, 0.32 ), lit( unit + 0.035 ) );
        float white = length( vec2( z - 1.28, y - 1.99 ) ) - 0.095, red = length( vec2( z - 1.28, y - 1.73 ) ) - 0.095;
        c = mix( c, vec3( 0.66 ), lit( white ) ); c = mix( c, vec3( 0.36, 0.06, 0.05 ), lit( red ) );
        // (only the train's own ends shine: the other end of the loco is at the coaches)
        if ( p.x > 0.0 && mod( vWhat.z, 2.0 ) > 0.5 ) shine += vec3( 1.7, 1.55, 1.2 ) * lit( white );
        if ( mod( vWhat.z, 4.0 ) > 1.5 ) shine += vec3( 1.3, 0.05, 0.03 ) * lit( red );
        float pane = boxed( vec2( z, y - 3.24 ), vec2( 1.2 - 0.03 * ( y - 3.24 ), 0.52 ), 0.07 );
        c = mix( c, black, lit( pane ) );
        float seen = max( pane + 0.035, 0.035 - z );
        glassy = max( glassy, lit( seen ) );
        float sign = boxed( vec2( z, y - 3.925 ), vec2( 0.31, 0.115 ), 0.02 );
        c = mix( c, vec3( 0.07, 0.075, 0.085 ), lit( sign ) );
        c = mix( c, vec3( 0.2 ), lit( max( sign, z - 0.008 ) ) );
    }
    // (each distance one without jumps: never 'if' on what is drawn close to the edge of)
    float far = 1.4 - z, door = boxed( vec2( ax - 5.9, y - 2.46 ), vec2( 0.38, 0.99 ), 0.05 ), hole = boxed( vec2( ax - 5.9, y - 2.86 ), vec2( 0.25, 0.37 ), 0.09 );
    c = mix( c, base * 0.22, lit( max( abs( door ) - 0.012, far ) ) );
    c = mix( c, base * 0.3, lit( max( abs( ax - 7.3 ) - 0.009, far ) ) );
    c = mix( c, black, lit( max( hole, far ) ) );
    glassy = max( glassy, lit( max( hole + 0.04, far ) ) );
    return c;
}
// What is under a word on one of its cars (vData.z: the loco's front, 0 a white coach, -1 the red one).
vec3 snall( vec3 p, vec3 base ) { return vData.z > 0.5 ? vectron( p, base ) : base; }

// Krösatåg: a grey band round the windows that ends aslant behind the cab, ribbed sides below it, a
// red lower edge, a yellow roof that comes down round the two windscreens.
vec3 krosatag( vec3 p, vec3 base ) {
    float z = abs( p.z ), y = p.y, d = vData.z - p.x;
    float px = max( fwidth( p.x ) + fwidth( y ) + fwidth( z ), 1e-4 );
    vec3 c = base, grey = vec3( 0.11, 0.118, 0.135 ), yellow = vec3( 0.9, 0.46, 0.014 ), red = vec3( 0.58, 0.033, 0.027 );
    // ribs, between smooth posts: at the doors, and where there was a door in the middle once
    if ( d > 2.45 && y < 2.02 ) {
        float panel = max( max( 1.17 - y, y - 2.0 ), max( 2.5 - d, d - 24.1 ) );
        panel = max( panel, max( 0.85 - abs( d - 6.4 ), 0.85 - abs( d - 19.6 ) ) );
        panel = max( panel, max( 0.07 - abs( d - 12.5 ), 0.07 - abs( d - 14.2 ) ) );
        float r = abs( fract( ( y - 1.17 ) / 0.046 ) - 0.5 );
        c *= 1.0 - lit( panel ) * mix( 0.12, 0.42 * smoothstep( 0.2, 0.46, r ), 1.0 - smoothstep( 0.012, 0.035, fwidth( y ) ) );
    }
    c = mix( c, grey, lit( max( max( 2.04 - y, y - 3.08 ), ( 3.36 + 0.42 * ( y - 2.04 ) - d ) * 0.92 ) ) );
    c = mix( c, red, lit( y - 1.14 ) );
    c = mix( c, yellow, lit( 3.21 - y ) );
    if ( d < 1.5 ) {
        c = mix( c, yellow, lit( max( 2.2 - y, ( d - 0.5 - 0.5 * ( y - 2.2 ) ) * 0.9 ) ) );
        if ( d < 0.95 ) {
            // round the windscreens, narrower towards the roof
            c = mix( c, grey, lit( max( max( 2.35 - y, y - 3.2 ), z - 1.32 + 0.12 * ( y - 2.35 ) ) ) );
            float pane = boxed( vec2( z - 0.66 + 0.05 * ( y - 2.78 ), y - 2.78 ), vec2( 0.54, 0.38 ), 0.12 );
            c = mix( c, vec3( 0.012, 0.013, 0.016 ), lit( pane ) );
            glassy = max( glassy, lit( pane + 0.04 ) );
        }
    }
    return c;
}

// The light in the train: its lamps in the ceiling, and by day what comes in through the windows.
vec3 roomLight( vec3 n ) {
    float up = n.y > 0.0 ? mix( 0.78, 1.0, n.y ) : mix( 0.78, 0.6, -n.y );
    up *= 0.84 + 0.16 * smoothstep( 0.9, 2.0, vSpot.y );   // (dimmer down by the floor)
    return ( vec3( 0.76, 0.71, 0.62 ) + 0.3 * uFigureLight ) * ( up + 0.05 * n.x );
}
// What is drawn on a surface in there; vData.xy: metres along it, or its place in the atlas.
vec3 room( vec3 base, vec3 n ) {
    float t = vWhat.y;
    vec2 q = vData.xy;
    vec3 c = base;
    if ( t == ${ARROWS}.0 ) {
        // rows of arrows up the cloth, every other a little darker; two seams
        float px = max( fwidth( q.x ) + fwidth( q.y ), 1e-4 ), far = 1.0 - smoothstep( 0.008, 0.03, px );
        float row = floor( q.x / 0.048 ), u = abs( fract( q.x / 0.048 ) - 0.5 ), v = fract( q.y / 0.12 + u * 0.5 + row * 0.5 );
        c *= 1.0 + far * ( 0.2 * step( 0.5, v ) * step( u, 0.42 ) - 0.12 * step( 0.46, u ) );
        c *= 1.0 - 0.4 * far * lit( min( abs( q.y - 0.26 ), abs( q.y - 0.4 ) ) - 0.003 );
    } else if ( t == ${SEAMS}.0 ) {
        float s = abs( fract( q.y / 0.105 ) - 0.5 );
        c *= 1.0 - ( 1.0 - smoothstep( 0.01, 0.04, fwidth( q.y ) ) ) * step( abs( q.x ), 0.13 ) * step( abs( n.y ), 0.5 ) * 0.5 * ( 1.0 - smoothstep( 0.03, 0.16, s ) );
    } else if ( t == ${FROST}.0 ) {
        // (bands of etched glass, a darker line between them)
        float b = abs( fract( vSpot.y / 0.12 ) - 0.5 );
        c *= ( 0.96 + 0.08 * b ) * ( 1.0 - 0.28 * lit( ( 0.465 - b ) * 0.12 ) );
    } else if ( t == ${SLANTS}.0 ) {
        float u = fract( ( q.x + 0.55 * q.y ) / 0.82 );
        c = mix( c, vec3( 0.42, 0.045, 0.03 ), lit( max( abs( u - 0.5 ) - 0.27, abs( q.y - 0.21 ) / 0.82 - 0.17 ) ) );
    } else if ( t == ${WOOD}.0 ) {
        float g = abs( n.y ) > 0.5 ? vSpot.x * 60.0 + 0.8 * sin( vSpot.z * 5.0 ) : vSpot.y * 55.0 + 0.8 * sin( ( vSpot.z + vSpot.x ) * 4.0 );
        c *= 1.0 + 0.035 * ( 1.0 - smoothstep( 0.4, 1.4, fwidth( g ) ) ) * ( sin( g ) + 0.5 * sin( g * 2.7 ) );
    } else if ( t == ${ATLAS}.0 ) {
        float a = texture2D( tAtlas, q ).a;
        if ( a < 0.4 ) discard;
    } else if ( t == ${NEXT}.0 ) {
        vec2 at = vec2( floor( vWhat.w / ${ROW.rows}.0 ) * 0.5 + q.x, ${ROW.top.toFixed(6)} - ( mod( vWhat.w, ${ROW.rows}.0 ) + 1.0 - q.y ) * ${ROW.high.toFixed(6)} );
        c = mix( vec3( 0.012 ), c * 1.3, texture2D( tAtlas, at ).a );
    } else if ( t == ${FOLDS}.0 ) c *= 0.6 + 0.4 * smoothstep( 0.1, 0.5, abs( fract( vSpot.x * 16.0 ) - 0.5 ) );
    else if ( t == ${DOTS}.0 ) {
        vec2 g = vec2( vSpot.x, length( vSpot.yz - vec2( 3.12, sign( vSpot.z ) * 1.4 ) ) ) / 0.045;
        float far = 1.0 - smoothstep( 0.15, 0.45, fwidth( g.x ) + fwidth( g.y ) );
        c *= 1.0 - 0.06 - 0.4 * far * ( 1.0 - smoothstep( 0.16, 0.26, length( fract( g ) - 0.5 ) ) );
    } else if ( t == ${RINGS}.0 ) {
        vec2 g = q / 0.075; g.x += 0.5 * mod( floor( g.y ), 2.0 );
        float far = 1.0 - smoothstep( 0.2, 0.5, fwidth( g.x ) + fwidth( g.y ) );
        c *= 1.0 - 0.28 * far * ( 1.0 - smoothstep( 0.05, 0.1, abs( length( fract( g ) - 0.5 ) - 0.22 ) ) );
    }
    return c;
}
`;

const COLOUR = /* glsl */ `
#include <color_fragment>
{
    float kind = vWhat.x;
    bool lamps = mod( vWhat.z, 8.0 ) > 3.5;
    if ( vWhat.z > 7.5 && ( kind == ${INSIDE}.0 || ( kind == ${PANE}.0 && vData.z > 0.0 && ${IN_PANE} ) ) ) discard;
    if ( vWhat.y == ${PAGATAG}.0 && ( kind < ${PANE}.5 || kind == ${MARK}.0 || kind == ${NUMBER}.0 || kind == ${FITTING}.0 ) ) diffuseColor.rgb = pagatag( vSpot, diffuseColor.rgb );
    else if ( vWhat.y == ${KROSATAG}.0 && ( kind < ${PANE}.0 - 0.5 || kind == ${MARK}.0 || kind == ${NUMBER}.0 || kind == ${FITTING}.0 ) ) diffuseColor.rgb = krosatag( vSpot, diffuseColor.rgb );
    else if ( vWhat.y == ${X2000}.0 && ( kind < ${PANE}.0 - 0.5 || kind == ${MARK}.0 || kind == ${NUMBER}.0 || kind == ${FITTING}.0 ) ) diffuseColor.rgb = x2000( vSpot, diffuseColor.rgb );
    else if ( vWhat.y == ${SJBLACK}.0 && ( kind < ${PANE}.0 - 0.5 || kind == ${MARK}.0 || kind == ${NUMBER}.0 || kind == ${FITTING}.0 ) ) diffuseColor.rgb = sjBlack( vSpot, diffuseColor.rgb );
    else if ( vWhat.y == ${SNALL}.0 && ( kind < ${PANE}.0 - 0.5 || kind == ${MARK}.0 || kind == ${NUMBER}.0 || kind == ${FITTING}.0 ) ) diffuseColor.rgb = snall( vSpot, diffuseColor.rgb );
    else if ( vWhat.y == ${X55}.0 && ( kind < ${PANE}.0 - 0.5 || kind == ${MARK}.0 || kind == ${NUMBER}.0 || kind == ${FITTING}.0 ) ) diffuseColor.rgb = x55( vSpot, diffuseColor.rgb );
    if ( kind == ${WORD}.0 ) {
        vec3 under = snall( vSpot, abs( vData.z ) > 0.5 ? ${glsl(SNALL_RED)} : ${glsl(SNALL_WHITE)} );
        diffuseColor.rgb = mix( under, diffuseColor.rgb, texture2D( tAtlas, vData.xy ).a );
    } else if ( kind == ${PANE}.0 ) {
        float e = boxed( vData.xy, abs( vData.zw ), min( 0.1, abs( vData.z ) * 0.45 ) );
        vec3 frame = vWhat.y == ${SJBLACK}.0 ? vec3( 0.5, 0.51, 0.51 ) : vec3( 0.012, 0.013, 0.016 );   // (its rubber, or a metal frame)
        #ifdef COAT
        frame += 0.13 * uFigureLight * smoothstep( 0.75, 1.0, -vData.y / vData.w );   // (the pane is set in: its lower edge catches the light)
        #endif
        diffuseColor.rgb = mix( diffuseColor.rgb, frame, lit( e ) );
        glassy = lit( e + 0.035 );
    } else if ( kind == ${MARK}.0 ) {
        vec4 t = texture2D( tAtlas, vData.xy );
        diffuseColor.rgb = diffuseColor.rgb * ( 1.0 - t.a ) + t.rgb;
    } else if ( kind == ${SIGN}.0 || kind == ${NUMBER}.0 ) {
        vec2 at = vec2( floor( vWhat.w / ${ROW.rows}.0 ) * 0.5 + vData.x, ${ROW.top.toFixed(6)} - ( mod( vWhat.w, ${ROW.rows}.0 ) + 1.0 - vData.y ) * ${ROW.high.toFixed(6)} );
        float ink = texture2D( tAtlas, at ).a;
        if ( kind == ${NUMBER}.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vWhat.y == ${KROSATAG}.0 || vWhat.y == ${X55}.0 ? vec3( 0.02 ) : vec3( 0.85 ), ink );
        else if ( vWhat.y == ${SJBLACK}.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.85 ), ink );   // (printed)
        else { diffuseColor.rgb = vec3( 0.01 ); shine += ( vWhat.y == ${KROSATAG}.0 ? vec3( 0.55, 0.95, 0.12 ) : vec3( 1.0, 0.5, 0.06 ) ) * ink; }
    } else if ( kind == ${FITTING}.0 ) diffuseColor.rgb = fitted( diffuseColor.rgb, vData.xy, vData.w );
    else if ( kind == ${HEAD}.0 ) {
        float on = 1.0;
        if ( vData.w > 0.5 ) diffuseColor.rgb = headlamp( vData.xy, min( uGlassLight, 1.0 ), on );
        if ( mod( vWhat.z, 2.0 ) > 0.5 ) shine += vec3( 1.7, 1.55, 1.2 ) * on;
    }
    else if ( kind == ${TAIL}.0 ) {
        float on = 1.0;
        if ( vData.w > 0.5 ) diffuseColor.rgb *= tailLamp( vData.xy, on );
        if ( mod( vWhat.z, 4.0 ) > 1.5 ) shine += vec3( 1.3, 0.05, 0.03 ) * on;
    }
    else if ( kind == ${INSIDE}.0 ) { if ( lamps ) shine += diffuseColor.rgb * vec3( 0.75, 0.66, 0.5 ); else diffuseColor.rgb *= 0.55; }
    else if ( kind == ${ROOM}.0 ) { vec3 n = inverseTransformDirection( normalize( vNormal ), viewMatrix ), c = room( diffuseColor.rgb, n ); shine += c * ( vWhat.y == ${LAMP}.0 ? vec3( 1.0 ) : roomLight( n ) ); diffuseColor.rgb = vec3( 0.0 ); }
    else if ( kind == ${RIBS}.0 && vWhat.y == ${BOX}.0 ) {
        float g = ( vSpot.x + vSpot.z ) * 3.6;
        diffuseColor.rgb *= mix( 0.62 + 0.46 * smoothstep( 0.14, 0.3, abs( fract( g ) - 0.5 ) ), 0.88, smoothstep( 0.25, 0.7, fwidth( g ) ) );
    } else if ( kind == ${RIBS}.0 ) diffuseColor.rgb *= 0.55 + 0.45 * smoothstep( 0.15, 0.5, abs( fract( vSpot.x * 11.0 ) - 0.5 ) );
    else if ( kind == ${STRIPES}.0 && vOn > 0.25 ) diffuseColor.rgb *= coils( vSpot );
    else if ( kind == ${STRIPES}.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012 ), clamp( 0.5 - ( abs( fract( ( vSpot.y + abs( vSpot.z ) ) * 9.0 ) - 0.5 ) - 0.25 ) / max( fwidth( vSpot.y ) * 9.0 + fwidth( vSpot.z ) * 9.0, 1e-4 ), 0.0, 1.0 ) );
}
#ifdef COAT
${NEARBY}
if ( vWhat.y == ${MATT}.0 && vWhat.x == ${PAINT}.0 ) diffuseColor.rgb = canvas( diffuseColor.rgb, vSpot );
if ( vWhat.y == ${BARK}.0 && vWhat.x == ${PAINT}.0 ) diffuseColor.rgb = bark( diffuseColor.rgb, vSpot );
if ( vWhat.x == ${PAINT}.0 && worn > 0.0 && vSpot.y < 1.3 ) diffuseColor.rgb = mix( diffuseColor.rgb, vOn > 0.75 ? wheel( diffuseColor.rgb ) : vOn < 0.25 ? underFloor( diffuseColor.rgb, vSpot ) : diffuseColor.rgb, worn );
#endif
${WORN}
`;

const GLOW = /* glsl */ `
#include <emissivemap_fragment>
float coat = 0.0;
#ifdef COAT
// what is painted (not logs or canvas, nor what is under the floor or between the cars, which is black and matt) has the cars' clear coat
if ( glassy < 1.0 && ( vWhat.x == ${PAINT}.0 || vWhat.x == ${MARK}.0 || vWhat.x == ${NUMBER}.0 || vWhat.x == ${WORD}.0 || vWhat.x == ${FITTING}.0 ) && vWhat.y != ${MATT}.0 && vWhat.y != ${BARK}.0 && ( vWhat.y > 0.5 || max( vColor.r, max( vColor.g, vColor.b ) ) > 0.09 ) ) {
    ${HOW_COATED}
    // less of the sky's light reaches it the nearer the ground
    diffuseColor.rgb *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.35, 1.5, vSpot.y ) );
    if ( coated > 0.0 ) {
        vec3 gv = normalize( vViewPosition );
        float gf = 1.0 - saturate( dot( normal, gv ) );
        coated *= ( 1.0 - glassy ) * ( 1.0 - min( 1.0, abs( vColor.a - 1.0 ) ) );
        ${COAT_ON}
    }
}
#endif
if ( glassy > 0.0 ) {
    ${DROPS('vSpot', '0.0', { to: PANE_DROPS, dn: `vec3( vColor.a < ${(ENDWAYS + 0.005).toFixed(3)} ? 1.0 : 0.0, 0.0, 0.5 )` })}
    vec3 sky = uSkyHorizon * uGlassLight, seen = vWhat.x == ${PANE}.0 && vData.z > 0.0 ? saloon( vSpot, normalize( vRay ), mod( vWhat.z, 8.0 ) > 3.5 ? 1.0 - 0.6 * min( uGlassLight, 1.0 ) : 0.0, sky ) : vec3( 0.02 ) + sky * 0.05;
    vec3 gv = normalize( vViewPosition );
    vec3 gr = inverseTransformDirection( reflect( -gv, normal ), viewMatrix );
    float gf = 0.04 + 0.96 * pow( 1.0 - saturate( dot( normal, gv ) ), 5.0 );
    vec3 gs = skyTo( gr.y );
    if ( vWhat.x == ${PANE}.0 && vWhat.y == ${X55}.0 ) { float day = min( uGlassLight, 1.0 ); seen *= 1.0 - 0.88 * day; gs *= 1.0 - 0.72 * day; }   // (dark glass, one long band with what is between)
    diffuseColor.rgb *= 1.0 - glassy;
    totalEmissiveRadiance += glassy * ( seen + gs * ( 0.06 + 0.5 * gf + 0.3 * bead ) * uGlassLight );
}
totalEmissiveRadiance += shine;
`;

function make() {
    const m = new MeshToonMaterial({ vertexColors: true, gradientMap: figureMaterial.gradientMap, toneMapped: false });
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, {
            kullerShade: { value: SHADE }, uFigureLight: figureLight, tAtlas: { value: atlas() },
            uGround: { value: ground }, ...skyUniforms(),
        });
        s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>\n${VERT}`)
            .replace('#include <color_vertex>', `#include <color_vertex>\n${SNOWED(BOGIE, WHEELS)}`)
            .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nif ( aKind.y > ${BOGIE}.0 - 0.5 ) objectNormal = bogieTurn( objectNormal, false );`)
            .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
if ( aKind.y > ${BOGIE}.0 - 0.5 ) transformed = bogieTurn( transformed, true );
else if ( aKind.y > ${LEAF}.0 - 0.5 ) {
    float side = sign( position.z ), open = side > 0.0 ? iMove.y : iMove.z;
    transformed += vec3( ( mod( aKind.z, 4.0 ) - 1.0 ) * aKind.w * 0.01 * smoothstep( 0.2, 1.0, open ), 0.0, side * 0.07 * smoothstep( 0.0, 0.25, open ) );
}
vWhat = vec4( aKind.x, aKind.y > ${LEAF}.0 - 0.5 && aKind.y < ${LEAF}.0 + 0.5 ? floor( aKind.z / 4.0 ) : aKind.z, iMove.w, iTrain.z );
vTurn = iMove.x * aData.w;
vOn = aKind.y > ${WHEELS}.0 - 0.5 ? 1.0 : aKind.y > ${BOGIE}.0 - 0.5 ? 0.5 : 0.0;
vData = aData;
// (an open door's leaf hangs before the car's side: nothing to look into, so its pane is dark glass)
if ( aKind.x == ${PANE}.0 && aKind.y > ${LEAF}.0 - 0.5 && aKind.y < ${LEAF}.0 + 0.5 && ( position.z > 0.0 ? iMove.y : iMove.z ) > 0.05 ) vData.z = -abs( vData.z );
vSpot = aKind.y > ${LEAF}.0 - 0.5 && aKind.y < ${LEAF}.0 + 0.5 ? position : transformed;   // (what is painted on a leaf goes with it)
#ifdef USE_INSTANCING
vRay = transformed - ( cameraPosition - instanceMatrix[ 3 ].xyz ) * mat3( instanceMatrix );
#endif`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nuniform float kullerShade;\nuniform vec3 uFigureLight;\n${SKY_IN_IT}\n${COAT}${FRAG}`)
            .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${UNDER_IT}`)
            .replace('#include <color_fragment>', COLOUR)
            .replace('#include <emissivemap_fragment>', GLOW)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.indirectDiffuse = diffuseColor.rgb * kullerShade;
#ifdef USE_FOG
reflectedLight.indirectDiffuse *= mix( uFigureLight, vec3( dot( uFigureLight, vec3( 0.4, 0.4, 0.2 ) ) ), 0.75 );   // (a train keeps its colours in the dark: most of the night's blue is left out)
reflectedLight.indirectDiffuse += diffuseColor.rgb * wxLampLight * ( 0.25 + 0.8 * coat );
#endif`);
    };
    m.customProgramCacheKey = () => 'train-19';
    return m;
}
let material: MeshToonMaterial | null = null;
/** Shared by every car of every train. Never dispose it. */
export const trainMaterial = () => material ??= make();
