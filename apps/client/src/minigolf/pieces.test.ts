// The pieces the new holes are made of (course.ts, sim.ts), each by itself on a small lane, and a putt played back (tempo.ts).
import { describe, expect, it } from 'vitest';
import type { Deck, Hole } from './course.ts';
import { HOLES } from './holes.ts';
import example from './holes/example.ts';
import { lane, rect } from './holes/shapes.ts';
import { moverAt, carriedFar, floorAt, lieHeight, pathAt, putting, ready, shoot, smooth, speedOf, stretch, V_MAX, wayAt, type Shot, type Way } from './sim.ts';
import { setup } from './putting.ts';
import { playing, tempo } from './tempo.ts';

/** A lane from y 0 to 3, open at its far end, and what else is given. */
const hole = (more: Partial<Hole>, decks: Deck[] = []): Hole => ({
    n: 0, name: 't', theme: 't', par: 3, tee: [0, 0.5], cup: [0, 7], cupDeck: decks.at(-1)?.id, line: [[0, 0.5], [0, 7]], ...more,
    decks: [{ id: 'a', ring: rect(-0.5, 0, 0.5, 3), open: [2] }, ...decks],
});
const kinds = (s: Shot) => s.events.map((e) => (e.k === 'on' ? `on ${e.id}` : e.k));
const beyond = (y0: number, y1: number, k = 0, more: Partial<Deck> = {}): Deck => ({ id: 'b', ring: rect(-0.5, y0, 0.5, y1), h: k, open: [0], ...more });
const at = (w: Way, far: number) => { const o = { p: [0, 0, 0] as [number, number, number], d: [0, 0, 0] as [number, number, number] }; wayAt(w, far, o); return o.p[2]; };

