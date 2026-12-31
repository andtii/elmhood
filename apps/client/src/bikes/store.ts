// The bicycles of the loaded town: the places in its stands, and the bicycles that aren't at home
// in theirs, as the server has them (server/src/bikes.velt). What this player does shows at once;
// the server's word replaces it.
import { bikeId, tileId, tileOfWorld, type Bike, type BikeMsg, type RideMsg } from '@elmhood/protocol';
import { tileAt } from '../world/tileAt.ts';
import { hashString } from '@elmhood/protocol';
import { bikePlaces } from '@elmhood/town-kit';
import { isBoardId } from '../skateboard/parks.ts';
import { isCarId } from '../taxi/carIds.ts';

/** Whether a ridden thing's id (protocol bikes.ts) is a bicycle's: a board and a car (a taxi, a monster truck) have such ids too. */
export const isBicycle = (id: number) => !isBoardId(id) && !isCarId(id);

/** A place in a stand: where a bicycle stands, which way it faces, how it fits the ground; `bike`:
 *  one lives there. `id`: the place's, and that bicycle's. */
export type Slot = { id: number; x: number; y: number; z: number; a: number; pitch: number; bike: boolean };

export const PAINTS = ['#31564a', '#2E3A5C', '#7a2f2a', '#8fa7b5', '#b98a3a'];
/** A bicycle's colour: by its id alone, for those far from home too. */
export const paintOf = (id: number) => PAINTS[hashString(`bike ${id}`) % PAINTS.length];

/** The places of the loaded tiles, by id, and by tile. */
export const slots = new Map<number, Slot>();
export const tileSlots = new Map<string, Map<number, Slot>>();
/** Bicycles away from home, by id. */
export const away = new Map<number, Bike>();
/** Which bicycle stands in a place that isn't its own. */
const guests = new Map<number, number>();
/** Who rides what: client id to bicycle. */
export const riders = new Map<number, number>();
/** Who rides along in a taxi a friend drives (taxi/along.ts), and on which of its seats: client id to that. */
export const alongs = new Map<number, { id: number; seat: number }>();

export const bikes = {
    /** goes up whenever where the bicycles stand changes */
    version: 0,
    /** the one this player rides (0: none) */
    mine: 0,
    /** our client id; how to tell the server; what to do when it has put us off */
    me: () => -1,
    send: (_: BikeMsg | RideMsg) => {},
    putOff: () => {},
};

export function addSlots(list: Slot[]) {
    for (const s of list) {
        const t = tileAt(s.x, s.z);
        let m = tileSlots.get(t);
        if (!m) tileSlots.set(t, m = new Map());
        m.set(s.id, s);
        slots.set(s.id, s);
    }
    if (list.length) bikes.version++;
}
/** Places put out by hand, by the tile they stand in: a stand can reach over its own tile's border, and
 *  whoever put it there doesn't hear when that neighbour goes and comes back. */
const byHand = new Map<string, Map<number, Slot>>();
export function addHandSlots(list: Slot[]) {
    for (const s of list) {
        const t = tileAt(s.x, s.z);
        let m = byHand.get(t);
        if (!m) byHand.set(t, m = new Map());
        m.set(s.id, s);
    }
    addSlots(list);
}
/** A tile has come, with the places in its own stands: those put there by hand are back too. */
export function tileSlotsCame(tile: string, list: Slot[]) { addSlots([...list, ...(byHand.get(tile)?.values() ?? [])]); }
/** A tile has gone. */
export function removeSlots(tile: string) {
    const m = tileSlots.get(tile);
    if (!m) return;
    for (const id of m.keys()) slots.delete(id);
    tileSlots.delete(tile);
    bikes.version++;
}
bikePlaces.take = (p) => addHandSlots([{ ...p, id: bikeId(p.x, p.z) }]);

/** The bicycle standing in place `s`, or 0. */
export function standing(s: Slot): number {
    return guests.get(s.id) ?? (s.bike && !away.has(s.id) ? s.id : 0);
}

