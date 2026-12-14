// The decks of the road bridges on the light ground, on the real region: which bridges get one and why the others
// don't, and the one on the road Älmhult-Diö over Södra stambanan: clear over the line, meeting its road.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { blockHeight, cellCorner, deckOf, groundAt, lightCell, LIGHT, pngIndices, railsNear } from './lightWork.ts';
import { pointsOf, ROAD_LIFT, type FarRoad } from './roads.ts';
import { lakesOf } from './lightWork.ts';
import { windowOf } from '../water/farFiles.ts';
import { sampleGrid } from '../terrain.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
const blocks = new Map<string, { b: MidBlock; classes: Uint8Array } | null>();
async function block(x: number, z: number) {
    const k = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`;
    if (!blocks.has(k)) {
        const f = resolve(root, `town/far/f${k}.bin`);
        if (!existsSync(f)) blocks.set(k, null);
        else { const b = decodeMid(new Uint8Array(readFileSync(f))); blocks.set(k, { b, classes: (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px }); }
    }
    return blocks.get(k)!;
}
const cellOf = (x: number, z: number) => ({ tx: Math.floor(x / LIGHT), ty: Math.floor(-z / LIGHT) });
const allRoads = () => readdirSync(resolve(root, 'town/far')).filter((n) => /^r-?\d+_-?\d+\.json$/.test(n)).flatMap((n) => (JSON.parse(readFileSync(resolve(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads.map((r) => ({ r, file: n })));

describe('decks on the light ground', () => {
    it('every road bridge out there: a deck, or a reason why not', async () => {
        const why: Record<string, number> = {};
        for (const { r } of allRoads()) {
            if (!r.b) continue;
            const pts = pointsOf(r), [mx, mz] = pts[Math.floor(pts.length / 2)]!, bl = await block(mx, mz);
            if (!bl) { why['no far block'] = (why['no far block'] ?? 0) + 1; continue; }
            const { tx, ty } = cellOf(mx, mz), rails = railsNear(line.edges, tx, ty), c = cellCorner(tx, ty), lakes = lakesOf(null, null, c.x, c.z, await windowOf(tx, ty));
            const d = deckOf(r, pts, rails, (x, z) => blockHeight(bl.b, x, z), (x, z) => groundAt(bl.b, rails, x, z, lakes));
            why[d.why] = (why[d.why] ?? 0) + 1;
        }
        console.log('road bridges on the light ground:', JSON.stringify(why));
        expect(why['low over the line']).toBe(5);
    }, 120_000);

    it('the bridge over Södra stambanan on the road Älmhult-Diö gets no deck: the line is at ground level there (it needs ramps)', async () => {
        const bridge = allRoads().map((x) => x.r).find((r) => r.b && pointsOf(r).some(([x, z]) => Math.hypot(x - 2895, z + 5530) < 30))!;
        const pts = pointsOf(bridge), bl = (await block(2895, -5530))!, { tx, ty } = cellOf(2895, -5530), rails = railsNear(line.edges, tx, ty);
        expect(deckOf(bridge, pts, rails, (x, z) => blockHeight(bl.b, x, z), (x, z) => groundAt(bl.b, rails, x, z)).why).toBe('low over the line');
    }, 120_000);

    it('a deck meets its road within 5 cm at both ends, and the ground under it stays the ground', async () => {
        const all = allRoads().map((x) => x.r);
        let checked = 0;
        for (const bridge of all) {
            if (!bridge.b || checked >= 6) continue;
            // (its middle as the cells take it: the one it is in draws its deck)
            const pts = pointsOf(bridge), m0 = pts[Math.floor((pts.length - 1) / 2)]!, m1 = pts[Math.ceil((pts.length - 1) / 2)]!, mx = (m0[0] + m1[0]) / 2, mz = (m0[1] + m1[1]) / 2, bl = await block(mx, mz);
            if (!bl) continue;
            const { tx, ty } = cellOf(mx, mz), rails = railsNear(line.edges, tx, ty), cc = cellCorner(tx, ty), win = await windowOf(tx, ty), lakes = lakesOf(null, null, cc.x, cc.z, win);
            const d = deckOf(bridge, pts, rails, (x, z) => blockHeight(bl.b, x, z), (x, z) => groundAt(bl.b, rails, x, z, lakes));
            if (!d.deck) continue;
            const near = all.filter((r) => !r.b && pointsOf(r).some(([x, z]) => pts.some(([px, pz]) => Math.hypot(x - px, z - pz) < 1)));
            if (!near.length) continue;
            checked++;
            for (const [end, h] of [[pts[0]!, d.deck.ha], [pts[pts.length - 1]!, d.deck.hb]] as const) {
                const c = cellOf(end[0], end[1]), cb = (await block(end[0], end[1]))!, cell = lightCell(cb.b, cb.classes, c.tx, c.ty, railsNear(line.edges, c.tx, c.ty), {}, {}, await windowOf(c.tx, c.ty), near);
                if (!cell.roads) continue;
                // the ribbon's height exactly at the bridge's end: the road triangle it lies in
                const m = cell.roads;
                let y: number | null = null;
                for (let t = 0; t < m.idx.length && y === null; t += 3) {
                    const a = m.idx[t]!, b = m.idx[t + 1]!, c2 = m.idx[t + 2]!;
                    if (m.srf[a * 3] !== 0 && m.srf[a * 3] !== 2) continue;
                    const ax = m.pos[a * 3]!, az = m.pos[a * 3 + 2]!, bx = m.pos[b * 3]!, bz = m.pos[b * 3 + 2]!, cx = m.pos[c2 * 3]!, cz = m.pos[c2 * 3 + 2]!;
                    const det = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
                    if (Math.abs(det) < 1e-9) continue;
                    // a point just off the end, on the road's side (the deck begins exactly there)
                    const u = ((end[0] - ax) * (cz - az) - (end[1] - az) * (cx - ax)) / det, v = ((bx - ax) * (end[1] - az) - (bz - az) * (end[0] - ax)) / det;
                    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
                    y = m.pos[a * 3 + 1]! + u * (m.pos[b * 3 + 1]! - m.pos[a * 3 + 1]!) + v * (m.pos[c2 * 3 + 1]! - m.pos[a * 3 + 1]!);
                }
                if (y === null) continue;     // (its road reaches it from the other side only)
                expect(Math.abs(y - (h + ROAD_LIFT))).toBeLessThan(0.05);
            }
            // the ground drawn under its middle is the ground, not the deck: under it, and the deck solid
            const c = cellOf(mx, mz), cb = (await block(mx, mz))!, cell = lightCell(cb.b, cb.classes, c.tx, c.ty, rails, {}, {}, win, [bridge]);
            const corner = cellCorner(c.tx, c.ty);
            expect(sampleGrid({ origin: [corner.x, corner.z], step: 5, n: 51, heights: cell.heights } as never, mx, mz)).toBeLessThan(Math.max(d.deck.ha, d.deck.hb) + 0.05);
            expect(cell.roads?.solid?.i.length ?? 0).toBeGreaterThan(0);
        }
        expect(checked).toBeGreaterThan(3);
    }, 300_000);
});
