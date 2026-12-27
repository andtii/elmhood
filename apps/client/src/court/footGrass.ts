// Football's grass during a match: one surface in the pitch's own metres (x along, z across), drawn by one
// shader: mown stripes that shift with where one looks from, blades, worn earth before the goals, and chalk
// lines sharp at every distance. Nothing is painted ahead: the blades are the town's own (ground/textures.ts).
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { goalX, type TeamRules } from '@elmhood/sports';
import { detailTexture, macroTexture } from '../world/ground/textures.ts';
import { LITE } from '../device.ts';
import { APRON, outline } from './build.ts';

/** Stripes along the pitch, how wide a chalk line is, how far in from the boards the touchline runs (m). */
const STRIPE = 2.5, CHALK = 0.09, TOUCH_IN = 0.38;

/** The marks before a goal, sized to the pitch: the penalty area's depth and half width, the goal area's, the spot. */
export function marks(r: TeamRules) {
    const depth = Math.min(6, r.len * 0.15);
    return { depth, half: Math.min(r.wid - 2, r.goalW + 8) / 2, small: Math.min(2, r.len * 0.05), smallHalf: r.goalW / 2 + 1, spot: depth * 0.75, circle: Math.min(3.5, r.wid * 0.15) };
}

const f = (n: number) => n.toFixed(4);

