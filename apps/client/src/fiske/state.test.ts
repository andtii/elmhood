import { afterEach, expect, test, vi } from 'vitest';

let reply: (p: number) => void = () => {};
vi.mock('../arcade/top.ts', () => ({
    bestOf: () => null, followTop: () => {}, refreshTop: () => {},
    sendScore: vi.fn(() => new Promise<number>((r) => { reply = r; })),
}));
vi.mock('../arcade/store.ts', () => ({ bests: () => ({}), keepBest: () => true }));
vi.mock('../account/members.ts', () => ({ isHeldBack: () => false }));

const { AGAIN_MS, fiske, fiskePress, fishTick, gameOver, startFishing, stopFishing } = await import('./state.ts');
const { SPOTS } = await import('./spots.ts');
const { newRound } = await import('./game.ts');

afterEach(() => { stopFishing(); vi.restoreAllMocks(); });
const over = () => ({ ...newRound(1), phase: 'over' as const, t: 60, score: 135, caught: 6 });

test('the place on the top list shows for the round it was sent for', async () => {
    startFishing(SPOTS[0]!);
    fiske.round = over();
    const sent = gameOver(fiske.round);
    reply(3);
    await sent;
    expect(fiske.place).toBe(3);
});

test('a place that comes back after a new round was cast is not shown on it', async () => {
    startFishing(SPOTS[0]!);
    fiske.round = over();
    const sent = gameOver(fiske.round);
    startFishing(SPOTS[0]!);
    reply(2);
    await sent;
    expect(fiske.place).toBe(0);
});

test('after the end a pull casts anew only after a moment', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    startFishing(SPOTS[0]!);
    const first = fiske.n;
    fiske.round = { ...newRound(1), t: 59.99 };
    fishTick(); now += 50; fishTick();          // the minute runs out
    expect(fiske.round!.phase).toBe('over');
    now += 100; fiskePress.pull = true; fishTick();
    expect(fiske.n).toBe(first);                 // too soon: the result stays
    expect(fiske.again).toBe(false);
    now += AGAIN_MS; fiskePress.pull = true; fishTick();
    expect(fiske.n).toBe(first + 1);
    expect(fiske.round!.phase).toBe('wait');
});
