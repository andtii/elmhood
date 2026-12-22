// The courtyards and gardens behind tile +1_+1's buildings: what people leave standing in them.
// Added to the tile's furniture (props.ts). `solid` can't be walked through, `soft` can,
// `summer` is out from May to September.
import { Color } from 'three';
import type { MeshBuilder } from '@elmhood/town-kit';
import { Spot, cafeTable, picnicTable, type HeightAt } from './furniture.ts';

const STEEL = new Color('#8f9699'), WOOD = new Color('#8a6a48'), DARK = new Color('#25282a'), SAND = new Color('#d4c59a'), SOIL = new Color('#4d3a2a'), WHITE = new Color('#eceae2');
const RED = new Color('#8c3a2e'), GREEN = new Color('#4f7042'), BLUE = new Color('#3e6288'), YELLOW = new Color('#d9b23c'), TILE = new Color('#5b4038');
const PAINTS = [DARK, BLUE, RED, GREEN, new Color('#b9bcbd'), new Color('#6d4a68')];

/** A bar between two points (s, t, y), square, r thick either way (seen from all sides). */
function bar(k: Spot, a: [number, number, number], b: [number, number, number], r: number, c: Color) {
    const P = k.p(...a), Q = k.p(...b), d = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(...d) || 1;
    const up = Math.abs(d[1] / l) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    const x = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], lx = Math.hypot(...x) || 1;
    const X = x.map((v) => v / lx), y = [(X[1] * d[2] - X[2] * d[1]) / l, (X[2] * d[0] - X[0] * d[2]) / l, (X[0] * d[1] - X[1] * d[0]) / l];
    for (const n of [X, y]) {
        const o = n === X ? y : X;
        for (const e of [-1, 1]) {
            const at = (p: number[], f: number): [number, number, number] => [p[0] + (n[0] * e + o[0] * f) * r, p[1] + (n[1] * e + o[1] * f) * r, p[2] + (n[2] * e + o[2] * f) * r];
            k.m.quad(at(P, -1), at(Q, -1), at(Q, 1), at(P, 1), c, [n[0] * e, n[1] * e, n[2] * e]);
        }
    }
}

/** A bicycle standing along (dx, dz). */
function bicycle(k: Spot, paint: Color) {
    for (const s of [-0.53, 0.53]) for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2;
        const q = (g: number, r: number) => k.p(s + Math.cos(g) * r, 0, 0.35 + Math.sin(g) * r);
        k.sheet(q(a, 0.29), q(b, 0.29), q(b, 0.35), q(a, 0.35), DARK, k.n(0, 1));
    }
    const J: Record<string, [number, number, number]> = { r: [-0.53, 0, 0.35], f: [0.53, 0, 0.35], p: [-0.06, 0, 0.3], s: [-0.2, 0, 0.82], h: [0.36, 0, 0.84] };
    for (const [a, b] of ['rp', 'ps', 'rs', 'ph', 'sh', 'hf'].map((e) => [J[e[0]], J[e[1]]])) bar(k, a, b, 0.018, paint);
    bar(k, [0.36, 0, 0.84], [0.32, 0, 1.0], 0.016, DARK);
    bar(k, [0.3, -0.28, 1.0], [0.3, 0.28, 1.0], 0.016, DARK);
    k.box(-0.34, -0.08, -0.07, 0.07, 0.85, 0.9, DARK);
    if (paint === RED || paint === DARK) k.box(0.42, 0.72, -0.17, 0.17, 0.72, 0.95, WOOD);
}

