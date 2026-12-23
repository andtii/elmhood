import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Bone, Box3, Mesh, Vector3 } from 'three';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { StreetSides } from '../../../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from '../world/ground/carriageway.ts';
import { distToLine } from '../world/nature/clearings.ts';
import { garagesOf } from '../world/gardens/garageDrives.ts';
import { planGardens } from '../world/gardens/plan.ts';
import { siteOf } from '../world/site.ts';
import { byHand, standingIn } from '../world/standing.ts';
import { FB } from '../kuller/figure.ts';
import { Held } from './tools.ts';
import { piecesOf } from './terrace.ts';
import { company, gardenerAt, hanging, OUT, outingAt, TURN, washOut, workNow, yardsOf, type At, type Work } from './yardwork.ts';

const ROOT = resolve(process.cwd(), '../..');
let spent = 0;
const tiles = readdirSync(`${ROOT}/town/tiles`).flatMap((id) => {
    const l = loadedTile(ROOT, id), hand = (b: string) => !!l?.hand.has(b);
    if (!l) return [];
    const site = siteOf(l.t, [...(l.streets ? standingIn(l.streets) : []), ...byHand(id)]), gardens = planGardens(l.t, hand, site, garagesOf(l.streets));
    const s = performance.now(), yards = yardsOf(l.t, gardens, site);
    spent += performance.now() - s;
    return [{ id, t: l.t, hand, site, gardens, yards }];
});
const fair = { rain: 0, snowfall: 0, snowCover: 0, airTemperature: 14, wind: 3 }, T0 = Math.floor(1.8e12 / TURN) * TURN;
const AIRS: [number, typeof fair][] = [[6, fair], [7, { ...fair, airTemperature: 21 }], [10, { ...fair, airTemperature: 8 }], [1, { ...fair, snowCover: 1, airTemperature: -3 }], [12, { ...fair, airTemperature: -2 }]];
const newAt = (): At => ({ x: 0, z: 0, yaw: 0, speed: 0, works: false, out: 0, home: 0, back: false, lift: 0, sit: 0 });

