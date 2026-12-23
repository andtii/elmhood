// The gardens: every one in its own plot, clear of houses and streets, with a way in, and the same
// for everybody; nothing of a hand-made building's.
import { Ray, Triangle, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STREET, buildingFacade, onFrontSteps, houseLook, isHouse, refineBuildings, stepsFoot, type GenTile, type XZ } from '@elmhood/town-kit';
import { between, FORECOURT, planGardens, WITH_FORECOURT } from './plan.ts';
import { cornersOf, thingModel } from './models.ts';
import { Geo } from '../nature/geo.ts';
import { dayOfYear } from '../../sky/season.ts';
import { workNow } from '../../townsfolk/yardwork.ts';
import { bedLook } from '../nature/lawnPlan.ts';
import { sampleGrid } from '../terrain.ts';
import { siteOf, TRACK_CLEAR } from '../site.ts';
import { wayIn } from './wayIn.ts';
import { distToLine } from '../nature/clearings.ts';
import { edgeDist, segDist } from '../../../../../packages/protocol/src/segment.ts';
import { segMeet } from '../../../../../packages/protocol/src/segMeet.ts';
import { StreetSides } from '../../../../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from '../ground/carriageway.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const tiles = readdirSync(TILES).map((id) => {
    const t = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
    return { ...t, buildings: refineBuildings(t.buildings) };
});
let t0 = performance.now(), slowest = 0;
const gardens = tiles.map((t) => { const s = performance.now(), g = planGardens(t); slowest = Math.max(slowest, performance.now() - s); return g; });
const spent = performance.now() - t0;

