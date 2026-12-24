// What stands in and round a churchyard: the dry-stone wall, its gates, the headstones in their rows. The stones bear
// nothing: no name, no date, nor anything from a real grave. Where they stand is made up from the place, as the townsfolk
// are; the wall, the gates and which quarters have graves are what each tile says it saw. The gravel paths: `gravelPath`
// (apps/client/src/world/ground/laidPath.ts), its large trees the tile's own (world/nature).
import { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { V3 } from '../mesh-builder.ts';
import { type Yard, bar, blooming, leaves, placeChance, spot } from '../yard.ts';
import { lathe, type UV } from './lathe.ts';

const FIELD = ['#98938a', '#a59f92', '#89867e', '#aca698', '#8f8c80'].map((c) => new Color(c)), JOINT = new Color('#5c5950'), POST = new Color('#a29f97'), IRON = new Color('#26282a');
const GLOBE = new Color('#efece0');
const GRANITE = ['#8f9090', '#a5a49f', '#77797b', '#8d6f68', '#3c3e41', '#b1aea6'].map((c) => new Color(c)), PLANTS = new Color('#4d6b3a'), BRONZE = new Color('#5a5b3e');
const HEATHER = ['#8a4f78', '#e8e4de', '#b1586f'].map((c) => new Color(c));

/** How far off level a wall's course `r` lies `s` metres along: up and down by up to `d`, a stone's length at a time. */
function uneven(s: number, r: number, d: number): number {
    const i = Math.floor(s / 0.7), t = s / 0.7 - i, a = placeChance(i, r * 31 + 7), b = placeChance(i + 1, r * 31 + 7);
    return (a + (b - a) * t - 0.5) * 2 * d;
}

/** One stone's face in a wall's side, course `r` between two uneven lines, its corners a little askew, standing out of the wall behind it. */
function fieldstone(b: Yard, f: LocalFrame, u0: number, u1: number, y0: (u: number) => number, y1: (u: number) => number, side: number, w: (y: number) => number, r: number, stones: readonly Color[]) {
    const k = r * 9, j = (n: number) => (placeChance(f.cx + u0 * 7, f.cz + r * 5 + side, n + k) - 0.5) * 0.08, c = stones[Math.floor(placeChance(f.cx + u0 * 3, f.cz + r, k + side) * stones.length)]!, out = 0.03 + Math.abs(j(9));
    const at = (u: number, y: number): V3 => f.P(u, side * (w(y) + out), y), g = 0.008;
    b.m.quad(at(u0 + g, y0(u0) + g + j(1) / 2), at(u1 - g, y0(u1) + g + j(2) / 2), at(u1 - g - Math.abs(j(3)), y1(u1) - g + j(4) / 2), at(u0 + g + Math.abs(j(5)), y1(u0) - g + j(6) / 2), c, f.N(j(7) * 3, side, 0.2 + j(8) * 3));
}

/** A dry-stone wall of fieldstones along world points, `h` high and `w` thick, a little narrower at its top. Leave its gates out: a wall for each stretch between them.
 *  `top`: how high above sea level it ends, level all along (a terrace's), instead of `h`. `stones`: its stones' colours, for an old one in a wood with moss on it. */
export function stoneWall(b: Yard, pts: readonly UV[], high = 0.9, w = 0.7, top?: number, stones: readonly Color[] = FIELD) {
    for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k]!, [bx, bz] = pts[k + 1]!, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4)), s = L / n / 2, angle = Math.atan2(bz - az, bx - ax);
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, f = spot(b, x, z, angle), h = top === undefined ? high : Math.max(0.4, top - f.base);
            // it follows the ground: its foot goes as deep as the ground falls along the piece, and across it
            const low = Math.min(...[-s, s].flatMap((u) => [-w, w].map((v) => b.y(...at(u, v))))) - f.base - 0.15;
            const half = (y: number) => (w / 2) * (1 - 0.14 * Math.max(0, y) / h), deep = low < -0.5 ? low : 0, rows = Math.max(2, Math.round((h - deep) / 0.36)), over = half(h);
            // no course lies level, the uppermost least of all: the stones came as they were
            const along = x * Math.cos(angle) + z * Math.sin(angle), line = (r: number) => (u: number) => (r ? deep + ((h - deep) * r) / rows + uneven(along + u, r === rows ? 0 : r, r === rows ? 0.09 : 0.07) : low);
            // the dark joints, then the stones before them, a course at a time, and the ones that lie across the top
            for (const v of [-1, 1]) b.m.quad(f.P(-s, v * half(low), low), f.P(s, v * half(low), low), f.P(s, v * over, h - 0.1), f.P(-s, v * over, h - 0.1), JOINT, f.N(0, v, 0.1));
            b.m.quad(f.P(-s, -over, h - 0.1), f.P(s, -over, h - 0.1), f.P(s, over, h - 0.1), f.P(-s, over, h - 0.1), JOINT, [0, 1, 0]);
            for (const v of [-1, 1]) for (let r = 0; r < rows; r++) for (let u = -s; u < s - 0.05;) {
                const l = 0.3 + 0.5 * placeChance(x + u, z + v, r), e = u + l > s - 0.25 ? s : u + l;
                fieldstone(b, f, u, e, line(r), line(r + 1), v, half, r, stones);
                u = e;
            }
            for (let u = -s; u < s - 0.05;) {
                const l = 0.4 + 0.6 * placeChance(x + u, z, 77), e = u + l > s - 0.3 ? s : u + l, q = (n: number) => line(rows)(n === 1 || n === 4 ? u : e) - 0.02 + (placeChance(x + u, z, 80 + n) - 0.5) * 0.03;
                b.m.quad(f.P(u, -over - 0.04, q(1)), f.P(e, -over - 0.04, q(2)), f.P(e, over + 0.04, q(3)), f.P(u, over + 0.04, q(4)), stones[Math.floor(placeChance(x + u, z, 90) * stones.length)]!, [0, 1, 0]);
                u = e;
            }
            // its open ends, a stone to a course
            for (const e of [-1, 1]) if ((e < 0 && !i && !k) || (e > 0 && i === n - 1 && k + 2 === pts.length)) for (let r = 0; r < rows; r++) {
                const y0 = line(r)(e * s), y1 = line(r + 1)(e * s) - 0.015, u = e * (s + 0.03 * placeChance(x, z, r + 40)), a = half(y0) + 0.05, c = half(y1) + 0.03;
                b.m.quad(f.P(u, -a, y0), f.P(u, a, y0), f.P(u, c, y1), f.P(u, -c, y1), stones[Math.floor(placeChance(x + e, z, r + 50) * stones.length)]!, f.N(e, 0, 0.1));
            }
            frameBox(b.solid, f, -s, s, -w / 2, w / 2, low - 0.6, h, POST);
            function at(u: number, v: number): UV { return [x + Math.cos(angle) * u - Math.sin(angle) * v, z + Math.sin(angle) * u + Math.cos(angle) * v]; }
        }
    }
}

