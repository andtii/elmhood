// A trip's steps in the real town, with the taxi put where it should be: calls, fetching, pay, getting out.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { buildGraph, type RoadsJson } from '@elmhood/traffic';
import { said } from '../hud/say.ts';
import { loadPlaces, pretend } from '../places/store.ts';
import { traffic } from '../traffic/store.ts';
import { kronor } from '../wallet/store.ts';
import { registerTerrain } from '../world/terrain.ts';
import { RANK } from './rank.ts';
import { SOFT, fare } from './trips.ts';
import { TripRun } from './TripRun.ts';
import { mine } from './taxis.ts';
import { taxiPress, taxiUi } from './ui.ts';

const TOWN = resolve(process.cwd(), '../../town') + '/', read = <T>(f: string) => JSON.parse(readFileSync(TOWN + f, 'utf8')) as T;
const signed = (n: number) => (n < 0 ? String(n) : `+${n}`);
const DT = 0.05;
/** Chance from a seed, so a trip that goes wrong is the same one next time. */
const chance = (seed: number) => { let q = seed * 7919; vi.spyOn(Math, 'random').mockImplementation(() => (q = (q * 48271) % 2147483647) / 2147483647); };
let run: TripRun;
/** Runs until `done`, `s` seconds at most: did it come? */
const until = (done: () => boolean, s: number) => { for (let t = 0; t < s; t += DT) { if (done()) return true; run.update(DT); } return done(); };
const phase = () => run.probe().phase;
const at = (p: { x: number; z: number }, v = 0) => Object.assign(mine, { x: p.x, z: p.z, v });

beforeAll(async () => {
    // (the voices' list: there is none here)
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network')));
    traffic.graph = buildGraph(read<RoadsJson>('roads.gen.json'));
    for (let tx = -3; tx <= 3; tx++) for (let ty = -3; ty <= 3; ty++) {
        const f = `tiles/${signed(tx)}_${signed(ty)}/tile.gen.json`;
        if (existsSync(TOWN + f)) registerTerrain(read<GenTile>(f));
    }
    await loadPlaces();
});
afterAll(() => { vi.unstubAllGlobals(); });
beforeEach(async () => {
    chance(1);
    pretend.time = { day: 2, min: 12 * 60 };
    run = new TripRun();
    await Promise.resolve();
    Object.assign(mine, { on: true, x: RANK.x, y: 0, z: RANK.z, yaw: RANK.yaw, v: 0, pressed: false, fare: false });
});
afterEach(() => { run.dispose(); vi.restoreAllMocks(); mine.on = false; pretend.time = null; });

/** A call, taken; then the taxi stands where they wait, and they get in. */
function fetched() {
    expect(until(() => taxiUi.offer !== '', 40)).toBe(true);
    taxiPress.take = true;
    expect(until(() => phase() === 'fetch', 1)).toBe(true);
    at(run.probe().from!.on);
    expect(until(() => phase() === 'drive', 15)).toBe(true);
    expect(mine.fare).toBe(true);
}

describe("a taxi's trips", () => {
    it('a call left alone goes away, and another comes', () => {
        expect(until(() => taxiUi.offer !== '', 40)).toBe(true);
        expect(until(() => taxiUi.offer === '', 30)).toBe(true);
        expect(phase()).toBe('');
        expect(until(() => taxiUi.offer !== '', 40)).toBe(true);
    });
    it('a no takes the call away at once', () => {
        expect(until(() => taxiUi.offer !== '', 40)).toBe(true);
        taxiPress.pass = true;
        run.update(DT);
        expect(taxiUi.offer).toBe('');
        expect(taxiPress.pass).toBe(false);
    });
    it('pays by the way, and more for a soft drive', () => {
        const had = kronor();
        fetched();
        const { to, metres } = run.probe();
        // past it at speed is not there yet
        at(to!.on, 8);
        run.update(DT);
        expect(phase()).toBe('drive');
        at(to!.on);
        run.update(DT);
        expect(kronor() - had).toBe(fare(metres) + SOFT);
        expect(mine.fare).toBe(false);
        expect(until(() => phase() === '', 15)).toBe(true);
    });
    it('pays no more when the driver braked hard again and again', () => {
        const had = kronor();
        fetched();
        const { from, to, metres } = run.probe();
        for (let k = 0; k < 3; k++) for (const pressed of [false, true]) { at(from!.on, 12); mine.pressed = pressed; run.update(DT); }
        at(to!.on);
        run.update(DT);
        expect(kronor() - had).toBe(fare(metres));
    });
    it('pays nothing when the driver gets out on the way', () => {
        const had = kronor();
        fetched();
        mine.on = false;
        run.update(DT);
        expect(phase()).toBe('');
        expect(mine.fare).toBe(false);
        expect(taxiUi.trip).toBe('');
        expect(said.line).toBe('Kunden gick av här.');
        expect(kronor()).toBe(had);
        // nor afterwards
        until(() => false, 3);
        expect(kronor()).toBe(had);
    });
    it('lets them wait again when it drives off before they are in', () => {
        expect(until(() => taxiUi.offer !== '', 40)).toBe(true);
        taxiPress.take = true;
        run.update(DT);
        at(run.probe().from!.on);
        expect(until(() => phase() === 'in', 1)).toBe(true);
        at(RANK, 10);
        run.update(DT);
        expect(phase()).toBe('fetch');
        expect(mine.fare).toBe(false);
    });
    it('every call has a way to it: whoever takes one gets a line', () => {
        // (seed 85 was somebody at Securitas, by a lane one only gets out of)
        for (let seed = 1; seed <= 100; seed++) {
            chance(seed);
            run.stop();
            at(RANK);
            expect(until(() => taxiUi.offer !== '', 60), `an offer, seed ${seed}`).toBe(true);
            taxiPress.take = true;
            const line = run.root.children[0] as Mesh;
            expect(until(() => line.visible, 8), `a line, seed ${seed}: ${run.probe().from?.name}`).toBe(true);
        }
    });
    it('draws the line in the one buffer it has', () => {
        expect(until(() => taxiUi.offer !== '', 40)).toBe(true);
        const line = run.root.children[0] as Mesh, geo = line.geometry, pos = geo.getAttribute('position');
        taxiPress.take = true;
        expect(until(() => line.visible, 5)).toBe(true);
        const ways = new Set<number>();
        for (let k = 0; k < 40; k++) {
            const a = run.probe().ahead;
            if (!a) break;
            at({ x: a[0]!, z: a[1]! }, 8);
            run.update(DT);
            if (phase() !== 'fetch' || !line.visible) break;
            ways.add(geo.drawRange.count);
            const idx = geo.getIndex()!;
            for (let i = 0; i < geo.drawRange.count; i++) expect(idx.getX(i)).toBeLessThan(pos.count);
            // on the ground of the street ahead, never at the world's middle or a far corner
            for (let i = 0; i < geo.drawRange.count; i++) expect(Math.hypot(pos.getX(idx.getX(i)) - mine.x, pos.getZ(idx.getX(i)) - mine.z)).toBeLessThan(140);
        }
        expect(ways.size).toBeGreaterThan(0);
        expect(line.geometry).toBe(geo);
        expect(geo.getAttribute('position')).toBe(pos);
    });
});
