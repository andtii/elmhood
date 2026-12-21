// The chat as this client has it: which chats there are round us (the server says), the lines of
// ours, and what hangs over people's heads. Lines live here only: nothing is kept, on the server
// or on this device, but whom we have hidden (hidden.ts).
import { signal } from 'sigx';
import type { ChatInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { hud } from '../state.ts';
import { load, save } from '../storage.ts';
import { play } from '../games/state.ts';
import { closePanel, isOpen, openPanel, panels } from '../hud/panels.ts';
import { fromSaved, hide, isHidden, keyOf, lasts, show, toSaved, type HiddenPlayer } from './hidden.ts';
import { stopGuest } from '../account/members.ts';
import { changes, chatOf, nameList, speechTime, type Offer } from './rules.ts';

/** A line in the panel: somebody's, or (from -1) what happened. */
export type Line = { key: number; from: number; name: string; text: string };
const MAX_LINES = 100;
const HIDDEN_KEY = 'elmhood:chat-hidden';
const saved = () => fromSaved(load(HIDDEN_KEY));

export const chat = signal({
    /** every chat round us */
    list: [] as ChatInfo[],
    /** the chat we are in, or null */
    mine: null as ChatInfo | null,
    lines: [] as Line[],
    /** lines that came while the panel was closed */
    unread: 0,
    /** why the server said no */
    note: '',
    /** what the prompt offers now */
    offer: null as Offer | null,
    /** players whose lines we don't show */
    hidden: saved() as HiddenPlayer[],
});

/** Set by net.ts: who somebody is, and sending to the server. */
export const wire = {
    who: (_id: number): { name: string; pid: string } | undefined => undefined,
    send: (_action: 'start' | 'join' | 'leave' | 'say', _chat?: number, _text?: string) => {},
};

/** Set by the panel: put the caret in its input. */
export const chatInput = { focus: () => {} };

export const nameOf = (id: number) => (id === play.myId ? hud.onlineName || hud.name || 'Du' : wire.who(id)?.name || '…');
const hideKey = (id: number) => keyOf(id, wire.who(id)?.pid);
export const isMuted = (id: number) => isHidden(chat.hidden, hideKey(id));
function setHidden(change: (list: HiddenPlayer[]) => HiddenPlayer[]) {
    // from what is kept, which another tab may have changed
    chat.hidden = change([...saved(), ...chat.hidden.filter((h) => !lasts(h.key))]);
    save(HIDDEN_KEY, toSaved(chat.hidden));
}
/** Show what a hidden player writes again. */
export const unhide = (key: string) => setHidden((list) => show(list, key));
export function toggleMuted(id: number) {
    const key = hideKey(id);
    if (isMuted(id)) { unhide(key); return; }
    const name = nameOf(id);
    setHidden((list) => hide(list, key, name));
    speech.delete(id);
}
/** The hidden players who aren't in our chat: those who are have their name in the panel anyway. */
export const hiddenElsewhere = () => {
    const here = (chat.mine?.members ?? []).map(hideKey);
    return chat.hidden.filter((h) => !here.includes(h.key));
};

/** What each player said last, over their head until then (performance.now). */
const speech = new Map<number, { text: string; until: number }>();
/** What hangs over player `id`'s head: their line if they are in our chat, a mark if they are in another, or ''. */
export function speechOf(id: number, now: number): string {
    const s = speech.get(id);
    if (s && now < s.until) return s.text;
    if (s) speech.delete(id);
    return chat.list.some((c) => c.id !== chat.mine?.id && c.members.includes(id)) ? '• • •' : '';
}

let nextKey = 1;
/** The chat our lines are from: they go when we enter another. */
let linesOf = -1;
function add(from: number, text: string) {
    chat.lines = [...chat.lines, { key: nextKey++, from, name: from >= 0 ? nameOf(from) : '', text }].slice(-MAX_LINES);
}
function enter(id: number) {
    if (linesOf === id) return;
    linesOf = id;
    chat.lines = []; chat.unread = 0; chat.note = '';
}

/** The chats round us, from the server. */
export function onChats(list: ChatInfo[]) {
    const was = chat.mine, now = chatOf(play.myId, list);
    chat.list = list;
    chat.mine = now;
    if (now && now.id !== was?.id) {
        enter(now.id);
        const others = now.members.filter((m) => m !== play.myId);
        add(-1, others.length ? `Du chattar med ${nameList(others.map(nameOf))}` : 'Du har startat en chatt. De som står nära kan gå med.');
        openChat();
    } else if (now && was) {
        const c = changes(was.members, now.members);
        for (const id of c.came) add(-1, `${nameOf(id)} gick med`);
        for (const id of c.left) { add(-1, `${nameOf(id)} lämnade chatten`); speech.delete(id); }
    } else if (was && !now) {
        speech.clear();
        if (leaving) closePanel('chat'); else add(-1, 'Du är inte längre med i chatten: ni gick isär, eller så börjar en lek.');
        linesOf = -1;
    }
    if (!now) leaving = false;
}

/** A line in our chat, from the server (our own ones too). */
export function onChatLine(id: number, from: number, text: string) {
    enter(id);
    if (from !== play.myId && isMuted(from)) return;
    add(from, text);
    if (from === play.myId) { chat.note = ''; return; }
    speech.set(from, { text, until: performance.now() + speechTime(text) });
    if (!isOpen('chat')) chat.unread++;
}

/** The server refused something. */
export function onChatError(message: string) { chat.note = message; }

/** The connection is gone, and with it our chat. */
export function resetChat() {
    const was = chat.mine;
    chat.list = []; chat.mine = null; chat.offer = null;
    chat.hidden = chat.hidden.filter((h) => lasts(h.key)); // connection numbers are dealt out anew
    speech.clear();
    if (was) add(-1, 'Anslutningen bröts.');
    linesOf = -1; leaving = false;
}

let leaving = false;
export function leaveChat() { if (chat.mine) { leaving = true; wire.send('leave'); } else closePanel('chat'); }
export function sayChat(text: string) { if (text.trim() && !stopGuest('chat')) wire.send('say', undefined, text); }
/** Start or join what is offered. */
export function takeOffer() {
    const o = chat.offer;
    if (!o) return;
    chat.note = '';
    // a guest where chat is for members may join one to read it, not start one
    if (o.kind === 'join') wire.send('join', o.chat); else if (!stopGuest('chat')) wire.send('start');
}

/** Opens the panel; with a keyboard the caret goes in it (on a touch screen that would bring up the keys). */
export function openChat() {
    chat.unread = 0;
    if (panels.open !== 'chat') openPanel('chat');
    if (!TOUCH) { document.exitPointerLock?.(); setTimeout(() => chatInput.focus(), 0); }
}
