// What people have in their gardens and yards in tile -1_+0: bushes, picnic tables, sheds, washing
// lines, a trampoline, a compost. Like furniture.ts: geometry in world coordinates.
import { Color } from 'three';
import { LocalFrame, frameBox, gableRoof } from '@elmhood/town-kit';
import { spot, type Build } from './furniture.ts';

const LEAF = new Color('#5f7f45'), LEAF2 = new Color('#718f52'), WOOD = new Color('#8b6f4e'), GREY = new Color('#8f9497'), NET = new Color('#22262b'), BLUE = new Color('#2b5c9c');
const WHITE = new Color('#efeee8'), RED = new Color('#8a3327'), TILE = new Color('#3a3b3e'), EARTH = new Color('#4c3b2c');

/** A round bush `r` across, flowering in `flower` if given. */
export function bush(b: Build, x: number, z: number, r: number, flower?: Color) {
    const f = spot(b, x, z, x * 1.7), N = 7;
    const ring = (k: number, y: number) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, q = r * k * (1 + 0.13 * Math.sin(i * 4.1 + z)); return f.P(Math.cos(a) * q, Math.sin(a) * q, y * r); });
    const rings = [ring(0.8, -0.1), ring(1, 0.5), ring(0.72, 1.05)], top = f.P(0, 0, r * 1.25);
    for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, a = ((i + 0.5) / N) * Math.PI * 2;
        const c = (k: number) => (flower && (i + k) % 2 ? flower : (i + k) % 3 ? LEAF : LEAF2);
        for (let k = 0; k < 2; k++) b.m.quad(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], k ? c(k) : LEAF, f.N(Math.cos(a), Math.sin(a), k ? 0.7 : 0));
        b.m.tri(rings[2][i], rings[2][j], top, c(2), f.N(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 1));
    }
}

/** A wooden picnic table with its two benches, along u. */
export function picnicTable(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -0.9, 0.9, -0.36, 0.36, 0.68, 0.73, WOOD);
    for (const v of [-0.68, 0.68]) frameBox(b.m, f, -0.9, 0.9, v - 0.13, v + 0.13, 0.4, 0.45, WOOD);
    for (const u of [-0.65, 0.65]) {
        frameBox(b.m, f, u - 0.04, u + 0.04, -0.78, 0.78, 0.34, 0.4, WOOD);
        for (const v of [-0.4, 0.4]) frameBox(b.m, f, u - 0.04, u + 0.04, v - 0.05, v + 0.05, -0.1, 0.68, WOOD);
    }
    frameBox(b.solid, f, -0.9, 0.9, -0.36, 0.36, -0.2, 0.73, WOOD);
    frameBox(b.solid, f, -0.9, 0.9, -0.8, 0.8, -0.2, 0.45, WOOD);
}

/** A café table with two folding chairs. */
export function cafeTable(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -0.35, 0.35, -0.35, 0.35, 0.7, 0.73, WHITE);
    frameBox(b.m, f, -0.04, 0.04, -0.04, 0.04, -0.1, 0.7, GREY);
    for (const s of [-1, 1]) {
        const q = new LocalFrame(...chair(f, s), f.angle, f.base);
        frameBox(b.m, q, -0.2, 0.2, -0.2, 0.2, 0.42, 0.46, NET);
        frameBox(b.m, q, s * 0.2 - 0.02, s * 0.2 + 0.02, -0.2, 0.2, 0.46, 0.86, NET);
        for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) frameBox(b.m, q, u - 0.015, u + 0.015, v - 0.015, v + 0.015, -0.1, 0.42, NET);
    }
    frameBox(b.solid, f, -0.35, 0.35, -0.35, 0.35, -0.2, 0.73, WHITE);
}
const chair = (f: LocalFrame, s: number): [number, number] => { const [x, , z] = f.P(s * 0.68, 0, 0); return [x, z]; };

/** A small red shed with white corners, `w` along u and `d` deep, its door facing v. */
export function shed(b: Build, x: number, z: number, angle: number, w = 3.2, d = 2.4) {
    const f = spot(b, x, z, angle), u = w / 2, v = d / 2;
    for (const m of [b.m, b.solid]) frameBox(m, f, -u, u, -v, v, -0.6, 2.1, RED);
    for (const s of [-1, 1]) {
        for (const t of [-1, 1]) frameBox(b.m, f, s * u - 0.07, s * u + 0.07, t * v - 0.07, t * v + 0.07, -0.1, 2.1, WHITE);
        b.m.tri(f.P(s * u, -v, 2.1), f.P(s * u, v, 2.1), f.P(s * u, 0, 3), RED, f.N(s, 0, 0));
    }
    frameBox(b.m, f, -0.45, 0.45, v, v + 0.04, 0, 1.9, WHITE);
    frameBox(b.m, f, -0.37, 0.37, v + 0.04, v + 0.06, 0, 1.82, RED);
    gableRoof(b.m, f, { u0: -u, u1: u, W: v, eave: 2.15, ridge: 3.1, over: 0.25, gableOver: [0.25, 0.25], thick: 0.08, colour: TILE, under: WHITE, fascia: WHITE });
}

