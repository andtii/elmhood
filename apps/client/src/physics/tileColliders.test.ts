// @vitest-environment happy-dom
// The station tiles' real colliders (the same buildTile + trunks the game loads in Tile.tsx):
// the player runs at the nearest town tree, garden tree, lamp post, bench, signs, waste basket
// and bike rack from four sides and never ends up inside one.
import { beforeAll, describe, expect, it, vi } from 'vitest';

// the tile's textures are painted on canvases at import; only the colliders matter here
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
import { buildTile } from '../world/tileMeshes.ts';
import { sampleGrid } from '../world/terrain.ts';
import { PlayerBody, RADIUS } from './playerBody.ts';
import { placeTrees, trunkColliders } from '../world/nature/placement.ts';

const DT = 1 / 60;
const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const load = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;

let world: RAPIER.World;
let t: GenTile;
beforeAll(async () => {
    await RAPIER.init();
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    t = load('+0_+0');
    const objs = buildTile(t, new Set());
    for (const c of objs.colliders) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
    world.step();
}, 120000);

/** Runs at (x, z) from 3 m away along `dir` for 2 s: the closest the capsule centre got. */
function approach(x: number, z: number, dir: [number, number]) {
    const p = new PlayerBody(RAPIER, world);
    const sx = x - dir[0] * 3, sz = z - dir[1] * 3;
    p.place(sx, sampleGrid(t.terrain[0], sx, sz) + 0.2, sz);
    for (let i = 0; i < 30; i++) { world.step(); p.step(DT, { x: 0, z: 0, jump: false }); }
    let closest = Infinity;
    for (let i = 0; i < 120; i++) {
        world.step();
        p.step(DT, { x: dir[0] * 4, z: dir[1] * 4, jump: false });
        closest = Math.min(closest, Math.hypot(p.curr.x - x, p.curr.z - z));
    }
    p.dispose();
    return closest;
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function nearestTo(list: [number, number][], x: number, z: number) {
    return list.reduce((b, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? q : b));
}

describe('the station tile is solid', () => {
    const cases: [string, (t: GenTile) => [number, number][]][] = [
        ['a town tree', (g) => g.trees.filter((q) => (q[3] ?? 'g')[0] === 't').map((q) => [q[0], q[1]])],
        ['a garden or park tree', (g) => g.trees.filter((q) => 'gp'.includes((q[3] ?? 'g')[0])).map((q) => [q[0], q[1]])],
        ...['lamp', 'bench', 'crossing', 'bus_stop', 'waste_basket', 'bicycle_parking'].map((k) =>
            [`a ${k.replace("_", " ")}`, (g: GenTile) => g.props.filter((p) => p.kind === k).map((p) => p.p)] as [string, (t: GenTile) => [number, number][]]),
    ];
    for (const [what, pick] of cases) {
        it(`the player never gets inside ${what}`, () => {
            const list = pick(t);
            if (!list.length) return; // not on this tile
            const [x, z] = nearestTo(list, (t.bounds.minX + t.bounds.maxX) / 2, (t.bounds.minZ + t.bounds.maxZ) / 2);
            const got = DIRS.map((d) => approach(x, z, d));
            if (process.env.PHYS_VERBOSE) console.log(`${what} at ${x}, ${z}: closest ${got.map((g) => g.toFixed(2)).join(' / ')}`);
            // thinnest collider is a sign pole (6 cm half width): the capsule centre stays out
            for (const c of got) expect(c, `${what} at ${x}, ${z}: ${got.map((g) => g.toFixed(2)).join(' / ')}`).toBeGreaterThan(RADIUS + 0.03);
            // and at least one side was a clear run that touched it
            expect(Math.min(...got)).toBeLessThan(1.2);
        }, 60000);
    }
});

// Where others saw one sink: walking on against a house's corner by Stortorget, touching its wall (T-810).
it('one who walks on against a wall or something low stands there, and has no falling speed to tell', () => {
    const from: [number, number, [number, number]][] = [[53.3, -113.4, [0, -1]]];
    for (const p of t.props) if (['bench', 'waste_basket', 'bicycle_parking'].includes(p.kind)) for (const d of DIRS) from.push([p.p[0] - d[0] * 3, p.p[1] - d[1] * 3, d]);
    const bad: string[] = [];
    for (const [x, z, d] of from) {
        const p = new PlayerBody(RAPIER, world);
        p.place(x, sampleGrid(t.terrain[0], x, z) + 0.2, z);
        for (let i = 0; i < 90; i++) {
            world.step(); p.step(DT, { x: d[0] * 4, z: d[1] * 4, jump: false });
            if (p.vel.y < -3 && p.curr.y > p.prev.y - 0.01) { bad.push(`${x}, ${z}: ${p.vel.y.toFixed(1)} m/s at tick ${i}`); break; }
        }
        p.dispose();
    }
    expect(bad).toEqual([]);
}, 60000);

// PHYS_BENCH=1: the cost of a tick (world step + the player) walking through the densest forest
// (+4_+6 and its 8 neighbours, as loaded in the game): no trunks, the trunks as one trimesh per
// tile (what the game does), and one capsule collider per tree (the alternative, measured).
describe.runIf(process.env.PHYS_BENCH)('forest tick cost', () => {
    it('no trunks / trimesh / capsules', () => {
        const ids: string[] = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) ids.push(`+${4 + dx}_+${6 + dy}`);
        const tiles = ids.map(load);
        // buildTile adds the trunk trimesh last on a tile with trees: split it off
        const b0 = performance.now();
        const built = tiles.map((q) => {
            const cs = buildTile(q, new Set()).colliders;
            return { rest: q.trees.length ? cs.slice(0, -1) : cs, trunk: q.trees.length ? cs[cs.length - 1] : null, trunks: trunkColliders(placeTrees(q)) };
        });
        console.log(`buildTile of the 9 tiles (meshes + collider data): ${(performance.now() - b0).toFixed(0)} ms`);
        const centre = tiles[4];
        const run = (mode: 'none' | 'trimesh' | 'capsules') => {
            const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
            w.timestep = DT;
            const r0 = performance.now();
            for (const b of built) for (const c of b.rest) w.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
            const restMs = performance.now() - r0;
            const withTrunks = mode !== 'none';
            let trunks = 0;
            const t0 = performance.now();
            for (const b of built) {
                if (mode === 'trimesh' && b.trunk) w.createCollider(RAPIER.ColliderDesc.trimesh(b.trunk.vertices, b.trunk.indices));
                if (mode === 'capsules') for (let i = 0; i < b.trunks.length; i += 5) {
                    const r = b.trunks[i + 3], h = b.trunks[i + 4];
                    w.createCollider(RAPIER.ColliderDesc.capsule(Math.max(0, h / 2 - r), r).setTranslation(b.trunks[i], b.trunks[i + 1] + h / 2, b.trunks[i + 2]));
                }
                if (withTrunks) trunks += b.trunks.length / 5;
            }
            const loadMs = performance.now() - t0;
            w.step();
            const p = new PlayerBody(RAPIER, w);
            const x0 = centre.bounds.minX + 20, z0 = (centre.bounds.minZ + centre.bounds.maxZ) / 2;
            p.place(x0, sampleGrid(centre.terrain[0], x0, z0) + 0.5, z0);
            for (let i = 0; i < 60; i++) { w.step(); p.step(DT, { x: 0, z: 0, jump: false }); }
            const times: number[] = [];
            let stepMs = 0;
            for (let i = 0; i < 1200; i++) { // 20 s running east, weaving
                const s = performance.now();
                w.step();
                stepMs += performance.now() - s;
                p.step(DT, { x: 7, z: 3 * Math.sin(i / 40), jump: false });
                times.push(performance.now() - s);
            }
            times.sort((a, b) => a - b);
            const mean = times.reduce((a, b) => a + b, 0) / times.length;
            console.log(`${mode}: ${trunks} trunks (added in ${loadMs.toFixed(1)} ms; the other colliders ${restMs.toFixed(1)} ms), `
                + `tick mean ${mean.toFixed(3)} ms (step ${(stepMs / 1200).toFixed(3)}), median ${times[600].toFixed(3)}, p95 ${times[1140].toFixed(3)}; ran ${(p.curr.x - x0).toFixed(0)} m`);
            p.dispose();
            w.free();
        };
        for (let k = 0; k < 2; k++) { run("none"); run("trimesh"); run("capsules"); }
    }, 600000);
});
