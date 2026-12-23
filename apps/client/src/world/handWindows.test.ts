import './paintsNothing.ts';
import { expect, it } from 'vitest';
import { Color, DataUtils } from 'three';
import { FacadeStyle, LocalFrame, MeshBuilder, Wall, handWindows, litFrom, roomLight } from '@elmhood/town-kit';
import { LAMP_Y0 } from '../sky/worldShading.ts';
import { lampAt, updateLamps } from '../sky/lamps.ts';
import { tellHandWindows } from './handWindows.ts';

const c = new Color(1, 1, 1), half = (v: number) => DataUtils.fromHalfFloat(DataUtils.toHalfFloat(v));
const warm = [...Array(99).keys()].map((i) => i / 99 + 0.001234).find((s) => roomLight(half(s), half(s)) < 0.9 && litFrom(half(s), half(s)) < 0.5)!;

it('a hand-made house throws light from its low windows while they are lit, by the number the graphics card has', () => {
    const m = new MeshBuilder(), w = Wall.between(m, new LocalFrame(0, 0, 0, LAMP_Y0), 0, 0, 10, 0, 0, 1);
    for (const y of [1, 4]) w.window(3, y, 1.2, 1.2, { casing: c, sash: c, seed: warm } as never);
    // (the one a storey up is not told of)
    expect(handWindows.size).toBe(1);
    const [x, y, z, nx, nz, from] = [...handWindows.values()][0]!;
    expect(y - LAMP_Y0).toBeCloseTo(1.6); expect(Math.hypot(nx, nz)).toBeCloseTo(1);
    const seeds = [...Array(m.fb.length / 4).keys()].filter((i) => m.fb[i * 4] === FacadeStyle.Glass).map((i) => m.fb[i * 4 + 3]!);
    expect(new Set(seeds)).toEqual(new Set([half(warm)]));
    expect(from).toBe(litFrom(half(warm), half(warm)));
    tellHandWindows();
    updateLamps(x, z, 1, 0, from + 0.1);
    expect(lampAt(x + 1.3 * nx, z + 1.3 * nz)).toBeGreaterThan(0.15);
    updateLamps(x, z, 1, 0, from - 0.1); updateLamps(x, z, 1, 0, from - 0.1);
    expect(lampAt(x + 1.3 * nx, z + 1.3 * nz)).toBe(0);
});
