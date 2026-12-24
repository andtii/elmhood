// A shower seen from afar, of rain or snow: a curtain under the clouds on the side the rain comes from, wider and higher as it draws near, and on
// the other side when it has gone over. When it comes is the radar's word (weather.ts), so everybody sees the same one. Made the
// first time there is one, as the rainbow is; the sky's own shader pays nothing for it.
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { LITEST } from '../device.ts';
import type { makeDome } from './dome.ts';
import { smooth, veilOf, type Light } from './light.ts';
import { SHOWER_SEEN, type SeenShower } from './weather.ts';

/** On a phone all of it is worked out at the corners of its mesh, and there are more of them: a pixel only gets its colour, ready to be laid over the sky.
 *  As it is elsewhere, with its cloud's edge and the streaks in the rain looked up in each pixel, it cost a phone 9 % of a frame (December 2026). */
const AT_CORNERS = LITEST;

/** How fast it drives (m/s), how high its cloud hangs, half as wide as it is, and how much of it one looks through (m). */
const PACE = 12, BASE = 1300, HALF = 4200, DEEP = 1200;
/** How it stands on the sky: `k` how thick, the way to its middle (a compass bearing), half its width and its height (radians). `from`: where the wind comes from (degrees). */
export function curtainOf(s: SeenShower | null, from: number, sky: { fog: number; night: number }): { k: number; bearing: number; half: number; high: number } {
    if (!s) return { k: 0, bearing: from, half: 0, high: 0 };
    // (what the rain takes of the view, as it does when one stands in it; as much snow takes more)
    const away = Math.abs(s.min) * 60 * PACE, veil = veilOf(0, s.hard * (1 + 0.8 * s.snow), 0, Infinity), thick = veil.share * (1 - Math.exp(-veil.per * DEEP));
    return {
        k: thick * (1 - smooth(Math.abs(s.min), SHOWER_SEEN * 0.65, SHOWER_SEEN)) * (1 - smooth(sky.fog, 0.1, 0.4)) * (1 - 0.5 * sky.night),
        bearing: s.min > 0 ? from : (from + 180) % 360, half: Math.atan(HALF / away), high: Math.atan(BASE / away),
    };
}

/** What one is shown of it: the radar changes its mind every five minutes, and a shower doesn't jump about in the sky. So it drifts to its new
 *  place in some seconds; one that is another (from the other side, or far from where it was) comes as the first has faded. */
export class ShownShower {
    /** the one shown, null: none; and how much of it there is, 0..1 */
    s: SeenShower | null = null; k = 0;
    private first = true;
    step(dt: number, seen: SeenShower | null) {
        const s = this.s, same = !!s && !!seen && s.min > 0 === seen.min > 0 && Math.abs(s.min - seen.min) < 10;
        if (same) {
            const e = 1 - Math.exp(-dt / 8);
            s.min += (seen.min - s.min) * e; s.hard += (seen.hard - s.hard) * e; s.snow += (seen.snow - s.snow) * e;
        }
        this.k += ((same ? 1 : 0) - this.k) * (1 - Math.exp(-dt / 5));
        if (!same && this.k < 0.01) {
            this.s = seen && { ...seen };
            // (who comes into the game finds it standing there)
            this.k = seen && this.first ? 1 : 0;
        }
        this.first &&= !seen;
    }
}

const STEPS = AT_CORNERS ? 64 : 40, UP = AT_CORNERS ? 28 : 12;
/** How high up row `j` lies where it reaches `t`: evenly, or few in the rain, which is even, and the rest close together in the cloud. */
const RAIN_ROWS = 5, rowAt = (j: number, t: number) => !AT_CORNERS ? j * t / UP : j <= RAIN_ROWS ? j * 0.82 / RAIN_ROWS : 0.82 + (j - RAIN_ROWS) * (t - 0.82) / (UP - RAIN_ROWS);
/** Its cloud thins upwards, by so much for the height over its base and for that squared: white as the picture may be, it is gone at `top`. (One that
 *  went on to the end of the mesh was cut off flat.) */
