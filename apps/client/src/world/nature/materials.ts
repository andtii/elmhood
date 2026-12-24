// Shared materials for vegetation and street furniture.
//
// Lambert is cheap, but under this scene's lighting (ACES, exposure 0.5, weak hemisphere light,
// image-based light only reaches PBR materials) its shaded side goes nearly black. Vegetation
// therefore gets a patched Lambert: a sky-coloured ambient term (stronger on upward normals),
// fake translucency when the sun is behind the leaves, and on double-sided leaf cards the
// normal is NOT flipped for back faces, so the crown keeps its smooth spherical shading.
import { DoubleSide, FrontSide, MeshDepthMaterial, MeshLambertMaterial, ShaderChunk, type Texture, type WebGLProgramParametersWithUniforms } from 'three';
import { AMBIENT_SKY, plantLight, seasonLook, windSway } from '../../sky/materials.ts';
import { twigTexture } from './textures.ts';
import { OAK_GLSL, TURNED, TURN_GLSL } from './turn.ts';
import { seeThrough, type SeeHow } from '../seeThrough.ts';
import { BARS_GAP, BARS_U, BLOCK_U, BOARD, BRICK_U, COPING_U, STONE_U, BOARDS_U, NET_GAP, PICKET, PICKETS_GAP, PICKETS_U, WOOD_U } from './barrierGeo.ts';

type Opts = { map?: Texture; alphaTest?: number; doubleSided?: boolean; ambient?: number; translucency?: number; color?: string; /** bends in the wind (a crown) */ sway?: boolean;
    /** cut away round the player when it stands between them and the camera, and how (world/seeThrough.ts) */ see?: SeeHow;
    /** its panes of iron bars and wire netting (barrierGeo.ts) are cut away between them */ bars?: boolean;
    /** follows the season: a crown of the leaf atlas (its conifers don't), or the solid far model of a leafy tree */ season?: 'cards' | 'far';
    /** a bush: bare it has boughs of its own (bush.ts), so its leaf cards go to nothing instead of turning into twigs; and one in five stays green */ bush?: boolean;
    /** clipped leaves (a hedge, a thuja): snow lies on its outermost ones down its sides too, most near the top; its map's green says how far out one is */ clipped?: boolean };

