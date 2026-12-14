import { describe, expect, it } from 'vitest';
import { tapAt, along, beyond, jumpable, mayRetry, onTheLine, RETRY, titleAt, townNear, townsShown, TOWN_FROM } from './region.ts';
import { toScreen, type MapView } from './view.ts';
import region from '../../../../town/region.json';

const ALM = { minX: -2000, maxX: 2250, minZ: -3250, maxZ: 2500 };
const DIO = { minX: 4000, maxX: 6250, minZ: -11250, maxZ: -8750 };
const view = (cx: number, cz: number, scale: number): MapView => ({ cx, cz, scale, w: 400, h: 800 });

describe('the region on the town map', () => {
    it('the region is wanted only once the screen shows beyond the town', () => {
        expect(beyond(view(0, 0, 0.6), ALM)).toBe(false);
        expect(beyond(view(0, 0, 0.1), ALM)).toBe(true);        // 4 km wide: past the edges
        expect(beyond(view(2100, 0, 0.6), ALM)).toBe(true);
    });
    it('a town\'s own map: fetched once zoomed in on it, drawn on the screen once fetched; the same for every town', () => {
        const towns = [{ key: '', b: ALM }, { key: 'dio', b: DIO }];
        expect(townsShown(view(0, 0, 0.6), towns)).toEqual({ fetch: [''], draw: [''] });
        expect(townsShown(view(0, 0, TOWN_FROM / 2), towns, () => true)).toEqual({ fetch: [], draw: [] });   // the whole region: no town's own map
        expect(townsShown(view(4760, -9160, 0.3), towns)).toEqual({ fetch: ['dio'], draw: ['dio'] });       // Älmhult off the screen
        // Diö at the screen's edge: not fetched, but drawn once it was
        const edge = view(2600, -5500, 0.12);
        expect(townsShown(edge, towns).fetch).not.toContain('dio');
        expect(townsShown(edge, towns).draw).not.toContain('dio');
        expect(townsShown(edge, towns, (k) => k === 'dio').draw).toContain('dio');
        // zoomed in so far (`whole`), a town anywhere on the screen is fetched: the region's levels would be blown up there
        expect(townsShown(edge, towns, () => false, true).fetch).toContain('dio');
        // the iPad's view of the region from Älmhult: nothing of Diö
        expect(townsShown({ cx: 0, cz: -5000, scale: 0.075, w: 810, h: 1080 }, towns).fetch).not.toContain('dio');
    });
    it('a jump only where there is ground: in a built town, never between them', () => {
        expect(jumpable(100, 100, [ALM, DIO])).toBe(true);
        expect(jumpable(4760, -9160, [ALM, DIO])).toBe(true);
        expect(jumpable(3000, -6000, [ALM, DIO])).toBe(false);
        expect(jumpable(-8730, 19060, [ALM, DIO])).toBe(false);  // Osby: not built yet
    });
    it('a tap on a town\'s name finds it; the title follows the middle of the screen', () => {
        const v = view(0, -5000, 0.02), at = (x: number, z: number) => toScreen(v, x, z);
        const [sx, sy] = at(4760, -9160);
        expect(townNear(region.towns, at, sx + 5, sy - 10, 30)?.name).toBe('Diö');
        expect(townNear(region.towns, at, sx + 200, sy, 30)).toBeNull();
        expect(titleAt(region.towns, 4760, -9160)).toBe('Diö');
        expect(titleAt(region.towns, 3000, -6000)).toBe('Trakten runt Älmhult');
    });
    it('a train s metres from the station is that far along the line, north or south', () => {
        const line = { n: [0, 0, 0, -100, 100, -100], s: [0, 0, 0, 300] };
        expect(along(line.n, 50)).toEqual([0, -50]);
        expect(along(line.n, 150)).toEqual([50, -100]);
        expect(along(line.n, 999)).toEqual([100, -100]);
        expect(onTheLine(line, -120)).toEqual([0, 120]);
        expect(onTheLine(line, 0)).toEqual([0, 0]);
    });
    it('what failed to load is asked for again only after a while, not every frame', () => {
        expect(mayRetry(0, 5)).toBe(true);                        // never failed
        const failed = 1000;
        let asked = 0;
        for (let now = failed; now < failed + 30_000; now += 16) if (mayRetry(failed, now)) { asked++; break; }
        expect(asked).toBe(1);
        expect(mayRetry(failed, failed + RETRY - 1)).toBe(false);
        expect(mayRetry(failed, failed + RETRY)).toBe(true);
    });
    it('a tap in a built town is that very spot; outside one a town\'s name counts as its middle', () => {
        const ground = [ALM, DIO], dio = { name: 'Diö', x: 4760, z: -9160, built: true };
        // 150 m from Älmhult's station, near its name: the spot itself
        expect(tapAt(150, 40, ground, { name: 'Älmhult', x: 0, z: 0, built: true })).toEqual({ kind: 'spot', x: 150, z: 40 });
        expect(tapAt(4700, -9300, ground, dio)).toEqual({ kind: 'spot', x: 4700, z: -9300 });
        // just outside Diö's box, on its name: Diö's middle
        expect(tapAt(4760, -8700, ground, dio)).toEqual({ kind: 'spot', x: 4760, z: -9160 });
        // Killeberg's name: not built
        expect(tapAt(-2440, 8300, ground, { name: 'Killeberg', x: -2440, z: 8330, built: false })).toEqual({ kind: 'away', x: -2440, z: 8330, name: 'Killeberg' });
        // between the towns
        expect(tapAt(2500, -5000, ground, null)).toEqual({ kind: 'away', x: 2500, z: -5000 });
    });
});