function index() {
    guests.clear(); riders.clear(); alongs.clear();
    for (const b of away.values()) {
        if (b.rider) { riders.set(b.rider, b.id); b.along?.forEach((who, seat) => { if (who) alongs.set(who, { id: b.id, seat }); }); }
        else if (b.slot) guests.set(b.slot, b.id);
    }
    bikes.version++;
}

/** When we last got off which (performance.now): news from before that may still come. */
let left = { id: 0, at: -1e9, slot: 0, x: 0, y: 0, z: 0, yaw: 0 };
const STALE = 2000;

/** Get on bicycle `id`, from where it stands. */
export function take(id: number, x: number, y: number, z: number) {
    bikes.mine = id;
    away.set(id, { id, rider: bikes.me(), slot: 0, x, y, z, yaw: 0 });
    index();
    bikes.send({ type: 'bike', action: 'take', bike: id, slot: 0, x, y, z, yaw: 0 });
}

/** Get off: the bicycle stands in place `slot`, or (0) loose at (x, y, z). */
export function leave(slot: number, x: number, y: number, z: number, yaw: number, now = performance.now()) {
    const id = bikes.mine;
    if (!id) return;
    bikes.mine = 0;
    left = { id, at: now, slot, x, y, z, yaw };
    if (slot === id) away.delete(id); else away.set(id, { id, rider: 0, slot, x, y, z, yaw });
    index();
    bikes.send({ type: 'bike', action: 'leave', bike: id, slot, x, y, z, yaw });
}

/** The server says. */
export function onBikes(list: Bike[], now = performance.now()) {
    const me = bikes.me();
    for (const b of list) {
        if (b.rider === me && b.id !== bikes.mine) {
            // ours, it says, but we have got off: that is on its way to it, or it didn't take it
            if (now - left.at < STALE) continue;
            bikes.send({ type: 'bike', action: 'leave', bike: b.id, slot: 0, x: left.x, y: left.y, z: left.z, yaw: left.yaw });
        }
        if (!b.rider && b.slot === b.id) away.delete(b.id); else away.set(b.id, b);
    }
    // somebody else got it first
    if (bikes.mine && away.get(bikes.mine)?.rider !== me) { bikes.mine = 0; bikes.putOff(); }
    index();
}

/** A new connection, or none: the server will say anew; nobody rides. */
export function resetBikes() {
    if (bikes.mine) { bikes.mine = 0; bikes.putOff(); }
    if (!away.size) return;
    away.clear();
    index();
}

/** A bicycle one can get on at (x, y, z), the nearest within `reach`; or null. */
export function nearestBike(x: number, y: number, z: number, reach: number): { id: number; x: number; y: number; z: number } | null {
    let best: { id: number; x: number; y: number; z: number } | null = null, d = reach;
    const look = (id: number, p: { x: number; y: number; z: number }) => {
        const e = Math.hypot(p.x - x, p.z - z);
        if (e < d && Math.abs(p.y - y) < 1.5) { d = e; best = { id, x: p.x, y: p.y, z: p.z }; }
    };
    nearSlots(x, z, reach, (s) => { const id = standing(s); if (id) look(id, s); });
    // (a board lying loose is skateboard/'s, a car taxi/'s)
    for (const b of away.values()) if (!b.rider && !b.slot && isBicycle(b.id)) look(b.id, b);
    return best;
}

/** The free place nearest to (x, y, z) within `reach`, or null. */
export function freeSlot(x: number, y: number, z: number, reach: number): Slot | null {
    let best: Slot | null = null, d = reach;
    nearSlots(x, z, reach, (s) => {
        const e = Math.hypot(s.x - x, s.z - z);
        if (e < d && Math.abs(s.y - y) < 1.5 && !standing(s)) { d = e; best = s; }
    });
    return best;
}

function nearSlots(x: number, z: number, reach: number, fn: (s: Slot) => void) {
    const t = tileOfWorld(x, z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const m = tileSlots.get(tileId(t.tx + i, t.ty + j));
        if (m) for (const s of m.values()) if (Math.abs(s.x - x) < reach && Math.abs(s.z - z) < reach) fn(s);
    }
}
