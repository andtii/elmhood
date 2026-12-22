import { describe, expect, it } from 'vitest';
import { bikeHomeX, bikeHomeZ, inRing } from '@elmhood/protocol';
import { PRINTS } from './finishes.ts';
import { BOARDS, BOARD_KINDS, type BoardKind } from './kinds.ts';
import { alongRail, onCurve, quarterDepth, quarterHeight, quarterLocal, quarterTop, quarterWorld, rackPlaces, type Grindable, type Quarter } from './park.ts';
import { gripOf, newRoll, popSpeed, PopBuffer, pump, stepRoll, type RollInput } from './ride.ts';
import { catchRail, onRail, stepGrind } from './grind.ts';
import { CATCH, land, newAir, newCombo, quiet, score, startTrick, stepAir, TRICK_TIME } from './tricks.ts';
import { enterQuarter, quarterPose, quarterView, rollOut, stepQuarter } from './quarter.ts';

const G = 9.81 * 1.6, DT = 1 / 60;
const Q: Quarter = { x: 0, z: 0, yaw: -Math.PI / 2, w: 8, h: 1.2, r: 1.8 };   // faces +x: its coping is to the west

describe('boards', () => {
    it('has the four kinds with their numbers in order', () => {
        expect(BOARD_KINDS).toEqual(['skate', 'long', 'kick', 'bmx']);
        // the BMX: faster than a skateboard, the highest pop, on bars, made for dirt
        expect(BOARDS.bmx.cruise).toBeGreaterThan(BOARDS.skate.cruise);
        expect(BOARDS.bmx.pop).toBeGreaterThan(BOARDS.skate.pop);
        expect(BOARDS.bmx.bars && BOARDS.kick.bars && !BOARDS.skate.bars && !BOARDS.long.bars).toBe(true);
        expect(BOARDS.long.cruise).toBeGreaterThan(BOARDS.skate.cruise);
        expect(BOARDS.skate.pop).toBeGreaterThan(BOARDS.kick.pop);
        expect(BOARDS.kick.pop).toBeGreaterThan(BOARDS.long.pop);
        for (const k of BOARD_KINDS) expect(BOARDS[k].stats.map((s) => s[0])).toEqual(['Fart', 'Pop', 'Grind', 'Sväng', k === 'bmx' ? 'Terräng' : 'Lätt att åka']);
    });
});

describe('park shapes', () => {
    it('a quarter rises from its foot to its height at its coping', () => {
        const d = quarterDepth(Q);
        expect(quarterHeight(Q, 0)).toBe(0);
        expect(quarterHeight(Q, d)).toBeCloseTo(1.2, 6);
        expect(quarterHeight(Q, d / 2)).toBeLessThan(0.6);   // a curve: low at first
        expect(quarterTop(Q)).toBeGreaterThan(1.1);
        const top = onCurve(Q, 99);
        expect(top.y).toBeCloseTo(1.2, 6);
        expect(top.u).toBeCloseTo(d, 6);
    });
    it('turns world points into its frame and back', () => {
        const w = quarterWorld(Q, 1.2, -2);
        const l = quarterLocal(Q, w.x, w.z);
        expect(l.u).toBeCloseTo(1.2, 9); expect(l.v).toBeCloseTo(-2, 9);
        // facing +x, in from the foot is -x
        expect(w.x).toBeCloseTo(-1.2, 9);
    });
    it('gives every rack place its own id, at its own decimetre', () => {
        const places = rackPlaces({ x: 484.5, z: -781, yaw: Math.PI / 2 });
        expect(places).toHaveLength(12);
        expect(new Set(places.map((p) => p.id)).size).toBe(12);
        expect(places.filter((p) => p.kind === 'skate')).toHaveLength(6);
        expect(places.filter((p) => p.kind === 'long')).toHaveLength(3);
        expect(places.filter((p) => p.kind === 'kick')).toHaveLength(3);
        for (const p of places) { expect(bikeHomeX(p.id)).toBe(p.x); expect(bikeHomeZ(p.id)).toBe(p.z); expect(Math.abs(p.x - 484.5)).toBeLessThan(0.1); }
    });
    it('keeps each finish tied to a real loan, including the BMX rack', () => {
        for (const kinds of [undefined, Array<BoardKind>(6).fill('bmx')]) {
            const rack = { x: 484, z: -771, yaw: Math.PI / 2, kinds };
            const places = rackPlaces(rack);
            for (const kind of new Set(places.map(p => p.kind))) {
                const designs = places.filter(p => p.kind === kind).map(p => p.design);
                expect(new Set(designs)).toEqual(new Set(PRINTS.keys()));
            }
        }
    });
    it('finds the nearest point of a rail', () => {
        const g: Grindable = { ax: 0, az: 0, ay: 100, bx: 4, bz: 0, by: 99, ledge: false };
        const a = alongRail(g, 1, 0.2);
        expect(a.t).toBeCloseTo(0.25); expect(a.d).toBeCloseTo(0.2); expect(a.y).toBeCloseTo(99.75);
        expect(inRing([[0, 0], [2, 0], [2, 2], [0, 2]], 1, 1)).toBe(true);
        expect(inRing([[0, 0], [2, 0], [2, 2], [0, 2]], 3, 1)).toBe(false);
    });
});

