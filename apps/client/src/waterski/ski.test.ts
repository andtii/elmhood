import { expect, it } from 'vitest';
import { cellCorner, lakesOf } from '../world/light/lightWork.ts';
import { windowOf } from '../world/water/farFiles.ts';
import { way } from '../boat/route.ts';
import { over } from '../swim/jetty.ts';
import { BATHS } from '../swim/places.ts';
import { stickTrick, trickOf, TRICKS } from '../trampoline/tricks.ts';
import { isWaterski } from './anim.ts';
import { boatOf, leadFree, newTow, ROPE, START, towAt, track, WATER } from './track.ts';
import { CRUISE, mostFor, QUICK, RIDGE, Ski, SUNK, WIDEST, type SkiIn, type SkiSaid } from './ski.ts';

const DT = 1 / 60, STILL: SkiIn = { steer: 0, fast: false, jump: false, trick: null, most: Infinity };
function run(s: Ski, secs: number, inp: Partial<SkiIn> | ((t: number) => Partial<SkiIn>) = {}) {
    const said: SkiSaid[] = [];
    for (let t = 0; t < secs; t += DT) { const q = s.tick(DT, { ...STILL, ...(typeof inp === 'function' ? inp(t) : inp) }); if (q) said.push(q); }
    return said;
}

it('goes over deep water, clear of the shores, the jetties and the passenger boat', async () => {
    const t = track(), fields = new Map<string, Awaited<ReturnType<typeof lakesOf>>>(), w = way(), o = newTow();
    const at = async (x: number, z: number) => {
        const tx = Math.floor(x / 250), ty = Math.floor(-z / 250), k = `${tx}_${ty}`;
        if (!fields.has(k)) { const c = cellCorner(tx, ty); fields.set(k, lakesOf(null, null, c.x, c.z, await windowOf(tx, ty))); }
        return fields.get(k)!.at(x, z);
    };
    expect(BATHS.some((b) => b.decks.some((j) => over(j, START[0], START[1])))).toBe(true);
    for (let i = 0; i < t.n; i++) {
        towAt(i, o);
        // the skier as far out as they get, to both sides
        for (const a of [-WIDEST, -0.5, 0, 0.5, WIDEST]) {
            const x = o.tx + Math.sin(o.yaw + a) * ROPE, z = o.tz + Math.cos(o.yaw + a) * ROPE, l = await at(x, z), where = `${i}: ${x.toFixed(0)}, ${z.toFixed(0)}`;
            expect(l && -l.d, where).toBeGreaterThan(i < 30 ? 14 : i < t.lead / 2 ? 20 : 50);
            for (const b of BATHS) for (const j of b.decks) expect(over(j, x, z, 3), where).toBe(false);
            if (i >= t.lead) for (let k = 0; k < w.n; k += 2) if (Math.hypot(w.x[k]! - x, w.z[k]! - z) < 25) throw new Error(`${where}: in the passenger boat's way`);
        }
        const d = i ? Math.hypot(t.x[i]! - t.x[i - 1]!, t.z[i]! - t.z[i - 1]!) : 2;
        expect(d, `sample ${i}`).toBeGreaterThan(0.8); expect(d, `sample ${i}`).toBeLessThan(3.2);
    }
}, 60_000);

it('finds the boat from the skier alone, wherever they swing', () => {
    const o = newTow(), t = track();
    for (let i = 10; i < t.n - 1; i += 3.7) for (const a of [-0.9, -0.3, 0, 0.6, 0.95]) {
        towAt(i, o);
        const x = o.tx + Math.sin(o.yaw + a) * ROPE, z = o.tz + Math.cos(o.yaw + a) * ROPE, q = newTow();
        for (const near of [-1, i - 0.4]) { towAt(boatOf(x, z, near), q); expect(Math.hypot(q.x - o.x, q.z - o.z), `${i} ${a} ${near}`).toBeLessThan(near < 0 ? 8 : 1.5); }   // (where the lead comes in beside the loop it may be taken for the other)
    }
    expect(boatOf(0, 0)).toBe(-1);
});

it('gets one up by oneself, and round and round', () => {
    const s = new Ski(...WATER);
    expect(s.y).toBe(-SUNK);
    expect(run(s, 3)).toEqual(['up']);
    expect(s.y).toBeCloseTo(0, 1);
    let far = 0, px = s.x, pz = s.z;
    for (let k = 0; k < 60 * 200; k++) { s.tick(DT, STILL); const d = Math.hypot(s.x - px, s.z - pz); expect(d).toBeLessThan(0.6); far += d; px = s.x; pz = s.z; }
    expect(far).toBeGreaterThan(2000);
    expect(s.v).toBeCloseTo(CRUISE, 1);
    run(s, 3, { fast: true });
    expect(s.v).toBeCloseTo(QUICK, 1);
});

