import { describe, expect, it } from 'vitest';
import { routesFrom, worthRetry, type RoutesModule } from './routes.ts';
import * as station from '../../../../town/tiles/+0_+0/commuters.ts';

const flat = () => 140;

describe('commuter routes', () => {
    it('makes every route once the ground is there', () => {
        const r = routesFrom([station], flat);
        expect('specs' in r && r.specs.length).toBeGreaterThan(0);
    });

    it('stops at the first place without ground, after one height lookup', () => {
        // far from the station its tile isn't loaded: a try must not build the footbridge first
        let calls = 0;
        const r = routesFrom([station], () => { calls++; return null; });
        expect('missing' in r).toBe(true);
        expect(calls).toBe(1);
    });

    it('tries again only once that place has ground', () => {
        const loaded = new Set<string>();
        const h = (x: number, z: number) => (loaded.has(`${x},${z}`) ? 140 : null);
        const r = routesFrom([station], h);
        if (!('missing' in r)) throw new Error('expected a missing place');
        expect(worthRetry(r.missing, h)).toBe(false);
        loaded.add(`${r.missing[0]},${r.missing[1]}`);
        expect(worthRetry(r.missing, h)).toBe(true);
        expect(worthRetry(null, h)).toBe(true);
    });

    it('lets other errors through', () => {
        const bad: RoutesModule = { commuterRoutes: () => { throw new Error('broken tile'); } };
        expect(() => routesFrom([bad], flat)).toThrow('broken tile');
    });
});
