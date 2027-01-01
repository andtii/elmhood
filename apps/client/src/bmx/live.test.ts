import { expect, it } from 'vitest';
import { RIDE_MAX, playerRide } from '@elmhood/protocol';
import { heard as onTheMountain } from '../berget/live.ts';
import { BEHIND, hearAll, heard, place, told, type Mate, type Net } from './live.ts';
import { newRider } from './sim.ts';

const from = (list: { t: number; e: { ride?: string } }[], on = { is: true }): Net => ({ online: () => true, *others() { if (on.is) yield { id: 4, pid: 'p', name: 'Anna', samples: list }; } });
it('tells in few enough signs, and the server lets them through', () => {
    const r = newRider({ x: -56.12, y: 22.5, z: -20.3, yaw: -300.2 }); Object.assign(r, { air: true, vx: -19.2, vy: -12.3, vz: 14.4, flip: -12.5, pitch: -0.6, lean: -0.6, trick: 'hands', trickT: 0.5, charge: 1, down: 1.7 }); const s = told(r, true, 1234560, 999999999, true); expect(s.length).toBeLessThan(RIDE_MAX - 30); expect(playerRide(s)).toBe(s); expect(heard(s)!.n[4]).toBe(-5612); expect(onTheMountain(s, 0)).toBeNull();
});
it('does not hear the mountain\'s riders, nor what is no ride', () => { for (const s of [undefined, '', '1,2,3', '7300,1', '123456,0,1,-1,0,0,0,1,2,3,4,5,6,7,8,9,1', `${told(newRider(), false, 0, 1, true)},4`, told(newRider({ x: 900, y: 0, z: 0, yaw: 0 }), false, 0, 1, true)]) expect(heard(s)).toBeNull(); });
it('draws another smoothly a moment behind, and says once that they came and went', () => {
    const list: { t: number; e: { ride?: string } }[] = [], r = newRider({ x: -40, y: 22.5, z: 0, yaw: Math.PI / 2 }); r.v = 8; for (let t = 0; t <= 4000; t += 133) { r.x = -40 + t * 0.008; list.push({ t: 9000 + t + (t % 3) * 15, e: { ride: told(r, true, 100, 500 + t, true) } }); }
    const all = new Map<number, Mate>(), on = { is: true }, seen = (now: number) => hearAll(all, from(list.filter((s) => s.t <= now), on)); let came = 0, was = NaN; for (let now = 9000; now < 12800; now += 16) { came += seen(now).came.length; const m = all.get(4)!; place(m, now, 0.016); if (now > 10000) { const want = -40 + (now - 9000 - BEHIND) * 0.008; expect(Math.abs(m.r.x - want)).toBeLessThan(0.4); if (was === was) { expect(m.r.x - was).toBeGreaterThan(0.05); expect(m.r.x - was).toBeLessThan(0.25); } was = m.r.x; } }
    expect(came).toBe(1); expect(all.get(4)!.pedals).toBe(true); on.is = false; expect(seen(13000).gone.map((m) => m.name)).toEqual(['Anna']);
});
it('is there at once where the lift puts one', () => { const r = newRider({ x: 31, y: 2, z: 138, yaw: 0 }), a = told(r, false, 0, 1000, true); Object.assign(r, { y: 16.5, z: 18 }); const list = [{ t: 1000, e: { ride: a } }, { t: 1125, e: { ride: told(r, false, 0, 1125, true) } }], all = new Map<number, Mate>(); hearAll(all, from(list)); const m = all.get(4)!; for (let now = 1250; now < 1500; now += 10) { place(m, now, 0.01); expect([138, 18]).toContain(m.r.z); } });