/** A rack along (dx, dz) with n places, the bikes across it; about two in three are taken. */
export function bikeRack(m: MeshBuilder, heightAt: HeightAt, x: number, z: number, dx: number, dz: number, n: number) {
    const k = new Spot(m, heightAt, x, z, dx, dz), L = n * 0.55;
    for (const t of [-0.28, 0.28]) k.box(-L / 2, L / 2, t - 0.02, t + 0.02, 0.02, 0.06, STEEL);
    for (let i = 0; i < n; i++) {
        const s = -L / 2 + (i + 0.5) * 0.55, [px, , pz] = k.p(s + 0.12, 0.35, 0);
        for (const t of [-0.28, 0.24]) k.box(s - 0.015, s + 0.015, t, t + 0.03, 0, 0.55, STEEL);
        k.box(s - 0.015, s + 0.015, -0.28, 0.27, 0.55, 0.58, STEEL);
        if ((i * 7 + Math.round(x)) % 3) bicycle(new Spot(m, heightAt, px, pz, -k.az + 0.08 * ((i % 3) - 1), k.ax), PAINTS[(i * 5 + Math.round(Math.abs(z))) % PAINTS.length]);
    }
}

/** A swing frame with two seats. */
function swings(k: Spot) {
    for (const s of [-1.8, 1.8]) for (const t of [-0.9, 0.9]) bar(k, [s, t, 0], [s, 0, 2.2], 0.05, RED);
    bar(k, [-1.8, 0, 2.2], [1.8, 0, 2.2], 0.05, STEEL);
    for (const s of [-0.8, 0.8]) {
        for (const e of [-0.22, 0.22]) bar(k, [s + e, 0, 0.5], [s + e, 0, 2.2], 0.01, STEEL);
        k.box(s - 0.25, s + 0.25, -0.1, 0.1, 0.45, 0.5, DARK);
    }
}

function sandPit(k: Spot, r = 1.5) {
    k.box(-r, r, -r, r, -0.1, 0.1, SAND);
    for (const e of [-r, r]) { k.box(-r - 0.08, r + 0.08, e - 0.08, e + 0.08, -0.2, 0.26, WOOD); k.box(e - 0.08, e + 0.08, -r, r, -0.2, 0.26, WOOD); }
    k.round(0.5, 0.3, 0.12, 0.16, 0.1, 0.32, RED, 6);
    k.box(-0.7, -0.4, -0.5, -0.3, 0.1, 0.26, YELLOW);
}

/** A small slide: ladder, platform, chute. */
function slide(k: Spot) {
    for (const s of [-0.35, 0.35]) for (const t of [-0.35, 0.35]) k.box(s - 0.04, s + 0.04, t - 0.04, t + 0.04, 0, 2.1, WOOD);
    k.box(-0.4, 0.4, -0.4, 0.4, 1.15, 1.22, WOOD);
    for (const t of [-0.38, 0.38]) k.box(-0.4, 0.4, t - 0.02, t + 0.02, 1.4, 1.75, BLUE);
    for (let y = 0.25; y < 1.2; y += 0.25) k.box(-0.55 + y * 0.1, -0.48 + y * 0.1, -0.3, 0.3, y, y + 0.04, WOOD);
    k.sheet(k.p(0.4, -0.25, 1.2), k.p(0.4, 0.25, 1.2), k.p(2.3, 0.25, 0.25), k.p(2.3, -0.25, 0.25), YELLOW, k.n(0.4, 0, 0.9));
    for (const t of [-0.25, 0.25]) k.sheet(k.p(0.4, t, 1.2), k.p(2.3, t, 0.25), k.p(2.3, t, 0.42), k.p(0.4, t, 1.4), YELLOW, k.n(0, 1));
}

/** The rack for beating rugs, found in every yard of flats. */
function rugRack(k: Spot) {
    for (const s of [-1.2, 1.2]) { k.box(s - 0.04, s + 0.04, -0.04, 0.04, 0, 1.75, STEEL); k.box(s - 0.04, s + 0.04, -0.45, 0.45, 0, 0.06, STEEL); }
    for (const y of [1.15, 1.7]) bar(k, [-1.2, 0, y], [1.2, 0, y], 0.04, STEEL);
    bar(k, [-1.2, 0.35, 1.45], [1.2, 0.35, 1.45], 0.04, STEEL);
    for (const s of [-1.2, 1.2]) bar(k, [s, 0, 1.45], [s, 0.35, 1.45], 0.04, STEEL);
}

