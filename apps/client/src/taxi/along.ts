// Riding along in a taxi that a friend drives (the owner's decision of 2026-12-31: friends only). The server says who is in
// which (server/src/bikes.velt, the bicycles' list), so nobody is in before it has said so and nobody stays in after. This has
// this player's own ride in one (a vehicle like the buses: vehicles/rider.ts), and what a driver sees and decides of theirs.
// Whoever wants out while it goes says so: the driver's car brakes by itself, and out they are when it stands, or after
// WAIT s whatever it does. Tested in along.test.ts.
import { ALONG_SEATS, ALONG_SLOW } from '@elmhood/protocol';
import { alongs, away, bikes } from '../bikes/store.ts';
import { isFriend } from '../friends/isFriend.ts';
import { say } from '../hud/say.ts';
import { remotes } from '../net/net.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { rideView } from '../rideview/state.ts';
import { load, save } from '../storage.ts';
import { toWorld, type CabinFrame, type P3 } from '../vehicles/cabin.ts';
import { Rider, rides, type Turn } from '../vehicles/rider.ts';
import { vehicleUi } from '../vehicles/ui.ts';
import { SEATS, carIn, carNear, carOf, frameOf, mine, outOf, type Taxi } from './taxis.ts';
import { taxiUi } from './ui.ts';

const KEY = 'elmhood:taxi-alone';
/** Slower than this one gets out at once (m/s); and after so long it needn't stand (s; the server's ALONG_OUT comes after). */
const STANDS = 0.8, WAIT = 6;
/** The server's word that one is in counts so long after one has asked (ms). */
const ASKED = 5000;

const rider = new Rider();
const seat = { f: { x: 0, y: 0, z: 0, yaw: 0, slope: 0 } as CabinFrame, taken: new Set<number>() };
let asked = { id: 0, at: -1e9 }, told = -1e9, leaving = -1;

const tell = (action: 'in' | 'out' | 'stop' | 'put' | 'shut' | 'open', bike: number, who = 0) => bikes.send({ type: 'ride', action, bike, who });
const nameOf = (id: number) => remotes.get(id)?.name ?? '';

rides({
    kind: 'taxi', rider, next: () => '', frame: (key) => (key ? fresh() : undefined),
    shell: () => ({ len: 4.4, width: 1.8, height: 1.5 }),
    letGo() { tell('out', carIn.id); forget(); },
});
export const ridesTaxi = () => rider.key !== '';

/** Where the car is now, or was last seen. */
function fresh(): CabinFrame {
    const t = carOf(carIn.id);
    if (t) frameOf(t, seat.f);
    return seat.f;
}
function forget() {
    rider.forget(); carIn.id = 0; leaving = -1; asked.id = 0;
    seat.taken.clear();
    vehicleUi.riding = false;
}

// ---------- whoever rides along ----------

/** The taxi at (x, y, z) that a friend drives and one can get into now, or null. */
export const friendsTaxi = (x: number, y: number, z: number): Taxi | null => carNear(x, y, z, (t) => {
    if (!t.driven || t.kind !== 'taxi' || t.id === bikes.mine || Math.abs(t.v) > ALONG_SLOW) return false;
    const a = away.get(t.id), r = a && remotes.get(a.rider);
    return !!r && !a.shut && isFriend(r.pid) && t.seats.slice(0, t.fare ? ALONG_SEATS - 1 : ALONG_SEATS).some((who) => !who);
});
export const driverOfTaxi = (id: number) => nameOf(away.get(id)?.rider ?? 0);

/** X by a friend's taxi: ask to get in. */
export function askIn(id: number, now = performance.now()) { asked = { id, at: now }; tell('in', id); }

/** X in it: out, or let me out as soon as it stands. */
export function askOut() {
    if (leaving >= 0) return;
    leaving = 0;
    tell('stop', carIn.id);
}

/** Out of it, beside it, by one's own door. */
function out(b: PlayerBody, why: string) {
    const f = seat.f, to = outOf(b, f.x, f.y, f.z, f.yaw, undefined, rider.seat + 1);
    // (nowhere clear beside it: on its roof, and down from there; as its driver)
    b.place(to?.x ?? f.x, to?.y ?? f.y + 1.6, to?.z ?? f.z);
    tell('out', carIn.id);
    forget();
    if (why) say(why);
}