describe('gardens', () => {
    it('most houses have one', () => {
        const all = gardens.flat(), n = all.length;
        const count: Record<string, number> = {};
        for (const g of all) { for (const x of g.things) count[x.kind] = (count[x.kind] ?? 0) + 1; for (const f of g.fences) count[f.kind] = (count[f.kind] ?? 0) + 1; for (const s of g.strips) count[s.kind] = (count[s.kind] ?? 0) + 1; }
        console.log(`gardens: ${n} in ${Math.round(spent)} ms, slowest tile ${Math.round(slowest)} ms`, JSON.stringify(count));
        expect(n).toBeGreaterThan(1800);
        expect(count.mailbox).toBeGreaterThan(500);
        expect(count.car).toBeGreaterThan(100);
    });
    it('the same every time', () => {
        for (const i of [0, 50, 120, 200]) expect(planGardens(tiles[i])).toEqual(gardens[i]);
    });
    it('nothing stands in a house or on a street', () => {
        const bad: string[] = [];
        tiles.forEach((t, i) => {
            const site = siteOf(t);
            for (const g of gardens[i]) {
                for (const x of g.things) if (site.inHouse(x.x, x.z) || site.onRoad(x.x, x.z, 0.2)) bad.push(`${t.id} ${g.id} ${x.kind}`);
                for (const f of g.fences) for (const k of [0, 0.25, 0.5, 0.75, 1]) {
                    const x = f.pts[0][0] + (f.pts[1][0] - f.pts[0][0]) * k, z = f.pts[0][1] + (f.pts[1][1] - f.pts[0][1]) * k;
                    if (site.inHouse(x, z) || site.onRoad(x, z, 0.1)) bad.push(`${t.id} ${g.id} ${f.kind}`);
                }
            }
        });
        expect(bad).toEqual([]);
    });
    it('nothing of a garden on the railway, nor within the strip beside a track', () => {
        const bad: string[] = [];
        let near = 0;
        tiles.forEach((t, i) => {
            const site = siteOf(t);
            if (!site.rails.length) return;
            for (const g of gardens[i]) {
                const along = (a: XZ, b: XZ) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; return Array.from({ length: n + 1 }, (_, k): XZ => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); };
                const at: XZ[] = [...g.things.map((x): XZ => [x.x, x.z]), ...g.fences.flatMap((f) => along(f.pts[0], f.pts[1])), ...g.strips.flatMap((s) => along(s.a, s.b))];
                if (at.some(([x, z]) => site.onTrack(x, z, 15))) near++;
                if (at.some(([x, z]) => site.onTrack(x, z, TRACK_CLEAR - 0.5))) bad.push(`${t.id} ${g.id}`);
            }
        });
        expect(near).toBeGreaterThan(0);
        expect(bad).toEqual([]);
    });
    it('no hedge or fence across a path or a drive', () => {
        for (const g of gardens.flat()) for (const s of g.strips) for (const f of g.fences) {
            for (let k = 0; k <= 1; k += 0.1) expect(distToLine([f.pts[0][0] + (f.pts[1][0] - f.pts[0][0]) * k, f.pts[0][1] + (f.pts[1][1] - f.pts[0][1]) * k], [s.a, s.b]), g.id).toBeGreaterThan(s.w / 2 - 0.35);
        }
    });
    it('a garden keeps off the forecourt of a shop, an office or a block of flats', () => {
        // the nearest two rings come to each other (vertex to edge, both ways)
        const ringDist = (r: XZ[], q: XZ[]) => {
            let d = Infinity;
            for (const [u, v] of [[r, q], [q, r]] as const) for (const p of u) for (let i = 0; i < v.length; i++) d = Math.min(d, segDist(...p, v[i]!, v[(i + 1) % v.length]!));
            return d;
        };
        const bad: string[] = [];
        tiles.forEach((t, i) => {
            const big = t.buildings.filter((o) => !isHouse(o) && WITH_FORECOURT.has(o.kind ?? ''));
            for (const g of gardens[i]) {
                const house = t.buildings.find((b) => b.id === g.id)!;
                for (const o of big) {
                    if (Math.hypot(o.obb.cx - house.obb.cx, o.obb.cz - house.obb.cz) > 70) continue;
                    // the gap between them across the line that parts them (plan.ts between): the most the plot can keep
                    const l = between(house, o), side = (p: XZ) => (p[0] - l.x) * l.nx + (p[1] - l.z) * l.nz;
                    const gap = Math.min(...house.footprint.map(side)) + Math.min(...o.footprint.map((p) => -side(p)));
                    const want = Math.min(FORECOURT, gap - 1) - 0.05;
                    const got = ringDist(g.plot, o.footprint);
                    if (got < want && !inRing(g.plot, o.obb.cx, o.obb.cz)) bad.push(`${t.id} ${g.id} ${got.toFixed(1)} m off ${o.id} (${o.kind})`);
                }
            }
        });
        expect(bad.slice(0, 10)).toEqual([]);
    });
    it("one house's things are not in its neighbour's plot", () => {
        const bad: string[] = [];
        for (const list of gardens) for (const g of list) for (const x of g.things) {
            if (x.kind === 'mailbox') continue;
            for (const o of list) if (o !== g && inRing(o.plot, x.x, x.z)) bad.push(`${g.id} ${x.kind} in ${o.id}`);
        }
        expect(bad).toEqual([]);
    });
    it('every trampoline can be walked to from the street, on every tile: no hedge shuts it in', () => {
        let n = 0, ms = 0;
        const shut: string[] = [];
        tiles.forEach((t, i) => {
            const on = gardens[i].flatMap((g) => g.things.filter((x) => x.kind === 'trampoline').map((x) => ({ g, x })));
            if (!on.length) return;
            const site = siteOf(t);
            for (const { g, x } of on) {
                n++;
                const s = performance.now(), through = wayIn(site, t.bounds, gardens[i], x.x, x.z);
                ms += performance.now() - s;
                if (!through || through.length) shut.push(`${t.id} ${g.id}: ${through ? `a hedge at ${through[0]}` : 'no way'}`);
            }
        });
        console.log(`trampolines: ${n}, the way to each ${(ms / n).toFixed(1)} ms`);
        expect(shut).toEqual([]);
        expect(n).toBeGreaterThan(500);
    });
    it('along the street stands what villa-yards.ts says, about as often as it was seen, and stones and bushes stand in rows', () => {
        const homes = tiles.flatMap((t) => t.buildings.filter((b) => b.yard)), n = new Map<string, number>(), sum = STREET.reduce((s, [, w]) => s + w, 0);
        for (const b of homes) { const k = STREET.find(([k]) => b.yard!.street && k in b.yard!.street)?.[0] ?? 'open'; n.set(k, (n.get(k) ?? 0) + 1); }
        for (const [k, w] of STREET) expect(Math.abs((n.get(k) ?? 0) / homes.length - w / sum), k).toBeLessThan(0.03);
        const at = new Map(homes.map((b) => [b.id, b.yard!])), all = gardens.flat();
        for (const g of all) if (g.things.some((x) => x.kind === 'stone')) expect(at.get(g.id)?.street, g.id).toHaveProperty('stones');
        expect(all.filter((g) => g.things.filter((x) => x.kind === 'stone').length > 5).length).toBeGreaterThan(100);
    });
    it("what a seen garden says of its sides is drawn, and nothing of the neighbour's beside it", () => {
        const i = gardens.findIndex((g) => g.length > 12), t = tiles[i]!, bare = (side?: { hedge: number }) => planGardens({ ...t, buildings: t.buildings.map((b) => ({ ...b, yard: { ...b.yard!, sides: { hedge: 1.5 } }, garden: b.id === t.buildings[0]!.id ? undefined : { left: side, right: side } })) });
        const sum = (l: ReturnType<typeof bare>) => l.reduce((s, g) => s + g.fences.filter((f) => f.h === 1.2).length, 0);
        expect(sum(bare())).toBe(0);
        expect(sum(bare({ hedge: 1.2 }))).toBeGreaterThan(5);
    });
    it('no mailbox stands on the front steps of its house, and each stands by a way out', () => {
        const bad: string[] = [];
        let n = 0;
        tiles.forEach((t, i) => {
            const site = siteOf(t);
            for (const g of gardens[i]!) for (const x of g.things) if (x.kind === 'mailbox') {
                const b = t.buildings.find((o) => o.id === g.id), f = b && buildingFacade(b, { ...site.door(b), style: houseLook(b).style });
                n++;
                if (f && onFrontSteps(b, f, site.door(b))?.(x.x, x.z, 0.3)) bad.push(`${t.id} ${g.id}: on the steps`);
                if (!g.strips.some((s) => distToLine([x.x, x.z], [s.a, s.b]) < s.w / 2 + 2.8)) bad.push(`${t.id} ${g.id}: by no way`);
            }
        });
        expect(n).toBeGreaterThan(1500);
        expect(bad).toEqual([]);
    });

    it('nothing made up stands in a drive or a path, nor on a pavement', () => {
        const bad: string[] = [];
        tiles.forEach((t, i) => {
            const sides = new StreetSides(t, DRIVE), strips = gardens[i]!.flatMap((g) => g.strips);
            for (const g of gardens[i]!) for (const x of g.things) {
                if (x.kind === 'car' || x.kind === 'tree') continue;
                if (strips.some((s) => distToLine([x.x, x.z], [s.a, s.b]) < s.w / 2)) bad.push(`${t.id} ${g.id} ${x.kind} in a way`);
                if (sides.into(x.x, x.z, 0)) bad.push(`${t.id} ${g.id} ${x.kind} on a pavement`);
            }
        });
        expect(bad).toEqual([]);
        expect(gardens.flat().filter((g) => g.things.some((x) => x.kind === 'mailbox')).length).toBeGreaterThan(1500);
    });
    it('nearly every door has a path, round what stands before it: through no house, and over no neighbour\'s lawn', () => {
        const bad: string[] = [];
        let doors = 0, without = 0;
        tiles.forEach((t, i) => {
            const site = siteOf(t), list = gardens[i]!;
            for (const g of list) {
                const d = g.doors?.[0];
                if (!d) continue;
                doors++;
                const on = g.strips.filter((s) => s.kind === 'path');
                if (!g.strips.some((s) => distToLine([d.x, d.z], [s.a, s.b]) < s.w / 2 + 0.3)) without++;
                // (the ones led round are those with a corner)
                if (on.length > 2) for (const s of on) for (let k = 0.1; k < 1; k += 0.1) {
                    const x = s.a[0] + (s.b[0] - s.a[0]) * k, z = s.a[1] + (s.b[1] - s.a[1]) * k;
                    if (site.inHouse(x, z)) bad.push(`${t.id} ${g.id} through a house`);
                    if (list.some((o) => o !== g && inRing(o.plot, x, z) && edgeDist(o.plot, x, z) > 2)) bad.push(`${t.id} ${g.id} over a neighbour's lawn`);
                }
            }
        });
        expect(bad).toEqual([]);
        // (a house right against the door leaves no room for one)
        expect(without / doors).toBeLessThan(0.012);
    });
    it('where the steps go down along the wall the path begins at their foot, with no hedge or fence before it', () => {
        const bad: string[] = [];
        let n = 0;
        tiles.forEach((t, i) => {
            const site = siteOf(t);
            for (const g of gardens[i]) {
                const b = t.buildings.find((o) => o.id === g.id)!, f = buildingFacade(b, { ...site.door(b), style: houseLook(b).style }), foot = f && stepsFoot(b, f, site.door(b));
                if (!foot) continue;
                n++;
                const [x, z] = foot.at, way = g.strips.find((s) => segDist(x, z, s.a, s.b) < 0.1);
                if (!way) bad.push(`${t.id} ${g.id}: no way from its steps`);
                if (way) for (const q of g.fences) if (segMeet(way.a, way.b, q.pts[0], q.pts[1])) bad.push(`${t.id} ${g.id}: a ${q.kind} across it`);
            }
        });
        expect(n).toBeGreaterThan(10);
        expect(bad).toEqual([]);
    });
    it('what stands in a garden stands on level ground, with no corner in a wall', () => {
        const bad: string[] = [];
        tiles.forEach((t, i) => {
            const site = siteOf(t), y = (p: readonly [number, number]) => sampleGrid(t.terrain[0]!, ...p);
            for (const g of gardens[i]!) for (const x of g.things) {
                if (x.kind === 'car') continue;
                const at = cornersOf(x);
                if (at.some((q) => site.inHouse(...q))) bad.push(`${t.id} ${g.id} ${x.kind} in a wall`);
                if (at.some((q) => Math.abs(y(q) - y(at[0]!)) > 0.31)) bad.push(`${t.id} ${g.id} ${x.kind} on a slope`);
            }
        });
        expect(bad).toEqual([]);
    });
    it('along a border there is one fence or hedge, not one from each side', () => {
        const bad: string[] = [];
        tiles.forEach((t, i) => {
            const all = gardens[i]!.flatMap((g) => g.fences.map((f) => ({ id: g.id, pts: f.pts })));
            for (const f of all) for (const o of all) if (f.id < o.id) {
                const [p, q] = f.pts, l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(l / 0.25);
                if (distToLine([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], o.pts) > l / 2 + 2) continue;
                let n = 0;
                for (let k = 0; k <= m; k++) if (distToLine([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m], o.pts) < 1.1) n++;
                if (n * 0.25 > 3) bad.push(`${t.id} ${f.id} ${o.id}`);
            }
        });
        expect(bad).toEqual([]);
    });
    it('a hand-made building has none', () => {
        const i = gardens.findIndex((g) => g.length > 3), id = gardens[i][0].id;
        expect(planGardens(tiles[i], (b) => b === id).some((g) => g.id === id)).toBe(false);
    });
    it('nothing of a neighbour garden stands in a hand-made building', () => {
        const bad: string[] = [];
        for (const t of tiles.filter((_, i) => i % 4 === 0)) for (const b of t.buildings.slice(0, 2)) for (const g of planGardens(t, (id) => id === b.id)) {
            const at = [...g.things.map((x): [number, number] => [x.x, x.z]), ...g.fences.flatMap((f) => f.pts)];
            if (inRing(g.plot, b.obb.cx, b.obb.cz) || at.some(([x, z]) => inRing(b.footprint, x, z))) bad.push(`${g.id} over ${b.id}`);
        }
        expect(bad).toEqual([]);
    }, 60_000);
    it('a flower bed goes by the day: bare, with bulbs, leaves, flowers and stalks, never many triangles', () => {
        const bed = (day: number) => thingModel('flowers', 0.3, 1, day).rest, tris = (day: number) => bed(day).idx.length / 3, high = (day: number) => Math.max(...bed(day).pos.filter((_, i) => i % 3 === 1));
        expect([20, 94, 95, 147, 148, 163, 277, 278, 325, 326].map(bedLook)).toEqual(['earth', 'earth', 'bulbs', 'bulbs', 'leaves', 'flowers', 'flowers', 'stalks', 'stalks', 'earth']);
        expect(tris(20)).toBeLessThan(100);
        for (const day of [130, 155, 196, 293]) { expect(tris(day), `${day}`).toBeLessThan(290); expect(high(day)).toBeGreaterThan(high(20) + 0.05); expect(high(day)).toBeLessThan(0.5); }
    });
    it('vegetables grow in the boxes of earth by the day, and none in winter', () => {
        const high = (kind: 'beds' | 'greenhouse', day: number) => Math.max(...thingModel(kind, 0.3, 1, day).rest.pos.filter((_, i) => i % 3 === 1)), tris = (kind: 'beds' | 'greenhouse', day: number) => thingModel(kind, 0.3, 1, day).rest.idx.length / 3;
        expect(high('beds', 20)).toBeCloseTo(0.35);   // (the boards)
        expect(high('beds', 196)).toBeGreaterThan(high('beds', 130));
        expect(high('beds', 130)).toBeGreaterThan(0.35);
        expect(tris('greenhouse', 20)).toBeLessThan(tris('greenhouse', 196));
        for (const kind of ['shed', 'playhouse', 'greenhouse', 'woodpile', 'beds', 'grill'] as const) for (const v of [0.1, 0.4, 0.7, 0.95]) expect(thingModel(kind, v).rest.idx.length / 3, kind).toBeLessThan(kind === 'greenhouse' ? 560 : 430);
    });
    it('a parasol is furled in the months nobody sits out in the gardens', () => {
        const wide = (day: number) => { const { pos } = thingModel('table', 0.6, 1, day).rest; return Math.max(...pos.filter((_, i) => i % 3 === 0 && pos[i + 1]! > 1.3)); };
        for (let month = 1; month <= 12; month++) {
            const sits = workNow(month, { rain: 0, snowfall: 0, snowCover: 0, airTemperature: 22, wind: 1 }).some(([w]) => w === 'sit');
            expect(wide(dayOfYear(`2026-${String(month).padStart(2, '0')}-01`)) > 1, `${month}`).toBe(sits);
            expect(wide(dayOfYear(`2026-${String(month).padStart(2, '0')}-28`)) > 1, `${month}`).toBe(sits);
        }
    });
    it('the models are small', () => {
        for (const kind of ['shed', 'playhouse', 'trampoline', 'swing', 'table', 'greenhouse', 'grill', 'sandbox', 'dryer', 'woodpile', 'flowers', 'beds', 'bins', 'mailbox'] as const) for (const v of [0.1, 0.5, 0.9]) {
            const parts = Object.values(thingModel(kind, v));
            expect(parts.every((g) => [...g.pos, ...g.uv].every(Number.isFinite))).toBe(true);
            expect(parts.reduce((n, g) => n + g.idx.length / 3, 0), kind).toBeLessThan(720);
        }
    });

    it('the things are without the faces nobody can see, and look the same from all round, near the ground and from above', () => {
        const box = Geo.prototype.box, hit = new Vector3(), n = new Vector3();
        /** What is seen first from `eye` along `way`: how far off, which way it faces, its colour. */
        const seen = (g: Geo, ray: Ray) => {
            let near = Infinity, what = '';
            for (let i = 0; i < g.idx.length; i += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromArray(g.pos, g.idx[i + k]! * 3)) as [Vector3, Vector3, Vector3];
                if (!ray.intersectTriangle(a, b, c, true, hit) || hit.y < 0) continue;   // (the ground is there)
                const d = hit.distanceTo(ray.origin);
                if (d < near - 1e-6) { near = d; new Triangle(a, b, c).getNormal(n); what = `${d.toFixed(4)} ${n.toArray().map((v) => v.toFixed(3))} ${g.col.slice(g.idx[i]! * 3, g.idx[i]! * 3 + 3)}`; }
            }
            return what;
        };
        let less = 0;
        // (a hair larger, so that the models kept aren't taken)
        for (const kind of ['shed', 'playhouse', 'swing', 'table', 'greenhouse', 'grill', 'sandbox', 'woodpile', 'flowers', 'beds', 'bins', 'mailbox', 'flagpole', 'mailboxes'] as const) for (const v of [0.1, 0.6, 0.9]) {
            const cut = thingModel(kind, v, 1.0001).rest, spy = vi.spyOn(Geo.prototype, 'box').mockImplementation(function (this: Geo, min, max, c, uv) { box.call(this, min, max, c, uv); }), whole = thingModel(kind, v, 1.0001).rest;
            spy.mockRestore();
            less += whole.idx.length - cut.idx.length;
            for (let turn = 0.13; turn < 6.28; turn += 0.79) for (const [far, up] of [[4, 0.2], [5, 1.7], [3, 5], [0.7, 30]] as const) for (let i = 0; i < 40; i++) {
                const eye = new Vector3(Math.sin(turn) * far, up, Math.cos(turn) * far), at = new Vector3(((i * 0.618) % 1) * 2.8 - 1.4, ((i * 0.414) % 1) * 1.6, ((i * 0.732) % 1) * 2.2 - 1.1);
                const ray = new Ray(eye, at.sub(eye).normalize());
                expect(seen(cut, ray), `${kind} ${v}`).toBe(seen(whole, ray));
            }
        }
        expect(less).toBeGreaterThan(1000);
    }, 60_000);

    it('a thuja stands in the ground, broad there, and a tall one is slimmer for its height', () => {
        const wide = (kind: 'thuja', s: number, up: number) => { const { leaves: g } = thingModel(kind, 0.3, s), at = (i: number) => new Vector3().fromArray(g.pos, i * 3), cut: number[] = [];
            for (let i = 0; i < g.idx.length; i++) { const a = at(g.idx[i]!), b = at(g.idx[i % 3 === 2 ? i - 2 : i + 1]!); if ((a.y - up) * (b.y - up) < 0) cut.push(a.lerp(b, (up - a.y) / (b.y - a.y)).x); }
            return Math.max(...cut) - Math.min(...cut); };
        for (const kind of ['thuja'] as const) for (const s of [1, 3, 10]) expect(wide(kind, s, 0), `${kind} ${s}`).toBeGreaterThan(0.55 * wide(kind, s, 0.35 * s));
        expect(wide('thuja', 3, 1)).toBeCloseTo(3 * wide('thuja', 1, 1 / 3), 4);
        expect(wide('thuja', 10, 3.5)).toBeLessThan(2.2);
    });

    it('nothing joins one thing to the next', () => {
        for (const kind of new Set(gardens.flat().flatMap((g) => g.things.map((x) => x.kind)))) if (kind !== 'tree' && kind !== 'car' && kind !== 'bush') {
            for (const g of Object.values(thingModel(kind, 0.5))) {
                expect(g.idx.length % 3, kind).toBe(0);   // or the next thing's triangles are out of step
                expect(g.idx.every((i) => i < g.count), kind).toBe(true);
            }
        }
    });
});
