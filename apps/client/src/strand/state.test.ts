import { expect, it } from 'vitest';
import { SHORE, SHORE_OUT } from './place.ts';
import { strand, strandLook, strandPress } from './state.ts';

it('walking into the portal takes one through; when it led nowhere, not again until one has stepped out', () => {
    const at = (p: { x: number; z: number }) => { strandPress.pressed = false; strandLook(p.x, p.z, true, true); return strandPress.pressed; };
    expect(at(SHORE_OUT)).toBe(false);
    expect(strand.prompt).toBe('');
    expect(at(SHORE)).toBe(true);
    expect(strand.prompt).toBe('home');
    strandPress.refused = true;
    expect(at(SHORE)).toBe(false);
    expect(at(SHORE_OUT)).toBe(false);
    expect(at(SHORE)).toBe(true);
});