describe('floors', () => {
    it('rolls from one on to the next where both edges are open, without a jolt', () => {
        const s = shoot(hole({}, [beyond(3, 7.5)]), 0, 0.5, 0, 2, 0);
        expect(s.y).toBeGreaterThan(4); expect(s.y).toBeCloseTo(0.5 + 4, 0); expect(s.s).toBe(1);
        expect(kinds(s)).toEqual([]);
    });
    it('flies over an open edge, falls on the lower floor, bounces and rolls on', () => {
        const s = shoot(hole({}, [beyond(3, 7.5, -0.4)]), 0, 0.5, 0, 2.6, 0);
        expect(kinds(s)[0]).toBe('fly'); expect(kinds(s)).toContain('land');
        const land = s.events.find((e) => e.k === 'land')!, fly = s.events[0]!;
        // 0.4 m down takes 0.286 s
        expect(land.t - fly.t).toBeCloseTo(Math.sqrt(0.8 / 9.81), 1);
        expect(lieHeight(hole({}, [beyond(3, 7.5, -0.4)]), s.x, s.y, s.s)).toBeCloseTo(-0.4, 6);
    });
    it('is stopped by the side of a higher floor, and passes under one on legs', () => {
        const up = (legs: boolean) => hole({ cupDeck: 'a' }, [{ id: 'b', ring: rect(-0.5, 1.5, 0.5, 2.5), h: 0.4, open: [0, 2], legs }]);
        expect(shoot(up(false), 0, 0.5, 0, 1.8, 0).y).toBeLessThan(1.5);
        const s = shoot(up(true), 0, 0.5, 0, 1.8, 0);
        expect(s.y).toBeGreaterThan(2.5); expect(s.s).toBe(0);
        expect(floorAt(up(true), 0, 2, 0)!.id).toBe('a'); expect(floorAt(up(true), 0, 2, 1)!.id).toBe('b');
    });
    it('jumps off a ramp over a gap, or is lost in it when too slow', () => {
        const h = hole({}, [beyond(3.6, 7.5)]);
        h.decks![0]!.zones = [{ k: 'ramp', box: [-0.5, 2.5, 0.5, 3], along: 'y', rise: 0.12 }];
        const far = shoot(h, 0, 0.5, 0, 4, 0), near = shoot(h, 0, 0.5, 0, 2.6, 0);
        expect(far.water).toBe(false); expect(far.y).toBeGreaterThan(3.6);
        expect(Math.max(...far.path.map((p) => p.z))).toBeGreaterThan(0.15);
        expect(near.water).toBe(true); expect(kinds(near).at(-1)).toBe('out');
    });
    it('winds up a lane that climbs, and a bobsleigh run turns it', () => {
        const line: [number, number][] = [[0, 0.3], [0, 3], [0.6, 4.2], [0.6, 7]];
        const h: Hole = { ...hole({}), tee: [0, 0.5], cup: [0.6, 6.5], cupDeck: 'run', decks: [{ id: 'run', ring: lane(line, 0.35), zones: [{ k: 'climb', line, rise: 0.3 }, { k: 'trough', line, r: 0.35, h: 0.18 }] }] };
        expect(lieHeight(h, 0.6, 6.9)).toBeGreaterThan(0.28);
        const s = shoot(h, 0, 0.5, 0, 4, 0);
        expect(s.water).toBe(false); expect(s.y).toBeGreaterThan(4.5); expect(s.x).toBeGreaterThan(0.25);
    });
    it('climbs without a step in the floor, on the inside of a bend too, and evenly along the middle', () => {
        const line: [number, number][] = [[-1, 0], [1, 0], [1.6, 0.6], [1.6, 3]], all = 2 + Math.hypot(0.6, 0.6) + 2.4;
        const h: Hole = { ...hole({}), tee: [0, 0], cup: [1.6, 2.8], cupDeck: 'run', decks: [{ id: 'run', ring: lane(line, 0.35), zones: [{ k: 'climb', line, rise: 1 }] }] };
        for (const [x, y, far] of [[0, 0, 1], [1, 0, 2], [1.3, 0.3, 2 + Math.hypot(0.3, 0.3)], [1.6, 1.8, all - 1.2]] as const) expect(lieHeight(h, x, y)).toBeCloseTo(far / all, 9);
        // rings of steps of 5 mm round both bends, inside and out: never more than the slope of the shortest side of the lane gives
        let most = 0;
        for (const [cx, cy] of [[1, 0], [1.6, 0.6]] as const) for (let r = 0.02; r < 0.3; r += 0.02) for (let a = 0; a < 6.28; a += 0.005 / r) {
            const at = (q: number) => lieHeight(h, cx + r * Math.cos(q), cy + r * Math.sin(q));
            most = Math.max(most, Math.abs(at(a + 0.005 / r) - at(a)));
        }
        expect(most).toBeLessThan(0.004);
    });
});

