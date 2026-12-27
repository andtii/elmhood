// The trails' ground: a mesh of rows of points laid along them (`Laid`), each knowing where on the trail it is, and the
// material that makes packed dirt of it: a worn line down the middle, tyre marks, stones and roots' shadows with a relief
// of their own. It belongs to the hill it lies on: its earth has the grain of the ground round it, its edges and the backs of its
// banks and kickers are the hill's own grass (the terrain's colour there, and its shader), growing in over the dirt in clumps.
// In the snow the same trail is packed snow with ruts in it.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshStandardMaterial } from 'three';
import { seasonLook } from '../sky/materials.ts';
import { TERRAIN_FRAG } from '../world/ground/materials.ts';
import { DETAIL_PERIOD, detailTexture, macroTexture, snowTexture } from '../world/ground/textures.ts';

/** A point laid: where (x, y, z), how far across from the trail's middle and along it (m), how far in from where it ends in the grass
 *  (m; RIMLESS: nowhere near), and how much grass has grown over it (0..1). */
export type LaidPoint = readonly [x: number, y: number, z: number, across: number, along: number, rim: number, grown: number];
export const RIMLESS = 9;

/** Triangles between rows of points, for the drawing and for what is solid. */
export class Laid {
    private readonly pos: number[] = [];
    private readonly led: number[] = [];
    private readonly idx: number[] = [];

    /** Rows of equally many points: a face between each two rows. */
    rows(rows: readonly (readonly LaidPoint[])[]) {
        const from = this.pos.length / 3, n = rows[0]?.length ?? 0;
        for (const r of rows) for (const p of r) { this.pos.push(p[0], p[1], p[2]); this.led.push(p[3], p[4], p[5], p[6]); }
        for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) {
            const a = from + i * n + k, b = a + n;
            this.idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }

    /** `grass`: what the ground is painted at (x, z), linear. */
    geometry(grass: (x: number, z: number) => readonly [number, number, number]): BufferGeometry {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('aLed', new Float32BufferAttribute(this.led, 4));
        const green = new Float32Array(this.pos.length);
        for (let i = 0; i < green.length; i += 3) green.set(grass(this.pos[i]!, this.pos[i + 2]!), i);
        g.setAttribute('aGrass', new Float32BufferAttribute(green, 3));
        g.setIndex(this.idx);
        g.computeVertexNormals();
        return g;
    }

    trimesh() { return this.idx.length ? { vertices: new Float32Array(this.pos), indices: new Uint32Array(this.idx) } : null; }
}

