// The ballast's edge beside a track is steady: it lies on the ground, whatever the ground does.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { segDist } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { nearestTrack, rail, rank, type RailData, type RailEdge } from './railData.ts';
import type { Section } from './rails.ts';
import { aloneAlong, bedRow, bedSides, edgeSections, mappedAt } from './trackMesh.ts';

const free = () => false;
const edge = (id: string, x: number, y = 100): RailEdge => ({ id, way: id, from: `${id}a`, to: `${id}b`, kind: 'main', electrified: false, len: 60, pts: [[x, y, 0], [x, y, 60]] });
const graph = (...edges: RailEdge[]): RailData => ({ nodes: [], edges, stops: [], portals: [] });
const S: Section = { x: 0, y: 100, z: 30, tx: 0, tz: 1, s: 30 };
/** the sides of the track at x = 0 with others at `xs`, by which way they lie (-x, +x) */
const sides = (mapped: (x: number, z: number) => boolean, ...others: RailEdge[]) => { const me = edge('me', 0), [a, b] = bedSides(S, (e) => e === me, graph(me, ...others), mapped); return S.tz > 0 ? { plus: a!, minus: b! } : { plus: b!, minus: a! }; };

describe('a track\'s ballast', () => {
    /** a lone track's side: laid, some 2.5 m out, its edge not drawn with a ruler */
    const lone = (q: { w: number; laid: boolean; out?: number }) => { expect(q.w).toBeGreaterThan(2.25); expect(q.w).toBeLessThan(2.75); expect(q.laid).toBe(true); expect(q.out).toBeUndefined(); };
    it('goes about as far out on both sides of a lone track', () => {
        const s = sides(free);
        lone(s.plus); lone(s.minus);
    });

    it('meets the next track\'s half way, but not one very far off, a higher one\'s, nor over something mapped', () => {
        expect(sides(free, edge('n', 5)).plus).toEqual({ w: 2.55, laid: true });
        expect(sides(free, edge('n', 5.9)).plus.w).toBeCloseTo(3, 6);
        lone(sides(free, edge('n', 5.9)).minus);
        lone(sides(free, edge('n', 14.4)).plus);
        lone(sides(free, edge('n', 5.9, 100.5)).plus);
        lone(sides(free, edge('n', 9, 100.5)).plus);
        // a path down the middle between them
        lone(sides((x) => Math.abs(x - 2.95) < 0.3, edge('n', 5.9)).plus);
        lone(sides((x) => Math.abs(x - 4.5) < 0.3, edge('n', 9)).plus);
        expect(sides((x) => Math.abs(x) > 2, edge('n', 5.9)).plus.laid).toBe(false);
    });

    it('goes in level under a platform beside it, over the ground where that rises', () => {
        const me = edge('me', 0), wall = (x: number) => Math.abs(x) > 2.1, flat = (y: number) => ({ step: 100, n: 2, origin: [-50, -20] as [number, number], heights: Array(4).fill(y) });
        const s = bedSides(S, (e) => e === me, graph(me), (x) => wall(x), false, (x) => wall(x));
        for (const q of s) { expect(q.wall).toBe(true); expect(q.w).toBeGreaterThan(2.1); }
        for (const [land, y] of [[98, 99.76], [99.85, 99.88]] as const) for (const p of [bedRow(flat(land), S, 0, s)[0]!, bedRow(flat(land), S, 0, s)[5]!]) { expect(p.y).toBeGreaterThanOrEqual(y - 1e-6); expect(p.y).toBeLessThan(100.2); }
    });

    it('goes on over the ground to one farther off, from either side and with no strip of lawn left', () => {
        for (const d of [6.1, 7, 9, 11.5, 13.8]) {
            const q = sides(free, edge('n', d));
            expect(q.plus.w, `${d} m`).toBe(3); expect(q.plus.out!, `${d} m`).toBeCloseTo(d / 2 + 0.05, 6);
            lone(q.minus);
        }
    });

    it('on the real tracks its edge lies on the ground, the crown where it was', () => {
        const t = JSON.parse(readFileSync('../../town/tiles/+0_+0/tile.gen.json', 'utf8')) as GenTile, g = t.terrain[0]!, mapped = mappedAt(t), b = t.bounds;
        let laid = 0, all = 0, through = 0;
        for (const e of rail.edges) for (const s of edgeSections(e)) {
            if (s.x < b.minX + 5 || s.x > b.maxX - 5 || s.z < b.minZ + 5 || s.z > b.maxZ - 5) continue;
            const drop = rank(e) * 0.02, two = bedSides(s, (o) => o === e, rail, mapped), row = bedRow(g, s, drop, two);
            expect(row.slice(1, 5).map((p) => p.y)).toEqual(Array(4).fill(s.y - 0.21 - drop));
            for (const [p, side] of [[row[0]!, two[0]!], [row[5]!, two[1]!]] as const) {
                all++;
                // nor does the ground come through between it and the crown
                if (side.laid && sampleGrid(g, s.x - s.tz * (p.o + Math.sign(p.o) * 1.75) / 2, s.z + s.tx * (p.o + Math.sign(p.o) * 1.75) / 2) > (p.y + s.y - 0.21 - drop) / 2 + 0.01) through++;
                const land = sampleGrid(g, s.x - s.tz * p.o, s.z + s.tx * p.o);
                if (side.laid && p.y > land + 0.029 && p.y < land + 0.151) laid++;
                // else it is under the crown, falling away
                else expect(p.y).toBeLessThan(s.y - 0.21 - drop - 0.2);
            }
        }
        expect(all).toBeGreaterThan(500);
        expect(through / all).toBeLessThan(0.02);
        expect(laid / all).toBeGreaterThan(0.5);
    });

    it('is the same with the short look-ups as with every one of them', () => {
        let short = 0;
        for (const e of rail.edges) {
            const me = (o: RailEdge) => o === e, alone = aloneAlong(me, rail);
            for (const s of edgeSections(e)) if (alone(s)) { short++; expect(bedSides(s, me, rail, free, true)).toEqual(bedSides(s, me, rail, free)); }
        }
        expect(short).toBeGreaterThan(300);
    });

    it('finds the nearest track as a look at every one does', () => {
        const all = rail.edges.flatMap((e) => e.pts.slice(1).map((b, i) => ({ e, a: e.pts[i]!, b })));
        let found = 0;
        for (let k = 0; k < 600; k++) {
            const { e, a } = all[(k * 7919) % all.length]!, x = a[0] + ((k * 37) % 200 - 100) / 10, z = a[2] + ((k * 53) % 200 - 100) / 10, max = [2.9, 3.4, 8.9, 12][k % 4]!, skip = (o: RailEdge) => k % 2 === 1 && o === e;
            const d = Math.min(...all.filter((q) => !skip(q.e)).map((q) => segDist(x, z, [q.a[0], q.a[2]], [q.b[0], q.b[2]]))), near = nearestTrack(x, z, max, skip);
            if (d > max) expect(near).toBeNull(); else { found++; expect(near!.d).toBeCloseTo(d, 9); }
        }
        expect(found).toBeGreaterThan(200);
    });
});
