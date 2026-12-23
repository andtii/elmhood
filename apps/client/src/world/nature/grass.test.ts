// The tall grass' patches: few triangles, no blade wider at one's feet than a centimetre or so, standing on the ground; and it is drawn where the camera looks.
import { describe, expect, it } from 'vitest';
import { grassPatches } from './meadow.ts';

describe('the patches of tall grass', () => {
    const patches = grassPatches();
    it.each(Object.entries(patches))('%s stands on the ground, no higher than a metre and a bit, of few triangles', (name, g) => {
        const p = g.getAttribute('position'), uv = g.getAttribute('uv'), i = g.index!;
        let low = Infinity, high = -Infinity, widest = 0;
        for (let k = 0; k < p.count; k++) { low = Math.min(low, p.getY(k)); high = Math.max(high, p.getY(k)); widest = Math.max(widest, Math.hypot(uv.getX(k), uv.getY(k))); expect(Number.isFinite(p.getX(k) + p.getZ(k))).toBe(true); }
        expect(low).toBeGreaterThan(-0.02);
        expect(high).toBeLessThan(1.3);
        expect(widest).toBeLessThan(name === 'lupins' ? 2.7 : 2.8);   // (times 6 mm at one's feet, each way)
        expect(i.count / 3).toBeLessThan(name === 'near' || name === 'feet' ? 330 : 170);
    });
});
