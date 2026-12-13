import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { runSlots } from './slots.ts';
import { handBuilt, inParts } from './steps.ts';

const component = () => { const gone: (() => void)[] = []; return { ctx: { onUnmounted: (f: () => void) => { gone.push(f); } }, unmount: () => { for (const f of gone) f(); } }; };

describe('hand-made content in parts', () => {
    it('runs the first part at once, where it is mounted, and the rest a part a step; shown when done', async () => {
        const { ctx } = component(), root = new Group(), ran: string[] = [];
        const n = handBuilt.n;
        const built = inParts(ctx, root, (function* () { ran.push('colliders, walls'); yield; ran.push('signs'); yield; ran.push('trees'); })());
        // what others read (before the first yield) is there as soon as it is mounted
        expect(ran).toEqual(['colliders, walls']);
        expect(root.visible).toBe(false);
        runSlots(0);
        expect(ran).toEqual(['colliders, walls', 'signs']);
        expect(root.visible).toBe(false);
        runSlots(100);
        expect(await built).toBe(true);
        expect(root.visible).toBe(true);
        expect(handBuilt.n).toBe(n + 1);
    });
    it('a component that goes before it is done stops there, and is never shown', async () => {
        const { ctx, unmount } = component(), root = new Group(), ran: number[] = [];
        let closed = false;
        const built = inParts(ctx, root, (function* () { try { ran.push(1); yield; ran.push(2); yield; ran.push(3); } finally { closed = true; } })());
        runSlots(0);
        unmount();
        runSlots(100);
        expect(await built).toBe(false);
        expect(ran).toEqual([1, 2]);
        expect(closed).toBe(true);
        expect(root.visible).toBe(false);
    });
    it('without a yield it is all done at once, as before', async () => {
        const { ctx } = component(), root = new Group();
        let ran = false;
        expect(await inParts(ctx, root, (function* () { ran = true; yield* []; })())).toBe(true);
        expect(ran && root.visible).toBe(true);
    });
});
