import { describe, expect, it, vi } from 'vitest';
import { carModel as onTheSpot } from './cars/all.ts';
import { makeModel } from './makeModel.ts';
import { carModel, modelOf, roomModel } from './modelWorker.ts';

describe('the trains\' models from the worker', () => {
    it('are the ones made on the spot: vertices, near and far, doors and what is solid', () => {
        for (const type of ['x11Panto', 'rd2'] as const) {
            const got = modelOf(structuredClone(makeModel(`car:${type}`))).car!, { geo, ...rest } = onTheSpot(type);
            const { geo: same, ...also } = got;
            expect(also).toEqual(rest);
            expect(same.userData).toEqual(geo.userData);
            expect(Object.keys(same.attributes)).toEqual(Object.keys(geo.attributes));
            for (const [k, a] of Object.entries(geo.attributes)) { expect(same.attributes[k]!.array).toEqual(a.array); expect(same.attributes[k]!.normalized).toBe(a.normalized); }
            expect(same.index!.array).toEqual(geo.index!.array);
        }
    });
    it('are none until they are made, and made without a worker where there is none', async () => {
        expect(carModel('x11')).toBeNull();
        expect(roomModel('krosatag')).toBeNull();
        await vi.waitFor(() => { expect(carModel('x11')?.doors.length).toBe(2); expect(roomModel('krosatag')).not.toBeNull(); }, 10000);
        expect(carModel('x11')).toBe(carModel('x11'));
    });
});
