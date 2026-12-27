import { beforeAll, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { landBytes } from '../../../../tools/scripts/flygland.ts';
import { KIND, newFlyer, Obstacles, push, STILL, step } from './flight.ts';
import { CIRCLES, HOOP_R, HOOP_ROW, makeHoops, makeTargets, nothing, points, taskOf, through, type Hoop, type Target } from './goals.ts';
import { Ground, LAND } from './land.ts';
import { readLand } from './landFile.ts';
import { SITE } from './site.ts';

let w: Obstacles, hoops: Hoop[], targets: Target[];
beforeAll(() => { const b = landBytes(resolve(import.meta.dirname, '../../../..')); w = new Obstacles(new Ground(readLand(b.buffer as ArrayBuffer))); hoops = makeHoops(w, SITE); targets = makeTargets(w); }, 60000);

it('hangs the rings clear of trees and roofs, in rows one can follow', () => {
    expect(hoops.length % HOOP_ROW).toBe(0); expect(hoops.length).toBeGreaterThan(30);
    for (const [i, h] of hoops.entries()) { expect(h.y - HOOP_R - w.top(h.x, h.z, 30)).toBeGreaterThan(25); if (i % HOOP_ROW) expect(Math.abs(h.y - hoops[i - 1]!.y)).toBeLessThan(130); }
});
it('knows a flight through a ring from one beside it', () => {
    const h = hoops[0]!, s = -Math.sin(h.yaw), c = -Math.cos(h.yaw), at = (l: number, side = 0) => ({ x: h.x + s * l - c * side, y: h.y, z: h.z + c * l + s * side });
    expect(through(hoops, at(-6), at(6))).toEqual([0]); expect(through(hoops, at(-6, HOOP_R + 2), at(6, HOOP_R + 2))).toEqual([]); expect(through(hoops, at(6), at(12))).toEqual([]);
});
it('flies the first row of rings through, steering a little: each throws the ship forward', () => {
    const f = newFlyer(SITE.x, hoops[0]!.y, SITE.z - 700, 0); let n = 0, most = 0; f.v = KIND.ship.cruise;
    for (let i = 0; i < 60 * 30 && n < HOOP_ROW; i++) {
        const h = hoops[n]!, a = { ...f }, d = Math.atan2(-(h.x - f.x), -(h.z - f.z)) - f.yaw, l = Math.hypot(h.x - f.x, h.z - f.z), clamp = (v: number) => Math.max(-1, Math.min(1, v));
        step(f, { ...STILL, x: clamp(-Math.atan2(Math.sin(d), Math.cos(d)) * 4), y: clamp(Math.atan2(h.y - f.y, l) * 2) }, w); most = Math.max(most, f.v); for (const k of through(hoops, a, f)) if (k === n) { n++; push(f); }
    }
    expect(n).toBe(HOOP_ROW); expect(most).toBeGreaterThan(KIND.ship.fast); for (let i = 0; i < 60 * 8; i++) step(f, STILL, w); expect(f.v).toBeLessThan(KIND.ship.cruise * 1.1);
});
it('has a target by every village, on open and level land, and gives the points of its circles', () => {
    expect(targets.length).toBe(w.g.land.things.places.length);
    for (const t of targets) { const p = w.g.land.things.places.find((q) => q.name === t.name)!; expect(Math.hypot(t.x - p.x, t.z - p.z)).toBeLessThan(1500); expect(w.roof(t.x, t.z, 15)).toBe(-Infinity); expect([LAND.water, LAND.forest]).not.toContain(w.g.kind(t.x, t.z)); expect(points(targets, t.x, t.z)).toBe(100); expect(points(targets, t.x + CIRCLES[1][0] - 1, t.z)).toBe(50); expect(points(targets, t.x, t.z + CIRCLES[2][0] + 1)).toBe(0); }
});
it('gives another task each flight, each of them one that can be done', () => {
    const all = Array.from({ length: 12 }, (_, n) => taskOf(n, w, SITE)); expect(new Set(all.slice(0, 6).map((t) => t.text)).size).toBe(6); for (const t of all) { expect(t.now(nothing())).toBeLessThan(t.most); expect(t.now({ hoops: 9, rolls: 9, spores: 99, low: 9, past: true, points: 25 })).toBeGreaterThanOrEqual(t.most); if (t.at) expect(Math.hypot(t.at.x - SITE.x, t.at.z - SITE.z)).toBeLessThan(15000); }
    const m = all.find((t) => t.at?.name === 'Möckeln')!.at!; expect(w.g.kind(m.x, m.z)).toBe(LAND.water);
});