export function vegetationMaterial(o: Opts = {}) {
    const m = new MeshLambertMaterial({
        color: o.color ?? '#ffffff',
        map: o.map ?? null,
        alphaTest: o.alphaTest ?? 0,
        side: o.doubleSided ? DoubleSide : FrontSide,
        vertexColors: true,
    });
    const ambient = o.ambient ?? 0.55, trans = o.translucency ?? 0;
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
        s.uniforms.uAmbient = { value: AMBIENT_SKY.clone().multiplyScalar(ambient) };
        s.uniforms.uPlantLight = plantLight;
        s.uniforms.uTrans = { value: trans };
        if (o.season) seasonal(s, o.season, !!o.bush);
        if (o.see) seeThrough(s, o.see);
        if (o.bars) barsOnly(s);
        if (o.clipped || o.bush) snowInLeaves(s, o.clipped ? 'hedge' : o.map ? 'bush' : 'far');
        if (o.sway) {
            s.uniforms.uSway = windSway;
            s.vertexShader = s.vertexShader
                .replace('#include <common>', '#include <common>\nuniform vec2 uSway;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                #ifdef USE_INSTANCING
                {
                    // each tree in its own time; the top bends most, and the leaves flutter
                    float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
                    float bend = uSway.y * smoothstep(1.5, 14.0, position.y) * (0.6 + 0.4 * sin(uSway.x * 0.37 + ph));
                    transformed.x += bend * sin(uSway.x + ph);
                    transformed.z += bend * 0.7 * cos(uSway.x * 0.83 + ph * 1.7);
                    transformed += uSway.y * 0.12 * sin(uSway.x * 3.1 + position.yzx * 2.3 + ph);
                }
                #endif`);
        }
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uAmbient;\nuniform vec3 uPlantLight;\nuniform float uTrans;')
            .replace('#include <normal_fragment_begin>', o.doubleSided
                ? ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
                : '#include <normal_fragment_begin>')
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            {
                vec3 wn = inverseTransformDirection( normal, viewMatrix );
                reflectedLight.indirectDiffuse += diffuseColor.rgb * uAmbient * uPlantLight * ( 0.55 + 0.45 * wn.y );
                #if NUM_DIR_LIGHTS > 0
                    float back = max( dot( -normalize( vViewPosition ), directionalLights[ 0 ].direction ), 0.0 );
                    reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * uTrans * back * back * back * 0.3;
                #endif
            }`);
    };
    // distinct programs per option set
    m.customProgramCacheKey = () => `veg7:${ambient}:${trans}:${!!o.doubleSided}:${!!o.sway}:${o.season ?? ''}${o.bush ? 'bush' : ''}:${o.see ?? ''}:${o.bars ? 'bars' : ''}${o.clipped ? 'clipped' : ''}`;
    return m;
}

/** Snow in leaves that stay green: on the lighter ones, which are drawn farthest out, thick near the top and hardly any at the foot. How high up a pixel is its
 *  normal says: a hedge's side leans up a little more the nearer its top (hedgePiece; what faces up there has the weather's own snow, sky/worldShading.ts),
 *  an evergreen bush is round. That one's snow is all from here: the weather's laid a white ball in a green bowl. */
function snowInLeaves(s: WebGLProgramParametersWithUniforms, kind: 'hedge' | 'bush' | 'far') {
    // (how high up, 0..1, by the normal's y; how light a leaf is that has snow at the foot and at the top, and over how much it comes)
    const [high, foot, top, over] = kind === 'hedge' ? ['( up - 0.1 ) * 8.7', 0.42, 0.02, 0.16] : ['up * 0.8 + 0.25', 0.62, 0.14, 0.2];
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef WORLD_SHADING
        if ( uGround.x > 0.01${kind === 'hedge' ? '' : ' && vTree.z < 0.0'} ) {
            float up = inverseTransformDirection( normal, viewMatrix ).y, high = clamp( ${high}, 0.0, 1.0 );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.9, 0.89, 0.87 ), uGround.x * ${kind === 'far' ? '0.85 * high' : `smoothstep( 0.0, ${over}, sampledDiffuseColor.g - mix( ${foot}, ${top}, high * high ) )`} );
        }
        #endif`);
}

/** A broad-leaved crown through the year: each tree turns and sheds in its own time, its leaves
 *  turning into bare twigs on the same cards. A far one has its leaves and its bare boughs both (species.ts), and only the
 *  one or the other has any size: nothing is thrown away (`discard`) in its pixels. */
