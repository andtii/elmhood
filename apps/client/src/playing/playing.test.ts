import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { readdirSync } from 'node:fs';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { distToLine } from '../world/nature/clearings.ts';
import { groundsOf } from '../world/playgrounds.ts';
import { siteOf } from '../world/site.ts';
import { byHand, standingIn } from '../world/standing.ts';
import { playGrounds } from './ground.ts';
import { ballAt, likely, newNow, STAY, TURN, visitAt, visitorAt } from './visit.ts';

const ROOT = resolve(process.cwd(), '../..');
const tiles = readdirSync(`${ROOT}/town/tiles`).filter((id) => groundsOf(id).length).flatMap((id) => { const l = loadedTile(ROOT, id); return l ? [{ id, t: l.t, site: siteOf(l.t, [...(l.streets ? standingIn(l.streets) : []), ...byHand(id)]) }] : []; });
const grounds = tiles.flatMap((q) => playGrounds(q.t, q.site).map((g) => ({ ...q, g })));
const fair = { rain: 0, snowfall: 0, airTemperature: 15, wind: 3 }, when = { day: 20003, month: 6, hour: 16 }, T0 = Math.ceil(1.8e12 / TURN) * TURN;

describe('children at the playgrounds', () => {
    it('have most of the playgrounds, the same every time, with ways to everything there', () => {
        const all = tiles.reduce((n, q) => n + groundsOf(q.id).filter((g) => g.things.length > 4).length, 0);
        expect(grounds.length).toBeGreaterThan(all * 0.75);
        for (const { g, t, site } of grounds) {
            expect(playGrounds(t, site).find((q) => q.id === g.id)).toEqual(g);
            for (const [i, row] of g.ways.entries()) for (const [j, w] of row.entries()) if (i !== j || i < g.ways.length - 1) expect(w, `${g.id} ${i} ${j}`).not.toBeNull();
            for (const s of g.spots) if (['swing', 'seesaw', 'horse', 'slide'].includes(s.does)) expect(s.key, `${g.id} ${s.does}`).toMatch(/^room\//);
        }
    });

    it('come when children do: by day, not in heavy rain, more after school and at weekends', () => {
        const at = (day: number, month: number, hour: number, a = fair) => likely({ day, month, hour }, a);
        expect([at(20000, 6, 22), at(20000, 12, 16), at(20000, 6, 7), at(20000, 6, 16, { ...fair, rain: 0.4 })]).toEqual([0, 0, 0, 0]);
        expect(at(20000, 12, 13)).toBeGreaterThan(0); expect(at(20000, 6, 16)).toBeGreaterThan(at(20000, 6, 11));
        const v = visitAt(grounds[0]!.g, T0, when, fair, true);
        expect(JSON.stringify(visitAt(grounds[0]!.g, T0, when, fair, true))).toBe(JSON.stringify(v));
        const some = grounds.flatMap(({ g }) => Array.from({ length: 20 }, (_, k) => visitAt(g, T0 + k * TURN, when, fair)));
        expect(some.filter(Boolean).length / some.length).toBeGreaterThan(0.5); expect(some.filter(Boolean).length / some.length).toBeLessThan(0.8);
        for (const q of some) if (q) { expect(q.who.filter((w) => !w.child).length).toBe(1); expect(q.start).toBeGreaterThanOrEqual(Math.floor(q.start / TURN) * TURN); expect(q.until).toBeLessThanOrEqual((Math.floor(q.start / TURN) + 1) * TURN); }
    });

    it('go without a jump, through no house, street or fence, never two in one place, and see nobody left behind', () => {
        const bad: string[] = [], o = newNow(), did = new Set<string>();
        for (const { g, site, id } of grounds) for (let k = 0; k < 3; k++) {
            const v = visitAt(g, T0 + k * TURN, when, fair, true)!, last = v.who.map(() => [NaN, NaN, '', 0] as [number, number, string, number]);
            const near = site.near(g.x, g.z, 60), say = (what: string) => bad.push(`${id} ${g.id}: ${what}`);
            for (let s = 0; s < (v.until - v.start) / 1000 + 1; s += 0.2) {
                const seats = new Set<string>();
                v.who.forEach((w, i) => {
                    const l = last[i]!;
                    if (!visitorAt(v, w, s, o)) { if (!Number.isNaN(l[0]) && Math.hypot(l[0] - g.gate[0], l[1] - g.gate[1]) > 1) say(`gone at ${s.toFixed(1)} in the middle of it`); l[0] = NaN; return; }
                    const d = Math.hypot(o.x - l[0], o.z - l[1]);
                    if (Number.isNaN(l[0]) ? Math.hypot(o.x - g.gate[0], o.z - g.gate[1]) > 1.5 : d > 0.75 && !(o.hop < 1 || l[3] < 1)) say(`a jump of ${d.toFixed(1)} at ${s.toFixed(1)}: ${l[2]} to ${o.spot?.does ?? 'way'}`);
                    if (o.on) { if (seats.has(o.on)) say(`two on ${o.on}`); seats.add(o.on); }
                    if (o.spot) did.add(o.spot.does);
                    if (site.inHouse(o.x, o.z)) say('in a house');
                    if (near.barriers.some(({ it }) => distToLine([o.x, o.z], it.pts) < 0.2)) say('in a fence');
                    if (near.roads.some(({ it }) => it.width > 4 && distToLine([o.x, o.z], it.pts) < it.width / 2)) say('in a street');
                    l[0] = o.x; l[1] = o.z; l[2] = o.spot?.does ?? 'way'; l[3] = o.hop;
                });
            }
            expect(v.until - v.start).toBeLessThan(STAY + 90_000);
        }
        expect([...new Set(bad)].slice(0, 20)).toEqual([]);
        expect(did).toEqual(new Set(['swing', 'seesaw', 'horse', 'slide', 'pit', 'beam', 'ball']));
    });

    it('throw a ball from the one to the other, who both stand there', () => {
        const o = newNow(), b = { x: 0, z: 0, up: 0, by: -1 };
        let thrown = 0;
        for (const { g } of grounds) {
            const v = visitAt(g, T0, when, fair, true)!;
            for (const w of v.throws) for (let s = w.from; s < w.until; s += 0.3) {
                expect(ballAt(v, s, b)).toBe(true); thrown++;
                const at = v.who.flatMap((q) => (visitorAt(v, q, s, o) && o.spot?.does === 'ball' ? [o.spot.end] : []));
                expect(at.sort()).toEqual([0, 1]);
                expect(b.up).toBeGreaterThan(0.6); expect(b.up).toBeLessThan(2);
            }
        }
        expect(thrown).toBeGreaterThan(100);
    });
});
