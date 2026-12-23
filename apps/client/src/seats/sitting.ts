// Sitting down on a seat in a room (seats/): "Sätt dig" near a free one, the player held on it each
// physics tick, "Res dig" (or walking, a jump, a game, flying) gets them up onto a clear spot beside
// it. Who has which seat the server settles (its seat table, seats.ts in the protocol): our state names
// ours (`seat`), and when somebody was on it first the server says so and we get up. A bus's seats are its own (buses/riding.ts); they
// use the same prompt.
import type { PlayerBody } from '../physics/playerBody.ts';
import { FOOT } from '../physics/playerBody.ts';
import { seatNear, sitFeet, upSpot, upSpots } from './pick.ts';
import { busyByOthers, seatNote, seatPress, seatsOnOffer, seatUi } from './state.ts';
import { SIT_TOP, type NamedSeat, type SeatRide } from './types.ts';

/** The local player's seat: null when standing, and where they stood when they sat down. */
export const sitting = { seat: null as NamedSeat | null, /** when it is one that moves */ ride: null as SeatRide | null, from: [0, 0] as [number, number], refused: false, near: '', why: '' };

/** The seat key our state says ('' when standing): what the server's seat table goes by. */
export const mySeatKey = () => sitting.seat?.key ?? '';

export type SeatWorld = {
    /** nothing in the way of sitting (no game, flying, bicycle, bus or train, no jump) */
    can: boolean;
    /** no other prompt near that comes first (a machine, bangolf's door, the tower's lift, a bicycle) */
    offer: boolean;
    /** the forward push: walking gets one up */
    walk: number;
    /** a jump: off a seat, and in a leap off one that moves */
    jump?: boolean;
    /** another player sits on it */
    taken: (key: string) => boolean;
};

/**
 * One physics tick, after the world has stepped (player/Player.tsx). Returns true while the player
 * sits: then the seat holds them, not their own feet.
 */
export function seatStep(b: PlayerBody, w: SeatWorld, dt: number, yaw: { set: number }): boolean {
    const s = sitting.seat;
    if (s) {
        // still offered (its room is near), still ours, nothing in the way, not walking off?
        const here = seatsOnOffer().some((o) => o.key === s.key);
        if (sitting.ride && here && !sitting.refused && (w.can || w.jump)) {
            const how = sitting.ride.tick(b, w.walk, w.jump ? 'jump' : seatPress.pressed && seatUi.act === 'up' ? 'up' : '', dt);
            seatPress.pressed = false;
            if (how === 'up') getUp(b); else if (how === 'off') leaveSeat();
            const act = sitting.ride?.quiet ? '' : 'up';
            if (!how && seatUi.act !== act) seatUi.act = act;
            return !how;
        }
        const up = !w.can || !here || sitting.refused || Math.abs(w.walk) > 0.5 || (seatPress.pressed && seatUi.act === 'up');
        seatPress.pressed = false;
        if (up) { getUp(b); return false; }
        b.reset();
        b.moveTo(s.x, sitFeet(s, SIT_TOP) + FOOT + 0.02, s.z, dt);
        // (another prompt near comes first: a cue's, a machine's; walking still gets one up)
        const act = w.offer ? 'up' : '';
        if (seatUi.act !== act) seatUi.act = act;
        return true;
    }
    const all = seatsOnOffer();
    const near = w.can && w.offer && all.length ? seatNear(all, b.curr.x, b.curr.y, b.curr.z, (k) => busyByOthers(k) || w.taken(k) || !standable(b, all.find((o) => o.key === k)!)) : null;
    sitting.near = near?.key ?? '';
    const act = near ? 'sit' : '', says = near?.says ?? '';
    if (seatUi.says !== says) seatUi.says = says;
    if (seatUi.act !== act) seatUi.act = act;
    if (near && seatPress.pressed) {
        sitting.seat = near; sitting.ride = near.ride?.() ?? null; sitting.from = [b.curr.x, b.curr.z]; sitting.refused = false;
        yaw.set = near.yaw;
        b.reset();
        b.moveTo(near.x, sitFeet(near, SIT_TOP) + FOOT + 0.02, near.z, dt);
        seatPress.pressed = false;
        seatUi.act = 'up';
        return true;
    }
    seatPress.pressed = false;
    return false;
}

/** Whether there is anywhere to stand up from a seat: a seat with none (a bench inside something
 *  somebody put there by hand) isn't offered. The world there doesn't move: kept a while per seat. */
const standing = new Map<string, { ok: boolean; at: number }>();
function standable(b: PlayerBody, s: NamedSeat): boolean {
    const now = performance.now(), k = standing.get(s.key);
    if (k && now - k.at < 10000) return k.ok;
    const ok = upSpots(s).some(([x, z]) => b.clearAt(x, s.y, z));
    standing.set(s.key, { ok, at: now });
    if (standing.size > 400) for (const [key, v] of standing) if (now - v.at > 10000) standing.delete(key);
    return ok;
}

/** Up from the seat onto a clear spot beside it on its floor, or where one sat down from. */
export function getUp(b: PlayerBody) {
    const s = sitting.seat;
    if (!s) return;
    leaveSeat();
    const why: string[] = [];
    const [x, z] = upSpot(s, (px, pz) => { const c = b.clearAt(px, s.y, pz); why.push(c ? 'ok' : 'no'); return c; }, sitting.from);
    sitting.why = why.join(' ');
    b.place(x, s.y, z);
}

function leaveSeat() { sitting.seat = null; sitting.ride = null; sitting.refused = false; seatUi.act = ''; }

/** The server gave our seat to somebody who was there first (or keeps it a while for one whose
 *  connection was lost): up, with a word. */
export function seatRefused() {
    if (!sitting.seat) return;
    sitting.refused = true;
    seatNote('Någon annan sitter där');
}
