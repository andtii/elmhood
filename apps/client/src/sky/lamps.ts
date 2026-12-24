// The town's lamps at night: the light they throw (a top-down map of it round the player, read by
// every lit surface: worldShading.ts) and their glowing heads. Any number of lamps costs the same:
// the map is redrawn only when lamps come or go or the player has moved a good way.
//
// Anyone can add a lamp: `addLamps(key, list)` when it appears, `removeLamps(key)` when it goes
// (a tile's street lamps, a hall's ceiling light, a shop front).
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import { outsideDist } from '../../../../packages/protocol/src/segment.ts';
import { smooth } from './light.ts';
import { LAMP_SPAN, LAMP_TEXELS, LAMP_Y0, lampMap, lampTexture } from './worldShading.ts';

/** A lamp: where its light comes from (world), how far it reaches along the ground (m), how bright (1: a street lamp). */
export type Lamp = { x: number; y: number; z: number; r: number; k: number; /** a small one by a door: its glow is drawn with the others' (doorHalos) */ small?: boolean; /** a home's window: lit while the share of lit ones is above this (light.ts, litShare) */ from?: number; /** where the pool of its light has its middle, when that isn't right under it (x, z) */ pool?: readonly [number, number]; /** a room's: its light ends just outside this outline (world x, z) */ within?: readonly (readonly [number, number])[] };

/** The lamps by doors, from x, y, z of each: a soft light on the steps and the wall. */
export const lampsAt = (at: ArrayLike<number>): Lamp[] => Array.from({ length: at.length / 3 }, (_, i) => ({ x: at[3 * i]!, y: at[3 * i + 1]!, z: at[3 * i + 2]!, r: 6, k: 0.8, small: true }));

/** The light out of the homes' windows on the ground floor (town-kit's groundWindows: x, y, z, the way out, from which share it is lit): faint, a step out from the glass. */
export const windowLamps = (at: ArrayLike<number>): Lamp[] => Array.from({ length: at.length / 6 }, (_, i) => {
    // (it comes from behind the glass: the wall round the window has none of it)
    const o = 6 * i, x = at[o]!, z = at[o + 2]!, nx = at[o + 3]!, nz = at[o + 4]!;
    return { x: x - 0.4 * nx, y: at[o + 1]! + 0.5, z: z - 0.4 * nz, r: 3.6, k: 0.3, from: at[o + 5]!, pool: [x + 1.3 * nx, z + 1.3 * nz] };
});
/** How many of the homes' windows are lit, as the map was drawn; so much more or less and it is drawn anew. */
let share = 0;
const SHARES = 0.04;

const groups = new Map<string, Lamp[]>();
let dirty = true;

/** Lights over a platform (its outline, world x and z): one every `step` metres along its length. */
export function platformLamps(ring: readonly (readonly [number, number])[], top: number, step = 14): Lamp[] {
    // its length: between the two corners farthest apart
    let best = 0, ax = 0, az = 0, bx = 0, bz = 0;
    for (const p of ring) for (const q of ring) {
        const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
        if (d > best) { best = d; [ax, az] = p; [bx, bz] = q; }
    }
    const len = Math.sqrt(best), out: Lamp[] = [];
    if (len < step) return out;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    for (let s = step / 2; s < len; s += step) {
        // the middle of the platform there: between where a line across it meets its edges
        const x = ax + ux * s, z = az + uz * s;
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < ring.length; i++) {
            const p = ring[i], q = ring[(i + 1) % ring.length];
            const sp = (p[0] - x) * ux + (p[1] - z) * uz, sq = (q[0] - x) * ux + (q[1] - z) * uz;
            if (sp > 0 === sq > 0) continue;
            const k = sp / (sp - sq), across = -(p[0] + (q[0] - p[0]) * k - x) * uz + (p[1] + (q[1] - p[1]) * k - z) * ux;
            lo = Math.min(lo, across); hi = Math.max(hi, across);
        }
        if (hi < lo) continue;
        const m = (lo + hi) / 2;
        out.push({ x: x - uz * m, y: top + 4, z: z + ux * m, r: 11, k: 0.8 });
    }
    return out;
}