const LEAN = 0.34, ROUND = 0.23, SIDES = 0.75;
/** How high it can reach at `x` (-1..1) across it: nothing is drawn beyond, not even clear pixels. */
const top = (x: number) => 1 + (Math.sqrt(LEAN * LEAN + 4 * ROUND * (1.23 - SIDES * x ** 4)) - LEAN) / (2 * ROUND);
// What is slow over the sky (the swell in the rain, how it thins towards its sides) is worked out at the corners of the mesh: it covers half the
// sky, so every step in a pixel of it is dear
const VERT = /* glsl */`
uniform float uBearing, uHalf, uHigh, uSnow;
uniform vec2 uDrift;
uniform sampler2D uNoise;
varying vec2 vAt;
varying vec4 vVeil;    // along it, for the streaks; the grey they are in; how strong they are; how much of it there is towards its sides
void main() {
    vAt = position.xy;                         // -1..1 across, 0..3 up: 1 is where its cloud begins
    float a = uBearing + position.x * uHalf, h = min(position.y * uHigh, 1.4);
    vec3 d = vec3(sin(a) * cos(h), sin(h), -cos(a) * cos(h));
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * d, 1.0)).xyww;   // at the far end, as the dome
    // streaks that hang a little aslant, as fine near by as far off, thinner towards its sides
    float x = (vAt.x + 0.12 * vAt.y) * uHalf * 2.0;
    // (near by it is an even grey, with a slow swell in it: the veil one soon stands in)
    float far = 1.0 - smoothstep(0.75, 1.15, uHalf);
    float swell = texture2D(uNoise, vec2(x * 0.22, vAt.y * uHigh * 0.35) + uDrift).g - 0.5;
    // (snow hangs in soft, uneven veils: no streaks)
    float soft = 0.72 + 1.1 * swell + 0.5 * (texture2D(uNoise, vec2(x * 0.5, vAt.y * uHigh * 0.5) + uDrift * 2.0).g - 0.5);
    vVeil = vec4(x, mix(0.74 + 0.3 * (1.0 - far) * swell, soft, uSnow), far * (0.7 + 1.2 * swell) * (1.0 - uSnow), smoothstep(1.0, 0.45, abs(vAt.x + 0.08 * sin(vAt.y * 5.0))));
}`;
/** What it looks like at a place on it (`vAt`, `vVeil`): its colour, and how much of the sky it hides. */
const LOOK = /* glsl */`
uniform vec3 uColour, uCloudLit;
uniform float uK;
vec4 look() {
    vec3 colour = uColour;
    float rain = 0.0, over = 0.0, cloud = 0.0;
    if (vAt.y < 1.12) {
        #ifdef AT_CORNERS
            rain = vVeil.y * vVeil.w;     // (streaks are finer than the mesh)
        #else
        // (waves of straight lines: a sine costs more, and nobody sees the difference in rain)
        vec3 w = abs(fract(vVeil.x * vec3(2.069, 4.934, 10.663) + vec3(0.25, 0.52, 0.35)) - 0.5) * 4.0 - 1.0;
        rain = (vVeil.y - vVeil.z * dot(w, vec3(0.13, 0.09, 0.05))) * vVeil.w;
        #endif
    }
    if (vAt.y > 0.82) {
        // its cloud: a dark belly, white and ragged higher up, out of the picture the sky's clouds are made of
        // (textureLod: a look that only some of four pixels take is blurred wrongly)
        float x = vVeil.x;
        float ragged = textureLod(uNoise, vec2(x * 0.16, vAt.y * uHalf * 0.13) + uDrift * 0.5, 0.0).r + 0.35 * textureLod(uNoise, vec2(x * 0.6, vAt.y * uHalf * 0.5) + uDrift, 0.0).b;
        float side = vAt.x * vAt.x, up = max(vAt.y - 1.0, 0.0);
        cloud = 1.25 * smoothstep(0.0, 0.14, ragged - 0.12 - up * (${LEAN} + ${ROUND} * up) - ${SIDES} * side * side);
        over = smoothstep(0.82, 1.12, vAt.y);
        colour = mix(colour, uCloudLit, 0.85 * smoothstep(1.1, 2.1, vAt.y + 0.5 * (ragged - 0.6)));
    }
    return vec4(colour, min(uK * mix(rain, cloud, over), 1.0));
}`;
/** The two shaders: with `corners`, `look` is asked in the first one and the second hands its answer on, made ready for the screen. */
export const showerShaders = (corners: boolean) => corners ? {
    vert: VERT.replace('void main() {', `#include <colorspace_pars_fragment>\nvarying vec4 vLook;\n#define AT_CORNERS\n${LOOK}\nvoid main() {`).replace(/}$/, '    vLook = sRGBTransferOETF(look());\n}').replace('varying vec2 vAt;\nvarying vec4 vVeil;', 'vec2 vAt;\nvec4 vVeil;'),
    frag: 'varying vec4 vLook;\nvoid main() { gl_FragColor = vLook; }',
} : {
    vert: VERT,
    frag: `uniform float uHalf;\nuniform vec2 uDrift;\nuniform sampler2D uNoise;\nvarying vec2 vAt;\nvarying vec4 vVeil;\n${LOOK}\nvoid main() {\n    gl_FragColor = look();\n    #include <colorspace_fragment>\n}`,
};

