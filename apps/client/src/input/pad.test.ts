import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { padFrame } from './actions.ts';
import { TOWN } from './buttons.ts';
import { gamepad, pick, presses } from './pad.ts';

const pad = (o: { down?: number[]; axes?: number[]; mapping?: string; connected?: boolean } = {}) => ({
    connected: true, mapping: 'standard', axes: [0, 0, 0, 0], ...o,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!o.down?.includes(i), value: o.down?.includes(i) ? 1 : 0 })),
}) as unknown as Gamepad;
afterEach(() => vi.unstubAllGlobals());

describe('which gamepad is played with', () => {
    it('the first there is, in whichever slot', () => {
        expect(pick([], -1)).toBe(-1);
        expect(pick([null, null], -1)).toBe(-1);
        expect(pick([null, pad()], -1)).toBe(1);
        expect(pick([pad({ connected: false }), pad()], 0)).toBe(1);
    });
    it('not a keyboard that calls itself one, unless it is used', () => {
        expect(pick([pad({ mapping: '' }), pad()], -1)).toBe(1);
        expect(pick([pad({ mapping: '' }), pad()], 1)).toBe(1);
        expect(pick([pad({ mapping: '' })], -1)).toBe(0);
    });
    it('another when that one is used, but not away from one in use', () => {
        expect(pick([pad(), pad({ down: [0] })], 0)).toBe(1);
        expect(pick([pad(), pad({ axes: [0, -1, 0, 0] })], 0)).toBe(1);
        expect(pick([pad({ down: [1] }), pad({ down: [0] })], 0)).toBe(0);
        expect(pick([pad(), pad({ axes: [0.2, 0, 0, 0] })], 0)).toBe(0);   // a worn stick
        expect(pick([pad(), pad()], 1)).toBe(1);
    });
    it('none where the browser has none', () => {
        vi.stubGlobal('navigator', {});
        expect(gamepad()).toBe(null);
        vi.stubGlobal('navigator', { getGamepads: () => [null, null] });
        expect(gamepad()).toBe(null);
    });
    it('is asked of the browser in one place', () => {
        const src = resolve(process.cwd(), 'src'), files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
        expect(files.filter((f) => readFileSync(resolve(src, f), 'utf8').includes('getGamepads'))).toEqual([expect.stringMatching(/input.pad\.ts$/)]);
    });
});

describe('presses', () => {
    it('once each time a button goes down', () => {
        const p = presses(), up = pad(), down = pad({ down: [3] });
        expect([up, down, down, up, down].map((x) => p(x, 3))).toEqual([false, true, false, false, true]);
    });
    it('in a frame, by the names in the table', () => {
        const f = padFrame();
        f.look(pad({ down: [5], axes: [0.05, -0.6, 0, 0] }));
        expect([f.justPressed(TOWN.bike), f.isDown(TOWN.bike), f.isDown(TOWN.jump), f.axes[0], f.axes[1]]).toEqual([true, true, false, 0, -0.6]);
        f.look(pad({ down: [5] }));
        expect([f.justPressed(TOWN.bike), f.isDown(TOWN.bike)]).toEqual([false, true]);
        f.look(null);   // it was unplugged
        expect([f.isDown(TOWN.bike), f.axes[1]]).toEqual([false, 0]);
    });
});
