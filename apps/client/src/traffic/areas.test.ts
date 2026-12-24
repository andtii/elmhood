import { describe, expect, it } from 'vitest';
import { encodeCars, type CarSeg } from '@elmhood/protocol';
import { buildGraph } from '@elmhood/traffic';
import { gridRoads } from '../../../../packages/traffic/src/testTown.ts';
import region from '../../../../town/region.json';
import type { TownBox } from '../world/stream/towns.ts';
import { HEARD_KEEP, TrafficAreas, type RoadsLoader } from './areas.ts';

const towns = region.towns as TownBox[];
const alm = gridRoads(4, 100, 0, 0), dio = gridRoads(3, 80, 4500, -9400), lia = gridRoads(3, 80, 7800, -12600);
const graphs: Record<string, typeof alm> = { '': alm, dio, liatorp: lia };
const hash = (k: string) => buildGraph(graphs[k]).hash;
/** loaders that hand over their graph only when told to */
function slow() {
    const go: Record<string, () => void> = {};
    const roadsOf = (k: string): RoadsLoader | undefined => (k === 'dio' || k === 'liatorp')
        ? () => new Promise((res) => { go[k] = () => res({ default: graphs[k] }); }) : undefined;
    return { go, roadsOf };
}
const seg = (id: number): CarSeg => ({ id, t: 1000, lane: 0, step: 0, s: 1, v: 5, a: 0, vt: 5, kind: 0 });
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('the towns\' cars on the client', () => {
    it('cars of a town that come before the player is seen there are kept, and drawn once its graph is in', async () => {
        const { go, roadsOf } = slow();
        const t = new TrafficAreas(towns, roadsOf, hash, () => 1000);
        await t.load('', () => Promise.resolve({ default: alm }));
        // a jump to Diö: its cars come before follow() has looked
        t.onCars(encodeCars(1000, [seg(1), seg(2)], [], 'dio'));
        t.follow(4760, -9160);
        go.dio!();
        await tick();
        expect(t.area).toBe('dio');
        expect([...t.areas.get('dio')!.view!.cars.keys()].sort()).toEqual([1, 2]);
    });
    it('a town left behind is kept while its cars are, and let go once they are gone', async () => {
        const { go, roadsOf } = slow();
        let now = 1000;
        const t = new TrafficAreas(towns, roadsOf, hash, () => now);
        await t.load('', () => Promise.resolve({ default: alm }));
        t.follow(4760, -9160);
        go.dio!();
        await tick();
        t.onCars(encodeCars(1000, [seg(7)], [], 'dio'));
        t.follow(7920, -12490);
        expect(t.area).toBe('liatorp');
        expect(t.areas.get('dio')!.view!.cars.size).toBe(1);
        t.onCars(encodeCars(1000, [], [7], 'dio'));
        // (a moment longer: more of its cars may come, and its graph isn't built anew for each)
        expect(t.areas.has('dio')).toBe(true);
        now += HEARD_KEEP;
        t.follow(7920, -12490);
        expect(t.areas.has('dio')).toBe(false);
    });
    it('far out on a town\'s road, beyond its box and every hand-over, its cars are drawn as the server tells of them', async () => {
        const { go, roadsOf } = slow();
        let now = 1000;
        const t = new TrafficAreas(towns, roadsOf, hash, () => now);
        await t.load('', () => Promise.resolve({ default: alm }));
        t.follow(4760, -2000);
        expect([t.area, t.linked, t.areas.size]).toEqual(['', [], 1]); // nobody told us of a car: nothing is fetched
        t.onCars(encodeCars(1000, [seg(7)], [], 'dio'));
        t.follow(4760, -2000);
        go.dio!();
        await tick();
        expect([t.area, t.linked]).toEqual(['', ['dio']]);
        expect(t.drawn().flatMap((a) => [...a.view!.cars.keys()])).toEqual([7]);
        // the road empty a while: kept for the next car, then let go
        t.onCars(encodeCars(1000, [], [7], 'dio'));
        t.follow(4760, -2000);
        expect(t.linked).toEqual(['dio']);
        now += HEARD_KEEP;
        t.follow(4760, -2000);
        expect([t.linked, t.areas.has('dio')]).toEqual([[], false]);
    });
    it('gone cars of a town we don\'t have fetch nothing, Älmhult\'s cars go to Älmhult\'s graph', async () => {
        const { roadsOf } = slow();
        const t = new TrafficAreas(towns, roadsOf, hash, () => 1000);
        await t.load('', () => Promise.resolve({ default: alm }));
        t.onCars(encodeCars(1000, [], [3], 'dio'));
        expect(t.areas.has('dio')).toBe(false);
        t.onCars(encodeCars(1000, [seg(5)], []));
        expect([...t.areas.get('')!.view!.cars.keys()]).toEqual([5]);
    });
});