function seasonal(s: WebGLProgramParametersWithUniforms, kind: 'cards' | 'far', bush: boolean) {
    const cards = kind === 'cards';
    s.uniforms.uSeason = seasonLook;
    if (cards) s.uniforms.uTwigs = { value: twigTexture };
    s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uSeason;\nflat varying vec3 vTree;   // bare (0, 1), how much autumn, which colour')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
            float broad = ${cards ? 'step(uv.x, 0.5)' : 'step(abs(uv.x - 1.0), 0.5)'};
            vec2 at = vec2(0.0);
            #ifdef USE_INSTANCING
                at = instanceMatrix[3].xz;
            #endif
            ${TURN_GLSL}
            float bare = step(uSeason.x, h1 * 0.98 + 0.01), turns = smoothstep(h2 * 0.55, h2 * 0.55 + 0.45, uSeason.y), sheds = ${bush ? 'step(0.2, fract(h1 * 173.3))' : '1.0'};
            ${bush ? '' : `// (an oak says so in its v: species.ts)
            if (uv.y > ${cards ? '1.5' : '0.5'}) {
                ${OAK_GLSL}
                ${cards ? 'vMapUv.y -= 2.0;' : ''}
            }`}
            bare *= sheds;
            vTree = broad * vec3(bare, sheds * turns, ${bush ? 'mix(-1.0, h3, sheds)' : 'h3'});
            ${cards ? `// the solid core that fills a leafy crown would be a ball in a bare one
            if (vTree.x > 0.5${bush ? '' : ' && vMapUv.y > 0.1 && vMapUv.y < 0.9'}) transformed = vec3(0.0, transformed.y, 0.0);`
                : 'if (uv.x > 0.5 && (uv.x > 1.5) != (bare > 0.5)) transformed = vec3(0.0, transformed.y, 0.0);'}
        }`);
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uSeason;\nflat varying vec3 vTree;' + (cards ? '\nuniform sampler2D uTwigs;' : ''))
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
            float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
            vec3 turned = ${TURNED.map(([to, ...c], k) => (k < TURNED.length - 1 ? `vTree.z < ${to} ? ` : '') + `vec3(${c.map((v) => v.toFixed(2)).join(', ')})`).join(' : ')};
            diffuseColor.rgb = mix(diffuseColor.rgb, l * turned * 1.25, vTree.y * 0.9);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 1.16, 0.75), uSeason.z * step(0.001, vTree.z) * (1.0 - vTree.y));
            ${bush ? `if (vTree.z < 0.0) {
                diffuseColor.rgb *= vec3(0.6, 0.66, 0.62);   // (an evergreen is darker)
                #ifdef WORLD_SHADING
                wxSnow = 0.0;   // (snowInLeaves)
                #endif
            }` : ''}
            ${cards && !bush ? `if (vTree.x > 0.5) {
                vec4 tw = texture2D(uTwigs, vec2(vMapUv.x * 4.0, vMapUv.y));
                diffuseColor = vec4(tw.rgb, smoothstep(0.05, 0.4, tw.a));
            }` : ''}
        }`);
}

/** How much darker what is seen between two pickets is than the pickets, where the gap is too narrow to be open: so much between light ones.
 *  Between dark ones the garden behind is no darker than they are: less, the darker they are than GAP_LIGHT, down to a share of it. */
const GAP_DARK = 0.65, GAP_LIGHT = 0.2, GAP_LEAST = 0.25;

/** Cuts away what lies between the bars of a pane (its u from BARS_U on, in metres), and the wires of a net (from NET_U down); everything else lies
 *  between. Near by each is as thick as it is, farther off a pixel wide; where they would stand closer than three pixels every second goes, then
 *  every fourth; a net's wires are gone then, and its posts and top wire are left, as one sees it. So the far look is the fence's own and stays where it is as one walks by: a dither in the picture's pixels flickered. */
