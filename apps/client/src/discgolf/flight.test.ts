import { describe, expect, it } from 'vitest';
import { CHAINS_LOW, discSpec, holeWind, TRAY_Y, type DiscSpec, type GolfWind, type ThrowStyle } from '@elmhood/protocol';
import { launch, release, step, windVector, type Basket, type Cast, type Disc } from './flight.ts';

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

type Opts = { style?: ThrowStyle; pitch?: number; tilt?: number; wind?: GolfWind | null; cast?: Cast; basket?: Basket | null };
/** Throws north from 1.2 m up and flies it to rest; where it ends. */
function fly(kind: string, power: number, o: Opts = {}): Disc {
    const style = o.style ?? 'bh', v = release(style, 0, o.pitch ?? 0.17, power);
    const d = launch(disc(kind), style, 0, 1.2, 0, v.vx, v.vy, v.vz, o.tilt ?? 0, o.wind ?? null, 0);
    for (let i = 0; i < 60 * 20 && d.phase !== 'rest' && d.phase !== 'basket' && d.phase !== 'lost'; i++) step(d, 1 / 60, o.cast ?? ground(), o.basket ?? null);
    return d;
}
const far = (d: Disc) => -d.z;

describe('disc flight', () => {
    it('flies as far as each disc should, thrown flat at full power', () => {
        const putter = far(fly('putter', 1)), mid = far(fly('mid', 1)), fairway = far(fly('fairway', 1)), turn = far(fly('turndriver', 1)), driver = far(fly('driver', 1));
        expect(putter).toBeGreaterThan(45);
        expect(putter).toBeLessThan(65);
        expect(mid).toBeGreaterThan(putter + 8);
        expect(fairway).toBeGreaterThan(mid + 5);
        expect(turn).toBeGreaterThan(fairway + 10);
        expect(driver).toBeGreaterThan(fairway);
        expect(turn).toBeLessThan(115);
    });
    it('turns and fades by its numbers: the overstable driver hooks left, the understable mid goes right', () => {
        expect(fly('driver', 1).x).toBeLessThan(-12);
        expect(fly('turnmid', 1).x).toBeGreaterThan(8);
        expect(Math.abs(fly('putter', 1).x)).toBeLessThan(2);
        // thrown softer, the understable mid hardly turns (it isn't fast enough)
        expect(fly('turnmid', 0.75).x).toBeLessThan(fly('turnmid', 1).x - 8);
    });
    it('curves left thrown hyzer and right thrown anhyzer; a forehand mirrors a backhand', () => {
        const flat = fly('fairway', 1), hyzer = fly('fairway', 1, { tilt: 0.3 }), anhyzer = fly('fairway', 1, { tilt: -0.3 });
        expect(hyzer.x).toBeLessThan(flat.x - 10);
        expect(anhyzer.x).toBeGreaterThan(flat.x + 10);
        expect(fly('driver', 1, { style: 'fh' }).x).toBeGreaterThan(10);
    });
    it('turns more into a headwind and fades more and flies farther with a tailwind', () => {
        const calm = fly('fairway', 1), head = fly('fairway', 1, { wind: { v: 6, from: 0 } }), tail = fly('fairway', 1, { wind: { v: 6, from: 180 } });
        expect(head.x).toBeGreaterThan(calm.x + 3);
        expect(far(head)).toBeLessThan(far(calm) - 5);
        expect(far(tail)).toBeGreaterThan(far(calm));
        expect(tail.x).toBeLessThan(calm.x);
        // a wind from the east carries it west
        expect(fly('fairway', 1, { wind: { v: 6, from: 90 } }).x).toBeLessThan(calm.x - 5);
    });
    it('putts straight and short', () => {
        const p = fly('putter', 1, { style: 'putt', pitch: 0.1 });
        expect(p.x).toBe(0);
        expect(far(p)).toBeLessThan(18);
    });
    it('is caught by the chains and lies in the tray', () => {
        const b: Basket = { x: 0, y: 0, z: -6 };
        const putts = Array.from({ length: 50 }, (_, i) => i / 50).map((p) => fly('putter', p, { style: 'putt', pitch: 0.1, basket: b }));
        expect(putts[0].phase).toBe('rest');                           // short
        const d = putts.find((p) => p.phase === 'basket');
        expect(d).toBeDefined();
        expect(d!.y).toBe(TRAY_Y);
        expect(d!.z).toBe(-6);
        // too low: under the chains, it flies on (no basket collider here) and lands beyond
        const low: Basket = { x: 0, y: 1.2 - CHAINS_LOW + 0.3, z: -3 };
        expect(fly('putter', 0.4, { style: 'putt', pitch: 0.12, basket: low }).phase).toBe('rest');
    });
    it('is knocked down by a trunk', () => {
        const d = fly('fairway', 1, { cast: ground(-20) });
        expect(d.phase).toBe('rest');
        expect(d.z).toBeGreaterThan(-20.1);
        expect(d.z).toBeLessThan(-12);
    });
    it('flies the same every time', () => {
        const a = fly('mid', 0.8, { pitch: 0.2, tilt: 0.3, wind: { v: 4, from: 200 } }), b = fly('mid', 0.8, { pitch: 0.2, tilt: 0.3, wind: { v: 4, from: 200 } });
        expect([a.x, a.y, a.z]).toEqual([b.x, b.y, b.z]);
    });
});

describe('wind on a hole', () => {
    it('blows the way it says', () => {
        const n = windVector({ v: 5, from: 0 });
        expect(n.x).toBeCloseTo(0);
        expect(n.z).toBeCloseTo(5);
        expect(windVector({ v: 5, from: 90 }).x).toBeCloseTo(-5);
        expect(windVector(null)).toEqual({ x: 0, z: 0 });
    });
    it("is the town's, a little different on each hole, softened by the trees", () => {
        const a = holeWind(8, 270, 1048576, 0, 0.6), b = holeWind(8, 270, 1048576, 1, 0.6);
        expect(a.v).toBeGreaterThanOrEqual(8 * 0.75 * 0.6 - 0.1);
        expect(a.v).toBeLessThanOrEqual(8 * 1.25 * 0.6 + 0.1);
        expect(Math.abs(a.from - 270)).toBeLessThanOrEqual(20);
        expect(a).not.toEqual(b);
        expect(holeWind(8, 270, 1048576, 0, 0.6)).toEqual(a);
        expect(holeWind(40, 0, 1, 0, 1).v).toBeLessThanOrEqual(14 * 1.25);
        // nobody reported: a breeze of its own
        const own = holeWind(-1, 0, 7, 3, 1);
        expect(own.v).toBeGreaterThanOrEqual(1);
        expect(own.v).toBeLessThanOrEqual(4);
    });
});
