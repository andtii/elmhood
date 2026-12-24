// Lokstallarna's smaller things, drawn with the furniture (interior.ts, loaded only near): the
// arcade carpet in the game stalls, pixel pictures in neon on the shut doors, the bar's taps,
// glasses and till, drinks and candles on the tables, the stage's lights, the DJ's decks and the
// mirror ball, claw machines, the photo booth, the change and snack machines, plants.
import { Color } from 'three';
import type { MeshBuilder, V3 } from '@elmhood/town-kit';
import { stallFrame, OPEN, STALLS, WALL_T, H_IN, H_OUT, type Ring, type XZ } from './ring.ts';
import { BAR, CARPET_END, CARPET_SIDE, CARPETS, STAGE, type Piece } from './layout.ts';
import { box, drum, framed, rod } from './kit.ts';
import { C, neonCol, type Tube } from './palette.ts';

const N = {
    P: '#ff3ea5', C: '#2de2e6', A: '#ffc845', G: '#3dff9b', V: '#9b7bff', W: '#f4f0ff', O: '#ff6b3d', R: '#ff4a4a',
} as const;

/** A steady 0..1 for a place and a salt. */
function chance(x: number, z: number, salt: number) {
    let h = Math.imul(Math.round(x * 100) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 100) | 0, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b9);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A ball (a low sphere of quads) at c. */
export function ball(m: MeshBuilder, c: V3, r: number, col: Color, rings = 5, segs = 8) {
    const P = (i: number, j: number): V3 => {
        const a = (i / rings) * Math.PI - Math.PI / 2, b = (j / segs) * Math.PI * 2;
        return [c[0] + Math.cos(a) * Math.cos(b) * r, c[1] + Math.sin(a) * r, c[2] + Math.cos(a) * Math.sin(b) * r];
    };
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
        const a = P(i, j), b = P(i, j + 1), cc = P(i + 1, j + 1), d = P(i + 1, j);
        const mid: V3 = [(a[0] + cc[0]) / 2 - c[0], (a[1] + cc[1]) / 2 - c[1], (a[2] + cc[2]) / 2 - c[2]];
        m.quad(a, b, cc, d, col, mid);
    }
}

/** The pictures on the shut doors, one per door: pixels in neon. '.' is dark. */
const PICTURES: string[][] = [
    // a joystick
    ['....PP....', '...PPPP...', '...PPPP...', '....PP....', '....WW....', '....WW....', '..CCCCCC..', '.CCCCCCCC.', '.CACCCCAC.', '.CCCCCCCC.'],
    // a moose's head
    ['A.A.....A.A', 'AAA.....AAA', '.AAA...AAA.', '..AAAAAAA..', '....AAA....', '...AAAAA...', '...AWAWA...', '...AAAAA...', '....AAA....', '....AOA....'],
    // a heart
    ['.PP...PP.', 'PPPP.PPPP', 'PPPPPPWPP', 'PPPPPPPPP', '.PPPPPPP.', '..PPPPP..', '...PPP...', '....P....'],
    // an engine
    ['.CC.........', '.CC.....CCCC', 'CCCCCCCC..C.', 'CCCCCCCCCCC.', 'CCCCCCCCCCCC', 'CCCCCCCCCCCC', '.AA.AA..AA..'],
    // lightning
    ['.....AAA', '....AAA.', '...AAA..', '..AAAAAA', '.....AA.', '....AA..', '...AA...', '..AA....', '.AA.....'],
    // a star
    ['....G....', '....G....', '...GGG...', 'GGGGGGGGG', '.GGGGGGG.', '..GGGGG..', '..GG.GG..', '.GG...GG.'],
    // a drink with a straw
    ['P........', '.P.......', 'CCCCCCCCC', '.CCCCCCC.', '..CCGCC..', '...CCC...', '....C....', '....C....', '..CCCCC..'],
    // a gamepad
    ['.VVVV...VVVV.', 'VVVVVVVVVVVVV', 'VV.VVVVVVVPVV', 'V...VVVVVCVOV', 'VV.VVVVVVVGVV', 'VVVVVVVVVVVVV', 'VVVV.....VVVV', '.VV.......VV.'],
    // a crown
    ['A...A...A', 'AA.AAA.AA', 'AAAAAAAAA', 'APAACAAPA', 'AAAAAAAAA'],
    // a note
    ['..PPPPPP', '..PPPPPP', '..P....P', '..P....P', '..P....P', 'PPP..PPP', 'PPP..PPP'],
    // 1UP
    ['.G..G.G.GGG', 'GG..G.G.G.G', '.G..G.G.GGG', '.G..G.G.G..', 'GGG.GGG.G..'],
    // a coin
    ['..AAAA..', '.AAWAAA.', 'AAWAAAAA', 'AAWAAAAA', 'AAAAAAAA', 'AAAAAAAA', '.AAAAAA.', '..AAAA..'],
];

