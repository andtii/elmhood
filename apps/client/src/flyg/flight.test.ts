import { beforeAll, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { inKommun } from '@elmhood/protocol';
import { landBytes } from '../../../../tools/scripts/flygland.ts';
import { caught, CATCH, makeSpores, STAIRS, STEPS } from './spores.ts';
import { jump, newFlyer, Obstacles, openChute, STILL, step, type Flyer, type Input } from './flight.ts';
import { ashore, Ground, LAND } from './land.ts';
import { readLand } from './landFile.ts';
import { SITE } from './site.ts';

let w: Obstacles;
beforeAll(() => { const b = landBytes(resolve(import.meta.dirname, '../../../..')); w = new Obstacles(new Ground(readLand(b.buffer as ArrayBuffer))); }, 60000);
const start = (yaw: number) => newFlyer(SITE.x, w.top(SITE.x, SITE.z) + 90, SITE.z, yaw), FAST: Input = { ...STILL, fast: true };
const till = (f: Flyer, inp: Input, end: (f: Flyer) => boolean, most = 400) => { for (let i = 0; i < most * 60 && !end(f); i++) step(f, inp, w); return f; };

it('reaches every corner of the kommun, flown straight there', () => {
    const far = w.g.land.things.border.flatMap((r) => { const o: [number, number][] = []; for (let i = 0; i < r.length; i += 24) o.push([r[i]!, r[i + 1]!]); return o; });
    let worst = Infinity;
    for (const [x, z] of far) {
        // (a point just inside the border; the way there may cross land outside, which is flown round: only straight ways are tried)
        const dx = x - SITE.x, dz = z - SITE.z, l = Math.hypot(dx, dz); let inside = true; for (let s = 0; s < l - 250 && inside; s += 100) inside = inKommun({ rings: w.g.land.things.border }, SITE.x + dx / l * s, SITE.z + dz / l * s); if (!inside) continue;
        const f = start(Math.atan2(-dx, -dz)), to = (q: Flyer) => Math.hypot(q.x - SITE.x, q.z - SITE.z) >= l - 250; till(f, FAST, (q) => to(q) || q.mode === 'chute'); worst = Math.min(worst, to(f) ? 1 : -1); if (!to(f)) console.log('short of', x, z, l);
    }
    expect(worst).toBe(1);
}, 60000);
it('goes 45 s by ship, 45 s by jets, then the parachute opens by itself and one lands on something', () => {
    const f = start(1), t = { ship: 0, jet: 0, chute: 0, down: 0 }; for (let i = 0; i < 60 * 400 && f.mode !== 'down'; i++) { t[f.mode]++; step(f, STILL, w); }
    expect(t.ship / 60).toBeCloseTo(45, 0); expect(t.jet / 60).toBeCloseTo(45, 0); expect(f.mode).toBe('down'); expect(f.y).toBeGreaterThanOrEqual(w.g.height(f.x, f.z) - 0.01);
});
it('never flies into the ground, a wood or a house, however it is steered down', () => {
    for (const yaw of [0, 1, 2.2, 3.4, 5]) { const f = start(yaw), down: Input = { x: 0, y: -1, fast: yaw > 2, slow: false }; let low = Infinity; till(f, down, (q) => { if (q.mode === 'ship') low = Math.min(low, q.y - w.top(q.x, q.z)); return q.mode === 'chute'; }); expect(low).toBeGreaterThan(5); }
});
it('may be left early, and the parachute opened early', () => { const f = start(0); jump(f); expect(f.mode).toBe('jet'); openChute(f); expect(f.mode).toBe('chute'); till(f, { ...STILL, y: -1 }, (q) => q.mode === 'down'); expect(f.mode).toBe('down'); });
it('is turned back at the border', () => { const f = start(-Math.PI / 2); till(f, { ...FAST }, (q) => q.mode === 'chute'); expect(Math.hypot(f.x, f.z)).toBeLessThan(40000); });
it('knows the land: water is flat, the station square has no roof, spores hang free', () => {
    expect(w.g.head.towns.slots.length).toBeGreaterThan(700); expect(w.g.kind(SITE.x, SITE.z)).not.toBe(LAND.water); expect(w.roof(SITE.x, SITE.z, 6)).toBe(-Infinity);
    const s = makeSpores(w, SITE); expect(s.length).toBeGreaterThan(500); const up = s.filter((q) => q.y > w.g.height(q.x, q.z) + 180), low = w.g.land.things.places.length * STAIRS * STEPS; expect(s.length - up.length).toBe(low); for (const q of s) expect(q.y).toBeGreaterThan(w.top(q.x, q.z, 0) + 7);
    const gone = new Set<number>(), q = s[0]!; expect(caught(s, gone, { ...q, x: q.x - 20 }, { ...q, x: q.x + 20 }, CATCH.jet)).toContain(0); expect(gone.has(0)).toBe(true);
});
it('lets one glide down a stair of spores by parachute, hands off, at every village', () => {
    const all = makeSpores(w, SITE), first = all.map((q, i) => ({ q, i })).filter(({ q }) => q.y < w.g.height(q.x, q.z) + 180), got: number[] = [];
    for (let k = 0; k < first.length; k += STEPS) {
        const a = first[k]!.q, b = first[k + 1]!.q, yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)), f = newFlyer(a.x + Math.sin(yaw) * 30, a.y + 14, a.z + Math.cos(yaw) * 30, yaw), gone = new Set<number>(); f.v = 15; jump(f); f.y += 6; f.v = 15; f.pitch = 0; openChute(f);
        for (let i = 0; i < 60 * 60 && f.mode !== 'down'; i++) { const was = { ...f }; step(f, STILL, w); caught(all, gone, was, f, CATCH.chute); } got.push(gone.size);
    }
    expect(got.length).toBe(w.g.land.things.places.length * STAIRS); expect(got.filter((n) => n >= 5).length).toBeGreaterThan(got.length * 0.8); expect(Math.min(...got)).toBeGreaterThan(1);
});
it('one who lands far out on a lake goes ashore, near land or on it one stays where one landed', () => {
    const at = ashore(w.g, 900, -12700)!; // the middle of Möckeln, an islet of 0.2 ha is the nearest land, 850 m off
    expect(w.g.kind(900, -12700)).toBe(LAND.water); expect(w.g.kind(at.x, at.z)).not.toBe(LAND.water); expect(inKommun({ rings: w.g.land.things.border }, at.x, at.z)).toBe(true);
    const d = Math.hypot(at.x - 900, at.z + 12700); expect(d).toBeGreaterThan(900); expect(d).toBeLessThan(2500);
    // a swim from that shore: twenty metres out
    const k = 28 / d, near = { x: at.x + (900 - at.x) * k, z: at.z + (-12700 - at.z) * k }; expect(w.g.kind(near.x, near.z)).toBe(LAND.water); expect(ashore(w.g, near.x, near.z)).toEqual(near);
    expect(ashore(w.g, SITE.x, SITE.z)).toEqual({ x: SITE.x, z: SITE.z });
});
