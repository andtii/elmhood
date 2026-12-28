// The lookout towers' places (places.ts), held against the real tracks with their overhead line, the power lines and the kommun's border.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { branchRun, nearestOnSeg, sampleTrains, type FreightRun } from '@elmhood/protocol';
import { PIECES } from '../../power/lines.ts';
import { onLine, type LineStop } from '../../trains/line.ts';
import { drawnAt } from '../../trains/lineGraph.ts';
import { roundLine } from '../../trains/roundLine.ts';
import { freightCall, makePlans } from '../../trains/plan.ts';
import { passings } from '../../trains/passing.ts';
import { pastBorder } from '../border.ts';
import { getCatenary } from '../rail/catenary.ts';
import type { RailData } from '../rail/railData.ts';
import { STATIC_POIS } from '../../map/marks.ts';
import { BOARD, HALF, inTower, LOOKOUTS, STAIR, TOP, towerAt, type Lookout } from './places.ts';

const data = roundLine(JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] }, drawnAt);
const all = Object.entries(LOOKOUTS) as [string, Lookout][];
/** The corners of the deck and of the stairs with the landing. */
const corners = (l: Lookout) => ([[-HALF, HALF], [HALF, HALF], [STAIR.end, STAIR.v0], [-HALF, STAIR.v0]] as const).map(([u, v]) => inTower(l, u, v));
/** From any of its corners, or its middle, to a stretch. */
const off = (l: Lookout, a: readonly [number, number], b: readonly [number, number]) => Math.min(...corners(l).map(([x, z]) => nearestOnSeg(x, z, a, b).d));

describe.each(all)('the lookout tower %s', (_name, l) => {
    it('keeps clear of the overhead line: whoever stands on it 12 m from wires and masts, and the tower farther off than it is high', () => {
        const { masts, spans } = getCatenary(data), [x, z] = towerAt(l);
        const wires = spans.map((s) => [[s.a[0], s.a[2]], [s.b[0], s.b[2]]] as const), poles = masts.map((m) => [[m.x, m.z], [m.x, m.z]] as const);
        let near = Infinity, middle = Infinity;
        for (const [a, b] of [...wires, ...poles]) { near = Math.min(near, off(l, a, b)); middle = Math.min(middle, nearestOnSeg(x, z, a, b).d); }
        expect(near).toBeGreaterThan(12);
        expect(middle).toBeGreaterThan(TOP);
    });
    it('and 100 m from every power line', () => {
        expect(Math.min(...PIECES.flatMap((p) => [off(l, [p.x, p.z], [p.x, p.z]), ...p.spans.map((s) => off(l, [s.a[0], s.a[2]], [s.b[0], s.b[2]]))]))).toBeGreaterThan(100);
    });
    it('stands inside the kommun, with room to walk round it', () => {
        expect([[-6, 6], [8, 6], [8, -9], [-6, -9]].filter(([u, v]) => pastBorder(...inTower(l, u!, v!)))).toEqual([]);
    });
    it('is on the map, and one lands before its stairs, facing up them', () => {
        const p = STATIC_POIS.find((q) => q.name === l.name)!, step = inTower(l, STAIR.lo, (STAIR.v0 + STAIR.v1) / 2);
        expect([p.x, p.z]).toEqual(towerAt(l));
        const dx = step[0] - p.land.x, dz = step[1] - p.land.z, d = Math.hypot(dx, dz);
        expect(d).toBeCloseTo(1.6);
        expect((-Math.sin(p.land.yaw) * dx - Math.cos(p.land.yaw) * dz) / d).toBeCloseTo(1);
    });
    it('has its board out of the way of the trains: from the middle of the deck and forward the line is clear 60 m both ways', () => {
        const front = BOARD.v + BOARD.width / 2 + 0.07;
        for (const [eu, ev] of [[0, 0], [2, 0], [-2, 0.5], [0, 2]] as const) for (let u = -60; u <= 60; u += 1) {
            // where the look towards the train passes the board's side
            const t = (BOARD.u - eu) / (u - eu);
            if (t > 0 && t < 1) expect(ev + (l.back - ev) * t, `from ${eu},${ev} to ${u}`).toBeGreaterThan(front);
        }
    });
    it('is by the track its board tells the times of, and trains go by it both ways', () => {
        const now = Date.parse('2026-12-08T13:05:00Z'), gods = (dir: string, min: number): FreightRun => ({ ...branchRun(`olof-${dir}`, dir, now + min * 60_000, 'coil', 18) });
        const calls = [...sampleTrains(now), freightCall(gods('S', 5)), freightCall(gods('N', 14))];
        const list = passings(makePlans(calls).map((p) => onLine(p, data, new Map(), drawnAt)), ...l.track, now), branch = list.filter((g) => g.call.id.startsWith('olof'));
        expect(new Set(list.map((g) => g.north)).size).toBe(2);
        // the branch has its own trains and no others, the main line's south end none of them
        if (l.words) expect(branch).toHaveLength(list.length);
        else expect(list.length - branch.length).toBeGreaterThan(8);
        // it has been in Älmhult: gone from there earlier than it is here
        for (const g of list) { const c = g.call, t = g.left ? c.dep ?? c.arr! : c.arrEst ?? c.arr ?? c.dep!; expect(g.left ? g.from - t : t - g.from, g.call.id).toBeGreaterThan(60_000); }
    });
});
