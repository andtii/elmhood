import { describe, expect, it } from 'vitest';
import { discSpec, holeWind, type DiscSpec, type GolfWind, type ThrowStyle } from '@elmhood/protocol';
import { BASKET } from '@elmhood/town-kit';
import { placeHash, CROWN_STEP, ROLL_BANK, type Around, launch, release, step, windVector, type Basket, type Cast, type Disc } from './flight.ts';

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

type Opts = { style?: ThrowStyle; pitch?: number; tilt?: number; wind?: GolfWind | null; cast?: Cast; basket?: Basket | null; around?: Around | null; touch?: boolean };
/** Throws north from 1.2 m up and flies it to rest; where it ends. */
function fly(kind: string, power: number, o: Opts = {}): Disc {
    const style = o.style ?? 'bh', v = release(style, 0, o.pitch ?? 0.17, power);
    const d = launch(disc(kind), style, 0, 1.2, 0, v.vx, v.vy, v.vz, o.tilt ?? 0, o.wind ?? null, 0);
    for (let i = 0; i < 60 * 20 && d.phase !== 'rest' && d.phase !== 'basket' && d.phase !== 'lost' && d.phase !== 'water' && !(o.touch && d.phase !== 'air'); i++) step(d, 1 / 60, o.cast ?? ground(), o.basket ?? null, o.around ?? null);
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
        // where it first comes down: the flight, not what the ground does with it after
        const calm = fly('fairway', 1, { touch: true }), head = fly('fairway', 1, { touch: true, wind: { v: 6, from: 0 } }), tail = fly('fairway', 1, { touch: true, wind: { v: 6, from: 180 } });
        expect(head.x).toBeGreaterThan(calm.x + 3);
        expect(far(head)).toBeLessThan(far(calm) - 5);
        expect(far(tail)).toBeGreaterThan(far(calm));
        expect(tail.x).toBeLessThan(calm.x);
        // a wind from the east carries it west
        expect(fly('fairway', 1, { touch: true, wind: { v: 6, from: 90 } }).x).toBeLessThan(calm.x - 5);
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
        expect(d!.y).toBeGreaterThan(BASKET.floor - 0.02);
        expect(d!.y).toBeLessThan(BASKET.rim);
        expect(Math.hypot(d!.x, d!.z + 6)).toBeLessThan(BASKET.rimR);
        // too low: it meets the pole under the tray and falls by it
        const low: Basket = { x: 0, y: 1.2 - BASKET.floor + 0.3, z: -3 };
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

    it('skips when it comes in flat and fast, and rolls away on its edge when steep', () => {
        // thrown low and hard at the ground: flat, it leaves the ground again
        const v = release('bh', 0, -0.12, 1);
        const flat = launch(disc('driver'), 'bh', 0, 1.2, 0, v.vx, v.vy, v.vz, 0, null, 0);
        let skipped = false, touched = false;
        for (let i = 0; i < 600 && flat.phase !== 'rest'; i++) {
            const was = flat.phase;
            step(flat, 1 / 60, ground(), null);
            if (was === 'air' && flat.phase === 'drop') touched = true;
            if (touched && flat.y > 0.05) skipped = true;          // a low hop of a few metres
        }
        expect(skipped).toBe(true);
        // banked hard as it lands: it rolls, farther than it would skid, curling to its low side
        const roller = launch(disc('mid'), 'bh', 0, 1.2, 0, v.vx, v.vy, v.vz, -0.85, null, 0);
        const flatter = launch(disc('mid'), 'bh', 0, 1.2, 0, v.vx * 0.6, v.vy, v.vz * 0.6, 0, null, 0);
        let rolled = false;
        for (let i = 0; i < 1200 && roller.phase !== 'rest'; i++) { step(roller, 1 / 60, ground(), null); if (roller.phase === 'roll') rolled = true; }
        for (let i = 0; i < 1200 && flatter.phase !== 'rest'; i++) step(flatter, 1 / 60, ground(), null);
        expect(rolled).toBe(true);
        expect(roller.phase).toBe('rest');
        expect(ROLL_BANK).toBeLessThan(0.85);
    });
    it('rolls and skids downhill on a slope', () => {
        // ground falling to the east (+x) one in four
        const tilted: Cast = (x, y, z, dx, dy, dz, len) => {
            const g = (px: number) => -0.25 * px;
            const x1 = x + dx * len, y1 = y + dy * len;
            if (y1 > g(x1)) return null;
            const t = dy < 0 ? Math.min(len, Math.max(0, (y - g(x)) / (-dy + 0.25 * dx))) : 0;
            const n = Math.hypot(0.25, 1);
            return { t, nx: 0.25 / n, ny: 1 / n, nz: 0 };
        };
        const level = fly('mid', 0.7, { pitch: 0 });
        const slope = fly('mid', 0.7, { pitch: 0, cast: tilted });
        expect(slope.x).toBeGreaterThan(level.x + 0.3);
    });
    it('meets branches in crowns, the same on every client', () => {
        const crown = (x: number, y: number, z: number) => (z < -20 && z > -40 && y > 0.5 ? 0.35 : 0);
        const a = fly('fairway', 1, { around: { crown, water: () => false } });
        const b = fly('fairway', 1, { around: { crown, water: () => false } });
        const open = fly('fairway', 1);
        expect(far(a)).toBeLessThan(45);                       // stopped in the tree, 20..40 m out
        expect(far(open)).toBeGreaterThan(60);
        expect([a.x, a.z]).toEqual([b.x, b.z]);
        expect(placeHash(1.2, 3.4, -5.6, 1)).toBe(placeHash(1.2 + CROWN_STEP * 0.1, 3.4, -5.6, 1));
        // a bare crown lets more through than a spruce
        let spruce = 0, bare = 0;
        for (let k = 0; k < 40; k++) {
            const tree = (p: number) => (x: number, y: number, z: number) => (Math.abs(z + 25) < 3 && y > 0.3 ? p : 0);
            const v = release('bh', 0.02 * k - 0.4, 0.17, 1);
            const s1 = launch(disc('fairway'), 'bh', 0, 1.2, 0, v.vx, v.vy, v.vz, 0, null, 0), s2 = launch(disc('fairway'), 'bh', 0, 1.2, 0, v.vx, v.vy, v.vz, 0, null, 0);
            for (let i = 0; i < 1200 && s1.phase !== 'rest'; i++) step(s1, 1 / 60, ground(), null, { crown: tree(0.35), water: () => false });
            for (let i = 0; i < 1200 && s2.phase !== 'rest'; i++) step(s2, 1 / 60, ground(), null, { crown: tree(0.1), water: () => false });
            if (far(s1) < 30) spruce++;
            if (far(s2) < 30) bare++;
        }
        expect(spruce).toBeGreaterThan(bare);
    });
    it('goes through the edge of the chains thrown hard, and past a basket it misses as if it were not there', () => {
        const b: Basket = { x: 0, y: 0, z: -10 };
        const throwAt = (x: number, speed: number) => {
            const d = launch(disc('putter'), 'putt', x, 1.1, -8.5, 0, 0, -speed, 0, null, 0);    // 1.5 m out
            for (let i = 0; i < 900 && d.phase !== 'rest' && d.phase !== 'basket'; i++) step(d, 1 / 60, ground(), b);
            return d.phase;
        };
        expect(throwAt(0.0, 8)).toBe('basket');
        expect(throwAt(0.12, 8)).toBe('basket');
        expect(throwAt(0.27, 16)).toBe('rest');
        // just past the band it keeps flying
        const by = launch(disc('putter'), 'bh', 0.45, 1.2, -6, 0, 1, -14, 0, null, 0);
        for (let i = 0; i < 40; i++) step(by, 1 / 60, ground(), b);
        expect(by.z).toBeLessThan(-12);
        expect(by.phase).toBe('air');
        expect(by.plate!.hit).toBe(false);
    });
    it('says what it hits, for the sounds: once, at the step it happens', () => {
        const events = (kind: string, cast: Cast, around: Around | null = null) => {
            const v = release('bh', 0, 0.17, 1), d = launch(disc(kind), 'bh', 0, 1.2, 0, v.vx, v.vy, v.vz, 0, null, 0), all: string[] = [];
            for (let i = 0; i < 60 * 20 && !['rest', 'basket', 'lost', 'water'].includes(d.phase); i++) { step(d, 1 / 60, cast, null, around); if (d.event) all.push(d.event); }
            return all;
        };
        expect(events('mid', ground()).filter((e) => e === 'ground').length).toBe(1);
        expect(events('mid', ground()).some((e) => e === 'trunk' || e === 'water' || e === 'branches')).toBe(false);
        expect(events('mid', ground(-20))[0]).toBe('trunk');
        expect(events('mid', ground(), { crown: () => 0, water: (_x, z) => z < -30 }).at(-1)).toBe('water');
        expect(events('mid', ground(), { crown: () => 1, water: () => false })[0]).toBe('branches');
    });
    it('goes into the water where it lands in it', () => {
        const lake = (x: number, z: number) => z < -30;
        const d = fly('fairway', 1, { around: { crown: () => 0, water: lake } });
        const down = fly('fairway', 1, { touch: true });
        expect(d.phase).toBe('water');
        expect(Math.abs(d.z - down.z)).toBeLessThan(0.5);      // where it came down, not where it would skid to
    });
});