export type Decor = { m: MeshBuilder; neon: MeshBuilder; halo: MeshBuilder; tube: Tube };

/** Everything of this file that isn't a piece of furniture of its own. */
export function drawDecor(d: Decor, r: Ring) {
    const y0 = r.y0;
    // ── the carpet in the game stalls: dark, with bright bits that glow under the black light
    for (const k of CARPETS) {
        const f = stallFrame(r, k), d0 = WALL_T + CARPET_END, d1 = f.depth - WALL_T - CARPET_END, y = y0 + 0.016;
        const w0 = f.width(d0) / 2 - CARPET_SIDE, w1 = f.width(d1) / 2 - CARPET_SIDE;
        const P = (dd: number, w: number): V3 => { const p = f.at(dd, w); return [p[0], y, p[1]]; };
        // (in cells, for the neon's light to fade over it: wash.ts)
        const C0 = new Color('#2c2356'), D = 10, W = 6, at = (i: number, j: number) => P(d0 + ((d1 - d0) * i) / D, (w0 + ((w1 - w0) * i) / D) * ((2 * j) / W - 1));
        for (let i = 0; i < D; i++) for (let j = 0; j < W; j++) d.m.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), C0, [0, 1, 0]);
        // a border of light along its edges
        const cols = [N.P, N.C, N.A, N.G, N.V];
        for (let dd = d0 + 0.2; dd < d1 - 0.15; dd += 0.32) for (let w = -1; w <= 1; w += 0.065) {
            const ww = w * (f.width(dd) / 2 - 0.55), k2 = chance(dd, w + k, 7);
            if (k2 > 0.3) continue;
            const jd = dd + (chance(dd, w, 3) - 0.5) * 0.25, jw = ww + (chance(dd, w, 5) - 0.5) * 0.05;
            const col = new Color(cols[Math.floor(chance(dd, w, 11) * cols.length)]!).multiplyScalar(0.42);
            const s = 0.035 + chance(dd, w, 13) * 0.045, a = chance(dd, w, 17) * Math.PI;
            const c = P(jd, jw), cs = Math.cos(a) * s, sn = Math.sin(a) * s, yy = y + 0.002;
            if (k2 < 0.12) d.neon.tri([c[0] + cs, yy, c[2] + sn], [c[0] - sn, yy, c[2] + cs], [c[0] - cs, yy, c[2] - sn], col, [0, 1, 0]);
            else if (k2 < 0.22) d.neon.quad([c[0] + cs * 0.6, yy, c[2] + sn * 0.6], [c[0] - sn * 0.6, yy, c[2] + cs * 0.6], [c[0] - cs * 0.6, yy, c[2] - sn * 0.6], [c[0] + sn * 0.6, yy, c[2] - cs * 0.6], col, [0, 1, 0]);
            else d.neon.quad([c[0] + cs, yy, c[2] + sn], [c[0] + cs + sn * 0.25, yy, c[2] + sn - cs * 0.25], [c[0] - cs + sn * 0.25, yy, c[2] - sn - cs * 0.25], [c[0] - cs, yy, c[2] - sn], col, [0, 1, 0]);
        }
        // (a little over it: the glow lies flat, and at the carpet's own height the two would flicker)
        const over = (p: V3): V3 => [p[0], p[1] + 0.01, p[2]];
        for (const s of [-1, 1]) d.tube(over(P(d0, s * w0)), over(P(d1, s * w1)), neonCol(k === 11 || k === 12 ? N.G : k < 4 ? N.O : N.C).multiplyScalar(0.8), 0.012);
    }
    // ── a picture in neon pixels on the inside of each shut door
    let n = 0;
    for (let k = 0; k < STALLS; k++) {
        if (OPEN.includes(k)) continue;
        const f = stallFrame(r, k), pic = PICTURES[n++ % PICTURES.length]!;
        const out = f.out, right: XZ = [out[1], -out[0]];
        const rows = pic.length, cols = Math.max(...pic.map((l) => l.length)), s = 0.13;
        const [cx, cz] = f.at(0.44, 0), yc = y0 + 3.0;
        pic.forEach((line, j) => [...line].forEach((ch, i) => {
            const hex = N[ch as keyof typeof N];
            if (!hex) return;
            const u = (i - (cols - 1) / 2) * s, v = ((rows - 1) / 2 - j) * s;
            const P = (du: number, dv: number, o: number): V3 => [cx + right[0] * (u + du) + out[0] * o, yc + v + dv, cz + right[1] * (u + du) + out[1] * o];
            const h = s * 0.42, col = neonCol(hex);
            d.neon.quad(P(-h, -h, 0.02), P(h, -h, 0.02), P(h, h, 0.02), P(-h, h, 0.02), col, [out[0], 0, out[1]]);
            const g = s * 0.95;
            d.halo.quad(P(-g, -g, 0.0), P(g, -g, 0.0), P(g, g, 0.0), P(-g, g, 0.0), col.clone().multiplyScalar(0.5), [out[0], 0, out[1]]);
        }));
        // a dark board behind it
        const bw = (cols * s) / 2 + 0.2, bh = (rows * s) / 2 + 0.2;
        const B = (u: number, v: number): V3 => [cx + right[0] * u, yc + v, cz + right[1] * u];
        d.m.quad(B(-bw, -bh), B(bw, -bh), B(bw, bh), B(-bw, bh), new Color('#0e0c14'), [out[0], 0, out[1]]);
    }
    // ── the bar: three tap towers, glasses along the counter, the till
    {
        const f = stallFrame(r, BAR.k), [bx, bz] = f.at(BAR.d, BAR.w), top = y0 + BAR.top;
        const toward = Math.atan2(-f.out[1], -f.out[0]);   // the side facing the doors
        for (const da of [-0.55, 0, 0.55]) {
            const a = toward + da, rr = 2.2, c: V3 = [bx + Math.cos(a) * rr, top, bz + Math.sin(a) * rr];
            const t: XZ = [-Math.sin(a), Math.cos(a)];
            rod(d.m, c, [c[0], top + 0.42, c[2]], 0.035, C.chrome, 8);
            const p: V3 = [c[0] - t[0] * 0.22, top + 0.42, c[2] - t[1] * 0.22], q: V3 = [c[0] + t[0] * 0.22, top + 0.42, c[2] + t[1] * 0.22];
            rod(d.m, p, q, 0.03, C.chrome, 8);
            [-0.15, -0.05, 0.05, 0.15].forEach((u, i) => {
                const h: V3 = [c[0] + t[0] * u, top + 0.42, c[2] + t[1] * u];
                rod(d.m, h, [h[0], top + 0.3, h[2]], 0.012, C.chrome, 5);
                rod(d.neon, [h[0], top + 0.46, h[2]], [h[0], top + 0.62, h[2]], 0.018, neonCol([N.A, N.G, N.P, N.C][(i + Math.round(da * 4)) & 3]!), 6);
            });
            box(d.m, c[0], c[2], [Math.cos(a), Math.sin(a)], 0.5, 0.18, top, top + 0.012, C.steel);   // the drip tray
        }
        for (let i = 0; i < 22; i++) {
            const a = (i / 22) * Math.PI * 2 + chance(i, 1, 3) * 0.2, rr = 2.45 + chance(i, 2, 5) * 0.25;
            if (chance(i, 3, 7) < 0.3) continue;
            const c: V3 = [bx + Math.cos(a) * rr, top, bz + Math.sin(a) * rr], tall = chance(i, 4, 9) < 0.5;
            const h = tall ? 0.17 : 0.1;
            rod(d.halo, c, [c[0], c[1] + h, c[2]], tall ? 0.04 : 0.045, new Color('#9fb6c8'), 10);
            const fill = [N.A, N.A, N.O, N.P, N.G][Math.floor(chance(i, 6, 11) * 5)]!;
            rod(d.neon, [c[0], c[1] + 0.005, c[2]], [c[0], c[1] + h * 0.72, c[2]], (tall ? 0.04 : 0.045) - 0.006, neonCol(fill).multiplyScalar(0.55), 8);
        }
        // the till, on the far side
        const a = toward + Math.PI, c: XZ = [bx + Math.cos(a) * 2.3, bz + Math.sin(a) * 2.3], fa: XZ = [Math.cos(a), Math.sin(a)];
        box(d.m, c[0], c[1], fa, 0.4, 0.3, top, top + 0.12, C.black);
        const P = framed(c[0], c[1], fa);
        d.neon.quad(P(-0.15, 0.1, top + 0.14), P(0.15, 0.1, top + 0.14), P(0.15, 0.05, top + 0.36), P(-0.15, 0.05, top + 0.36), neonCol(N.C).multiplyScalar(0.7), [fa[0], 0.4, fa[1]]);
        rod(d.m, P(0, 0, top + 0.12), P(0, 0.02, top + 0.2), 0.02, C.steel, 6);
    }
    // ── the stage: a bar of lights over its front, the DJ's decks, a mirror ball over the floor
    {
        const f = stallFrame(r, STAGE.k), yS = y0 + STAGE.h, wd = f.width(STAGE.d0) - 1.4;
        const P = (dd: number, w: number, y: number): V3 => { const p = f.at(dd, w); return [p[0], y, p[1]]; };
        const yt = y0 + H_IN + (H_OUT - H_IN) * ((STAGE.d0 + 0.6) / f.depth) - 1.3;
        rod(d.m, P(STAGE.d0 + 0.6, -wd / 2, yt), P(STAGE.d0 + 0.6, wd / 2, yt), 0.045, C.steel, 8);
        for (const w of [-wd / 2 + 0.3, wd / 2 - 0.3]) rod(d.m, P(STAGE.d0 + 0.6, w, yt), P(STAGE.d0 + 0.6, w, yt + 1.4), 0.012, C.steel, 4, false);
        const cans = [N.P, N.C, N.A, N.V, N.G, N.P, N.C];
        cans.forEach((hex, i) => {
            const w = -wd / 2 + 0.6 + (i * (wd - 1.2)) / (cans.length - 1);
            const a = P(STAGE.d0 + 0.6, w, yt - 0.05), b = P(STAGE.d0 + 0.95, w, yt - 0.38);
            rod(d.m, a, b, 0.11, C.black, 10);
            rod(d.neon, b, [b[0] + (b[0] - a[0]) * 0.04, b[1] + (b[1] - a[1]) * 0.04, b[2] + (b[2] - a[2]) * 0.04], 0.095, neonCol(hex), 10);
            // a faint beam down onto the stage
            const e = P(STAGE.d0 + 2.6 + (i % 3) * 0.6, w * 0.7, yS + 0.05);
            d.halo.quad([b[0] - 0.08, b[1], b[2]], [b[0] + 0.08, b[1], b[2]], [e[0] + 0.45, e[1], e[2]], [e[0] - 0.45, e[1], e[2]], neonCol(hex).multiplyScalar(0.12));
        });
        // the decks on the booth: two turntables, a mixer, a laptop
        const bd = STAGE.d0 + 1.8, ty = yS + 1.05;
        for (const w of [-0.75, 0.75]) {
            const c = P(bd, w, ty);
            box(d.m, c[0], c[2], [-f.out[0], -f.out[1]], 0.48, 0.38, ty, ty + 0.06, new Color('#202026'));
            rod(d.m, [c[0], ty + 0.06, c[2]], [c[0], ty + 0.075, c[2]], 0.15, C.black, 16);
            rod(d.neon, [c[0], ty + 0.075, c[2]], [c[0], ty + 0.08, c[2]], 0.03, neonCol(N.P), 8);
        }
        const mx = P(bd, 0, ty);
        box(d.m, mx[0], mx[2], [-f.out[0], -f.out[1]], 0.38, 0.32, ty, ty + 0.08, new Color('#26262e'));
        for (let i = 0; i < 6; i++) { const c = P(bd + (i % 2 ? 0.06 : -0.06), -0.12 + (i >> 1) * 0.12, ty + 0.085); rod(d.neon, c, [c[0], c[1] + 0.01, c[2]], 0.012, neonCol([N.G, N.A, N.C][i % 3]!), 5); }
        // the mirror ball, on its wire, with specks of light round it on the floor
        const bc = P(8, 0, y0 + 4.4);
        rod(d.m, bc, [bc[0], y0 + H_IN + (H_OUT - H_IN) * (8 / f.depth) - 0.1, bc[2]], 0.008, C.steel, 4, false);
        ball(d.m, bc, 0.32, new Color('#d8dde6'), 8, 14);
        for (let i = 0; i < 26; i++) {
            const a = chance(i, 21, 1) * Math.PI * 2, rr = 1.5 + chance(i, 22, 2) * 4.5;
            const c: V3 = [bc[0] + Math.cos(a) * rr, y0 + 0.02, bc[2] + Math.sin(a) * rr], s = 0.05;
            d.halo.quad([c[0] - s, c[1], c[2] - s], [c[0] + s, c[1], c[2] - s], [c[0] + s, c[1], c[2] + s], [c[0] - s, c[1], c[2] + s], new Color(N.W).multiplyScalar(0.8), [0, 1, 0]);
        }
    }
}

