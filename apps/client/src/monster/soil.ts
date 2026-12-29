// The track's earth, painted once by the graphics card and then only read (ground.ts): a picture of the whole track from above, with
// its dry and damp patches, the way round with old ruts in it and the large stones, and one of its fine grain, that repeats: small
// stones and grit. To work the same out anew for every pixel of every frame cost a phone as much as the rest of the picture.
import { LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { LITE } from '../device.ts';
import { EARTH_NOISE } from '../world/ground/earth.ts';
import { DETAIL_PERIOD, detailTexture, macroTexture } from '../world/ground/textures.ts';
import { TRACK } from './depot.ts';
import { RUTS } from './ruts.ts';

const f = (n: number) => n.toFixed(3);
/** What the picture of the track covers (m), as the wheels' marks do, and how heights are written in both: `(m + LOW) / HIGH`. */
export const LONG = (TRACK.half + RUTS.more) * 2, WIDE = (TRACK.wide + RUTS.more) * 2, HIGH = 0.36, GRAIN_HIGH = 0.08;
const LOW = 0.15;
/** Half as wide as the way round lies: down the right side and back on the left. */
export const LANE = 7.5, MIDDLE = 0.5, STRAIGHT = 20;

/** The track from above: the colour's square root (it is dark: more steps where they are seen), and the height. */
const TRACK_PICTURE = /* glsl */ `
void main() {
    vec2 ab = ( vUv - 0.5 ) * vec2( ${f(LONG)}, ${f(WIDE)} ), p = vec2( ${f(TRACK.x)}, ${f(TRACK.z)} ) + ab.x * vec2( ${f(-Math.sin(TRACK.yaw))}, ${f(-Math.cos(TRACK.yaw))} ) + ab.y * vec2( ${f(-Math.cos(TRACK.yaw))}, ${f(Math.sin(TRACK.yaw))} );
    vec4 t2 = texture2D( uDetail, p * 0.0613 + vec2( 0.37, 0.71 ) ), far = texture2D( uMacro, p * 0.021 );
    float broad = ledNoise( p * 0.33 ), mid = ledNoise( p * 1.6 + 9.0 ), fine = ledNoise( p * 8.0 );
    // the way round: how far from its middle, and how far along it
    vec2 q = vec2( ab.x - clamp( ab.x, ${f(-STRAIGHT)}, ${f(STRAIGHT)} ), ab.y - ${f(MIDDLE)} );
    float along = ab.x - q.x + atan( q.x, max( abs( q.y ), 1e-4 ) ) * ${f(LANE)}, line = length( q ) - ${f(LANE)};
    line += ( ledNoise( vec2( along * 0.11, 3.0 ) ) - 0.5 ) * 1.7;
    float worn = exp( - line * line * 0.13 );
    // old ruts in it, two pairs that wander across each other, with the tread's bars
    float other = line + 1.3 * ( ledNoise( vec2( along * 0.07, 11.0 ) ) - 0.35 );
    float l1 = abs( abs( line ) - 1.15 ), l2 = abs( abs( other ) - 1.15 );
    float old = max( smoothstep( 0.46, 0.2, l1 ), 0.75 * smoothstep( 0.44, 0.2, l2 ) ) * ( 0.45 + 0.55 * mid );
    float bank = smoothstep( 0.3, 0.55, l1 ) * smoothstep( 0.95, 0.6, l1 ) * worn;
    float bars = smoothstep( 0.35, 0.5, abs( fract( along * 1.7 + l1 * 1.1 ) - 0.5 ) * 2.0 ) * old;
    float s1, stones = ledStone( p * 3.1, 0.035 * ( 1.0 - worn * 0.7 ), s1 );
    float damp = smoothstep( 0.56, 0.78, broad * 0.75 + far.g * 0.25 + old * 0.08 );
    vec3 earth = mix( vec3( 0.17, 0.098, 0.05 ), vec3( 0.33, 0.215, 0.12 ), 0.15 + 0.5 * mid + 0.35 * fine );
    earth = mix( earth, vec3( 0.47, 0.345, 0.21 ), smoothstep( 0.42, 0.72, far.r * 0.6 + broad * 0.4 ) * 0.55 );
    earth *= 0.8 + 0.4 * t2.r;
    earth = mix( earth, vec3( 0.082, 0.047, 0.026 ), damp * 0.72 );
    earth *= 1.0 - 0.27 * old - 0.12 * bars + 0.16 * bank;
    earth = mix( earth, mix( vec3( 0.15, 0.125, 0.1 ), vec3( 0.32, 0.28, 0.235 ), fract( s1 * 9.0 ) ), smoothstep( 0.0, 0.3, stones ) );
    float high = 0.07 * mid + 0.01 * fine + 0.05 * bank - 0.08 * old - 0.021 * bars + 0.08 * stones;
    gl_FragColor = vec4( sqrt( earth ), ( high + ${f(LOW)} ) / ${f(HIGH)} );
}`;
/** The grain, DETAIL_PERIOD m of it: how light it is (0.5: as it is), how high, how much of a small stone is there, and which shade that has. */
const GRAIN_PICTURE = /* glsl */ `
void main() {
    vec2 p = vUv * ${f(DETAIL_PERIOD)};
    vec4 t1 = texture2D( uDetail, vUv );
    float s2, s3;
    wrap = ${f(DETAIL_PERIOD * 8)}; float fine = ledNoise( p * 8.0 );
    wrap = ${f(DETAIL_PERIOD * 7)}; float small = ledStone( p * 7.0, 0.09, s2 );
    wrap = ${f(DETAIL_PERIOD * 17)}; float grit = ledStone( p * 17.0, 0.22, s3 );
    float light = ( 0.2 + 0.55 * t1.r + 0.25 * t1.b ) * ( 0.88 + 0.24 * fine );
    light *= mix( 1.0, mix( 0.6, 1.6, fract( s3 * 9.0 ) ), smoothstep( 0.1, 0.4, grit ) );
    gl_FragColor = vec4( light, ( 0.012 * fine + 0.035 * small + 0.014 * grit ) / ${f(GRAIN_HIGH)}, smoothstep( 0.05, 0.35, small ), fract( s2 * 9.0 ) );
}`;

export function soil() {
    const picture = (w: number, h: number) => {
        const t = new WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: LITE ? 2 : 4 });
        t.texture.name = 'monsterbana';
        return t;
    };
    const wide = LITE ? 1536 : 2048, track = picture(wide, Math.round(wide * WIDE / LONG)), grain = picture(512, 512);
    grain.texture.wrapS = grain.texture.wrapT = RepeatWrapping;
    // the ground's own textures it is painted with come from a worker, a grey one till then: painted again when they are there
    let done = '';
    const detail = detailTexture(), macro = macroTexture();
    return {
        track: track.texture, grain: grain.texture,
        /** Paints them, when it isn't done. */
        paint(gl: WebGLRenderer) {
            const with_ = `${detail.image.width}/${macro.image.width}`;
            if (with_ === done) return;
            done = with_;
            const plane = new PlaneGeometry(2, 2), sheet = new Mesh(plane), scene = new Scene().add(sheet), eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1), was = gl.getRenderTarget();
            sheet.frustumCulled = false;
            // (the grain repeats, so its cells are counted round)
            const round = EARTH_NOISE.replace('ledHash( vec2 p ) {', 'ledHash( vec2 p ) { p = mod( p, wrap );');
            for (const [to, body, noise] of [[track, TRACK_PICTURE, EARTH_NOISE], [grain, GRAIN_PICTURE, round]] as const) {
                const m = new ShaderMaterial({
                    uniforms: { uDetail: { value: detail }, uMacro: { value: macro } }, depthTest: false, depthWrite: false, toneMapped: false,
                    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
                    fragmentShader: `varying vec2 vUv; uniform sampler2D uDetail, uMacro; float wrap;\n${noise}${body}`,
                });
                sheet.material = m;
                gl.setRenderTarget(to); gl.render(scene, eye);
                m.dispose();
            }
            gl.setRenderTarget(was);
            plane.dispose();
        },
        /** The graphics card has lost what it had. */
        forget() { done = ''; },
        dispose() { track.dispose(); grain.dispose(); },
    };
}
