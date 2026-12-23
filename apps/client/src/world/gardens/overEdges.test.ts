// The gardens' ways that go on over a tile's edge (overEdges.ts, listed by tools/scripts/edgeWays.ts): each meets its other half there.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { inRing, stripLines, tileId } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { edgeWays } from '../../../../../tools/scripts/edgeWays.ts';
import { genOf, knownOf, loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { asLoaded } from '../asLoaded.ts';
import { SurfaceBuilder } from '../ground/builder.ts';
import { ribbon } from '../ground/roads.ts';
import { flatYards } from '../flatYard.ts';
import { siteOf } from '../site.ts';
import { standingIn } from '../standing.ts';
import { sampleGrid } from '../terrain.ts';
import { beforeGarage } from '../../parking/parked.ts';
import { carsAt, garagesOf } from './garageDrives.ts';
import { frontsOf, withPast, withoutFelled } from './overEdges.ts';
import { planGardens, type Strip } from './plan.ts';
import { DRIVE } from '../ground/carriageway.ts';
import { scattered } from '../nature/clearings.ts';
import { isPath } from '../nature/offPaths.ts';
import { byHand, clearBays } from '../standing.ts';
import { treeFaults } from '../../../../../tools/scripts/gardenRules.ts';

const ROOT = resolve(process.cwd(), '../..');
const grids = new Map<string, GenTile['terrain'][0] | null>();
const grid = (id: string) => { if (!grids.has(id)) { const f = `${ROOT}/town/tiles/${id}/tile.gen.json`; grids.set(id, existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as GenTile).terrain[0]! : null); } return grids.get(id)!; };

const idAt = ([x, z]: readonly [number, number]) => tileId(Math.floor(x / 250), Math.floor(-z / 250));
const ways = edgeWays(ROOT);
/** Every tile with something in that list, its gardens laid out with it. */
const plans = new Map(Object.keys(ways).map((id) => {
    const { t: bare, streets, hand } = loadedTile(ROOT, id, frontsOf(ways[id]))!, t = withPast(bare, ways[id]), site = siteOf(t, streets ? standingIn(streets) : []);
    const gardens = planGardens(t, (b) => hand.has(b), site, garagesOf(streets), ways[id]);
    gardens.push(...flatYards(t, (b) => hand.has(b), site, gardens, ways[id]!.doors).gardens);
    return [id, { t, site, gardens, strips: gardens.flatMap((g) => g.strips) }];
}));

describe('trees and ways', () => {
    it('in every tile: no tree stands in a drive, a path, a street or a bay, and few are left out for it', () => {
        const bad: string[] = [];
        let felled = 0, all = 0;
        for (const id of readdirSync(`${ROOT}/town/tiles`)) {
            if (!existsSync(`${ROOT}/town/tiles/${id}/tile.gen.json`)) continue;
            const { t: bare, streets, hand } = loadedTile(ROOT, id, frontsOf(ways[id]))!, past = withPast(bare, ways[id]), t = withoutFelled(past, ways[id]);
            all += past.trees.length; felled += past.trees.length - t.trees.length;
            // each in the list is one of the tile's
            if (past.trees.length - t.trees.length !== (ways[id]?.felled?.length ?? 0) / 2) bad.push(`${id}: ${ways[id]!.felled!.length / 2} listed, ${past.trees.length - t.trees.length} left out`);
            const site = siteOf(t, [...(streets ? standingIn(streets) : []), ...byHand(id)]), gardens = planGardens(t, (b) => hand.has(b), site, garagesOf(streets), ways[id]);
            // (a place before a garage that no drive reaches never has a car)
            const cars = streets ? carsAt(t, streets, gardens, site) : [];
            if (streets) clearBays(gardens, streets, cars);
            const open = (t.roads as (GenTile['roads'][number] & { h?: number[] })[]).filter((r) => !r.h && !r.bridge && !r.tunnel), line = (r: GenTile['roads'][number]) => ({ pts: r.pts, half: r.width / 2 });
            const trees = [...t.trees.map(([x, z, , hint]) => ({ x, z, mapped: !scattered(hint) })), ...gardens.flatMap((g) => g.things.filter((q) => q.kind === 'tree').map(({ x, z }) => ({ x, z, mapped: false })))];
            bad.push(...treeFaults(id, trees, { drives: gardens.flatMap((g) => g.strips.map((s) => ({ ...s, of: g.id || (g.house?.id ?? '') }))), roads: open.filter((r) => DRIVE.has(r.kind)).map(line), paths: open.filter((r) => isPath(r, DRIVE)).map(line), bays: [...(streets?.bays ?? []).filter((r) => !beforeGarage(r)), ...cars] }).map((f) => `${id} ${f.x}, ${f.z}: ${f.what}`));
        }
        expect(bad).toEqual([]);
        expect(felled).toBeGreaterThan(30);
        expect(felled / all).toBeLessThan(0.002);
    }, 120_000);
});

