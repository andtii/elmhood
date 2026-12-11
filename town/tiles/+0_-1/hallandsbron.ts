// Hallandsvägen's bridge in this tile: the striped guard on its sides over Knutsgatan, the store by its
// abutment, the railings on up the ramp, the gantry and the road signs. The bridge itself is the
// client's (world/ground/deck.ts). See refs.md.
import { Color } from 'three';
import { HALLANDSBRON, axisAt, bridgeHeight, deckPoint } from '@elmhood/protocol';
import { LocalFrame, bar, frameBox, shrubs, type V3, type Yard } from '@elmhood/town-kit';
import { BoardSheet, INK, arrow, plate, speed, through, word, type Board } from '../-2_+0/boards.ts';
import { against, number, signpost } from '../-2_+0/road.ts';

type P2 = [number, number];
const B = HALLANDSBRON, A = B.across;
const BLUE = new Color('#1d4f9c'), YELLOW = new Color('#f0a22a'), STEEL = new Color('#8d9397'), RAIL = new Color('#aeaba2'), SLATE = new Color('#7d8286'), IRON = new Color('#42464a');
const CONCRETE = new Color('#b5b2ab'), RED = new Color('#c4322b'), WHITE = new Color('#e9e8e2'), PRIORITY = new Color('#f0b81c'), FLOWERS = new Color('#e0b93a');

/** Which way a sign looks whose readers drive east, or west, at x on the bridge's axis. */
const reader = (x: number, way: 'east' | 'west') => { const { t } = axisAt(B, x); return way === 'east' ? against(t[0], t[1]) : against(-t[0], -t[1]); };

export function hallandsbron(b: Yard, boards: BoardSheet) {
    stripes(b);
    store(b);
    for (const p of [[46.4, 119.6], [47, 111.4]] as P2[]) block(b, p);
    for (const side of [-1, 1] as const) ramp(b, side);
    gantry(b, boards);
    signs(b, boards);
    // bushes outside the pavement, on the top of the bank
    for (const [x0, x1] of [[104, 119], [121, 137]]) shrubs(b, deckPoint(B, x0, 11.2), deckPoint(B, x1, 11.2), 12, 0.6, FLOWERS);
}

/** Blue and yellow plates along the slab's lower edge, over the street. */
function stripes(b: Yard) {
    for (const [u, out] of [[A.north + 1.25 - 0.03, -1], [A.south - 1.25 + 0.03, 1]]) {
        const at = (x: number, y: number): V3 => { const [px, pz] = deckPoint(B, x, u); return [px, bridgeHeight(B, x) + y, pz]; };
        for (let x = 49.6, k = 0; x < 58.1; k++) {
            const w = k % 2 ? 0.2 : 0.34, { t } = axisAt(B, x);
            b.m.quad(at(x, -1.13), at(x + w, -1.13), at(x + w, -0.63), at(x, -0.63), k % 2 ? YELLOW : BLUE, [-t[1] * out, 0, t[0] * out]);
            x += w;
        }
    }
}

/** The fenced store between the street and the abutment: steel beams below, grey boards above, two gates. */
function store(b: Yard) {
    const wall = (p: P2, q: P2, kind: 'boards' | 'gate') => {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 2)), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), s = L / n / 2;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t, f = new LocalFrame(x, z, ang, b.y(x, z));
            frameBox(b.solid, f, -s, s, -0.08, 0.08, -0.4, 2.2, SLATE);
            for (const u of [-s, s]) frameBox(b.m, f, u - 0.05, u + 0.05, -0.06, 0.06, -0.4, 2.2, STEEL);
            if (kind === 'gate') {
                for (let u = -s + 0.12; u < s; u += 0.13) frameBox(b.m, f, u - 0.012, u + 0.012, -0.012, 0.012, 0.08, 2.1, IRON);
                for (const y of [0.1, 1.1, 2.1]) frameBox(b.m, f, -s, s, -0.025, 0.025, y - 0.03, y + 0.03, IRON);
                continue;
            }
            // the beams' ribs
            for (let y = -0.3; y < 0.95; y += 0.16) frameBox(b.m, f, -s, s, -0.07, 0.07 - 0.03 * (Math.round(y / 0.16) % 2 === 0 ? 1 : 0), y, y + 0.16, STEEL);
            frameBox(b.m, f, -s + 0.02, s - 0.02, -0.04, 0.04, 1, 2.15, SLATE);
            frameBox(b.m, f, -s + 0.02, s - 0.02, -0.045, 0.045, 1.56, 1.575, IRON);
        }
    };
    const p: P2 = [61.9, 109.2], q: P2 = [58.2, 122.7], at = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    wall([65, 109.4], p, 'boards');
    for (const [t0, t1, kind] of [[0, 0.55, 'boards'], [0.55, 0.67, 'gate'], [0.67, 0.8, 'boards'], [0.8, 0.9, 'gate'], [0.9, 1, 'boards']] as const) wall(at(t0), at(t1), kind);
    wall(q, [62.6, 123.4], 'boards');
}

