// What stands in and round a churchyard: the dry-stone wall, its gates, the headstones in their rows. The stones bear
// nothing: no name, no date, nor anything from a real grave. Where they stand is made up from the place, as the townsfolk
// are; the wall, the gates and which quarters have graves are what each tile says it saw. The gravel paths: `gravelPath`
// (apps/client/src/world/ground/laidPath.ts), its large trees the tile's own (world/nature).
import { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { V3 } from '../mesh-builder.ts';
import { type Yard, bar, blooming, leaves, placeChance, spot } from '../yard.ts';
import type { UV } from './lathe.ts';

const FIELD = ['#8d8b84', '#9a978e', '#7f7f7b', '#a3a096', '#85877f'].map((c) => new Color(c)), POST = new Color('#a29f97'), IRON = new Color('#26282a');
const GRANITE = ['#8f9090', '#a5a49f', '#77797b', '#8d6f68', '#3c3e41', '#b1aea6'].map((c) => new Color(c)), PLANTS = new Color('#4d6b3a'), BRONZE = new Color('#5a5b3e');
const HEATHER = ['#8a4f78', '#e8e4de', '#b1586f'].map((c) => new Color(c));

/** A block with a face each way and a top, a little askew: one stone of a wall. */
function fieldstone(b: Yard, f: LocalFrame, u0: number, u1: number, w: number, y0: number, y1: number, k: number, top: boolean) {
    const j = (n: number) => (placeChance(f.cx + u0, f.cz + y0, n + k) - 0.5) * 0.09, c = FIELD[Math.floor(placeChance(f.cx + u0 * 3, f.cz, k) * FIELD.length)]!;
    const a: V3[] = [], z: V3[] = [];
    for (const v of [-1, 1]) { const o = v * (w + j(v + 3)); a.push(f.P(u0, o, y0)); a.push(f.P(u1, o, y0)); z.push(f.P(u0 + 0.03, v * (Math.abs(o) - 0.05), y1 + j(5))); z.push(f.P(u1 - 0.03, v * (Math.abs(o) - 0.05), y1 + j(7))); }
    b.m.quad(a[0]!, a[1]!, z[1]!, z[0]!, c, f.N(0, -1, 0.15)); b.m.quad(a[2]!, a[3]!, z[3]!, z[2]!, c, f.N(0, 1, 0.15));
    if (top) b.m.quad(z[0]!, z[1]!, z[3]!, z[2]!, c, [0, 1, 0]);
}

/** A dry-stone wall of fieldstones along world points, two courses, `w` thick. Leave its gates out: a wall for each stretch between them. */
export function stoneWall(b: Yard, pts: readonly UV[], h = 0.9, w = 0.7) {
    for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k]!, [bx, bz] = pts[k + 1]!, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4)), s = L / n / 2, angle = Math.atan2(bz - az, bx - ax);
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, f = spot(b, x, z, angle);
            // it follows the ground: its foot goes as deep as the ground falls along the piece
            const low = Math.min(b.y(...at(-s)), b.y(...at(s))) - f.base - 0.15;
            for (const [row, y0, y1] of [[0, low, h * 0.55], [1, h * 0.5, h]] as const) {
                for (let u = -s; u < s - 0.05;) {
                    const l = 0.45 + 0.5 * placeChance(x + u, z, row), e = u + l > s - 0.3 ? s : u + l;
                    fieldstone(b, f, u, e, (w / 2) * (row ? 0.88 : 1), y0, y1, row * 9, row === 1);
                    u = e;
                }
            }
            for (const e of [-1, 1]) if ((e < 0 && !i && !k) || (e > 0 && i === n - 1 && k + 2 === pts.length)) b.m.quad(f.P(e * s, -w / 2, low), f.P(e * s, w / 2, low), f.P(e * s, w / 2 - 0.06, h), f.P(e * s, 0.06 - w / 2, h), FIELD[0]!, f.N(e, 0, 0));
            frameBox(b.solid, f, -s, s, -w / 2, w / 2, low - 0.6, h, POST);
            function at(u: number): UV { return [x + Math.cos(angle) * u, z + Math.sin(angle) * u]; }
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
