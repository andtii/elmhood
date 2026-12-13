// Whose a seat is: one player's at a time, the first one on it. The server keeps the table and goes by
// what each player's state says; a client that is told its seat is taken stands up.
//
// Written as plain TypeScript that the Velt server compiles too (like chat.ts).

/** A seat is kept this long (ms) for somebody whose connection was lost. */
export const SEAT_KEPT = 30000;
/** A seat's name is at most this long. */
export const SEAT_MAX = 80;

/** Is this a name of plain characters (a-z, A-Z, 0-9 and - . / : _ +), 1 to `most` long? The server takes no other from a client. */
export function plainName(name: string, most: number): boolean {
    if (name.length == 0 || name.length > most) return false;
    for (let i = 0; i < name.length; i++) {
        const c = name.charCodeAt(i);
        const ok = (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 45 && c <= 58) || c == 95 || c == 43;
        if (!ok) return false;
    }
    return true;
}

/** Who has which seat. A seat is its name, the same for everybody: `trainSeat` (aboard.ts) names a train's. `who` is the player (their public id, or their connection's). */
export class SeatTable {
    private by: Map<string, string> = new Map<string, string>();     // seat -> who
    private has: Map<string, string> = new Map<string, string>();    // who -> seat
    private gone: Map<string, number> = new Map<string, number>();   // who -> when their connection was lost

    /**
     * What somebody's state says: the seat they sit in, or '' for none. True: they have the seat they
     * say (or say none). One has one seat at most: the old one is free as soon as they say another, or
     * none. A refusal leaves them with no seat.
     */
    says(who: string, seat: string): boolean {
        this.gone.delete(who);
        if (seat == '') {
            this.free(who);
            return true;
        }
        const had = this.has.get(who) ?? '';
        if (had == seat) return true;
        this.free(who);
        const other = this.by.get(seat) ?? '';
        if (other != '') return false;
        this.by.set(seat, who);
        this.has.set(who, seat);
        return true;
    }

    /** Their seat is free: they stood up, left the train, the room or the game. */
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
    owner(seat: string): string {
        return this.by.get(seat) ?? '';
    }

    count(): number {
        return this.by.size;
    }
}
