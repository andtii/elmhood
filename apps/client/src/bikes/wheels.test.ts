// Both wheels of every bicycle on the ground: in the stands, at the kit's hoops, and under the
// townsfolk as they ride, against the streets' own meshes and the physics the game loads.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import { Color } from 'three';
import { LocalFrame, MeshBuilder, bicycle, type GenTile } from '@elmhood/town-kit';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { buildWalkNet, readTown } from '../../../../tools/scripts/walknet.ts';
import { buildRideNet } from '../../../../tools/scripts/ridenet.ts';
import { sim } from '../physics/loop.ts';
import { dayOf } from '../townsfolk/clock.ts';
import { prepNet, Router } from '@elmhood/walk';
import { peopleMaker, walksMaker } from '../townsfolk/plan.ts';
import { mountAt, ridePath } from '@elmhood/walk';
import { pathAt, type Spot } from '@elmhood/walk';
import type { StreetData } from '../world/ground/streetPaint.ts';
import { registerTerrain, sampleGrid } from '../world/terrain.ts';
import { trianglesAt } from '../world/ground/trianglesAt.ts';
import { workTile, type TileWork } from '../world/tileWork.ts';
import { FRONT, REAR, stance, wheels } from './pose.ts';
import { underOnPath as under } from './wheelGround.ts';

const ROOT = resolve(process.cwd(), '../..');
// pavements, slopes, the underpass and the footbridge
const IDS = ['+0_+0', '+0_-1', '-1_+0', '+1_+1', '+2_+3'];
type Made = { t: GenTile; w: TileWork; /** the street's triangles by place */ near: ReturnType<typeof trianglesAt> };
const made = new Map<string, Made>();
const town = readTown(ROOT, '', false);

beforeAll(async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    for (const id of IDS) {
        const dir = `${ROOT}/town/tiles/${id}`, s = `${dir}/streets.gen.json`;
        const t = JSON.parse(readFileSync(`${dir}/tile.gen.json`, 'utf8')) as GenTile;
        const streets = existsSync(s) ? JSON.parse(readFileSync(s, 'utf8')) as StreetData : undefined;
        const w = workTile({ tile: t, streets, hand: t.buildings.map((b) => b.id), shops: [], gardens: false });
        made.set(id, { t, w, near: trianglesAt(w.surface!.attributes.position!.array, w.surface!.index!) });
        registerTerrain(t);
        for (const c of w.colliders) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
    }
    world.step();
    sim.world = world;
}, 120_000);
afterAll(() => { sim.world = null; });

/** The terrain or the street lying on it at (x, z), by looking at every triangle there. */
function ground({ t, w, near }: Made, x: number, z: number): number {
    // (not the terrain where an underpass is cut out of it)
    const gone = w.cuts.some(({ a, b, hw }) => {
        const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < hw;
    });
    if (gone) return under(x, sampleGrid(t.terrain[0], x, z), z) ?? -Infinity;
    const h = sampleGrid(t.terrain[0], x, z), v = w.surface!.attributes.position.array, ix = w.surface!.index!;
    let best = h;
    for (const k of near(x, z)) {
        const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
        const ax = v[a], az = v[a + 2], bx = v[b], bz = v[b + 2], cx = v[c], cz = v[c + 2];
        if (Math.max(ax, bx, cx) < x || Math.min(ax, bx, cx) > x || Math.max(az, bz, cz) < z || Math.min(az, bz, cz) > z) continue;
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(d) < 1e-7) continue;
        const p = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, q = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
        if (p < 0 || q < 0 || p + q > 1) continue;
        const y = p * v[a + 1] + q * v[b + 1] + (1 - p - q) * v[c + 1];
        if (y > best && y < h + 0.5) best = y;
    }
    return best;
}

