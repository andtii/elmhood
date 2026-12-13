import { afterEach, describe, expect, it, vi } from 'vitest';

// the cell made on the spot gets the job as it was asked for: here its rails' length
vi.mock('./lightJob.ts', () => ({ workLight: async (job: { rails: Float32Array }) => ({ railsLeft: job.rails.length }) }));

/** A worker that fails as soon as it is asked for something. */
class FailingWorker {
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: { message: string }) => void) | null = null;
    postMessage(_m: unknown, transfer?: Transferable[]) {
        // what a real worker does to what is handed over: it is gone from this side
        for (const t of transfer ?? []) structuredClone(t, { transfer: [t] });
        setTimeout(() => this.onerror?.({ message: 'boom' }), 0);
    }
}

describe('the light worker', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
    it('a worker that fails: the cell is made here, from the rails as they were', async () => {
        vi.stubGlobal('Worker', FailingWorker);
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { makeLight } = await import('./lightWorker.ts');
        const rails = new Float32Array([0, 100, 0, 0, 100, -100]);
        const cell = await makeLight({ url: 'x', tx: 0, ty: 0, rails }) as unknown as { railsLeft: number };
        expect(cell.railsLeft).toBe(6);
        expect(rails.length).toBe(6);
    });
});