export function addLamps(key: string, list: Lamp[]) {
    if (!list.length) return;
    groups.set(key, list);
    dirty = true;
}
/** (`list`: only if it is this one: a tile drawn anew is there before the old one goes) */
export function removeLamps(key: string, list?: Lamp[]) {
    if (list && groups.get(key) !== list) return;
    if (groups.delete(key)) dirty = true;
}

const N = LAMP_TEXELS, M = LAMP_SPAN / N;
/** Redraw when the player is this far from where the map was drawn for (m). */
const MOVE = 40;
const acc = new Float32Array(N * N * 4);
let cx = NaN, cz = NaN;

/** Light on the ground `d` metres from below a lamp that reaches `r`: 1 right under it, 0 at `r`. */
export function lampFalloff(d: number, r: number): number {
    return d >= r ? 0 : falloff2((d / r) ** 2);
}
/** The same by the square of the share of its reach (below 1). */
function falloff2(t2: number): number {
    const edge = 1 - t2;
    return (edge * edge) / (1 + 6 * t2);
}

const f32 = new Float32Array(1), bits = new Uint32Array(f32.buffer);
/** A number as a half float, for what the map holds: small ones are 0, none is past 65504. (three's own asks and looks up
 *  for each: with a town's lamps that was most of a redraw.) */
export function half(v: number): number {
    f32[0] = v;
    const b = bits[0]!, e = (b >>> 23 & 255) - 112;
    if (e <= 0) return 0;
    return (b >>> 16 & 0x8000) | (e > 30 ? 0x7bff : e << 10 | b >>> 13 & 0x3ff);
}

/** Draws the lamps near (x, z) into `out` (N × N × 4 floats), the map's corner at (x0, z0). A hall's own (`within`) go
 *  last: where one shines, the light there comes from its height. Else a low lamp by the door, whose light goes
 *  through the wall on this map, would draw the mean down and leave a dark bite at the top of the wall. */
export function splat(lamps: Iterable<Lamp>, x0: number, z0: number, out: Float32Array, n = N, m = M) {
    for (const l of lamps) {
        const px = l.pool ? l.pool[0] : l.x, pz = l.pool ? l.pool[1] : l.z;
        const i0 = Math.max(0, Math.ceil((px - l.r - x0) / m - 0.5)), i1 = Math.min(n - 1, Math.floor((px + l.r - x0) / m - 0.5));
        const j0 = Math.max(0, Math.ceil((pz - l.r - z0) / m - 0.5)), j1 = Math.min(n - 1, Math.floor((pz + l.r - z0) / m - 0.5));
        const r2 = l.r * l.r, up = l.y - LAMP_Y0, within = l.within;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const x = x0 + (i + 0.5) * m, z = z0 + (j + 0.5) * m, dx = l.x - x, dz = l.z - z, d2 = (px - x) ** 2 + (pz - z) ** 2;
            if (d2 >= r2) continue;
            let v = l.k * falloff2(d2 / r2);
            // (over two texels, or its walls are striped)
            if (v > 0 && within) v *= Math.max(0, 1 - outsideDist(within, l.x - dx, l.z - dz) / (2 * m));
            if (v <= 0) continue;
            const o = (j * n + i) * 4;
            out[o] += v; out[o + 1] += v * up;
            if (within) out[o + 1] += (out[o]! * (l.y - LAMP_Y0) - out[o + 1]!) * Math.min(1, v / 0.1);
            out[o + 2] += v * dx; out[o + 3] += v * dz;
        }
    }
}

/** Lays the windows' faint light over the others' in the map. The map has one height and one way at each place: where a street lamp shines, a low
 *  window's would drag its light down off the wall (dark over an edge). So there it takes the way and the height the light has, and adds little. */
export function overlay(faint: Float32Array, out: Float32Array) {
    for (let o = 0; o < out.length; o += 4) {
        const v = faint[o]!;
        if (v === 0) continue;
        const was = out[o]!, t = Math.min(1, was / 0.015), add = v * (1 - 0.7 * Math.min(1, was / 0.25)), k = was > 0 ? t * add / was : 0, own = (1 - t) * add / v;
        out[o] = was + add;
        for (let j = 1; j < 4; j++) out[o + j]! += out[o + j]! * k + faint[o + j]! * own;
    }
}
const faint = new Float32Array(N * N * 4);

