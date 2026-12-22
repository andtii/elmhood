import { afterEach, expect, it, vi } from 'vitest';

const failed = vi.hoisted(() => vi.fn());
vi.mock('../version/watch.ts', () => ({ chunkFailed: failed, TRY_AGAIN_MS: [0, 0] }));
import { physicsFile } from './physicsFile.ts';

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
