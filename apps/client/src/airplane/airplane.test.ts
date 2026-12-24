// The jump plane against a real Rapier world and the real player body: in by its door, on a seat, up and round and down again.
import { beforeAll, beforeEach, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { clock } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { remotes } from '../net/net.ts';
import { seatPress } from '../seats/state.ts';
import { aboard } from '../state.ts';
import { toLocal, toWorld } from '../vehicles/cabin.ts';
import { letGo } from '../vehicles/rider.ts';
import { vehiclePress, vehicleUi } from '../vehicles/ui.ts';
import { flights, way } from './flight.ts';
import { airplane } from './model.ts';
import { DOOR, OFF, ROOM, SEATS } from './plan.ts';
import { Pilot } from '../glide/pilot.ts';
import { skyJump } from '../glide/ui.ts';
import { dropPlane, HOME, inPlane, KEY, plane, planeNear, planeStep, planeTick, waitLine } from './riding.ts';

const DT = 1 / 60, T0 = Date.UTC(2027, 6, 7, 7, 0, 0);
beforeAll(async () => { await RAPIER.init(); });
let world: RAPIER.World, p: PlayerBody;
const turn = { set: NaN, add: 0 }, at = { x: 0, y: 0, z: 0 };
function run(secs: number, go: [number, number] = [0, 0]) {
    for (let i = 0; i < secs / DT; i++) {
        clock.t += DT * 1000;
        planeTick(RAPIER, world, DT, p.curr.x, p.curr.y, p.curr.z);
        world.step();
        if (planeStep(p, true, DT, 0, turn)) continue;
        const c = Math.cos(plane.f.yaw), s = Math.sin(plane.f.yaw);
        p.step(DT, { x: go[0] * c + go[1] * s, z: -go[0] * s + go[1] * c, jump: false });
    }
}
/** Stood at (x, z) on its floor, as it is now. */
const put = (x: number, z: number) => { toWorld(plane.f, x, ROOM.floor + 0.02, z, at); p.place(at.x, at.y, at.z); p.step(DT, { x: 0, z: 0, jump: false }); };
const local = () => ({ ...toLocal(plane.f, p.curr.x, p.curr.y, p.curr.z, { x: 0, y: 0, z: 0 }) });
beforeEach(() => {
    clock.snapped = false; clock.t = T0 - 30_000;
    dropPlane(); remotes.clear(); vehiclePress.main = seatPress.pressed = false; vehicleUi.note = '';
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); p = new PlayerBody(RAPIER, world);
    world.createCollider(RAPIER.ColliderDesc.cuboid(60, 1, 60).setTranslation(HOME.x, HOME.y - 1, HOME.z));
    planeTick(RAPIER, world, DT, HOME.x, HOME.y, HOME.z);
    toWorld(plane.f, OFF.x - 0.8, 0, DOOR.z, at);
    p.place(at.x, at.y, at.z);
});

it('takes one on by its door, carries one up, standing and on a seat, through its bends, and lets one off where it stood', () => {
    run(0.5);
    expect([planeNear(p), vehicleUi.main, vehicleUi.icon]).toEqual([true, 'on', 'plane']);
    vehiclePress.main = true;
    run(0.5);
    expect(inPlane()).toBe(true);
    expect(aboard.at).toMatchObject({ t: KEY, c: 0 });
    run(32);
    expect(vehicleUi.note).toMatch(/^Nu åker vi! Landar \d\d:\d\d$/);
    const w = way();
    // standing, all of its take-off and its first bends; walking about, and at the shut door
    let worst = 0;
    for (let k = 0; k < 40; k++) { run(4, k % 4 === 3 ? [-2, 0] : [0, 0]); const l = local(); worst = Math.max(worst, Math.abs(l.y - ROOM.floor)); expect(inPlane(), `${k}`).toBe(true); expect(Math.abs(l.x), `${k}`).toBeLessThan(ROOM.wall); }
    expect(worst).toBeLessThan(0.12);
    expect(plane.f.high).toBeGreaterThan(200);
    // sits down on the seat nearest, and is held on it
    const s = SEATS[7]!;
    put(0, s.z + 0.2);
    run(0.1); seatPress.pressed = true; run(20);
    expect(aboard.at?.s).toBeGreaterThanOrEqual(0);
    expect(local().y).toBeCloseTo(ROOM.floor, 1);
    // on to where it stands again
    clock.t = T0 + (w.time - 6) * 1000; run(8);
    expect(plane.f.standing).toBe(true);
    expect(vehicleUi.main).toBe('off');
    vehiclePress.main = true; run(1);
    expect([inPlane(), aboard.at]).toEqual([false, undefined]);
    expect(p.curr.y).toBeCloseTo(HOME.y, 0);
    expect(Math.hypot(p.curr.x - HOME.x, p.curr.z - HOME.z)).toBeLessThan(4);
}, 60_000);

