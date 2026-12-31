// The fire's sound: louder the nearer and the higher it burns, silent when out or far off, and never as loud as a voice.
import { expect, it } from 'vitest';
import { rng } from '../world/nature/rand.ts';
import { FIRE_EAR, fireSound, snaps } from './sound.ts';

it('is loudest beside it, falls with the distance and is gone out of earshot', () => {
    const at = [0, 3, 8, 16, 30].map((d) => fireSound(d, 1));
    for (let i = 1; i < at.length; i++) { expect(at[i]!.flames).toBeLessThan(at[i - 1]!.flames + 1e-9); expect(at[i]!.snaps).toBeLessThan(at[i - 1]!.snaps + 1e-9); }
    expect(fireSound(FIRE_EAR + 2, 1)).toMatchObject({ flames: 0, snaps: 0 });
    expect(at[0]!.flames).toBeLessThan(0.1);
});
it('dies down with the fire: the flames first, the embers snap on', () => {
    const high = fireSound(2, 1), low = fireSound(2, 0.05);
    expect(low.flames).toBeLessThan(high.flames * 0.1); expect(low.often).toBeLessThan(high.often / 2); expect(low.snaps).toBeGreaterThan(high.snaps * 0.3);
    expect(fireSound(2, 0)).toMatchObject({ flames: 0, snaps: 0 });
});
it('a bout is a handful of short, dry snaps', () => {
    const r = rng(7);
    let pops = 0;
    for (let i = 0; i < 400; i++) {
        const g = snaps(r);
        expect(g.length).toBeGreaterThan(0); expect(g.length).toBeLessThan(10);
        for (const n of g) { expect(n.t + n.d).toBeLessThan(2); expect(n.f).toBeGreaterThan(300); expect(n.f).toBeLessThan(6000); }
        if (g.some((n) => n.f < 800)) pops++;
    }
    expect(pops).toBeGreaterThan(20); expect(pops).toBeLessThan(120);
});
