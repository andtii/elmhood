// The yards of the flats nobody has made by hand: what is put out stands clear, the doors have a way, and it costs little.
import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { FacadeStyle, MeshBuilder, addBuilding, buildingFacade, facadeStyle, patios, stairDoors, type XZ, balconyThings } from '@elmhood/town-kit';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { StreetSides } from '../../../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from './ground/carriageway.ts';
import { distToLine } from './nature/clearings.ts';
import { planGardens } from './gardens/plan.ts';
import { drawFlatYards, flatYards, withYards, withoutYards } from './flatYard.ts';
import { siteOf } from './site.ts';
import { byHand, standingIn } from './standing.ts';

const ROOT = resolve(process.cwd(), '../..'), HALF: Record<string, XZ> = { bench: [0.92, 0.3], waste_basket: [0.24, 0.24], rack: [1.7, 0.4], carpets: [1.35, 0.35], refuse: [2.2, 1.4], swing: [1.6, 0.85], sandbox: [1.3, 1.3], dryer: [1.2, 1.2] };
const tiles = readdirSync(`${ROOT}/town/tiles`).flatMap((id) => {
    const l = loadedTile(ROOT, id), hand = (b: string) => !!l?.hand.has(b);
    if (!l || !l.t.buildings.some((b) => !hand(b.id) && facadeStyle(b) === FacadeStyle.Apartments)) return [];
    const site = siteOf(l.t, [...(l.streets ? standingIn(l.streets) : []), ...byHand(id)]);
    return [{ id, t: l.t, hand, site, y: flatYards(l.t, hand, site, planGardens(l.t, hand, site)) }];
});

describe('the yards of the flats', () => {
    it('stand clear of houses, streets and their pavements, car parks, the paths and each other', () => {
        const bad: string[] = [];
        let n = 0;
        for (const { id, t, site, y } of tiles) {
            const sides = new StreetSides(t, DRIVE), all = [
                ...y.props.map((p) => ({ kind: p.kind, x: p.p[0], z: p.p[1], angle: -p.a! })), ...y.racks.map((r) => ({ kind: 'rack', x: r.p[0], z: r.p[1], angle: -r.a })), ...y.things,
                ...y.gardens.flatMap((g) => g.things.filter((q) => HALF[q.kind]).map((q) => ({ ...q, angle: -q.yaw }))),
            ].map((q) => { const [hl, hw] = HALF[q.kind]!, c = Math.cos(q.angle), s = Math.sin(q.angle); return { ...q, at: ([[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]): XZ => [q.x + c * u * hl - s * v * hw, q.z + s * u * hl + c * v * hw]) }; });
            n += all.length;
            for (const p of y.gardens.flatMap((g) => [...g.fences.flatMap((f) => f.pts), ...g.things.map((q): XZ => [q.x, q.z])])) if (p[0] < t.bounds.minX || p[0] > t.bounds.maxX || p[1] < t.bounds.minZ || p[1] > t.bounds.maxZ || site.onArea(...p) || site.inHouse(...p)) bad.push(`${id} ${p}: something that grows, not on the lawn`);
            const strips = y.gardens.flatMap((g) => g.strips), near = sides.near([t.bounds.minX, t.bounds.minZ, t.bounds.maxX, t.bounds.maxZ]);
            for (const q of all) {
                const say = (what: string) => bad.push(`${id} ${q.kind} at ${q.x.toFixed(1)},${q.z.toFixed(1)}: ${what}`);
                for (const p of q.at) if (site.inHouse(...p)) say('in a house'); else if (site.onRoad(...p, 0)) say('in a street'); else if (near.into(...p, 0)) say('on a pavement'); else if (site.onArea(...p, /^(parking|water|pitch)$/)) say('on a car park'); else if (strips.some((s) => distToLine(p, [s.a, s.b]) < s.w / 2)) say('on a path');
                if (q.at.some(([x, z]) => x < t.bounds.minX || x > t.bounds.maxX || z < t.bounds.minZ || z > t.bounds.maxZ)) say('past the tile');
                for (const o of all) if (o !== q && Math.hypot(o.x - q.x, o.z - q.z) < Math.max(HALF[o.kind]![1], HALF[q.kind]![1]) + 0.3) say(`in the ${o.kind}`);
            }
        }
        expect([...new Set(bad)]).toEqual([]);
        expect(n).toBeGreaterThan(300);
    });
    it('leave the way to every door open, and nearly every one leads somewhere', () => {
        const shut: string[] = [];
        let doors = 0, led = 0;
        for (const { id, t, hand, site, y } of tiles) for (const b of t.buildings) {
            if (hand(b.id) || facadeStyle(b) !== FacadeStyle.Apartments) continue;
            const how = site.door(b), f = buildingFacade(b, how);
            for (const d of f ? stairDoors(b, f, how) : []) {
                const at = (o: number): XZ => [d.x + d.nx * o, d.z + d.nz * o];
                doors++;
                if (site.onPaving(...at(1)) || y.gardens.some((g) => g.strips.some((s) => distToLine(at(1), [s.a, s.b]) < s.w / 2))) led++;
                if (y.gardens.some((g) => g.fences.some((q) => distToLine(at(1.05), q.pts) < 0.9))) shut.push(`${id} ${b.id}`);
            }
        }
        expect(shut).toEqual([]);
        expect(led / doors).toBeGreaterThan(0.85);
    });
    it('have patios one gets out on, and walls that cost little', () => {
        const bad: string[] = [];
        let n = 0;
        for (const { id, t, hand, site, y } of tiles) for (const b of t.buildings) {
            if (hand(b.id) || facadeStyle(b) !== FacadeStyle.Apartments) continue;
            const how = site.door(b), f = buildingFacade(b, how), m = new MeshBuilder();
            for (const q of f ? patios(b, f, how) : []) {
                n++;
                const at = (o: number): XZ => [q.x + q.nx * o, q.z + q.nz * o];
                if (site.inHouse(...at(1)) || site.onRoad(...at(1), 0, false)) bad.push(`${id} ${b.id}: a patio in a house or a street`);
                if (y.gardens.some((g) => g.fences.some((h) => distToLine(at(1), h.pts) < 1.2))) bad.push(`${id} ${b.id}: a hedge across its patio`);
            }
            addBuilding(m, b, { ...how, details: { solid: new MeshBuilder(), site: how } });
            balconyThings(m, b, how, { boxes: 'flowers', out: true });   // (in summer, when they have most on them)
            if (m.triangles > 4500) bad.push(`${id} ${b.id}: ${m.triangles} triangles`);
        }
        expect(bad).toEqual([]);
        expect(n).toBeGreaterThan(200);
    });
    it('are the same on every page, and cost little', () => {
        for (const { t, hand, site, y } of tiles.slice(0, 6)) expect(flatYards(t, hand, site, planGardens(t, hand, site))).toEqual(y);
        for (const { y } of tiles) {
            const m = new MeshBuilder(), solid = new MeshBuilder();
            drawFlatYards(y.things, m, solid, () => 0);
            expect(m.triangles).toBeLessThan(2000);
            expect(solid.triangles > 0).toBe(y.things.length > 0);
        }
    });
    it('put their benches among the tile\'s own once, however often it is made', () => {
        const { t, y } = tiles.find((q) => q.y.props.length)!, once = withYards(t.props, y.props);
        expect(withYards(once, y.props)).toEqual(once);
        expect(withoutYards(once)).toEqual(t.props);
    });
});
