// The balloon against a real Rapier world and the real player body: a whole flight aboard, and the edge that holds.
import { beforeAll, beforeEach, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { clock } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { aboard } from '../state.ts';
import { toLocal } from '../vehicles/cabin.ts';
import { letGo } from '../vehicles/rider.ts';
import { vehiclePress, vehicleUi } from '../vehicles/ui.ts';
import { remotes } from '../net/net.ts';
import { FIELD, way, wayOf } from './flight.ts';
import { FLOOR, HX, HZ, SEATS } from './plan.ts';
import { balloon, balloonNear, balloonStep, balloonTick, dropBalloon, inBasket, KEY, waitLine } from './riding.ts';

const DT = 1 / 60, T0 = Date.UTC(2027, 0, 2, 9, 0, 0);
beforeAll(async () => { await RAPIER.init(); });
let world: RAPIER.World, p: PlayerBody;
const turn = { set: NaN, add: 0 };
function run(secs: number, go: [number, number] = [0, 0]) {
    for (let i = 0; i < secs / DT; i++) {
        clock.t += DT * 1000;
        balloonTick(RAPIER, world, DT, p.curr.x, p.curr.y, p.curr.z);
        world.step();
        balloonStep(p, true, DT, 0, turn);
        const c = Math.cos(balloon.f.yaw), s = Math.sin(balloon.f.yaw);
        p.step(DT, { x: go[0] * c + go[1] * s, z: -go[0] * s + go[1] * c, jump: false });
    }
}
const local = () => toLocal(balloon.f, p.curr.x, p.curr.y, p.curr.z, { x: 0, y: 0, z: 0 });
beforeEach(() => {
    clock.snapped = false;
    dropBalloon(); remotes.clear(); vehiclePress.main = false; vehicleUi.note = '';
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); p = new PlayerBody(RAPIER, world);
    world.createCollider(RAPIER.ColliderDesc.cuboid(60, 1, 60).setTranslation(FIELD.x, FIELD.y - 1, FIELD.z));
});

it('takes one on, holds one in the whole way up, and lets one off on the grass', () => {
    clock.t = T0 - 20_000;
    p.place(FIELD.x - 2.6, FIELD.y, FIELD.z);
    run(1);
    expect([balloonNear(p), vehicleUi.main]).toEqual([true, 'on']);
    vehiclePress.main = true;
    run(1);
    expect(inBasket()).toBe(true);
    expect(aboard.at).toMatchObject({ t: KEY, c: 0 });
    run(20);
    expect(vehicleUi.note).toMatch(/^Nu lyfter vi! Landar \d\d:\d\d$/);
    run(70);
    expect(p.curr.y).toBeGreaterThan(FIELD.y + 40);
    for (const go of [[3, 0], [-3, 0], [0, 3], [0, -3]] as const) { run(2, [go[0], go[1]]); const l = local(); expect(Math.abs(l.x), `${go}`).toBeLessThan(HX); expect(Math.abs(l.z), `${go}`).toBeLessThan(HZ); expect(l.y).toBeCloseTo(FLOOR, 1); }
    // the last half minute of it
    const time = way(wayOf(T0)).time;
    const l0 = local();
    clock.t = T0 + (time - 40) * 1000;
    balloonTick(RAPIER, world, DT, p.curr.x, p.curr.y, p.curr.z);
    const f = balloon.f;
    p.place(f.x + l0.x * Math.cos(f.yaw) + l0.z * Math.sin(f.yaw), f.y + FLOOR + 0.02, f.z - l0.x * Math.sin(f.yaw) + l0.z * Math.cos(f.yaw));
    run(45);
    expect(local().y).toBeCloseTo(FLOOR, 1);
    expect([balloon.f.standing, vehicleUi.main]).toEqual([true, 'off']);
    vehiclePress.main = true;
    run(DT);
    expect([inBasket(), aboard.at]).toEqual([false, undefined]);
    run(1);
    expect(p.curr.y).toBeCloseTo(FIELD.y, 1);
}, 60_000);

