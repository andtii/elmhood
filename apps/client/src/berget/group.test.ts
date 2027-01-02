import { expect, test } from 'vitest';
import { playerRide } from '@elmhood/protocol';
import { called, clear, COUNT, crew, groups, hearPart, inTown, line, MOST, order, push, RACES, short, slot, TO_TOWN, until, WAIT, type Member, type Part } from './group.ts';
import { heard, hearAll, told, type Mate, type Net } from './live.ts';
import { lobby, results, whose } from './lobby.ts';
import { makeWorld } from './features.ts';
import { over, COURSES } from './race.ts';
import { DT, newRider, NO_INPUT, step, type Event } from './sim.ts';
import { makeField } from './terrain.ts';

const w = makeWorld(makeField());
const part = (o: Partial<Part> = {}): Part => ({ id: 77, since: 1000, ready: false, course: 0, go: 0, time: 0, ...o });
const who = (id: number, o: Partial<Part> = {}, z = 0): Member => ({ id, name: `N${id}`, me: false, board: false, part: part(o), z });
/** What another page hears of these. */
function hear(list: [number, Part | null, number?][]): Map<number, Mate> {
    const net: Net = { online: () => true, me: () => 1, *others() { for (const [id, p, z] of list) yield { id, pid: `p${id}`, name: `N${id}`, samples: [{ t: 5000, e: { ride: playerRide(told(newRider(w, 'ski', 0, z ?? 90), 0, 1000, false, p)) } }] }; } };
    const all = new Map<number, Mate>(); hearAll(w, all, net); return all;
}

test('one\'s part goes along with the ride, through the server, and is heard as it was', () => {
    const r = newRider(w, 'ski', -812.34, 1903.21, -3.1), p = part({ id: 999999, since: 999999999, ready: true, course: 3, go: 999999998, time: -1 });
    Object.assign(r, { vx: -22.1, vy: -9.5, vz: 31.4, spin: -9.42, flip: 6.28, score: 1234567, air: true, grab: 4, y: 412.3 });
    const s = told(r, 1, 999999999, true, p); expect(playerRide(s)).toBe(s); expect(heard(s, 0)!.part).toEqual(p); expect(heard(told(r, 1, 5, true), 0)!.part).toBeNull();
    for (const bad of [[0, 1, 0, 0, 0, 0], [5, 1, 2, 0, 0, 0], [5, 1, 0, RACES.length, 0, 0], [5, 1, 0, 0, -4, 0], [5, 1, 0, 0, 0, -2], [5, 1, 0, 0, 0]]) expect(hearPart(bad), String(bad)).toBeNull();
    expect(heard(`${told(r, 1, 5, true)},1,2`, 0)).toBeNull();
});
test('the one who has been in it longest leads, and the next when they leave', () => {
    const list: [number, Part | null][] = [[4, part({ since: 3000 })], [9, part({ since: 1000 })], [5, part({ since: 2000 })], [6, part({ id: 8 })], [7, null]];
    expect(crew(77, hear(list).values(), null, 0).map((m) => m.id)).toEqual([9, 5, 4]); expect(crew(77, hear(list.filter(([i]) => i !== 9)).values(), null, 0)[0]!.id).toBe(5);
    expect(groups([...hear(list).values()], 0).map((g) => g.length)).toEqual([1, 3]);
    // (also when the short clock has just begun anew)
    expect(crew(77, hear([[1, part({ since: 40 })], [2, part({ since: 999999000 })]]).values(), null, 0)[0]!.id).toBe(2);
});
test('the leader\'s start is heard by all, once, and not by one who comes late', () => {
    const now = 1_798_000_000_000, go = short(now + COUNT), all = [who(9, { go }), who(5)];
    expect(Math.round(until(go, now))).toBe(COUNT); expect(called(all, part(), now + 200)).toBe(go); expect(called(all, part({ go }), now + 200)).toBe(0); expect(called(all, part(), now + 30000)).toBe(0); expect(called([who(9)], part(), now)).toBe(0);
    // another than the leader says nothing for the group
    expect(called([who(9), who(5, { go })], part(), now)).toBe(0);
});
test('who is first: the finished by time, then the farthest down, last who gave up', () => {
    const go = 500, l = order([who(1, { go, time: -1 }), who(2, { go }, 300), who(3, { go, time: 6200 }), who(4, { go }, 700), who(5, { go, time: 6100 }), who(6, { go: 3 })], go);
    expect(l.map((m) => m.id)).toEqual([5, 3, 4, 2, 1]); expect(order([who(1)], 0)).toEqual([]);
});
test('there is room for the whole row before every start, on the way through its arch', () => {
    for (let c = 0; c < RACES.length; c++) {
        expect(clear(w, c), RACES[c]!.name).toBe(true); const at = Array.from({ length: MOST }, (_, i) => slot(c, i)), l = line(c); expect(Math.hypot(at[0]!.x - l.x, at[0]!.z - l.z)).toBeLessThan(0.01);
        for (let i = 0; i < MOST; i++) for (let j = 0; j < i; j++) expect(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.z - at[j]!.z)).toBeGreaterThan(1.5);
        if (c !== TO_TOWN) for (const p of at) expect(over(COURSES[c]!.gates[0]!, p.x, p.z, p.x + Math.sin(p.yaw) * 5, p.z + Math.cos(p.yaw) * 5)).toBe(1);
    }
    expect(inTown(line(TO_TOWN).z)).toBe(false);
});
test('off with W held, straight or towards the first gate, nobody falls at the start', () => {
    for (let c = 0; c < RACES.length; c++) for (const gear of ['ski', 'board'] as const) for (let i = 0; i < MOST; i++) {
        const s = slot(c, i), r = newRider(w, gear, s.x, s.z, s.yaw), ev: Event[] = [], q = COURSES[c]?.gates[1]; push(w, r);
        for (let t = 0; t < 2.5; t += DT) step(w, r, { ...NO_INPUT, lean: 1, steer: q ? Math.max(-1, Math.min(1, 2 * (Math.atan2(r.vx, r.vz) - Math.atan2(q.x - r.x, q.z - r.z)))) : 0 }, ev);
        expect(ev.filter((e) => e.type === 'crash'), `${RACES[c]!.name} ${gear} ${i}`).toEqual([]);
        const p = slot(c, i, WAIT); expect(w.near(p.x, p.z).every((o) => Math.hypot(o.x - p.x, o.z - p.z) > o.r + 0.4), `${c} ${i}`).toBe(true);
    }
});
test('the screen: the leader starts, the others say they are ready, a name is only a name', () => {
    const clock = (t: number) => t.toFixed(1), me = { ...who(1, { since: 1 }), me: true }, two = { ...who(2, { since: 2, ready: true }), name: '<b>Eva' };
    const mine = lobby([me, two], 0, clock, true); expect(mine).toContain('data-do="start"'); expect(mine).toContain('Alla är redo'); expect(mine).not.toContain('<b>Eva'); expect(mine).not.toContain('data-do="ready"');
    const theirs = lobby([{ ...two, name: 'Lars' }, me], 0, clock, true); expect(theirs).toContain('Lars grupp'); expect(theirs).toContain('Väntar på att Lars startar'); expect(theirs).toContain('data-do="ready"'); expect(theirs).not.toContain('data-do="start"'); expect(theirs).not.toContain('data-do="race"');
    expect(whose('Anna')).toBe('Annas grupp'); expect(results([who(1, { go: 5, time: 6123 }), who(2, { go: 5 })], 5, clock)).toContain('Loppet pågår');
});