/** Drinks and a candle on a high table; a bowl and glasses on a low one. */
export function onTable(d: Decor, p: Piece, y0: number) {
    const top = y0 + p.h + 0.002, n = p.kind === 'lowtable' ? 3 : 1 + Math.floor(chance(p.x, p.z, 1) * 3);
    for (let i = 0; i < n; i++) {
        const a = chance(p.x, p.z, 10 + i) * Math.PI * 2, rr = p.kind === 'lowtable' ? 0.35 : 0.18;
        const c: V3 = [p.x + Math.cos(a) * rr, top, p.z + Math.sin(a) * rr], h = 0.15;
        rod(d.halo, c, [c[0], c[1] + h, c[2]], 0.04, new Color('#9fb6c8'), 10);
        const fill = [N.A, N.O, N.P, N.G, N.A][Math.floor(chance(p.x, p.z, 20 + i) * 5)]!;
        rod(d.neon, [c[0], c[1] + 0.005, c[2]], [c[0], c[1] + h * 0.7, c[2]], 0.034, neonCol(fill).multiplyScalar(0.55), 8);
    }
    if (p.kind === 'hitable') {
        // a candle in a glass
        rod(d.m, [p.x, top, p.z], [p.x, top + 0.06, p.z], 0.035, new Color('#3a2030'), 8);
        rod(d.neon, [p.x, top + 0.06, p.z], [p.x, top + 0.085, p.z], 0.01, neonCol(N.A), 5);
        d.halo.quad([p.x - 0.12, top + 0.07, p.z], [p.x + 0.12, top + 0.07, p.z], [p.x + 0.12, top + 0.2, p.z], [p.x - 0.12, top + 0.2, p.z], neonCol(N.A).multiplyScalar(0.25));
    } else {
        drum(d.m, p.x, p.z, 0.16, top, top + 0.07, new Color('#c9503a'), 12);
        drum(d.neon, p.x, p.z, 0.13, top + 0.04, top + 0.065, neonCol(N.A).multiplyScalar(0.45), 12);
    }
}