describe('floors that lean, rock, and come and go', () => {
    const one = (zones: Deck['zones']): Hole => ({ ...hole({}), cupDeck: 'a', decks: [{ id: 'a', ring: rect(-0.5, 0, 0.5, 7.5), zones }] });
    it('rise: up only fast enough, else back down, in any direction', () => {
        const up = one([{ k: 'rise', from: [0, 2], to: [0, 3.5], h: 0.25 }]);
        expect(lieHeight(up, 0, 1.9)).toBe(0); expect(lieHeight(up, 0, 2.75)).toBeCloseTo(0.125, 6); expect(lieHeight(up, 0.3, 5)).toBeCloseTo(0.25, 9);
        expect(shoot(up, 0, 0.5, 0, 1.6, 0).y).toBeLessThan(2.2); expect(shoot(up, 0, 0.5, 0, 3.2, 0).y).toBeGreaterThan(3.5);
        // aslant, it turns the ball
        expect(shoot(one([{ k: 'rise', from: [-0.5, 1.5], to: [0.5, 2.5], h: 0.12 }]), 0, 0.5, 0, 2, 0).x).toBeLessThan(-0.05);
    });
    it('ridge: over it the ball has what it had before, but for the felt', () => {
        const over = shoot(one([{ k: 'ridge', from: [0, 1], to: [0, 3], h: 0.08 }]), 0, 0.5, 0, 2.2, 0), level = shoot(one([]), 0, 0.5, 0, 2.2, 0);
        expect(kinds(over)).not.toContain('fly'); expect(Math.abs(over.y - level.y)).toBeLessThan(0.1);
        expect(shoot(one([{ k: 'ridge', from: [0, 1], to: [0, 3], h: 0.08 }]), 0, 0.5, 0, 1, 0).y).toBeLessThan(1.6);
    });
    it('trough with ends: banks along a part of the lane only, and none beyond it', () => {
        const h = one([{ k: 'trough', line: [[0, 2], [0, 4]], r: 0.5, h: 0.1, ends: 0.5 }]);
        expect([1, 2, 4, 5].map((y) => lieHeight(h, 0.3, y))).toEqual([0, 0, 0, 0]);
        expect(lieHeight(h, 0.3, 3)).toBeCloseTo(0.036, 6);
        expect(lieHeight(h, 0.3, 2.25)).toBeCloseTo(0.018, 6);
    });
    it('sway: pushes to one side and then to the other, by the clock', () => {
        const h = one([{ k: 'sway', box: [-0.5, 1, 0.5, 2], ax: 0.8, ay: 0, period: 4 }]);
        const a = shoot(h, 0, 0.5, 0, 2.4, 0), b = shoot(h, 0, 0.5, 0, 2.4, 2);
        expect(a.x).toBeGreaterThan(0.05); expect(b.x).toBeCloseTo(-a.x, 6);
        const later = shoot(h, 0, 0.5, 0, 2.4, 4); expect(later.x).toBeCloseTo(a.x, 6); expect(later.y).toBeCloseTo(a.y, 6);
    });
    it('clock: over on the ferry while it is in, lost when it is out, and never left lying on it', () => {
        const h = hole({}, [beyond(3, 4, 0, { id: 'ferry', open: [0, 2], legs: true, clock: { period: 10, on: 5 } }), beyond(4, 7.5)]);
        const over = shoot(h, 0, 0.5, 0, 2.4, 0), out = shoot(h, 0, 0.5, 0, 2.4, 6), on = shoot(h, 0, 0.5, 0, 1.75, 0);
        expect(over.y).toBeGreaterThan(4); expect(over.s).toBe(2);
        expect(out.water).toBe(true); expect(kinds(out)).toContain('fly');
        // it stops on the ferry, and goes down as that leaves
        expect(on.water).toBe(true); expect(on.time).toBeGreaterThan(5); expect(on.y).toBeGreaterThan(3); expect(on.y).toBeLessThan(4);
        expect(floorAt(h, 0, 3.5)).toBeNull();
    });
    it('winds: not through a wall between two floors, nor at the side of one that lies higher', () => {
        // side by side, the way from one to the other round by the top
        const line: [number, number][] = [[0, 0.5], [0, 3.5], [1, 3.5], [1, 0.8]], base = { ...hole({}), winds: true, tee: [0, 0.5] as [number, number], cup: [1, 0.8] as [number, number], line, cupDeck: 'b' };
        const a = { id: 'a', ring: [[-0.5, 0], [0.5, 0], [0.5, 3], [0.5, 4], [-0.5, 4]] as [number, number][] }, b = { id: 'b', ring: [[0.5, 0], [1.5, 0], [1.5, 4], [0.5, 4], [0.5, 3]] as [number, number][] };
        expect(setup({ ...base, decks: [{ ...a, open: [2] }, { ...b, open: [3] }] }, 0, 0.5).aim).toBeCloseTo(0, 6);
        // the same with every wall between them gone: straight at the cup
        expect(setup({ ...base, decks: [{ ...a, open: [1, 2] }, { ...b, open: [3, 4] }] }, 0, 0.5).aim).toBeCloseTo(Math.atan2(1, 0.3), 6);
        // but not when the other floor lies higher there; from it down over the edge it may
        const up = { ...base, decks: [{ ...a, open: [1, 2] }, { ...b, open: [3, 4], h: 0.4 }] };
        expect(setup(up, 0, 0.5).aim).toBeCloseTo(0, 6);
        expect(setup({ ...up, line: [...line].reverse(), tee: [1, 0.8], cup: [0, 0.5], cupDeck: 'a' }, 1, 0.8, 1).aim).toBeCloseTo(Math.atan2(-1, -0.3), 6);
    });
    it('winds: past a post on the way, not at it; at one that gives way, or that is gone, straight on', () => {
        const line: [number, number][] = [[0, 0.5], [0.4, 3], [0, 6]], post = { at: [0, 4] as [number, number], r: 0.15 };
        const h = (p: object): Hole => ({ ...hole({}), winds: true, tee: [0, 0.5], cup: [0, 6], line, cupDeck: 'a', decks: [{ id: 'a', ring: lane([[0, 0], [0, 6.5]], 0.8) }], posts: [{ ...post, ...p }] });
        expect(setup(h({}), 0, 1).aim).toBeCloseTo(Math.atan2(0.4, 2), 6);
        expect(setup(h({ through: 0.5, id: 'tin' }), 0, 1).aim).toBeCloseTo(0, 6);
        expect(setup(h({ when: { on: 'gone' } }), 0, 1).aim).toBeCloseTo(0, 6);
        // right before it, with nothing else further on: along the line all the same
        expect(setup(h({}), 0, 3.6).aim).toBeCloseTo(0, 6);
    });
    it('winds: pointed round the bend, not through the wall at the flag, with strength for the climb', () => {
        const line: [number, number][] = [[0, 0.5], [0, 3], [1.6, 3], [1.6, 6]], h: Hole = { ...hole({}), tee: [0, 0.5], cup: [1.6, 6], line, cupDeck: 'a', decks: [{ id: 'a', ring: lane([[0, 0], [0, 3], [1.6, 3], [1.6, 6.5]], 0.45), zones: [{ k: 'rise', from: [1.6, 4], to: [1.6, 5], h: 0.1 }] }] };
        expect(setup(h, 0, 3).aim).toBeCloseTo(Math.atan2(1.6, 3), 6);
        const w = { ...h, winds: true };
        expect(setup(w, 0, 0.5).aim).toBeCloseTo(0, 6);
        expect(setup(w, 0, 3).aim).toBeCloseTo(Math.PI / 2, 6); expect(setup(w, 1.6, 3).aim).toBeCloseTo(0, 6);
        // a bridge that has come down and stays is the way: straight over it to the cup
        const b: Hole = { ...w, keeps: ['b'], decks: [...w.decks!, { id: 'b', ring: [[0.3, 2.7], [1.9, 5.3], [1.3, 6.3], [-0.5, 3.6]], when: { on: 'b' } }] };
        expect(setup(b, 0, 3).aim).toBeCloseTo(Math.PI / 2, 6); expect(setup(b, 0, 3, 64).aim).toBeCloseTo(Math.atan2(1.6, 3), 6);
        // a conveyor against it counts too; a cup in a hollow is no reason to hit softer
        const c: Hole = { ...w, line: [[0, 0.5], [0, 6]], cup: [0, 6], tee: [0, 0.2], decks: [{ id: 'a', ring: lane([[0, 0], [0, 7]], 0.45), zones: [{ k: 'boost', box: [-1, 2, 1, 2.6], ax: 0, ay: -0.8 }, { k: 'funnel', c: [0, 6, 0.6], h: 0.08 }] }] };
        for (const y of [1, 3.5]) { const q = setup(c, 0, y); expect(shoot(c, 0, y, q.aim, speedOf(q.power), 0).holed, `from ${y}`).toBe(true); }
        // from below the slope the strength it suggests takes the ball up
        const s = setup(w, 1.6, 3.4); expect(shoot(w, 1.6, 3.4, s.aim, speedOf(s.power), 0).holed).toBe(true);
    });
});

