// The jump plane's flight, reckoned on its timetable and against what stands and lies under it: the tiles', the light ground's and the far
// blocks' own data.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { inKommun, tileId, wrapAngle, type Kommun } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { placeTrees } from '../world/nature/placement.ts';
import { decodeMid, type MidBlock } from '../world/mid/format.ts';
import { blockHeight } from '../world/light/lightWork.ts';
import { TOWER } from '../../../../town/tiles/+2_-1/landmark.ts';
import { BEFORE, EVERY, flights, HIGH, newPlaneFrame, planeAt, way } from './flight.ts';
import { HALF, LONG, onStrip, stripGround } from './field.ts';

const NO: (at: number) => boolean = () => false, MIN = 60_000;
/** nine o'clock on a summer morning in Älmhult */
const T0 = Date.UTC(2027, 6, 7, 7, 0, 0), root = resolve(process.cwd(), '../../town');
afterEach(() => { flights.pretend = null; });
const alongOf = (x: number, z: number) => { const a = onStrip(0), u = onStrip(1), ux = u.x - a.x, uz = u.z - a.z; return { s: (x - a.x) * ux + (z - a.z) * uz, w: -(x - a.x) * uz + (z - a.z) * ux }; };

it('goes every quarter of an hour from nine to eight, and stands long enough to get on', () => {
    const f = newPlaneFrame();
    expect(flights.next(T0 - 3 * 3_600_000)).toBe(T0);
    expect(flights.next(T0)).toBe(T0 + EVERY * MIN);
    expect(flights.next(T0 + 11 * 3_600_000)).toBe(T0 + 24 * 3_600_000);
    const home = { ...planeAt(T0 - 4 * 3_600_000, NO, f) };
    expect(home.standing).toBe(true);
    expect(planeAt(T0 - MIN, NO, f)).toMatchObject({ standing: true, x: home.x, z: home.z, at: T0 });
    expect(planeAt(T0 + 2000, NO, f).standing).toBe(false);
    expect(way().time / 60).toBeGreaterThan(5); expect(way().time / 60).toBeLessThan(EVERY - BEFORE);
    expect(planeAt(T0 + way().time * 1000 + 500, NO, f)).toMatchObject({ standing: true, x: home.x, z: home.z });
    const off = (at: number) => at === T0 + EVERY * MIN;
    expect(planeAt(T0 + EVERY * MIN + 5000, off, f)).toMatchObject({ standing: true, off: true });
    expect(planeAt(T0 + 2 * EVERY * MIN + 5000, off, f).standing).toBe(false);
});

it('goes evenly: no jump, no steep climb, no hard turn, on its wheels until it is off the ground and from where it lands', () => {
    const a = newPlaneFrame(), b = newPlaneFrame(), dt = 0.1, w = way(), most = { up: 0, down: 0, roll: 0, turn: 0 }, faults: string[] = [];
    planeAt(T0 + 1, NO, a);
    for (let t = dt; t < w.time; t += dt) {
        planeAt(T0 + t * 1000, NO, b);
        const v = Math.hypot(b.x - a.x, b.z - a.z) / dt, up = (b.y - a.y) / dt, turn = wrapAngle(b.yaw - a.yaw) / dt, q = alongOf(b.x, b.z), at = `${t.toFixed(1)} s at ${q.s.toFixed(0)}, ${q.w.toFixed(0)}, ${b.high.toFixed(0)} m up`;
        if (Math.abs(v - b.v) > 0.6 || Math.abs(b.v - a.v) > 0.35) faults.push(`${at}: ${v.toFixed(1)} m/s, said ${b.v.toFixed(1)}`);
        if (Math.abs(b.roll! - a.roll!) > 0.04 || Math.abs(b.slope - a.slope) > 0.02) faults.push(`${at}: it jerks`);
        if (Math.abs(turn) > 0.9) faults.push(`${at}: turns ${turn.toFixed(2)}`);
        if (b.high < 0.05 && Math.abs(b.y - stripGround(q.s, q.w)) > 0.06) faults.push(`${at}: off its wheels`);
        // on the ground it is on the strip or by the hangars
        if (b.high < 0.5 && !(q.s > 5 && q.s < LONG - 5 && (Math.abs(q.w) < HALF - 2 || (q.w > -48 && q.w < 0 && q.s > 335 && q.s < 385)))) faults.push(`${at}: off the strip`);
        most.up = Math.max(most.up, up); most.down = Math.min(most.down, up); most.roll = Math.max(most.roll, Math.abs(b.roll!)); most.turn = Math.max(most.turn, b.high > 20 ? Math.abs(turn) : 0);
        Object.assign(a, b);
    }
    expect(faults.slice(0, 12)).toEqual([]);
    expect(most.up).toBeLessThan(9); expect(most.down).toBeGreaterThan(-9); expect(most.roll).toBeLessThan(0.5);
});

