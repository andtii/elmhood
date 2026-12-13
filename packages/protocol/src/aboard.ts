// Where somebody is in a train: which train, which car, the place in it, and the seat they sit in.
// It comes with their state (`in`), beside their place in the world, which is still what the server
// goes by for everything else. The train itself nobody sends: every client knows where it is.
// Who sits where the server settles (SeatTable): the first one on a seat has it.
//
// Written as plain TypeScript that the Velt server compiles too (like chat.ts).

export type Aboard = {
    /** the train: its call's id (trains.ts) */
    t: string;
    /** which car, from the train's head as it came to Älmhult */
    c: number;
    /** in the car: x forward, y up from the rail, z to its right (m); yaw: 0 looks along x, a quarter turn along z */
    x: number; y: number; z: number; yaw: number;
    /** the seat's number in that car, left out while standing */
    s?: number;
};

export const ABOARD_MAX_ID = 64;
export const ABOARD_MAX_CARS = 32;
export const ABOARD_MAX_SEATS = 160;
/** A seat is kept this long (ms) for somebody whose connection was lost. */
export const SEAT_KEPT = 30000;

function within(v: number, lo: number, hi: number): boolean {
    return v == v && v >= lo && v <= hi;
}

/** Are the numbers possible ones? The server passes nothing else on. */
export function okAboard(a: Aboard): boolean {
    if (a.t.length == 0 || a.t.length > ABOARD_MAX_ID) return false;
    if (!within(a.c, 0, ABOARD_MAX_CARS - 1) || a.c != Math.floor(a.c)) return false;
    if (!within(a.x, -20, 20) || !within(a.y, 0, 6) || !within(a.z, -2, 2) || !within(a.yaw, -100, 100)) return false;
    const s = a.s ?? 0;
    return within(s, 0, ABOARD_MAX_SEATS - 1) && s == Math.floor(s);
}

/** Who has which seat in which train. `who` is the player (their public id, or their connection's). */
export class SeatTable {
    private by: Map<string, string> = new Map<string, string>();     // seat -> who
    private has: Map<string, string> = new Map<string, string>();    // who -> seat
    private gone: Map<string, number> = new Map<string, number>();   // who -> when their connection was lost

    private key(t: string, c: number, s: number): string {
        return `${c}/${s}/${t}`;
    }

    /**
     * What somebody's state says: in a seat, standing in a train, or in none (`a` null). True: they
     * have the seat they say (or say none). One has one seat at most: the old one is free as soon as
     * they say another, or none. A refusal leaves them with no seat.
     */
    says(who: string, a: Aboard | null): boolean {
        this.gone.delete(who);
        const s = a == null ? null : a.s ?? null;
        if (a == null || s == null) {
            this.free(who);
            return true;
        }
        const k = this.key(a.t, a.c, s);
        const had = this.has.get(who) ?? '';
        if (had == k) return true;
        this.free(who);
        const other = this.by.get(k) ?? '';
        if (other != '') return false;
        this.by.set(k, who);
        this.has.set(who, k);
        return true;
    }

    /** Their seat is free: they stood up, left the train or the game. */
    free(who: string) {
        const k = this.has.get(who) ?? '';
        if (k != '') {
            this.by.delete(k);
            this.has.delete(who);
        }
        this.gone.delete(who);
    }

    /** Their connection was lost at `now` (ms): the seat is kept a while. */
    lost(who: string, now: number) {
        const k = this.has.get(who) ?? '';
        if (k != '') this.gone.set(who, now);
    }

    /** Free the seats of those who have been gone too long. */
    tick(now: number) {
        const late: string[] = [];
        for (const [who, since] of this.gone) {
            if (now - since > SEAT_KEPT) late.push(who);
        }
        for (const who of late) this.free(who);
    }

    /** Who has the seat, or ''. */
    owner(t: string, c: number, s: number): string {
        return this.by.get(this.key(t, c, s)) ?? '';
    }

    count(): number {
        return this.by.size;
    }
}
