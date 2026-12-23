// A garage in the cellar and the drive down to it (looks.ts), at a real house with made-up numbers: the hole, the floor and `heightAt` agree, and whoever goes down comes up.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { readFileSync } from 'node:fs';
import { cellarGate, type GenTile, type HouseLooks, type OpeningsSaid } from '@elmhood/town-kit';
import { floorAt, inSunk, onSunk, type Sunk } from '../../../../../packages/protocol/src/sunk.ts';
import { cycleTick } from '../../bikes/cycle.ts';
import { stance } from '../../bikes/pose.ts';
import type { Ride } from '../../bikes/ride.ts';
import { underOnPath } from '../../bikes/wheelGround.ts';
import { sim } from '../../physics/loop.ts';
import { PlayerBody } from '../../physics/playerBody.ts';
import { looks as town } from '../../../../../town/tiles/+1_-1/looks.ts';
import { asLoaded } from '../asLoaded.ts';
import { registerTerrain, sampleGrid, unregisterTerrain } from '../terrain.ts';
import { workTile, type TileWork } from '../tileWork.ts';
import { APRON, DUG, STEEP, cellarDrive, digOut } from './cellarDrive.ts';

const ID = 'w1408923439', gen = JSON.parse(readFileSync('../../town/tiles/+1_-1/tile.gen.json', 'utf8')) as GenTile, DT = 1 / 60;
type Look = HouseLooks[string];
const loaded = (look: Partial<Look>) => asLoaded(structuredClone(gen), '', { looks: { ...town, [ID]: { ...HOUSE, ...look } as Look }, hand: () => false, taken: new Set(), middle: () => 500, village: false } as never);
const make = (look: Partial<Look>) => { const t = loaded(look); return { t, work: workTile({ tile: t, hand: [], shops: [], gardens: true }) }; };
/** (its own line in the tile may change) */
const HOUSE = { front: 79, wall: '#cdb48a', walls: 'brick', type: 'low', garden: { street: [{ path: 'slabs', m: 1.5 }, { fence: 0.7, colour: '#5a4632', m: 9 }, { drive: 'asphalt', m: 5 }] } };
const FRONT: OpeningsSaid = { front: [{ at: -2.2, w: 2.4, h: 2, y: -1.4, kind: 'garage', colour: '#6b4a2f' }, { at: 2, w: 1.2, h: 1.1 }] };
const SIDE: OpeningsSaid = { left: [{ at: -6, w: 2.4, h: 2, y: -1.4, kind: 'garage', colour: '#6b4a2f' }] };
const only = (w: TileWork): Sunk => { expect(w.sunk).toHaveLength(1); return w.sunk![0]!; };

beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; });

