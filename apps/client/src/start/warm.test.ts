import { afterEach, expect, it, vi } from 'vitest';

let made: FakeWorker[] = [];
/** stands in for the browser's */
class FakeWorker {
    onerror: ((e: unknown) => void) | null = null;
    got: unknown[] = []; stopped = false;
    constructor() { made.push(this); }
    postMessage(m: unknown) { this.got.push(m); }
    terminate() { this.stopped = true; }
}
const fresh = async (nav: object) => { vi.resetModules(); made = []; vi.stubGlobal('Worker', FakeWorker); vi.stubGlobal('navigator', nav); return import('./warm.ts'); };
afterEach(() => vi.unstubAllGlobals());
const bytes = new ArrayBuffer(8);

it('a worker has the engine\'s first step until the page has taken its own', async () => {
    const w = await fresh({ userAgentData: {} });
    w.warmPhysics(bytes); w.warmPhysics(bytes);
    expect(made.map((k) => [k.got, k.stopped])).toEqual([[[bytes], false]]);
    w.physicsSteps(); w.physicsSteps();
    expect(made[0]!.stopped).toBe(true);
});
it('only in a browser that shares what it compiles, and one that fails is let go', async () => {
    const no = await fresh({});
    no.warmPhysics(bytes);
    expect(made).toEqual([]);
    const w = await fresh({ userAgentData: {} }), stopped = vi.fn();
    w.warmPhysics(bytes);
    made[0]!.onerror!({ preventDefault: stopped });
    expect([made[0]!.stopped, stopped.mock.calls.length]).toEqual([true, 1]);
});