/** A washing line between two posts, some of the washing on it (`dry`). */
function washingLine(k: Spot, dry: Spot, L = 4) {
    for (const s of [-L / 2, L / 2]) { k.box(s - 0.04, s + 0.04, -0.04, 0.04, 0, 1.9, STEEL); k.box(s - 0.03, s + 0.03, -0.5, 0.5, 1.84, 1.9, STEEL); }
    for (const t of [-0.4, 0.4]) bar(k, [-L / 2, t, 1.86], [L / 2, t, 1.86], 0.006, WHITE);
    const wash: [number, number, number, number, Color][] = [[-1.5, 0.4, 0.9, 1.2, WHITE], [-0.35, 0.4, 0.55, 0.65, BLUE], [0.4, 0.4, 0.5, 0.7, YELLOW], [-0.9, -0.4, 0.4, 0.85, RED], [0.2, -0.4, 1.2, 1.1, new Color('#c9d3d6')]];
    for (const [s, t, w, h, c] of wash) dry.sheet(k.p(s, t, 1.85), k.p(s + w, t, 1.85), k.p(s + w, t + 0.06, 1.85 - h), k.p(s, t + 0.06, 1.85 - h), c, k.n(0, 1));
}

function trampoline(k: Spot, r = 1.6) {
    k.round(0, 0, r - 0.25, r - 0.25, 0.8, 0.82, DARK, 14);
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, b = ((i + 1) / 14) * Math.PI * 2, q = (g: number, d: number) => k.p(Math.cos(g) * d, Math.sin(g) * d, 0.83);
        k.sheet(q(a, r - 0.28), q(b, r - 0.28), q(b, r), q(a, r), BLUE, [0, 1, 0]);
        if (i % 2 === 0) {
            const [s, t] = [Math.cos(a) * r, Math.sin(a) * r];
            bar(k, [s, t, 0], [s, t, 2.4], 0.025, STEEL);
            const c = ((i + 2) / 14) * Math.PI * 2;
            bar(k, [s, t, 2.4], [Math.cos(c) * r, Math.sin(c) * r, 2.4], 0.015, DARK);
        }
    }
}

/** A child's playhouse, door towards +s. */
function playhouse(k: Spot) {
    k.box(-0.9, 0.9, -0.8, 0.8, 0, 1.3, RED);
    for (const e of [-1, 1]) {
        k.sheet(k.p(-1.05, 0, 2), k.p(1.2, 0, 2), k.p(1.2, e * 1, 1.15), k.p(-1.05, e * 1, 1.15), TILE, k.n(0, e, 1));
        k.m.tri(k.p(e * 0.9, -0.8, 1.3), k.p(e * 0.9, 0.8, 1.3), k.p(e * 0.9, 0, 1.95), RED, k.n(e, 0));
    }
    k.box(0.9, 0.93, -0.35, 0.2, 0, 1.15, WHITE);
    k.box(0.93, 0.95, -0.28, 0.13, 0.05, 1.08, GREEN);
    for (const e of [-1, 1]) k.box(-0.3, 0.3, e > 0 ? 0.8 : -0.83, e > 0 ? 0.83 : -0.8, 0.6, 1.1, WHITE);
}

/** Raised beds, n in a row, something green in them. */
function beds(k: Spot, n: number) {
    for (let i = 0; i < n; i++) {
        const s = i * 1.6;
        k.box(s, s + 1.2, -1.2, 1.2, 0, 0.3, WOOD);
        k.box(s + 0.06, s + 1.14, -1.14, 1.14, 0.3, 0.32, SOIL);
        for (let j = 0; j < 5; j++) k.round(s + 0.35 + (j % 2) * 0.45, -0.9 + j * 0.45, 0.18, 0, 0.3, 0.52 + 0.06 * ((i + j) % 3), GREEN, 5);
    }
}

function compost(k: Spot) {
    for (let y = 0.05; y < 0.85; y += 0.2) for (const e of [-0.5, 0.5]) { k.box(-0.5, 0.5, e - 0.02, e + 0.02, y, y + 0.13, WOOD); k.box(e - 0.02, e + 0.02, -0.5, 0.5, y, y + 0.13, WOOD); }
    k.box(-0.47, 0.47, -0.47, 0.47, 0, 0.6, SOIL);
}

