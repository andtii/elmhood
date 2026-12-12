// Our group call (packages/protocol/src/calls.ts): who is in it, who is being rung, a ring into one.
// The voice mesh (voice/mesh.ts) talks to the members only while we are in a call, wherever they
// are; Voice.tsx plays them at CALL_GAIN.
import { signal } from 'sigx';
import { RING_MS, type CallState, type RingMsg } from '@elmhood/protocol';
import { sendMessage } from '../net/net.ts';
import { play } from '../games/state.ts';

export const call = signal({
    /** our call, -1 none */
    id: -1,
    /** its members, connection ids, us among them */
    members: [] as number[],
    /** their names, in the same order */
    names: [] as string[],
    /** public ids being rung into it */
    ringing: [] as string[],
    /** a ring into a call, while it stands */
    ring: null as (RingMsg & { at: number }) | null,
    /** why the last thing didn't happen ("not a friend", "the call is full") */
    note: '',
});

/** The others in our call (empty when there is none): read by the voice mesh every selection. */
export const inCall = new Set<number>();

export function onCallState(m: CallState) {
    call.id = m.call;
    call.members = m.members;
    call.names = m.names;
    call.ringing = m.ringing;
    inCall.clear();
    for (const id of m.members) if (id !== play.myId) inCall.add(id);
}

export function onRing(m: RingMsg) {
    call.ring = { ...m, at: performance.now() };
}

/** The ring to show now, if it still stands. */
export function ringing(now = performance.now()) {
    const r = call.ring;
    return r && now - r.at < RING_MS && r.call !== call.id ? r : null;
}

const WORDS: Record<string, string> = {
    'not a friend': 'Ni är inte vänner.', 'not online': 'Hen är inte i stan.', 'the call is full': 'Samtalet är fullt.',
    'already ringing': 'Det ringer redan hos hen.', 'already in the call': 'Hen är redan med.', 'the ring has ended': 'Det har slutat ringa.',
    'the call has ended': 'Samtalet är slut.', 'too many rings': 'Vänta lite innan du ringer igen.',
};
export function onCallError(message: string) { call.note = WORDS[message] ?? message; }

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
export function leaveCall() { sendMessage({ type: 'call', action: 'leave' }); }

/** A new connection or a lost one: the server has forgotten our call. */
export function callReset() {
    call.id = -1; call.members = []; call.names = []; call.ringing = []; call.ring = null;
    inCall.clear();
}