/** A concrete block with red and yellow reflectors, at the mouth of the car park under the bridge. */
function block(b: Yard, [x, z]: P2) {
    const f = new LocalFrame(x, z, Math.PI / 2 + 0.18, b.y(x, z)), c = (u: number, v: number, y: number) => f.P(u, v, y);
    for (const s of [-1, 1]) {
        b.m.quad(c(-0.95, 0.32 * s, -0.1), c(0.95, 0.32 * s, -0.1), c(0.7, 0.14 * s, 0.6), c(-0.7, 0.14 * s, 0.6), CONCRETE, f.N(0, s, 0.2));
        b.m.quad(c(0.95 * s, -0.32, -0.1), c(0.95 * s, 0.32, -0.1), c(0.7 * s, 0.14, 0.6), c(0.7 * s, -0.14, 0.6), CONCRETE, f.N(s, 0, 0.2));
        for (let k = 0; k < 7; k++) {
            const u0 = -0.49 + k * 0.14, v = (y: number) => s * (0.32 - (0.18 * (y + 0.1)) / 0.7 + 0.008);
            b.m.quad(c(u0, v(0.22), 0.22), c(u0 + 0.14, v(0.22), 0.22), c(u0 + 0.14, v(0.42), 0.42), c(u0, v(0.42), 0.42), k % 2 ? RED : YELLOW, f.N(0, s, 0.2));
        }
    }
    b.m.quad(c(-0.7, -0.14, 0.6), c(0.7, -0.14, 0.6), c(0.7, 0.14, 0.6), c(-0.7, 0.14, 0.6), CONCRETE, [0, 1, 0]);
    frameBox(b.solid, f, -0.9, 0.9, -0.26, 0.26, -0.1, 0.6, CONCRETE);
}

/** The bridge's railing goes on beside the pavement, to where the bank is low. */
function ramp(b: Yard, side: 1 | -1) {
    const u = side > 0 ? A.southWalk - 0.12 : A.northWalk + 0.12, end = side > 0 ? 96 : 99, step = 1.5;
    const at = (x: number, y: number, du = 0): V3 => {
        // the last of it bends away, and down
        const k = Math.max(0, (x - end + 3) / 3), [px, pz] = deckPoint(B, x, u + side * (k * k * 0.8) - side * du);
        return [px, bridgeHeight(B, x) + 0.145 + y * (1 - 0.35 * k), pz];
    };
    const beam = (x: number, q: number, y0: number, y1: number, d0: number, d1: number) => {
        const [p0, p1, p2, p3] = [at(x, y0, d1), at(q, y0, d1), at(q, y1, d1), at(x, y1, d1)], [r0, r1, r2, r3] = [at(x, y0, d0), at(q, y0, d0), at(q, y1, d0), at(x, y1, d0)];
        const { t } = axisAt(B, x), n: V3 = [t[1] * side, 0, -t[0] * side];
        b.m.quad(p0, p1, p2, p3, RAIL, n); b.m.quad(r0, r1, r2, r3, RAIL, [-n[0], 0, -n[2]]); b.m.quad(p3, p2, r2, r3, RAIL, [0, 1, 0]); b.m.quad(p0, p1, r1, r0, RAIL, [0, -1, 0]);
    };
    for (let x = B.east; x < end - 0.01; x += step) {
        const q = Math.min(end, x + step);
        beam(x, q, 1.04, 1.1, -0.06, 0.06);
        for (const y of [0.14, 0.86]) beam(x, q, y, y + 0.05, -0.025, 0.025);
        beam(x, q, 0.36, 0.5, 0.07, 0.16);
        for (let k = 0; k < 8; k++) { const s = x + ((q - x) * k) / 8; if (k) bar(b.m, at(s, 0.16), at(s, 0.88), 0.016, RAIL); else bar(b.m, at(s, -0.5), at(s, 1.06), 0.055, STEEL, 4); }
        const { t } = axisAt(B, x), [px, py, pz] = at((x + q) / 2, 0);
        frameBox(b.solid, new LocalFrame(px, pz, Math.atan2(t[1], t[0]), py), -step / 2 - 0.02, step / 2 + 0.02, -0.06, 0.06, -0.5, 1.1, RAIL);
    }
    bar(b.m, at(end, -0.5), at(end, 1.06), 0.055, STEEL, 4);
}

