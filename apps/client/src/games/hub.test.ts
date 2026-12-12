import { describe, expect, it } from 'vitest';
import type { Board, GameInfo } from '@elmhood/protocol';
import { groupGoal, groupLine, groupsOf, joinWord, nearestBoard, nextStep, playersIn, teeGoal, within, yawTo, type Pending } from './hub.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1048576, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 3, away: [], ...o });
const nine: Board = {
    id: 'nine', kind: 'discgolf', name: 'Discgolf', x: -30, z: 0,
    holes: [{ n: 1, par: 3, length: 50, tee: { x: 0, z: 0 }, basket: { x: 0, z: -50 } }, { n: 2, par: 3, length: 40, tee: { x: 0, z: -60 }, basket: { x: 40, z: -60 } }],
};
const pending = (o: Partial<Pending>): Pending => ({ action: 'play', kind: 'discgolf', board: 'nine', goal: teeGoal(nine), began: 0, jumped: 0, there: 0, sent: 0, ...o });

describe('the games hub', () => {
    it('sends "Spela nu" to the first tee, facing the basket', () => {
        const g = teeGoal(nine);
        expect([g.x, g.z]).toEqual([0, 0]);
        expect(g.yaw).toBeCloseTo(0);                                     // north is −z: yaw 0
        expect(yawTo(0, -60, 40, -60)).toBeCloseTo(-Math.PI / 2);         // east
        expect(within(g, 1.5, 2)).toBe(true);
        expect(within(g, 6, 8)).toBe(false);                              // 10 m off: jumped onto the tee
        expect(within(g, -30, 0)).toBe(false);                            // the board is 30 m off
    });
    it('joins a group where it is', () => {
        expect(groupGoal(game({}), nine, null)).toMatchObject({ x: -30, z: 0 });                         // waiting: its board
        expect(groupGoal(game({ phase: 'playing', hole: 1 }), nine, null)).toMatchObject({ x: 0, z: -60 }); // the hole it plays
        expect(groupGoal(game({ kind: 'kurragomma', board: '' }), undefined, { x: 5, z: 6 })).toMatchObject({ x: 5, z: 6 });
        expect(groupGoal(game({ kind: 'kurragomma', board: '' }), undefined, null)).toBeNull();
    });
    it('lists the groups one can join first, and counts who plays', () => {
        const list = [
            game({ id: 1, phase: 'playing', hole: 4, players: [1, 2, 3, 4], seats: 0 }),
            game({ id: 2, phase: 'playing', hole: 2, players: [5], seats: 3 }),
            game({ id: 3, players: [6, 7], seats: 2 }),
            game({ id: 4, phase: 'over', players: [8], seats: 0 }),
            game({ id: 5, kind: 'kurragomma', board: '', players: [9, 10] }),
        ];
        expect(groupsOf(list, 'discgolf').map((g) => g.id)).toEqual([3, 2, 1]);
        expect(playersIn(list, 'discgolf')).toBe(7);
        expect(playersIn(list, 'kurragomma')).toBe(2);
        expect(groupLine(list[0]!, 4)).toBe('Hål 5 · 4 av 4');
        expect(groupLine(list[2]!, 4)).toBe('Väntar · 2 av 4');
        expect(joinWord(list[0]!)).toBe('Pågår');
        expect(joinWord(list[1]!)).toBe('Hoppa in');
        expect(joinWord(list[2]!)).toBe('Gå med');
        expect(nearestBoard('discgolf', 0, 0, [nine, { ...nine, id: 'far', x: 900 }])?.id).toBe('nine');
        expect(nearestBoard('kurragomma', 0, 0, [nine])).toBeNull();
    });
    it('jumps, stands a moment, then asks; never twice, and gives up in time', () => {
        expect(nextStep(pending({}), 0, 500, 500, false)).toBe('jump');
        expect(nextStep(pending({}), 0, 1, 1, false)).toBe('send');                       // already at the tee
        expect(nextStep(pending({ jumped: 10 }), 100, 500, 500, true)).toBe('wait');      // on the way
        expect(nextStep(pending({ jumped: 10 }), 100, 1, 1, true)).toBe('wait');          // landing
        expect(nextStep(pending({ jumped: 10, there: 200 }), 400, 1, 1, false)).toBe('wait');
        expect(nextStep(pending({ jumped: 10, there: 200 }), 1000, 1, 1, false)).toBe('send');
        expect(nextStep(pending({ jumped: 10, there: 200, sent: 1000 }), 1100, 1, 1, false)).toBe('wait');
        expect(nextStep(pending({ goal: null }), 0, 500, 500, false)).toBe('send');        // made where you stand
        expect(nextStep(pending({}), 25000, 500, 500, false)).toBe('late');
    });
});
