import { describe, expect, it } from 'vitest';
import { CHAINS_LOW, discSpec, TRAY_Y, type DiscSpec } from '@elmhood/protocol';
import { launch, release, step, type Basket, type Cast, type Disc } from './flight.ts';

const disc = (k: string) => discSpec(k) as DiscSpec;
/** Flat ground at y 0, and a wall (a trunk) where `wallZ` says. */
const ground = (wallZ: number | null = null): Cast => (x, y, z, dx, dy, dz, len) => {
    let best: ReturnType<Cast> = null;
    if (dy < 0) {
        const t = -y / dy;
        if (t >= 0 && t <= len) best = { t, nx: 0, ny: 1, nz: 0 };
    }
    if (wallZ != null && dz < 0) {
        const t = (wallZ - z) / dz;
        if (t >= 0 && t <= len && (!best || t < best.t)) best = { t, nx: 0, ny: 0, nz: 1 };
    }
    return best;
};

/** Throws north from 1.2 m up and flies it to rest; where it ends. */
function fly(kind: string, power: number, pitch = 0.17, tilt = 0, cast = ground(), basket: Basket | null = null): Disc {
    const s = disc(kind), v = release(s, 0, pitch, power);
    const d = launch(s, 0, 1.2, 0, v.vx, v.vy, v.vz, tilt);
    for (let i = 0; i < 60 * 20 && d.phase !== 'rest' && d.phase !== 'basket' && d.phase !== 'lost'; i++) step(d, 1 / 60, cast, basket);
    return d;
}

describe('disc flight', () => {
    it('flies as far as each disc should', () => {
        const far = (k: string) => -fly(k, 1).z;
        expect(far('driver')).toBeGreaterThan(85);
        expect(far('driver')).toBeLessThan(125);
        expect(far('mid')).toBeGreaterThan(55);
        expect(far('mid')).toBeLessThan(far('driver'));
        expect(far('putter')).toBeGreaterThan(30);
        expect(far('putter')).toBeLessThan(far('mid'));
        expect(-fly('putter', 0.15, 0.05).z).toBeLessThan(10);       // a soft putt
    });
    it('fades left at the end, and a hyzer curves left, an anhyzer right', () => {
        const flat = fly('driver', 1), hyzer = fly('driver', 1, 0.17, 0.5), anhyzer = fly('driver', 1, 0.17, -0.5);
        expect(flat.x).toBeLessThan(-2);                                // west is left facing north
        expect(hyzer.x).toBeLessThan(flat.x - 5);
        expect(anhyzer.x).toBeGreaterThan(flat.x + 5);
    });
    it('is caught by the chains and lies in the tray', () => {
        const b: Basket = { x: 0, y: 0, z: -6 };
        const putts = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6].map((p) => fly('putter', p, 0.1, 0, ground(), b));
        expect(putts[0].phase).toBe('rest');                           // short
        const d = putts.find((p) => p.phase === 'basket');
        expect(d).toBeDefined();
        expect(d!.y).toBe(TRAY_Y);
        expect(d!.z).toBe(-6);
        // too low: under the chains, it flies on (no basket collider here) and lands beyond
        const low: Basket = { x: 0, y: 1.2 - CHAINS_LOW + 0.3, z: -3 };
        expect(fly('putter', 0.32, 0.12, 0, ground(), low).phase).toBe('rest');
    });
    it('is knocked down by a trunk', () => {
        const d = fly('driver', 1, 0.17, 0, ground(-20));
        expect(d.phase).toBe('rest');
        expect(d.z).toBeGreaterThan(-20.1);
        expect(d.z).toBeLessThan(-12);
    });
    it('flies the same every time', () => {
        const a = fly('mid', 0.8, 0.2, 0.3), b = fly('mid', 0.8, 0.2, 0.3);
        expect([a.x, a.y, a.z]).toEqual([b.x, b.y, b.z]);
    });
});
