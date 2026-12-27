// The town map's state: open or not, and the roster the server sends about once a second while
// it is open (every player in the town, far ones too; server/src/world.velt `rosters`).
import { signal } from 'sigx';
import { unseenThere } from '../strand/unseen.ts';
import type { ClientMessage, RosterMsg, RosterPlayer } from '@elmhood/protocol';

export const mapState = signal({
    open: false,
    /** the server left the others out: we are in a running kurragömma round */
    hidden: false,
    /** a short message on the map (why a jump can't happen now) */
    note: '',
    /** bumped with every roster, for the people list */
    version: 0,
});

/** The newest roster (plain, not reactive: it changes every second). */
export const roster = { players: [] as RosterPlayer[], at: 0 };

export function onRoster(m: RosterMsg) {
    roster.players = unseenThere(m.players);
    roster.at = performance.now();
    mapState.hidden = m.hidden;
    mapState.version++;
}

/** Who on the page needs the roster now (the map, the friends panel, …): the server sends it while anybody does. */
const wants = new Set<string>();
/** How the server is asked: set by net/net.ts. */
export const rosterWire = { send: (_m: ClientMessage) => {} };

/** `who` needs the roster from now (`on`), or no longer. */
export function wantRoster(who: string, on: boolean) {
    if (on) wants.add(who);
    else if (!wants.delete(who) || wants.size) return;
    rosterWire.send({ type: 'map', open: on });
}

/** A new connection: the server knows nothing of what is open here. */
export function rosterOnWelcome() { if (wants.size) rosterWire.send({ type: 'map', open: true }); }

/** Forget the roster (the connection dropped, or the map closed). */
export function clearRoster() {
    roster.players = [];
    roster.at = 0;
}

/** Set by Map.tsx: open or close the map (M, the map button, gamepad Back). */
export const mapToggle = { fn: null as null | ((open?: boolean) => void) };