it('lets one jump while its door is open up there, from a seat or on foot, and nobody at any other time', () => {
    const up = (t: number) => { clock.t = T0 + t * 1000; clock.snapped = true; run(DT); clock.snapped = false; run(0.2); }, w = way();
    const board = () => { skyJump.go = false; clock.t = T0 - 30_000; run(0.1); toWorld(plane.f, OFF.x - 0.8, 0, DOOR.z, at); p.place(at.x, at.y, at.z); run(0.2); vehiclePress.main = true; run(0.3); expect(inPlane()).toBe(true); };
    // the door is shut on the way up: neither X nor walking at it lets one out
    board(); up(w.opens - 20);
    expect(vehicleUi.main).toBe('');
    vehiclePress.main = true; run(1, [-3, 0]);
    expect([inPlane(), skyJump.go]).toEqual([true, false]);
    // who stands leaning on it as it opens stays in, unless they walk on
    up(w.opens - 1); run(0.6, [-3, 0]); run(1.5);
    expect([inPlane(), skyJump.go], JSON.stringify(local())).toEqual([true, false]);
    // open: X, on a seat
    up(w.opens + 3);
    expect([vehicleUi.main, vehicleUi.note]).toEqual(['jump', 'Dörren är öppen! Hoppa ut, eller följ med ner']);
    put(0, SEATS[7]!.z + 0.2); run(0.1); seatPress.pressed = true; run(0.2);
    expect(aboard.at?.s).toBeGreaterThanOrEqual(0);
    vehiclePress.main = true; run(DT);
    expect([inPlane(), skyJump.go, aboard.at, plane.taken.size, vehicleUi.note]).toEqual([false, true, undefined, 0, '']);
    expect(Math.hypot(skyJump.vx, skyJump.vz)).toBeCloseTo(plane.f.v, 1);
    expect(p.curr.y).toBeGreaterThan(HOME.y + 550);
    // or simply out through the door
    board(); up(w.opens + 10); put(-0.4, DOOR.z);
    run(2, [-3, 0]);
    expect([inPlane(), skyJump.go]).toEqual([false, true]);
    // who stays goes down with it
    board(); up(w.opens + 5); up(w.shuts + 2);
    expect([inPlane(), vehicleUi.main]).toEqual([true, '']);
    expect(vehicleUi.note).toMatch(/^Dörren stängs. Landar/);
    skyJump.go = false;
}, 60_000);

it('and the parachute brings them down near the field, whenever they jump', () => {
    const w = way(), pilot = new Pilot(RAPIER, world, () => null, () => HOME.y);
    for (let t = w.opens + 0.5; t < w.shuts; t += 4) {
        clock.t = T0 + t * 1000; planeTick(RAPIER, world, DT, HOME.x, HOME.y, HOME.z);
        const f = plane.f;
        toWorld(f, OFF.x, ROOM.floor, DOOR.z, at); p.place(at.x, at.y, at.z);
        pilot.jump(p, f.yaw, -Math.sin(f.yaw) * f.v, -Math.cos(f.yaw) * f.v);
        let secs = 0, near = Infinity;
        for (; pilot.flight && secs < 200; secs += DT) {
            // straight for where it stands
            const aim = Math.atan2(-(HOME.x - p.curr.x), -(HOME.z - p.curr.z));
            pilot.tick(p, { ahead: 0, aim, pull: false }, DT);
            near = Math.min(near, Math.hypot(p.curr.x - HOME.x, p.curr.z - HOME.z));
        }
        expect(secs).toBeGreaterThan(60); expect(secs).toBeLessThan(150);
        expect(near, `out at ${t.toFixed(0)} s`).toBeLessThan(60);
        expect(p.curr.y).toBeCloseTo(HOME.y, 0);
    }
}, 60_000);

it('carries whoever leans on its walls and its shut door all through its bends', () => {
    run(0.2); vehiclePress.main = true; run(0.5);
    let lost = 0, where = '';
    for (const t of [100, 125, 165, 235]) for (const go of [[-3, 0], [3, 0], [0, 3], [0, -3], [-2, 2]] as const) {
        clock.t = T0 + t * 1000; clock.snapped = true; run(DT); clock.snapped = false; put(-0.1, 1.5);
        for (let k = 0; k < 24; k++) { run(0.25, [go[0], go[1]]); if (!p.riding) { lost++; where += `${t} s ${go}: ${JSON.stringify(local())}\n`; } }
        expect(inPlane()).toBe(true);
        run(0.5); expect(p.riding, `${t} s, ${go}`).not.toBeNull();
    }
    expect(lost, where).toBeLessThan(5);
}, 60_000);

it('keeps whoever is in it when the page stands still for a while up there', () => {
    run(0.2); vehiclePress.main = true; run(90);
    for (const secs of [3, 40, 200]) { clock.t += secs * 1000; run(0.2); expect(inPlane(), `${secs} s`).toBe(true); expect(Math.abs(local().y - ROOM.floor)).toBeLessThan(0.3); }
}, 60_000);

it('lets go of whoever jumps by the map in the air, standing or on a seat: the shut door takes nobody back', () => {
    for (const seated of [false, true]) {
        clock.t = T0 - 30_000; planeTick(RAPIER, world, DT, HOME.x, HOME.y, HOME.z);
        toWorld(plane.f, OFF.x - 0.8, 0, DOOR.z, at); p.place(at.x, at.y, at.z);
        run(0.2); vehiclePress.main = true; run(90);
        if (seated) { put(0, SEATS[7]!.z + 0.2); run(0.1); seatPress.pressed = true; run(1); }
        expect([inPlane(), aboard.at?.t, aboard.at?.s !== undefined]).toEqual([true, KEY, seated]);
        letGo();
        expect([inPlane(), aboard.at, plane.taken.size]).toEqual([false, undefined, 0]);
        p.place(HOME.x + 20, HOME.y, HOME.z); run(1);
        expect(Math.hypot(p.curr.x - HOME.x - 20, p.curr.z - HOME.z)).toBeLessThan(0.1);
        expect([inPlane(), aboard.at]).toEqual([false, undefined]);
    }
}, 60_000);

it('says when it flies next, and is made of few enough triangles', () => {
    expect(waitLine(T0 - 1000)).toBe('Nästa flygtur går 09:00');
    expect(flights.next(T0)).toBe(T0 + 900_000);
    const g = airplane(), n = Object.values(g).reduce((s, q) => s + (q.index ? q.index.count : q.getAttribute('position').count) / 3, 0);
    expect(n).toBeLessThan(2600);
});
