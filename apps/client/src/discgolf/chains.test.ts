import { describe, expect, it } from 'vitest';
import { BASKET as B } from '@elmhood/town-kit';
import { Chains, holed, NODES, settled, strandLinks, strandStart, STRANDS, type Plate } from './chains.ts';

const plate = (o: Partial<Plate>): Plate => ({ x: 0, y: 1.1, z: 0.5, vx: 0, vy: 0, vz: 0, nx: 0, ny: 1, nz: 0, wx: 0, wy: 0, wz: 0, hit: false, t: 0, still: 0, ...o });
type End = 'in' | 'top' | 'out' | 'past';
/** Throws a disc at the basket from half a metre out, and how it ends. `soon`: as soon as it is down inside the
 *  tray's rim, which it never leaves again (a quarter of the ticks: most of them are a disc rocking to rest). */
function end(o: Partial<Plate>, chains = new Chains(), soon = false): { end: End; p: Plate; chains: Chains } {
    const p = plate(o);
    for (let i = 0; i < 400; i++) {
        chains.tick(1 / 60, p);
        if (soon && p.y < B.rim - 0.02 && Math.hypot(p.x, p.z) < B.rimR) return { end: 'in', p, chains };
        if (settled(p)) return { end: holed(p) ? 'in' : 'top', p, chains };
        if (p.y < 0.25 || (Math.hypot(p.x, p.z) > 0.56 && p.x * p.vx + p.z * p.vz > 0)) return { end: p.hit ? 'out' : 'past', p, chains };
    }
    throw new Error('never came to rest');
}
const longest = (c: Chains) => {
    let l = 0;
    for (let s = 0; s < STRANDS; s++) for (let i = 0; i < strandLinks(s); i++) {
        const o = (strandStart(s) + i) * 3;
        l = Math.max(l, Math.hypot(c.p[o + 3]! - c.p[o]!, c.p[o + 4]! - c.p[o + 1]!, c.p[o + 5]! - c.p[o + 2]!));
    }
    return l;
};

describe("a basket's chains", () => {
    it('hang still from the rack to the pole, slack into the tray', () => {
        const c = new Chains();
        expect(c.awake).toBe(false);
        let low = 9, far = 0;
        for (let i = 0; i < NODES; i++) { low = Math.min(low, c.p[i * 3 + 1]!); far = Math.max(far, Math.hypot(c.p[i * 3]!, c.p[i * 3 + 2]!)); }
        expect(low).toBeGreaterThan(B.floor + 0.02);
        expect(low).toBeLessThan(B.outer.endY);          // the belly hangs lower than the ring it ends in
        expect(far).toBeLessThan(B.bandR);
        expect(longest(c)).toBeLessThan(B.pitch * 1.03);
        // and still do after a while
        const was = c.p.slice();
        c.shove(0, 0);
        for (let i = 0; i < 120; i++) c.tick(1 / 60, null);
        for (let i = 0; i < NODES * 3; i++) expect(Math.abs(c.p[i]! - was[i]!)).toBeLessThan(0.004);
    });
    it('swing when bumped and come to rest again', () => {
        const c = new Chains(), was = c.p.slice();
        c.shove(1, 0);
        let moved = 0, n = 0;
        for (; n < 60 * 12 && c.awake; n++) { c.tick(1 / 60, null); for (let i = 0; i < NODES * 3; i++) moved = Math.max(moved, Math.abs(c.p[i]! - was[i]!)); }
        expect(moved).toBeGreaterThan(0.03);
        expect(c.awake).toBe(false);
        expect(longest(c)).toBeLessThan(B.pitch * 1.05);
    });
    it('take the speed of a putt: it drops into the tray and lies there', () => {
        // 24 discs a speed, up to 0.18 m off the middle, a little high and low, tilted either way; the first two are
        // watched until they lie still
        const c = new Chains();
        const share = (speed: number, from: number, to: number) => {
            let n = 0;
            for (let i = 0; i < 24; i++) {
                const x = (from + ((i * 0.618) % 1) * (to - from)) * (i % 2 ? 1 : -1), bank = (((i * 0.73) % 1) - 0.5) * 0.5;
                c.reset();
                const e = end({ x, y: 0.95 + ((i * 0.414) % 1) * 0.28, vz: -speed, vy: speed < 6 ? 0.8 : -0.5, nx: -Math.sin(bank), ny: Math.cos(bank) }, c, i >= 2);
                if (e.end !== 'in') continue;
                n++;
                expect(e.p.y).toBeGreaterThan(B.floor - 0.01);
                expect(Math.hypot(e.p.x, e.p.z)).toBeLessThan(B.rimR);
            }
            return n / 24;
        };
        for (const speed of [4, 6, 8]) expect(share(speed, 0, 0.18)).toBeGreaterThan(0.94);
        // a drive straight into it stays more often than not; one through the edge doesn't
        const drive = share(20, 0, 0.18);
        expect(drive).toBeGreaterThan(0.5);
        expect(drive).toBeLessThan(0.92);
        expect(share(12, 0.24, 0.3)).toBeLessThan(0.1);
    }, 30000);
    it('are knocked about by it, and never pulled apart', () => {
        const c = new Chains(), p = plate({ x: 0.05, vz: -20 }), was = c.p.slice();
        let moved = 0, struck = 0;
        for (let i = 0; i < 90; i++) {
            c.tick(1 / 60, p);
            struck = Math.max(struck, c.struck);
            for (let k = 0; k < NODES * 3; k++) { expect(Number.isFinite(c.p[k]!)).toBe(true); moved = Math.max(moved, Math.abs(c.p[k]! - was[k]!)); }
            expect(longest(c)).toBeLessThan(B.pitch * 2);
        }
        expect(moved).toBeGreaterThan(0.1);
        expect(struck).toBeGreaterThan(0.5);
    });
    it('let a hard throw through at the edge, and miss what goes by', () => {
        expect(end({ x: 0.29, vz: -15 }).end).toBe('out');
        expect(end({ x: -0.29, vz: -15 }).end).toBe('out');
        expect(end({ x: 0.45, vz: -8 }).end).toBe('past');
        // off the outside of the tray, off the band
        expect(end({ y: 0.74, vz: -7 }).end).toBe('out');
        expect(end({ y: 1.4, vz: -12 }).end).toBe('out');
    });
    it('a disc dropped on top of the rack lies there: not in', () => {
        const e = end({ x: 0.08, y: 1.7, z: 0.05, vy: -1 });
        expect(e.end).toBe('top');
        expect(e.p.y).toBeGreaterThan(B.band0);
    });
    it('do the same every time, also after somebody swung them', () => {
        const a = end({ x: 0.11, vz: -9 }), c = new Chains();
        c.shove(2, 1);
        for (let i = 0; i < 20; i++) c.tick(1 / 60, null);
        c.reset();
        const b = end({ x: 0.11, vz: -9 }, c);
        expect([b.end, b.p.x, b.p.y, b.p.z]).toEqual([a.end, a.p.x, a.p.y, a.p.z]);
    });
});
