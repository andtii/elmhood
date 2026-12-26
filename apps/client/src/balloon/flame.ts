// A burner's flame: two tongues side by side, blue where the gas comes out, white and yellow within and orange outside, torn upwards.
// Looked through step by step in a cylinder round it, so it is right from the side and from straight under it, where the riders
// stand. One material for the balloon people ride and, `many`, for all those that go with it and burn just now.
import { BackSide, CylinderGeometry, ShaderMaterial, type BufferGeometry } from 'three';
import { LITE } from '../device.ts';
import { burner } from './cloth.ts';
import { FLAME } from './model.ts';

/** How wide and how high the cylinder is (m), its foot where the gas comes out. */
const R = 0.62, H = 3.5;
export const flameHull = (sides = 14): BufferGeometry => new CylinderGeometry(R, R, H, sides, 1).translate(FLAME[0], FLAME[1] + H / 2, FLAME[2]);

const VERT = /* glsl */`
varying vec3 vAt; varying vec3 vEye; varying float vFire, vSeed;
#ifdef MANY
    attribute vec4 iAt; attribute vec3 iHow;
#else
    uniform float uFire;
#endif
void main() {
    vec3 p = position;
    vec4 foot = vec4( ${FLAME.map((n) => n.toFixed(3)).join(', ')}, 0.0 );
    #ifdef MANY
        vFire = iHow.z; vSeed = iAt.y;
        vec3 w = vec3( p.x * iHow.x + p.z * iHow.y, p.y, p.z * iHow.x - p.x * iHow.y ) * iAt.w + iAt.xyz, e = ( cameraPosition - iAt.xyz ) / iAt.w;
        vEye = vec3( e.x * iHow.x - e.z * iHow.y, e.y, e.z * iHow.x + e.x * iHow.y ) - foot.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
    #else
        vFire = uFire; vSeed = 0.0;
        vec4 w = modelMatrix * vec4( p, 1.0 );
        vEye = transpose( mat3( modelMatrix ) ) * ( cameraPosition - modelMatrix[ 3 ].xyz ) - foot.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
    #endif
    vAt = p - foot.xyz;
}`;
const FRAG = /* glsl */`
uniform float uTime, uDark;
varying vec3 vAt; varying vec3 vEye; varying float vFire, vSeed;
/** Torn gas rising: x, z how far it is blown aside, y how it swells. */
vec3 torn( vec3 p, float t ) {
    vec3 q = p * vec3( 5.0, 2.6, 5.0 ) - vec3( 0.0, t * 9.0, 0.0 );
    vec3 a = sin( q.yzx * 1.3 + q.zxy + vec3( 0.0, 2.1, 4.2 ) );
    return a + 0.55 * sin( q.zxy * 2.7 + a * 1.6 - vec3( t * 7.0, 0.0, 0.0 ) );
}
void main() {
    vec3 way = normalize( vAt - vEye );
    // where the look goes into the cylinder: this is its far side
    float a = max( dot( way.xz, way.xz ), 1e-6 ), b = dot( vEye.xz, way.xz ), c = dot( vEye.xz, vEye.xz ) - ${(R * R).toFixed(4)};
    float in1 = ( - b - sqrt( max( b * b - a * c, 0.0 ) ) ) / a, out1 = dot( vAt - vEye, way );
    float slab = way.y > 0.0 ? - vEye.y / max( way.y, 1e-5 ) : ( ${H.toFixed(2)} - vEye.y ) / min( way.y, - 1e-5 );
    in1 = max( max( in1, slab ), 0.0 );
    float len = max( out1 - in1, 0.0 ), stride = len / float( STEPS );
    float t = uTime + vSeed, high = ${(H * 0.93).toFixed(2)} * ( 0.35 + 0.65 * vFire );
    float jitter = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    vec3 sum = vec3( 0.0 ); float left = 1.0;
    for ( int i = 0; i < STEPS; i ++ ) {
        vec3 p = vEye + way * ( in1 + ( float( i ) + jitter ) * stride );
        float h = p.y / high;
        if ( h < 0.0 || h > 1.0 ) continue;
        vec3 n = torn( p, t );
        p.xz += n.xz * 0.075 * smoothstep( 0.05, 0.8, h );
        // two jets, one flame farther up
        float r = length( vec2( abs( p.x ) - 0.17 * ( 1.0 - smoothstep( 0.05, 0.6, h ) ), p.z ) );
        float w = mix( 0.055, 0.3, smoothstep( 0.0, 0.42, h ) ) * ( 1.0 - smoothstep( 0.42, 1.02, h + 0.1 * n.y ) );
        float core = 1.0 - smoothstep( 0.0, max( w, 0.001 ), r ), d = smoothstep( 0.0, 0.55, core ) * smoothstep( 0.004, 0.06, w );
        if ( d <= 0.0 ) continue;
        vec3 hue = mix( vec3( 1.0, 0.26, 0.035 ), vec3( 1.0, 0.72, 0.3 ), smoothstep( 0.15, 0.85, core ) );
        hue = mix( vec3( 0.16, 0.36, 1.0 ), hue, smoothstep( 0.02, 0.17, h + 0.1 * core ) );
        float took = 1.0 - exp( - d * stride * mix( 5.5, 7.5, core ) );
        sum += left * took * hue * mix( 1.25, 2.3, core ); left *= 1.0 - took * 0.8;
    }
    float k = smoothstep( 0.0, 0.25, vFire );
    sum *= k;
    sum = 1.0 - exp( - sum * 1.35 );
    // (in the dark it is all light; by day it also covers what is behind it)
    gl_FragColor = vec4( sum, ( 1.0 - left ) * k * mix( 0.85, 0.35, uDark ) );
    #include <colorspace_fragment>
}`;

export function flameMaterial(many: boolean): ShaderMaterial {
    return new ShaderMaterial({
        name: many ? 'balloons-flames' : 'balloon-flame', vertexShader: VERT, fragmentShader: FRAG, side: BackSide, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false,
        defines: { STEPS: LITE ? (many ? 7 : 12) : many ? 12 : 20, ...(many ? { MANY: '' } : {}) }, uniforms: { uTime: burner.time, uDark: burner.dark, uFire: burner.fire },
    });
}
