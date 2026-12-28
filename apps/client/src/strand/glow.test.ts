import { expect, it } from 'vitest';
import { FLOOR, inTower, LOOKOUTS, towerAt } from '../world/lookout/places.ts';
import { glowing, strength } from './glow.ts';
import { WOOD } from './place.ts';

const flat = () => 100, [x, z] = towerAt(LOOKOUTS.utkikstorn), deck = 100 + FLOOR;

it('is seen from the southern lookout tower\'s deck, all over it, from the top of its stairs, and from nowhere else', () => {
    for (const [u, v] of [[0, 0], [-2.4, 2.4], [2.4, -2.4]] as const) { const [a, b] = inTower(LOOKOUTS.utkikstorn, u, v); expect(glowing(a, deck, b, flat)).toBe(true); }
    // the landing at the top of the stairs, and the last flight a good bit up
    for (const [u, v, up] of [[-1.9, -3.4, 0], [0.5, -3.4, -1], [1.5, -3.9, -1.7]] as const) { const [a, b] = inTower(LOOKOUTS.utkikstorn, u, v); expect(glowing(a, deck + up, b, flat)).toBe(true); }
    const [c, d] = inTower(LOOKOUTS.utkikstorn, 3, -3.4);
    expect(glowing(c, deck - 2.6, d, flat)).toBe(false);
    // under it, on the stairs' first flight, in the air over it, at the portal itself, before the land has come
    expect(glowing(x, 100, z, flat)).toBe(false);
    const [a, b] = inTower(LOOKOUTS.utkikstorn, 0, -4.8);
    expect(glowing(a, deck, b, flat)).toBe(false);
    expect(glowing(x, deck + 20, z, flat)).toBe(false);
    expect(glowing(WOOD.x, 100, WOOD.z, flat)).toBe(false);
    expect(glowing(x, deck, z, () => null)).toBe(false);
    for (const l of [LOOKOUTS['utkikstorn-norr'], LOOKOUTS['utkikstorn-olofstrom']]) expect(glowing(towerAt(l)[0], deck, towerAt(l)[1], flat)).toBe(false);
});

it('is strongest at night, still there by day, and nearly gone in thick fog', () => {
    expect(strength({ daylight: 0, fog: 0 })).toBeGreaterThan(strength({ daylight: 1, fog: 0 }));
    expect(strength({ daylight: 1, fog: 0 })).toBeGreaterThan(0.4);
    expect(strength({ daylight: 0, fog: 1 })).toBeLessThan(0.2);
});
