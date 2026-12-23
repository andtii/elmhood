// The material of a bare tree's twigs (bare.ts): each a slender triangle that turns its flat side to the camera, about as wide in the picture as it is, but
// never so thin that it flickers. Solid: no picture, and nothing thrown away (`discard`), so a crown of them costs a graphics card less than one of leaf cards.
import { MeshLambertMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { vegetationMaterial } from './materials.ts';
import { TURN_GLSL } from './turn.ts';
import { barkTexture } from './textures.ts';
import { seeThrough } from '../seeThrough.ts';

/** Half as wide as this times its distance a twig is at least: about half a point of a tablet's picture. */
const LEAST = 0.00045;

/** Each tree is twisted round its trunk by its place, more the higher up, so that two of a kind side by side aren't twins: the wood and the twigs alike. */
const TWIST = `mat3 twisted = mat3( 1.0 );
                #ifdef USE_INSTANCING
                {
                    vec2 at = instanceMatrix[ 3 ].xz;
                    ${TURN_GLSL}
                    float a = ( h1 + h2 * 0.2 - 0.6 ) * 0.26 * max( 0.0, position.y - 1.5 ), c = cos( a ), s = sin( a );
                    twisted = mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c );
                }
                #endif`;

/** The bark of a bare tree's trunk and boughs: the trunks' own, twisted as its twigs are. */
export function boughMaterial(): MeshLambertMaterial {
    const m = vegetationMaterial({ map: barkTexture, ambient: 0.6, see: 'pixel' }) as MeshLambertMaterial, before = m.onBeforeCompile;
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, r) => {
        before.call(m, s, r);
        s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `${TWIST}\n#include <beginnormal_vertex>\nobjectNormal = twisted * objectNormal;`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = twisted * transformed;');
    };
    m.customProgramCacheKey = () => 'bough1';
    return m;
}

export function twigMaterial(): MeshLambertMaterial {
    const m = vegetationMaterial({ ambient: 0.6, translucency: 0.15, doubleSided: true, sway: true }) as MeshLambertMaterial, before = m.onBeforeCompile;
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, r) => {
        before.call(m, s, r);
        seeThrough(s, 'sink');
        s.vertexShader = s.vertexShader
            // (a corner's normal is the way its twig goes; it is lit from above, as much as it lies level; whoever sees it from below sees its underside, where
            // no snow lies)
            .replace('#include <beginnormal_vertex>', `${TWIST}
                float sky = 0.6;
                #ifdef USE_INSTANCING
                {
                    vec3 to = cameraPosition - ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
                    float far = length( to );
                    sky = uv.y * ( 0.36 + 0.62 * smoothstep( -0.75, 0.0, to.y / far ) ) * mix( 0.6, 1.0, smoothstep( 4.0, 11.0, far ) );
                }
                #endif
                vec3 objectNormal = vec3( normalize( position.xz + 1e-3 ) * sqrt( 1.0 - sky * sky ), sky ).xzy;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                transformed = twisted * transformed;
                #ifdef USE_INSTANCING
                {
                    mat3 turned = mat3( instanceMatrix );
                    vec3 there = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz, size2 = vec3( dot( turned[ 0 ], turned[ 0 ] ), dot( turned[ 1 ], turned[ 1 ] ), dot( turned[ 2 ], turned[ 2 ] ) );
                    vec3 eye = ( ( cameraPosition - there ) * turned ) / size2, side = cross( twisted * normal, eye );
                    float off = length( cameraPosition - there ), wide = abs( uv.x );
                    if ( wide > 0.0 ) transformed += normalize( side + vec3( 1e-5, 0.0, 0.0 ) ) * sign( uv.x ) * max( wide, ${LEAST} * off / sqrt( size2.x ) ) * ( 1.0 - seeSunk( there ) );
                }
                #endif`);
    };
    m.customProgramCacheKey = () => 'twig9';
    return m;
}
