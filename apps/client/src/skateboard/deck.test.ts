import { describe, expect, it } from 'vitest';
import { laminate, wheels } from './deck.ts';
import { PRINTS } from './finishes.ts';
import { DECK, HALF } from './model.ts';

describe('the rack and rider share the same deck', () => {
    for (const kind of ['skate', 'long'] as const) {
        it(`keeps all ${kind} prints on the underside, the grip concave and both ends raised`, () => {
            const long = kind === 'long';
            for (const design of PRINTS.keys()) {
                const { deck, radius, axle } = laminate(long, HALF[kind], DECK[kind], design);
                const { position: p, uv } = deck.attributes;
                expect(uv.count).toBe(p.count);
                let centre = Infinity, side = 0, nose = 0, tail = 0, underside = 0;
                for (let i = 0; i < p.count; i++) {
                    if (uv.getY(i) < .05) continue; // plain metal and wood
                    const panel = Math.floor(uv.getX(i) * 4);
                    if (panel === design) { underside++; continue; }
                    expect(panel).toBe(PRINTS.length);
                    const y = p.getY(i), z = p.getZ(i);
                    if (z < -HALF[kind] + .001) nose = Math.max(nose, y);
                    if (z > HALF[kind] - .001) tail = Math.max(tail, y);
                    if (!z) { centre = Math.min(centre, y); side = Math.max(side, y); }
                }
                expect(underside).toBeGreaterThan(0);
                expect(centre).toBeCloseTo(DECK[kind]);
                expect(side).toBeGreaterThan(centre);
                expect(Math.min(nose, tail)).toBeGreaterThan(side);
                const pair = wheels(long, radius, design);
                pair.computeBoundingBox();
                expect(pair.boundingBox!.min.y + radius).toBeCloseTo(0, 4);
                expect(axle + radius).toBeLessThan(HALF[kind]);
                pair.dispose(); deck.dispose();
            }
        });
    }
});