/** An opening in the wall between two granite posts, `w` clear along `angle`; with `iron` a pair of low wrought gates, standing open towards +v. */
export function churchyardGate(b: Yard, x: number, z: number, angle: number, w: number, o: { h?: number; iron?: boolean; colour?: Color; post?: number } = {}) {
    const f = spot(b, x, z, angle), h = o.h ?? 1.5, p = o.post ?? 0.26, col = o.colour ?? IRON;
    for (const d of [-1, 1]) {
        const u = d * (w / 2 + p);
        frameBox(b.m, f, u - p, u + p, -p, p, -0.5, h, POST);
        frameBox(b.m, f, u - p - 0.05, u + p + 0.05, -p - 0.05, p + 0.05, h, h + 0.12, FIELD[1]!);
        frameBox(b.solid, f, u - p, u + p, -p, p, -0.6, h + 0.12, POST);
        if (!o.iron) continue;
        // the leaf, swung in along the way
        const g = f.sub(d * (w / 2 - 0.03), p, Math.PI / 2 - d * 0.12), l = w / 2 - 0.05, top = h - 0.35;
        for (const y of [0.15, top * 0.55, top]) frameBox(b.m, g, 0, l, -0.018, 0.018, y, y + 0.035, col);
        const n = Math.round(l / 0.13);
        for (let i = 0; i <= n; i++) { const a = (l * i) / n; bar(b.m, g.P(a, 0, 0.1), g.P(a, 0, top + (i % 2 ? 0.16 : 0.08)), i % n ? 0.011 : 0.022, col); }
    }
}

