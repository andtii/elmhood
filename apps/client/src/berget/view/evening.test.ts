import { beforeAll, expect, test } from 'vitest';
import { KICKERS, makeWorld, type World } from '../features.ts';
import { CELL, makeField, N, offRun, PISTE_HALF, pisteX, RUNS, TOWN, X0, Z0 } from '../terrain.ts';
import { shared } from './glsl.ts';
import { lampMap, lampsOf, setLight } from './evening.ts';

let w: World;
beforeAll(() => { w = makeWorld(makeField()); }, 60000);

test('the lamps along the piste stand beside it, in nobody\'s way, and light it all the way down', () => {
    expect(w.masts.length).toBeGreaterThan(28);
    for (const m of w.masts) {
        for (const r of RUNS) if (m.z > r.z0 && m.z < r.z1) expect(offRun(r, m.x, m.z), `${r.name} ${m.z}`).toBeGreaterThan(r.half + 1);
        for (const k of KICKERS) expect(Math.hypot(m.x - k.x, m.z - k.z)).toBeGreaterThan(8);
    }
    const map = lampMap(lampsOf(w)), at = (x: number, z: number) => map[Math.round((z - Z0) / CELL) * N + Math.round((x - X0) / CELL)]!;
    let dark = 0, n = 0; for (let z = 80; z < 2000; z += 10) { n++; let b = 0; for (const s of [-1, 0, 1]) b = Math.max(b, at(pisteX(z) + s * (PISTE_HALF - 2), z)); if (b < 8) dark++; }
    expect(dark / n).toBeLessThan(0.3); expect(at(TOWN.x - 22, 2096)).toBeGreaterThan(100); expect(at(700, 1200)).toBe(0);
});
test('by day everything is as it was after an evening', () => {
    setLight(true, 3); expect(shared.uSunC.value.x).toBeLessThan(1); expect(shared.uPress.value).toBeLessThan(3);
    setLight(false, 3); expect(shared.uSunC.value.toArray()).toEqual([5.9, 5.1625, 4.13]); expect(shared.uNight.value).toBe(0); expect(shared.uPress.value).toBe(3);
});