const flat = (over: Partial<RollInput> = {}): RollInput => ({ ahead: 1, aim: 0, fast: false, slope: 0, grip: gripOf('skate', 'asphalt'), draft: false, block: 99, ...over });
const roll = (kind: 'skate' | 'long' | 'kick', s: number, i: Partial<RollInput>, r = newRoll(0)) => { for (let t = 0; t < s; t += DT) stepRoll(kind, r, flat(i), DT); return r; };

describe('rolling', () => {
    it('pushes up to its cruising speed, and a longboard faster', () => {
        expect(roll('skate', 8, {}).v).toBeCloseTo(BOARDS.skate.cruise, 0);
        expect(roll('long', 10, { grip: gripOf('long', 'asphalt') }).v).toBeGreaterThan(BOARDS.skate.cruise + 1);
    });
    it('holds still on the park slab while waiting to push', () => {
        expect(roll('kick', 5, { ahead: 0, slope: 0.04 }).v).toBe(0);
    });
    it('coasts on, slowly, and stops with a foot down', () => {
        const r = roll('skate', 8, {});
        roll('skate', 2, { ahead: 0 }, r);
        expect(r.v).toBeGreaterThan(5);
        roll('skate', 3, { ahead: -1 }, r);
        expect(r.v).toBe(0);
    });
    it('crosses a verge with a live combo and can push off from rest on any board', () => {
        for (const kind of BOARD_KINDS) for (const surface of ['grass', 'gravel']) {
            const grip = gripOf(kind, surface), r = newRoll(0, 12), c = newCombo();
            score(c, kind, 'grab');
            for (let i = 0; i < 60; i++) {
                stepRoll(kind, r, flat({ ahead: 0, grip }), DT);
                expect(quiet(c, DT)).toBe(0);
            }
            expect(r.v).toBeGreaterThan(10.5);
            expect(r.v).toBeLessThan(12);
            expect(c.mult).toBe(1);
            r.v = 0;
            for (let i = 0; i < 180; i++) stepRoll(kind, r, flat({ grip }), DT);
            expect(r.v).toBeGreaterThan(6);
        }
    });
    it('gets moving in two seconds and carries speed earned on a line', () => {
        const r = roll('skate', 2, {});
        expect(r.v).toBeGreaterThan(8.5);
        for (let i = 1; i <= 6; i++) r.v = pump('skate', r.v, i);
        expect(r.v).toBe(14);
        expect(roll('skate', 2, {}, r).v).toBeGreaterThan(13);
        expect(pump('skate', 0, 8)).toBe(0);
    });
    it('buffers one charged release across contact and expires old presses', () => {
        const pop = new PopBuffer();
        expect(pop.tick(true, 0.25, false, DT, 0.12)).toBe(false);
        expect(pop.tick(false, 0, true, 0.1, 0.12)).toBe(true);
        expect(pop.held).toBe(0.25);
        expect(pop.tick(false, 0, true, DT, 0.12)).toBe(false);
        pop.tick(true, 0.25, false, DT, 0.12);
        expect(pop.tick(false, 0, true, 0.15, 0.12)).toBe(false);
    });
    it('rolls faster down a hill, and drafting adds to it', () => {
        expect(roll('skate', 6, { ahead: 0, slope: -0.15 }).v).toBeGreaterThan(3);
        expect(roll('skate', 8, { draft: true }).v).toBeGreaterThan(BOARDS.skate.cruise * 1.1);
    });
    it('turns to where one looks, wider when fast', () => {
        const slow = newRoll(0, 2), fast = newRoll(0, 10);
        for (let i = 0; i < 20; i++) { stepRoll('skate', slow, flat({ ahead: 0, aim: 1 }), DT); stepRoll('skate', fast, flat({ ahead: 0, aim: 1 }), DT); }
        expect(slow.yaw).toBeGreaterThan(fast.yaw);
        expect(fast.yaw).toBeGreaterThan(0);
    });
    it('pops as high as the board does', () => {
        for (const k of BOARD_KINDS) {
            const v = popSpeed(k, 1, G);
            expect((v * v) / (2 * G)).toBeCloseTo(BOARDS[k].pop, 6);
        }
        expect(popSpeed('skate', 0, G)).toBeLessThan(popSpeed('skate', 1, G));
    });
});

