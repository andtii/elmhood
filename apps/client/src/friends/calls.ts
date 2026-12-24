// Our group call (packages/protocol/src/calls.ts): who is in it, who is being rung, a ring into one.
// The voice mesh (voice/mesh.ts) talks to the members only while we are in a call, wherever they
// are; Voice.tsx plays them at CALL_GAIN.
import { serverText } from '../net/serverText.ts';
import { signal } from 'sigx';
import { RING_MS, type CallState, type RingMsg } from '@elmhood/protocol';
import { sendMessage } from '../net/net.ts';
import { play } from '../games/state.ts';
import { say } from '../hud/say.ts';

/** After a new welcome the server says within a second whether we are still in the call: longer than this, and it is gone (ms). */
export const CALL_BACK_MS = 4000;
const BROKE = 'Samtalet bröts';

export const call = signal({
    /** our call, -1 none */
    id: -1,
    /** its members, connection ids, us among them */
    members: [] as number[],
    /** their names, in the same order */
    names: [] as string[],
    /** those of its members whose connection broke, their place kept a while */
    away: [] as number[],
    /** public ids being rung into it */
    ringing: [] as string[],
    /** a ring into a call, while it stands */
    ring: null as (RingMsg & { at: number }) | null,
    /** why the last thing didn't happen ("not a friend", "the call is full") */
    note: '',
});

/** The others in our call who are there to talk with (nobody when there is no call, or the line is away): read by the voice mesh every
 *  selection. Whether we are in a call at all is `call.id >= 0`. */
export const inCall = new Set<number>();

/** Our own connection broke in the middle of the call: its place is kept, and we wait to hear whether we have it. */
let waiting = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** We hung up ourselves. */
let left = false;

export function onCallState(m: CallState) {
    const alone = call.id >= 0 && call.members.every((id) => id === play.myId || call.away.includes(id));
    if (m.call < 0 && call.id >= 0 && !left && (waiting || (alone && call.members.length > 1))) say(BROKE);
    left = waiting = false;
    clearTimeout(timer);
    call.id = m.call;
    call.members = m.members;
    call.names = m.names;
    call.away = m.away ?? [];
    call.ringing = m.ringing;
    inCall.clear();
    for (const id of m.members) if (id !== play.myId && !call.away.includes(id)) inCall.add(id);
}

export function onRing(m: RingMsg) {
    call.ring = { ...m, at: performance.now() };
}

/** The ring to show now, if it still stands. */
export function ringing(now = performance.now()) {
    const r = call.ring;
    return r && now - r.at < RING_MS && r.call !== call.id ? r : null;
}

export function onCallError(message: string) { call.note = serverText(message); }

export function ringFriend(pid: string) { call.note = ''; sendMessage({ type: 'call', action: 'ring', to: pid }); }
export function answerRing() {
    const r = ringing();
    if (!r) return;
    call.ring = null;
    sendMessage({ type: 'call', action: 'answer', call: r.call });
}
export function declineRing() {
    const r = call.ring;
    call.ring = null;
    if (r) sendMessage({ type: 'call', action: 'decline', call: r.call });
}
export function leaveCall() {
    left = true;
    sendMessage({ type: 'call', action: 'leave' });
    if (waiting) callReset();
}

/** The connection is lost: the call stands, with nobody to talk with (never those near instead), until we are back and know more. */
export function callOnClose() {
    clearTimeout(timer);
    if (call.id < 0) return callReset();
    waiting = true;
    // (we get a new id on the way back: only the others are named meanwhile)
    call.names = call.names.filter((_, i) => call.members[i] !== play.myId);
    call.members = call.members.filter((id) => id !== play.myId);
    call.ringing = []; call.ring = null;
    inCall.clear();
}

/** Back on a new connection: the server tells of our call if we still have a place in it. */
export function callOnWelcome() {
    clearTimeout(timer);
    if (!waiting) return callReset();
    timer = setTimeout(() => { callReset(); say(BROKE); }, CALL_BACK_MS);
}

function callReset() {
    waiting = left = false;
    clearTimeout(timer);
    call.id = -1; call.members = []; call.names = []; call.away = []; call.ringing = []; call.ring = null;
    inCall.clear();
}
