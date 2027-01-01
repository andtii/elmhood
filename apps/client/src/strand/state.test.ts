import { expect, it } from 'vitest';
import { SHORE, SHORE_OUT, shore } from './place.ts';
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

it('running through takes one through too, wherever in the stride the looks fall; a jump past it does not', () => {
    const pressed = () => { const p = strandPress.pressed; strandPress.pressed = false; return p; };
    strandPress.refused = false;
    // 7 m/s, a look every 0.2 s and at ten frames a second every 0.3 s
    for (const step of [1.4, 1.5, 2.1]) for (let off = 0; off < step; off += 0.1) {
        strandLook(SHORE_OUT.x, SHORE_OUT.z, true, false); pressed();
        let through = false;
        for (let m = 5 - off; m > -4; m -= step) { const p = shore.before(m); strandLook(p.x, p.z, true, true); through ||= pressed(); }
        expect(through, `${step} m a look, ${off.toFixed(1)} m in`).toBe(true);
    }
    strandLook(SHORE_OUT.x, SHORE_OUT.z, true, false);
    const a = shore.before(7), b = shore.before(-7);
    strandLook(a.x, a.z, true, true); strandLook(b.x, b.z, true, true);
    expect(pressed()).toBe(false);
});
