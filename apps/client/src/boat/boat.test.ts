// The boat against a real Rapier world and the real player body: carried over the lake at full speed, on foot and on a
// bench, and kept aboard where nobody could swim back.
import { beforeAll, beforeEach, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { environment } from '../sky/environment.ts';
import { clock } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { seatPress, seatUi } from '../seats/state.ts';
import { over } from '../swim/jetty.ts';
import { okAboard } from '@elmhood/protocol';
import { aboard as place } from '../state.ts';
import { toLocal, toWorld } from '../vehicles/cabin.ts';
import { letGo } from '../vehicles/rider.ts';
import { vehiclePress, vehicleUi } from '../vehicles/ui.ts';
import { DECK, ON } from './plan.ts';
import { boatNear, boats, boatStep, boatTick, decksAfloat, dropBoats, gateOpen, LEVEL, onBoat, ride } from './riding.ts';
import { boatAt, STOPS, way } from './route.ts';

const DT = 1 / 60, T0 = Date.UTC(2026, 6, 10, 10, 0, 0);
beforeAll(async () => { await RAPIER.init(); });
let world: RAPIER.World, p: PlayerBody;
const turn = { set: NaN, add: 0 };
/** `secs` of ticks; `go`: the way walked, in the boat's own frame. */
function run(secs: number, go: [number, number] = [0, 0], walk = 0, each?: () => void) {
    for (let i = 0; i < secs / DT; i++) {
        clock.t += DT * 1000;
        boatTick(RAPIER, world, DT, p.curr.x, p.curr.z);
        world.step();
        turn.add = 0;
        const seated = boatStep(p, true, DT, walk, turn), f = boats[0]!.f, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
        if (!seated) p.step(DT, { x: go[0] * c + go[1] * s, z: -go[0] * s + go[1] * c, jump: false });
        each?.();
    }
}
const local = () => toLocal(boats[0]!.f, p.curr.x, p.curr.y, p.curr.z, { x: 0, y: 0, z: 0 });
/** Boat 0 at `s` seconds into its round, the player on its deck. */
function aboard(s: number, at = { x: 0, y: DECK.floor, z: 1 }) {
    clock.t = T0 + s * 1000;
    const f = boats[0]!.f;
    boatAt(0, clock.t, LEVEL, f);
    boatTick(RAPIER, world, DT, f.x, f.z);
    const w = toWorld(f, at.x, at.y, at.z, { x: 0, y: 0, z: 0 });
    p.place(w.x, w.y + 0.02, w.z);
}
beforeEach(() => {
    clock.snapped = false;
    dropBoats(); ride.forget(); boats[0]!.taken.clear(); vehiclePress.main = seatPress.pressed = false; vehicleUi.note = '';
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); p = new PlayerBody(RAPIER, world);
});

it('carries whoever stands on deck at full speed, and the rail holds where one cannot swim back', () => {
    aboard(400);
    run(0.5);
    const from = local();
    run(4);
    expect(boats[0]!.f.v).toBeGreaterThan(17);
    expect(onBoat()).toBe(true);
    const a = local();
    expect(Math.hypot(a.x - from.x, a.z - from.z)).toBeLessThan(0.05);
    expect(a.y).toBeCloseTo(DECK.floor, 1);
    expect(gateOpen(boats[0]!.f)).toBe(false);
    for (const go of [[3, 0], [-3, 0], [0, 3], [0, -3]] as const) { run(2.5, [go[0], go[1]]); const l = local(); expect(Math.abs(l.x), `${go}`).toBeLessThan(DECK.wall); expect(l.y, `${go}`).toBeGreaterThan(DECK.floor - 0.1); }
});

it('sits on a bench, turns with the boat and gets up; the seat has a name the server knows', () => {
    aboard(400, { x: 0.3, y: DECK.floor, z: 2.5 });
    run(1);
    expect(seatUi.act).toBe('sit');
    seatPress.pressed = true;
    run(3);
    expect(ride.seat).toBeGreaterThanOrEqual(0);
    expect(place.at).toMatchObject({ t: 'boat0', c: 0, s: ride.seat });
    expect(okAboard(place.at!)).toBe(true);
    expect(seatUi.act).toBe('up');
    place.refused = true;        // somebody was there first
    run(0.1);
    expect([ride.seat, place.at?.s, onBoat()]).toEqual([-1, undefined, true]);
    expect(Math.abs(local().x)).toBeLessThan(0.3);
});