describe('grinds', () => {
    const rail: Grindable = { ax: 0, az: 0, ay: 101, bx: 4, bz: 0, by: 101, ledge: false };
    const ledge: Grindable = { ...rail, ledge: true };
    it('catches a rail coming down onto it along its way: a 50-50', () => {
        const g = catchRail('skate', [rail], 1, 101.1, 0.1, 101.3, 5, -2, 0.3);
        expect(g).not.toBeNull();
        expect(g!.slide).toBe(false); expect(g!.dir).toBe(1);
    });
    it('a boardslide at an angle, and nothing across it or going up', () => {
        expect(catchRail('skate', [rail], 1, 101.1, 0.1, 101.3, 3, -2, 3)!.slide).toBe(true);
        expect(catchRail('skate', [rail], 1, 101.1, 0.1, 101.3, 0.2, -2, 5)).toBeNull();
        expect(catchRail('skate', [rail], 1, 101.1, 0.1, 101.0, 5, 2, 0)).toBeNull();
        expect(catchRail('skate', [rail], 1, 101.1, 1.0, 101.3, 5, -2, 0)).toBeNull();
    });
    it('longboards take ledges, not rails', () => {
        expect(catchRail('long', [rail], 1, 101.1, 0, 101.3, 5, -2, 0)).toBeNull();
        expect(catchRail('long', [ledge], 1, 101.1, 0, 101.3, 5, -2, 0)).not.toBeNull();
    });
    it('slides to the end when the balance is held', () => {
        const g = catchRail('kick', [rail], 0.5, 101.1, 0, 101.3, 6, -1, 0)!;
        let out = 'on', n = 0;
        while (out === 'on' && n++ < 600) out = stepGrind('kick', g, -g.balance, DT);
        expect(out).toBe('end');
        expect(onRail(g).x).toBeCloseTo(4, 6);
        expect(onRail(g).yaw).toBeCloseTo(-Math.PI / 2, 6);   // going +x
    });
    it('falls off when nobody holds the balance on a long rail', () => {
        const long: Grindable = { ...rail, bx: 60 };
        const g = catchRail('skate', [long], 0.5, 101.1, 0, 101.3, 8, -1, 0)!;
        let out = 'on', n = 0;
        while (out === 'on' && n++ < 2000) out = stepGrind('skate', g, 0, DT);
        expect(['fall', 'stall']).toContain(out);
    });
});