it('loses nobody when the page stands still for a while up there', () => {
    clock.t = T0 - 5000;
    p.place(FIELD.x - 2.6, FIELD.y, FIELD.z);
    run(0.5); vehiclePress.main = true; run(40);
    expect(p.curr.y).toBeGreaterThan(FIELD.y + 15);
    for (const secs of [3, 20, 200]) {
        clock.t += secs * 1000;
        run(0.1);
        expect(inBasket(), `${secs} s`).toBe(true);
        run(1);
        expect(local().y, `${secs} s`).toBeCloseTo(FLOOR, 1);
    }
    // and one who slept through the landing wakes in it, on the grass
    clock.t = T0 + 22 * 60_000; clock.snapped = true;
    balloonTick(RAPIER, world, DT, p.curr.x, p.curr.y, p.curr.z); balloonStep(p, true, DT, 0, turn); p.step(DT, { x: 0, z: 0, jump: false });
    clock.snapped = false;
    run(1);
    expect(inBasket()).toBe(true);
    expect(p.curr.y).toBeCloseTo(FIELD.y + FLOOR, 1);
});

it('lets nobody slide on a page so slow that its clock jumps at every picture', () => {
    clock.t = T0 - 5000;
    p.place(FIELD.x - 2.6, FIELD.y, FIELD.z);
    run(0.5); vehiclePress.main = true; run(60);
    const at = { ...local() };
    for (let k = 0; k < 60; k++) {
        clock.t += 700; clock.snapped = true;
        balloonTick(RAPIER, world, DT, p.curr.x, p.curr.y, p.curr.z); world.step(); balloonStep(p, true, DT, 0, turn); p.step(DT, { x: 0, z: 0, jump: false });
        clock.snapped = false;
        run(3 * DT);
    }
    expect(Math.hypot(local().x - at.x, local().z - at.z)).toBeLessThan(0.05);
});

it('is full with eight in it, but throws nobody out', () => {
    clock.t = T0 - 60_000;
    const seat = (id: number) => remotes.set(id, { id, kind: 'player', name: '', samples: [{ t: 0, e: { x: 0, y: 0, z: 0, yaw: 0, aboard: { t: KEY, c: 0, x: 0, y: 0, z: 0, yaw: 0 } } }] } as never);
    for (let i = 1; i < SEATS; i++) seat(i);
    p.place(FIELD.x - 2.6, FIELD.y, FIELD.z);
    run(0.5);
    expect(vehicleUi.main).toBe('on');
    vehiclePress.main = true; run(0.5);
    expect(inBasket()).toBe(true);
    // two took the last place at once
    seat(20); seat(21); run(1);
    expect(inBasket()).toBe(true);
    vehiclePress.main = true; run(0.5);
    expect([inBasket(), vehicleUi.main]).toEqual([false, '']);
    expect(vehicleUi.note).toBe('Fullt! Nästa lyfter 10:30');
});

it('says when it flies, on the field and on the map', () => {
    expect(waitLine(Date.UTC(2026, 11, 22, 5))).toBe('Nästa flygdag: lördag 2 januari, kl. 10–20');
    expect(waitLine(T0 + 60_000)).toBe('Nästa ballong lyfter 10:30');
    expect(waitLine(T0 + 11 * 3_600_000)).toBe('Nästa flygdag: lördag 6 februari, kl. 10–20');
});

it('lets go of whoever jumps by the map in the air: the shut gate takes nobody back', () => {
    clock.t = T0 - 20_000;
    p.place(FIELD.x - 2.6, FIELD.y, FIELD.z);
    run(1);
    vehiclePress.main = true;
    run(90);
    expect([inBasket(), aboard.at?.t]).toEqual([true, KEY]);
    letGo();
    expect([inBasket(), aboard.at]).toEqual([false, undefined]);
    p.place(FIELD.x + 20, FIELD.y, FIELD.z);
    run(1);
    expect(Math.hypot(p.curr.x - FIELD.x - 20, p.curr.z - FIELD.z)).toBeLessThan(0.1);
    expect([inBasket(), aboard.at]).toEqual([false, undefined]);
}, 60_000);
