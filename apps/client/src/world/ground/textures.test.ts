import { afterEach, describe, expect, it, vi } from 'vitest';

/** stands in for the browser's */
class FakeWorker {
    static last: FakeWorker;
    onmessage: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    stopped = false;
    constructor() { FakeWorker.last = this; }
    terminate() { this.stopped = true; }
}
const fresh = async (worker: unknown) => {
    vi.resetModules();
    vi.stubGlobal('Worker', worker);
    return import('./textures.ts');
};
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the ground textures', () => {
    it('are an even grey until the worker has made them, then what it made, in the same texture', async () => {
        const t = await fresh(FakeWorker);
        t.makeTextures();
        const detail = t.detailTexture(), let_go = vi.fn();
        detail.addEventListener('dispose', let_go);
        expect(detail.image).toMatchObject({ width: 1, height: 1 });
        const made = { detail: new Uint8Array(1024 * 1024 * 4), macro: new Uint8Array(256 * 256 * 4), clouds: new Uint8Array(256 * 256 * 4), ballast: new Uint8Array(512 * 512 * 4), snow: new Uint8Array(256 * 256 * 4) };
        const v = detail.version;
        for (const [of, pixels] of Object.entries(made)) { expect(FakeWorker.last.stopped).toBe(false); FakeWorker.last.onmessage!({ data: { of, pixels } }); }
        expect(t.detailTexture()).toBe(detail);
        expect(detail.image).toEqual({ data: made.detail, width: 1024, height: 1024 });
        expect(let_go).toHaveBeenCalledTimes(1);   // the grey one's place on the graphics card is too small
        expect(detail.version).toBeGreaterThan(v);
        expect(t.macroTexture().image.width).toBe(256);   // first asked for afterwards
        expect(FakeWorker.last.stopped).toBe(true);
    });
    it('has the worker asked by whoever wants one first: the sky does, before there is ground', async () => {
        const t = await fresh(FakeWorker);
        expect(t.cloudTexture().image.width).toBe(1);
        const asked = FakeWorker.last;
        t.makeTextures();
        expect(FakeWorker.last).toBe(asked);
        asked.onmessage!({ data: { of: 'clouds', pixels: new Uint8Array(256 * 256 * 4) } });
        expect(t.cloudTexture().image.width).toBe(256);
    });
    it('are made on the spot without a worker, or when it does not start', { timeout: 60_000 }, async () => {
        const t = await fresh(undefined);
        t.makeTextures();
        const here = t.detailTexture().image;
        expect(here.width).toBe(1024);
        const u = await fresh(FakeWorker);
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        u.makeTextures();
        u.detailTexture();
        FakeWorker.last.onerror!({ message: 'no' });
        const there = u.detailTexture().image;
        expect(there.width).toBe(1024);
        expect(Buffer.compare(here.data as Uint8Array, there.data as Uint8Array)).toBe(0);
        // the grey in the meantime is about their mean
        const sum = [0, 0, 0, 0], d = there.data as Uint8Array;
        for (let i = 0; i < d.length; i++) sum[i & 3]! += d[i]!;
        for (const s of sum) expect(Math.abs(s / (d.length / 4) - 128)).toBeLessThan(12);
    });
    it("has a ballast that goes on over its edge, as light in the mean as the gravel it was", async () => {
        const { ballastPixels, BALLAST_SIZE: S } = await import('./pixels.ts'), d = ballastPixels();
        let sum = 0;
        for (let i = 1; i < d.length; i += 4) sum += d[i]!;
        expect(sum / (d.length / 4) / 255).toBeGreaterThan(0.4);
        expect(sum / (d.length / 4) / 255).toBeLessThan(0.48);
        // from one column to the next it changes most between two rows of stones (each 16 wide): over its edge no more than there
        const change = (c: number) => { let k = 0; for (let y = 0; y < S; y++) k += Math.abs(d[(y * S + c) * 4]! - d[(y * S + ((c + 1) % S)) * 4]!); return k; };
        expect(change(S - 1)).toBeLessThanOrEqual(Math.max(...Array.from({ length: 31 }, (_, k) => change(k * 16 + 15))));
    });
    it('has snow in drifts that go on over the edge, level in the mean, with a crystal here and there', async () => {
        const { snowPixels, SNOW_SIZE: S } = await import('./pixels.ts'), d = snowPixels(), n = S * S, mean = [0, 0, 0, 0];
        for (let i = 0; i < d.length; i++) mean[i & 3]! += d[i]! / n;
        for (const k of [0, 1, 2]) expect(Math.abs(mean[k]! - 127.5)).toBeLessThan(6);
        expect(mean[3]! / 255).toBeGreaterThan(0.025); expect(mean[3]! / 255).toBeLessThan(0.042);
        const step = (c: number, k: number) => { let most = 0; for (let y = 0; y < S; y++) most = Math.max(most, Math.abs(d[(y * S + c) * 4 + k]! - d[(y * S + ((c + 1) % S)) * 4 + k]!)); return most; };
        for (const k of [0, 1, 2]) expect(step(S - 1, k)).toBeLessThanOrEqual(1 + Math.max(...Array.from({ length: S - 1 }, (_, c) => step(c, k))));
    });
});
