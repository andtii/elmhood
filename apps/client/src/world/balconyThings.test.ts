// What stands on the balconies of flats: by the season, on a balcony, and few triangles.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { FacadeStyle, MeshBuilder, balconiesOf, balconyThings, buildingFacade, plainStyle } from '@elmhood/town-kit';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { siteOf } from './site.ts';
import { balconySeason } from './tileWork.ts';

const ROOT = resolve(process.cwd(), '../..');
const flats = ['+2_+0', '+2_-1'].flatMap((id) => {
    const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
    return t.buildings.filter((b) => !hand.has(b.id)).map((b) => ({ b, s: site.door(b) }));
});
const drawn = (day: number) => flats.map(({ b, s }) => { const m = new MeshBuilder(); balconyThings(m, b, s, balconySeason(day)); return m; });

describe('what stands on the balconies of flats', () => {
    it('is on flats alone, near one of their balconies', () => {
        let all = 0, triangles = 0;
        drawn(190).forEach((m, i) => {
            const { b, s } = flats[i]!, f = buildingFacade(b, s);
            if (!f || plainStyle(f.style) !== FacadeStyle.Apartments) { expect(m.triangles, b.id).toBe(0); return; }
            const at = balconiesOf(new MeshBuilder(), b, f, s).map((q) => ({ p: q.e.w.at(q.a, q.y, q.deep / 2), hw: q.hw }));
            all += at.length; triangles += m.triangles;
            if (!m.triangles) return;
            const p = m.geometry().getAttribute('position');
            let off = 0;
            for (let k = 0; k < p.count; k++) if (!at.some((q) => Math.hypot(p.getX(k) - q.p[0], p.getZ(k) - q.p[2]) < q.hw + 0.6 && p.getY(k) > q.p[1] - 0.01 && p.getY(k) < q.p[1] + 2.2)) off++;
            expect(off, b.id).toBe(0);
        });
        expect(all).toBeGreaterThan(100);
        expect(triangles / all).toBeGreaterThan(10); expect(triangles / all).toBeLessThan(50);
    });
    it('goes by the season: in winter the evergreens alone, green boxes before they flower', () => {
        const sum = (day: number) => drawn(day).reduce((n, m) => n + m.triangles, 0), [winter, may, july] = [sum(15), sum(135), sum(190)];
        expect(winter).toBeGreaterThan(0); expect(may).toBeGreaterThan(winter * 2); expect(july).toBe(may);
        // (in flower: more that is redder than it is green)
        const red = (day: number) => drawn(day).reduce((n, m) => { if (!m.triangles) return n; const c = m.geometry().getAttribute('color'); for (let k = 0; k < c.count; k++) if (c.getX(k) > 0.4 && c.getX(k) > c.getY(k) * 2) n++; return n; }, 0);
        expect(red(190)).toBeGreaterThan(red(135) + 200);
    });
});
