// The stars over Älmhult where they really stand, the constellations as faint lines, and the space station and
// Starlink's newest when they pass (iss.ts): points and lines on a sphere that turns with the night. Two draw calls, and only while
// there is a dark sky; two more while a satellite is seen, in a colour of its own and with its name. What
// hides a star (cloud, moon, haze) is worked out at its corner, not at every pixel. Which stars: starData.ts.
import { AdditiveBlending, BufferGeometry, CanvasTexture, DynamicDrawUsage, Float32BufferAttribute, Group, LineSegments, Matrix3, Points, ShaderMaterial } from 'three';
import { MOON_WIDE, type makeDome } from './dome.ts';
import { CLOUDED_GLSL, HEAPS_GLSL } from './heaps.ts';
import { LINES, STARS } from './starData.ts';
import { LAT, LON, siderealAt } from './sun.ts';

const RAD = Math.PI / 180;
/** A line's pieces are at most this long (degrees): clouds and haze are asked for at their ends. */
const PIECE = 3;

/** How the sky of the stars (x to the spring point, z to the pole) lies in the world (x east, y up, z south) at a moment, by rows. */
export function skyTurn(ms: number, out = new Matrix3()): Matrix3 {
    const th = siderealAt(ms) + LON * RAD, c = Math.cos(th), s = Math.sin(th), cl = Math.cos(LAT * RAD), sl = Math.sin(LAT * RAD);
    return out.set(-s, c, 0, cl * c, cl * s, sl, sl * c, sl * s, -cl);
}

/** The way to a star, in the sky of the stars. */
export const starWay = (ra: number, dec: number): [number, number, number] =>
    [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];

/** Its colour by its B-V: blue white, white, yellow, orange. Paler than life would have it on paper, as the eye sees them. */
export function starColour(bv: number): [number, number, number] {
    const k = Math.max(0, Math.min(1, (bv + 0.2) / 1.9));
    return [0.8 + 0.2 * Math.min(1, k * 2.2), 0.9 - 0.16 * Math.max(0, k * 1.6 - 0.6), 1 - 0.52 * k];
}

/** The lines' corners, each line cut in short pieces along the great circle. */
export function linePieces(): number[] {
    const out: number[] = [];
    for (let i = 0; i < LINES.length; i += 2) {
        const [a, b] = [LINES[i]!, LINES[i + 1]!].map((k) => starWay(STARS[k * 4]!, STARS[k * 4 + 1]!)) as [[number, number, number], [number, number, number]];
        const long = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / RAD, n = Math.ceil(long / PIECE);
        // (it begins and ends a little way from its stars, so these stand free)
        const at = (k: number) => {
            const t = 0.9 / long + k / n * (1 - 1.8 / long), p = a.map((v, j) => v * (1 - t) + b[j]! * t), r = Math.hypot(...p);
            return p.map((v) => v / r);
        };
        if (long > 2) for (let k = 0; k < n; k++) out.push(...at(k), ...at(k + 1));
    }
    return out;
}

/** What is left of a light in the sky on the way `d`: over the horizon, before no cloud, not behind the moon, out of the haze. */
const LEFT = /* glsl */`
uniform mat3 uTurn;
uniform vec3 uMoonDir;
uniform float uFogK, uMoonK, uGrey, uCloud, uStars;
uniform vec2 uDrift;
uniform sampler2D uNoise;
${HEAPS_GLSL}${CLOUDED_GLSL}
float left(vec3 d) {
    if (d.y < 0.0) return 0.0;
    float haze = max(exp(-d.y * mix(26.0, 2.0, uFogK)), uFogK * uFogK);
    float moon = smoothstep(${MOON_WIDE}, ${MOON_WIDE * 1.15}, length(d - uMoonDir));
    return smoothstep(0.0, 0.2, d.y) * (1.0 - haze) * (1.0 - clouded(d)) * (uMoonK > 0.01 ? moon : 1.0);
}
vec4 placed(vec3 d) { return (projectionMatrix * vec4(mat3(viewMatrix) * d, 1.0)).xyww; }   // at the far end, as the dome
`;

