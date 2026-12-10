import { test, expect, vi } from 'vitest';
import { onRedraw, redraw, redrawn } from './redraw.ts';

test('draws every tile that is shown, and tells when they are done', async () => {
    const log: string[] = [], waiting: (() => void)[] = [];
    const tile = (id: string) => onRedraw(async () => { await new Promise<void>((r) => waiting.push(r)); log.push(id); });
    const stopA = tile('a');
    tile('b');
    stopA();
    tile('c');
    onRedraw(async () => { throw new Error('no'); });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    redraw();
    expect(redrawn).toEqual({ times: 1, busy: 3 });
    for (const go of waiting) go();
    await vi.waitFor(() => expect(redrawn.busy).toBe(0));
    expect(log).toEqual(['b', 'c']);
    expect(error).toHaveBeenCalledOnce();
});
