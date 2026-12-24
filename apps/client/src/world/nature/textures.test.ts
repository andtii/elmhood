import { afterEach, describe, expect, it, vi } from 'vitest';
import '../paintsNothing.ts';
import type { Canvas } from './paint.ts';
import { BARK_COLUMNS } from './placement.ts';

/** Stands in for the browser's. */
class FakeWorker {
    static last: FakeWorker;
    onmessage: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    stopped = false;
    constructor() { FakeWorker.last = this; }
    terminate() { this.stopped = true; }
}
const NAMES = ['leaves', 'hedge', 'bark'] as const;
/** textures.ts anew, with that worker or none, and which pictures were painted on the page. */
async function fresh(worker: unknown, offscreen = true) {
    vi.resetModules();
    vi.stubGlobal('Worker', worker);
    vi.stubGlobal('OffscreenCanvas', offscreen ? class {} : undefined);
    const { PICTURES } = await import('./paint.ts'), here: string[] = [];
    for (const n of NAMES) vi.spyOn(PICTURES[n], 'paint').mockImplementation(() => { here.push(n); });
    const t = await import('./textures.ts');
    return { here, of: { leaves: t.leafTexture, hedge: t.hedgeTexture, bark: t.barkTexture } };
}
const picture = () => ({ close: vi.fn() });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("the plants' pictures", () => {
    it('are plain, as large as they will be, until the worker has painted them: then the same textures have what it sent', async () => {
        const { here, of } = await fresh(FakeWorker), worker = FakeWorker.last;
        expect([of.leaves, of.hedge, of.bark].map((t) => [t.image.width, t.image.height])).toEqual([[1024, 256], [256, 256], [256 * BARK_COLUMNS, 512]]);
        const was = of.leaves.version, bark = of.bark.version, image = picture();
        worker.onmessage!({ data: { name: 'leaves', image } });
        expect(of.leaves.version).toBeGreaterThan(was);
        expect(image.close).toHaveBeenCalledTimes(1);
        expect(of.bark.version).toBe(bark);   // it is sent to the graphics card when it has come, not before
        for (const name of ['hedge', 'bark'] as const) worker.onmessage!({ data: { name, image: picture() } });
        worker.onmessage!({ data: null });
        expect(worker.stopped).toBe(true);
        expect(here).toEqual([]);
    });
    it('are painted on the page where there is no worker, or none with a canvas', async () => {
        expect((await fresh(undefined)).here).toEqual(NAMES);
        expect((await fresh(FakeWorker, false)).here).toEqual(NAMES);
    });
    it("are painted on the page when the worker doesn't start, but for those it has sent", async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { here } = await fresh(FakeWorker), worker = FakeWorker.last;
        worker.onmessage!({ data: { name: 'leaves', image: picture() } });
        worker.onerror!({ message: 'no', preventDefault() {} });
        expect(here).toEqual(['hedge', 'bark']);
        expect(worker.stopped).toBe(true);
    });
    it('are as large plain as painted, so that the graphics card has room for them', async () => {
        const { PICTURES } = await import('./paint.ts');
        for (const n of NAMES) {
            const size = (draw: (c: Canvas) => void) => { const c: Canvas = document.createElement('canvas'); draw(c); return [c.width, c.height]; };
            expect(size(PICTURES[n].plain), n).toEqual(size(PICTURES[n].paint));
        }
    });
});
