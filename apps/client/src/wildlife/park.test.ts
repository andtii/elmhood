// The moose park on its real tile: always there, at home in the glade, and by the wild moose's own rules.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { segDist } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { deerPose, type DeerPose, type XZ } from './herds.ts';
import { makeMoose, mooseGround } from './moose.ts';
import { LAND, PARK, SIGN, parkHerds } from './park.ts';

const load = (id: string) => JSON.parse(readFileSync(`../../town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile;
const t = load(PARK.tile), herds = parkHerds(t);

it('six moose live there, the same every time, and nowhere else', () => {
    expect(herds.map((h) => h.members.length)).toEqual([3, 2, 1]);
    expect(herds.every((h) => h.tame && h.spots.length >= 8)).toBe(true);
    expect(herds.flatMap((h) => h.members).filter((m) => m.male).length).toBe(1);
    expect(parkHerds(t)).toEqual(herds);
    expect(parkHerds(load('+0_+0'))).toEqual([]);
    expect(makeMoose(t).every((h) => !h.tame)).toBe(true);
});

it('they keep the wild ones\' rules, stay by the glade and out of each other, a whole day', () => {
    const g = mooseGround(t), p: DeerPose = { x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 };
    for (const h of herds) for (const a of h.spots) { expect(g.spot(a)).toBe(true); for (const b of h.spots) expect(g.walk(a, b)).toBe(true); }
    let nearest = Infinity;
    for (let s = 0; s < 86_400; s += 47) {
        const at: XZ[][] = herds.map((h) => h.members.map((_, i) => { deerPose(h, i, 1.78e9 + s, p); return [p.x, p.z] as XZ; }));
        for (const [x, z] of at.flat()) expect(Math.hypot(x - PARK.x, z - PARK.z)).toBeLessThan(PARK.roam + 5);
        at.forEach((a, i) => at.slice(i + 1).forEach((b) => a.forEach((q) => b.forEach((w) => { nearest = Math.min(nearest, Math.hypot(q[0] - w[0], q[1] - w[1])); }))));
    }
    expect(nearest).toBeGreaterThan(1.5);
});

it('the sign stands by a path, not on it, and one lands on the path before it', () => {
    const toPath = (x: number, z: number) => Math.min(...t.roads.flatMap((r) => r.pts.slice(1).map((q, i) => segDist(x, z, r.pts[i] as XZ, q as XZ))));
    expect(toPath(SIGN.x, SIGN.z)).toBeGreaterThan(1.3);
    expect(toPath(SIGN.x, SIGN.z)).toBeLessThan(6);
    expect(toPath(LAND.x, LAND.z)).toBeLessThan(2.5);
});
