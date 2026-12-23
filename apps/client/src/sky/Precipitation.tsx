// Rain and snow in the air round the camera: one draw call of streaks, one of flakes, moved by
// the graphics card alone (each drop's place follows from its own numbers and the time, wrapped
// to a box round the camera), so a frame costs nothing here but a few uniforms. How hard it falls
// is how many are drawn. None inside a hall; in a bus or a train it falls outside its windows.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { BufferGeometry, Color, Float32BufferAttribute, Group, LineSegments, Points, ShaderMaterial, Vector3, Vector4, type WebGLRenderer } from 'three';
import { LITE } from '../device.ts';
import { knownHalls } from '../hall/Halls.tsx';
import { inHall } from '../hall/geom.ts';
import { dryRide } from './dryRide.ts';
import { me } from '../state.ts';
import { environment } from './environment.ts';
import { light } from './materials.ts';
import { windVector } from './weather.ts';
import { LAMP_Y0, lampMap, lampTexture } from './worldShading.ts';

const DROPS = LITE ? 1400 : 2600, FLAKES = LITE ? 1800 : 3200;

// where a particle is: its own spot in the box, carried along by `uDrift` (how far the rain or
// snow has moved since the start, wrapped), then wrapped to the box round the camera
const PLACE = /* glsl */`
attribute vec3 seed;
uniform vec3 uBox, uDrift;
uniform float uTime;
// the vehicle one is in (dryRide.ts): its middle and the way it points; its floor and roof, half its length and its width
uniform vec4 uRoom, uRoomY;
float falls(vec3 p) {
    vec2 o = p.xz - uRoom.xy;
    return p.y > uRoomY.x && p.y < uRoomY.y && abs(dot(o, uRoom.zw)) < uRoomY.z && abs(dot(o, vec2(-uRoom.w, uRoom.z))) < uRoomY.w ? 0.0 : 1.0;
}
vec3 place(vec3 speed) {
    vec3 p = seed * uBox + uDrift * speed;
    return cameraPosition + mod(p - cameraPosition, uBox) - 0.5 * uBox;
}
`;

const RAIN_VERT = /* glsl */`
attribute float end;
uniform vec3 uStreak;
varying float vA;
${PLACE}
void main() {
    vec3 p = place(vec3(1.0)) - uStreak * end;
    vA = falls(p) * (1.0 - end) * smoothstep(0.5, 0.35, distance(p.xz, cameraPosition.xz) / uBox.x);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const RAIN_FRAG = /* glsl */`
