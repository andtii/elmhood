import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { inKommun, type Kommun } from '@elmhood/protocol';
import { cellCorner, lakesOf } from '../world/light/lightWork.ts';
import { windowOf } from '../world/water/farFiles.ts';
import { over } from '../swim/jetty.ts';
import { BATHS } from '../swim/places.ts';
import { toWorld } from '../vehicles/cabin.ts';
import { GATE_NEAR, GATE_Z, HALF_L, HALF_W } from './plan.ts';
import { BOATS, boatAt, comes, departures, FAST, newBoatFrame, ROUND, SLOW, STOPS, way } from './route.ts';

const root = resolve(process.cwd(), '../..'), kommun = JSON.parse(readFileSync(resolve(root, 'town/kommun.gen.json'), 'utf8')) as Kommun;
const T0 = Date.UTC(2026, 6, 10, 10, 0, 0);
type Field = Awaited<ReturnType<typeof lakesOf>>;
const fields = new Map<string, Field>();
async function lakeAt(x: number, z: number) {
    const tx = Math.floor(x / 250), ty = Math.floor(-z / 250), k = `${tx}_${ty}`;
    let f = fields.get(k);
    if (!f) { const c = cellCorner(tx, ty); f = lakesOf(null, null, c.x, c.z, await windowOf(tx, ty)); fields.set(k, f); }
    return f!.at(x, z);
}

it('floats the whole way: the hull over deep water, far from the shores but for the jetties, inside the kommun', async () => {
    const f = newBoatFrame(), p = { x: 0, y: 0, z: 0 };
    let least = Infinity, at = '';
    for (let s = 0; s < ROUND; s++) {
        boatAt(0, T0 + s * 1000, 0, f);
        for (const [x, z] of [[-HALF_W, -HALF_L], [HALF_W, -HALF_L], [HALF_W, HALF_L], [-HALF_W, HALF_L]] as const) {
            toWorld(f, x, 0, z, p);
            const l = await lakeAt(p.x, p.z);
            const where = `${s} s, ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
            expect(l, where).toBeTruthy();
            expect(Math.abs(l!.level - 136.38), where).toBeLessThan(0.05);
            expect(-l!.d, where).toBeGreaterThan(14);
            if (f.v > 10 && -l!.d < least) { least = -l!.d; at = `${where} ${f.v.toFixed(0)}`; }
            for (const b of BATHS) for (const j of b.decks) expect(over(j, p.x, p.z), `${where}: through ${b.name}'s jetty`).toBe(false);
        }
        expect(inKommun(kommun, f.x, f.z)).toBe(true);
    }
    expect(least, at).toBeGreaterThan(45);
}, 60_000);

it('lies with its gate at each jetty, long enough to get on', () => {
    const w = way(), f = newBoatFrame(), p = { x: 0, y: 0, z: 0 };
    expect(w.calls.map((c) => c.stop)).toEqual([0, 1, 2, 1]);
    for (const c of w.calls) {
        expect(c.dep - c.arr, `at ${STOPS[c.stop]!.name}`).toBeGreaterThanOrEqual(30);
        boatAt(0, T0 + (c.dep - 1) * 1000, 0, f);      // (T0 is the start of a round)
        expect([f.standing, f.v]).toEqual([true, 0]);
        toWorld(f, -HALF_W - 0.5, 0, GATE_Z, p);
        expect(over(STOPS[c.stop]!.deck, p.x, p.z), STOPS[c.stop]!.name).toBe(true);
    }
});

it('goes evenly: never a jump, never too fast, slow by the jetties, and turns gently', () => {
    const a = newBoatFrame(), b = newBoatFrame(), dt = 0.05;
    for (let s = 0; s < ROUND + 5; s += dt) {
        boatAt(1, T0 + s * 1000, 0, a); boatAt(1, T0 + (s + dt) * 1000, 0, b);
        const d = Math.hypot(b.x - a.x, b.z - a.z) / dt, turn = Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))) / dt;
        if (d > FAST * 1.02 || Math.abs(d - (a.v + b.v) / 2) > 0.35 || Math.abs(a.v - b.v) / dt > 0.9 || turn > 0.45 || (a.from < GATE_NEAR && a.v > SLOW + 0.01))
            throw new Error(`${s.toFixed(2)} s: ${d.toFixed(2)} m/s, said ${a.v.toFixed(2)}, turning ${turn.toFixed(2)}, ${a.from} m from a jetty, at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
    }
});

it('keeps the two boats apart, and leaves on whole minutes', () => {
    const a = newBoatFrame(), b = newBoatFrame();
    for (let s = 0; s < ROUND / BOATS; s++) { boatAt(0, T0 + s * 1000, 0, a); boatAt(1, T0 + s * 1000, 0, b); expect(Math.hypot(a.x - b.x, a.z - b.z), `${s} s`).toBeGreaterThan(35); }
    for (let k = 0; k < STOPS.length; k++) for (const d of departures(k, T0 + 1234)) { expect(d.at % 60_000).toBe(0); expect(d.at - T0).toBeLessThanOrEqual((ROUND / BOATS) * 1000); }
    expect(departures(0, T0 + 1000).map((d) => [d.at - T0, d.to])).toEqual([[1_200_000, [1, 2]]]);
    expect(departures(1, T0).map((d) => d.to).sort()).toEqual([[0], [2]]);
    expect(comes(0, 1, T0) - T0).toBeCloseTo(way().calls[1]!.arr * 1000, 3);
});
