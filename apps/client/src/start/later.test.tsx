import { component, render } from 'sigx';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// the frame loop: only which turn each asked for
const turns = vi.hoisted(() => [] as [string, number][]);
vi.mock('@sigx/three', () => ({ useFrame: (_: unknown, o: { priority: number }) => { turns.push(['', o.priority]); } }));

type Parts = typeof import('../Rest.tsx');
let later: typeof import('./later.tsx'), standing: typeof import('./standing.ts'), timing: typeof import('../meter/timing.ts');
let root: HTMLElement;
const part = (name: string) => component(() => { timing.useTimedFrame(name, () => {}); turns.at(-1)![0] = name; return () => <i>{name}</i>; });
const parts = () => ({ Boat: part('Boat'), Menu: part('Menu'), Help: part('Help') }) as unknown as Parts;
const Core = component(() => { timing.useTimedFrame('core', () => {}); turns.at(-1)![0] = 'core'; return () => <b>core</b>; });

beforeEach(async () => {
    vi.resetModules(); vi.useFakeTimers(); turns.length = 0;
    later = await import('./later.tsx'); standing = await import('./standing.ts'); timing = await import('../meter/timing.ts');
    root = document.body.appendChild(document.createElement('div'));
    const { Late, Turn } = later;
    render(<div><Turn n={-1} /><Late of="Boat" before /><Turn n={0} /><Late of="Menu" /><Core /><Late of="Help" /></div>, root);
});
afterEach(() => { render(null as never, root); root.remove(); vi.useRealTimers(); });

it('asks for the parts when the player stands, once, and puts each in its own place', async () => {
    const load = vi.fn(async () => parts());
    later.restWhenStanding(load); later.restWhenStanding(load);
    await vi.advanceTimersByTimeAsync(1000);
    expect(load).not.toHaveBeenCalled();
    expect(root.textContent).toBe('core');
    standing.stands();
    await vi.advanceTimersByTimeAsync(1000);
    expect(load).toHaveBeenCalledTimes(1);
    expect(root.textContent).toBe('BoatMenucoreHelp');
});

it('what stands before the player still runs before them each frame, though it came later', async () => {
    later.restWhenStanding(async () => parts());
    standing.stands();
    await vi.advanceTimersByTimeAsync(1000);
    expect(Object.fromEntries(turns)).toEqual({ core: 0, Boat: -1, Menu: 0, Help: 0 });
    expect(timing.frameTurn.now).toBe(0);
});

it('makes them a few at a time', async () => {
    let t = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (t += 4));   // each one takes long
    later.restWhenStanding(async () => parts());
    standing.stands();
    await vi.advanceTimersByTimeAsync(0);
    expect(root.textContent).toBe('Boatcore');
    await vi.advanceTimersByTimeAsync(100);
    expect(root.textContent).toBe('BoatMenucoreHelp');
});

it('asks again when their file did not come', async () => {
    const load = vi.fn(async () => parts()).mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module: /Rest.js'));
    later.restWhenStanding(load);
    standing.stands();
    await vi.advanceTimersByTimeAsync(9000);
    expect(root.textContent).toBe('core');
    await vi.advanceTimersByTimeAsync(2000);
    expect(root.textContent).toBe('BoatMenucoreHelp');
});

it('a key of theirs pressed before they are here is pressed again when they are: the last one', async () => {
    const press = (code: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    later.restWhenStanding(async () => parts());
    press('KeyT'); press('KeyM'); press('KeyW');
    const heard: string[] = [], hear = (e: KeyboardEvent) => heard.push(e.code);
    addEventListener('keydown', hear);
    standing.stands();
    await vi.advanceTimersByTimeAsync(1000);
    expect(heard).toEqual(['KeyM']);
    press('KeyT');
    await vi.advanceTimersByTimeAsync(1000);
    expect(heard).toEqual(['KeyM', 'KeyT']);
    removeEventListener('keydown', hear);
});

it('a button of theirs waits for them, and Esc takes it back', async () => {
    const a = vi.fn(), b = vi.fn();
    later.restWhenStanding(async () => parts());
    later.whenHere(a);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    standing.stands();
    await vi.advanceTimersByTimeAsync(1000);
    later.whenHere(b);
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([0, 1]);
});