it('flies level over the field while the door is open, long enough for eight to jump', () => {
    const w = way(), f = newPlaneFrame();
    expect(w.shuts - w.opens).toBeGreaterThan(30);
    for (let t = w.opens; t < w.shuts; t += 1) {
        planeAt(T0 + t * 1000, NO, f);
        expect(f.jump).toBe(true);
        expect(Math.abs(f.high - HIGH), `${t}`).toBeLessThan(25);
        expect(Math.abs(alongOf(f.x, f.z).w)).toBeLessThan(2);
        expect(Math.abs(f.roll!)).toBeLessThan(0.1);
    }
    expect(planeAt(T0 + (w.shuts + 1) * 1000, NO, f).jump).toBe(false);
});

it('touches nothing: clear of trees, houses and the ground all the way, of the town and the tower, inside the kommun', () => {
    const w = way(), f = newPlaneFrame(), kommun = JSON.parse(readFileSync(resolve(root, 'kommun.gen.json'), 'utf8')) as Kommun, faults: string[] = [], tiles = new Map<string, { x: number; z: number; top: number }[] | null>(), blocks = new Map<string, MidBlock>();
    const tall = (tx: number, ty: number) => {
        const id = tileId(tx, ty), p = resolve(root, 'tiles', id, 'tile.gen.json');
        if (!tiles.has(id)) { const t = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) as GenTile : null; tiles.set(id, t && [...t.buildings.flatMap((b) => b.footprint.map(([x, z]) => ({ x, z, top: b.base + b.height + 4 }))), ...placeTrees(t).map((q) => ({ x: q.x, z: q.z, top: q.y + 24 }))]); }
        return tiles.get(id)!;
    };
    const land = (x: number, z: number) => { const k = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`; if (!blocks.has(k)) blocks.set(k, decodeMid(new Uint8Array(readFileSync(resolve(root, `far/f${k}.bin`))))); return blockHeight(blocks.get(k)!, x, z); };
    for (let t = 0; t < w.time; t += 0.25) {
        planeAt(T0 + t * 1000, NO, f);
        const at = `${t} s at ${f.x.toFixed(0)}, ${f.z.toFixed(0)}, ${f.high.toFixed(0)} m up`;
        if (!inKommun(kommun, f.x, f.z)) faults.push(`${at}: past the border`);
        if (Math.hypot(f.x - TOWER.x, f.z - TOWER.z) < 800) faults.push(`${at}: by the tower`);
        // (a forest 24 m high anywhere but on the field)
        const q = alongOf(f.x, f.z), field = q.s > -40 && q.s < LONG + 500 && Math.abs(q.w) < 60;
        if (!field && f.y < land(f.x, f.z) + 24 + 6) faults.push(`${at}: low, the land is at ${land(f.x, f.z).toFixed(0)} and it at ${f.y.toFixed(0)}`);
        if (f.high > 200) continue;
        const tx = Math.floor(f.x / 250), ty = Math.floor(-f.z / 250);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of tall(tx + i, ty + j) ?? []) if (Math.hypot(o.x - f.x, o.z - f.z) < 12 && f.y < o.top + 5) faults.push(`${at}: into something at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    }
    expect(faults.slice(0, 10)).toEqual([]);
}, 60_000);
