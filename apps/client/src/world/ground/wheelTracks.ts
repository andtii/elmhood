// What cars have made of a gravel road: two tracks driven hard and pale, grass or loose gravel between them and an edge that goes over into the
// verge. Laid over the road's own gravel as its other marks are, in the same mesh, by the colours of its corners. Between the towns the road itself
// is laid in these colours (light/roads.ts). Pure.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { hashString } from '@elmhood/protocol';
import { mixed, tint, type SurfaceBuilder, type Tint } from './builder.ts';
import { onTriangles, type Poly } from './cut.ts';
import { SURF } from './surf.ts';
import { GRAVEL as SNOWY, lying, TRODDEN as TRODDEN_SNOW } from './plough.ts';

export const GRAVEL = tint('#8e8573');
const TRACK = tint('#a59c89'), GRASS = tint('#6f7c50'), LOOSE = tint('#857b69'), VERGE = tint('#7d7a62'), TRODDEN = tint('#7d6d57'), LITTER = tint('#6f6547');

/** How far from the middle (m), what lies there, and how much snow may lie on it in winter. */
export type Lane = [o: number, c: Tint, snow: number];

/** Across a road, from its middle out; the other half is the same. A narrow one has grass between the tracks; on a
 *  wide one cars keep to the middle, and it is loose gravel. */
export function across(width: number): Lane[] {
    // (a footpath: earth, trodden bare in the middle; in winter some snow is left on it)
    if (width < 2) return [[0, TRODDEN, TRODDEN_SNOW], [width * 0.3, TRODDEN, TRODDEN_SNOW], [width / 2 + 0.03, LITTER, SNOWY.side]];
    // (a finger past its edge, or a line of bare gravel would show there)
    const e = width / 2 + 0.03, narrow = width < 4.5;
    return narrow ? [[0, GRASS, SNOWY.between], [0.62, TRACK, SNOWY.track], [0.9, TRACK, SNOWY.track], [e, VERGE, SNOWY.side]] : [[0, LOOSE, SNOWY.between], [0.76, TRACK, SNOWY.track], [1.5, LOOSE, SNOWY.between], [2.28, TRACK, SNOWY.track], [e, VERGE, SNOWY.side]];
}

/** So far apart are the places the colours change along it, and over so much they come at an end (m). */
const PIECE = 6, FADE = 2.5;
/** Narrower than this no car has gone (m). */
export const NARROW = 2.8;

/** Lays them along `pts`, `lift` over the ground `g`, where `ok` says: not in a junction. They fade away at an end, but not where the road goes `on` from there. */
export function wheelTracks(b: SurfaceBuilder, g: GenTile['terrain'][0], id: string, pts: readonly XZ[], width: number, lift: number, ok: (p: XZ) => boolean, on: (p: XZ) => boolean = () => false) {
    if (width < NARROW) return;
    const half = across(width), row = [...half.slice(1).reverse().map(([o, ...c]) => [-o, ...c] as Lane), ...half];
    // the line every metre and at its bends, with the way across it
    const line: { p: XZ; n: XZ; s: number; bend: boolean }[] = [];
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!, c = pts[i]!, L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (L < 0.01) continue;
        const n: XZ = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L], last = line[line.length - 1], k = Math.max(1, Math.ceil(L));
        if (last) { const x = last.n[0] + n[0], z = last.n[1] + n[1], l = Math.hypot(x, z) || 1, wide = 1 / Math.max(0.6, (x * n[0] + z * n[1]) / l); last.n = [(x / l) * wide, (z / l) * wide]; last.bend = true; }
        for (let j = last ? 1 : 0; j <= k; j++) line.push({ p: [a[0] + ((c[0] - a[0]) * j) / k, a[1] + ((c[1] - a[1]) * j) / k], n, s: s + (L * j) / k, bend: false });
        s += L;
    }
    for (let i = 0; i < line.length;) {
        if (!ok(line[i]!.p)) { i++; continue; }
        let j = i;
        while (j + 1 < line.length && ok(line[j + 1]!.p)) j++;
        if (line[j]!.s - line[i]!.s > 2 * FADE) run(line.slice(i, j + 1));
        i = j + 1;
    }

    function run(l: typeof line) {
        const s0 = l[0]!.s, s1 = l[l.length - 1]!.s, from = on(l[0]!.p), to = on(l[l.length - 1]!.p), stops: typeof line = [];
        for (const [i, q] of l.entries()) {
            const last = stops[stops.length - 1];
            if (!last || i === l.length - 1 || q.bend || q.s - last.s >= PIECE - 0.01 || (last.s - s0 < FADE - 0.01 && q.s - s0 >= FADE - 0.01) || (s1 - last.s > FADE + 0.01 && s1 - q.s <= FADE + 0.01)) stops.push(q);
        }
        // (more or less worn from one place to the next)
        const at = stops.map((q) => { const fade = Math.min(1, from ? 1 : (q.s - s0) / FADE, to ? 1 : (s1 - q.s) / FADE), much = fade * (0.65 + (0.35 * (hashString(`${id}${Math.round(q.s)}`) % 101)) / 100); return row.map(([o, c, snow]) => { const m = mixed(GRAVEL, c, much); return [q.p[0] + q.n[0] * o, 0, q.p[1] + q.n[1] * o, m.r, m.g, m.b, lying(SNOWY.open + (snow - SNOWY.open) * fade)]; }); });
        for (let i = 1; i < at.length; i++) for (let k = 1; k < row.length; k++) {
            const quad: Poly = [at[i - 1]![k - 1]!, at[i - 1]![k]!, at[i]![k]!, at[i]![k - 1]!];
            // cut where the ground folds, or the gravel under it would come up through it
            onTriangles(g, quad, (piece, gx, gz) => {
                const n = Math.hypot(gx, 1, gz), v = piece.map(([x, y, z, r, gr, bl, snow]) => b.v(x!, y! + lift, z!, -gx / n, 1 / n, -gz / n, { r: r!, g: gr!, b: bl! }, x!, z!, SURF.gravel, 1, snow));
                for (let c = 1; c + 1 < v.length; c++) b.triUp(v[0]!, v[c]!, v[c + 1]!);
            });
        }
    }
}
