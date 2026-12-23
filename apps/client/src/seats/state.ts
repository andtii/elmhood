// Sitting down (seats/): the one prompt for "Sätt dig" / "Res dig" (Z, a tap; zone E), fed by whoever
// has a seat to offer: the rooms' seats here, a bus's (buses/riding.ts). And the seats on offer.
import { signal } from 'sigx';
import type { NamedSeat } from './types.ts';

export type SeatAct = '' | 'sit' | 'up';

/** What Z does now; written each tick by whoever has a seat to offer (a bus first, then a room). */
export const seatUi = signal({ act: '' as SeatAct, note: '', says: '' });
let noteTimer: ReturnType<typeof setTimeout> | undefined;
/** A word under the banner for a while. */
export function seatNote(text: string, ms = 4000) {
    seatUi.note = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { seatUi.note = ''; }, ms);
}
/** Z, or a tap on the prompt: taken by the next tick. */
export const seatPress = { pressed: false };

/** The places to sit, by who offers them (a hall, an arcade), and what makes one of them taken
 *  besides a player on it (a guest of the arcade's). Offered and taken back as their rooms come
 *  near and go: nothing keeps a list of them all. */
const offered = new Map<string, { seats: NamedSeat[]; busy?: (key: string) => boolean }>();
export function offerSeats(from: string, seats: NamedSeat[], busy?: (key: string) => boolean) { offered.set(from, { seats, busy }); }
export function withdrawSeats(from: string) { offered.delete(from); }
export function seatsOnOffer(): NamedSeat[] {
    const out: NamedSeat[] = [];
    for (const o of offered.values()) out.push(...o.seats);
    return out;
}
/** Somebody who isn't a player sits there (a guest drawn by the arcade). */
export function busyByOthers(key: string): boolean {
    for (const o of offered.values()) if (o.busy?.(key)) return true;
    return false;
}
