// Shared materials for vegetation and street furniture.
//
// Lambert is cheap, but under this scene's lighting (ACES, exposure 0.5, weak hemisphere light,
// image-based light only reaches PBR materials) its shaded side goes nearly black. Vegetation
// therefore gets a patched Lambert: a sky-coloured ambient term (stronger on upward normals),
// fake translucency when the sun is behind the leaves, and on double-sided leaf cards the
// normal is NOT flipped for back faces, so the crown keeps its smooth spherical shading.
import { Color, DoubleSide, FrontSide, MeshDepthMaterial, MeshLambertMaterial, ShaderChunk, type Texture, type WebGLProgramParametersWithUniforms } from 'three';
import { plantLight, seasonLook, windSway } from '../../sky/materials.ts';
import { twigTexture } from './textures.ts';
import { seeThrough, type SeeHow } from '../seeThrough.ts';
import { BARS_GAP, BARS_U, NET_GAP, PICKET, PICKETS_GAP, PICKETS_U } from './barrierGeo.ts';

type Opts = { map?: Texture; alphaTest?: number; doubleSided?: boolean; ambient?: number; translucency?: number; color?: string; /** bends in the wind (a crown) */ sway?: boolean;
    /** cut away round the player when it stands between them and the camera, and how (world/seeThrough.ts) */ see?: SeeHow;
    /** its panes of iron bars and wire netting (barrierGeo.ts) are cut away between them */ bars?: boolean;
    /** a crown that follows the season: 'cards' (the leaf atlas; its pine third doesn't) or 'low' (the distant model) */ season?: 'cards' | 'low' };

const AMBIENT_SKY = new Color('#b9cfe6');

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
        if (o.season) seasonal(s, o.season);
        if (o.see) seeThrough(s, o.see);
        if (o.bars) barsOnly(s);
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
    m.customProgramCacheKey = () => `veg3:${ambient}:${trans}:${!!o.doubleSided}:${!!o.sway}:${o.season ?? ''}:${o.see ?? ''}:${o.bars ? 'bars' : ''}`;
    return m;
}

/** A broad-leaved crown through the year: each tree turns and sheds in its own time, its leaves
 *  turning into bare twigs on the same cards. */
function seasonal(s: WebGLProgramParametersWithUniforms, kind: 'cards' | 'low') {
    s.uniforms.uSeason = seasonLook;
    if (kind === 'cards') s.uniforms.uTwigs = { value: twigTexture };
    const cards = kind === 'cards' ? '1' : '0';
    s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uSeason;\nflat varying vec3 vTree;   // bare (0, 1), how much autumn, which colour')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
            float broad = 1.0;
            #if ${cards}
                broad = step(uv.x, 0.667);
            #endif
            vec2 at = vec2(0.0);
            #ifdef USE_INSTANCING
                at = instanceMatrix[3].xz;
            #endif
            float h1 = fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 91.37), h3 = fract(h1 * 337.1);
            vTree = broad * vec3(step(uSeason.x, h1 * 0.98 + 0.01), smoothstep(h2 * 0.55, h2 * 0.55 + 0.45, uSeason.y), h3);
            #if ${cards}
                // the solid core that fills a leafy crown would be a ball in a bare one
                if (vTree.x > 0.5 && uv.y > 0.1 && uv.y < 0.9) transformed = vec3(0.0, transformed.y, 0.0);
            #endif
        }`);
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uSeason;\nflat varying vec3 vTree;' + (kind === 'cards' ? '\nuniform sampler2D uTwigs;' : ''))
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
            float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
            vec3 turned = vTree.z < 0.45 ? vec3(1.9, 1.35, 0.22) : vTree.z < 0.75 ? vec3(2.0, 0.95, 0.2) : vTree.z < 0.9 ? vec3(1.7, 0.5, 0.18) : vec3(1.2, 1.05, 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, l * turned * 1.25, vTree.y * 0.9);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 1.16, 0.75), uSeason.z * step(0.001, vTree.z) * (1.0 - vTree.y));
            if (vTree.x > 0.5) {
                #if ${cards}
                    vec4 tw = texture2D(uTwigs, vec2(vMapUv.x * 3.0, vMapUv.y));
                    diffuseColor = vec4(tw.rgb, smoothstep(0.05, 0.4, tw.a));
                #else
                    // seen from far off, a bare crown is a brown haze
                    if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < 0.45) discard;
                    diffuseColor.rgb = vec3(0.2, 0.17, 0.15);
                #endif
            }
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
        }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        // (a wooden fence's pickets, wider than the gaps between them. A gap is open only while it is a good two pixels wide: narrower ones would be hit in
        // one picture and missed in the next, and blink. From there on what is seen through it is a darker tone, by how much of the pixel the gap takes)
        bool pickets = vBars.x > ${(PICKETS_U - 0.5).toFixed(1)};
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
        if ( !pickets && abs( vBars.x ) > ${(BARS_U - 0.5).toFixed(1)} && !( vBars.x > 0.0 ? onBar( barsAt.x, barsW.x, 0.14, 1e3 ) : onBar( barsAt.x, barsW.x, 0.05, 2.0 ) || onBar( barsAt.y, barsW.y, 0.05, 2.0 ) ) ) discard;`);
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