const CLOTHES = ['#e8e6df', '#b7c6d6', '#c98f8a', '#e3d9b8', '#7f96ad'].map((c) => new Color(c));

/** A washing line along u between two posts; the washing hangs out when `out`. */
export function clothesLine(b: Build, x: number, z: number, angle: number, L: number, out: boolean) {
    const f = spot(b, x, z, angle);
    for (const s of [-1, 1]) {
        frameBox(b.m, f, s * L / 2 - 0.04, s * L / 2 + 0.04, -0.04, 0.04, -0.4, 1.95, GREY);
        frameBox(b.m, f, s * L / 2 - 0.03, s * L / 2 + 0.03, -0.6, 0.6, 1.9, 1.96, GREY);
        frameBox(b.solid, f, s * L / 2 - 0.05, s * L / 2 + 0.05, -0.05, 0.05, -0.4, 1.95, GREY);
    }
    for (const v of [-0.55, 0, 0.55]) frameBox(b.m, f, -L / 2, L / 2, v - 0.006, v + 0.006, 1.92, 1.935, WHITE);
    if (!out) return;
    for (let i = 0; i < 9; i++) {
        const v = [-0.55, 0, 0.55][i % 3], u = -L / 2 + 0.5 + ((i * 1.37) % (L - 1.4)), w = 0.4 + (i % 4) * 0.12;
        for (const s of [-1, 1]) b.m.quad(f.P(u, v, 1.92), f.P(u + w, v, 1.92), f.P(u + w, v + 0.04, 1.15 - (i % 3) * 0.1), f.P(u, v + 0.02, 1.15 - (i % 3) * 0.1), CLOTHES[i % CLOTHES.length], f.N(0, s, 0));
    }
}

/** A round garden trampoline with a blue edge and a safety net's posts. */
export function trampoline(b: Build, x: number, z: number, r = 1.8) {
    const f = spot(b, x, z, 0.2), N = 12;
    const P = (k: number, i: number, y: number) => f.P(Math.cos((i / N) * Math.PI * 2) * r * k, Math.sin((i / N) * Math.PI * 2) * r * k, y);
    for (let i = 0; i < N; i++) {
        b.m.tri(f.P(0, 0, 0.8), P(0.85, i, 0.8), P(0.85, i + 1, 0.8), NET, [0, 1, 0]);
        b.m.quad(P(0.85, i, 0.82), P(0.85, i + 1, 0.82), P(1, i + 1, 0.82), P(1, i, 0.82), BLUE, [0, 1, 0]);
        const a = ((i + 0.5) / N) * Math.PI * 2;
        b.m.quad(P(1, i, 0.72), P(1, i + 1, 0.72), P(1, i + 1, 0.82), P(1, i, 0.82), BLUE, f.N(Math.cos(a), Math.sin(a), 0));
        if (i % 2) continue;
        const [px, , pz] = P(1, i, 0), q = new LocalFrame(px, pz, 0, f.base);
        frameBox(b.m, q, -0.025, 0.025, -0.025, 0.025, -0.3, 2.5, GREY);
    }
    frameBox(b.solid, f, -r * 0.75, r * 0.75, -r * 0.75, r * 0.75, -0.2, 0.8, NET);
}

/** A slatted compost bin, half full. */
export function compost(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    for (let y = 0; y < 0.9; y += 0.2) for (const s of [-0.55, 0.55]) {
        frameBox(b.m, f, -0.6, 0.6, s - 0.02, s + 0.02, y, y + 0.14, WOOD);
        frameBox(b.m, f, s - 0.02, s + 0.02, -0.6, 0.6, y, y + 0.14, WOOD);
    }
    frameBox(b.m, f, -0.5, 0.5, -0.5, 0.5, -0.1, 0.55, EARTH);
    frameBox(b.solid, f, -0.6, 0.6, -0.6, 0.6, -0.2, 0.9, WOOD);
}
