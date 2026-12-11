import { describe, expect, it } from 'vitest';
import { ApiError } from './api.ts';
import { newId, sendVisit, type Outside, type Visit } from './outbox.ts';

const visit = (n: number): Visit => ({
    key: 'abcdefgh1', building: 'w1', x: 1, z: 2, label: 'Torget', note: '', state: 'sending',
    shots: Array.from({ length: n }, (_, i) => ({ id: `photo000${i}`, thumb: '', meta: { at: i, w: 1, h: 1, side: null, src: 'camera' as const } })),
});

/** A server that answers `replies` (an error, or null: fine) to each photo in turn. */
function world(v: Visit, replies: (ApiError | null)[] = []) {
    const held = new Map(v.shots.map((s) => [s.id, new Blob([s.id])]));
    const log = { jobs: 0, put: [] as string[], saved: '' };
    const o: Outside = {
        newJob: async () => { log.jobs++; return { id: 12 }; },
        putPhoto: async (job, id) => { expect(job).toBe(12); const e = replies.shift(); if (e) throw e; log.put.push(id); },
        picture: async (id) => held.get(id) ?? null,
        keep: async (x) => { log.saved = JSON.stringify(x); },
        drop: async (id) => { held.delete(id); },
    };
    return { o, held, log };
}

describe('sending a visit', () => {
    it('makes the job, sends every photo, and forgets a picture only when the server has it', async () => {
        const v = visit(3), w = world(v);
        await sendVisit(v, w.o);
        expect(w.log.put).toEqual(['photo0000', 'photo0001', 'photo0002']);
        expect(w.held.size).toBe(0);
        expect(v.shots.every((s) => s.sent)).toBe(true);
    });

    it('goes on from where the signal was lost, also after the page was closed', async () => {
        const v = visit(3), w = world(v, [null, new ApiError('', 0)]);
        await expect(sendVisit(v, w.o)).rejects.toThrow(ApiError);
        expect(w.held.size).toBe(2);
        const later = JSON.parse(w.log.saved) as Visit;      // what the device kept
        expect(later.job).toBe(12);
        await sendVisit(later, w.o);
        expect(w.log.put).toEqual(['photo0000', 'photo0001', 'photo0002']);
        expect(w.log.jobs).toBe(1);
    });

    it('waits when the key is refused or the server is in trouble, and keeps the pictures', async () => {
        for (const status of [401, 429, 503]) {
            const v = visit(1), w = world(v, [new ApiError('', status)]);
            await expect(sendVisit(v, w.o)).rejects.toThrow();
            expect(w.held.size).toBe(1);
            expect(v.shots[0].refused).toBeUndefined();
        }
    });

    it('a photo the server will never have does not hold up the rest, and stays on the phone', async () => {
        const v = visit(2), w = world(v, [new ApiError('Bilden är för stor.', 413)]);
        await sendVisit(v, w.o);
        expect(v.shots.map((s) => [!!s.sent, s.refused])).toEqual([[false, 'Bilden är för stor.'], [true, undefined]]);
        expect([...w.held.keys()]).toEqual(['photo0000']);
    });

    it('ids are ones the server takes', () => {
        expect(newId()).toMatch(/^[a-z0-9]{20}$/);
        expect(newId()).not.toBe(newId());
    });
});