/** `sky`: the dome's uniforms (dome.ts): its cloud is made of the same picture, as white as the others. */
export function makeCurtain(sky: Pick<ReturnType<typeof makeDome>['uniforms'], 'uCloudLit' | 'uDrift' | 'uNoise'>) {
    const pos: number[] = [], index: number[] = [];
    for (let i = 0; i <= STEPS; i++) for (let j = 0; j <= UP; j++) {
        const x = i / STEPS * 2 - 1;
        pos.push(x, rowAt(j, top(x)), 0);
        if (i < STEPS && j < UP) { const v = i * (UP + 1) + j, w = v + UP + 1; index.push(v, w, v + 1, v + 1, w, w + 1); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(index);
    const u = { uBearing: { value: 0 }, uHalf: { value: 0 }, uHigh: { value: 0 }, uSnow: { value: 0 }, uK: { value: 0 }, uColour: { value: new Color() }, uCloudLit: sky.uCloudLit, uDrift: sky.uDrift, uNoise: sky.uNoise };
    const shaders = showerShaders(AT_CORNERS), mat = new ShaderMaterial({ name: 'shower', vertexShader: shaders.vert, fragmentShader: shaders.frag, uniforms: u, side: 2, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new Mesh(geo, mat);
    mesh.name = 'shower'; mesh.frustumCulled = false;
    mesh.renderOrder = 5.4;      // over the sky and its clouds, under the rainbow, behind the town
    return {
        mesh,
        /** Each frame: how it stands (curtainOf), how much of it there is now, how much of it is snow, and the light. */
        set(c: ReturnType<typeof curtainOf>, k: number, snow: number, l: Pick<Light, 'fog' | 'zenith'>) {
            mesh.visible = k > 0.01;
            if (!mesh.visible) return;
            u.uBearing.value = c.bearing * Math.PI / 180; u.uHalf.value = c.half; u.uHigh.value = c.high; u.uK.value = 1.05 * k; u.uSnow.value = snow;
            u.uColour.value.copy(l.fog).lerp(l.zenith, 0.3).multiplyScalar(0.36 + 0.3 * snow);   // (snow is paler than rain)
            const g = u.uColour.value, m = (g.r + g.g + g.b) / 3;
            g.lerp(grey.setScalar(m), 0.45);
        },
        dispose() { geo.dispose(); mat.dispose(); },
    };
}
const grey = new Color();
