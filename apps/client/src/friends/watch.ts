// "Bo är inne nu": a line in the game when a friend one has chosen (the friends panel's ⋯, off until
// then) comes into town. Nothing is sent to them, and nothing leaves the game: no push, no mail.
//
// Who is in town is the roster's to say, as for the friends panel. It isn't asked for again and
// again: only when the server says that how many are online has changed (`online`), and then until
// everybody counted is on it, a second or a few. With nobody chosen it is never asked for.
import { signal } from 'sigx';
import { hud } from '../hudState.ts';
import { loadJson, saveJson } from '../storage.ts';
import { roster, mapState, wantRoster } from '../map/store.ts';
import { busy, playing } from '../games/state.ts';
import { isAccount } from '../account/store.ts';
import { silencedKey } from '../safety/store.ts';
import { friends } from './store.ts';
import { Arrivals, names } from './arrivals.ts';

/** The line shows this long (ms). */
const SHOWN_MS = 9000;
/** At most this long is the roster asked for after a change (ms): somebody may still be loading the town. */
const LOOK_MS = 20_000;

export const watch = signal({
    /** the friends chosen, by public id: this account's, on this device */
    chosen: [] as string[],
    /** who has come and hasn't been told of yet, by public id */
    came: [] as string[],
    /** the line up now ('' none) */
    line: '',
});

const key = () => `elmhood:friend-notice:${hud.pid}`;
const arrivals = new Arrivals();
let of = '', count = 0, seenAt = 0, until = 0, shownUntil = 0;
/** a look at the roster is due; under way since; only to learn who is here already */
let due = false, looking = false, quiet = true;

/** Tell me when friend `pid` comes, or no longer. */
export function setWatched(pid: string, on: boolean) {
    watch.chosen = on ? [...watch.chosen.filter((p) => p !== pid), pid] : watch.chosen.filter((p) => p !== pid);
    saveJson(key(), watch.chosen);
    if (on) { due = true; quiet = true; }
}
export const isWatched = (pid: string) => watch.chosen.includes(pid);

/** Our connection has gone: who is here is learnt anew with the next. */
export function watchLost(now = performance.now()) {
    arrivals.lost(now);
    count = 0;
    due = quiet = true;
    stopLooking();
}

function stopLooking() {
    looking = false;
    wantRoster('watch', false);
}

export function closeLine() { watch.line = ''; shownUntil = 0; }

/** Once a second, by the line itself (FriendNotice). */
export function watchTick(now = performance.now()) {
    if (!hud.connected || !hud.players || !isAccount() || !hud.pid) return;
    if (of !== hud.pid) {
        of = hud.pid;
        const kept = loadJson(key());
        watch.chosen = Array.isArray(kept) ? kept.filter((p): p is string => typeof p === 'string') : [];
    }
    const list = friends.list?.friends;
    if (!list) return;
    // no longer a friend: the choice goes too, so it is off if they become one again
    if (watch.chosen.some((p) => !list.some((f) => f.pid === p))) {
        watch.chosen = watch.chosen.filter((p) => list.some((f) => f.pid === p));
        saveJson(key(), watch.chosen);
    }
    if (hud.players !== count) { count = hud.players; due = true; }
    if (!watch.chosen.length) {
        due = quiet = true;     // whoever is chosen first: a quiet look before anything is told
        if (looking) stopLooking();
    } else if (due && !playing()) { // in a round of kurragömma the server tells only of ourselves
        due = false; looking = true; until = now + LOOK_MS;
        wantRoster('watch', true);
    }
    if (roster.at && roster.at !== seenAt) {
        seenAt = roster.at;
        if (mapState.hidden) { if (looking) { stopLooking(); due = true; } }
        else {
            const came = arrivals.take(roster.players, list.map((f) => f.pid), now, quiet).filter((p) => isWatched(p) && !silencedKey(p));
            if (came.length) watch.came = [...watch.came.filter((p) => !came.includes(p)), ...came];
            if (looking && roster.players.filter((p) => !p.test).length >= hud.players) { stopLooking(); quiet = false; }
        }
    }
    if (looking && now > until) { stopLooking(); quiet = false; }

    if (watch.line && now > shownUntil) closeLine();
    // not in the middle of a game: it is told of afterwards, if they are still here
    if (watch.came.length && !watch.line && !busy()) {
        const here = list.filter((f) => watch.came.includes(f.pid) && arrivals.isHere(f.pid) && isWatched(f.pid) && !silencedKey(f.pid));
        watch.came = [];
        if (here.length) { watch.line = names(here.map((f) => f.name)); shownUntil = now + SHOWN_MS; }
    }
}