export function turf(r: TeamRules, down: number): Mesh<BufferGeometry, MeshStandardMaterial> {
    const edge = outline(r, APRON), pos: number[] = [], nor: number[] = [];
    edge.forEach((a, i) => {
        const b = edge[(i + 1) % edge.length]!;
        pos.push(0, 0, 0, b[0], 0, b[1], a[0], 0, a[1]);
        for (let k = 0; k < 3; k++) nor.push(0, 1, 0);
        // the bank down to the ground round it
        const w = 1.8, l = Math.hypot(a[0], a[1]), q = Math.hypot(b[0], b[1]);
        const oa = [a[0] * (1 + w / l), a[1] * (1 + w / l)] as const, ob = [b[0] * (1 + w / q), b[1] * (1 + w / q)] as const;
        pos.push(a[0], 0, a[1], b[0], 0, b[1], ob[0], down, ob[1], a[0], 0, a[1], ob[0], down, ob[1], oa[0], down, oa[1]);
        for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    const m = marks(r), gx = goalX(r, 0);
    const mat = new MeshStandardMaterial({ roughness: 0.92 });
    mat.onBeforeCompile = (s) => {
        s.uniforms.uDetail = { value: detailTexture() };
        s.uniforms.uMacro = { value: macroTexture() };
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vAt;\nvarying vec2 vEye;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vAt = position.xz;
                vEye = ( ( vec4( cameraPosition - modelMatrix[ 3 ].xyz, 0.0 ) ) * modelMatrix ).xz - position.xz;`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform sampler2D uDetail;
                uniform sampler2D uMacro;
                varying vec2 vAt;
                varying vec2 vEye;
                float boxAt( vec2 p, vec2 b, float c ) { vec2 q = abs( p ) - b + c; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - c; }`)
            .replace('#include <color_fragment>', `#include <color_fragment>
            {
                vec2 p = vAt;
                float px = max( length( dFdx( p ) ), length( dFdy( p ) ) );
                float edge = boxAt( p, vec2( ${f(r.len / 2)}, ${f(r.wid / 2)} ), ${f(r.corner)} );
                vec4 near = texture2D( uDetail, p * 0.31 ), wide = texture2D( uDetail, p.yx * 0.071 + 0.37 ), soft = texture2D( uMacro, p * 0.021 + 0.2 );
                float blade = near.a;
                ${LITE ? '' : '// lit from one side: the difference to a step beside it\n blade += ( near.a - texture2D( uDetail, p * 0.31 + vec2( 0.0035, 0.0025 ) ).a ) * 0.9;'}
                // mown to and fro: lying away from whoever looks it is pale, towards them dark
                float band = p.x / ${f(STRIPE)}, side = abs( fract( band * 0.5 ) - 0.5 ) * 4.0 - 1.0, wPx = px / ${f(STRIPE)} * 2.0 + 0.03;
                float mown = clamp( side / wPx, -1.0, 1.0 ) * step( edge, 0.0 );
                float lean = mown * ( 0.35 + 0.65 * abs( normalize( vEye + 1e-4 ).y ) );
                vec3 grass = mix( vec3( 0.050, 0.205, 0.034 ), vec3( 0.105, 0.335, 0.052 ), 0.5 + 0.4 * lean );
                grass *= ( 0.42 + 0.72 * blade + 0.5 * wide.a ) * ( 0.86 + 0.28 * soft.r );
                grass *= mix( vec3( 0.93, 1.0, 1.02 ), vec3( 1.16, 1.02, 0.84 ), smoothstep( 0.35, 0.7, soft.g ) );
                // longer and darker outside the boards
                grass *= mix( 1.0, mix( 0.74, 1.16, smoothstep( 0.1, 1.8, edge ) ), smoothstep( 0.0, 0.05, edge ) );
                // trodden down before the goals and at the kick-off spot, in patches
                float a = ${f(gx)} - abs( p.x );
                float trod = max( 1.0 - length( vec2( ( a - 0.7 ) / 2.3, p.y / 2.7 ) ), 0.75 - length( p ) / 1.7 );
                float bare = smoothstep( 0.38, 1.0, trod + ( wide.a - 0.45 ) * 1.1 + ( soft.b - 0.5 ) * 0.7 );
                vec3 earth = vec3( 0.165, 0.128, 0.060 ) * ( 0.6 + 0.8 * near.b );
                grass = mix( grass, mix( grass * vec3( 1.3, 1.02, 0.9 ), earth, 0.8 ), bare * 0.8 );
                // chalk
                float d = abs( edge + ${f(TOUCH_IN)} );
                d = min( d, abs( length( p ) - ${f(m.circle)} ) );
                d = min( d, edge < -${f(TOUCH_IN)} ? abs( p.x ) : 9.0 );
                d = min( d, length( p ) - 0.1 );
                vec2 q = vec2( a - ${f(m.depth / 2)}, p.y );
                d = min( d, abs( boxAt( q, vec2( ${f(m.depth / 2)}, ${f(m.half)} ), 0.0 ) ) );
                d = min( d, abs( boxAt( vec2( a - ${f(m.small / 2)}, p.y ), vec2( ${f(m.small / 2)}, ${f(m.smallHalf)} ), 0.0 ) ) );
                d = min( d, length( vec2( a - ${f(m.spot)}, p.y ) ) - 0.07 );
                d = min( d, a > ${f(m.depth)} ? abs( length( vec2( a - ${f(m.spot)}, p.y ) ) - 2.6 ) : 9.0 );
                float line = clamp( ( ${f(CHALK / 2)} - d ) / max( px, 1e-4 ) + 0.5, 0.0, 1.0 ) * min( 1.0, ${f(CHALK * 1.4)} / px );
                line *= 0.72 + 0.4 * smoothstep( 0.3, 0.6, blade ) - 0.35 * bare;
                diffuseColor.rgb = mix( grass, vec3( 0.86, 0.88, 0.80 ), clamp( line, 0.0, 0.94 ) );
                // in the boards' shade
                diffuseColor.rgb *= 1.0 - 0.38 * exp( -abs( edge ) * 4.5 );
                #ifdef WORLD_SHADING
                wxSnow = mix( 0.22, 1.0, smoothstep( 0.0, 0.3, edge ) ); // (cleared for the match)
                #endif
            }`);
    };
    mat.customProgramCacheKey = () => `elmhood-foot-grass-${LITE}-${r.len}-${r.wid}`;
    const mesh = new Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
}
