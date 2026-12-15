import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { benchPropId, withBenches, type TileBench } from './tileBenches.ts';
import { keepsOf, spawnsFor } from '../../physics/props/spawn.ts';

const TOWN = resolve(process.cwd(), '../../town');   // tests run in apps/client
const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
/** Every tile with benches of its own, and them. */
const own = await Promise.all(readdirSync(`${TOWN}/tiles`).filter((id) => existsSync(`${TOWN}/tiles/${id}/benches.ts`))
    .map(async (id) => ({ id, benches: (await import(`${TOWN}/tiles/${id}/benches.ts`)).benches as TileBench[] })));
/** Every place's door, in every town. */
const doors = [json(`${TOWN}/places.gen.json`), ...readdirSync(`${TOWN}/areas`).filter((k) => existsSync(`${TOWN}/areas/${k}/places.gen.json`)).map((k) => json(`${TOWN}/areas/${k}/places.gen.json`))]
    .flatMap((f: { places: { door?: { x: number; z: number } }[] }) => f.places.flatMap((q) => (q.door ? [q.door] : [])));
/** Clear by this (m) of a shop's door and a loose prop; of a stand's middle by this and a bicycle standing out of it, of a parked car's by this and half a car. */
const CLEAR = 1.5, BIKE = 1, CAR = 2.5;

describe("a tile's own benches", () => {
    it('join its props as benches, with ids of their own, once', () => {
        const t = { id: '+45_-69', props: [{ id: 'n1', kind: 'lamp', p: [1, 2] }] } as unknown as GenTile;
        expect(withBenches(t, undefined)).toBe(t);
        expect(withBenches(t, [])).toBe(t);
        const b = withBenches(t, [{ id: 'coop', p: [11218.8, 17066.6], a: -1.53 }]);
        expect(b.props).toEqual([t.props[0], { id: benchPropId('+45_-69', 'coop'), kind: 'bench', p: [11218.8, 17066.6], a: -1.53 }]);
        expect(t.props).toHaveLength(1);                                  // the tile's own data is left as it was
        expect(withBenches(b, [{ id: 'coop', p: [0, 0], a: 0 }]).props).toHaveLength(2);
    });
});

describe("the towns' own benches", () => {
    it('are there to check', () => { expect(own.reduce((n, o) => n + o.benches.length, 0)).toBeGreaterThanOrEqual(5); });
    for (const { id, benches } of own) it(`in ${id}: clear of bicycle stands, parking bays, shops' doors and loose props`, () => {
        const t = json(`${TOWN}/tiles/${id}/tile.gen.json`) as GenTile, streets = json(`${TOWN}/tiles/${id}/streets.gen.json`);
        const stands = [...t.props.filter((p) => p.kind === 'bicycle_parking').map((p) => p.p), ...streets.things.filter((q: { k: string }) => q.k === 'rack' || q.k === 'hoop').map((q: { p: [number, number] }) => q.p)];
        const bays = streets.bays.flatMap((g: { at: [number, number, number][] }) => g.at);
        const withOwn = withBenches(t, benches), loose = spawnsFor(withOwn, keepsOf(withOwn, streets.things));
        for (const b of benches) {
            const [x, z] = b.p, d = (p: readonly number[]) => Math.hypot(p[0]! - x, p[1]! - z);
            for (const p of stands) expect(d(p), `${b.id}: a bicycle stand`).toBeGreaterThanOrEqual(CLEAR + BIKE);
            for (const p of bays) expect(d(p), `${b.id}: a parking bay`).toBeGreaterThanOrEqual(CLEAR + CAR);
            for (const q of doors) expect(d([q.x, q.z]), `${b.id}: a door`).toBeGreaterThanOrEqual(CLEAR);
            for (const s of loose) expect(d([s.x, s.z]), `${b.id}: a loose ${s.kind}`).toBeGreaterThanOrEqual(CLEAR);
        }
    });
});