describe('what happens', () => {
    it('a post that kicks, a pad that throws, a switch that lets a bridge down, kept for the next putt', () => {
        const kick = hole({ posts: [{ at: [0, 1.5], r: 0.06, kick: 2, id: 'p' }], cupDeck: 'a' }), s = shoot(kick, 0, 0.5, 0, 1.2, 0);
        expect(kinds(s)).toContain('on p'); expect(Math.min(...s.path.map((p) => p.y))).toBeLessThan(0.3);
        const pad = hole({ pads: [{ id: 'up', c: [0, 1.5, 0.1], throw: { to: [0, 5, 0], top: 0.8 } }] }, [beyond(4, 7.5)]), q = shoot(pad, 0, 0.5, 0, 1.4, 0);
        const down = q.events.find((e) => e.k === 'land')!;
        expect(down.y).toBeCloseTo(5, 1); expect(Math.max(...q.path.map((p) => p.z))).toBeCloseTo(0.8, 1);
        const gap = hole({ plates: [{ id: 'plate', c: [0, 2, 0.2] }], keeps: ['plate'] }, [beyond(3, 7.5, 0, { when: { on: 'plate', after: 0.2 } })]);
        const over = shoot(gap, 0, 0.5, 0, 2.2, 0);
        expect(over.y).toBeGreaterThan(3); expect(over.s).toBe(1 + 64);
        // the next putt goes from there, the bridge still down; without what it had set off there is no floor
        expect(floorAt(gap, over.x, over.y, over.s)!.id).toBe('b'); expect(floorAt(gap, over.x, over.y, 0)).toBeNull();
        expect(shoot(gap, over.x, over.y, 0, 0.5, 9, over.s).y).toBeGreaterThan(over.y);
    });
    it('a post that wants a hard hit is only told of a soft one', () => {
        const h = hole({ posts: [{ at: [0, 2], r: 0.1, id: 'box', need: 2 }] });
        const ids = (v: number) => shoot(h, 0, 0.5, 0, v, 0).events.map((e) => e.id).filter((id) => id?.startsWith('box'));
        expect(ids(1.6)[0]).toBe('box:soft'); expect(ids(1.6)).not.toContain('box');
        expect(ids(4)[0]).toBe('box');
    });
    it('something that rides round with a floor stands still on it, and is a switch when the ball hits it', () => {
        const cup = { k: 'spin' as const, p0: [0, 3] as [number, number], len: 0, r: 0.12, orbit: 0.5, ang: 1, period: 8, look: 'cup', id: 'cup' };
        const h = hole({ movers: [cup], zones: [{ k: 'turn', c: [0, 3, 0.9], period: 8 }] }), at = (t: number) => moverAt(cup, t)!;
        for (const t of [0, 1.7, 6]) expect(Math.hypot(at(t)[0]!, at(t)[1]! - 3)).toBeCloseTo(0.5, 9);
        expect(Math.atan2(at(2)[1]! - 3, at(2)[0]!)).toBeCloseTo(1 + Math.PI / 2, 9);   // a quarter of a round
        // a ball that lies on the floor beside it goes round with it, never meeting it
        const lies = shoot(h, 0, 2.5, 0, 0.12, 0);
        expect(lies.events.some((e) => e.k === 'mover')).toBe(false);
        // straight at where it is: hit, and switched on once
        const hits = [0, 1, 2, 3, 4, 5, 6, 7].map((t) => shoot(h, 0, 0.5, 0, 3, t).events).filter((e) => e.some((q) => q.k === 'mover'));
        expect(hits.length).toBeGreaterThan(0);
        for (const e of hits) { expect(e.find((q) => q.k === 'mover')!.id).toBe('cup'); expect(e.filter((q) => q.k === 'on' && q.id === 'cup').length).toBe(1); }
    });
    it('a post that gives way: a hard ball goes on through it, slower, a soft one bounces', () => {
        const h = hole({ posts: [{ at: [0.05, 2], r: 0.1, id: 'tins', need: 2, through: 0.3 }], keeps: ['tins'] }, [beyond(3, 7.5)]);
        const hard = shoot(h, 0, 0.5, 0, 5, 0), soft = shoot(h, 0, 0.5, 0, 1.6, 0), hits = hard.events.filter((e) => e.k === 'post');
        expect(hits.map((e) => e.id)).toEqual(['tins']); expect(kinds(hard)).toContain('on tins');
        // straight on, though it wasn't hit in the middle, as far as 0.3 of its speed takes it
        expect(hard.x).toBeCloseTo(0, 6); expect(hard.y).toBeCloseTo(hits[0]!.y + (0.3 * hits[0]!.v) ** 2, 0);
        expect(soft.y).toBeLessThan(2); expect(soft.events.some((e) => e.id === 'tins:soft')).toBe(true);
        // it is gone for the next putt too, and there again for one that hasn't felled it
        expect(shoot(h, 0, 0.5, 0, 2.2, 0, 64).events.some((e) => e.k === 'post')).toBe(false); expect(shoot(h, 0, 0.5, 0, 1.6, 0, 0).events.some((e) => e.k === 'post')).toBe(true);
    });
    it('goes round a loop by its speed, or rolls back out of it', () => {
        const loop = hole({ rides: [{ id: 'loop', mouth: [0, 2.8, 0.2], ways: [[[0, 2.8, 0], [0, 3.1, 0], [0.02, 3.4, 0.25], [0.04, 3.1, 0.5], [0.06, 2.8, 0.25], [0.08, 3.1, 0], [0.08, 3.6, 0]]] }] }, [beyond(3.5, 7.5)]);
        const fast = shoot(loop, 0, 0.5, 0, 4.6, 0), slow = shoot(loop, 0, 0.5, 0, 2.2, 0);
        expect(kinds(fast).slice(0, 4)).toEqual(['ride', 'on loop', 'off', 'on loop:end']); expect(Math.max(...fast.path.map((p) => p.y))).toBeGreaterThan(5);
        expect(fast.path.every((p) => !p.hidden)).toBe(true);
        expect(kinds(slow)).toContain('back'); expect(kinds(slow)).not.toContain('on loop:end'); expect(slow.y).toBeLessThan(2.9);
    });
    it('is thrown the way its barrel pointed when it rolled in, however long that takes', () => {
        const barrel = (x: number): [number, number, number][] => [[0, 1, 0.1], [0, 1.2, 0.3], [x * 0.2, 1.4, 0.5]], every = 1;
        const h = hole({ rides: [{ id: 'cannon', mouth: [0, 1, 0.15], carry: 0.3, every, ways: [barrel(-1), barrel(1)], throws: [{ to: [-1, 5, 0], top: 1.2 }, { to: [1, 5, 0], top: 1.2 }] }] }, [{ id: 'b', ring: rect(-2, 3, 2, 7), h: 0, open: [0] }]);
        for (let t = 0; t < 2; t += 0.07) {
            const s = shoot(h, 0, 0.5, 0, 1.5, t), went = s.events.find((e) => e.k === 'ride')!, down = s.events.find((e) => e.k === 'land')!;
            expect(Math.sign(down.x), `at ${t}`).toBe(Math.floor(t + went.t) % 2 ? 1 : -1);
        }
    });
    it('a stretch of a way is that part of it, from either end', () => {
        const w = smooth([[0, 0, 0], [0, 1, 0.4], [0.6, 1.5, 1]]), part = stretch(w, 0.3, -0.25);
        expect(stretch(w)).toBe(w);
        expect(part.len).toBeCloseTo(w.len - 0.55, 9); expect(part.at).toHaveLength(part.p.length);
        for (const s of [0, 0.2, 0.5, part.len]) expect(at(part, s)).toBeCloseTo(at(w, 0.3 + s), 9);
        expect(stretch(w, -0.4).len).toBeCloseTo(0.4, 9);
    });
    it('is carried by a lift that leaves by the clock, and let out by whose turn it is', () => {
        const lift = hole({ rides: [{ id: 'lift', mouth: [0, 2.5, 0.2], ways: [[[0, 2.5, 0], [0, 2.5, 0.6], [0, 3.3, 0.6]], [[0, 2.5, 0], [0, 2.5, 0.6], [0.3, 3.3, 0.6]]], every: 10, carry: 1, leaves: { period: 4, on: 1 }, out: 0.5 }] }, [beyond(3.2, 7.5, 0.6)]);
        const a = shoot(lift, 0, 0.5, 0, 2, 0), b = shoot(lift, 0, 0.5, 0, 2, 10);
        const off = (s: Shot) => s.events.find((e) => e.k === 'off')!;
        expect(off(a).t).toBeGreaterThan(4); expect(off(a).x).toBeCloseTo(0, 6); expect(off(b).x).toBeCloseTo(0.3, 6);
        expect(a.s).toBe(1); expect(a.y).toBeGreaterThan(3.3);
    });
    it('goes with what carries it just as that goes empty, then slides by its own weight', () => {
        const h = hole({ rides: [{ id: 'r', mouth: [0, 2, 0.2], ways: [[[0, 2, 0], [0, 2, 1], [0, 2.4, 1], [0, 4.4, 0.02]]], carry: 0.8, until: 1.2, most: 2.5 }] }, [beyond(3, 7.5)]);
        const s = shoot(h, 0, 0.5, 0, 2, 0), went = s.events.find((e) => e.k === 'ride')!.t, ways = ready(h).rides[0]!.ways[0]!;
        for (const p of s.path) { const far = carriedFar(0.8, p.t - went); if (p.t > went && far < 1.1) expect(p.z).toBeCloseTo(at(ways, far), 2); }
        const free = s.events.find((e) => e.id === 'r:free')!, off = s.events.find((e) => e.k === 'off')!;
        expect(free.t).toBeGreaterThan(went + 1); expect(off.t).toBeGreaterThan(free.t); expect(off.v).toBeGreaterThan(2);
        // too fast: over the mouth
        expect(kinds(shoot(h, 0, 0.5, 0, 4.5, 0))).not.toContain('ride');
    });
    it('is taken along by a floor that turns, and leaves it', () => {
        const h = hole({ cupDeck: 'a' });
        h.decks![0]!.zones = [{ k: 'turn', c: [0, 1.6, 0.4], period: 4 }];
        const s = shoot(h, 0, 0.5, 0, 1.4, 0);
        expect(s.time).toBeLessThan(20); expect(Math.hypot(s.x, s.y - 1.6)).toBeGreaterThan(0.38); expect(Math.abs(s.x)).toBeGreaterThan(0.05);
    });
    it('hangs on the wind and comes down on the other side', () => {
        const h = hole({}, [beyond(5, 7.5)]);
        h.decks![0]!.zones = [{ k: 'ramp', box: [-0.5, 2.7, 0.5, 3], along: 'y', rise: 0.08 }, { k: 'wind', box: [-0.6, 3, 0.6, 4.6], ax: 0, ay: 0.5, up: 11, top: 0.6 }];
        const s = shoot(h, 0, 0.5, 0, 3.4, 0);
        expect(s.water).toBe(false); expect(s.events.find((e) => e.k === 'land')!.y).toBeGreaterThan(5);
    });
    it('the example has a bit of all of it, and is the same whoever works it out', () => {
        const a = shoot(example, 0, 0.5, 0.41, 5, 3), b = shoot(example, 0, 0.5, 0.41, 5, 3);
        expect(a).toEqual(b); expect(a.events.length).toBeGreaterThan(3);
        expect(shoot(example, 0, 0.5, 0, V_MAX, 3).time).toBeLessThan(30);
    });
});

