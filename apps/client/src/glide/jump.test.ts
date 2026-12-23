// @vitest-environment happy-dom
// Down by parachute from the plane where it really is hard: into the middle of town, against its real colliders, and
// out over Möckeln. Everybody ends on something to stand on, or swimming near where they can.
import { beforeAll, expect, it, vi } from 'vitest';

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
import { inRing } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { buildTile } from '../world/tileMeshes.ts';
import { sampleGrid } from '../world/terrain.ts';
import { cellCorner, lakesOf } from '../world/light/lightWork.ts';
import { windowOf } from '../world/water/farFiles.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { REACH } from '../swim/rules.ts';
import { Pilot } from './pilot.ts';

const DT = 1 / 60, TOWN = resolve(process.cwd(), '../../town') + '/';
beforeAll(async () => { await RAPIER.init(); });

/** Out at (x, y, z), heading `yaw`, steered by `s` until they are down (null: they never are). */
function down(world: RAPIER.World, pilot: Pilot, b: PlayerBody, x: number, y: number, z: number, yaw: number, s: (t: number) => { ahead: number; turn: number }) {
    b.place(x, y, z);
    pilot.jump(b, yaw, -Math.sin(yaw) * 38, -Math.cos(yaw) * 38);
    for (let t = 0; t < 240; t += DT) {
        if (!pilot.flight) return t;
        const { ahead, turn } = s(t);
        pilot.tick(b, { ahead, aim: pilot.flight.yaw + turn, pull: false }, DT);
    }
    return null;
}

it('comes down in the middle of town on the ground or a roof, never in a house, and walks on', () => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), tiles: GenTile[] = [], of = new Map<string, GenTile>();
    for (const tx of ['-1', '+0', '+1']) for (const ty of ['-1', '+0', '+1']) {
        const t = JSON.parse(readFileSync(`${TOWN}tiles/${tx}_${ty}/tile.gen.json`, 'utf8')) as GenTile;
        tiles.push(t); of.set(`${+tx}_${+ty}`, t);
        for (const c of buildTile(t, new Set()).colliders) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
    }
    world.step();
    const ground = (x: number, z: number) => { const t = of.get(`${Math.floor(x / 250)}_${Math.floor(-z / 250)}`); return t ? sampleGrid(t.terrain[0]!, x, z) : null; };
    const pilot = new Pilot(RAPIER, world, () => null, ground), b = new PlayerBody(RAPIER, world), faults: string[] = [];
    let roofs = 0;
    for (let k = 0; k < 60; k++) {
        // (turning all the time they stay over the nine tiles)
        const x = -120 + (k * 97) % 480, z = 120 - (k * 61) % 480, who = `${k}: out over ${x}, ${z}`;
        const t = down(world, pilot, b, x, 330, z, k, () => ({ ahead: (k % 3) - 1, turn: k % 2 ? 0.6 : -0.6 }));
        if (t == null) { faults.push(`${who}: never down`); continue; }
        for (let i = 0; i < 180; i++) { world.step(); b.step(DT, { x: 0, z: 0, jump: false }); }
        const p = b.curr, g = ground(p.x, p.z), at = `${who}: at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
        if (g == null) continue;                          // off the nine tiles after all
        const house = tiles.flatMap((q) => q.buildings).find((q) => inRing(q.footprint, p.x, p.z) && !q.holes?.some((h) => inRing(h, p.x, p.z)));
        if (house && p.y > g + 1.5) roofs++;
        else if (house && !['roof', 'carport'].includes(house.kind ?? '')) faults.push(`${at}: in ${house.id}`);
        if (p.y < g - 1) faults.push(`${at}: under the ground (${g.toFixed(1)})`);
        if (!b.motor.grounded) faults.push(`${at}: stands on nothing`);
    }
    expect(faults).toEqual([]);
    expect(roofs).toBeGreaterThan(0);
}, 120_000);

it('comes down in Möckeln within reach of the shore, whichever way one steers out', async () => {
    const lakes = new Map<string, Awaited<ReturnType<typeof lakesOf>>>(), key = (x: number, z: number) => `${Math.floor(x / 250)}_${Math.floor(-z / 250)}`;
    for (let tx = -6; tx < 9; tx++) for (let ty = 7; ty < 26; ty++) { const c = cellCorner(tx, ty); lakes.set(`${tx}_${ty}`, lakesOf(null, null, c.x, c.z, await windowOf(tx, ty))); }
    const at = (x: number, z: number) => lakes.get(key(x, z))?.at(x, z) ?? null;
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.step();
    // (its bottom and its banks don't matter here: 3 m down 15 m out, dry land beside it)
    const water = (x: number, z: number) => { const l = at(x, z); return l && l.d < 0 ? l.level : null; };
    const pilot = new Pilot(RAPIER, world, water, (x, z) => { const l = at(x, z); return l && l.d < 0 ? l.level - Math.min(3, -l.d / 5) : 137; }), b = new PlayerBody(RAPIER, world);
    let wet = 0, dry = 0, worst = 0;
    // out along the shore by Bökhult, straight for the open lake from there and on, slow, fast and as one is
    for (let k = 0; k < 45; k++) {
        const x = 900 + (k % 5) * 200, z = -2500 - Math.floor(k / 5) * 90;
        const t = down(world, pilot, b, x, 745, z, Math.PI / 2 - 0.9 + (k % 9) * 0.15, () => ({ ahead: (k % 3) - 1, turn: 0 }));
        expect(t, `from ${x}, ${z}`).not.toBeNull();
        const p = b.curr, l = at(p.x, p.z);
        if (l && -l.d > 5) { wet++; worst = Math.max(worst, -l.d); expect(p.y).toBeGreaterThan(l.level - 1.5); } else dry++;
    }
    expect(wet).toBeGreaterThan(5); expect(dry).toBeGreaterThan(1);
    expect(worst).toBeLessThan(REACH - 5);
}, 120_000);
