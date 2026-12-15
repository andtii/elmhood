import { describe, expect, it } from 'vitest';
import type { Friend, GameInfo, RosterPlayer } from '@elmhood/protocol';
import { friendRows, howFar, knownPids, strangers } from './rules.ts';

const friend = (name: string): Friend => ({ pid: `p_${name}`, name, look: '', since: 0 });
const at = (id: number, name: string, x = 0, z = 0, guest = false): RosterPlayer => ({ id, pid: `p_${name}`, name, look: '', x, z, guest });
const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1, kind: 'discgolf', board: 'nine', host: 1, hostName: '', phase: 'lobby', players: [], ready: [], max: 4, endsIn: 0, hole: -1, seats: 3, ...o } as GameInfo);

describe('the friends list', () => {
    it('puts friends in town first, and says what they do', () => {
        const rows = friendRows([friend('Bo'), friend('Ann'), friend('Cia')], [at(2, 'Cia', 100, -300), at(3, 'Ann')], [game({ players: [3], phase: 'playing', hole: 3, seats: 3 })], 9);
        expect(rows.map((r) => r.name)).toEqual(['Ann', 'Cia', 'Bo']);
        expect(rows[0]!.doing).toBe('spelar discgolf, hål 4');
        expect(rows[2]!.go).toBe('Inte inne just nu.');
    });
    it('lets you go to a friend walking about, and join one in a lobby or a round with room', () => {
        const [walking] = friendRows([friend('Bo')], [at(2, 'Bo', 10, 10)], [], 9);
        expect(walking!.go).toBe(true);
        expect(walking!.join).toBeNull();
        const [waiting] = friendRows([friend('Bo')], [at(2, 'Bo')], [game({ players: [2] })], 9);
        expect(waiting!.join?.id).toBe(1);
        expect(waiting!.doing).toBe('väntar på discgolf');
        const [full] = friendRows([friend('Bo')], [at(2, 'Bo')], [game({ players: [2, 4, 5, 6], phase: 'playing', seats: 0, hole: 1 })], 9);
        expect(full!.join).toBeNull();
        expect(full!.go).toBe('Hen spelar just nu.');
        // not while we are in a game ourselves
        const [busy] = friendRows([friend('Bo')], [at(2, 'Bo')], [game({ players: [2] }), game({ id: 2, players: [9] })], 9);
        expect(busy!.join).toBeNull();
        // kurragömma under way: hidden, and not to be joined
        const [hiding] = friendRows([friend('Bo')], [at(2, 'Bo')], [game({ kind: 'kurragomma', board: '', phase: 'seeking', players: [2], seats: 0 })], 9);
        expect(hiding!.doing).toBe('leker kurragömma');
        expect(hiding!.go).toBe('Hen spelar just nu.');
    });
    it('lists the others online we have nothing with yet, guests too, nearest first', () => {
        const roster = [at(1, 'Me'), at(2, 'Bo', 50, 0), at(3, 'Ann', 10, 0), at(4, 'Gus', 5, 0, true), at(5, 'Cia', 20, 0)];
        const us = { id: 1, pid: 'p_Me' };
        const known = knownPids({ friends: [friend('Cia')], incoming: [], outgoing: [], blocked: [] });
        expect(strangers(roster, us, known, '', 0, 0).map((p) => p.name)).toEqual(['Gus', 'Ann', 'Bo']);
        expect(strangers(roster, us, known, 'bo', 0, 0).map((p) => p.name)).toEqual(['Bo']);
        // a load test's players are nobody to make friends with
        expect(strangers([...roster, { ...at(50, 'Test 1'), test: true }], us, known, '', 0, 0).map((p) => p.name)).toEqual(['Gus', 'Ann', 'Bo']);
        // a server without accounts: nobody has a public id, and we aren't in our own list
        const bare = roster.map((p) => ({ ...p, pid: '' }));
        expect(strangers(bare, { id: 1, pid: '' }, new Set(), '', 0, 0).map((p) => p.name)).toEqual(['Gus', 'Ann', 'Cia', 'Bo']);
    });
    it('says how far and which way', () => {
        expect(howFar(0, 0, 0, -350)).toBe('350 m norrut');
        expect(howFar(0, 0, 1500, 0)).toBe('1,5 km österut');
        expect(howFar(0, 0, 5, 5)).toBe('här');
    });
});