describe('a putt played back', () => {
    const hit = [hole({}, [beyond(3, 7.5, -0.4)]), 0, 0.5, 0, 2.6, 0] as const, shot = shoot(...hit), fly = shot.events[0]!.t;
    it('is slow through its moment, and no other than it was', () => {
        const at = tempo(shot, [{ on: 'fly', for: 0.4, rate: 0.25 }]);
        expect(at(fly - 0.05)).toBeCloseTo(fly - 0.05, 2);
        // 0.4 s of it takes a good second
        let real = 0;
        while (at(real) < fly + 0.4) real += 0.01;
        expect(real - fly).toBeGreaterThan(0.9); expect(real - fly).toBeLessThan(1.7);
        for (let r = 0; r < 5; r += 0.05) expect(at(r + 0.05)).toBeGreaterThan(at(r));
        expect(tempo(shot)(2.2)).toBe(2.2);
        expect(tempo(shot, [{ on: 'nothing of it', for: 1, rate: 0.2 }])(2.2)).toBe(2.2);
    });
    it('tells each event once, in order, and ends where it stopped', () => {
        const p = playing(putting(...hit), 1000), seen: string[] = [];
        for (let ms = 1000; ms < 1000 + shot.time * 1000 + 100; ms += 90) p.step(ms, (e) => seen.push(e.k));
        expect(seen).toEqual(shot.events.map((e) => e.k));
        const end = p.step(1e6, () => { throw new Error('again'); });
        expect(end.done).toBe(true); expect(end.ball).toEqual(pathAt(shot, shot.time));
    });
    it('stays a while with the ball in the cup where the hole asks for it, and only then', () => {
        const h = hole({ tee: [0, 0.5], cup: [0, 2], cupDeck: 'a', decks: [{ id: 'a', ring: rect(-0.5, 0, 0.5, 3) }] });
        const over = (aim: number) => { const p = playing(putting(h, 0, 0.5, aim, 1.4, 0), 0, [], 3), at = (s: number) => p.step(s * 1000, () => {}).done; at(20); return { holed: p.shot.holed, then: at(p.shot.time + 2.9), later: at(p.shot.time + 3.1) }; };
        expect(over(0)).toEqual({ holed: true, then: false, later: true });
        expect(over(1)).toEqual({ holed: false, then: true, later: true });
    });
    it('is the same worked out while it rolls as whole, on every hole', () => {
        for (const h of [...HOLES, example]) for (const w of h.ways ? [h.ways.safe[0]!, h.ways.daring[0]!] : [{ aim: 0.1, v: 3 }]) {
            const whole = shoot(h, h.tee[0], h.tee[1], w.aim, w.v, 12.3), p = putting(h, h.tee[0], h.tee[1], w.aim, w.v, 12.3);
            const play = playing(p, 0), seen: string[] = [];
            expect(p.shot.time).toBe(Infinity);
            let ms = 0;
            for (let done = false; !done && ms < 40000; ms += 1000 / 60) {
                const at = play.step(ms, (e) => seen.push(e.k));
                // what is shown never waits for the putt, nor runs ahead of it
                expect(at.ball).toEqual(pathAt(whole, at.since));
                done = at.done;
            }
            expect(p.shot).toEqual(whole);
            expect(seen).toEqual(whole.events.map((e) => e.k));
            expect(ms / 1000).toBeCloseTo(whole.time, 1);
        }
    });
    it('slows down at the same moments, however far it has been worked out', () => {
        const slow = [{ on: 'fly', after: -0.2, for: 0.5, rate: 0.25 }], p = putting(...hit), at = tempo(p.shot, slow), all = tempo(shot, slow);
        let left = true;
        for (let real = 0; real < shot.time + 1.5; real += 1 / 60) {
            while (left && p.shot.path[p.shot.path.length - 1]!.t < real + 0.3) left = p.more();
            expect(at(real)).toBeCloseTo(all(real), 9);
        }
        expect(left).toBe(false);
    });
});
