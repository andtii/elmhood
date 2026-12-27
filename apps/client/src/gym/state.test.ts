import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let reply: (p: number) => void = () => {};
vi.mock('../arcade/top.ts', () => ({ bestOf: () => null, followTop: () => {}, refreshTop: () => {}, sendScore: vi.fn(() => new Promise<number>((r) => { reply = r; })) }));
vi.mock('./sound.ts', () => ({ gymSound: () => {}, leapSound: () => {}, hopSound: () => {} }));
vi.mock('../arcade/store.ts', () => ({ bests: () => ({}), keepBest: () => true }));
const others = vi.hoisted(() => ({ list: [] as { x: number; z: number; first: boolean }[] }));
vi.mock('../net/others.ts', () => ({ othersIn: () => others.list }));
vi.mock('../account/members.ts', () => ({ isHeldBack: () => false }));

const { AGAIN_MS, gym, gymAnim, gymTick, keys, now, over, startGym, stopGym, taps } = await import('./state.ts');
const { LANES } = await import('./place.ts');
const { takeWish, wishGym } = await import('./wish.ts');

let clock = 1000;
now.hud = true;
beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => clock); });
afterEach(() => { stopGym(); vi.restoreAllMocks(); });
const frames = (s: number) => { for (let i = 0; i < s * 50; i++) { clock += 20; gymTick(); } };

test('a whole pass runs by the clock to its result, and a press begins anew only after a moment', () => {
    startGym();
    const n = gym.n;
    expect(gymAnim()).toBe('gym-hop');
    while (gym.phase !== 'over') frames(0.1);
    expect(gym.station).toBe(3);
    taps.act = true; clock += 20; gymTick();
    expect(gym.n).toBe(n);                       // too soon: the result stays
    frames(AGAIN_MS / 1000 + 0.1);
    taps.act = true; clock += 20; gymTick();
    expect(gym).toMatchObject({ n: n + 1, phase: 'ready', score: 0 });
});
test('of two who began at the same moment the one last in town takes another place, the first stays', () => {
    startGym(); expect(now.lane).toBe(0);
    others.list = [{ ...LANES[0]!.bar, first: false }]; frames(1.5); expect(now.lane).toBe(0);
    others.list = [{ ...LANES[0]!.bar, first: true }]; frames(1.5); expect(now.lane).toBe(1);
    others.list = [];
});
test('it waits for the HUD', () => {
    now.hud = false; startGym(); frames(5); expect(now.run!.clock).toBe(0);
    now.hud = true; frames(1); expect(now.run!.clock).toBeGreaterThan(0.9);
});
test('a quick tap between two frames counts, and leaving lets go of everything', () => {
    startGym();
    frames(4); keys.act = true; keys.left = true;
    stopGym();
    expect([keys.act, keys.left, gym.on, now.run]).toEqual([false, false, false, null]);
});
test('the place on the top list shows only for the pass it was sent for', async () => {
    startGym();
    now.run!.score = 300;
    const sent = over(now.run!);
    startGym();
    reply(2);
    await sent;
    expect(gym.place).toBe(0);
    now.run!.score = 300;
    const again = over(now.run!);
    reply(3);
    await again;
    expect(gym.place).toBe(3);
});
test('Spela from afar begins one pass once there, unless it takes too long', () => {
    expect(takeWish()).toBe(false);
    wishGym(); expect(takeWish()).toBe(true); expect(takeWish()).toBe(false);
    wishGym(); clock += 60_000; expect(takeWish()).toBe(false);
});
