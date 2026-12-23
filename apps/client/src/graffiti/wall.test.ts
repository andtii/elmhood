// The graffiti wall: clear of the park's pieces, and its places where one stands.
import { describe, expect, it } from 'vitest';
import { SLOT_COLS, SLOTS } from '@elmhood/protocol';
import { PARKS } from '../skateboard/parks.ts';
import { columnAt, atWall, onWall, slotAt, slotFor, TAG_M, tagsAt, WALL, wallPoint } from './wall.ts';

describe('the graffiti wall', () => {
    it('stands off the slab, the rack and the lamps, and faces the park', () => {
        const park = PARKS.find((p) => p.id === 'skatepark-+1_+3')!, pts = [0, 3, 6, 9, WALL.w].flatMap((a) => [wallPoint(a, 0), wallPoint(a, -WALL.d)]);
        const x0 = Math.min(...park.slab.map((p) => p[0]));
        for (const p of pts) {
            expect(x0 - p.x).toBeGreaterThan(1.5);   // room to stand between them
            for (const [x, z] of [...park.lamps, [park.rack.x, park.rack.z] as const]) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(2);
        }
        // one can stand on all of its length without being by the boards' rack
        for (let a = 0.5; a < WALL.w; a++) { const p = wallPoint(a, 1.5); expect(Math.hypot(p.x - park.rack.x, p.z - park.rack.z)).toBeGreaterThan(6); }
        expect(onWall(490, WALL.z).out).toBeGreaterThan(0);
    });
    it('has every place on it, none over another', () => {
        const seen = new Set<string>();
        for (let s = 0; s < SLOTS; s++) {
            const { a, y } = slotAt(s);
            expect(a).toBeGreaterThanOrEqual(0); expect(a + TAG_M).toBeLessThanOrEqual(WALL.w); expect(y + TAG_M).toBeLessThanOrEqual(WALL.h);
            seen.add(`${a.toFixed(2)},${y.toFixed(2)}`);
        }
        expect(seen.size).toBe(SLOTS);
    });
    it('knows where one stands before it', () => {
        const p = wallPoint(3.4, 1.5);
        expect(onWall(p.x, p.z).a).toBeCloseTo(3.4); expect(onWall(p.x, p.z).out).toBeCloseTo(1.5);
        expect(atWall(p.x, p.z)).toBe(true);
        for (const [a, out] of [[3, -1], [3, 4], [-1, 1], [WALL.w + 1, 1]] as const) { const q = wallPoint(a, out); expect(atWall(q.x, q.z)).toBe(false); }
        const col = columnAt(p.x, p.z);
        expect(slotAt(col).a).toBeLessThanOrEqual(3.4); expect(slotAt(col).a + TAG_M).toBeGreaterThan(3.4);
        expect(slotFor([], p.x, p.z)).toBe(col + SLOT_COLS);
        expect(slotFor([{ slot: col + SLOT_COLS }], p.x, p.z)).toBe(col);
        expect(tagsAt([{ slot: col }, { slot: col + 1 }, { slot: col + SLOT_COLS }], p.x, p.z).map((t) => t.slot)).toEqual([col + SLOT_COLS, col]);
    });
});
