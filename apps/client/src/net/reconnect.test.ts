// Coming back to the game server, by itself: how soon after each way of being turned away or cut off. The real net.ts against
// a made-up socket and /api/join. (Issue #861: a page older than the server came back every second for ever, and said nothing.)
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ServerMessage } from '@elmhood/protocol';

class Socket {
    static OPEN = 1;
    static all: Socket[] = [];
    readyState = 1;
    said: string[] = [];
    onopen?: () => void; onclose?: () => void; onmessage?: (e: { data: string }) => void;
    constructor() { Socket.all.push(this); }
    send(s: string) { this.said.push(s); }
    close() { if (this.readyState !== 1) return; this.readyState = 3; this.onclose?.(); }
}
type Error = Extract<ServerMessage, { type: 'error' }>;
const welcome: ServerMessage = { type: 'welcome', id: 7, tickHz: 15, pid: 'p_a', name: 'Ann' } as ServerMessage;
let join: () => Response, joins = 0;
const snapshot = { type: 'snapshot', t: 0, entities: [], games: [] } as unknown as ServerMessage;
const token = () => new Response(JSON.stringify({ token: 't', name: 'Ann', pid: 'p_a', look: '' }), { status: 200 });

beforeEach(() => {
    vi.resetModules();   // (net.ts keeps its wait in the module)
    vi.useFakeTimers();
    Socket.all = []; joins = 0; join = token;
    vi.stubGlobal('WebSocket', Socket);
    vi.stubGlobal('fetch', async (u: string) => { if (String(u).endsWith('/join')) joins++; return join(); });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Plays for `s` seconds against a server that does `answer` to each socket; the seconds between the tries. */
async function tries(s: number, answer: (w: Socket, n: number) => void) {
    const { connect } = await import('./net.ts'), { newVersion } = await import('../version/watch.ts');
    const at: number[] = [], t0 = Date.now();
    void connect('Ann');
    let done = 0;
    while (Date.now() - t0 < s * 1000) {
        await vi.advanceTimersByTimeAsync(50);
        for (; done < Socket.all.length; done++) { at.push(Date.now()); answer(Socket.all[done]!, done); }
    }
    return { gaps: at.slice(1).map((t, i) => Math.round((t - at[i]!) / 1000)), newVersion };
}
const say = (w: Socket, m: ServerMessage) => w.onmessage?.({ data: JSON.stringify(m) });
/** The server lets us in the door, says why not, and closes. */
const refuses = (message: string, code?: Error['code']) => (w: Socket) => { w.onopen?.(); say(w, { type: 'error', message, ...(code ? { code } : {}) }); w.close(); };

it('a page older than the server stops, and says that it has to be loaded again', async () => {
    const { gaps, newVersion } = await tries(120, (w) => { w.onopen?.(); say(w, { type: 'error', message: 'protocol 9 required, got 6: reload the page', code: 'version' }); });
    expect(gaps).toEqual([]);
    expect(Socket.all[0]!.readyState).toBe(3);   // (it hangs up itself: the server would hold it a while)
    expect(newVersion).toMatchObject({ on: true, must: true });
});

it.each([
    ['a page newer than the server (a deploy under way)', 'protocol 5 required, got 6: reload the page', undefined],
    ['a token that isn\'t taken', 'bad signature', 'auth'],
    ['a player held out by a moderator', 'put out by a moderator', 'auth'],
    ['anything else before the welcome', 'something new', undefined],
] as const)('%s: longer and longer between the tries', async (_, message, code) => {
    const { gaps, newVersion } = await tries(62, refuses(message, code));
    expect(gaps).toEqual([1, 2, 4, 8, 15, 15, 15]);
    expect(newVersion.on).toBe(false);
});

it('no server there: longer and longer too', async () => {
    expect((await tries(32, (w) => w.close())).gaps).toEqual([1, 2, 4, 8, 15]);
});

it('/api/join too busy: longer and longer too', async () => {
    join = () => new Response('{"error":"För många försök"}', { status: 429 });
    await tries(32, () => {});
    expect([joins, Socket.all.length]).toEqual([6, 0]);
});

it('a ban said by /api/join ends it', async () => {
    join = () => new Response('{"error":"Du är avstängd"}', { status: 403 });
    await tries(60, () => {});
    expect([joins, Socket.all.length]).toEqual([1, 0]);
});

it('after a restart of the server it is back within a second, every time it was in', async () => {
    const { gaps } = await tries(100, (w) => { w.onopen?.(); say(w, welcome); const talks = setInterval(() => say(w, snapshot), 2000); setTimeout(() => { clearInterval(talks); w.close(); }, 20_000); });
    expect(gaps).toEqual([21, 21, 21, 21]);
});

it('a line that dies without a word: some seconds of silence and it takes another, and what the old one says late is nothing', async () => {
    const { gaps } = await tries(60, (w, n) => {
        w.onopen?.(); say(w, { ...welcome, id: 7 + n } as ServerMessage);
        // the first dies after 10 s, the second lives
        const talks = setInterval(() => say(w, snapshot), 2000);
        if (n === 0) setTimeout(() => { clearInterval(talks); w.close = () => {}; }, 10_000);
    });
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toBeGreaterThanOrEqual(15);
    expect(gaps[0]).toBeLessThanOrEqual(22);
    const { hud } = await import('../state.ts');
    Socket.all[0]!.onclose?.();
    expect(hud.connected).toBe(true);
});
it('on another network it looks sooner, and while it waits to try again it doesn\'t wait any longer', async () => {
    let up = false;
    setTimeout(() => { window.dispatchEvent(new Event('online')); }, 12_000);
    const { gaps } = await tries(40, (w, n) => {
        w.onopen?.(); say(w, welcome);
        const talks = setInterval(() => say(w, snapshot), 2000);
        if (n === 0) setTimeout(() => { clearInterval(talks); w.close = () => {}; }, 11_000); else up = true;
    });
    expect(up).toBe(true);
    expect(gaps[0]).toBeLessThanOrEqual(17);
});