describe('tricks', () => {
    it('lands a flip that has gone round, not one half way', () => {
        const a = newAir(100);
        expect(startTrick('skate', a, 'flip', 0)).toBe(true);
        expect(a.trick).toBe('flip');
        stepAir(a, 100.5, false, TRICK_TIME.flip * 0.5);
        expect(land({ ...a, done: [] }).clean).toBe(false);
        stepAir(a, 100.5, false, TRICK_TIME.flip * (CATCH - 0.45));
        expect(land(a).clean).toBe(true);
        expect(a.done).toEqual(['flip']);
    });
    it('a longboard does no flips; A/D pick a heelflip or a shove-it', () => {
        expect(startTrick('long', newAir(0), 'flip', 0)).toBe(false);
        const a = newAir(0); startTrick('skate', a, 'flip', -1); expect(a.trick).toBe('heel');
        const b = newAir(0); startTrick('skate', b, 'flip', 1); expect(b.trick).toBe('shove');
    });
    it('counts a combo and ends it after a quiet while', () => {
        const c = newCombo();
        expect(score(c, 'skate', 'ollie')).toBe('Ollie');
        expect(score(c, 'kick', 'flip')).toBe('Tailwhip');
        expect(score(c, 'skate', 'grind', 50)).toBe('50-50');
        expect(quiet(c, 1)).toBe(0);
        expect(quiet(c, 1)).toBe((50 + 200 + 150) * 3);
        expect(c.best).toBe(1200);
    });
});

describe('the quarterpipe', () => {
    const floor = 100;
    it('rolls up from its foot, over the coping and back down, out facing the other way', () => {
        // rolling west (-x) at 8 m/s, into the curve
        const o = enterQuarter(Q, 0.1, floor, 0, -8, 0, floor)!;
        expect(o).not.toBeNull();
        expect(quarterPose(o, floor).yaw).toBeCloseTo(Math.PI / 2, 6);   // facing -x
        let top = 0, airborne = false, out = 'on', n = 0;
        while (out === 'on' && n++ < 600) {
            out = stepQuarter(o, 0, DT, G);
            const p = quarterPose(o, floor);
            top = Math.max(top, p.y);
            airborne ||= o.air;
        }
        expect(out).toBe('out');
        expect(airborne).toBe(true);
        expect(top).toBeGreaterThan(floor + 1.2 + 0.5);
        const v = rollOut(o);
        expect(v.vx).toBeGreaterThan(5);   // out east again, a little slower
    });
    it('gives a park cruise about a second and a half above the coping', () => {
        const o = enterQuarter(Q, 0, floor, 0, -BOARDS.skate.cruise * gripOf('skate', 'park').top, 0, floor)!;
        let time = 0;
        for (let n = 0; n < 300 && stepQuarter(o, 0, DT, G) === 'on'; n++) if (o.air) time += DT;
        expect(time).toBeGreaterThan(1.35);
        expect(time).toBeLessThan(1.65);
        expect(rollOut(o).vx).toBeGreaterThan(12);
    });
    it('sweeps the view smoothly through the turn at the apex', () => {
        const o = enterQuarter(Q, 0, floor, 0, -10, 0, floor)!;
        let last = 0;
        for (let n = 0; n < 300 && stepQuarter(o, 0, DT, G) === 'on'; n++) {
            if (!o.air) continue;
            const angle = quarterView(o);
            if (last) expect(Math.abs(angle - last)).toBeLessThan(0.08);
            last = angle;
        }
        expect(last).toBeCloseTo(Q.yaw);
    });
    it('too slow, it rolls back before the top', () => {
        const o = enterQuarter(Q, 0, floor, 0, -3, 0, floor)!;
        let top = 0, out = 'on', n = 0;
        while (out === 'on' && n++ < 600) { out = stepQuarter(o, 0, DT, G); top = Math.max(top, quarterPose(o, floor).y); }
        expect(out).toBe('out');
        expect(top).toBeLessThan(floor + 0.5);
    });
    it('drops in from its deck', () => {
        const d = quarterDepth(Q);
        const o = enterQuarter(Q, -d - 0.2, floor + 1.2, 0, 2, 0, floor);
        expect(o).not.toBeNull();
        let out = 'on', n = 0;
        while (out === 'on' && n++ < 600) out = stepQuarter(o!, 0, DT, G);
        expect(out).toBe('out');
        expect(rollOut(o!).vx).toBeGreaterThan(5);
    });
    it('does not take somebody walking past its foot', () => {
        expect(enterQuarter(Q, 0.1, floor, 0, 0, 3, floor)).toBeNull();
        expect(enterQuarter(Q, 2, floor, 0, -8, 0, floor)).toBeNull();
    });
});