/** The map is made in two halves, a frame each when one only walks on: the lamps' light summed up, then handed to the graphics card. */
let painted = false;
function paint() {
    acc.fill(0);
    const near: Lamp[] = [], rooms: Lamp[] = [], windows: Lamp[] = [], reach = LAMP_SPAN / 2 + 2;
    for (const list of groups.values()) for (const l of list) if ((l.from === undefined || l.from < share) && Math.abs(l.x - cx) < reach + l.r && Math.abs(l.z - cz) < reach + l.r) (l.within ? rooms : l.from !== undefined ? windows : near).push(l);
    splat(near, cx - LAMP_SPAN / 2, cz - LAMP_SPAN / 2, acc);
    if (windows.length) { faint.fill(0); splat(windows, cx - LAMP_SPAN / 2, cz - LAMP_SPAN / 2, faint); overlay(faint, acc); }
    splat(rooms, cx - LAMP_SPAN / 2, cz - LAMP_SPAN / 2, acc);
    dirty = false; painted = true;
}
function show() {
    const data = lampTexture.image.data as unknown as Uint16Array;
    // (most of it is dark: that is cleared at once)
    data.fill(0);
    for (let i = 0; i < acc.length; i += 4) if (acc[i] !== 0) { data[i] = half(acc[i]!); data[i + 1] = half(acc[i + 1]!); data[i + 2] = half(acc[i + 2]!); data[i + 3] = half(acc[i + 3]!); }
    lampTexture.needsUpdate = true;
    lampMap.x = cx - LAMP_SPAN / 2; lampMap.y = cz - LAMP_SPAN / 2;
    glow();
    painted = false;
}

/** How well lamps light the place (x, z) up for the eyes, 0 (none near) .. 1 (one lamp beside, or a street of them). */
export function lampsRound(x: number, z: number, all: Iterable<readonly Lamp[]> = groups.values()): number {
    let sum = 0;
    for (const list of all) for (const l of list) {
        if (l.from !== undefined) continue;
        const d2 = (l.x - x) ** 2 + (l.z - z) ** 2;
        if (d2 < 4900) sum += l.k * (l.small ? 0.35 : 1) * (1 - d2 / 4900) ** 2;
    }
    return Math.min(1, sum);
}

/** How used the player's eyes are to the dark, 0..1: slowly where there are no lamps, quickly back among them. */
export class EyesInDark {
    k = 0;
    private goal = 0; private look = 0; private x = NaN; private z = NaN;
    step(dt: number, x: number, z: number, round = lampsRound): number {
        this.look -= dt;
        const jumped = !(Math.hypot(x - this.x, z - this.z) < 60);
        if (jumped || this.look <= 0) { this.goal = 1 - round(x, z); this.look = 0.5; this.x = x; this.z = z; }
        this.k = jumped ? this.goal : this.k + (this.goal - this.k) * (1 - Math.exp(-dt / (this.goal > this.k ? 8 : 3)));
        return this.k;
    }
}

/** The lamps' light on the ground at (x, z), as the map near the player has it: 0 none .. 1 right under a street lamp. For what is
 *  drawn without the scene's lights (world/puffs.ts). 0 outside the map, and before it has first been drawn. */
export function lampAt(x: number, z: number): number {
    const i = Math.floor((x - cx + LAMP_SPAN / 2) / M), j = Math.floor((z - cz + LAMP_SPAN / 2) / M);
    return i >= 0 && i < N && j >= 0 && j < N ? Math.min(1, acc[(j * N + i) * 4]!) : 0;
}

/** How large the glow round a lamp is and how strong, in haze `k` (0 none .. 1 thick fog), as shares of a clear night's: fog lights up all
 *  round a lamp, wide and soft. */
export const glowIn = (k: number) => ({ size: 1 + 1.8 * k, strong: 1 - 0.3 * k });
/** What hangs in the air for a lamp to light up, as so much fog (0..1): falling snow a good deal, rain a little. */
export const aloft = (a: { fog: number; rain: number; snowfall: number }) => Math.max(a.fog, 0.6 * a.snowfall, 0.3 * a.rain);
/** How hazy the air is for the lamps now, 0..1 (the cars' too: headlights.ts). */
export const hazy = { value: 0 };

