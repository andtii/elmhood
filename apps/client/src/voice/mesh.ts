// The voice mesh: which players we hold calls with (select.ts rules, re-evaluated every
// VOICE.selectEvery ms), and routing of signaling messages to the calls.
//
// The lower player id calls the higher one. The callee answers if acceptCall says so and hangs
// up otherwise ('bye'). A declined or failed call is retried after VOICE.retryMin ms, doubling up
// to VOICE.retryMax while it keeps failing: a callee that saw us a moment ago (positions lag a
// teleport) answers the next try quickly, and a full mesh on one side doesn't make the other
// side redial every few seconds forever.
import type { AudioListener } from 'three';
import { decodeSignal, encodeSignal } from '@elmhood/protocol';
import { VOICE } from '../config.ts';
import { me } from '../state.ts';
import { remotes, myIdNow, signaling } from '../net/net.ts';
import { Peer } from './peer.ts';
import { acceptCall, retryDelay, selectPeers, type Candidate } from './select.ts';
import { decide, group, playing, talk } from './talk.ts';
import { micSink, micTrack, voiceHud } from './mic.ts';
import { vlog } from './diag.ts';
import { ice } from './ice.ts';
import { apart } from './apart.ts';
import { sameWorld } from '../adventure/wear.ts';
import { isHeldBack, mayTalkTo } from '../account/members.ts';
import { isBlockedId } from '../safety/store.ts';

export const peers = new Map<number, Peer>();
/** Ids of the players heard speaking right now (RemotePlayers shows an indicator). */
export const speaking = new Set<number>();

const retry = new Map<number, { at: number; delay: number }>();
const wanted = new Set<number>();
const current = new Set<number>();
const cands: Candidate[] = [];
let listener: AudioListener | null = null;

/** Distance to a remote player from their latest state, or NaN if unknown (or in the other world of Liatorp Adventures). */
function distanceTo(id: number): number {
    const r = remotes.get(id);
    if (!r || !sameWorld(r.samples[r.samples.length - 1]?.e.adv)) return NaN;
    return apart(me, r, performance.now());
}

function countConnected() {
    let n = 0;
    for (const p of peers.values()) if (p.pc.connectionState === 'connected') n++;
    voiceHud.peers = talk.n = n;
}

function hangUp(id: number, tell: boolean, backOff: boolean) {
    const p = peers.get(id);
    if (!p) return;
    vlog(`#${id} hang up${tell ? '' : ' (they did)'}${backOff ? ', retry later' : ''}`);
    p.close();
    peers.delete(id);
    speaking.delete(id);
    if (tell) signaling.send(id, encodeSignal({ k: 'bye' }));
    if (backOff) {
        const delay = retryDelay(retry.get(id)?.delay, VOICE.retryMin, VOICE.retryMax);
        retry.set(id, { at: performance.now() + delay, delay });
    }
    countConnected();
}

function open(id: number, initiator: boolean): Peer {
    const p = new Peer(id, initiator, listener!, (s) => signaling.send(id, encodeSignal(s)), micTrack(), (q, state) => {
        if (peers.get(q.id) !== q) return;
        if (state === 'up') { retry.delete(q.id); countConnected(); } else hangUp(q.id, true, true);
    });
    peers.set(id, p);
    vlog(`#${id} ${initiator ? 'calling' : 'answering'} at ${distanceTo(id).toFixed(0)} m`);
    return p;
}

/** Re-evaluate the peer set: call players that came into range, hang up on those that left. */
export function selectTick() {
    const myId = myIdNow();
    if (!listener || myId < 0 || !ice.ready()) return; // calls wait for the ICE servers
    const now = performance.now();
    let n = 0;
    // in a call or a game: its people, wherever they are, and nobody standing near
    if (decide() !== 'near') {
        current.clear();
        for (const id of peers.keys()) current.add(id);
        wanted.clear();
        for (const id of group) wanted.add(id);
        return settle(myId, now);
    }
    const shut = isHeldBack();
    for (const [id, r] of remotes) {
        if (shut || playing.has(id) || !mayTalkTo(r.guest) || isBlockedId(id)) continue; // no call with whom we block (the server refuses it too)
        const d = distanceTo(id);
        if (!(d <= VOICE.dropRadius)) continue;
        if (n < cands.length) { cands[n].id = id; cands[n].d = d; } else cands.push({ id, d });
        n++;
    }
    cands.length = n;
    current.clear();
    for (const id of peers.keys()) current.add(id);
    selectPeers(cands, current, VOICE, wanted);
    settle(myId, now);
}

/** Hang up on those not wanted, call those wanted (the lower id calls). */
function settle(myId: number, now: number) {
    for (const id of current) {
        const p = peers.get(id)!;
        if (!wanted.has(id)) hangUp(id, true, false);
        else if (!p.up && now - p.startedAt > VOICE.callTimeout) hangUp(id, true, true); // never connected
    }
    for (const id of wanted) {
        if (peers.has(id) || id < myId || (retry.get(id)?.at ?? 0) > now) continue;
        open(id, true).call().catch((e) => { console.warn('voice: call failed', e); hangUp(id, true, true); });
    }
}

/** A call that comes before we have the ICE servers waits for them, and what follows it behind it. */
let held: Promise<void> | null = null;
function signalIn(from: number, data: string) {
    if (!held && !ice.ready()) held = ice.whenReady().finally(() => { held = null; });
    if (held) held.then(() => onSignal(from, data)); else onSignal(from, data);
}

function onSignal(from: number, data: string) {
    if (from < 0) { // reconnected with a new id: every call is stale
        for (const id of [...peers.keys()]) hangUp(id, false, false);
        retry.clear();
        return;
    }
    const s = decodeSignal(data);
    if (!s || !listener) return;
    if (s.k !== 'ice') vlog(`#${from} ${s.k} in`);
    const p = peers.get(from);
    if (s.k === 'bye') { if (p) hangUp(from, false, true); return; }
    if (p) { p.onSignal(s); return; }
    if (s.k !== 'offer') return; // a late answer / candidate for a call already gone
    const ok = decide() !== 'near' ? group.has(from) : !playing.has(from) && acceptCall(distanceTo(from), wanted.has(from), peers.size, VOICE);
    if (from > myIdNow() || !ok) {
        vlog(`#${from} offer declined (${from > myIdNow() ? 'they have the higher id' : `${distanceTo(from).toFixed(0)} m, ${peers.size} calls`})`);
        signaling.send(from, encodeSignal({ k: 'bye' }));
        return;
    }
    open(from, false).onSignal(s);
}

/** Start the mesh with the scene's audio listener (Voice.tsx). */
export function startMesh(l: AudioListener) {
    listener = l;
    ice.ready(); // asks for them now, before the first call
    micSink.onTrack = (t) => { for (const p of peers.values()) p.setTrack(t); };
    signaling.onSignal = signalIn; // (last: who has called already is answered now)
}

export function stopMesh() {
    for (const id of [...peers.keys()]) hangUp(id, true, false);
    signaling.onSignal = null;
    micSink.onTrack = () => {};
    listener = null;
}
