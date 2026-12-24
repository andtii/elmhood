import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const text = (f: string) => readFileSync(`src/sky/${f}`, 'utf8');
const lightest = vi.hoisted(() => ({ on: false }));
vi.mock('../device.ts', async (original) => { const d = await original<typeof import('../device.ts')>(); return { ...d, get LITEST() { return lightest.on; } }; });
import { shownHere } from './curtain.ts';

it('a phone is shown no shower from afar, everything else is', () => {
    const s = { min: 3, hard: 0.6 };
    expect(shownHere(s)).toBe(s);
    lightest.on = true;
    expect(shownHere(s)).toBeNull();
});
it('and the sky asks for the shower in no other way, or its mesh would be made there', () => {
    const sky = text('Sky.tsx');
    expect(sky.match(/\be\.seen\b/g)).toEqual(['e.seen']);
    expect(sky).toContain('shownHere(e.seen)');
    // (nothing of it is in the sky's own shader, which phones have)
    for (const f of ['dome.ts', 'heaps.ts', 'worldShading.ts']) expect(text(f)).not.toMatch(/curtain|uShower/i);
});