/** The pieces of this file: claw machines, the photo booth, the change and snack machines, plants. */
export function drawThing(d: Decor, p: Piece, y0: number): boolean {
    const f: XZ = [p.fx, p.fz], P = framed(p.x, p.z, f), trim = neonCol(p.colour ?? N.P);
    const w = p.w / 2, l = p.l / 2;
    switch (p.kind) {
        case 'claw': {
            box(d.m, p.x, p.z, f, p.w, p.l, y0, y0 + 0.9, new Color('#1d1a26'));
            // the glass box's posts, its roof with the marquee, the prize chute
            for (const [u, v] of [[-w, -l], [w, -l], [-w, l], [w, l]] as const) rod(d.m, P(u * 0.96, v * 0.96, y0 + 0.9), P(u * 0.96, v * 0.96, y0 + 1.82), 0.02, C.chrome, 6);
            box(d.m, p.x, p.z, f, p.w, p.l, y0 + 1.82, y0 + 2.1, new Color('#1d1a26'));
            d.neon.quad(P(-w + 0.04, l + 0.002, y0 + 1.86), P(w - 0.04, l + 0.002, y0 + 1.86), P(w - 0.04, l + 0.002, y0 + 2.06), P(-w + 0.04, l + 0.002, y0 + 2.06), trim, [f[0], 0, f[1]]);
            for (const [a, b] of [[[-w, l], [w, l]], [[w, -l], [w, l]], [[-w, -l], [-w, l]], [[-w, -l], [w, -l]]] as const) d.tube(P(a[0], a[1], y0 + 0.9), P(b[0], b[1], y0 + 0.9), trim, 0.012);
            for (const [a, b] of [[[-w, l], [w, l]], [[w, -l], [w, l]], [[-w, -l], [-w, l]], [[w, -l], [-w, -l]]] as const) {
                const A = P(a[0] * 0.97, a[1] * 0.97, y0 + 0.92), B = P(b[0] * 0.97, b[1] * 0.97, y0 + 0.92);
                d.halo.quad(A, B, [B[0], y0 + 1.8, B[2]], [A[0], y0 + 1.8, A[2]], new Color('#1f2c3a'));
            }
            box(d.m, ...(([x, , z]) => [x, z] as const)(P(w * 0.55, l * 0.55, 0)), f, 0.3, 0.3, y0 + 0.9, y0 + 1.15, C.steel);
            // the prizes: soft balls in a heap
            const cols = ['#ff8fc8', '#7fe0ff', '#ffe07a', '#9dff9d', '#c7a6ff', '#ffb27a'];
            for (let i = 0; i < 26; i++) {
                const u = (chance(p.x, i, 1) - 0.5) * (p.w - 0.3), v = (chance(p.z, i, 2) - 0.5) * (p.l - 0.3);
                if (u > w * 0.2 && v > l * 0.2) continue;
                const hgt = 0.08 + (1 - Math.hypot(u / w, v / l) * 0.7) * 0.18 * chance(i, p.x, 3);
                ball(d.m, P(u, v, y0 + 0.98 + hgt), 0.08, new Color(cols[i % cols.length]!), 4, 6);
            }
            // the claw on its wire
            const cu = (chance(p.x, p.z, 9) - 0.5) * 0.3, c = P(cu, -0.05, y0 + 1.5);
            rod(d.m, [c[0], y0 + 1.82, c[2]], c, 0.006, C.steel, 4, false);
            for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; rod(d.m, c, [c[0] + Math.cos(a) * 0.07, c[1] - 0.12, c[2] + Math.sin(a) * 0.07], 0.008, C.chrome, 4, false); }
            // the stick and the button on its front
            rod(d.m, P(-0.12, l, y0 + 0.88), P(-0.12, l, y0 + 0.98), 0.012, C.steel, 5);
            rod(d.neon, P(-0.12, l, y0 + 0.98), P(-0.12, l, y0 + 1.02), 0.025, neonCol(N.R), 8);
            rod(d.neon, P(0.12, l + 0.01, y0 + 0.88), P(0.12, l + 0.01, y0 + 0.9), 0.035, neonCol(N.G), 8);
            return true;
        }
        case 'photo': {
            box(d.m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h, new Color('#2b2a35'));
            // the curtain hangs across the front half of the opening
            for (let i = 0; i < 6; i++) {
                const u0 = -w + 0.1 + i * 0.12, u1 = u0 + 0.12, fold = i % 2 ? 0.04 : 0;
                d.m.quad(P(u0, l + 0.02 + fold, y0 + 0.25), P(u1, l + 0.06 - fold, y0 + 0.25), P(u1, l + 0.06 - fold, y0 + 1.9), P(u0, l + 0.02 + fold, y0 + 1.9), new Color('#8a1a2a'), [f[0], 0, f[1]]);
            }
            // a lit panel of example strips beside it, a neon rim on top
            d.neon.quad(P(0.25, l + 0.01, y0 + 0.9), P(w - 0.1, l + 0.01, y0 + 0.9), P(w - 0.1, l + 0.01, y0 + 1.7), P(0.25, l + 0.01, y0 + 1.7), neonCol(N.W).multiplyScalar(0.55), [f[0], 0, f[1]]);
            for (let i = 0; i < 4; i++) d.neon.quad(P(0.32, l + 0.015, y0 + 0.97 + i * 0.18), P(w - 0.17, l + 0.015, y0 + 0.97 + i * 0.18), P(w - 0.17, l + 0.015, y0 + 1.11 + i * 0.18), P(0.32, l + 0.015, y0 + 1.11 + i * 0.18), neonCol([N.P, N.C, N.A, N.V][i]!).multiplyScalar(0.5), [f[0], 0, f[1]]);
            d.tube(P(-w, l + 0.03, y0 + p.h - 0.08), P(w, l + 0.03, y0 + p.h - 0.08), neonCol(N.A), 0.02);
            return true;
        }
        case 'change': {
            box(d.m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h, new Color('#596070'));
            d.neon.quad(P(-0.22, l + 0.005, y0 + 1.15), P(0.22, l + 0.005, y0 + 1.15), P(0.22, l + 0.005, y0 + 1.5), P(-0.22, l + 0.005, y0 + 1.5), neonCol(N.A).multiplyScalar(0.7), [f[0], 0, f[1]]);
            box(d.m, ...(([x, , z]) => [x, z] as const)(P(0, l, 0)), f, 0.3, 0.06, y0 + 0.4, y0 + 0.55, C.black);
            rod(d.neon, P(0.15, l + 0.005, y0 + 0.95), P(0.15, l + 0.02, y0 + 0.95), 0.03, neonCol(N.G), 8);
            return true;
        }
        case 'vending': {
            box(d.m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h, new Color('#1f2440'));
            // rows of snacks behind the glass
            for (let row = 0; row < 5; row++) for (let i = 0; i < 5; i++) {
                const u = -w + 0.14 + i * 0.13, y = y0 + 0.65 + row * 0.22;
                const col = new Color(['#c9503a', '#f2c14e', '#6fb3d2', '#6fa36b', '#f08f86'][(row + i * 2) % 5]!);
                d.m.quad(P(u, l - 0.05, y), P(u + 0.1, l - 0.05, y), P(u + 0.1, l - 0.05, y + 0.15), P(u, l - 0.05, y + 0.15), col, [f[0], 0, f[1]]);
            }
            d.halo.quad(P(-w + 0.08, l + 0.01, y0 + 0.6), P(w - 0.25, l + 0.01, y0 + 0.6), P(w - 0.25, l + 0.01, y0 + 1.8), P(-w + 0.08, l + 0.01, y0 + 1.8), new Color('#3a5070'), [f[0], 0, f[1]]);
            d.tube(P(w - 0.15, l + 0.02, y0 + 0.3), P(w - 0.15, l + 0.02, y0 + 1.8), neonCol(N.C), 0.015);
            return true;
        }
        case 'plant': {
            drum(d.m, p.x, p.z, 0.3, y0, y0 + 0.55, new Color('#3a3540'), 14);
            drum(d.m, p.x, p.z, 0.27, y0 + 0.5, y0 + 0.55, new Color('#2a2018'), 14, false);
            for (let i = 0; i < 11; i++) {
                const a = (i / 11) * Math.PI * 2 + chance(p.x, i, 1), lean = 0.35 + chance(p.z, i, 2) * 0.5, len = 0.8 + chance(i, p.x, 3) * 0.7;
                const o: V3 = [p.x, y0 + 0.5, p.z], tip: V3 = [p.x + Math.cos(a) * lean * len, y0 + 0.5 + len, p.z + Math.sin(a) * lean * len];
                const sx = -Math.sin(a) * 0.09, sz = Math.cos(a) * 0.09, midp: V3 = [(o[0] + tip[0]) / 2, (o[1] + tip[1]) / 2 + 0.05, (o[2] + tip[2]) / 2];
                const col = new Color(i % 2 ? '#2f6b3a' : '#3d7f45');
                const a1: V3 = [midp[0] + sx, midp[1], midp[2] + sz], a2: V3 = [midp[0] - sx, midp[1], midp[2] - sz];
                for (const s of [1, -1]) {
                    const n: V3 = [-(tip[0] - o[0]) * 0.1 * s, 1 * s, -(tip[2] - o[2]) * 0.1 * s];
                    d.m.tri(o, a1, a2, col, n);
                    d.m.tri(a1, tip, a2, col, n);
                }
            }
            return true;
        }
    }
    return false;
}