const NOISE = /* glsl */ `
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

/** The trails' material; `snow` 0..1 is set by who draws it. */
export function ledMaterial() {
    const snow = { value: 0 };
    const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, side: DoubleSide, transparent: true, alphaTest: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });
    m.defines = { ...m.defines, SNOW_DRIFTS: '' };   // (as the ground beside it has)
    m.onBeforeCompile = (s) => {
        s.uniforms.uLedSnow = snow;
        s.uniforms.uDetail = { value: detailTexture() };
        s.uniforms.uMacro = { value: macroTexture() };
        s.uniforms.tDrifts = { value: snowTexture() };
        s.uniforms.uSeason = seasonLook;
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 aLed;\nattribute vec3 aGrass;\nvarying vec4 vLed;\nvarying vec3 vGrass;\nvarying vec2 vWxz;\nvarying vec2 vLedAt;\nvarying float vLedUp;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLed = aLed; vGrass = aGrass; vWxz = ( modelMatrix * vec4( transformed, 1.0 ) ).xz; vLedUp = normal.y; vLedAt = position.xz + position.y * vec2( 0.8, 0.6 );');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nvarying vec4 vLed;\nvarying vec3 vGrass;\nvarying vec2 vWxz;\nvarying vec2 vLedAt;\nvarying float vLedUp;\nuniform sampler2D uDetail, uMacro;\nuniform vec4 uSeason;\nuniform float uLedSnow;\nfloat ledHigh, ledNear, ledDamp, ledBare;\n${NOISE}`)
            .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
            diffuseColor.rgb = vGrass;
            ${TERRAIN_FRAG}
            {
                vec3 grassy = diffuseColor.rgb;
                vec4 t1 = texture2D( uDetail, vWxz * ${(1 / DETAIL_PERIOD).toFixed(4)} ), t2 = texture2D( uDetail, vWxz * 0.0613 + vec2( 0.37, 0.71 ) );
                vec2 p = vLedAt;
                float across = vLed.x, along = vLed.y;
                ledNear = 1.0 - smoothstep( 14.0, 34.0, vViewPosition.z );
                float broad = ledNoise( p * 0.55 ), mid = ledNoise( p * 2.3 + 9.0 ), fine = ledNoise( p * 11.0 );
                float clump = 0.55 * t1.a + 0.45 * t2.a - 0.5;
                // the line everybody rides wanders a little
                float line = across - 0.22 * ( ledNoise( vec2( along * 0.16, 3.0 ) - 0.5 ) - 0.25 );
                float worn = exp( - line * line * 9.0 );
                // two tyres' marks beside each other, knobs across them
                float lane = min( abs( line - 0.07 ), abs( line + 0.11 ) );
                float knob = smoothstep( 0.028, 0.012, lane ) * step( 0.42, fract( along * 14.0 + abs( line ) * 9.0 ) ) * ledNear;
                float shade, shade2;
                float stones = ledStone( p * 5.0, 0.13 * ( 1.0 - 0.8 * worn ), shade ), grit = ledStone( p * 17.0 + 4.0, 0.2 * ( 1.0 - 0.6 * worn ), shade2 ) * ledNear;
                // (none on what is steep: they would be drawn out down it)
                float flat_ = smoothstep( 0.72, 0.88, vLedUp );
                stones *= flat_; grit *= flat_;
                ledDamp = smoothstep( 0.58, 0.8, broad ) * ( 1.0 - uLedSnow );

                vec3 dirt = mix( vec3( 0.22, 0.142, 0.075 ), vec3( 0.36, 0.255, 0.145 ), 0.2 + 0.5 * mid + 0.3 * fine );
                dirt = mix( dirt, vec3( 0.43, 0.325, 0.2 ), worn * 0.5 );
                dirt *= ( 0.6 * t1.r + 0.4 * t2.r ) * 2.0 * ( 0.84 + 0.32 * texture2D( uMacro, vWxz * 0.013 ).r );
                dirt = mix( dirt, vec3( 0.115, 0.066, 0.036 ), ledDamp * 0.7 );
                dirt = mix( dirt, mix( vec3( 0.2, 0.165, 0.13 ), vec3( 0.38, 0.335, 0.28 ), fract( shade * 9.0 ) ), smoothstep( 0.0, 0.25, stones ) );
                dirt = mix( dirt, mix( vec3( 0.17, 0.115, 0.07 ), vec3( 0.42, 0.33, 0.23 ), fract( shade2 * 9.0 ) ), smoothstep( 0.1, 0.4, grit ) );
                dirt *= 1.0 - 0.2 * knob;

                vec3 packed = mix( vec3( 0.72, 0.79, 0.88 ), vec3( 0.93, 0.95, 0.98 ), 0.35 + 0.65 * mid );
                packed = mix( packed, vec3( 0.6, 0.7, 0.83 ), worn * 0.6 );
                packed = mix( packed, vec3( 0.42, 0.32, 0.23 ), smoothstep( 0.62, 0.85, broad * 0.6 + fine * 0.45 ) * worn * 0.5 );
                packed *= 1.0 - 0.14 * knob;

                // the hill's grass: over the back of a bank and a kicker's sides, in over the edges in clumps, a tuft here and there beside the line
                float bare = 1.0 - smoothstep( 0.1, 0.5, vLed.w + 0.9 * clump * step( 0.01, vLed.w ) );
                bare *= 1.0 - 0.75 * smoothstep( 0.1, 0.2, clump + 0.12 * ( broad - 0.5 ) ) * ( 1.0 - worn );
                ledBare = bare;
                ledDamp *= bare;
                diffuseColor.rgb = mix( mix( grassy, packed, uLedSnow ), mix( dirt, packed, uLedSnow ), bare );
                // (over its edges what it lies on is seen: the hill, or the trail that runs into a bend)
                diffuseColor.a *= smoothstep( 0.12, 0.55, vLed.z + 1.1 * clump + 0.35 * ( mid - 0.5 ) ) * smoothstep( 0.0, 0.15, vLed.z );
                ledHigh = 0.035 * mid + 0.012 * fine * ledNear - 0.05 * worn - 0.012 * knob + ( 0.05 * stones + 0.012 * grit ) * ( 1.0 - 0.85 * uLedSnow );
                ledHigh = mix( 0.03, ledHigh, bare );
            }`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 1.0, mix( mix( 0.96, 0.38, ledDamp ), 0.62, uLedSnow ), ledBare );')
            .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
            {
                // its relief, from how its height changes over the screen
                vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
                vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx );
                float det = dot( sx, r1 );
                vec3 grad = sign( det ) * ( dFdx( ledHigh ) * r1 + dFdy( ledHigh ) * r2 );
                normal = normalize( mix( normal, normalize( abs( det ) * normal - grad ), ( 0.25 + 0.65 * ledNear ) * ( 0.2 + 0.8 * ledBare ) ) );
            }`);
    };
    m.customProgramCacheKey = () => 'mtb-led-2';
    return { material: m, snow };
}