/** One tick of the ride; true while the seat moves the player. `can`: no game and no jump in the way. */
export function alongStep(b: PlayerBody, can: boolean, dt: number, turn: Turn, now = performance.now()): boolean {
    const at = alongs.get(bikes.me());
    if (!rider.key) {
        if (!at) return false;
        if (!can || at.id !== asked.id || now - asked.at > ASKED) {
            // in it, says the server, but we are out or never asked: tell it so
            if (now - told > 1000) { told = now; tell('out', at.id); }
            return false;
        }
        const t = carOf(at.id);
        if (!t) return false;
        carIn.id = at.id;
        frameOf(t, seat.f);
        rider.enter(b, `taxi${at.id}`, seat.f, SEATS[at.seat] ?? SEATS[0]);
        rider.sit(seat, at.seat, turn);
        asked.id = 0; leaving = -1;
        vehicleUi.riding = true;
        rideView.on = true;   // (from outside, as its driver has it: V looks out of it)
    }
    const car = carOf(carIn.id);
    if (car) frameOf(car, seat.f);
    if (!at || at.id !== carIn.id) { out(b, 'Du klev ur taxin'); return false; }
    if (!can) { out(b, ''); return false; }
    if (leaving < 0 && away.get(carIn.id)?.leaving?.includes(bikes.me())) { leaving = 0; say('Här släpps du av'); }
    if (leaving >= 0) {
        leaving += dt;
        if (!car || Math.abs(car.v) < STANDS || leaving > WAIT) { out(b, ''); return false; }
    }
    rider.hold(b, seat, SEATS[rider.seat] ?? SEATS[0], dt, turn);
    return true;
}

/** The player drawn on their seat in the car as it is drawn now (`feet` as the last ticks had them). */
export function onSeat(feet: P3): CabinFrame | null {
    if (!rider.key) return null;
    const f = fresh(), s = SEATS[rider.seat] ?? SEATS[0];
    toWorld(f, s.x, s.y, s.z, feet);
    return f;
}

// ---------- the driver ----------

const friendsIn = () => (bikes.mine ? away.get(bikes.mine)?.along : undefined);
/** A friend sits where a townsperson would. */
export const fareSeatTaken = () => !!friendsIn()?.[ALONG_SEATS - 1];
/** Somebody is to be let out: the car brakes. */
export const lettingOut = () => !!(bikes.mine && away.get(bikes.mine)?.leaving?.length);
/** Puts `who` out: the car brakes, and they don't get in again while one drives it. */
export const putOut = (who: number) => tell('put', bikes.mine, who);

taxiUi.alone = load(KEY) === '1';
/** Whether one takes friends along: kept on the device. */
export function takeNobody(alone: boolean) {
    taxiUi.alone = alone;
    save(KEY, alone ? '1' : null);
    if (mine.on) tell(alone ? 'shut' : 'open', bikes.mine);
}
/** At the wheel: the server hears it if one takes nobody. */
export function atTheWheel() { if (taxiUi.alone) tell('shut', bikes.mine); }

/** Who is in the car, for the HUD (a few times a second). */
export function showFriends() {
    const now = friendsIn() ?? [], was = taxiUi.friends;
    const list = now.filter((id) => id > 0).map((id) => ({ id, name: nameOf(id) || 'En vän' }));
    if (list.length === was.length && list.every((f, i) => f.id === was[i]!.id && f.name === was[i]!.name)) return;
    for (const f of list) if (!was.some((w) => w.id === f.id)) say(`${f.name} åker med`);
    for (const w of was) if (bikes.mine && !list.some((f) => f.id === w.id)) say(`${w.name} klev ur`);
    taxiUi.friends = list;
}

/** For the probe. */
export const alongProbe = () => ({ car: carIn.id, seat: rider.seat, leaving, at: alongs.get(bikes.me()) ?? null, all: [...alongs] });