describe('those who work in their gardens', () => {
    it('have room to in most gardens, never at a house made by hand or a garden seen in life', () => {
        const homes = tiles.reduce((n, q) => n + q.gardens.filter((g) => g.id).length, 0), yards = tiles.flatMap((q) => q.yards);
        const out = yards.filter((y) => y.out).length;
        expect(out / yards.length).toBeGreaterThan(0.8);
        console.log(`out by their door: ${out}; yards: ${yards.length} of ${homes}; to mow ${yards.filter((y) => y.mow).length}, a way ${yards.filter((y) => y.way.length).length}, lawn ${yards.filter((y) => y.lawn.length).length}, a table ${yards.filter((y) => y.table).length} of ${tiles.reduce((n, q) => n + q.gardens.reduce((m, g) => m + g.things.filter((x) => x.kind === 'table').length, 0), 0)}, a line ${yards.filter((y) => y.line).length} of ${tiles.reduce((n, q) => n + q.gardens.reduce((m, g) => m + g.things.filter((x) => x.kind === 'dryer').length, 0), 0)}; ${Math.round(spent)} ms in all`);
        expect(yards.length / homes).toBeGreaterThan(0.35);
        for (const q of tiles) for (const y of q.yards) { expect(q.hand(y.id)).toBe(false); expect(q.t.buildings.find((b) => b.id === y.id)?.garden).toBeUndefined(); }
        for (const q of tiles.slice(0, 30)) expect(yardsOf(q.t, q.gardens, q.site)).toEqual(q.yards);
    });

    it('are out now and then, a few at a time, by day, with what the weather and the month ask for', () => {
        const yards = tiles.flatMap((q) => q.yards), out = (month: number, air: typeof fair, hour = 14) => yards.flatMap((y) => outingAt(y, T0, { day: 20000, month, hour }, air) ?? []);
        for (const [month, air] of AIRS) { const n = out(month, air).length / yards.length; expect(n, `${month}`).toBeGreaterThan(0.02); expect(n, `${month}`).toBeLessThan(0.25); }
        expect(out(6, fair, 23)).toEqual([]);
        expect(out(6, fair, 18).length).toBeGreaterThan(0);
        expect(out(11, { ...fair, airTemperature: 6 }, 16)).toEqual([]);
        expect(out(6, { ...fair, rain: 0.4 })).toEqual([]);
        expect(new Set(out(1, { ...fair, snowCover: 1 }).map((o) => o.work))).toEqual(new Set(['shovel']));
        expect(workNow(1, fair).some(([w]) => w === 'mower' || w === 'can')).toBe(false);
        expect(JSON.stringify(out(6, fair))).toBe(JSON.stringify(out(6, fair)));
    });

    it('walk only where there is room, without a jump, out of their door and back to it within their time', () => {
        const bad: string[] = [], at = newAt(), did = new Set<Work>();
        for (const { id, t, site, gardens, yards } of tiles) {
            if (!yards.length) continue;
            const sides = new StreetSides(t, DRIVE).near([t.bounds.minX, t.bounds.minZ, t.bounds.maxX, t.bounds.maxZ]);
            const been = new Set<string>();
            for (const y of yards) for (const [month, air] of AIRS) for (let k = 0; k < 2; k++) {
                const one = outingAt(y, T0 + k * TURN, { day: 20000, month, hour: 12 }, air), wash = month === 7 ? washOut(y, T0 + k * TURN, () => ({ day: 20000, month, hour: 12, air }))?.out : null;
                for (const o of [one, one && company(one), wash]) {
                if (!o) continue;
                did.add(o.work);
                const say = (what: string) => bad.push(`${id} ${y.id} ${o.work}: ${what}`), end = o.legs.at(-1)!.until;
                if (end * 1000 > OUT + 120_000 || o.start + end * 1000 > (Math.floor(o.start / TURN) + 1) * TURN) say(`out for ${end} s`);
                const [dx, dz] = y.out?.[0] ?? y.door, off = (p: readonly number[]) => Math.hypot(p[0]! - dx, p[1]! - dz) > 0.02;
                if (off(o.legs[0]!.a) || off(o.legs.at(-1)!.b)) say('not from door to door');
                let lx = dx, lz = dz;
                for (let s = 0; s < end; s += 0.5) {
                    if (!gardenerAt(o, s * 1000, at)) { say('gone'); break; }
                    if (Math.hypot(at.x - lx, at.z - lz) > 0.7) say(`a jump at ${s}`);
                    // (high only by the door, over its landing and steps)
                    if (at.lift < 0 || at.lift > 0.02 && at.home > 12 || at.lift > 3) say(`${at.lift} m up, ${at.home} m from the door`);
                    // (one goes the same ways again and again)
                    const spot = `${at.x.toFixed(1)} ${at.z.toFixed(1)}`;
                    if ((at.x !== lx || at.z !== lz) && !been.has(spot)) {
                        been.add(spot);
                        if (site.inHouse(at.x, at.z)) say('in a house'); else if (sides.into(at.x, at.z, 0)) say('on a street');
                        else if (gardens.some((g) => g.fences.some((f) => distToLine([at.x, at.z], f.pts) < 0.25))) say('in a fence');
                    }
                    lx = at.x; lz = at.z;
                }
                }
            }
        }
        expect([...new Set(bad)]).toEqual([]);
        expect(did).toEqual(new Set(['shovel', 'broom', 'rake', 'can', 'mower', 'sit', 'wash']));
    });

    it('hang their washing out, which stays there a while, and take it in again', () => {
        const yards = tiles.flatMap((q) => q.yards).filter((y) => y.line), air = { ...fair, airTemperature: 18 }, of = () => ({ day: 20000, month: 6, hour: 13, air }), first = Math.floor(T0 / TURN / 4) * 4 * TURN;
        expect(yards.length).toBeGreaterThan(50);
        let washed = 0;
        for (const y of yards) {
            const n: number[] = [];
            for (let t = first; t < first + 4 * TURN; t += 60_000) { const w = washOut(y, t, of); if (w) n.push(hanging(y.line!, w, t)); }
            if (!n.length) continue;
            washed++;
            expect(n[0]).toBe(0);
            const all = y.line!.sides * 3;
            expect(Math.max(...n)).toBe(all);
            expect(n.at(-1)).toBe(0);
            const top = n.indexOf(all), end = n.lastIndexOf(all);
            // up piece by piece, there for more than an hour, and down again
            expect(n.every((v, i) => !i || (i <= top ? v >= n[i - 1]! : i > end ? v <= n[i - 1]! : v === all))).toBe(true);
            expect(end - top).toBeGreaterThan(60);
        }
        for (const y of yards) {
            const all = piecesOf(y.id, y.line!);
            for (const [i, p] of all.entries()) for (const q of all.slice(i + 1, i + 3)) expect(p.tint).not.toBe(q.tint);
        }
        expect(washed / yards.length).toBeGreaterThan(0.1);
        expect(washed / yards.length).toBeLessThan(0.4);
        expect(yards.every((y) => !washOut(y, first, () => ({ ...of(), air: { ...air, rain: 0.3 } })))).toBe(true);
        expect(yards.every((y) => !washOut(y, first, () => ({ ...of(), month: 1 })))).toBe(true);
    });

    it('hold their tool by its handle all the while, and it keeps out of the ground', () => {
        for (const work of ['shovel', 'broom', 'rake', 'can', 'mower'] as Work[]) {
            const bones = Array.from({ length: 13 }, () => new Bone()), held = new Held(work), tool = held.group.children[0] as Mesh, p = tool.geometry.attributes.position!, v = new Vector3(), box = new Box3();
            for (let t = 0; t < 6; t += 0.05) {
                held.update(0.05, t, t > 0.5, bones, false);
                tool.updateMatrix();
                box.setFromBufferAttribute(p as never).applyMatrix4(tool.matrix);
                expect(box.min.y, `${work} at ${t}`).toBeGreaterThan(-0.09);
                expect(box.min.y, `${work} at ${t}`).toBeLessThan(work === 'can' ? 0.7 : 0.6);
                let near = Infinity;
                for (let i = 0; i < p.count; i += 3) {
                    // (a rod's triangles are long and thin: how near the hand is to any of their edges' middles would miss it, so to the line)
                    const a = v.fromBufferAttribute(p, i).applyMatrix4(tool.matrix).clone();
                    for (const j of [1, 2]) { const b = v.fromBufferAttribute(p, i + j).applyMatrix4(tool.matrix).clone(), h = bones[FB.handR]!.position, d = b.clone().sub(a), u = Math.max(0, Math.min(1, h.clone().sub(a).dot(d) / (d.lengthSq() || 1))); near = Math.min(near, a.addScaledVector(d, u).distanceTo(h)); a.addScaledVector(d, -u); }
                }
                expect(near, `${work}'s hand at ${t}`).toBeLessThan(0.05);
            }
            expect(p.count / 3, work).toBeLessThan(420);
        }
    });
});