/** Over the lanes to the roundabout, for who comes over the bridge. */
const AHEAD: Board = {
    w: 4, h: 2.4, paint: (g, w, h) => {
        plate(g, w, h * 0.74, INK.blue, INK.white);
        g.save(); g.translate(0, h * 0.75); plate(g, w, h * 0.25, INK.white, INK.black); g.restore();
        through(g, w * 0.1, h * 0.36, h * 0.3, 'ahead', INK.white);
        number(g, '120', w * 0.2, h * 0.06, w * 0.21, h * 0.17);
        word(g, 'TINGSRYD', w * 0.69, h * 0.145, h * 0.16, INK.white, w * 0.5, 700);
        number(g, '23', w * 0.2, h * 0.27, w * 0.18, h * 0.17, true);
        number(g, '124', w * 0.4, h * 0.27, w * 0.21, h * 0.17);
        g.fillStyle = INK.white; g.fillRect(w * 0.2, h * 0.49, w * 0.76, h * 0.2);
        // a shopping trolley
        const x = w * 0.225, y = h * 0.52, s = h * 0.13;
        g.strokeStyle = g.fillStyle = INK.black; g.lineWidth = s * 0.1;
        g.strokeRect(x, y, s * 1.1, s);
        g.beginPath(); g.moveTo(x + s * 0.15, y + s * 0.25); g.lineTo(x + s * 0.3, y + s * 0.25); g.lineTo(x + s * 0.42, y + s * 0.65); g.lineTo(x + s * 0.88, y + s * 0.65); g.lineTo(x + s * 0.95, y + s * 0.32); g.lineTo(x + s * 0.34, y + s * 0.32); g.stroke();
        for (const k of [0.48, 0.82]) { g.beginPath(); g.arc(x + s * k, y + s * 0.82, s * 0.08, 0, 7); g.fill(); }
        word(g, 'IKEA ÄLMHULT', w * 0.63, h * 0.59, h * 0.14, INK.black, w * 0.58, 600);
        arrow(g, [[w * 0.06, h * 0.93], [w * 0.1, h * 0.93], [w * 0.1, h * 0.86], [w * 0.18, h * 0.86]], h * 0.035, INK.black);
        word(g, 'FROAFÄLLE', w * 0.44, h * 0.875, h * 0.14, INK.black, w * 0.46, 600);
    },
};
const CENTRUM: Board = {
    w: 2.5, h: 0.62, paint: (g, w, h) => {
        plate(g, w, h, INK.white, INK.black);
        arrow(g, [[w * 0.27, h * 0.78], [w * 0.27, h * 0.45], [w * 0.05, h * 0.45]], h * 0.11, INK.black);
        word(g, 'CENTRUM', w * 0.64, h * 0.5, h * 0.52, INK.black, w * 0.6, 600);
    },
};