/** One headstone at (x, z), its face towards +v of `angle`, with or without plants before it. Nothing is written on it. */
export function headstone(b: Yard, x: number, z: number, angle: number) {
    const r = (k: number) => placeChance(x, z, k), f = spot(b, x, z, angle + (r(1) - 0.5) * 0.05), c = GRANITE[Math.floor(r(2) * GRANITE.length)]!;
    const kind = r(3), w = 0.28 + 0.3 * r(4), t = 0.07 + 0.03 * r(5), h = kind > 0.93 ? 1.25 : 0.55 + 0.5 * r(6), dark = c.clone().multiplyScalar(0.85);
    frameBox(b.m, f, -w - 0.08, w + 0.08, -t - 0.06, t + 0.06, -0.15, 0.13, dark, { under: false });
    if (kind > 0.93) {
        // a cross of stone
        frameBox(b.m, f, -0.08, 0.08, -0.06, 0.06, 0.13, h, c, { under: false });
        frameBox(b.m, f, -0.3, 0.3, -0.06, 0.06, h * 0.62, h * 0.62 + 0.16, c);
    } else {
        // flat across, rounded, or higher in the middle
        const top: UV[] = kind < 0.45 ? [[-w, h], [w, h]] : kind < 0.75 ? [[-w, h * 0.82], [-w * 0.55, h * 0.97], [0, h], [w * 0.55, h * 0.97], [w, h * 0.82]] : [[-w, h * 0.85], [0, h], [w, h * 0.85]];
        for (const v of [-t, t]) for (let i = 0; i + 1 < top.length; i++) {
            const [a, y] = top[i]!, [d, q] = top[i + 1]!;
            b.m.quad(f.P(a, v, 0.13), f.P(d, v, 0.13), f.P(d, v, q), f.P(a, v, y), c, f.N(0, v < 0 ? -1 : 1, 0));
            if (v > 0) b.m.quad(f.P(a, -t, y), f.P(a, t, y), f.P(d, t, q), f.P(d, -t, q), c, f.N(y - q, 0, d - a));
        }
        for (const d of [-1, 1]) b.m.quad(f.P(d * w, -t, 0.13), f.P(d * w, t, 0.13), f.P(d * w, t, top[0]![1]), f.P(d * w, -t, top[0]![1]), dark, f.N(d, 0, 0));
    }
    frameBox(b.solid, f, -w - 0.08, w + 0.08, -t - 0.06, t + 0.06, -0.3, h, c);
    if (r(7) < 0.6) leaves(b, f, 0, t + 0.3, w * 0.8, 0.17, -0.02, 0.22, blooming(b) ? PLANTS : BRONZE, blooming(b) && r(8) < 0.6 ? HEATHER[Math.floor(r(9) * HEATHER.length)]! : null, 5);
}

/** A quarter of graves: rows along `angle` over `l` × `w` metres about (x, z), `row` apart, every stone facing +v; `full`: how many of the places have one; `skip`: where none may stand. */
export function headstones(b: Yard, x: number, z: number, angle: number, l: number, w: number, o: { row?: number; gap?: number; full?: number; skip?: (x: number, z: number) => boolean } = {}) {
    const row = o.row ?? 3, gap = o.gap ?? 1.9, c = Math.cos(angle), s = Math.sin(angle), rows = Math.max(1, Math.round(w / row)), n = Math.max(1, Math.round(l / gap));
    let count = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * l, v = ((j + 0.5) / rows - 0.5) * w, px = x + u * c - v * s, pz = z + u * s + v * c;
        if (placeChance(px, pz, 11) > (o.full ?? 0.8)) continue;
        const e = (placeChance(px, pz, 12) - 0.5) * 0.35, qx = px + e * c, qz = pz + e * s;
        if (o.skip?.(qx, qz)) continue;
        headstone(b, qx, qz, angle);
        count++;
    }
    return count;
}

/** A lamp by a path, man-high and a half: a ball of glass or a lantern under a small roof. Gives the height of its light, which is sky/lamps.ts's. */
export function pathLamp(b: Yard, x: number, z: number, o: { ball?: boolean; post?: string; h?: number } = {}): number {
    const f = spot(b, x, z, 0), h = o.h ?? 3.2, c = new Color(o.post ?? (o.ball ? '#8f9497' : '#232426'));
    lathe(b.m, f, 0, 0, [[0.09, -0.2], [0.09, 0.9], [0.045, 0.95], [0.04, h]], c, 8);
    if (o.ball) lathe(b.m, f, 0, 0, [[0.1, h], [0.2, h + 0.08], [0.24, h + 0.22], [0.2, h + 0.36], [0.1, h + 0.44], [0, h + 0.46]], GLOBE, 10);
    else {
        lathe(b.m, f, 0, 0, [[0.05, h], [0.13, h + 0.04], [0.17, h + 0.36]], GLOBE, 6);
        lathe(b.m, f, 0, 0, [[0.24, h + 0.36], [0.1, h + 0.5], [0, h + 0.6]], c, 6);
    }
    frameBox(b.solid, f, -0.1, 0.1, -0.1, 0.1, -0.4, h, c);
    return f.base + h + 0.22;
}
