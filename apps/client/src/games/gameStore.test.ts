import { beforeEach, expect, test, vi } from 'vitest';
import type { PoolCard } from '@elmhood/protocol';
import { atMyTable, gameStore, gameWire, onGameRefused } from './gameStore.ts';
import { play } from './state.ts';

const a = gameStore<PoolCard>()({ power: 0 }), b = gameStore<PoolCard>()({ power: 0 });
let now = 100000;
beforeEach(() => {
    now += 60000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    for (const s of [a, b]) { s.state.note = ''; s.state.noteUntil = 0; }
});

test('the server\'s no is told in the game that sent something just before, for three seconds', () => {
    const sent: unknown[] = [];
    gameWire.send = (m) => { sent.push(m); };
    a.send({ type: 'game', action: 'leave' });
    expect(sent.length).toBe(1);
    now += 2900;
    onGameRefused('nej');
    expect([a.state.note, a.state.noteUntil, b.state.note]).toEqual(['nej', now + 3000, '']);
    a.state.note = '';
    now += 200;
    onGameRefused('nej');
    expect(a.state.note).toBe('');
});

test('each game has a state of its own', () => {
    a.state.power = 1;
    a.note('hej');
    expect([b.state.power, b.state.note, a.state.noteUntil]).toEqual([0, '', now + 2600]);
});

test('a table\'s card is mine while I play at it', () => {
    const c = { game: 7, over: false, seats: [{ id: 3 }] };
    play.myId = 3;
    play.games = [{ id: 7, phase: 'playing', players: [3] }] as unknown as typeof play.games;
    expect(atMyTable(c)).toBe(c);
    expect(atMyTable({ ...c, over: true })).toBe(null);
    expect(atMyTable({ ...c, seats: [{ id: 4 }] })).toBe(null);
    expect(atMyTable({ ...c, game: 8 })).toBe(null);
    expect(atMyTable(null)).toBe(null);
});
