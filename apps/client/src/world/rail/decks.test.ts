// The overhead line under the road decks over the line beyond the towns (decks.ts, trackMesh.ts): no mast or its arm
// within DECK_ROOM of a deck, the carrying wire under each slab across its whole width; the towns' own lines unchanged.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DECKS, deckOver } from './decks.ts';
import { CONTACT_H, DECK_ROOM, getCatenary, messengerY, UNDER_DECK } from './trackMesh.ts';
import { roundLine } from '../../trains/roundLine.ts';
import { drawnAt } from '../../trains/lineGraph.ts';
import type { RailData } from './railData.ts';

const root = resolve(process.cwd(), '../..');
const line = roundLine(JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as RailData, drawnAt);

describe('the overhead line under the decks', () => {
    it('three decks, each with a mast either side, none within DECK_ROOM of it', () => {
        expect(DECKS.length).toBe(3);
        const { masts } = getCatenary(line);
        for (const d of DECKS) {
            const [x, z] = d.pts[0]!;
            expect(masts.filter((m) => Math.hypot(m.x - x, m.z - z) < 150).length).toBeGreaterThanOrEqual(2);
        }
        for (const m of masts) for (let f = 0; f <= 1; f += 0.1) {
            const px = m.x + m.dx * m.off * f, pz = m.z + m.dz * m.off * f;
            expect(deckOver(px, pz, DECK_ROOM - 0.01), `a mast at (${m.x.toFixed(1)}, ${m.z.toFixed(1)})`).toBeNull();
        }
    });

    it('the carrying wire hangs under each slab across its whole width, over the contact wire', () => {
        const { spans } = getCatenary(line);
        let under = 0;
        for (const { a, b } of spans) for (let k = 0; k <= 200; k++) {
            const f = k / 200, x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f, deck = deckOver(x, z, 0.5);
            if (deck === null) continue;
            under++;
            const y = messengerY(a, b, f), yc = a[1] + (b[1] - a[1]) * f;
            expect(y).toBeLessThanOrEqual(deck - UNDER_DECK + 1e-6);
            expect(y).toBeGreaterThan(yc);
            expect(yc).toBeLessThan(deck - 0.5);
            expect(yc - a[1]).toBeLessThan(CONTACT_H);
        }
        expect(under).toBeGreaterThan(20);
    });

    it('no deck over the towns\' own lines: their masts are where they were', () => {
        const files = [resolve(root, 'town/rail.gen.json'), ...readdirSync(resolve(root, 'town/areas')).map((a) => resolve(root, 'town/areas', a, 'rail.gen.json'))].filter(existsSync);
        // (a town's graph may reach past its tiles; only what lies in a tile is drawn from it)
        const tiles = new Set(readdirSync(resolve(root, 'town/tiles')));
        let n = 0;
        for (const f of files) {
            const { masts, spans } = getCatenary(JSON.parse(readFileSync(f, 'utf8')) as RailData);
            for (const m of masts) if (tiles.has(m.tile)) { n++; expect(deckOver(m.x, m.z, 30)).toBeNull(); }
            for (const s of spans) if (tiles.has(s.tile)) expect(deckOver(s.a[0], s.a[2], 30)).toBeNull();
        }
        expect(n).toBeGreaterThan(50);
    });
});
