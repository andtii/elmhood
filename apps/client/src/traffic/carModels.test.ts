import { expect, it } from 'vitest';
import { carsMade, carModels, someCarModels } from './models.ts';

it('the car models are made in parts, and whoever needs them before that gets the rest at once', () => {
    let clock = 0, parts = 0;
    const tick = () => clock++;
    expect(carsMade()).toBe(false);
    while (parts < 20 && !someCarModels(0, tick)) parts++;
    expect([parts, carsMade()]).toEqual([20, false]);
    const all = carModels();
    expect(all.every((m) => m.geo.getAttribute('position').count > 100)).toBe(true);
    expect([carsMade(), someCarModels(0), carModels() === all]).toEqual([true, true, true]);
});