const STAR_VERT = /* glsl */`
${LEFT}
uniform float uPx;
attribute float mag;
attribute vec3 tint;
varying vec3 vCol;
void main() {
    vec3 d = uTurn * position;
    float m = mag;
    // the darker it is, the fainter those one sees: the brightest come first in the dusk
    float k = smoothstep(0.0, 1.5, min(13.0 * uStars, 7.0) - 1.0 - m);
    k = k > 0.0 ? k * left(d) : 0.0;
    vCol = tint * k * clamp(1.3 - 0.2 * m, 0.4, 1.7);
    gl_PointSize = uPx * clamp(7.6 - 1.05 * m, 3.4, 11.0);
    gl_Position = k > 0.004 ? placed(d) : vec4(0.0, 0.0, 2.0, 1.0);
}`;
const STAR_FRAG = /* glsl */`
varying vec3 vCol;
void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = dot(q, q);
    gl_FragColor = vec4(vCol * max(exp(-r * 4.5) * 1.3 - 0.0145, 0.0), 1.0);
    #include <colorspace_fragment>
}`;
const LINE_VERT = /* glsl */`
${LEFT}
varying float vK;
void main() {
    vec3 d = uTurn * position;
    vK = left(d) * smoothstep(0.35, 0.9, uStars);   // (none in a pale June night: most of their stars aren't seen)
    gl_Position = placed(d);
}`;
const LINE_FRAG = /* glsl */`
varying float vK;
void main() {
    gl_FragColor = vec4(vec3(0.0095, 0.0155, 0.027) * vK, 1.0);
    #include <colorspace_fragment>
}`;

const SAT_VERT = /* glsl */`
${LEFT}
uniform float uPx;
attribute vec2 kind;   // which one's colour and name, and how much of it is seen
varying vec3 vCol;
varying float vWord;
void main() {
    vWord = kind.x;
    float k = kind.y * left(position);
    #ifdef NAMES
        vCol = COLOURS * k * 0.55;
        gl_PointSize = uPx * 120.0;
    #else
        vCol = COLOURS * k * 1.4;
        gl_PointSize = uPx * mix(15.0, 8.5, kind.x);
    #endif
    gl_Position = k > 0.004 ? placed(position) : vec4(0.0, 0.0, 2.0, 1.0);
}`.replaceAll('COLOURS', 'mix(vec3(1.0, 0.6, 0.08), vec3(0.62, 0.28, 1.0), kind.x)');
const NAME_FRAG = /* glsl */`
uniform sampler2D uNames;
varying vec3 vCol;
varying float vWord;
void main() {
    gl_FragColor = vec4(vCol * texture2D(uNames, vec2((gl_PointCoord.x + vWord) * 0.5, 1.0 - gl_PointCoord.y)).r, 1.0);
    #include <colorspace_fragment>
}`;
/** What stands by a satellite: a square each, the name under its middle, where the light is. */
const NAMES = ['ISS', 'Starlink'];
function namesTexture(): CanvasTexture {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 512; c.height = 256;
    if (g) {
        g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
        g.fillStyle = '#fff'; g.font = '600 38px system-ui, sans-serif'; g.textAlign = 'center';
        NAMES.forEach((n, i) => g.fillText(n, 128 + 256 * i, 188));
    }
    return new CanvasTexture(c);
}

/** A satellite one sees, as Iss.tsx tells of it: which way it stands (x east, y up, z south), which (0 the station, 1 a Starlink), how much of it is
 *  seen (0..1) and whether its name stands by it. */
export type Seen = { x: number; y: number; z: number; kind: 0 | 1; k: number; named: boolean };
export const satellites: { seen: readonly Seen[] } = { seen: [] };
/** No more at once than this. */
const MOST = 128;

