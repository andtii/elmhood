// The rule, and every tunnel of the map against the physics the game loads for its tile.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { sim } from '../physics/loop.ts';
import { footTunnels } from '../world/ground/footTunnels.ts';
import { groundColliders, roofOver } from '../world/ground/groundRay.ts';
import type { StreetData } from '../world/ground/streetPaint.ts';
import { registerTerrain, unregisterTerrain } from '../world/terrain.ts';
import { workTile } from '../world/tileWork.ts';
import { byTunnel, InTunnel, ROOF } from './inTunnel.ts';

describe('in a tunnel', () => {
    /** Along x from `from` to `to`, a roof over 0..10: where it turns. */
    const walk = (t: InTunnel, from: number, to: number) => {
        const turns: [number, boolean][] = [];
        for (let x = from, was = t.step(x >= 0 && x <= 10, x, 0, 0, 5); Math.abs(x - to) > 0.05; x += Math.sign(to - from) * 0.1) {
            const on = t.step(x >= 0 && x <= 10, x, 0, 0, 5);
            if (on !== was) turns.push([Math.round(x), on]);
            was = on;
        }
        return turns;
    };
    it('at once under its roof, and out when the camera behind is', () => {
        const t = new InTunnel();
        expect(walk(t, -8, 20)).toEqual([[0, true], [15, false]]);
        expect(walk(t, 20, 4)).toEqual([[10, true]]);
        expect(walk(t, 4, 20)).toEqual([[15, false]]);      // turned round, out by the same mouth
    });
    it('to and fro in the mouth changes nothing', () => {
        const t = new InTunnel();
        walk(t, -8, 1);
        for (let i = 0; i < 5; i++) { expect(walk(t, 1, -3)).toEqual([]); expect(walk(t, -3, 1)).toEqual([]); }
    });
    it('a jump elsewhere is out at once', () => {
        const t = new InTunnel();
        expect(t.step(true, 5, 0, 0, 5)).toBe(true);
        expect(t.step(false, 500, 0, 0, 5)).toBe(false);
    });
});

const DIR = resolve(process.cwd(), '../../town/tiles');
const read = <T>(id: string, f: string) => JSON.parse(readFileSync(`${DIR}/${id}/${f}`, 'utf8')) as T;
const tunnelTiles = readdirSync(DIR).filter((id) => existsSync(`${DIR}/${id}/tile.gen.json`) && readFileSync(`${DIR}/${id}/tile.gen.json`, 'utf8').includes('"tunnel"'));
let world: RAPIER.World;
beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; groundColliders.clear(); });

describe.each(tunnelTiles)('the tunnels of %s', (id) => {
    let t: GenTile;
    beforeAll(() => {
        const raw = read<GenTile>(id, 'tile.gen.json');
        t = { ...raw, roads: footTunnels(raw.roads) };
        const streets = existsSync(`${DIR}/${id}/streets.gen.json`) ? read<StreetData>(id, 'streets.gen.json') : undefined;
        const w = workTile({ tile: t, streets, hand: t.buildings.map((b) => b.id), shops: [], gardens: false });
        registerTerrain(t);
        world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        groundColliders.clear();
        w.colliders.slice(0, w.groundPieces).forEach((c) => groundColliders.add(world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices)).handle));
        world.step();
        sim.world = world;
    }, 120_000);
    afterAll(() => { unregisterTerrain(id); world.free(); });

    it('have a roof over them, all in one piece', () => {
        for (const r of t.roads) if (r.tunnel) {
            const h = (r as { h?: number[] }).h!, under: boolean[] = [];
            for (let i = 1; i < r.pts.length; i++) for (let k = 0; k < 1; k += 0.05) {
                const [p, q] = [r.pts[i - 1]!, r.pts[i]!], x = p[0] + (q[0] - p[0]) * k, z = p[1] + (q[1] - p[1]) * k, y = h[i - 1]! + (h[i]! - h[i - 1]!) * k;
                expect(byTunnel(t.roads, x, z)).toBe(true);
                under.push(roofOver(x, y, z, ROOF));
            }
            // (Köpmantunneln's last metre, in the next tile, lies open before its mouth)
            if (id !== '+0_+0') expect(under.some(Boolean), r.edge).toBe(true);
            expect(under.filter((on, i) => i > 0 && on !== under[i - 1]).length, r.edge).toBeLessThanOrEqual(2);
        }
    });
});

it('a way with no tunnel near it is none, whatever is over it', () => {
    const road = (x: number, o: object) => ({ edge: 'a:0', kind: 'path', width: 2, lanes: 0, pts: [[x, 0], [x + 10, 0]], ...o }) as unknown as GenTile['roads'][number];
    expect(byTunnel([road(0, {}), road(0, { bridge: true })], 5, 0)).toBe(false);
    expect(byTunnel([road(0, {}), road(100, { tunnel: true })], 5, 0)).toBe(false);
    expect(byTunnel([road(0, { tunnel: true })], 5, 1)).toBe(true);
});
