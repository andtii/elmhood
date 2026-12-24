// A trunk's foot: wider at the ground than the trunk, round where it meets it, and turned outwards all round.
import { Color, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Geo, type V3 } from './geo.ts';
import { BASE, ROOTS_M, bends, roots } from './roots.ts';

/** Each triangle faces the way the trunk does there: the other way round one looks into it. */
function facesOut(g: Geo) {
    const of = (l: number[], i: number) => new Vector3().fromArray(l, i * 3);
    for (let k = 0; k < g.idx.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => g.idx[k + q]!) as [number, number, number], p = of(g.pos, a), out = of(g.nor, a).add(of(g.nor, b)).add(of(g.nor, c));
        expect(of(g.pos, b).sub(p).cross(of(g.pos, c).sub(p)).dot(out)).toBeGreaterThan(0);
    }
}

it('widens to the ground, and is as wide as the trunk where it meets it', () => {
    const g = new Geo(), c = new Color(1, 1, 1);
    roots(g, [0, 1, 0], 0.3, 0.25, 7, 'scales', c, c, 5);
    const at = (i: number) => [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!] as const, far = (y: number) => Array.from({ length: g.count }, (_, i) => at(i)).filter((p) => Math.abs(p[1] - y) < 1e-6).map(([x, , z]) => Math.hypot(x, z));
    for (const r of far(1)) expect(r).toBeCloseTo(0.25);
    for (const r of far(ROOTS_M)) expect(r).toBeCloseTo(0.3 - 0.05 * ROOTS_M);
    expect(Math.max(...far(0.05))).toBeGreaterThan(0.45); expect(Math.max(...far(0.05))).toBeLessThan(0.65);
    facesOut(g);
});
it('goes on into the trunk above it, whole at every bend: no edge there belongs to one triangle alone', () => {
    const g = new Geo(), c = new Color(1, 1, 1), line: V3[] = [[0.05, 0.9, -0.03], [0.5, 3, 0.2], [0.1, 6, -0.4]];
    roots(g, line[0]!, 0.3, 0.25, 6, 'plates', c, c, 5, line[1]);
    bends(g, BASE, line.map((p, k) => ({ p, r: 0.25 - k * 0.08, c, seg: 6 })), 'plates', 1.2);
    const at = (i: number) => [0, 1, 2].map((q) => Math.round(g.pos[i * 3 + q]! * 1e4)).join(), edges = new Map<string, number>();
    for (let k = 0; k < g.idx.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const e = [at(g.idx[k + a]!), at(g.idx[k + b]!)].toSorted().join(' '); edges.set(e, (edges.get(e) ?? 0) + 1); }
    facesOut(g);
    // (but those round its two ends)
    expect([...edges.values()].filter((n) => n === 1).length).toBe(12); expect(Math.max(...edges.values())).toBe(2);
});
it('fewer sides from a bend on stand on corners that are there', () => {
    const g = new Geo(), c = new Color(1, 1, 1);
    bends(g, BASE, [{ p: [0, 1, 0], r: 0.3, c, seg: 6 }, { p: [0.2, 3, 0], r: 0.2, c, seg: 3 }, { p: [0, 6, 0.3], r: 0.1, c, seg: 3 }], 'ridges', 1.3);
    const p = (i: number) => [0, 1, 2].map((q) => g.pos[i * 3 + q]!);
    for (let i = 0; i <= 3; i++) p(14 + i).forEach((v, q) => expect(v).toBeCloseTo(p(7 + i * 2)[q]!));
    facesOut(g);
});
