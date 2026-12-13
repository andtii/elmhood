// A seat in a room (seats/ in the client): its name, as a player's state says it (`seat`), e.g.
// 'room/lokstallarna/34'. The server's seat table (seats.ts) settles whose it is, as for a train's.
//
// Written as plain TypeScript that the Velt server compiles too (like chat.ts).
import { plainName, SEAT_MAX } from './seats.ts';

/** The room seat a state names, or '' for none or a name the server doesn't take. */
export function roomSeat(seat: string | undefined): string {
    const s = seat ?? '';
    return s.startsWith('room/') && plainName(s, SEAT_MAX) ? s : '';
}
