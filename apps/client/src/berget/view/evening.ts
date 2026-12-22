// The evening on the mountain: the moon where the sun stands (so every shadow is as it was), stars, and all
// that is lit by people. How much lamplight falls on each spot is one picture of the whole mountain, made
// once: any number of lamps costs a shader one look. What it is mixed into is in glsl.ts.
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Points, RedFormat, ShaderMaterial, Vector3 } from 'three';
import { HOUSES, inHouse, KICKER, KICKERS, LAMPS, type World } from '../features.ts';
import { CELL, heightAt, N, TOWN, X0, Z0 } from '../terrain.ts';
import { PRESS, shared } from './glsl.ts';

/** Lights by day and by evening: the sun's or moon's, the sky's, how bright all else is that is only said as a number. */
const DAY = { sun: [5.9, 5.1625, 4.13], sky: [0.4026, 0.6832, 1.22], dim: 1 }, EVENING = { sun: [0.40, 0.56, 0.86], sky: [0.075, 0.115, 0.215], dim: 0.09 };
/** `press`: how the light is kept in eight bits by day, 0 where it isn't (glsl.ts); the dark needs its steps lower down. */
export function setLight(evening: boolean, press: number) {
    const l = evening ? EVENING : DAY; shared.uSunC.value.fromArray(l.sun); shared.uSkyC.value.fromArray(l.sky); shared.uDim.value = l.dim; shared.uNight.value = evening ? 1 : 0; shared.uPress.value = press && evening ? press * 0.3 : press;
}

export type Lamp = { x: number; z: number; /** how high over the snow */ up: number; /** how far it reaches (m) */ r: number; k: number };
/** How tall the lamps along the piste are against the village's. */
export const MAST = 1.6;
const GLASS = 3.35;
export function lampsOf(w: World): Lamp[] {
    const l: Lamp[] = LAMPS.map((p) => ({ ...p, up: GLASS, r: 17, k: 1.1 })); for (const p of w.masts) l.push({ x: p.x, z: p.z, up: GLASS * MAST, r: 36, k: 1.5 });
    for (const k of KICKERS) for (const s of [-1, 1]) { const u = s * (KICKER.half * k.size + 1.5); l.push({ x: k.x + Math.cos(k.yaw) * u, z: k.z - Math.sin(k.yaw) * u, up: 1.25, r: 13, k: 0.75 }); }
    return l;
}
/** The lamplight on every spot, 0..255 for 0..2. */
export function lampMap(lamps: Lamp[]): Uint8Array {
    const f = new Float32Array(N * N), each = (x: number, z: number, r: number, of: (x: number, z: number) => number) => {
        const a0 = Math.max(0, Math.floor((x - r - X0) / CELL)), a1 = Math.min(N - 1, Math.ceil((x + r - X0) / CELL)), b0 = Math.max(0, Math.floor((z - r - Z0) / CELL)), b1 = Math.min(N - 1, Math.ceil((z + r - Z0) / CELL));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) f[b * N + a]! += of(X0 + a * CELL, Z0 + b * CELL);
    };
    for (const q of lamps) each(q.x, q.z, q.r, (x, z) => { const d = Math.hypot(x - q.x, z - q.z) / q.r, e = Math.max(0, 1 - d * d); return (q.k * e * e) / (1 + 5 * d * d); });
    // out of the houses' windows
    for (const h of HOUSES) each(h.x, h.z, Math.hypot(h.len, h.wid) / 2 + 7, (x, z) => (inHouse(h, x, z, 1) ? 0.42 : inHouse(h, x, z, 3.5) ? 0.26 : inHouse(h, x, z, 6.5) ? 0.10 : 0));
    const o = new Uint8Array(N * N); for (let i = 0; i < o.length; i++) o[i] = Math.min(255, f[i]! * 127.5); return o;
}

export function makeEvening(w: World) {
    const lamps = lampsOf(w); let map: DataTexture | null = null;
    // a glow round every lamp, never smaller than one can see from the top
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(lamps.flatMap((l) => [l.x, (l.z > 2040 && l.up === GLASS ? TOWN.y : heightAt(w.field.h, l.x, l.z)) + l.up, l.z])), 3));
    g.setAttribute('big', new BufferAttribute(new Float32Array(lamps.map((l) => (l.up > GLASS ? 1.5 : l.up === GLASS ? 1.1 : 0.7))), 1));
    const m = new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...shared, uTall: { value: 1080 } },
        vertexShader: 'attribute float big; uniform vec3 uEye; uniform float uTall; varying float vA; void main(){ vec3 to = uEye - position; float d = length(to); gl_Position = projectionMatrix * viewMatrix * vec4(position + to / d * 0.45, 1.0); float s = big * 2.6 * projectionMatrix[1][1] * uTall * 0.5 / max(d, 0.5), least = uTall / 260.0; gl_PointSize = clamp(s, least, uTall * 0.5); vA = min(1.0, 0.30 + s / least * 0.5) * (1.0 - 0.6 * smoothstep(700.0, 2300.0, d)); }',
        fragmentShader: PRESS + 'varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - r); a = a * a * a * 0.85 + smoothstep(0.24, 0.10, r); gl_FragColor = vec4(pressed(mix(vec3(3.4, 1.7, 0.62), vec3(7.0, 5.4, 3.4), smoothstep(0.30, 0.05, r))), min(1.0, a) * vA); }',
    });
    const halo = new Points(g, m); halo.frustumCulled = false; halo.renderOrder = 44; halo.visible = false;
    return {
        root: halo,
        set(on: boolean, press: number) {
            if (on && !map) { map = new DataTexture(lampMap(lamps), N, N, RedFormat); map.minFilter = map.magFilter = LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true; }
            shared.uLamps.value = on ? map : null; halo.visible = on; setLight(on, press);
        },
        /** The lamp on the rider's forehead: from where, which way one is going. */
        head(at: Vector3, way: number, tall: number) { shared.uHead.value.copy(at); shared.uHeadTo.value.set(Math.sin(way), -0.20, Math.cos(way)).normalize(); m.uniforms.uTall!.value = tall; },
        dispose() { map?.dispose(); g.dispose(); m.dispose(); setLight(false, 0); },
    };
}
