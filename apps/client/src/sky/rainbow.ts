// A rainbow: when a shower has just passed and the sun is out, a bow stands opposite the sun, 42 degrees from the point straight
// away from it. So it is a high half circle when the sun is low, and there is none when the sun is over 42 degrees up. One strip
// of its own, drawn only while it is there: the sky's shader (dome.ts) pays nothing for it.
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { makeDome } from './dome.ts';
import { smooth, type Light } from './light.ts';

/** How clear the bow is, 0..1: a shower about, the sun out, neither too low nor too high. */
export function bowOf(o: { sun: number; shower: number; fog: number; before: number }, l: Pick<Light, 'grey'>): number {
    return smooth(o.shower, 0.08, 0.4) * (1 - smooth(l.grey, 0.1, 0.7)) * smooth(o.sun, 0.5, 4) * (1 - smooth(o.sun, 37, 41.5)) * (1 - smooth(o.fog, 0.1, 0.4)) * (1 - 0.7 * o.before);
}

/** Its inner and outer edge, degrees from the point opposite the sun: violet to red. */
const INNER = 39.6, OUTER = 43.2, STEPS = 96;

const VERT = /* glsl */`
uniform vec3 uAway, uSide, uUp;
varying float vAcross, vHigh;
varying vec3 vWay;
void main() {
    // position: along the way opposite the sun, and round it
    vec3 d = position.x * uAway + position.y * uSide + position.z * uUp;
    vAcross = uv.x; vHigh = d.y; vWay = d;
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * d, 1.0)).xyww;   // at the far end, as the dome
}`;
const FRAG = /* glsl */`
uniform float uK, uCloud, uGrey;
uniform vec2 uDrift;
uniform sampler2D uNoise;
varying float vAcross, vHigh;
varying vec3 vWay;
float band(float at, float wide) { float x = (vAcross - at) / wide; return exp(-x * x); }
void main() {
    vec3 c = vec3(1.25 * band(0.74, 0.18) + 0.2 * band(0.12, 0.1), 0.85 * band(0.53, 0.16), 0.6 * band(0.27, 0.14));
    // (soft at its edges, and lost in the haze low down)
    c *= smoothstep(0.0, 0.12, vAcross) * smoothstep(1.0, 0.88, vAcross) * smoothstep(0.0, 0.1, vHigh);
    // behind the clouds: the heaps where dome.ts draws them, as they are at their middle height, without their curls
    if (uCloud > 0.02 && vHigh > 0.0) {
        vec2 at = vWay.xz / (vHigh + 0.11);
        float edge = mix(0.86, 0.12, uCloud) + (texture2D(uNoise, at * 0.031 + uDrift * 0.4).g - 0.5) * 0.5 * (1.0 - uGrey);
        c *= 1.0 - 0.85 * smoothstep(-0.02, 0.14, texture2D(uNoise, at * 0.13 + uDrift).r - edge);
    }
    gl_FragColor = vec4(c * uK, 1.0);
    #include <colorspace_fragment>
}`;

/** `sky`: the dome's uniforms (dome.ts), whose clouds it stands behind. */
export function makeRainbow(sky: Pick<ReturnType<typeof makeDome>['uniforms'], 'uCloud' | 'uGrey' | 'uDrift' | 'uNoise'>) {
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= STEPS; i++) for (const [k, deg] of [[0, INNER], [1, OUTER]] as const) {
        const r = deg * Math.PI / 180, a = i / STEPS * 2 * Math.PI;
        pos.push(Math.cos(r), Math.sin(r) * Math.cos(a), Math.sin(r) * Math.sin(a)); uv.push(k, 0);
        if (i < STEPS && k === 0) { const v = i * 2; index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geo.setIndex(index);
    const u = { uAway: { value: new Vector3() }, uSide: { value: new Vector3() }, uUp: { value: new Vector3() }, uK: { value: 0 }, uCloud: sky.uCloud, uGrey: sky.uGrey, uDrift: sky.uDrift, uNoise: sky.uNoise };
    const mat = new ShaderMaterial({ name: 'rainbow', vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: 2, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
    const mesh = new Mesh(geo, mat), UP = new Vector3(0, 1, 0);
    mesh.name = 'rainbow'; mesh.frustumCulled = false;
    mesh.renderOrder = 5.5;      // over the sky and its clouds, behind the town
    return {
        mesh,
        /** Each frame: how clear it is (bowOf), and the way to the sun. */
        set(k: number, sun: Vector3) {
            mesh.visible = k > 0.01;
            if (!mesh.visible) return;
            u.uK.value = 0.09 * k;
            u.uAway.value.copy(sun).negate();
            u.uSide.value.crossVectors(u.uAway.value, UP).normalize();
            u.uUp.value.crossVectors(u.uSide.value, u.uAway.value);
        },
        dispose() { geo.dispose(); mat.dispose(); },
    };
}