describe('ways over the tiles\' edges', () => {
    it('paving that lies before a house over the edge is there or not by that house', () => {
        const bad: string[] = [];
        let homes = 0, others = 0;
        for (const [id, { fronts = {} }] of Object.entries(ways)) for (const [strip, said] of Object.entries(fronts)) {
            const { ring } = (JSON.parse(readFileSync(`${ROOT}/town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile).areas.find((a) => a.id === strip)!, wall = stripLines(ring)?.wall ?? ring;
            const left = plans.get(id)!.t.areas.filter((a) => a.id === strip || a.id.startsWith(`${strip}:`)).flatMap((a) => a.ring).map(String);
            [...said].forEach((c, i) => { if (c === '1') { homes++; if (left.includes(String(wall[i]))) bad.push(`${id} ${strip} ${i}`); } else if (c === '0') others++; });
        }
        expect(bad).toEqual([]);
        expect(Math.min(homes, others)).toBeGreaterThan(50);
    });

    it('a seen house on an edge is laid by the ground before its front, the next tile\'s too, and the page has all of that ground', () => {
        const bad: string[] = [], r = (v: number) => Math.round(v * 100) / 100;
        let over = 0;
        for (const [id, w] of Object.entries(ways)) {
            const { t, streets } = loadedTile(ROOT, id, frontsOf(w))!, gen = genOf(ROOT, id)!, known = knownOf(ROOT, gen);
            // as the page loads it: with the samples it was sent, not the next tile's own
            const page = asLoaded(withPast(gen, w), known.town, { ...known, streets, fronts: frontsOf(w) }).buildings;
            t.buildings.forEach((b, i) => {
                const p = page[i]!;
                if (p.id !== b.id || Math.abs(p.base - b.base) > 0.03 || Math.abs((p.foot ?? 0) - (b.foot ?? 0)) > 0.03 || Math.abs((p.ground ?? 0) - (b.ground ?? 0)) > 0.03) bad.push(`${id} ${b.id}: base ${p.base} on the page, ${b.base} by the ground`);
                if (b.foot === undefined || b.front === undefined || !b.openings || b.row) return;   // (a row's homes share the floor of its whole outline)
                const a = (b.front * Math.PI) / 180, x = Math.sin(a), z = -Math.cos(a), far = (q: readonly number[]) => q[0]! * x + q[1]! * z, most = Math.max(...b.footprint.map(far)), at = b.footprint.filter((q) => far(q) > most - 1).map((q) => [q[0] + x, q[1] + z] as const);
                if (at.every((q) => idAt(q) === id) || !at.every((q) => grid(idAt(q)))) return;
                over++;
                const ground = at.reduce((q, c) => q + sampleGrid(grid(idAt(c))!, c[0], c[1]), 0) / at.length;
                if (Math.abs(b.base + b.foot - ground) > 0.05) bad.push(`${id} ${b.id}: its front is laid on ${r(b.base + b.foot)}, the ground there is at ${r(ground)}`);
            });
        }
        expect(bad).toEqual([]);
        expect(over).toBeGreaterThan(3);
    });

    it('a seen garden that reaches over an edge is there on both sides of it, each part in its own tile', () => {
        const bad: string[] = [];
        let n = 0;
        for (const [id, { seen = [] }] of Object.entries(ways)) for (const g of seen) {
            const { t, gardens } = plans.get(id)!, { minX, maxX, minZ, maxZ } = t.bounds, inside = ([x, z]: readonly number[]) => x! > minX - 0.02 && x! < maxX + 0.02 && z! > minZ - 0.02 && z! < maxZ + 0.02;
            if (![...g.fences.flatMap((f) => f.pts), ...g.strips.flatMap((s) => [s.a, s.b]), ...g.things.map((x) => [x.x, x.z])].every(inside)) bad.push(`${id}: a part of ${g.id || g.house!.id} lies outside its tile`);
            if (g.id) {
                n++;
                if (!Object.entries(ways).some(([o, e]) => o !== id && e.seen?.some((p) => p.house?.id === g.id && p.fences.length + p.strips.length + p.things.length))) bad.push(`${id}: ${g.id} has nothing in the next tile`);
                if (gardens.filter((o) => o.id === g.id).length !== 1) bad.push(`${id}: ${g.id} is laid out ${gardens.filter((o) => o.id === g.id).length} times`);
            } else if (!gardens.some((o) => o.house?.id === g.house!.id)) bad.push(`${id}: the part of ${g.house!.id} isn't laid out`);
            // and nobody else's ground is there
            for (const o of gardens) if (o.id !== (g.id || g.house!.id) && !o.house && o.plot.length > 2 && g.plot.length > 2) {
                const mid = [0, 1].map((k) => o.plot.reduce((q, p) => q + p[k]!, 0) / o.plot.length);
                if (inRing(g.plot, mid[0]!, mid[1]!)) bad.push(`${id}: the plot of ${o.id} lies in that of ${g.id || g.house!.id}`);
            }
        }
        expect(bad).toEqual([]);
        expect(n).toBeGreaterThan(25);
    });

    it('in every tile: each meets its other half at the edge, laid with the same, at one height, and comes to a street', () => {
        const bad: string[] = [];
        const leaving = [...plans].flatMap(([id, { strips }]) => strips.filter((s) => s.over === 'b').map((s) => ({ id, s })));
        let n = 0;
        for (const [id, { in: coming, seen = [] }] of Object.entries(ways)) for (const s of [...coming, ...seen.flatMap((g) => g.strips)].filter((x) => x.over === 'a')) {
            n++;
            const { t, site, strips } = plans.get(id)!, { minX, maxX, minZ, maxZ } = t.bounds, [x, z] = s.a, at = `${id} ${x}, ${z}`;
            if (Math.min(Math.abs(x - minX), Math.abs(x - maxX), Math.abs(z - minZ), Math.abs(z - maxZ)) > 0.02) bad.push(`${at}: not at the edge`);
            const from = leaving.filter(({ s: o }) => Math.hypot(o.b[0] - x, o.b[1] - z) < 0.02);
            if (from.length !== 1) { bad.push(`${at}: ${from.length} other halves`); continue; }
            const { id: other, s: o } = from[0]!, look = (q: Strip) => `${q.kind} ${q.w} ${Math.floor(q.v * 12)} ${q.paving}`;
            if (look(o) !== look(s)) bad.push(`${at}: ${look(o)} and ${look(s)}`);
            // both lie on the ground, which is as high on either side of the edge
            const g = plans.get(other)!.t.terrain[0]!, along = Math.abs(x - minX) < 0.02 || Math.abs(x - maxX) < 0.02 ? [0, 1] : [1, 0];
            for (const k of [-1, 0, 1]) { const p = [x + along[0]! * k * s.w / 2, z + along[1]! * k * s.w / 2] as const, d = Math.abs(sampleGrid(g, ...p) - sampleGrid(t.terrain[0]!, ...p)); if (d > 0.01) bad.push(`${at}: a step of ${d.toFixed(2)} m`); }
            // (a seen garden's goes as far as it was said to)
            if (!coming.includes(s)) continue;
            // to its street, round as many bends as it has
            const gone = new Set([s]), on = (): Strip | undefined => { const { b, kind } = [...gone].at(-1)!; return strips.find((q) => !gone.has(q) && q.kind === kind && Math.hypot(q.a[0] - b[0], q.a[1] - b[1]) < 0.02); };
            for (let q = on(); q; q = on()) gone.add(q);
            const end = [...gone].at(-1)!;
            if (end.over === 'b') continue;   // (on over the next edge: that part is looked at by itself)
            // (it runs on 0.4 m under the street's edge, or past a corner of it)
            const L = Math.hypot(end.b[0] - end.a[0], end.b[1] - end.a[1]) || 1, ux = (end.b[0] - end.a[0]) / L, uz = (end.b[1] - end.a[1]) / L;
            if (![0, 0.2, 0.4].some((k) => [0, -0.5, 0.5].some((o) => site.onPaving(end.b[0] - ux * k - uz * o * end.w, end.b[1] - uz * k + ux * o * end.w)))) bad.push(`${at}: ends at ${end.b} in the grass`);
        }
        expect(bad).toEqual([]);
        expect(n).toBeGreaterThan(200);
        expect(leaving.length).toBe(n);
    }, 120_000);

    it('a door whose street lies past the edge has one path there, whole from the door', () => {
        const bad: string[] = [];
        let n = 0;
        for (const [id, { doors = {} }] of Object.entries(ways)) for (const [b, own] of Object.entries(doors)) {
            const g = plans.get(id)!.gardens.find((o) => o.id === b), starts = own.filter((s) => !own.some((o) => o !== s && Math.hypot(o.b[0] - s.a[0], o.b[1] - s.a[1]) < 0.02));
            if (!g) { bad.push(`${id} ${b}: no garden`); continue; }
            n += starts.length;
            for (const s of starts) if (!g.doors!.some((d) => Math.hypot(d.x - s.a[0], d.z - s.a[1]) < 0.02)) bad.push(`${id} ${b}: a path from ${s.a}, where no door is`);
            for (const d of g.doors!) { const l = g.strips.filter((s) => s.kind === 'path' && Math.hypot(d.x - s.a[0], d.z - s.a[1]) < 0.02); if (l.length > 1) bad.push(`${id} ${b}: ${l.length} paths from the door at ${d.x}, ${d.z}`); }
            if (g.strips.some((s) => s.worn && own.length)) bad.push(`${id} ${b}: a path that wears out beside it`);
        }
        expect(bad).toEqual([]);
        expect(n).toBeGreaterThan(0);
    });

    it('what reaches over the edge stands on the ground there, which is the next tile\'s', () => {
        const bad: string[] = [], n = { strips: 0, mailboxes: 0, off: 0 };
        for (const [id, { t, gardens }] of plans) {
            const { minX, maxX, minZ, maxZ } = t.bounds, edge = { ...t.terrain[0]!, past: undefined };
            /** How far the ground at (x, z) is taken wrong, and would be by the tile's own edge; null inside it or where no other tile is. */
            const wrong = (x: number, z: number): [number, number] | null => {
                const g = x < minX || x > maxX || z < minZ || z > maxZ ? grid(tileId(Math.floor(x / 250), Math.floor(-z / 250))) : null, y = g && sampleGrid(g, x, z);
                return y === null ? null : [Math.abs(sampleGrid(t.terrain[0]!, x, z) - y), Math.abs(sampleGrid(edge, x, z) - y)];
            };
            for (const g of gardens) {
                for (const s of g.strips) {
                    const all = Array.from({ length: 11 }, (_, k) => wrong(s.a[0] + ((s.b[0] - s.a[0]) * k) / 10, s.a[1] + ((s.b[1] - s.a[1]) * k) / 10)).flatMap((d) => (d ? [d] : []));
                    if (!all.length) continue;
                    n.strips++;
                    if (all.some((d) => d[1] > 0.1)) n.off++;
                    const most = Math.max(...all.map((d) => d[0]));
                    if (most > 0.05) bad.push(`${id}: the ${s.kind} of ${g.id} lies ${most.toFixed(2)} m wrong`);
                }
                for (const x of g.things) if (x.kind === 'mailbox') {
                    const d = wrong(x.x, x.z);
                    if (d) n.mailboxes++;
                    if (d && d[0] > 0.15) bad.push(`${id}: the mailbox of ${g.id} stands ${d[0].toFixed(2)} m wrong`);
                }
            }
        }
        expect(bad).toEqual([]);
        expect(n.strips).toBeGreaterThan(80);
        expect(n.off).toBeGreaterThan(30);   // (so many would be more than 10 cm wrong without)
        expect(n.mailboxes).toBeGreaterThan(20);
    });

    it('one that crosses the edge at a slant is whole on both sides, and nothing of it lies outside its tile', () => {
        const flat = (x0: number) => ({ step: 5, n: 9, origin: [x0, 0] as [number, number], heights: Array.from({ length: 81 }, (_, k) => 100 + (x0 + (k % 9) * 5) * 0.1) });
        const col = { r: 0.5, g: 0.5, b: 0.5 }, west = new SurfaceBuilder(), east = new SurfaceBuilder();
        ribbon(west, flat(-40), [[-10, 10], [0, 20]], 2.8, 0.025, col, 0, undefined, undefined, 'b');
        ribbon(east, flat(0), [[0, 20], [10, 30]], 2.8, 0.025, col, 0, undefined, undefined, 'a');
        const at = (b: SurfaceBuilder) => { const z: number[] = [], xs: number[] = []; for (let k = 0; k < b.pos.length; k += 3) { xs.push(b.pos[k]!); if (Math.abs(b.pos[k]!) < 1e-6) { z.push(b.pos[k + 2]!); expect(b.pos[k + 1]).toBeCloseTo(100.025); } } return { most: Math.max(...xs), least: Math.min(...xs), from: Math.min(...z), to: Math.max(...z) }; };
        const w = at(west), e = at(east);
        expect(w.most).toBeLessThan(1e-6);
        expect(e.least).toBeGreaterThan(-1e-6);
        for (const q of [w, e]) { expect(q.from).toBeCloseTo(20 - 1.4 * Math.SQRT2); expect(q.to).toBeCloseTo(20 + 1.4 * Math.SQRT2); }
    });
});
