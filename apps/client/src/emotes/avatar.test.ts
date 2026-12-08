import { describe, expect, it } from 'vitest';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { DEFAULT_LOOK } from '../kuller/look.ts';

describe('emote props on a figure', () => {
    it('a fart leaves a puff behind for a moment', () => {
        const a = makeKullerAvatar(DEFAULT_LOOK, undefined, 0.2);
        const before = a.group.children.length;
        for (let t = 0; t < 0.7; t += 1 / 30) a.update(1 / 30, 0, 'fart');
        expect(a.group.children.length).toBe(before + 1);
        const puff = a.group.children[a.group.children.length - 1];
        expect(puff.position.z).toBeGreaterThan(0); // behind (the figure faces -z)
        for (let t = 0; t < 2.5; t += 1 / 30) a.update(1 / 30, 0, 'idle');
        expect(a.group.children.length).toBe(before);
        a.dispose();
    });
    it('the mug shows while drinking', () => {
        const a = makeKullerAvatar(DEFAULT_LOOK);
        let mug = false;
        a.group.traverse(() => {});
        for (let t = 0; t < 1; t += 1 / 30) a.update(1 / 30, 0, 'beer');
        a.group.traverse((o) => { if (o.type === 'Mesh' && o.visible && o.parent?.type === 'Bone') mug = true; });
        expect(mug).toBe(true);
        a.dispose();
    });
});