it('swings out to the side one steers to, and in again', () => {
    const s = new Ski(...WATER);
    run(s, 6);
    run(s, 4, { steer: 1 });
    const o = towAt(s.i, newTow()), right = (s.x - o.x) * Math.cos(o.yaw) - (s.z - o.z) * Math.sin(o.yaw);
    expect(right).toBeGreaterThan(6);
    expect(s.off).toBeCloseTo(right, 0);
    run(s, 6);
    expect(Math.abs(s.off)).toBeLessThan(1.5);
    run(s, 4, { steer: -1 });
    expect(s.off).toBeLessThan(-6);
});

it('hops over the wake, higher with a press, and has time for a trick', () => {
    const top = (jump: boolean) => { const s = new Ski(...WATER); run(s, 6); run(s, 3, { steer: 1 }); let y = 0; run(s, 3, () => { y = Math.max(y, s.y); return { steer: -1, jump: jump && !s.air && Math.abs(Math.abs(s.off) - RIDGE) < 1 }; }); return y; };
    expect(top(false)).toBeGreaterThan(0.15);
    expect(top(true)).toBeGreaterThan(1.1);
    expect(top(true)).toBeLessThan(2.8);
    const s = new Ski(...WATER), said: SkiSaid[] = [];
    run(s, 6); run(s, 3, { steer: 1 });
    let hopped = -1;
    said.push(...run(s, 4, (t) => { if (s.air && hopped < 0) hopped = t; const since = hopped < 0 ? -1 : t - hopped; return { steer: hopped < 0 ? -1 : 0, jump: hopped < 0 && Math.abs(Math.abs(s.off) - RIDGE) < 1, trick: since > 0.05 && since < 0.2 ? 'back' : null }; }));
    expect(said).toContain('trick'); expect(said).toContain('land'); expect(said).not.toContain('fall');
});

it('never starts a trick by steering over the wake; one begun too late is a fall, and the boat comes back', () => {
    const s = new Ski(...WATER);
    run(s, 6); run(s, 3, { steer: 1 });
    expect(run(s, 5, { steer: -1, trick: 'left' })).not.toContain('trick');
    run(s, 3);
    let began = false;
    const said = run(s, 1.5, (t) => { const late = s.air && s.vy < -0.3 && !began; if (s.trick) began = true; return { jump: t === 0, trick: late ? 'front' : null }; });
    expect(began).toBe(true); expect(said).toContain('fall');
    expect(s.anim).toBe('wski-wait');
    expect(run(s, 8)).toContain('up');
    expect(isWaterski(s.anim)).toBe(true);
    expect(TRICKS.front.time).toBeGreaterThan(0.5);
});

it('tells the others the tricks a figure knows (kuller/animate.ts)', () => {
    expect(['wski', 'wski-wait', 'wski-front', 'wski-left', 'tramp-back', 'swim-dive'].map(trickOf)).toEqual([null, null, 'front', 'left', 'back', null]);
});

it('takes the trick from the stick, as on a trampoline', () => {
    expect([[1, 0], [-1, 0], [0, -1], [0.3, 0.9], [0.1, 0.1], [0, 0]].map(([a, b]) => stickTrick(a!, b!))).toEqual(['front', 'back', 'left', 'right', null, null]);
});

it('keeps its distance to those ahead and stops for a swimmer', () => {
    const s = new Ski(...WATER), o = newTow();
    run(s, 10);
    towAt(s.i + 40, o);
    const swimmer = { x: o.x, z: o.z };
    for (let k = 0; k < 60 * 20; k++) s.tick(DT, { ...STILL, most: mostFor(s.i, [swimmer]) });
    towAt(s.i, o);
    expect(Math.hypot(o.x - swimmer.x, o.z - swimmer.z)).toBeGreaterThan(8);
    expect(s.v).toBeLessThan(0.5);
    expect(mostFor(s.i, [])).toBe(Infinity);
});

it('waits for the passenger boat, and seldom', () => {
    let free = 0;
    for (let t = 0; t < 1200; t += 10) if (leadFree(Date.UTC(2026, 6, 10, 10) + t * 1000)) free++;
    expect(free).toBeGreaterThan(80); expect(free).toBeLessThan(120);
});