/** From a mast in the middle of the road to one on the southern verge. */
function gantry(b: Yard, boards: BoardSheet) {
    const X = 98, N = deckPoint(B, X, 0), S = deckPoint(B, X, 11), L = Math.hypot(S[0] - N[0], S[1] - N[1]), road = bridgeHeight(B, X);
    const f = new LocalFrame(N[0], N[1], Math.atan2(S[1] - N[1], S[0] - N[0]), road), lo = 6.05, hi = 6.6;   // v is west, towards who reads it
    for (const u of [0, L]) {
        const [x, , z] = f.P(u, 0, 0), g = Math.min(0, b.y(x, z) - road) - 0.3;
        for (const [du, v] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) frameBox(b.m, f, u + du - 0.035, u + du + 0.035, v - 0.035, v + 0.035, g, hi, STEEL);
        for (let y = g + 0.4, i = 0; y < hi - 0.6; y += 0.6, i++) for (const v of [-0.18, 0.18]) bar(b.m, f.P(u + (i % 2 ? 0.18 : -0.18), v, y), f.P(u + (i % 2 ? -0.18 : 0.18), v, y + 0.6), 0.016, STEEL);
        frameBox(b.solid, f, u - 0.22, u + 0.22, -0.22, 0.22, g, hi, STEEL);
    }
    for (const y of [lo, hi]) for (const v of [-0.18, 0.18]) frameBox(b.m, f, 0, L, v - 0.03, v + 0.03, y - 0.03, y + 0.03, STEEL);
    for (let i = 0, n = Math.round(L / 0.6); i < n; i++) for (const v of [-0.18, 0.18]) bar(b.m, f.P((i * L) / n, v, i % 2 ? hi : lo), f.P(((i + 1) * L) / n, v, i % 2 ? lo : hi), 0.016, STEEL);
    boards.hang(b.m, f, CENTRUM, 6.02, 0.3, 1.55);
    boards.hang(b.m, f, AHEAD, 5.75, 0.3, 5);
}

function signs(b: Yard, boards: BoardSheet) {
    // on the bridge: 60 for who drives out of town, 40 for who drives in, on both sides
    const deck: Yard = { ...b, y: (x) => bridgeHeight(B, x) + 0.2 };
    const north = deckPoint(B, 38, A.north - 0.12), lamp = deckPoint(B, 36, A.south + 0.2);
    for (const [p, post] of [[north, true], [lamp, false]] as const) {
        const out = new LocalFrame(p[0], p[1], -reader(36, 'west'), bridgeHeight(B, 36)), back = new LocalFrame(p[0], p[1], -reader(36, 'east'), bridgeHeight(B, 36));
        if (post) {
            bar(b.m, out.P(0, 0, -0.4), out.P(0, 0, 3), 0.04, STEEL, 8);
            frameBox(b.solid, out, -0.05, 0.05, -0.05, 0.05, -0.4, 3, STEEL);
        }
        boards.hang(deck.m, out, SIXTY, 2.35, 0.14);
        boards.hang(deck.m, back, FORTY, 2.35, 0.14);
    }
    // up from the roundabout: 40, a main road, number 120
    const p = deckPoint(B, 112, -7.7), yaw = reader(112, 'west');
    signpost(b, boards, p, yaw, 1.7, [NUMBER], { r: 0.04 });
    const f = new LocalFrame(p[0], p[1], -yaw, b.y(...p));
    bar(b.m, f.P(0, 0, 1.7), f.P(0, 0, 3.4), 0.04, STEEL, 8);
    for (const [r, v, col] of [[0.36, 0.06, WHITE], [0.27, 0.066, PRIORITY]] as const) b.m.quad(f.P(-r, v, 2.42), f.P(0, v, 2.42 - r), f.P(r, v, 2.42), f.P(0, v, 2.42 + r), col, f.N(0, 1, 0));
    boards.hang(b.m, f, FORTY, 2.82, 0.07);
}
const SIXTY = speed('60'), FORTY = speed('40');
const NUMBER: Board = { w: 0.75, h: 0.34, paint: (g, w, h) => { plate(g, w, h, INK.blue, INK.white); word(g, '120', w / 2, h / 2, h * 0.66, INK.white, w * 0.8, 700); } };