describe('a drive down to a garage in the cellar', () => {
    const { t, work } = make({ openings: FRONT }), d = only(work), { L } = inSunk(d, ...d.b), lawn = t.terrain[0]!, deep = sampleGrid(lawn, ...d.a) - d.foot;
    it('goes as deep as was seen, or as the way out leaves room for, and no steeper than one rides', () => {
        expect(deep).toBeGreaterThan(DUG);
        expect(deep).toBeLessThan(1.9);
        for (const top of d.top) expect((top - d.foot) / (L - d.level)).toBeLessThan(STEEP + 0.03);
        for (const [k, top] of d.top.entries()) expect(top).toBeCloseTo(sampleGrid(lawn, ...onSunk(d, L, (k - 0.5) * d.w)), 5);
        // a deeper door has the same slope: there is no more room
        const deeper = only(make({ openings: { front: [{ ...FRONT.front![0]!, y: -2.4 }] } }).work);
        expect((Math.min(...deeper.top) - deeper.foot) / (inSunk(deeper, ...deeper.b).L - deeper.level)).toBeLessThan(STEEP + 1e-6);
    });
    it('has a shorter level before the door where the street is so near that it would not be dug else', () => {
        // a wall along x, the lawn rising 0.12 a metre from it, the street so many metres out
        const to = (street: number) => cellarDrive({ wall: { at: (a, y, o) => [a, y, o], n: [0, 0, 1] }, long: 7, a: 3, w: 2.4, foot: -1.2 }, [0, 1], 'asphalt', 4, [], (_, z) => z < street, (_, z) => 0.12 * z);
        const near = to(3.7)!, far = to(8)!;
        expect(near.level).toBe(APRON / 2);
        expect(0.12 * 0.3 - near.foot).toBeGreaterThan(DUG);
        expect(far.level).toBe(APRON);
        expect(to(2.6)).toBeUndefined();
    });
    it('is left as it is where nobody said so, or nothing leads to it', () => {
        expect(make({}).work.sunk).toBeUndefined();
        // (a little under the ground is only the ground's unevenness: lifted, as before)
        const little = make({ openings: { front: [{ ...FRONT.front![0]!, y: -0.4 }] } });
        expect(little.work.sunk).toBeUndefined();
        expect(cellarGate(little.t.buildings.find((b) => b.id === ID)!, little.t.terrain[0]!)).toBeUndefined();
        expect(make({ openings: FRONT, garden: { street: [{ fence: 0.7, colour: '#5a4632', m: 12 }] } }).work.sunk).toBeUndefined();
    });
    it('is cut out of the ground as it is drawn, exactly', () => {
        const g = work.terrain, p = g.attributes.position!.array as Float32Array, idx = g.index!, area = { ground: 0, over: 0 };
        for (let k = 0; k < idx.length; k += 3) {
            const [a, b, c] = [idx[k]!, idx[k + 1]!, idx[k + 2]!].map((v) => [p[v * 3]!, p[v * 3 + 2]!] as const);
            area.ground += ((b![0] - a![0]) * (c![1] - a![1]) - (b![1] - a![1]) * (c![0] - a![0])) / 2;
            const { s, t: u } = inSunk(d, (a![0] + b![0] + c![0]) / 3, (a![1] + b![1] + c![1]) / 3);
            if (s > 0.02 && s < L - 0.02 && Math.abs(u) < d.w / 2 - 0.02) area.over++;
        }
        expect(area.over).toBe(0);
        expect(250 * 250 - Math.abs(area.ground)).toBeCloseTo(L * d.w, 1);
        // nothing more for the shader that leaves pixels out (the tile has a tunnel), so no more draw calls
        const as = make({}).work;
        expect(work.cuts).toEqual(as.cuts);
        expect(idx.length - work.clear).toBe(as.terrain.index!.length - as.clear);
    });
    it('over the edge between two tiles each cuts its own part', () => {
        const flat = (x0: number) => ({ step: 5, n: 51, origin: [x0, 0] as const, heights: new Float32Array(51 * 51) }), way: Sunk = { a: [246, 101], b: [255, 104], w: 3, foot: -1.5, level: 0.8, top: [0, 0] };
        const left = [0, 250].map((x0) => {
            const g = flat(x0), pos = new Float32Array(51 * 51 * 3), idx: number[] = [];
            for (let j = 0; j < 51; j++) for (let i = 0; i < 51; i++) pos.set([x0 + i * 5, 0, j * 5], (j * 51 + i) * 3);
            for (let j = 0; j < 50; j++) for (let i = 0; i < 50; i++) { const a = j * 51 + i; idx.push(a, a + 52, a + 1, a, a + 51, a + 52); }
            const out = digOut(g, [{ of: pos, each: 3 }], idx, [way]), p = out.of[0]!;
            let area = 0;
            for (let k = 0; k < out.idx.length; k += 3) { const [a, b, c] = out.idx.slice(k, k + 3).map((v) => [p[v * 3]!, p[v * 3 + 2]!]); area += Math.abs((b![0]! - a![0]!) * (c![1]! - a![1]!) - (b![1]! - a![1]!) * (c![0]! - a![0]!)) / 2; }
            return 62500 - area;
        });
        expect(Math.min(...left)).toBeGreaterThan(3);
        expect(left[0]! + left[1]!).toBeCloseTo(3 * Math.hypot(9, 3), 1);
    });

    /** The tile's ground and houses as they are solid, and as high as heightAt says. */
    const solid = (w: TileWork, tile: GenTile) => {
        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        for (const c of w.colliders) if (c.indices.length) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
        world.step();
        sim.world = world;
        registerTerrain({ ...tile, terrain: [{ ...tile.terrain[0]!, sunk: w.sunk }] } as GenTile);
        return world;
    };
    for (const [name, openings] of [['in the front', FRONT], ['in a side wall', SIDE]] as const) describe(name, () => {
        const made = make({ openings }), way = only(made.work), len = inSunk(way, ...way.b).L, from = [-0.4, 0, 0.4].map((k) => k * (way.w - 0.7));
        it('what is solid, what is drawn and heightAt agree', () => {
            const world = solid(made.work, made.t), off: string[] = [];
            for (let s = 0.3; s < len; s += 0.4) for (const u of from) {
                const [x, z] = onSunk(way, s, u), y = floorAt(way, s, u, len), hit = world.castRay(new RAPIER.Ray({ x, y: y + 1.2, z }, { x: 0, y: -1, z: 0 }), 5, true), g = sampleGrid({ ...made.t.terrain[0]!, sunk: made.work.sunk }, x, z);
                if (!hit || Math.abs(y + 1.2 - hit.timeOfImpact - g) > 0.06) off.push(`${s.toFixed(1)} ${u.toFixed(1)}: ${hit && (y + 1.2 - hit.timeOfImpact - g).toFixed(2)}`);
            }
            expect(off).toEqual([]);
            unregisterTerrain(made.t.id);
        });
        it('one walks out of it, from each corner by the door, and down again', () => {
            const world = solid(made.work, made.t);
            for (const u of from) {
                const b = new PlayerBody(RAPIER, world), [x, z] = onSunk(way, 0.5, u), [tx, tz] = onSunk(way, len + 0.6, 0);
                const to = (gx: number, gz: number, s: number) => { for (let i = 0; i < s * 60; i++) { const dx = gx - b.curr.x, dz = gz - b.curr.z, l = Math.hypot(dx, dz); world.step(); b.step(DT, l > 0.2 ? { x: (dx / l) * 2.2, z: (dz / l) * 2.2, jump: false } : { x: 0, z: 0, jump: false }); } };
                b.place(x, floorAt(way, 0.5, u, len) + 0.1, z);
                to(tx, tz, 9);
                expect(Math.hypot(b.curr.x - tx, b.curr.z - tz)).toBeLessThan(0.5);
                expect(b.curr.y).toBeGreaterThan(Math.min(...way.top) - 0.15);
                to(x, z, 9);
                expect(Math.hypot(b.curr.x - x, b.curr.z - z)).toBeLessThan(0.5);
                expect(b.curr.y).toBeCloseTo(way.foot, 0);
            }
            unregisterTerrain(made.t.id);
        });
        it('one rides out of it on a bicycle', () => {
            const world = solid(made.work, made.t), b = new PlayerBody(RAPIER, world), [x, z] = onSunk(way, 1.2, 0), yaw = Math.atan2(-(way.b[0] - way.a[0]), -(way.b[1] - way.a[1]));
            const r: Ride = { v: 0, yaw, rate: 0, stuck: 0 }, fit = { y: 0, pitch: 0 };
            b.place(x, floorAt(way, 1.2, 0, len) + 0.05, z);
            b.cycling(true);
            let up = false;
            for (let i = 0; i < 6 * 60 && !up; i++) { world.step(); stance(underOnPath, b.curr.x, b.curr.y, b.curr.z, r.yaw, fit); cycleTick(r, b, { ahead: 1, aim: yaw, fast: false, brake: false }, fit.pitch, DT); up = inSunk(way, b.curr.x, b.curr.z).s > len; }
            expect(up).toBe(true);
            unregisterTerrain(made.t.id);
        });
        it('from the lawn one steps down into it, and is not stuck on its wall', () => {
            const world = solid(made.work, made.t);
            const free = made.t.buildings.length > 0 && [-1, 1].filter((k) => { const [x, z] = onSunk(way, 2, k * (way.w / 2 + 1)); const y = sampleGrid(made.t.terrain[0]!, x, z); return !world.castRay(new RAPIER.Ray({ x, y: y + 6, z }, { x: 0, y: -1, z: 0 }), 5.5, true); });
            expect(free && free.length).toBeGreaterThan(0);
            for (const k of free || []) {
                const b = new PlayerBody(RAPIER, world), [x, z] = onSunk(way, 2, k * (way.w / 2 + 1)), [tx, tz] = onSunk(way, 2, 0);
                b.place(x, sampleGrid(made.t.terrain[0]!, x, z) + 0.1, z);
                for (let i = 0; i < 180; i++) { const dx = tx - b.curr.x, dz = tz - b.curr.z, l = Math.hypot(dx, dz); world.step(); b.step(DT, l > 0.2 ? { x: (dx / l) * 2.5, z: (dz / l) * 2.5, jump: false } : { x: 0, z: 0, jump: false }); }
                expect(Math.abs(inSunk(way, b.curr.x, b.curr.z).t)).toBeLessThan(0.4);
                expect(b.curr.y).toBeCloseTo(floorAt(way, inSunk(way, b.curr.x, b.curr.z).s, 0, len), 0);
            }
            unregisterTerrain(made.t.id);
        });
    });
});