/** `sky`: the dome's uniforms (dome.ts), whose clouds, moon and haze hide them. */
export function makeStars(sky: Pick<ReturnType<typeof makeDome>['uniforms'], 'uCloud' | 'uGrey' | 'uDrift' | 'uNoise' | 'uFogK' | 'uMoonK' | 'uMoonDir'>) {
    const pos: number[] = [], mag: number[] = [], tint: number[] = [];
    for (let i = 0; i < STARS.length; i += 4) { pos.push(...starWay(STARS[i]!, STARS[i + 1]!)); mag.push(STARS[i + 2]!); tint.push(...starColour(STARS[i + 3]!)); }
    const geo = new BufferGeometry(), lineGeo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('mag', new Float32BufferAttribute(mag, 1)); geo.setAttribute('tint', new Float32BufferAttribute(tint, 3));
    lineGeo.setAttribute('position', new Float32BufferAttribute(linePieces(), 3));
    const u = {
        uTurn: { value: new Matrix3() }, uStars: { value: 0 }, uPx: { value: 1 }, uNames: { value: null as CanvasTexture | null },
        uCloud: sky.uCloud, uGrey: sky.uGrey, uDrift: sky.uDrift, uNoise: sky.uNoise, uFogK: sky.uFogK, uMoonK: sky.uMoonK, uMoonDir: sky.uMoonDir,
    };
    const as = { uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false };
    const mat = new ShaderMaterial({ name: 'stars', vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, ...as });
    const lineMat = new ShaderMaterial({ name: 'constellations', vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, ...as });
    const made = (defines: Record<string, string>, fragmentShader: string) => {
        const g = new BufferGeometry(), at = new Float32BufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage), kind = new Float32BufferAttribute(new Float32Array(MOST * 2), 2).setUsage(DynamicDrawUsage);
        g.setAttribute('position', at); g.setAttribute('kind', kind);
        const m = new ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader, defines, ...as });
        return { points: new Points(g, m), at, kind };
    };
    const lights = made({}, STAR_FRAG), names = made({ NAMES: '' }, NAME_FRAG);
    /** Puts those one sees in it, or only those with a name. */
    const put = (p: typeof lights, named: boolean) => {
        let n = 0;
        for (const s of satellites.seen) if (n < MOST && (!named || s.named)) { p.at.setXYZ(n, s.x, s.y, s.z); p.kind.setXY(n++, s.kind, s.k); }
        p.points.visible = n > 0;
        p.points.geometry.setDrawRange(0, n);
        if (n) p.at.needsUpdate = p.kind.needsUpdate = true;
    };
    const points = new Points(geo, mat), lines = new LineSegments(lineGeo, lineMat), group = new Group();
    points.name = 'stars'; lines.name = 'constellations'; lights.points.name = 'satellites'; names.points.name = 'satellite-names';
    for (const o of [lines, points, lights.points, names.points]) { o.frustumCulled = false; o.renderOrder = 5.2; o.visible = false; group.add(o); }   // over the sky, under a shower's cloud
    return {
        group, points, lines,
        /** Each frame: the moment, how much of the stars the light leaves (light.ts), and how high the picture is (its own pixels). */
        set(ms: number, stars: number, high: number) {
            lines.visible = stars > 0.36;
            points.visible = stars > 0.01;
            put(lights, false); put(names, true);
            // (the names are drawn the first time one is needed)
            if (names.points.visible && !u.uNames.value) u.uNames.value = namesTexture();
            if (!points.visible && !lights.points.visible) return;
            skyTurn(ms, u.uTurn.value);
            u.uStars.value = stars;
            u.uPx.value = Math.max(0.8, high / 1000);
        },
        dispose() { for (const p of [lights.points, names.points]) { p.geometry.dispose(); p.material.dispose(); } u.uNames.value?.dispose(); geo.dispose(); lineGeo.dispose(); mat.dispose(); lineMat.dispose(); },
    };
}