uniform vec3 uColour;
uniform float uAlpha;
varying float vA;
void main() {
    gl_FragColor = vec4(uColour, vA * uAlpha);
    #include <colorspace_fragment>
}`;

const SNOW_VERT = /* glsl */`
uniform float uSize;
uniform vec3 uColour;
uniform sampler2D tLamps;
uniform vec4 uLampMap;
varying float vA;
varying vec3 vColour, vShape;
${PLACE}
void main() {
    vec3 p = place(vec3(1.0));
    float ph = seed.x * 40.0;
    p.x += sin(uTime * (0.7 + seed.y) + ph) * 0.35;
    p.z += cos(uTime * (0.6 + seed.z) + ph) * 0.35;
    vec4 v = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * v;
    float s = uSize * (0.7 + 0.9 * seed.z * seed.z * seed.z) / max(-v.z, 0.1);   // (many small, a few large)
    gl_PointSize = clamp(s, 1.5, 14.0);
    // a flake smaller than a pixel and a half is drawn that big, but fainter; none in your face
    vA = falls(p) * min(s / 1.5, 1.0) * smoothstep(0.6, 1.6, -v.z) * smoothstep(0.5, 0.35, distance(p.xz, cameraPosition.xz) / uBox.x);
    // a little longer one way than the other, each turned its own way
    vShape = vec3(cos(ph * 7.0), sin(ph * 7.0), 1.0 + 0.45 * seed.x);
    // they shine in the light of a lamp, below it (the lamps' map: worldShading.ts)
    vColour = uColour;
    if (uLampMap.w > 0.001) {
        vec2 at = (p.xz - uLampMap.xy) * uLampMap.z, e = abs(at - 0.5);
        vec4 lm = texture2D(tLamps, at);
        if (lm.r > 0.003) vColour += vec3(1.0, 0.76, 0.45) * min(lm.r, 1.0) * smoothstep(0.4, -0.4, p.y - lm.g / lm.r - ${LAMP_Y0}.0) * smoothstep(0.5, 0.42, max(e.x, e.y)) * uLampMap.w;
    }
}`;
const SNOW_FRAG = /* glsl */`
uniform float uAlpha;
varying float vA;
varying vec3 vColour, vShape;
void main() {
    vec2 q = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.1, length(vec2(dot(q, vShape.xy), dot(q, vec2(-vShape.y, vShape.x)) * vShape.z))) * vA * uAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColour, a);
    #include <colorspace_fragment>
}`;

function seeds(n: number, each: number): number[] {
    const out: number[] = [];
    let s = 12345;
    const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < n; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < each; k++) out.push(a, b, c); }
    return out;
}

const room = new Vector4(), roomY = new Vector4();
const uniforms = (box: Vector3) => ({
    uBox: { value: box }, uDrift: { value: new Vector3() }, uTime: { value: 0 }, uStreak: { value: new Vector3() },
    uColour: { value: new Color() }, uAlpha: { value: 0 }, uSize: { value: 0 }, uRoom: { value: room }, uRoomY: { value: roomY },
});

export const Precipitation = component((ctx) => {
    const three = useThree();
    const rainGeo = new BufferGeometry(), snowGeo = new BufferGeometry();
    const at = seeds(DROPS, 2);
    rainGeo.setAttribute('seed', new Float32BufferAttribute(at, 3));
    rainGeo.setAttribute('position', rainGeo.getAttribute('seed'));      // three wants one
    rainGeo.setAttribute('end', new Float32BufferAttribute(Array.from({ length: DROPS * 2 }, (_, i) => i % 2), 1));
    const fl = new Float32BufferAttribute(seeds(FLAKES, 1), 3);
    snowGeo.setAttribute('seed', fl); snowGeo.setAttribute('position', fl);
    const ru = uniforms(new Vector3(22, 14, 22)), su = { ...uniforms(new Vector3(15, 9, 15)), tLamps: { value: lampTexture }, uLampMap: { value: lampMap } };
    const mat = (vertexShader: string, fragmentShader: string, u: ReturnType<typeof uniforms>) =>
        new ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, transparent: true, depthWrite: false, toneMapped: false });
    const rainMat = mat(RAIN_VERT, RAIN_FRAG, ru), snowMat = mat(SNOW_VERT, SNOW_FRAG, su);
    const rain = new LineSegments(rainGeo, rainMat), snow = new Points(snowGeo, snowMat);
    rain.name = 'rain'; snow.name = 'snow';
    for (const o of [rain, snow]) { o.frustumCulled = false; o.renderOrder = 8; o.visible = false; }
    const root = new Group();
    root.add(rain, snow);

    const wind = { x: 0, z: 0 }, WHITE = new Color(1, 1, 1);
    const wrap = (v: number, box: number) => v - Math.floor(v / box) * box;
    const move = (u: ReturnType<typeof uniforms>, vx: number, vy: number, vz: number, dt: number) => {
        const d = u.uDrift.value, b = u.uBox.value;
        d.set(wrap(d.x + vx * dt, b.x), wrap(d.y + vy * dt, b.y), wrap(d.z + vz * dt, b.z));
    };

    useTimedFrame('himmel', (_, dt) => {
        const e = environment, p = me.position;
        const wet = e.rain > 0.02, white = e.snowfall > 0.02;
        let inside = false;
        if (wet || white) for (const h of knownHalls) if (inHall(h, p.x, p.y, p.z)) inside = true;
        rain.visible = wet && !inside;
        snow.visible = white && !inside;
        if (!rain.visible && !snow.visible) return;
        dt = Math.min(dt, 0.1);
        const r = dryRide();
        if (r) { room.set(r.x, r.z, r.dx, r.dz); roomY.set(r.y0, r.y1, r.hu, r.hv); } else roomY.set(0, 0, 0, 0);
        windVector(e.wind, e.windDirection, wind);
        if (rain.visible) {
            const fall = -11;
            move(ru, wind.x * 0.6, fall, wind.z * 0.6, dt);
            ru.uStreak.value.set(wind.x * 0.6, fall, wind.z * 0.6).multiplyScalar(0.045);
            ru.uColour.value.copy(light.fog).lerp(WHITE, 0.35);
            ru.uAlpha.value = 0.3 + 0.15 * e.rain;
            rainGeo.setDrawRange(0, 2 * Math.ceil(DROPS * Math.min(1, 0.15 + e.rain * 0.85)));
        }
        if (snow.visible) {
            move(su, wind.x * 0.5, -1.3, wind.z * 0.5, dt);
            su.uTime.value = (su.uTime.value + dt) % 1000;
            su.uColour.value.copy(light.fog).lerp(WHITE, 0.25 + 0.6 * e.daylight);
            su.uAlpha.value = 0.9;
            su.uSize.value = 0.042 * three.size.height * (three.gl as unknown as WebGLRenderer).getPixelRatio();
            snowGeo.setDrawRange(0, Math.ceil(FLAKES * Math.min(1, 0.1 + e.snowfall * 0.9)));
        }
    });
    ctx.onUnmounted(() => { rainGeo.dispose(); snowGeo.dispose(); rainMat.dispose(); snowMat.dispose(); });
    return () => <primitive object={root} />;
});
