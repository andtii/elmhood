import { describe, expect, it } from 'vitest';
import type { Board, GameInfo } from '@elmhood/protocol';
import { boardGoal, freeBoard, groupGoal, joinWord, nearestBoard, nextStep, playersIn, TABLE_STAND, teeGoal, within, yawTo, type Pending } from './hub.ts';
import { toTable } from '../pool/frame.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1048576, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 3, away: [], ...o });
const nine: Board = {
    id: 'nine', kind: 'discgolf', name: 'Discgolf', x: -30, z: 0,
    holes: [{ n: 1, par: 3, length: 50, tee: { x: 0, z: 0 }, basket: { x: 0, z: -50 } }, { n: 2, par: 3, length: 40, tee: { x: 0, z: -60 }, basket: { x: 40, z: -60 } }],
};
const pending = (o: Partial<Pending>): Pending => ({ action: 'play', kind: 'discgolf', board: 'nine', goal: teeGoal(nine), began: 0, jumped: 0, there: 0, sent: 0, ...o });

describe('the games hub', () => {
    it('a game at a table in a cellar jumps to the table, on the cellar\'s floor, not to the board on the street above', () => {
        // Two Guys' shuffleboard: its board's point lies over the cellar; a jump there landed on the street
        const shuf: Board = { id: 'shuf', kind: 'shuffleboard', name: 'S', x: 290.17, z: -303.05, table: { x: 290.17, y: 140.29, z: -303.05, yaw: -0.361, length: 4.3, width: 0.75 } };
        const now = () => shuf.table!, g = teeGoal(shuf, now);
        expect(g.y!()).toBe(140.29);                                        // the cellar's floor, not the ground
        const [tx, ty] = toTable(shuf.table!, g.x, g.z);
        expect(tx).toBeCloseTo(0, 6);
        expect(ty).toBeCloseTo(-4.3 / 2 - TABLE_STAND, 6);               // behind the head, where the pucks are thrown from
        expect(Math.max(Math.abs(tx) - 0.4, Math.abs(ty) - 4.3 / 2)).toBeLessThan(1.8);   // within shuffleboard's reach
        expect(g.yaw).toBeCloseTo(yawTo(g.x, g.z, 290.17, -303.05), 6);  // facing along the table
        expect(boardGoal(shuf, now)).toMatchObject({ x: g.x, z: g.z, yaw: g.yaw, near: g.near });
        expect(boardGoal(shuf, now).y!()).toBe(140.29);
        expect(groupGoal(game({ kind: 'shuffleboard', board: 'shuf' }), shuf, null, now)).toMatchObject({ x: g.x, z: g.z, yaw: g.yaw, near: g.near });
        expect(groupGoal(game({ kind: 'shuffleboard', board: 'shuf' }), shuf, null, now)!.y!()).toBe(140.29);
        // standing on the street over it is not being there, nor is 3 m off in the cellar (no puck within reach)
        expect(within(g, g.x, g.z, 143.5)).toBe(false);
        expect(within(g, g.x, g.z, 140.29)).toBe(true);
        expect(within(g, g.x + 3, g.z, 140.29)).toBe(false);
        const p: Pending = { action: 'play', kind: 'shuffleboard', board: 'shuf', goal: g, began: 0, jumped: 0, there: 0, sent: 0 };
        expect(nextStep(p, 0, g.x, g.z, false, 143.5)).toBe('jump');
        expect(nextStep(p, 0, g.x, g.z, false, 140.29)).toBe('send');
        // a board without a table (or one outdoors: no table given) goes to the board as before
        expect(boardGoal(shuf)).toMatchObject({ x: 290.17, z: -303.05, near: 10 });
        expect(boardGoal(shuf).y).toBeUndefined();
    });

    it('sends "Spela nu" to the first tee, facing the basket', () => {
        const g = teeGoal(nine);
        expect([g.x, g.z]).toEqual([0, 0]);
        expect(g.yaw).toBeCloseTo(0);                                     // north is −z: yaw 0
        expect(yawTo(0, -60, 40, -60)).toBeCloseTo(-Math.PI / 2);         // east
        expect(within(g, 1.5, 2)).toBe(true);
        expect(within(g, 6, 8)).toBe(false);                              // 10 m off: jumped onto the tee
        expect(within(g, -30, 0)).toBe(false);                            // the board is 30 m off
    });
    it('faces along the mat toward the first bend for both a new round and a group', () => {
        const bent = { ...nine, holes: [{ ...nine.holes![0]!, via: [{ x: 10, z: 0 }, { x: 20, z: -30 }] }] };
        expect(teeGoal(bent).yaw).toBeCloseTo(-Math.PI / 2);
        expect(groupGoal(game({ phase: 'playing', hole: 0 }), bent, null)?.yaw).toBeCloseTo(-Math.PI / 2);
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
        expect(playersIn(list, 'discgolf')).toBe(7);
        expect(playersIn(list, 'kurragomma')).toBe(2);
        expect(joinWord(list[0]!)).toBe('Pågår');
        expect(joinWord(list[1]!)).toBe('Hoppa in');
        expect(joinWord(list[2]!)).toBe('Gå med');
        expect(nearestBoard('discgolf', 0, 0, [nine, { ...nine, id: 'far', x: 900 }])?.id).toBe('nine');
        expect(nearestBoard('kurragomma', 0, 0, [nine])).toBeNull();
    });
    it('sends nobody to a taken lane beside a free one', () => {
        const lane = (n: number, hall = 'oak'): Board => ({ id: `lane-${n}`, kind: 'bowling', name: `Bana ${n}`, x: n * 2, z: 0, table: { x: n * 2, y: 0, z: 9, yaw: 0, length: 19, width: 1, hall } });
        const lanes = [lane(1), lane(2), lane(3), lane(40, 'elsewhere')], on = (n: number, phase: GameInfo['phase'] = 'playing') => game({ kind: 'bowling', board: `lane-${n}`, phase });
        const pick = (games: GameInfo[], asked?: Board) => freeBoard('bowling', 0, 0, lanes, games, asked)?.id;
        expect(pick([])).toBe('lane-1');
        expect(pick([on(1)])).toBe('lane-2');
        expect(pick([on(1, 'counting'), on(2)])).toBe('lane-3');
        expect(pick([on(1, 'lobby')])).toBe('lane-1');                        // they only wait there
        expect(pick([on(1), on(2), on(3), on(40)])).toBe('lane-1');           // all taken: the server says so
        // at a lane: that one, else a free one beside it, never one in another house
        expect(pick([on(1)], lanes[1])).toBe('lane-2');
        expect(pick([on(2)], lanes[1])).toBe('lane-1');
        expect(pick([on(1), on(2), on(3)], lanes[1])).toBe('lane-2');
        // many games at a time at a disc golf board
        expect(freeBoard('discgolf', 0, 0, [nine], [game({ phase: 'playing' })])?.id).toBe('nine');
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