it('takes one on at a jetty and lets one off at the next', () => {
    const c = way().calls;
    // on the jetty at Bökhult just before it goes
    aboard(2400 - 20, { x: -2.6, y: DECK.floor, z: 0.7 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(3, 0.5, 3).setTranslation(p.curr.x, LEVEL + 0.45 - 0.5, p.curr.z));
    run(0.5);
    expect([boatNear(p), vehicleUi.main, onBoat()]).toEqual([true, 'on', false]);
    vehiclePress.main = true;
    run(1);
    expect([vehicleUi.main, onBoat()]).toEqual(['off', true]);
    expect(Math.abs(local().x - ON.x)).toBeLessThan(0.3);
    // (it goes: the line says where to)
    run(20);
    expect(vehicleUi.note).toMatch(/^Nästa brygga: Möckelns badplats, framme \d\d:\d\d$/);
    expect(vehicleUi.main).toBe('');
    clock.t = T0 + (c[1]!.arr + 5) * 1000;
    run(0.02); aboard(c[1]!.arr + 5); run(1);
    expect(vehicleUi.main).toBe('off');
    vehiclePress.main = true;
    run(DT);
    expect([onBoat(), place.at]).toEqual([false, undefined]);
    expect(over({ ...STOPS[1]!.deck, wid: 3 }, p.curr.x, p.curr.z, 0.2)).toBe(true);
});

it('costs nobody in town anything', () => {
    aboard(400);
    expect(boats.some((b) => b.bodies)).toBe(true);
    boatTick(RAPIER, world, DT, 0, 0);
    expect(boats.some((b) => b.bodies)).toBe(false);
    expect(boats.every((b) => b.f.x === 1e9 && b.frame.x === 1e9)).toBe(true);
});

it('is a deck to climb up on for a swimmer', () => {
    aboard(5);
    run(0.1);
    const [d] = [...decksAfloat()];
    expect(d!.top).toBeCloseTo(LEVEL + DECK.floor, 1);
    expect(over(d!.j, p.curr.x, p.curr.z)).toBe(true);
});

it('stays aboard through wind chop at a stop and the first moments of departure', () => {
    const saved = environment.wind;
    try {
        environment.wind = 12;
        aboard(-5, { x: 0.6, y: DECK.floor, z: 1 });
        run(0.5);
        const first = local();
        let drift = 0, high = -Infinity, low = Infinity;
        run(9, [0, 0], 0, () => {
            const l = local(), f = boats[0]!.f;
            drift = Math.max(drift, Math.hypot(l.x - first.x, l.z - first.z));
            high = Math.max(high, f.y); low = Math.min(low, f.y);
        });
        expect(onBoat()).toBe(true);
        expect(high - low).toBeGreaterThan(0.04);
        expect(drift).toBeLessThan(0.02);
    } finally { environment.wind = saved; }
});

it('lets go of whoever jumps by the map: not taken back over a shut gate, and their state says nothing of it, also where there is no boat', () => {
    for (const [s, x, z] of [[400, 74, -60], [5, 74, -60], [400, 0, 30]] as const) {
        aboard(s, { x: 0.3, y: DECK.floor, z: 2.5 });
        run(0.5);
        seatPress.pressed = true;
        run(0.5);
        const { seat } = ride, f = boats[0]!.f;
        expect(place.at).toMatchObject({ t: 'boat0', s: seat });
        // (as Player.tsx does it when one jumps; the last one lands so near that the boat is still there)
        letGo();
        expect([ride.key, place.at, boats[0]!.taken.has(seat)]).toEqual(['', undefined, false]);
        const to = x === 0 ? { x: f.x + z, z: f.z } : { x, z };
        p.place(to.x, 141.64, to.z);
        for (let i = 0; i < 30; i++) { clock.t += DT * 1000; boatTick(RAPIER, world, DT, p.curr.x, p.curr.z); if (boatNear(p)) boatStep(p, true, DT, 0, turn); }
        expect(Math.hypot(p.curr.x - to.x, p.curr.z - to.z)).toBeLessThan(0.1);
        expect([onBoat(), place.at]).toEqual([false, undefined]);
    }
});

it('says so too when the boat is gone from under one some other way', () => {
    aboard(400);
    run(0.5);
    expect(place.at?.t).toBe('boat0');
    p.place(74, 141.64, -60);
    run(0.2);
    expect([onBoat(), place.at]).toEqual([false, undefined]);
});