describe('wheels on the ground', () => {
    it('a bicycle tips to fit a slope, and stands level on the flat', () => {
        const s = { y: 0, pitch: 0 };
        expect(stance(() => 140, 10, 140, 20, 1, s)).toEqual({ y: 140, pitch: 0 });
        // up towards north (-z), the way it faces: the front is up
        stance((_, __, z) => 140 - z * 0.1, 0, 140, 0, 0, s);
        expect(s.pitch).toBeCloseTo(Math.atan(0.1));
        expect(s.y).toBeCloseTo(140);
        // turned round, it is down
        expect(stance((_, __, z) => 140 - z * 0.1, 0, 140, 0, Math.PI, s).pitch).toBeCloseTo(-Math.atan(0.1));
        // nothing found: as high as it was
        expect(stance(() => null, 0, 12, 0, 0, s)).toEqual({ y: 12, pitch: 0 });
    });

    it('in every stand', () => {
        const bad: string[] = [];
        let n = 0;
        for (const [id, m] of made) for (const s of m.w.stands) {
            const off = s.y - ground(m, s.x, s.z);
            if (Math.abs(off) > 0.02) bad.push(`${id} the stand at ${s.x}, ${s.z}: ${off.toFixed(2)} m`);
            for (const b of s.slots) wheels(b).forEach((y, i) => {
                const d = i ? REAR : FRONT, gap = y - ground(m, b.x + Math.sin(b.a) * d, b.z + Math.cos(b.a) * d);
                n++;
                if (Math.abs(gap) > 0.02) bad.push(`${id} a wheel in the stand at ${s.x}, ${s.z}: ${gap.toFixed(2)} m`);
            });
        }
        expect(n).toBeGreaterThan(150);
        expect(bad).toEqual([]);
    });

    // Places where what is drawn lies over the ground one rides on, known before anybody's ride was sampled there (x, z
    // and how far round): for the streets to put right. This list only gets shorter.
    const SUNK = [[67, 129.5, 5], [71.4, 111.5, 1.5], [135.3, -168.6, 1.5], [-100.3, -244.4, 1.5]];
    it('under the townsfolk, all along their way', () => {
        const walk = prepNet(buildWalkNet(town.roads, town.tiles, town.places)), ride = prepNet(buildRideNet(town.roads, town.tiles)), router = new Router(ride);
        const person = peopleMaker(walk, 6000), walksOf = walksMaker(walk, dayOf(Date.UTC(2026, 5, 9, 12)));
        const bad: string[] = [], deep: string[] = [], o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN }, st = { y: 0, pitch: 0 };
        let n = 0, rides = 0;
        for (let i = 0; i < 6000 && rides < 40; i++) {
            const p = person(i);
            if (!p?.bikes) continue;
            for (const w of walksOf(p)) {
                const on = w.bike && mountAt(walk, ride, w.from), off = w.bike && mountAt(walk, ride, w.to);
                const route = on && off && router.route(on.a, off.b), path = on && off && route && ridePath(walk, ride, router, on, off, route);
                if (!path) continue;
                rides++;
                for (let s = 1; s < path.len - 1; s += 7) {
                    pathAt(path, s, o);
                    const q = tileOfWorld(o.x, o.z), m = made.get(tileId(q.tx, q.ty));
                    // (on bridges and ramps the streets' surface isn't what is ridden on)
                    if (!m || !Number.isNaN(o.y)) continue;
                    const about = sampleGrid(m.t.terrain[0], o.x, o.z) + o.lift;
                    stance(under, o.x, about, o.z, o.yaw, st);
                    wheels(st).forEach((y, k) => {
                        const d = k ? REAR : FRONT, x = o.x + Math.sin(o.yaw) * d, z = o.z + Math.cos(o.yaw) * d, qt = tileOfWorld(x, z);
                        if (tileId(qt.tx, qt.ty) !== m.t.id) return;
                        n++;
                        const g = ground(m, x, z);
                        if (y < g - 0.03 || (y > g + 0.03 && Math.abs(y - (under(x, about, z) ?? y)) > 0.03)) bad.push(`${m.t.id} ${x.toFixed(1)}, ${z.toFixed(1)}: ${(y - g).toFixed(2)} m`);
                        if (y < g - 0.1 && !SUNK.some(([sx, sz, r]) => Math.hypot(x - sx!, z - sz!) < r!)) deep.push(bad[bad.length - 1]!);
                    });
                }
            }
        }
        expect(n).toBeGreaterThan(1000);
        // a wheel right at the edge of a kerb is on either side of it; and a path isn't solid, so where measured ground
        // is uneven under one a wheel goes by the ground, some centimetres into the path's asphalt
        expect(bad.length, bad.join("\n")).toBeLessThan(n * 0.015);
        expect(deep).toEqual([]);
    }, 120_000);

    it("at the kit's hoops", () => {
        const m = new MeshBuilder(), y = (x: number) => 140 + x * 0.08;
        bicycle({ m, solid: new MeshBuilder(), y, month: 6 }, new LocalFrame(0, 0, 0, 140), 0, 0, new Color('#444'), 0);
        let front = Infinity, rear = Infinity;
        for (let i = 0; i < m.pos.length; i += 3) { const gap = m.pos[i + 1] - y(m.pos[i]); if (m.pos[i] > 0) front = Math.min(front, gap); else rear = Math.min(rear, gap); }
        for (const gap of [front, rear]) expect(Math.abs(gap)).toBeLessThan(0.035);
    });
});
