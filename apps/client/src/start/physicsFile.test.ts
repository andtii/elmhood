import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const failed = vi.hoisted(() => vi.fn());
vi.mock('../version/watch.ts', () => ({ chunkFailed: failed, TRY_AGAIN_MS: [0, 0] }));
import { physicsAhead, physicsFile } from './physicsFile.ts';

beforeEach(() => { vi.stubGlobal('location', { href: 'https://elmhood.com/' }); });
afterEach(() => { vi.unstubAllGlobals(); failed.mockClear(); });
const answers = (...a: (Response | Error)[]) => {
    const f = vi.fn(async () => { const x = a.shift()!; if (x instanceof Error) throw x; return x; });
    vi.stubGlobal('fetch', f);
    return f;
};

it('is fetched once when it comes', async () => {
    const f = answers(new Response('wasm'));
    expect(await (await physicsFile('/assets/a.wasm')).text()).toBe('wasm');
    expect(f).toHaveBeenCalledTimes(1);
    expect(failed).not.toHaveBeenCalled();
});

it('is asked for again when the site or the network fails, and asks whether a newer version is out', async () => {
    answers(new Response('', { status: 500 }), new Error('no network'), new Response('wasm'));
    expect(await (await physicsFile('/assets/a.wasm')).text()).toBe('wasm');
    expect(failed).toHaveBeenCalledTimes(2);
});

it('gives up after that', async () => {
    const f = answers(...Array.from({ length: 5 }, () => new Response('', { status: 404 })));
    await expect(physicsFile('/assets/a.wasm')).rejects.toThrow('404');
    expect(f).toHaveBeenCalledTimes(3);
});

it('fetched ahead, it is not fetched again, and is WebAssembly as the engine wants it', async () => {
    const f = answers(new Response('wasm'));
    physicsAhead('/assets/a.wasm'); physicsAhead('/assets/a.wasm');
    const r = await physicsFile('https://elmhood.com/assets/a.wasm');
    expect([await r.text(), r.headers.get('content-type'), r.ok]).toEqual(['wasm', 'application/wasm', true]);
    expect(f).toHaveBeenCalledTimes(1);
});

it('what did not come ahead is not kept: it is fetched then', async () => {
    for (const early of [new Response('', { status: 503 }), new Error('no network')]) {
        const f = answers(early, new Response('wasm'));
        physicsAhead('/assets/a.wasm');
        expect(await (await physicsFile('/assets/a.wasm')).text()).toBe('wasm');
        expect(f).toHaveBeenCalledTimes(2);
    }
});

it('another file than the one fetched ahead is fetched', async () => {
    const f = answers(new Response('old'), new Response('new'));
    physicsAhead('/assets/old.wasm');
    expect(await (await physicsFile('/assets/new.wasm')).text()).toBe('new');
    expect(f).toHaveBeenCalledTimes(2);
});