function barsOnly(s: WebGLProgramParametersWithUniforms) {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBars;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBars = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vBars;
        // is x on a bar? They stand in the middles from whole number to whole number, each this share of the way; a pixel is w wide. None is left
        // where more than so many have gone between each
        bool onBar( float x, float w, float bar, float most ) {
            float every = exp2( max( 0.0, ceil( log2( w * 3.0 ) ) ) );
            return every <= most && abs( fract( ( x - 0.5 ) / every + 0.5 ) - 0.5 ) * every < 0.5 * max( w, bar );
        }
        // how much of the way from 0 to x is gaps between pickets
        float gapsTo( float x ) {
            return ( floor( x + 0.5 ) + clamp( ( fract( x + 0.5 ) - 0.5 ) / ${(1 - PICKET).toFixed(2)}, -0.5, 0.5 ) ) * ${(1 - PICKET).toFixed(2)};
        }
        // the grain of wood: fine streaks along it (q: metres across and along), as far as a streak is wider than a pixel (px)
        float cellOf( vec2 c ) { vec3 p = fract( c.xyx * 0.1031 ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
        // stones or bricks in courses, each as large as size with its joint (m), their ends a bond apart: x how light, no two alike; y how much of the pixel is joint. px: how large a pixel is across and up
        vec2 courses( vec2 q, vec2 size, float joint, float uneven, vec2 px ) {
            float row = floor( q.y / size.y ), own = cellOf( vec2( row, 3.0 ) );
            float wide = size.x * ( 1.0 + uneven * ( own - 0.5 ) ), at = q.x / wide + 0.5 * mod( row, 2.0 ) + uneven * own;
            vec2 d = vec2( 0.5 - abs( fract( at ) - 0.5 ), 0.5 - abs( fract( q.y / size.y ) - 0.5 ) ) * vec2( wide, size.y ), w = max( px, vec2( 1e-4 ) );
            vec2 seen = 1.0 - smoothstep( vec2( 0.3 ), vec2( 0.8 ), w / size );
            vec2 gap = clamp( ( 0.5 * joint - d ) / w + 0.5, 0.0, 1.0 ) * min( vec2( 1.0 ), joint / w ) * seen;
            return vec2( cellOf( vec2( floor( at ), row + 11.0 ) ) - 0.5, max( gap.x * seen.y, gap.y ) ) * vec2( min( seen.x, seen.y ), 1.0 );
        }
        float grainOf( vec2 q, float px ) {
            float near = 1.0 - smoothstep( 0.4, 1.2, px / 0.011 );
            if ( near <= 0.0 ) return 1.0;
            vec2 g = vec2( q.x / 0.011, q.y / 0.32 ), c = floor( g ), f = g - c;
            f.y = f.y * f.y * ( 3.0 - 2.0 * f.y );
            float n = mix( mix( cellOf( c ), cellOf( c + vec2( 1.0, 0.0 ) ), f.x ), mix( cellOf( c + vec2( 0.0, 1.0 ) ), cellOf( c + vec2( 1.0, 1.0 ) ), f.x ), f.y );
            return 1.0 + near * 0.3 * ( n - 0.55 );
        }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        // (a wooden fence's pickets, wider than the gaps between them. A gap is open only while it is a good two pixels wide: narrower ones would be hit in
        // one picture and missed in the next, and blink. From there on what is seen through it is a darker tone, by how much of the pixel the gap takes)
        bool walls = vBars.x > ${(STONE_U - 0.5).toFixed(1)}, boards = !walls && vBars.x > ${(BOARDS_U - 0.5).toFixed(1)}, pickets = !walls && !boards && vBars.x > ${(PICKETS_U - 0.5).toFixed(1)};
        float picketAt = ( vBars.x - ${PICKETS_U.toFixed(1)} ) / ${PICKETS_GAP.toFixed(3)}, picketW = max( fwidth( picketAt ), 1e-4 );
        if ( pickets ) {
            if ( picketW < ${((1 - PICKET) / 2).toFixed(3)} && abs( fract( picketAt ) - 0.5 ) > ${(PICKET / 2).toFixed(3)} ) discard;
            float wide = 1.5 * picketW;
            float gapDark = ${GAP_DARK.toFixed(2)};
            #ifdef USE_COLOR
                gapDark *= clamp( dot( vColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) / ${GAP_LIGHT.toFixed(2)}, ${GAP_LEAST.toFixed(2)}, 1.0 );
            #endif
            diffuseColor.rgb *= 1.0 - gapDark * ( gapsTo( picketAt + 0.5 * wide ) - gapsTo( picketAt - 0.5 * wide ) ) / wide;
        }
        // (a net's wires go up both ways)
        vec2 barsAt = vBars.x > 0.0 ? vec2( ( vBars.x - ${BARS_U.toFixed(1)} ) / ${BARS_GAP.toFixed(3)} ) : vec2( vBars.x + vBars.y, vBars.x - vBars.y ) / ${NET_GAP.toFixed(3)};
        vec2 barsW = max( fwidth( barsAt ), vec2( 1e-4 ) );
        if ( !walls && !pickets && !boards && abs( vBars.x ) > ${(BARS_U - 0.5).toFixed(1)} && !( vBars.x > 0.0 ? onBar( barsAt.x, barsW.x, 0.14, 1e3 ) : onBar( barsAt.x, barsW.x, 0.05, 2.0 ) || onBar( barsAt.y, barsW.y, 0.05, 2.0 ) ) ) discard;
        // wood: each board and picket a little lighter or darker than the next, damp and dark at its foot, a joint between boards, and the grain near by
        float woodPx = fwidth( vBars.x ), boardAt = ( vBars.x - ${BOARDS_U.toFixed(1)} ) / ${BOARD.toFixed(3)};
        if ( walls ) {
            float kind = floor( vBars.x / 1000.0 ) * 1000.0;
            vec2 q = vec2( vBars.x - kind, vBars.y + 2.0 ), px = vec2( woodPx, fwidth( vBars.y ) );
            float tone = 1.0, near = 1.0 - smoothstep( 0.006, 0.03, max( px.x, px.y ) );
            vec2 c = vec2( 0.0 );
            if ( kind == ${STONE_U.toFixed(1)} ) { c = courses( q, vec2( 0.46, 0.23 ), 0.022, 0.7, px ); tone = 0.72 + 0.3 * c.x; }
            else if ( kind == ${BRICK_U.toFixed(1)} ) { c = courses( q, vec2( 0.25, 0.077 ), 0.011, 0.0, px ); tone = 0.98 + 0.26 * c.x; }
            else if ( kind == ${BLOCK_U.toFixed(1)} ) { c = courses( q, vec2( 0.4, 0.2 ), 0.012, 0.0, px ); tone = 0.98 + 0.12 * c.x; }
            else if ( kind == ${COPING_U.toFixed(1)} ) { c = courses( vec2( q.x, 0.5 ), vec2( 1.0, 1.0 ), 0.012, 0.0, vec2( px.x, 1e-4 ) ); tone = 1.0 + 0.1 * c.x; }
            tone *= 1.0 - 0.42 * c.y;
            // rough near by, and dark with earth and moss at its foot
            if ( near > 0.0 ) tone *= 1.0 + 0.16 * near * ( cellOf( floor( q * 90.0 ) ) - 0.5 );
            diffuseColor.rgb *= tone * mix( vec3( 0.7, 0.74, 0.66 ), vec3( 1.0 ), smoothstep( -0.02, 0.3, vBars.y ) );
        } else if ( pickets || boards ) {
            float at = boards ? boardAt : picketAt, wide = woodPx / ( boards ? ${BOARD.toFixed(3)} : ${PICKETS_GAP.toFixed(3)} ), one = cellOf( vec2( floor( at ), 7.0 ) );
            float tone = 1.0 + 0.26 * ( one - 0.5 ) * ( 1.0 - smoothstep( 0.35, 0.9, wide ) );
            tone *= grainOf( vec2( vBars.x, vBars.y + 9.0 * one ), woodPx ) * mix( 0.78, 1.0, smoothstep( 0.05, 0.4, vBars.y ) );
            // (a joint as wide as it is, or a pixel and paler; far off a tone of its own)
            if ( boards ) tone *= 1.0 - 0.6 * mix( clamp( ( 0.035 - 0.5 + abs( fract( at ) - 0.5 ) ) / max( wide, 1e-4 ) + 0.5, 0.0, 1.0 ) * min( 1.0, 0.07 / max( wide, 1e-4 ) ), 0.07, smoothstep( 0.35, 0.9, wide ) );
            diffuseColor.rgb *= tone;
        } else if ( vBars.x > ${(WOOD_U - 0.5).toFixed(1)} && vBars.x < ${(BARS_U - 0.5).toFixed(1)} )
            diffuseColor.rgb *= grainOf( vBars, woodPx ) * ( 0.93 + 0.14 * cellOf( vec2( floor( vBars.y / 8.0 ), 3.0 ) ) );`);
}

/** Plain vertex-coloured material for man-made things (lamps, signs, benches, fences): cut away round the player. */
export function propMaterial(ambient = 0.4, bars = false) {
    return vegetationMaterial({ ambient, see: 'pixel', bars });
}

/** The shadows of a mesh with panes of bars in it: the posts and the rails throw theirs, the bars are too thin for the map to hold; pickets throw one shadow together. */
export function barsShadow() {
    const m = new MeshDepthMaterial();
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nif ( abs( uv.x ) > ${(BARS_U - 0.5).toFixed(1)} && uv.x < ${(PICKETS_U - 0.5).toFixed(1)} ) transformed = vec3( 0.0 );`); };
    m.customProgramCacheKey = () => 'bars-shadow';
    return m;
}
