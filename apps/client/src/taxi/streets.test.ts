// @vitest-environment happy-dom
// The taxi driven through the middle of town against its real colliders: along the lanes, as somebody who
// keeps to them, it never stops for good in an empty street, falls through it or leaves it.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

// the tiles' textures are painted on canvases at import; only the colliders matter here
vi.hoisted(() => {
    const noop = (): unknown => ctx;
    const ctx: unknown = new Proxy({}, {
        get: (_, k) => k === 'getImageData' || k === 'createImageData'
            ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h })
            : k === 'measureText' ? () => ({ width: 1 }) : noop,
        set: () => true,
    });
    HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
});
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { buildGraph, pick, pointOn, type Graph, type RoadsJson } from '@elmhood/traffic';
import { buildTile } from '../world/tileMeshes.ts';
import { sampleGrid } from '../world/terrain.ts';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { Car, type Round } from './car.ts';

const TOWN = resolve(process.cwd(), '../../town') + '/', read = <T>(f: string) => JSON.parse(readFileSync(TOWN + f, 'utf8')) as T;
const SIDE = ['-1', '+0', '+1'];
/** Where a lane goes closer by something than a car is wide, so that this driver, who knows only its lane, runs into it
 *  again and again; somebody who looks goes round. It only gets shorter. */
const TIGHT: [x: number, z: number, what: string][] = [
    [232.4, -165.2, 'the bicycle stand on the corner of Norra Esplanaden'],
    [257, -59.4, 'the corner of the flats in the bend of Norra Parkgatan'],
    [34.4, -253.8, 'the wall in the bend down to Köpmantunneln'],
];
/** The streets are kept to within the nine tiles by this (m). */
const EDGE = 20;
const tiles = new Map<string, GenTile>();
let world: RAPIER.World, g: Graph;
beforeAll(async () => {
    await RAPIER.init();
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    for (const tx of SIDE) for (const ty of SIDE) {
        const t = read<GenTile>(`tiles/${tx}_${ty}/tile.gen.json`);
        tiles.set(`${tx}_${ty}`, t);
        for (const c of buildTile(t, new Set()).colliders) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
    }
    world.step();
    sim.world = world;
    g = buildGraph(read<RoadsJson>('roads.gen.json'));
}, 240000);
afterAll(() => { sim.world = null; });

const inside = (x: number, z: number) => x > -250 + EDGE && x < 500 - EDGE && z < 250 - EDGE && z > -500 + EDGE;
const ground = (x: number, z: number) => sampleGrid(tiles.get(`${SIDE[Math.floor(x / 250) + 1]}_${SIDE[Math.floor(-z / 250) + 1]}`)!.terrain[0]!, x, z);

it('drives along the streets of the middle of town; what it runs into in a tight bend it gets round by backing once', () => {
    // (none begins in a trench or on a bridge: the terrain isn't the street's height there)
    const graded = new Set([...tiles.values()].flatMap((t) => t.roads.filter((r) => 'h' in r).map((r) => r.edge)));
    const lanes = g.paths.map((_, i) => i).filter((i) => !g.paths[i]!.conn && !graded.has(g.edgeIds[g.paths[i]!.edge]!) && g.paths[i]!.len > 25 && inside(g.paths[i]!.xs[0]!, g.paths[i]!.zs[0]!));
    const b = new PlayerBody(RAPIER, world), p = { x: 0, z: 0 }, q = { x: 0, z: 0 };
    const round: Round = { who: [], n: 0, zebras: [], closed: null, limit: 14, pace: 1, edge: () => false };
    const bad: string[] = [];
    let km = 0, all = 0;
    for (let n = 0; n < 60; n++) {
        let lane = lanes[(n * 7919) % lanes.length]!, s = 4, step = 0;
        pointOn(g, lane, s, p); pointOn(g, lane, s + 2, q);
        const car = new Car(RAPIER, p.x, ground(p.x, p.z), p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)));
        let backs = 0, times = 0;
        for (let k = 0; k < 60 * 40; k++) {
            // it looks some metres ahead along its lane, and drives as fast as the lane says
            const path = g.paths[lane]!;
            pointOn(g, lane, s, p);
            const ahead = 3 + car.ride.v * 0.35;
            while (Math.hypot(p.x - car.x, p.z - car.z) < ahead) {
                s += 0.5;
                if (s > g.paths[lane]!.len) { const next = pick(g, lane, n, step++); if (next < 0) { lane = -1; break; } s = 0; lane = next; }
                pointOn(g, lane, s, p);
            }
            if (lane < 0 || !inside(p.x, p.z) || !inside(car.x, car.z)) break;
            // slower for the bend after this lane, as one is who sees it coming
            let slow = path.speed;
            for (let to = lane, k = step, d = -s; d < 14 && to >= 0; d += g.paths[to]!.len, to = pick(g, to, n, k++)) slow = Math.min(slow, g.paths[to]!.speed);
            round.limit = slow;
            const x = car.x, z = car.z;
            if (car.stuck > 1 && backs === 0) { backs = 100; times++; }
            if (backs > 0) backs--;
            car.tick(b, { ahead: backs > 0 ? -1 : 1, aim: Math.atan2(-(p.x - car.x), -(p.z - car.z)), brake: false }, round, 1 / 60);
            km += Math.hypot(car.x - x, car.z - z) / 1000;
            if (times > 1) { if (!TIGHT.some(([tx, tz]) => Math.hypot(tx - car.x, tz - car.z) < 5)) bad.push(`${car.x.toFixed(1)},${car.z.toFixed(1)}`); break; }
            if (Math.abs(car.y - ground(car.x, car.z)) > 7) { bad.push(`${car.x.toFixed(1)},${car.z.toFixed(1)}: height ${car.y.toFixed(1)}`); break; }
        }
        all += times;
    }
    if (process.env.PHYS_VERBOSE) console.log(km.toFixed(1), 'km', all, 'times backed', bad);
    expect(km).toBeGreaterThan(8);
    expect(bad).toEqual([]);
}, 120000);