/** Once a frame: how bright the lamps are (0 by day), how much glows round them (0..1: `aloft`), the share of the homes' windows that are lit, and the map round the player. */
export function updateLamps(x: number, z: number, night: number, fog = 0, windows = share) {
    lampMap.w = night;
    hazy.value = smooth(fog, 0.05, 0.7);
    const { size, strong } = glowIn(hazy.value);
    haloMaterial.size = HALO * size; doorMaterial.size = DOOR_HALO * size;
    haloMaterial.opacity = 0.95 * night * strong;
    haloMaterial.visible = doorHalos.visible = night > 0.02;
    doorMaterial.opacity = 0.9 * night * strong;
    bulb.value.setRGB(1, 0.84, 0.58).multiplyScalar(0.5 + 0.7 * night);
    if (night <= 0.001) return;
    if (Math.abs(windows - share) >= SHARES) { share = windows; dirty = true; }
    if (painted) { show(); return; }
    if (!dirty && Math.abs(x - cx) < MOVE && Math.abs(z - cz) < MOVE) return;
    // (the first time, and after a jump, at once: the old map is of another place)
    const near = Math.abs(x - cx) < 2 * MOVE && Math.abs(z - cz) < 2 * MOVE;
    cx = Math.round(x / 20) * 20; cz = Math.round(z / 20) * 20;
    paint();
    if (!near) show();
}

/** The colour of a lamp's glowing glass (linear, unlit): pale by day. */
export const bulb = { value: new Color(1, 1, 1) };

export function haloTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,240,210,1)'); r.addColorStop(0.12, 'rgba(255,205,130,0.7)');
        r.addColorStop(0.4, 'rgba(255,180,100,0.22)'); r.addColorStop(1, 'rgba(255,180,90,0)');
        g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    }
    return new CanvasTexture(c);
}
/** How wide a street lamp's and a small lamp's glow is on a clear night (m). */
const HALO = 5, DOOR_HALO = 1.8;
/** A glow that grows in the fog (`clear`: its width on a clear night). Near by it would fill the picture, and cost as much: there it is no wider than
 *  0.4 of its height, or than on a clear night. And far off in the fog it goes out in its own warm colour: three adds the fog's. */
export function inFog(m: PointsMaterial, clear: number): PointsMaterial {
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', `gl_PointSize = min( gl_PointSize, scale * max( 0.8, ${clear.toFixed(1)} / - mvPosition.z ) );\n#include <logdepthbuf_vertex>`);
        s.uniforms.uHazy = hazy;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHazy;').replace('#include <fog_fragment>', `vec3 clearGlow = gl_FragColor.rgb;
            #include <fog_fragment>
            #ifdef USE_FOG
                gl_FragColor.rgb = mix( gl_FragColor.rgb, clearGlow * ( 1.0 - 0.85 * fogFactor ), uHazy );
            #endif`);
    };
    m.customProgramCacheKey = () => `in-fog-${clear}`;
    return m;
}
/** The glow round a lamp's head, seen from far off. */
const haloMaterial = inFog(new PointsMaterial({ map: haloTexture(), size: HALO, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false }), HALO);
haloMaterial.visible = false;

/** The glow of every small lamp round the player, in one draw call; none by day. */
const MOST = 512, doorMaterial = inFog(new PointsMaterial({ map: haloMaterial.map, size: DOOR_HALO, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false }), DOOR_HALO);
export const doorHalos = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(MOST * 3), 3)), doorMaterial);
doorHalos.name = 'door-halos';
doorHalos.frustumCulled = doorHalos.visible = false;
doorHalos.renderOrder = 6;
function glow() {
    const at = doorHalos.geometry.getAttribute('position');
    let n = 0;
    for (const list of groups.values()) for (const l of list) if (l.small && n < MOST && Math.abs(l.x - cx) < LAMP_SPAN / 2 && Math.abs(l.z - cz) < LAMP_SPAN / 2) at.setXYZ(n++, l.x, l.y, l.z);
    at.needsUpdate = true;
    doorHalos.geometry.setDrawRange(0, n);
}

/** Halos at lamp heads (world positions), one draw call; dispose its geometry. */
export function lampHalos(lamps: readonly Lamp[]): Points {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(lamps.flatMap((l) => [l.x, l.y, l.z]), 3));
    const p = new Points(g, haloMaterial);
    p.name = 'lamp-halos';
    p.renderOrder = 6;           // over the sky
    return p;
}