/** Firewood stacked under a little roof. */
function woodPile(k: Spot) {
    k.box(-1, 1, -0.3, 0.3, 0, 1.1, new Color('#9a7a55'));
    for (let i = 0; i < 24; i++) k.round(-0.9 + (i % 8) * 0.25, 0.26, 0.07, 0.07, 0.12 + Math.floor(i / 8) * 0.34, 0.14 + Math.floor(i / 8) * 0.34, WOOD, 5);
    k.sheet(k.p(-1.15, -0.4, 1.3), k.p(1.15, -0.4, 1.3), k.p(1.15, 0.5, 1.15), k.p(-1.15, 0.5, 1.15), TILE, k.n(0, 0.2, 1));
}

/** A litter of toys round a play place: a ball and a tricycle's worth of colour. */
function toys(k: Spot) { k.round(0, 0, 0.08, 0.13, 0, 0.12, YELLOW, 6); k.box(0.8, 1.1, 0.2, 0.4, 0, 0.18, BLUE); k.box(-0.9, -0.65, -0.5, -0.3, 0, 0.14, RED); }

export function buildYards(solid: MeshBuilder, soft: MeshBuilder, summer: MeshBuilder, heightAt: HeightAt) {
    const on = (x: number, z: number, dx = 1, dz = 0) => new Spot(solid, heightAt, x, z, dx, dz);
    const by = (x: number, z: number, dx = 1, dz = 0) => new Spot(soft, heightAt, x, z, dx, dz);

    // ---- the flats on Prinsgatan: the lawn between 12, 14 and the long block ----
    swings(by(449, -297.5, 0.97, 0.2));
    sandPit(by(443.5, -298.8, 0.97, 0.2));
    slide(on(444.5, -293.8, 0.97, 0.2));
    toys(by(446.5, -300.5, 0.9, 0.4));
    picnicTable(on(454, -294.4, 0.97, 0.2));
    rugRack(on(480.5, -291, 0.19, -0.98));
    bikeRack(soft, heightAt, 437.4, -321.5, -0.19, 0.98, 8);
    bikeRack(soft, heightAt, 466, -345.4, 0.98, 0.19, 8);
    playhouse(on(440.5, -303.5, 0.97, 0.2));
    // ---- behind Prinsgatan 10 ----
    washingLine(by(436, -270, 0.16, -0.99), new Spot(summer, heightAt, 436, -270, 0.16, -0.99));
    sandPit(by(425.5, -277, 0.99, 0.16), 1.2);
    rugRack(on(428, -265.5, 0.16, -0.99));
    picnicTable(on(427.5, -271.5, 0.16, -0.99));
    bikeRack(soft, heightAt, 419.6, -280, -0.16, 0.99, 6);
    // ---- Prinsgatan 15 and the yard of Norra Esplanaden 18 ----
    bikeRack(soft, heightAt, 388.1, -314.2, -0.3, 0.95, 6);
    rugRack(on(346, -320.5, 0.93, 0.37));
    picnicTable(on(344.5, -331, 0.93, 0.37));
    beds(by(350.5, -326.5, 0.93, 0.37), 2);
    // ---- the flats by the library ----
    bikeRack(soft, heightAt, 266.6, -418.2, 0.98, 0.17, 7);
    sandPit(by(276.5, -421.5, 0.98, 0.17), 1.1);
    // ---- Skolgatan 4B and the yellow house ----
    beds(by(360.5, -503.6, 0.05, 1), 3); // (behind the garage, clear of its gate)
    cafeTable(on(355.2, -490.6, 0.05, 1), WHITE, true);
    trampoline(on(360.6, -488.9));
    compost(on(363.5, -497, 1, 0));
    woodPile(on(353.1, -484.9, 1, 0.05));
    cafeTable(on(337.3, -461.5, 0.08, -1), WHITE, true);
}
