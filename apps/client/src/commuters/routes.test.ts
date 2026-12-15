import { describe, expect, it } from 'vitest';
import { routesFrom, worthRetry, type RoutesModule } from './routes.ts';
import * as station from '../../../../town/tiles/+0_+0/commuters.ts';

const flat = () => 140;

describe('commuter routes', () => {
    it('makes every route once the ground is there', () => {
        // the station's tile may answer null a few times, making its footbridge a part a try
        let r = routesFrom([station], flat);
        for (let i = 0; i < 50 && 'missing' in r && r.missing === null; i++) r = routesFrom([station], flat);
        expect('specs' in r && r.specs.length).toBeGreaterThan(0);
    });

    it('asks a tile that is not ready again, without a place to wait for', () => {
        let tries = 0;
        const later: RoutesModule = { commuterRoutes: () => (++tries < 3 ? null : []) };
        const first = routesFrom([later, station], flat);
        expect(first).toEqual({ missing: null });
        expect(worthRetry(null, () => null)).toBe(true);
        routesFrom([later], flat);
        expect(routesFrom([later], flat)).toEqual({ specs: [] });
        expect(tries).toBe(3);
    });

    it('stops at the first place without ground, after one height lookup', () => {
        // far from the station its tile isn't loaded: a try must not build the footbridge first
        let calls = 0;
        const r = routesFrom([station], () => { calls++; return null; });
        expect('missing' in r).toBe(true);
        expect(calls).toBe(1);
    });

    it('costs one height lookup a try far from the station, however often it is asked', () => {
        let calls = 0;
        for (let i = 0; i < 5; i++) expect('missing' in routesFrom([station], () => { calls++; return null; })).toBe(true);
        expect(calls).toBe(5);
    });

    it('tries again only once that place has ground', () => {
        const loaded = new Set<string>();
        const h = (x: number, z: number) => (loaded.has(`${x},${z}`) ? 140 : null);
        const r = routesFrom([station], h);
        if (!('missing' in r) || !r.missing) throw new Error('expected a missing place');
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
